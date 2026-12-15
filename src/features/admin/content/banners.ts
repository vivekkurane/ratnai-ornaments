import "server-only";
import { resolveImageUrl } from "@/features/catalog/images";
import { SITE_MEDIA_BUCKET, type BannerTranslation } from "@/features/content/banners";
import { createClient } from "@/lib/supabase/server";

/** Back-office banner reads (RLS: content roles see every banner). */

export type AdminBanner = {
  id: string;
  placement: string;
  imageUrl: string;
  mobileImageUrl: string | null;
  linkHref: string | null;
  startsAt: string | null;
  endsAt: string | null;
  isActive: boolean;
  sortOrder: number;
  updatedAt: string;
  translations: Partial<Record<"en" | "mr" | "hi", Omit<BannerTranslation, "locale">>>;
};

export async function getAdminBanners(): Promise<AdminBanner[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("banners")
    .select(
      "id, placement, image_path, mobile_image_path, link_href, starts_at, ends_at, is_active, sort_order, updated_at, banner_translations(locale, title, subtitle, cta_label, alt_text)",
    )
    .order("placement")
    .order("sort_order")
    .order("created_at", { ascending: false })
    .overrideTypes<
      {
        id: string;
        placement: string;
        image_path: string;
        mobile_image_path: string | null;
        link_href: string | null;
        starts_at: string | null;
        ends_at: string | null;
        is_active: boolean;
        sort_order: number;
        updated_at: string;
        banner_translations: BannerTranslation[];
      }[],
      { merge: false }
    >();
  if (error) throw error;
  return (data ?? []).map((b) => ({
    id: b.id,
    placement: b.placement,
    imageUrl: resolveImageUrl(b.image_path, SITE_MEDIA_BUCKET),
    mobileImageUrl: b.mobile_image_path
      ? resolveImageUrl(b.mobile_image_path, SITE_MEDIA_BUCKET)
      : null,
    linkHref: b.link_href,
    startsAt: b.starts_at,
    endsAt: b.ends_at,
    isActive: b.is_active,
    sortOrder: b.sort_order,
    updatedAt: b.updated_at,
    translations: Object.fromEntries(b.banner_translations.map(({ locale, ...t }) => [locale, t])),
  }));
}

/** Where a banner stands right now, for the admin list. */
export function bannerState(
  b: Pick<AdminBanner, "isActive" | "startsAt" | "endsAt">,
  now = Date.now(),
): "live" | "scheduled" | "ended" | "off" {
  if (!b.isActive) return "off";
  if (b.startsAt && Date.parse(b.startsAt) > now) return "scheduled";
  if (b.endsAt && Date.parse(b.endsAt) <= now) return "ended";
  return "live";
}
