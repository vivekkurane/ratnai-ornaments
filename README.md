# Ratnai Ornaments — Digital Jewellery Platform

_Pure Silver. Timeless Tradition._

Website and business management application for Ratnai Ornaments, silver jewellery manufacturers in Hupari, Tal. Hatkanangale, Dist. Kolhapur, Maharashtra.

## Status: Phase P1 — Foundation (awaiting review)

| Phase                       | State                      |
| --------------------------- | -------------------------- |
| P0 Discovery & Architecture | Approved                   |
| P1 Foundation               | Complete — awaiting review |
| P2–P7                       | Not started                |

## Stack

Next.js 16 (App Router, Cache Components) · TypeScript · Tailwind CSS v4 · shadcn/ui (Radix) · next-intl (en / mr / hi) · Supabase (Postgres + RLS, Auth, Storage) · Zod · React Hook Form · Lucide · Vitest

## Getting started

```powershell
npm install
```

```powershell
Copy-Item .env.example .env.local
```

```powershell
npm run dev
```

Open http://localhost:3000 (redirects to `/en`). The public site runs without Supabase; the admin area at `/admin` needs a Supabase project — see [docs/07-supabase-setup.md](docs/07-supabase-setup.md).

## Scripts

| Script                                                 | Purpose                                           |
| ------------------------------------------------------ | ------------------------------------------------- |
| `npm run dev` / `build` / `start`                      | Next.js                                           |
| `npm run lint` · `typecheck` · `test` · `format:check` | Quality gates (all run in CI)                     |
| `npm run db:push`                                      | Apply `supabase/migrations` to the linked project |
| `npm run db:test`                                      | pgTAP RLS tests against the linked project        |
| `npm run db:types`                                     | Regenerate `src/types/database.types.ts`          |

## Documentation

| Document                                                 | Contents                                               |
| -------------------------------------------------------- | ------------------------------------------------------ |
| [01 — Architecture](docs/01-architecture.md)             | Stack, rendering, i18n, pricing engine, hosting, roles |
| [02 — Folder Structure](docs/02-folder-structure.md)     | Repository layout and conventions                      |
| [03 — Database Design](docs/03-database-design.md)       | Tables, RLS matrix, storage                            |
| [04 — Roadmap](docs/04-roadmap.md)                       | Phases P0–P7                                           |
| [05 — Setup Requirements](docs/05-setup-requirements.md) | Accounts, env vars, business inputs                    |
| [06 — Risks & Security](docs/06-risks-and-security.md)   | Risk register, controls, open questions                |
| [07 — Supabase Setup](docs/07-supabase-setup.md)         | Step-by-step dev project setup                         |
| [08 — Enquiries Setup](docs/08-enquiries-setup.md)       | Email, WhatsApp, Turnstile, retention                  |
| [09 — Pricing Setup](docs/09-pricing-setup.md)           | Rates, making charges, taxes, switching prices on      |
| [10 — Back-office Guide](docs/10-back-office-guide.md)   | Enquiries, banners, page text, settings, staff         |
