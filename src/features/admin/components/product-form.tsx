"use client";

import { useState } from "react";
import { saveProduct } from "../catalog/actions";
import type { AdminProduct, PurityGradeOption } from "../catalog/queries";
import {
  AVAILABILITY,
  AVAILABILITY_LABELS,
  LOCALE_LABELS,
  LOCALES,
  PUBLISH_STATUSES,
  slugify,
} from "../catalog/schemas";
import {
  ActionForm,
  Checkbox,
  Field,
  inputClass,
  LanguageTabs,
  Section,
  SubmitButton,
  textareaClass,
} from "./form-kit";

const STATUS_HINTS: Record<(typeof PUBLISH_STATUSES)[number], string> = {
  draft: "Draft — only visible here.",
  published: "Published — visible on the website.",
  archived: "Archived — hidden from the website, kept for records.",
};

export function ProductForm({
  product,
  categories,
  collections,
  purityGrades,
}: {
  product?: AdminProduct;
  categories: { id: string; name: string; isActive: boolean }[];
  collections: { id: string; name: string; isActive: boolean }[];
  purityGrades: PurityGradeOption[];
}) {
  const [slug, setSlug] = useState(product?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(product));
  const [status, setStatus] = useState(product?.status ?? "draft");
  const tr = product?.translations ?? {};
  const num = (v: number | null | undefined) => (v === null || v === undefined ? "" : String(v));

  return (
    <ActionForm action={saveProduct} className="space-y-6">
      {product ? <input type="hidden" name="id" value={product.id} /> : null}

      <Section
        title="Names and descriptions"
        description="English is required. Marathi and Hindi fall back to English on the site until filled in."
      >
        <LanguageTabs
          tabs={LOCALES.map((locale) => {
            const t = tr[locale];
            const f = (k: string) => `translations.${locale}.${k}`;
            return {
              key: locale,
              label: LOCALE_LABELS[locale],
              complete: Boolean(t?.name),
              content: (
                <div lang={locale} className="grid gap-4">
                  <Field name={f("name")} label="Product name" required={locale === "en"}>
                    {(p) => (
                      <input
                        {...p}
                        className={inputClass}
                        maxLength={160}
                        defaultValue={t?.name ?? ""}
                        onChange={
                          locale === "en" && !slugTouched
                            ? (e) => setSlug(slugify(e.target.value))
                            : undefined
                        }
                      />
                    )}
                  </Field>
                  <Field
                    name={f("short_description")}
                    label="Short description"
                    hint="One line shown on product cards. Up to 300 characters."
                  >
                    {(p) => (
                      <input
                        {...p}
                        className={inputClass}
                        maxLength={300}
                        defaultValue={t?.short_description ?? ""}
                      />
                    )}
                  </Field>
                  <Field
                    name={f("description")}
                    label="Full description"
                    hint="Design, craft and occasion. Do not state purity here — use the purity fields, which only show once verified."
                  >
                    {(p) => (
                      <textarea
                        {...p}
                        rows={6}
                        className={textareaClass}
                        defaultValue={t?.description ?? ""}
                      />
                    )}
                  </Field>
                  <Field name={f("care_instructions")} label="Care instructions">
                    {(p) => (
                      <textarea
                        {...p}
                        rows={3}
                        className={textareaClass}
                        defaultValue={t?.care_instructions ?? ""}
                      />
                    )}
                  </Field>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field
                      name={f("seo_title")}
                      label="Search title"
                      hint="Up to 70 characters. Empty = product name."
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
                      name={f("seo_description")}
                      label="Search description"
                      hint="Up to 170 characters. Empty = short description."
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

      <div className="grid gap-6 xl:grid-cols-2">
        <Section title="Identity and grouping">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              name="code"
              label="Product code"
              required
              hint="Shown to customers and used in enquiries, e.g. RO-PAY-014."
            >
              {(p) => (
                <input
                  {...p}
                  className={`${inputClass} font-mono uppercase`}
                  maxLength={32}
                  defaultValue={product?.code ?? ""}
                  autoCapitalize="characters"
                  spellCheck={false}
                />
              )}
            </Field>
            <Field name="slug" label="URL slug" required hint={`/products/${slug || "…"}`}>
              {(p) => (
                <input
                  {...p}
                  className={`${inputClass} font-mono`}
                  maxLength={80}
                  value={slug}
                  onChange={(e) => {
                    setSlugTouched(true);
                    setSlug(e.target.value);
                  }}
                  autoCapitalize="none"
                  spellCheck={false}
                />
              )}
            </Field>
            <Field name="category_id" label="Category" className="sm:col-span-2">
              {(p) => (
                <select {...p} className={inputClass} defaultValue={product?.categoryId ?? ""}>
                  <option value="">— No category —</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                      {c.isActive ? "" : " (inactive)"}
                    </option>
                  ))}
                </select>
              )}
            </Field>
          </div>
          <fieldset className="mt-5">
            <legend className="text-sm font-medium text-navy">Collections</legend>
            <p className="text-xs text-muted-foreground">A product can be in several.</p>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {collections.map((c) => (
                <label key={c.id} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    name="collection_ids[]"
                    value={c.id}
                    defaultChecked={product?.collectionIds.includes(c.id)}
                    className="size-4 accent-navy"
                  />
                  {c.name}
                  {c.isActive ? null : (
                    <span className="text-xs text-muted-foreground">(inactive)</span>
                  )}
                </label>
              ))}
            </div>
          </fieldset>
        </Section>

        <Section
          title="Purity and weight"
          description="Purity is shown on the website only when a grade is chosen, ticked as verified, and the grade itself is active."
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field name="purity_grade_id" label="Purity grade" className="sm:col-span-2">
              {(p) => (
                <select {...p} className={inputClass} defaultValue={product?.purityGradeId ?? ""}>
                  <option value="">— Not specified —</option>
                  {purityGrades.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.label} ({g.code}){g.isActive ? "" : " — grade inactive, not shown"}
                    </option>
                  ))}
                </select>
              )}
            </Field>
            <div className="sm:col-span-2">
              <Checkbox
                name="purity_verified"
                label="Purity of this product has been verified"
                hint="Tick only after testing/hallmarking confirms it. Never assume purity."
                defaultChecked={product?.purityVerified}
              />
            </div>
            <Field name="gross_weight_g" label="Gross weight (g)" hint="Including stones/fittings.">
              {(p) => (
                <input
                  {...p}
                  inputMode="decimal"
                  className={inputClass}
                  defaultValue={num(product?.grossWeight)}
                />
              )}
            </Field>
            <Field name="net_weight_g" label="Net silver weight (g)">
              {(p) => (
                <input
                  {...p}
                  inputMode="decimal"
                  className={inputClass}
                  defaultValue={num(product?.netWeight)}
                />
              )}
            </Field>
            <Field
              name="weight_tolerance_note"
              label="Weight note"
              hint="e.g. “± 0.5 g per pair; handmade”."
              className="sm:col-span-2"
            >
              {(p) => (
                <input
                  {...p}
                  className={inputClass}
                  maxLength={120}
                  defaultValue={product?.weightToleranceNote ?? ""}
                />
              )}
            </Field>
          </div>
        </Section>
      </div>

      <Section
        title="Visibility and selling"
        description="Prices, making charges and price display are set up in the Pricing module (P5). Until then the site shows “Request latest price”."
      >
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field name="status" label="Status" hint={STATUS_HINTS[status]}>
            {(p) => (
              <select
                {...p}
                className={inputClass}
                value={status}
                onChange={(e) => setStatus(e.target.value as typeof status)}
              >
                {PUBLISH_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s[0].toUpperCase() + s.slice(1)}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field name="availability" label="Availability">
            {(p) => (
              <select
                {...p}
                className={inputClass}
                defaultValue={product?.availability ?? "made_to_order"}
              >
                {AVAILABILITY.map((a) => (
                  <option key={a} value={a}>
                    {AVAILABILITY_LABELS[a]}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field
            name="min_order_qty_wholesale"
            label="Wholesale minimum (pieces)"
            hint="Internal; not shown publicly."
          >
            {(p) => (
              <input
                {...p}
                inputMode="numeric"
                className={inputClass}
                defaultValue={num(product?.minOrderQtyWholesale)}
              />
            )}
          </Field>
          <Field name="sort_order" label="Display order" hint="Lower numbers appear first.">
            {(p) => (
              <input
                {...p}
                type="number"
                className={inputClass}
                defaultValue={product?.sortOrder ?? 0}
              />
            )}
          </Field>
        </div>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <Checkbox
            name="is_featured"
            label="Feature on the homepage"
            defaultChecked={product?.isFeatured}
          />
          <Checkbox
            name="is_customisable"
            label="Can be customised (size, design, name)"
            defaultChecked={product?.isCustomisable}
          />
        </div>
      </Section>

      <div className="sticky bottom-0 z-10 -mx-4 flex items-center justify-end gap-3 border-t bg-ivory/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        <SubmitButton>{product ? "Save product" : "Create product"}</SubmitButton>
      </div>
    </ActionForm>
  );
}
