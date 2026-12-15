import { getTranslations } from "next-intl/server";
import { OrnamentDivider } from "@/components/brand/logo";
import { Link } from "@/i18n/navigation";

export default async function NotFound() {
  const t = await getTranslations("Common");
  return (
    <section className="mx-auto flex max-w-2xl flex-col items-center px-4 py-28 text-center">
      <p className="font-heading text-7xl text-gold-deep">404</p>
      <h1 className="mt-4 font-heading text-3xl font-semibold text-navy">{t("notFoundTitle")}</h1>
      <OrnamentDivider className="my-6" />
      <p className="text-muted-foreground">{t("notFoundBody")}</p>
      <Link
        href="/"
        className="mt-8 rounded-sm bg-navy px-5 py-2.5 text-sm font-medium text-ivory transition-colors hover:bg-navy-800"
      >
        {t("backHome")}
      </Link>
    </section>
  );
}
