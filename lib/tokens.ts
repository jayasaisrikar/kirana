import { createHash, randomBytes } from "node:crypto";
import type { SessionUser } from "./auth";
import { service, withUser } from "./db";

const sha = (value: string) => createHash("sha256").update(value).digest("hex");
const iso = (value: unknown) => (value instanceof Date ? value.toISOString() : (value as string | null));

export type ApiToken = {
  id: string;
  name: string;
  prefix: string;
  created_at: string;
  last_used_at: string | null;
  revoked: boolean;
};

type TokenRow = {
  id: string;
  name: string;
  token_prefix: string;
  created_at: Date | string;
  last_used_at: Date | string | null;
  revoked_at: Date | string | null;
};

const shape = (row: TokenRow): ApiToken => ({
  id: row.id,
  name: row.name,
  prefix: row.token_prefix,
  created_at: iso(row.created_at) as string,
  last_used_at: iso(row.last_used_at),
  revoked: row.revoked_at !== null,
});

/** Mints a token for the signed-in user. The raw value is shown once and never stored. */
export async function mintToken(userId: string, name: string): Promise<{ token: string; record: ApiToken }> {
  const raw = `krn_${randomBytes(24).toString("base64url")}`;
  const { rows } = await withUser(userId, (c) =>
    c.query(
      `insert into api_tokens (user_id, name, token_prefix, token_hash)
       values ($1, $2, $3, $4)
       returning id, name, token_prefix, created_at, last_used_at, revoked_at`,
      [userId, name.trim().slice(0, 60) || "agent", raw.slice(0, 12), sha(raw)],
    ),
  );
  return { token: raw, record: shape(rows[0] as TokenRow) };
}

export async function listTokens(userId: string): Promise<ApiToken[]> {
  const { rows } = await withUser(userId, (c) =>
    c.query(
      `select id, name, token_prefix, created_at, last_used_at, revoked_at
         from api_tokens where user_id = $1 order by created_at desc`,
      [userId],
    ),
  );
  return (rows as TokenRow[]).map(shape);
}

export async function revokeToken(userId: string, tokenId: string): Promise<boolean> {
  const { rows } = await withUser(userId, (c) =>
    c.query("update api_tokens set revoked_at = now() where id = $1 and revoked_at is null returning id", [tokenId]),
  );
  return rows.length > 0;
}

/** Resolves a raw bearer token to its owner. Returns null when unknown or revoked. */
export async function verifyToken(raw: string): Promise<{ user: SessionUser; tokenId: string } | null> {
  if (!raw.startsWith("krn_")) return null;
  const { rows } = await service((c) =>
    c.query(
      `select t.id as token_id, t.last_used_at, u.id, u.email, u.name
         from api_tokens t join users u on u.id = t.user_id
        where t.token_hash = $1 and t.revoked_at is null`,
      [sha(raw)],
    ),
  );
  const row = rows[0] as
    | { token_id: string; last_used_at: Date | string | null; id: string; email: string; name: string }
    | undefined;
  if (!row) return null;

  const lastUsed = row.last_used_at ? new Date(row.last_used_at).getTime() : 0;
  if (Date.now() - lastUsed > 60_000) {
    await service((c) => c.query("update api_tokens set last_used_at = now() where id = $1", [row.token_id]));
  }
  return { user: { id: row.id, email: row.email, name: row.name }, tokenId: row.token_id };
}
