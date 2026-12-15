import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { getAdminCollections } from "@/features/admin/catalog/queries";
import { CATALOG_ROLES } from "@/features/admin/navigation";
import { Flash } from "@/features/admin/components/flash";
import { PageHeading } from "@/features/admin/components/form-kit";
import { StatusBadge } from "@/features/admin/components/status-badge";
import { requireAdmin } from "@/lib/auth/guards";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Collections" };

async function CollectionTable() {
  await requireAdmin(CATALOG_ROLES);
  const collections = await getAdminCollections();
  if (!collections.length) {
    return (
      <p className="rounded-lg border border-dashed bg-white p-8 text-center text-sm text-muted-foreground">
        No collections yet.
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
              Page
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
          {collections.map((c) => (
            <tr key={c.id} className="hover:bg-muted/30">
              <td className="px-4 py-3">
                <Link
                  href={`/admin/collections/${c.id}`}
                  className="font-medium text-navy hover:underline"
                >
                  {c.name}
                </Link>
              </td>
              <td className="px-4 py-3 font-mono text-xs">/collections/{c.slug}</td>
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

export default function CollectionsPage() {
  return (
    <div className="space-y-6">
      <PageHeading
        eyebrow="Catalogue"
        title="Collections"
        description="Curated groups shown as pages on the website, e.g. Baby & Kids or Traditional. A product can be in several collections."
        actions={
          <Link
            href="/admin/collections/new"
            className={cn(buttonVariants(), "bg-navy text-ivory hover:bg-navy/90")}
          >
            <Plus aria-hidden="true" /> New collection
          </Link>
        }
      />
      <Suspense fallback={null}>
        <Flash />
      </Suspense>
      <Suspense fallback={<Skeleton className="h-64 w-full" />}>
        <CollectionTable />
      </Suspense>
    </div>
  );
}
