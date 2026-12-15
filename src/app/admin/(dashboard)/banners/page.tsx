import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { BannerForm } from "@/features/admin/components/banner-form";
import { PageHeading, Section } from "@/features/admin/components/form-kit";
import { StatusBadge } from "@/features/admin/components/status-badge";
import { bannerState, getAdminBanners } from "@/features/admin/content/banners";
import { BANNER_PLACEMENT_LABELS, type BannerPlacement } from "@/features/admin/content/schemas";
import { CONTENT_ROLES } from "@/features/admin/navigation";
import { requireAdmin } from "@/lib/auth/guards";

export const metadata: Metadata = { title: "Banners" };

const dateTime = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Kolkata",
});

const STATE_BADGE = {
  live: { status: "active", label: "Live" },
  scheduled: { status: "draft", label: "Scheduled" },
  ended: { status: "inactive", label: "Ended" },
  off: { status: "inactive", label: "Hidden" },
} as const;

async function Banners() {
  await requireAdmin(CONTENT_ROLES);
  const banners = await getAdminBanners();

  return (
    <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
      <Section
        title="Banners"
        description="The home page shows up to three live banners, in order. Changes appear on the website within about five minutes."
      >
        {banners.length ? (
          <ul className="divide-y">
            {banners.map((b) => {
              const state = STATE_BADGE[bannerState(b)];
              return (
                <li key={b.id} className="py-3">
                  <details>
                    <summary className="flex cursor-pointer flex-wrap items-center gap-3">
                      {/* eslint-disable-next-line @next/next/no-img-element -- admin thumbnail */}
                      <img
                        src={b.imageUrl}
                        alt=""
                        className="h-12 w-20 rounded border object-cover"
                      />
                      <span className="font-medium text-navy">
                        {b.translations.en?.title ?? b.translations.en?.alt_text ?? "Banner"}
                      </span>
                      <StatusBadge status={state.status} label={state.label} />
                      <span className="text-xs text-muted-foreground">
                        {BANNER_PLACEMENT_LABELS[b.placement as BannerPlacement] ?? b.placement}
                        {b.startsAt ? ` · from ${dateTime.format(new Date(b.startsAt))}` : ""}
                        {b.endsAt ? ` · until ${dateTime.format(new Date(b.endsAt))}` : ""}
                      </span>
                    </summary>
                    <div className="mt-4">
                      <BannerForm key={b.updatedAt} banner={b} />
                    </div>
                  </details>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">
            No banners yet. Without one, the home page simply goes from the main heading to the
            collections.
          </p>
        )}
      </Section>
      <Section title="Add a banner">
        <BannerForm />
      </Section>
    </div>
  );
}

export default function BannersPage() {
  return (
    <div className="space-y-6">
      <PageHeading
        eyebrow="Website"
        title="Banners"
        description="Seasonal collections, festival offers or announcements, with a schedule."
      />
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <Banners />
      </Suspense>
    </div>
  );
}
