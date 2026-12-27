import { guard, json } from "@/lib/api";
import { listTokens, mintToken } from "@/lib/tokens";

export const dynamic = "force-dynamic";

/** Session-only: a bearer token must not be able to mint more tokens. */
export async function GET() {
  const g = await guard();
  if ("response" in g) return g.response;
  return json({ tokens: await listTokens(g.user.id) });
}

export async function POST(request: Request) {
  const g = await guard();
  if ("response" in g) return g.response;

  const body = await request.json().catch(() => null);
  const name = typeof body?.name === "string" ? body.name : "";

  const { token, record } = await mintToken(g.user.id, name);
  return json({ token, token_: record, note: "This is the only time the token is shown." }, { status: 201 });
}
