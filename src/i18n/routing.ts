import { defineRouting } from "next-intl/routing";

export const locales = ["en", "mr", "hi"] as const;
export type AppLocale = (typeof locales)[number];

export const routing = defineRouting({
  locales,
  defaultLocale: "en",
  // Every public URL carries its locale (/en, /mr, /hi) for clear hreflang/SEO.
  localePrefix: "always",
});

export function isAppLocale(value: unknown): value is AppLocale {
  return typeof value === "string" && (locales as readonly string[]).includes(value);
}

/** BCP-47 tags used for Intl formatting and <html lang>. */
export const intlLocale: Record<AppLocale, string> = {
  en: "en-IN",
  mr: "mr-IN",
  hi: "hi-IN",
};
