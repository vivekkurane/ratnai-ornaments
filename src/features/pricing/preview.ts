import {
  calculatePrice,
  resolveMakingCharge,
  type MakingCharge,
  type PriceComponent,
  type PriceIssue,
  type PriceQuote,
  type Rounding,
} from "./calculate";

/** Plain-English reasons, for admins, why no price can be calculated. */
export const ISSUE_TEXT: Record<PriceIssue, string> = {
  no_weight: "Enter the net silver weight.",
  no_purity_grade: "Choose a purity grade.",
  purity_unverified: "Tick “purity verified” once the purity is confirmed.",
  grade_inactive: "Activate the purity grade (Pricing → Purity grades).",
  no_rate: "Enter a silver rate for this purity grade.",
  rate_stale: "Enter today's silver rate (the latest rate is too old).",
  no_making_charge: "Set a making charge on the product or a default on its category.",
};

export type PreviewContext = {
  today: string;
  settings: { pricesEnabled: boolean; rounding: Rounding; staleDays: number };
  grades: {
    id: string;
    isActive: boolean;
    rate: { perGram: number; effectiveDate: string } | null;
  }[];
  components: PriceComponent[];
};

export type PreviewProduct = {
  status: string;
  displayMode: "request_price" | "calculated" | "hidden";
  purityGradeId: string | null;
  purityVerified: boolean;
  netWeight: number | null;
  making: MakingCharge | null;
  categoryMaking: MakingCharge | null;
  variants: {
    id: string;
    label: string;
    netWeight: number | null;
    making: MakingCharge | null;
    isActive: boolean;
  }[];
};

export type PricePreview = {
  /** Why visitors will not see this price even if it can be calculated. */
  publicBlockers: string[];
  product: PriceQuote;
  variants: { id: string; label: string; quote: PriceQuote }[];
};

/**
 * Same calculation the website uses, from the admin's view of the data, so an
 * admin can check a price before switching it on.
 */
export function previewPricing(ctx: PreviewContext, p: PreviewProduct): PricePreview {
  const grade = ctx.grades.find((g) => g.id === p.purityGradeId);
  const common = {
    purity: p.purityGradeId
      ? { verified: p.purityVerified, gradeActive: Boolean(grade?.isActive) }
      : null,
    rate: grade?.rate ?? null,
    components: ctx.components,
    rounding: ctx.settings.rounding,
    today: ctx.today,
    staleDays: ctx.settings.staleDays,
  };
  const productMaking = resolveMakingCharge(p.making, p.categoryMaking);

  const publicBlockers: string[] = [];
  if (!ctx.settings.pricesEnabled) {
    publicBlockers.push(
      "Calculated prices are switched off for the whole site (Taxes & settings).",
    );
  }
  if (p.displayMode !== "calculated") {
    publicBlockers.push("This product is set to not show a calculated price.");
  }
  if (p.status !== "published") publicBlockers.push("This product is not published.");

  return {
    publicBlockers,
    product: calculatePrice({ ...common, netWeightG: p.netWeight, making: productMaking }),
    variants: p.variants
      .filter((v) => v.isActive)
      .map((v) => ({
        id: v.id,
        label: v.label,
        quote: calculatePrice({
          ...common,
          netWeightG: v.netWeight ?? p.netWeight,
          making: resolveMakingCharge(v.making, productMaking),
        }),
      })),
  };
}
