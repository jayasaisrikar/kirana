import { json } from "@/lib/api";
import { apiCaller } from "@/lib/api-auth";
import { withUser } from "@/lib/db";

export const dynamic = "force-dynamic";

type Row = {
  id: string;
  name: string;
  list_id: string;
  list_name: string;
  qty: string | null;
  unit: string | null;
  price_cents: number | null;
  checked_at: string | null;
  category: string | null;
  store: string | null;
};

export async function GET(request: Request) {
  const auth = await apiCaller(request);
  if ("response" in auth) return auth.response;

  const url = new URL(request.url);
  const query = (url.searchParams.get("q") ?? "").trim();
  const listRef = (url.searchParams.get("list") ?? "").trim();
  const limit = Math.min(60, Math.max(1, Number(url.searchParams.get("limit") ?? 30)));

  const rows = await withUser(auth.caller.user.id, async (c) => {
    const args: unknown[] = [];
    const where: string[] = [];
    if (query) {
      args.push(`%${query.replace(/[%_]/g, "")}%`);
      where.push(`i.name ilike $${args.length}`);
    }
    if (listRef) {
      args.push(listRef);
      where.push(`(l.id::text = $${args.length} or lower(l.name) = lower($${args.length}))`);
    }
    args.push(limit);

    const { rows: found } = await c.query(
      `select i.id, i.name, i.list_id, l.name as list_name, i.qty, i.unit, i.price_cents,
              i.checked_at, cat.name as category, st.name as store
         from items i
         join lists l on l.id = i.list_id
         left join categories cat on cat.id = i.category_id
         left join stores st on st.id = i.store_id
        ${where.length ? `where ${where.join(" and ")}` : ""}
        order by i.checked_at nulls first, i.updated_at desc
        limit $${args.length}`,
      args,
    );
    return found as Row[];
  });

  return json({ results: rows.map((row) => ({ ...row, list: row.list_name })) });
}
