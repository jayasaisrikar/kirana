-- Sessions and magic links are touched only by the auth layer (app.service = on).
alter table sessions    enable row level security;
alter table magic_links enable row level security;

drop policy if exists sessions_service on sessions;
create policy sessions_service on sessions for all using (app_service()) with check (app_service());

drop policy if exists magic_links_service on magic_links;
create policy magic_links_service on magic_links for all using (app_service()) with check (app_service());

-- The app connects as kirana_app (no superuser, no BYPASSRLS) so the policies
-- above and the per-list ones actually run. Created outside migrations because
-- the password must not live in the repo.
grant connect on database kirana to kirana_app;
grant usage on schema public to kirana_app;
grant select, insert, update, delete on all tables in schema public to kirana_app;
grant usage, select on all sequences in schema public to kirana_app;

alter default privileges in schema public
  grant select, insert, update, delete on tables to kirana_app;
alter default privileges in schema public
  grant usage, select on sequences to kirana_app;
