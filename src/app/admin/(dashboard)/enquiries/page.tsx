import { Download, Search } from "lucide-react";
import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { Suspense } from "react";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { inputClass, PageHeading } from "@/features/admin/components/form-kit";
import { StatusBadge } from "@/features/admin/components/status-badge";
import { getInbox, getStaffDirectory } from "@/features/admin/enquiries/queries";
import {
  ENQUIRY_STATUS_LABELS,
  ENQUIRY_STATUSES,
  ENQUIRY_TYPE_LABELS,
  ENQUIRY_TYPES,
  inboxHref,
  PAGE_SIZE,
  parseInboxFilters,
  type InboxFilters,
} from "@/features/admin/enquiries/schemas";
import { ENQUIRY_ROLES } from "@/features/admin/navigation";
import { requireAdmin } from "@/lib/auth/guards";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Enquiries" };

const dateTime = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Kolkata",
});

function Chip({ href, active, children }: { href: string; active: boolean; children: string }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "rounded-full border px-3 py-1 text-sm whitespace-nowrap",
        active ? "border-navy bg-navy text-ivory" : "bg-white hover:border-navy",
      )}
    >
      {children}
    </Link>
  );
}

async function Inbox({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const admin = await requireAdmin(ENQUIRY_ROLES);
  const filters = parseInboxFilters(await searchParams);
  const [{ rows, total, openByType }, staff] = await Promise.all([
    getInbox(filters, admin.userId),
    getStaffDirectory(),
  ]);
  const names = new Map(staff.map((s) => [s.id, s.fullName]));
  const at = (patch: Partial<InboxFilters>) => inboxHref({ ...filters, page: 1, ...patch });
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="space-y-5">
      <nav aria-label="Enquiry type" className="-mx-1 overflow-x-auto">
        <div className="flex gap-1 border-b px-1">
          {[null, ...ENQUIRY_TYPES].map((t) => {
            const active = filters.type === t;
            const count = openByType[t ?? "all"] ?? 0;
            return (
              <Link
                key={t ?? "all"}
                href={at({ type: t })}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "-mb-px flex items-center gap-2 border-b-2 px-3 py-2 text-sm whitespace-nowrap",
                  active
                    ? "border-gold-deep font-medium text-navy"
                    : "border-transparent text-muted-foreground hover:text-navy",
                )}
              >
                {t ? ENQUIRY_TYPE_LABELS[t] : "All"}
                {count ? (
                  <span
                    className="rounded-full bg-amber-100 px-1.5 text-xs text-amber-900"
                    aria-label={`${count} open`}
                  >
                    {count}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </div>
      </nav>

      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Status">
        <Chip href={at({ status: "open" })} active={filters.status === "open"}>
          Open
        </Chip>
        {ENQUIRY_STATUSES.map((s) => (
          <Chip key={s} href={at({ status: s })} active={filters.status === s}>
            {ENQUIRY_STATUS_LABELS[s]}
          </Chip>
        ))}
        <Chip href={at({ status: "all" })} active={filters.status === "all"}>
          All statuses
        </Chip>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex gap-2" role="group" aria-label="Assignment">
          <Chip href={at({ assigned: null })} active={!filters.assigned}>
            Anyone
          </Chip>
          <Chip href={at({ assigned: "me" })} active={filters.assigned === "me"}>
            Assigned to me
          </Chip>
          <Chip href={at({ assigned: "unassigned" })} active={filters.assigned === "unassigned"}>
            Unassigned
          </Chip>
        </div>
        <Form action="/admin/enquiries" className="ml-auto flex w-full gap-2 sm:w-80" role="search">
          {filters.type ? <input type="hidden" name="type" value={filters.type} /> : null}
          {filters.status !== "open" ? (
            <input type="hidden" name="status" value={filters.status} />
          ) : null}
          {filters.assigned ? (
            <input type="hidden" name="assigned" value={filters.assigned} />
          ) : null}
          <label htmlFor="enquiry-search" className="sr-only">
            Search enquiries
          </label>
          <input
            id="enquiry-search"
            name="q"
            type="search"
            defaultValue={filters.q}
            placeholder="Reference, name, phone, email…"
            className={inputClass}
          />
          <button
            type="submit"
            className={buttonVariants({ variant: "outline" })}
            aria-label="Search"
          >
            <Search aria-hidden="true" />
          </button>
        </Form>
      </div>

      <div className="flex items-center justify-between gap-3 text-sm text-muted-foreground">
        <p role="status">
          {total} enquir{total === 1 ? "y" : "ies"}
          {filters.q ? ` matching “${filters.q}”` : ""}
        </p>
        <a
          href={inboxHref({ ...filters, page: 1 }, "/admin/enquiries/export")}
          className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
          download
        >
          <Download aria-hidden="true" /> Export CSV
        </a>
      </div>

      {rows.length ? (
        <div className="overflow-x-auto rounded-lg border bg-white">
          <table className="w-full text-sm">
            <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground uppercase">
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">
                  Received
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  From
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Type
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Status
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Assigned
                </th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {rows.map((r) => (
                <tr key={r.id} className="align-top hover:bg-muted/30">
                  <td className="px-4 py-3 whitespace-nowrap">
                    {dateTime.format(new Date(r.createdAt))}
                    <span className="block font-mono text-xs text-muted-foreground">
                      {r.reference}
                    </span>
                  </td>
                  <td className="max-w-md px-4 py-3">
                    <Link
                      href={`/admin/enquiries/${r.id}`}
                      className="font-medium text-navy hover:underline"
                    >
                      {r.name}
                      {r.companyName ? ` · ${r.companyName}` : ""}
                    </Link>
                    <span className="block text-xs text-muted-foreground">
                      {[r.phone, r.email, r.city].filter(Boolean).join(" · ")}
                    </span>
                    <span className="mt-1 block text-xs break-words text-charcoal/80">
                      {r.messagePreview}
                    </span>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">{ENQUIRY_TYPE_LABELS[r.type]}</td>
                  <td className="px-4 py-3">
                    <StatusBadge status={r.status} label={ENQUIRY_STATUS_LABELS[r.status]} />
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {r.assignedTo ? (names.get(r.assignedTo) ?? "—") : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="rounded-lg border border-dashed bg-white p-8 text-center text-sm text-muted-foreground">
          No enquiries match these filters.
        </p>
      )}

      {pages > 1 ? (
        <nav aria-label="Pages" className="flex items-center justify-between text-sm">
          {filters.page > 1 ? (
            <Link
              href={inboxHref({ ...filters, page: filters.page - 1 })}
              className="text-gold-deep hover:underline"
            >
              ← Newer
            </Link>
          ) : (
            <span />
          )}
          <span className="text-muted-foreground">
            Page {filters.page} of {pages}
          </span>
          {filters.page < pages ? (
            <Link
              href={inboxHref({ ...filters, page: filters.page + 1 })}
              className="text-gold-deep hover:underline"
            >
              Older →
            </Link>
          ) : (
            <span />
          )}
        </nav>
      ) : null}
    </div>
  );
}

export default function EnquiriesPage({ searchParams }: PageProps<"/admin/enquiries">) {
  return (
    <div className="space-y-6">
      <PageHeading
        eyebrow="Enquiries"
        title="Inbox"
        description="Every enquiry from the website. What the customer sent cannot be changed; staff set the status, assignment and internal notes."
      />
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <Inbox searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
