# 08 — Enquiry forms: setup and behaviour (P3)

The public enquiry form lives on **/contact** (`#enquiry`). One form covers all six
enquiry types — general, product, wholesale, bulk manufacturing, private label and
custom design. Links open it with the right type pre-selected:

| From | Link |
| --- | --- |
| Product page "Send an enquiry" | `/contact?product=CODE&size=…#enquiry` |
| Wholesale page | `/contact?type=wholesale#enquiry` |
| Custom manufacturing page | `/contact?type=custom_design#enquiry` |

Custom design, private label and bulk manufacturing enquiries can attach up to
3 files (JPG, PNG, WebP or PDF; 5 MB each, 8 MB in total).

## What happens on submit

1. The browser validates the form (same Zod schema as the server, messages in the visitor's language).
2. The server action (`src/features/enquiries/actions.ts`) re-validates and cleans every field.
3. Honeypot field filled → reports success but stores nothing.
4. Files are identified by their content (magic bytes), not their name or type.
5. Cloudflare Turnstile token is verified.
6. Rate limit per visitor: 5 per 10 minutes, 20 per day (salted IP hash; raw IPs are never stored).
7. Files go to the private `enquiry-attachments` bucket; the enquiry row is inserted with the
   server-only privileged client (the public role cannot read or write enquiries — see `supabase/tests/rls.test.sql`).
8. The visitor sees a reference number, e.g. `RO-2026-000123`.
9. Staff are emailed (if configured). Email failure never loses the enquiry — it is already saved.

## Required for production

The form **refuses submissions in production** (showing "contact us by WhatsApp, phone or email")
until all of these are set:

| Variable | Where to get it |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` | Supabase project (docs/07) |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` | Cloudflare dashboard → Turnstile → add the site's domain (free) |
| `IP_HASH_SALT` | 32+ random characters: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |

## Optional: email notifications

| Variable | Notes |
| --- | --- |
| `RESEND_API_KEY` | Resend account (free tier). |
| `RESEND_FROM_EMAIL` | Sender on a domain verified in Resend, e.g. `Ratnai Website <enquiries@your-domain>`. |

Recipients are read from `business_settings.enquiry_notification_emails`
(editable in Admin → Settings from P6; until then set it in the Supabase table editor).
No address is assumed — with no recipients, no email is sent.

## Development

Without Supabase, a submission is fully validated and then shown as a
"development preview — not saved". Turnstile is skipped when its keys are not set.
