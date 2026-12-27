import { NextResponse } from "next/server";
import { getUser, type SessionUser } from "./auth";

export const json = <T,>(data: T, init?: ResponseInit) => NextResponse.json(data, init);

export async function guard(): Promise<{ user: SessionUser } | { response: NextResponse }> {
  const user = await getUser();
  if (!user) return { response: json({ error: "unauthorized" }, { status: 401 }) };
  return { user };
}

export function money(cents: number | null | undefined, currency = "INR") {
  const value = (cents ?? 0) / 100;
  return new Intl.NumberFormat("en-IN", { style: "currency", currency, maximumFractionDigits: value % 1 ? 2 : 0 }).format(value);
}

export function timeAgo(iso: string) {
  const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.round(hours / 24)}d ago`;
}
