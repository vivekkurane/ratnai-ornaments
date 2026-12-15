"use client";

import { Menu } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import type { AdminNavGroup } from "../navigation";
import { AdminSidebarNav } from "./admin-sidebar";

/** Back-office navigation for small screens (the sidebar is hidden below md). */
export function AdminMobileNav({ groups }: { groups: AdminNavGroup[] }) {
  const [open, setOpen] = useState(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="outline" size="sm" className="md:hidden" aria-label="Open menu">
          <Menu aria-hidden="true" />
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="bg-jaali w-72 text-sidebar-foreground">
        <SheetHeader>
          <SheetTitle className="font-heading tracking-[0.18em] text-ivory uppercase">
            Ratnai back-office
          </SheetTitle>
        </SheetHeader>
        <div
          className="overflow-y-auto px-3 pb-6"
          onClickCapture={(e) => {
            if ((e.target as HTMLElement).closest("a")) setOpen(false);
          }}
        >
          <AdminSidebarNav groups={groups} />
        </div>
      </SheetContent>
    </Sheet>
  );
}
