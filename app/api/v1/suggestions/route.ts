import { json } from "@/lib/api";
import { apiCaller } from "@/lib/api-auth";
import { suggestions } from "@/lib/queries";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await apiCaller(request);
  if ("response" in auth) return auth.response;

  const query = new URL(request.url).searchParams.get("q") ?? "";
  if (!query.trim()) return json({ suggestions: [] });
  return json({ suggestions: await suggestions(auth.caller.user.id, query.trim()) });
}
