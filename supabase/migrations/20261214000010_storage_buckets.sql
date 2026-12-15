-- Ratnai Ornaments — 0010: storage buckets and policies

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('product-images', 'product-images', true, 8388608,
    array['image/jpeg', 'image/png', 'image/webp', 'image/avif']),
  ('site-media', 'site-media', true, 8388608,
    array['image/jpeg', 'image/png', 'image/webp', 'image/avif']),
  ('enquiry-attachments', 'enquiry-attachments', false, 5242880,
    array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do nothing;

-- Public buckets are readable via their public URL without a policy; these
-- policies govern API access (listing/upload/update/delete).

create policy "product-images: catalog manage" on storage.objects
  for all to authenticated
  using (bucket_id = 'product-images' and public.has_admin_role('{owner,admin,catalog_manager}'))
  with check (bucket_id = 'product-images' and public.has_admin_role('{owner,admin,catalog_manager}'));

create policy "site-media: content manage" on storage.objects
  for all to authenticated
  using (bucket_id = 'site-media' and public.has_admin_role('{owner,admin,content_editor}'))
  with check (bucket_id = 'site-media' and public.has_admin_role('{owner,admin,content_editor}'));

-- Enquiry attachments are uploaded by the server (service role) and read by
-- enquiry roles through short-lived signed URLs.
create policy "enquiry-attachments: enquiry roles read" on storage.objects
  for select to authenticated
  using (bucket_id = 'enquiry-attachments' and public.has_admin_role('{owner,admin,enquiry_manager}'));
