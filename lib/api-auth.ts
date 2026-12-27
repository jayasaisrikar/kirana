import { NextResponse } from "next/server";
import { getUser, type SessionUser } from "./auth";
import { verifyToken } from "./tokens";

export type ApiCaller = { user: SessionUser; via: "token" | "session"; tokenId: string | null };

/** Accepts `Authorization: Bearer krn_…` (agents) or the browser session cookie. */
export async function apiCaller(request: Request): Promise<{ caller: ApiCaller } | { response: NextResponse }> {
  const header = request.headers.get("authorization") ?? "";
  const bearer = header.toLowerCase().startsWith("bearer ") ? header.slice(7).trim() : "";

  if (bearer) {
    const found = await verifyToken(bearer);
    if (!found) {
      return { response: NextResponse.json({ error: "invalid or revoked token" }, { status: 401 }) };
    }
    return { caller: { user: found.user, via: "token", tokenId: found.tokenId } };
  }

  const user = await getUser();
  if (!user) {
    return {
      response: NextResponse.json(
        { error: "unauthorized — send Authorization: Bearer <token>", hint: "Settings → Agent access mints one" },
        { status: 401 },
      ),
    };
  }
  return { caller: { user, via: "session", tokenId: null } };
}
