import { Boxes, Factory, Store, Tag } from "lucide-react";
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

export const generateMetadata = () => staticPageMetadata("Wholesale", "/wholesale");

export default async function WholesalePage() {
  const [t, tNav, settings] = await Promise.all([
    getTranslations("Wholesale"),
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
        crumbs={[{ label: tNav("home"), href: "/" }, { label: tNav("wholesale") }]}
      />

      <section
        className="mx-auto max-w-7xl space-y-12 px-4 py-20 sm:px-6 lg:px-8"
        aria-labelledby="services-heading"
      >
        <SectionHeading
          id="services-heading"
          eyebrow={t("servicesEyebrow")}
          title={t("servicesTitle")}
          intro={t("servicesIntro")}
        />
        <FeatureGrid items={t.raw("services") as TextItem[]} icons={[Boxes, Tag, Factory, Store]} />
      </section>

      <section className="border-y border-border bg-white/60 py-20" aria-labelledby="how-heading">
        <div className="mx-auto max-w-7xl space-y-12 px-4 sm:px-6 lg:px-8">
          <SectionHeading id="how-heading" eyebrow={t("howEyebrow")} title={t("howTitle")} />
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
        primary={{ label: t("ctaPrimary"), href: "/contact?type=wholesale#enquiry" }}
        whatsapp={{
          label: t("ctaWhatsapp"),
          number: settings.whatsappNumber,
          message: t("whatsappMessage"),
        }}
      />
    </>
  );
}
