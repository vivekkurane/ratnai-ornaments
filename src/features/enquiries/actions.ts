"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { routing } from "@/i18n/routing";
import { isSupabaseConfigured } from "@/lib/env";
import { serverEnv } from "@/lib/env.server";
import { createPrivilegedClient } from "@/lib/supabase/admin";
import {
  enquirySchema,
  TYPES_WITH_ATTACHMENTS,
  type EnquiryData,
  type EnquiryErrorKey,
  type SubmitEnquiryResult,
} from "./schema";
import { checkAttachments } from "./server/attachments";
import { notifyStaff } from "./server/notify";
import { consumeRateLimit } from "./server/rate-limit";
import { clientIp, hashIp, trimmedUserAgent } from "./server/request-info";
import { verifyTurnstile } from "./server/turnstile";

const isProduction = process.env.NODE_ENV === "production";
const DEV_IP_SALT = "development-only-salt-not-for-production-use";

const TEXT_FIELDS = [
  "type",
  "name",
  "phone",
  "email",
  "preferredContact",
  "companyName",
  "gstNumber",
  "city",
  "state",
  "quantity",
  "productCode",
  "size",
  "productInterest",
  "brandName",
  "timeline",
  "message",
  "website",
] as const;

function readForm(formData: FormData) {
  const values: Record<string, unknown> = {};
  for (const key of TEXT_FIELDS) {
    const v = formData.get(key);
    // Cap raw length before any processing; schema limits are far lower.
    if (typeof v === "string") values[key] = v.slice(0, 5000);
  }
  values.consent = formData.get("consent") === "true";
  return values;
}

const localeSchema = z.enum(routing.locales).catch(routing.defaultLocale);

/**
 * Public enquiry submission. Order matters: cheap checks first, then bot
 * verification, then rate limiting, and only then any storage writes.
 * Data is inserted with the privileged client because the public (anon)
 * role has no access to enquiries at all.
 */
export async function submitEnquiry(formData: FormData): Promise<SubmitEnquiryResult> {
  const parsed = enquirySchema.safeParse(readForm(formData));
  if (!parsed.success) {
    const fieldErrors: Partial<Record<string, EnquiryErrorKey>> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "form");
      fieldErrors[key] ??= issue.message as EnquiryErrorKey;
    }
    return { status: "invalid", fieldErrors };
  }
  const data = parsed.data;
  const locale = localeSchema.parse(formData.get("locale"));

  // Honeypot filled in: pretend success, store nothing.
  if (data.website) return { status: "success", reference: null };

  const attachments = TYPES_WITH_ATTACHMENTS.includes(data.type)
    ? await checkAttachments(formData.getAll("attachments"))
    : [];
  if (attachments === null) return { status: "error", code: "attachmentInvalid" };

  const h = await headers();
  const ip = clientIp(h);

  // Bot check: required in production, optional in development.
  const turnstileSecret = serverEnv.TURNSTILE_SECRET_KEY;
  if (turnstileSecret) {
    const token = formData.get("cf-turnstile-response");
    const ok = await verifyTurnstile(turnstileSecret, typeof token === "string" ? token : null, ip);
    if (!ok) return { status: "error", code: "verificationFailed" };
  } else if (isProduction) {
    console.error("[enquiry] TURNSTILE_SECRET_KEY is not set; refusing public submissions");
    return { status: "error", code: "unavailable" };
  }

  if (!isSupabaseConfigured || !serverEnv.SUPABASE_SECRET_KEY) {
    if (isProduction) {
      console.error("[enquiry] Supabase is not configured; cannot store enquiries");
      return { status: "error", code: "unavailable" };
    }
    // Development without a database: validate the flow, store nothing.
    console.info("[enquiry] demo submission (not stored)", { type: data.type, locale });
    return { status: "success", reference: null, demo: true };
  }

  const salt = serverEnv.IP_HASH_SALT ?? (isProduction ? null : DEV_IP_SALT);
  if (!salt) {
    console.error("[enquiry] IP_HASH_SALT is not set; refusing public submissions");
    return { status: "error", code: "unavailable" };
  }
  const ipHash = hashIp(ip ?? "unknown", salt);

  const db = createPrivilegedClient();
  if (!(await consumeRateLimit(db, "enquiry", ipHash))) {
    return { status: "error", code: "rateLimited" };
  }

  try {
    const { productId, variantId } = await resolveProduct(db, data);
    const enquiryId = crypto.randomUUID();

    // Files go to the private bucket first; the rows reference them after.
    const uploaded: { path: string; a: (typeof attachments)[number] }[] = [];
    for (const a of attachments) {
      const path = `${enquiryId}/${crypto.randomUUID()}.${a.ext}`;
      const { error } = await db.storage
        .from("enquiry-attachments")
        .upload(path, a.bytes, { contentType: a.mime, upsert: false });
      if (error) {
        await removeFiles(
          db,
          uploaded.map((u) => u.path),
        );
        throw new Error(`attachment upload failed: ${error.message}`);
      }
      uploaded.push({ path, a });
    }

    const { data: row, error } = await db
      .from("enquiries")
      .insert({
        id: enquiryId,
        type: data.type,
        name: data.name,
        phone: data.phone ?? null,
        email: data.email ?? null,
        company_name: data.companyName ?? null,
        gst_number: data.gstNumber ?? null,
        city: data.city ?? null,
        state: data.state ?? null,
        message: data.message,
        product_id: productId,
        variant_id: variantId,
        quantity: data.quantity ?? null,
        details: detailsOf(data),
        preferred_contact: data.preferredContact ?? null,
        locale,
        consent: true,
        ip_hash: ipHash,
        user_agent: trimmedUserAgent(h),
      })
      .select("reference")
      .single();
    if (error || !row) {
      await removeFiles(
        db,
        uploaded.map((u) => u.path),
      );
      throw new Error(`insert failed: ${error?.message}`);
    }

    if (uploaded.length) {
      const { error: attachError } = await db.from("enquiry_attachments").insert(
        uploaded.map(({ path, a }) => ({
          enquiry_id: enquiryId,
          storage_path: path,
          mime_type: a.mime,
          size_bytes: a.size,
          original_name: a.originalName,
        })),
      );
      if (attachError) console.error("[enquiry] attachment rows failed", attachError.message);
    }

    await notifyStaff(db, row.reference, data, uploaded.length);
    return { status: "success", reference: row.reference };
  } catch (error) {
    console.error("[enquiry] submission failed", error);
    return { status: "error", code: "server" };
  }
}

type Db = ReturnType<typeof createPrivilegedClient>;

async function removeFiles(db: Db, paths: string[]) {
  if (paths.length) await db.storage.from("enquiry-attachments").remove(paths);
}

/** Links the enquiry to a published product (and size) when the code is known. */
async function resolveProduct(db: Db, data: EnquiryData) {
  if (!data.productCode) return { productId: null, variantId: null };
  const { data: product } = await db
    .from("products")
    .select("id")
    .eq("code", data.productCode)
    .eq("status", "published")
    .maybeSingle();
  if (!product) return { productId: null, variantId: null };
  if (!data.size) return { productId: product.id, variantId: null };
  const { data: variant } = await db
    .from("product_variants")
    .select("id")
    .eq("product_id", product.id)
    .eq("size_label", data.size)
    .eq("is_active", true)
    .limit(1)
    .maybeSingle();
  return { productId: product.id, variantId: variant?.id ?? null };
}

/** Type-specific answers that have no dedicated column. */
function detailsOf(data: EnquiryData) {
  const details: Record<string, string> = {};
  if (data.productCode) details.product_code = data.productCode;
  if (data.size) details.size = data.size;
  if (data.productInterest) details.product_interest = data.productInterest;
  if (data.brandName) details.brand_name = data.brandName;
  if (data.timeline) details.timeline = data.timeline;
  return details;
}
