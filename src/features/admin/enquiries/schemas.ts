import { z } from "zod";
import type { EnquiryStatus, EnquiryType } from "@/types/database.types";

/** Back-office enquiry inbox: labels, filters, workflow validation and CSV. */

export const ENQUIRY_TYPES = [
  "general",
  "product",
  "wholesale",
  "bulk_manufacturing",
  "private_label",
  "custom_design",
] as const satisfies readonly EnquiryType[];

export const ENQUIRY_TYPE_LABELS: Record<EnquiryType, string> = {
  general: "General",
  product: "Product",
  wholesale: "Wholesale",
  bulk_manufacturing: "Bulk manufacturing",
  private_label: "Private label",
  custom_design: "Custom design",
};

export const ENQUIRY_STATUSES = [
  "new",
  "in_progress",
  "quoted",
  "won",
  "lost",
  "closed",
  "spam",
] as const satisfies readonly EnquiryStatus[];

export const ENQUIRY_STATUS_LABELS: Record<EnquiryStatus, string> = {
  new: "New",
  in_progress: "In progress",
  quoted: "Quoted",
  won: "Won",
  lost: "Lost",
  closed: "Closed",
  spam: "Spam",
};

/** Statuses that still need someone's attention. */
export const OPEN_STATUSES: EnquiryStatus[] = ["new", "in_progress", "quoted"];

export const STATUS_VIEWS = ["open", "all", ...ENQUIRY_STATUSES] as const;
export type StatusView = (typeof STATUS_VIEWS)[number];

export const PAGE_SIZE = 50;

const first = (v: unknown) => (Array.isArray(v) ? v[0] : v);

export type InboxFilters = {
  type: EnquiryType | null;
  status: StatusView;
  q: string;
  assigned: "me" | "unassigned" | null;
  page: number;
};

/** Reads list filters from search params; anything unexpected falls back to a default. */
export function parseInboxFilters(sp: Record<string, string | string[] | undefined>): InboxFilters {
  const type = first(sp.type);
  const status = first(sp.status);
  const assigned = first(sp.assigned);
  const page = Number(first(sp.page));
  return {
    type: (ENQUIRY_TYPES as readonly string[]).includes(type ?? "") ? (type as EnquiryType) : null,
    status: (STATUS_VIEWS as readonly string[]).includes(status ?? "")
      ? (status as StatusView)
      : "open",
    q: searchTerm(first(sp.q) ?? ""),
    assigned: assigned === "me" || assigned === "unassigned" ? assigned : null,
    page: Number.isInteger(page) && page > 1 && page <= 10_000 ? page : 1,
  };
}

/**
 * Search text safe to place inside a PostgREST `or=(…ilike…)` filter: only
 * letters, digits, spaces and a few contact characters survive.
 */
export function searchTerm(raw: string): string {
  return raw
    .normalize("NFC")
    .replace(/[^\p{L}\p{M}\p{N} @.+\-_]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
}

/** Builds a query string for inbox links, dropping defaults. */
export function inboxHref(filters: Partial<InboxFilters>, base = "/admin/enquiries"): string {
  const p = new URLSearchParams();
  if (filters.type) p.set("type", filters.type);
  if (filters.status && filters.status !== "open") p.set("status", filters.status);
  if (filters.q) p.set("q", filters.q);
  if (filters.assigned) p.set("assigned", filters.assigned);
  if (filters.page && filters.page > 1) p.set("page", String(filters.page));
  const s = p.toString();
  return s ? `${base}?${s}` : base;
}

// ---------------------------------------------------------------------------
// Workflow
// ---------------------------------------------------------------------------

export const workflowSchema = z.object({
  id: z.uuid(),
  status: z.enum(ENQUIRY_STATUSES, { error: "Choose a status" }),
  assigned_to: z
    .string()
    .optional()
    .transform((v) => v || null)
    .pipe(z.uuid({ error: "Choose a team member" }).nullable()),
});

export const noteSchema = z.object({
  enquiry_id: z.uuid(),
  body: z
    .string({ error: "Write a note" })
    .transform((v) => v.replace(/\r\n?/g, "\n").trim())
    .pipe(z.string().min(1, "Write a note").max(4000, "Use at most 4,000 characters")),
});

// ---------------------------------------------------------------------------
// CSV
// ---------------------------------------------------------------------------

/**
 * One CSV cell. Values a spreadsheet would treat as a formula (= + - @, tab,
 * carriage return) are prefixed with an apostrophe so they display as text.
 */
export function csvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  let s = typeof value === "string" ? value : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** CSV text with a UTF-8 byte-order mark, so Excel shows Marathi/Hindi correctly. */
export function toCsv(header: string[], rows: unknown[][]): string {
  const lines = [header, ...rows].map((r) => r.map(csvCell).join(","));
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}
