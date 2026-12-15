import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeading, Section } from "@/features/admin/components/form-kit";
import { CategoryMakingForm } from "@/features/admin/components/pricing-forms";
import { StatusBadge } from "@/features/admin/components/status-badge";
import { CATALOG_ROLES } from "@/features/admin/navigation";
import { getCategoryMakingCharges, getProductPricingRows } from "@/features/admin/pricing/queries";
import { describeMaking } from "@/features/admin/pricing/format";
import { DISPLAY_MODE_LABELS } from "@/features/admin/pricing/schemas";
import { requireAdmin } from "@/lib/auth/guards";

export const metadata: Metadata = { title: "Making charges" };

async function MakingCharges() {
  await requireAdmin(CATALOG_ROLES);
  const [categories, products] = await Promise.all([
    getCategoryMakingCharges(),
    getProductPricingRows(),
  ]);
  const catById = new Map(categories.map((c) => [c.id, c]));

  return (
    <div className="space-y-6">
      <Section
        title="Category defaults"
        description="Used by every product in the category unless the product or one of its sizes sets its own charge."
      >
        {categories.length ? (
          <ul className="divide-y">
            {categories.map((c) => (
              <li key={c.id} className="grid gap-3 py-4 lg:grid-cols-[14rem_1fr] lg:items-end">
                <div>
                  <span className="font-medium text-navy">{c.name}</span>
                  {!c.isActive ? (
                    <span className="ml-2 text-xs text-muted-foreground">(hidden)</span>
                  ) : null}
                  <span className="block text-xs text-muted-foreground">
                    Now: {describeMaking(c.making)}
                  </span>
                </div>
                <CategoryMakingForm id={c.id} making={c.making} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">No categories yet.</p>
        )}
      </Section>

      <Section
        title="Products with their own pricing"
        description="Products that override the category charge or are set to show a calculated price. Change these on the product page."
      >
        {products.length ? (
          <div className="overflow-x-auto rounded-md border">
            <table className="w-full text-sm">
              <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground uppercase">
                <tr>
                  <th scope="col" className="px-3 py-2 font-medium">
                    Product
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium">
                    Making charge
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium">
                    Website price
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {products.map((p) => {
                  const fallback = p.categoryId ? catById.get(p.categoryId)?.making : null;
                  return (
                    <tr key={p.id}>
                      <td className="px-3 py-2">
                        <Link
                          href={`/admin/products/${p.id}#pricing`}
                          className="text-navy hover:underline"
                        >
                          {p.name}
                        </Link>
                        <span className="block font-mono text-xs text-muted-foreground">
                          {p.code}
                        </span>
                      </td>
                      <td className="px-3 py-2">
                        {p.making ? (
                          describeMaking(p.making)
                        ) : (
                          <span className="text-muted-foreground">
                            Category: {describeMaking(fallback ?? null)}
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2">{DISPLAY_MODE_LABELS[p.displayMode]}</td>
                      <td className="px-3 py-2">
                        <StatusBadge status={p.status} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            Every product uses its category default and shows “Request latest price”.
          </p>
        )}
      </Section>
    </div>
  );
}

export default function MakingChargesPage() {
  return (
    <div className="space-y-6">
      <PageHeading
        eyebrow="Pricing"
        title="Making charges"
        description="A fixed amount per piece, or an amount per gram of net silver. A size's own charge wins over the product's, and the product's wins over its category's."
      />
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <MakingCharges />
      </Suspense>
    </div>
  );
}
