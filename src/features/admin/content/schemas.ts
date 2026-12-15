import { z } from "zod";
import { cleanLine } from "@/features/enquiries/schema";

/** Validation for banners (English messages). */

export const BANNER_PLACEMENTS = ["home"] as const;
export type BannerPlacement = (typeof BANNER_PLACEMENTS)[number];
export const BANNER_PLACEMENT_LABELS: Record<BannerPlacement, string> = {
  home: "Home page, below the main heading (up to 3 shown)",
};

export const BANNER_IMAGE_RULES = {
  minDesktopWidth: 1200,
  minMobileWidth: 600,
} as const;

const optionalLine = (max: number) =>
  z
    .string()
    .optional()
    .transform((v) => (v ? cleanLine(v) : ""))
    .pipe(z.string().max(max, `Use at most ${max} characters`))
    .transform((v) => v || null);

/**
 * A `datetime-local` value, read as India time (IST, UTC+5:30, no daylight
 * saving) and returned as an ISO timestamp.
 */
const istDateTime = z
  .string()
  .optional()
  .transform((v, ctx) => {
    const t = v?.trim();
    if (!t) return null;
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(t) || Number.isNaN(Date.parse(`${t}:00+05:30`))) {
      ctx.addIssue({ code: "custom", message: "Enter a date and time" });
      return z.NEVER;
    }
    return new Date(`${t}:00+05:30`).toISOString();
  });

/** ISO timestamp → `datetime-local` value in India time. */
export function toIstInput(iso: string | null | undefined): string {
  if (!iso) return "";
  const ist = new Date(Date.parse(iso) + 330 * 60_000);
  return ist.toISOString().slice(0, 16);
}

/**
 * Site links are shown in the visitor's language, so a language prefix pasted
 * from the address bar ("/en/products") is dropped ("/products").
 */
export function withoutLocale(href: string): string {
  if (!href.startsWith("/")) return href;
  const rest = href.replace(/^\/(?:en|mr|hi)(?=[/?#]|$)/, "");
  return rest.startsWith("/") ? rest : `/${rest}`;
}

const translation = z.object({
  title: optionalLine(120),
  subtitle: optionalLine(240),
  cta_label: optionalLine(40),
  alt_text: optionalLine(200),
});

export const bannerSchema = z
  .object({
    id: z
      .string()
      .optional()
      .transform((v) => v || null)
      .pipe(z.uuid().nullable()),
    placement: z.enum(BANNER_PLACEMENTS),
    link_href: z
      .string()
      .optional()
      .transform((v) => (v?.trim() ? withoutLocale(v.trim()) : null))
      .pipe(
        z
          .string()
          .max(500)
          .refine(
            (v) => /^\/(?!\/)[^\s]*$/.test(v) || /^https:\/\/[^\s]+$/.test(v),
            "Use a page on this site (e.g. /products) or a full https:// link",
          )
          .nullable(),
      ),
    starts_at: istDateTime,
    ends_at: istDateTime,
    is_active: z
      .union([z.literal("on"), z.literal("")])
      .optional()
      .transform((v) => v === "on"),
    sort_order: z
      .string()
      .optional()
      .transform((v) => v?.trim() || "0")
      .pipe(
        z
          .string()
          .regex(/^-?\d{1,4}$/, "Enter a whole number")
          .transform(Number),
      ),
    translations: z.object({
      en: translation,
      mr: translation.optional(),
      hi: translation.optional(),
    }),
  })
  .superRefine((v, ctx) => {
    if (!v.translations.en.alt_text) {
      ctx.addIssue({
        code: "custom",
        path: ["translations", "en", "alt_text"],
        message: "Describe the image for people who cannot see it",
      });
    }
    if (v.starts_at && v.ends_at && v.ends_at <= v.starts_at) {
      ctx.addIssue({
        code: "custom",
        path: ["ends_at"],
        message: "The end must be after the start",
      });
    }
    for (const locale of ["en", "mr", "hi"] as const) {
      const t = v.translations[locale];
      if (t?.cta_label && !v.link_href) {
        ctx.addIssue({
          code: "custom",
          path: ["link_href"],
          message: "A button label needs a link",
        });
        break;
      }
    }
  });

export type BannerInput = z.output<typeof bannerSchema>;
