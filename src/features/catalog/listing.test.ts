import { describe, expect, it } from "vitest";
import { filterAndPaginate, parseListParams } from "./listing";
import type { CatalogEntry, RawCategory } from "./types";

const entry = (over: Partial<CatalogEntry> & Pick<CatalogEntry, "id" | "code">): CatalogEntry => ({
  slug: over.code.toLowerCase(),
  categoryId: null,
  collectionSlugs: [],
  availability: "in_stock",
  isFeatured: false,
  isCustomisable: false,
  sortOrder: 0,
  publishedAt: "2026-01-01T00:00:00Z",
  netWeightG: null,
  text: { en: { name: over.code, shortDescription: null } },
  primaryImage: null,
  ...over,
});

const categories: RawCategory[] = [
  {
    id: "c-anklets",
    slug: "anklets",
    parentId: null,
    sortOrder: 0,
    text: { en: { name: "Anklets", description: null } },
  },
  {
    id: "c-baby-anklets",
    slug: "baby-anklets",
    parentId: "c-anklets",
    sortOrder: 1,
    text: { en: { name: "Baby anklets", description: null } },
  },
  {
    id: "c-rings",
    slug: "rings",
    parentId: null,
    sortOrder: 2,
    text: { en: { name: "Rings", description: null } },
  },
];

const entries: CatalogEntry[] = [
  entry({
    id: "1",
    code: "RO-101",
    categoryId: "c-anklets",
    collectionSlugs: ["women"],
    sortOrder: 3,
    text: {
      en: { name: "Hupari Payal", shortDescription: null },
      mr: { name: "हुपरी पैंजण", shortDescription: null },
    },
  }),
  entry({
    id: "2",
    code: "RO-102",
    categoryId: "c-baby-anklets",
    collectionSlugs: ["baby-kids"],
    isFeatured: true,
    sortOrder: 9,
    publishedAt: "2026-03-01T00:00:00Z",
  }),
  entry({
    id: "3",
    code: "RO-201",
    categoryId: "c-rings",
    collectionSlugs: ["men"],
    availability: "made_to_order",
    sortOrder: 1,
    publishedAt: "2026-02-01T00:00:00Z",
  }),
];

describe("parseListParams", () => {
  it("drops invalid values instead of throwing", () => {
    expect(
      parseListParams({
        q: "  payal ",
        category: "Bad Slug!",
        availability: "nope",
        sort: "weird",
        page: "-3",
      }),
    ).toEqual({
      q: "payal",
      collection: undefined,
      category: undefined,
      availability: undefined,
      sort: "featured",
      page: 1,
    });
  });
  it("takes the first value of repeated params", () => {
    expect(parseListParams({ collection: ["women", "men"], page: "2" })).toMatchObject({
      collection: "women",
      page: 2,
    });
  });
});

describe("filterAndPaginate", () => {
  const base = { sort: "featured" as const, page: 1 };

  it("sorts featured first, then by sort order", () => {
    expect(filterAndPaginate(entries, categories, base, "en").items.map((p) => p.code)).toEqual([
      "RO-102",
      "RO-201",
      "RO-101",
    ]);
  });
  it("includes sub-categories when filtering by a parent category", () => {
    const r = filterAndPaginate(entries, categories, { ...base, category: "anklets" }, "en");
    expect(r.items.map((p) => p.code).sort()).toEqual(["RO-101", "RO-102"]);
  });
  it("filters by collection and availability", () => {
    expect(filterAndPaginate(entries, categories, { ...base, collection: "men" }, "en").total).toBe(
      1,
    );
    expect(
      filterAndPaginate(entries, categories, { ...base, availability: "made_to_order" }, "en")
        .items[0].code,
    ).toBe("RO-201");
  });
  it("searches by code (case-insensitive) and by name in any language", () => {
    expect(filterAndPaginate(entries, categories, { ...base, q: "ro-2" }, "en").items[0].code).toBe(
      "RO-201",
    );
    expect(filterAndPaginate(entries, categories, { ...base, q: "पैंजण" }, "en").items[0].code).toBe(
      "RO-101",
    );
  });
  it("paginates and clamps the page number", () => {
    const r = filterAndPaginate(entries, categories, { ...base, page: 99 }, "en", 2);
    expect(r).toMatchObject({ total: 3, pageCount: 2, page: 2 });
    expect(r.items).toHaveLength(1);
  });
  it("localises names with English fallback", () => {
    const r = filterAndPaginate(entries, categories, { ...base, sort: "code" }, "mr");
    expect(r.items[0]).toMatchObject({ name: "हुपरी पैंजण", isTranslated: true });
    expect(r.items[1]).toMatchObject({ name: "RO-102", isTranslated: false });
  });
});
