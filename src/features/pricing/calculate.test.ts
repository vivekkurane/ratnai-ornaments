import { describe, expect, it } from "vitest";
import {
  calculatePrice,
  formatInr,
  indiaToday,
  mulDivRound,
  resolveMakingCharge,
  secondsUntilIndiaMidnight,
  toUnits,
  type PriceComponent,
  type PriceInputs,
} from "./calculate";

/*
 * The rates, charges and tax percentages below are TEST FIGURES ONLY — not real
 * silver rates or confirmed tax rules. Real values are entered by the business
 * in the admin, and the business's own worked examples should be added here
 * (P5 acceptance: calculated prices match hand-worked examples).
 */

const HALLMARK: PriceComponent = {
  code: "HALLMARK",
  name: "Hallmarking",
  kind: "charge",
  method: "fixed",
  base: "subtotal",
  value: 45,
};
const GST_3: PriceComponent = {
  code: "GST_TEST",
  name: "GST (test 3%)",
  kind: "tax",
  method: "percent",
  base: "subtotal",
  value: 3,
};

const base = (over: Partial<PriceInputs> = {}): PriceInputs => ({
  netWeightG: 40.25,
  purity: { verified: true, gradeActive: true },
  rate: { perGram: 95.5, effectiveDate: "2026-12-15" },
  making: { type: "per_gram", value: 12 },
  components: [HALLMARK, GST_3],
  rounding: "nearest_1",
  today: "2026-12-15",
  staleDays: 0,
  ...over,
});

describe("worked example A — per-gram making, fixed charge, tax on everything", () => {
  /*
   * Silver   40.250 g × ₹95.50        = ₹3,843.875 → ₹3,843.88
   * Making   40.250 g × ₹12.00        = ₹483.00
   * Subtotal                           = ₹4,326.88
   * Hallmarking (fixed)                = ₹45.00   → ₹4,371.88
   * GST 3% of ₹4,371.88                = ₹131.1564 → ₹131.16
   * Total                              = ₹4,503.04 → rounded to ₹4,503
   */
  const quote = calculatePrice(base());

  it("produces the hand-worked total", () => {
    expect(quote.ok).toBe(true);
    if (!quote.ok) return;
    expect(quote.lines.map((l) => [l.code, l.amountPaise])).toEqual([
      ["SILVER", 384388],
      ["MAKING", 48300],
      ["HALLMARK", 4500],
      ["GST_TEST", 13116],
      ["ROUNDING", -4],
    ]);
    expect(quote.totalPaise).toBe(450300);
    expect(formatInr(quote.totalPaise)).toBe("₹4,503");
  });

  it("lines always add up to the total", () => {
    if (!quote.ok) throw new Error("expected a price");
    expect(quote.lines.reduce((n, l) => n + l.amountPaise, 0)).toBe(quote.totalPaise);
  });
});

describe("worked example B — fixed making, taxes on separate bases", () => {
  /*
   * Silver   10.000 g × ₹92.00 = ₹920.00
   * Making   fixed             = ₹250.00
   * Tax 5% of making charge    = ₹12.50  (same display order → sorted by code)
   * Tax 3% of silver value     = ₹27.60
   * Total                      = ₹1,210.10 → nearest ₹10 = ₹1,210
   */
  it("produces the hand-worked total", () => {
    const quote = calculatePrice(
      base({
        netWeightG: 10,
        rate: { perGram: 92, effectiveDate: "2026-12-15" },
        making: { type: "fixed", value: 250 },
        rounding: "nearest_10",
        components: [
          { ...GST_3, code: "T_SILVER", base: "silver_value" },
          { ...GST_3, code: "T_MAKING", base: "making_charge", value: 5 },
        ],
      }),
    );
    if (!quote.ok) throw new Error("expected a price");
    expect(quote.lines.map((l) => [l.code, l.amountPaise])).toEqual([
      ["SILVER", 92000],
      ["MAKING", 25000],
      ["T_MAKING", 1250],
      ["T_SILVER", 2760],
      ["ROUNDING", -10],
    ]);
    expect(quote.totalPaise).toBe(121000);
  });
});

describe("worked example C — percentage charge on subtotal, no rounding", () => {
  /*
   * Silver   2.345 g × ₹101.25 = ₹237.43125 → ₹237.43
   * Making   2.345 g × ₹18.50  = ₹43.3825   → ₹43.38
   * Subtotal                   = ₹280.81
   * Packing 1.5% of ₹280.81    = ₹4.21215   → ₹4.21
   * Total (no tax, no rounding) = ₹285.02
   */
  it("produces the hand-worked total", () => {
    const quote = calculatePrice(
      base({
        netWeightG: 2.345,
        rate: { perGram: 101.25, effectiveDate: "2026-12-15" },
        making: { type: "per_gram", value: 18.5 },
        rounding: "none",
        components: [
          {
            code: "PACK",
            name: "Packing",
            kind: "charge",
            method: "percent",
            base: "subtotal",
            value: 1.5,
          },
        ],
      }),
    );
    if (!quote.ok) throw new Error("expected a price");
    expect(quote.lines.map((l) => l.amountPaise)).toEqual([23743, 4338, 421]);
    expect(quote.totalPaise).toBe(28502);
    expect(formatInr(quote.totalPaise)).toBe("₹285.02");
  });
});

describe("refuses to guess", () => {
  it.each<[Partial<PriceInputs>, string]>([
    [{ netWeightG: null }, "no_weight"],
    [{ purity: null }, "no_purity_grade"],
    [{ purity: { verified: false, gradeActive: true } }, "purity_unverified"],
    [{ purity: { verified: true, gradeActive: false } }, "grade_inactive"],
    [{ rate: null }, "no_rate"],
    [{ making: null }, "no_making_charge"],
    [{ rate: { perGram: 95, effectiveDate: "2026-12-14" } }, "rate_stale"],
    [{ rate: { perGram: 95, effectiveDate: "2026-12-16" } }, "rate_stale"],
  ])("%o → %s", (over, issue) => {
    const quote = calculatePrice(base(over));
    expect(quote.ok).toBe(false);
    if (!quote.ok) expect(quote.issues).toContain(issue);
  });

  it("accepts an older rate within the allowed window", () => {
    const quote = calculatePrice(
      base({ rate: { perGram: 95.5, effectiveDate: "2026-12-13" }, staleDays: 2 }),
    );
    expect(quote.ok).toBe(true);
  });

  it("reports every missing input at once", () => {
    const quote = calculatePrice(base({ netWeightG: null, rate: null, making: null }));
    expect(quote).toEqual({ ok: false, issues: ["no_weight", "no_rate", "no_making_charge"] });
  });
});

describe("components", () => {
  it("ignores components outside their validity dates", () => {
    const quote = calculatePrice(
      base({
        components: [
          { ...HALLMARK, validTo: "2026-12-14" },
          { ...GST_3, validFrom: "2027-01-01" },
        ],
        rounding: "none",
      }),
    );
    if (!quote.ok) throw new Error("expected a price");
    expect(quote.lines.map((l) => l.kind)).toEqual(["silver", "making"]);
  });

  it("applies charges and taxes in display order", () => {
    const quote = calculatePrice(
      base({
        components: [
          { ...HALLMARK, code: "B", sortOrder: 2 },
          { ...HALLMARK, code: "A", sortOrder: 1 },
        ],
      }),
    );
    if (!quote.ok) throw new Error("expected a price");
    expect(quote.lines.filter((l) => l.kind === "charge").map((l) => l.code)).toEqual(["A", "B"]);
  });
});

describe("integer arithmetic", () => {
  it("converts decimals exactly", () => {
    expect(toUnits(0.1 + 0.2, 2)).toBe(30n);
    expect(toUnits(40.25, 3)).toBe(40250n);
    expect(toUnits(1234567.891, 3)).toBe(1234567891n);
  });

  it("rounds half away from zero", () => {
    expect(mulDivRound(5n, 1n, 10n)).toBe(1n);
    expect(mulDivRound(4n, 1n, 10n)).toBe(0n);
    expect(mulDivRound(-5n, 1n, 10n)).toBe(-1n);
  });

  it("handles large weights and rates without overflow", () => {
    const quote = calculatePrice(
      base({
        netWeightG: 999_999.999,
        rate: { perGram: 99_999.99, effectiveDate: "2026-12-15" },
        components: [],
        rounding: "none",
      }),
    );
    if (!quote.ok) throw new Error("expected a price");
    expect(quote.lines[0].amountPaise).toBe(9_999_998_990_000);
  });
});

describe("making charge resolution", () => {
  it("uses size, then product, then category", () => {
    const cat = { type: "per_gram" as const, value: 10 };
    const prod = { type: "fixed" as const, value: 300 };
    expect(resolveMakingCharge({ type: null, value: null }, prod, cat)).toEqual(prod);
    expect(resolveMakingCharge(null, null, cat)).toEqual(cat);
    expect(resolveMakingCharge(null, { type: null, value: null }, null)).toBeNull();
    expect(resolveMakingCharge({ type: "fixed", value: 0 }, prod)).toEqual({
      type: "fixed",
      value: 0,
    });
  });
});

describe("formatting", () => {
  it("uses Indian digit grouping (lakh) with Western digits", () => {
    expect(formatInr(12_345_678)).toBe("₹1,23,456.78");
    expect(formatInr(12_345_600)).toBe("₹1,23,456");
  });

  it("gives India's date regardless of server time zone", () => {
    expect(indiaToday(new Date("2026-12-14T19:00:00Z"))).toBe("2026-12-15");
    expect(indiaToday(new Date("2026-12-14T18:00:00Z"))).toBe("2026-12-14");
  });
});

describe("secondsUntilIndiaMidnight", () => {
  it("counts to midnight IST", () => {
    // 23:59:00 IST = 18:29:00 UTC
    expect(secondsUntilIndiaMidnight(new Date("2026-12-15T18:29:00Z"))).toBe(60);
    // exactly midnight IST: a full day remains
    expect(secondsUntilIndiaMidnight(new Date("2026-12-15T18:30:00Z"))).toBe(86_400);
    // 05:30 IST
    expect(secondsUntilIndiaMidnight(new Date("2026-12-15T00:00:00Z"))).toBe(66_600);
  });
});
