import { json } from "@/lib/api";
import { apiCaller } from "@/lib/api-auth";
import { deleteItem, updateItem, getList } from "@/lib/queries";

export const dynamic = "force-dynamic";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await apiCaller(request);
  if ("response" in auth) return auth.response;
  const { id } = await params;

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return json({ error: "send a JSON body" }, { status: 400 });

  const patch: Record<string, unknown> = {};
  if (typeof body.checked === "boolean") patch.checked = body.checked;
  if (typeof body.name === "string" && body.name.trim()) patch.name = body.name.trim();
  if (body.qty !== undefined) patch.qty = body.qty === null || body.qty === "" ? null : Number(body.qty);
  if (body.unit !== undefined) patch.unit = typeof body.unit === "string" ? body.unit : null;
  if (body.price_cents !== undefined) patch.price_cents = body.price_cents === null ? null : Number(body.price_cents);
  if (body.note !== undefined) patch.note = typeof body.note === "string" ? body.note : null;
  if (body.category_id !== undefined) patch.category_id = body.category_id ? Number(body.category_id) : null;
  if (body.store_id !== undefined) patch.store_id = body.store_id ? Number(body.store_id) : null;

  if (Object.keys(patch).length === 0) return json({ error: "no fields to change" }, { status: 400 });

  const item = await updateItem(auth.caller.user.id, id, patch as Parameters<typeof updateItem>[2]);
  if (!item) return json({ error: "item not found, or you cannot edit this list" }, { status: 404 });
  return json({ item });
}

/** Returns the item as it was before deleting, so a caller can undo by re-posting it. */
export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await apiCaller(request);
  if ("response" in auth) return auth.response;
  const { id } = await params;

  const gone = await deleteItem(auth.caller.user.id, id);
  if (!gone) return json({ error: "item not found, or you cannot edit this list" }, { status: 404 });
  return json({ deleted: true, item: gone });
}

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await apiCaller(request);
  if ("response" in auth) return auth.response;
  const { id } = await params;

  const ownList = await getList(auth.caller.user.id, id);
  if (ownList) {
    return json({ list: ownList.list, items: ownList.items, members: ownList.members });
  }
  return json({ error: "not found — GET /api/v1/items/{id} expects a list id" }, { status: 404 });
}
