"use server";

import { formDataToObject } from "@/features/admin/catalog/schemas";
import { PRICING_TAG } from "@/features/pricing/queries";
import type { ActionState } from "../action-state";
import {
  adminClient,
  CATALOG_WRITERS,
  fromDbError,
  idFrom,
  invalid,
  saved,
  SETTINGS_WRITERS,
} from "../action-helpers";
import {
  categoryMakingSchema,
  priceComponentSchema,
  pricingSettingsSchema,
  productPricingSchema,
  purityGradeSchema,
  rateCorrectionSchema,
  rateEntrySchema,
} from "./schemas";

// ---------------------------------------------------------------------------
// Purity grades (catalogue roles)
// ---------------------------------------------------------------------------

export async function savePurityGrade(_: ActionState, formData: FormData): Promise<ActionState> {
  const supabase = await adminClient(CATALOG_WRITERS);
  const parsed = purityGradeSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return invalid(parsed.error.issues);
  const { id, ...values } = parsed.data;
  const { error } = id
    ? await supabase.from("purity_grades").update(values).eq("id", id)
    : await supabase.from("purity_grades").insert(values);
  if (error) return fromDbError(error);
  return saved(id ? "Purity grade saved." : "Purity grade added.", PRICING_TAG);
}

export async function deletePurityGrade(_: ActionState, formData: FormData): Promise<ActionState> {
  const supabase = await adminClient(CATALOG_WRITERS);
  const id = idFrom(formData);
  if (!id) return { ok: false, message: "Unknown purity grade." };
  const [{ count: products }, { count: rates }] = await Promise.all([
    supabase
      .from("products")
      .select("id", { count: "exact", head: true })
      .eq("purity_grade_id", id),
    supabase
      .from("silver_rates")
      .select("id", { count: "exact", head: true })
      .eq("purity_grade_id", id),
  ]);
  if (products || rates) {
    return {
      ok: false,
      message: "Products or silver rates use this grade. Mark it inactive instead.",
    };
  }
  const { error } = await supabase.from("purity_grades").delete().eq("id", id);
  if (error) return fromDbError(error, "Could not delete the purity grade.");
  return saved("Purity grade deleted.", PRICING_TAG);
}

// ---------------------------------------------------------------------------
// Silver rates (entry: catalogue roles; correction: owner/admin)
// ---------------------------------------------------------------------------

export async function enterSilverRates(_: ActionState, formData: FormData): Promise<ActionState> {
  const supabase = await adminClient(CATALOG_WRITERS);
  const parsed = rateEntrySchema.safeParse(formDataToObject(formData));
  if (!parsed.success) {
    const formIssue = parsed.error.issues.find((i) => i.path[0] === "form");
    return formIssue ? { ok: false, message: formIssue.message } : invalid(parsed.error.issues);
  }
  const { effective_date, source, notes, rows } = parsed.data;

  const { error } = await supabase
    .from("silver_rates")
    .insert(rows.map((r) => ({ ...r, effective_date, source, notes })));
  if (error) return fromDbError(error, "Could not save the rates.");
  return saved(
    `${rows.length} rate${rows.length > 1 ? "s" : ""} saved for ${effective_date}.`,
    PRICING_TAG,
  );
}

export async function correctSilverRate(_: ActionState, formData: FormData): Promise<ActionState> {
  const supabase = await adminClient(SETTINGS_WRITERS);
  const parsed = rateCorrectionSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return invalid(parsed.error.issues);
  const { id, rate_per_gram, notes: reason } = parsed.data;

  // Keep the original notes; append the reason for the correction, if given.
  let notes: string | undefined;
  if (reason) {
    const { data: current, error: readError } = await supabase
      .from("silver_rates")
      .select("notes")
      .eq("id", id)
      .maybeSingle();
    if (readError) return fromDbError(readError);
    const combined = current?.notes
      ? `${current.notes} · Corrected: ${reason}`
      : `Corrected: ${reason}`;
    notes = combined.length > 500 ? `…${combined.slice(-499)}` : combined;
  }

  const { data, error } = await supabase
    .from("silver_rates")
    .update(notes === undefined ? { rate_per_gram } : { rate_per_gram, notes })
    .eq("id", id)
    .select("id");
  if (error) return fromDbError(error);
  if (!data?.length) return { ok: false, message: "Your role cannot correct rates." };
  return saved("Rate corrected. The change is recorded in the audit log.", PRICING_TAG);
}

export async function deleteSilverRate(_: ActionState, formData: FormData): Promise<ActionState> {
  const supabase = await adminClient(SETTINGS_WRITERS);
  const id = idFrom(formData);
  if (!id) return { ok: false, message: "Unknown rate." };
  const { data, error } = await supabase.from("silver_rates").delete().eq("id", id).select("id");
  if (error) return fromDbError(error, "Could not delete the rate.");
  if (!data?.length) return { ok: false, message: "Your role cannot delete rates." };
  return saved("Rate deleted.", PRICING_TAG);
}

// ---------------------------------------------------------------------------
// Making charges (catalogue roles)
// ---------------------------------------------------------------------------

export async function saveCategoryMaking(_: ActionState, formData: FormData): Promise<ActionState> {
  const supabase = await adminClient(CATALOG_WRITERS);
  const parsed = categoryMakingSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return invalid(parsed.error.issues);
  const { error } = await supabase
    .from("categories")
    .update({
      default_making_charge_type: parsed.data.making_charge_type,
      default_making_charge_value: parsed.data.making_charge_value,
    })
    .eq("id", parsed.data.id);
  if (error) return fromDbError(error);
  return saved("Category making charge saved.", PRICING_TAG);
}

export async function saveProductPricing(_: ActionState, formData: FormData): Promise<ActionState> {
  const supabase = await adminClient(CATALOG_WRITERS);
  const parsed = productPricingSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return invalid(parsed.error.issues);
  const { id, ...values } = parsed.data;
  const { error } = await supabase.from("products").update(values).eq("id", id);
  if (error) return fromDbError(error);
  return saved("Pricing saved.", PRICING_TAG);
}

// ---------------------------------------------------------------------------
// Taxes, charges and price display settings (owner/admin)
// ---------------------------------------------------------------------------

export async function savePriceComponent(_: ActionState, formData: FormData): Promise<ActionState> {
  const supabase = await adminClient(SETTINGS_WRITERS);
  const parsed = priceComponentSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return invalid(parsed.error.issues);
  const { id, ...values } = parsed.data;
  const { error } = id
    ? await supabase.from("price_components").update(values).eq("id", id)
    : await supabase.from("price_components").insert(values);
  if (error) return fromDbError(error);
  return saved(id ? "Saved." : "Added.", PRICING_TAG);
}

export async function deletePriceComponent(
  _: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const supabase = await adminClient(SETTINGS_WRITERS);
  const id = idFrom(formData);
  if (!id) return { ok: false, message: "Unknown item." };
  const { error } = await supabase.from("price_components").delete().eq("id", id);
  if (error) return fromDbError(error, "Could not delete.");
  return saved("Deleted.", PRICING_TAG);
}

export async function savePricingSettings(
  _: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const supabase = await adminClient(SETTINGS_WRITERS);
  const parsed = pricingSettingsSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return invalid(parsed.error.issues);
  const { data, error } = await supabase
    .from("business_settings")
    .update(parsed.data)
    .eq("id", 1)
    .select("id");
  if (error) return fromDbError(error);
  if (!data?.length) return { ok: false, message: "Your role cannot change these settings." };
  return saved(
    parsed.data.prices_globally_enabled
      ? "Settings saved. Calculated prices are ON for products set to show them."
      : "Settings saved. Calculated prices are OFF across the site.",
    PRICING_TAG,
  );
}
