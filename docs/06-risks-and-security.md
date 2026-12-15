# 06 — Risks & Security Considerations

## 1. Business & product risks

| ID | Risk | Impact | Mitigation |
|---|---|---|---|
| R-01 | **Purity claims.** The brief states 99.99% silver. Fine silver (999.9) is very soft, and many ornaments (anklets, chains, kids' jewellery) are commonly made in lower grades for strength. A blanket "99.99%" claim on every product could be inaccurate and create consumer-protection exposure. | High | Purity is configured **per product** via `purity_grades`, must be marked `purity_verified` before display/pricing, otherwise "Purity details on request". Business confirms grades per product line. Review applicable BIS hallmarking rules for silver articles with the business. |
| R-02 | **Misleading imagery.** Using AI-generated or stock jewellery as if it were Ratnai products. | High | Placeholders are branded artwork (no jewellery depicted) flagged `is_placeholder`; site labels them. Only business-supplied photographs are used for products. |
| R-03 | **Hosting terms.** Vercel's free *Hobby* plan is restricted to non-commercial use; this is a commercial site. | Medium | Choose Cloudflare Workers (OpenNext, free tier permits commercial use) or Netlify free, or budget Vercel Pro. **Decision needed before P2 preview deploys.** |
| R-04 | **Supabase free-tier limits.** Free projects pause after ~1 week of inactivity; limited storage (≈1 GB) and egress; no point-in-time recovery. | Medium | Use free for dev; upgrade prod to Pro at launch, or at minimum schedule backups (`supabase db dump` via GitHub Actions) and optimise images. |
| R-05 | **Price accuracy.** Stale silver rate or wrong tax rule produces wrong indicative prices. | Medium | Default display mode is "Request Latest Price"; calculated prices require a rate dated today (configurable staleness window), show "as of" date and "indicative" disclaimer; admin dashboard warns when today's rate is missing. |
| R-06 | **Translation quality.** Machine-drafted Marathi/Hindi may be inaccurate or unnatural. | Medium | Native-speaker review before launch; English fallback with indicator; admin can correct any string. |
| R-07 | **Content dependency.** Launch blocked by missing photos/product data. | Medium | Placeholders + bulk product import template; phases P2–P6 can proceed with demo data in dev. |
| R-08 | **Node 20 end-of-life** on the dev machine. | Low | Upgrade to Node 22/24 LTS before P1. |
| R-09 | **No local Docker** ⇒ no local Supabase. | Low | Hosted dev project; migrations still versioned and tested; prod never used for development. |

## 2. Security controls

### Authentication & authorisation
- Invite-only admin accounts; public sign-ups disabled in Supabase Auth.
- Role-based access (`owner`, `admin`, `catalog_manager`, `content_editor`, `enquiry_manager`) enforced in **RLS** (authoritative), server actions (`requireAdmin`) and routing (`proxy.ts`).
- Server code uses `supabase.auth.getUser()` (validated with Supabase Auth) for authorization decisions — never trusts an unverified session cookie alone.
- MFA (TOTP) recommended for owner/admin; option to require `aal2` for settings, users and price components.
- Strong password policy and leaked-password protection enabled in Supabase Auth settings; session timeout configured.

### Database
- RLS enabled on **every** table, default deny; policies tested with pgTAP in CI against the dev project.
- Column-level grants hide commercially sensitive columns (e.g., making charges) from the public key; public reads go through display-safe views.
- `security definer` functions pin `search_path` and are granted only to the roles that need them.
- Secret/service-role key used only in one `server-only` module, for enquiry inserts and admin invites.
- Audit log of all admin changes.

### Input handling
- Every server action validates with Zod (types, lengths, enums, formats like phone/email/GSTIN), even though the client validates too.
- Sanitisation: public input is plain text (trim, Unicode-normalise, strip control characters, length caps); never rendered as HTML. Admin rich text is a restricted Markdown subset rendered through an allow-list sanitiser.
- Parameterised queries only (Supabase client); no string-built SQL.
- File uploads: MIME + magic-byte check, size limits, randomised file names, EXIF stripped, private bucket for enquiry attachments with short-lived signed URLs.
- WhatsApp message text is URL-encoded; product data inserted into it comes from the DB, not from the query string.

### Abuse prevention
- Cloudflare Turnstile on all public forms (verified server-side).
- Rate limiting per salted IP hash and form type; honeypot field; minimum time-to-submit check.
- Enquiry flood alerting via daily counts on the dashboard.

### Transport & headers
- HTTPS only (HSTS); security headers: Content-Security-Policy (nonce-based scripts, allow Supabase/Turnstile origins), `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `frame-ancestors 'none'`.
- Admin routes `noindex` and excluded from sitemap.

### Secrets & repository hygiene
- `.env*` git-ignored (except `.env.example` with names only); secrets only in hosting/GitHub encrypted secrets.
- GitHub secret scanning and push protection enabled; Dependabot for dependency updates; `npm audit` in CI.
- Separate dev and prod Supabase projects and keys; keys rotated if ever exposed.

### Privacy (India — DPDP Act 2023)
- Collect only what's needed for enquiries; explicit consent checkbox with a link to the privacy notice.
- IP addresses stored only as salted hashes; enquiry data access limited to enquiry roles.
- Retention policy (e.g., delete closed/spam enquiries after a configurable period) and a process to honour deletion requests — to be agreed with the business.

## 3. Open questions for the business (please answer during P0 review)

1. Which **purity grades** are actually used, and for which product lines? (R-01)
2. **Hosting choice:** Cloudflare (free, commercial OK) vs. Vercel Pro (paid) vs. Netlify? (R-03)
3. Should **making charges** be visible to the public when prices are shown, or only the final price?
4. Should calculated prices be **enabled at launch**, or start with "Request Latest Price" everywhere?
5. Preferred **domain name**?
6. Is there an **existing logo** or should we design the RO monogram from scratch?
7. Who will be the **owner admin**, and who else needs access (and which role)?
8. Wholesale terms to publish: **minimum order quantity, lead times, private-label process**?
9. Is a **privacy policy** already available, or should a draft be prepared for legal review?
