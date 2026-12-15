import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { locale as rootLocale } from "next/root-params";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { PageHeader } from "@/components/layout/page-header";
import {
  ProductListing,
  ProductListingSkeleton,
} from "@/features/catalog/components/product-listing";
import { getCollection, getCollectionSlugs } from "@/features/catalog/queries";
import { isAppLocale } from "@/i18n/routing";
import { buildAlternates } from "@/lib/seo";

const PLACEHOLDER = "__none__";

export async function generateStaticParams() {
  const slugs = await getCollectionSlugs();
  return (slugs.length ? slugs : [PLACEHOLDER]).map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/collections/[slug]">): Promise<Metadata> {
  const [{ slug }, locale] = await Promise.all([params, rootLocale()]);
  if (!isAppLocale(locale)) return {};
  const collection = await getCollection(slug, locale);
  if (!collection) return {};
  return {
    title: collection.seoTitle ?? collection.name,
    description:
      collection.seoDescription ?? collection.tagline ?? collection.description ?? undefined,
    alternates: buildAlternates(locale, `/collections/${slug}`),
  };
}

async function CollectionHeader({ params }: { params: Promise<{ slug: string; locale: string }> }) {
  const { slug, locale } = await params;
  if (!isAppLocale(locale) || slug === PLACEHOLDER) notFound();
  const [collection, tNav] = await Promise.all([
    getCollection(slug, locale),
    getTranslations("Nav"),
  ]);
  if (!collection) notFound();
  return (
    <PageHeader
      eyebrow={collection.tagline ?? undefined}
      title={collection.name}
      description={collection.description}
      breadcrumbLabel={tNav("breadcrumb")}
      crumbs={[
        { label: tNav("home"), href: "/" },
        { label: tNav("products"), href: "/products" },
        { label: collection.name },
      ]}
    />
  );
}

async function CollectionProducts({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: PageProps<"/[locale]/collections/[slug]">["searchParams"];
}) {
  const { slug } = await params;
  return (
    <ProductListing
      searchParams={searchParams}
      basePath={`/collections/${slug}`}
      fixedCollection={slug}
    />
  );
}

export default function CollectionPage({
  params,
  searchParams,
}: PageProps<"/[locale]/collections/[slug]">) {
  return (
    <>
      <Suspense fallback={<div className="bg-jaali h-64" aria-hidden="true" />}>
        <CollectionHeader params={params} />
      </Suspense>
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <Suspense fallback={<ProductListingSkeleton />}>
          <CollectionProducts params={params} searchParams={searchParams} />
        </Suspense>
      </div>
    </>
  );
}
