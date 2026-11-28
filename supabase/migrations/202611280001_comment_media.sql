alter table public.comments
  add column if not exists media_items jsonb not null default '[]'::jsonb;

update storage.buckets
set public = true,
    file_size_limit = 25165824,
    allowed_mime_types = array[
      'image/jpeg','image/png','image/webp','image/gif',
      'audio/mpeg','audio/mp4','audio/wav','audio/ogg',
      'video/mp4','video/quicktime','video/webm'
    ]
where id = 'fwb-media';

drop policy if exists "Public can upload FWB comment media" on storage.objects;
create policy "Public can upload FWB comment media"
on storage.objects for insert to anon, authenticated
with check (bucket_id = 'fwb-media' and (storage.foldername(name))[1] = 'comments');
