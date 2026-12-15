import { CheckCircle2, Circle } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { roleLabels } from "@/features/admin/navigation";
import { requireAdmin } from "@/lib/auth/guards";

export const metadata: Metadata = { title: "Overview" };

const setupChecklist = [
  { label: "Supabase dev project linked and migrations applied", done: true },
  { label: "Owner admin account created", done: true },
  { label: "Business contact details entered (P6 settings screen)", done: false },
  { label: "Purity grades confirmed and activated (P5)", done: false },
  { label: "First products and photographs added (P4)", done: false },
];

async function Overview() {
  const admin = await requireAdmin();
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
        {["Products", "Open enquiries", "Today's silver rate", "Low stock"].map((label) => (
          <Card key={label}>
            <CardHeader>
              <CardDescription>{label}</CardDescription>
              <CardTitle className="font-heading text-3xl text-navy">—</CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              Available once the module ships.
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="font-heading text-xl text-navy">Launch checklist</CardTitle>
          <CardDescription>
            Foundation (P1) is in place. Remaining items arrive in later phases.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="space-y-3">
            {setupChecklist.map((item) => (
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
