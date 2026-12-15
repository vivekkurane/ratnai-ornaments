import { getLocale, getTranslations } from "next-intl/server";
import { Skeleton } from "@/components/ui/skeleton";
import { isAppLocale, routing } from "@/i18n/routing";
import { parseListParams } from "../listing";
import { getCategories, getCollections, listProducts, usingDemoCatalog } from "../queries";
import { SORT_OPTIONS } from "../types";
import { CatalogFilters } from "./catalog-filters";
import { Pagination } from "./pagination";
import { ProductGrid } from "./product-grid";

const AVAILABILITY = ["in_stock", "made_to_order", "out_of_stock", "discontinued"] as const;

/** Filterable, paginated product grid shared by /products and collection pages. */
export async function ProductListing({
  searchParams,
  basePath,
  fixedCollection,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
  /** Locale-less path, e.g. "/products" or "/collections/women". */
  basePath: string;
  fixedCollection?: string;
}) {
  const rawLocale = await getLocale();
  const locale = isAppLocale(rawLocale) ? rawLocale : routing.defaultLocale;
  const params = parseListParams(await searchParams);
  if (fixedCollection) params.collection = fixedCollection;

  const [t, result, categories, collections] = await Promise.all([
    getTranslations("Catalog"),
    listProducts(params, locale),
    getCategories(locale),
    fixedCollection ? Promise.resolve([]) : getCollections(locale),
  ]);

  const action = `/${locale}${basePath}`;
  const hasFilters = Boolean(
    params.q || params.category || params.availability || (!fixedCollection && params.collection),
  );

  return (
    <div className="space-y-6">
      {usingDemoCatalog ? (
        <p className="rounded-sm border border-gold/60 bg-accent px-4 py-2 text-sm text-navy">
          {t("demoNotice")}
        </p>
      ) : null}

      <CatalogFilters
        action={action}
        params={params}
        labels={{
          search: t("filters.search"),
          searchPlaceholder: t("filters.searchPlaceholder"),
          category: t("filters.category"),
          collection: t("filters.collection"),
          availability: t("filters.availability"),
          sort: t("filters.sort"),
          any: t("filters.any"),
          apply: t("filters.apply"),
          clear: t("filters.clear"),
        }}
        categories={categories.map((c) => ({ value: c.slug, label: c.name }))}
        collections={
          fixedCollection ? undefined : collections.map((c) => ({ value: c.slug, label: c.name }))
        }
        availability={AVAILABILITY.map((a) => ({ value: a, label: t(`availability.${a}`) }))}
        sorts={SORT_OPTIONS.map((s) => ({ value: s, label: t(`sort.${s}`) }))}
      />

      <p className="text-sm text-muted-foreground" aria-live="polite">
        {t("resultsCount", { count: result.total })}
      </p>

      <ProductGrid
        products={result.items}
        priorityCount={4}
        emptyTitle={hasFilters ? t("empty.filteredTitle") : t("empty.catalogTitle")}
        emptyBody={hasFilters ? t("empty.filteredBody") : t("empty.catalogBody")}
        emptyAction={
          hasFilters ? (
            <a
              href={action}
              className="text-sm font-medium text-gold-deep underline-offset-4 hover:underline"
            >
              {t("filters.clear")}
            </a>
          ) : null
        }
      />

      <Pagination
        basePath={action}
        query={{
          q: params.q,
          category: params.category,
          collection: fixedCollection ? undefined : params.collection,
          availability: params.availability,
          sort: params.sort === "featured" ? undefined : params.sort,
        }}
        page={result.page}
        pageCount={result.pageCount}
        labels={{
          nav: t("pagination.nav"),
          previous: t("pagination.previous"),
          next: t("pagination.next"),
          status: t("pagination.status", { page: result.page, count: result.pageCount }),
        }}
      />
    </div>
  );
}

export function ProductListingSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true">
      <Skeleton className="h-20 w-full bg-ivory-deep" />
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {Array.from({ length: 8 }, (_, i) => (
          <Skeleton key={i} className="aspect-[3/4] bg-ivory-deep" />
        ))}
      </div>
    </div>
  );
}
