import { Clock, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { buildWhatsAppUrl } from "@/features/enquiries/whatsapp";
import { getPublicBusinessSettings } from "@/features/settings/queries";
import { Link } from "@/i18n/navigation";
import { staticPageMetadata } from "@/lib/page-metadata";
import { Skeleton } from "@/components/ui/skeleton";
import { EnquirySection } from "./enquiry-context";

export const generateMetadata = () => staticPageMetadata("Contact", "/contact");

export default async function ContactPage({ searchParams }: PageProps<"/[locale]/contact">) {
  const [t, tNav, tFooter, settings, locale] = await Promise.all([
    getTranslations("Contact"),
    getTranslations("Nav"),
    getTranslations("Footer"),
    getPublicBusinessSettings(),
    getLocale(),
  ]);
  // Opening hours in the page language, else English.
  const hours = settings.hours[locale] ?? settings.hours.en ?? null;

  const channels = [
    settings.whatsappNumber && {
      icon: MessageCircle,
      title: tFooter("whatsapp"),
      value: settings.whatsappNumber,
      href: buildWhatsAppUrl(settings.whatsappNumber, t("whatsappMessage")),
      external: true,
    },
    settings.phonePrimary && {
      icon: Phone,
      title: tFooter("phone"),
      value: settings.phonePrimary,
      href: `tel:${settings.phonePrimary}`,
    },
    settings.phoneSecondary && {
      icon: Phone,
      title: tFooter("phone"),
      value: settings.phoneSecondary,
      href: `tel:${settings.phoneSecondary}`,
    },
    settings.emailGeneral && {
      icon: Mail,
      title: tFooter("email"),
      value: settings.emailGeneral,
      href: `mailto:${settings.emailGeneral}`,
    },
    settings.emailWholesale && {
      icon: Mail,
      title: t("wholesaleEmail"),
      value: settings.emailWholesale,
      href: `mailto:${settings.emailWholesale}`,
    },
  ].filter(Boolean) as {
    icon: typeof Phone;
    title: string;
    value: string;
    href: string;
    external?: boolean;
  }[];

  return (
    <>
      <PageHeader
        eyebrow={t("eyebrow")}
        title={t("title")}
        description={t("intro")}
        breadcrumbLabel={tNav("breadcrumb")}
        crumbs={[{ label: tNav("home"), href: "/" }, { label: tNav("contact") }]}
      />

      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[1.6fr_1fr] lg:px-8">
        <section id="enquiry" aria-labelledby="enquiry-heading" className="scroll-mt-28 space-y-6">
          <h2 id="enquiry-heading" className="font-heading text-3xl font-semibold text-navy">
            {t("formTitle")}
          </h2>
          <Suspense fallback={<Skeleton className="h-[640px] w-full rounded-sm" />}>
            <EnquirySection searchParams={searchParams} />
          </Suspense>
        </section>

        <aside className="space-y-6">
          <div className="rounded-sm border border-border bg-white p-6">
            <h2 id="channels-heading" className="font-heading text-xl font-semibold text-navy">
              {t("channelsTitle")}
            </h2>
            {channels.length ? (
              <ul className="mt-4 space-y-3">
                {channels.map((c) => (
                  <li key={`${c.title}-${c.value}`}>
                    <a
                      href={c.href}
                      {...(c.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                      className="flex items-start gap-3 rounded-sm p-1 transition-colors hover:text-gold-deep"
                    >
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-navy text-gold">
                        <c.icon aria-hidden="true" className="size-4" />
                      </span>
                      <span>
                        <span className="block text-xs text-muted-foreground">{c.title}</span>
                        <span className="block font-medium break-all text-navy">{c.value}</span>
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-sm text-muted-foreground">{tFooter("contactPending")}</p>
            )}
          </div>

          <div className="rounded-sm border border-border bg-white p-6">
            <h2 className="flex items-center gap-2 font-heading text-xl font-semibold text-navy">
              <MapPin aria-hidden="true" className="size-5 text-gold-deep" />
              {tFooter("visit")}
            </h2>
            <address className="mt-3 text-charcoal/85 not-italic">
              {settings.address.length
                ? settings.address.map((line, i) => (
                    <span key={i} className="block">
                      {line}
                    </span>
                  ))
                : tFooter("location")}
            </address>
            {settings.mapUrl ? (
              <a
                href={settings.mapUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 inline-block text-sm font-medium text-gold-deep hover:underline"
              >
                {t("openMap")}
              </a>
            ) : null}
            {hours ? (
              <p className="mt-4 flex gap-2 text-sm text-charcoal">
                <Clock aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-gold-deep" />
                <span>
                  <span className="sr-only">{t("hoursLabel")}: </span>
                  {hours}
                </span>
              </p>
            ) : null}
            <p className="mt-4 flex gap-2 text-sm text-muted-foreground">
              {hours ? null : <Clock aria-hidden="true" className="mt-0.5 size-4 shrink-0" />}
              {t("visitNote")}
            </p>
          </div>

          <div className="rounded-sm border border-border bg-white p-6">
            <h2 className="font-heading text-xl font-semibold text-navy">{t("businessTitle")}</h2>
            <p className="mt-2 text-sm text-muted-foreground">{t("businessBody")}</p>
            <div className="mt-4 flex flex-col gap-2 text-sm font-medium">
              <Link href="/wholesale" className="text-gold-deep hover:underline">
                {tNav("wholesale")} →
              </Link>
              <Link href="/custom-manufacturing" className="text-gold-deep hover:underline">
                {tNav("customManufacturing")} →
              </Link>
            </div>
          </div>
        </aside>
      </div>
    </>
  );
}
