/**
 * Indicative price calculator (docs/01-architecture.md §7).
 *
 *   silver value  = net weight × applicable silver rate
 *   making charge = fixed amount, or net weight × per-gram charge
 *   subtotal      = silver value + making charge
 *   other charges = active "charge" components (fixed, or % of a base)
 *   taxes         = active "tax" components (fixed, or % of a base)
 *   price         = rounded(subtotal + other charges + taxes)
 *
 * Percentage bases: `silver_value`, `making_charge`, or `subtotal`. For a
 * charge, "subtotal" is silver + making. For a tax, "subtotal" also includes
 * the other charges — i.e. everything before tax.
 *
 * All money is integer paise and all weights integer milligrams, multiplied
 * with BigInt and rounded half-up once per line: never floating-point rupees.
 * Any missing or unverified input means no price (the site then shows
 * "Request latest price"); the calculator never guesses.
 */

export type MakingCharge = { type: "fixed" | "per_gram"; value: number };

export type PriceComponent = {
  code: string;
  name: string;
  kind: "tax" | "charge";
  method: "percent" | "fixed";
  base: "silver_value" | "making_charge" | "subtotal";
  /** Percent (e.g. 3 = 3%) or a fixed amount in rupees. Up to 4 decimals. */
  value: number;
  sortOrder?: number;
  validFrom?: string | null;
  validTo?: string | null;
};

export type Rounding = "none" | "nearest_1" | "nearest_10";

export type PriceInputs = {
  /** Silver weight in grams (up to 3 decimals). */
  netWeightG: number | null;
  purity: { verified: boolean; gradeActive: boolean } | null;
  /** Rate for the product's purity grade, rupees per gram (up to 2 decimals). */
  rate: { perGram: number; effectiveDate: string } | null;
  making: MakingCharge | null;
  components: PriceComponent[];
  rounding: Rounding;
  /** Today's date in India, YYYY-MM-DD. */
  today: string;
  /** How many days old a rate may be (0 = must be today's rate). */
  staleDays: number;
};

export type PriceIssue =
  | "no_weight"
  | "no_purity_grade"
  | "purity_unverified"
  | "grade_inactive"
  | "no_rate"
  | "rate_stale"
  | "no_making_charge";

export type PriceLine = {
  kind: "silver" | "making" | "charge" | "tax" | "rounding";
  code: string;
  label: string;
  amountPaise: number;
};

export type PriceQuote =
  | {
      ok: true;
      totalPaise: number;
      lines: PriceLine[];
      rateDate: string;
      ratePerGramPaise: number;
      netWeightMg: number;
    }
  | { ok: false; issues: PriceIssue[] };

// ---------------------------------------------------------------------------
// Integer helpers
// ---------------------------------------------------------------------------

/** Converts a decimal number with at most `places` decimals to an integer. */
export function toUnits(value: number, places: number): bigint {
  if (!Number.isFinite(value)) throw new RangeError("Not a finite number");
  const fixed = value.toFixed(places); // exact for values with ≤ `places` decimals
  const negative = fixed.startsWith("-");
  const [whole, frac = ""] = fixed.replace("-", "").split(".");
  const units = BigInt(whole + frac.padEnd(places, "0"));
  return negative ? -units : units;
}

/** a × b ÷ d, rounded half away from zero. */
export function mulDivRound(a: bigint, b: bigint, d: bigint): bigint {
  const n = a * b;
  const q = n / d;
  const r = n % d;
  const twice = (r < 0n ? -r : r) * 2n;
  if (twice >= d) return n < 0n ? q - 1n : q + 1n;
  return q;
}

const toNumber = (v: bigint) => Number(v);

function roundTotal(paise: bigint, rounding: Rounding): bigint {
  const step = rounding === "nearest_10" ? 1000n : rounding === "nearest_1" ? 100n : 1n;
  return step === 1n ? paise : mulDivRound(paise, 1n, step) * step;
}

function daysBetween(from: string, to: string): number {
  const a = Date.parse(`${from}T00:00:00Z`);
  const b = Date.parse(`${to}T00:00:00Z`);
  return Math.round((b - a) / 86_400_000);
}

export function isComponentActiveOn(c: PriceComponent, today: string): boolean {
  return (!c.validFrom || c.validFrom <= today) && (!c.validTo || c.validTo >= today);
}

// ---------------------------------------------------------------------------
// Calculator
// ---------------------------------------------------------------------------

export function calculatePrice(input: PriceInputs): PriceQuote {
  const issues: PriceIssue[] = [];
  if (!input.netWeightG || input.netWeightG <= 0) issues.push("no_weight");
  if (!input.purity) issues.push("no_purity_grade");
  else {
    if (!input.purity.verified) issues.push("purity_unverified");
    if (!input.purity.gradeActive) issues.push("grade_inactive");
  }
  if (!input.rate) issues.push("no_rate");
  else {
    const age = daysBetween(input.rate.effectiveDate, input.today);
    if (age < 0 || age > input.staleDays) issues.push("rate_stale");
  }
  if (!input.making) issues.push("no_making_charge");
  if (issues.length) return { ok: false, issues };

  const mg = toUnits(input.netWeightG!, 3);
  const ratePaise = toUnits(input.rate!.perGram, 2); // rupees/g → paise/g
  const silver = mulDivRound(mg, ratePaise, 1000n);

  const making =
    input.making!.type === "fixed"
      ? toUnits(input.making!.value, 2)
      : mulDivRound(mg, toUnits(input.making!.value, 2), 1000n);

  const lines: PriceLine[] = [
    { kind: "silver", code: "SILVER", label: "Silver value", amountPaise: toNumber(silver) },
    { kind: "making", code: "MAKING", label: "Making charges", amountPaise: toNumber(making) },
  ];

  const active = input.components
    .filter((c) => isComponentActiveOn(c, input.today))
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || a.code.localeCompare(b.code));

  const amountOf = (c: PriceComponent, subtotal: bigint): bigint => {
    if (c.method === "fixed") return toUnits(c.value, 2);
    const base =
      c.base === "silver_value" ? silver : c.base === "making_charge" ? making : subtotal;
    // value has up to 4 decimals: percent × 10_000, then ÷ (100 × 10_000).
    return mulDivRound(base, toUnits(c.value, 4), 1_000_000n);
  };

  const subtotal = silver + making;
  let charges = 0n;
  for (const c of active.filter((c) => c.kind === "charge")) {
    const amount = amountOf(c, subtotal);
    charges += amount;
    lines.push({ kind: "charge", code: c.code, label: c.name, amountPaise: toNumber(amount) });
  }

  const beforeTax = subtotal + charges;
  let taxes = 0n;
  for (const c of active.filter((c) => c.kind === "tax")) {
    const amount = amountOf(c, beforeTax);
    taxes += amount;
    lines.push({ kind: "tax", code: c.code, label: c.name, amountPaise: toNumber(amount) });
  }

  const exact = beforeTax + taxes;
  const total = roundTotal(exact, input.rounding);
  if (total !== exact) {
    lines.push({
      kind: "rounding",
      code: "ROUNDING",
      label: "Rounding",
      amountPaise: toNumber(total - exact),
    });
  }

  return {
    ok: true,
    totalPaise: toNumber(total),
    lines,
    rateDate: input.rate!.effectiveDate,
    ratePerGramPaise: toNumber(ratePaise),
    netWeightMg: toNumber(mg),
  };
}

/** Picks the making charge: size override → product → category default. */
export function resolveMakingCharge(
  ...candidates: (
    { type: MakingCharge["type"] | null; value: number | string | null } | null | undefined
  )[]
): MakingCharge | null {
  for (const c of candidates) {
    if (c && c.type && c.value !== null && c.value !== undefined) {
      return { type: c.type, value: Number(c.value) };
    }
  }
  return null;
}

/**
 * Formats paise as Indian rupees: ₹1,23,456 or ₹1,23,456.50. Indian English
 * formatting is used for every page language, because not every runtime
 * applies lakh grouping to mr-IN/hi-IN.
 */
export function formatInr(paise: number): string {
  const hasPaise = paise % 100 !== 0;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: hasPaise ? 2 : 0,
    maximumFractionDigits: hasPaise ? 2 : 0,
    numberingSystem: "latn",
  }).format(paise / 100);
}

/** India's date (YYYY-MM-DD) for a moment, regardless of server time zone. */
export function indiaToday(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(now);
}

/** Seconds until the next midnight in India (IST is UTC+5:30, no daylight saving). */
export function secondsUntilIndiaMidnight(now = new Date()): number {
  const istSeconds = Math.floor(now.getTime() / 1000) + 19_800;
  return 86_400 - (((istSeconds % 86_400) + 86_400) % 86_400);
}
