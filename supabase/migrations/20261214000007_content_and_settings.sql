-- Ratnai Ornaments — 0007: business settings, banners, page content, translation overrides
-- Contact details start NULL; the site hides any channel that is not configured.

create table public.business_settings (
  id smallint primary key default 1 check (id = 1),
  business_name text not null default 'Ratnai Ornaments',
  tagline jsonb not null default '{"en": "Pure Silver. Timeless Tradition."}'::jsonb,
  address_line1 text,
  address_line2 text,
  village_city text,
  taluka text,
  district text,
  state text,
  postal_code text check (postal_code ~ '^[1-9][0-9]{5}$'),
  country text not null default 'IN',
  phone_primary text check (phone_primary ~ '^\+[1-9][0-9]{6,14}$'),
  phone_secondary text check (phone_secondary ~ '^\+[1-9][0-9]{6,14}$'),
  whatsapp_number text check (whatsapp_number ~ '^\+[1-9][0-9]{6,14}$'),
  email_general extensions.citext,
  email_wholesale extensions.citext,
  gstin text check (gstin ~ '^[0-9]{2}[A-Z0-9]{13}$'),
  business_hours jsonb not null default '{}'::jsonb,
  map_url text check (map_url ~ '^https://'),
  social_links jsonb not null default '{}'::jsonb,
  years_of_experience int check (years_of_experience >= 0),
  default_price_display_mode public.price_display_mode not null default 'request_price',
  prices_globally_enabled boolean not null default false,
  price_rounding text not null default 'nearest_1' check (price_rounding in ('none', 'nearest_1', 'nearest_10')),
  show_price_breakup boolean not null default true,
  rate_staleness_days int not null default 1 check (rate_staleness_days between 0 and 30),
  enquiry_notification_emails text[] not null default '{}',
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);

create trigger business_settings_set_updated_at
  before update on public.business_settings
  for each row execute function public.set_updated_at();

insert into public.business_settings (id) values (1);

-- Public-safe projection of settings (no notification emails, no pricing internals).
create view public.public_business_settings
with (security_invoker = false) as
select
  business_name, tagline, address_line1, address_line2, village_city, taluka, district,
  state, postal_code, country, phone_primary, phone_secondary, whatsapp_number,
  email_general, email_wholesale, gstin, business_hours, map_url, social_links,
  years_of_experience, default_price_display_mode, prices_globally_enabled
from public.business_settings
where id = 1;

create table public.banners (
  id uuid primary key default gen_random_uuid(),
  placement text not null check (placement ~ '^[a-z0-9_]{2,60}$'),
  image_path text not null,
  mobile_image_path text,
  link_href text check (link_href ~ '^(/|https://)'),
  starts_at timestamptz,
  ends_at timestamptz,
  is_active boolean not null default false,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null,
  updated_by uuid references auth.users (id) on delete set null,
  constraint banners_window check (ends_at is null or starts_at is null or ends_at > starts_at)
);

create table public.banner_translations (
  banner_id uuid not null references public.banners (id) on delete cascade,
  locale public.locale_code not null,
  title text check (char_length(title) <= 120),
  subtitle text check (char_length(subtitle) <= 240),
  cta_label text check (char_length(cta_label) <= 40),
  alt_text text not null check (char_length(alt_text) between 1 and 200),
  primary key (banner_id, locale)
);

create table public.site_content (
  id uuid primary key default gen_random_uuid(),
  page text not null check (page in ('home', 'about', 'wholesale', 'custom', 'contact')),
  section_key text not null check (section_key ~ '^[a-z0-9_]{2,60}$'),
  sort_order int not null default 0,
  is_active boolean not null default true,
  image_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null,
  updated_by uuid references auth.users (id) on delete set null,
  unique (page, section_key)
);

create table public.site_content_translations (
  content_id uuid not null references public.site_content (id) on delete cascade,
  locale public.locale_code not null,
  heading text check (char_length(heading) <= 200),
  body text check (char_length(body) <= 10000),
  extra jsonb not null default '{}'::jsonb,
  primary key (content_id, locale)
);

create table public.translation_overrides (
  locale public.locale_code not null,
  namespace text not null check (namespace ~ '^[A-Za-z0-9_.]{1,60}$'),
  key text not null check (key ~ '^[A-Za-z0-9_.]{1,120}$'),
  value text not null check (char_length(value) <= 2000),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null default auth.uid(),
  primary key (locale, namespace, key)
);

do $$
declare t text;
begin
  foreach t in array array['banners','site_content']
  loop
    execute format('create trigger %I before update on public.%I for each row execute function public.set_updated_at()', t || '_set_updated_at', t);
    execute format('create trigger %I before insert or update on public.%I for each row execute function public.set_actor_columns()', t || '_set_actor', t);
  end loop;
end $$;

create trigger translation_overrides_set_updated_at
  before update on public.translation_overrides
  for each row execute function public.set_updated_at();

alter table public.business_settings enable row level security;
alter table public.banners enable row level security;
alter table public.banner_translations enable row level security;
alter table public.site_content enable row level security;
alter table public.site_content_translations enable row level security;
alter table public.translation_overrides enable row level security;
