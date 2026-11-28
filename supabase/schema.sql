create extension if not exists pgcrypto;

create table if not exists public.members (
  id text primary key,
  name text not null,
  team text not null default 'Friends With Badminton',
  role text not null default 'Member',
  photo text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.wishes (
  id uuid primary key default gen_random_uuid(),
  member_id text not null references public.members(id) on delete cascade,
  author text not null,
  message text not null check (char_length(message) between 2 and 1200),
  team text not null default '',
  media_url text not null default '',
  media_type text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  wish_id uuid not null references public.wishes(id) on delete cascade,
  author text not null,
  message text not null check (char_length(message) between 1 and 240),
  created_at timestamptz not null default now()
);

alter table public.comments add column if not exists media_items jsonb not null default '[]'::jsonb;

create table if not exists public.reactions (
  wish_id uuid primary key references public.wishes(id) on delete cascade,
  count integer not null default 0 check (count >= 0)
);

create table if not exists public.memories (
  id uuid primary key default gen_random_uuid(),
  caption text not null check (char_length(caption) between 1 and 120),
  media_url text not null,
  media_type text not null,
  created_at timestamptz not null default now()
);

alter table public.members enable row level security;
alter table public.wishes enable row level security;
alter table public.comments enable row level security;
alter table public.reactions enable row level security;
alter table public.memories enable row level security;

create policy "Public can read members" on public.members for select to anon, authenticated using (true);
create policy "Public can read wishes" on public.wishes for select to anon, authenticated using (true);
create policy "Public can read comments" on public.comments for select to anon, authenticated using (true);
create policy "Public can read reactions" on public.reactions for select to anon, authenticated using (true);
create policy "Public can read memories" on public.memories for select to anon, authenticated using (true);

create or replace function public.add_fwb_reaction(target_wish uuid)
returns integer language plpgsql security definer set search_path = public as $$
declare new_count integer;
begin
  insert into public.reactions (wish_id, count) values (target_wish, 1)
  on conflict (wish_id) do update set count = reactions.count + 1
  returning count into new_count;
  return new_count;
end;
$$;
revoke all on function public.add_fwb_reaction(uuid) from public;
grant execute on function public.add_fwb_reaction(uuid) to anon, authenticated;
grant execute on function public.add_fwb_reaction(uuid) to service_role;

grant select on public.members, public.wishes, public.comments, public.reactions, public.memories to anon, authenticated;
grant usage on schema public to anon, authenticated;
grant usage on schema public to service_role;
grant all privileges on table public.members, public.wishes, public.comments, public.reactions, public.memories to service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fwb-media', 'fwb-media', true, 25165824, array['image/jpeg','image/png','image/webp','image/gif','audio/mpeg','audio/mp4','audio/wav','audio/ogg','video/mp4','video/quicktime','video/webm'])
on conflict (id) do update set public = true, file_size_limit = 25165824, allowed_mime_types = excluded.allowed_mime_types;

create policy "Public can read FWB media" on storage.objects for select to anon, authenticated using (bucket_id = 'fwb-media');
drop policy if exists "Public can upload FWB comment media" on storage.objects;
create policy "Public can upload FWB comment media" on storage.objects for insert to anon, authenticated
with check (bucket_id = 'fwb-media' and (storage.foldername(name))[1] = 'comments');
