"use client";

import { Trash2 } from "lucide-react";
import { useState } from "react";
import { deleteCategory, deleteCollection, saveCategory, saveCollection } from "../catalog/actions";
import type { AdminCategory, AdminCollection } from "../catalog/queries";
import { LOCALE_LABELS, LOCALES, slugify } from "../catalog/schemas";
import {
  ActionForm,
  Checkbox,
  Field,
  inputClass,
  InlineAction,
  LanguageTabs,
  Section,
  SubmitButton,
  textareaClass,
} from "./form-kit";

type Props =
  | {
      kind: "category";
      item?: AdminCategory;
      parents: { id: string; name: string }[];
    }
  | { kind: "collection"; item?: AdminCollection };

/** Create/edit form shared by categories and collections. */
export function TaxonomyForm(props: Props) {
  const { kind, item } = props;
  const [slug, setSlug] = useState(item?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(item));
  const tr = item?.translations ?? {};

  return (
    <div className="space-y-6">
      <ActionForm
        action={kind === "category" ? saveCategory : saveCollection}
        className="space-y-6"
      >
        {item ? <input type="hidden" name="id" value={item.id} /> : null}

        <Section
          title="Names and descriptions"
          description="English is required. Marathi and Hindi fall back to English on the site until filled in."
        >
          <LanguageTabs
            tabs={LOCALES.map((locale) => {
              const t = tr[locale];
              return {
                key: locale,
                label: LOCALE_LABELS[locale],
                complete: Boolean(t?.name),
                content: (
                  <div lang={locale} className="grid gap-4">
                    <Field
                      name={`translations.${locale}.name`}
                      label="Name"
                      required={locale === "en"}
                    >
                      {(p) => (
                        <input
                          {...p}
                          className={inputClass}
                          defaultValue={t?.name ?? ""}
                          maxLength={120}
                          onChange={
                            locale === "en" && !slugTouched
                              ? (e) => setSlug(slugify(e.target.value))
                              : undefined
                          }
                        />
                      )}
                    </Field>
                    {kind === "collection" ? (
                      <Field name={`translations.${locale}.tagline`} label="Tagline">
                        {(p) => (
                          <input
                            {...p}
                            className={inputClass}
                            maxLength={200}
                            defaultValue={
                              (t as AdminCollection["translations"]["en"])?.tagline ?? ""
                            }
                          />
                        )}
                      </Field>
                    ) : null}
                    <Field name={`translations.${locale}.description`} label="Description">
                      {(p) => (
                        <textarea
                          {...p}
                          rows={4}
                          className={textareaClass}
                          defaultValue={t?.description ?? ""}
                        />
                      )}
                    </Field>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <Field
                        name={`translations.${locale}.seo_title`}
                        label="Search title"
                        hint="Up to 70 characters. Leave empty to use the name."
                      >
                        {(p) => (
                          <input
                            {...p}
                            className={inputClass}
                            maxLength={70}
                            defaultValue={t?.seo_title ?? ""}
                          />
                        )}
                      </Field>
                      <Field
                        name={`translations.${locale}.seo_description`}
                        label="Search description"
                        hint="Up to 170 characters."
                      >
                        {(p) => (
                          <input
                            {...p}
                            className={inputClass}
                            maxLength={170}
                            defaultValue={t?.seo_description ?? ""}
                          />
                        )}
                      </Field>
                    </div>
                  </div>
                ),
              };
            })}
          />
        </Section>

        <Section title="Settings">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              name="slug"
              label="URL slug"
              required
              hint={
                kind === "category"
                  ? "Used in product filters, e.g. anklets."
                  : `Page address: /collections/${slug || "…"}`
              }
            >
              {(p) => (
                <input
                  {...p}
                  className={inputClass}
                  value={slug}
                  onChange={(e) => {
                    setSlugTouched(true);
                    setSlug(e.target.value);
                  }}
                  maxLength={80}
                  autoCapitalize="none"
                  spellCheck={false}
                />
              )}
            </Field>
            {props.kind === "category" ? (
              <Field name="parent_id" label="Parent category" hint="Optional, for sub-categories.">
                {(p) => (
                  <select {...p} className={inputClass} defaultValue={props.item?.parentId ?? ""}>
                    <option value="">— None (top level) —</option>
                    {props.parents
                      .filter((c) => c.id !== props.item?.id)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                  </select>
                )}
              </Field>
            ) : null}
            <Field name="sort_order" label="Display order" hint="Lower numbers appear first.">
              {(p) => (
                <input
                  {...p}
                  type="number"
                  inputMode="numeric"
                  className={inputClass}
                  defaultValue={item?.sortOrder ?? 0}
                />
              )}
            </Field>
          </div>
          <div className="mt-5">
            <Checkbox
              name="is_active"
              label="Show on the website"
              hint="Inactive items are hidden from visitors but kept here."
              defaultChecked={item ? item.isActive : true}
            />
          </div>
        </Section>

        <div className="flex justify-end">
          <SubmitButton>{item ? "Save changes" : `Create ${kind}`}</SubmitButton>
        </div>
      </ActionForm>

      {item ? (
        <Section
          title="Delete"
          description={`Only possible when no products${kind === "category" ? " or sub-categories" : ""} use this ${kind}. Otherwise, mark it inactive.`}
          className="border-destructive/30"
        >
          <InlineAction
            action={kind === "category" ? deleteCategory : deleteCollection}
            fields={{ id: item.id }}
            label={`Delete ${kind}`}
            icon={<Trash2 aria-hidden="true" />}
            variant="destructive"
            confirm={`Delete this ${kind} permanently?`}
          />
        </Section>
      ) : null}
    </div>
  );
}
