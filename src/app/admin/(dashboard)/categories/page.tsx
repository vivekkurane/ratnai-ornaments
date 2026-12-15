import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { getAdminCategories } from "@/features/admin/catalog/queries";
import { CATALOG_ROLES } from "@/features/admin/navigation";
import { Flash } from "@/features/admin/components/flash";
import { PageHeading } from "@/features/admin/components/form-kit";
import { StatusBadge } from "@/features/admin/components/status-badge";
import { requireAdmin } from "@/lib/auth/guards";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Categories" };

async function CategoryTable() {
  await requireAdmin(CATALOG_ROLES);
  const categories = await getAdminCategories();
  const names = new Map(categories.map((c) => [c.id, c.name]));

  if (!categories.length) {
    return (
      <p className="rounded-lg border border-dashed bg-white p-8 text-center text-sm text-muted-foreground">
        No categories yet. Create the first one, e.g. “Anklets”.
      </p>
    );
  }
  return (
    <div className="overflow-x-auto rounded-lg border bg-white">
      <table className="w-full text-sm">
        <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground uppercase">
          <tr>
            <th scope="col" className="px-4 py-3 font-medium">
              Name
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              Slug
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              Parent
            </th>
            <th scope="col" className="px-4 py-3 text-right font-medium">
              Products
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              Languages
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              Status
            </th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {categories.map((c) => (
            <tr key={c.id} className="hover:bg-muted/30">
              <td className="px-4 py-3">
                <Link
                  href={`/admin/categories/${c.id}`}
                  className="font-medium text-navy hover:underline"
                >
                  {c.name}
                </Link>
              </td>
              <td className="px-4 py-3 font-mono text-xs">{c.slug}</td>
              <td className="px-4 py-3">{c.parentId ? names.get(c.parentId) : "—"}</td>
              <td className="px-4 py-3 text-right tabular-nums">{c.productCount}</td>
              <td className="px-4 py-3 text-xs">
                {(["en", "mr", "hi"] as const).map((l) => (
                  <span
                    key={l}
                    className={cn(
                      "mr-1.5",
                      c.translations[l] ? "text-navy" : "text-muted-foreground line-through",
                    )}
                  >
                    {l.toUpperCase()}
                  </span>
                ))}
              </td>
              <td className="px-4 py-3">
                <StatusBadge status={c.isActive ? "active" : "inactive"} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function CategoriesPage() {
  return (
    <div className="space-y-6">
      <PageHeading
        eyebrow="Catalogue"
        title="Categories"
        description="Product types such as anklets, bangles or toe rings. Visitors filter the catalogue by category."
        actions={
          <Link
            href="/admin/categories/new"
            className={cn(buttonVariants(), "bg-navy text-ivory hover:bg-navy/90")}
          >
            <Plus aria-hidden="true" /> New category
          </Link>
        }
      />
      <Suspense fallback={null}>
        <Flash />
      </Suspense>
      <Suspense fallback={<Skeleton className="h-64 w-full" />}>
        <CategoryTable />
      </Suspense>
    </div>
  );
}
