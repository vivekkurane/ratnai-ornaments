import { PackageSearch } from "lucide-react";
import type { ProductCardView } from "../types";
import { ProductCard } from "./product-card";

export function ProductGrid({
  products,
  emptyTitle,
  emptyBody,
  emptyAction,
  priorityCount = 0,
}: {
  products: ProductCardView[];
  emptyTitle: string;
  emptyBody: string;
  emptyAction?: React.ReactNode;
  priorityCount?: number;
}) {
  if (products.length === 0) {
    return (
      <div className="flex flex-col items-center rounded-sm border border-dashed border-gold/50 bg-white/50 px-6 py-16 text-center">
        <PackageSearch aria-hidden="true" className="size-10 text-gold-deep" strokeWidth={1.25} />
        <h2 className="mt-4 font-heading text-2xl font-semibold text-navy">{emptyTitle}</h2>
        <p className="mt-2 max-w-md text-muted-foreground">{emptyBody}</p>
        {emptyAction ? <div className="mt-6">{emptyAction}</div> : null}
      </div>
    );
  }
  return (
    <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {products.map((p, i) => (
        <li key={p.id}>
          <ProductCard product={p} priority={i < priorityCount} />
        </li>
      ))}
    </ul>
  );
}
