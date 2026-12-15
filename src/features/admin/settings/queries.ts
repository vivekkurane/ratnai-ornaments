import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { AdminRole } from "@/types/database.types";
import type { SocialNetwork } from "./schemas";

/** Back-office reads for business settings and staff (RLS applies). */

export type AdminBusinessSettings = {
  businessName: string;
  addressLine1: string | null;
  addressLine2: string | null;
  villageCity: string | null;
  taluka: string | null;
  district: string | null;
  state: string | null;
  postalCode: string | null;
  phonePrimary: string | null;
  phoneSecondary: string | null;
  whatsappNumber: string | null;
  emailGeneral: string | null;
  emailWholesale: string | null;
  gstin: string | null;
  businessHours: Partial<Record<"en" | "mr" | "hi", string>>;
  mapUrl: string | null;
  social: Partial<Record<SocialNetwork, string>>;
  yearsOfExperience: number | null;
  notificationEmails: string[];
  updatedAt: string;
};

const asStringMap = (v: unknown): Record<string, string> => {
  const out: Record<string, string> = {};
  if (v && typeof v === "object" && !Array.isArray(v)) {
    for (const [k, s] of Object.entries(v)) if (typeof s === "string") out[k] = s;
  }
  return out;
};

export async function getBusinessSettings(): Promise<AdminBusinessSettings> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("business_settings").select("*").eq("id", 1).single();
  if (error) throw error;
  return {
    businessName: data.business_name,
    addressLine1: data.address_line1,
    addressLine2: data.address_line2,
    villageCity: data.village_city,
    taluka: data.taluka,
    district: data.district,
    state: data.state,
    postalCode: data.postal_code,
    phonePrimary: data.phone_primary,
    phoneSecondary: data.phone_secondary,
    whatsappNumber: data.whatsapp_number,
    emailGeneral: data.email_general,
    emailWholesale: data.email_wholesale,
    gstin: data.gstin,
    businessHours: asStringMap(data.business_hours),
    mapUrl: data.map_url,
    social: asStringMap(data.social_links),
    yearsOfExperience: data.years_of_experience,
    notificationEmails: data.enquiry_notification_emails ?? [],
    updatedAt: data.updated_at,
  };
}

export type AdminUserRow = {
  id: string;
  fullName: string;
  role: AdminRole;
  isActive: boolean;
  email: string | null;
  invitePending: boolean;
  lastSignInAt: string | null;
  createdAt: string;
};

export async function getAdminUsers(): Promise<AdminUserRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_users_overview");
  if (error) throw error;
  return (data ?? []).map((u) => ({
    id: u.id,
    fullName: u.full_name,
    role: u.role,
    isActive: u.is_active,
    email: u.email,
    invitePending: u.invited_pending,
    lastSignInAt: u.last_sign_in_at,
    createdAt: u.created_at,
  }));
}
