import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { getAdminCategories } from "@/features/admin/catalog/queries";
import { CATALOG_ROLES } from "@/features/admin/navigation";
import { PageHeading } from "@/features/admin/components/form-kit";
import { TaxonomyForm } from "@/features/admin/components/taxonomy-form";
import { requireAdmin } from "@/lib/auth/guards";

export const metadata: Metadata = { title: "New category" };

async function NewCategory() {
  await requireAdmin(CATALOG_ROLES);
  const categories = await getAdminCategories();
  return (
    <TaxonomyForm kind="category" parents={categories.map((c) => ({ id: c.id, name: c.name }))} />
  );
}

export default function NewCategoryPage() {
  return (
    <div className="max-w-4xl space-y-6">
      <Link href="/admin/categories" className="text-sm text-gold-deep hover:underline">
        ← Categories
      </Link>
      <PageHeading title="New category" />
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <NewCategory />
      </Suspense>
    </div>
  );
}
