-- Ratnai Ornaments — 0004: pricing inputs (silver rates, taxes & charges)
-- Silver rates are never hardcoded; they are entered daily by authorised admins.

create table public.silver_rates (
  id uuid primary key default gen_random_uuid(),
  purity_grade_id uuid not null references public.purity_grades (id) on delete restrict,
  rate_per_gram numeric(12,2) not null check (rate_per_gram > 0),
  effective_date date not null,
  source text check (char_length(source) <= 120),
  notes text check (char_length(notes) <= 500),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null default auth.uid(),
  unique (purity_grade_id, effective_date)
);

create index silver_rates_grade_date_idx
  on public.silver_rates (purity_grade_id, effective_date desc);

create table public.price_components (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z0-9_]{2,40}$'),
  name text not null check (char_length(name) between 1 and 120),
  kind public.price_component_kind not null,
  method public.calc_method not null,
  base public.calc_base not null default 'subtotal',
  value numeric(12,4) not null check (value >= 0),
  is_active boolean not null default false,
  sort_order int not null default 0,
  valid_from date,
  valid_to date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null,
  updated_by uuid references auth.users (id) on delete set null,
  constraint price_components_valid_range check (valid_to is null or valid_from is null or valid_to >= valid_from)
);

create trigger price_components_set_updated_at
  before update on public.price_components
  for each row execute function public.set_updated_at();
create trigger price_components_set_actor
  before insert or update on public.price_components
  for each row execute function public.set_actor_columns();

-- Latest rate for a grade effective on or before today (India time).
create or replace function public.current_silver_rate(grade uuid)
returns table (rate_per_gram numeric, effective_date date)
language sql
stable
security definer
set search_path = ''
as $$
  select sr.rate_per_gram, sr.effective_date
  from public.silver_rates sr
  where sr.purity_grade_id = grade
    and sr.effective_date <= (now() at time zone 'Asia/Kolkata')::date
  order by sr.effective_date desc
  limit 1;
$$;

revoke all on function public.current_silver_rate(uuid) from public;
grant execute on function public.current_silver_rate(uuid) to authenticated;

alter table public.silver_rates enable row level security;
alter table public.price_components enable row level security;
