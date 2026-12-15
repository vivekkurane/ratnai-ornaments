"use client";

import { Menu } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Emblem } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { collectionNav, primaryNav } from "@/config/navigation";
import { Link, usePathname } from "@/i18n/navigation";
import { LanguageSwitcher } from "./language-switcher";

export function MobileNav() {
  const t = useTranslations("Nav");
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const item = (href: string, label: string) => (
    <li key={href}>
      <Link
        href={href}
        onClick={() => setOpen(false)}
        aria-current={pathname === href ? "page" : undefined}
        className="block rounded-sm px-3 py-2.5 text-ivory/90 hover:bg-white/5 hover:text-gold aria-[current=page]:text-gold"
      >
        {label}
      </Link>
    </li>
  );

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="text-ivory hover:bg-white/10 hover:text-gold xl:hidden"
          aria-label={t("openMenu")}
        >
          <Menu className="size-6" aria-hidden="true" />
        </Button>
      </SheetTrigger>
      <SheetContent side="right" className="bg-jaali w-[86vw] max-w-sm border-l-gold/30 text-ivory">
        <SheetHeader className="flex-row items-center gap-3 border-b border-gold/20 pb-4">
          <Emblem className="h-9" title="" />
          <SheetTitle className="font-heading text-xl tracking-[0.18em] text-ivory uppercase">
            Ratnai
          </SheetTitle>
        </SheetHeader>
        <nav aria-label={t("label")} className="flex-1 overflow-y-auto px-2">
          <p className="eyebrow px-3 pt-2 pb-1 text-gold">{t("collections")}</p>
          <ul>
            {collectionNav.map((n) => item(n.href, t(n.label)))}
            {item("/products", t("products"))}
          </ul>
          <div className="hairline-gold my-3 opacity-40" />
          <ul>{primaryNav.map((n) => item(n.href, t(n.label)))}</ul>
        </nav>
        <div className="border-t border-gold/20 p-4">
          <LanguageSwitcher variant="full" />
        </div>
      </SheetContent>
    </Sheet>
  );
}
