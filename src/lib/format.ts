import { intlLocale, type AppLocale } from "@/i18n/routing";

/** E.164 (+919876543210) → digits only, as wa.me expects. */
export function toWhatsAppDigits(e164: string): string {
  return e164.replace(/\D/g, "");
}

export function formatINR(amount: number, locale: AppLocale): string {
  return new Intl.NumberFormat(intlLocale[locale], {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatGrams(grams: number, locale: AppLocale): string {
  return new Intl.NumberFormat(intlLocale[locale], {
    style: "unit",
    unit: "gram",
    maximumFractionDigits: 3,
  }).format(grams);
}
