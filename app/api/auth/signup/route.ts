import { json } from "@/lib/api";
import { createSession, hashPassword } from "@/lib/auth";
import { service } from "@/lib/db";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const email = String(body?.email ?? "").trim().toLowerCase();
  const name = String(body?.name ?? "").trim().slice(0, 60);
  const password = String(body?.password ?? "");

  if (!EMAIL.test(email)) return json({ error: "That email does not look right." }, { status: 400 });
  if (password.length < 8) return json({ error: "Use at least 8 characters for the password." }, { status: 400 });

  const existing = await service((c) => c.query("select id from users where lower(email) = $1", [email]));
  if (existing.rows.length) {
    const updated = await service((c) =>
      c.query("update users set password_hash = $2, name = coalesce(nullif($3, ''), name) where id = $1 returning id", [
        existing.rows[0].id,
        hashPassword(password),
        name,
      ]),
    );
    await createSession(updated.rows[0].id);
    return json({ ok: true });
  }

  const { rows } = await service((c) =>
    c.query("insert into users (email, name, password_hash) values ($1, $2, $3) returning id", [
      email,
      name || email.split("@")[0],
      hashPassword(password),
    ]),
  );
  await createSession(rows[0].id);
  return json({ ok: true });
}
