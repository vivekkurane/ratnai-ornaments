"use client";

import { Pencil, Plus, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { deleteVariant, saveVariant } from "../catalog/actions";
import type { AdminVariant } from "../catalog/queries";
import { AVAILABILITY, AVAILABILITY_LABELS } from "../catalog/schemas";
import {
  ActionForm,
  Checkbox,
  Field,
  inputClass,
  InlineAction,
  Section,
  SubmitButton,
} from "./form-kit";
import { describeMaking } from "../pricing/format";
import { MakingFields } from "./pricing-forms";
import { StatusBadge } from "./status-badge";

function VariantFields({
  productId,
  productCode,
  variant,
  onDone,
}: {
  productId: string;
  productCode: string;
  variant?: AdminVariant;
  onDone?: () => void;
}) {
  const num = (v: number | null | undefined) => (v === null || v === undefined ? "" : String(v));
  return (
    <ActionForm
      action={async (state, fd) => {
        const result = await saveVariant(state, fd);
        if (result?.ok) onDone?.();
        return result;
      }}
      resetOnSuccess={!variant}
      className="space-y-4"
    >
      <input type="hidden" name="product_id" value={productId} />
      {variant ? <input type="hidden" name="id" value={variant.id} /> : null}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field name="sku" label="SKU" required hint={`e.g. ${productCode}-10IN`}>
          {(p) => (
            <input
              {...p}
              className={`${inputClass} font-mono uppercase`}
              maxLength={48}
              defaultValue={variant?.sku ?? ""}
              spellCheck={false}
            />
          )}
        </Field>
        <Field name="size_label" label="Size" hint="e.g. 10 inch, 2.4, Free size">
          {(p) => (
            <input
              {...p}
              className={inputClass}
              maxLength={60}
              defaultValue={variant?.sizeLabel ?? ""}
            />
          )}
        </Field>
        <Field name="variant_label" label="Variant" hint="e.g. Oxidised finish">
          {(p) => (
            <input
              {...p}
              className={inputClass}
              maxLength={60}
              defaultValue={variant?.variantLabel ?? ""}
            />
          )}
        </Field>
        <Field name="availability" label="Availability" hint="Empty = same as product.">
          {(p) => (
            <select {...p} className={inputClass} defaultValue={variant?.availability ?? ""}>
              <option value="">Same as product</option>
              {AVAILABILITY.map((a) => (
                <option key={a} value={a}>
                  {AVAILABILITY_LABELS[a]}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field name="gross_weight_g" label="Gross weight (g)">
          {(p) => (
            <input
              {...p}
              inputMode="decimal"
              className={inputClass}
              defaultValue={num(variant?.grossWeight)}
            />
          )}
        </Field>
        <Field name="net_weight_g" label="Net weight (g)" hint="Empty = product's net weight.">
          {(p) => (
            <input
              {...p}
              inputMode="decimal"
              className={inputClass}
              defaultValue={num(variant?.netWeight)}
            />
          )}
        </Field>
        <Field name="sort_order" label="Order">
          {(p) => (
            <input
              {...p}
              type="number"
              className={inputClass}
              defaultValue={variant?.sortOrder ?? 0}
            />
          )}
        </Field>
        <div className="flex items-end pb-2">
          <Checkbox
            name="is_active"
            label="Offered"
            defaultChecked={variant ? variant.isActive : true}
          />
        </div>
      </div>
      <MakingFields value={variant?.making ?? null} inheritLabel="Same as product" />
      <div className="flex justify-end gap-2">
        {onDone && variant ? (
          <Button type="button" variant="outline" onClick={onDone}>
            <X aria-hidden="true" /> Cancel
          </Button>
        ) : null}
        <SubmitButton>{variant ? "Save size" : "Add size"}</SubmitButton>
      </div>
    </ActionForm>
  );
}

export function VariantsSection({
  productId,
  productCode,
  variants,
}: {
  productId: string;
  productCode: string;
  variants: AdminVariant[];
}) {
  const [editing, setEditing] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  return (
    <Section
      title="Sizes and variants"
      description="Customers choose from offered sizes on the product page. Stock is changed in Inventory, so every change is recorded."
    >
      {variants.length ? (
        <div className="overflow-x-auto rounded-md border">
          <table className="w-full text-sm">
            <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground uppercase">
              <tr>
                <th scope="col" className="px-3 py-2 font-medium">
                  SKU
                </th>
                <th scope="col" className="px-3 py-2 font-medium">
                  Size / variant
                </th>
                <th scope="col" className="px-3 py-2 font-medium">
                  Net g
                </th>
                <th scope="col" className="px-3 py-2 font-medium">
                  Making
                </th>
                <th scope="col" className="px-3 py-2 text-right font-medium">
                  Stock
                </th>
                <th scope="col" className="px-3 py-2 font-medium">
                  Status
                </th>
                <th scope="col" className="px-3 py-2">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {variants.map((v) =>
                editing === v.id ? (
                  <tr key={v.id}>
                    <td colSpan={7} className="bg-muted/20 p-4">
                      <VariantFields
                        productId={productId}
                        productCode={productCode}
                        variant={v}
                        onDone={() => setEditing(null)}
                      />
                    </td>
                  </tr>
                ) : (
                  <tr key={v.id}>
                    <td className="px-3 py-2 font-mono text-xs">{v.sku}</td>
                    <td className="px-3 py-2">
                      {[v.sizeLabel, v.variantLabel].filter(Boolean).join(" · ")}
                    </td>
                    <td className="px-3 py-2 tabular-nums">{v.netWeight ?? "—"}</td>
                    <td className="px-3 py-2 text-xs">
                      {v.making ? describeMaking(v.making) : "Same as product"}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      <Link
                        href={`/admin/inventory?variant=${v.id}`}
                        className="text-gold-deep hover:underline"
                      >
                        {v.stockQty}
                      </Link>
                    </td>
                    <td className="px-3 py-2">
                      <StatusBadge
                        status={v.isActive ? "active" : "inactive"}
                        label={v.isActive ? "Offered" : "Hidden"}
                      />
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex justify-end gap-1">
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => setEditing(v.id)}
                          aria-label={`Edit ${v.sku}`}
                          title={`Edit ${v.sku}`}
                        >
                          <Pencil aria-hidden="true" />
                        </Button>
                        <InlineAction
                          action={deleteVariant}
                          fields={{ id: v.id }}
                          icon={<Trash2 aria-hidden="true" />}
                          variant="ghost"
                          srLabel={`Delete ${v.sku}`}
                          confirm={`Delete size ${v.sku}?`}
                        />
                      </div>
                    </td>
                  </tr>
                ),
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          No sizes yet. Products without sizes can still be enquired about.
        </p>
      )}

      <div className="mt-5">
        {adding ? (
          <div className="rounded-md border border-dashed p-4">
            <VariantFields productId={productId} productCode={productCode} />
          </div>
        ) : (
          <Button type="button" variant="outline" onClick={() => setAdding(true)}>
            <Plus aria-hidden="true" /> Add a size
          </Button>
        )}
      </div>
    </Section>
  );
}
