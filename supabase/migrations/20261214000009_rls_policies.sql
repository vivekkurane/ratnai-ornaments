-- Ratnai Ornaments — 0009: grants and Row Level Security policies
-- Default deny: every table has RLS enabled (earlier migrations). Policies below
-- open exactly what each audience needs. Role arrays:
--   catalog  = owner, admin, catalog_manager
--   content  = owner, admin, content_editor
--   enquiry  = owner, admin, enquiry_manager
--   settings = owner, admin

---------------------------------------------------------------------------
-- Grants: anon is read-only, and never sees commercially sensitive columns.
---------------------------------------------------------------------------
revoke insert, update, delete, truncate on all tables in schema public from anon;
revoke usage on all sequences in schema public from anon;

revoke select on public.products from anon;
grant select (
  id, code, slug, category_id, status, availability, purity_grade_id, purity_verified,
  gross_weight_g, net_weight_g, weight_tolerance_note, price_display_mode, is_featured,
  is_customisable, sort_order, published_at
) on public.products to anon;

revoke select on public.product_variants from anon;
grant select (
  id, product_id, sku, size_label, variant_label, net_weight_g, gross_weight_g,
  availability, is_active, sort_order
) on public.product_variants to anon;

revoke select on public.categories from anon;
grant select (id, slug, parent_id, sort_order, is_active, image_path) on public.categories to anon;

revoke select on public.business_settings, public.silver_rates, public.price_components,
  public.inventory_movements, public.enquiries, public.enquiry_notes, public.enquiry_attachments,
  public.rate_limit_events, public.admin_users, public.audit_log from anon;

grant select on public.public_business_settings to anon, authenticated;

-- Nobody edits the audit log or rate-limit table through the API.
revoke insert, update, delete, truncate on public.audit_log, public.rate_limit_events from authenticated;

---------------------------------------------------------------------------
-- Admin users
---------------------------------------------------------------------------
create policy "admin_users: read own row" on public.admin_users
  for select to authenticated using (id = (select auth.uid()));
create policy "admin_users: owners/admins read all" on public.admin_users
  for select to authenticated using (public.has_admin_role('{owner,admin}'));
create policy "admin_users: owners/admins insert" on public.admin_users
  for insert to authenticated with check (public.has_admin_role('{owner,admin}'));
create policy "admin_users: owners/admins update" on public.admin_users
  for update to authenticated
  using (public.has_admin_role('{owner,admin}'))
  with check (public.has_admin_role('{owner,admin}'));
create policy "admin_users: owners delete" on public.admin_users
  for delete to authenticated using (public.has_admin_role('{owner}') and id <> (select auth.uid()));

---------------------------------------------------------------------------
-- Catalogue
---------------------------------------------------------------------------
create policy "purity_grades: public read active" on public.purity_grades
  for select to anon, authenticated using (is_active or public.is_admin());
create policy "purity_grades: catalog write" on public.purity_grades
  for all to authenticated
  using (public.has_admin_role('{owner,admin,catalog_manager}'))
  with check (public.has_admin_role('{owner,admin,catalog_manager}'));

create policy "categories: public read active" on public.categories
  for select to anon, authenticated using (is_active or public.is_admin());
create policy "categories: catalog write" on public.categories
  for all to authenticated
  using (public.has_admin_role('{owner,admin,catalog_manager}'))
  with check (public.has_admin_role('{owner,admin,catalog_manager}'));

create policy "category_translations: public read" on public.category_translations
  for select to anon, authenticated using (
    public.is_admin() or exists (
      select 1 from public.categories c where c.id = category_id and c.is_active
    )
  );
create policy "category_translations: catalog write" on public.category_translations
  for all to authenticated
  using (public.has_admin_role('{owner,admin,catalog_manager}'))
  with check (public.has_admin_role('{owner,admin,catalog_manager}'));

create policy "collections: public read active" on public.collections
  for select to anon, authenticated using (is_active or public.is_admin());
create policy "collections: catalog write" on public.collections
  for all to authenticated
  using (public.has_admin_role('{owner,admin,catalog_manager}'))
  with check (public.has_admin_role('{owner,admin,catalog_manager}'));

create policy "collection_translations: public read" on public.collection_translations
  for select to anon, authenticated using (
    public.is_admin() or exists (
      select 1 from public.collections c where c.id = collection_id and c.is_active
    )
  );
create policy "collection_translations: catalog write" on public.collection_translations
  for all to authenticated
  using (public.has_admin_role('{owner,admin,catalog_manager}'))
  with check (public.has_admin_role('{owner,admin,catalog_manager}'));

create policy "products: public read published" on public.products
  for select to anon, authenticated using (status = 'published' or public.is_admin());
create policy "products: catalog write" on public.products
  for all to authenticated
  using (public.has_admin_role('{owner,admin,catalog_manager}'))
  with check (public.has_admin_role('{owner,admin,catalog_manager}'));

create policy "product_translations: public read published" on public.product_translations
  for select to anon, authenticated using (
    public.is_admin() or exists (
      select 1 from public.products p where p.id = product_id and p.status = 'published'
    )
  );
create policy "product_translations: catalog write" on public.product_translations
  for all to authenticated
  using (public.has_admin_role('{owner,admin,catalog_manager}'))
  with check (public.has_admin_role('{owner,admin,catalog_manager}'));

create policy "product_collections: public read published" on public.product_collections
  for select to anon, authenticated using (
    public.is_admin() or exists (
      select 1 from public.products p where p.id = product_id and p.status = 'published'
    )
  );
create policy "product_collections: catalog write" on public.product_collections
  for all to authenticated
  using (public.has_admin_role('{owner,admin,catalog_manager}'))
  with check (public.has_admin_role('{owner,admin,catalog_manager}'));

create policy "product_variants: public read active of published" on public.product_variants
  for select to anon, authenticated using (
    public.is_admin() or (is_active and exists (
      select 1 from public.products p where p.id = product_id and p.status = 'published'
    ))
  );
create policy "product_variants: catalog write" on public.product_variants
  for all to authenticated
  using (public.has_admin_role('{owner,admin,catalog_manager}'))
  with check (public.has_admin_role('{owner,admin,catalog_manager}'));

create policy "product_images: public read published" on public.product_images
  for select to anon, authenticated using (
    public.is_admin() or exists (
      select 1 from public.products p where p.id = product_id and p.status = 'published'
    )
  );
create policy "product_images: catalog write" on public.product_images
  for all to authenticated
  using (public.has_admin_role('{owner,admin,catalog_manager}'))
  with check (public.has_admin_role('{owner,admin,catalog_manager}'));

---------------------------------------------------------------------------
-- Pricing (never readable by anon; prices are computed server-side)
---------------------------------------------------------------------------
create policy "silver_rates: admins read" on public.silver_rates
  for select to authenticated using (public.is_admin());
create policy "silver_rates: catalog insert" on public.silver_rates
  for insert to authenticated with check (public.has_admin_role('{owner,admin,catalog_manager}'));
create policy "silver_rates: settings correct" on public.silver_rates
  for update to authenticated
  using (public.has_admin_role('{owner,admin}'))
  with check (public.has_admin_role('{owner,admin}'));
create policy "silver_rates: settings delete" on public.silver_rates
  for delete to authenticated using (public.has_admin_role('{owner,admin}'));

create policy "price_components: admins read" on public.price_components
  for select to authenticated using (public.is_admin());
create policy "price_components: settings write" on public.price_components
  for all to authenticated
  using (public.has_admin_role('{owner,admin}'))
  with check (public.has_admin_role('{owner,admin}'));

---------------------------------------------------------------------------
-- Inventory (ledger is insert-only)
---------------------------------------------------------------------------
create policy "inventory_movements: catalog read" on public.inventory_movements
  for select to authenticated using (public.has_admin_role('{owner,admin,catalog_manager}'));
create policy "inventory_movements: catalog insert" on public.inventory_movements
  for insert to authenticated with check (public.has_admin_role('{owner,admin,catalog_manager}'));

---------------------------------------------------------------------------
-- Enquiries (inserted only by the server's privileged client)
---------------------------------------------------------------------------
create policy "enquiries: enquiry roles read" on public.enquiries
  for select to authenticated using (public.has_admin_role('{owner,admin,enquiry_manager}'));
create policy "enquiries: enquiry roles update" on public.enquiries
  for update to authenticated
  using (public.has_admin_role('{owner,admin,enquiry_manager}'))
  with check (public.has_admin_role('{owner,admin,enquiry_manager}'));
create policy "enquiries: owners delete" on public.enquiries
  for delete to authenticated using (public.has_admin_role('{owner}'));

create policy "enquiry_notes: enquiry roles read" on public.enquiry_notes
  for select to authenticated using (public.has_admin_role('{owner,admin,enquiry_manager}'));
create policy "enquiry_notes: enquiry roles insert" on public.enquiry_notes
  for insert to authenticated with check (
    public.has_admin_role('{owner,admin,enquiry_manager}') and author_id = (select auth.uid())
  );
create policy "enquiry_notes: author or owner delete" on public.enquiry_notes
  for delete to authenticated using (
    author_id = (select auth.uid()) or public.has_admin_role('{owner}')
  );

create policy "enquiry_attachments: enquiry roles read" on public.enquiry_attachments
  for select to authenticated using (public.has_admin_role('{owner,admin,enquiry_manager}'));

-- rate_limit_events: no policies (server only).

---------------------------------------------------------------------------
-- Content & settings
---------------------------------------------------------------------------
create policy "business_settings: admins read" on public.business_settings
  for select to authenticated using (public.is_admin());
create policy "business_settings: settings update" on public.business_settings
  for update to authenticated
  using (public.has_admin_role('{owner,admin}'))
  with check (public.has_admin_role('{owner,admin}'));

create policy "banners: public read live" on public.banners
  for select to anon, authenticated using (
    public.is_admin() or (
      is_active
      and (starts_at is null or starts_at <= now())
      and (ends_at is null or ends_at > now())
    )
  );
create policy "banners: content write" on public.banners
  for all to authenticated
  using (public.has_admin_role('{owner,admin,content_editor}'))
  with check (public.has_admin_role('{owner,admin,content_editor}'));

create policy "banner_translations: public read" on public.banner_translations
  for select to anon, authenticated using (
    public.is_admin() or exists (
      select 1 from public.banners b
      where b.id = banner_id and b.is_active
        and (b.starts_at is null or b.starts_at <= now())
        and (b.ends_at is null or b.ends_at > now())
    )
  );
create policy "banner_translations: content write" on public.banner_translations
  for all to authenticated
  using (public.has_admin_role('{owner,admin,content_editor}'))
  with check (public.has_admin_role('{owner,admin,content_editor}'));

create policy "site_content: public read active" on public.site_content
  for select to anon, authenticated using (is_active or public.is_admin());
create policy "site_content: content write" on public.site_content
  for all to authenticated
  using (public.has_admin_role('{owner,admin,content_editor}'))
  with check (public.has_admin_role('{owner,admin,content_editor}'));

create policy "site_content_translations: public read" on public.site_content_translations
  for select to anon, authenticated using (
    public.is_admin() or exists (
      select 1 from public.site_content s where s.id = content_id and s.is_active
    )
  );
create policy "site_content_translations: content write" on public.site_content_translations
  for all to authenticated
  using (public.has_admin_role('{owner,admin,content_editor}'))
  with check (public.has_admin_role('{owner,admin,content_editor}'));

create policy "translation_overrides: public read" on public.translation_overrides
  for select to anon, authenticated using (true);
create policy "translation_overrides: content write" on public.translation_overrides
  for all to authenticated
  using (public.has_admin_role('{owner,admin,content_editor}'))
  with check (public.has_admin_role('{owner,admin,content_editor}'));

---------------------------------------------------------------------------
-- Audit log
---------------------------------------------------------------------------
create policy "audit_log: owners/admins read" on public.audit_log
  for select to authenticated using (public.has_admin_role('{owner,admin}'));
