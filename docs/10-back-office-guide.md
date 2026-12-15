# 10 — Back-office guide (enquiries, content, settings, staff)

Everything here is done at `/admin`. No code changes are needed to update contact details,
banners, website text or translations.

## Who can do what

| Area | Roles |
|---|---|
| Enquiries (inbox, status, assignment, notes, CSV export) | owner, admin, enquiry_manager |
| Banners, Page content, Translations | owner, admin, content_editor |
| Business settings | owner, admin |
| Staff (invite, change role, suspend) | owner, admin — only an owner can grant or edit the owner role, or remove staff |

The database enforces these rules with Row Level Security, so they also apply outside the UI.

## Enquiries

- **Inbox:** tabs by type (with open counts), status filters, *Assigned to me / Unassigned*, and search
  by reference, name, email, phone, company or city.
- **Workflow:** New → In progress → Quoted → Won / Lost / Closed (or Spam). Only status and assignee
  can change. What the customer sent is never edited.
- **Notes** are internal and never shown to customers. Authors (and owners) can delete them.
- **History** (owner/admin) lists status and assignment changes from the audit log.
- **Export CSV** downloads the current filtered view (newest 5,000). It opens safely in Excel:
  values that look like formulas are neutralised.

## Banners (Website → Banners)

- Shown below the homepage hero. Up to 3 live banners, ordered by *sort order*.
- Upload the business's **own photographs** (desktop ≥ 1200 px wide; optional phone crop
  ≥ 600 px). Do not use AI-generated jewellery images as if they were real products.
- Optional start and end times are in India time. A banner with no image text shows only the image.
- Links can be site paths (`/collections/anklets`; a pasted `/en/…` prefix is removed so each visitor stays in their language) or `https://` addresses (open in a new tab).
- Changes appear on the site within about 5 minutes.

## Page content and Translations

- **Page content** lists the website text page by page. **Translations** lists every text with
  filters for *missing Marathi/Hindi* and *edited*.
- Edit English, Marathi and Hindi side by side. **Clear a box to restore the original text.**
  Marathi/Hindi left empty fall back to English.
- Words in braces such as `{name}` or `{count, plural, …}` are filled in by the site. Keep them
  exactly as they are. Saving is refused if one is missing, added or misspelt.
- Changes appear immediately after saving.
- Machine-drafted Marathi/Hindi still needs a native-speaker review (see [06](06-risks-and-security.md)).

> The `site_content` table from the original design is reserved and unused in V1. Website copy
> is edited through translation overrides, so text changes apply exactly where the text already
> appears.

## Business settings

Business name, phones, WhatsApp, emails, address, map link, GSTIN, business hours (per
language), social links (https only) and the addresses that receive enquiry notifications.
**Leave a field empty to hide it on the website.** Nothing is filled in by default. Changes
appear on the site within minutes.

## Staff

- **Invite** sends a Supabase invite email; the person sets a password at `/admin/set-password`.
  This needs `SUPABASE_SECRET_KEY` on the server and the invite email template from
  [07 — Supabase setup](07-supabase-setup.md#2-configure-auth-dashboard--authentication).
- **Resend invitation / Send password link** emails a link to set a new password (Supabase
  *Reset password* template). Use it when an invitation expired or someone forgot their password.
  Inviting someone who already has a sign-in account grants access and sends this link.
- **Suspend** (untick *Back-office access*) blocks back-office access at once without deleting anything.
- **Remove** (owner only) deletes the back-office role; the login account stays in
  Supabase Auth and can be deleted there.
- You cannot change your own role, suspend yourself or remove yourself.
