-- notify_list_event fires for items, lists and list_members; only items and
-- list_members carry list_id, so resolve the id per table instead of assuming.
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
