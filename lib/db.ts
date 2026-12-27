import { Pool, type PoolClient } from "pg";

const g = globalThis as unknown as { __kiranaPool?: Pool };

export const pool: Pool =
  g.__kiranaPool ??
  (g.__kiranaPool = new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 8,
    idleTimeoutMillis: 20_000,
  }));

/** Runs fn inside a transaction with app.user_id set, so RLS policies apply. */
export async function withUser<T>(userId: string, fn: (c: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("begin");
    await client.query("select set_config('app.user_id', $1, true)", [userId]);
    const out = await fn(client);
    await client.query("commit");
    return out;
  } catch (error) {
    await client.query("rollback").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

/** Runs fn in a transaction flagged as the service context (auth only: sessions, magic links, signup, invite lookup). */
export async function service<T>(fn: (c: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("begin");
    await client.query("select set_config('app.service', 'on', true)");
    const out = await fn(client);
    await client.query("commit");
    return out;
  } catch (error) {
    await client.query("rollback").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}
