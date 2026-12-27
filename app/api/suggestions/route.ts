import { guard, json } from "@/lib/api";
import { meta, suggestions } from "@/lib/queries";

export async function GET(request: Request) {
  const g = await guard();
  if ("response" in g) return g.response;
  const q = new URL(request.url).searchParams.get("q") ?? "";
  if (new URL(request.url).searchParams.get("meta") === "1") return json(await meta(g.user.id));
  return json({ suggestions: await suggestions(g.user.id, q) });
}
