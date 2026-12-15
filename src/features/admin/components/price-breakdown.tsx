import { formatInr, type PriceQuote } from "@/features/pricing/calculate";
import { ISSUE_TEXT } from "@/features/pricing/preview";
import { cn } from "@/lib/utils";

/** Admin view of one quote: every line, or the reasons it cannot be calculated. */
export function PriceBreakdown({ quote, className }: { quote: PriceQuote; className?: string }) {
  if (!quote.ok) {
    return (
      <ul className={cn("list-disc space-y-1 pl-5 text-sm text-amber-800", className)}>
        {quote.issues.map((i) => (
          <li key={i}>{ISSUE_TEXT[i]}</li>
        ))}
      </ul>
    );
  }
  return (
    <dl className={cn("space-y-1 text-sm", className)}>
      {quote.lines.map((l) => (
        <div key={`${l.kind}-${l.code}`} className="flex justify-between gap-4">
          <dt className="text-muted-foreground">
            {l.label}
            {l.kind === "silver"
              ? ` (${(quote.netWeightMg / 1000).toFixed(3)} g × ${formatInr(quote.ratePerGramPaise)})`
              : ""}
          </dt>
          <dd className="tabular-nums">{formatInr(l.amountPaise)}</dd>
        </div>
      ))}
      <div className="flex justify-between gap-4 border-t pt-1 font-semibold text-navy">
        <dt>Total</dt>
        <dd className="tabular-nums">{formatInr(quote.totalPaise)}</dd>
      </div>
      <p className="text-xs text-muted-foreground">Silver rate of {quote.rateDate}.</p>
    </dl>
  );
}
