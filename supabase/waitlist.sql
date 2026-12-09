-- thoughts? — waitlist with referrals, for the landing page (Supabase free tier).
--
-- Run once in the Supabase dashboard: SQL Editor > New query > paste this file > Run.
-- It only creates things; it never deletes data, and running it twice is safe.
-- It does not need supabase/setup.sql, but both can live in the same project.
--
-- How the queue works: everyone gets a place in order of joining. Each friend who joins
-- with your link moves you up 5 places (never above #1). Nobody can read the list from the
-- browser: the page can only join, and look up its own place with its private code.

create table if not exists public.waitlist (
  id bigint generated always as identity primary key,
  email text not null check (char_length(email) between 5 and 254 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  code text not null unique,
  referred_by text references public.waitlist (code),
  community text check (community is null or char_length(community) <= 80),
  wants_bubble boolean not null default false,
  source text check (source is null or char_length(source) <= 60),
  created_at timestamptz not null default now()
);

create unique index if not exists waitlist_email_key on public.waitlist (lower(email));
create index if not exists waitlist_referred_by_idx on public.waitlist (referred_by);

-- Locked down: no direct reads or writes from the browser. Only the two functions below.
alter table public.waitlist enable row level security;
revoke all on public.waitlist from anon, authenticated;

-- Places move up by this many for each friend who joins with your link.
create or replace function public.waitlist_boost() returns int language sql immutable as $$ select 5 $$;

-- Everyone's current place in the queue.
create or replace view public.waitlist_queue with (security_invoker = true) as
  with counts as (
    select w.id, w.code, w.email, w.community, w.wants_bubble, w.created_at,
           (select count(*) from public.waitlist r where r.referred_by = w.code)::int as referrals
    from public.waitlist w
  )
  select c.*,
         row_number() over (order by c.id - c.referrals * public.waitlist_boost(), c.id)::int as position
  from counts c;

revoke all on public.waitlist_queue from anon, authenticated;

create or replace function public.waitlist_status(p_code text)
returns table (code text, "position" int, referrals int, total int)
language sql stable security definer set search_path = public as $$
  select q.code, q.position, q.referrals, (select count(*) from public.waitlist)::int
  from public.waitlist_queue q
  where q.code = upper(trim(p_code))
$$;

-- Join (or look yourself up again with the same email). Returns your code and place.
create or replace function public.join_waitlist(
  p_email text,
  p_ref text default null,
  p_community text default null,
  p_wants_bubble boolean default false,
  p_source text default null
)
returns table (code text, "position" int, referrals int, total int)
language plpgsql volatile security definer set search_path = public as $$
#variable_conflict use_column
declare
  v_email text := lower(trim(p_email));
  v_code text;
  v_ref text := nullif(upper(trim(coalesce(p_ref, ''))), '');
  v_alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
begin
  select w.code into v_code from public.waitlist w where lower(w.email) = v_email;

  if v_code is null then
    if v_ref is not null and not exists (select 1 from public.waitlist w where w.code = v_ref) then
      v_ref := null;
    end if;
    loop
      v_code := '';
      for i in 1..6 loop
        v_code := v_code || substr(v_alphabet, 1 + floor(random() * length(v_alphabet))::int, 1);
      end loop;
      exit when not exists (select 1 from public.waitlist w where w.code = v_code);
    end loop;
    insert into public.waitlist (email, code, referred_by, community, wants_bubble, source)
    values (v_email, v_code, v_ref, nullif(left(trim(coalesce(p_community, '')), 80), ''),
            coalesce(p_wants_bubble, false), nullif(left(trim(coalesce(p_source, '')), 60), ''));
  end if;

  return query select * from public.waitlist_status(v_code);
end;
$$;

revoke all on function public.join_waitlist(text, text, text, boolean, text) from public;
revoke all on function public.waitlist_status(text) from public;
grant execute on function public.join_waitlist(text, text, text, boolean, text) to anon, authenticated;
grant execute on function public.waitlist_status(text) to anon, authenticated;

-- For Omer, in the SQL Editor (not reachable from the app):
--   select count(*) as signups,
--          count(*) filter (where referred_by is not null) as from_referrals,
--          count(*) filter (where wants_bubble) as want_a_bubble
--   from public.waitlist;
--   select position, email, referrals, community, created_at from public.waitlist_queue order by position;
