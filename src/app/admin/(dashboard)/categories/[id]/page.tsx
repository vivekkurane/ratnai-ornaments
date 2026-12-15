import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { getAdminCategories } from "@/features/admin/catalog/queries";
import { CATALOG_ROLES } from "@/features/admin/navigation";
import { PageHeading } from "@/features/admin/components/form-kit";
import { TaxonomyForm } from "@/features/admin/components/taxonomy-form";
import { requireAdmin } from "@/lib/auth/guards";

export const metadata: Metadata = { title: "Edit category" };

async function EditCategory({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin(CATALOG_ROLES);
  const { id } = await params;
  const categories = await getAdminCategories();
  const item = categories.find((c) => c.id === id);
  if (!item) notFound();
  return (
    <>
      <PageHeading
        title={item.name}
        description={`Slug: ${item.slug} · ${item.productCount} product(s)`}
      />
      <TaxonomyForm
        kind="category"
        item={item}
        parents={categories.map((c) => ({ id: c.id, name: c.name }))}
      />
    </>
  );
}

export default function EditCategoryPage({ params }: PageProps<"/admin/categories/[id]">) {
  return (
    <div className="max-w-4xl space-y-6">
      <Link href="/admin/categories" className="text-sm text-gold-deep hover:underline">
        ← Categories
      </Link>
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <EditCategory params={params} />
      </Suspense>
    </div>
  );
}
