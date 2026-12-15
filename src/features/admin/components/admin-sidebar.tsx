"use client";

import {
  BadgeCheck,
  Boxes,
  FileText,
  FolderTree,
  GalleryHorizontal,
  Gem,
  Hammer,
  Inbox,
  Languages,
  Layers,
  LayoutDashboard,
  Percent,
  Settings,
  TrendingUp,
  Users,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import type { AdminNavGroup } from "../navigation";

const icons: Record<string, LucideIcon> = {
  BadgeCheck,
  Boxes,
  FileText,
  FolderTree,
  GalleryHorizontal,
  Gem,
  Hammer,
  Inbox,
  Languages,
  Layers,
  LayoutDashboard,
  Percent,
  Settings,
  TrendingUp,
  Users,
};

export function AdminSidebarNav({ groups }: { groups: AdminNavGroup[] }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Back-office" className="space-y-6">
      {groups.map((group) => (
        <div key={group.label}>
          <p className="eyebrow mb-2 px-3 text-[0.65rem] text-gold/80">{group.label}</p>
          <ul className="space-y-0.5">
            {group.items.map((item) => {
              const Icon = icons[item.icon] ?? LayoutDashboard;
              const active =
                item.href === "/admin" ? pathname === "/admin" : pathname.startsWith(item.href);
              if (item.phase) {
                return (
                  <li key={item.href}>
                    <span
                      className="flex cursor-not-allowed items-center gap-3 rounded-sm px-3 py-2 text-sm text-sidebar-foreground/40"
                      aria-disabled="true"
                      title={`Delivered in phase ${item.phase}`}
                    >
                      <Icon aria-hidden="true" className="size-4" />
                      <span className="flex-1">{item.label}</span>
                      <span className="rounded-sm border border-sidebar-border px-1.5 text-[0.65rem]">
                        {item.phase}
                      </span>
                    </span>
                  </li>
                );
              }
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex items-center gap-3 rounded-sm px-3 py-2 text-sm transition-colors",
                      active
                        ? "bg-sidebar-accent text-gold"
                        : "text-sidebar-foreground/85 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                    )}
                  >
                    <Icon aria-hidden="true" className="size-4" />
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}
