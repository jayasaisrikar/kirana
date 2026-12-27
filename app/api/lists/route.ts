import { guard, json } from "@/lib/api";
import { addItem, createList, listMine } from "@/lib/queries";

export async function GET() {
  const g = await guard();
  if ("response" in g) return g.response;
  return json({ lists: await listMine(g.user.id) });
}

export async function POST(request: Request) {
  const g = await guard();
  if ("response" in g) return g.response;
  const body = await request.json().catch(() => null);
  const name = String(body?.name ?? "").trim();
  if (!name) return json({ error: "Give the list a name." }, { status: 400 });
  const id = await createList(g.user.id, {
    name,
    color: typeof body?.color === "string" ? body.color : undefined,
    icon: typeof body?.icon === "string" ? body.icon : undefined,
    budget_cents: typeof body?.budget_cents === "number" ? body.budget_cents : null,
  });

  if (body?.seed) {
    const starters: [string, number, string, number][] = [
      ["Milk", 1, "L", 2],
      ["Atta", 5, "kg", 3],
      ["Toor dal", 1, "kg", 3],
      ["Tomatoes", 1, "kg", 1],
      ["Curd", 500, "g", 2],
      ["Dish soap", 1, "pcs", 5],
    ];
    for (const [itemName, qty, unit, category_id] of starters) {
      await addItem(g.user.id, id, { name: itemName, qty, unit, category_id });
    }
  }
  return json({ id }, { status: 201 });
}
