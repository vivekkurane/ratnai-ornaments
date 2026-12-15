import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import type { AdminRole } from "@/types/database.types";

export type CurrentAdmin = {
  userId: string;
  email: string | null;
  fullName: string;
  role: AdminRole;
};

export type AdminSession =
  | { status: "unconfigured" }
  | { status: "anonymous" }
  | { status: "not_admin"; email: string | null }
  | { status: "admin"; admin: CurrentAdmin };

/**
 * Resolves the signed-in user and their active admin record. Uses getUser(),
 * which validates the session with Supabase Auth (never trust cookies alone).
 * Memoised per request.
 */
export const getAdminSession = cache(async (): Promise<AdminSession> => {
  if (!isSupabaseConfigured) return { status: "unconfigured" };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { status: "anonymous" };

  const { data: admin } = await supabase
    .from("admin_users")
    .select("full_name, role, is_active")
    .eq("id", user.id)
    .maybeSingle();

  if (!admin || !admin.is_active) return { status: "not_admin", email: user.email ?? null };

  return {
    status: "admin",
    admin: {
      userId: user.id,
      email: user.email ?? null,
      fullName: admin.full_name,
      role: admin.role,
    },
  };
});

/**
 * For admin pages and server actions. Redirects anonymous users to login and
 * users without an allowed role to the access-denied view.
 */
export async function requireAdmin(roles?: readonly AdminRole[]): Promise<CurrentAdmin> {
  const session = await getAdminSession();
  if (session.status === "unconfigured" || session.status === "anonymous") {
    redirect("/admin/login");
  }
  if (session.status === "not_admin") redirect("/admin/login?error=no_access");
  if (roles && !roles.includes(session.admin.role)) redirect("/admin?error=forbidden");
  return session.admin;
}

export function hasRole(admin: CurrentAdmin, roles: readonly AdminRole[]) {
  return roles.includes(admin.role);
}
