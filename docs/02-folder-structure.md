# 02 — Folder Structure

Proposed layout for P1 scaffolding. Feature modules own their schemas, queries, actions and components; `app/` stays thin (routing, layouts, metadata).

```
ratnai-ornaments/
├── .github/
│   └── workflows/
│       └── ci.yml                      # typecheck, lint, unit tests, build
├── docs/                               # P0 documents (this folder)
├── messages/                           # default UI strings (type-checked)
│   ├── en.json
│   ├── mr.json
│   └── hi.json
├── public/
│   ├── brand/                          # logo SVGs, favicon, OG image
│   └── placeholders/                   # "Photograph coming soon" artwork
├── supabase/
│   ├── config.jsonc                    # Supabase CLI config (local stack only)
│   ├── migrations/                     # timestamped SQL migrations (source of truth)
│   │   ├── 20261214000001_extensions_and_enums.sql   (timestamp-prefixed)
│   │   ├── 0002_admin_and_auth_helpers.sql
│   │   ├── 0003_catalog.sql
│   │   ├── 0004_pricing.sql
│   │   ├── 0005_inventory.sql
│   │   ├── 0006_enquiries.sql
│   │   ├── 0007_content_and_settings.sql
│   │   ├── 0008_audit_log.sql
│   │   ├── 0009_rls_policies.sql
│   │   └── 0010_storage_buckets.sql
│   ├── seed.sql                        # dev-only sample data, clearly fake
│   └── tests/                          # pgTAP RLS tests (run against dev project)
├── src/
│   ├── app/
│   │   ├── [locale]/                   # en | mr | hi
│   │   │   ├── layout.tsx              # html lang, fonts, header/footer, NextIntlClientProvider
│   │   │   ├── page.tsx                # Homepage
│   │   │   ├── collections/
│   │   │   │   └── [slug]/page.tsx     # baby-kids | women | men | traditional
│   │   │   ├── products/
│   │   │   │   ├── page.tsx            # listing + filters
│   │   │   │   └── [slug]/page.tsx     # product details
│   │   │   ├── custom-manufacturing/page.tsx
│   │   │   ├── wholesale/page.tsx      # B2B, bulk, private label
│   │   │   ├── about/page.tsx
│   │   │   ├── contact/page.tsx
│   │   │   ├── loading.tsx · error.tsx · not-found.tsx
│   │   ├── admin/                      # English-only back-office, noindex
│   │   │   ├── login/page.tsx
│   │   │   └── (dashboard)/
│   │   │       ├── layout.tsx          # sidebar, role-aware nav, session guard
│   │   │       ├── page.tsx            # overview
│   │   │       ├── products/ …         # list, new, [id]/edit, images, variants
│   │   │       ├── categories/ …
│   │   │       ├── collections/ …
│   │   │       ├── pricing/            # silver rates, purity grades, making-charge defaults, taxes
│   │   │       ├── inventory/ …
│   │   │       ├── enquiries/ …        # tabs: general | wholesale | custom | private-label
│   │   │       ├── banners/ …
│   │   │       ├── content/ …          # homepage/about sections
│   │   │       ├── translations/ …     # language content overrides
│   │   │       ├── settings/ …         # business settings, contact details
│   │   │       └── users/ …            # admin users & roles (owner only)
│   │   ├── auth/callback/route.ts      # Supabase auth code exchange (invites, password reset)
│   │   ├── robots.ts · sitemap.ts
│   │   └── globals.css                 # Tailwind + brand tokens
│   ├── features/
│   │   ├── catalog/
│   │   │   ├── schemas.ts              # Zod: product, variant, category, collection
│   │   │   ├── queries.ts              # server-only reads
│   │   │   ├── actions.ts              # server actions (admin writes)
│   │   │   └── components/             # ProductCard, ProductGallery, ProductForm, …
│   │   ├── pricing/
│   │   │   ├── calculate.ts            # pure pricing function
│   │   │   ├── calculate.test.ts
│   │   │   ├── schemas.ts · queries.ts · actions.ts · components/
│   │   ├── inventory/ …
│   │   ├── enquiries/
│   │   │   ├── schemas.ts              # one schema per enquiry type
│   │   │   ├── actions.ts              # submitEnquiry (validate → turnstile → rate limit → insert)
│   │   │   ├── whatsapp.ts             # build wa.me link with product code/details
│   │   │   └── components/
│   │   ├── content/ …                  # banners, page sections, translation overrides
│   │   ├── settings/ …                 # business settings (contact details, flags)
│   │   └── admin-users/ …
│   ├── components/
│   │   ├── ui/                         # shadcn/ui primitives (themed)
│   │   ├── brand/                      # Logo, Monogram, ornament dividers, frames
│   │   └── layout/                     # SiteHeader, SiteFooter, LanguageSwitcher, AdminShell
│   ├── i18n/
│   │   ├── routing.ts                  # locales, defaultLocale, pathnames
│   │   ├── request.ts                  # load messages + DB overrides
│   │   └── navigation.ts               # locale-aware Link/redirect
│   ├── lib/
│   │   ├── supabase/
│   │   │   ├── server.ts               # user-scoped server client (cookies)
│   │   │   ├── client.ts               # browser client (rarely used)
│   │   │   ├── admin.ts                # privileged client — `import "server-only"`
│   │   │   └── proxy.ts                # session refresh helper
│   │   ├── auth/
│   │   │   └── guards.ts               # requireAdmin(roles[]) for server actions/pages
│   │   ├── security/
│   │   │   ├── sanitize.ts             # plain-text normalisation, markdown allow-list
│   │   │   ├── turnstile.ts            # server-side token verification
│   │   │   └── rate-limit.ts
│   │   ├── env.ts                      # Zod-validated environment variables (fail fast)
│   │   ├── format.ts                   # INR, weight, dates per locale
│   │   └── seo.ts                      # metadata + hreflang helpers
│   ├── types/
│   │   └── database.types.ts           # generated by `supabase gen types`
│   └── proxy.ts                        # locale routing + admin session gate
├── tests/
│   └── e2e/                            # Playwright smoke tests
├── .env.example                        # names only, no values
├── .gitignore                          # includes .env*, except .env.example
├── components.json                     # shadcn config
├── eslint.config.mjs · prettier.config.mjs
├── next.config.ts
├── package.json
├── tsconfig.json
└── README.md
```

## Conventions

- **Server vs client:** files under `features/*/queries.ts`, `actions.ts` and `lib/supabase/admin.ts` start with `import "server-only"`. Client components are explicitly marked `"use client"` and kept small.
- **Naming:** kebab-case files, PascalCase components, `snake_case` in the database, camelCase in TypeScript (mapping at the query layer).
- **Schemas first:** each form has one Zod schema reused by React Hook Form and the server action.
- **No secrets in `NEXT_PUBLIC_*`.** Only the Supabase URL, publishable/anon key and Turnstile site key are public.
- **Migrations are append-only.** Never edit a migration that has been applied to `prod`; write a new one.
