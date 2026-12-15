import type { Metadata } from "next";
import { Suspense } from "react";
import { Emblem } from "@/components/brand/logo";
import { Skeleton } from "@/components/ui/skeleton";
import { LoginForm } from "@/features/auth/components/login-form";
import { isSupabaseConfigured } from "@/lib/env";

export const metadata: Metadata = { title: "Sign in" };

export default function AdminLoginPage() {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <aside className="bg-jaali hidden flex-col items-center justify-center gap-6 p-12 text-ivory lg:flex">
        <Emblem className="h-40" title="" />
        <p className="font-heading text-3xl tracking-[0.2em] uppercase">Ratnai</p>
        <p className="eyebrow text-gold">Back-office</p>
      </aside>
      <main className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <Emblem tone="navy" className="mx-auto mb-6 h-16 lg:hidden" title="" />
          <h1 className="font-heading text-3xl font-semibold text-navy">Sign in</h1>
          <p className="mt-2 mb-8 text-sm text-muted-foreground">
            Authorised Ratnai Ornaments staff only. Accounts are created by invitation.
          </p>
          {!isSupabaseConfigured ? (
            <p className="mb-6 rounded-sm border border-gold/50 bg-accent p-3 text-sm text-navy">
              Supabase is not configured in this environment yet. Sign-in will work once the
              Supabase URL and publishable key are set in <code>.env.local</code>.
            </p>
          ) : null}
          <Suspense fallback={<Skeleton className="h-56 w-full" />}>
            <LoginForm />
          </Suspense>
        </div>
      </main>
    </div>
  );
}
