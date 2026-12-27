-- Personal access tokens so agents (Muse and anything else) can call the API
-- with `Authorization: Bearer krn_…` instead of a browser session.
create table if not exists api_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  name text not null,
  token_prefix text not null,
  token_hash text not null unique,
  created_at timestamptz not null default now(),
  last_used_at timestamptz,
  revoked_at timestamptz
);

create index if not exists api_tokens_user_idx on api_tokens (user_id);
create index if not exists api_tokens_hash_idx on api_tokens (token_hash);

alter table api_tokens enable row level security;
alter table api_tokens force row level security;

-- token → user lookup happens before we know who is calling, so it runs as the
-- service context; a user manages only their own tokens through their session.
drop policy if exists api_tokens_service_read on api_tokens;
create policy api_tokens_service_read on api_tokens for select using (app_service());
drop policy if exists api_tokens_service_touch on api_tokens;
create policy api_tokens_service_touch on api_tokens for update using (app_service()) with check (app_service());

drop policy if exists api_tokens_own_read on api_tokens;
create policy api_tokens_own_read on api_tokens for select using (user_id = app_user());
drop policy if exists api_tokens_own_insert on api_tokens;
create policy api_tokens_own_insert on api_tokens for insert with check (user_id = app_user());
drop policy if exists api_tokens_own_update on api_tokens;
create policy api_tokens_own_update on api_tokens for update using (user_id = app_user()) with check (user_id = app_user());
drop policy if exists api_tokens_own_delete on api_tokens;
create policy api_tokens_own_delete on api_tokens for delete using (user_id = app_user());

grant select, insert, update, delete on api_tokens to kirana_app;
