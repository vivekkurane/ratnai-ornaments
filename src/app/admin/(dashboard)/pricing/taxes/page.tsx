import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeading, Section } from "@/features/admin/components/form-kit";
import { PriceChecker } from "@/features/admin/components/price-checker";
import { PriceComponentForm, PricingSettingsForm } from "@/features/admin/components/pricing-forms";
import { StatusBadge } from "@/features/admin/components/status-badge";
import { SETTINGS_ROLES } from "@/features/admin/navigation";
import {
  getAdminPriceContext,
  getAdminPurityGrades,
  getPriceComponents,
} from "@/features/admin/pricing/queries";
import { isComponentActiveOn } from "@/features/pricing/calculate";
import { requireAdmin } from "@/lib/auth/guards";

export const metadata: Metadata = { title: "Taxes & charges" };

const BASE_TEXT = {
  subtotal: "of subtotal",
  silver_value: "of silver value",
  making_charge: "of making charge",
} as const;

async function Taxes() {
  await requireAdmin(SETTINGS_ROLES);
  const [components, ctx, grades] = await Promise.all([
    getPriceComponents(),
    getAdminPriceContext(),
    getAdminPurityGrades(),
  ]);
  const latest = new Map(ctx.grades.map((g) => [g.id, g.rate]));

  return (
    <div className="space-y-6">
      <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <Section
          title="Taxes and other charges"
          description="Applied in order: silver value, making charge, other charges, then taxes. Confirm tax rates with your accountant before switching prices on."
        >
          {components.length ? (
            <ul className="divide-y">
              {components.map((c) => {
                const live = c.isActive && isComponentActiveOn(c, ctx.today);
                return (
                  <li key={c.id} className="py-3">
                    <details>
                      <summary className="flex cursor-pointer flex-wrap items-center gap-x-3 gap-y-1">
                        <span className="font-medium text-navy">{c.name}</span>
                        <span className="text-sm tabular-nums">
                          {c.method === "percent"
                            ? `${c.value}% ${BASE_TEXT[c.base]}`
                            : `₹${c.value.toFixed(2)} per piece`}
                        </span>
                        <span className="font-mono text-xs text-muted-foreground">
                          {c.kind === "tax" ? "Tax" : "Charge"} · {c.code}
                        </span>
                        <StatusBadge
                          status={live ? "active" : "inactive"}
                          label={live ? "Applied today" : c.isActive ? "Outside dates" : "Inactive"}
                        />
                      </summary>
                      <div className="mt-4">
                        <PriceComponentForm component={c} />
                      </div>
                    </details>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">
              No taxes or charges yet. Prices will be silver value + making charge only.
            </p>
          )}
        </Section>
        <div className="space-y-6">
          <Section title="Price display settings">
            <PricingSettingsForm settings={ctx.settings} />
          </Section>
          <Section title="Add a tax or charge">
            <PriceComponentForm />
          </Section>
        </div>
      </div>
      <Section
        title="Price checker"
        description="Try the settings above on any weight. Nothing is saved."
      >
        <PriceChecker
          today={ctx.today}
          rounding={ctx.settings.rounding}
          staleDays={ctx.settings.staleDays}
          components={ctx.components}
          grades={grades
            .filter((g) => g.isActive)
            .map((g) => ({ id: g.id, code: g.code, rate: latest.get(g.id) ?? null }))}
        />
      </Section>
    </div>
  );
}

export default function TaxesPage() {
  return (
    <div className="space-y-6">
      <PageHeading
        eyebrow="Pricing"
        title="Taxes & charges"
        description="Owners and administrators only. Changes apply to calculated prices on the website within a few minutes."
      />
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <Taxes />
      </Suspense>
    </div>
  );
}
