import type { Metadata } from "next";
import { locale as rootLocale } from "next/root-params";
import { getTranslations } from "next-intl/server";
import { isAppLocale } from "@/i18n/routing";
import { buildAlternates } from "@/lib/seo";

/** Metadata for simple static pages whose copy lives in a message namespace with title/metaDescription. */
export async function staticPageMetadata(namespace: string, path: string): Promise<Metadata> {
  const locale = await rootLocale();
  if (!isAppLocale(locale)) return {};
  const t = await getTranslations({ locale, namespace });
  return {
    title: t("metaTitle"),
    description: t("metaDescription"),
    alternates: buildAlternates(locale, path),
  };
}
