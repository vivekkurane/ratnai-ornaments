import type { AppLocale } from "@/i18n/routing";
import type { AvailabilityStatus, PriceDisplayMode } from "@/types/database.types";

/** Per-locale values as stored (English required by convention, others optional). */
export type Localized<T> = Partial<Record<AppLocale, T>>;

// ---------------------------------------------------------------------------
// Raw catalogue data (locale-independent), as returned by a repository.
// ---------------------------------------------------------------------------

export type RawImage = {
  path: string;
  isPlaceholder: boolean;
  alt: Localized<string>;
  width: number | null;
  height: number | null;
};

export type RawCollection = {
  id: string;
  slug: string;
  sortOrder: number;
  heroImagePath: string | null;
  text: Localized<{
    name: string;
    tagline: string | null;
    description: string | null;
    seoTitle: string | null;
    seoDescription: string | null;
  }>;
};

export type RawCategory = {
  id: string;
  slug: string;
  parentId: string | null;
  sortOrder: number;
  text: Localized<{ name: string; description: string | null }>;
};

/** Lightweight entry used for listings, search and filters. */
export type CatalogEntry = {
  id: string;
  code: string;
  slug: string;
  categoryId: string | null;
  collectionSlugs: string[];
  availability: AvailabilityStatus;
  isFeatured: boolean;
  isCustomisable: boolean;
  sortOrder: number;
  publishedAt: string | null;
  netWeightG: number | null;
  text: Localized<{ name: string; shortDescription: string | null }>;
  primaryImage: RawImage | null;
};

export type RawVariant = {
  id: string;
  sku: string;
  sizeLabel: string | null;
  variantLabel: string | null;
  netWeightG: number | null;
  grossWeightG: number | null;
  availability: AvailabilityStatus | null;
};

export type RawProductDetail = CatalogEntry & {
  grossWeightG: number | null;
  weightToleranceNote: string | null;
  priceDisplayMode: PriceDisplayMode;
  minOrderQtyWholesale: number | null;
  /** Present only when the product's purity is verified and the grade is active. */
  purity: { code: string; label: string; percent: number } | null;
  detailText: Localized<{
    description: string | null;
    careInstructions: string | null;
    seoTitle: string | null;
    seoDescription: string | null;
  }>;
  images: RawImage[];
  variants: RawVariant[];
};

export interface CatalogRepository {
  /** Published products (index fields only). */
  listEntries(): Promise<CatalogEntry[]>;
  getProductBySlug(slug: string): Promise<RawProductDetail | null>;
  listCollections(): Promise<RawCollection[]>;
  listCategories(): Promise<RawCategory[]>;
}

// ---------------------------------------------------------------------------
// Localised view models used by pages and components.
// ---------------------------------------------------------------------------

export type ImageView = {
  src: string;
  alt: string;
  isPlaceholder: boolean;
  width: number | null;
  height: number | null;
};

export type CollectionView = {
  slug: string;
  name: string;
  tagline: string | null;
  description: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
};

export type CategoryView = { id: string; slug: string; name: string };

export type ProductCardView = {
  id: string;
  code: string;
  slug: string;
  name: string;
  shortDescription: string | null;
  availability: AvailabilityStatus;
  isCustomisable: boolean;
  netWeightG: number | null;
  image: ImageView;
  /** False when the requested locale had no translation and English was used. */
  isTranslated: boolean;
};

export type VariantView = RawVariant & { availability: AvailabilityStatus };

export type ProductDetailView = ProductCardView & {
  category: CategoryView | null;
  collections: CollectionView[];
  description: string | null;
  careInstructions: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  grossWeightG: number | null;
  weightToleranceNote: string | null;
  priceDisplayMode: PriceDisplayMode;
  minOrderQtyWholesale: number | null;
  purity: RawProductDetail["purity"];
  images: ImageView[];
  variants: VariantView[];
};

export const SORT_OPTIONS = ["featured", "newest", "code"] as const;
export type SortOption = (typeof SORT_OPTIONS)[number];

export type ProductListParams = {
  q?: string;
  collection?: string;
  category?: string;
  availability?: AvailabilityStatus;
  sort: SortOption;
  page: number;
};

export type ProductListResult = {
  items: ProductCardView[];
  total: number;
  page: number;
  pageCount: number;
  pageSize: number;
};
