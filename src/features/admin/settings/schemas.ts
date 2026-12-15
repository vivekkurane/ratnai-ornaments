import { z } from "zod";
import { cleanLine, normalizePhone } from "@/features/enquiries/schema";
import type { AdminRole } from "@/types/database.types";

/** Validation for business settings and admin user management (English messages). */

const optionalLine = (max: number) =>
  z
    .string()
    .optional()
    .transform((v) => (v ? cleanLine(v) : ""))
    .pipe(z.string().max(max, `Use at most ${max} characters`))
    .transform((v) => v || null);

const requiredLine = (max: number, label: string) =>
  z
    .string({ error: `${label} is required` })
    .transform(cleanLine)
    .pipe(z.string().min(1, `${label} is required`).max(max, `Use at most ${max} characters`));

const phone = z
  .string()
  .optional()
  .transform((v, ctx) => {
    const t = v?.trim();
    if (!t) return null;
    const e164 = normalizePhone(t);
    if (!e164) {
      ctx.addIssue({
        code: "custom",
        message: "Enter a mobile number, or a landline with its code, e.g. +91 230 2xxxxxx",
      });
      return z.NEVER;
    }
    return e164;
  });

const email = z
  .string()
  .optional()
  .transform((v) => v?.trim().toLowerCase() || null)
  .pipe(z.email("Enter a valid email address").max(254).nullable());

const httpsUrl = (label: string) =>
  z
    .string()
    .optional()
    .transform((v) => v?.trim() || null)
    .pipe(
      z
        .url({ protocol: /^https$/, error: `${label} must be a full https:// link` })
        .max(500)
        .nullable(),
    );

export const SOCIAL_NETWORKS = ["instagram", "facebook", "youtube", "linkedin"] as const;
export type SocialNetwork = (typeof SOCIAL_NETWORKS)[number];
export const SOCIAL_LABELS: Record<SocialNetwork, string> = {
  instagram: "Instagram",
  facebook: "Facebook",
  youtube: "YouTube",
  linkedin: "LinkedIn",
};

const perLocale = (max: number) =>
  z
    .object({
      en: optionalLine(max),
      mr: optionalLine(max),
      hi: optionalLine(max),
    })
    .partial()
    .optional()
    .transform((v) => {
      const out: Record<string, string> = {};
      for (const [k, s] of Object.entries(v ?? {})) if (s) out[k] = s;
      return out;
    });

export const businessSettingsSchema = z
  .object({
    business_name: requiredLine(120, "Business name"),
    address_line1: optionalLine(160),
    address_line2: optionalLine(160),
    village_city: optionalLine(80),
    taluka: optionalLine(80),
    district: optionalLine(80),
    state: optionalLine(80),
    postal_code: z
      .string()
      .optional()
      .transform((v) => v?.replace(/\s/g, "") || null)
      .pipe(
        z
          .string()
          .regex(/^[1-9][0-9]{5}$/, "Enter the 6-digit PIN code")
          .nullable(),
      ),
    phone_primary: phone,
    phone_secondary: phone,
    whatsapp_number: phone,
    email_general: email,
    email_wholesale: email,
    gstin: z
      .string()
      .optional()
      .transform((v) => v?.replace(/\s/g, "").toUpperCase() || null)
      .pipe(
        z
          .string()
          .regex(/^[0-9]{2}[A-Z0-9]{13}$/, "Enter the 15-character GSTIN")
          .nullable(),
      ),
    business_hours: perLocale(200),
    map_url: httpsUrl("The map link"),
    social: z
      .object({
        instagram: httpsUrl("The Instagram link"),
        facebook: httpsUrl("The Facebook link"),
        youtube: httpsUrl("The YouTube link"),
        linkedin: httpsUrl("The LinkedIn link"),
      })
      .partial()
      .optional(),
    years_of_experience: z
      .string()
      .optional()
      .transform((v) => v?.trim() || null)
      .pipe(
        z
          .string()
          .regex(/^\d{1,3}$/, "Enter a whole number of years")
          .transform(Number)
          .nullable(),
      ),
    enquiry_notification_emails: z
      .string()
      .optional()
      .transform((v, ctx) => {
        const list = [
          ...new Set(
            (v ?? "")
              .split(/[\s,;]+/)
              .map((s) => s.trim().toLowerCase())
              .filter(Boolean),
          ),
        ];
        if (list.length > 10) {
          ctx.addIssue({ code: "custom", message: "Use at most 10 addresses" });
          return z.NEVER;
        }
        const bad = list.find((e) => !z.email().safeParse(e).success);
        if (bad) {
          ctx.addIssue({ code: "custom", message: `“${bad}” is not a valid email address` });
          return z.NEVER;
        }
        return list;
      }),
  })
  .transform(({ social, ...rest }) => {
    const social_links: Record<string, string> = {};
    for (const [k, v] of Object.entries(social ?? {})) if (v) social_links[k] = v;
    return { ...rest, social_links };
  });

export type BusinessSettingsInput = z.output<typeof businessSettingsSchema>;

// ---------------------------------------------------------------------------
// Admin users
// ---------------------------------------------------------------------------

export const ADMIN_ROLES = [
  "owner",
  "admin",
  "catalog_manager",
  "content_editor",
  "enquiry_manager",
] as const satisfies readonly AdminRole[];

export const ROLE_DESCRIPTIONS: Record<AdminRole, string> = {
  owner: "Everything, including managing other owners.",
  admin: "Everything except managing owners.",
  catalog_manager: "Products, categories, stock, silver rates and making charges.",
  content_editor: "Banners, page text and translations.",
  enquiry_manager: "The enquiry inbox.",
};

/** Roles an admin may grant: only owners can create or manage owners. */
export function grantableRoles(actor: AdminRole): AdminRole[] {
  if (actor === "owner") return [...ADMIN_ROLES];
  if (actor === "admin") return ADMIN_ROLES.filter((r) => r !== "owner");
  return [];
}

export const inviteSchema = z.object({
  full_name: requiredLine(120, "Name"),
  email: z
    .string({ error: "Email is required" })
    .trim()
    .toLowerCase()
    .pipe(z.email("Enter a valid email address").max(254)),
  role: z.enum(ADMIN_ROLES, { error: "Choose a role" }),
});

export const adminUserUpdateSchema = z.object({
  id: z.uuid(),
  full_name: requiredLine(120, "Name"),
  role: z.enum(ADMIN_ROLES, { error: "Choose a role" }),
  is_active: z
    .union([z.literal("on"), z.literal("")])
    .optional()
    .transform((v) => v === "on"),
});
