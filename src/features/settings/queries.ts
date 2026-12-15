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
  /** Address lines, empty when no address has been entered. */
  address: string[];
  /** Opening hours per language code. */
  hours: Record<string, string>;
  social: { network: string; url: string }[];
  gstin: string | null;
};

const SOCIAL_ORDER = ["instagram", "facebook", "youtube", "linkedin"];

function stringMap(v: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (v && typeof v === "object" && !Array.isArray(v)) {
    for (const [k, s] of Object.entries(v)) if (typeof s === "string" && s) out[k] = s;
  }
  return out;
}

/** Postal-style lines: street, village/city, taluka and district, state and PIN. */
export function formatAddress(a: {
  address_line1: string | null;
  address_line2: string | null;
  village_city: string | null;
  taluka: string | null;
  district: string | null;
  state: string | null;
  postal_code: string | null;
}): string[] {
  return [
    a.address_line1,
    a.address_line2,
    [a.village_city, a.taluka ? `Tal. ${a.taluka}` : null].filter(Boolean).join(", "),
    a.district ? `Dist. ${a.district}` : null,
    [a.state, a.postal_code].filter(Boolean).join(" – "),
  ].filter((l): l is string => Boolean(l));
}

const EMPTY_SETTINGS: PublicBusinessSettings = {
  businessName: "Ratnai Ornaments",
  phonePrimary: null,
  phoneSecondary: null,
  whatsappNumber: null,
  emailGeneral: null,
  emailWholesale: null,
  mapUrl: null,
  yearsOfExperience: null,
  address: [],
  hours: {},
  social: [],
  gstin: null,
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
      "business_name, phone_primary, phone_secondary, whatsapp_number, email_general, email_wholesale, map_url, years_of_experience, address_line1, address_line2, village_city, taluka, district, state, postal_code, business_hours, social_links, gstin",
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
    address: formatAddress(data),
    hours: stringMap(data.business_hours),
    social: Object.entries(stringMap(data.social_links))
      .filter(([network, url]) => SOCIAL_ORDER.includes(network) && url.startsWith("https://"))
      .sort(([a], [b]) => SOCIAL_ORDER.indexOf(a) - SOCIAL_ORDER.indexOf(b))
      .map(([network, url]) => ({ network, url })),
    gstin: data.gstin,
  };
}
