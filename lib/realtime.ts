import pg from "pg";
import { EventEmitter } from "node:events";

export type ListEvent = { listId: string; table: string; op: string; actor: string | null; at: number };
export type Presence = { clientId: string; userId: string; name: string; at: number };

const g = globalThis as unknown as {
  __kiranaBus?: EventEmitter;
  __kiranaListening?: boolean;
  __kiranaPresence?: Map<string, Map<string, Presence>>;
};

export const bus: EventEmitter =
  g.__kiranaBus ?? (g.__kiranaBus = new EventEmitter().setMaxListeners(200));

const presence = (g.__kiranaPresence ??= new Map<string, Map<string, Presence>>());

/** One Postgres LISTEN connection per process, fanning NOTIFY into the in-process bus. */
export async function ensureListener(): Promise<void> {
  if (g.__kiranaListening) return;
  g.__kiranaListening = true;
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
  client.on("notification", (message) => {
    try {
      const payload = JSON.parse(message.payload ?? "{}");
      if (!payload.list_id) return;
      bus.emit("event", {
        listId: payload.list_id,
        table: payload.table,
        op: payload.op,
        actor: payload.actor ?? null,
        at: Date.now(),
      } satisfies ListEvent);
    } catch {
      /* malformed payload — ignore */
    }
  });
  client.on("error", () => {
    g.__kiranaListening = false;
  });
  client.on("end", () => {
    g.__kiranaListening = false;
  });
  await client.connect();
  await client.query("listen list_events");
}

export function joinPresence(listId: string, p: Presence): void {
  let room = presence.get(listId);
  if (!room) presence.set(listId, (room = new Map()));
  room.set(p.clientId, p);
}

export function leavePresence(listId: string, clientId: string): void {
  presence.get(listId)?.delete(clientId);
}

export function whoIsHere(listId: string): Presence[] {
  const room = presence.get(listId);
  if (!room) return [];
  const cutoff = Date.now() - 45_000;
  for (const [id, p] of room) if (p.at < cutoff) room.delete(id);
  const seen = new Map<string, Presence>();
  for (const p of room.values()) {
    const prev = seen.get(p.userId);
    if (!prev || prev.at < p.at) seen.set(p.userId, p);
  }
  return [...seen.values()];
}

export function touchPresence(listId: string, clientId: string): boolean {
  const p = presence.get(listId)?.get(clientId);
  if (!p) return false;
  p.at = Date.now();
  return true;
}
