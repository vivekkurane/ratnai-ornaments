import { ImageOff, Plus } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { getAdminCategories, getAdminProducts } from "@/features/admin/catalog/queries";
import { AVAILABILITY_LABELS, PUBLISH_STATUSES } from "@/features/admin/catalog/schemas";
import { Flash } from "@/features/admin/components/flash";
import { inputClass, PageHeading } from "@/features/admin/components/form-kit";
import { StatusBadge } from "@/features/admin/components/status-badge";
import { CATALOG_ROLES } from "@/features/admin/navigation";
import { requireAdmin } from "@/lib/auth/guards";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Products" };

const PAGE_SIZE = 50;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

async function ProductTable({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin(CATALOG_ROLES);
  const sp = await searchParams;
  const q = first(sp.q).trim().toLowerCase().slice(0, 100);
  const status = PUBLISH_STATUSES.find((s) => s === first(sp.status));
  const category = first(sp.category);
  const page = Math.max(1, Number.parseInt(first(sp.page), 10) || 1);

  const [products, categories] = await Promise.all([getAdminProducts(), getAdminCategories()]);
  const categoryNames = new Map(categories.map((c) => [c.id, c.name]));

  const filtered = products.filter(
    (p) =>
      (!q || p.searchText.includes(q)) &&
      (!status || p.status === status) &&
      (!category || (category === "none" ? !p.categoryId : p.categoryId === category)),
  );
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const rows = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const pageHref = (n: number) => {
    const next = new URLSearchParams();
    if (q) next.set("q", q);
    if (status) next.set("status", status);
    if (category) next.set("category", category);
    if (n > 1) next.set("page", String(n));
    return `/admin/products${next.size ? `?${next}` : ""}`;
  };

  return (
    <div className="space-y-4">
      <form className="flex flex-wrap items-end gap-3 rounded-lg border bg-white p-4" role="search">
        <div className="min-w-56 flex-1">
          <label htmlFor="q" className="text-xs font-medium text-muted-foreground">
            Search code, name or slug
          </label>
          <input id="q" name="q" defaultValue={q} className={inputClass} />
        </div>
        <div>
          <label htmlFor="status" className="text-xs font-medium text-muted-foreground">
            Status
          </label>
          <select id="status" name="status" defaultValue={status ?? ""} className={inputClass}>
            <option value="">All</option>
            {PUBLISH_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s[0].toUpperCase() + s.slice(1)}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="category" className="text-xs font-medium text-muted-foreground">
            Category
          </label>
          <select id="category" name="category" defaultValue={category} className={inputClass}>
            <option value="">All</option>
            <option value="none">No category</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <button type="submit" className={cn(buttonVariants({ variant: "outline" }), "h-10")}>
          Filter
        </button>
        {q || status || category ? (
          <Link href="/admin/products" className="pb-2 text-sm text-gold-deep hover:underline">
            Clear
          </Link>
        ) : null}
      </form>

      <p className="text-sm text-muted-foreground" role="status">
        {filtered.length} of {products.length} product(s)
      </p>

      {rows.length ? (
        <div className="overflow-x-auto rounded-lg border bg-white">
          <table className="w-full text-sm">
            <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground uppercase">
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">
                  <span className="sr-only">Image</span>
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Product
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Category
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Availability
                </th>
                <th scope="col" className="px-4 py-3 text-right font-medium">
                  Sizes
                </th>
                <th scope="col" className="px-4 py-3 text-right font-medium">
                  Stock
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Status
                </th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {rows.map((p) => (
                <tr key={p.id} className="hover:bg-muted/30">
                  <td className="px-4 py-2">
                    <div className="relative size-12 overflow-hidden rounded bg-muted">
                      {p.thumbnail ? (
                        <Image
                          src={p.thumbnail}
                          alt=""
                          fill
                          sizes="48px"
                          unoptimized
                          className="object-cover"
                        />
                      ) : (
                        <ImageOff aria-hidden="true" className="m-3 size-6 text-muted-foreground" />
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-2">
                    <Link
                      href={`/admin/products/${p.id}`}
                      className="font-medium text-navy hover:underline"
                    >
                      {p.name}
                    </Link>
                    <div className="mt-0.5 flex flex-wrap gap-x-2 text-xs text-muted-foreground">
                      <span className="font-mono">{p.code}</span>
                      {p.isFeatured ? <span>· Featured</span> : null}
                      {p.thumbnailIsPlaceholder ? (
                        <span className="text-amber-700">· No photo</span>
                      ) : null}
                      {p.missingLocales.length ? (
                        <span className="text-amber-700">
                          · Missing {p.missingLocales.map((l) => l.toUpperCase()).join(", ")}
                        </span>
                      ) : null}
                    </div>
                  </td>
                  <td className="px-4 py-2">
                    {p.categoryId ? categoryNames.get(p.categoryId) : "—"}
                  </td>
                  <td className="px-4 py-2">{AVAILABILITY_LABELS[p.availability]}</td>
                  <td className="px-4 py-2 text-right tabular-nums">{p.variantCount}</td>
                  <td className="px-4 py-2 text-right tabular-nums">{p.stockTotal}</td>
                  <td className="px-4 py-2">
                    <StatusBadge status={p.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="rounded-lg border border-dashed bg-white p-8 text-center text-sm text-muted-foreground">
          {products.length
            ? "No products match these filters."
            : "No products yet. Add the first one."}
        </p>
      )}

      {pages > 1 ? (
        <nav aria-label="Pages" className="flex items-center justify-center gap-3 text-sm">
          {current > 1 ? (
            <Link href={pageHref(current - 1)} className="text-gold-deep hover:underline">
              ← Previous
            </Link>
          ) : null}
          <span>
            Page {current} of {pages}
          </span>
          {current < pages ? (
            <Link href={pageHref(current + 1)} className="text-gold-deep hover:underline">
              Next →
            </Link>
          ) : null}
        </nav>
      ) : null}
    </div>
  );
}

export default function ProductsPage({ searchParams }: PageProps<"/admin/products">) {
  return (
    <div className="space-y-6">
      <PageHeading
        eyebrow="Catalogue"
        title="Products"
        actions={
          <Link
            href="/admin/products/new"
            className={cn(buttonVariants(), "bg-navy text-ivory hover:bg-navy/90")}
          >
            <Plus aria-hidden="true" /> New product
          </Link>
        }
      />
      <Suspense fallback={null}>
        <Flash />
      </Suspense>
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <ProductTable searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
