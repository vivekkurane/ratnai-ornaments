import { Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { cacheLife } from "next/cache";
import { getTranslations } from "next-intl/server";
import { Logo, OrnamentDivider } from "@/components/brand/logo";
import { collectionNav, primaryNav } from "@/config/navigation";
import { getPublicBusinessSettings } from "@/features/settings/queries";
import { Link } from "@/i18n/navigation";
import { toWhatsAppDigits } from "@/lib/format";

async function getCopyrightYear() {
  "use cache";
  cacheLife("days");
  return new Date().getFullYear();
}

export async function SiteFooter() {
  const [t, tNav, tBrand, settings, year] = await Promise.all([
    getTranslations("Footer"),
    getTranslations("Nav"),
    getTranslations("Brand"),
    getPublicBusinessSettings(),
    getCopyrightYear(),
  ]);

  const contacts = [
    settings.phonePrimary && {
      icon: Phone,
      label: t("phone"),
      value: settings.phonePrimary,
      href: `tel:${settings.phonePrimary}`,
    },
    settings.whatsappNumber && {
      icon: MessageCircle,
      label: t("whatsapp"),
      value: settings.whatsappNumber,
      href: `https://wa.me/${toWhatsAppDigits(settings.whatsappNumber)}`,
    },
    settings.emailGeneral && {
      icon: Mail,
      label: t("email"),
      value: settings.emailGeneral,
      href: `mailto:${settings.emailGeneral}`,
    },
  ].filter(Boolean) as { icon: typeof Phone; label: string; value: string; href: string }[];

  const linkClass = "text-ivory/75 transition-colors hover:text-gold";

  return (
    <footer className="bg-jaali mt-auto border-t border-gold/25 text-ivory">
      <div className="mx-auto max-w-7xl px-4 pt-14 pb-8 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.2fr]">
          <div className="space-y-4">
            <Logo />
            <p className="font-heading text-lg text-gold italic">{tBrand("tagline")}</p>
            <p className="max-w-sm text-sm leading-relaxed text-ivory/70">{t("about")}</p>
          </div>

          <div>
            <h2 className="eyebrow mb-4 font-sans text-gold">{t("explore")}</h2>
            <ul className="space-y-2 text-sm">
              {collectionNav.map((n) => (
                <li key={n.href}>
                  <Link href={n.href} className={linkClass}>
                    {tNav(n.label)}
                  </Link>
                </li>
              ))}
              <li>
                <Link href="/products" className={linkClass}>
                  {tNav("products")}
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h2 className="eyebrow mb-4 font-sans text-gold">{t("business")}</h2>
            <ul className="space-y-2 text-sm">
              {primaryNav.map((n) => (
                <li key={n.href}>
                  <Link href={n.href} className={linkClass}>
                    {tNav(n.label)}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h2 className="eyebrow mb-4 font-sans text-gold">{t("visit")}</h2>
            <address className="space-y-3 text-sm not-italic">
              <p className="flex gap-2 text-ivory/75">
                <MapPin aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-gold" />
                {settings.mapUrl ? (
                  <a
                    href={settings.mapUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={linkClass}
                  >
                    {t("location")}
                  </a>
                ) : (
                  <span>{t("location")}</span>
                )}
              </p>
              {contacts.length ? (
                contacts.map((c) => (
                  <p key={c.label} className="flex gap-2">
                    <c.icon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-gold" />
                    <a href={c.href} className={linkClass}>
                      <span className="sr-only">{c.label}: </span>
                      {c.value}
                    </a>
                  </p>
                ))
              ) : (
                <p className="text-ivory/60 italic">{t("contactPending")}</p>
              )}
            </address>
          </div>
        </div>

        <OrnamentDivider className="my-10 opacity-80" />

        <div className="flex flex-col gap-3 text-xs text-ivory/55 md:flex-row md:items-center md:justify-between">
          <p>{t("rights", { year })}</p>
          <p className="max-w-xl md:text-right">{t("imageNotice")}</p>
        </div>
      </div>
    </footer>
  );
}
