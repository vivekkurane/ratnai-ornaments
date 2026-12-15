import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import type { AppLocale } from "@/i18n/routing";
import { isSupabaseConfigured } from "@/lib/env";
import { filterAndPaginate } from "./listing";
import { toCardView, toCategoryView, toCollectionView, toDetailView } from "./localize";
import type { CatalogRepository, ProductCardView, ProductListParams } from "./types";

/** Admin writes (P4) call revalidateTag(CATALOG_TAG) so pages refresh on save. */
export const CATALOG_TAG = "catalog";

const emptyRepository: CatalogRepository = {
  listEntries: async () => [],
  getProductBySlug: async () => null,
  listCollections: async () => [],
  listCategories: async () => [],
};

/**
 * Supabase when configured. Without Supabase, local development uses the
 * fictional DEMO- fixtures; production shows an empty catalogue (never demo data).
 */
async function repository(): Promise<CatalogRepository> {
  if (isSupabaseConfigured) {
    return (await import("./repository.supabase")).supabaseCatalogRepository;
  }
  if (process.env.NODE_ENV !== "production") {
    return (await import("./repository.fixtures")).fixtureCatalogRepository;
  }
  return emptyRepository;
}

export const usingDemoCatalog = !isSupabaseConfigured && process.env.NODE_ENV !== "production";

// --- Cached raw reads -------------------------------------------------------

async function getEntries() {
  "use cache";
  cacheLife("hours");
  cacheTag(CATALOG_TAG);
  return (await repository()).listEntries();
}

async function getCollectionsRaw() {
  "use cache";
  cacheLife("hours");
  cacheTag(CATALOG_TAG);
  return (await repository()).listCollections();
}

async function getCategoriesRaw() {
  "use cache";
  cacheLife("hours");
  cacheTag(CATALOG_TAG);
  return (await repository()).listCategories();
}

async function getProductRaw(slug: string) {
  "use cache";
  cacheLife("hours");
  cacheTag(CATALOG_TAG);
  return (await repository()).getProductBySlug(slug);
}

// --- Localised queries ------------------------------------------------------

export async function listProducts(params: ProductListParams, locale: AppLocale) {
  const [entries, categories] = await Promise.all([getEntries(), getCategoriesRaw()]);
  return filterAndPaginate(entries, categories, params, locale);
}

export async function getCollections(locale: AppLocale) {
  return (await getCollectionsRaw()).map((c) => toCollectionView(c, locale));
}

export async function getCollection(slug: string, locale: AppLocale) {
  const found = (await getCollectionsRaw()).find((c) => c.slug === slug);
  return found ? toCollectionView(found, locale) : null;
}

export async function getCategories(locale: AppLocale) {
  return (await getCategoriesRaw()).map((c) => toCategoryView(c, locale));
}

export async function getProduct(slug: string, locale: AppLocale) {
  const [product, categories, collections] = await Promise.all([
    getProductRaw(slug),
    getCategoriesRaw(),
    getCollectionsRaw(),
  ]);
  return product ? toDetailView(product, locale, categories, collections) : null;
}

export async function getFeaturedProducts(
  locale: AppLocale,
  limit = 8,
): Promise<ProductCardView[]> {
  const entries = await getEntries();
  return entries
    .filter((e) => e.isFeatured)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .slice(0, limit)
    .map((e) => toCardView(e, locale));
}

/** Products sharing a collection (then category) with the given one. */
export async function getRelatedProducts(
  product: { id: string; collectionSlugs: string[]; categoryId: string | null },
  locale: AppLocale,
  limit = 4,
): Promise<ProductCardView[]> {
  const entries = await getEntries();
  const score = (e: (typeof entries)[number]) =>
    e.collectionSlugs.filter((s) => product.collectionSlugs.includes(s)).length * 2 +
    (e.categoryId && e.categoryId === product.categoryId ? 1 : 0);
  return entries
    .filter((e) => e.id !== product.id && e.availability !== "discontinued")
    .map((e) => ({ e, s: score(e) }))
    .filter(({ s }) => s > 0)
    .sort((a, b) => b.s - a.s || a.e.sortOrder - b.e.sortOrder)
    .slice(0, limit)
    .map(({ e }) => toCardView(e, locale));
}

/** For sitemap and generateStaticParams. */
export async function getProductSitemapEntries() {
  return (await getEntries()).map((e) => ({ slug: e.slug, publishedAt: e.publishedAt }));
}

export async function getCollectionSlugs() {
  return (await getCollectionsRaw()).map((c) => c.slug);
}

/** Raw relationship info for related-product lookup on the detail page. */
export async function getProductRelations(slug: string) {
  const entry = (await getEntries()).find((e) => e.slug === slug);
  return entry
    ? { id: entry.id, collectionSlugs: entry.collectionSlugs, categoryId: entry.categoryId }
    : null;
}
