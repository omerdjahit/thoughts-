-- thoughts? — shared database setup for Supabase (free tier).
--
-- Run once in the Supabase dashboard: SQL Editor > New query > paste this file > Run.
-- It only creates things; it never deletes data, and running it twice is safe.
--
-- What lives here: accounts (display names, 18+), thoughts and replies written by
-- real people, votes, saves and followed topics. Topics and the "Thoughts Team" seed
-- thoughts stay in the app's code (content/starter-content.md), so ids like "q-psy-1"
-- can be replied to and voted on without copying the seed into the database.

-- ---------------------------------------------------------------- profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null
    check (char_length(display_name) between 2 and 24)
    check (display_name ~ '^[A-Za-z0-9][A-Za-z0-9 _.-]*$'),
  confirmed_adult boolean not null check (confirmed_adult),
  created_at timestamptz not null default now()
);

create unique index if not exists profiles_display_name_key on public.profiles (lower(display_name));

alter table public.profiles enable row level security;

drop policy if exists "Profiles are public" on public.profiles;
create policy "Profiles are public" on public.profiles for select using (true);

-- Names that belong to the house account or could be mistaken for staff.
create or replace function public.is_reserved_name(name text)
returns boolean language sql immutable as $$
  select regexp_replace(lower(name), '[^a-z0-9]', '', 'g') in
    ('thoughtsteam', 'thoughts', 'admin', 'administrator', 'moderator', 'support', 'staff', 'official')
$$;

-- Lets the sign-up form say "that name is taken" before creating the account.
create or replace function public.display_name_available(name text)
returns boolean language sql stable security definer set search_path = public as $$
  select not public.is_reserved_name(name)
     and not exists (select 1 from public.profiles p where lower(p.display_name) = lower(trim(name)))
$$;
grant execute on function public.display_name_available(text) to anon, authenticated;

-- A profile is created with the account, from the name and the 18+ confirmation
-- given on the sign-up form. Sign-up fails if either is missing.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  name text := trim(coalesce(new.raw_user_meta_data ->> 'display_name', ''));
begin
  if public.is_reserved_name(name) then
    raise exception 'That display name is reserved';
  end if;
  insert into public.profiles (id, display_name, confirmed_adult)
  values (new.id, name, coalesce((new.raw_user_meta_data ->> 'confirmed_adult')::boolean, false));
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------- thoughts and replies
create table if not exists public.contributions (
  id text primary key default gen_random_uuid()::text,
  author_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  -- Copied from the author's profile on insert, so the name can't be faked.
  author_name text not null default '',
  type text not null check (type in ('question', 'perspective', 'idea')),
  body text not null check (char_length(trim(body)) between 1 and 1000),
  -- Parent/root may be a seed thought (which lives in code), so these are not foreign keys.
  parent_id text,
  root_id text,
  topic_ids text[] not null check (cardinality(topic_ids) between 1 and 12),
  stance smallint check (stance in (-1, 1)),
  -- Always false for people; kept so house content could move here later.
  is_seed boolean not null default false,
  created_at timestamptz not null default now(),
  check ((parent_id is null) = (root_id is null))
);

create index if not exists contributions_created_at_idx on public.contributions (created_at desc);
create index if not exists contributions_parent_idx on public.contributions (parent_id);

create or replace function public.stamp_contribution()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.author_id := auth.uid();
  new.author_name := (select display_name from public.profiles where id = auth.uid());
  new.is_seed := false;
  new.created_at := now();
  return new;
end;
$$;

drop trigger if exists stamp_contribution on public.contributions;
create trigger stamp_contribution
  before insert on public.contributions
  for each row execute function public.stamp_contribution();

alter table public.contributions enable row level security;

drop policy if exists "Thoughts are public" on public.contributions;
create policy "Thoughts are public" on public.contributions for select using (true);

drop policy if exists "Members post as themselves" on public.contributions;
create policy "Members post as themselves" on public.contributions
  for insert to authenticated with check (author_id = auth.uid());

drop policy if exists "Members delete their own" on public.contributions;
create policy "Members delete their own" on public.contributions
  for delete to authenticated using (author_id = auth.uid());

-- ---------------------------------------------------------------- votes (private; only totals are public)
create table if not exists public.votes (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  contribution_id text not null,
  value smallint not null check (value in (-1, 1)),
  created_at timestamptz not null default now(),
  primary key (user_id, contribution_id)
);

alter table public.votes enable row level security;

drop policy if exists "Own votes" on public.votes;
create policy "Own votes" on public.votes
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Agree/disagree totals for every voted thought, without revealing who voted.
create or replace function public.vote_counts()
returns table (contribution_id text, agree bigint, disagree bigint)
language sql stable security definer set search_path = public as $$
  select contribution_id,
         count(*) filter (where value = 1),
         count(*) filter (where value = -1)
  from public.votes
  group by contribution_id
$$;
grant execute on function public.vote_counts() to anon, authenticated;

-- ---------------------------------------------------------------- saves and followed topics (private)
create table if not exists public.saves (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  contribution_id text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, contribution_id)
);

alter table public.saves enable row level security;
drop policy if exists "Own saves" on public.saves;
create policy "Own saves" on public.saves
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create table if not exists public.follows (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  topic_id text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, topic_id)
);

alter table public.follows enable row level security;
drop policy if exists "Own follows" on public.follows;
create policy "Own follows" on public.follows
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------------------------------------------------------------- live updates
-- New thoughts and replies appear for everyone without refreshing.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'contributions'
  ) then
    alter publication supabase_realtime add table public.contributions;
  end if;
end $$;
