import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";

export type RateLimitRule = { windowMs: number; max: number };

/** Public enquiry limits per visitor (by salted IP hash). */
export const ENQUIRY_LIMITS: RateLimitRule[] = [
  { windowMs: 10 * 60 * 1000, max: 5 },
  { windowMs: 24 * 60 * 60 * 1000, max: 20 },
];

/**
 * Records an attempt, then counts attempts in each window (the new one
 * included), so parallel requests cannot all slip under the limit.
 * Returns true when the request is allowed. Fails closed on database errors.
 */
export async function consumeRateLimit(
  db: SupabaseClient<Database>,
  bucket: string,
  ipHash: string,
  rules: RateLimitRule[] = ENQUIRY_LIMITS,
): Promise<boolean> {
  const { error: insertError } = await db
    .from("rate_limit_events")
    .insert({ bucket, ip_hash: ipHash });
  if (insertError) {
    console.error("[rate-limit] insert failed", insertError.message);
    return false;
  }

  const now = Date.now();
  for (const rule of rules) {
    const { count, error } = await db
      .from("rate_limit_events")
      .select("id", { count: "exact", head: true })
      .eq("bucket", bucket)
      .eq("ip_hash", ipHash)
      .gte("created_at", new Date(now - rule.windowMs).toISOString());
    if (error || count === null) {
      console.error("[rate-limit] count failed", error?.message);
      return false;
    }
    if (count > rule.max) return false;
  }

  // Occasionally prune events older than the longest window.
  if (Math.random() < 0.02) {
    const longest = Math.max(...rules.map((r) => r.windowMs));
    await db
      .from("rate_limit_events")
      .delete()
      .lt("created_at", new Date(now - longest * 2).toISOString());
  }
  return true;
}
