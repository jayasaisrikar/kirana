import { guard, json } from "@/lib/api";
import { deleteItem, updateItem } from "@/lib/queries";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const g = await guard();
  if ("response" in g) return g.response;
  const { id } = await params;
  const body = await request.json().catch(() => null);
  const patch: Record<string, unknown> = {};
  if (typeof body?.checked === "boolean") patch.checked = body.checked;
  if (typeof body?.name === "string") patch.name = body.name;
  if (body?.qty !== undefined) patch.qty = body.qty === null || body.qty === "" ? null : Number(body.qty);
  if (body?.unit !== undefined) patch.unit = body.unit;
  if (body?.category_id !== undefined) patch.category_id = body.category_id ? Number(body.category_id) : null;
  if (body?.store_id !== undefined) patch.store_id = body.store_id ? Number(body.store_id) : null;
  if (body?.price_cents !== undefined) patch.price_cents = body.price_cents === null ? null : Number(body.price_cents);
  if (body?.note !== undefined) patch.note = body.note;

  const item = await updateItem(g.user.id, id, patch as Parameters<typeof updateItem>[2]);
  if (!item) return json({ error: "not found or nothing to change" }, { status: 404 });
  return json({ item });
}

export async function DELETE(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const g = await guard();
  if ("response" in g) return g.response;
  const { id } = await params;
  const gone = await deleteItem(g.user.id, id);
  if (!gone) return json({ error: "not found" }, { status: 404 });
  return json({ gone });
}
