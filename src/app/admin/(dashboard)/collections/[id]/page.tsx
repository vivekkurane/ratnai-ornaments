import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { getAdminCollections } from "@/features/admin/catalog/queries";
import { CATALOG_ROLES } from "@/features/admin/navigation";
import { PageHeading } from "@/features/admin/components/form-kit";
import { TaxonomyForm } from "@/features/admin/components/taxonomy-form";
import { requireAdmin } from "@/lib/auth/guards";

export const metadata: Metadata = { title: "Edit collection" };

async function EditCollection({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin(CATALOG_ROLES);
  const { id } = await params;
  const item = (await getAdminCollections()).find((c) => c.id === id);
  if (!item) notFound();
  return (
    <>
      <PageHeading
        title={item.name}
        description={`Page: /collections/${item.slug} · ${item.productCount} product(s)`}
      />
      <TaxonomyForm kind="collection" item={item} />
    </>
  );
}

export default function EditCollectionPage({ params }: PageProps<"/admin/collections/[id]">) {
  return (
    <div className="max-w-4xl space-y-6">
      <Link href="/admin/collections" className="text-sm text-gold-deep hover:underline">
        ← Collections
      </Link>
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <EditCollection params={params} />
      </Suspense>
    </div>
  );
}
