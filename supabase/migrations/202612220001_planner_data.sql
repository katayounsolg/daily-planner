-- Daily Planner cloud storage.
-- Apply once to the Supabase project in its SQL Editor (or with supabase db push).
-- No passwords, service-role keys, or other credentials are stored here.
-- Each authenticated account owns its own dated planner entries and preferences.
begin;

create table public.planner_data (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  data_key text not null check (char_length(data_key) between 1 and 160),
  -- An envelope lets us store arrays, objects, strings, booleans and JSON null.
  payload jsonb not null check (jsonb_typeof(payload) = 'object' and payload ? 'value'),
  revision bigint not null default 1 check (revision >= 1),
  updated_at timestamptz not null default now(),
  primary key (user_id, data_key)
);

-- Cloud writes get a server-generated revision and timestamp, so a client can
-- detect concurrent changes rather than silently overwrite another device.
create function public.planner_data_touch()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if TG_OP = 'INSERT' then
    new.revision := 1;
  else
    new.revision := old.revision + 1;
  end if;
  new.updated_at := pg_catalog.now();
  return new;
end;
$$;

create trigger planner_data_touch
before insert or update on public.planner_data
for each row execute function public.planner_data_touch();

revoke all on function public.planner_data_touch() from public, anon, authenticated;

-- The browser uses a publishable key and the signed-in user's access token.
-- PostgreSQL, not the browser, enforces ownership for every operation.
alter table public.planner_data enable row level security;
revoke all on table public.planner_data from public, anon, authenticated;
grant select, insert, update, delete on table public.planner_data to authenticated;

create policy "Read own planner data"
on public.planner_data for select to authenticated
using ((select auth.uid()) = user_id);

create policy "Create own planner data"
on public.planner_data for insert to authenticated
with check ((select auth.uid()) = user_id);

create policy "Update own planner data"
on public.planner_data for update to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

create policy "Delete own planner data"
on public.planner_data for delete to authenticated
using ((select auth.uid()) = user_id);

commit;
