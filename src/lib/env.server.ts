import "server-only";
import { z } from "zod";

const serverSchema = z.object({
  SUPABASE_SECRET_KEY: z.string().min(20).optional(),
  TURNSTILE_SECRET_KEY: z.string().min(10).optional(),
  IP_HASH_SALT: z.string().min(32).optional(),
  RESEND_API_KEY: z.string().min(10).optional(),
  /** Verified sender for enquiry notifications, e.g. "Ratnai Website <enquiries@your-domain>". */
  RESEND_FROM_EMAIL: z.string().min(3).max(200).optional(),
});

const parsed = serverSchema.safeParse({
  SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY || undefined,
  TURNSTILE_SECRET_KEY: process.env.TURNSTILE_SECRET_KEY || undefined,
  IP_HASH_SALT: process.env.IP_HASH_SALT || undefined,
  RESEND_API_KEY: process.env.RESEND_API_KEY || undefined,
  RESEND_FROM_EMAIL: process.env.RESEND_FROM_EMAIL || undefined,
});

if (!parsed.success) {
  throw new Error(`Invalid server environment variables:\n${z.prettifyError(parsed.error)}`);
}

export const serverEnv = parsed.data;

export function requireServerSecret<K extends keyof typeof serverEnv>(key: K): string {
  const value = serverEnv[key];
  if (!value) throw new Error(`Missing required server environment variable: ${key}`);
  return value;
}
