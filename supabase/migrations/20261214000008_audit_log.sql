-- Ratnai Ornaments — 0008: audit log of admin changes (append-only, trigger-written)

create table public.audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid,
  action text not null check (action in ('INSERT', 'UPDATE', 'DELETE')),
  table_name text not null,
  record_id text,
  old_data jsonb,
  new_data jsonb,
  created_at timestamptz not null default now()
);

create index audit_log_table_record_idx on public.audit_log (table_name, record_id, created_at desc);
create index audit_log_created_idx on public.audit_log (created_at desc);

create or replace function public.audit_row_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  rec jsonb := to_jsonb(coalesce(new, old));
begin
  insert into public.audit_log (actor_id, action, table_name, record_id, old_data, new_data)
  values (
    (select auth.uid()),
    tg_op,
    tg_table_name,
    coalesce(rec ->> 'id', rec ->> 'product_id', rec ->> 'category_id',
             rec ->> 'collection_id', rec ->> 'banner_id', rec ->> 'content_id',
             (rec ->> 'locale') || ':' || (rec ->> 'namespace') || ':' || (rec ->> 'key')),
    case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end,
    case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end
  );
  return coalesce(new, old);
end;
$$;

do $$
declare t text;
begin
  foreach t in array array[
    'admin_users', 'purity_grades', 'categories', 'category_translations', 'collections',
    'collection_translations', 'products', 'product_translations', 'product_collections',
    'product_variants', 'product_images', 'silver_rates', 'price_components',
    'inventory_movements', 'business_settings', 'banners', 'banner_translations',
    'site_content', 'site_content_translations', 'translation_overrides'
  ]
  loop
    execute format(
      'create trigger %I after insert or update or delete on public.%I for each row execute function public.audit_row_change()',
      t || '_audit', t
    );
  end loop;
end $$;

-- Enquiry workflow changes (status/assignment) and deletions are audited too,
-- but not inserts, to avoid duplicating customer personal data in the log.
create trigger enquiries_audit
  after update or delete on public.enquiries
  for each row execute function public.audit_row_change();

alter table public.audit_log enable row level security;
