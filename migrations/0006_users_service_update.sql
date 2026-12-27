-- Invited emails already exist as users without a password; claiming the account
-- is an UPDATE in the service context (auth layer), which needs its own policy.
drop policy if exists users_service_update on users;
create policy users_service_update on users for update using (app_service()) with check (app_service());
