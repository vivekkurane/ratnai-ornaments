import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeading, Section } from "@/features/admin/components/form-kit";
import { BusinessSettingsForm } from "@/features/admin/components/settings-forms";
import { SETTINGS_ROLES } from "@/features/admin/navigation";
import { getBusinessSettings } from "@/features/admin/settings/queries";
import { requireAdmin } from "@/lib/auth/guards";

export const metadata: Metadata = { title: "Business settings" };

const dateTime = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Kolkata",
});

async function Settings() {
  await requireAdmin(SETTINGS_ROLES);
  const settings = await getBusinessSettings();
  return (
    <Section
      title="Contact details and business information"
      description={`Last saved ${dateTime.format(new Date(settings.updatedAt))}. Pricing settings are under Pricing → Taxes & charges.`}
    >
      <BusinessSettingsForm key={settings.updatedAt} settings={settings} />
    </Section>
  );
}

export default function SettingsPage() {
  return (
    <div className="space-y-6">
      <PageHeading
        eyebrow="Administration"
        title="Business settings"
        description="What visitors see in the footer, on the Contact page and on every WhatsApp, call and email button. Nothing is shown until it is entered here."
      />
      <Suspense fallback={<Skeleton className="h-[900px] w-full" />}>
        <Settings />
      </Suspense>
    </div>
  );
}
