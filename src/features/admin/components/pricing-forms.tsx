"use client";

import { Trash2 } from "lucide-react";
import { useState } from "react";
import type { MakingCharge } from "@/features/pricing/calculate";
import {
  correctSilverRate,
  deletePriceComponent,
  deletePurityGrade,
  deleteSilverRate,
  enterSilverRates,
  saveCategoryMaking,
  savePriceComponent,
  savePricingSettings,
  saveProductPricing,
  savePurityGrade,
} from "../pricing/actions";
import type { AdminPriceComponent, AdminPurityGrade, PricingSettings } from "../pricing/queries";
import {
  COMPONENT_BASE_LABELS,
  COMPONENT_BASES,
  DISPLAY_MODE_LABELS,
  DISPLAY_MODES,
  MAKING_TYPE_LABELS,
  MAKING_TYPES,
  ROUNDING,
  ROUNDING_LABELS,
} from "../pricing/schemas";
import { ActionForm, Checkbox, Field, InlineAction, inputClass, SubmitButton } from "./form-kit";

const money = (v: number | null | undefined) => (v === null || v === undefined ? "" : String(v));

/**
 * Ref for a controlled select: when its form is reset (e.g. after "Add"),
 * restore the React state too, or the select would keep the old choice.
 */
const onFormReset = (reset: () => void) => (el: HTMLSelectElement | null) => {
  const form = el?.form;
  if (!form) return;
  form.addEventListener("reset", reset);
  return () => form.removeEventListener("reset", reset);
};

/** Delete button kept outside the edit form: forms cannot be nested. */
function DeleteRow({ children }: { children: React.ReactNode }) {
  return <div className="mt-3 flex justify-end border-t pt-3">{children}</div>;
}

// ---------------------------------------------------------------------------
// Making charge pair (used by categories, products and sizes)
// ---------------------------------------------------------------------------

export function MakingFields({
  value,
  inheritLabel,
}: {
  value: MakingCharge | null;
  /** Text for the empty choice, e.g. "Use the category default (₹12/g)". */
  inheritLabel: string;
}) {
  const [type, setType] = useState<string>(value?.type ?? "");
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field name="making_charge_type" label="Making charge">
        {(p) => (
          <select
            {...p}
            className={inputClass}
            value={type}
            onChange={(e) => setType(e.target.value)}
            ref={onFormReset(() => setType(value?.type ?? ""))}
          >
            <option value="">{inheritLabel}</option>
            {MAKING_TYPES.map((t) => (
              <option key={t} value={t}>
                {MAKING_TYPE_LABELS[t]}
              </option>
            ))}
          </select>
        )}
      </Field>
      <Field
        name="making_charge_value"
        label={type === "per_gram" ? "Amount (₹ per gram)" : "Amount (₹)"}
      >
        {(p) =>
          type ? (
            <input
              key="amount"
              {...p}
              inputMode="decimal"
              defaultValue={money(value?.value)}
              className={inputClass}
            />
          ) : (
            <input key="inherit" {...p} disabled value="" placeholder="—" className={inputClass} />
          )
        }
      </Field>
    </div>
  );
}

export function CategoryMakingForm({ id, making }: { id: string; making: MakingCharge | null }) {
  return (
    <ActionForm action={saveCategoryMaking} className="flex flex-wrap items-end gap-3">
      <input type="hidden" name="id" value={id} />
      <div className="min-w-0 flex-1">
        <MakingFields value={making} inheritLabel="No default" />
      </div>
      <SubmitButton>Save</SubmitButton>
    </ActionForm>
  );
}

export function ProductPricingForm({
  id,
  displayMode,
  making,
  inheritLabel,
}: {
  id: string;
  displayMode: (typeof DISPLAY_MODES)[number];
  making: MakingCharge | null;
  inheritLabel: string;
}) {
  return (
    <ActionForm action={saveProductPricing} className="space-y-5">
      <input type="hidden" name="id" value={id} />
      <fieldset>
        <legend className="text-sm font-medium text-navy">Price on the website</legend>
        <div className="mt-2 space-y-2 text-sm">
          {DISPLAY_MODES.map((m) => (
            <label key={m} className="flex items-center gap-2">
              <input
                type="radio"
                name="price_display_mode"
                value={m}
                defaultChecked={displayMode === m}
                className="size-4 accent-navy"
              />
              {DISPLAY_MODE_LABELS[m]}
            </label>
          ))}
        </div>
      </fieldset>
      <MakingFields value={making} inheritLabel={inheritLabel} />
      <div className="flex justify-end">
        <SubmitButton>Save pricing</SubmitButton>
      </div>
    </ActionForm>
  );
}

// ---------------------------------------------------------------------------
// Purity grades
// ---------------------------------------------------------------------------

export function PurityGradeForm({ grade }: { grade?: AdminPurityGrade }) {
  return (
    <>
      <ActionForm action={savePurityGrade} resetOnSuccess={!grade} className="space-y-4">
        {grade ? <input type="hidden" name="id" value={grade.id} /> : null}
        <div className="grid gap-4 sm:grid-cols-3">
          <Field name="code" label="Fineness code" required hint="e.g. 999.9, 999 or 925">
            {(p) => <input {...p} defaultValue={grade?.code} className={inputClass} />}
          </Field>
          <Field name="purity_percent" label="Purity %" required hint="e.g. 99.99">
            {(p) => (
              <input
                {...p}
                inputMode="decimal"
                defaultValue={grade ? String(grade.purityPercent) : ""}
                className={inputClass}
              />
            )}
          </Field>
          <Field name="sort_order" label="Order">
            {(p) => (
              <input
                {...p}
                inputMode="numeric"
                defaultValue={String(grade?.sortOrder ?? 0)}
                className={inputClass}
              />
            )}
          </Field>
        </div>
        <Field
          name="label"
          label="Label"
          required
          hint="Shown to admins, e.g. “Fine silver 999.9”."
        >
          {(p) => (
            <input {...p} defaultValue={grade?.label} maxLength={80} className={inputClass} />
          )}
        </Field>
        <Checkbox
          name="is_active"
          label="Active"
          hint="Only active grades can be chosen for products and get daily rates."
          defaultChecked={grade?.isActive ?? true}
        />
        <div className="flex justify-end">
          <SubmitButton>{grade ? "Save grade" : "Add grade"}</SubmitButton>
        </div>
      </ActionForm>
      {grade && grade.productCount === 0 && grade.rateCount === 0 ? (
        <DeleteRow>
          <InlineAction
            action={deletePurityGrade}
            fields={{ id: grade.id }}
            label="Delete grade"
            icon={<Trash2 aria-hidden="true" />}
            variant="destructive"
            confirm={`Delete purity grade ${grade.code}?`}
          />
        </DeleteRow>
      ) : null}
    </>
  );
}

// ---------------------------------------------------------------------------
// Silver rates
// ---------------------------------------------------------------------------

export function RateEntryForm({
  today,
  grades,
}: {
  today: string;
  grades: {
    id: string;
    code: string;
    label: string;
    lastRate: number | null;
    lastDate: string | null;
  }[];
}) {
  return (
    <ActionForm action={enterSilverRates} resetOnSuccess className="space-y-4">
      <Field name="effective_date" label="Rate date" required hint="Indian Standard Time.">
        {(p) => (
          <input {...p} type="date" defaultValue={today} max={today} className={inputClass} />
        )}
      </Field>
      <div className="space-y-3">
        {grades.map((g) => (
          <div key={g.id}>
            <input type="hidden" name="grade_ids[]" value={g.id} />
            <Field
              name={`rate_${g.id}`}
              label={`${g.code} — ₹ per gram`}
              hint={
                g.lastRate !== null
                  ? `Last: ₹${g.lastRate.toFixed(2)} on ${g.lastDate}. Leave empty to skip.`
                  : "No rate entered yet. Leave empty to skip."
              }
            >
              {(p) => (
                <input
                  {...p}
                  name="rates[]"
                  inputMode="decimal"
                  placeholder="e.g. 95.50"
                  className={inputClass}
                />
              )}
            </Field>
          </div>
        ))}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field name="source" label="Source" hint="Where the rate came from, e.g. Hupari market.">
          {(p) => <input {...p} maxLength={120} className={inputClass} />}
        </Field>
        <Field name="notes" label="Notes">
          {(p) => <input {...p} maxLength={500} className={inputClass} />}
        </Field>
      </div>
      <div className="flex justify-end">
        <SubmitButton>Save rates</SubmitButton>
      </div>
    </ActionForm>
  );
}

export function RateCorrectionForm({
  id,
  rate,
  label,
}: {
  id: string;
  rate: number;
  label: string;
}) {
  return (
    <details className="text-sm">
      <summary className="cursor-pointer text-navy hover:underline">Correct</summary>
      <ActionForm action={correctSilverRate} className="mt-3 space-y-3">
        <input type="hidden" name="id" value={id} />
        <Field name="rate_per_gram" label={`Correct rate for ${label} (₹/g)`} required>
          {(p) => (
            <input
              {...p}
              inputMode="decimal"
              defaultValue={rate.toFixed(2)}
              className={inputClass}
            />
          )}
        </Field>
        <Field
          name="notes"
          label="Reason for correction"
          hint="Added to the rate's notes. Leave empty to keep the notes as they are."
        >
          {(p) => <input {...p} maxLength={500} className={inputClass} />}
        </Field>
        <div className="flex justify-end">
          <SubmitButton>Save correction</SubmitButton>
        </div>
      </ActionForm>
      <DeleteRow>
        <InlineAction
          action={deleteSilverRate}
          fields={{ id }}
          label="Delete rate"
          icon={<Trash2 aria-hidden="true" />}
          variant="destructive"
          confirm={`Delete the rate for ${label}? Prices fall back to the previous rate.`}
        />
      </DeleteRow>
    </details>
  );
}

// ---------------------------------------------------------------------------
// Taxes, charges and settings
// ---------------------------------------------------------------------------

export function PriceComponentForm({ component }: { component?: AdminPriceComponent }) {
  const [method, setMethod] = useState<string>(component?.method ?? "percent");
  return (
    <>
      <ActionForm action={savePriceComponent} resetOnSuccess={!component} className="space-y-4">
        {component ? <input type="hidden" name="id" value={component.id} /> : null}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field name="name" label="Name" required hint="Shown to visitors in the price breakup.">
            {(p) => (
              <input {...p} defaultValue={component?.name} maxLength={120} className={inputClass} />
            )}
          </Field>
          <Field name="code" label="Code" required hint="e.g. GST_SILVER, HALLMARK">
            {(p) => (
              <input
                {...p}
                defaultValue={component?.code}
                maxLength={40}
                className={`${inputClass} font-mono uppercase`}
              />
            )}
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field name="kind" label="Type" required>
            {(p) => (
              <select {...p} defaultValue={component?.kind ?? "tax"} className={inputClass}>
                <option value="tax">Tax (added last)</option>
                <option value="charge">Other charge</option>
              </select>
            )}
          </Field>
          <Field name="method" label="Calculated as" required>
            {(p) => (
              <select
                {...p}
                value={method}
                onChange={(e) => setMethod(e.target.value)}
                ref={onFormReset(() => setMethod(component?.method ?? "percent"))}
                className={inputClass}
              >
                <option value="percent">Percentage</option>
                <option value="fixed">Fixed amount (₹)</option>
              </select>
            )}
          </Field>
          <Field name="value" label={method === "percent" ? "Percent (%)" : "Amount (₹)"} required>
            {(p) => (
              <input
                {...p}
                inputMode="decimal"
                defaultValue={money(component?.value)}
                className={inputClass}
              />
            )}
          </Field>
        </div>
        {method === "percent" ? (
          <Field name="base" label="Percentage of" required>
            {(p) => (
              <select {...p} defaultValue={component?.base ?? "subtotal"} className={inputClass}>
                {COMPONENT_BASES.map((b) => (
                  <option key={b} value={b}>
                    {COMPONENT_BASE_LABELS[b]}
                  </option>
                ))}
              </select>
            )}
          </Field>
        ) : (
          <input type="hidden" name="base" value="subtotal" />
        )}
        <div className="grid gap-4 sm:grid-cols-3">
          <Field name="valid_from" label="Valid from" hint="Optional.">
            {(p) => (
              <input
                {...p}
                type="date"
                defaultValue={component?.validFrom ?? ""}
                className={inputClass}
              />
            )}
          </Field>
          <Field name="valid_to" label="Valid until" hint="Optional.">
            {(p) => (
              <input
                {...p}
                type="date"
                defaultValue={component?.validTo ?? ""}
                className={inputClass}
              />
            )}
          </Field>
          <Field name="sort_order" label="Order" hint="Within its type.">
            {(p) => (
              <input
                {...p}
                inputMode="numeric"
                defaultValue={String(component?.sortOrder ?? 0)}
                className={inputClass}
              />
            )}
          </Field>
        </div>
        <Checkbox name="is_active" label="Active" defaultChecked={component?.isActive ?? true} />
        <div className="flex justify-end">
          <SubmitButton>{component ? "Save" : "Add"}</SubmitButton>
        </div>
      </ActionForm>
      {component ? (
        <DeleteRow>
          <InlineAction
            action={deletePriceComponent}
            fields={{ id: component.id }}
            label="Delete"
            icon={<Trash2 aria-hidden="true" />}
            variant="destructive"
            confirm={`Delete “${component.name}”? To pause it instead, untick Active.`}
          />
        </DeleteRow>
      ) : null}
    </>
  );
}

export function PricingSettingsForm({ settings }: { settings: PricingSettings }) {
  return (
    <ActionForm action={savePricingSettings} className="space-y-4">
      <Checkbox
        name="prices_globally_enabled"
        label="Show calculated prices on the website"
        hint="Master switch. When off, every product shows “Request latest price”."
        defaultChecked={settings.pricesEnabled}
      />
      <Checkbox
        name="show_price_breakup"
        label="Show the price breakup to visitors"
        hint="Silver value, making charge, charges and taxes."
        defaultChecked={settings.showBreakup}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field name="price_rounding" label="Round the final price">
          {(p) => (
            <select {...p} defaultValue={settings.rounding} className={inputClass}>
              {ROUNDING.map((r) => (
                <option key={r} value={r}>
                  {ROUNDING_LABELS[r]}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field
          name="rate_staleness_days"
          label="Hide prices when the rate is older than (days)"
          hint="0 = only today's rate is used."
        >
          {(p) => (
            <input
              {...p}
              inputMode="numeric"
              defaultValue={String(settings.staleDays)}
              className={inputClass}
            />
          )}
        </Field>
      </div>
      <Field name="default_price_display_mode" label="Price display for new products">
        {(p) => (
          <select {...p} defaultValue={settings.defaultDisplayMode} className={inputClass}>
            {DISPLAY_MODES.map((m) => (
              <option key={m} value={m}>
                {DISPLAY_MODE_LABELS[m]}
              </option>
            ))}
          </select>
        )}
      </Field>
      <div className="flex justify-end">
        <SubmitButton>Save settings</SubmitButton>
      </div>
    </ActionForm>
  );
}
