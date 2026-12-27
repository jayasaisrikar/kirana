import { json } from "@/lib/api";

export const dynamic = "force-dynamic";

/** Self-describing index so an agent can discover the surface from one GET. */
export async function GET(request: Request) {
  const origin = new URL(request.url).origin;
  const example = {
    "POST /api/v1/items": {
      list: "Groceries",
      name: "Milk",
      qty: 1,
      unit: "L",
      price_cents: 6500,
      note: "Amul",
      category: "Dairy",
    },
  };

  return json({
    name: "Kirana agent API",
    version: "1",
    docs: `${origin}/llms.txt`,
    auth: {
      header: "Authorization: Bearer <token>",
      where: "Settings → Agent access mints a krn_ token for your account",
      note: "A token acts as the user who minted it and sees only their lists.",
    },
    conventions: [
      "Lists can be addressed by id or by name anywhere a list is accepted (case-insensitive).",
      "POST /api/v1/items upserts: an open item with the same name is updated, not duplicated, so retries are safe.",
      "All money is integer cents (₹1 = 100). Timestamps are ISO-8601 UTC.",
      "Items accept `category` and `store` as names; unknown names are ignored.",
      "Errors are {\"error\": \"…\"} with the matching HTTP status.",
    ],
    endpoints: [
      { method: "GET", path: "/api/v1/lists", description: "Every list you can see, with open/total counts and spend." },
      { method: "GET", path: "/api/v1/items?list=<id|name>&checked=false", description: "Items in a list. checked=false shows only what is still to buy." },
      { method: "POST", path: "/api/v1/items", description: "Add one item, or {\"items\":[…]} for up to 60. Upserts by name." },
      { method: "PATCH", path: "/api/v1/items/{itemId}", description: "Check off, rename, change quantity/price/note." },
      { method: "DELETE", path: "/api/v1/items/{itemId}", description: "Remove an item; returns it so the caller can undo." },
      { method: "GET", path: "/api/v1/search?q=<text>", description: "Search items across every list you can see." },
      { method: "GET", path: "/api/v1/suggestions?q=<prefix>", description: "What you usually buy, for autocompleting." },
      { method: "GET|POST|DELETE", path: "/api/v1/tokens", description: "Mint and revoke tokens. Session cookie only — a token cannot mint tokens." },
    ],
    example,
  });
}
