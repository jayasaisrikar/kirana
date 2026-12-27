import { json } from "@/lib/api";
import { createSession, verifyPassword } from "@/lib/auth";
import { service } from "@/lib/db";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const email = String(body?.email ?? "").trim().toLowerCase();
  const password = String(body?.password ?? "");
  const { rows } = await service((c) => c.query("select id, password_hash from users where lower(email) = $1", [email]));
  const user = rows[0];
  if (!user || !verifyPassword(password, user.password_hash)) {
    return json({ error: "Email or password is wrong." }, { status: 401 });
  }
  await createSession(user.id);
  return json({ ok: true });
}
