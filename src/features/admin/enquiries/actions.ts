"use server";

import { formDataToObject } from "@/features/admin/catalog/schemas";
import type { ActionState } from "../action-state";
import {
  adminClient,
  done,
  ENQUIRY_WORKERS,
  fromDbError,
  idFrom,
  invalid,
} from "../action-helpers";
import { noteSchema, workflowSchema } from "./schemas";

export async function updateEnquiryWorkflow(
  _: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const supabase = await adminClient(ENQUIRY_WORKERS);
  const parsed = workflowSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return invalid(parsed.error.issues);
  const { id, status, assigned_to } = parsed.data;

  if (assigned_to) {
    const { data: staff, error } = await supabase.rpc("admin_user_directory");
    if (error) return fromDbError(error);
    const member = staff?.find((s) => s.id === assigned_to);
    if (!member?.is_active || !ENQUIRY_WORKERS.includes(member.role)) {
      return {
        ok: false,
        message: "Choose an active team member who handles enquiries.",
        fieldErrors: { assigned_to: "Not available" },
      };
    }
  }

  const { data, error } = await supabase
    .from("enquiries")
    .update({ status, assigned_to })
    .eq("id", id)
    .select("id");
  if (error) return fromDbError(error);
  if (!data?.length) return { ok: false, message: "This enquiry no longer exists." };
  return done("Enquiry updated.");
}

export async function addEnquiryNote(_: ActionState, formData: FormData): Promise<ActionState> {
  const supabase = await adminClient(ENQUIRY_WORKERS);
  const parsed = noteSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return invalid(parsed.error.issues);
  // author_id defaults to the signed-in user; RLS insists on it.
  const { error } = await supabase.from("enquiry_notes").insert(parsed.data);
  if (error) return fromDbError(error, "Could not add the note.");
  return done("Note added.");
}

export async function deleteEnquiryNote(_: ActionState, formData: FormData): Promise<ActionState> {
  const supabase = await adminClient(ENQUIRY_WORKERS);
  const id = idFrom(formData);
  if (!id) return { ok: false, message: "Unknown note." };
  const { data, error } = await supabase.from("enquiry_notes").delete().eq("id", id).select("id");
  if (error) return fromDbError(error, "Could not delete the note.");
  if (!data?.length)
    return { ok: false, message: "Only the note's author or an owner can delete it." };
  return done("Note deleted.");
}
