import type { Metadata } from "next";
import { locales, routing, type AppLocale } from "@/i18n/routing";

/**
 * Canonical + hreflang alternates for a locale-independent path ("/about").
 * metadataBase (set in the locale layout) turns these into absolute URLs.
 */
export function buildAlternates(locale: AppLocale, path: string): Metadata["alternates"] {
  const clean = path === "/" ? "" : path;
  const languages: Record<string, string> = {};
  for (const l of locales) languages[`${l}-IN`] = `/${l}${clean}`;
  languages["x-default"] = `/${routing.defaultLocale}${clean}`;
  return { canonical: `/${locale}${clean}`, languages };
}
