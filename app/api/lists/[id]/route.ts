import { guard, json } from "@/lib/api";
import { deleteList, getList, updateList } from "@/lib/queries";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const g = await guard();
  if ("response" in g) return g.response;
  const { id } = await params;
  const detail = await getList(g.user.id, id);
  if (!detail) return json({ error: "not found" }, { status: 404 });
  return json(detail);
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const g = await guard();
  if ("response" in g) return g.response;
  const { id } = await params;
  const body = await request.json().catch(() => null);
  if (!body) return json({ error: "bad body" }, { status: 400 });
  await updateList(g.user.id, id, {
    name: typeof body.name === "string" ? body.name : undefined,
    color: typeof body.color === "string" ? body.color : undefined,
    icon: typeof body.icon === "string" ? body.icon : undefined,
    budget_cents: body.budget_cents === null ? null : typeof body.budget_cents === "number" ? body.budget_cents : undefined,
  });
  return json({ ok: true });
}

export async function DELETE(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const g = await guard();
  if ("response" in g) return g.response;
  const { id } = await params;
  await deleteList(g.user.id, id);
  return json({ ok: true });
}
