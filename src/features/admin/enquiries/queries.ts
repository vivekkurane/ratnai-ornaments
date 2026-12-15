import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { AdminRole, EnquiryStatus, EnquiryType, LocaleCode } from "@/types/database.types";
import { ENQUIRY_TYPES, OPEN_STATUSES, PAGE_SIZE, type InboxFilters } from "./schemas";

/** Supabase returns at most this many rows per request (`max_rows`). */
const API_MAX_ROWS = 1000;

/** Back-office enquiry reads (signed-in admin's session; RLS applies). */

export const ENQUIRY_ATTACHMENTS_BUCKET = "enquiry-attachments";

export type StaffMember = { id: string; fullName: string; role: AdminRole; isActive: boolean };

/** Every admin's name and role, for assignment and note authors. */
export async function getStaffDirectory(): Promise<StaffMember[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_user_directory");
  if (error) throw error;
  return (data ?? []).map((s) => ({
    id: s.id,
    fullName: s.full_name,
    role: s.role,
    isActive: s.is_active,
  }));
}

export type InboxRow = {
  id: string;
  reference: string;
  type: EnquiryType;
  status: EnquiryStatus;
  name: string;
  companyName: string | null;
  phone: string | null;
  email: string | null;
  city: string | null;
  assignedTo: string | null;
  createdAt: string;
  messagePreview: string;
};

const LIST_COLUMNS =
  "id, reference, type, status, name, company_name, phone, email, city, assigned_to, created_at, message";

type ListRow = {
  id: string;
  reference: string;
  type: EnquiryType;
  status: EnquiryStatus;
  name: string;
  company_name: string | null;
  phone: string | null;
  email: string | null;
  city: string | null;
  assigned_to: string | null;
  created_at: string;
  message: string;
};

/**
 * Applies the inbox filters to a query. `term` has already been reduced to
 * safe characters by `searchTerm`, so it can sit inside the `or` filter.
 */
function applyFilters<
  Q extends {
    eq(column: string, value: unknown): Q;
    in(column: string, values: unknown[]): Q;
    is(column: string, value: null): Q;
    or(filters: string): Q;
  },
>(query: Q, filters: Omit<InboxFilters, "page">, me: string): Q {
  let q = query;
  if (filters.type) q = q.eq("type", filters.type);
  if (filters.status === "open") q = q.in("status", OPEN_STATUSES);
  else if (filters.status !== "all") q = q.eq("status", filters.status);
  if (filters.assigned === "me") q = q.eq("assigned_to", me);
  if (filters.assigned === "unassigned") q = q.is("assigned_to", null);
  if (filters.q) {
    // Quoted, because emails contain ".", which PostgREST treats as reserved.
    const t = `"*${filters.q}*"`;
    q = q.or(
      ["reference", "name", "email", "phone", "company_name", "city"]
        .map((c) => `${c}.ilike.${t}`)
        .join(","),
    );
  }
  return q;
}

export async function getInbox(
  filters: InboxFilters,
  me: string,
): Promise<{ rows: InboxRow[]; total: number; openByType: Record<EnquiryType | "all", number> }> {
  const supabase = await createClient();
  const from = (filters.page - 1) * PAGE_SIZE;

  // Counts come from count-only queries: a row fetch would stop at API_MAX_ROWS.
  const [list, ...open] = await Promise.all([
    applyFilters(supabase.from("enquiries").select(LIST_COLUMNS, { count: "exact" }), filters, me)
      .order("created_at", { ascending: false })
      .range(from, from + PAGE_SIZE - 1)
      .overrideTypes<ListRow[], { merge: false }>(),
    ...ENQUIRY_TYPES.map((type) =>
      supabase
        .from("enquiries")
        .select("id", { count: "exact", head: true })
        .eq("type", type)
        .in("status", OPEN_STATUSES),
    ),
  ]);
  if (list.error) throw list.error;

  const openByType = { all: 0 } as Record<EnquiryType | "all", number>;
  ENQUIRY_TYPES.forEach((type, i) => {
    const { count, error } = open[i];
    if (error) throw error;
    openByType[type] = count ?? 0;
    openByType.all += count ?? 0;
  });

  return {
    total: list.count ?? 0,
    openByType,
    rows: (list.data ?? []).map((r) => ({
      id: r.id,
      reference: r.reference,
      type: r.type,
      status: r.status,
      name: r.name,
      companyName: r.company_name,
      phone: r.phone,
      email: r.email,
      city: r.city,
      assignedTo: r.assigned_to,
      createdAt: r.created_at,
      messagePreview: r.message.length > 140 ? `${r.message.slice(0, 140)}…` : r.message,
    })),
  };
}

export type EnquiryDetail = {
  id: string;
  reference: string;
  type: EnquiryType;
  status: EnquiryStatus;
  name: string;
  phone: string | null;
  email: string | null;
  companyName: string | null;
  gstNumber: string | null;
  city: string | null;
  state: string | null;
  country: string;
  message: string;
  quantity: number | null;
  details: Record<string, string>;
  preferredContact: "whatsapp" | "phone" | "email" | null;
  locale: LocaleCode;
  assignedTo: string | null;
  createdAt: string;
  updatedAt: string;
  product: { id: string; code: string; slug: string; name: string } | null;
  variant: { sku: string; label: string | null } | null;
  notes: { id: string; authorId: string | null; body: string; createdAt: string }[];
  attachments: {
    id: string;
    name: string;
    mimeType: string;
    sizeBytes: number;
    url: string | null;
  }[];
  history: { at: string; actorId: string | null; changes: string[] }[];
};

export async function getEnquiry(id: string): Promise<EnquiryDetail | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await createClient();
  const { data: e, error } = await supabase
    .from("enquiries")
    .select(
      `id, reference, type, status, name, phone, email, company_name, gst_number, city, state,
       country, message, quantity, details, preferred_contact, locale, assigned_to, created_at,
       updated_at,
       products(id, code, slug, product_translations(locale, name)),
       product_variants(sku, size_label, variant_label),
       enquiry_notes(id, author_id, body, created_at),
       enquiry_attachments(id, storage_path, mime_type, size_bytes, original_name)`,
    )
    .eq("id", id)
    .maybeSingle()
    .overrideTypes<
      {
        id: string;
        reference: string;
        type: EnquiryType;
        status: EnquiryStatus;
        name: string;
        phone: string | null;
        email: string | null;
        company_name: string | null;
        gst_number: string | null;
        city: string | null;
        state: string | null;
        country: string;
        message: string;
        quantity: number | null;
        details: Record<string, unknown> | null;
        preferred_contact: "whatsapp" | "phone" | "email" | null;
        locale: LocaleCode;
        assigned_to: string | null;
        created_at: string;
        updated_at: string;
        products: {
          id: string;
          code: string;
          slug: string;
          product_translations: { locale: LocaleCode; name: string }[];
        } | null;
        product_variants: {
          sku: string;
          size_label: string | null;
          variant_label: string | null;
        } | null;
        enquiry_notes: { id: string; author_id: string | null; body: string; created_at: string }[];
        enquiry_attachments: {
          id: string;
          storage_path: string;
          mime_type: string;
          size_bytes: number;
          original_name: string | null;
        }[];
      },
      { merge: false }
    >();
  if (error) throw error;
  if (!e) return null;

  // Private bucket: short-lived links, created only for staff who can read it.
  const attachments = await Promise.all(
    e.enquiry_attachments.map(async (a) => {
      const { data } = await supabase.storage
        .from(ENQUIRY_ATTACHMENTS_BUCKET)
        .createSignedUrl(a.storage_path, 300);
      return {
        id: a.id,
        name: a.original_name ?? a.storage_path.split("/").pop() ?? "attachment",
        mimeType: a.mime_type,
        sizeBytes: a.size_bytes,
        url: data?.signedUrl ?? null,
      };
    }),
  );

  // Workflow history is in the audit log, which only owners/admins can read;
  // other roles simply get an empty list.
  const { data: audit } = await supabase
    .from("audit_log")
    .select("actor_id, created_at, old_data, new_data")
    .eq("table_name", "enquiries")
    .eq("record_id", id)
    .eq("action", "UPDATE")
    .order("created_at", { ascending: false })
    .limit(50);
  const history = (audit ?? [])
    .map((h) => {
      const before = (h.old_data ?? {}) as Record<string, unknown>;
      const after = (h.new_data ?? {}) as Record<string, unknown>;
      const changes: string[] = [];
      if (before.status !== after.status) changes.push(`status:${before.status}→${after.status}`);
      if (before.assigned_to !== after.assigned_to) {
        changes.push(`assigned:${before.assigned_to ?? ""}→${after.assigned_to ?? ""}`);
      }
      return { at: h.created_at, actorId: h.actor_id, changes };
    })
    .filter((h) => h.changes.length);

  const details: Record<string, string> = {};
  for (const [k, v] of Object.entries(e.details ?? {})) {
    if (typeof v === "string" || typeof v === "number") details[k] = String(v);
  }
  const names = e.products?.product_translations ?? [];

  return {
    id: e.id,
    reference: e.reference,
    type: e.type,
    status: e.status,
    name: e.name,
    phone: e.phone,
    email: e.email,
    companyName: e.company_name,
    gstNumber: e.gst_number,
    city: e.city,
    state: e.state,
    country: e.country,
    message: e.message,
    quantity: e.quantity,
    details,
    preferredContact: e.preferred_contact,
    locale: e.locale,
    assignedTo: e.assigned_to,
    createdAt: e.created_at,
    updatedAt: e.updated_at,
    product: e.products
      ? {
          id: e.products.id,
          code: e.products.code,
          slug: e.products.slug,
          name: names.find((n) => n.locale === "en")?.name ?? names[0]?.name ?? e.products.code,
        }
      : null,
    variant: e.product_variants
      ? {
          sku: e.product_variants.sku,
          label:
            [e.product_variants.size_label, e.product_variants.variant_label]
              .filter(Boolean)
              .join(" · ") || null,
        }
      : null,
    notes: e.enquiry_notes
      .map((n) => ({ id: n.id, authorId: n.author_id, body: n.body, createdAt: n.created_at }))
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    attachments,
    history,
  };
}

export type ExportRow = ListRow & {
  gst_number: string | null;
  state: string | null;
  country: string;
  quantity: number | null;
  details: Record<string, unknown> | null;
  preferred_contact: string | null;
  locale: string;
  products: { code: string } | null;
};

export const EXPORT_LIMIT = 5000;

/** Rows for the CSV export, newest first, same filters as the inbox (no paging). */
export async function getExportRows(
  filters: Omit<InboxFilters, "page">,
  me: string,
): Promise<{ rows: ExportRow[]; truncated: boolean }> {
  const supabase = await createClient();
  // Fetched in pages, because each request returns at most API_MAX_ROWS.
  const rows: ExportRow[] = [];
  while (rows.length <= EXPORT_LIMIT) {
    const from = rows.length;
    const to = Math.min(from + API_MAX_ROWS, EXPORT_LIMIT + 1) - 1;
    const { data, error } = await applyFilters(
      supabase
        .from("enquiries")
        .select(
          `${LIST_COLUMNS}, gst_number, state, country, quantity, details, preferred_contact, locale, products(code)`,
        ),
      filters,
      me,
    )
      .order("created_at", { ascending: false })
      .order("id")
      .range(from, to)
      .overrideTypes<ExportRow[], { merge: false }>();
    if (error) throw error;
    rows.push(...(data ?? []));
    if (!data || data.length < to - from + 1) break;
  }
  return { rows: rows.slice(0, EXPORT_LIMIT), truncated: rows.length > EXPORT_LIMIT };
}
