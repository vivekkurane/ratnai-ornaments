import { ExternalLink, FileText, Mail, MessageCircle, Paperclip, Phone } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PlainText } from "@/components/layout/plain-text";
import { Skeleton } from "@/components/ui/skeleton";
import {
  DeleteNoteButton,
  EnquiryWorkflowForm,
  NoteForm,
} from "@/features/admin/components/enquiry-forms";
import { PageHeading, Section } from "@/features/admin/components/form-kit";
import { StatusBadge } from "@/features/admin/components/status-badge";
import { getEnquiry, getStaffDirectory } from "@/features/admin/enquiries/queries";
import { ENQUIRY_STATUS_LABELS, ENQUIRY_TYPE_LABELS } from "@/features/admin/enquiries/schemas";
import { ENQUIRY_ROLES } from "@/features/admin/navigation";
import { requireAdmin } from "@/lib/auth/guards";
import { toWhatsAppDigits } from "@/lib/format";
import type { EnquiryStatus } from "@/types/database.types";

export const metadata: Metadata = { title: "Enquiry" };

const dateTime = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Kolkata",
});

const DETAIL_LABELS: Record<string, string> = {
  product_code: "Product code",
  size: "Size",
  product_interest: "Products of interest",
  brand_name: "Brand name",
  timeline: "Timeline",
};
const LANGUAGES = { en: "English", mr: "Marathi", hi: "Hindi" } as const;
const CONTACT = { whatsapp: "WhatsApp", phone: "Phone call", email: "Email" } as const;

function Row({ term, children }: { term: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[9rem_1fr] gap-3 py-2 text-sm">
      <dt className="text-muted-foreground">{term}</dt>
      <dd className="break-words">{children}</dd>
    </div>
  );
}

const fileSize = (bytes: number) =>
  bytes >= 1_048_576 ? `${(bytes / 1_048_576).toFixed(1)} MB` : `${Math.ceil(bytes / 1024)} KB`;

async function Enquiry({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin(ENQUIRY_ROLES);
  const { id } = await params;
  const [e, staff] = await Promise.all([getEnquiry(id), getStaffDirectory()]);
  if (!e) notFound();

  const names = new Map(staff.map((s) => [s.id, s.fullName]));
  const assignable = staff.filter((s) => s.isActive && ENQUIRY_ROLES.includes(s.role));
  const statusLabel = (s: string) => ENQUIRY_STATUS_LABELS[s as EnquiryStatus] ?? s;
  const replySubject = encodeURIComponent(`Your enquiry ${e.reference} — Ratnai Ornaments`);

  return (
    <div className="space-y-6">
      <PageHeading
        eyebrow={`${ENQUIRY_TYPE_LABELS[e.type]} enquiry · ${e.reference}`}
        title={e.companyName ? `${e.name} · ${e.companyName}` : e.name}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <StatusBadge status={e.status} label={ENQUIRY_STATUS_LABELS[e.status]} />
            <span>Received {dateTime.format(new Date(e.createdAt))}</span>
          </span>
        }
        actions={
          <>
            {e.phone ? (
              <a
                href={`https://wa.me/${toWhatsAppDigits(e.phone)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-md border bg-white px-3 py-1.5 text-sm hover:border-navy"
              >
                <MessageCircle aria-hidden="true" className="size-4" /> WhatsApp
              </a>
            ) : null}
            {e.phone ? (
              <a
                href={`tel:${e.phone}`}
                className="inline-flex items-center gap-1.5 rounded-md border bg-white px-3 py-1.5 text-sm hover:border-navy"
              >
                <Phone aria-hidden="true" className="size-4" /> Call
              </a>
            ) : null}
            {e.email ? (
              <a
                href={`mailto:${e.email}?subject=${replySubject}`}
                className="inline-flex items-center gap-1.5 rounded-md border bg-white px-3 py-1.5 text-sm hover:border-navy"
              >
                <Mail aria-hidden="true" className="size-4" /> Email
              </a>
            ) : null}
          </>
        }
      />

      <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <div className="space-y-6">
          <Section title="Message">
            <PlainText
              text={e.message}
              className="space-y-3 text-sm leading-relaxed whitespace-pre-line text-charcoal"
            />
          </Section>

          <Section title="Details">
            <dl className="divide-y">
              <Row term="Phone">{e.phone ?? "—"}</Row>
              <Row term="Email">{e.email ?? "—"}</Row>
              {e.companyName ? <Row term="Company">{e.companyName}</Row> : null}
              {e.gstNumber ? <Row term="GSTIN">{e.gstNumber}</Row> : null}
              <Row term="Location">
                {[e.city, e.state, e.country === "IN" ? "India" : e.country]
                  .filter(Boolean)
                  .join(", ")}
              </Row>
              {e.product ? (
                <Row term="Product">
                  <Link
                    href={`/admin/products/${e.product.id}`}
                    className="text-navy hover:underline"
                  >
                    {e.product.name}
                  </Link>{" "}
                  <span className="font-mono text-xs text-muted-foreground">{e.product.code}</span>{" "}
                  <a
                    href={`/en/products/${e.product.slug}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center text-gold-deep"
                    aria-label="View on website"
                  >
                    <ExternalLink aria-hidden="true" className="size-3.5" />
                  </a>
                </Row>
              ) : null}
              {e.variant ? (
                <Row term="Size / variant">
                  {e.variant.label ?? e.variant.sku}{" "}
                  <span className="font-mono text-xs text-muted-foreground">{e.variant.sku}</span>
                </Row>
              ) : null}
              {e.quantity ? <Row term="Quantity">{e.quantity.toLocaleString("en-IN")}</Row> : null}
              {Object.entries(e.details)
                .filter(([k]) => !(k === "product_code" && e.product))
                .map(([k, v]) => (
                  <Row key={k} term={DETAIL_LABELS[k] ?? k.replace(/_/g, " ")}>
                    {v}
                  </Row>
                ))}
              {e.preferredContact ? <Row term="Prefers">{CONTACT[e.preferredContact]}</Row> : null}
              <Row term="Site language">{LANGUAGES[e.locale]}</Row>
            </dl>
          </Section>

          {e.attachments.length ? (
            <Section
              title="Attachments"
              description="Links work for 5 minutes. Reload the page for fresh links. Files come from the public, so open them with care."
            >
              <ul className="space-y-2 text-sm">
                {e.attachments.map((a) => (
                  <li key={a.id} className="flex items-center gap-2">
                    {a.mimeType === "application/pdf" ? (
                      <FileText aria-hidden="true" className="size-4 text-muted-foreground" />
                    ) : (
                      <Paperclip aria-hidden="true" className="size-4 text-muted-foreground" />
                    )}
                    {a.url ? (
                      <a
                        href={a.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-navy hover:underline"
                      >
                        {a.name}
                      </a>
                    ) : (
                      <span>{a.name} (unavailable)</span>
                    )}
                    <span className="text-xs text-muted-foreground">{fileSize(a.sizeBytes)}</span>
                  </li>
                ))}
              </ul>
            </Section>
          ) : null}
        </div>

        <div className="space-y-6">
          <Section title="Workflow">
            <EnquiryWorkflowForm
              key={e.updatedAt}
              id={e.id}
              status={e.status}
              assignedTo={e.assignedTo}
              staff={assignable}
            />
            {e.assignedTo && !assignable.some((s) => s.id === e.assignedTo) ? (
              <p className="mt-3 text-xs text-amber-800">
                Assigned to {names.get(e.assignedTo) ?? "a former team member"}, who no longer
                handles enquiries. Choose someone else.
              </p>
            ) : null}
          </Section>

          <Section title="Internal notes">
            {e.notes.length ? (
              <ul className="mb-5 space-y-3">
                {e.notes.map((n) => (
                  <li key={n.id} className="rounded-md bg-muted/40 p-3 text-sm">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs text-muted-foreground">
                        {/* A removed author's id is cleared, and no notes are system-written. */}
                        {(n.authorId && names.get(n.authorId)) || "Former team member"} ·{" "}
                        {dateTime.format(new Date(n.createdAt))}
                      </p>
                      {n.authorId === admin.userId || admin.role === "owner" ? (
                        <DeleteNoteButton id={n.id} />
                      ) : null}
                    </div>
                    <p className="mt-1 break-words whitespace-pre-line">{n.body}</p>
                  </li>
                ))}
              </ul>
            ) : null}
            <NoteForm enquiryId={e.id} />
          </Section>

          {e.history.length ? (
            <Section title="History">
              <ul className="space-y-2 text-xs text-muted-foreground">
                {e.history.map((h, i) => (
                  <li key={i}>
                    <span className="text-charcoal">{dateTime.format(new Date(h.at))}</span> ·{" "}
                    {h.actorId ? (names.get(h.actorId) ?? "Former team member") : "System"}:{" "}
                    {h.changes
                      .map((c) => {
                        const [kind, rest] = c.split(":");
                        const [from, to] = rest.split("→");
                        return kind === "status"
                          ? `status ${statusLabel(from)} → ${statusLabel(to)}`
                          : `assigned ${from ? (names.get(from) ?? "someone") : "nobody"} → ${
                              to ? (names.get(to) ?? "someone") : "nobody"
                            }`;
                      })
                      .join("; ")}
                  </li>
                ))}
              </ul>
            </Section>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export default function EnquiryPage({ params }: PageProps<"/admin/enquiries/[id]">) {
  return (
    <div className="space-y-6">
      <Link href="/admin/enquiries" className="text-sm text-gold-deep hover:underline">
        ← Inbox
      </Link>
      <Suspense fallback={<Skeleton className="h-[600px] w-full" />}>
        <Enquiry params={params} />
      </Suspense>
    </div>
  );
}
