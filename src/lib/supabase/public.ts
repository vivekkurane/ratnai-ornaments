import "server-only";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { requireSupabasePublicEnv } from "@/lib/env";
import type { Database } from "@/types/database.types";

/**
 * Cookie-less anonymous client for public, cacheable reads (inside "use cache"
 * functions). Always runs as the `anon` role, so only published/active rows and
 * public columns are visible.
 */
export function createPublicClient() {
  const { url, publishableKey } = requireSupabasePublicEnv();
  return createSupabaseClient<Database>(url, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
