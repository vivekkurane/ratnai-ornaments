-- pgTAP Row Level Security tests. Run with: npx supabase test db (local) or
-- npx supabase test db --linked (hosted dev project). Everything runs inside a
-- transaction that is rolled back.
begin;
create extension if not exists pgtap with schema extensions;
select plan(16);

-- Fixtures (created as the superuser running the test) ----------------------
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'owner@test.local'),
  ('00000000-0000-0000-0000-0000000000a2', 'catalog@test.local'),
  ('00000000-0000-0000-0000-0000000000a3', 'enquiry@test.local'),
  ('00000000-0000-0000-0000-0000000000a4', 'random@test.local');

insert into public.admin_users (id, full_name, role) values
  ('00000000-0000-0000-0000-0000000000a1', 'Owner', 'owner'),
  ('00000000-0000-0000-0000-0000000000a2', 'Catalog', 'catalog_manager'),
  ('00000000-0000-0000-0000-0000000000a3', 'Enquiry', 'enquiry_manager');

insert into public.products (id, code, slug, status) values
  ('00000000-0000-0000-0000-0000000000b1', 'TEST-PUB', 'test-pub', 'published'),
  ('00000000-0000-0000-0000-0000000000b2', 'TEST-DRAFT', 'test-draft', 'draft');

insert into public.enquiries (type, name, email, message, consent)
values ('general', 'Test Customer', 'customer@test.local', 'Hello', true);

-- Anonymous visitor ----------------------------------------------------------
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);

select is((select count(*)::int from public.products where code like 'TEST-%'), 1,
  'anon sees only published products');
select throws_ok($$ select making_charge_value from public.products $$, '42501', null,
  'anon cannot read making charges');
select throws_ok($$ select * from public.enquiries $$, '42501', null,
  'anon cannot read enquiries');
select throws_ok($$ insert into public.enquiries (type, name, email, message, consent)
  values ('general', 'x', 'x@test.local', 'x', true) $$, '42501', null,
  'anon cannot insert enquiries directly');
select throws_ok($$ select * from public.silver_rates $$, '42501', null,
  'anon cannot read silver rates');
select is((select count(*)::int from public.public_business_settings), 1,
  'anon can read public business settings');

-- Authenticated user who is NOT an admin --------------------------------------
reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a4","role":"authenticated"}', true);

select is((select count(*)::int from public.products where code like 'TEST-%'), 1,
  'non-admin authenticated user sees only published products');
select is((select count(*)::int from public.enquiries), 0,
  'non-admin authenticated user sees no enquiries');
select is((with u as (update public.products set sort_order = 1 returning 1) select count(*)::int from u), 0,
  'non-admin cannot update products (no rows affected)');

-- Catalog manager -----------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a2","role":"authenticated"}', true);

select is((select count(*)::int from public.products where code like 'TEST-%'), 2,
  'catalog manager sees drafts');
select lives_ok($$ update public.products set sort_order = 5 where code = 'TEST-DRAFT' $$,
  'catalog manager can update products');
select is((select count(*)::int from public.enquiries), 0,
  'catalog manager cannot see enquiries');

-- Enquiry manager -----------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a3","role":"authenticated"}', true);

select is((select count(*)::int from public.enquiries), 1,
  'enquiry manager sees enquiries');
select throws_ok($$ update public.enquiries set message = 'tampered' $$, 'P0001', null,
  'enquiry manager cannot alter customer-submitted fields');
select is((with u as (update public.products set sort_order = 9 returning 1) select count(*)::int from u), 0,
  'enquiry manager cannot update products (no rows affected)');

-- Privilege escalation ------------------------------------------------------
select is((with u as (update public.admin_users set role = 'owner'
  where id = '00000000-0000-0000-0000-0000000000a3' returning 1) select count(*)::int from u), 0,
  'enquiry manager cannot promote themselves');

select * from finish();
rollback;
