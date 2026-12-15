import Image from "next/image";
import { cn } from "@/lib/utils";
import type { ImageView } from "../types";

/**
 * Product image with an honest label on placeholder artwork, so placeholders
 * are never mistaken for photographs of real products.
 */
export function ProductImage({
  image,
  placeholderLabel,
  sizes,
  priority = false,
  className,
}: {
  image: ImageView;
  placeholderLabel: string;
  sizes: string;
  priority?: boolean;
  className?: string;
}) {
  const isSvg = image.src.endsWith(".svg");
  return (
    <div className={cn("relative aspect-square overflow-hidden bg-ivory-deep", className)}>
      <Image
        src={image.src}
        alt={image.isPlaceholder ? "" : image.alt}
        fill
        sizes={sizes}
        priority={priority}
        unoptimized={isSvg}
        className="object-cover"
      />
      {image.isPlaceholder ? (
        <span className="absolute inset-x-0 bottom-0 bg-navy/80 px-2 py-1 text-center text-[0.7rem] tracking-wide text-ivory">
          {placeholderLabel}
        </span>
      ) : null}
    </div>
  );
}
