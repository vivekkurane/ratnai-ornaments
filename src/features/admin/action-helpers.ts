import "server-only";
import { refresh, revalidateTag } from "next/cache";
import { CATALOG_TAG } from "@/features/catalog/queries";
import { requireAdmin } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import type { AdminRole } from "@/types/database.types";
import type { ActionState } from "./action-state";
import { issuesToFieldErrors } from "./catalog/schemas";

/** Shared plumbing for back-office server actions. */

export const CATALOG_WRITERS: AdminRole[] = ["owner", "admin", "catalog_manager"];
export const SETTINGS_WRITERS: AdminRole[] = ["owner", "admin"];

/**
 * Re-checks the admin's role on every call (pages are not a security
 * boundary) and returns a client that acts as that admin, so RLS applies.
 */
export async function adminClient(roles: AdminRole[]) {
  await requireAdmin(roles);
  return createClient();
}

type DbError = { code?: string; message?: string } | null;

const UNIQUE_FIELDS: [RegExp, string, string][] = [
  [/products_code_key/, "code", "Another product already uses this code"],
  [/products_slug_key/, "slug", "Another product already uses this slug"],
  [/product_variants_sku_key/, "sku", "Another size/variant already uses this SKU"],
  [/categories_slug_key/, "slug", "Another category already uses this slug"],
  [/collections_slug_key/, "slug", "Another collection already uses this slug"],
  [/purity_grades_code_key/, "code", "Another purity grade already uses this code"],
  [/price_components_code_key/, "code", "Another tax or charge already uses this code"],
  [
    /silver_rates_purity_grade_id_effective_date_key/,
    "effective_date",
    "A rate is already entered for this grade and date. Ask an owner or admin to correct it.",
  ],
];

/** Turns database errors into messages an admin can act on, without internals. */
export function fromDbError(
  error: DbError,
  fallback = "Could not save. Please try again.",
): ActionState {
  const message = error?.message ?? "";
  if (error?.code === "23505") {
    const hit = UNIQUE_FIELDS.find(([re]) => re.test(message));
    if (hit) return { ok: false, message: hit[2], fieldErrors: { [hit[1]]: hit[2] } };
    return { ok: false, message: "That value is already in use." };
  }
  if (error?.code === "23503") {
    return { ok: false, message: "This is still in use, so it cannot be removed." };
  }
  if (error?.code === "42501") return { ok: false, message: "Your role cannot make this change." };
  if (error?.code === "P0002") return { ok: false, message: "This item no longer exists." };
  if (error?.code === "23514" || error?.code === "P0001") {
    if (/stock_qty/.test(message)) {
      return { ok: false, message: "Not enough stock for that change." };
    }
    if (/inside itself|English name|your own|Only an owner/.test(message)) {
      return { ok: false, message: message.replace(/\.?$/, ".") };
    }
    return { ok: false, message: "Some values are not allowed. Check the form and try again." };
  }
  console.error("[admin]", error?.code, message);
  return { ok: false, message: fallback };
}

export function invalid(issues: Parameters<typeof issuesToFieldErrors>[0]): ActionState {
  return {
    ok: false,
    message: "Please correct the highlighted fields.",
    fieldErrors: issuesToFieldErrors(issues),
  };
}

/** Marks cached public data stale and refreshes the current admin page. */
export function saved(message: string, ...tags: string[]): ActionState {
  for (const tag of new Set([CATALOG_TAG, ...tags])) revalidateTag(tag, "max");
  refresh();
  return { ok: true, message };
}

export const idFrom = (formData: FormData, key = "id") => {
  const v = formData.get(key);
  return typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v) ? v : null;
};

export const ENQUIRY_WORKERS: AdminRole[] = ["owner", "admin", "enquiry_manager"];
export const CONTENT_WRITERS: AdminRole[] = ["owner", "admin", "content_editor"];

/** Refreshes the current admin page after a change that no public page shows. */
export function done(message: string): ActionState {
  refresh();
  return { ok: true, message };
}

/** Marks only the given public cache tags stale and refreshes the admin page. */
export function published(message: string, ...tags: string[]): ActionState {
  for (const tag of new Set(tags)) revalidateTag(tag, "max");
  refresh();
  return { ok: true, message };
}
