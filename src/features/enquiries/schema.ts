import { z } from "zod";

/**
 * Enquiry form schema, shared by the browser (instant feedback) and the server
 * action (the authority). Error messages are translation keys under
 * `Enquiry.errors`, so both sides report errors in the visitor's language.
 */

export const ENQUIRY_TYPES = [
  "general",
  "product",
  "wholesale",
  "bulk_manufacturing",
  "private_label",
  "custom_design",
] as const;
export type EnquiryType = (typeof ENQUIRY_TYPES)[number];

export const CONTACT_PREFERENCES = ["whatsapp", "phone", "email"] as const;

export const ATTACHMENT_RULES = {
  maxFiles: 3,
  maxFileBytes: 5 * 1024 * 1024,
  maxTotalBytes: 8 * 1024 * 1024,
  accept: "image/jpeg,image/png,image/webp,application/pdf",
} as const;

/** Types that may carry design references (images / PDF). */
export const TYPES_WITH_ATTACHMENTS: readonly EnquiryType[] = [
  "custom_design",
  "private_label",
  "bulk_manufacturing",
];

export type EnquiryErrorKey =
  | "required"
  | "tooLong"
  | "invalidEmail"
  | "invalidPhone"
  | "invalidGst"
  | "invalidQuantity"
  | "contactRequired"
  | "phoneForPreference"
  | "emailForPreference"
  | "consentRequired";

// Control characters (except tab/newline), zero-width and bidi-override
// characters are removed: they are invisible and used to disguise content.
const STRIP_CHARS =
  /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200B-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFEFF]/g;

/** Normalises free text. Output is stored and rendered as plain text only. */
export function cleanText(value: string): string {
  return value
    .normalize("NFC")
    .replace(/\r\n?/g, "\n")
    .replace(STRIP_CHARS, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Single-line text: newlines and tabs collapse to spaces. */
export function cleanLine(value: string): string {
  return cleanText(value).replace(/\s+/g, " ");
}

/**
 * Normalises a phone number to E.164. Accepts Indian mobile numbers written
 * locally (98xxxxxxxx, 098xxxxxxxx, 91 98xxxxxxxx) or any +country number.
 * Returns null when the value cannot be a phone number.
 */
export function normalizePhone(value: string): string | null {
  const compact = value.replace(/[\s\-().]/g, "");
  if (/^[6-9]\d{9}$/.test(compact)) return `+91${compact}`;
  if (/^0[6-9]\d{9}$/.test(compact)) return `+91${compact.slice(1)}`;
  if (/^91[6-9]\d{9}$/.test(compact)) return `+${compact}`;
  if (/^00[1-9]\d{6,14}$/.test(compact)) return `+${compact.slice(2)}`;
  if (/^\+[1-9]\d{6,14}$/.test(compact)) return compact;
  return null;
}

const optionalLine = (max: number) =>
  z
    .string()
    .optional()
    .transform((v) => (v ? cleanLine(v) : ""))
    .pipe(z.string().max(max, "tooLong"))
    .transform((v) => v || undefined);

export const enquirySchema = z
  .object({
    type: z.enum(ENQUIRY_TYPES),
    name: z.string().transform(cleanLine).pipe(z.string().min(1, "required").max(120, "tooLong")),
    phone: z
      .string()
      .optional()
      .transform((v, ctx) => {
        const trimmed = v?.trim();
        if (!trimmed) return undefined;
        const phone = normalizePhone(trimmed);
        if (!phone) {
          ctx.addIssue({ code: "custom", message: "invalidPhone" });
          return z.NEVER;
        }
        return phone;
      }),
    email: z
      .string()
      .optional()
      .transform((v) => v?.trim().toLowerCase() || undefined)
      .pipe(z.email("invalidEmail").max(254, "tooLong").optional()),
    preferredContact: z
      .enum(["", ...CONTACT_PREFERENCES])
      .optional()
      .transform((v) => v || undefined),
    companyName: optionalLine(160),
    gstNumber: z
      .string()
      .optional()
      .transform((v) => v?.replace(/\s/g, "").toUpperCase() || undefined)
      .pipe(
        z
          .string()
          .regex(/^[0-9]{2}[A-Z0-9]{13}$/, "invalidGst")
          .optional(),
      ),
    city: optionalLine(80),
    state: optionalLine(80),
    quantity: z
      .string()
      .optional()
      .transform((v, ctx) => {
        const trimmed = v?.trim().replace(/,/g, "");
        if (!trimmed) return undefined;
        if (!/^\d{1,7}$/.test(trimmed) || Number(trimmed) < 1) {
          ctx.addIssue({ code: "custom", message: "invalidQuantity" });
          return z.NEVER;
        }
        return Number(trimmed);
      }),
    productCode: z
      .string()
      .optional()
      .transform((v) => v?.trim().toUpperCase() || undefined)
      .pipe(
        z
          .string()
          .regex(/^[A-Z0-9-]{2,32}$/, "required")
          .optional(),
      ),
    size: optionalLine(60),
    productInterest: optionalLine(300),
    brandName: optionalLine(120),
    timeline: optionalLine(120),
    message: z
      .string()
      .transform(cleanText)
      .pipe(z.string().min(1, "required").max(4000, "tooLong")),
    consent: z.boolean().refine((v) => v, "consentRequired"),
    /** Honeypot: hidden from people, often filled in by bots. */
    website: z.string().max(200).optional(),
  })
  .superRefine((v, ctx) => {
    const need = (path: keyof typeof v, ok: unknown) => {
      if (!ok) ctx.addIssue({ code: "custom", path: [path], message: "required" });
    };

    if (!v.phone && !v.email) {
      ctx.addIssue({ code: "custom", path: ["phone"], message: "contactRequired" });
    }
    if ((v.preferredContact === "whatsapp" || v.preferredContact === "phone") && !v.phone) {
      ctx.addIssue({ code: "custom", path: ["phone"], message: "phoneForPreference" });
    }
    if (v.preferredContact === "email" && !v.email) {
      ctx.addIssue({ code: "custom", path: ["email"], message: "emailForPreference" });
    }

    switch (v.type) {
      case "product":
        need("productCode", v.productCode);
        break;
      case "wholesale":
        need("companyName", v.companyName);
        need("city", v.city);
        break;
      case "bulk_manufacturing":
        need("productInterest", v.productInterest);
        need("quantity", v.quantity);
        break;
      case "private_label":
        need("companyName", v.companyName);
        need("productInterest", v.productInterest);
        break;
    }
  });

export type EnquiryFormValues = z.input<typeof enquirySchema>;
export type EnquiryData = z.output<typeof enquirySchema>;

/** Which optional field groups each enquiry type shows. */
export const TYPE_FIELDS: Record<
  EnquiryType,
  {
    product?: boolean;
    business?: boolean;
    quantity?: boolean;
    productInterest?: boolean;
    brandName?: boolean;
    timeline?: boolean;
  }
> = {
  general: {},
  product: { product: true, quantity: true },
  wholesale: { business: true, quantity: true, productInterest: true },
  bulk_manufacturing: { business: true, quantity: true, productInterest: true, timeline: true },
  private_label: {
    business: true,
    quantity: true,
    productInterest: true,
    brandName: true,
    timeline: true,
  },
  custom_design: { quantity: true, timeline: true },
};

/** Fields that are required for a type, so the form can mark them. */
export const REQUIRED_BY_TYPE: Record<EnquiryType, readonly string[]> = {
  general: [],
  product: ["productCode"],
  wholesale: ["companyName", "city"],
  bulk_manufacturing: ["productInterest", "quantity"],
  private_label: ["companyName", "productInterest"],
  custom_design: [],
};

/** Enquiry result returned by the server action to the form. */
export type SubmitEnquiryResult =
  | { status: "success"; reference: string | null; demo?: boolean }
  | { status: "invalid"; fieldErrors: Partial<Record<string, EnquiryErrorKey>> }
  | {
      status: "error";
      code: "rateLimited" | "verificationFailed" | "unavailable" | "attachmentInvalid" | "server";
    };
