import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import {
  getAdminCategories,
  getAdminCollections,
  getPurityGrades,
} from "@/features/admin/catalog/queries";
import { PageHeading } from "@/features/admin/components/form-kit";
import { ProductForm } from "@/features/admin/components/product-form";
import { CATALOG_ROLES } from "@/features/admin/navigation";
import { requireAdmin } from "@/lib/auth/guards";

export const metadata: Metadata = { title: "New product" };

async function NewProduct() {
  await requireAdmin(CATALOG_ROLES);
  const [categories, collections, purityGrades] = await Promise.all([
    getAdminCategories(),
    getAdminCollections(),
    getPurityGrades(),
  ]);
  return (
    <ProductForm
      categories={categories.map((c) => ({ id: c.id, name: c.name, isActive: c.isActive }))}
      collections={collections.map((c) => ({ id: c.id, name: c.name, isActive: c.isActive }))}
      purityGrades={purityGrades}
    />
  );
}

export default function NewProductPage() {
  return (
    <div className="space-y-6">
      <Link href="/admin/products" className="text-sm text-gold-deep hover:underline">
        ← Products
      </Link>
      <PageHeading
        title="New product"
        description="Start with the name, code and category. Sizes and images can be added after the product is created."
      />
      <Suspense fallback={<Skeleton className="h-[600px] w-full" />}>
        <NewProduct />
      </Suspense>
    </div>
  );
}
