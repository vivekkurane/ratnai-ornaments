import { getTranslations } from "next-intl/server";
import { OrnamentDivider } from "@/components/brand/logo";
import { Link } from "@/i18n/navigation";

/** Placeholder for public pages that are built in later phases. */
export async function ComingSoon({ title }: { title: string }) {
  const t = await getTranslations("Common");
  return (
    <section className="mx-auto flex max-w-3xl flex-col items-center px-4 py-24 text-center sm:py-32">
      <h1 className="font-heading text-4xl font-semibold text-navy sm:text-5xl">{title}</h1>
      <OrnamentDivider className="my-6" />
      <p className="text-lg text-charcoal/80">{t("comingSoonTitle")}</p>
      <p className="mt-2 max-w-xl text-muted-foreground">{t("comingSoonBody")}</p>
      <Link
        href="/"
        className="mt-10 rounded-sm border border-navy px-5 py-2.5 text-sm font-medium text-navy transition-colors hover:bg-navy hover:text-ivory"
      >
        {t("backHome")}
      </Link>
    </section>
  );
}
