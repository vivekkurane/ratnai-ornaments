import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AdminShell, AdminShellSkeleton } from "@/features/admin/components/admin-shell";
import { getAdminSession } from "@/lib/auth/guards";

async function AdminGate({ children }: { children: React.ReactNode }) {
  const session = await getAdminSession();
  if (session.status === "unconfigured" || session.status === "anonymous") redirect("/admin/login");
  if (session.status === "not_admin") redirect("/admin/login?error=no_access");
  return <AdminShell admin={session.admin}>{children}</AdminShell>;
}

/** Every page in this group requires an active admin (re-checked in each server action and by RLS). */
export default function DashboardLayout({ children }: LayoutProps<"/admin">) {
  return (
    <Suspense fallback={<AdminShellSkeleton />}>
      <AdminGate>{children}</AdminGate>
    </Suspense>
  );
}
