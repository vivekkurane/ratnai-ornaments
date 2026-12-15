import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { publicEnv } from "@/lib/env";
import { serverEnv } from "@/lib/env.server";
import type { Database } from "@/types/database.types";
import type { EnquiryData } from "../schema";

const TYPE_LABELS: Record<EnquiryData["type"], string> = {
  general: "General",
  product: "Product",
  wholesale: "Wholesale",
  bulk_manufacturing: "Bulk manufacturing",
  private_label: "Private label",
  custom_design: "Custom design",
};

const escapeHtml = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!,
  );

/** Builds the plain-text and HTML bodies of the staff notification. */
export function buildNotification(
  reference: string,
  data: EnquiryData,
  attachmentCount: number,
): { subject: string; text: string; html: string } {
  const rows: [string, string | number | undefined][] = [
    ["Reference", reference],
    ["Type", TYPE_LABELS[data.type]],
    ["Name", data.name],
    ["Phone", data.phone],
    ["Email", data.email],
    ["Prefers", data.preferredContact],
    ["Company", data.companyName],
    ["GSTIN", data.gstNumber],
    ["City", data.city],
    ["State", data.state],
    ["Product code", data.productCode],
    ["Size", data.size],
    ["Quantity", data.quantity],
    ["Products of interest", data.productInterest],
    ["Brand name", data.brandName],
    ["Timeline", data.timeline],
    ["Attachments", attachmentCount ? `${attachmentCount} file(s) — view in admin` : undefined],
  ];
  const filled = rows.filter((r): r is [string, string | number] => r[1] !== undefined);
  const adminUrl = `${publicEnv.NEXT_PUBLIC_SITE_URL}/admin`;

  const subject = `New ${TYPE_LABELS[data.type].toLowerCase()} enquiry ${reference} — ${data.name}`;
  const text = [
    ...filled.map(([k, v]) => `${k}: ${v}`),
    "",
    "Message:",
    data.message,
    "",
    `Open the admin: ${adminUrl}`,
  ].join("\n");
  const html = `<table cellpadding="4" style="font-family:Arial,sans-serif;font-size:14px">${filled
    .map(
      ([k, v]) =>
        `<tr><td style="color:#555;vertical-align:top">${escapeHtml(k)}</td><td><b>${escapeHtml(String(v))}</b></td></tr>`,
    )
    .join(
      "",
    )}</table><p style="font-family:Arial,sans-serif;font-size:14px;white-space:pre-wrap">${escapeHtml(
    data.message,
  )}</p><p style="font-family:Arial,sans-serif;font-size:13px"><a href="${escapeHtml(adminUrl)}">Open the admin</a></p>`;
  return { subject, text, html };
}

/**
 * Emails the configured staff addresses. Best effort: the enquiry is already
 * saved, so a failure here is logged and never shown to the visitor.
 * Skipped when Resend or recipients are not configured.
 */
export async function notifyStaff(
  db: SupabaseClient<Database>,
  reference: string,
  data: EnquiryData,
  attachmentCount: number,
): Promise<void> {
  const apiKey = serverEnv.RESEND_API_KEY;
  const from = serverEnv.RESEND_FROM_EMAIL;
  if (!apiKey || !from) return;

  const { data: settings, error } = await db
    .from("business_settings")
    .select("enquiry_notification_emails")
    .eq("id", 1)
    .maybeSingle();
  const to = (settings?.enquiry_notification_emails ?? []).filter(Boolean).slice(0, 10);
  if (error || to.length === 0) return;

  const { subject, text, html } = buildNotification(reference, data, attachmentCount);
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from,
        to,
        subject,
        text,
        html,
        ...(data.email ? { reply_to: data.email } : {}),
      }),
      signal: AbortSignal.timeout(8000),
      cache: "no-store",
    });
    if (!res.ok) console.error("[enquiry] notification email failed", res.status);
  } catch (err) {
    console.error("[enquiry] notification email failed", err);
  }
}
