import { randomUUID } from "node:crypto";
import { getUser } from "@/lib/auth";
import { isMember } from "@/lib/queries";
import { bus, ensureListener, joinPresence, leavePresence, touchPresence, whoIsHere } from "@/lib/realtime";

export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getUser();
  if (!user) return new Response("unauthorized", { status: 401 });
  const { id: listId } = await params;
  if (!(await isMember(user.id, listId))) return new Response("forbidden", { status: 403 });
  await ensureListener();

  const clientId = randomUUID();
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    start(controller) {
      const send = (event: string, data: unknown) => {
        try {
          controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
        } catch {
          /* client went away */
        }
      };

      joinPresence(listId, { clientId, userId: user.id, name: user.name || user.email, at: Date.now() });
      send("hello", { you: user.id, here: whoIsHere(listId) });

      const onChange = (event: { listId: string; table: string; op: string; actor: string | null }) => {
        if (event.listId !== listId) return;
        send("change", event);
      };
      bus.on("event", onChange);

      const tick = setInterval(() => {
        touchPresence(listId, clientId);
        send("presence", { here: whoIsHere(listId) });
      }, 20_000);

      const close = () => {
        clearInterval(tick);
        bus.off("event", onChange);
        leavePresence(listId, clientId);
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      };
      request.signal.addEventListener("abort", close);
    },
  });

  return new Response(stream, {
    headers: {
      "content-type": "text/event-stream; charset=utf-8",
      "cache-control": "no-cache, no-transform",
      connection: "keep-alive",
      "x-accel-buffering": "no",
    },
  });
}
