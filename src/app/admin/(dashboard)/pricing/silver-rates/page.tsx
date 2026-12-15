import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeading, Section } from "@/features/admin/components/form-kit";
import { PriceChecker } from "@/features/admin/components/price-checker";
import { RateCorrectionForm, RateEntryForm } from "@/features/admin/components/pricing-forms";
import { CATALOG_ROLES, SETTINGS_ROLES } from "@/features/admin/navigation";
import {
  getAdminPriceContext,
  getAdminPurityGrades,
  getRateHistory,
} from "@/features/admin/pricing/queries";
import { hasRole, requireAdmin } from "@/lib/auth/guards";

export const metadata: Metadata = { title: "Silver rates" };

const dateTime = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Kolkata",
});

async function Rates() {
  const admin = await requireAdmin(CATALOG_ROLES);
  const canCorrect = hasRole(admin, SETTINGS_ROLES);
  const [grades, history, ctx] = await Promise.all([
    getAdminPurityGrades(),
    getRateHistory(),
    getAdminPriceContext(),
  ]);
  const active = grades.filter((g) => g.isActive);
  const latest = new Map(ctx.grades.map((g) => [g.id, g.rate]));
  const missingToday = active.filter((g) => latest.get(g.id)?.effectiveDate !== ctx.today);
  const codes = new Map(grades.map((g) => [g.id, g.code]));

  return (
    <div className="space-y-6">
      <div className="grid gap-6 xl:grid-cols-[1fr_1.4fr]">
        <Section
          title="Enter rates"
          description={
            missingToday.length
              ? `Today (${ctx.today}) has no rate yet for: ${missingToday.map((g) => g.code).join(", ")}.`
              : `All active grades have a rate for today (${ctx.today}).`
          }
        >
          {active.length ? (
            <RateEntryForm
              today={ctx.today}
              grades={active.map((g) => ({
                id: g.id,
                code: g.code,
                label: g.label,
                lastRate: latest.get(g.id)?.perGram ?? null,
                lastDate: latest.get(g.id)?.effectiveDate ?? null,
              }))}
            />
          ) : (
            <p className="text-sm text-muted-foreground">
              No active purity grades.{" "}
              <Link href="/admin/pricing/purity-grades" className="text-navy underline">
                Activate or add one first
              </Link>
              .
            </p>
          )}
        </Section>

        <Section
          title="History"
          description={
            canCorrect
              ? "Rates are never overwritten. Corrections are recorded in the audit log."
              : "Rates cannot be changed once saved. Ask an owner or administrator to correct a mistake."
          }
        >
          {history.length ? (
            <div className="overflow-x-auto rounded-md border">
              <table className="w-full text-sm">
                <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground uppercase">
                  <tr>
                    <th scope="col" className="px-3 py-2 font-medium">
                      Date
                    </th>
                    <th scope="col" className="px-3 py-2 font-medium">
                      Grade
                    </th>
                    <th scope="col" className="px-3 py-2 text-right font-medium">
                      ₹ / gram
                    </th>
                    <th scope="col" className="px-3 py-2 font-medium">
                      Source / notes
                    </th>
                    {canCorrect ? (
                      <th scope="col" className="px-3 py-2 font-medium">
                        <span className="sr-only">Actions</span>
                      </th>
                    ) : null}
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {history.map((r) => (
                    <tr key={r.id} className="align-top">
                      <td className="px-3 py-2 whitespace-nowrap">
                        {r.effectiveDate}
                        <span className="block text-xs text-muted-foreground">
                          entered {dateTime.format(new Date(r.createdAt))}
                        </span>
                      </td>
                      <td className="px-3 py-2 font-mono">{codes.get(r.gradeId) ?? r.gradeCode}</td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {r.ratePerGram.toFixed(2)}
                      </td>
                      <td className="px-3 py-2 text-xs text-muted-foreground">
                        {[r.source, r.notes].filter(Boolean).join(" · ") || "—"}
                      </td>
                      {canCorrect ? (
                        <td className="min-w-40 px-3 py-2">
                          <RateCorrectionForm
                            id={r.id}
                            rate={r.ratePerGram}
                            label={`${r.gradeCode} on ${r.effectiveDate}`}
                          />
                        </td>
                      ) : null}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No rates entered yet.</p>
          )}
        </Section>
      </div>

      <Section
        title="Price checker"
        description="Uses the latest rates and the active taxes and charges. Use it to compare with your own worked examples. Nothing is saved."
      >
        <PriceChecker
          today={ctx.today}
          rounding={ctx.settings.rounding}
          staleDays={ctx.settings.staleDays}
          components={ctx.components}
          grades={active.map((g) => ({ id: g.id, code: g.code, rate: latest.get(g.id) ?? null }))}
        />
      </Section>
    </div>
  );
}

export default function SilverRatesPage() {
  return (
    <div className="space-y-6">
      <PageHeading
        eyebrow="Pricing"
        title="Silver rates"
        description="Enter each day's rate per gram for every active purity grade. Calculated prices use the latest rate and are hidden when it is older than the limit set under Taxes & settings."
      />
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <Rates />
      </Suspense>
    </div>
  );
}
