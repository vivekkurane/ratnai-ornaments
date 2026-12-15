import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeading, Section } from "@/features/admin/components/form-kit";
import { PurityGradeForm } from "@/features/admin/components/pricing-forms";
import { StatusBadge } from "@/features/admin/components/status-badge";
import { CATALOG_ROLES } from "@/features/admin/navigation";
import { getAdminPurityGrades } from "@/features/admin/pricing/queries";
import { requireAdmin } from "@/lib/auth/guards";

export const metadata: Metadata = { title: "Purity grades" };

async function Grades() {
  await requireAdmin(CATALOG_ROLES);
  const grades = await getAdminPurityGrades();
  return (
    <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
      <Section
        title="Grades"
        description="Each grade gets its own daily silver rate. A grade that products or rates use cannot be deleted; mark it inactive instead."
      >
        {grades.length ? (
          <ul className="divide-y">
            {grades.map((g) => (
              <li key={g.id} className="py-3">
                <details>
                  <summary className="flex cursor-pointer flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="font-mono font-medium text-navy">{g.code}</span>
                    <span className="text-sm">{g.label}</span>
                    <span className="text-xs text-muted-foreground">
                      {g.purityPercent}% · {g.productCount} product{g.productCount === 1 ? "" : "s"}{" "}
                      · {g.rateCount} rate{g.rateCount === 1 ? "" : "s"}
                    </span>
                    <StatusBadge
                      status={g.isActive ? "active" : "inactive"}
                      label={g.isActive ? "Active" : "Inactive"}
                    />
                  </summary>
                  <div className="mt-4">
                    <PurityGradeForm grade={g} />
                  </div>
                </details>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">No purity grades yet.</p>
        )}
      </Section>
      <Section title="Add a grade">
        <PurityGradeForm />
      </Section>
    </div>
  );
}

export default function PurityGradesPage() {
  return (
    <div className="space-y-6">
      <PageHeading
        eyebrow="Pricing"
        title="Purity grades"
        description="Silver purities the business sells. A product's purity is only shown, and its price only calculated, after someone ticks “purity verified” on that product."
      />
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <Grades />
      </Suspense>
    </div>
  );
}
