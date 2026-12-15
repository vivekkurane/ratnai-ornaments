import "server-only";
import { createHmac } from "node:crypto";

/**
 * The visitor's IP as reported by the hosting proxy. Only used transiently for
 * bot verification and to derive a salted hash for rate limiting; raw IPs are
 * never stored.
 */
export function clientIp(h: Headers): string | null {
  const forwarded = h.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = forwarded || h.get("x-real-ip")?.trim();
  return ip && ip.length <= 64 ? ip : null;
}

/** Keyed hash of an IP so rate limits work without keeping personal data. */
export function hashIp(ip: string, salt: string): string {
  return createHmac("sha256", salt).update(ip).digest("hex");
}

export function trimmedUserAgent(h: Headers): string | null {
  const ua = h.get("user-agent");
  return ua ? ua.slice(0, 400) : null;
}
