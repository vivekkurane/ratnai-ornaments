-- Ratnai Ornaments — 0006: enquiries
-- Public enquiries are inserted only by the server (privileged client) after
-- Zod validation, bot verification and rate limiting. anon has no access.

create sequence public.enquiry_reference_seq;

create or replace function public.next_enquiry_reference()
returns text
language sql
volatile
security definer
set search_path = ''
as $$
  select 'RO-' || to_char(now() at time zone 'Asia/Kolkata', 'YYYY') || '-'
         || lpad(nextval('public.enquiry_reference_seq')::text, 6, '0');
$$;

revoke all on function public.next_enquiry_reference() from public;
grant execute on function public.next_enquiry_reference() to service_role;

create table public.enquiries (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique default public.next_enquiry_reference(),
  type public.enquiry_type not null,
  status public.enquiry_status not null default 'new',
  name text not null check (char_length(name) between 1 and 120),
  phone text check (phone ~ '^\+[1-9][0-9]{6,14}$'),
  email extensions.citext check (char_length(email) <= 254 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  company_name text check (char_length(company_name) <= 160),
  gst_number text check (gst_number ~ '^[0-9]{2}[A-Z0-9]{13}$'),
  city text check (char_length(city) <= 80),
  state text check (char_length(state) <= 80),
  country text not null default 'IN' check (country ~ '^[A-Z]{2}$'),
  message text not null check (char_length(message) between 1 and 4000),
  product_id uuid references public.products (id) on delete set null,
  variant_id uuid references public.product_variants (id) on delete set null,
  quantity int check (quantity > 0 and quantity <= 1000000),
  details jsonb not null default '{}'::jsonb check (jsonb_typeof(details) = 'object'),
  preferred_contact text check (preferred_contact in ('whatsapp', 'phone', 'email')),
  locale public.locale_code not null default 'en',
  consent boolean not null check (consent),
  assigned_to uuid references public.admin_users (id) on delete set null,
  ip_hash text check (char_length(ip_hash) <= 128),
  user_agent text check (char_length(user_agent) <= 400),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint enquiries_contact_required check (phone is not null or email is not null)
);

create index enquiries_type_status_idx on public.enquiries (type, status, created_at desc);
create index enquiries_assigned_idx on public.enquiries (assigned_to);

create trigger enquiries_set_updated_at
  before update on public.enquiries
  for each row execute function public.set_updated_at();

-- Admins may only change workflow fields, never what the customer submitted.
create or replace function public.guard_enquiry_updates()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select auth.uid()) is not null and (
       new.type, new.name, new.phone, new.email, new.company_name, new.gst_number,
       new.city, new.state, new.country, new.message, new.product_id, new.variant_id,
       new.quantity, new.details, new.locale, new.consent, new.ip_hash, new.user_agent,
       new.reference, new.created_at
     ) is distinct from (
       old.type, old.name, old.phone, old.email, old.company_name, old.gst_number,
       old.city, old.state, old.country, old.message, old.product_id, old.variant_id,
       old.quantity, old.details, old.locale, old.consent, old.ip_hash, old.user_agent,
       old.reference, old.created_at
     ) then
    raise exception 'Only status and assignment can be changed on an enquiry';
  end if;
  return new;
end;
$$;

create trigger enquiries_guard_updates
  before update on public.enquiries
  for each row execute function public.guard_enquiry_updates();

create table public.enquiry_notes (
  id uuid primary key default gen_random_uuid(),
  enquiry_id uuid not null references public.enquiries (id) on delete cascade,
  author_id uuid references public.admin_users (id) on delete set null default auth.uid(),
  body text not null check (char_length(body) between 1 and 4000),
  created_at timestamptz not null default now()
);

create index enquiry_notes_enquiry_idx on public.enquiry_notes (enquiry_id, created_at);

create table public.enquiry_attachments (
  id uuid primary key default gen_random_uuid(),
  enquiry_id uuid not null references public.enquiries (id) on delete cascade,
  storage_path text not null,
  mime_type text not null check (mime_type in ('image/jpeg', 'image/png', 'image/webp', 'application/pdf')),
  size_bytes int not null check (size_bytes > 0 and size_bytes <= 5242880),
  original_name text check (char_length(original_name) <= 200),
  created_at timestamptz not null default now()
);

create index enquiry_attachments_enquiry_idx on public.enquiry_attachments (enquiry_id);

-- Rate limiting for public forms (salted IP hashes only, never raw IPs).
create table public.rate_limit_events (
  id bigint generated always as identity primary key,
  bucket text not null check (char_length(bucket) <= 60),
  ip_hash text not null check (char_length(ip_hash) <= 128),
  created_at timestamptz not null default now()
);

create index rate_limit_events_lookup_idx
  on public.rate_limit_events (bucket, ip_hash, created_at desc);

alter table public.enquiries enable row level security;
alter table public.enquiry_notes enable row level security;
alter table public.enquiry_attachments enable row level security;
alter table public.rate_limit_events enable row level security;
