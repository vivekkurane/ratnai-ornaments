import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { isSupabaseConfigured } from "@/lib/env";
import { createPublicClient } from "@/lib/supabase/public";

export const BUSINESS_SETTINGS_TAG = "business-settings";

export type PublicBusinessSettings = {
  businessName: string;
  phonePrimary: string | null;
  phoneSecondary: string | null;
  whatsappNumber: string | null;
  emailGeneral: string | null;
  emailWholesale: string | null;
  mapUrl: string | null;
  yearsOfExperience: number | null;
};

const EMPTY_SETTINGS: PublicBusinessSettings = {
  businessName: "Ratnai Ornaments",
  phonePrimary: null,
  phoneSecondary: null,
  whatsappNumber: null,
  emailGeneral: null,
  emailWholesale: null,
  mapUrl: null,
  yearsOfExperience: null,
};

/**
 * Public business settings. Contact details are null until configured in Admin;
 * the UI hides any channel that is not set — nothing is invented.
 */
export async function getPublicBusinessSettings(): Promise<PublicBusinessSettings> {
  "use cache";
  cacheLife("hours");
  cacheTag(BUSINESS_SETTINGS_TAG);

  if (!isSupabaseConfigured) return EMPTY_SETTINGS;

  const { data, error } = await createPublicClient()
    .from("public_business_settings")
    .select(
      "business_name, phone_primary, phone_secondary, whatsapp_number, email_general, email_wholesale, map_url, years_of_experience",
    )
    .maybeSingle();

  if (error || !data) {
    if (error) console.error("[settings] Failed to load business settings", error.message);
    return EMPTY_SETTINGS;
  }

  return {
    businessName: data.business_name,
    phonePrimary: data.phone_primary,
    phoneSecondary: data.phone_secondary,
    whatsappNumber: data.whatsapp_number,
    emailGeneral: data.email_general,
    emailWholesale: data.email_wholesale,
    mapUrl: data.map_url,
    yearsOfExperience: data.years_of_experience,
  };
}
