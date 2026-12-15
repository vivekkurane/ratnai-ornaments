-- Ratnai Ornaments — 0013: public price inputs (P5)
-- The public (anon) role cannot read silver rates, price components or making
-- charges. This function returns only what is needed to show calculated
-- prices, and only:
--   * when prices are switched on in business settings, and
--   * for published products whose display mode is "calculated".
-- Raw rate history, inactive components and other products are never exposed.
-- The price itself is calculated in application code (src/features/pricing).

create or replace function public.public_price_inputs()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when not coalesce(s.prices_globally_enabled, false) then jsonb_build_object('enabled', false)
    else jsonb_build_object(
      'enabled', true,
      'rounding', s.price_rounding,
      'show_breakup', s.show_price_breakup,
      'stale_days', s.rate_staleness_days,
      'today', (now() at time zone 'Asia/Kolkata')::date,
      'grades', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', g.id,
          'rate', r.rate_per_gram,
          'rate_date', r.effective_date
        ))
        from public.purity_grades g
        left join lateral public.current_silver_rate(g.id) r on true
        where g.is_active
      ), '[]'::jsonb),
      'components', coalesce((
        select jsonb_agg(jsonb_build_object(
          'code', pc.code,
          'name', pc.name,
          'kind', pc.kind,
          'method', pc.method,
          'base', pc.base,
          'value', pc.value,
          'sort_order', pc.sort_order,
          'valid_from', pc.valid_from,
          'valid_to', pc.valid_to
        ))
        from public.price_components pc
        where pc.is_active
      ), '[]'::jsonb),
      'products', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', p.id,
          'grade_id', p.purity_grade_id,
          'verified', p.purity_verified,
          'net', p.net_weight_g,
          -- Product override, else the category default.
          'making_type', coalesce(p.making_charge_type, c.default_making_charge_type),
          'making_value', case
            when p.making_charge_type is not null then p.making_charge_value
            else c.default_making_charge_value
          end,
          'variants', coalesce((
            select jsonb_agg(jsonb_build_object(
              'id', v.id,
              'net', v.net_weight_g,
              'making_type', v.making_charge_type,
              'making_value', v.making_charge_value
            ) order by v.sort_order, v.sku)
            from public.product_variants v
            where v.product_id = p.id and v.is_active
          ), '[]'::jsonb)
        ))
        from public.products p
        left join public.categories c on c.id = p.category_id
        where p.status = 'published' and p.price_display_mode = 'calculated'
      ), '[]'::jsonb)
    )
  end
  from public.business_settings s
  where s.id = 1;
$$;

revoke all on function public.public_price_inputs() from public;
grant execute on function public.public_price_inputs() to anon, authenticated;

-- New products start with the business's chosen price display mode
-- (Pricing → Taxes & settings). A column default applies only when an insert
-- leaves the column out, so an explicit value is never overwritten.
create or replace function public.default_price_display_mode()
returns public.price_display_mode
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select s.default_price_display_mode from public.business_settings s where s.id = 1),
    'request_price'::public.price_display_mode
  );
$$;

revoke all on function public.default_price_display_mode() from public;
grant execute on function public.default_price_display_mode() to authenticated, service_role;

alter table public.products
  alter column price_display_mode set default public.default_price_display_mode();
