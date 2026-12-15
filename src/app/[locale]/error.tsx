"use client";

import { useTranslations } from "next-intl";
import { useEffect } from "react";

export default function LocaleError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useTranslations("Common");

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <section
      role="alert"
      className="mx-auto flex max-w-2xl flex-col items-center px-4 py-28 text-center"
    >
      <h1 className="font-heading text-3xl font-semibold text-navy">{t("errorTitle")}</h1>
      <p className="mt-3 text-muted-foreground">{t("errorBody")}</p>
      <button
        type="button"
        onClick={reset}
        className="mt-8 rounded-sm bg-navy px-5 py-2.5 text-sm font-medium text-ivory hover:bg-navy-800"
      >
        {t("retry")}
      </button>
    </section>
  );
}
