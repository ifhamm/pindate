-- PinDate Maps & Multi-Stop Itinerary Migration
-- Menambahkan kolom lokasi pada items serta tabel itineraries & itinerary_stops dengan RLS & Realtime.

-- ============================================================================
-- EXTEND ITEMS WITH LOCATION METADATA
-- ============================================================================

alter table public.items
  add column if not exists place_name text,
  add column if not exists address text,
  add column if not exists latitude double precision check (latitude is null or latitude between -90 and 90),
  add column if not exists longitude double precision check (longitude is null or longitude between -180 and 180),
  add column if not exists google_maps_url text;

create index if not exists items_space_coords_idx
  on public.items (space_id)
  where latitude is not null and longitude is not null;

-- ============================================================================
-- TABLES: ITINERARIES & ITINERARY STOPS
-- ============================================================================

create table if not exists public.itineraries (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references public.spaces (id) on delete cascade,
  created_by uuid references public.pindate_profiles (id) on delete set null,
  title text not null check (char_length(trim(title)) between 1 and 120),
  trip_date date,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, space_id)
);

create table if not exists public.itinerary_stops (
  id uuid primary key default gen_random_uuid(),
  itinerary_id uuid not null,
  space_id uuid not null references public.spaces (id) on delete cascade,
  item_id uuid references public.items (id) on delete set null,
  custom_title text check (custom_title is null or char_length(trim(custom_title)) between 1 and 200),
  place_name text,
  latitude double precision check (latitude is null or latitude between -90 and 90),
  longitude double precision check (longitude is null or longitude between -180 and 180),
  google_maps_url text,
  time_slot text,
  sort_order integer not null default 0,
  notes text,
  is_visited boolean not null default false,
  created_at timestamptz not null default now(),
  constraint itinerary_stops_title_or_item_chk check (item_id is not null or custom_title is not null),
  constraint itinerary_stops_itinerary_space_fk foreign key (itinerary_id, space_id)
    references public.itineraries (id, space_id) on delete cascade
);

-- ============================================================================
-- INDEXES
-- ============================================================================

create index if not exists itineraries_space_date_idx
  on public.itineraries (space_id, trip_date asc nulls last, created_at desc);

create index if not exists itineraries_created_by_idx
  on public.itineraries (created_by);

create index if not exists itinerary_stops_itinerary_order_idx
  on public.itinerary_stops (itinerary_id, sort_order asc);

create index if not exists itinerary_stops_space_idx
  on public.itinerary_stops (space_id);

create index if not exists itinerary_stops_item_id_idx
  on public.itinerary_stops (item_id);

-- ============================================================================
-- TRIGGER
-- ============================================================================

drop trigger if exists set_itineraries_updated_at on public.itineraries;
create trigger set_itineraries_updated_at
  before update on public.itineraries
  for each row execute function private.set_updated_at();

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================================

alter table public.itineraries enable row level security;
alter table public.itinerary_stops enable row level security;

drop policy if exists itineraries_select_member on public.itineraries;
create policy itineraries_select_member
  on public.itineraries
  for select
  to authenticated
  using ((select private.is_space_member(space_id)));

drop policy if exists itineraries_insert_member on public.itineraries;
create policy itineraries_insert_member
  on public.itineraries
  for insert
  to authenticated
  with check (
    (select private.is_space_member(space_id))
    and (created_by is null or created_by = (select auth.uid()))
  );

drop policy if exists itineraries_update_member on public.itineraries;
create policy itineraries_update_member
  on public.itineraries
  for update
  to authenticated
  using ((select private.is_space_member(space_id)))
  with check ((select private.is_space_member(space_id)));

drop policy if exists itineraries_delete_member on public.itineraries;
create policy itineraries_delete_member
  on public.itineraries
  for delete
  to authenticated
  using ((select private.is_space_member(space_id)));

drop policy if exists itinerary_stops_select_member on public.itinerary_stops;
create policy itinerary_stops_select_member
  on public.itinerary_stops
  for select
  to authenticated
  using ((select private.is_space_member(space_id)));

drop policy if exists itinerary_stops_insert_member on public.itinerary_stops;
create policy itinerary_stops_insert_member
  on public.itinerary_stops
  for insert
  to authenticated
  with check ((select private.is_space_member(space_id)));

drop policy if exists itinerary_stops_update_member on public.itinerary_stops;
create policy itinerary_stops_update_member
  on public.itinerary_stops
  for update
  to authenticated
  using ((select private.is_space_member(space_id)))
  with check ((select private.is_space_member(space_id)));

drop policy if exists itinerary_stops_delete_member on public.itinerary_stops;
create policy itinerary_stops_delete_member
  on public.itinerary_stops
  for delete
  to authenticated
  using ((select private.is_space_member(space_id)));

-- ============================================================================
-- REALTIME
-- ============================================================================

do $$
begin
  alter publication supabase_realtime add table public.itineraries;
exception
  when duplicate_object then null;
end;
$$;

do $$
begin
  alter publication supabase_realtime add table public.itinerary_stops;
exception
  when duplicate_object then null;
end;
$$;
