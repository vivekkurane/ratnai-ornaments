import { Baby, Layers, PencilRuler, Ruler } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/layout/page-header";
import {
  ChecklistCard,
  CtaBand,
  FeatureGrid,
  SectionHeading,
  StepList,
  type TextItem,
} from "@/components/marketing/sections";
import { getPublicBusinessSettings } from "@/features/settings/queries";
import { staticPageMetadata } from "@/lib/page-metadata";

export const generateMetadata = () => staticPageMetadata("Custom", "/custom-manufacturing");

export default async function CustomManufacturingPage() {
  const [t, tNav, settings] = await Promise.all([
    getTranslations("Custom"),
    getTranslations("Nav"),
    getPublicBusinessSettings(),
  ]);

  return (
    <>
      <PageHeader
        eyebrow={t("eyebrow")}
        title={t("title")}
        description={t("intro")}
        breadcrumbLabel={tNav("breadcrumb")}
        crumbs={[{ label: tNav("home"), href: "/" }, { label: tNav("customManufacturing") }]}
      />

      <section
        className="mx-auto max-w-7xl space-y-12 px-4 py-20 sm:px-6 lg:px-8"
        aria-labelledby="offer-heading"
      >
        <SectionHeading id="offer-heading" eyebrow={t("offerEyebrow")} title={t("offerTitle")} />
        <FeatureGrid
          items={t.raw("offers") as TextItem[]}
          icons={[PencilRuler, Ruler, Baby, Layers]}
        />
      </section>

      <section
        className="border-y border-border bg-white/60 py-20"
        aria-labelledby="process-heading"
      >
        <div className="mx-auto max-w-7xl space-y-12 px-4 sm:px-6 lg:px-8">
          <SectionHeading
            id="process-heading"
            eyebrow={t("processEyebrow")}
            title={t("processTitle")}
          />
          <StepList items={t.raw("steps") as TextItem[]} />
        </div>
      </section>

      <section className="mx-auto grid max-w-7xl gap-10 px-4 py-20 sm:px-6 lg:grid-cols-2 lg:px-8">
        <SectionHeading
          eyebrow={t("prepareEyebrow")}
          title={t("prepareTitle")}
          intro={t("prepareIntro")}
          align="left"
        />
        <ChecklistCard title={t("checklistTitle")} items={t.raw("checklist") as string[]} />
      </section>

      <CtaBand
        title={t("ctaTitle")}
        body={t("ctaBody")}
        primary={{ label: t("ctaPrimary"), href: "/contact?type=custom_design#enquiry" }}
        whatsapp={{
          label: t("ctaWhatsapp"),
          number: settings.whatsappNumber,
          message: t("whatsappMessage"),
        }}
      />
    </>
  );
}
