"use client";

import { useId, useState } from "react";
import { calculatePrice, type PriceComponent, type Rounding } from "@/features/pricing/calculate";
import { MAKING_TYPE_LABELS, MAKING_TYPES } from "../pricing/schemas";
import { inputClass } from "./form-kit";
import { PriceBreakdown } from "./price-breakdown";

/**
 * Try the live pricing settings on any weight and making charge, to compare
 * against the business's hand-worked examples. Saves nothing.
 */
export function PriceChecker({
  today,
  rounding,
  staleDays,
  grades,
  components,
}: {
  today: string;
  rounding: Rounding;
  staleDays: number;
  grades: { id: string; code: string; rate: { perGram: number; effectiveDate: string } | null }[];
  components: PriceComponent[];
}) {
  const id = useId();
  const [gradeId, setGradeId] = useState(grades.find((g) => g.rate)?.id ?? grades[0]?.id ?? "");
  const [weight, setWeight] = useState("10");
  const [makingType, setMakingType] = useState<(typeof MAKING_TYPES)[number]>("per_gram");
  const [makingValue, setMakingValue] = useState("");
  const [rateOverride, setRateOverride] = useState("");

  const grade = grades.find((g) => g.id === gradeId);
  const num = (v: string) => {
    const t = v.trim().replace(/,/g, "");
    return /^\d{1,9}(\.\d{1,3})?$/.test(t) ? Number(t) : null;
  };
  const override = num(rateOverride);
  const making = num(makingValue);
  const quote = calculatePrice({
    netWeightG: num(weight),
    purity: grade ? { verified: true, gradeActive: true } : null,
    rate: override ? { perGram: override, effectiveDate: today } : (grade?.rate ?? null),
    making: making !== null ? { type: makingType, value: making } : null,
    components,
    rounding,
    today,
    staleDays,
  });

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <div className="space-y-3">
        <div className="space-y-1.5">
          <label htmlFor={`${id}-g`} className="block text-sm font-medium text-navy">
            Purity grade
          </label>
          <select
            id={`${id}-g`}
            className={inputClass}
            value={gradeId}
            onChange={(e) => setGradeId(e.target.value)}
          >
            {grades.map((g) => (
              <option key={g.id} value={g.id}>
                {g.code}
                {g.rate
                  ? ` — ₹${g.rate.perGram.toFixed(2)}/g (${g.rate.effectiveDate})`
                  : " — no rate"}
              </option>
            ))}
          </select>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor={`${id}-w`} className="block text-sm font-medium text-navy">
              Net silver weight (g)
            </label>
            <input
              id={`${id}-w`}
              inputMode="decimal"
              className={inputClass}
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor={`${id}-r`} className="block text-sm font-medium text-navy">
              Try another rate (₹/g)
            </label>
            <input
              id={`${id}-r`}
              inputMode="decimal"
              placeholder="Optional"
              className={inputClass}
              value={rateOverride}
              onChange={(e) => setRateOverride(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor={`${id}-mt`} className="block text-sm font-medium text-navy">
              Making charge
            </label>
            <select
              id={`${id}-mt`}
              className={inputClass}
              value={makingType}
              onChange={(e) => setMakingType(e.target.value as (typeof MAKING_TYPES)[number])}
            >
              {MAKING_TYPES.map((t) => (
                <option key={t} value={t}>
                  {MAKING_TYPE_LABELS[t]}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <label htmlFor={`${id}-mv`} className="block text-sm font-medium text-navy">
              Amount (₹)
            </label>
            <input
              id={`${id}-mv`}
              inputMode="decimal"
              placeholder="e.g. 12"
              className={inputClass}
              value={makingValue}
              onChange={(e) => setMakingValue(e.target.value)}
            />
          </div>
        </div>
      </div>
      <div aria-live="polite" className="rounded-md border bg-ivory/60 p-4">
        <PriceBreakdown quote={quote} />
      </div>
    </div>
  );
}
