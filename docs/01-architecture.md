# 01 — Architecture

**Project:** Ratnai Ornaments — Digital Jewellery Platform
**Phase:** P0 (Discovery & Architecture) — *draft for review*
**Date:** 2026-12-14

---

## 1. Environment inspection (as found)

| Item | Finding | Impact |
|---|---|---|
| Project directory | Empty (no files, not a git repo) | Greenfield; no legacy constraints |
| Node.js | v20.20.2 | Node 20 reached end-of-life in April 2026. **Upgrade to Node 22 or 24 LTS before P1.** |
| npm | 10.8.2 | OK (pnpm not installed; npm is fine) |
| git / GitHub CLI | git 2.55, gh 2.103 | OK for repo + PR workflow |
| Supabase CLI | Not installed globally; runs via `npx supabase` (v3.x) | Fine; use `npx` or install as dev dependency |
| Docker | Not installed | **No local Supabase stack.** Develop against a hosted Supabase *dev* project; migrations are still versioned in git and pushed with `supabase db push`. |

---

## 2. Goals and non-goals (Version 1)

**Goals**
- Premium, trilingual (English default, Marathi, Hindi) public catalogue that drives enquiries (WhatsApp, email, forms).
- Secure admin back-office for catalogue, pricing inputs, inventory, enquiries and site content.
- Configurable pricing engine (silver rate × weight + making charges + configurable taxes/charges), with the option to show "Request Latest Price" instead of a number.
- Deployable from GitHub on free tiers where practical.

**Non-goals (V1)**
- Online payments, cart, checkout, customer accounts.
- Automated silver-rate feeds (manual daily entry in V1; feed integration can be added later).
- Native mobile apps.

---

## 3. High-level architecture

```
                        ┌──────────────────────────────────────────────┐
  Visitor (browser) ──▶ │  Next.js App Router (server components)      │
                        │  /[locale]/...   public site (en | mr | hi)  │
  Admin (browser)  ──▶  │  /admin/...      back-office (auth-gated)    │
                        │                                              │
                        │  Server Actions / Route Handlers             │
                        │   • Zod validation  • sanitisation           │
                        │   • rate limiting   • bot protection         │
                        └───────────────┬──────────────────────────────┘
                                        │ @supabase/ssr (cookie session)
                                        ▼
                        ┌──────────────────────────────────────────────┐
                        │  Supabase                                    │
                        │   • PostgreSQL + Row Level Security          │
                        │   • Auth (email/password, invite-only, MFA)  │
                        │   • Storage (product images, media,          │
                        │     private enquiry attachments)             │
                        └──────────────────────────────────────────────┘
  WhatsApp click-to-chat (wa.me deep link, prefilled with product code/details)
```

### Key principles
1. **Server-first.** Public pages are React Server Components that read from Supabase on the server; minimal client JavaScript. Interactive pieces (forms, galleries, language switcher) are small client components.
2. **Database is the security boundary.** Every table has RLS enabled. The UI hiding a button is never the only protection.
3. **Two Supabase clients, strictly separated:**
   - *User-scoped client* (publishable/anon key + user's session cookie) — used for all public reads and all admin operations, so RLS applies to the logged-in admin's role.
   - *Privileged client* (secret/service-role key) — lives in a single `server-only` module, used **only** for: inserting public enquiries after validation/rate-limit/bot checks, and admin-invite operations. Never imported into client code.
4. **Feature modules.** Code is grouped by business capability (catalogue, pricing, enquiries, content, settings, inventory) rather than by technical type; each feature owns its Zod schemas, server queries, server actions and components.
5. **Configuration over hardcoding.** Silver rates, making charges, taxes, contact details, purity grades, banners and copy all live in the database and are editable by authorised admins.
6. **Honesty in product representation.** Placeholder images are flagged in the database and visibly labelled on the site; AI-generated jewellery is never shown as a real product.

---

## 4. Technology decisions

| Concern | Choice | Notes |
|---|---|---|
| Framework | Next.js (App Router), latest stable at P1 start | Server Components, Server Actions, ISR/on-demand revalidation. In recent Next.js versions the request interceptor file is `proxy.ts` (formerly `middleware.ts`) — confirm against the installed version. |
| Language | TypeScript, `strict: true` | Supabase-generated DB types (`supabase gen types`) |
| Styling | Tailwind CSS v4 + CSS variables for brand tokens | |
| Components | shadcn/ui (Radix primitives), themed to the brand | Copied into repo; restyled, not used "stock" |
| Icons | lucide-react | Plus a few custom SVG ornaments (brand motifs) |
| Forms | React Hook Form + `@hookform/resolvers/zod` | The **same Zod schema** validates on client and again on server |
| Validation | Zod | All server actions parse input with Zod before touching the DB |
| i18n | `next-intl` | `[locale]` route segment, `en` default, `mr`, `hi`; localized metadata, `hreflang` alternates |
| DB / Auth / Storage | Supabase (`@supabase/ssr`, `@supabase/supabase-js`) | Region: Mumbai (`ap-south-1`) for latency to Maharashtra |
| Bot protection | Cloudflare Turnstile (free) | On every public form |
| Rate limiting | Postgres-backed limiter (per IP-hash + form type) in V1 | Avoids another paid service; upgrade path to Upstash if needed |
| Sanitisation | Plain-text only for public input (strip control chars, trim, length caps); admin rich text stored as a restricted Markdown subset rendered with an allow-list sanitiser | No raw HTML from users is ever rendered |
| Testing | Vitest (units: pricing, schemas, utils), Playwright (smoke E2E: enquiry flow, admin login, locale switching) | |
| Lint/format | ESLint (Next config) + Prettier; `tsc --noEmit` in CI | |
| CI | GitHub Actions: typecheck, lint, unit tests, build | Migrations applied manually/CI-gated to prod |
| Hosting | See §8 | |

---

## 5. Rendering & caching strategy

| Route type | Strategy |
|---|---|
| Home, collections, product listing, product detail, static pages | Static/ISR with **on-demand revalidation** (`revalidateTag`) triggered by admin saves. Fast, cheap, SEO-friendly. |
| Product listing filters (category, availability, collection, search) | Server-rendered from search params; paginated |
| Prices (when enabled) | Computed on the server at render time from the current silver rate; product pages revalidated when a new daily rate is saved |
| Admin | Dynamic, no caching, `noindex` |
| Forms | Server Actions; return typed result objects (`{ ok, fieldErrors, message }`) |

---

## 6. Internationalisation design

- **UI strings** ship in the repo as `messages/en.json`, `messages/mr.json`, `messages/hi.json` (type-checked keys). The admin **Language Content** module can override any key; overrides are stored in `translation_overrides` and merged over the file defaults at request time (cached, revalidated on save).
- **Business content** (products, categories, collections, banners, pages, SEO) uses per-locale translation tables (`*_translations`). English is required; Marathi/Hindi are optional per record and fall back to English with a subtle "shown in English" indicator where appropriate.
- **Product code, weight, purity** are locale-independent data; their *labels* are localized. Numbers are formatted with `Intl.NumberFormat` (`en-IN`, `mr-IN`, `hi-IN`), always in INR with Indian digit grouping.
- **Fonts:** a display serif for Latin plus Devanagari-capable faces for Marathi/Hindi (e.g., Tiro Devanagari Marathi / Tiro Devanagari Hindi for display, Noto Sans Devanagari or Mukta for body). Self-hosted via `next/font` to avoid layout shift.
- **SEO:** localized `<title>`/description, `hreflang` alternates, localized sitemap entries, `lang` attribute per page.
- **Translation quality:** machine-drafted Marathi/Hindi copy must be reviewed by a native speaker before launch (tracked in roadmap).

---

## 7. Pricing engine (design)

```
applicable_rate   = latest silver_rate for the product's purity grade, effective ≤ today
silver_value      = net_weight_g × applicable_rate
making_charge     = fixed amount            (type = fixed)
                  | net_weight_g × per_gram (type = per_gram)
                    (variant override → product value → category default)
subtotal          = silver_value + making_charge
other_charges     = Σ active price_components (fixed or % of a configured base)
taxes             = Σ active tax components (% of a configured base)
price             = round(subtotal + other_charges + taxes, configured rounding rule)
```

- Implemented as a **pure, unit-tested TypeScript function** (`features/pricing/calculate.ts`) using integer paise / decimal arithmetic — never floating-point rupees.
- **Display mode** per product (and a global switch in Business Settings): `request_price` (default for V1), `calculated`, or `hidden`. If any required input is missing (no rate for the grade, no weight, unverified purity), the site automatically falls back to **"Request Latest Price"**.
- Calculated prices show a breakdown and "Indicative price as of {date}; final price confirmed on enquiry."
- Tax rates (e.g., GST on jewellery vs. on making/job-work) are **not hardcoded**; they are admin-configured and should be confirmed with the business's accountant.

---

## 8. Hosting & deployment

| Component | Recommended (free-tier) | Caveat |
|---|---|---|
| Source | GitHub (private repo) | |
| App hosting | **Option A: Cloudflare Workers via OpenNext adapter** (free tier permits commercial use) <br> **Option B: Vercel** — best Next.js DX, but the *Hobby* plan is for non-commercial use; a business site should be on *Pro* <br> Option C: Netlify free tier | Decision needed — see `06-risks-and-security.md` R-03 |
| Database/Auth/Storage | Supabase Free | Free projects pause after ~1 week of inactivity and have storage/egress limits. Upgrade to Pro before or soon after launch. |
| Bot protection | Cloudflare Turnstile | Free |
| Domain/DNS | Business-owned domain; DNS on Cloudflare (free) | |
| Environments | `dev` Supabase project + `prod` Supabase project; preview deployments per PR against `dev` | |

Deployment flow: PR → CI (typecheck/lint/test/build) → preview deploy → review → merge to `main` → production deploy. DB migrations are applied to `dev` first, then to `prod` via `supabase db push` (manual approval step).

---

## 9. Admin authorisation model

- **Invite-only.** Public sign-up is disabled in Supabase Auth. Admins are invited by an Owner.
- `admin_users` table links `auth.users.id` → role and `is_active`.
- Roles (least privilege):

| Role | Can do |
|---|---|
| `owner` | Everything, including managing admins, business settings, taxes |
| `admin` | Everything except managing owners |
| `catalog_manager` | Products, categories, collections, images, inventory, making charges, silver rates |
| `content_editor` | Banners, website content, language content |
| `enquiry_manager` | View/update enquiries and internal notes |

- Enforcement at three layers: (1) `proxy.ts` redirects unauthenticated users away from `/admin`; (2) every server action re-checks the role; (3) **RLS policies** in Postgres via `has_admin_role(...)` helper — the authoritative check.
- MFA (TOTP) strongly recommended for `owner`/`admin`; policies can require `aal2` for the most sensitive tables.
- All admin writes are recorded in an `audit_log` table via triggers.

---

## 10. Observability & error handling

- Route-level `error.tsx`, `not-found.tsx`, and `loading.tsx` (skeletons) for every major segment; dedicated empty states (no products in a collection, no enquiries yet).
- Server actions never leak internal errors to users; they log server-side and return a localized, friendly message.
- Platform logs (hosting + Supabase) in V1; optional Sentry free tier later.
- Privacy-friendly analytics (e.g., Cloudflare Web Analytics) — optional, decided with the business.

---

## 11. Accessibility & quality targets

- WCAG 2.2 AA: colour-contrast-checked palette (gold on navy used for accents/large text, not small body text), keyboard navigation, visible focus rings, semantic landmarks, alt text per locale, reduced-motion support.
- Lighthouse targets on mobile: Performance ≥ 90, Accessibility ≥ 95, SEO ≥ 95, Best Practices ≥ 95.
- Responsive from 360 px upward; design mobile-first (most WhatsApp traffic is mobile).

---

## 12. Visual direction (for P1/P2 design work)

- **Palette:** Royal Navy `#0B1730` (primary surfaces, header/footer), Champagne Gold `#D4AF67` (accents, hairlines, CTAs on navy), Silver `#C0C0C0` (metallic details, dividers), Ivory `#FAF8F3` (page background), Charcoal `#242424` (body text).
- **Motifs (subtle, not costume-like):** gold hairline frames inspired by temple arches (mehrab), fine jaali lattice textures at low opacity, a small kalash/lotus ornament as section dividers, generous ivory whitespace like a jeweller's display tray.
- **Logo:** RO monogram within a crest-like royal emblem (P1 deliverable: SVG concepts for approval; final logo should ideally be vector-refined by a designer).
- **Avoid:** stock "luxury template" layouts, carousels everywhere, heavy gradients, fake reviews/badges.
- **Imagery:** branded placeholders labelled "Photograph coming soon" until real product photographs are supplied.
