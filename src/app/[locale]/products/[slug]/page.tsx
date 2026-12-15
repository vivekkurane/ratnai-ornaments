import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { locale as rootLocale } from "next/root-params";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { PlainText } from "@/components/layout/plain-text";
import { Skeleton } from "@/components/ui/skeleton";
import { AvailabilityBadge } from "@/features/catalog/components/availability-badge";
import { ProductEnquiryPanel } from "@/features/catalog/components/product-enquiry-panel";
import { ProductGallery } from "@/features/catalog/components/product-gallery";
import { PriceBox } from "@/features/catalog/components/price-box";
import { ProductGrid } from "@/features/catalog/components/product-grid";
import {
  getProduct,
  getProductRelations,
  getProductSitemapEntries,
  getRelatedProducts,
  usingDemoCatalog,
} from "@/features/catalog/queries";
import { getProductPricing } from "@/features/pricing/queries";
import { getPublicBusinessSettings } from "@/features/settings/queries";
import { Link } from "@/i18n/navigation";
import { intlLocale, isAppLocale, type AppLocale } from "@/i18n/routing";
import { publicEnv } from "@/lib/env";
import { formatGrams } from "@/lib/format";
import { JsonLd } from "@/lib/json-ld";
import { buildAlternates } from "@/lib/seo";

const PLACEHOLDER = "__none__";

export async function generateStaticParams() {
  const entries = await getProductSitemapEntries();
  return (entries.length ? entries.map((e) => e.slug) : [PLACEHOLDER]).map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/products/[slug]">): Promise<Metadata> {
  const [{ slug }, locale] = await Promise.all([params, rootLocale()]);
  if (!isAppLocale(locale)) return {};
  const product = await getProduct(slug, locale);
  if (!product) return {};
  const t = await getTranslations({ locale, namespace: "Catalog" });
  const description =
    product.seoDescription ??
    product.shortDescription ??
    t("productMetaDescription", { name: product.name, code: product.code });
  return {
    title: product.seoTitle ?? `${product.name} (${product.code})`,
    description,
    alternates: buildAlternates(locale, `/products/${slug}`),
    openGraph: {
      title: product.name,
      description,
      images: product.image.isPlaceholder
        ? undefined
        : [{ url: product.image.src, alt: product.image.alt }],
    },
    // Never index fictional demo items.
    robots: usingDemoCatalog ? { index: false, follow: false } : undefined,
  };
}

function DetailRow({ term, children }: { term: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[9rem_1fr] gap-3 border-b border-border py-3 text-sm last:border-b-0">
      <dt className="text-muted-foreground">{term}</dt>
      <dd className="text-charcoal">{children}</dd>
    </div>
  );
}

async function ProductContent({ params }: { params: Promise<{ slug: string; locale: string }> }) {
  const { slug, locale: rawLocale } = await params;
  if (slug === PLACEHOLDER || !isAppLocale(rawLocale)) notFound();
  const locale: AppLocale = rawLocale;

  const [product, relations, settings, t, tNav] = await Promise.all([
    getProduct(slug, locale),
    getProductRelations(slug),
    getPublicBusinessSettings(),
    getTranslations("Catalog"),
    getTranslations("Nav"),
  ]);
  if (!product) notFound();

  const [related, pricing] = await Promise.all([
    relations ? getRelatedProducts(relations, locale) : [],
    product.priceDisplayMode === "calculated" ? getProductPricing(product.id) : null,
  ]);
  const rateDateFormat = new Intl.DateTimeFormat(intlLocale[locale], {
    dateStyle: "medium",
    timeZone: "UTC",
  });
  const url = `${publicEnv.NEXT_PUBLIC_SITE_URL}/${locale}/products/${product.slug}`;
  const primaryCollection = product.collections[0];
  const availabilityLabels = {
    in_stock: t("availability.in_stock"),
    made_to_order: t("availability.made_to_order"),
    out_of_stock: t("availability.out_of_stock"),
    discontinued: t("availability.discontinued"),
  };

  const crumbs = [
    { label: tNav("home"), href: "/" },
    primaryCollection
      ? { label: primaryCollection.name, href: `/collections/${primaryCollection.slug}` }
      : { label: tNav("products"), href: "/products" },
    { label: product.name },
  ];

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Product",
          name: product.name,
          sku: product.code,
          productID: product.code,
          description: product.shortDescription ?? undefined,
          brand: { "@type": "Brand", name: "Ratnai Ornaments" },
          material: "Silver",
          category: product.category?.name,
          url,
          ...(product.image.isPlaceholder
            ? {}
            : { image: product.images.filter((i) => !i.isPlaceholder).map((i) => i.src) }),
          ...(product.netWeightG
            ? {
                weight: {
                  "@type": "QuantitativeValue",
                  value: product.netWeightG,
                  unitCode: "GRM",
                },
              }
            : {}),
        }}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: crumbs.map((c, i) => ({
            "@type": "ListItem",
            position: i + 1,
            name: c.label,
            ...(c.href
              ? {
                  item: `${publicEnv.NEXT_PUBLIC_SITE_URL}/${locale}${c.href === "/" ? "" : c.href}`,
                }
              : {}),
          })),
        }}
      />

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <nav aria-label={tNav("breadcrumb")} className="mb-8 text-sm">
          <ol className="flex flex-wrap items-center gap-2 text-muted-foreground">
            {crumbs.map((c, i) => (
              <li key={i} className="flex items-center gap-2">
                {i > 0 ? <span aria-hidden="true">/</span> : null}
                {c.href ? (
                  <Link href={c.href} className="hover:text-gold-deep">
                    {c.label}
                  </Link>
                ) : (
                  <span aria-current="page" className="text-charcoal">
                    {c.label}
                  </span>
                )}
              </li>
            ))}
          </ol>
        </nav>

        {usingDemoCatalog ? (
          <p className="mb-6 rounded-sm border border-gold/60 bg-accent px-4 py-2 text-sm text-navy">
            {t("demoNotice")}
          </p>
        ) : null}

        <div className="grid gap-10 lg:grid-cols-2 lg:gap-14">
          <ProductGallery
            images={product.images}
            placeholderLabel={t("placeholderLabel")}
            thumbnailLabel={t.raw("showImage") as string}
          />

          <div>
            <p className="font-mono text-xs tracking-wider text-muted-foreground">
              {t("code")}: {product.code}
            </p>
            <h1 className="mt-2 font-heading text-4xl leading-tight font-semibold text-navy">
              {product.name}
            </h1>
            {!product.isTranslated ? (
              <p className="mt-1 text-xs text-muted-foreground italic">{t("notTranslated")}</p>
            ) : null}
            {product.shortDescription ? (
              <p className="mt-4 text-lg text-charcoal/85">{product.shortDescription}</p>
            ) : null}
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <AvailabilityBadge
                status={product.availability}
                label={availabilityLabels[product.availability]}
              />
              {product.isCustomisable ? (
                <span className="text-sm text-gold-deep">{t("customisableNote")}</span>
              ) : null}
            </div>

            {product.priceDisplayMode !== "hidden" ? (
              <PriceBox
                pricing={pricing}
                sizes={
                  new Map(
                    product.variants.map((v) => [
                      v.id,
                      [v.sizeLabel, v.variantLabel].filter(Boolean).join(" · ") || v.sku,
                    ]),
                  )
                }
                formatDate={(iso) => rateDateFormat.format(new Date(`${iso}T00:00:00Z`))}
                labels={{
                  requestPrice: t("requestPrice"),
                  requestPriceNote: t("requestPriceNote"),
                  indicative: t("price.indicative"),
                  disclaimer: t.raw("price.disclaimer") as string,
                  breakup: t("price.breakup"),
                  silver: t.raw("price.silver") as string,
                  making: t("price.making"),
                  rounding: t("price.rounding"),
                  total: t("price.total"),
                  size: t("size"),
                  onRequest: t("price.onRequest"),
                }}
              />
            ) : null}

            <div className="mt-6">
              <ProductEnquiryPanel
                product={{ name: product.name, code: product.code }}
                variants={product.variants}
                url={url}
                whatsappNumber={settings.whatsappNumber}
                email={settings.emailGeneral}
                availabilityLabels={availabilityLabels}
                labels={{
                  selectSize: t("selectSize"),
                  sizeHint: t("sizeHint"),
                  whatsapp: t("enquire.whatsapp"),
                  email: t("enquire.email"),
                  form: t("enquire.form"),
                  whatsappIntro: t("enquire.message.intro"),
                  product: t("enquire.message.product"),
                  code: t("code"),
                  size: t("size"),
                  link: t("enquire.message.link"),
                  emailSubject: t.raw("enquire.emailSubject") as string,
                  unavailable: t("availability.out_of_stock"),
                }}
              />
            </div>

            <dl className="mt-8 rounded-sm border border-border bg-white px-5">
              <DetailRow term={t("code")}>{product.code}</DetailRow>
              {product.category ? (
                <DetailRow term={t("category")}>
                  <Link
                    href={`/products?category=${product.category.slug}`}
                    className="text-gold-deep hover:underline"
                  >
                    {product.category.name}
                  </Link>
                </DetailRow>
              ) : null}
              {product.collections.length ? (
                <DetailRow term={t("collections")}>
                  {product.collections.map((c, i) => (
                    <span key={c.slug}>
                      {i > 0 ? ", " : null}
                      <Link
                        href={`/collections/${c.slug}`}
                        className="text-gold-deep hover:underline"
                      >
                        {c.name}
                      </Link>
                    </span>
                  ))}
                </DetailRow>
              ) : null}
              <DetailRow term={t("purity")}>
                {product.purity
                  ? `${product.purity.label} (${product.purity.percent}%)`
                  : t("purityOnRequest")}
              </DetailRow>
              {product.netWeightG ? (
                <DetailRow term={t("netWeight")}>
                  {formatGrams(product.netWeightG, locale)}
                  {product.weightToleranceNote ? (
                    <span className="text-muted-foreground"> · {product.weightToleranceNote}</span>
                  ) : null}
                </DetailRow>
              ) : null}
              {product.grossWeightG && product.grossWeightG !== product.netWeightG ? (
                <DetailRow term={t("grossWeight")}>
                  {formatGrams(product.grossWeightG, locale)}
                </DetailRow>
              ) : null}
            </dl>
            <p className="mt-3 text-xs text-muted-foreground">{t("weightNote")}</p>
          </div>
        </div>

        {product.description || product.careInstructions ? (
          <div className="mt-14 grid gap-10 border-t border-border pt-10 lg:grid-cols-[2fr_1fr]">
            {product.description ? (
              <section>
                <h2 className="font-heading text-2xl font-semibold text-navy">
                  {t("description")}
                </h2>
                <PlainText
                  text={product.description}
                  className="mt-4 space-y-4 leading-relaxed text-charcoal/90"
                />
              </section>
            ) : null}
            {product.careInstructions ? (
              <section className="rounded-sm bg-ivory-deep p-6">
                <h2 className="font-heading text-xl font-semibold text-navy">{t("care")}</h2>
                <PlainText
                  text={product.careInstructions}
                  className="mt-3 space-y-3 text-sm leading-relaxed text-charcoal/85"
                />
              </section>
            ) : null}
          </div>
        ) : null}

        {related.length ? (
          <section className="mt-16 border-t border-border pt-10" aria-labelledby="related-heading">
            <h2 id="related-heading" className="mb-6 font-heading text-2xl font-semibold text-navy">
              {t("related")}
            </h2>
            <ProductGrid products={related} emptyTitle="" emptyBody="" />
          </section>
        ) : null}
      </div>
    </>
  );
}

function ProductSkeleton() {
  return (
    <div
      className="mx-auto grid max-w-7xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:px-8"
      aria-busy="true"
    >
      <Skeleton className="aspect-square bg-ivory-deep" />
      <div className="space-y-4">
        <Skeleton className="h-4 w-32 bg-ivory-deep" />
        <Skeleton className="h-10 w-3/4 bg-ivory-deep" />
        <Skeleton className="h-24 w-full bg-ivory-deep" />
      </div>
    </div>
  );
}

export default function ProductPage({ params }: PageProps<"/[locale]/products/[slug]">) {
  return (
    <Suspense fallback={<ProductSkeleton />}>
      <ProductContent params={params} />
    </Suspense>
  );
}
