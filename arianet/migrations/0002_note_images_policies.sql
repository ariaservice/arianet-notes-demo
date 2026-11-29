-- Files of the note-images bucket (the bucket itself is declared in arianet/config.toml).
-- storage.objects has RLS on with no policy, so until these exist nobody can upload or read a
-- file. Each user works only inside the folder named after their own id: <user id>/<file name>.

create policy "note-images: owner can read" on storage.objects
  for select to authenticated
  using (bucket_id = 'note-images' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "note-images: owner can upload" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'note-images' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "note-images: owner can replace" on storage.objects
  for update to authenticated
  using (bucket_id = 'note-images' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'note-images' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "note-images: owner can delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'note-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
