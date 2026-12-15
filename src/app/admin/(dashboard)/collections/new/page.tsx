import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { CATALOG_ROLES } from "@/features/admin/navigation";
import { PageHeading } from "@/features/admin/components/form-kit";
import { TaxonomyForm } from "@/features/admin/components/taxonomy-form";
import { requireAdmin } from "@/lib/auth/guards";

export const metadata: Metadata = { title: "New collection" };

async function NewCollection() {
  await requireAdmin(CATALOG_ROLES);
  return <TaxonomyForm kind="collection" />;
}

export default function NewCollectionPage() {
  return (
    <div className="max-w-4xl space-y-6">
      <Link href="/admin/collections" className="text-sm text-gold-deep hover:underline">
        ← Collections
      </Link>
      <PageHeading title="New collection" />
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <NewCollection />
      </Suspense>
    </div>
  );
}
