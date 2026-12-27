-- Kirana schema: multi-user shared shopping lists with server-side RLS.
-- app.user_id is set per request by lib/db.withUser(); every policy below reads it.

create table if not exists users (
  id            uuid primary key default gen_random_uuid(),
  email         text not null,
  name          text not null default '',
  password_hash text,
  created_at    timestamptz not null default now()
);
create unique index if not exists users_email_key on users (lower(email));

create table if not exists sessions (
  token_hash text primary key,
  user_id    uuid not null references users(id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create table if not exists magic_links (
  token_hash text primary key,
  user_id    uuid not null references users(id) on delete cascade,
  expires_at timestamptz not null,
  used_at    timestamptz
);

create table if not exists lists (
  id           uuid primary key default gen_random_uuid(),
  owner_id     uuid not null references users(id) on delete cascade,
  name         text not null,
  color        text not null default '#2C3D32',
  icon         text not null default 'basket',
  cover_url    text,
  budget_cents int,
  currency     text not null default 'INR',
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table if not exists list_members (
  list_id    uuid not null references lists(id) on delete cascade,
  user_id    uuid not null references users(id) on delete cascade,
  role       text not null default 'editor' check (role in ('owner', 'editor', 'viewer')),
  created_at timestamptz not null default now(),
  primary key (list_id, user_id)
);

create table if not exists categories (
  id   serial primary key,
  name text not null unique,
  sort int not null default 0,
  icon text
);

create table if not exists stores (
  id   serial primary key,
  name text not null unique
);

create table if not exists items (
  id          uuid primary key default gen_random_uuid(),
  list_id     uuid not null references lists(id) on delete cascade,
  name        text not null,
  qty         numeric(10, 2),
  unit        text,
  category_id int references categories(id) on delete set null,
  store_id    int references stores(id) on delete set null,
  price_cents int,
  note        text,
  checked_at  timestamptz,
  checked_by  uuid references users(id) on delete set null,
  created_by  uuid references users(id) on delete set null,
  position    double precision not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists items_list_idx on items (list_id, checked_at nulls first, position);

create table if not exists recurring_rules (
  id           uuid primary key default gen_random_uuid(),
  list_id      uuid not null references lists(id) on delete cascade,
  name         text not null,
  qty          numeric(10, 2),
  unit         text,
  category_id  int references categories(id) on delete set null,
  cadence_days int not null check (cadence_days > 0),
  next_due_at  date not null default current_date,
  created_by   uuid references users(id) on delete set null,
  created_at   timestamptz not null default now()
);

create table if not exists item_history (
  id           bigserial primary key,
  user_id      uuid not null references users(id) on delete cascade,
  name         text not null,
  unit         text,
  category_id  int references categories(id) on delete set null,
  times_used   int not null default 1,
  last_used_at timestamptz not null default now()
);
create unique index if not exists item_history_user_name on item_history (user_id, lower(name));

create table if not exists activity_log (
  id         bigserial primary key,
  list_id    uuid not null references lists(id) on delete cascade,
  actor_id   uuid references users(id) on delete set null,
  action     text not null,
  detail     jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists activity_list_idx on activity_log (list_id, id desc);

insert into categories (name, sort, icon) values
  ('Produce', 1, 'carrot'), ('Dairy', 2, 'milk'), ('Pantry', 3, 'jar'), ('Frozen', 4, 'snow'),
  ('Household', 5, 'spray'), ('Personal Care', 6, 'soap'), ('Other', 9, 'dots')
on conflict (name) do nothing;

insert into stores (name) values
  ('Local kirana'), ('Supermarket'), ('Online'), ('Vegetable market')
on conflict (name) do nothing;

-- ---------- helpers (security definer so policies never recurse) ----------

create or replace function app_user() returns uuid
language sql stable as $$ select nullif(current_setting('app.user_id', true), '')::uuid $$;

create or replace function is_member(lid uuid) returns boolean
language sql security definer stable set search_path = public as $$
  select exists (select 1 from list_members m where m.list_id = lid and m.user_id = app_user())
$$;

create or replace function can_edit(lid uuid) returns boolean
language sql security definer stable set search_path = public as $$
  select exists (select 1 from list_members m
                 where m.list_id = lid and m.user_id = app_user() and m.role in ('owner', 'editor'))
$$;

create or replace function is_owner(lid uuid) returns boolean
language sql security definer stable set search_path = public as $$
  select exists (select 1 from lists l where l.id = lid and l.owner_id = app_user())
      or exists (select 1 from list_members m where m.list_id = lid and m.user_id = app_user() and m.role = 'owner')
$$;

create or replace function shares_list(uid uuid) returns boolean
language sql security definer stable set search_path = public as $$
  select exists (
    select 1 from list_members mine
    join list_members theirs on theirs.list_id = mine.list_id
    where mine.user_id = app_user() and theirs.user_id = uid
  )
$$;

-- ---------- row level security ----------

alter table users          enable row level security;
alter table lists          enable row level security;
alter table list_members   enable row level security;
alter table items          enable row level security;
alter table recurring_rules enable row level security;
alter table item_history   enable row level security;
alter table activity_log   enable row level security;
alter table categories     enable row level security;
alter table stores         enable row level security;
alter table sessions       enable row level security;
alter table magic_links    enable row level security;

drop policy if exists users_self on users;
create policy users_self on users for select using (id = app_user() or shares_list(id));
drop policy if exists users_self_update on users;
create policy users_self_update on users for update using (id = app_user()) with check (id = app_user());

drop policy if exists lists_read on lists;
create policy lists_read on lists for select using (is_member(id));
drop policy if exists lists_insert on lists;
create policy lists_insert on lists for insert with check (owner_id = app_user());
drop policy if exists lists_update on lists;
create policy lists_update on lists for update using (is_owner(id));
drop policy if exists lists_delete on lists;
create policy lists_delete on lists for delete using (is_owner(id));

drop policy if exists members_read on list_members;
create policy members_read on list_members for select using (is_member(list_id));
drop policy if exists members_insert on list_members;
create policy members_insert on list_members for insert with check (is_owner(list_id));
drop policy if exists members_update on list_members;
create policy members_update on list_members for update using (is_owner(list_id));
drop policy if exists members_delete on list_members;
create policy members_delete on list_members for delete using (is_owner(list_id) or user_id = app_user());

drop policy if exists items_read on items;
create policy items_read on items for select using (is_member(list_id));
drop policy if exists items_insert on items;
create policy items_insert on items for insert with check (can_edit(list_id));
drop policy if exists items_update on items;
create policy items_update on items for update using (can_edit(list_id));
drop policy if exists items_delete on items;
create policy items_delete on items for delete using (can_edit(list_id));

drop policy if exists recurring_read on recurring_rules;
create policy recurring_read on recurring_rules for select using (is_member(list_id));
drop policy if exists recurring_write on recurring_rules;
create policy recurring_write on recurring_rules for insert with check (can_edit(list_id));
drop policy if exists recurring_update on recurring_rules;
create policy recurring_update on recurring_rules for update using (can_edit(list_id));
drop policy if exists recurring_delete on recurring_rules;
create policy recurring_delete on recurring_rules for delete using (can_edit(list_id));

drop policy if exists history_own on item_history;
create policy history_own on item_history for all using (user_id = app_user()) with check (user_id = app_user());

drop policy if exists activity_read on activity_log;
create policy activity_read on activity_log for select using (is_member(list_id));
drop policy if exists activity_write on activity_log;
create policy activity_write on activity_log for insert with check (is_member(list_id));

drop policy if exists categories_read on categories;
create policy categories_read on categories for select using (app_user() is not null);
drop policy if exists categories_write on categories;
create policy categories_write on categories for insert with check (app_user() is not null);

drop policy if exists stores_read on stores;
create policy stores_read on stores for select using (app_user() is not null);
drop policy if exists stores_write on stores;
create policy stores_write on stores for insert with check (app_user() is not null);

-- sessions and magic links are matched by token hash only: no policy grants row access,
-- so app_user() context can never list them.

-- ---------- triggers: updated_at + realtime ----------

create or replace function touch_updated_at() returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

drop trigger if exists items_touch on items;
create trigger items_touch before update on items for each row execute function touch_updated_at();
drop trigger if exists lists_touch on lists;
create trigger lists_touch before update on lists for each row execute function touch_updated_at();

create or replace function notify_list_event() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  lid uuid;
  who uuid;
begin
  lid := coalesce(
    (to_jsonb(new) ->> 'list_id')::uuid,
    (to_jsonb(old) ->> 'list_id')::uuid,
    (to_jsonb(new) ->> 'id')::uuid,
    (to_jsonb(old) ->> 'id')::uuid
  );
  begin who := app_user(); exception when others then who := null; end;
  perform pg_notify('list_events', json_build_object(
    'list_id', lid,
    'table', tg_table_name,
    'op', lower(tg_op),
    'actor', who
  )::text);
  return null;
end $$;

drop trigger if exists items_notify on items;
create trigger items_notify after insert or update or delete on items
  for each row execute function notify_list_event();
drop trigger if exists lists_notify on lists;
create trigger lists_notify after insert or update or delete on lists
  for each row execute function notify_list_event();
drop trigger if exists members_notify on list_members;
create trigger members_notify after insert or update or delete on list_members
  for each row execute function notify_list_event();
