import { guard, json } from "@/lib/api";
import { addItem, reorderItems } from "@/lib/queries";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const g = await guard();
  if ("response" in g) return g.response;
  const { id } = await params;
  const body = await request.json().catch(() => null);
  const name = String(body?.name ?? "").trim();
  if (!name) return json({ error: "Say what to buy." }, { status: 400 });

  if (Array.isArray(body?.order)) {
    await reorderItems(g.user.id, id, body.order.map(String));
    return json({ ok: true });
  }

  const item = await addItem(g.user.id, id, {
    name,
    qty: body?.qty === null || body?.qty === undefined || body?.qty === "" ? null : Number(body.qty),
    unit: body?.unit || null,
    category_id: body?.category_id ? Number(body.category_id) : null,
    store_id: body?.store_id ? Number(body.store_id) : null,
    price_cents: body?.price_cents ? Number(body.price_cents) : null,
    note: body?.note || null,
  });
  return json({ item }, { status: 201 });
}
