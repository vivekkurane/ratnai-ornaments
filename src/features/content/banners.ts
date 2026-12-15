import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { resolveImageUrl } from "@/features/catalog/images";
import type { AppLocale } from "@/i18n/routing";
import { isSupabaseConfigured } from "@/lib/env";
import { createPublicClient } from "@/lib/supabase/public";

export const BANNERS_TAG = "banners";
export const SITE_MEDIA_BUCKET = "site-media";

export type BannerTranslation = {
  locale: AppLocale;
  title: string | null;
  subtitle: string | null;
  cta_label: string | null;
  alt_text: string;
};

type BannerQueryRow = {
  id: string;
  image_path: string;
  mobile_image_path: string | null;
  link_href: string | null;
  sort_order: number;
  banner_translations: BannerTranslation[];
};

export type Banner = {
  id: string;
  imageUrl: string;
  mobileImageUrl: string | null;
  href: string | null;
  title: string | null;
  subtitle: string | null;
  ctaLabel: string | null;
  alt: string;
};

/**
 * Live banners for a placement, in order. Row Level Security returns only
 * active banners inside their schedule; the short cache lets a scheduled
 * banner appear or disappear within about five minutes.
 */
export async function getLiveBanners(
  placement: string,
  locale: AppLocale,
  limit = 3,
): Promise<Banner[]> {
  "use cache";
  cacheTag(BANNERS_TAG);
  cacheLife({ stale: 60, revalidate: 300, expire: 3600 });

  if (!isSupabaseConfigured) return [];
  const { data, error } = await createPublicClient()
    .from("banners")
    .select(
      "id, image_path, mobile_image_path, link_href, sort_order, banner_translations(locale, title, subtitle, cta_label, alt_text)",
    )
    .eq("placement", placement)
    .order("sort_order")
    .order("created_at", { ascending: false })
    .limit(limit)
    .overrideTypes<BannerQueryRow[], { merge: false }>();
  if (error) {
    console.error("[banners] Failed to load banners", error.message);
    return [];
  }
  return (data ?? []).map((b) => {
    const tr = b.banner_translations ?? [];
    const en = tr.find((t) => t.locale === "en");
    const own = tr.find((t) => t.locale === locale);
    // Each field falls back to English separately.
    const pick = <K extends "title" | "subtitle" | "cta_label">(k: K) =>
      own?.[k] ?? en?.[k] ?? null;
    return {
      id: b.id,
      imageUrl: resolveImageUrl(b.image_path, SITE_MEDIA_BUCKET),
      mobileImageUrl: b.mobile_image_path
        ? resolveImageUrl(b.mobile_image_path, SITE_MEDIA_BUCKET)
        : null,
      href: b.link_href,
      title: pick("title"),
      subtitle: pick("subtitle"),
      ctaLabel: pick("cta_label"),
      alt: own?.alt_text ?? en?.alt_text ?? "",
    };
  });
}
