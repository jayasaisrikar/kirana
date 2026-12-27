import { json } from "@/lib/api";
import { createMagicLink } from "@/lib/auth";
import { service } from "@/lib/db";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const email = String(body?.email ?? "").trim().toLowerCase();
  if (!EMAIL.test(email)) return json({ error: "That email does not look right." }, { status: 400 });

  let { rows } = await service((c) => c.query("select id from users where lower(email) = $1", [email]));
  if (!rows.length) {
    rows = (
      await service((c) => c.query("insert into users (email, name) values ($1, $2) returning id", [email, email.split("@")[0]]))
    ).rows;
  }
  const token = await createMagicLink(rows[0].id);
  const origin = new URL(request.url).origin;
  // No mail transport configured: hand the link back so the household can open it directly.
  return json({ link: `${origin}/api/auth/magic/${token}`, delivered: false });
}
