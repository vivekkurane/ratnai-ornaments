import { getTranslations } from "next-intl/server";
import { z } from "zod";

const contextSchema = z.object({
  product: z
    .string()
    .regex(/^[A-Z0-9-]{2,32}$/)
    .optional()
    .catch(undefined),
  size: z.string().trim().max(60).optional().catch(undefined),
});

/** Shows which product the visitor came from (until the P3 enquiry form uses it). */
export async function EnquiryContext({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const raw = await searchParams;
  const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const { product, size } = contextSchema.parse({
    product: first(raw.product),
    size: first(raw.size),
  });
  if (!product) return null;
  const t = await getTranslations("Contact");
  return (
    <p className="rounded-sm border border-gold/60 bg-white p-4 text-sm text-navy" role="status">
      {t("productContext", { code: product })}
      {size ? ` · ${size}` : null}
    </p>
  );
}
