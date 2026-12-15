import { z } from "zod";
import { cleanLine } from "@/features/enquiries/schema";
import { indiaToday } from "@/features/pricing/calculate";

/** Validation for back-office pricing forms (English messages). */

export const MAKING_TYPES = ["fixed", "per_gram"] as const;
export const MAKING_TYPE_LABELS: Record<(typeof MAKING_TYPES)[number], string> = {
  fixed: "Fixed amount per piece (₹)",
  per_gram: "Per gram of silver (₹/g)",
};
export const DISPLAY_MODES = ["request_price", "calculated", "hidden"] as const;
export const DISPLAY_MODE_LABELS: Record<(typeof DISPLAY_MODES)[number], string> = {
  request_price: "Show “Request latest price”",
  calculated: "Show calculated price",
  hidden: "Show no price box",
};
export const ROUNDING = ["none", "nearest_1", "nearest_10"] as const;
export const ROUNDING_LABELS: Record<(typeof ROUNDING)[number], string> = {
  none: "No rounding (show paise)",
  nearest_1: "Nearest ₹1",
  nearest_10: "Nearest ₹10",
};
export const COMPONENT_KINDS = ["charge", "tax"] as const;
export const COMPONENT_METHODS = ["percent", "fixed"] as const;
export const COMPONENT_BASES = ["subtotal", "silver_value", "making_charge"] as const;
export const COMPONENT_BASE_LABELS: Record<(typeof COMPONENT_BASES)[number], string> = {
  subtotal: "Subtotal (charges: silver + making; taxes: everything before tax)",
  silver_value: "Silver value only",
  making_charge: "Making charge only",
};

const checkbox = z
  .union([z.literal("on"), z.literal("true"), z.literal("false"), z.literal("")])
  .optional()
  .transform((v) => v === "on" || v === "true");

const line = (max: number, label: string) =>
  z
    .string({ error: `${label} is required` })
    .transform(cleanLine)
    .pipe(z.string().min(1, `${label} is required`).max(max, `Use at most ${max} characters`));

const optionalLine = (max: number) =>
  z
    .string()
    .optional()
    .transform((v) => (v ? cleanLine(v) : ""))
    .pipe(z.string().max(max, `Use at most ${max} characters`))
    .transform((v) => v || null);

/** A decimal with limited places, e.g. money (2) or percentages (4). Empty → null. */
export const decimal = (places: number, max: number, message: string) =>
  z
    .string()
    .optional()
    .transform((v, ctx) => {
      const t = v?.trim().replace(/,/g, "");
      if (!t) return null;
      const re = new RegExp(`^\\d{1,9}(\\.\\d{1,${places}})?$`);
      if (!re.test(t) || Number(t) > max) {
        ctx.addIssue({ code: "custom", message });
        return z.NEVER;
      }
      return Number(t);
    });

const isoDate = z
  .string()
  .optional()
  .transform((v) => v || null)
  .pipe(
    z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a date")
      .refine((d) => !Number.isNaN(Date.parse(d)), "Enter a valid date")
      .nullable(),
  );

const sortOrder = z
  .string()
  .optional()
  .transform((v, ctx) => {
    const t = v?.trim();
    if (!t) return 0;
    if (!/^-?\d{1,4}$/.test(t)) {
      ctx.addIssue({ code: "custom", message: "Enter a whole number" });
      return z.NEVER;
    }
    return Number(t);
  });

const id = z
  .string()
  .optional()
  .transform((v) => v || null)
  .pipe(z.uuid().nullable());

// ---------------------------------------------------------------------------

export const purityGradeSchema = z.object({
  id,
  code: z
    .string({ error: "Code is required" })
    .trim()
    .regex(/^\d{3}(\.\d)?$/, "Use the fineness code, e.g. 999.9, 999 or 925"),
  purity_percent: decimal(3, 100, "Enter a percentage up to 100 with at most 3 decimals").pipe(
    z.number({ error: "Purity % is required" }).positive("Purity must be above 0"),
  ),
  label: line(80, "Label"),
  is_active: checkbox,
  sort_order: sortOrder,
});

/** Making charge pair: both empty (inherit) or both set. */
export function makingFields<T extends z.ZodRawShape>(shape: T) {
  return z
    .object({
      ...shape,
      making_charge_type: z
        .enum(["", ...MAKING_TYPES])
        .optional()
        .transform((v) => v || null),
      making_charge_value: decimal(2, 10_000_000, "Enter rupees with at most 2 decimals"),
    })
    .superRefine((value, ctx) => {
      // Generic shapes hide the two known keys from TS; read them explicitly.
      const v = value as unknown as {
        making_charge_type: string | null;
        making_charge_value: number | null;
      };
      if (v.making_charge_type && v.making_charge_value === null) {
        ctx.addIssue({
          code: "custom",
          path: ["making_charge_value"],
          message: "Enter the amount",
        });
      }
      if (!v.making_charge_type && v.making_charge_value !== null) {
        ctx.addIssue({
          code: "custom",
          path: ["making_charge_type"],
          message: "Choose how the charge is calculated",
        });
      }
    });
}

export const categoryMakingSchema = makingFields({ id: z.uuid() });

export const productPricingSchema = makingFields({
  id: z.uuid(),
  price_display_mode: z.enum(DISPLAY_MODES, { error: "Choose how the price is shown" }),
});

export const rateEntrySchema = z
  .object({
    effective_date: isoDate.pipe(
      z
        .string({ error: "Choose the date" })
        .refine((d) => d <= indiaToday(), "Rates cannot be entered for a future date")
        .refine((d) => d >= "2000-01-01", "Check the year"),
    ),
    grade_ids: z.array(z.uuid()).max(20).default([]),
    rates: z.array(z.string()).max(20).default([]),
    source: optionalLine(120),
    notes: optionalLine(500),
  })
  .transform((v, ctx) => {
    const rows: { purity_grade_id: string; rate_per_gram: number }[] = [];
    v.grade_ids.forEach((gradeId, i) => {
      const raw = v.rates[i]?.trim().replace(/,/g, "");
      if (!raw) return;
      if (!/^\d{1,7}(\.\d{1,2})?$/.test(raw) || Number(raw) <= 0) {
        ctx.addIssue({
          code: "custom",
          path: [`rate_${gradeId}`],
          message: "Enter rupees per gram, e.g. 95.50",
        });
        return;
      }
      rows.push({ purity_grade_id: gradeId, rate_per_gram: Number(raw) });
    });
    if (!rows.length && !ctx.issues?.length) {
      ctx.addIssue({ code: "custom", path: ["form"], message: "Enter at least one rate" });
    }
    return { effective_date: v.effective_date, source: v.source, notes: v.notes, rows };
  });

export const rateCorrectionSchema = z.object({
  id: z.uuid(),
  rate_per_gram: decimal(2, 9_999_999, "Enter rupees per gram, e.g. 95.50").pipe(
    z.number({ error: "Enter the rate" }).positive("Enter the rate"),
  ),
  notes: optionalLine(500),
});

export const priceComponentSchema = z
  .object({
    id,
    code: z
      .string({ error: "Code is required" })
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9_]{2,40}$/, "Use capital letters, numbers and underscores, e.g. GST_SILVER"),
    name: line(120, "Name"),
    kind: z.enum(COMPONENT_KINDS),
    method: z.enum(COMPONENT_METHODS),
    base: z.enum(COMPONENT_BASES),
    value: decimal(4, 100_000_000, "Enter a number with at most 4 decimals").pipe(
      z.number({ error: "Enter the value" }),
    ),
    is_active: checkbox,
    sort_order: sortOrder,
    valid_from: isoDate,
    valid_to: isoDate,
  })
  .superRefine((v, ctx) => {
    if (v.method === "percent" && v.value > 100) {
      ctx.addIssue({ code: "custom", path: ["value"], message: "A percentage cannot exceed 100" });
    }
    if (v.valid_from && v.valid_to && v.valid_to < v.valid_from) {
      ctx.addIssue({
        code: "custom",
        path: ["valid_to"],
        message: "The end date must be after the start date",
      });
    }
  });

export const pricingSettingsSchema = z.object({
  prices_globally_enabled: checkbox,
  show_price_breakup: checkbox,
  price_rounding: z.enum(ROUNDING),
  default_price_display_mode: z.enum(DISPLAY_MODES),
  rate_staleness_days: z
    .string()
    .trim()
    .regex(/^\d{1,2}$/, "Enter 0–30")
    .transform(Number)
    .pipe(z.number().max(30, "Enter 0–30")),
});
