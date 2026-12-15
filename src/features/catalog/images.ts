import { publicEnv } from "@/lib/env";

export const PLACEHOLDER_IMAGE = "/placeholders/product.svg";
export const PRODUCT_IMAGES_BUCKET = "product-images";

/**
 * Turns a stored image path into a URL. Paths under "placeholders/" are bundled
 * artwork in /public; everything else lives in the public Supabase bucket.
 */
export function resolveImageUrl(
  path: string | null | undefined,
  bucket = PRODUCT_IMAGES_BUCKET,
): string {
  if (!path) return PLACEHOLDER_IMAGE;
  if (path.startsWith("placeholders/")) return `/${path}`;
  const base = publicEnv.NEXT_PUBLIC_SUPABASE_URL;
  if (!base) return PLACEHOLDER_IMAGE;
  const encoded = path.split("/").map(encodeURIComponent).join("/");
  return `${base}/storage/v1/object/public/${bucket}/${encoded}`;
}
