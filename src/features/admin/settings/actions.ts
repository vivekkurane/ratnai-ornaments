"use server";

import { refresh, revalidateTag } from "next/cache";
import { formDataToObject } from "@/features/admin/catalog/schemas";
import { BUSINESS_SETTINGS_TAG } from "@/features/settings/queries";
import { requireAdmin } from "@/lib/auth/guards";
import { createPrivilegedClient } from "@/lib/supabase/admin";
import type { ActionState } from "../action-state";
import {
  adminClient,
  done,
  fromDbError,
  idFrom,
  invalid,
  SETTINGS_WRITERS,
} from "../action-helpers";
import {
  adminUserUpdateSchema,
  businessSettingsSchema,
  grantableRoles,
  inviteSchema,
} from "./schemas";

// ---------------------------------------------------------------------------
// Business settings (owner/admin)
// ---------------------------------------------------------------------------

export async function saveBusinessSettings(
  _: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const supabase = await adminClient(SETTINGS_WRITERS);
  const parsed = businessSettingsSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return invalid(parsed.error.issues);

  const { data, error } = await supabase
    .from("business_settings")
    .update(parsed.data)
    .eq("id", 1)
    .select("id");
  if (error) return fromDbError(error);
  if (!data?.length) return { ok: false, message: "Your role cannot change these settings." };

  revalidateTag(BUSINESS_SETTINGS_TAG, "max");
  refresh();
  return { ok: true, message: "Saved. The website shows the new details within a minute." };
}

// ---------------------------------------------------------------------------
// Admin users (owner/admin; owner-only rules are enforced in the database)
// ---------------------------------------------------------------------------

type Privileged = ReturnType<typeof createPrivilegedClient>;

/** Finds an existing Auth account by email (staff lists are small). */
async function findAuthUserId(priv: Privileged, email: string): Promise<string | null> {
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await priv.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    const hit = data.users.find((u) => u.email?.toLowerCase() === email);
    if (hit) return hit.id;
    if (data.users.length < 200) return null;
  }
  return null;
}

/**
 * Emails a link to set a new password (Supabase "Reset password" template →
 * /auth/confirm → /admin/set-password). Works for expired invitations too.
 */
async function sendPasswordEmail(priv: Privileged, email: string): Promise<string | null> {
  const { error } = await priv.auth.resetPasswordForEmail(email);
  if (!error) return null;
  console.error("[admin/users] password email failed", error.code, error.message);
  return error.status === 429
    ? "Too many emails sent. Wait a minute and try again."
    : "The email could not be sent. Check the email settings in Supabase.";
}

function privilegedOrNull(): Privileged | null {
  try {
    return createPrivilegedClient();
  } catch {
    return null;
  }
}

const NO_SECRET_KEY: ActionState = {
  ok: false,
  message: "Sending emails needs SUPABASE_SECRET_KEY on the server. See docs/07-supabase-setup.md.",
};

export async function inviteAdminUser(_: ActionState, formData: FormData): Promise<ActionState> {
  const me = await requireAdmin(SETTINGS_WRITERS);
  const parsed = inviteSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return invalid(parsed.error.issues);
  const { full_name, email, role } = parsed.data;

  if (!grantableRoles(me.role).includes(role)) {
    return { ok: false, message: "Only an owner can invite another owner." };
  }

  const priv = privilegedOrNull();
  if (!priv) return NO_SECRET_KEY;

  // 1. Create (or find) the sign-in account. The invite email lets them set a password.
  let userId: string | null = null;
  let createdNow = false;
  const invite = await priv.auth.admin.inviteUserByEmail(email, { data: { full_name } });
  if (invite.data.user) {
    userId = invite.data.user.id;
    createdNow = true;
  } else if (
    invite.error?.code === "email_exists" ||
    /already/i.test(invite.error?.message ?? "")
  ) {
    try {
      userId = await findAuthUserId(priv, email);
    } catch (e) {
      console.error("[admin/users] lookup failed", (e as Error).message);
    }
  } else if (invite.error) {
    console.error("[admin/users] invite failed", invite.error.code, invite.error.message);
    return {
      ok: false,
      message:
        invite.error.status === 429
          ? "Too many emails sent. Wait a few minutes and try again."
          : "The invitation could not be sent. Check the email settings in Supabase.",
    };
  }
  if (!userId) return { ok: false, message: "The invitation could not be sent. Please try again." };

  // 2. Grant back-office access as the signed-in admin, so RLS and the
  //    database's role rules (only owners manage owners) apply.
  const supabase = await adminClient(SETTINGS_WRITERS);
  const { error } = await supabase
    .from("admin_users")
    .insert({ id: userId, full_name, role, created_by: me.userId });
  if (error) {
    if (createdNow) await priv.auth.admin.deleteUser(userId);
    if (error.code === "23505") {
      return {
        ok: false,
        message: "This person already has access.",
        fieldErrors: { email: "Already has access" },
      };
    }
    return fromDbError(error, "Access could not be granted.");
  }

  if (createdNow) return done(`Invitation sent to ${email}.`);
  // An existing account (e.g. a removed team member, or an earlier invitation
  // that was never accepted) gets no invitation email, so send a password link.
  const failed = await sendPasswordEmail(priv, email);
  return done(
    failed
      ? `${email} already had an account; access granted, but the email failed: ${failed} Use “Send password link” to try again.`
      : `${email} already had an account; access granted and a link to set a password was emailed.`,
  );
}

/** Re-sends a way in: for expired invitations and forgotten passwords. */
export async function sendPasswordLink(_: ActionState, formData: FormData): Promise<ActionState> {
  const me = await requireAdmin(SETTINGS_WRITERS);
  const id = idFrom(formData);
  if (!id) return { ok: false, message: "Unknown user." };
  const supabase = await adminClient(SETTINGS_WRITERS);
  const { data, error } = await supabase.rpc("admin_users_overview");
  if (error) return fromDbError(error);
  const user = data?.find((u) => u.id === id);
  if (!user?.email) return { ok: false, message: "This person no longer has access." };
  if (user.role === "owner" && me.role !== "owner") {
    return { ok: false, message: "Only an owner can manage owner accounts." };
  }
  if (!user.is_active) return { ok: false, message: "Reactivate this person first." };
  const priv = privilegedOrNull();
  if (!priv) return NO_SECRET_KEY;
  const failed = await sendPasswordEmail(priv, user.email);
  if (failed) return { ok: false, message: failed };
  return { ok: true, message: `A link to set a password was emailed to ${user.email}.` };
}

export async function updateAdminUser(_: ActionState, formData: FormData): Promise<ActionState> {
  const supabase = await adminClient(SETTINGS_WRITERS);
  const parsed = adminUserUpdateSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return invalid(parsed.error.issues);
  const { id, ...values } = parsed.data;
  const { data, error } = await supabase
    .from("admin_users")
    .update(values)
    .eq("id", id)
    .select("id");
  if (error) return fromDbError(error);
  if (!data?.length) return { ok: false, message: "This person no longer has access." };
  return done("Saved.");
}

/** Removes back-office access (owners only). The sign-in account itself remains. */
export async function removeAdminUser(_: ActionState, formData: FormData): Promise<ActionState> {
  const supabase = await adminClient(["owner"]);
  const id = idFrom(formData);
  if (!id) return { ok: false, message: "Unknown user." };
  const { data, error } = await supabase.from("admin_users").delete().eq("id", id).select("id");
  if (error) return fromDbError(error, "Access could not be removed.");
  if (!data?.length) return { ok: false, message: "This person no longer has access." };
  return done("Access removed.");
}
