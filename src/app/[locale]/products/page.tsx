import type { Metadata } from "next";
import { locale as rootLocale } from "next/root-params";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { PageHeader } from "@/components/layout/page-header";
import {
  ProductListing,
  ProductListingSkeleton,
} from "@/features/catalog/components/product-listing";
import { isAppLocale } from "@/i18n/routing";
import { buildAlternates } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await rootLocale();
  if (!isAppLocale(locale)) return {};
  const t = await getTranslations({ locale, namespace: "Catalog" });
  return {
    title: t("allProductsTitle"),
    description: t("allProductsDescription"),
    alternates: buildAlternates(locale, "/products"),
  };
}

export default async function ProductsPage({ searchParams }: PageProps<"/[locale]/products">) {
  const [t, tNav] = await Promise.all([getTranslations("Catalog"), getTranslations("Nav")]);
  return (
    <>
      <PageHeader
        eyebrow={tNav("collections")}
        title={t("allProductsTitle")}
        description={t("allProductsDescription")}
        breadcrumbLabel={tNav("breadcrumb")}
        crumbs={[{ label: tNav("home"), href: "/" }, { label: tNav("products") }]}
      />
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <Suspense fallback={<ProductListingSkeleton />}>
          <ProductListing searchParams={searchParams} basePath="/products" />
        </Suspense>
      </div>
    </>
  );
}
