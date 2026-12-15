import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeading, Section } from "@/features/admin/components/form-kit";
import { AdminUserForm, InviteForm } from "@/features/admin/components/settings-forms";
import { StatusBadge } from "@/features/admin/components/status-badge";
import { roleLabels, SETTINGS_ROLES } from "@/features/admin/navigation";
import { getAdminUsers } from "@/features/admin/settings/queries";
import { grantableRoles } from "@/features/admin/settings/schemas";
import { requireAdmin } from "@/lib/auth/guards";

export const metadata: Metadata = { title: "Admin users" };

const dateTime = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Kolkata",
});

async function Users() {
  const me = await requireAdmin(SETTINGS_ROLES);
  const users = await getAdminUsers();
  const roles = grantableRoles(me.role);

  return (
    <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
      <Section
        title="Team"
        description="Each person signs in with their own email and password. Roles decide what they can see and change."
      >
        <ul className="divide-y">
          {users.map((u) => {
            const isSelf = u.id === me.userId;
            // Only owners can manage owners (also enforced by the database).
            const editable = u.role !== "owner" || me.role === "owner";
            const badge = !u.isActive
              ? { status: "inactive", label: "Suspended" }
              : u.invitePending
                ? { status: "draft", label: "Invited" }
                : { status: "active", label: "Active" };
            return (
              <li key={u.id} className="py-3">
                <details>
                  <summary className="flex cursor-pointer flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="font-medium text-navy">
                      {u.fullName}
                      {isSelf ? " (you)" : ""}
                    </span>
                    <span className="text-sm text-muted-foreground">{u.email ?? "—"}</span>
                    <span className="text-sm">{roleLabels[u.role]}</span>
                    <StatusBadge status={badge.status} label={badge.label} />
                    <span className="ml-auto text-xs text-muted-foreground">
                      {u.lastSignInAt
                        ? `Last sign-in ${dateTime.format(new Date(u.lastSignInAt))}`
                        : "Never signed in"}
                    </span>
                  </summary>
                  <div className="mt-4">
                    {editable ? (
                      <AdminUserForm
                        user={u}
                        roles={roles}
                        isSelf={isSelf}
                        canRemove={me.role === "owner"}
                      />
                    ) : (
                      <p className="text-sm text-muted-foreground">
                        Only an owner can change an owner&apos;s account.
                      </p>
                    )}
                  </div>
                </details>
              </li>
            );
          })}
        </ul>
      </Section>
      <Section
        title="Invite someone"
        description="They receive an email to set a password, then sign in at /admin/login."
      >
        <InviteForm roles={roles} />
      </Section>
    </div>
  );
}

export default function UsersPage() {
  return (
    <div className="space-y-6">
      <PageHeading
        eyebrow="Administration"
        title="Admin users"
        description="Owners and administrators manage the team. Every change is recorded in the audit log."
      />
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <Users />
      </Suspense>
    </div>
  );
}
