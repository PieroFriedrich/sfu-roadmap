-- Saved progress: one row per person.
-- Needs Neon Auth and the Data API, which provide neon_auth."user", auth.uid() and the
-- "authenticated" role.

create table public.progress (
  -- Filled in from the signed-in account, and removed along with it.
  user_id uuid primary key default auth.uid()
    references neon_auth."user" (id) on delete cascade,
  -- The same object the app keeps in localStorage.
  data jsonb not null
    check (jsonb_typeof(data) = 'object' and octet_length(data::text) <= 100000),
  -- Goes up with every save, so a device can tell that another one saved first.
  version integer not null default 1,
  updated_at timestamptz not null default now()
);

-- Row-level security: you can only reach your own row.
alter table public.progress enable row level security;

create policy own_progress on public.progress
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- The app can write only "data". The database fills in everything else.
revoke all on public.progress from public;
grant usage on schema public to authenticated;
grant select, delete on public.progress to authenticated;
grant insert (data), update (data) on public.progress to authenticated;

create function public.bump_progress_version() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.version := old.version + 1;
  new.updated_at := now();
  return new;
end;
$$;
revoke all on function public.bump_progress_version() from public;

create trigger bump_version before update on public.progress
  for each row execute function public.bump_progress_version();

-- Deletes the account of whoever calls it, with their progress and sign-in records.
-- It takes no input, so it can't be pointed at anyone else.
create function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  delete from neon_auth."user" where id = auth.uid();
end;
$$;
revoke all on function public.delete_my_account() from public;
grant execute on function public.delete_my_account() to authenticated;
