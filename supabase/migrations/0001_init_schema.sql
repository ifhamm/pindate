-- PinDate Initial Schema (Supabase PostgreSQL)
-- Mendukung shared wishlist & planner multi-user berbasis Space untuk tautan TikTok & Instagram.

create schema if not exists private;

revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

-- ============================================================================
-- TABLES
-- ============================================================================

create table if not exists public.pindate_profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  avatar_url text,
  created_at timestamptz not null default now()
);

-- Backfill profil untuk pengguna auth.users yang sudah ada sebelum trigger terpasang
insert into public.pindate_profiles (id, display_name, avatar_url)
select
  u.id,
  coalesce(
    nullif(trim(u.raw_user_meta_data ->> 'full_name'), ''),
    nullif(trim(u.raw_user_meta_data ->> 'name'), ''),
    nullif(split_part(coalesce(u.email, ''), '@', 1), ''),
    'Pengguna'
  ),
  nullif(trim(u.raw_user_meta_data ->> 'avatar_url'), '')
from auth.users u
on conflict (id) do nothing;

create table if not exists public.spaces (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 1 and 80),
  invite_code text not null unique check (invite_code ~ '^[A-HJ-NP-Z2-9]{6}$'),
  created_by uuid not null references public.pindate_profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.space_members (
  space_id uuid not null references public.spaces (id) on delete cascade,
  user_id uuid not null references public.pindate_profiles (id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  primary key (space_id, user_id)
);

create table if not exists public.items (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references public.spaces (id) on delete cascade,
  added_by uuid references public.pindate_profiles (id) on delete set null,
  platform text not null default 'tiktok' check (platform in ('tiktok', 'instagram')),
  original_url text not null,
  canonical_url text,
  title text not null check (char_length(trim(title)) between 1 and 300),
  author_name text,
  thumbnail_url text,
  category text not null default 'lainnya' check (category in ('kuliner', 'date', 'nonton', 'kado', 'lainnya')),
  status text not null default 'wishlist' check (status in ('wishlist', 'planned', 'done')),
  planned_date date,
  notes text,
  rating smallint check (rating is null or rating between 1 and 5),
  review text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ============================================================================
-- INDEXES
-- ============================================================================

create index if not exists spaces_created_by_idx
  on public.spaces (created_by);

create index if not exists space_members_user_space_idx
  on public.space_members (user_id, space_id);

create index if not exists items_space_status_category_idx
  on public.items (space_id, status, category);

create index if not exists items_space_created_at_idx
  on public.items (space_id, created_at desc);

create index if not exists items_added_by_idx
  on public.items (added_by);

-- ============================================================================
-- PRIVATE HELPER & TRIGGER FUNCTIONS
-- ============================================================================

create or replace function private.is_space_member(p_space_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.space_members sm
    where sm.space_id = p_space_id
      and sm.user_id = (select auth.uid())
  );
$$;

create or replace function private.is_space_owner(p_space_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.space_members sm
    where sm.space_id = p_space_id
      and sm.user_id = (select auth.uid())
      and sm.role = 'owner'
  );
$$;

create or replace function private.generate_invite_code()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_code text := '';
  v_i integer;
  v_idx integer;
begin
  for v_i in 1..6 loop
    v_idx := floor(random() * char_length(v_alphabet))::integer + 1;
    v_code := v_code || substr(v_alphabet, v_idx, 1);
  end loop;
  return v_code;
end;
$$;

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_display_name text;
  v_avatar_url text;
begin
  v_display_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'Pengguna'
  );
  v_avatar_url := nullif(trim(new.raw_user_meta_data ->> 'avatar_url'), '');

  insert into public.pindate_profiles (id, display_name, avatar_url)
  values (new.id, v_display_name, v_avatar_url)
  on conflict (id) do nothing;

  return new;
end;
$$;

create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

revoke execute on function private.is_space_member(uuid) from public, anon;
grant execute on function private.is_space_member(uuid) to authenticated;

revoke execute on function private.is_space_owner(uuid) from public, anon;
grant execute on function private.is_space_owner(uuid) to authenticated;

revoke execute on function private.generate_invite_code() from public, anon, authenticated;
revoke execute on function private.handle_new_user() from public, anon, authenticated;
revoke execute on function private.set_updated_at() from public, anon, authenticated;

-- ============================================================================
-- TRIGGERS
-- ============================================================================

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

drop trigger if exists set_items_updated_at on public.items;
create trigger set_items_updated_at
  before update on public.items
  for each row execute function private.set_updated_at();

-- ============================================================================
-- PUBLIC RPC FUNCTIONS
-- ============================================================================

create or replace function public.create_space(p_name text)
returns public.spaces
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_name text := trim(coalesce(p_name, ''));
  v_invite_code text;
  v_space public.spaces;
  v_attempt integer := 0;
begin
  if v_user_id is null then
    raise exception 'Silakan login terlebih dahulu.' using errcode = '42501';
  end if;

  if char_length(v_name) < 1 or char_length(v_name) > 80 then
    raise exception 'Nama Space harus terdiri dari 1 hingga 80 karakter.' using errcode = '22023';
  end if;

  loop
    v_attempt := v_attempt + 1;
    v_invite_code := private.generate_invite_code();

    begin
      insert into public.spaces (name, invite_code, created_by)
      values (v_name, v_invite_code, v_user_id)
      returning * into v_space;
      exit;
    exception when unique_violation then
      if v_attempt >= 10 then
        raise exception 'Gagal menghasilkan kode undangan unik. Silakan coba lagi.';
      end if;
    end;
  end loop;

  insert into public.space_members (space_id, user_id, role)
  values (v_space.id, v_user_id, 'owner');

  return v_space;
end;
$$;

create or replace function public.join_space_by_invite_code(p_invite_code text)
returns public.spaces
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_code text := upper(trim(coalesce(p_invite_code, '')));
  v_space public.spaces;
begin
  if v_user_id is null then
    raise exception 'Silakan login terlebih dahulu.' using errcode = '42501';
  end if;

  if v_code !~ '^[A-HJ-NP-Z2-9]{6}$' then
    raise exception 'Format kode undangan tidak valid. Gunakan 6 karakter yang diberikan.' using errcode = '22023';
  end if;

  select s.*
  into v_space
  from public.spaces s
  where s.invite_code = v_code;

  if not found then
    raise exception 'Space dengan kode undangan tersebut tidak ditemukan.' using errcode = 'P0002';
  end if;

  insert into public.space_members (space_id, user_id, role)
  values (v_space.id, v_user_id, 'member')
  on conflict (space_id, user_id) do nothing;

  return v_space;
end;
$$;

revoke execute on function public.create_space(text) from public, anon;
grant execute on function public.create_space(text) to authenticated;

revoke execute on function public.join_space_by_invite_code(text) from public, anon;
grant execute on function public.join_space_by_invite_code(text) to authenticated;

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================================

alter table public.pindate_profiles enable row level security;
alter table public.spaces enable row level security;
alter table public.space_members enable row level security;
alter table public.items enable row level security;

-- pindate_profiles
drop policy if exists profiles_select_self_or_comembers on public.pindate_profiles;
create policy profiles_select_self_or_comembers
  on public.pindate_profiles
  for select
  to authenticated
  using (
    id = (select auth.uid())
    or exists (
      select 1
      from public.space_members my_sm
      join public.space_members other_sm
        on other_sm.space_id = my_sm.space_id
      where my_sm.user_id = (select auth.uid())
        and other_sm.user_id = public.pindate_profiles.id
    )
  );

drop policy if exists profiles_update_own on public.pindate_profiles;
create policy profiles_update_own
  on public.pindate_profiles
  for update
  to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- spaces (insert dilakukan via RPC public.create_space)
drop policy if exists spaces_select_member on public.spaces;
create policy spaces_select_member
  on public.spaces
  for select
  to authenticated
  using ((select private.is_space_member(id)));

drop policy if exists spaces_update_owner on public.spaces;
create policy spaces_update_owner
  on public.spaces
  for update
  to authenticated
  using ((select private.is_space_owner(id)))
  with check ((select private.is_space_owner(id)));

drop policy if exists spaces_delete_owner on public.spaces;
create policy spaces_delete_owner
  on public.spaces
  for delete
  to authenticated
  using ((select private.is_space_owner(id)));

-- space_members (insert dilakukan via RPC create_space / join_space_by_invite_code)
drop policy if exists space_members_select_member on public.space_members;
create policy space_members_select_member
  on public.space_members
  for select
  to authenticated
  using ((select private.is_space_member(space_id)));

drop policy if exists space_members_delete_self_or_owner on public.space_members;
create policy space_members_delete_self_or_owner
  on public.space_members
  for delete
  to authenticated
  using (
    user_id = (select auth.uid())
    or (select private.is_space_owner(space_id))
  );

-- items
drop policy if exists items_select_member on public.items;
create policy items_select_member
  on public.items
  for select
  to authenticated
  using ((select private.is_space_member(space_id)));

drop policy if exists items_insert_member on public.items;
create policy items_insert_member
  on public.items
  for insert
  to authenticated
  with check (
    (select private.is_space_member(space_id))
    and added_by = (select auth.uid())
  );

drop policy if exists items_update_member on public.items;
create policy items_update_member
  on public.items
  for update
  to authenticated
  using ((select private.is_space_member(space_id)))
  with check ((select private.is_space_member(space_id)));

drop policy if exists items_delete_member on public.items;
create policy items_delete_member
  on public.items
  for delete
  to authenticated
  using ((select private.is_space_member(space_id)));

-- ============================================================================
-- REALTIME
-- ============================================================================

do $$
begin
  alter publication supabase_realtime add table public.items;
exception
  when duplicate_object then null;
end;
$$;
