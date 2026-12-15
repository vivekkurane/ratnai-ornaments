import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { CATALOG_TAG } from "@/features/catalog/queries";
import { isSupabaseConfigured } from "@/lib/env";
import { createPublicClient } from "@/lib/supabase/public";
import { secondsUntilIndiaMidnight } from "./calculate";
import { priceProduct, type ProductPricing, type PublicPriceInputs } from "./inputs";

export const PRICING_TAG = "pricing";

/**
 * Public price inputs, cached briefly: rates change daily and "today" moves at
 * midnight India time (the entry expires then). Admin changes revalidate the tags immediately.
 */
async function getPublicPriceInputs(): Promise<PublicPriceInputs> {
  "use cache";
  cacheTag(PRICING_TAG, CATALOG_TAG);
  // "today" (for the rate staleness check) is computed with the data, so the
  // entry must not outlive the day in India.
  const expire = Math.min(3600, Math.max(secondsUntilIndiaMidnight(), 61));
  cacheLife({ stale: 60, revalidate: Math.min(300, expire - 1), expire });

  if (!isSupabaseConfigured) return { enabled: false };
  const { data, error } = await createPublicClient().rpc("public_price_inputs");
  if (error || !data) {
    if (error) console.error("[pricing] Failed to load price inputs", error.message);
    return { enabled: false };
  }
  return data as unknown as PublicPriceInputs;
}

/** Calculated price for a product page, or null to show "Request latest price". */
export async function getProductPricing(productId: string): Promise<ProductPricing | null> {
  return priceProduct(await getPublicPriceInputs(), productId);
}
