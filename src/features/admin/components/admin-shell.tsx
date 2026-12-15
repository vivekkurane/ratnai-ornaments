import { LogOut } from "lucide-react";
import Link from "next/link";
import { Emblem } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { signOutAction } from "@/features/auth/actions";
import type { CurrentAdmin } from "@/lib/auth/guards";
import { navForRole, roleLabels } from "../navigation";
import { AdminMobileNav } from "./admin-mobile-nav";
import { AdminSidebarNav } from "./admin-sidebar";

export function AdminShell({
  admin,
  children,
}: {
  admin: CurrentAdmin;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen">
      <aside className="bg-jaali sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-sidebar-border text-sidebar-foreground md:flex">
        <Link
          href="/admin"
          className="flex items-center gap-3 border-b border-sidebar-border px-5 py-5"
        >
          <Emblem className="h-9" title="" />
          <span className="leading-tight">
            <span className="block font-heading text-lg tracking-[0.18em] text-ivory uppercase">
              Ratnai
            </span>
            <span className="block text-[0.65rem] tracking-[0.3em] text-gold uppercase">
              Back-office
            </span>
          </span>
        </Link>
        <div className="flex-1 overflow-y-auto px-3 py-5">
          <AdminSidebarNav groups={navForRole(admin.role)} />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b bg-white/90 px-4 backdrop-blur sm:px-6">
          <AdminMobileNav groups={navForRole(admin.role)} />
          <Link href="/admin" className="flex items-center gap-2 md:hidden">
            <Emblem tone="navy" className="h-8" title="" />
            <span className="font-heading text-lg tracking-[0.18em] text-navy uppercase">
              Ratnai
            </span>
          </Link>
          <div className="ml-auto flex items-center gap-4">
            <div className="text-right text-sm leading-tight">
              <p className="font-medium text-navy">{admin.fullName}</p>
              <p className="text-xs text-muted-foreground">{roleLabels[admin.role]}</p>
            </div>
            <form action={signOutAction}>
              <Button type="submit" variant="outline" size="sm">
                <LogOut aria-hidden="true" />
                Sign out
              </Button>
            </form>
          </div>
        </header>
        <main id="main" className="flex-1 p-4 sm:p-6 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}

export function AdminShellSkeleton() {
  return (
    <div className="flex min-h-screen" aria-busy="true">
      <div className="bg-jaali hidden w-64 md:block" />
      <div className="flex-1">
        <div className="h-16 border-b bg-white" />
      </div>
    </div>
  );
}
