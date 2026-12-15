import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { locale as rootLocale } from "next/root-params";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { ComingSoon } from "@/components/layout/coming-soon";
import { collectionNav } from "@/config/navigation";
import { isAppLocale } from "@/i18n/routing";
import { buildAlternates } from "@/lib/seo";

const collections = Object.fromEntries(
  collectionNav.map((c) => [c.href.split("/").pop()!, c.label]),
) as Record<string, (typeof collectionNav)[number]["label"]>;

export function generateStaticParams() {
  return Object.keys(collections).map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/collections/[slug]">): Promise<Metadata> {
  const [{ slug }, locale] = await Promise.all([params, rootLocale()]);
  const label = collections[slug];
  if (!label || !isAppLocale(locale)) return {};
  const t = await getTranslations({ locale, namespace: "Nav" });
  return { title: t(label), alternates: buildAlternates(locale, `/collections/${slug}`) };
}

async function CollectionContent({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const label = collections[slug];
  if (!label) notFound();
  const t = await getTranslations("Nav");
  return <ComingSoon title={t(label)} />;
}

// P2 replaces this with the collection listing driven by the database.
export default function CollectionPage({ params }: PageProps<"/[locale]/collections/[slug]">) {
  return (
    <Suspense fallback={<div className="min-h-[60vh]" aria-busy="true" />}>
      <CollectionContent params={params} />
    </Suspense>
  );
}
