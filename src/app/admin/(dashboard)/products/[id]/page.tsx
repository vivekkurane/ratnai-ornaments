import { ExternalLink, Trash2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { deleteProduct } from "@/features/admin/catalog/actions";
import {
  getAdminCategories,
  getAdminCollections,
  getAdminProduct,
  getPurityGrades,
} from "@/features/admin/catalog/queries";
import { Flash } from "@/features/admin/components/flash";
import { InlineAction, PageHeading, Section } from "@/features/admin/components/form-kit";
import { ImagesSection } from "@/features/admin/components/images-section";
import { PricingSection } from "@/features/admin/components/pricing-section";
import { ProductForm } from "@/features/admin/components/product-form";
import { StatusBadge } from "@/features/admin/components/status-badge";
import { VariantsSection } from "@/features/admin/components/variants-section";
import { CATALOG_ROLES } from "@/features/admin/navigation";
import { getAdminPriceContext, getCategoryMakingCharges } from "@/features/admin/pricing/queries";
import { previewPricing } from "@/features/pricing/preview";
import { requireAdmin } from "@/lib/auth/guards";

export const metadata: Metadata = { title: "Edit product" };

const dateTime = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Kolkata",
});

async function EditProduct({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin(CATALOG_ROLES);
  const { id } = await params;
  const [product, categories, collections, purityGrades, categoryMaking, priceContext] =
    await Promise.all([
      getAdminProduct(id),
      getAdminCategories(),
      getAdminCollections(),
      getPurityGrades(),
      getCategoryMakingCharges(),
      getAdminPriceContext(),
    ]);
  if (!product) notFound();
  const catMaking = categoryMaking.find((c) => c.id === product.categoryId)?.making ?? null;
  const preview = previewPricing(priceContext, {
    status: product.status,
    displayMode: product.priceDisplayMode,
    purityGradeId: product.purityGradeId,
    purityVerified: product.purityVerified,
    netWeight: product.netWeight,
    making: product.making,
    categoryMaking: catMaking,
    variants: product.variants.map((v) => ({
      id: v.id,
      label: [v.sku, v.sizeLabel, v.variantLabel].filter(Boolean).join(" · "),
      netWeight: v.netWeight,
      making: v.making,
      isActive: v.isActive,
    })),
  });
  const name = product.translations.en?.name ?? product.code;

  return (
    <div className="space-y-6">
      <PageHeading
        eyebrow={product.code}
        title={name}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <StatusBadge status={product.status} />
            <span>Last saved {dateTime.format(new Date(product.updatedAt))}</span>
          </span>
        }
        actions={
          product.status === "published" ? (
            <a
              href={`/en/products/${product.slug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-sm text-gold-deep hover:underline"
            >
              View on website <ExternalLink aria-hidden="true" className="size-3.5" />
            </a>
          ) : null
        }
      />
      <ProductForm
        key={product.updatedAt}
        product={product}
        categories={categories.map((c) => ({ id: c.id, name: c.name, isActive: c.isActive }))}
        collections={collections.map((c) => ({ id: c.id, name: c.name, isActive: c.isActive }))}
        purityGrades={purityGrades}
      />
      <VariantsSection
        productId={product.id}
        productCode={product.code}
        variants={product.variants}
      />
      <PricingSection
        key={"pricing-" + product.updatedAt}
        productId={product.id}
        displayMode={product.priceDisplayMode}
        making={product.making}
        categoryMaking={catMaking}
        preview={preview}
      />
      <ImagesSection productId={product.id} images={product.images} />
      <Section
        title="Delete product"
        description="Only drafts and archived products without stock history can be deleted. To hide a published product, set its status to Archived."
        className="border-destructive/30"
      >
        <InlineAction
          action={deleteProduct}
          fields={{ id: product.id }}
          label="Delete product"
          icon={<Trash2 aria-hidden="true" />}
          variant="destructive"
          confirm={`Delete ${product.code} and its images permanently?`}
        />
      </Section>
    </div>
  );
}

export default function EditProductPage({ params }: PageProps<"/admin/products/[id]">) {
  return (
    <div className="space-y-6">
      <Link href="/admin/products" className="text-sm text-gold-deep hover:underline">
        ← Products
      </Link>
      <Suspense fallback={null}>
        <Flash />
      </Suspense>
      <Suspense fallback={<Skeleton className="h-[800px] w-full" />}>
        <EditProduct params={params} />
      </Suspense>
    </div>
  );
}
