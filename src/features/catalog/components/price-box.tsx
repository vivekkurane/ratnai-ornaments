import { Info } from "lucide-react";
import { formatInr, type PriceLine, type PriceQuote } from "@/features/pricing/calculate";
import type { ProductPricing } from "@/features/pricing/inputs";

type OkQuote = Extract<PriceQuote, { ok: true }>;

export type PriceBoxLabels = {
  requestPrice: string;
  requestPriceNote: string;
  indicative: string;
  /** Contains {date}. */
  disclaimer: string;
  breakup: string;
  silver: string;
  making: string;
  rounding: string;
  total: string;
  size: string;
  /** Shown for a size whose price cannot be calculated. */
  onRequest: string;
};

/**
 * Product-page price. Shows calculated prices only when every input is valid
 * (verified purity, a fresh silver rate, a making charge); otherwise the
 * "Request latest price" box.
 */
export function PriceBox({
  pricing,
  sizes,
  labels,
  formatDate,
}: {
  pricing: ProductPricing | null;
  /** Offered sizes by variant id, for labels. */
  sizes: Map<string, string>;
  labels: PriceBoxLabels;
  formatDate: (isoDate: string) => string;
}) {
  // Products with sizes are priced per size; every offered size is listed, so
  // a size that cannot be priced is never mistaken for one not offered. The
  // product-level price is used only for products without sizes.
  const rows = (pricing?.variants ?? [])
    .filter((v) => sizes.has(v.id))
    .map((v) => ({ id: v.id, label: sizes.get(v.id) ?? "", quote: v.quote.ok ? v.quote : null }));
  const hasSizes = rows.length > 0;
  const firstPriced = rows.find((r) => r.quote)?.quote ?? null;
  const single = !hasSizes && pricing?.product.ok ? pricing.product : null;

  const shown = single ?? firstPriced;

  if (!pricing || !shown) {
    return (
      <div className="mt-6 rounded-sm border border-gold/50 bg-white p-5">
        <p className="font-heading text-2xl font-semibold text-navy">{labels.requestPrice}</p>
        <p className="mt-1 flex gap-2 text-sm text-muted-foreground">
          <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-gold-deep" />
          {labels.requestPriceNote}
        </p>
      </div>
    );
  }

  const rateDate = shown.rateDate;
  const lineLabel = (l: PriceLine, q: OkQuote) => {
    if (l.kind === "silver") {
      return labels.silver
        .replace("{weight}", `${(q.netWeightMg / 1000).toFixed(3)} g`)
        .replace("{rate}", formatInr(q.ratePerGramPaise));
    }
    if (l.kind === "making") return labels.making;
    if (l.kind === "rounding") return labels.rounding;
    return l.label;
  };
  const breakup = (q: OkQuote) =>
    pricing.showBreakup ? (
      <details className="mt-2 text-sm">
        <summary className="cursor-pointer text-gold-deep hover:underline">
          {labels.breakup}
        </summary>
        <dl className="mt-2 space-y-1">
          {q.lines.map((l) => (
            <div key={`${l.kind}-${l.code}`} className="flex justify-between gap-4">
              <dt className="text-muted-foreground">{lineLabel(l, q)}</dt>
              <dd className="tabular-nums">{formatInr(l.amountPaise)}</dd>
            </div>
          ))}
          <div className="flex justify-between gap-4 border-t pt-1 font-medium text-navy">
            <dt>{labels.total}</dt>
            <dd className="tabular-nums">{formatInr(q.totalPaise)}</dd>
          </div>
        </dl>
      </details>
    ) : null;

  return (
    <div className="mt-6 rounded-sm border border-gold/50 bg-white p-5">
      <p className="eyebrow text-gold-deep">{labels.indicative}</p>
      {single ? (
        <>
          <p className="mt-1 font-heading text-3xl font-semibold text-navy lining-nums tabular-nums">
            {formatInr(single.totalPaise)}
          </p>
          {breakup(single)}
        </>
      ) : (
        <ul className="mt-2 divide-y divide-border">
          {rows.map((v) => (
            <li key={v.id} className="py-2">
              <div className="flex items-baseline justify-between gap-4">
                <span className="text-sm text-charcoal">
                  <span className="sr-only">{labels.size}: </span>
                  {v.label}
                </span>
                {v.quote ? (
                  <span className="font-heading text-xl font-semibold text-navy lining-nums tabular-nums">
                    {formatInr(v.quote.totalPaise)}
                  </span>
                ) : (
                  <span className="text-sm text-muted-foreground">{labels.onRequest}</span>
                )}
              </div>
              {v.quote ? breakup(v.quote) : null}
            </li>
          ))}
        </ul>
      )}
      <p className="mt-3 flex gap-2 text-xs text-muted-foreground">
        <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-gold-deep" />
        {labels.disclaimer.replace("{date}", formatDate(rateDate))}
      </p>
    </div>
  );
}
