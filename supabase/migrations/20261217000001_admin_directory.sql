-- Ratnai Ornaments — P6: staff directory and admin user overview
--
-- admin_users rows are readable only by owners/admins (and each user's own
-- row). Enquiry managers still need colleagues' names to assign enquiries and
-- read notes, so a minimal directory is exposed to every active admin.

create or replace function public.admin_user_directory()
returns table (id uuid, full_name text, role public.admin_role, is_active boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select au.id, au.full_name, au.role, au.is_active
  from public.admin_users au
  where public.is_admin()
  order by au.full_name;
$$;

revoke all on function public.admin_user_directory() from public, anon;
grant execute on function public.admin_user_directory() to authenticated;

-- Owners/admins see sign-in emails and invitation state (from auth.users)
-- when managing staff. Nobody else gets a row.
create or replace function public.admin_users_overview()
returns table (
  id uuid,
  full_name text,
  role public.admin_role,
  is_active boolean,
  email text,
  invited_pending boolean,
  last_sign_in_at timestamptz,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select au.id, au.full_name, au.role, au.is_active, u.email::text,
         u.email_confirmed_at is null and u.last_sign_in_at is null,
         u.last_sign_in_at, au.created_at
  from public.admin_users au
  join auth.users u on u.id = au.id
  where public.has_admin_role('{owner,admin}')
  order by au.is_active desc, au.full_name;
$$;

revoke all on function public.admin_users_overview() from public, anon;
grant execute on function public.admin_users_overview() to authenticated;

-- Supabase grants new functions to anon by default; visitors never insert
-- products, so they do not need the display-mode default either.
revoke execute on function public.default_price_display_mode() from anon;

