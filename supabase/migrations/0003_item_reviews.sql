-- PinDate Multi-User Item Reviews Migration
-- Mendukung rating & ulasan per anggota Space secara independen dengan RLS & Realtime.

-- ============================================================================
-- COMPOSITE UNIQUE KEY ON ITEMS FOR SPACE-SCOPED FK
-- ============================================================================

do $$
begin
  alter table public.items
    add constraint items_id_space_id_key unique (id, space_id);
exception
  when duplicate_object then null;
end;
$$;

-- ============================================================================
-- TABLE: ITEM_REVIEWS
-- ============================================================================

create table if not exists public.item_reviews (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null,
  space_id uuid not null references public.spaces (id) on delete cascade,
  user_id uuid not null references public.pindate_profiles (id) on delete cascade,
  rating smallint check (rating is null or rating between 1 and 5),
  review text check (review is null or char_length(trim(review)) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint item_reviews_rating_or_review_chk check (
    rating is not null or (review is not null and char_length(trim(review)) > 0)
  ),
  constraint item_reviews_item_user_key unique (item_id, user_id),
  constraint item_reviews_item_space_fk foreign key (item_id, space_id)
    references public.items (id, space_id) on delete cascade
);

-- Backfill rating/review lama dari tabel items ke item_reviews
insert into public.item_reviews (item_id, space_id, user_id, rating, review, created_at, updated_at)
select
  i.id,
  i.space_id,
  i.added_by,
  i.rating,
  nullif(trim(i.review), ''),
  i.updated_at,
  i.updated_at
from public.items i
where i.added_by is not null
  and (
    i.rating is not null
    or (i.review is not null and char_length(trim(i.review)) > 0)
  )
on conflict (item_id, user_id) do nothing;

-- ============================================================================
-- INDEXES
-- ============================================================================

create index if not exists item_reviews_space_item_idx
  on public.item_reviews (space_id, item_id);

create index if not exists item_reviews_item_id_idx
  on public.item_reviews (item_id);

create index if not exists item_reviews_user_id_idx
  on public.item_reviews (user_id);

-- ============================================================================
-- TRIGGER
-- ============================================================================

drop trigger if exists set_item_reviews_updated_at on public.item_reviews;
create trigger set_item_reviews_updated_at
  before update on public.item_reviews
  for each row execute function private.set_updated_at();

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================================

alter table public.item_reviews enable row level security;

drop policy if exists item_reviews_select_member on public.item_reviews;
create policy item_reviews_select_member
  on public.item_reviews
  for select
  to authenticated
  using ((select private.is_space_member(space_id)));

drop policy if exists item_reviews_insert_own on public.item_reviews;
create policy item_reviews_insert_own
  on public.item_reviews
  for insert
  to authenticated
  with check (
    (select private.is_space_member(space_id))
    and user_id = (select auth.uid())
  );

drop policy if exists item_reviews_update_own on public.item_reviews;
create policy item_reviews_update_own
  on public.item_reviews
  for update
  to authenticated
  using (
    (select private.is_space_member(space_id))
    and user_id = (select auth.uid())
  )
  with check (
    (select private.is_space_member(space_id))
    and user_id = (select auth.uid())
  );

drop policy if exists item_reviews_delete_own on public.item_reviews;
create policy item_reviews_delete_own
  on public.item_reviews
  for delete
  to authenticated
  using (
    (select private.is_space_member(space_id))
    and user_id = (select auth.uid())
  );

-- ============================================================================
-- REALTIME
-- ============================================================================

do $$
begin
  alter publication supabase_realtime add table public.item_reviews;
exception
  when duplicate_object then null;
end;
$$;
