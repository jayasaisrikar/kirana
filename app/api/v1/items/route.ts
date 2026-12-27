import { json } from "@/lib/api";
import { apiCaller } from "@/lib/api-auth";
import { addItem, findOpenItem, getList, meta, resolveList, updateItem, type NewItem } from "@/lib/queries";

export const dynamic = "force-dynamic";

type ItemInput = {
  name?: unknown;
  qty?: unknown;
  unit?: unknown;
  price_cents?: unknown;
  note?: unknown;
  category?: unknown;
  store?: unknown;
  checked?: unknown;
};

const numberOrNull = (value: unknown): number | null => {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

async function nameIndex(userId: string) {
  const { categories, stores } = await meta(userId);
  const idOf = (rows: { id: number; name: string }[], value: unknown) => {
    if (typeof value !== "string" || !value.trim()) return null;
    const wanted = value.trim().toLowerCase();
    return rows.find((row) => row.name.toLowerCase() === wanted)?.id ?? null;
  };
  return {
    categoryId: (value: unknown) => idOf(categories as { id: number; name: string }[], value),
    storeId: (value: unknown) => idOf(stores as { id: number; name: string }[], value),
  };
}

/** Adds items. Matching open items (same name, ignoring case) are updated rather than duplicated, so retries are safe. */
export async function POST(request: Request) {
  const auth = await apiCaller(request);
  if ("response" in auth) return auth.response;
  const userId = auth.caller.user.id;

  const body = await request.json().catch(() => null);
  const listRef = typeof body?.list === "string" ? body.list : typeof body?.list_id === "string" ? body.list_id : "";
  const list = await resolveList(userId, listRef);
  if (!list) {
    return json(
      { error: "list not found — pass {\"list\": \"<id or name>\"}", hint: "GET /api/v1/lists shows your lists" },
      { status: 404 },
    );
  }
  if (list.role === "viewer") return json({ error: "you only have view access to this list" }, { status: 403 });

  const incoming: ItemInput[] = Array.isArray(body?.items) ? body.items : body?.name ? [body] : [];
  if (incoming.length === 0) {
    return json(
      { error: "nothing to add — send {\"list\": \"Groceries\", \"name\": \"Milk\"} or {\"list\": \"Groceries\", \"items\": [...]}" },
      { status: 400 },
    );
  }
  if (incoming.length > 60) return json({ error: "at most 60 items per call" }, { status: 400 });

  const lookup = await nameIndex(userId);
  const results: Record<string, unknown>[] = [];

  for (const input of incoming) {
    const name = String(input.name ?? "").trim();
    if (!name) {
      results.push({ name: "", created: false, error: "name is required" });
      continue;
    }

    const patch: NewItem & { checked?: boolean } = { name };
    if (input.qty !== undefined) patch.qty = numberOrNull(input.qty);
    if (input.unit !== undefined) patch.unit = typeof input.unit === "string" ? input.unit : null;
    if (input.price_cents !== undefined) patch.price_cents = numberOrNull(input.price_cents);
    if (input.note !== undefined) patch.note = typeof input.note === "string" ? input.note : null;
    const categoryId = lookup.categoryId(input.category);
    const storeId = lookup.storeId(input.store);
    if (categoryId !== null) patch.category_id = categoryId;
    if (storeId !== null) patch.store_id = storeId;

    const existing = await findOpenItem(userId, list.id, name);
    if (existing) {
      const { name: _ignored, ...rest } = patch;
      const updated = await updateItem(userId, existing.id, {
        ...rest,
        ...(input.checked !== undefined ? { checked: Boolean(input.checked) } : {}),
      });
      results.push({ ...(updated ?? existing), created: false });
      continue;
    }

    const created = await addItem(userId, list.id, patch);
    if (input.checked !== undefined) await updateItem(userId, created.id, { checked: Boolean(input.checked) });
    results.push({ ...created, created: true });
  }

  const createdCount = results.filter((row) => row.created).length;
  return json(
    {
      list: { id: list.id, name: list.name },
      created: createdCount,
      updated: results.length - createdCount,
      items: results,
    },
    { status: createdCount > 0 ? 201 : 200 },
  );
}

/** Reads a list by id or name. `?checked=false` returns only what is still to buy. */
export async function GET(request: Request) {
  const auth = await apiCaller(request);
  if ("response" in auth) return auth.response;
  const userId = auth.caller.user.id;

  const url = new URL(request.url);
  const list = await resolveList(userId, url.searchParams.get("list") ?? "");
  if (!list) return json({ error: "list not found — pass ?list=<id or name>" }, { status: 404 });

  const detail = await getList(userId, list.id);
  if (!detail) return json({ error: "list not found" }, { status: 404 });

  const checked = url.searchParams.get("checked");
  const items = detail.items.filter((item) =>
    checked === "true" ? item.checked_at !== null : checked === "false" ? item.checked_at === null : true,
  );

  return json({
    list: {
      id: detail.list.id,
      name: detail.list.name,
      budget_cents: detail.list.budget_cents,
      currency: detail.list.currency,
      role: detail.list.role,
    },
    counts: { open: items.filter((i) => !i.checked_at).length, total: items.length },
    items,
  });
}
