-- FORMA v1. Execute in the SQL editor of your own Supabase project.
begin;
create table if not exists public.forma_profiles (
 owner_id uuid primary key references auth.users(id) on delete cascade,
 revision bigint not null check (revision > 0),
 payload jsonb not null check (jsonb_typeof(payload) = 'object' and payload->>'version' = '1'),
 updated_at timestamptz not null default now()
);
create table if not exists public.forma_revisions (
 owner_id uuid primary key references auth.users(id) on delete cascade,
 revision bigint not null
);
alter table public.forma_profiles enable row level security;
alter table public.forma_revisions enable row level security;
revoke all on table public.forma_profiles, public.forma_revisions from public, anon, authenticated;
grant select on table public.forma_profiles, public.forma_revisions to authenticated;
drop policy if exists forma_read on public.forma_profiles;
create policy forma_read on public.forma_profiles for select to authenticated using ((select auth.uid()) = owner_id);
drop policy if exists forma_watch on public.forma_revisions;
create policy forma_watch on public.forma_revisions for select to authenticated using ((select auth.uid()) = owner_id);

-- The owner is derived from the authenticated session, never a caller parameter.
-- A 0 result signals a conflict. A version check and the revision event are atomic.
create or replace function public.forma_save(expected bigint, next_profile jsonb)
returns bigint language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  saved bigint;
begin
  if uid is null then raise exception 'Login required'; end if;
  if expected is null or expected < 0 or next_profile is null
     or coalesce(next_profile->>'version','') <> '1'
     or jsonb_typeof(next_profile->'person') is distinct from 'object'
     or jsonb_typeof(next_profile->'days') is distinct from 'array'
     or octet_length(next_profile::text) > 50000000 then
    raise exception 'Invalid profile or revision';
  end if;
  -- Check-in images belong to this device even if an outdated client forgets to remove them.
  if exists (
    select 1 from jsonb_array_elements(next_profile->'days') as records(entry)
    where coalesce(entry #> '{checkIn,photos}', '{}'::jsonb) <> '{}'::jsonb
  ) then
    raise exception 'Check-in photos are device-only';
  end if;
  if expected=0 then
    insert into public.forma_profiles(owner_id, revision, payload)
    values (uid,1,next_profile) on conflict(owner_id) do nothing returning revision into saved;
  else
    update public.forma_profiles set payload=next_profile,revision=revision+1,updated_at=now()
    where owner_id=uid and revision=expected returning revision into saved;
  end if;
  if saved is null then return 0; end if;
  insert into public.forma_revisions(owner_id, revision) values(uid,saved)
  on conflict(owner_id) do update set revision=excluded.revision;
  return saved;
end;
$$;
revoke all on function public.forma_save(bigint,jsonb) from public,anon;
grant execute on function public.forma_save(bigint,jsonb) to authenticated;
do $$
begin
 if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='forma_revisions') then
  alter publication supabase_realtime add table public.forma_revisions;
 end if;
end;
$$;
commit;
