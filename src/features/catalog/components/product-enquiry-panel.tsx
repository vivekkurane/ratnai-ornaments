"use client";

import { Mail, MessageCircle, Send } from "lucide-react";
import { useState } from "react";
import { Link } from "@/i18n/navigation";
import { buildWhatsAppUrl, composeProductMessage } from "@/features/enquiries/whatsapp";
import { cn } from "@/lib/utils";
import type { VariantView } from "../types";

export type EnquiryPanelLabels = {
  selectSize: string;
  sizeHint: string;
  whatsapp: string;
  email: string;
  form: string;
  whatsappIntro: string;
  product: string;
  code: string;
  size: string;
  link: string;
  emailSubject: string;
  unavailable: string;
};

/**
 * Size selection + enquiry actions. Contact channels render only when the
 * business has configured them in Admin → Business settings.
 */
export function ProductEnquiryPanel({
  product,
  variants,
  url,
  whatsappNumber,
  email,
  labels,
  availabilityLabels,
}: {
  product: { name: string; code: string };
  variants: VariantView[];
  url: string;
  whatsappNumber: string | null;
  email: string | null;
  labels: EnquiryPanelLabels;
  availabilityLabels: Record<VariantView["availability"], string>;
}) {
  const sized = variants.filter((v) => v.sizeLabel || v.variantLabel);
  const [selectedId, setSelectedId] = useState<string | null>(
    sized.length === 1 ? sized[0].id : null,
  );
  const selected = sized.find((v) => v.id === selectedId) ?? null;
  const sizeText = selected
    ? [selected.sizeLabel, selected.variantLabel].filter(Boolean).join(" · ")
    : null;

  const message = composeProductMessage({
    intro: labels.whatsappIntro,
    labels: { product: labels.product, code: labels.code, size: labels.size, link: labels.link },
    product,
    size: sizeText,
    url,
  });
  const subject = labels.emailSubject
    .replace("{code}", product.code)
    .replace("{name}", product.name);

  return (
    <div className="space-y-5">
      {sized.length > 0 ? (
        <fieldset>
          <legend className="mb-2 text-sm font-medium text-navy">{labels.selectSize}</legend>
          <div className="flex flex-wrap gap-2">
            {sized.map((v) => {
              const unavailable =
                v.availability === "out_of_stock" || v.availability === "discontinued";
              const label = [v.sizeLabel, v.variantLabel].filter(Boolean).join(" · ");
              return (
                <label
                  key={v.id}
                  className={cn(
                    "cursor-pointer rounded-sm border px-3 py-2 text-sm transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ring",
                    v.id === selectedId
                      ? "border-navy bg-navy text-ivory"
                      : "border-border bg-white text-charcoal hover:border-gold",
                    unavailable && "opacity-60",
                  )}
                >
                  <input
                    type="radio"
                    name="variant"
                    value={v.id}
                    checked={v.id === selectedId}
                    onChange={() => setSelectedId(v.id)}
                    className="sr-only"
                  />
                  {label}
                  {unavailable ? (
                    <span className="sr-only"> ({availabilityLabels[v.availability]})</span>
                  ) : null}
                </label>
              );
            })}
          </div>
          <p className="mt-2 text-xs text-muted-foreground">{labels.sizeHint}</p>
        </fieldset>
      ) : null}

      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
        {whatsappNumber ? (
          <a
            href={buildWhatsAppUrl(whatsappNumber, message)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-12 items-center justify-center gap-2 rounded-sm bg-[#1f7a4d] px-5 font-medium text-white transition-colors hover:bg-[#186540]"
          >
            <MessageCircle aria-hidden="true" className="size-5" />
            {labels.whatsapp}
          </a>
        ) : null}
        <Link
          href={{
            pathname: "/contact",
            query: { product: product.code, ...(sizeText ? { size: sizeText } : {}) },
            hash: "enquiry",
          }}
          className="inline-flex h-12 items-center justify-center gap-2 rounded-sm bg-navy px-5 font-medium text-ivory transition-colors hover:bg-navy-800"
        >
          <Send aria-hidden="true" className="size-4" />
          {labels.form}
        </Link>
        {email ? (
          <a
            href={`mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message)}`}
            className="inline-flex h-12 items-center justify-center gap-2 rounded-sm border border-navy px-5 font-medium text-navy transition-colors hover:bg-navy hover:text-ivory"
          >
            <Mail aria-hidden="true" className="size-4" />
            {labels.email}
          </a>
        ) : null}
      </div>
    </div>
  );
}
