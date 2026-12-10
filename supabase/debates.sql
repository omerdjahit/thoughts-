-- thoughts? — 1v1 debates with Elo ratings.
--
-- Run once AFTER setup.sql: Supabase dashboard > SQL Editor > New query > paste > Run.
-- Safe to run twice. Steps for the AI judge are in docs/debates-setup.md.
--
-- Live debates: two people online at once argue opposite sides of a thought over three
-- rounds (six turns, For first, 2 minutes per turn). Someone waiting for an opponent keeps
-- their challenge alive with debate_ping every ~20 seconds; challenges unseen for 45
-- seconds aren't matched and are cleared after 10 minutes. Both players get each move
-- live through Supabase Realtime. The AI judge runs on the server (src/app/api/judge) and is the only
-- thing allowed to record a verdict (settle_debate is granted to service_role only).
-- Ratings are private: you can read your own; your opponent's rating at the time of
-- the match is copied onto the debate.

-- ---------------------------------------------------------------- ratings
create table if not exists public.debate_ratings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  rating int not null default 1200,
  games int not null default 0,
  wins int not null default 0,
  losses int not null default 0,
  draws int not null default 0
);

alter table public.debate_ratings enable row level security;
drop policy if exists "Own rating" on public.debate_ratings;
create policy "Own rating" on public.debate_ratings for select using (auth.uid() = user_id);

create or replace function public.debate_rating_of(uid uuid)
returns int language sql stable security definer set search_path = public as $$
  select coalesce((select rating from public.debate_ratings where user_id = uid), 1200)
$$;
revoke execute on function public.debate_rating_of(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------- debates
create table if not exists public.debates (
  id uuid primary key default gen_random_uuid(),
  thought_id text not null,
  status text not null default 'waiting' check (status in ('waiting', 'active', 'judging', 'done')),
  a_id uuid not null references auth.users (id) on delete cascade,
  a_name text not null,
  a_side text not null check (a_side in ('for', 'against')),
  a_rating int not null,
  b_id uuid references auth.users (id) on delete cascade,
  b_name text,
  b_rating int,
  deadline timestamptz,
  verdict jsonb,
  a_delta int,
  b_delta int,
  seen_at timestamptz not null default now(),
  -- quick match: matched with anyone near your rating; sides are drawn at random
  quick boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.debates add column if not exists seen_at timestamptz not null default now();
alter table public.debates add column if not exists quick boolean not null default false;

create index if not exists debates_waiting on public.debates (thought_id, a_side) where status = 'waiting';

create table if not exists public.debate_turns (
  debate_id uuid not null references public.debates (id) on delete cascade,
  idx int not null check (idx between 0 and 5),
  side text not null check (side in ('for', 'against')),
  body text not null check (char_length(body) between 20 and 600),
  created_at timestamptz not null default now(),
  primary key (debate_id, idx)
);

alter table public.debates enable row level security;
alter table public.debate_turns enable row level security;

-- Your own debates, plus open challenges anyone signed in can accept.
drop policy if exists "Players and open challenges" on public.debates;
create policy "Players and open challenges" on public.debates for select to authenticated
  using (auth.uid() in (a_id, b_id) or status = 'waiting');

drop policy if exists "Players read turns" on public.debate_turns;
create policy "Players read turns" on public.debate_turns for select to authenticated
  using (exists (select 1 from public.debates d where d.id = debate_id and auth.uid() in (d.a_id, d.b_id)));

-- All writes go through the functions below.

-- Join a specific open challenge, taking the other side.
create or replace function public.accept_debate(target uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); my_name text;
begin
  if me is null then raise exception 'Sign in to debate'; end if;
  select display_name into my_name from public.profiles where id = me;
  update public.debates
     set b_id = me, b_name = my_name, b_rating = public.debate_rating_of(me),
         a_side = case when quick then (case when random() < 0.5 then 'for' else 'against' end) else a_side end,
         status = 'active', deadline = now() + interval '2 minutes'
   where id = target and status = 'waiting' and a_id <> me and seen_at > now() - interval '45 seconds';
  if not found then raise exception 'That person is no longer waiting'; end if;
  -- You're playing now, so your own open challenge (if any) is withdrawn.
  delete from public.debates where status = 'waiting' and a_id = me;
  return target;
end $$;
grant execute on function public.accept_debate(uuid) to authenticated;

-- Find an opponent, like a chess quick match.
--   side 'any': quick match with whoever is waiting closest to your rating (sides drawn at
--     random, on the thought the first person brought);
--   side 'for' / 'against': this thought and side; matches someone waiting on the other
--     side of it, or anyone in quick match.
-- Nobody suitable waiting: you open a challenge and wait in the lobby.
create or replace function public.join_debate(thought text, side text)
returns uuid language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); my_name text; my_rating int; found_id uuid; new_id uuid;
begin
  if me is null then raise exception 'Sign in to debate'; end if;
  if side not in ('for', 'against', 'any') then raise exception 'Pick For, Against or either'; end if;
  delete from public.debates where status = 'waiting' and seen_at < now() - interval '10 minutes';
  if exists (select 1 from public.debates where status = 'active' and me in (a_id, b_id) and deadline > now()) then
    raise exception 'Finish your live debate first';
  end if;
  -- One open challenge at a time: a new search replaces the old one.
  delete from public.debates where status = 'waiting' and a_id = me;
  select display_name into my_name from public.profiles where id = me;
  my_rating := public.debate_rating_of(me);

  if side = 'any' then
    select id into found_id from public.debates
     where status = 'waiting' and a_id <> me and seen_at > now() - interval '45 seconds'
     order by quick desc, abs(a_rating - my_rating), created_at
     limit 1 for update skip locked;
  else
    select id into found_id from public.debates
     where status = 'waiting' and a_id <> me and seen_at > now() - interval '45 seconds'
       and ((thought_id = thought and not quick and a_side <> side) or quick)
     order by (thought_id = thought) desc, abs(a_rating - my_rating), created_at
     limit 1 for update skip locked;
    if found_id is not null then
      -- They were in quick match: debate my thought, me on my side.
      update public.debates
         set thought_id = thought, quick = false, a_side = case when side = 'for' then 'against' else 'for' end
       where id = found_id and quick;
    end if;
  end if;
  if found_id is not null then return public.accept_debate(found_id); end if;

  insert into public.debates (thought_id, a_id, a_name, a_side, a_rating, quick)
  values (thought, me, my_name, case when side = 'any' then 'for' else side end, my_rating, side = 'any')
  returning id into new_id;
  return new_id;
end $$;
grant execute on function public.join_debate(text, text) to authenticated;

-- "Still here": keeps your open challenge in the lobby.
create or replace function public.debate_ping(target uuid)
returns void language sql security definer set search_path = public as $$
  update public.debates set seen_at = now() where id = target and status = 'waiting' and a_id = auth.uid()
$$;
grant execute on function public.debate_ping(uuid) to authenticated;

create or replace function public.cancel_debate(target uuid)
returns void language sql security definer set search_path = public as $$
  delete from public.debates where id = target and status = 'waiting' and a_id = auth.uid()
$$;
grant execute on function public.cancel_debate(uuid) to authenticated;

-- Post your turn. For opens each round; six turns in all, then it goes to the judge.
-- A few seconds' grace after the clock hits zero covers network lag.
create or replace function public.post_debate_turn(target uuid, turn_body text)
returns void language plpgsql security definer set search_path = public as $$
declare d public.debates; me uuid := auth.uid(); n int; to_move text; my_side text;
begin
  select * into d from public.debates where id = target for update;
  if d.id is null or me not in (d.a_id, d.b_id) then raise exception 'Not your debate'; end if;
  if d.status <> 'active' then raise exception 'This debate is not taking turns'; end if;
  if d.deadline + interval '10 seconds' < now() then raise exception 'Time ran out for this turn'; end if;
  select count(*) into n from public.debate_turns where debate_id = target;
  to_move := case when n % 2 = 0 then 'for' else 'against' end;
  my_side := case when me = d.a_id then d.a_side when d.a_side = 'for' then 'against' else 'for' end;
  if my_side <> to_move then raise exception 'It is not your turn'; end if;
  insert into public.debate_turns (debate_id, idx, side, body) values (target, n, my_side, trim(turn_body));
  if n + 1 >= 6 then
    update public.debates set status = 'judging', deadline = null where id = target;
  else
    update public.debates set deadline = now() + interval '2 minutes' where id = target;
  end if;
end $$;
grant execute on function public.post_debate_turn(uuid, text) to authenticated;

-- Record a result and update both ratings (Elo, K = 40 for the first 10 debates, then 20).
create or replace function public.apply_debate_result(target uuid, winner text, result jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare d public.debates; ra int; rb int; ga int; gb int; sa numeric; ea numeric; da int; db int;
begin
  select * into d from public.debates where id = target for update;
  if d.id is null or d.status not in ('active', 'judging') or d.b_id is null then return; end if;
  insert into public.debate_ratings (user_id) values (d.a_id), (d.b_id) on conflict do nothing;
  select rating, games into ra, ga from public.debate_ratings where user_id = d.a_id;
  select rating, games into rb, gb from public.debate_ratings where user_id = d.b_id;
  sa := case when winner = 'draw' then 0.5 when winner = d.a_side then 1 else 0 end;
  ea := 1 / (1 + power(10, (rb - ra) / 400.0));
  da := round((case when ga < 10 then 40 else 20 end) * (sa - ea));
  db := round((case when gb < 10 then 40 else 20 end) * ((1 - sa) - (1 - ea)));
  update public.debate_ratings set rating = rating + da, games = games + 1,
    wins = wins + (sa = 1)::int, losses = losses + (sa = 0)::int, draws = draws + (sa = 0.5)::int
   where user_id = d.a_id;
  update public.debate_ratings set rating = rating + db, games = games + 1,
    wins = wins + (sa = 0)::int, losses = losses + (sa = 1)::int, draws = draws + (sa = 0.5)::int
   where user_id = d.b_id;
  update public.debates set status = 'done', deadline = null, verdict = result, a_delta = da, b_delta = db
   where id = target;
end $$;
revoke execute on function public.apply_debate_result(uuid, text, jsonb) from public, anon, authenticated;

-- Only the server's judge can call this.
create or replace function public.settle_debate(target uuid, winner text, result jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.debates where id = target and status = 'judging') then return; end if;
  perform public.apply_debate_result(target, winner, result);
end $$;
revoke execute on function public.settle_debate(uuid, text, jsonb) from public, anon, authenticated;
grant execute on function public.settle_debate(uuid, text, jsonb) to service_role;

-- Your opponent ran out of time on their turn: you win.
create or replace function public.claim_debate_forfeit(target uuid)
returns void language plpgsql security definer set search_path = public as $$
declare d public.debates; me uuid := auth.uid(); n int; to_move text; my_side text;
begin
  select * into d from public.debates where id = target;
  if d.id is null or me not in (d.a_id, d.b_id) or d.status <> 'active' or d.deadline + interval '10 seconds' >= now() then
    raise exception 'There is still time on the clock';
  end if;
  select count(*) into n from public.debate_turns where debate_id = target;
  to_move := case when n % 2 = 0 then 'for' else 'against' end;
  my_side := case when me = d.a_id then d.a_side when d.a_side = 'for' then 'against' else 'for' end;
  if my_side = to_move then raise exception 'It is your turn, so you can''t claim the win'; end if;
  perform public.apply_debate_result(target, my_side,
    jsonb_build_object('winner', my_side, 'forfeit', true, 'summary', 'The other side ran out of time.'));
end $$;
grant execute on function public.claim_debate_forfeit(uuid) to authenticated;

-- Your own rating (1200 until your first debate).
create or replace function public.my_debate_rating()
returns table (rating int, games int, wins int, losses int, draws int)
language sql stable security definer set search_path = public as $$
  select coalesce(r.rating, 1200), coalesce(r.games, 0), coalesce(r.wins, 0), coalesce(r.losses, 0), coalesce(r.draws, 0)
    from (select 1) one left join public.debate_ratings r on r.user_id = auth.uid()
$$;
grant execute on function public.my_debate_rating() to authenticated;

-- Live updates for both players (Realtime respects the read rules above).
do $$
begin
  begin
    alter publication supabase_realtime add table public.debates;
  exception when duplicate_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.debate_turns;
  exception when duplicate_object then null;
  end;
end $$;
