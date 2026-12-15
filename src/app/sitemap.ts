import type { MetadataRoute } from "next";
import {
  getCollectionSlugs,
  getProductSitemapEntries,
  usingDemoCatalog,
} from "@/features/catalog/queries";
import { locales, routing } from "@/i18n/routing";
import { publicEnv } from "@/lib/env";

const STATIC_PATHS = ["", "/products", "/custom-manufacturing", "/wholesale", "/about", "/contact"];

function entry(path: string, lastModified?: string | null): MetadataRoute.Sitemap[number] {
  const base = publicEnv.NEXT_PUBLIC_SITE_URL;
  const languages = Object.fromEntries(locales.map((l) => [`${l}-IN`, `${base}/${l}${path}`]));
  return {
    url: `${base}/${routing.defaultLocale}${path}`,
    ...(lastModified ? { lastModified } : {}),
    alternates: { languages },
  };
}

/** One entry per page (English URL) with hreflang alternates for mr/hi. Admin is excluded. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [collections, products] = await Promise.all([
    getCollectionSlugs(),
    getProductSitemapEntries(),
  ]);
  return [
    ...STATIC_PATHS.map((p) => entry(p)),
    ...collections.map((slug) => entry(`/collections/${slug}`)),
    // Demo fixtures are never advertised to search engines.
    ...(usingDemoCatalog ? [] : products.map((p) => entry(`/products/${p.slug}`, p.publishedAt))),
  ];
}
