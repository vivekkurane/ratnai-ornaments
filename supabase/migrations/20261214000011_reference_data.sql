-- Ratnai Ornaments — 0011: reference data required in every environment
-- Marathi/Hindi names are drafts pending native-speaker review (roadmap P7).

with c as (
  insert into public.collections (slug, sort_order, is_active) values
    ('baby-kids', 10, true),
    ('women', 20, true),
    ('men', 30, true),
    ('traditional', 40, true)
  returning id, slug
)
insert into public.collection_translations (collection_id, locale, name, tagline)
select c.id, t.locale::public.locale_code, t.name, t.tagline
from c
join (values
  ('baby-kids',   'en', 'Baby & Kids',     'Little ornaments for life''s first celebrations'),
  ('baby-kids',   'mr', 'बाळ व मुलांसाठी',  null),
  ('baby-kids',   'hi', 'शिशु एवं बच्चे',     null),
  ('women',       'en', 'Women',           'Everyday grace and festive radiance'),
  ('women',       'mr', 'महिलांसाठी',        null),
  ('women',       'hi', 'महिलाओं के लिए',    null),
  ('men',         'en', 'Men',             'Bold silver, quietly crafted'),
  ('men',         'mr', 'पुरुषांसाठी',        null),
  ('men',         'hi', 'पुरुषों के लिए',      null),
  ('traditional', 'en', 'Traditional',     'Heritage designs from Hupari'),
  ('traditional', 'mr', 'पारंपरिक',          null),
  ('traditional', 'hi', 'पारंपरिक',          null)
) as t(slug, locale, name, tagline) on t.slug = c.slug;

-- Purity grades start INACTIVE. The business activates the grades it actually
-- uses; no product is assumed to be any particular purity.
insert into public.purity_grades (code, purity_percent, label, is_active, sort_order) values
  ('999.9', 99.990, 'Fine Silver 999.9', false, 10),
  ('999',   99.900, 'Fine Silver 999',   false, 20),
  ('925',   92.500, 'Sterling Silver 925', false, 30);
