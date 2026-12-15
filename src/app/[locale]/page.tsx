import { Award, Factory, Handshake, PencilRuler } from "lucide-react";
import { locale as rootLocale } from "next/root-params";
import { getTranslations } from "next-intl/server";
import { ProductGrid } from "@/features/catalog/components/product-grid";
import { getFeaturedProducts } from "@/features/catalog/queries";
import { getLiveBanners } from "@/features/content/banners";
import { HomeBanners } from "@/features/content/components/home-banners";
import { isAppLocale, routing } from "@/i18n/routing";
import { Emblem, OrnamentDivider } from "@/components/brand/logo";
import { collectionNav } from "@/config/navigation";
import { Link } from "@/i18n/navigation";

export default async function HomePage() {
  const t = await getTranslations("Home");
  const tNav = await getTranslations("Nav");
  const rawLocale = await rootLocale();
  const locale = isAppLocale(rawLocale) ? rawLocale : routing.defaultLocale;
  const [featured, banners] = await Promise.all([
    getFeaturedProducts(locale, 4),
    getLiveBanners("home", locale),
  ]);

  const pillars = [
    { icon: Award, title: t("pillars.experienceTitle"), body: t("pillars.experienceBody") },
    { icon: Factory, title: t("pillars.manufacturingTitle"), body: t("pillars.manufacturingBody") },
    { icon: PencilRuler, title: t("pillars.customTitle"), body: t("pillars.customBody") },
    { icon: Handshake, title: t("pillars.wholesaleTitle"), body: t("pillars.wholesaleBody") },
  ];

  return (
    <>
      {/* Hero */}
      <section className="bg-jaali relative overflow-hidden text-ivory">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-20 sm:px-6 md:py-28 lg:grid-cols-[1.15fr_1fr] lg:px-8">
          <div>
            <p className="eyebrow text-gold">{t("eyebrow")}</p>
            <h1 className="mt-5 font-heading text-4xl leading-[1.08] font-semibold text-balance sm:text-5xl lg:text-6xl">
              {t("title")}
            </h1>
            <div className="hairline-gold mt-7 w-40" aria-hidden="true" />
            <p className="mt-7 max-w-xl text-lg leading-relaxed text-ivory/80">{t("subtitle")}</p>
            <div className="mt-10 flex flex-wrap gap-4">
              <Link
                href="/products"
                className="rounded-sm bg-gold px-6 py-3 font-medium text-navy shadow-[0_8px_24px_-12px_rgb(212_175_103/0.8)] transition-colors hover:bg-gold-light"
              >
                {t("ctaCollections")}
              </Link>
              <Link
                href="/wholesale"
                className="rounded-sm border border-ivory/40 px-6 py-3 font-medium text-ivory transition-colors hover:border-gold hover:text-gold"
              >
                {t("ctaWholesale")}
              </Link>
            </div>
          </div>

          {/* Decorative arch frame with emblem */}
          <div
            className="relative mx-auto hidden aspect-[4/5] w-full max-w-sm lg:block"
            aria-hidden="true"
          >
            <svg viewBox="0 0 400 500" className="absolute inset-0 h-full w-full">
              <defs>
                <linearGradient id="archGlow" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor="#D4AF67" stopOpacity="0.18" />
                  <stop offset="1" stopColor="#D4AF67" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path
                d="M30 495 V200 C30 110 110 50 200 20 C290 50 370 110 370 200 V495 Z"
                fill="url(#archGlow)"
                stroke="#D4AF67"
                strokeWidth="1.5"
              />
              <path
                d="M55 480 V205 C55 128 125 76 200 50 C275 76 345 128 345 205 V480 Z"
                fill="none"
                stroke="#C0C0C0"
                strokeOpacity="0.5"
                strokeWidth="1"
                strokeDasharray="1 7"
                strokeLinecap="round"
              />
              <path
                d="M80 465 V212 C80 146 140 102 200 80 C260 102 320 146 320 212 V465 Z"
                fill="none"
                stroke="#D4AF67"
                strokeOpacity="0.45"
                strokeWidth="0.8"
              />
            </svg>
            <div className="absolute inset-0 flex items-center justify-center pt-10">
              <Emblem className="h-44 drop-shadow-[0_0_30px_rgb(212_175_103/0.25)]" title="" />
            </div>
          </div>
        </div>
      </section>

      <HomeBanners banners={banners} label={t("bannersLabel")} />

      {/* Collections */}
      <section
        className="mx-auto max-w-7xl px-4 py-20 sm:px-6 md:py-24 lg:px-8"
        aria-labelledby="collections-heading"
      >
        <div className="text-center">
          <p className="eyebrow text-gold-deep">{t("collectionsEyebrow")}</p>
          <h2
            id="collections-heading"
            className="mt-3 font-heading text-3xl font-semibold text-navy sm:text-4xl"
          >
            {t("collectionsHeading")}
          </h2>
          <OrnamentDivider className="mt-5" />
        </div>
        <ul className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {collectionNav.map((c) => (
            <li key={c.href}>
              <Link
                href={c.href}
                className="group relative flex aspect-[4/5] flex-col items-center justify-end overflow-hidden rounded-t-[999px] border border-gold/40 bg-ivory-deep p-6 text-center transition-all hover:-translate-y-1 hover:border-gold hover:shadow-[0_18px_40px_-24px_rgb(11_23_48/0.45)]"
              >
                <span
                  className="absolute inset-3 rounded-t-[999px] border border-dashed border-silver/70"
                  aria-hidden="true"
                />
                <Emblem
                  tone="navy"
                  className="absolute top-[22%] h-20 opacity-15 transition-opacity group-hover:opacity-25"
                  title=""
                />
                <span className="relative font-heading text-2xl font-semibold text-navy">
                  {tNav(c.label)}
                </span>
                <span className="relative mt-2 text-sm text-muted-foreground">
                  {t(`collection.${c.label}`)}
                </span>
                <span
                  className="relative mt-4 h-px w-10 bg-gold transition-all group-hover:w-20"
                  aria-hidden="true"
                />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* Featured products */}
      {featured.length ? (
        <section
          className="mx-auto max-w-7xl px-4 pb-20 sm:px-6 lg:px-8"
          aria-labelledby="featured-heading"
        >
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="eyebrow text-gold-deep">{t("featuredEyebrow")}</p>
              <h2
                id="featured-heading"
                className="mt-2 font-heading text-3xl font-semibold text-navy"
              >
                {t("featuredHeading")}
              </h2>
            </div>
            <Link href="/products" className="text-sm font-medium text-gold-deep hover:underline">
              {t("viewAll")} →
            </Link>
          </div>
          <ProductGrid products={featured} emptyTitle="" emptyBody="" />
        </section>
      ) : null}

      {/* Pillars */}
      <section className="border-y border-border bg-white/60" aria-labelledby="pillars-heading">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
          <h2
            id="pillars-heading"
            className="text-center font-heading text-3xl font-semibold text-navy sm:text-4xl"
          >
            {t("pillarsHeading")}
          </h2>
          <ul className="mt-14 grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
            {pillars.map((p) => (
              <li key={p.title} className="text-center">
                <span className="mx-auto flex size-14 items-center justify-center rounded-full border border-gold/60 bg-navy text-gold">
                  <p.icon aria-hidden="true" className="size-6" strokeWidth={1.5} />
                </span>
                <h3 className="mt-5 font-heading text-xl font-semibold text-navy">{p.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{p.body}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <p className="mx-auto max-w-3xl px-4 py-12 text-center text-sm text-muted-foreground italic">
        {t("comingSoonNote")}
      </p>
    </>
  );
}
