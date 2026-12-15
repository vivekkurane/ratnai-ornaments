-- Ratnai Ornaments — 0001: extensions, enums, shared trigger functions

create extension if not exists citext with schema extensions;
create extension if not exists pgcrypto with schema extensions;

create type public.locale_code as enum ('en', 'mr', 'hi');

create type public.admin_role as enum (
  'owner', 'admin', 'catalog_manager', 'content_editor', 'enquiry_manager'
);

create type public.publish_status as enum ('draft', 'published', 'archived');

create type public.availability_status as enum (
  'in_stock', 'made_to_order', 'out_of_stock', 'discontinued'
);

create type public.making_charge_type as enum ('fixed', 'per_gram');

create type public.price_display_mode as enum ('request_price', 'calculated', 'hidden');

create type public.price_component_kind as enum ('tax', 'charge');
create type public.calc_method as enum ('percent', 'fixed');
create type public.calc_base as enum ('silver_value', 'making_charge', 'subtotal');

create type public.enquiry_type as enum (
  'general', 'product', 'wholesale', 'bulk_manufacturing', 'private_label', 'custom_design'
);

create type public.enquiry_status as enum (
  'new', 'in_progress', 'quoted', 'won', 'lost', 'closed', 'spam'
);

create type public.inventory_reason as enum (
  'opening_stock', 'production', 'sale', 'adjustment', 'return', 'damage'
);

-- Keeps updated_at current on every UPDATE.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Stamps created_by / updated_by with the acting user (null for service role).
create or replace function public.set_actor_columns()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.created_by := coalesce(new.created_by, auth.uid());
  end if;
  new.updated_by := auth.uid();
  return new;
end;
$$;
