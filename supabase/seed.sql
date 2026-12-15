-- Ratnai Ornaments — DEVELOPMENT SEED ONLY. Never run against production.
-- All products are fictional (codes prefixed DEMO-) and use flagged placeholder
-- artwork. They do not represent real manufactured items.

insert into public.categories (slug, sort_order) values
  ('anklets', 10), ('bangles', 20), ('chains', 30), ('rings', 40), ('pooja-articles', 50)
on conflict (slug) do nothing;

insert into public.category_translations (category_id, locale, name)
select c.id, 'en', t.name
from public.categories c
join (values
  ('anklets', 'Anklets (Payal)'), ('bangles', 'Bangles & Kada'), ('chains', 'Chains'),
  ('rings', 'Rings'), ('pooja-articles', 'Pooja Articles')
) as t(slug, name) on t.slug = c.slug
on conflict do nothing;

with p as (
  insert into public.products (code, slug, category_id, status, availability, is_featured, gross_weight_g, net_weight_g)
  select v.code, v.slug, c.id, 'published', v.availability::public.availability_status, v.featured, v.gross, v.net
  from (values
    ('DEMO-001', 'demo-baby-anklet',        'anklets',        'made_to_order', true,  12.000, 11.500),
    ('DEMO-002', 'demo-women-anklet',       'anklets',        'in_stock',      true,  48.000, 46.000),
    ('DEMO-003', 'demo-mens-kada',          'bangles',        'made_to_order', true,  60.000, 60.000),
    ('DEMO-004', 'demo-traditional-chain',  'chains',         'in_stock',      false, 25.000, 24.000),
    ('DEMO-005', 'demo-pooja-diya',         'pooja-articles', 'made_to_order', false, 80.000, 80.000)
  ) as v(code, slug, cat, availability, featured, gross, net)
  join public.categories c on c.slug = v.cat
  on conflict (code) do nothing
  returning id, code
)
insert into public.product_translations (product_id, locale, name, short_description)
select p.id, 'en', t.name, 'Demo product for development — not a real item.'
from p join (values
  ('DEMO-001', 'Demo Baby Anklet'), ('DEMO-002', 'Demo Women''s Anklet'),
  ('DEMO-003', 'Demo Men''s Kada'), ('DEMO-004', 'Demo Traditional Chain'),
  ('DEMO-005', 'Demo Pooja Diya')
) as t(code, name) on t.code = p.code;

insert into public.product_collections (product_id, collection_id)
select p.id, col.id
from public.products p
join (values
  ('DEMO-001', 'baby-kids'), ('DEMO-002', 'women'), ('DEMO-002', 'traditional'),
  ('DEMO-003', 'men'), ('DEMO-004', 'traditional'), ('DEMO-005', 'traditional')
) as m(code, slug) on m.code = p.code
join public.collections col on col.slug = m.slug
on conflict do nothing;

insert into public.product_variants (product_id, sku, size_label, sort_order)
select p.id, p.code || '-STD', null, 0 from public.products p where p.code like 'DEMO-%'
on conflict (sku) do nothing;

insert into public.product_images (product_id, storage_path, is_primary, is_placeholder, alt_text)
select p.id, 'placeholders/product.svg', true, true, '{"en": "Photograph coming soon"}'::jsonb
from public.products p where p.code like 'DEMO-%'
on conflict do nothing;
