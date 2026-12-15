"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, CheckCircle2, Loader2, Paperclip } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import {
  useEffect,
  useId,
  useRef,
  useState,
  useTransition,
  type FormEvent,
  type ReactNode,
} from "react";
import { useForm, useWatch, type FieldPath } from "react-hook-form";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { submitEnquiry } from "../actions";
import {
  ATTACHMENT_RULES,
  CONTACT_PREFERENCES,
  enquirySchema,
  REQUIRED_BY_TYPE,
  TYPE_FIELDS,
  TYPES_WITH_ATTACHMENTS,
  type EnquiryData,
  type EnquiryFormValues,
  type EnquiryType,
  type SubmitEnquiryResult,
} from "../schema";
import { Turnstile } from "./turnstile";

type FormError = Extract<SubmitEnquiryResult, { status: "error" }>["code"] | "fixFields";
type FileProblem = "attachmentTooMany" | "attachmentTooLarge" | "attachmentType";

const controlClass = "h-11 bg-white text-base md:text-sm";
const nativeControlClass =
  "w-full rounded-lg border border-input bg-white px-2.5 text-base outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:text-sm";

const ACCEPTED_MIME = ATTACHMENT_RULES.accept.split(",");

function checkFiles(files: File[]): FileProblem | null {
  if (files.length > ATTACHMENT_RULES.maxFiles) return "attachmentTooMany";
  let total = 0;
  for (const f of files) {
    if (!ACCEPTED_MIME.includes(f.type)) return "attachmentType";
    if (f.size > ATTACHMENT_RULES.maxFileBytes) return "attachmentTooLarge";
    total += f.size;
  }
  return total > ATTACHMENT_RULES.maxTotalBytes ? "attachmentTooLarge" : null;
}

export function EnquiryForm({
  types,
  initialType,
  product,
  turnstileSiteKey,
}: {
  types: readonly EnquiryType[];
  initialType: EnquiryType;
  product?: { code: string; size?: string };
  turnstileSiteKey?: string;
}) {
  const t = useTranslations("Enquiry");
  const locale = useLocale();
  const uid = useId();
  const successRef = useRef<HTMLHeadingElement>(null);
  const errorRef = useRef<HTMLDivElement>(null);

  const [pending, startTransition] = useTransition();
  const [formError, setFormError] = useState<FormError | null>(null);
  const [success, setSuccess] = useState<{ reference: string | null; demo?: boolean } | null>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [fileProblem, setFileProblem] = useState<FileProblem | null>(null);
  const [turnstileReady, setTurnstileReady] = useState(false);
  const [turnstileReset, setTurnstileReset] = useState(0);

  const form = useForm<EnquiryFormValues, unknown, EnquiryData>({
    resolver: zodResolver(enquirySchema),
    shouldUnregister: true,
    defaultValues: {
      type: initialType,
      name: "",
      phone: "",
      email: "",
      preferredContact: "",
      message: "",
      consent: false,
      website: "",
      productCode: product?.code ?? "",
      size: product?.size ?? "",
    },
  });
  const { errors } = form.formState;
  const type = useWatch({ control: form.control, name: "type" }) as EnquiryType;
  const show = TYPE_FIELDS[type];
  const required = new Set(REQUIRED_BY_TYPE[type]);
  const allowsFiles = TYPES_WITH_ATTACHMENTS.includes(type);

  useEffect(() => {
    if (success) successRef.current?.focus();
  }, [success]);
  useEffect(() => {
    if (formError) errorRef.current?.focus();
  }, [formError]);

  const errorText = (name: FieldPath<EnquiryFormValues>) => {
    const key = errors[name]?.message;
    return key ? t(`errors.${key}` as "errors.required") : undefined;
  };

  /** Label + control + hint + error, wired together for screen readers. */
  const field = (
    name: FieldPath<EnquiryFormValues>,
    label: string,
    control: (aria: {
      id: string;
      "aria-invalid": boolean;
      "aria-describedby"?: string;
      "aria-required"?: boolean;
    }) => ReactNode,
    opts: { hint?: string; required?: boolean; className?: string } = {},
  ) => {
    const id = `${uid}-${name}`;
    const error = errorText(name);
    const describedBy =
      [opts.hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;
    return (
      <div className={cn("space-y-1.5", opts.className)}>
        <label htmlFor={id} className="block text-sm font-medium text-navy">
          {label}
          {opts.required ? (
            <span className="text-gold-deep">
              {" "}
              *<span className="sr-only"> ({t("requiredMark")})</span>
            </span>
          ) : null}
        </label>
        {control({
          id,
          "aria-invalid": Boolean(error),
          "aria-describedby": describedBy,
          ...(opts.required ? { "aria-required": true } : {}),
        })}
        {opts.hint ? (
          <p id={`${id}-hint`} className="text-xs text-muted-foreground">
            {opts.hint}
          </p>
        ) : null}
        {error ? (
          <p id={`${id}-error`} className="text-sm text-destructive">
            {error}
          </p>
        ) : null}
      </div>
    );
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    const formElement = event.currentTarget;
    return form.handleSubmit(
      (values) => {
        setFormError(null);
        if (fileProblem) return;
        if (turnstileSiteKey && !turnstileReady) {
          setFormError("verificationFailed");
          return;
        }
        const fd = new FormData(formElement);
        fd.set("consent", values.consent ? "true" : "false");
        fd.set("locale", locale);
        fd.delete("attachments");
        if (allowsFiles) for (const f of files) fd.append("attachments", f);

        startTransition(async () => {
          let result: SubmitEnquiryResult;
          try {
            result = await submitEnquiry(fd);
          } catch {
            result = { status: "error", code: "server" };
          }
          if (turnstileSiteKey) setTurnstileReset((n) => n + 1);

          if (result.status === "success") {
            setSuccess({ reference: result.reference, demo: result.demo });
            return;
          }
          if (result.status === "invalid") {
            let first = true;
            for (const [name, key] of Object.entries(result.fieldErrors)) {
              if (!key) continue;
              form.setError(
                name as FieldPath<EnquiryFormValues>,
                { message: key },
                { shouldFocus: first },
              );
              first = false;
            }
            setFormError("fixFields");
            return;
          }
          setFormError(result.code);
        });
      },
      () => setFormError(null),
    )(event);
  };

  if (success) {
    return (
      <div className="rounded-sm border border-gold/60 bg-white p-8 text-center" role="status">
        <CheckCircle2 aria-hidden="true" className="mx-auto size-12 text-gold-deep" />
        <h2
          ref={successRef}
          tabIndex={-1}
          className="mt-4 font-heading text-3xl font-semibold text-navy outline-none"
        >
          {t("success.title")}
        </h2>
        {success.reference ? (
          <p className="mt-4 text-charcoal/85">
            {t("success.reference")}{" "}
            <strong className="font-mono text-lg tracking-wide text-navy">
              {success.reference}
            </strong>
          </p>
        ) : null}
        <p className="mx-auto mt-3 max-w-md text-sm text-muted-foreground">{t("success.body")}</p>
        {success.demo ? (
          <p className="mx-auto mt-4 max-w-md rounded-sm bg-accent p-3 text-xs text-charcoal/80">
            {t("success.demo")}
          </p>
        ) : null}
        <Button
          type="button"
          variant="outline"
          className="mt-6 h-11"
          onClick={() => {
            form.reset();
            setFiles([]);
            setSuccess(null);
          }}
        >
          {t("success.another")}
        </Button>
      </div>
    );
  }

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      className="space-y-6 rounded-sm border border-border bg-white p-6 sm:p-8"
      aria-describedby={`${uid}-intro`}
    >
      <p id={`${uid}-intro`} className="text-sm text-muted-foreground">
        {t("intro")}
      </p>

      {formError ? (
        <Alert variant="destructive" ref={errorRef} tabIndex={-1} role="alert">
          <AlertCircle aria-hidden="true" />
          <AlertDescription>{t(`errors.${formError}`)}</AlertDescription>
        </Alert>
      ) : null}

      {types.length > 1 ? (
        field(
          "type",
          t("fields.type"),
          (aria) => (
            <select
              {...aria}
              className={cn(nativeControlClass, "h-11")}
              {...form.register("type", { onChange: () => form.clearErrors() })}
            >
              {types.map((value) => (
                <option key={value} value={value}>
                  {t(`types.${value}`)}
                </option>
              ))}
            </select>
          ),
          { hint: t(`typeHints.${type}`) },
        )
      ) : (
        <input type="hidden" {...form.register("type")} />
      )}

      {show.product && product ? (
        <div className="rounded-sm border border-gold/60 bg-accent/60 p-4 text-sm text-navy">
          {t("productContext", { code: product.code })}
          {product.size ? ` · ${t("fields.size")}: ${product.size}` : null}
          <input type="hidden" {...form.register("productCode")} />
          <input type="hidden" {...form.register("size")} />
          {errorText("productCode") ? (
            <p className="mt-1 text-destructive">{errorText("productCode")}</p>
          ) : null}
        </div>
      ) : null}

      <fieldset className="grid gap-5 sm:grid-cols-2">
        <legend className="sr-only">{t("contactLegend")}</legend>
        {field(
          "name",
          t("fields.name"),
          (aria) => (
            <Input
              {...aria}
              autoComplete="name"
              className={controlClass}
              {...form.register("name")}
            />
          ),
          { required: true, className: "sm:col-span-2" },
        )}
        {field(
          "phone",
          t("fields.phone"),
          (aria) => (
            <Input
              {...aria}
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              className={controlClass}
              {...form.register("phone")}
            />
          ),
          { hint: t("fields.phoneHint") },
        )}
        {field("email", t("fields.email"), (aria) => (
          <Input
            {...aria}
            type="email"
            autoComplete="email"
            className={controlClass}
            {...form.register("email")}
          />
        ))}
        <p className="-mt-2 text-xs text-muted-foreground sm:col-span-2">{t("contactHint")}</p>
        {field(
          "preferredContact",
          t("fields.preferredContact"),
          (aria) => (
            <select
              {...aria}
              className={cn(nativeControlClass, "h-11")}
              {...form.register("preferredContact")}
            >
              <option value="">{t("fields.preferredAny")}</option>
              {CONTACT_PREFERENCES.map((p) => (
                <option key={p} value={p}>
                  {t(`fields.preferred.${p}`)}
                </option>
              ))}
            </select>
          ),
          { className: "sm:col-span-2" },
        )}
      </fieldset>

      {show.business || show.quantity || show.productInterest || show.brandName || show.timeline ? (
        <fieldset className="grid gap-5 border-t border-border pt-6 sm:grid-cols-2">
          <legend className="sr-only">{t("detailsLegend")}</legend>
          {show.business ? (
            <>
              {field(
                "companyName",
                t("fields.companyName"),
                (aria) => (
                  <Input
                    {...aria}
                    autoComplete="organization"
                    className={controlClass}
                    {...form.register("companyName")}
                  />
                ),
                { required: required.has("companyName") },
              )}
              {field(
                "gstNumber",
                t("fields.gstNumber"),
                (aria) => (
                  <Input
                    {...aria}
                    autoCapitalize="characters"
                    className={cn(controlClass, "uppercase")}
                    {...form.register("gstNumber")}
                  />
                ),
                { hint: t("fields.gstHint") },
              )}
              {field(
                "city",
                t("fields.city"),
                (aria) => (
                  <Input
                    {...aria}
                    autoComplete="address-level2"
                    className={controlClass}
                    {...form.register("city")}
                  />
                ),
                { required: required.has("city") },
              )}
              {field("state", t("fields.state"), (aria) => (
                <Input
                  {...aria}
                  autoComplete="address-level1"
                  className={controlClass}
                  {...form.register("state")}
                />
              ))}
            </>
          ) : null}
          {show.brandName
            ? field("brandName", t("fields.brandName"), (aria) => (
                <Input {...aria} className={controlClass} {...form.register("brandName")} />
              ))
            : null}
          {show.productInterest
            ? field(
                "productInterest",
                t("fields.productInterest"),
                (aria) => (
                  <Input {...aria} className={controlClass} {...form.register("productInterest")} />
                ),
                {
                  required: required.has("productInterest"),
                  hint: t("fields.productInterestHint"),
                  className: show.brandName ? undefined : "sm:col-span-2",
                },
              )
            : null}
          {show.quantity
            ? field(
                "quantity",
                t("fields.quantity"),
                (aria) => (
                  <Input
                    {...aria}
                    inputMode="numeric"
                    className={controlClass}
                    {...form.register("quantity")}
                  />
                ),
                { required: required.has("quantity"), hint: t("fields.quantityHint") },
              )
            : null}
          {show.timeline
            ? field(
                "timeline",
                t("fields.timeline"),
                (aria) => (
                  <Input {...aria} className={controlClass} {...form.register("timeline")} />
                ),
                { hint: t("fields.timelineHint") },
              )
            : null}
        </fieldset>
      ) : null}

      {field(
        "message",
        t("fields.message"),
        (aria) => (
          <textarea
            {...aria}
            rows={6}
            maxLength={4000}
            placeholder={t(`messagePlaceholders.${type}`)}
            className={cn(nativeControlClass, "min-h-36 py-2 placeholder:text-muted-foreground")}
            {...form.register("message")}
          />
        ),
        { required: true },
      )}

      {allowsFiles ? (
        <div className="space-y-1.5">
          <label htmlFor={`${uid}-files`} className="block text-sm font-medium text-navy">
            {t("fields.attachments")}
          </label>
          <input
            id={`${uid}-files`}
            type="file"
            multiple
            accept={ATTACHMENT_RULES.accept}
            aria-describedby={`${uid}-files-hint${fileProblem ? ` ${uid}-files-error` : ""}`}
            aria-invalid={Boolean(fileProblem)}
            className="block w-full text-sm text-charcoal file:mr-4 file:h-10 file:cursor-pointer file:rounded-sm file:border-0 file:bg-navy file:px-4 file:text-sm file:font-medium file:text-ivory hover:file:bg-navy/90"
            onChange={(e) => {
              const selected = Array.from(e.target.files ?? []);
              setFiles(selected);
              setFileProblem(checkFiles(selected));
            }}
          />
          <p id={`${uid}-files-hint`} className="text-xs text-muted-foreground">
            {t("fields.attachmentsHint")}
          </p>
          {files.length ? (
            <ul className="space-y-1 text-sm text-charcoal/80">
              {files.map((f) => (
                <li key={`${f.name}-${f.size}`} className="flex items-center gap-2">
                  <Paperclip aria-hidden="true" className="size-3.5 text-gold-deep" />
                  <span className="truncate">{f.name}</span>
                  <span className="text-xs text-muted-foreground">
                    ({(f.size / 1024 / 1024).toFixed(1)} MB)
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
          {fileProblem ? (
            <p id={`${uid}-files-error`} className="text-sm text-destructive">
              {t(`errors.${fileProblem}`)}
            </p>
          ) : null}
        </div>
      ) : null}

      {/* Honeypot: hidden from people and assistive technology. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor={`${uid}-website`}>Website</label>
        <input
          id={`${uid}-website`}
          type="text"
          tabIndex={-1}
          autoComplete="off"
          {...form.register("website")}
        />
      </div>

      <div className="space-y-1.5">
        <label className="flex items-start gap-3 text-sm text-charcoal/85">
          <input
            type="checkbox"
            className="mt-0.5 size-5 shrink-0 accent-navy"
            aria-invalid={Boolean(errors.consent)}
            aria-describedby={errors.consent ? `${uid}-consent-error` : undefined}
            {...form.register("consent")}
          />
          <span>
            {t("fields.consent")}
            <span className="text-gold-deep">
              {" "}
              *<span className="sr-only"> ({t("requiredMark")})</span>
            </span>
          </span>
        </label>
        {errors.consent ? (
          <p id={`${uid}-consent-error`} className="text-sm text-destructive">
            {errorText("consent")}
          </p>
        ) : null}
      </div>

      {turnstileSiteKey ? (
        <Turnstile
          siteKey={turnstileSiteKey}
          language={locale}
          resetSignal={turnstileReset}
          onStatusChange={setTurnstileReady}
        />
      ) : null}

      <div className="flex flex-col gap-3 border-t border-border pt-6 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-muted-foreground">{t("privacyNote")}</p>
        <Button
          type="submit"
          disabled={pending}
          className="h-12 shrink-0 bg-navy px-8 text-base text-ivory hover:bg-navy/90"
        >
          {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
          {pending ? t("submitting") : t("submit")}
        </Button>
      </div>
    </form>
  );
}
