import Link from "next/link";
import type { MakingCharge } from "@/features/pricing/calculate";
import type { PricePreview } from "@/features/pricing/preview";
import type { PriceDisplayMode } from "../catalog/queries";
import { describeMaking } from "../pricing/format";
import { Section } from "./form-kit";
import { PriceBreakdown } from "./price-breakdown";
import { ProductPricingForm } from "./pricing-forms";

/** Product editor: how the price is shown, the making charge and a live preview. */
export function PricingSection({
  productId,
  displayMode,
  making,
  categoryMaking,
  preview,
}: {
  productId: string;
  displayMode: PriceDisplayMode;
  making: MakingCharge | null;
  categoryMaking: MakingCharge | null;
  preview: PricePreview;
}) {
  return (
    <Section
      title="Pricing"
      description={
        <>
          Price = net weight × latest silver rate + making charge + charges and taxes.{" "}
          <Link href="/admin/pricing/silver-rates" className="text-gold-deep hover:underline">
            Silver rates
          </Link>
        </>
      }
    >
      <div id="pricing" className="grid scroll-mt-24 gap-8 lg:grid-cols-2">
        <ProductPricingForm
          id={productId}
          displayMode={displayMode}
          making={making}
          inheritLabel={
            categoryMaking
              ? `Category default (${describeMaking(categoryMaking)})`
              : "Category default (none set)"
          }
        />
        <div className="space-y-4">
          <h3 className="font-medium text-navy">Preview</h3>
          {preview.publicBlockers.length ? (
            <div className="rounded-md bg-muted/50 p-3 text-sm">
              <p className="font-medium">Visitors see no calculated price because:</p>
              <ul className="mt-1 list-disc pl-5 text-muted-foreground">
                {preview.publicBlockers.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
            </div>
          ) : null}
          {preview.variants.length ? (
            preview.variants.map((v) => (
              <div key={v.id} className="rounded-md border p-3">
                <p className="mb-2 text-sm font-medium text-navy">{v.label}</p>
                <PriceBreakdown quote={v.quote} />
              </div>
            ))
          ) : (
            <div className="rounded-md border p-3">
              <PriceBreakdown quote={preview.product} />
            </div>
          )}
          <p className="text-xs text-muted-foreground">
            The preview updates after you save. Visitors may see changes a few minutes later.
          </p>
        </div>
      </div>
    </Section>
  );
}
