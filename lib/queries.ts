import { withUser, service } from "./db";
import type { Activity, Item, ListDetail, ListSummary, Role, Suggestion } from "./types";

/**
 * pg hands back Date objects for timestamps and "2.00" for numeric quantities.
 * Callers (browser and agents alike) want ISO strings and "2".
 */
function isoRows<T>(rows: T[]): T[] {
  return rows.map((row) => {
    const out: Record<string, unknown> = { ...(row as Record<string, unknown>) };
    for (const [key, value] of Object.entries(out)) {
      if (value instanceof Date) out[key] = value.toISOString();
      else if (key === "qty" && typeof value === "string" && value !== "") out[key] = String(Number(value));
    }
    return out as T;
  });
}

async function log(c: import("pg").PoolClient, listId: string, actorId: string, action: string, detail: object) {
  await c.query("insert into activity_log (list_id, actor_id, action, detail) values ($1, $2, $3, $4)", [
    listId,
    actorId,
    action,
    JSON.stringify(detail),
  ]);
}

export async function listMine(userId: string): Promise<ListSummary[]> {
  return withUser(userId, async (c) => {
    const { rows } = await c.query(
      `select l.id, l.name, l.color, l.icon, l.cover_url, l.budget_cents, l.currency, l.owner_id, l.updated_at,
              m.role, u.name as owner_name,
              count(i.id) filter (where i.checked_at is null) as open_count,
              count(i.id) as total_count,
              coalesce(sum(i.price_cents) filter (where i.checked_at is not null), 0) as spent_cents
         from lists l
         join list_members m on m.list_id = l.id and m.user_id = $1
         join users u on u.id = l.owner_id
         left join items i on i.list_id = l.id
        group by l.id, m.role, u.name
        order by l.updated_at desc`,
      [userId],
    );
    const ids = rows.map((r) => r.id);
    const members = ids.length
      ? (
          await c.query(
            `select m.list_id, m.user_id, u.name, m.role from list_members m
               join users u on u.id = m.user_id where m.list_id = any($1::uuid[])`,
            [ids],
          )
        ).rows
      : [];
    return isoRows(rows).map((r) => ({
      ...r,
      open_count: Number(r.open_count),
      total_count: Number(r.total_count),
      spent_cents: Number(r.spent_cents),
      members: members
        .filter((m) => m.list_id === r.id)
        .map((m) => ({ userId: m.user_id, name: m.name, role: m.role as Role })),
    })) as ListSummary[];
  });
}

/** True when the caller is on the list. RLS enforces the same rule server-side. */
export async function isMember(userId: string, listId: string): Promise<boolean> {
  return withUser(userId, async (c) => {
    const { rows } = await c.query("select 1 from list_members where list_id = $1 and user_id = $2 limit 1", [listId, userId]);
    return rows.length > 0;
  });
}

export async function getList(userId: string, listId: string): Promise<ListDetail | null> {
  return withUser(userId, async (c) => {
    const { rows } = await c.query(
      `select l.id, l.name, l.color, l.icon, l.cover_url, l.budget_cents, l.currency, l.owner_id, m.role
         from lists l join list_members m on m.list_id = l.id and m.user_id = $1
        where l.id = $2`,
      [userId, listId],
    );
    if (!rows[0]) return null;

    const items = isoRows(
      (
        await c.query(
          `select i.*, cat.name as category, st.name as store,
                  cu.name as created_by_name, ch.name as checked_by_name
             from items i
             left join categories cat on cat.id = i.category_id
             left join stores st on st.id = i.store_id
             left join users cu on cu.id = i.created_by
             left join users ch on ch.id = i.checked_by
            where i.list_id = $1
            order by i.checked_at nulls first, i.position, i.created_at`,
          [listId],
        )
      ).rows,
    ) as Item[];

    const members = (
      await c.query(
        `select m.user_id as "userId", u.name, u.email, m.role from list_members m
           join users u on u.id = m.user_id where m.list_id = $1 order by m.created_at`,
        [listId],
      )
    ).rows;

    const activity = isoRows(
      (
        await c.query(
          `select a.id, a.action, a.detail, u.name as actor_name, a.created_at
             from activity_log a left join users u on u.id = a.actor_id
            where a.list_id = $1 order by a.id desc limit 40`,
          [listId],
        )
      ).rows,
    ) as Activity[];

    return { list: rows[0], items, members, activity };
  });
}

export async function createList(
  userId: string,
  input: { name: string; color?: string; icon?: string; budget_cents?: number | null },
): Promise<string> {
  return withUser(userId, async (c) => {
    const { rows } = await c.query(
      `insert into lists (owner_id, name, color, icon, budget_cents) values ($1, $2, $3, $4, $5) returning id`,
      [userId, input.name.trim().slice(0, 80), input.color ?? "#2C3D32", input.icon ?? "basket", input.budget_cents ?? null],
    );
    const id = rows[0].id as string;
    await c.query("insert into list_members (list_id, user_id, role) values ($1, $2, 'owner')", [id, userId]);
    await log(c, id, userId, "list_created", { name: input.name });
    return id;
  });
}

export async function updateList(
  userId: string,
  listId: string,
  patch: { name?: string; color?: string; icon?: string; budget_cents?: number | null },
): Promise<void> {
  await withUser(userId, async (c) => {
    const sets: string[] = [];
    const args: unknown[] = [];
    const push = (col: string, value: unknown) => {
      args.push(value);
      sets.push(`${col} = $${args.length}`);
    };
    if (patch.name !== undefined) push("name", patch.name.trim().slice(0, 80));
    if (patch.color !== undefined) push("color", patch.color);
    if (patch.icon !== undefined) push("icon", patch.icon);
    if (patch.budget_cents !== undefined) push("budget_cents", patch.budget_cents);
    if (!sets.length) return;
    args.push(listId);
    await c.query(`update lists set ${sets.join(", ")} where id = $${args.length}`, args);
  });
}

export async function deleteList(userId: string, listId: string): Promise<void> {
  await withUser(userId, (c) => c.query("delete from lists where id = $1", [listId]));
}

export type NewItem = {
  name: string;
  qty?: number | null;
  unit?: string | null;
  category_id?: number | null;
  store_id?: number | null;
  price_cents?: number | null;
  note?: string | null;
};

export async function addItem(userId: string, listId: string, input: NewItem): Promise<Item> {
  return withUser(userId, async (c) => {
    const { rows } = await c.query(
      `insert into items (list_id, name, qty, unit, category_id, store_id, price_cents, note, created_by, position)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9,
               coalesce((select max(position) + 1 from items where list_id = $1), 1))
       returning *`,
      [
        listId,
        input.name.trim().slice(0, 120),
        input.qty ?? null,
        input.unit ?? null,
        input.category_id ?? null,
        input.store_id ?? null,
        input.price_cents ?? null,
        input.note ?? null,
        userId,
      ],
    );
    await c.query(
      `insert into item_history (user_id, name, unit, category_id)
       values ($1, $2, $3, $4)
       on conflict (user_id, lower(name)) do update
         set times_used = item_history.times_used + 1, last_used_at = now(),
             unit = coalesce(excluded.unit, item_history.unit),
             category_id = coalesce(excluded.category_id, item_history.category_id)`,
      [userId, input.name.trim().slice(0, 120), input.unit ?? null, input.category_id ?? null],
    );
    await log(c, listId, userId, "item_added", { name: input.name });
    await c.query("update lists set updated_at = now() where id = $1", [listId]);
    return isoRows([rows[0]])[0] as Item;
  });
}

/** Case-insensitive lookup of an open item, so agent retries update instead of duplicating. */
export async function findOpenItem(userId: string, listId: string, name: string): Promise<Item | null> {
  return withUser(userId, async (c) => {
    const { rows } = await c.query(
      `select i.*, cat.name as category, st.name as store
         from items i
         left join categories cat on cat.id = i.category_id
         left join stores st on st.id = i.store_id
        where i.list_id = $1 and i.checked_at is null and lower(i.name) = lower($2)
        order by i.created_at
        limit 1`,
      [listId, name.trim().slice(0, 120)],
    );
    return rows[0] ? (isoRows([rows[0]])[0] as Item) : null;
  });
}

/** Accepts a list id or a list name — agents should not have to memorise uuids. */
export async function resolveList(userId: string, ref: string): Promise<ListSummary | null> {
  const wanted = ref.trim();
  if (!wanted) return null;
  const lists = await listMine(userId);
  return (
    lists.find((list) => list.id === wanted) ??
    lists.find((list) => list.name.toLowerCase() === wanted.toLowerCase()) ??
    lists.find((list) => list.name.toLowerCase().startsWith(wanted.toLowerCase())) ??
    null
  );
}

export async function updateItem(
  userId: string,
  itemId: string,
  patch: Partial<NewItem> & { checked?: boolean },
): Promise<Item | null> {
  return withUser(userId, async (c) => {
    const sets: string[] = [];
    const args: unknown[] = [];
    const push = (col: string, value: unknown) => {
      args.push(value);
      sets.push(`${col} = $${args.length}`);
    };
    if (patch.name !== undefined) push("name", patch.name.trim().slice(0, 120));
    if (patch.qty !== undefined) push("qty", patch.qty);
    if (patch.unit !== undefined) push("unit", patch.unit);
    if (patch.category_id !== undefined) push("category_id", patch.category_id);
    if (patch.store_id !== undefined) push("store_id", patch.store_id);
    if (patch.price_cents !== undefined) push("price_cents", patch.price_cents);
    if (patch.note !== undefined) push("note", patch.note);
    if (patch.checked === true) {
      push("checked_at", new Date());
      push("checked_by", userId);
    } else if (patch.checked === false) {
      push("checked_at", null);
      push("checked_by", null);
    }
    if (!sets.length) return null;
    args.push(itemId);
    const { rows } = await c.query(
      `update items set ${sets.join(", ")} where id = $${args.length} returning *`,
      args,
    );
    const item = rows[0] ? (isoRows([rows[0]])[0] as Item) : undefined;
    if (item) {
      const action = patch.checked === true ? "item_checked" : patch.checked === false ? "item_unchecked" : "item_edited";
      await log(c, item.list_id, userId, action, { name: item.name });
      await c.query("update lists set updated_at = now() where id = $1", [item.list_id]);
    }
    return item ?? null;
  });
}

export async function deleteItem(userId: string, itemId: string): Promise<NewItem | null> {
  return withUser(userId, async (c) => {
    const { rows } = await c.query("delete from items where id = $1 returning list_id, name, qty, unit, category_id, store_id, price_cents, note", [itemId]);
    const gone = rows[0];
    if (gone) await log(c, gone.list_id, userId, "item_deleted", { name: gone.name });
    return gone ?? null;
  });
}

export async function reorderItems(userId: string, listId: string, ids: string[]): Promise<void> {
  await withUser(userId, async (c) => {
    await c.query(
      `update items set position = u.ord from unnest($2::uuid[]) with ordinality as u(id, ord)
        where items.id = u.id and items.list_id = $1`,
      [listId, ids],
    );
  });
}

export async function addMember(userId: string, listId: string, email: string, role: Role): Promise<{ userId: string; name: string }> {
  const clean = email.trim().toLowerCase();
  const existing = await service((c) => c.query("select id, name from users where lower(email) = $1", [clean]));
  let member = existing.rows[0] as { id: string; name: string } | undefined;
  if (!member) {
    const created = await service((c) =>
      c.query("insert into users (email, name) values ($1, $2) returning id, name", [clean, clean.split("@")[0]]),
    );
    member = created.rows[0];
  }
  const memberId = member!.id;
  await withUser(userId, async (c) => {
    await c.query(
      `insert into list_members (list_id, user_id, role) values ($1, $2, $3)
       on conflict (list_id, user_id) do update set role = excluded.role`,
      [listId, memberId, role],
    );
    await log(c, listId, userId, "member_added", { email: clean, role });
  });
  return { userId: memberId, name: member!.name };
}

export async function setMemberRole(userId: string, listId: string, memberId: string, role: Role): Promise<void> {
  await withUser(userId, async (c) => {
    await c.query("update list_members set role = $3 where list_id = $1 and user_id = $2 and role <> 'owner'", [
      listId,
      memberId,
      role,
    ]);
    await log(c, listId, userId, "member_role", { memberId, role });
  });
}

export async function removeMember(userId: string, listId: string, memberId: string): Promise<void> {
  await withUser(userId, async (c) => {
    await c.query("delete from list_members where list_id = $1 and user_id = $2 and role <> 'owner'", [listId, memberId]);
    await log(c, listId, userId, "member_removed", { memberId });
  });
}

export async function transferOwnership(userId: string, listId: string, toUserId: string): Promise<void> {
  await withUser(userId, async (c) => {
    await c.query("update lists set owner_id = $2 where id = $1", [listId, toUserId]);
    await c.query("update list_members set role = 'owner' where list_id = $1 and user_id = $2", [listId, toUserId]);
    await c.query("update list_members set role = 'editor' where list_id = $1 and user_id = $2 and role = 'owner'", [
      listId,
      userId,
    ]);
    await log(c, listId, userId, "ownership_transferred", { toUserId });
  });
}

export async function suggestions(userId: string, query: string): Promise<Suggestion[]> {
  return withUser(userId, async (c) => {
    const like = `%${query.replace(/[%_]/g, "")}%`;
    const { rows } = await c.query(
      `select name, unit, category_id, times_used from item_history
        where user_id = $1 and name ilike $2
        order by times_used desc, last_used_at desc limit 8`,
      [userId, like],
    );
    return rows as Suggestion[];
  });
}

export async function meta(userId: string) {
  return withUser(userId, async (c) => {
    const categories = (await c.query("select id, name, sort, icon from categories order by sort")).rows;
    const stores = (await c.query("select id, name from stores order by name")).rows;
    return { categories, stores };
  });
}

export async function dueRecurring(userId: string) {
  return withUser(userId, async (c) => {
    const { rows } = await c.query(
      `select r.id, r.list_id, r.name, r.qty, r.unit, r.cadence_days, r.next_due_at, l.name as list_name
         from recurring_rules r join lists l on l.id = r.list_id
        where r.next_due_at <= current_date order by r.next_due_at limit 10`,
      [],
    );
    return rows;
  });
}

export async function historyFor(userId: string, limit = 60) {
  return withUser(userId, async (c) => {
    const { rows } = await c.query(
      `select name, times_used, last_used_at from item_history where user_id = $1 order by times_used desc limit $2`,
      [userId, limit],
    );
    return rows;
  });
}
