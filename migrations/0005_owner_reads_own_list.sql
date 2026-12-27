-- Creating a list inserts the row before the owner's membership row exists, so
-- INSERT ... RETURNING needs the owner to be able to read their own list.
drop policy if exists lists_read on lists;
create policy lists_read on lists for select using (is_member(id) or owner_id = app_user());
