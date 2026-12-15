import "server-only";
import { createPublicClient } from "@/lib/supabase/public";
import type {
  AvailabilityStatus,
  Json,
  LocaleCode,
  PriceDisplayMode,
} from "@/types/database.types";
import type {
  CatalogEntry,
  CatalogRepository,
  Localized,
  RawCategory,
  RawCollection,
  RawImage,
  RawProductDetail,
} from "./types";

/*
 * Reads run as the anonymous role: RLS limits rows to published/active data and
 * column grants hide commercial fields, so selects list public columns only.
 */

const PAGE = 1000; // PostgREST default max rows per request

type ImageRow = {
  storage_path: string;
  is_primary: boolean;
  is_placeholder: boolean;
  sort_order: number;
  alt_text: Json;
  width: number | null;
  height: number | null;
};

type EntryRow = {
  id: string;
  code: string;
  slug: string;
  category_id: string | null;
  availability: AvailabilityStatus;
  is_featured: boolean;
  is_customisable: boolean;
  sort_order: number;
  published_at: string | null;
  net_weight_g: number | null;
  product_translations: { locale: LocaleCode; name: string; short_description: string | null }[];
  product_collections: { collections: { slug: string } | null }[];
  product_images: ImageRow[];
};

type DetailRow = Omit<EntryRow, "product_translations"> & {
  gross_weight_g: number | null;
  weight_tolerance_note: string | null;
  price_display_mode: PriceDisplayMode;
  purity_verified: boolean;
  purity_grades: { code: string; label: string; purity_percent: number; is_active: boolean } | null;
  product_translations: {
    locale: LocaleCode;
    name: string;
    short_description: string | null;
    description: string | null;
    care_instructions: string | null;
    seo_title: string | null;
    seo_description: string | null;
  }[];
  product_variants: {
    id: string;
    sku: string;
    size_label: string | null;
    variant_label: string | null;
    net_weight_g: number | null;
    gross_weight_g: number | null;
    availability: AvailabilityStatus | null;
    is_active: boolean;
    sort_order: number;
  }[];
};

const ENTRY_COLUMNS = `
  id, code, slug, category_id, availability, is_featured, is_customisable, sort_order,
  published_at, net_weight_g,
  product_translations ( locale, name, short_description ),
  product_collections ( collections ( slug ) ),
  product_images ( storage_path, is_primary, is_placeholder, sort_order, alt_text, width, height )
`;

const DETAIL_COLUMNS = `
  id, code, slug, category_id, availability, is_featured, is_customisable, sort_order,
  published_at, net_weight_g, gross_weight_g, weight_tolerance_note, price_display_mode,
  purity_verified,
  purity_grades ( code, label, purity_percent, is_active ),
  product_translations ( locale, name, short_description, description, care_instructions, seo_title, seo_description ),
  product_collections ( collections ( slug ) ),
  product_images ( storage_path, is_primary, is_placeholder, sort_order, alt_text, width, height ),
  product_variants ( id, sku, size_label, variant_label, net_weight_g, gross_weight_g, availability, is_active, sort_order )
`;

function toRawImage(row: ImageRow): RawImage {
  const alt =
    row.alt_text && typeof row.alt_text === "object" && !Array.isArray(row.alt_text)
      ? (Object.fromEntries(
          Object.entries(row.alt_text).filter(([, v]) => typeof v === "string"),
        ) as Localized<string>)
      : {};
  return {
    path: row.storage_path,
    isPlaceholder: row.is_placeholder,
    alt,
    width: row.width,
    height: row.height,
  };
}

function sortImages(rows: ImageRow[]): ImageRow[] {
  return [...rows].sort(
    (a, b) => Number(b.is_primary) - Number(a.is_primary) || a.sort_order - b.sort_order,
  );
}

function toEntry(row: EntryRow): CatalogEntry {
  const images = sortImages(row.product_images ?? []);
  return {
    id: row.id,
    code: row.code,
    slug: row.slug,
    categoryId: row.category_id,
    collectionSlugs: (row.product_collections ?? [])
      .map((pc) => pc.collections?.slug)
      .filter((s): s is string => Boolean(s)),
    availability: row.availability,
    isFeatured: row.is_featured,
    isCustomisable: row.is_customisable,
    sortOrder: row.sort_order,
    publishedAt: row.published_at,
    netWeightG: row.net_weight_g,
    text: Object.fromEntries(
      (row.product_translations ?? []).map((t) => [
        t.locale,
        { name: t.name, shortDescription: t.short_description },
      ]),
    ),
    primaryImage: images[0] ? toRawImage(images[0]) : null,
  };
}

function fail(context: string, error: { message: string }): never {
  throw new Error(`[catalog] ${context}: ${error.message}`);
}

export const supabaseCatalogRepository: CatalogRepository = {
  async listEntries() {
    const supabase = createPublicClient();
    const rows: EntryRow[] = [];
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await supabase
        .from("products")
        .select(ENTRY_COLUMNS)
        .eq("status", "published")
        .order("id")
        .range(from, from + PAGE - 1)
        .overrideTypes<EntryRow[], { merge: false }>();
      if (error) fail("listEntries", error);
      rows.push(...(data ?? []));
      if (!data || data.length < PAGE) break;
    }
    return rows.map(toEntry);
  },

  async getProductBySlug(slug) {
    const { data, error } = await createPublicClient()
      .from("products")
      .select(DETAIL_COLUMNS)
      .eq("status", "published")
      .eq("slug", slug)
      .maybeSingle()
      .overrideTypes<DetailRow | null, { merge: false }>();
    if (error) fail("getProductBySlug", error);
    if (!data) return null;

    const entry = toEntry(data);
    const grade = data.purity_grades;
    const product: RawProductDetail = {
      ...entry,
      grossWeightG: data.gross_weight_g,
      weightToleranceNote: data.weight_tolerance_note,
      priceDisplayMode: data.price_display_mode,
      minOrderQtyWholesale: null, // not exposed to the public role
      purity:
        data.purity_verified && grade?.is_active
          ? { code: grade.code, label: grade.label, percent: Number(grade.purity_percent) }
          : null,
      detailText: Object.fromEntries(
        data.product_translations.map((t) => [
          t.locale,
          {
            description: t.description,
            careInstructions: t.care_instructions,
            seoTitle: t.seo_title,
            seoDescription: t.seo_description,
          },
        ]),
      ),
      images: sortImages(data.product_images ?? []).map(toRawImage),
      variants: (data.product_variants ?? [])
        .filter((v) => v.is_active)
        .sort((a, b) => a.sort_order - b.sort_order)
        .map((v) => ({
          id: v.id,
          sku: v.sku,
          sizeLabel: v.size_label,
          variantLabel: v.variant_label,
          netWeightG: v.net_weight_g,
          grossWeightG: v.gross_weight_g,
          availability: v.availability,
        })),
    };
    return product;
  },

  async listCollections() {
    const { data, error } = await createPublicClient()
      .from("collections")
      .select(
        "id, slug, sort_order, hero_image_path, collection_translations ( locale, name, tagline, description, seo_title, seo_description )",
      )
      .eq("is_active", true)
      .order("sort_order")
      .overrideTypes<
        {
          id: string;
          slug: string;
          sort_order: number;
          hero_image_path: string | null;
          collection_translations: {
            locale: LocaleCode;
            name: string;
            tagline: string | null;
            description: string | null;
            seo_title: string | null;
            seo_description: string | null;
          }[];
        }[],
        { merge: false }
      >();
    if (error) fail("listCollections", error);
    return (data ?? []).map((c): RawCollection => ({
      id: c.id,
      slug: c.slug,
      sortOrder: c.sort_order,
      heroImagePath: c.hero_image_path,
      text: Object.fromEntries(
        c.collection_translations.map((t) => [
          t.locale,
          {
            name: t.name,
            tagline: t.tagline,
            description: t.description,
            seoTitle: t.seo_title,
            seoDescription: t.seo_description,
          },
        ]),
      ),
    }));
  },

  async listCategories() {
    const { data, error } = await createPublicClient()
      .from("categories")
      .select(
        "id, slug, parent_id, sort_order, category_translations ( locale, name, description )",
      )
      .eq("is_active", true)
      .order("sort_order")
      .overrideTypes<
        {
          id: string;
          slug: string;
          parent_id: string | null;
          sort_order: number;
          category_translations: { locale: LocaleCode; name: string; description: string | null }[];
        }[],
        { merge: false }
      >();
    if (error) fail("listCategories", error);
    return (data ?? []).map((c): RawCategory => ({
      id: c.id,
      slug: c.slug,
      parentId: c.parent_id,
      sortOrder: c.sort_order,
      text: Object.fromEntries(
        c.category_translations.map((t) => [
          t.locale,
          { name: t.name, description: t.description },
        ]),
      ),
    }));
  },
};
