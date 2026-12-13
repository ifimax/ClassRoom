-- CLASSROOM schema for Supabase. Run the entire script in SQL Editor.
-- 1) Create tables and RLS.
create extension if not exists pgcrypto;

create table if not exists public.class_settings (
  id boolean primary key default true check (id),
  class_code_hash text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.class_members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 40),
  role text not null default 'student' check (role in ('student','admin')),
  created_at timestamptz not null default now()
);

create table if not exists public.materials (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 100),
  subject text not null,
  description text default '',
  file_path text,
  author_id uuid not null references auth.users(id) on delete cascade,
  author_name text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.material_comments (
  id uuid primary key default gen_random_uuid(),
  material_id uuid not null references public.materials(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  author_name text not null,
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);

create table if not exists public.homework (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  subject text not null,
  description text default '',
  due_date date not null,
  completed boolean not null default false,
  author_id uuid not null references auth.users(id) on delete cascade,
  author_name text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.schedule_events (
  id uuid primary key default gen_random_uuid(),
  weekday text not null check (weekday in ('Montag','Dienstag','Mittwoch','Donnerstag','Freitag')),
  lesson_no int not null check (lesson_no between 1 and 12),
  subject text not null,
  start_time time,
  room text default '',
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null,
  author_id uuid not null references auth.users(id) on delete cascade,
  author_name text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.absence_status (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  display_name text not null,
  absence_date date not null,
  status text not null check (status in ('fehlt','verspaetet','wieder_da')),
  note text default '' check (char_length(note) <= 100),
  created_at timestamptz not null default now(),
  unique(user_id, absence_date)
);

create index if not exists materials_created_idx on public.materials(created_at desc);
create index if not exists homework_due_idx on public.homework(due_date);
create index if not exists comments_material_idx on public.material_comments(material_id,created_at);

create or replace function public.is_class_member()
returns boolean language sql stable security definer set search_path=public
as $$ select exists(select 1 from public.class_members where user_id=auth.uid()); $$;

create or replace function public.is_class_admin()
returns boolean language sql stable security definer set search_path=public
as $$ select exists(select 1 from public.class_members where user_id=auth.uid() and role='admin'); $$;

-- Join code is checked on the server. Store only SHA-256 hash in class_settings.
create or replace function public.join_class(p_code text, p_display_name text)
returns void language plpgsql security definer set search_path=public,extensions
as $$
declare expected_hash text;
begin
  if auth.uid() is null then raise exception 'Bitte zuerst anmelden.'; end if;
  select class_code_hash into expected_hash from public.class_settings where id=true;
  if expected_hash is null or encode(digest(p_code,'sha256'),'hex') <> expected_hash then
    raise exception 'Ungültiger Klassen-Code.';
  end if;
  insert into public.class_members(user_id,display_name,role)
  values(auth.uid(),left(trim(p_display_name),40),'student')
  on conflict(user_id) do update set display_name=excluded.display_name;
end; $$;

create or replace function public.admin_remove_member(p_user_id uuid)
returns void language plpgsql security definer set search_path=public
as $$
begin
  if not public.is_class_admin() then raise exception 'Keine Berechtigung.'; end if;
  if p_user_id=auth.uid() then raise exception 'Du kannst dich nicht selbst entfernen.'; end if;
  delete from public.class_members where user_id=p_user_id;
end; $$;

alter table public.class_settings enable row level security;
alter table public.class_members enable row level security;
alter table public.materials enable row level security;
alter table public.material_comments enable row level security;
alter table public.homework enable row level security;
alter table public.schedule_events enable row level security;
alter table public.announcements enable row level security;
alter table public.absence_status enable row level security;

-- Members can see members and class content. Admins control class-wide posts/schedule.
create policy "members read members" on public.class_members for select to authenticated using (public.is_class_member());
create policy "members read materials" on public.materials for select to authenticated using (public.is_class_member());
create policy "members add materials" on public.materials for insert to authenticated with check (public.is_class_member() and author_id=auth.uid());
create policy "authors or admins delete materials" on public.materials for delete to authenticated using (author_id=auth.uid() or public.is_class_admin());
create policy "members read comments" on public.material_comments for select to authenticated using (public.is_class_member());
create policy "members add comments" on public.material_comments for insert to authenticated with check (public.is_class_member() and author_id=auth.uid());
create policy "members read homework" on public.homework for select to authenticated using (public.is_class_member());
create policy "members add homework" on public.homework for insert to authenticated with check (public.is_class_member() and author_id=auth.uid());
create policy "members update homework" on public.homework for update to authenticated using (public.is_class_member()) with check (public.is_class_member());
create policy "members read schedule" on public.schedule_events for select to authenticated using (public.is_class_member());
create policy "members add schedule" on public.schedule_events for insert to authenticated with check (public.is_class_member() and created_by=auth.uid());
create policy "members read news" on public.announcements for select to authenticated using (public.is_class_member());
create policy "admins add news" on public.announcements for insert to authenticated with check (public.is_class_admin() and author_id=auth.uid());
create policy "members read absence" on public.absence_status for select to authenticated using (public.is_class_member());
create policy "members add own absence" on public.absence_status for insert to authenticated with check (public.is_class_member() and user_id=auth.uid());
create policy "members update own absence" on public.absence_status for update to authenticated using (user_id=auth.uid()) with check (user_id=auth.uid());
create policy "admins read settings" on public.class_settings for select to authenticated using (public.is_class_admin());

-- Storage: private bucket. File path MUST begin with uploader's auth uid.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('classroom-files','classroom-files',false,10485760,
 array['image/jpeg','image/png','image/webp','image/heic','application/pdf'])
on conflict(id) do update set public=false,file_size_limit=10485760;

create policy "class members read class files" on storage.objects for select to authenticated
using (bucket_id='classroom-files' and public.is_class_member());
create policy "members upload own folder" on storage.objects for insert to authenticated
with check (bucket_id='classroom-files' and public.is_class_member() and (storage.foldername(name))[1]=auth.uid()::text);
create policy "owners or admins delete files" on storage.objects for delete to authenticated
using (bucket_id='classroom-files' and public.is_class_member() and ((storage.foldername(name))[1]=auth.uid()::text or public.is_class_admin()));

-- SETUP STEPS:
-- A) Choose a long random class code (do not use a school password).
-- B) Hash it locally with SHA-256, then run:
-- insert into public.class_settings(id,class_code_hash)
-- values(true,'PASTE_64_CHARACTER_LOWERCASE_SHA256_HASH')
-- on conflict(id) do update set class_code_hash=excluded.class_code_hash;
-- C) Register your own account, then promote yourself to admin in SQL Editor:
-- update public.class_members set role='admin' where user_id='YOUR_AUTH_USER_UUID';
--
-- IMPORTANT: Do not enable public access. Never expose a Supabase service_role key.
