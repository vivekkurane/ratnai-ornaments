import { z } from "zod";
import { cleanLine, cleanText } from "@/features/enquiries/schema";

/**
 * Validation for back-office catalogue forms. The server action is the
 * authority; the database repeats the critical rules as constraints.
 * Messages are English (the back-office is English-only).
 */

export const LOCALES = ["en", "mr", "hi"] as const;
export type Locale = (typeof LOCALES)[number];
export const LOCALE_LABELS: Record<Locale, string> = {
  en: "English",
  mr: "मराठी (Marathi)",
  hi: "हिन्दी (Hindi)",
};

export const PUBLISH_STATUSES = ["draft", "published", "archived"] as const;
export const AVAILABILITY = ["in_stock", "made_to_order", "out_of_stock", "discontinued"] as const;
export const AVAILABILITY_LABELS: Record<(typeof AVAILABILITY)[number], string> = {
  in_stock: "In stock",
  made_to_order: "Made to order",
  out_of_stock: "Out of stock",
  discontinued: "Discontinued",
};

export const STOCK_REASONS = [
  "opening_stock",
  "production",
  "sale",
  "return",
  "damage",
  "adjustment",
] as const;
export type StockReason = (typeof STOCK_REASONS)[number];
export const STOCK_REASON_LABELS: Record<StockReason, string> = {
  opening_stock: "Opening stock (+)",
  production: "Production finished (+)",
  sale: "Sold / dispatched (−)",
  return: "Returned by customer (+)",
  damage: "Damaged / melted (−)",
  adjustment: "Stock-take adjustment (+ or −)",
};
const INCOMING: readonly StockReason[] = ["opening_stock", "production", "return"];

// ---------------------------------------------------------------------------
// Field helpers (inputs arrive as strings from FormData)
// ---------------------------------------------------------------------------

const optionalText = (max: number, multiline = false) =>
  z
    .string()
    .optional()
    .transform((v) => (v ? (multiline ? cleanText(v) : cleanLine(v)) : ""))
    .pipe(z.string().max(max, `Use at most ${max} characters`))
    .transform((v) => v || null);

const requiredLine = (max: number, label: string) =>
  z
    .string({ error: `${label} is required` })
    .transform(cleanLine)
    .pipe(z.string().min(1, `${label} is required`).max(max, `Use at most ${max} characters`));

export const slugField = z
  .string({ error: "Slug is required" })
  .trim()
  .toLowerCase()
  .pipe(
    z
      .string()
      .min(1, "Slug is required")
      .max(80, "Use at most 80 characters")
      .regex(
        /^[a-z0-9]+(-[a-z0-9]+)*$/,
        "Use lowercase letters, numbers and single hyphens (e.g. silver-payal)",
      ),
  );

const codeField = (label: string, max: number) =>
  z
    .string({ error: `${label} is required` })
    .trim()
    .toUpperCase()
    .pipe(
      z
        .string()
        .min(2, `${label} is required`)
        .max(max, `Use at most ${max} characters`)
        .regex(/^[A-Z0-9-]+$/, "Use letters, numbers and hyphens only"),
    );

const optionalUuid = z
  .string()
  .optional()
  .transform((v) => v || null)
  .pipe(z.uuid("Choose a valid option").nullable());

const checkbox = z
  .union([z.literal("on"), z.literal("true"), z.literal("false"), z.literal("")])
  .optional()
  .transform((v) => v === "on" || v === "true");

/** Grams with up to 3 decimals; empty → null. */
const grams = z
  .string()
  .optional()
  .transform((v, ctx) => {
    const t = v?.trim().replace(",", ".");
    if (!t) return null;
    if (!/^\d{1,6}(\.\d{1,3})?$/.test(t) || Number(t) <= 0) {
      ctx.addIssue({ code: "custom", message: "Enter grams, e.g. 12.345 (up to 3 decimals)" });
      return z.NEVER;
    }
    return Number(t);
  });

const optionalInt = (min: number, max: number, message: string) =>
  z
    .string()
    .optional()
    .transform((v, ctx) => {
      const t = v?.trim();
      if (!t) return null;
      if (!/^-?\d+$/.test(t) || Number(t) < min || Number(t) > max) {
        ctx.addIssue({ code: "custom", message });
        return z.NEVER;
      }
      return Number(t);
    });

const sortOrder = optionalInt(-9999, 9999, "Enter a whole number between -9999 and 9999").transform(
  (v) => v ?? 0,
);

function translations<T extends z.ZodRawShape>(shape: T) {
  const required = z.object({ name: requiredLine(160, "English name"), ...shape });
  const optional = z.object({
    name: optionalText(160).transform((v) => v ?? ""),
    ...shape,
  });
  // A language left out entirely is treated as empty (falls back to English).
  const orEmpty = z.preprocess((v) => v ?? {}, optional);
  return z.object({ en: required, mr: orEmpty, hi: orEmpty });
}

// ---------------------------------------------------------------------------
// Categories and collections
// ---------------------------------------------------------------------------

const seoFields = {
  seo_title: optionalText(70),
  seo_description: optionalText(170),
};

export const categorySchema = z.object({
  id: optionalUuid,
  slug: slugField,
  parent_id: optionalUuid,
  sort_order: sortOrder,
  is_active: checkbox,
  translations: translations({ description: optionalText(2000, true), ...seoFields }),
});
export type CategoryInput = z.output<typeof categorySchema>;

export const collectionSchema = z.object({
  id: optionalUuid,
  slug: slugField,
  sort_order: sortOrder,
  is_active: checkbox,
  translations: translations({
    tagline: optionalText(200),
    description: optionalText(4000, true),
    ...seoFields,
  }),
});
export type CollectionInput = z.output<typeof collectionSchema>;

// ---------------------------------------------------------------------------
// Products
// ---------------------------------------------------------------------------

export const productSchema = z
  .object({
    id: optionalUuid,
    code: codeField("Product code", 32),
    slug: slugField,
    category_id: optionalUuid,
    status: z.enum(PUBLISH_STATUSES, { error: "Choose a status" }),
    availability: z.enum(AVAILABILITY, { error: "Choose availability" }),
    purity_grade_id: optionalUuid,
    purity_verified: checkbox,
    gross_weight_g: grams,
    net_weight_g: grams,
    weight_tolerance_note: optionalText(120),
    is_featured: checkbox,
    is_customisable: checkbox,
    min_order_qty_wholesale: optionalInt(1, 1_000_000, "Enter a whole number of pieces"),
    sort_order: sortOrder,
    collection_ids: z.array(z.uuid()).max(20).default([]),
    translations: translations({
      short_description: optionalText(300),
      description: optionalText(8000, true),
      care_instructions: optionalText(2000, true),
      ...seoFields,
    }),
  })
  .superRefine((v, ctx) => {
    if (v.net_weight_g !== null && v.gross_weight_g !== null && v.net_weight_g > v.gross_weight_g) {
      ctx.addIssue({
        code: "custom",
        path: ["net_weight_g"],
        message: "Net weight cannot exceed gross weight",
      });
    }
    // Purity is shown publicly only when verified, and only against a grade.
    if (v.purity_verified && !v.purity_grade_id) {
      ctx.addIssue({
        code: "custom",
        path: ["purity_grade_id"],
        message: "Choose the purity grade that was verified",
      });
    }
  });
export type ProductInput = z.output<typeof productSchema>;

export const variantSchema = z
  .object({
    id: optionalUuid,
    product_id: z.uuid(),
    sku: codeField("SKU", 48),
    size_label: optionalText(60),
    variant_label: optionalText(60),
    gross_weight_g: grams,
    net_weight_g: grams,
    availability: z
      .enum(["", ...AVAILABILITY])
      .optional()
      .transform((v) => v || null),
    is_active: checkbox,
    sort_order: sortOrder,
    // Optional size-level making charge; empty = use the product's.
    making_charge_type: z
      .enum(["", "fixed", "per_gram"])
      .optional()
      .transform((v) => v || null),
    making_charge_value: z
      .string()
      .optional()
      .transform((v, ctx) => {
        const t = v?.trim().replace(/,/g, "");
        if (!t) return null;
        if (!/^\d{1,8}(\.\d{1,2})?$/.test(t)) {
          ctx.addIssue({ code: "custom", message: "Enter rupees with at most 2 decimals" });
          return z.NEVER;
        }
        return Number(t);
      }),
  })
  .superRefine((v, ctx) => {
    if (Boolean(v.making_charge_type) !== (v.making_charge_value !== null)) {
      ctx.addIssue({
        code: "custom",
        path: [v.making_charge_type ? "making_charge_value" : "making_charge_type"],
        message: v.making_charge_type ? "Enter the amount" : "Choose how the charge is calculated",
      });
    }
    if (!v.size_label && !v.variant_label) {
      ctx.addIssue({
        code: "custom",
        path: ["size_label"],
        message: "Give a size or a variant name",
      });
    }
    if (v.net_weight_g !== null && v.gross_weight_g !== null && v.net_weight_g > v.gross_weight_g) {
      ctx.addIssue({
        code: "custom",
        path: ["net_weight_g"],
        message: "Net weight cannot exceed gross weight",
      });
    }
  });
export type VariantInput = z.output<typeof variantSchema>;

// ---------------------------------------------------------------------------
// Images
// ---------------------------------------------------------------------------

export const IMAGE_RULES = {
  maxBytes: 8 * 1024 * 1024,
  accept: "image/jpeg,image/png,image/webp",
} as const;

const altText = optionalText(200);

export const imageDetailsSchema = z.object({
  id: z.uuid(),
  product_id: z.uuid(),
  /** "photo" = a photograph of this actual product; "placeholder" = artwork/illustration. */
  kind: z.enum(["photo", "placeholder"], { error: "Say whether this is a real photograph" }),
  alt_en: altText,
  alt_mr: altText,
  alt_hi: altText,
});

export const imageUploadSchema = imageDetailsSchema.omit({ id: true });

// ---------------------------------------------------------------------------
// Inventory
// ---------------------------------------------------------------------------

export const stockMovementSchema = z
  .object({
    variant_id: z.uuid("Choose a product size"),
    reason: z.enum(STOCK_REASONS, { error: "Choose a reason" }),
    direction: z.enum(["in", "out"]).optional(),
    quantity: optionalInt(1, 100_000, "Enter a whole number of pieces (1–100000)").pipe(
      z.number({ error: "Enter the number of pieces" }),
    ),
    reference: optionalText(120),
    note: optionalText(500),
  })
  .superRefine((v, ctx) => {
    if (v.reason === "adjustment" && !v.direction) {
      ctx.addIssue({
        code: "custom",
        path: ["direction"],
        message: "Say whether stock goes up or down",
      });
    }
  })
  .transform((v) => ({
    variant_id: v.variant_id,
    reason: v.reason,
    quantity_change: signedQuantity(v.reason, v.quantity, v.direction),
    reference: v.reference,
    note: v.note,
  }));

/** Incoming reasons add stock, outgoing reasons remove it; adjustments say which. */
export function signedQuantity(reason: StockReason, quantity: number, direction?: "in" | "out") {
  if (reason === "adjustment") return direction === "out" ? -quantity : quantity;
  return INCOMING.includes(reason) ? quantity : -quantity;
}

// ---------------------------------------------------------------------------
// Utilities
// ---------------------------------------------------------------------------

/** Suggests a URL slug from an English name. */
export function slugify(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/g, "");
}

/**
 * Turns FormData into a nested object: `translations.en.name` becomes
 * `{ translations: { en: { name } } }`. Keys ending in `[]` collect arrays.
 * Files are skipped. Only plain identifier segments are accepted.
 */
export function formDataToObject(formData: FormData): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [rawKey, value] of formData.entries()) {
    if (typeof value !== "string") continue;
    const isArray = rawKey.endsWith("[]");
    const path = (isArray ? rawKey.slice(0, -2) : rawKey).split(".");
    if (path.some((p) => !/^[a-z][a-z0-9_]*$/i.test(p))) continue;

    let node = out;
    for (const segment of path.slice(0, -1)) {
      const next = node[segment];
      if (typeof next !== "object" || next === null || Array.isArray(next)) node[segment] = {};
      node = node[segment] as Record<string, unknown>;
    }
    const leaf = path[path.length - 1];
    const v = value.slice(0, 10_000);
    if (isArray) {
      const arr = Array.isArray(node[leaf]) ? (node[leaf] as string[]) : [];
      arr.push(v);
      node[leaf] = arr;
    } else {
      node[leaf] = v;
    }
  }
  return out;
}

/** Flattens Zod issues to `{ "translations.en.name": "message" }` (first per field). */
export function issuesToFieldErrors(issues: z.core.$ZodIssue[]): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const issue of issues) {
    const key = issue.path.map(String).join(".") || "form";
    errors[key] ??= issue.message;
  }
  return errors;
}
