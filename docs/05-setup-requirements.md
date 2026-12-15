# 05 — Initial Setup Requirements

## A. Developer machine (before P1)

| Item | Status | Action |
|---|---|---|
| Node.js LTS (22.x or 24.x) | v20.20.2 installed (end-of-life) | Install Node 22/24 LTS (e.g., via `winget install OpenJS.NodeJS.LTS` or nvm-windows) |
| npm | 10.8.2 | OK |
| git + GitHub CLI | Installed | Run `gh auth login` if not already authenticated |
| Supabase CLI | Available via `npx supabase` | Will be added as a dev dependency in P1 |
| Docker Desktop | Not installed | Optional. Only needed for a fully local Supabase stack; we will use a hosted dev project instead |
| Editor | — | VS Code recommended (ESLint, Prettier, Tailwind IntelliSense extensions) |

## B. Accounts & services (owner of the business should own these accounts)

| Service | Purpose | Tier | Needed by |
|---|---|---|---|
| GitHub | Private repository, CI | Free | P1 |
| Supabase — **dev** project | Development DB/Auth/Storage, region Mumbai | Free | P1 |
| Supabase — **prod** project | Production | Free to start; Pro recommended at launch | P7 |
| Hosting (Cloudflare / Vercel / Netlify — decision R-03) | App hosting, preview deployments | Free / Pro | P2 preview, P7 prod |
| Cloudflare Turnstile | Form bot protection | Free | P3 |
| Transactional email (e.g., Resend) | Enquiry notification emails | Free tier | P3 |
| Domain name | e.g., ratnaiornaments.com / .in (to confirm) | Paid (yearly) | P7 |

> Please create accounts with a business email and add the developer as a collaborator, rather than sharing passwords.

## C. Environment variables (names only — values never committed)

```
# Public (safe in browser)
NEXT_PUBLIC_SITE_URL=
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=      # or legacy anon key
NEXT_PUBLIC_TURNSTILE_SITE_KEY=

# Server-only (secret)
SUPABASE_SECRET_KEY=                       # or legacy service_role key — server only
TURNSTILE_SECRET_KEY=
IP_HASH_SALT=                              # random 32+ bytes
RESEND_API_KEY=
SUPABASE_DB_PASSWORD=                      # CLI only, for `supabase db push`
```

Stored in `.env.local` (git-ignored) locally, and in the hosting provider's / GitHub Actions' encrypted secrets. `lib/env.ts` validates them at startup.

## D. Business inputs required (nothing will be invented)

| # | Input | Needed by | Notes |
|---|---|---|---|
| 1 | Phone number(s), WhatsApp number, enquiry email(s) | P3 (can be added any time in Admin) | Site hides any channel not configured |
| 2 | Full business address, Google Maps link, business hours | P2 | Hupari, Tal. Hatkanangale, Dist. Kolhapur — need street/PIN |
| 3 | GSTIN (if it should be displayed) | P6 | Optional |
| 4 | Logo files (if an existing logo exists) or approval of RO monogram concepts | P1 | Vector preferred |
| 5 | Purity confirmation per product line | P4 | See risk R-01 |
| 6 | Product list (spreadsheet): code, name, category, collection(s), net/gross weight, sizes/variants, purity grade, making charge type/value, availability | P4 | We will provide a template |
| 7 | Real product photographs | P2 onwards | Placeholders until supplied; see photo guidance below |
| 8 | Silver-rate source and who updates it daily | P5 | Manual daily entry in V1 |
| 9 | Tax/charge rules confirmed by accountant | P5 | Not hardcoded |
| 10 | Company story, years in business (20+), craftsmanship, wholesale terms (MOQ, lead times, private-label process) | P2 | English first; we can draft for your approval |
| 11 | Marathi & Hindi reviewer (native speaker) | P7 | Reviews all translated copy |
| 12 | List of admin users and their roles | P1/P6 | Owner account first |
| 13 | Privacy policy / terms content (or approval of a draft) | P3 | Forms collect personal data |
| 14 | Social media links | P2 | Optional |

**Photo guidance (for later):** plain ivory or navy background, natural/diffused light, 3–5 angles per product, one scale shot (on hand/wrist or next to a ruler), minimum 2000 px on the long edge, consistent framing.
