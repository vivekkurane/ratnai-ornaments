-- Ratnai Ornaments — 0012: admin catalogue save functions (P4)
-- Each function runs as the calling admin (SECURITY INVOKER), so Row Level
-- Security and the audit triggers apply exactly as for direct table writes.
-- What they add is atomicity: a record, its translations and its links are
-- saved in one transaction, or not at all.
--
-- Translation payloads are objects keyed by locale: {"en": {...}, "mr": {...}}.
-- A locale whose name is empty is removed (the site falls back to English).

create or replace function public.admin_save_product(payload jsonb)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  pid uuid := nullif(payload ->> 'id', '')::uuid;
  loc text;
  tr jsonb;
begin
  if not public.has_admin_role('{owner,admin,catalog_manager}') then
    raise exception 'Not allowed to edit the catalogue' using errcode = '42501';
  end if;
  if nullif(trim(payload #>> '{translations,en,name}'), '') is null then
    raise exception 'An English name is required' using errcode = '23514';
  end if;

  if pid is null then
    insert into public.products (
      code, slug, category_id, status, availability, purity_grade_id, purity_verified,
      gross_weight_g, net_weight_g, weight_tolerance_note, is_featured, is_customisable,
      min_order_qty_wholesale, sort_order
    ) values (
      payload ->> 'code',
      payload ->> 'slug',
      nullif(payload ->> 'category_id', '')::uuid,
      (payload ->> 'status')::public.publish_status,
      (payload ->> 'availability')::public.availability_status,
      nullif(payload ->> 'purity_grade_id', '')::uuid,
      coalesce((payload ->> 'purity_verified')::boolean, false),
      (payload ->> 'gross_weight_g')::numeric,
      (payload ->> 'net_weight_g')::numeric,
      nullif(payload ->> 'weight_tolerance_note', ''),
      coalesce((payload ->> 'is_featured')::boolean, false),
      coalesce((payload ->> 'is_customisable')::boolean, false),
      (payload ->> 'min_order_qty_wholesale')::int,
      coalesce((payload ->> 'sort_order')::int, 0)
    )
    returning id into pid;
  else
    update public.products set
      code = payload ->> 'code',
      slug = payload ->> 'slug',
      category_id = nullif(payload ->> 'category_id', '')::uuid,
      status = (payload ->> 'status')::public.publish_status,
      availability = (payload ->> 'availability')::public.availability_status,
      purity_grade_id = nullif(payload ->> 'purity_grade_id', '')::uuid,
      purity_verified = coalesce((payload ->> 'purity_verified')::boolean, false),
      gross_weight_g = (payload ->> 'gross_weight_g')::numeric,
      net_weight_g = (payload ->> 'net_weight_g')::numeric,
      weight_tolerance_note = nullif(payload ->> 'weight_tolerance_note', ''),
      is_featured = coalesce((payload ->> 'is_featured')::boolean, false),
      is_customisable = coalesce((payload ->> 'is_customisable')::boolean, false),
      min_order_qty_wholesale = (payload ->> 'min_order_qty_wholesale')::int,
      sort_order = coalesce((payload ->> 'sort_order')::int, 0)
    where id = pid;
    if not found then
      raise exception 'Product not found' using errcode = 'P0002';
    end if;
  end if;

  delete from public.product_translations t
   where t.product_id = pid
     and nullif(trim(payload #>> array['translations', t.locale::text, 'name']), '') is null;

  for loc, tr in select key, value from jsonb_each(coalesce(payload -> 'translations', '{}')) loop
    continue when nullif(trim(tr ->> 'name'), '') is null;
    insert into public.product_translations (
      product_id, locale, name, short_description, description, care_instructions,
      seo_title, seo_description
    ) values (
      pid, loc::public.locale_code, trim(tr ->> 'name'),
      nullif(tr ->> 'short_description', ''), nullif(tr ->> 'description', ''),
      nullif(tr ->> 'care_instructions', ''), nullif(tr ->> 'seo_title', ''),
      nullif(tr ->> 'seo_description', '')
    )
    on conflict (product_id, locale) do update set
      name = excluded.name,
      short_description = excluded.short_description,
      description = excluded.description,
      care_instructions = excluded.care_instructions,
      seo_title = excluded.seo_title,
      seo_description = excluded.seo_description;
  end loop;

  if payload ? 'collection_ids' then
    delete from public.product_collections pc
     where pc.product_id = pid
       and not (pc.collection_id::text in (
         select jsonb_array_elements_text(payload -> 'collection_ids')
       ));
    insert into public.product_collections (product_id, collection_id)
    select pid, x::uuid from jsonb_array_elements_text(payload -> 'collection_ids') x
    on conflict do nothing;
  end if;

  return pid;
end;
$$;

create or replace function public.admin_save_category(payload jsonb)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  cid uuid := nullif(payload ->> 'id', '')::uuid;
  parent uuid := nullif(payload ->> 'parent_id', '')::uuid;
  loc text;
  tr jsonb;
begin
  if not public.has_admin_role('{owner,admin,catalog_manager}') then
    raise exception 'Not allowed to edit the catalogue' using errcode = '42501';
  end if;
  if nullif(trim(payload #>> '{translations,en,name}'), '') is null then
    raise exception 'An English name is required' using errcode = '23514';
  end if;

  -- A category cannot be placed inside itself or one of its own sub-categories.
  if cid is not null and parent is not null and exists (
    with recursive ancestors as (
      select c.id, c.parent_id from public.categories c where c.id = parent
      union all
      select c.id, c.parent_id from public.categories c join ancestors a on c.id = a.parent_id
    )
    select 1 from ancestors where id = cid
  ) then
    raise exception 'A category cannot be placed inside itself' using errcode = '23514';
  end if;

  if cid is null then
    insert into public.categories (slug, parent_id, sort_order, is_active)
    values (
      payload ->> 'slug', parent, coalesce((payload ->> 'sort_order')::int, 0),
      coalesce((payload ->> 'is_active')::boolean, true)
    )
    returning id into cid;
  else
    update public.categories set
      slug = payload ->> 'slug',
      parent_id = parent,
      sort_order = coalesce((payload ->> 'sort_order')::int, 0),
      is_active = coalesce((payload ->> 'is_active')::boolean, true)
    where id = cid;
    if not found then
      raise exception 'Category not found' using errcode = 'P0002';
    end if;
  end if;

  delete from public.category_translations t
   where t.category_id = cid
     and nullif(trim(payload #>> array['translations', t.locale::text, 'name']), '') is null;

  for loc, tr in select key, value from jsonb_each(coalesce(payload -> 'translations', '{}')) loop
    continue when nullif(trim(tr ->> 'name'), '') is null;
    insert into public.category_translations (
      category_id, locale, name, description, seo_title, seo_description
    ) values (
      cid, loc::public.locale_code, trim(tr ->> 'name'), nullif(tr ->> 'description', ''),
      nullif(tr ->> 'seo_title', ''), nullif(tr ->> 'seo_description', '')
    )
    on conflict (category_id, locale) do update set
      name = excluded.name,
      description = excluded.description,
      seo_title = excluded.seo_title,
      seo_description = excluded.seo_description;
  end loop;

  return cid;
end;
$$;

create or replace function public.admin_save_collection(payload jsonb)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  cid uuid := nullif(payload ->> 'id', '')::uuid;
  loc text;
  tr jsonb;
begin
  if not public.has_admin_role('{owner,admin,catalog_manager}') then
    raise exception 'Not allowed to edit the catalogue' using errcode = '42501';
  end if;
  if nullif(trim(payload #>> '{translations,en,name}'), '') is null then
    raise exception 'An English name is required' using errcode = '23514';
  end if;

  if cid is null then
    insert into public.collections (slug, sort_order, is_active)
    values (
      payload ->> 'slug', coalesce((payload ->> 'sort_order')::int, 0),
      coalesce((payload ->> 'is_active')::boolean, true)
    )
    returning id into cid;
  else
    update public.collections set
      slug = payload ->> 'slug',
      sort_order = coalesce((payload ->> 'sort_order')::int, 0),
      is_active = coalesce((payload ->> 'is_active')::boolean, true)
    where id = cid;
    if not found then
      raise exception 'Collection not found' using errcode = 'P0002';
    end if;
  end if;

  delete from public.collection_translations t
   where t.collection_id = cid
     and nullif(trim(payload #>> array['translations', t.locale::text, 'name']), '') is null;

  for loc, tr in select key, value from jsonb_each(coalesce(payload -> 'translations', '{}')) loop
    continue when nullif(trim(tr ->> 'name'), '') is null;
    insert into public.collection_translations (
      collection_id, locale, name, tagline, description, seo_title, seo_description
    ) values (
      cid, loc::public.locale_code, trim(tr ->> 'name'), nullif(tr ->> 'tagline', ''),
      nullif(tr ->> 'description', ''), nullif(tr ->> 'seo_title', ''),
      nullif(tr ->> 'seo_description', '')
    )
    on conflict (collection_id, locale) do update set
      name = excluded.name,
      tagline = excluded.tagline,
      description = excluded.description,
      seo_title = excluded.seo_title,
      seo_description = excluded.seo_description;
  end loop;

  return cid;
end;
$$;

-- Makes one image the product's main image (only one may be primary).
create or replace function public.admin_set_primary_image(image_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  pid uuid;
begin
  select product_id into pid from public.product_images where id = image_id;
  if pid is null then
    raise exception 'Image not found' using errcode = 'P0002';
  end if;
  update public.product_images set is_primary = false
   where product_id = pid and is_primary and id <> image_id;
  update public.product_images set is_primary = true where id = image_id;
end;
$$;

-- Sets the display order of a product's images to the order of image_ids.
create or replace function public.admin_reorder_product_images(product uuid, image_ids uuid[])
returns void
language sql
security invoker
set search_path = ''
as $$
  update public.product_images i
     set sort_order = o.ord::int
    from unnest(image_ids) with ordinality as o(id, ord)
   where i.id = o.id and i.product_id = product;
$$;

revoke all on function public.admin_save_product(jsonb) from public, anon;
revoke all on function public.admin_save_category(jsonb) from public, anon;
revoke all on function public.admin_save_collection(jsonb) from public, anon;
revoke all on function public.admin_set_primary_image(uuid) from public, anon;
revoke all on function public.admin_reorder_product_images(uuid, uuid[]) from public, anon;
grant execute on function public.admin_save_product(jsonb) to authenticated;
grant execute on function public.admin_save_category(jsonb) to authenticated;
grant execute on function public.admin_save_collection(jsonb) to authenticated;
grant execute on function public.admin_set_primary_image(uuid) to authenticated;
grant execute on function public.admin_reorder_product_images(uuid, uuid[]) to authenticated;
