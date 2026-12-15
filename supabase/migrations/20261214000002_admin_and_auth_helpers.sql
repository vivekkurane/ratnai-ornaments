-- Ratnai Ornaments — 0002: admin users and authorisation helpers

create table public.admin_users (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null check (char_length(full_name) between 1 and 120),
  role public.admin_role not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null
);

comment on table public.admin_users is
  'Back-office users. Public sign-up is disabled; rows are created by an owner/admin invite.';

create trigger admin_users_set_updated_at
  before update on public.admin_users
  for each row execute function public.set_updated_at();

alter table public.admin_users enable row level security;

-- True when the current user is an active admin of any role.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.admin_users au
    where au.id = (select auth.uid()) and au.is_active
  );
$$;

-- True when the current user is an active admin holding one of the given roles.
create or replace function public.has_admin_role(roles public.admin_role[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.admin_users au
    where au.id = (select auth.uid()) and au.is_active and au.role = any (roles)
  );
$$;

-- Returns the current user's active admin role, or null.
create or replace function public.current_admin_role()
returns public.admin_role
language sql
stable
security definer
set search_path = ''
as $$
  select au.role from public.admin_users au
  where au.id = (select auth.uid()) and au.is_active;
$$;

revoke all on function public.is_admin() from public;
revoke all on function public.has_admin_role(public.admin_role[]) from public;
revoke all on function public.current_admin_role() from public;
grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.has_admin_role(public.admin_role[]) to anon, authenticated;
grant execute on function public.current_admin_role() to authenticated;

-- Prevent privilege escalation: only owners may create, promote to, demote or
-- modify owners; admins may manage non-owner roles; nobody may change their own role.
create or replace function public.guard_admin_user_changes()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_role public.admin_role := public.current_admin_role();
begin
  -- Service role / SQL editor (no JWT) is trusted for bootstrap.
  if (select auth.uid()) is null then
    return coalesce(new, old);
  end if;

  if tg_op = 'UPDATE' and new.id = (select auth.uid())
     and (new.role is distinct from old.role or new.is_active is distinct from old.is_active) then
    raise exception 'You cannot change your own role or status';
  end if;

  if actor_role is distinct from 'owner'::public.admin_role then
    if (tg_op in ('INSERT', 'UPDATE') and new.role = 'owner')
       or (tg_op in ('UPDATE', 'DELETE') and old.role = 'owner') then
      raise exception 'Only an owner can manage owner accounts';
    end if;
  end if;

  return coalesce(new, old);
end;
$$;

create trigger admin_users_guard
  before insert or update or delete on public.admin_users
  for each row execute function public.guard_admin_user_changes();
