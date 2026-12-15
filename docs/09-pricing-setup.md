# 09 — Switching on calculated prices

Every product shows **“Request latest price”** until all of the steps below are done.
Nothing about prices is assumed: rates, making charges and taxes are entered by the
business in the back-office.

## Formula

```
Silver value  = net silver weight (g) × silver rate (₹/g) for the product's purity grade
Making charge = fixed ₹ per piece, or ₹ per gram × net weight
Charges       = fixed ₹, or % of silver value / making charge / (silver + making)
Taxes         = fixed ₹, or % of silver value / making charge / everything before tax
Price         = silver + making + charges + taxes, then rounded (none / ₹1 / ₹10)
```

Money is calculated in whole paise with exact integer arithmetic; each line is rounded
half away from zero (₹0.005 → ₹0.01). Components apply in their order, then by code.

A size's making charge overrides the product's, which overrides the category default. A
size without its own net weight uses the product's.

## Steps (owner or administrator)

1. **Pricing → Purity grades**: check the grades. Activate only the ones the business sells.
   Purity is confirmed per product: tick **Purity verified** on each product once it has been
   checked. Unverified products never show a price.
2. **Pricing → Silver rates**: enter today's rate for each active grade. Catalogue managers can
   enter rates; only owners and administrators can correct or delete one (logged in the audit log).
3. **Pricing → Making charges**: set category defaults. Override them on a product (Pricing
   section) or a size where needed.
4. **Pricing → Taxes & charges**: add GST and any other charges **as confirmed by your
   accountant**. No tax rate is pre-filled.
5. Use the **Price checker** (on Silver rates and Taxes & charges) to compare with your
   hand-worked examples. It saves nothing.
6. On each product, set **Price on the website → Show calculated price** and check the preview.
7. **Pricing → Taxes & charges → Show calculated prices on the website**: the master switch.

## When a price is hidden again

The product page falls back to “Request latest price” when any of these is true:

- the master switch is off, or the product is not set to “Show calculated price”;
- the product's purity grade is missing, inactive or not verified;
- the latest rate is older than the allowed number of days (0 = today's rate only);
- there is no net weight or no making charge (size, product or category).

The product editor's **Preview** lists the exact reasons.

Visitors see the price as **indicative**, with the rate date and the note that the final
price is confirmed on enquiry. Prices refresh within about five minutes of a change.

## Security

- `silver_rates`, `price_components` and making-charge columns are not readable by visitors.
  The website reads only what pricing needs through `public_price_inputs()`, and nothing at all
  while the master switch is off.
- Rate corrections, deletions, taxes and the switch are limited to owners and administrators
  by RLS, not only by the UI.
