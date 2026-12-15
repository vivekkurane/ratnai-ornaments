"use client";

import { useState } from "react";
import { recordStockMovement } from "../catalog/actions";
import type { InventoryRow } from "../catalog/queries";
import { STOCK_REASON_LABELS, STOCK_REASONS, type StockReason } from "../catalog/schemas";
import { ActionForm, Field, inputClass, SubmitButton } from "./form-kit";

/** Records a stock change. Stock is never typed in directly — only changed by movements. */
export function StockForm({
  variants,
  defaultVariantId,
}: {
  variants: InventoryRow[];
  defaultVariantId?: string;
}) {
  const [reason, setReason] = useState<StockReason>("production");
  const [variantId, setVariantId] = useState(defaultVariantId ?? "");
  const current = variants.find((v) => v.variantId === variantId);

  const byProduct = new Map<string, InventoryRow[]>();
  for (const v of variants) {
    const key = `${v.productCode} — ${v.productName}`;
    byProduct.set(key, [...(byProduct.get(key) ?? []), v]);
  }

  return (
    <ActionForm action={recordStockMovement} resetOnSuccess className="space-y-4">
      <Field name="variant_id" label="Product size" required>
        {(p) => (
          <select
            {...p}
            className={inputClass}
            value={variantId}
            onChange={(e) => setVariantId(e.target.value)}
          >
            <option value="">— Choose —</option>
            {[...byProduct.entries()].map(([product, rows]) => (
              <optgroup key={product} label={product}>
                {rows.map((v) => (
                  <option key={v.variantId} value={v.variantId}>
                    {v.sku}
                    {v.label ? ` (${v.label})` : ""} — in stock: {v.stockQty}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        )}
      </Field>
      {current ? (
        <p className="text-sm text-muted-foreground" role="status">
          Current stock of {current.sku}: <strong className="text-navy">{current.stockQty}</strong>
        </p>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field name="reason" label="Reason" required>
          {(p) => (
            <select
              {...p}
              className={inputClass}
              value={reason}
              onChange={(e) => setReason(e.target.value as StockReason)}
            >
              {STOCK_REASONS.map((r) => (
                <option key={r} value={r}>
                  {STOCK_REASON_LABELS[r]}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field name="quantity" label="Pieces" required>
          {(p) => <input {...p} inputMode="numeric" className={inputClass} />}
        </Field>
      </div>
      {reason === "adjustment" ? (
        <fieldset>
          <legend className="text-sm font-medium text-navy">Direction</legend>
          <div className="mt-1 flex gap-4 text-sm">
            <label className="flex items-center gap-2">
              <input type="radio" name="direction" value="in" className="size-4 accent-navy" />
              Increase
            </label>
            <label className="flex items-center gap-2">
              <input type="radio" name="direction" value="out" className="size-4 accent-navy" />
              Decrease
            </label>
          </div>
        </fieldset>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field name="reference" label="Reference" hint="Bill, job card or enquiry number.">
          {(p) => <input {...p} className={inputClass} maxLength={120} />}
        </Field>
        <Field name="note" label="Note">
          {(p) => <input {...p} className={inputClass} maxLength={500} />}
        </Field>
      </div>
      <div className="flex justify-end">
        <SubmitButton>Record stock change</SubmitButton>
      </div>
    </ActionForm>
  );
}
