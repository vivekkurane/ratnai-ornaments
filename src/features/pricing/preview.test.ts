import { describe, expect, it } from "vitest";
import { previewPricing, type PreviewContext, type PreviewProduct } from "./preview";

const ctx: PreviewContext = {
  today: "2026-12-15",
  settings: { pricesEnabled: true, rounding: "nearest_1", staleDays: 3 },
  grades: [
    { id: "g1", isActive: true, rate: { perGram: 95.5, effectiveDate: "2026-12-15" } },
    { id: "g2", isActive: false, rate: { perGram: 90, effectiveDate: "2026-12-15" } },
  ],
  components: [
    { code: "GST_TEST", name: "GST", kind: "tax", method: "percent", base: "subtotal", value: 3 },
  ],
};

const product: PreviewProduct = {
  status: "published",
  displayMode: "calculated",
  purityGradeId: "g1",
  purityVerified: true,
  netWeight: 40.25,
  making: null,
  categoryMaking: { type: "per_gram", value: 12 },
  variants: [
    { id: "v1", label: "Size 6", netWeight: 10, making: null, isActive: true },
    {
      id: "v2",
      label: "Size 7",
      netWeight: null,
      making: { type: "fixed", value: 100 },
      isActive: true,
    },
    { id: "v3", label: "Old", netWeight: 5, making: null, isActive: false },
  ],
};

describe("previewPricing", () => {
  it("prices the product and each active size with inherited making charges", () => {
    const p = previewPricing(ctx, product);
    expect(p.publicBlockers).toEqual([]);
    expect(p.product.ok && p.product.totalPaise).toBe(
      // (3843.875 → 384388) + 48300 = 432688; 3% = 12980.64 → 12981; 445669 → ₹4,457
      445700,
    );
    expect(p.variants.map((v) => v.id)).toEqual(["v1", "v2"]);
    const [v1, v2] = p.variants;
    // 10 g: 95500 + 12000 = 107500; +3% 3225 = 110725 → ₹1,107
    expect(v1.quote.ok && v1.quote.totalPaise).toBe(110700);
    // weight falls back to product (40.25 g), fixed ₹100 making: 384388 + 10000 = 394388; +11832 = 406220 → ₹4,062
    expect(v2.quote.ok && v2.quote.totalPaise).toBe(406200);
  });

  it("explains why the price is not public", () => {
    const p = previewPricing(
      { ...ctx, settings: { ...ctx.settings, pricesEnabled: false } },
      { ...product, displayMode: "request_price", status: "draft" },
    );
    expect(p.publicBlockers).toHaveLength(3);
    expect(p.product.ok).toBe(true);
  });

  it("reports missing inputs", () => {
    const p = previewPricing(ctx, {
      ...product,
      purityGradeId: "g2",
      purityVerified: false,
      categoryMaking: null,
      variants: [],
    });
    expect(p.product.ok).toBe(false);
    if (!p.product.ok) {
      expect(p.product.issues).toEqual(
        expect.arrayContaining(["purity_unverified", "grade_inactive", "no_making_charge"]),
      );
    }
  });
});
