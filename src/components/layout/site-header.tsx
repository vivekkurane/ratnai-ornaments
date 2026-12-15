import { Menu } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { Logo } from "@/components/brand/logo";
import { Link } from "@/i18n/navigation";
import { DesktopNav } from "./desktop-nav";
import { LanguageSwitcher } from "./language-switcher";
import { MobileNav } from "./mobile-nav";

/*
 * The nav pieces read the current pathname (active state, language links).
 * On known routes that value is available while prerendering, so the Suspense
 * boundaries resolve at build time; they only stream for unknown (404) URLs.
 */
export async function SiteHeader() {
  const t = await getTranslations("Nav");
  const tBrand = await getTranslations("Brand");

  return (
    <header className="bg-jaali sticky top-0 z-40 border-b border-gold/25 text-ivory shadow-[0_1px_0_rgb(212_175_103/0.12)]">
      <div className="mx-auto flex h-18 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="shrink-0 rounded-sm"
          aria-label={`Ratnai Ornaments — ${tBrand("tagline")}`}
        >
          <Logo />
        </Link>
        <Suspense fallback={<div className="hidden flex-1 xl:block" />}>
          <DesktopNav />
        </Suspense>
        <div className="flex items-center gap-2">
          <Suspense fallback={<div className="hidden w-36 sm:block" />}>
            <LanguageSwitcher className="hidden sm:flex" />
          </Suspense>
          <Link
            href="/contact"
            className="hidden rounded-sm border border-gold/70 px-4 py-2 text-sm font-medium text-gold transition-colors hover:bg-gold hover:text-navy md:inline-flex"
          >
            {t("enquire")}
          </Link>
          <Suspense
            fallback={
              <span
                className="flex size-9 items-center justify-center xl:hidden"
                aria-hidden="true"
              >
                <Menu className="size-6 text-ivory/60" />
              </span>
            }
          >
            <MobileNav />
          </Suspense>
        </div>
      </div>
    </header>
  );
}
