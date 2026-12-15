import {
  calculatePrice,
  resolveMakingCharge,
  type MakingCharge,
  type PriceComponent,
  type PriceQuote,
  type Rounding,
} from "./calculate";

/** Shape returned by the `public_price_inputs()` database function. */
export type PublicPriceInputs =
  | { enabled: false }
  | {
      enabled: true;
      rounding: Rounding;
      show_breakup: boolean;
      stale_days: number;
      today: string;
      grades: { id: string; rate: number | null; rate_date: string | null }[];
      components: {
        code: string;
        name: string;
        kind: "tax" | "charge";
        method: "percent" | "fixed";
        base: "silver_value" | "making_charge" | "subtotal";
        value: number;
        sort_order: number;
        valid_from: string | null;
        valid_to: string | null;
      }[];
      products: {
        id: string;
        grade_id: string | null;
        verified: boolean;
        net: number | null;
        making_type: MakingCharge["type"] | null;
        making_value: number | null;
        variants: {
          id: string;
          net: number | null;
          making_type: MakingCharge["type"] | null;
          making_value: number | null;
        }[];
      }[];
    };

export type ProductPricing = {
  showBreakup: boolean;
  product: PriceQuote;
  variants: { id: string; quote: PriceQuote }[];
};

export const toComponents = (
  rows: Extract<PublicPriceInputs, { enabled: true }>["components"],
): PriceComponent[] =>
  rows.map((c) => ({
    code: c.code,
    name: c.name,
    kind: c.kind,
    method: c.method,
    base: c.base,
    value: Number(c.value),
    sortOrder: c.sort_order,
    validFrom: c.valid_from,
    validTo: c.valid_to,
  }));

/**
 * Prices a product (and each offered size) from the public inputs. Returns
 * null when the product is not set to show calculated prices.
 */
export function priceProduct(inputs: PublicPriceInputs, productId: string): ProductPricing | null {
  if (!inputs.enabled) return null;
  const p = inputs.products.find((x) => x.id === productId);
  if (!p) return null;

  const grade = inputs.grades.find((g) => g.id === p.grade_id);
  const common = {
    purity: p.grade_id ? { verified: p.verified, gradeActive: Boolean(grade) } : null,
    rate:
      grade?.rate != null && grade.rate_date
        ? { perGram: Number(grade.rate), effectiveDate: grade.rate_date }
        : null,
    components: toComponents(inputs.components),
    rounding: inputs.rounding,
    today: inputs.today,
    staleDays: inputs.stale_days,
  };
  const productMaking = resolveMakingCharge({ type: p.making_type, value: p.making_value });

  return {
    showBreakup: inputs.show_breakup,
    product: calculatePrice({
      ...common,
      netWeightG: p.net === null ? null : Number(p.net),
      making: productMaking,
    }),
    variants: p.variants.map((v) => ({
      id: v.id,
      quote: calculatePrice({
        ...common,
        netWeightG: v.net !== null ? Number(v.net) : p.net === null ? null : Number(p.net),
        making: resolveMakingCharge({ type: v.making_type, value: v.making_value }, productMaking),
      }),
    })),
  };
}
