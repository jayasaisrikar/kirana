import { guard, json } from "@/lib/api";
import { addMember, removeMember, setMemberRole, transferOwnership } from "@/lib/queries";
import type { Role } from "@/lib/types";

const ROLES = new Set(["editor", "viewer"]);

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const g = await guard();
  if ("response" in g) return g.response;
  const { id } = await params;
  const body = await request.json().catch(() => null);

  if (body?.action === "transfer") {
    const to = String(body.userId ?? "");
    if (!to) return json({ error: "Pick who gets the list." }, { status: 400 });
    await transferOwnership(g.user.id, id, to);
    return json({ ok: true });
  }

  const email = String(body?.email ?? "").trim().toLowerCase();
  const role = (ROLES.has(body?.role) ? body.role : "editor") as Role;
  if (!email.includes("@")) return json({ error: "That email does not look right." }, { status: 400 });
  const member = await addMember(g.user.id, id, email, role);
  return json({ member }, { status: 201 });
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const g = await guard();
  if ("response" in g) return g.response;
  const { id } = await params;
  const body = await request.json().catch(() => null);
  const memberId = String(body?.memberId ?? "");
  const role = (ROLES.has(body?.role) ? body.role : "editor") as Role;
  if (!memberId) return json({ error: "missing member" }, { status: 400 });
  await setMemberRole(g.user.id, id, memberId, role);
  return json({ ok: true });
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const g = await guard();
  if ("response" in g) return g.response;
  const { id } = await params;
  const body = await request.json().catch(() => null);
  const memberId = String(body?.memberId ?? new URL(request.url).searchParams.get("memberId") ?? "");
  if (!memberId) return json({ error: "missing member" }, { status: 400 });
  await removeMember(g.user.id, id, memberId);
  return json({ ok: true });
}
