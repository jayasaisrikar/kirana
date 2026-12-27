import { guard, json } from "@/lib/api";
import { withUser } from "@/lib/db";

export async function GET(request: Request) {
  const g = await guard();
  if ("response" in g) return g.response;
  const url = new URL(request.url);
  const q = (url.searchParams.get("q") ?? "").trim();
  const store = url.searchParams.get("store");
  const rows = await withUser(g.user.id, async (c) => {
    const { rows } = await c.query(
      `select i.id, i.name, i.qty, i.unit, i.price_cents, i.checked_at, i.list_id,
              l.name as list_name, l.color as list_color, cat.name as category, st.name as store
         from items i
         join lists l on l.id = i.list_id
         left join categories cat on cat.id = i.category_id
         left join stores st on st.id = i.store_id
        where ($1 = '' or i.name ilike '%' || $1 || '%')
          and ($2 = '' or st.name = $2)
        order by i.checked_at nulls first, i.updated_at desc
        limit 60`,
      [q, store ?? ""],
    );
    return rows;
  });
  return json({ results: rows });
}
