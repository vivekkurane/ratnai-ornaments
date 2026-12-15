"use client";

import { ArrowDown, ArrowUp, Pencil, Star, Trash2, Upload, X } from "lucide-react";
import Image from "next/image";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  deleteImage,
  moveImage,
  setPrimaryImage,
  updateImageDetails,
  uploadProductImage,
} from "../catalog/actions";
import type { AdminImage } from "../catalog/queries";
import { IMAGE_RULES, LOCALE_LABELS, LOCALES } from "../catalog/schemas";
import { ActionForm, Field, inputClass, InlineAction, Section, SubmitButton } from "./form-kit";

/** Photo vs placeholder must be an explicit choice, never a default. */
function KindChoice({ defaultValue }: { defaultValue?: "photo" | "placeholder" }) {
  const id = useId();
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium text-navy">
        What is this image?<span className="text-gold-deep"> *</span>
      </legend>
      <label className="flex items-start gap-2 text-sm">
        <input
          type="radio"
          name="kind"
          value="photo"
          required
          defaultChecked={defaultValue === "photo"}
          className="mt-0.5 size-4 accent-navy"
          aria-describedby={`${id}-photo`}
        />
        <span>
          A photograph of this actual product
          <span id={`${id}-photo`} className="block text-xs text-muted-foreground">
            Taken of the piece we make and sell.
          </span>
        </span>
      </label>
      <label className="flex items-start gap-2 text-sm">
        <input
          type="radio"
          name="kind"
          value="placeholder"
          defaultChecked={defaultValue === "placeholder"}
          className="mt-0.5 size-4 accent-navy"
          aria-describedby={`${id}-ph`}
        />
        <span>
          Placeholder, illustration or AI-generated artwork
          <span id={`${id}-ph`} className="block text-xs text-muted-foreground">
            Shown with a “photograph coming soon” label so it is never mistaken for the real
            product.
          </span>
        </span>
      </label>
    </fieldset>
  );
}

function AltFields({ alt }: { alt?: AdminImage["alt"] }) {
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      {LOCALES.map((l) => (
        <Field
          key={l}
          name={`alt_${l}`}
          label={`Description (${LOCALE_LABELS[l]})`}
          hint={l === "en" ? "What the photo shows, for screen readers." : undefined}
        >
          {(p) => (
            <input
              {...p}
              lang={l}
              className={inputClass}
              maxLength={200}
              defaultValue={alt?.[l] ?? ""}
            />
          )}
        </Field>
      ))}
    </div>
  );
}

function UploadForm({ productId }: { productId: string }) {
  const [preview, setPreview] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  return (
    <ActionForm
      action={async (state, fd) => {
        const result = await uploadProductImage(state, fd);
        if (result?.ok) setPreview(null);
        return result;
      }}
      resetOnSuccess
      className="space-y-4 rounded-md border border-dashed p-4"
    >
      <input type="hidden" name="product_id" value={productId} />
      <div className="flex flex-wrap items-start gap-4">
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element -- local blob preview
          <img src={preview} alt="" className="size-24 rounded-md border object-cover" />
        ) : null}
        <Field
          name="file"
          label="Image file"
          required
          hint="JPG, PNG or WebP, up to 8 MB. Square photos on a plain background work best."
          className="min-w-60 flex-1"
        >
          {(p) => (
            <input
              {...p}
              type="file"
              accept={IMAGE_RULES.accept}
              className="block w-full text-sm file:mr-3 file:h-9 file:cursor-pointer file:rounded-md file:border-0 file:bg-navy file:px-3 file:text-sm file:text-ivory"
              onChange={(e) => {
                const f = e.target.files?.[0];
                setFileError(
                  f && f.size > IMAGE_RULES.maxBytes ? "This file is larger than 8 MB." : null,
                );
                setPreview((old) => {
                  if (old) URL.revokeObjectURL(old);
                  return f ? URL.createObjectURL(f) : null;
                });
              }}
            />
          )}
        </Field>
      </div>
      {fileError ? <p className="text-sm text-destructive">{fileError}</p> : null}
      <KindChoice />
      <AltFields />
      <div className="flex justify-end">
        <SubmitButton pendingText="Uploading…">
          <Upload aria-hidden="true" /> Upload image
        </SubmitButton>
      </div>
    </ActionForm>
  );
}

export function ImagesSection({ productId, images }: { productId: string; images: AdminImage[] }) {
  const [editing, setEditing] = useState<string | null>(null);
  const hasRealPhoto = images.some((i) => !i.isPlaceholder);

  return (
    <Section
      title="Images"
      description="The main image is used on product cards. Use real photographs of the product wherever possible."
    >
      {images.length && !hasRealPhoto ? (
        <p className="mb-4 rounded-md bg-amber-50 p-3 text-sm text-amber-900">
          This product only has placeholder images. Visitors see a “photograph coming soon” label.
        </p>
      ) : null}

      {images.length ? (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {images.map((img, index) => (
            <li key={img.id} className="rounded-md border bg-white p-3">
              <div className="relative aspect-square overflow-hidden rounded bg-muted">
                <Image
                  src={img.url}
                  alt={img.alt.en ?? ""}
                  fill
                  sizes="(min-width: 1280px) 20vw, (min-width: 640px) 40vw, 90vw"
                  unoptimized
                  className="object-cover"
                />
                <div className="absolute top-2 left-2 flex gap-1">
                  {img.isPrimary ? (
                    <span className="rounded bg-navy px-2 py-0.5 text-xs text-gold">Main</span>
                  ) : null}
                  <span
                    className={
                      img.isPlaceholder
                        ? "rounded bg-amber-100 px-2 py-0.5 text-xs text-amber-900"
                        : "rounded bg-emerald-100 px-2 py-0.5 text-xs text-emerald-900"
                    }
                  >
                    {img.isPlaceholder ? "Placeholder" : "Photo"}
                  </span>
                </div>
              </div>
              <p className="mt-2 line-clamp-2 min-h-10 text-xs text-muted-foreground">
                {img.alt.en || "No description yet"}
                {img.width ? ` · ${img.width}×${img.height}` : ""}
              </p>

              {editing === img.id ? (
                <ActionForm
                  action={async (state, fd) => {
                    const r = await updateImageDetails(state, fd);
                    if (r?.ok) setEditing(null);
                    return r;
                  }}
                  className="mt-3 space-y-3 border-t pt-3"
                >
                  <input type="hidden" name="id" value={img.id} />
                  <input type="hidden" name="product_id" value={productId} />
                  <KindChoice defaultValue={img.isPlaceholder ? "placeholder" : "photo"} />
                  <AltFields alt={img.alt} />
                  <div className="flex justify-end gap-2">
                    <Button type="button" variant="outline" onClick={() => setEditing(null)}>
                      <X aria-hidden="true" /> Cancel
                    </Button>
                    <SubmitButton>Save</SubmitButton>
                  </div>
                </ActionForm>
              ) : (
                <div className="mt-2 flex flex-wrap gap-1">
                  {!img.isPrimary ? (
                    <InlineAction
                      action={setPrimaryImage}
                      fields={{ id: img.id }}
                      icon={<Star aria-hidden="true" />}
                      label="Make main"
                    />
                  ) : null}
                  <InlineAction
                    action={moveImage}
                    fields={{ id: img.id, product_id: productId, direction: "up" }}
                    icon={<ArrowUp aria-hidden="true" />}
                    variant="ghost"
                    srLabel="Move earlier"
                  />
                  <InlineAction
                    action={moveImage}
                    fields={{ id: img.id, product_id: productId, direction: "down" }}
                    icon={<ArrowDown aria-hidden="true" />}
                    variant="ghost"
                    srLabel="Move later"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => setEditing(img.id)}
                    aria-label="Edit details"
                    title="Edit details"
                  >
                    <Pencil aria-hidden="true" />
                  </Button>
                  <InlineAction
                    action={deleteImage}
                    fields={{ id: img.id }}
                    icon={<Trash2 aria-hidden="true" />}
                    variant="ghost"
                    srLabel="Delete image"
                    confirm={`Delete image ${index + 1}? This cannot be undone.`}
                  />
                </div>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">
          No images yet. The website shows a labelled placeholder until a photo is added.
        </p>
      )}

      <div className="mt-5">
        <UploadForm productId={productId} />
      </div>
    </Section>
  );
}
