-- Ratnai Ornaments — 0003: catalogue (categories, collections, purity, products, variants, images)

-- Purity grades are configurable; no product is assumed to be any particular purity.
create table public.purity_grades (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[0-9]{3}(\.[0-9])?$'),
  purity_percent numeric(6,3) not null check (purity_percent > 0 and purity_percent <= 100),
  label text not null,
  is_active boolean not null default false,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null,
  updated_by uuid references auth.users (id) on delete set null
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  parent_id uuid references public.categories (id) on delete set null,
  sort_order int not null default 0,
  is_active boolean not null default true,
  image_path text,
  default_making_charge_type public.making_charge_type,
  default_making_charge_value numeric(12,2) check (default_making_charge_value >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null,
  updated_by uuid references auth.users (id) on delete set null,
  constraint categories_making_charge_pair check (
    (default_making_charge_type is null) = (default_making_charge_value is null)
  ),
  constraint categories_not_own_parent check (parent_id is distinct from id)
);

create table public.category_translations (
  category_id uuid not null references public.categories (id) on delete cascade,
  locale public.locale_code not null,
  name text not null check (char_length(name) between 1 and 120),
  description text check (char_length(description) <= 2000),
  seo_title text check (char_length(seo_title) <= 70),
  seo_description text check (char_length(seo_description) <= 170),
  primary key (category_id, locale)
);

create table public.collections (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  sort_order int not null default 0,
  is_active boolean not null default true,
  hero_image_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null,
  updated_by uuid references auth.users (id) on delete set null
);

create table public.collection_translations (
  collection_id uuid not null references public.collections (id) on delete cascade,
  locale public.locale_code not null,
  name text not null check (char_length(name) between 1 and 120),
  tagline text check (char_length(tagline) <= 200),
  description text check (char_length(description) <= 4000),
  seo_title text check (char_length(seo_title) <= 70),
  seo_description text check (char_length(seo_description) <= 170),
  primary key (collection_id, locale)
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z0-9-]{2,32}$'),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  category_id uuid references public.categories (id) on delete set null,
  status public.publish_status not null default 'draft',
  availability public.availability_status not null default 'made_to_order',
  purity_grade_id uuid references public.purity_grades (id) on delete set null,
  purity_verified boolean not null default false,
  gross_weight_g numeric(10,3) check (gross_weight_g > 0),
  net_weight_g numeric(10,3) check (net_weight_g > 0),
  weight_tolerance_note text check (char_length(weight_tolerance_note) <= 120),
  making_charge_type public.making_charge_type,
  making_charge_value numeric(12,2) check (making_charge_value >= 0),
  price_display_mode public.price_display_mode not null default 'request_price',
  is_featured boolean not null default false,
  is_customisable boolean not null default false,
  min_order_qty_wholesale int check (min_order_qty_wholesale > 0),
  sort_order int not null default 0,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null,
  updated_by uuid references auth.users (id) on delete set null,
  constraint products_weight_order check (
    net_weight_g is null or gross_weight_g is null or net_weight_g <= gross_weight_g
  ),
  constraint products_making_charge_pair check (
    (making_charge_type is null) = (making_charge_value is null)
  ),
  constraint products_verified_needs_grade check (
    not purity_verified or purity_grade_id is not null
  )
);

create index products_status_sort_idx on public.products (status, sort_order);
create index products_category_idx on public.products (category_id);
create index products_featured_idx on public.products (is_featured) where is_featured;

create table public.product_translations (
  product_id uuid not null references public.products (id) on delete cascade,
  locale public.locale_code not null,
  name text not null check (char_length(name) between 1 and 160),
  short_description text check (char_length(short_description) <= 300),
  description text check (char_length(description) <= 8000),
  care_instructions text check (char_length(care_instructions) <= 2000),
  seo_title text check (char_length(seo_title) <= 70),
  seo_description text check (char_length(seo_description) <= 170),
  og_image_path text,
  primary key (product_id, locale)
);

create index product_translations_search_idx on public.product_translations
  using gin (to_tsvector('simple', name || ' ' || coalesce(short_description, '')));

create table public.product_collections (
  product_id uuid not null references public.products (id) on delete cascade,
  collection_id uuid not null references public.collections (id) on delete cascade,
  primary key (product_id, collection_id)
);

create index product_collections_collection_idx on public.product_collections (collection_id);

create table public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  sku text not null unique check (sku ~ '^[A-Z0-9-]{2,48}$'),
  size_label text check (char_length(size_label) <= 60),
  variant_label text check (char_length(variant_label) <= 60),
  net_weight_g numeric(10,3) check (net_weight_g > 0),
  gross_weight_g numeric(10,3) check (gross_weight_g > 0),
  making_charge_type public.making_charge_type,
  making_charge_value numeric(12,2) check (making_charge_value >= 0),
  availability public.availability_status,
  stock_qty int not null default 0 check (stock_qty >= 0),
  is_active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null,
  updated_by uuid references auth.users (id) on delete set null,
  constraint variants_making_charge_pair check (
    (making_charge_type is null) = (making_charge_value is null)
  ),
  constraint variants_weight_order check (
    net_weight_g is null or gross_weight_g is null or net_weight_g <= gross_weight_g
  )
);

create index product_variants_product_idx on public.product_variants (product_id, sort_order);

create table public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  variant_id uuid references public.product_variants (id) on delete set null,
  storage_path text not null,
  width int check (width > 0),
  height int check (height > 0),
  is_primary boolean not null default false,
  -- Placeholder artwork is labelled on the site; never shown as a real product photo.
  is_placeholder boolean not null default false,
  sort_order int not null default 0,
  alt_text jsonb not null default '{}'::jsonb check (jsonb_typeof(alt_text) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null,
  updated_by uuid references auth.users (id) on delete set null
);

create index product_images_product_idx on public.product_images (product_id, sort_order);
create unique index product_images_one_primary_idx
  on public.product_images (product_id) where is_primary;

-- Shared timestamp / actor triggers
do $$
declare t text;
begin
  foreach t in array array['purity_grades','categories','collections','products','product_variants','product_images']
  loop
    execute format('create trigger %I before update on public.%I for each row execute function public.set_updated_at()', t || '_set_updated_at', t);
    execute format('create trigger %I before insert or update on public.%I for each row execute function public.set_actor_columns()', t || '_set_actor', t);
  end loop;
end $$;

-- Set published_at the first time a product is published.
create or replace function public.set_product_published_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'published' and new.published_at is null then
    new.published_at := now();
  end if;
  return new;
end;
$$;

create trigger products_published_at
  before insert or update of status on public.products
  for each row execute function public.set_product_published_at();

alter table public.purity_grades enable row level security;
alter table public.categories enable row level security;
alter table public.category_translations enable row level security;
alter table public.collections enable row level security;
alter table public.collection_translations enable row level security;
alter table public.products enable row level security;
alter table public.product_translations enable row level security;
alter table public.product_collections enable row level security;
alter table public.product_variants enable row level security;
alter table public.product_images enable row level security;
