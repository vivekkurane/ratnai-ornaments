import "server-only";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { requireSupabasePublicEnv } from "@/lib/env";
import { requireServerSecret } from "@/lib/env.server";
import type { Database } from "@/types/database.types";

/**
 * PRIVILEGED client — bypasses Row Level Security.
 * Use ONLY for: inserting validated public enquiries (P3) and admin invites.
 * Never import from client components or return its results unfiltered.
 */
export function createPrivilegedClient() {
  const { url } = requireSupabasePublicEnv();
  return createSupabaseClient<Database>(url, requireServerSecret("SUPABASE_SECRET_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
