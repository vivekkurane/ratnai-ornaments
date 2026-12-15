"use client";

import { AlertCircle, Loader2 } from "lucide-react";
import {
  createContext,
  useActionState,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  useTransition,
  type ReactNode,
} from "react";
import { useFormStatus } from "react-dom";
import { toast } from "sonner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { ActionState } from "../catalog/actions";

/** Shared field styling for native inputs in the back-office. */
export const inputClass =
  "h-10 w-full rounded-md border border-input bg-white px-3 text-sm outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 disabled:opacity-60";
export const textareaClass = cn(inputClass, "h-auto min-h-24 py-2");

type Action = (state: ActionState, formData: FormData) => Promise<ActionState>;

const FieldErrorsContext = createContext<Record<string, string>>({});
const PendingContext = createContext<boolean | null>(null);

/**
 * Server-action form with toast feedback and field errors. Errors are keyed by
 * dotted field name (e.g. `translations.en.name`), matching the input `name`.
 */
export function ActionForm({
  action,
  children,
  className,
  resetOnSuccess = false,
  ...rest
}: {
  action: Action;
  children: ReactNode;
  className?: string;
  resetOnSuccess?: boolean;
} & Omit<React.ComponentProps<"form">, "action" | "children">) {
  const [state, formAction] = useActionState(action, null);
  const [pending, startTransition] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);
  const alertRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!state) return;
    if (state.ok) {
      if (state.message) toast.success(state.message);
      if (resetOnSuccess) formRef.current?.reset();
    } else {
      alertRef.current?.focus();
      const first = Object.keys(state.fieldErrors ?? {})[0];
      if (first) {
        const el = formRef.current?.querySelector<HTMLElement>(`[name="${CSS.escape(first)}"]`);
        el?.closest<HTMLElement>("[data-tab-panel]")?.dispatchEvent(
          new CustomEvent("reveal", { bubbles: true }),
        );
      }
    }
  }, [state, resetOnSuccess]);

  return (
    // Submitted via a transition rather than `<form action>`: React resets a form
    // after its action runs, which would wipe the admin's input on a failed save.
    <form
      ref={formRef}
      noValidate
      className={className}
      {...rest}
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => formAction(data));
      }}
      aria-busy={pending}
    >
      {state && !state.ok && state.message ? (
        <Alert variant="destructive" ref={alertRef} tabIndex={-1} className="mb-5">
          <AlertCircle aria-hidden="true" />
          <AlertDescription>{state.message}</AlertDescription>
        </Alert>
      ) : null}
      <PendingContext.Provider value={pending}>
        <FieldErrorsContext.Provider value={state?.fieldErrors ?? {}}>
          {children}
        </FieldErrorsContext.Provider>
      </PendingContext.Provider>
    </form>
  );
}

/** Label, control, hint and error wired together for assistive technology. */
export function Field({
  name,
  label,
  hint,
  required,
  className,
  children,
}: {
  name: string;
  label: string;
  hint?: ReactNode;
  required?: boolean;
  className?: string;
  children: (props: {
    id: string;
    name: string;
    "aria-invalid"?: true;
    "aria-describedby"?: string;
    required?: boolean;
  }) => ReactNode;
}) {
  const id = useId();
  const error = useContext(FieldErrorsContext)[name];
  const describedBy =
    [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;
  return (
    <div className={cn("space-y-1.5", className)}>
      <label htmlFor={id} className="block text-sm font-medium text-navy">
        {label}
        {required ? (
          <span className="text-gold-deep" aria-hidden="true">
            {" "}
            *
          </span>
        ) : null}
      </label>
      {children({
        id,
        name,
        ...(error ? { "aria-invalid": true as const } : {}),
        "aria-describedby": describedBy,
        ...(required ? { required: true } : {}),
      })}
      {hint ? (
        <p id={`${id}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function Checkbox({
  name,
  label,
  hint,
  defaultChecked,
}: {
  name: string;
  label: string;
  hint?: string;
  defaultChecked?: boolean;
}) {
  const id = useId();
  return (
    <div className="flex items-start gap-3">
      <input
        id={id}
        type="checkbox"
        name={name}
        defaultChecked={defaultChecked}
        aria-describedby={hint ? `${id}-hint` : undefined}
        className="mt-0.5 size-4 shrink-0 accent-navy"
      />
      <div>
        <label htmlFor={id} className="text-sm font-medium text-navy">
          {label}
        </label>
        {hint ? (
          <p id={`${id}-hint`} className="text-xs text-muted-foreground">
            {hint}
          </p>
        ) : null}
      </div>
    </div>
  );
}

export function SubmitButton({
  children,
  pendingText = "Saving…",
  variant = "default",
  className,
}: {
  children: ReactNode;
  pendingText?: string;
  variant?: "default" | "outline" | "destructive";
  className?: string;
}) {
  const formStatus = useFormStatus();
  const pending = useContext(PendingContext) ?? formStatus.pending;
  return (
    <Button
      type="submit"
      variant={variant}
      disabled={pending}
      className={cn(variant === "default" && "bg-navy text-ivory hover:bg-navy/90", className)}
    >
      {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
      {pending ? pendingText : children}
    </Button>
  );
}

/**
 * Small one-click action (delete, set main image, move). Destructive actions
 * ask for confirmation first.
 */
export function InlineAction({
  action,
  fields,
  label,
  icon,
  confirm,
  variant = "outline",
  srLabel,
}: {
  action: Action;
  fields: Record<string, string>;
  label?: string;
  icon?: ReactNode;
  confirm?: string;
  variant?: "outline" | "ghost" | "destructive";
  srLabel?: string;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  useEffect(() => {
    if (!state) return;
    if (state.ok && state.message) toast.success(state.message);
    if (!state.ok && state.message) toast.error(state.message);
  }, [state]);

  return (
    <form
      action={formAction}
      onSubmit={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
    >
      {Object.entries(fields).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <Button
        type="submit"
        size="sm"
        variant={variant}
        disabled={pending}
        aria-label={srLabel}
        title={srLabel}
      >
        {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : icon}
        {label}
      </Button>
    </form>
  );
}

/**
 * Tabs whose panels stay mounted (hidden), so every language's fields are
 * submitted with the form. A panel with an error reveals itself.
 */
export function LanguageTabs({
  tabs,
}: {
  tabs: { key: string; label: string; complete: boolean; content: ReactNode }[];
}) {
  const [active, setActive] = useState(tabs[0]?.key);
  const baseId = useId();
  return (
    <div>
      <div role="tablist" aria-label="Language" className="flex flex-wrap gap-1 border-b">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            id={`${baseId}-${t.key}-tab`}
            aria-controls={`${baseId}-${t.key}`}
            aria-selected={active === t.key}
            onClick={() => setActive(t.key)}
            className={cn(
              "-mb-px flex items-center gap-2 border-b-2 px-4 py-2 text-sm transition-colors",
              active === t.key
                ? "border-gold-deep font-medium text-navy"
                : "border-transparent text-muted-foreground hover:text-navy",
            )}
          >
            {t.label}
            <span
              className={cn("size-2 rounded-full", t.complete ? "bg-emerald-600" : "bg-amber-500")}
              aria-label={t.complete ? "(filled in)" : "(missing)"}
            />
          </button>
        ))}
      </div>
      {tabs.map((t) => (
        <div
          key={t.key}
          id={`${baseId}-${t.key}`}
          role="tabpanel"
          aria-labelledby={`${baseId}-${t.key}-tab`}
          hidden={active !== t.key}
          data-tab-panel
          ref={(el) => {
            if (!el) return;
            const reveal = () => setActive(t.key);
            el.addEventListener("reveal", reveal);
            return () => el.removeEventListener("reveal", reveal);
          }}
          className="space-y-4 pt-5"
        >
          {t.content}
        </div>
      ))}
    </div>
  );
}

export function PageHeading({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        {eyebrow ? <p className="eyebrow text-gold-deep">{eyebrow}</p> : null}
        <h1 className="mt-1 font-heading text-3xl font-semibold text-navy">{title}</h1>
        {description ? (
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}

export function Section({
  title,
  description,
  children,
  className,
}: {
  title: string;
  description?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("rounded-lg border bg-white p-5 sm:p-6", className)}>
      <h2 className="font-heading text-xl font-semibold text-navy">{title}</h2>
      {description ? <p className="mt-1 text-sm text-muted-foreground">{description}</p> : null}
      <div className="mt-5">{children}</div>
    </section>
  );
}
