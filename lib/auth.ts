import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { service } from "./db";

export type SessionUser = { id: string; email: string; name: string };

const COOKIE = "kirana_sid";
const SESSION_DAYS = 30;

export function hashPassword(password: string): string {
  const salt = randomBytes(16);
  const key = scryptSync(password, salt, 32);
  return `scrypt$${salt.toString("hex")}$${key.toString("hex")}`;
}

export function verifyPassword(password: string, stored: string | null): boolean {
  if (!stored) return false;
  const [scheme, saltHex, keyHex] = stored.split("$");
  if (scheme !== "scrypt" || !saltHex || !keyHex) return false;
  const key = scryptSync(password, Buffer.from(saltHex, "hex"), 32);
  const expected = Buffer.from(keyHex, "hex");
  return key.length === expected.length && timingSafeEqual(key, expected);
}

const sha = (value: string) => createHash("sha256").update(value).digest("hex");

export async function createSession(userId: string): Promise<void> {
  const token = randomBytes(32).toString("base64url");
  const expires = new Date(Date.now() + SESSION_DAYS * 86400_000);
  await service((c) =>
    c.query("insert into sessions (token_hash, user_id, expires_at) values ($1, $2, $3)", [sha(token), userId, expires]),
  );
  const jar = await cookies();
  jar.set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires,
  });
}

export async function destroySession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await service((c) => c.query("delete from sessions where token_hash = $1", [sha(token)]));
  jar.delete(COOKIE);
}

export async function getUser(): Promise<SessionUser | null> {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (!token) return null;
  const { rows } = await service((c) =>
    c.query(
      `select u.id, u.email, u.name from sessions s join users u on u.id = s.user_id
       where s.token_hash = $1 and s.expires_at > now()`,
      [sha(token)],
    ),
  );
  return (rows[0] as SessionUser | undefined) ?? null;
}

export async function requireUser(): Promise<SessionUser> {
  const user = await getUser();
  if (!user) redirect("/auth");
  return user;
}

export async function createMagicLink(userId: string): Promise<string> {
  const token = randomBytes(24).toString("base64url");
  await service((c) =>
    c.query("insert into magic_links (token_hash, user_id, expires_at) values ($1, $2, now() + interval '20 minutes')", [
      sha(token),
      userId,
    ]),
  );
  return token;
}

export async function consumeMagicLink(token: string): Promise<string | null> {
  const { rows } = await service((c) =>
    c.query(
      `update magic_links set used_at = now()
       where token_hash = $1 and used_at is null and expires_at > now()
       returning user_id`,
      [sha(token)],
    ),
  );
  return (rows[0]?.user_id as string | undefined) ?? null;
}
