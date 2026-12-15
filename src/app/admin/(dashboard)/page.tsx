import { CheckCircle2, Circle } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  getDashboard,
  getPurityGrades,
  LOW_STOCK_THRESHOLD,
} from "@/features/admin/catalog/queries";
import { StatusBadge } from "@/features/admin/components/status-badge";
import { ENQUIRY_STATUS_LABELS, ENQUIRY_TYPE_LABELS } from "@/features/admin/enquiries/schemas";
import { CATALOG_ROLES, ENQUIRY_ROLES, roleLabels } from "@/features/admin/navigation";
import { getPublicBusinessSettings } from "@/features/settings/queries";
import { hasRole, requireAdmin } from "@/lib/auth/guards";

export const metadata: Metadata = { title: "Overview" };

const dateTime = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Kolkata",
});
const todayInIndia = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());

function Stat({
  label,
  value,
  note,
  href,
}: {
  label: string;
  value: string | number;
  note: string;
  href?: string;
}) {
  const body = (
    <Card className="h-full transition-colors hover:border-gold">
      <CardHeader>
        <CardDescription>{label}</CardDescription>
        <CardTitle className="font-heading text-3xl text-navy tabular-nums">{value}</CardTitle>
      </CardHeader>
      <CardContent className="text-xs text-muted-foreground">{note}</CardContent>
    </Card>
  );
  return href ? (
    <Link href={href} className="block rounded-xl focus-visible:outline-2">
      {body}
    </Link>
  ) : (
    body
  );
}

async function Overview() {
  const admin = await requireAdmin();
  const catalog = hasRole(admin, CATALOG_ROLES);
  const enquiries = hasRole(admin, ENQUIRY_ROLES);
  const [data, grades, settings] = await Promise.all([
    getDashboard(enquiries),
    getPurityGrades(),
    getPublicBusinessSettings(),
  ]);

  const rateToday = data.silverRate?.effectiveDate === todayInIndia();
  const checklist = [
    { label: "Supabase project linked and admin sign-in working", done: true },
    {
      label: "Business contact details entered (Settings, P6)",
      done: Boolean(settings.phonePrimary || settings.whatsappNumber || settings.emailGeneral),
    },
    {
      label: "Purity grades confirmed and activated (Pricing, P5)",
      done: grades.some((g) => g.isActive),
    },
    { label: "First products published", done: data.products.published > 0 },
  ];

  return (
    <div className="space-y-8">
      <div>
        <p className="eyebrow text-gold-deep">Overview</p>
        <h1 className="mt-2 font-heading text-3xl font-semibold text-navy">
          Welcome, {admin.fullName.split(" ")[0]}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Signed in as {admin.email} · {roleLabels[admin.role]}
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat
          label="Published products"
          value={data.products.published}
          note={`${data.products.draft} draft · ${data.products.archived} archived`}
          href={catalog ? "/admin/products?status=published" : undefined}
        />
        <Stat
          label="Open enquiries"
          value={data.enquiries ? data.enquiries.open : "—"}
          href={data.enquiries ? "/admin/enquiries" : undefined}
          note={data.enquiries ? "New, in progress or quoted." : "Not part of your role."}
        />
        <Stat
          label="Silver rate"
          value={rateToday ? "Today ✓" : data.silverRate ? "Not today" : "Not set"}
          href={catalog ? "/admin/pricing/silver-rates" : undefined}
          note={
            data.silverRate
              ? `Last entered for ${data.silverRate.effectiveDate}.`
              : "Enter rates under Pricing → Silver rates."
          }
        />
        <Stat
          label="Low stock sizes"
          value={data.lowStock}
          note={`Offered sizes with ${LOW_STOCK_THRESHOLD} or fewer pieces.`}
          href={catalog ? "/admin/inventory?low=1" : undefined}
        />
      </div>

      {data.enquiries ? (
        <Card>
          <CardHeader>
            <CardTitle className="font-heading text-xl text-navy">Latest enquiries</CardTitle>
            <CardDescription>
              <Link href="/admin/enquiries" className="text-gold-deep hover:underline">
                Open the inbox →
              </Link>
            </CardDescription>
          </CardHeader>
          <CardContent>
            {data.enquiries.recent.length ? (
              <ul className="divide-y text-sm">
                {data.enquiries.recent.map((e) => (
                  <li key={e.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2">
                    <span className="font-mono text-xs">{e.reference}</span>
                    <Link
                      href={`/admin/enquiries/${e.id}`}
                      className="font-medium text-navy hover:underline"
                    >
                      {e.name}
                    </Link>
                    <span className="text-muted-foreground">
                      {ENQUIRY_TYPE_LABELS[e.type as keyof typeof ENQUIRY_TYPE_LABELS] ?? e.type}
                    </span>
                    <span className="ml-auto text-xs text-muted-foreground">
                      {dateTime.format(new Date(e.createdAt))}
                    </span>
                    <StatusBadge
                      status={e.status}
                      label={
                        ENQUIRY_STATUS_LABELS[e.status as keyof typeof ENQUIRY_STATUS_LABELS] ??
                        e.status
                      }
                    />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">No enquiries yet.</p>
            )}
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="font-heading text-xl text-navy">Launch checklist</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="space-y-3">
            {checklist.map((item) => (
              <li key={item.label} className="flex items-center gap-3 text-sm">
                {item.done ? (
                  <CheckCircle2 aria-hidden="true" className="size-5 text-emerald-700" />
                ) : (
                  <Circle aria-hidden="true" className="size-5 text-muted-foreground" />
                )}
                <span className={item.done ? "text-charcoal" : "text-muted-foreground"}>
                  {item.label}
                </span>
                <span className="sr-only">{item.done ? "(done)" : "(pending)"}</span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}

export default function AdminOverviewPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <Overview />
    </Suspense>
  );
}
