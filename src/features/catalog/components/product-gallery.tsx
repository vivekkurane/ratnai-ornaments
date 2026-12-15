"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import type { ImageView } from "../types";
import { ProductImage } from "./product-image";

export function ProductGallery({
  images,
  placeholderLabel,
  thumbnailLabel,
}: {
  images: ImageView[];
  placeholderLabel: string;
  /** e.g. "Show image {n}" — {n} is replaced client-side. */
  thumbnailLabel: string;
}) {
  const [active, setActive] = useState(0);
  const current = images[active] ?? images[0];

  return (
    <div className="space-y-3">
      <ProductImage
        image={current}
        placeholderLabel={placeholderLabel}
        sizes="(min-width: 1024px) 50vw, 100vw"
        priority
        className="rounded-sm border border-border"
      />
      {images.length > 1 ? (
        <ul className="grid grid-cols-5 gap-2">
          {images.map((img, i) => (
            <li key={`${img.src}-${i}`}>
              <button
                type="button"
                onClick={() => setActive(i)}
                aria-label={thumbnailLabel.replace("{n}", String(i + 1))}
                aria-pressed={i === active}
                className={cn(
                  "block w-full overflow-hidden rounded-sm border-2 transition-colors",
                  i === active ? "border-gold" : "border-transparent hover:border-gold/50",
                )}
              >
                <ProductImage image={img} placeholderLabel="" sizes="10vw" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
