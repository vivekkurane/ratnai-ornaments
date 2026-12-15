"use client";

import { ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { collectionNav, primaryNav } from "@/config/navigation";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

const linkBase =
  "relative px-3 py-2 whitespace-nowrap text-[0.95rem] text-ivory/85 transition-colors hover:text-gold data-[active=true]:text-gold";

export function DesktopNav() {
  const t = useTranslations("Nav");
  const pathname = usePathname();
  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const collectionsActive = pathname.startsWith("/collections") || pathname.startsWith("/products");

  return (
    <nav aria-label={t("label")} className="hidden items-center xl:flex">
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger
          className={cn(linkBase, "inline-flex items-center gap-1 outline-none")}
          data-active={collectionsActive}
        >
          {t("collections")}
          <ChevronDown aria-hidden="true" className="size-3.5" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="min-w-56">
          {collectionNav.map((item) => (
            <DropdownMenuItem key={item.href} asChild>
              <Link href={item.href}>{t(item.label)}</Link>
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild>
            <Link href="/products">{t("products")}</Link>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {primaryNav.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          className={linkBase}
          data-active={isActive(item.href)}
          aria-current={isActive(item.href) ? "page" : undefined}
        >
          {t(item.label)}
        </Link>
      ))}
    </nav>
  );
}
