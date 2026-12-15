import { z } from "zod";
import type { AppLocale } from "@/i18n/routing";
import { toCardView } from "./localize";
import {
  SORT_OPTIONS,
  type CatalogEntry,
  type ProductListParams,
  type ProductListResult,
  type RawCategory,
} from "./types";

export const PAGE_SIZE = 12;

const AVAILABILITY = ["in_stock", "made_to_order", "out_of_stock", "discontinued"] as const;
const slug = z
  .string()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)
  .max(80);

/** Parses untrusted URL search params; invalid values are dropped, never thrown. */
const searchParamsSchema = z.object({
  q: z.string().trim().max(80).optional().catch(undefined),
  collection: slug.optional().catch(undefined),
  category: slug.optional().catch(undefined),
  availability: z.enum(AVAILABILITY).optional().catch(undefined),
  sort: z.enum(SORT_OPTIONS).catch("featured"),
  page: z.coerce.number().int().min(1).max(1000).catch(1),
});

export function parseListParams(
  raw: Record<string, string | string[] | undefined>,
): ProductListParams {
  const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || undefined;
  return searchParamsSchema.parse({
    q: first(raw.q),
    collection: first(raw.collection),
    category: first(raw.category),
    availability: first(raw.availability),
    sort: first(raw.sort) ?? "featured",
    page: first(raw.page) ?? 1,
  });
}

/** Lowercase, strip diacritics/marks for Latin; Devanagari is matched as-is. */
function normalise(text: string): string {
  return text.toLocaleLowerCase("en-IN").normalize("NFKC").replace(/\s+/g, " ").trim();
}

function matchesQuery(entry: CatalogEntry, query: string): boolean {
  const q = normalise(query);
  if (!q) return true;
  if (normalise(entry.code).includes(q)) return true;
  return Object.values(entry.text).some(
    (t) => t && (normalise(t.name).includes(q) || normalise(t.shortDescription ?? "").includes(q)),
  );
}

function categoryIdsFor(slugValue: string, categories: RawCategory[]): Set<string> {
  const root = categories.find((c) => c.slug === slugValue);
  if (!root) return new Set();
  // Include direct sub-categories so "Anklets" also lists "Baby anklets".
  return new Set([root.id, ...categories.filter((c) => c.parentId === root.id).map((c) => c.id)]);
}

export function filterAndPaginate(
  entries: CatalogEntry[],
  categories: RawCategory[],
  params: ProductListParams,
  locale: AppLocale,
  pageSize = PAGE_SIZE,
): ProductListResult {
  const categoryIds = params.category ? categoryIdsFor(params.category, categories) : null;

  const filtered = entries.filter(
    (e) =>
      (!params.collection || e.collectionSlugs.includes(params.collection)) &&
      (!categoryIds || (e.categoryId !== null && categoryIds.has(e.categoryId))) &&
      (!params.availability || e.availability === params.availability) &&
      (!params.q || matchesQuery(e, params.q)),
  );

  const byNewest = (a: CatalogEntry, b: CatalogEntry) =>
    (b.publishedAt ?? "").localeCompare(a.publishedAt ?? "");
  const sorted = [...filtered].sort((a, b) => {
    if (params.sort === "newest") return byNewest(a, b);
    if (params.sort === "code") return a.code.localeCompare(b.code);
    return (
      Number(b.isFeatured) - Number(a.isFeatured) || a.sortOrder - b.sortOrder || byNewest(a, b)
    );
  });

  const total = sorted.length;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(params.page, pageCount);
  const items = sorted
    .slice((page - 1) * pageSize, page * pageSize)
    .map((e) => toCardView(e, locale));

  return { items, total, page, pageCount, pageSize };
}
