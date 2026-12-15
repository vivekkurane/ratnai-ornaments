import "server-only";
import { indiaToday, type MakingCharge, type PriceComponent } from "@/features/pricing/calculate";
import { createClient } from "@/lib/supabase/server";
import type { LocaleCode, PriceDisplayMode } from "@/types/database.types";

/** Back-office pricing reads (signed-in admin's session; RLS applies). */

type Tr = { locale: LocaleCode; name: string };
const enName = (rows: Tr[] | null | undefined) =>
  rows?.find((r) => r.locale === "en")?.name ?? rows?.[0]?.name ?? "(untitled)";

export type AdminPurityGrade = {
  id: string;
  code: string;
  purityPercent: number;
  label: string;
  isActive: boolean;
  sortOrder: number;
  productCount: number;
  rateCount: number;
};

export async function getAdminPurityGrades(): Promise<AdminPurityGrade[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("purity_grades")
    .select(
      "id, code, purity_percent, label, is_active, sort_order, products(count), silver_rates(count)",
    )
    .order("sort_order")
    .order("code", { ascending: false })
    .overrideTypes<
      {
        id: string;
        code: string;
        purity_percent: number;
        label: string;
        is_active: boolean;
        sort_order: number;
        products: { count: number }[];
        silver_rates: { count: number }[];
      }[],
      { merge: false }
    >();
  if (error) throw error;
  return (data ?? []).map((g) => ({
    id: g.id,
    code: g.code,
    purityPercent: Number(g.purity_percent),
    label: g.label,
    isActive: g.is_active,
    sortOrder: g.sort_order,
    productCount: g.products?.[0]?.count ?? 0,
    rateCount: g.silver_rates?.[0]?.count ?? 0,
  }));
}

export type RateRow = {
  id: string;
  gradeId: string;
  gradeCode: string;
  ratePerGram: number;
  effectiveDate: string;
  source: string | null;
  notes: string | null;
  createdAt: string;
};

export async function getRateHistory(limit = 120): Promise<RateRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("silver_rates")
    .select(
      "id, purity_grade_id, rate_per_gram, effective_date, source, notes, created_at, purity_grades(code)",
    )
    .order("effective_date", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(limit)
    .overrideTypes<
      {
        id: string;
        purity_grade_id: string;
        rate_per_gram: number;
        effective_date: string;
        source: string | null;
        notes: string | null;
        created_at: string;
        purity_grades: { code: string } | null;
      }[],
      { merge: false }
    >();
  if (error) throw error;
  return (data ?? []).map((r) => ({
    id: r.id,
    gradeId: r.purity_grade_id,
    gradeCode: r.purity_grades?.code ?? "?",
    ratePerGram: Number(r.rate_per_gram),
    effectiveDate: r.effective_date,
    source: r.source,
    notes: r.notes,
    createdAt: r.created_at,
  }));
}

export type AdminPriceComponent = PriceComponent & { id: string; isActive: boolean };

export async function getPriceComponents(): Promise<AdminPriceComponent[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("price_components")
    .select(
      "id, code, name, kind, method, base, value, is_active, sort_order, valid_from, valid_to",
    )
    .order("kind")
    .order("sort_order")
    .order("code");
  if (error) throw error;
  return (data ?? []).map((c) => ({
    id: c.id,
    code: c.code,
    name: c.name,
    kind: c.kind,
    method: c.method,
    base: c.base,
    value: Number(c.value),
    isActive: c.is_active,
    sortOrder: c.sort_order,
    validFrom: c.valid_from,
    validTo: c.valid_to,
  }));
}

export type PricingSettings = {
  pricesEnabled: boolean;
  rounding: "none" | "nearest_1" | "nearest_10";
  showBreakup: boolean;
  staleDays: number;
  defaultDisplayMode: PriceDisplayMode;
};

export async function getPricingSettings(): Promise<PricingSettings> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("business_settings")
    .select(
      "prices_globally_enabled, price_rounding, show_price_breakup, rate_staleness_days, default_price_display_mode",
    )
    .eq("id", 1)
    .maybeSingle();
  if (error) throw error;
  return {
    pricesEnabled: data?.prices_globally_enabled ?? false,
    rounding: data?.price_rounding ?? "nearest_1",
    showBreakup: data?.show_price_breakup ?? true,
    staleDays: data?.rate_staleness_days ?? 1,
    defaultDisplayMode: data?.default_price_display_mode ?? "request_price",
  };
}

export type CategoryMaking = {
  id: string;
  name: string;
  isActive: boolean;
  making: MakingCharge | null;
};

export async function getCategoryMakingCharges(): Promise<CategoryMaking[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("categories")
    .select(
      "id, slug, is_active, default_making_charge_type, default_making_charge_value, category_translations(locale, name)",
    )
    .order("sort_order")
    .order("slug")
    .overrideTypes<
      {
        id: string;
        slug: string;
        is_active: boolean;
        default_making_charge_type: MakingCharge["type"] | null;
        default_making_charge_value: number | null;
        category_translations: Tr[];
      }[],
      { merge: false }
    >();
  if (error) throw error;
  return (data ?? []).map((c) => ({
    id: c.id,
    name: enName(c.category_translations),
    isActive: c.is_active,
    making:
      c.default_making_charge_type && c.default_making_charge_value !== null
        ? { type: c.default_making_charge_type, value: Number(c.default_making_charge_value) }
        : null,
  }));
}

export type ProductPricingRow = {
  id: string;
  code: string;
  name: string;
  status: string;
  categoryId: string | null;
  displayMode: PriceDisplayMode;
  making: MakingCharge | null;
};

/** Products that override the category making charge or show calculated prices. */
export async function getProductPricingRows(): Promise<ProductPricingRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("products")
    .select(
      "id, code, status, category_id, price_display_mode, making_charge_type, making_charge_value, product_translations(locale, name)",
    )
    .or("making_charge_type.not.is.null,price_display_mode.eq.calculated")
    .order("code")
    .limit(1000)
    .overrideTypes<
      {
        id: string;
        code: string;
        status: string;
        category_id: string | null;
        price_display_mode: PriceDisplayMode;
        making_charge_type: MakingCharge["type"] | null;
        making_charge_value: number | null;
        product_translations: Tr[];
      }[],
      { merge: false }
    >();
  if (error) throw error;
  return (data ?? []).map((p) => ({
    id: p.id,
    code: p.code,
    name: enName(p.product_translations),
    status: p.status,
    categoryId: p.category_id,
    displayMode: p.price_display_mode,
    making:
      p.making_charge_type && p.making_charge_value !== null
        ? { type: p.making_charge_type, value: Number(p.making_charge_value) }
        : null,
  }));
}

export type AdminPriceContext = {
  today: string;
  settings: PricingSettings;
  grades: {
    id: string;
    isActive: boolean;
    rate: { perGram: number; effectiveDate: string } | null;
  }[];
  components: PriceComponent[];
};

/** Everything the price preview needs, read as the admin (works even while prices are off). */
export async function getAdminPriceContext(): Promise<AdminPriceContext> {
  const supabase = await createClient();
  const today = indiaToday();
  const [settings, grades, components, rates] = await Promise.all([
    getPricingSettings(),
    supabase.from("purity_grades").select("id, is_active"),
    getPriceComponents(),
    supabase
      .from("silver_rates")
      .select("purity_grade_id, rate_per_gram, effective_date")
      .lte("effective_date", today)
      .order("effective_date", { ascending: false })
      .limit(500),
  ]);
  if (grades.error) throw grades.error;
  if (rates.error) throw rates.error;
  const latest = new Map<string, { perGram: number; effectiveDate: string }>();
  for (const r of rates.data ?? []) {
    if (!latest.has(r.purity_grade_id)) {
      latest.set(r.purity_grade_id, {
        perGram: Number(r.rate_per_gram),
        effectiveDate: r.effective_date,
      });
    }
  }
  return {
    today,
    settings,
    grades: (grades.data ?? []).map((g) => ({
      id: g.id,
      isActive: g.is_active,
      rate: latest.get(g.id) ?? null,
    })),
    components: components.filter((c) => c.isActive),
  };
}
