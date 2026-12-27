export type Role = "owner" | "editor" | "viewer";

export type ListSummary = {
  id: string;
  name: string;
  color: string;
  icon: string;
  cover_url: string | null;
  budget_cents: number | null;
  currency: string;
  role: Role;
  owner_id: string;
  owner_name: string;
  open_count: number;
  total_count: number;
  spent_cents: number;
  members: { userId: string; name: string; role: Role }[];
  updated_at: string;
};

export type Item = {
  id: string;
  list_id: string;
  name: string;
  qty: string | null;
  unit: string | null;
  category_id: number | null;
  category: string | null;
  store_id: number | null;
  store: string | null;
  price_cents: number | null;
  note: string | null;
  checked_at: string | null;
  checked_by: string | null;
  checked_by_name: string | null;
  created_by: string | null;
  created_by_name: string | null;
  position: number;
  created_at: string;
  updated_at: string;
};

export type Activity = {
  id: number;
  action: string;
  detail: Record<string, unknown>;
  actor_name: string | null;
  created_at: string;
};

export type ListDetail = {
  list: {
    id: string;
    name: string;
    color: string;
    icon: string;
    cover_url: string | null;
    budget_cents: number | null;
    currency: string;
    owner_id: string;
    role: Role;
  };
  items: Item[];
  members: { userId: string; name: string; email: string; role: Role }[];
  activity: Activity[];
};

export type Suggestion = { name: string; unit: string | null; category_id: number | null; times_used: number };

export const UNITS = ["kg", "g", "L", "ml", "pcs", "pack", "dozen", "bottle", "loaf"] as const;

export const CATEGORY_COLOR: Record<string, string> = {
  Produce: "#4F7942",
  Dairy: "#3E6B8A",
  Pantry: "#8A6A3E",
  Frozen: "#4C6A8A",
  Household: "#7A5C8A",
  "Personal Care": "#9A5A6A",
  Other: "#6B6355",
};
