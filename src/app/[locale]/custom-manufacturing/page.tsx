import type { Metadata } from "next";
import { locale as rootLocale } from "next/root-params";
import { getTranslations } from "next-intl/server";
import { ComingSoon } from "@/components/layout/coming-soon";
import { isAppLocale } from "@/i18n/routing";
import { buildAlternates } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await rootLocale();
  if (!isAppLocale(locale)) return {};
  const t = await getTranslations({ locale, namespace: "Nav" });
  return {
    title: t("customManufacturing"),
    alternates: buildAlternates(locale, "/custom-manufacturing"),
  };
}

// Built in P2 — placeholder keeps navigation and localisation testable.
export default async function Page() {
  const t = await getTranslations("Nav");
  return <ComingSoon title={t("customManufacturing")} />;
}
