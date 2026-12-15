import type { Metadata } from "next";
import { Emblem } from "@/components/brand/logo";
import { SetPasswordForm } from "@/features/auth/components/set-password-form";

export const metadata: Metadata = { title: "Set your password" };

/** Reached from an invite or recovery email (via /auth/confirm); proxy requires a session. */
export default function SetPasswordPage() {
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="w-full max-w-sm">
        <Emblem tone="navy" className="mx-auto mb-6 h-16" title="" />
        <h1 className="font-heading text-3xl font-semibold text-navy">Set your password</h1>
        <p className="mt-2 mb-8 text-sm text-muted-foreground">
          Choose a strong password for your back-office account.
        </p>
        <SetPasswordForm />
      </div>
    </main>
  );
}
