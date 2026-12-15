"use client";

import { Trash2 } from "lucide-react";
import { useState } from "react";
import { IMAGE_RULES, LOCALE_LABELS, LOCALES } from "../catalog/schemas";
import { deleteBanner, saveBanner } from "../content/actions";
import type { AdminBanner } from "../content/banners";
import {
  BANNER_IMAGE_RULES,
  BANNER_PLACEMENT_LABELS,
  BANNER_PLACEMENTS,
  toIstInput,
} from "../content/schemas";
import {
  ActionForm,
  Checkbox,
  Field,
  InlineAction,
  inputClass,
  LanguageTabs,
  SubmitButton,
} from "./form-kit";

const fileClass =
  "block w-full text-sm file:mr-3 file:h-9 file:cursor-pointer file:rounded-md file:border-0 file:bg-navy file:px-3 file:text-sm file:text-ivory";

function ImageInput({
  name,
  label,
  hint,
  current,
  required,
}: {
  name: string;
  label: string;
  hint: string;
  current: string | null;
  required?: boolean;
}) {
  const [preview, setPreview] = useState<string | null>(null);
  const shown = preview ?? current;
  return (
    <div className="flex flex-wrap items-start gap-4">
      {shown ? (
        // eslint-disable-next-line @next/next/no-img-element -- admin preview of an uploaded or chosen file
        <img src={shown} alt="" className="h-20 w-36 rounded-md border object-cover" />
      ) : null}
      <Field name={name} label={label} hint={hint} required={required} className="min-w-60 flex-1">
        {(p) => (
          <input
            {...p}
            type="file"
            accept={IMAGE_RULES.accept}
            className={fileClass}
            onChange={(e) => {
              const f = e.target.files?.[0];
              setPreview((old) => {
                if (old) URL.revokeObjectURL(old);
                return f ? URL.createObjectURL(f) : null;
              });
            }}
          />
        )}
      </Field>
    </div>
  );
}

export function BannerForm({ banner }: { banner?: AdminBanner }) {
  const tr = banner?.translations ?? {};
  return (
    <>
      <ActionForm action={saveBanner} resetOnSuccess={!banner} className="space-y-5">
        {banner ? <input type="hidden" name="id" value={banner.id} /> : null}
        <ImageInput
          name="image"
          label={banner ? "Replace image" : "Image"}
          required={!banner}
          current={banner?.imageUrl ?? null}
          hint={`JPG, PNG or WebP, at least ${BANNER_IMAGE_RULES.minDesktopWidth}px wide (about 1600 × 900 works well). Use the business's own photographs.`}
        />
        <ImageInput
          name="mobile_image"
          label="Phone image (optional)"
          current={banner?.mobileImageUrl ?? null}
          hint={`Taller crop for phones, at least ${BANNER_IMAGE_RULES.minMobileWidth}px wide. Without one, the main image is used.`}
        />
        {banner?.mobileImageUrl ? (
          <Checkbox name="remove_mobile_image" label="Remove the phone image" />
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field name="placement" label="Where">
            {(p) => (
              <select {...p} defaultValue={banner?.placement ?? "home"} className={inputClass}>
                {BANNER_PLACEMENTS.map((pl) => (
                  <option key={pl} value={pl}>
                    {BANNER_PLACEMENT_LABELS[pl]}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field
            name="link_href"
            label="Link"
            hint="A page on this site, e.g. /collections/kids, or https://…"
          >
            {(p) => (
              <input
                {...p}
                defaultValue={banner?.linkHref ?? ""}
                maxLength={500}
                className={inputClass}
              />
            )}
          </Field>
          <Field name="starts_at" label="Show from" hint="India time. Empty = straight away.">
            {(p) => (
              <input
                {...p}
                type="datetime-local"
                defaultValue={toIstInput(banner?.startsAt)}
                className={inputClass}
              />
            )}
          </Field>
          <Field name="ends_at" label="Show until" hint="India time. Empty = no end.">
            {(p) => (
              <input
                {...p}
                type="datetime-local"
                defaultValue={toIstInput(banner?.endsAt)}
                className={inputClass}
              />
            )}
          </Field>
          <Field name="sort_order" label="Order" hint="Lower numbers come first.">
            {(p) => (
              <input
                {...p}
                inputMode="numeric"
                defaultValue={String(banner?.sortOrder ?? 0)}
                className={inputClass}
              />
            )}
          </Field>
          <div className="flex items-end pb-2">
            <Checkbox
              name="is_active"
              label="Show on the website"
              defaultChecked={banner?.isActive ?? false}
            />
          </div>
        </div>

        <LanguageTabs
          tabs={LOCALES.map((locale) => {
            const t = tr[locale];
            return {
              key: locale,
              label: LOCALE_LABELS[locale],
              complete: locale === "en" ? Boolean(t?.alt_text) : Boolean(t),
              content: (
                <div lang={locale} className="grid gap-4 sm:grid-cols-2">
                  <Field name={`translations.${locale}.title`} label="Heading">
                    {(p) => (
                      <input
                        {...p}
                        defaultValue={t?.title ?? ""}
                        maxLength={120}
                        className={inputClass}
                      />
                    )}
                  </Field>
                  <Field
                    name={`translations.${locale}.cta_label`}
                    label="Button label"
                    hint="Needs a link."
                  >
                    {(p) => (
                      <input
                        {...p}
                        defaultValue={t?.cta_label ?? ""}
                        maxLength={40}
                        className={inputClass}
                      />
                    )}
                  </Field>
                  <Field
                    name={`translations.${locale}.subtitle`}
                    label="Text"
                    className="sm:col-span-2"
                  >
                    {(p) => (
                      <input
                        {...p}
                        defaultValue={t?.subtitle ?? ""}
                        maxLength={240}
                        className={inputClass}
                      />
                    )}
                  </Field>
                  <Field
                    name={`translations.${locale}.alt_text`}
                    label="Image description"
                    required={locale === "en"}
                    hint={
                      locale === "en"
                        ? "What the photo shows, for screen readers and search engines."
                        : "Empty = the English description."
                    }
                    className="sm:col-span-2"
                  >
                    {(p) => (
                      <input
                        {...p}
                        defaultValue={t?.alt_text ?? ""}
                        maxLength={200}
                        className={inputClass}
                      />
                    )}
                  </Field>
                </div>
              ),
            };
          })}
        />

        <div className="flex justify-end">
          <SubmitButton pendingText="Saving…">{banner ? "Save banner" : "Add banner"}</SubmitButton>
        </div>
      </ActionForm>
      {banner ? (
        <div className="mt-3 flex justify-end border-t pt-3">
          <InlineAction
            action={deleteBanner}
            fields={{ id: banner.id }}
            label="Delete banner"
            icon={<Trash2 aria-hidden="true" />}
            variant="destructive"
            confirm="Delete this banner and its images?"
          />
        </div>
      ) : null}
    </>
  );
}
