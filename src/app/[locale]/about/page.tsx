import { Gem, Hammer, ShieldCheck, Sparkles } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/layout/page-header";
import {
  CtaBand,
  FeatureGrid,
  SectionHeading,
  StepList,
  type TextItem,
} from "@/components/marketing/sections";
import { getPublicBusinessSettings } from "@/features/settings/queries";
import { staticPageMetadata } from "@/lib/page-metadata";

export const generateMetadata = () => staticPageMetadata("About", "/about");

export default async function AboutPage() {
  const [t, tNav, tCta, settings] = await Promise.all([
    getTranslations("About"),
    getTranslations("Nav"),
    getTranslations("Cta"),
    getPublicBusinessSettings(),
  ]);
  const story = t.raw("story") as string[];

  return (
    <>
      <PageHeader
        eyebrow={t("eyebrow")}
        title={t("title")}
        description={t("intro")}
        breadcrumbLabel={tNav("breadcrumb")}
        crumbs={[{ label: tNav("home"), href: "/" }, { label: tNav("about") }]}
      />

      <section className="mx-auto grid max-w-7xl gap-12 px-4 py-20 sm:px-6 lg:grid-cols-[1fr_1.3fr] lg:px-8">
        <SectionHeading eyebrow={t("storyEyebrow")} title={t("storyTitle")} align="left" />
        <div className="space-y-5 text-lg leading-relaxed text-charcoal/85">
          {story.map((p) => (
            <p key={p}>{p}</p>
          ))}
        </div>
      </section>

      <section className="border-y border-border bg-white/60 py-20" aria-labelledby="craft-heading">
        <div className="mx-auto max-w-7xl space-y-12 px-4 sm:px-6 lg:px-8">
          <SectionHeading
            id="craft-heading"
            eyebrow={t("craftEyebrow")}
            title={t("craftTitle")}
            intro={t("craftIntro")}
          />
          <StepList items={t.raw("craftSteps") as TextItem[]} />
        </div>
      </section>

      <section
        className="mx-auto max-w-7xl space-y-12 px-4 py-20 sm:px-6 lg:px-8"
        aria-labelledby="values-heading"
      >
        <SectionHeading id="values-heading" eyebrow={t("valuesEyebrow")} title={t("valuesTitle")} />
        <FeatureGrid
          items={t.raw("values") as TextItem[]}
          icons={[Gem, Hammer, ShieldCheck, Sparkles]}
        />
      </section>

      <CtaBand
        title={tCta("title")}
        body={tCta("body")}
        primary={{ label: tCta("contact"), href: "/contact" }}
        whatsapp={{
          label: tCta("whatsapp"),
          number: settings.whatsappNumber,
          message: tCta("whatsappMessage"),
        }}
      />
    </>
  );
}
