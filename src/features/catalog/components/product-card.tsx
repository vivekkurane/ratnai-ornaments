import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { ProductCardView } from "../types";
import { AvailabilityBadge } from "./availability-badge";
import { ProductImage } from "./product-image";

export async function ProductCard({
  product,
  priority = false,
}: {
  product: ProductCardView;
  priority?: boolean;
}) {
  const t = await getTranslations("Catalog");
  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-sm border border-border bg-card transition-shadow hover:shadow-[0_18px_40px_-28px_rgb(11_23_48/0.55)]">
      <ProductImage
        image={product.image}
        placeholderLabel={t("placeholderLabel")}
        sizes="(min-width: 1280px) 22vw, (min-width: 640px) 45vw, 90vw"
        priority={priority}
      />
      <div className="flex flex-1 flex-col gap-2 p-4">
        <p className="font-mono text-[0.7rem] tracking-wider text-muted-foreground">
          {product.code}
        </p>
        <h3 className="font-heading text-lg leading-snug font-semibold text-navy">
          <Link href={`/products/${product.slug}`} className="after:absolute after:inset-0">
            {product.name}
          </Link>
        </h3>
        {product.shortDescription ? (
          <p className="line-clamp-2 text-sm text-muted-foreground">{product.shortDescription}</p>
        ) : null}
        <div className="mt-auto flex flex-wrap items-center gap-2 pt-2">
          <AvailabilityBadge
            status={product.availability}
            label={t(`availability.${product.availability}`)}
          />
          {product.isCustomisable ? (
            <span className="text-xs text-gold-deep">{t("customisable")}</span>
          ) : null}
          {!product.isTranslated ? (
            <span className="text-xs text-muted-foreground italic" lang="en">
              {t("notTranslated")}
            </span>
          ) : null}
        </div>
      </div>
      <span className="h-0.5 w-0 bg-gold transition-all group-hover:w-full" aria-hidden="true" />
    </article>
  );
}
