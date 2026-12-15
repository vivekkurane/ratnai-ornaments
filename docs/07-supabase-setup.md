# 07 — Supabase Setup (dev project)

Docker is not installed on the development machine, so we use a **hosted Supabase dev project**. Production gets its own separate project later (P7).

## 1. Create the project
1. Sign in at supabase.com with the business account → **New project**.
2. Name: `ratnai-ornaments-dev` · Region: **South Asia (Mumbai)** · generate a strong database password and store it in a password manager.

## 2. Configure Auth (Dashboard → Authentication)
`supabase/config.jsonc` only affects a local stack; set these on the hosted project:
- **Sign In / Providers → Email:** keep enabled. **Allow new users to sign up: OFF** (invite-only).
- **Passwords:** minimum length 12, require lowercase, uppercase and digits; enable leaked-password protection if available on your plan.
- **URL Configuration:** Site URL `http://localhost:3000`; Redirect URLs `http://localhost:3000/auth/confirm`.
- **Emails → Templates:**
  - *Invite user* link: `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=invite`
  - *Reset password* link: `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery`

## 3. Connect the app
Dashboard → **Project Settings → API Keys**. Copy into `.env.local` (copy from `.env.example`):
- `NEXT_PUBLIC_SUPABASE_URL` — project URL
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` — publishable key (`sb_publishable_…`)
- `SUPABASE_SECRET_KEY` — secret key (`sb_secret_…`), server only, never shared

## 4. Apply migrations
```powershell
npx supabase login
npx supabase link --project-ref <your-project-ref>
npm run db:push
```
Then load the **dev-only** demo data: open `supabase/seed.sql` in Dashboard → SQL Editor and run it. Never run it on production.

## 5. Create the owner account
1. Dashboard → Authentication → Users → **Invite user** (owner's email).
2. Dashboard → SQL Editor:
   ```sql
   insert into public.admin_users (id, full_name, role)
   select id, 'Owner Full Name', 'owner' from auth.users where email = 'owner@example.com';
   ```
3. The owner opens the invite email → sets a password → lands on `/admin`.

## 6. Verify
```powershell
npm run db:test
```
```powershell
npm run db:types
```
`db:test` runs the pgTAP RLS tests in `supabase/tests` against the linked project (inside a rolled-back transaction). `db:types` replaces the hand-written bootstrap types with generated ones.
