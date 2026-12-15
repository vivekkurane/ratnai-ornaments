import { describe, expect, it } from "vitest";
import {
  categoryMakingSchema,
  priceComponentSchema,
  pricingSettingsSchema,
  purityGradeSchema,
  rateEntrySchema,
} from "./schemas";

const G1 = "11111111-1111-4111-8111-111111111111";
const G2 = "22222222-2222-4222-8222-222222222222";
const errorsOf = (r: { success: boolean; error?: { issues: { path: PropertyKey[] }[] } }) =>
  r.error?.issues.map((i) => i.path.join(".")) ?? [];

describe("purityGradeSchema", () => {
  it("accepts a fineness code and percentage", () => {
    const r = purityGradeSchema.parse({
      code: "999.9",
      purity_percent: "99.99",
      label: "Fine silver",
      is_active: "on",
    });
    expect(r).toMatchObject({ code: "999.9", purity_percent: 99.99, is_active: true, id: null });
  });
  it("rejects percentages above 100 or with too many decimals", () => {
    expect(
      errorsOf(purityGradeSchema.safeParse({ code: "999", purity_percent: "100.5", label: "x" })),
    ).toContain("purity_percent");
    expect(
      errorsOf(
        purityGradeSchema.safeParse({ code: "999", purity_percent: "99.12345", label: "x" }),
      ),
    ).toContain("purity_percent");
  });
});

describe("making charge pair", () => {
  const id = G1;
  it("treats both empty as inherit", () => {
    expect(
      categoryMakingSchema.parse({ id, making_charge_type: "", making_charge_value: "" }),
    ).toEqual({
      id,
      making_charge_type: null,
      making_charge_value: null,
    });
  });
  it("requires both halves", () => {
    expect(
      errorsOf(
        categoryMakingSchema.safeParse({
          id,
          making_charge_type: "per_gram",
          making_charge_value: "",
        }),
      ),
    ).toEqual(["making_charge_value"]);
    expect(
      errorsOf(
        categoryMakingSchema.safeParse({ id, making_charge_type: "", making_charge_value: "12" }),
      ),
    ).toEqual(["making_charge_type"]);
  });
  it("parses rupees with up to 2 decimals", () => {
    expect(
      categoryMakingSchema.parse({
        id,
        making_charge_type: "fixed",
        making_charge_value: "1,250.50",
      }).making_charge_value,
    ).toBe(1250.5);
    expect(
      errorsOf(
        categoryMakingSchema.safeParse({
          id,
          making_charge_type: "fixed",
          making_charge_value: "12.345",
        }),
      ),
    ).toEqual(["making_charge_value"]);
  });
});

describe("rateEntrySchema", () => {
  it("turns aligned grade/rate arrays into rows, skipping empty rates", () => {
    const r = rateEntrySchema.parse({
      effective_date: "2026-12-15",
      grade_ids: [G1, G2],
      rates: ["95.50", ""],
      source: " Hupari market ",
    });
    expect(r).toEqual({
      effective_date: "2026-12-15",
      source: "Hupari market",
      notes: null,
      rows: [{ purity_grade_id: G1, rate_per_gram: 95.5 }],
    });
  });
  it("keys a bad rate to its grade", () => {
    const r = rateEntrySchema.safeParse({
      effective_date: "2026-12-15",
      grade_ids: [G1, G2],
      rates: ["abc", "0"],
    });
    expect(errorsOf(r)).toEqual([`rate_${G1}`, `rate_${G2}`]);
  });
  it("refuses future dates", () => {
    const r = rateEntrySchema.safeParse({
      effective_date: "2999-01-01",
      grade_ids: [G1],
      rates: ["90"],
    });
    expect(errorsOf(r)).toEqual(["effective_date"]);
  });
  it("needs at least one rate and a date", () => {
    expect(
      errorsOf(
        rateEntrySchema.safeParse({ effective_date: "2026-12-15", grade_ids: [G1], rates: [""] }),
      ),
    ).toEqual(["form"]);
    expect(
      errorsOf(rateEntrySchema.safeParse({ effective_date: "", grade_ids: [G1], rates: ["90"] })),
    ).toContain("effective_date");
  });
});

describe("priceComponentSchema", () => {
  const base = {
    code: "gst_silver",
    name: "GST",
    kind: "tax",
    method: "percent",
    base: "subtotal",
    value: "3",
  };
  it("normalises the code", () => {
    expect(priceComponentSchema.parse(base)).toMatchObject({
      code: "GST_SILVER",
      value: 3,
      valid_from: null,
    });
  });
  it("caps percentages at 100 and checks the date range", () => {
    expect(errorsOf(priceComponentSchema.safeParse({ ...base, value: "101" }))).toEqual(["value"]);
    expect(
      errorsOf(priceComponentSchema.safeParse({ ...base, method: "fixed", value: "101" })),
    ).toEqual([]);
    expect(
      errorsOf(
        priceComponentSchema.safeParse({
          ...base,
          valid_from: "2026-12-10",
          valid_to: "2026-12-01",
        }),
      ),
    ).toEqual(["valid_to"]);
  });
});

describe("pricingSettingsSchema", () => {
  it("reads checkboxes and limits staleness to 30 days", () => {
    const form = {
      prices_globally_enabled: "on",
      price_rounding: "nearest_10",
      default_price_display_mode: "calculated",
      rate_staleness_days: "2",
    };
    const ok = pricingSettingsSchema.parse(form);
    expect(ok).toMatchObject({
      prices_globally_enabled: true,
      show_price_breakup: false,
      rate_staleness_days: 2,
    });
    expect(
      errorsOf(
        pricingSettingsSchema.safeParse({
          ...form,
          price_rounding: "nearest_10",
          default_price_display_mode: "calculated",
          rate_staleness_days: "31",
        }),
      ),
    ).toEqual(["rate_staleness_days"]);
  });
});
