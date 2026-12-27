import { guard, json } from "@/lib/api";
import { revokeToken } from "@/lib/tokens";

export const dynamic = "force-dynamic";

export async function DELETE(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const g = await guard();
  if ("response" in g) return g.response;
  const { id } = await params;

  const revoked = await revokeToken(g.user.id, id);
  if (!revoked) return json({ error: "token not found" }, { status: 404 });
  return json({ revoked: true, id });
}
