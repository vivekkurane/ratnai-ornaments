import "server-only";
import type { MakingCharge } from "@/features/pricing/calculate";
import { resolveImageUrl } from "@/features/catalog/images";
import { createClient } from "@/lib/supabase/server";
import type {
  AvailabilityStatus,
  EnquiryStatus,
  EnquiryType,
  InventoryReason,
  LocaleCode,
  PublishStatus,
} from "@/types/database.types";

/**
 * Back-office reads. Uses the signed-in admin's session, so Row Level
 * Security decides what each role may see. Never cached: admins must always
 * see the current state.
 */

type Tr = { locale: LocaleCode; name: string };
const enName = (rows: Tr[] | null | undefined) =>
  rows?.find((r) => r.locale === "en")?.name ?? rows?.[0]?.name ?? "(untitled)";

export type TranslationMap<T> = Partial<Record<LocaleCode, T>>;
const byLocale = <T extends { locale: LocaleCode }>(rows: T[] | null | undefined) =>
  Object.fromEntries((rows ?? []).map((r) => [r.locale, r])) as TranslationMap<T>;

async function fetchAll<T>(
  query: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>,
): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await query(from, from + 999);
    if (error) throw error;
    out.push(...(data ?? []));
    if (!data || data.length < 1000) return out;
  }
}

// ---------------------------------------------------------------------------
// Categories & collections
// ---------------------------------------------------------------------------

type CategoryTr = {
  locale: LocaleCode;
  name: string;
  description: string | null;
  seo_title: string | null;
  seo_description: string | null;
};

export type AdminCategory = {
  id: string;
  slug: string;
  parentId: string | null;
  sortOrder: number;
  isActive: boolean;
  name: string;
  productCount: number;
  translations: TranslationMap<CategoryTr>;
};

export async function getAdminCategories(): Promise<AdminCategory[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("categories")
    .select(
      "id, slug, parent_id, sort_order, is_active, category_translations(locale, name, description, seo_title, seo_description), products(count)",
    )
    .order("sort_order")
    .order("slug")
    .overrideTypes<
      {
        id: string;
        slug: string;
        parent_id: string | null;
        sort_order: number;
        is_active: boolean;
        category_translations: CategoryTr[];
        products: { count: number }[];
      }[],
      { merge: false }
    >();
  if (error) throw error;
  return (data ?? []).map((c) => ({
    id: c.id,
    slug: c.slug,
    parentId: c.parent_id,
    sortOrder: c.sort_order,
    isActive: c.is_active,
    name: enName(c.category_translations),
    productCount: c.products?.[0]?.count ?? 0,
    translations: byLocale(c.category_translations),
  }));
}

type CollectionTr = CategoryTr & { tagline: string | null };

export type AdminCollection = {
  id: string;
  slug: string;
  sortOrder: number;
  isActive: boolean;
  name: string;
  productCount: number;
  translations: TranslationMap<CollectionTr>;
};

export async function getAdminCollections(): Promise<AdminCollection[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("collections")
    .select(
      "id, slug, sort_order, is_active, collection_translations(locale, name, tagline, description, seo_title, seo_description), product_collections(count)",
    )
    .order("sort_order")
    .order("slug")
    .overrideTypes<
      {
        id: string;
        slug: string;
        sort_order: number;
        is_active: boolean;
        collection_translations: CollectionTr[];
        product_collections: { count: number }[];
      }[],
      { merge: false }
    >();
  if (error) throw error;
  return (data ?? []).map((c) => ({
    id: c.id,
    slug: c.slug,
    sortOrder: c.sort_order,
    isActive: c.is_active,
    name: enName(c.collection_translations),
    productCount: c.product_collections?.[0]?.count ?? 0,
    translations: byLocale(c.collection_translations),
  }));
}

export type PurityGradeOption = { id: string; code: string; label: string; isActive: boolean };

export async function getPurityGrades(): Promise<PurityGradeOption[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("purity_grades")
    .select("id, code, label, is_active")
    .order("sort_order");
  if (error) throw error;
  return (data ?? []).map((g) => ({
    id: g.id,
    code: g.code,
    label: g.label,
    isActive: g.is_active,
  }));
}

// ---------------------------------------------------------------------------
// Products
// ---------------------------------------------------------------------------

export type AdminProductRow = {
  id: string;
  code: string;
  slug: string;
  name: string;
  status: PublishStatus;
  availability: AvailabilityStatus;
  categoryId: string | null;
  isFeatured: boolean;
  variantCount: number;
  stockTotal: number;
  thumbnail: string | null;
  thumbnailIsPlaceholder: boolean;
  missingLocales: LocaleCode[];
  searchText: string;
  updatedAt: string;
};

export async function getAdminProducts(): Promise<AdminProductRow[]> {
  const supabase = await createClient();
  type Row = {
    id: string;
    code: string;
    slug: string;
    status: PublishStatus;
    availability: AvailabilityStatus;
    category_id: string | null;
    is_featured: boolean;
    updated_at: string;
    product_translations: Tr[];
    product_images: { storage_path: string; is_primary: boolean; is_placeholder: boolean }[];
    product_variants: { stock_qty: number }[];
  };
  const rows = await fetchAll<Row>((from, to) =>
    supabase
      .from("products")
      .select(
        "id, code, slug, status, availability, category_id, is_featured, updated_at, product_translations(locale, name), product_images(storage_path, is_primary, is_placeholder), product_variants(stock_qty)",
      )
      .order("updated_at", { ascending: false })
      .range(from, to)
      .overrideTypes<Row[], { merge: false }>(),
  );

  return rows.map((p) => {
    const primary = p.product_images.find((i) => i.is_primary) ?? p.product_images[0];
    const locales = new Set(p.product_translations.map((t) => t.locale));
    return {
      id: p.id,
      code: p.code,
      slug: p.slug,
      name: enName(p.product_translations),
      status: p.status,
      availability: p.availability,
      categoryId: p.category_id,
      isFeatured: p.is_featured,
      variantCount: p.product_variants.length,
      stockTotal: p.product_variants.reduce((n, v) => n + v.stock_qty, 0),
      thumbnail: primary ? resolveImageUrl(primary.storage_path) : null,
      thumbnailIsPlaceholder: primary?.is_placeholder ?? true,
      missingLocales: (["mr", "hi"] as const).filter((l) => !locales.has(l)),
      searchText: [p.code, p.slug, ...p.product_translations.map((t) => t.name)]
        .join(" ")
        .toLowerCase(),
      updatedAt: p.updated_at,
    };
  });
}

type ProductTr = {
  locale: LocaleCode;
  name: string;
  short_description: string | null;
  description: string | null;
  care_instructions: string | null;
  seo_title: string | null;
  seo_description: string | null;
};

export type AdminVariant = {
  id: string;
  sku: string;
  sizeLabel: string | null;
  variantLabel: string | null;
  grossWeight: number | null;
  netWeight: number | null;
  availability: AvailabilityStatus | null;
  stockQty: number;
  isActive: boolean;
  sortOrder: number;
  making: MakingCharge | null;
};

export type AdminImage = {
  id: string;
  storagePath: string;
  url: string;
  width: number | null;
  height: number | null;
  isPrimary: boolean;
  isPlaceholder: boolean;
  sortOrder: number;
  alt: Partial<Record<LocaleCode, string>>;
};

export type PriceDisplayMode = "request_price" | "calculated" | "hidden";

export function toMaking(
  type: MakingCharge["type"] | null,
  value: number | string | null,
): MakingCharge | null {
  return type && value !== null ? { type, value: Number(value) } : null;
}

export type AdminProduct = {
  id: string;
  code: string;
  slug: string;
  categoryId: string | null;
  status: PublishStatus;
  availability: AvailabilityStatus;
  purityGradeId: string | null;
  purityVerified: boolean;
  grossWeight: number | null;
  netWeight: number | null;
  weightToleranceNote: string | null;
  isFeatured: boolean;
  isCustomisable: boolean;
  minOrderQtyWholesale: number | null;
  sortOrder: number;
  priceDisplayMode: PriceDisplayMode;
  making: MakingCharge | null;
  publishedAt: string | null;
  updatedAt: string;
  translations: TranslationMap<ProductTr>;
  collectionIds: string[];
  variants: AdminVariant[];
  images: AdminImage[];
};

export async function getAdminProduct(id: string): Promise<AdminProduct | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await createClient();
  const { data: p, error } = await supabase
    .from("products")
    .select(
      `id, code, slug, category_id, status, availability, purity_grade_id, purity_verified,
       gross_weight_g, net_weight_g, weight_tolerance_note, is_featured, is_customisable,
       min_order_qty_wholesale, sort_order, published_at, updated_at,
       price_display_mode, making_charge_type, making_charge_value,
       product_translations(locale, name, short_description, description, care_instructions, seo_title, seo_description),
       product_collections(collection_id),
       product_variants(id, sku, size_label, variant_label, gross_weight_g, net_weight_g, availability, stock_qty, is_active, sort_order, making_charge_type, making_charge_value),
       product_images(id, storage_path, width, height, is_primary, is_placeholder, sort_order, alt_text)`,
    )
    .eq("id", id)
    .maybeSingle()
    .overrideTypes<
      {
        id: string;
        code: string;
        slug: string;
        category_id: string | null;
        status: PublishStatus;
        availability: AvailabilityStatus;
        purity_grade_id: string | null;
        purity_verified: boolean;
        gross_weight_g: number | null;
        net_weight_g: number | null;
        weight_tolerance_note: string | null;
        is_featured: boolean;
        is_customisable: boolean;
        min_order_qty_wholesale: number | null;
        sort_order: number;
        published_at: string | null;
        updated_at: string;
        price_display_mode: PriceDisplayMode;
        making_charge_type: MakingCharge["type"] | null;
        making_charge_value: number | null;
        product_translations: ProductTr[];
        product_collections: { collection_id: string }[];
        product_variants: {
          id: string;
          sku: string;
          size_label: string | null;
          variant_label: string | null;
          gross_weight_g: number | null;
          net_weight_g: number | null;
          availability: AvailabilityStatus | null;
          stock_qty: number;
          is_active: boolean;
          sort_order: number;
          making_charge_type: MakingCharge["type"] | null;
          making_charge_value: number | null;
        }[];
        product_images: {
          id: string;
          storage_path: string;
          width: number | null;
          height: number | null;
          is_primary: boolean;
          is_placeholder: boolean;
          sort_order: number;
          alt_text: Record<string, string> | null;
        }[];
      },
      { merge: false }
    >();
  if (error) throw error;
  if (!p) return null;

  return {
    id: p.id,
    code: p.code,
    slug: p.slug,
    categoryId: p.category_id,
    status: p.status,
    availability: p.availability,
    purityGradeId: p.purity_grade_id,
    purityVerified: p.purity_verified,
    grossWeight: p.gross_weight_g,
    netWeight: p.net_weight_g,
    weightToleranceNote: p.weight_tolerance_note,
    isFeatured: p.is_featured,
    isCustomisable: p.is_customisable,
    minOrderQtyWholesale: p.min_order_qty_wholesale,
    sortOrder: p.sort_order,
    priceDisplayMode: p.price_display_mode,
    making: toMaking(p.making_charge_type, p.making_charge_value),
    publishedAt: p.published_at,
    updatedAt: p.updated_at,
    translations: byLocale(p.product_translations),
    collectionIds: p.product_collections.map((c) => c.collection_id),
    variants: p.product_variants
      .map((v) => ({
        id: v.id,
        sku: v.sku,
        sizeLabel: v.size_label,
        variantLabel: v.variant_label,
        grossWeight: v.gross_weight_g,
        netWeight: v.net_weight_g,
        availability: v.availability,
        stockQty: v.stock_qty,
        isActive: v.is_active,
        sortOrder: v.sort_order,
        making: toMaking(v.making_charge_type, v.making_charge_value),
      }))
      .sort((a, b) => a.sortOrder - b.sortOrder || a.sku.localeCompare(b.sku)),
    images: p.product_images
      .map((i) => ({
        id: i.id,
        storagePath: i.storage_path,
        url: resolveImageUrl(i.storage_path),
        width: i.width,
        height: i.height,
        isPrimary: i.is_primary,
        isPlaceholder: i.is_placeholder,
        sortOrder: i.sort_order,
        alt: (i.alt_text ?? {}) as AdminImage["alt"],
      }))
      .sort((a, b) => a.sortOrder - b.sortOrder),
  };
}

// ---------------------------------------------------------------------------
// Inventory
// ---------------------------------------------------------------------------

export const LOW_STOCK_THRESHOLD = 2;

export type InventoryRow = {
  variantId: string;
  productId: string;
  productCode: string;
  productName: string;
  productStatus: PublishStatus;
  sku: string;
  label: string;
  stockQty: number;
  isActive: boolean;
};

export async function getInventory(): Promise<InventoryRow[]> {
  const supabase = await createClient();
  type Row = {
    id: string;
    sku: string;
    size_label: string | null;
    variant_label: string | null;
    stock_qty: number;
    is_active: boolean;
    products: {
      id: string;
      code: string;
      status: PublishStatus;
      product_translations: Tr[];
    } | null;
  };
  const rows = await fetchAll<Row>((from, to) =>
    supabase
      .from("product_variants")
      .select(
        "id, sku, size_label, variant_label, stock_qty, is_active, products(id, code, status, product_translations(locale, name))",
      )
      .order("sku")
      .range(from, to)
      .overrideTypes<Row[], { merge: false }>(),
  );
  return rows
    .filter((r) => r.products)
    .map((r) => ({
      variantId: r.id,
      productId: r.products!.id,
      productCode: r.products!.code,
      productName: enName(r.products!.product_translations),
      productStatus: r.products!.status,
      sku: r.sku,
      label: [r.size_label, r.variant_label].filter(Boolean).join(" · "),
      stockQty: r.stock_qty,
      isActive: r.is_active,
    }));
}

export type MovementRow = {
  id: number;
  sku: string;
  quantityChange: number;
  reason: InventoryReason;
  reference: string | null;
  note: string | null;
  createdAt: string;
};

export async function getRecentMovements(limit = 50): Promise<MovementRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("inventory_movements")
    .select("id, quantity_change, reason, reference, note, created_at, product_variants(sku)")
    .order("created_at", { ascending: false })
    .limit(limit)
    .overrideTypes<
      {
        id: number;
        quantity_change: number;
        reason: InventoryReason;
        reference: string | null;
        note: string | null;
        created_at: string;
        product_variants: { sku: string } | null;
      }[],
      { merge: false }
    >();
  if (error) throw error;
  return (data ?? []).map((m) => ({
    id: m.id,
    sku: m.product_variants?.sku ?? "(deleted)",
    quantityChange: m.quantity_change,
    reason: m.reason,
    reference: m.reference,
    note: m.note,
    createdAt: m.created_at,
  }));
}

// ---------------------------------------------------------------------------
// Dashboard
// ---------------------------------------------------------------------------

export type DashboardData = {
  products: { published: number; draft: number; archived: number };
  lowStock: number;
  silverRate: { effectiveDate: string } | null;
  enquiries: {
    open: number;
    recent: {
      id: string;
      reference: string;
      type: EnquiryType;
      name: string;
      status: EnquiryStatus;
      createdAt: string;
    }[];
  } | null;
};

export async function getDashboard(canSeeEnquiries: boolean): Promise<DashboardData> {
  const supabase = await createClient();
  const count = async (status: PublishStatus) => {
    const { count: n } = await supabase
      .from("products")
      .select("id", { count: "exact", head: true })
      .eq("status", status);
    return n ?? 0;
  };

  const [published, draft, archived, lowStock, rate, enquiries] = await Promise.all([
    count("published"),
    count("draft"),
    count("archived"),
    supabase
      .from("product_variants")
      .select("id", { count: "exact", head: true })
      .eq("is_active", true)
      .lte("stock_qty", LOW_STOCK_THRESHOLD)
      .then((r) => r.count ?? 0),
    supabase
      .from("silver_rates")
      .select("effective_date")
      .order("effective_date", { ascending: false })
      .limit(1)
      .maybeSingle()
      .then((r) => (r.data ? { effectiveDate: r.data.effective_date } : null)),
    canSeeEnquiries ? getEnquirySummary() : Promise.resolve(null),
  ]);

  return { products: { published, draft, archived }, lowStock, silverRate: rate, enquiries };
}

async function getEnquirySummary(): Promise<DashboardData["enquiries"]> {
  const supabase = await createClient();
  const [open, recent] = await Promise.all([
    supabase
      .from("enquiries")
      .select("id", { count: "exact", head: true })
      .in("status", ["new", "in_progress", "quoted"]),
    supabase
      .from("enquiries")
      .select("id, reference, type, name, status, created_at")
      .order("created_at", { ascending: false })
      .limit(5),
  ]);
  return {
    open: open.count ?? 0,
    recent: (recent.data ?? []).map((e) => ({
      id: e.id,
      reference: e.reference,
      type: e.type,
      name: e.name,
      status: e.status,
      createdAt: e.created_at,
    })),
  };
}
