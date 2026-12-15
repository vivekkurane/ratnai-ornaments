# 04 — Implementation Roadmap

Each phase ends with a review. **No phase starts until the previous one is explicitly approved.**

| Phase | Name | Scope | Exit criteria |
|---|---|---|---|
| **P0** | Discovery & Architecture | Environment inspection; architecture, folder structure, database design, roadmap, setup requirements, risks. **Documents only — no application code.** | Documents reviewed; open questions answered; P1 approved |
| **P1** | Foundation | Git repo + GitHub; Next.js/TypeScript/Tailwind/shadcn scaffold; ESLint/Prettier; CI; Zod-validated env; brand tokens & typography (Latin + Devanagari); logo concepts (SVG); `next-intl` routing (`en`/`mr`/`hi`) with header/footer & language switcher; Supabase dev project linked; migrations 0001–0010 (schema, RLS, storage) + pgTAP RLS tests; generated DB types; admin login, invite-only auth, role guard, empty admin shell | `npm run build` passes in CI; RLS tests pass; admin can log in; locale switching works; no secrets in repo |
| **P2** | Public website (catalogue) | Homepage, 4 collection pages, product listing (filters, search by code/name, pagination), product details (gallery, variants, purity/weight display rules, "Request Latest Price", WhatsApp CTA), About, Contact, Custom Manufacturing, Wholesale/B2B pages (content from DB); placeholder imagery; loading/empty/error states; SEO metadata, sitemap, robots, hreflang, JSON-LD (Organization, Product without price) | Responsive 360 px+; Lighthouse targets met on staging; content renders in all 3 locales |
| **P3** | Enquiries | WhatsApp deep links with product code/details; general contact, product, wholesale, bulk-manufacturing, private-label and custom-design forms (RHF + Zod, server validation, sanitisation, Turnstile, rate limiting, attachments for custom designs); confirmation screens with reference number; email notification to configured addresses (free-tier transactional email, e.g. Resend) | Forms stored in Supabase; spam controls verified; anon cannot read enquiries (tested) |
| **P4** | Admin — catalogue & inventory | Dashboard overview (counts, recent enquiries, today's rate status); products CRUD with translations, variants, collections, SEO; image upload/reorder/primary/placeholder flag; categories & collections; inventory ledger & stock adjustments | Catalog manager can fully manage catalogue without developer help; audit log populated |
| **P5** | Admin — pricing | Purity grades; daily silver-rate entry & history; category/product/variant making charges (fixed or per-gram); taxes & other charges; global/per-product price display mode; pricing preview with breakdown; unit-tested calculator | Calculated prices match hand-worked examples supplied by the business |
| **P6** | Admin — enquiries, content & settings | Enquiry inbox with tabs by type, status workflow, assignment, internal notes, CSV export; banners; page content sections; language-content overrides; business settings (contact details, hours, social, GSTIN); admin user management (owner) | Business can update contact details, banners, copy and translations without code changes |
| **P7** | Hardening & launch | Accessibility audit (axe + manual keyboard/screen-reader), performance tuning, security review (headers/CSP, RLS re-test, dependency audit), Playwright smoke suite, native-speaker translation review, production Supabase project, hosting setup, domain/DNS, backups, analytics (optional), handover docs & admin user guide | Launch checklist signed off by the business |

## Post-V1 candidates (not in scope)
Online payments / checkout, customer accounts & wishlists, automated silver-rate feed, WhatsApp Business API integration, B2B price lists per customer, PDF catalogue generation, blog/journal.

## Working agreement
- Small, reviewable PRs per feature; every PR passes CI.
- Business requirements in the original brief are tracked as acceptance criteria per phase; nothing is silently dropped.
- Any change to scope or data model is raised for approval first.
