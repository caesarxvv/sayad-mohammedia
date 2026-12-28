-- Sayad Mohammedia — launch schema for Supabase.
-- Run this in the Supabase dashboard (SQL Editor) or apply it with the CLI.
-- The script is safe to run again: it only adds what is missing.

-- ------------------------------------------------------------
-- 1. Tables (kept compatible with the earlier schema)
-- ------------------------------------------------------------

create table if not exists public.spots (
  id text primary key,
  ord int default 0,
  name text not null,
  name_fr text,
  name_ar text,
  short_name text,
  short_fr text,
  short_ar text,
  lat double precision not null,
  lon double precision not null,
  type text,
  type_fr text,
  type_ar text,
  terrain text,
  rocky boolean default false,
  max_wave double precision,
  ideal_swell_min double precision,
  ideal_swell_max double precision,
  swell_tolerance double precision,
  best_tide text,
  best_times text,
  ideal_wind_max double precision,
  preferred_wind_dirs text,
  species text,
  description_en text,
  description_fr text,
  description_ar text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.app_content (
  key text primary key,
  value text,
  updated_at timestamptz default now()
);

create table if not exists public.fish_species (
  id text primary key,
  name_en text,
  name_fr text,
  name_darija text,
  name_ar text,
  scientific text,
  habitat text,
  season text,
  bait text,
  notes text,
  created_at timestamptz default now()
);

-- A user can save a pin with the same coordinate-based id as another user,
-- so the primary key is (user_id, id) instead of id alone.
create table if not exists public.custom_spots (
  id text not null,
  name text not null,
  lat double precision not null,
  lon double precision not null,
  notes text,
  created_at timestamptz default now(),
  user_id uuid not null references auth.users(id) on delete cascade,
  primary key (user_id, id)
);

create table if not exists public.catches (
  id uuid primary key default gen_random_uuid(),
  spot_id text,
  species_id text,
  weight_kg numeric,
  length_cm numeric,
  bait text,
  notes text,
  caught_at timestamptz not null default now(),
  caught_time text,
  spot_name text,
  caught_date text,
  predicted_score integer,
  result text,
  count integer default 1,
  user_id uuid references auth.users(id) on delete cascade
);

-- The old AI chat table is not used by the app. Keep it locked down.
create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  role text not null,
  content text not null,
  created_at timestamptz not null default now()
);

-- ------------------------------------------------------------
-- 1b. Admin-editable columns added for the full back office
-- ------------------------------------------------------------

-- Spots: safety engine fields and long text blocks.
alter table public.spots add column if not exists tip_en text;
alter table public.spots add column if not exists tip_fr text;
alter table public.spots add column if not exists tip_ar text;
alter table public.spots add column if not exists safety_note_en text;
alter table public.spots add column if not exists safety_note_fr text;
alter table public.spots add column if not exists safety_note_ar text;
alter table public.spots add column if not exists sector_id text;
alter table public.spots add column if not exists cell_id text;
alter table public.spots add column if not exists shore_face_deg double precision;
alter table public.spots add column if not exists bottom_type text;
alter table public.spots add column if not exists access_risk text;
alter table public.spots add column if not exists best_tide_stage text;
alter table public.spots add column if not exists max_safe_swell_m double precision;
alter table public.spots add column if not exists max_safe_period_s double precision;
alter table public.spots add column if not exists updated_at timestamptz default now();

-- Fish species: every field used by the fish guide and the scoring engine.
alter table public.fish_species add column if not exists emoji text;
alter table public.fish_species add column if not exists category text;
alter table public.fish_species add column if not exists coast text;
alter table public.fish_species add column if not exists depth text;
alter table public.fish_species add column if not exists peak text;
alter table public.fish_species add column if not exists peak_months int[];
alter table public.fish_species add column if not exists best_times text[];
alter table public.fish_species add column if not exists preferred_tide text[];
alter table public.fish_species add column if not exists ideal_swell_min double precision;
alter table public.fish_species add column if not exists ideal_swell_max double precision;
alter table public.fish_species add column if not exists water_temp_min double precision;
alter table public.fish_species add column if not exists water_temp_max double precision;
alter table public.fish_species add column if not exists wind_max double precision;
alter table public.fish_species add column if not exists clarity text;
alter table public.fish_species add column if not exists baits text[];
alter table public.fish_species add column if not exists lures text[];
alter table public.fish_species add column if not exists rig text;
alter table public.fish_species add column if not exists tip text;
alter table public.fish_species add column if not exists safety text;
alter table public.fish_species add column if not exists updated_at timestamptz default now();

-- ------------------------------------------------------------
-- 2. Owners and admins
-- ------------------------------------------------------------

alter table public.custom_spots add column if not exists user_id uuid references auth.users(id) on delete cascade;
alter table public.catches add column if not exists user_id uuid references auth.users(id) on delete cascade;

-- Upgrade path for a database made with the old schema (id alone as primary key).
alter table public.catches drop constraint if exists catches_spot_id_fkey;
alter table public.custom_spots drop constraint if exists custom_spots_pkey;
alter table public.custom_spots alter column user_id set not null;
update public.custom_spots set user_id = (select id from auth.users order by created_at limit 1) where user_id is null;
alter table public.custom_spots add constraint custom_spots_pkey primary key (user_id, id);

create index if not exists catches_user_id_idx on public.catches (user_id);

create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;

-- True only for signed-in users listed in public.admins.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.admins a where a.user_id = auth.uid());
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

-- ------------------------------------------------------------
-- 3. Row level security
-- ------------------------------------------------------------

alter table public.custom_spots enable row level security;
alter table public.catches enable row level security;
alter table public.spots enable row level security;
alter table public.app_content enable row level security;
alter table public.fish_species enable row level security;
alter table public.chat_messages enable row level security;

-- custom_spots: each user sees and edits only their own pins. Admins see all.
drop policy if exists "custom_spots_select" on public.custom_spots;
create policy "custom_spots_select" on public.custom_spots
  for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

drop policy if exists "custom_spots_insert" on public.custom_spots;
create policy "custom_spots_insert" on public.custom_spots
  for insert to authenticated
  with check (user_id = auth.uid());

drop policy if exists "custom_spots_update" on public.custom_spots;
create policy "custom_spots_update" on public.custom_spots
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "custom_spots_delete" on public.custom_spots;
create policy "custom_spots_delete" on public.custom_spots
  for delete to authenticated
  using (user_id = auth.uid() or public.is_admin());

-- catches: each user sees and edits only their own catches. Admins see all.
drop policy if exists "catches_select" on public.catches;
create policy "catches_select" on public.catches
  for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

drop policy if exists "catches_insert" on public.catches;
create policy "catches_insert" on public.catches
  for insert to authenticated
  with check (user_id = auth.uid());

drop policy if exists "catches_update" on public.catches;
create policy "catches_update" on public.catches
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "catches_delete" on public.catches;
create policy "catches_delete" on public.catches
  for delete to authenticated
  using (user_id = auth.uid() or public.is_admin());

-- Reference data: everyone can read. Only admins can change it.
drop policy if exists "spots_select" on public.spots;
create policy "spots_select" on public.spots for select to anon, authenticated using (true);
drop policy if exists "spots_write" on public.spots;
create policy "spots_write" on public.spots for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "app_content_select" on public.app_content;
create policy "app_content_select" on public.app_content for select to anon, authenticated using (true);
drop policy if exists "app_content_write" on public.app_content;
create policy "app_content_write" on public.app_content for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "fish_species_select" on public.fish_species;
create policy "fish_species_select" on public.fish_species for select to anon, authenticated using (true);
drop policy if exists "fish_species_write" on public.fish_species;
create policy "fish_species_write" on public.fish_species for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- chat_messages: no policies, so nobody except the service role can read or write.

-- ------------------------------------------------------------
-- 3b. Community catch statistics (pooled, anonymous) and admin helpers
-- ------------------------------------------------------------

-- Anyone (including signed-out visitors) can read pooled catch counts per spot
-- and species. Raw catches and user ids stay private under RLS.
create or replace function public.spot_species_stats()
returns table (spot_id text, species_id text, catches bigint, reports bigint, last_caught timestamptz)
language sql
stable
security definer
set search_path = public
as $$
  select c.spot_id,
         c.species_id,
         coalesce(sum(greatest(coalesce(c.count, 1), 1)), 0)::bigint as catches,
         count(*)::bigint as reports,
         max(coalesce(c.caught_at, now())) as last_caught
  from public.catches c
  where c.spot_id is not null and c.species_id is not null
  group by c.spot_id, c.species_id;
$$;
revoke all on function public.spot_species_stats() from public;
grant execute on function public.spot_species_stats() to anon, authenticated;

-- Admin helpers. Each one checks public.is_admin() first.
create or replace function public.admin_list()
returns table (user_id uuid, email text, created_at timestamptz)
language sql
stable
security definer
set search_path = public
as $$
  select a.user_id, u.email::text, a.created_at
  from public.admins a
  join auth.users u on u.id = a.user_id
  where public.is_admin()
  order by a.created_at;
$$;
revoke all on function public.admin_list() from public;
grant execute on function public.admin_list() to authenticated;

create or replace function public.admin_add(p_email text)
returns text
language plpgsql
security definer
set search_path = public
as $$
  declare v_id uuid;
  begin
    if not public.is_admin() then return 'forbidden'; end if;
    select id into v_id from auth.users where lower(email) = lower(trim(p_email)) limit 1;
    if v_id is null then return 'not-found'; end if;
    insert into public.admins (user_id) values (v_id) on conflict (user_id) do nothing;
    return 'ok';
  end;
$$;
revoke all on function public.admin_add(text) from public;
grant execute on function public.admin_add(text) to authenticated;

create or replace function public.admin_remove(p_user_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
  begin
    if not public.is_admin() then return 'forbidden'; end if;
    if p_user_id = auth.uid() then return 'self'; end if;
    if (select count(*) from public.admins) <= 1 then return 'last-admin'; end if;
    delete from public.admins where user_id = p_user_id;
    return 'ok';
  end;
$$;
revoke all on function public.admin_remove(uuid) from public;
grant execute on function public.admin_remove(uuid) to authenticated;

-- ------------------------------------------------------------
-- 4. Default content
-- ------------------------------------------------------------

insert into public.app_content (key, value) values
('local_rules', '{"en":"Check size limits, seasons, and protected species before keeping a fish.","fr":"Vérifiez les tailles minimales, les saisons et les espèces protégées avant de garder un poisson.","ar":"تحقق من حدود الحجم والمواسم والأنواع المحمية قبل الاحتفاظ بالسمك."}')
on conflict (key) do nothing;

-- ------------------------------------------------------------
-- 5. Make yourself the first admin (run once, after you sign in in the app)
-- ------------------------------------------------------------
-- Option A: add your account by email:
--   insert into public.admins (user_id)
--   select id from auth.users where email = 'you@example.com'
--   on conflict (user_id) do nothing;
-- Option B: list users and copy the id:
--   select id, email from auth.users order by created_at;

-- ------------------------------------------------------------
-- 6. Community: Spot Ratings, Spot Reviews, Catch Posts & Likes
-- ------------------------------------------------------------

create table if not exists public.spot_ratings (
  id uuid primary key default gen_random_uuid(),
  spot_id text not null,
  user_id uuid references auth.users(id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (spot_id, user_id)
);

create index if not exists spot_ratings_spot_id_idx on public.spot_ratings (spot_id);

alter table public.spot_ratings enable row level security;

drop policy if exists "spot_ratings_select" on public.spot_ratings;
create policy "spot_ratings_select" on public.spot_ratings
  for select to anon, authenticated using (true);

drop policy if exists "spot_ratings_insert" on public.spot_ratings;
create policy "spot_ratings_insert" on public.spot_ratings
  for insert to anon, authenticated
  with check (
    length(trim(spot_id)) > 0
    and rating between 1 and 5
    and (
      ((select auth.uid()) is not null and user_id = (select auth.uid()))
      or ((select auth.uid()) is null and user_id is null)
    )
  );

drop policy if exists "spot_ratings_update" on public.spot_ratings;
create policy "spot_ratings_update" on public.spot_ratings
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

drop policy if exists "spot_ratings_delete" on public.spot_ratings;
create policy "spot_ratings_delete" on public.spot_ratings
  for delete to authenticated using (user_id = (select auth.uid()) or public.is_admin());

create table if not exists public.spot_reviews (
  id uuid primary key default gen_random_uuid(),
  spot_id text not null,
  spot_name text not null,
  rating smallint not null check (rating between 1 and 5),
  tags text[] not null default '{}',
  comment text not null default '',
  user_id uuid references auth.users(id) on delete cascade,
  author_name text not null default 'Angler',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (spot_id, user_id)
);

create index if not exists spot_reviews_spot_id_idx on public.spot_reviews (spot_id);
create index if not exists spot_reviews_created_at_idx on public.spot_reviews (created_at desc);

alter table public.spot_reviews enable row level security;

drop policy if exists "spot_reviews_select" on public.spot_reviews;
create policy "spot_reviews_select" on public.spot_reviews
  for select to anon, authenticated using (true);

drop policy if exists "spot_reviews_insert" on public.spot_reviews;
create policy "spot_reviews_insert" on public.spot_reviews
  for insert to anon, authenticated
  with check (
    length(trim(spot_id)) > 0
    and rating between 1 and 5
    and (
      ((select auth.uid()) is not null and user_id = (select auth.uid()))
      or ((select auth.uid()) is null and user_id is null)
    )
  );

drop policy if exists "spot_reviews_update" on public.spot_reviews;
create policy "spot_reviews_update" on public.spot_reviews
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

drop policy if exists "spot_reviews_delete" on public.spot_reviews;
create policy "spot_reviews_delete" on public.spot_reviews
  for delete to authenticated using (user_id = (select auth.uid()) or public.is_admin());

create table if not exists public.catch_posts (
  id uuid primary key default gen_random_uuid(),
  spot_id text not null,
  spot_name text not null,
  species_id text not null,
  bait_group text,
  weight_kg numeric,
  length_cm numeric,
  image_data text,
  notes text,
  rating smallint check (rating between 1 and 5),
  likes_count int not null default 0,
  user_id uuid references auth.users(id) on delete cascade,
  author_name text not null default 'Angler',
  created_at timestamptz not null default now()
);

create index if not exists catch_posts_created_at_idx on public.catch_posts (created_at desc);
create index if not exists catch_posts_spot_id_idx on public.catch_posts (spot_id);
create index if not exists catch_posts_species_id_idx on public.catch_posts (species_id);

alter table public.catch_posts enable row level security;

drop policy if exists "catch_posts_select" on public.catch_posts;
create policy "catch_posts_select" on public.catch_posts
  for select to anon, authenticated using (true);

drop policy if exists "catch_posts_insert" on public.catch_posts;
create policy "catch_posts_insert" on public.catch_posts
  for insert to anon, authenticated
  with check (
    length(trim(spot_id)) > 0
    and length(trim(species_id)) > 0
    and (
      ((select auth.uid()) is not null and user_id = (select auth.uid()))
      or ((select auth.uid()) is null and user_id is null)
    )
  );

drop policy if exists "catch_posts_update" on public.catch_posts;
create policy "catch_posts_update" on public.catch_posts
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

drop policy if exists "catch_posts_delete" on public.catch_posts;
create policy "catch_posts_delete" on public.catch_posts
  for delete to authenticated using (user_id = (select auth.uid()) or public.is_admin());

create table if not exists public.catch_post_likes (
  post_id uuid not null references public.catch_posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create index if not exists catch_post_likes_user_id_idx on public.catch_post_likes (user_id);

alter table public.catch_post_likes enable row level security;

drop policy if exists "catch_post_likes_select" on public.catch_post_likes;
create policy "catch_post_likes_select" on public.catch_post_likes
  for select to anon, authenticated using (true);

drop policy if exists "catch_post_likes_insert" on public.catch_post_likes;
create policy "catch_post_likes_insert" on public.catch_post_likes
  for insert to authenticated with check (user_id = (select auth.uid()));

drop policy if exists "catch_post_likes_delete" on public.catch_post_likes;
create policy "catch_post_likes_delete" on public.catch_post_likes
  for delete to authenticated using (user_id = (select auth.uid()));

create or replace function public.sync_catch_post_likes_count()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (tg_op = 'INSERT') then
    update public.catch_posts
       set likes_count = (select count(*)::int from public.catch_post_likes where post_id = new.post_id)
     where id = new.post_id;
    return new;
  elsif (tg_op = 'DELETE') then
    update public.catch_posts
       set likes_count = (select count(*)::int from public.catch_post_likes where post_id = old.post_id)
     where id = old.post_id;
    return old;
  end if;
  return null;
end;
$$;

revoke all on function public.sync_catch_post_likes_count() from public, anon, authenticated;

drop trigger if exists trg_sync_catch_post_likes_count on public.catch_post_likes;
create trigger trg_sync_catch_post_likes_count
  after insert or delete on public.catch_post_likes
  for each row execute function public.sync_catch_post_likes_count();

grant select, insert on public.spot_ratings, public.spot_reviews, public.catch_posts to anon;
grant select on public.catch_post_likes to anon;
grant select, insert, update, delete on public.spot_ratings, public.spot_reviews, public.catch_posts, public.catch_post_likes to authenticated;


