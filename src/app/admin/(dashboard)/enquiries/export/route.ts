import { connection, type NextRequest } from "next/server";
import { getExportRows, getStaffDirectory } from "@/features/admin/enquiries/queries";
import {
  ENQUIRY_STATUS_LABELS,
  ENQUIRY_TYPE_LABELS,
  parseInboxFilters,
  toCsv,
} from "@/features/admin/enquiries/schemas";
import { ENQUIRY_ROLES } from "@/features/admin/navigation";
import { requireAdmin } from "@/lib/auth/guards";

const dateTime = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Kolkata",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** CSV of the inbox with its current filters (max 5,000 rows, newest first). */
export async function GET(request: NextRequest) {
  // Per-request only: without this the build prerenders the anonymous redirect.
  await connection();
  const admin = await requireAdmin(ENQUIRY_ROLES);
  const filters = parseInboxFilters(Object.fromEntries(request.nextUrl.searchParams));
  const [{ rows, truncated }, staff] = await Promise.all([
    getExportRows(filters, admin.userId),
    getStaffDirectory(),
  ]);
  const names = new Map(staff.map((s) => [s.id, s.fullName]));

  const csv = toCsv(
    [
      "Reference",
      "Received (IST)",
      "Type",
      "Status",
      "Name",
      "Company",
      "Phone",
      "Email",
      "GSTIN",
      "City",
      "State",
      "Country",
      "Product code",
      "Quantity",
      "Preferred contact",
      "Language",
      "Assigned to",
      "Message",
      "Other details",
    ],
    rows.map((r) => [
      r.reference,
      dateTime.format(new Date(r.created_at)).replace(",", ""),
      ENQUIRY_TYPE_LABELS[r.type],
      ENQUIRY_STATUS_LABELS[r.status],
      r.name,
      r.company_name,
      r.phone,
      r.email,
      r.gst_number,
      r.city,
      r.state,
      r.country,
      r.products?.code ?? (r.details?.product_code as string | undefined) ?? "",
      r.quantity,
      r.preferred_contact,
      r.locale,
      r.assigned_to ? (names.get(r.assigned_to) ?? "") : "",
      r.message,
      Object.entries(r.details ?? {})
        .filter(([k]) => k !== "product_code")
        .map(([k, v]) => `${k}: ${String(v)}`)
        .join("; "),
    ]),
  );

  const stamp = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="enquiries-${stamp}.csv"`,
      "Cache-Control": "private, no-store",
      ...(truncated ? { "X-Export-Truncated": "true" } : {}),
    },
  });
}
