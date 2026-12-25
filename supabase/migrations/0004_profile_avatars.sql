-- PinDate Profile Avatars Storage Bucket & RLS Policies
-- Mengizinkan setiap pengguna mengedit nama panggilan dan mengunggah foto profil sendiri.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'pindate-avatars',
  'pindate-avatars',
  true,
  2097152,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Pastikan user dapat upsert baris profil miliknya sendiri
drop policy if exists profiles_insert_own on public.pindate_profiles;
create policy profiles_insert_own
  on public.pindate_profiles
  for insert
  to authenticated
  with check (id = (select auth.uid()));

-- Policy storage.objects untuk bucket pindate-avatars (folder terisolasi per auth.uid())
drop policy if exists pindate_avatars_select_public on storage.objects;
create policy pindate_avatars_select_public
  on storage.objects
  for select
  to public
  using (bucket_id = 'pindate-avatars');

drop policy if exists pindate_avatars_insert_own on storage.objects;
create policy pindate_avatars_insert_own
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'pindate-avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists pindate_avatars_update_own on storage.objects;
create policy pindate_avatars_update_own
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'pindate-avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'pindate-avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists pindate_avatars_delete_own on storage.objects;
create policy pindate_avatars_delete_own
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'pindate-avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
