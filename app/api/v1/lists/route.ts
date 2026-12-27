import { json } from "@/lib/api";
import { apiCaller } from "@/lib/api-auth";
import { listMine } from "@/lib/queries";

export const dynamic = "force-dynamic";

/** Every list the caller can see, ids first but names usable everywhere. */
export async function GET(request: Request) {
  const auth = await apiCaller(request);
  if ("response" in auth) return auth.response;

  const lists = await listMine(auth.caller.user.id);
  return json({
    lists: lists.map((list) => ({
      id: list.id,
      name: list.name,
      role: list.role,
      open_count: list.open_count,
      total_count: list.total_count,
      spent_cents: list.spent_cents,
      budget_cents: list.budget_cents,
      currency: list.currency,
      members: list.members.map((member) => member.name),
    })),
  });
}
