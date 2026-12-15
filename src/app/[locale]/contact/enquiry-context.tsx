import { z } from "zod";
import { EnquiryForm } from "@/features/enquiries/components/enquiry-form";
import { ENQUIRY_TYPES, type EnquiryType } from "@/features/enquiries/schema";
import { publicEnv } from "@/lib/env";

const contextSchema = z.object({
  product: z
    .string()
    .regex(/^[A-Z0-9-]{2,32}$/)
    .optional()
    .catch(undefined),
  size: z.string().trim().max(60).optional().catch(undefined),
  type: z.enum(ENQUIRY_TYPES).optional().catch(undefined),
});

const FORM_TYPES = ENQUIRY_TYPES.filter((t) => t !== "product");

/**
 * Reads `?product=&size=` (from a product page) and `?type=` (from the
 * Wholesale / Custom pages) and opens the enquiry form pre-set accordingly.
 */
export async function EnquirySection({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const raw = await searchParams;
  const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const { product, size, type } = contextSchema.parse({
    product: first(raw.product),
    size: first(raw.size),
    type: first(raw.type),
  });

  const types: readonly EnquiryType[] = product ? ["product", ...FORM_TYPES] : FORM_TYPES;
  const initialType: EnquiryType = product
    ? "product"
    : type && type !== "product"
      ? type
      : "general";

  return (
    <EnquiryForm
      // Remount when the context changes so defaults are applied again.
      key={`${product ?? ""}|${size ?? ""}|${initialType}`}
      types={types}
      initialType={initialType}
      product={product ? { code: product, size } : undefined}
      turnstileSiteKey={publicEnv.NEXT_PUBLIC_TURNSTILE_SITE_KEY}
    />
  );
}
