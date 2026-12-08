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

-- Added for edits, deletes, quotes and community bubbles (safe to run on an existing database).
alter table public.contributions add column if not exists edited_at timestamptz;
alter table public.contributions add column if not exists deleted boolean not null default false;
alter table public.contributions add column if not exists quote_id text;
alter table public.contributions add column if not exists bubble_id text;
create index if not exists contributions_bubble_idx on public.contributions (bubble_id);

-- People you've blocked can't reply to your thoughts. Private to the blocker.
create table if not exists public.blocks (
  blocker uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  blocked uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker, blocked)
);
alter table public.blocks enable row level security;
drop policy if exists "Own blocks" on public.blocks;
create policy "Own blocks" on public.blocks
  for all to authenticated using (blocker = auth.uid()) with check (blocker = auth.uid());

-- True when the author of the thought being replied to has blocked the current user.
-- (Runs with owner rights because blocks are private to the blocker.)
create or replace function public.blocked_from_replying(parent text)
returns boolean language sql stable security definer set search_path = public as $$
  select parent is not null and exists (
    select 1 from public.contributions p
    join public.blocks b on b.blocker = p.author_id and b.blocked = auth.uid()
    where p.id = parent
  )
$$;
grant execute on function public.blocked_from_replying(text) to authenticated;

create index if not exists contributions_created_at_idx on public.contributions (created_at desc);
create index if not exists contributions_parent_idx on public.contributions (parent_id);

-- Stamps the author and repeats the app's posting filters that matter most:
-- rate limits, and no links from brand-new accounts.
create or replace function public.stamp_contribution()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  joined timestamptz;
  recent int;
  posts int;
begin
  new.author_id := auth.uid();
  select display_name, created_at into new.author_name, joined from public.profiles where id = auth.uid();
  new.is_seed := false;
  new.deleted := false;
  new.edited_at := null;
  new.created_at := now();

  select count(*) into recent from public.contributions
   where author_id = auth.uid() and created_at > now() - interval '10 minutes'
     and (parent_id is null) = (new.parent_id is null);
  if (new.parent_id is null and recent >= 5) or (new.parent_id is not null and recent >= 20) then
    raise exception 'Posting too fast. Please try again in a few minutes.';
  end if;
  if exists (select 1 from public.contributions where author_id = auth.uid() and created_at > now() - interval '8 seconds') then
    raise exception 'Posting too fast. Please try again in a few seconds.';
  end if;

  if new.body ~* '(https?://|www\.)' then
    select count(*) into posts from public.contributions where author_id = auth.uid();
    if joined > now() - interval '1 day' or posts < 5 then
      raise exception 'Links unlock once you''ve been here a day and posted a few times.';
    end if;
  end if;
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
  for insert to authenticated with check (
    author_id = auth.uid()
    -- you can't reply to someone who has blocked you
    and not public.blocked_from_replying(parent_id)
  );

drop policy if exists "Members delete their own" on public.contributions;
create policy "Members delete their own" on public.contributions
  for delete to authenticated using (author_id = auth.uid());

-- Edit within 15 minutes of posting (the wording only).
create or replace function public.edit_contribution(target text, new_body text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if char_length(trim(new_body)) not between 1 and 1000 then
    raise exception 'That is too short or too long.';
  end if;
  update public.contributions
     set body = trim(new_body), edited_at = now()
   where id = target and author_id = auth.uid() and not deleted
     and created_at > now() - interval '15 minutes';
  if not found then
    raise exception 'Thoughts can only be edited for 15 minutes after posting.';
  end if;
end;
$$;
grant execute on function public.edit_contribution(text, text) to authenticated;

-- Delete your own post. If people have replied, it stays as "deleted" so their replies keep their place.
create or replace function public.delete_contribution(target text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.contributions where parent_id = target) then
    update public.contributions set body = '', deleted = true where id = target and author_id = auth.uid();
  else
    delete from public.contributions where id = target and author_id = auth.uid();
  end if;
end;
$$;
grant execute on function public.delete_contribution(text) to authenticated;

-- The body check above allows '' only for deleted posts.
alter table public.contributions drop constraint if exists contributions_body_check;
alter table public.contributions add constraint contributions_body_check
  check (deleted or char_length(trim(body)) between 1 and 1000);

-- ---------------------------------------------------------------- reports
-- Anyone signed in can report; only you (in the Supabase dashboard) can read them.
create table if not exists public.reports (
  id bigint generated always as identity primary key,
  reporter uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  contribution_id text not null,
  reason text not null check (char_length(reason) between 1 and 200),
  created_at timestamptz not null default now(),
  unique (reporter, contribution_id)
);
alter table public.reports enable row level security;
drop policy if exists "Members report" on public.reports;
create policy "Members report" on public.reports
  for insert to authenticated with check (reporter = auth.uid());

-- ---------------------------------------------------------------- community bubbles
-- A bubble is a community's own space on the map. Joining one is following its topic id
-- ("bubble:<id>") in the follows table, so it shows on your map like any topic.
create table if not exists public.bubbles (
  id text primary key default gen_random_uuid()::text,
  name text not null check (char_length(trim(name)) between 3 and 40),
  description text not null default '' check (char_length(description) <= 200),
  anchor_topic text not null,
  created_by uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);
create unique index if not exists bubbles_name_key on public.bubbles (lower(name));
alter table public.bubbles enable row level security;
drop policy if exists "Bubbles are public" on public.bubbles;
create policy "Bubbles are public" on public.bubbles for select using (true);
drop policy if exists "Members create bubbles" on public.bubbles;
create policy "Members create bubbles" on public.bubbles
  for insert to authenticated with check (
    created_by = auth.uid()
    and (select count(*) from public.bubbles b where b.created_by = auth.uid() and b.created_at > now() - interval '1 day') < 3
  );
drop policy if exists "Creators edit bubbles" on public.bubbles;
create policy "Creators edit bubbles" on public.bubbles
  for update to authenticated using (created_by = auth.uid()) with check (created_by = auth.uid());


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

-- How many people have joined each bubble (no names).
create or replace function public.bubble_member_counts()
returns table (bubble_id text, members bigint)
language sql stable security definer set search_path = public as $$
  select substr(topic_id, 8), count(*) from public.follows where topic_id like 'bubble:%' group by topic_id
$$;
grant execute on function public.bubble_member_counts() to anon, authenticated;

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
