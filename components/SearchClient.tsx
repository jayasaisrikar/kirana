"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type Row = {
  id: string;
  name: string;
  qty: string | null;
  unit: string | null;
  price_cents: number | null;
  checked_at: string | null;
  list_id: string;
  list_name: string;
  category: string | null;
  store: string | null;
};

export function SearchClient() {
  const [query, setQuery] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const handle = setTimeout(async () => {
      setLoading(true);
      const response = await fetch(`/api/search?q=${encodeURIComponent(query.trim())}`);
      const data = await response.json().catch(() => ({ results: [] }));
      setRows(data.results ?? []);
      setLoading(false);
    }, 200);
    return () => clearTimeout(handle);
  }, [query]);

  return (
    <div className="mt-5">
      <input
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Search items…"
        aria-label="Search items"
        autoFocus
        className="h-14 w-full rounded-full border border-line bg-paper-2 px-6 text-[18px] outline-none focus:border-pine"
      />

      {loading && rows.length === 0 && <p className="mt-4 px-1 text-[15px] text-muted">Looking…</p>}

      <ul className="mt-4 space-y-2">
        {rows.map((row) => (
          <li key={row.id}>
            <Link
              href={`/lists/${row.list_id}`}
              className="tap flex items-center gap-3 rounded-[20px] border border-line bg-paper-2 px-4 py-3"
            >
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: row.checked_at ? "var(--color-line)" : "var(--color-pine)" }} />
              <span className="min-w-0 flex-1">
                <span className={`block truncate text-[17px] font-semibold ${row.checked_at ? "line-through opacity-60" : ""}`}>
                  {row.name}
                </span>
                <span className="block truncate text-[14px] text-muted">
                  {row.list_name}
                  {row.category ? ` · ${row.category}` : ""}
                  {row.store ? ` · ${row.store}` : ""}
                </span>
              </span>
              {row.price_cents ? (
                <span className="font-mono text-[15px]">₹{(row.price_cents / 100).toLocaleString("en-IN")}</span>
              ) : null}
            </Link>
          </li>
        ))}
      </ul>

      {!loading && query.trim().length > 1 && rows.length === 0 && (
        <p className="mt-4 px-1 text-[16px] text-muted">Nothing matches “{query.trim()}” on any of your lists.</p>
      )}
    </div>
  );
}
