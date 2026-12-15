# 03 — Database Design (Supabase PostgreSQL)

*Draft for review. Final DDL is written as versioned migrations in P1; column names here are the intended contract.*

Conventions: `uuid` primary keys (`gen_random_uuid()`), `created_at` / `updated_at timestamptz` on every mutable table (trigger-maintained), `created_by` / `updated_by uuid → auth.users` on admin-managed tables, `snake_case`, money as `numeric(12,2)` INR, weight as `numeric(10,3)` grams. RLS is **enabled on every table**.

---

## 1. Entity overview

```
admin_users ──┐ (role, is_active)            business_settings (singleton)
              │                              translation_overrides
              ▼                              site_content (+ translations)
          audit_log                          banners (+ translations)

collections ◀──M:N──▶ products ──▶ categories (self-ref parent)
 (+translations)        │  (+translations)     (+translations, default making charge)
                        ├──▶ purity_grades ◀── silver_rates (daily, per grade)
                        ├──< product_variants ──< inventory_movements
                        └──< product_images

price_components (taxes & other charges)

enquiries ──< enquiry_notes
          ──< enquiry_attachments (private storage)
rate_limit_events
```

---

## 2. Enums

| Enum | Values |
|---|---|
| `locale_code` | `en`, `mr`, `hi` |
| `admin_role` | `owner`, `admin`, `catalog_manager`, `content_editor`, `enquiry_manager` |
| `publish_status` | `draft`, `published`, `archived` |
| `availability_status` | `in_stock`, `made_to_order`, `out_of_stock`, `discontinued` |
| `making_charge_type` | `fixed`, `per_gram` |
| `price_display_mode` | `request_price`, `calculated`, `hidden` |
| `price_component_kind` | `tax`, `charge` |
| `calc_method` | `percent`, `fixed` |
| `calc_base` | `silver_value`, `making_charge`, `subtotal` |
| `enquiry_type` | `general`, `product`, `wholesale`, `bulk_manufacturing`, `private_label`, `custom_design` |
| `enquiry_status` | `new`, `in_progress`, `quoted`, `won`, `lost`, `closed`, `spam` |
| `inventory_reason` | `opening_stock`, `production`, `sale`, `adjustment`, `return`, `damage` |

---

## 3. Tables

### 3.1 Admin & security

**`admin_users`**
| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | = `auth.users.id` (FK, on delete cascade) |
| `full_name` | text not null | |
| `role` | admin_role not null | |
| `is_active` | boolean default true | deactivate instead of delete |
| `created_at`, `updated_at`, `created_by` | | |

**`audit_log`** — append-only; written by triggers on all admin-managed tables.
`id bigint identity`, `actor_id uuid`, `action text` (insert/update/delete), `table_name text`, `record_id text`, `old_data jsonb`, `new_data jsonb`, `created_at`.

**`rate_limit_events`** — `id bigint`, `bucket text` (e.g. `enquiry:wholesale`), `ip_hash text` (salted SHA-256, never raw IP), `created_at`. Old rows purged by a scheduled job (pg_cron) after 7 days.

### 3.2 Catalogue

**`categories`** — product *type* (e.g., anklets/payal, bangles/kada, chains, rings, waist chains, toe rings, pooja articles).
`id`, `slug unique`, `parent_id → categories` (nullable), `sort_order int`, `is_active bool`, `image_path text`, `default_making_charge_type making_charge_type null`, `default_making_charge_value numeric(12,2) null`.

**`category_translations`** — PK (`category_id`, `locale`): `name not null`, `description`, `seo_title`, `seo_description`.

**`collections`** — audience/style groupings used for the public collection pages: `baby-kids`, `women`, `men`, `traditional` (more can be added).
`id`, `slug unique`, `sort_order`, `is_active`, `hero_image_path`.

**`collection_translations`** — PK (`collection_id`, `locale`): `name`, `tagline`, `description`, `seo_title`, `seo_description`.

**`product_collections`** — PK (`product_id`, `collection_id`). A product can be in several collections (e.g., Women + Traditional).

**`purity_grades`** — configurable purity, **no assumption** that every product is 99.99%.
`id`, `code unique` (e.g., `999.9`, `999`, `925`), `purity_percent numeric(6,3)` (e.g., 99.990), `label text` (e.g., "Fine Silver 999.9"), `is_active`, `sort_order`.

**`products`**
| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `code` | text unique not null | business product code, shown on site & in WhatsApp message; uppercase, `^[A-Z0-9-]{2,32}$` |
| `slug` | text unique not null | URL |
| `category_id` | uuid → categories | |
| `status` | publish_status default `draft` | only `published` is public |
| `availability` | availability_status default `made_to_order` | |
| `purity_grade_id` | uuid → purity_grades, **nullable** | null ⇒ "Purity details on request" |
| `purity_verified` | boolean default false | must be true for purity to be displayed or used in pricing |
| `gross_weight_g` | numeric(10,3) null | |
| `net_weight_g` | numeric(10,3) null | silver weight used for pricing |
| `weight_tolerance_note` | text null | e.g., "±5% (handmade)" |
| `making_charge_type` | making_charge_type null | null ⇒ category default |
| `making_charge_value` | numeric(12,2) null | ≥ 0 |
| `price_display_mode` | price_display_mode default `request_price` | |
| `is_featured` | boolean default false | homepage |
| `is_customisable` | boolean default false | "Can be made to your design/size" |
| `min_order_qty_wholesale` | int null | B2B info |
| `sort_order` | int default 0 | |
| `published_at` | timestamptz null | |
| `created_at/by`, `updated_at/by` | | |

Check constraints: weights > 0 when present; `net_weight_g ≤ gross_weight_g`; making value present iff type present.

**`product_translations`** — PK (`product_id`, `locale`): `name not null`, `short_description`, `description` (restricted Markdown), `care_instructions`, `seo_title`, `seo_description`, `og_image_path`.

**`product_variants`** — sizes & variants (e.g., anklet length, bangle size 2.4/2.6, baby age 0–6 m).
`id`, `product_id → products on delete cascade`, `sku unique`, `size_label`, `variant_label` (e.g., finish/design), `net_weight_g null` (override), `gross_weight_g null`, `making_charge_type/value null` (override), `availability null` (override), `stock_qty int default 0 check ≥ 0`, `is_active`, `sort_order`.
Products without variants use a single implicit "default" variant row so inventory is always variant-level.

**`product_images`**
`id`, `product_id → products cascade`, `variant_id null`, `storage_path not null`, `width`, `height`, `is_primary bool`, `is_placeholder bool default false`, `sort_order`, `alt_text jsonb` (`{"en": "...", "mr": "...", "hi": "..."}`, `en` required).
Rule: when `is_placeholder = true` the site overlays "Representative image / Photograph coming soon". Partial unique index enforces one primary image per product.

### 3.3 Pricing

**`silver_rates`** — daily rates, history kept forever.
`id`, `purity_grade_id → purity_grades`, `rate_per_gram numeric(12,2) > 0`, `effective_date date not null`, `source text` (e.g., "Hupari market board", "IBJA"), `notes`, `created_by`, `created_at`. Unique (`purity_grade_id`, `effective_date`).
View/function `current_silver_rate(grade)` = latest row with `effective_date ≤ current_date` (Asia/Kolkata).

**`price_components`** — configurable taxes and other charges.
`id`, `code unique` (e.g., `GST_JEWELLERY`), `name`, `kind price_component_kind`, `method calc_method`, `base calc_base`, `value numeric(12,4)`, `is_active`, `sort_order`, `valid_from date`, `valid_to date null`.
*No tax rates are pre-filled as fact; the business/accountant confirms them in Admin.*

**`pricing_settings`** (columns on `business_settings`, see 3.6): `prices_globally_enabled bool default false`, `price_rounding` (`none` | `nearest_1` | `nearest_10`), `show_price_breakup bool`.

Pricing is computed in application code (`src/features/pricing/calculate.ts`, see Architecture §7) from the output of `public_price_inputs()` (migration `20261216000001`). The same migration adds a `before insert` trigger on `products` that applies `business_settings.default_price_display_mode`. Making charges: `variant → product → category default`. Setup steps: [09-pricing-setup.md](09-pricing-setup.md).

### 3.4 Inventory

**`inventory_movements`** — ledger; `product_variants.stock_qty` is updated by trigger.
`id bigint`, `variant_id → product_variants`, `quantity_change int ≠ 0`, `reason inventory_reason`, `reference text`, `note`, `created_by`, `created_at`. Trigger rejects movements that would make stock negative.

### 3.5 Enquiries

**`enquiries`**
| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `reference` | text unique | human-friendly, e.g. `RO-2026-000123` (sequence) |
| `type` | enquiry_type not null | |
| `status` | enquiry_status default `new` | |
| `name` | text not null | ≤ 120 chars |
| `phone` | text null | E.164-normalised; at least one of phone/email required |
| `email` | citext null | |
| `company_name` | text null | B2B |
| `gst_number` | text null | optional, format-validated (B2B) |
| `city`, `state`, `country` | text | default country `IN` |
| `message` | text not null | plain text, ≤ 4000 chars |
| `product_id` | uuid null → products | product enquiry |
| `variant_id` | uuid null | |
| `quantity` | int null | wholesale/bulk |
| `details` | jsonb default `{}` | type-specific, validated by Zod (e.g., target price range, expected timeline, private-label branding needs, purity required, packaging) |
| `preferred_contact` | text | `whatsapp` / `phone` / `email` |
| `locale` | locale_code | language the visitor used |
| `consent` | boolean not null | privacy consent checkbox |
| `assigned_to` | uuid null → admin_users | |
| `ip_hash` | text | salted hash only |
| `user_agent` | text | truncated |
| `created_at`, `updated_at` | | |

**`enquiry_notes`** — internal: `id`, `enquiry_id cascade`, `author_id`, `body`, `created_at`.
**`enquiry_attachments`** — `id`, `enquiry_id cascade`, `storage_path` (private bucket), `mime_type`, `size_bytes`, `original_name`. Allowed: JPEG/PNG/WebP/PDF, ≤ 5 MB each, ≤ 5 files (custom design references).

WhatsApp enquiries are click-to-chat links (`https://wa.me/<configured number>?text=…`) containing product code, name, variant/size and page URL. They cannot be stored server-side because the conversation happens in WhatsApp; optionally a lightweight anonymous click counter can be added for analytics.

### 3.6 Content & settings

**`business_settings`** — single row (`id = 1` enforced by check).
`business_name`, `tagline` (jsonb per locale), `address_line1/2`, `village_city` (Hupari), `taluka`, `district`, `state`, `postal_code`, `country`, `phone_primary`, `phone_secondary`, `whatsapp_number`, `email_general`, `email_wholesale`, `gstin`, `business_hours` (jsonb), `map_url`, `social_links` (jsonb), `years_of_experience int`, `default_price_display_mode`, pricing flags (3.3), `enquiry_notification_emails text[]`.
**All contact fields start NULL** — the UI hides any contact method that is not configured. Nothing is invented.

**`banners`** — `id`, `placement` (V1 uses `home` only — shown below the homepage hero; other slugs are reserved), `image_path`, `mobile_image_path`, `link_href`, `starts_at`, `ends_at`, `is_active`, `sort_order`.
**`banner_translations`** — PK (`banner_id`, `locale`): `title`, `subtitle`, `cta_label`, `alt_text`.

**`site_content`** — *reserved, unused in V1.* Website copy is edited through `translation_overrides` instead (see below and [10 — Back-office guide](10-back-office-guide.md)). Originally planned for editable page sections (homepage story, about-us history, craftsmanship, wholesale benefits, FAQs).
`id`, `page` (`home`, `about`, `wholesale`, `custom`, `contact`), `section_key`, `sort_order`, `is_active`, `image_path`. Unique (`page`, `section_key`).
**`site_content_translations`** — PK (`content_id`, `locale`): `heading`, `body` (restricted Markdown), `extra jsonb`.

**`translation_overrides`** — PK (`locale`, `namespace`, `key`): `value text`, `updated_by`, `updated_at`. Overrides `messages/*.json` defaults. Edited in the back-office under *Website → Page content* and *Translations*; each value is checked against the English text's ICU placeholders/tags before saving, and is merged at request time (cached per locale, tag `translation-overrides:<locale>`).

---

## 4. Helper functions (SQL, `security definer`, `stable`, fixed `search_path`)

- `is_admin()` → true if `auth.uid()` is in `admin_users` with `is_active`.
- `has_admin_role(roles admin_role[])` → role membership check.
- `current_silver_rate(grade uuid)` → numeric.
- `next_enquiry_reference()` → sequence-based reference.
- Triggers: `set_updated_at`, `audit_row_change`, `apply_inventory_movement`, `ensure_single_primary_image`.

### Admin directory functions (P6, `security definer`, execute revoked from `anon`)

- `admin_user_directory()` → id, name, role, active for every admin; rows only when the caller `is_admin()` (assignment lists, note authors).
- `admin_users_overview()` → adds email, invite-pending and last sign-in from `auth.users`; rows only for owner/admin.

### Admin save functions (P4, `security invoker`)

Run as the signed-in admin, so RLS and audit triggers apply as for direct writes; each saves
a record with its translations and links in one transaction.

- `admin_save_product(payload jsonb)` → product + translations (en required; empty mr/hi removed) + collections.
- `admin_save_category(payload jsonb)` → category + translations; refuses parent cycles.
- `admin_save_collection(payload jsonb)` → collection + translations.
- `admin_set_primary_image(image_id)`, `admin_reorder_product_images(product, image_ids[])`.

Tested against the real migrations with PGlite in `tests/db` (runs with `npm test`; no Docker needed).

---

## 5. Row Level Security matrix

`anon` = public visitor (publishable key). `auth` = logged-in user **who is also an active admin** (non-admin authenticated users get nothing). "Server" = privileged server-only client after validation.

| Table | anon SELECT | Admin SELECT | Admin INSERT/UPDATE/DELETE |
|---|---|---|---|
| categories / collections (+translations) | active only | all admins | owner, admin, catalog_manager |
| products (+translations, product_collections) | `status = published` only | all admins | owner, admin, catalog_manager |
| product_variants, product_images | rows whose product is published (and variant active) | all admins | owner, admin, catalog_manager |
| purity_grades | active only | all admins | owner, admin, catalog_manager |
| silver_rates | **none** (prices computed server-side) | all admins | owner, admin, catalog_manager (insert; no update/delete after the day — corrections are new rows) |
| price_components | **none** | all admins | owner, admin |
| inventory_movements | none | owner, admin, catalog_manager | insert only: owner, admin, catalog_manager |
| enquiries | **none** | owner, admin, enquiry_manager | update: same roles; insert: **server only**; delete: owner |
| enquiry_notes / attachments | none | owner, admin, enquiry_manager | same roles (attachments inserted by server) |
| banners (+translations) | active and within date window | all admins | owner, admin, content_editor |
| site_content (+translations), translation_overrides | active only | all admins | owner, admin, content_editor |
| business_settings | via `public_business_settings` view exposing only public columns | all admins | owner, admin |
| admin_users | none | own row; owner/admin see all | owner (admin can manage non-owner roles) |
| audit_log | none | owner, admin | none (trigger-written only) |
| rate_limit_events | none | none | server only |

Silver rates and price components are read on the server through the user-scoped client inside a `security definer` function `public_price_inputs()` that returns only what pricing needs, and only when prices are globally enabled — so raw rate history is never exposed to anon.

**Column-level protection:** RLS filters rows, not columns. Because the publishable key is visible in the browser, anyone could query any column `anon` can select. Commercially sensitive columns (`making_charge_*`, `min_order_qty_wholesale` if desired, `created_by`/`updated_by`) are therefore **revoked from `anon` with column-level `GRANT`s**, and public pages read through a `public_products` view exposing only display-safe columns.

RLS policies will be covered by **pgTAP tests** (anon cannot read drafts/enquiries; enquiry_manager cannot edit products; non-admin authenticated user sees nothing, etc.).

---

## 6. Storage buckets

| Bucket | Visibility | Write access | Limits |
|---|---|---|---|
| `product-images` | public read | owner, admin, catalog_manager | images only (JPEG/PNG/WebP/AVIF), ≤ 8 MB |
| `site-media` | public read | owner, admin, content_editor | images only, ≤ 8 MB |
| `enquiry-attachments` | **private** | server only (insert); read via short-lived signed URLs for owner/admin/enquiry_manager | JPEG/PNG/WebP/PDF, ≤ 5 MB |

Paths: `product-images/{product_id}/{uuid}.{ext}`. Image optimisation via `next/image` (or a Cloudflare loader if hosted there). EXIF/GPS metadata stripped on upload.

---

## 7. Indexes (initial)

- `products(status, sort_order)`, `products(category_id)`, unique `products(code)`, unique `products(slug)`
- `product_collections(collection_id)`
- `product_translations` GIN `to_tsvector('simple', name || ' ' || coalesce(short_description,''))` for search (simple config works across en/mr/hi); code search via `ilike` on `products.code`
- `silver_rates(purity_grade_id, effective_date desc)`
- `enquiries(type, status, created_at desc)`, `enquiries(assigned_to)`
- `rate_limit_events(bucket, ip_hash, created_at)`

---

## 8. Seed data

- **Reference data (all environments):** locales, the four collections (`baby-kids`, `women`, `men`, `traditional`) with English names and draft Marathi/Hindi names flagged for review, purity grades as **inactive** until the business confirms which grades they use.
- **Dev only:** clearly fictional sample products (codes prefixed `DEMO-`), placeholder images flagged `is_placeholder = true`, sample silver rate marked "DEMO – not a real rate".
- Production starts with no products, no rates, and empty contact details.
