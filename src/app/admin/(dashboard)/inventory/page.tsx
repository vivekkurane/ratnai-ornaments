import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import {
  getInventory,
  getRecentMovements,
  LOW_STOCK_THRESHOLD,
} from "@/features/admin/catalog/queries";
import { STOCK_REASON_LABELS } from "@/features/admin/catalog/schemas";
import { PageHeading, Section } from "@/features/admin/components/form-kit";
import { StatusBadge } from "@/features/admin/components/status-badge";
import { StockForm } from "@/features/admin/components/stock-form";
import { CATALOG_ROLES } from "@/features/admin/navigation";
import { requireAdmin } from "@/lib/auth/guards";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Inventory" };

const dateTime = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Kolkata",
});
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

async function Inventory({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin(CATALOG_ROLES);
  const sp = await searchParams;
  const lowOnly = first(sp.low) === "1";
  const variantParam = first(sp.variant);

  const [rows, movements] = await Promise.all([getInventory(), getRecentMovements()]);
  const visible = rows.filter((r) => !lowOnly || (r.isActive && r.stockQty <= LOW_STOCK_THRESHOLD));
  const lowCount = rows.filter((r) => r.isActive && r.stockQty <= LOW_STOCK_THRESHOLD).length;

  return (
    <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
      <Section
        title="Stock by size"
        description={`Low stock = ${LOW_STOCK_THRESHOLD} pieces or fewer of an offered size.`}
      >
        <div className="mb-4 flex gap-2 text-sm" role="group" aria-label="Filter">
          <Link
            href="/admin/inventory"
            aria-current={!lowOnly ? "page" : undefined}
            className={cn(
              "rounded-full border px-3 py-1",
              !lowOnly && "border-navy bg-navy text-ivory",
            )}
          >
            All ({rows.length})
          </Link>
          <Link
            href="/admin/inventory?low=1"
            aria-current={lowOnly ? "page" : undefined}
            className={cn(
              "rounded-full border px-3 py-1",
              lowOnly && "border-navy bg-navy text-ivory",
            )}
          >
            Low stock ({lowCount})
          </Link>
        </div>
        {visible.length ? (
          <div className="overflow-x-auto rounded-md border">
            <table className="w-full text-sm">
              <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground uppercase">
                <tr>
                  <th scope="col" className="px-3 py-2 font-medium">
                    Product
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium">
                    SKU / size
                  </th>
                  <th scope="col" className="px-3 py-2 text-right font-medium">
                    Stock
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {visible.map((r) => (
                  <tr key={r.variantId} className={cn(!r.isActive && "text-muted-foreground")}>
                    <td className="px-3 py-2">
                      <Link
                        href={`/admin/products/${r.productId}`}
                        className="text-navy hover:underline"
                      >
                        {r.productName}
                      </Link>
                      <span className="block font-mono text-xs text-muted-foreground">
                        {r.productCode}
                      </span>
                    </td>
                    <td className="px-3 py-2">
                      <span className="font-mono text-xs">{r.sku}</span>
                      {r.label ? <span className="block text-xs">{r.label}</span> : null}
                      {!r.isActive ? <span className="block text-xs">(not offered)</span> : null}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {r.isActive && r.stockQty <= LOW_STOCK_THRESHOLD ? (
                        <StatusBadge status="low" label={String(r.stockQty)} />
                      ) : (
                        r.stockQty
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            {rows.length
              ? "No sizes are low on stock."
              : "No product sizes yet. Add sizes on a product first."}
          </p>
        )}
      </Section>

      <div className="space-y-6">
        <Section
          title="Record a stock change"
          description="Every change is kept in the history below and cannot be edited later."
        >
          <StockForm
            variants={rows}
            defaultVariantId={
              rows.some((r) => r.variantId === variantParam) ? variantParam : undefined
            }
          />
        </Section>
        <Section title="Recent changes">
          {movements.length ? (
            <ul className="divide-y text-sm">
              {movements.map((m) => (
                <li key={m.id} className="flex items-start justify-between gap-3 py-2">
                  <div>
                    <span className="font-mono text-xs">{m.sku}</span>
                    <span className="block text-xs text-muted-foreground">
                      {STOCK_REASON_LABELS[m.reason].replace(/ \(.+\)$/, "")}
                      {m.reference ? ` · ${m.reference}` : ""}
                      {m.note ? ` · ${m.note}` : ""}
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {dateTime.format(new Date(m.createdAt))}
                    </span>
                  </div>
                  <span
                    className={cn(
                      "font-medium tabular-nums",
                      m.quantityChange > 0 ? "text-emerald-700" : "text-red-700",
                    )}
                  >
                    {m.quantityChange > 0 ? "+" : "−"}
                    {Math.abs(m.quantityChange)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">No stock changes recorded yet.</p>
          )}
        </Section>
      </div>
    </div>
  );
}

export default function InventoryPage({ searchParams }: PageProps<"/admin/inventory">) {
  return (
    <div className="space-y-6">
      <PageHeading
        eyebrow="Catalogue"
        title="Inventory"
        description="Stock is kept per size. Record production, sales, returns and stock-take corrections here."
      />
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <Inventory searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
