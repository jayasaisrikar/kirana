-- The app connects as the table owner, and Postgres lets an owner bypass RLS.
-- Force the policies on, and give the auth layer (signup, session lookup,
-- invite-by-email) an explicit service context instead of an implicit one.
alter table users           force row level security;
alter table lists           force row level security;
alter table list_members    force row level security;
alter table items           force row level security;
alter table recurring_rules force row level security;
alter table item_history    force row level security;
alter table activity_log    force row level security;
alter table categories      force row level security;
alter table stores          force row level security;

create or replace function app_service() returns boolean
language sql stable as $$ select coalesce(current_setting('app.service', true), '') = 'on' $$;

drop policy if exists users_service_read on users;
create policy users_service_read on users for select using (app_service());

drop policy if exists users_service_insert on users;
create policy users_service_insert on users for insert with check (app_service() or id = app_user());
