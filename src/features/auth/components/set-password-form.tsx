"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, Loader2 } from "lucide-react";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { setPasswordAction } from "../actions";
import { setPasswordSchema, type SetPasswordInput } from "../schemas";

export function SetPasswordForm() {
  const [serverError, setServerError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const form = useForm<SetPasswordInput>({
    resolver: zodResolver(setPasswordSchema),
    defaultValues: { password: "", confirm: "" },
  });
  const { errors } = form.formState;

  const onSubmit = form.handleSubmit((values) => {
    setServerError(null);
    startTransition(async () => {
      const result = await setPasswordAction(values);
      if (result && !result.ok)
        setServerError(result.message ?? "Please check the highlighted fields.");
    });
  });

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      {serverError ? (
        <Alert variant="destructive" role="alert">
          <AlertCircle aria-hidden="true" />
          <AlertDescription>{serverError}</AlertDescription>
        </Alert>
      ) : null}
      {(["password", "confirm"] as const).map((field) => (
        <div key={field} className="space-y-2">
          <Label htmlFor={field}>
            {field === "password" ? "New password" : "Confirm password"}
          </Label>
          <Input
            id={field}
            type="password"
            autoComplete="new-password"
            aria-invalid={Boolean(errors[field])}
            aria-describedby={errors[field] ? `${field}-error` : undefined}
            {...form.register(field)}
          />
          {errors[field] ? (
            <p id={`${field}-error`} className="text-sm text-destructive">
              {errors[field]?.message}
            </p>
          ) : null}
        </div>
      ))}
      <p className="text-xs text-muted-foreground">
        At least 12 characters with upper- and lowercase letters and a number.
      </p>
      <Button type="submit" className="h-11 w-full" disabled={pending}>
        {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
        Save password
      </Button>
    </form>
  );
}
