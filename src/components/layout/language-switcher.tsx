"use client";

import { Globe } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { locales } from "@/i18n/routing";
import { cn } from "@/lib/utils";

const nativeNames = { en: "English", mr: "मराठी", hi: "हिन्दी" } as const;
const shortNames = { en: "EN", mr: "मरा", hi: "हिं" } as const;

/**
 * Plain links (not a JS-only menu) so switching works without JavaScript and
 * search engines can follow each language version.
 */
export function LanguageSwitcher({
  className,
  variant = "compact",
}: {
  className?: string;
  variant?: "compact" | "full";
}) {
  const t = useTranslations("Language");
  const pathname = usePathname();
  const current = useLocale();

  return (
    <nav aria-label={t("label")} className={cn("flex items-center gap-1", className)}>
      <Globe aria-hidden="true" className="mr-1 size-4 text-gold" />
      {locales.map((locale) => {
        const active = locale === current;
        return (
          <Link
            key={locale}
            href={pathname}
            locale={locale}
            hrefLang={locale}
            lang={locale}
            aria-current={active ? "true" : undefined}
            className={cn(
              "rounded-sm px-2 py-1 text-sm transition-colors",
              active ? "bg-gold/15 text-gold" : "text-ivory/80 hover:bg-white/5 hover:text-ivory",
            )}
          >
            <span aria-hidden={variant === "compact" ? true : undefined}>
              {variant === "compact" ? shortNames[locale] : nativeNames[locale]}
            </span>
            {variant === "compact" ? <span className="sr-only">{nativeNames[locale]}</span> : null}
          </Link>
        );
      })}
    </nav>
  );
}
