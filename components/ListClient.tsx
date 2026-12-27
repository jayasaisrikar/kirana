"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Activity, Item, ListDetail } from "@/lib/types";
import { ProgressRing } from "./ProgressRing";

type Queued = { method: string; url: string; body: unknown };

const QUEUE_KEY = "kirana-queue";

function loadQueue(): Queued[] {
  try {
    return JSON.parse(localStorage.getItem(QUEUE_KEY) ?? "[]") as Queued[];
  } catch {
    return [];
  }
}

function saveQueue(queue: Queued[]) {
  try {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
  } catch {
    /* storage full or blocked */
  }
}

const rupees = (cents: number | null) => (cents === null ? "" : `₹${(cents / 100).toLocaleString("en-IN")}`);

export function ListClient({ initial, me }: { initial: ListDetail; me: { id: string; name: string } }) {
  const router = useRouter();
  const [detail, setDetail] = useState(initial);
  const [toasts, setToasts] = useState<{ id: string; text: string; undo?: () => void }[]>([]);
  const [grouped, setGrouped] = useState(true);
  const [sort, setSort] = useState<"recent" | "name" | "price">("recent");
  const [name, setName] = useState("");
  const [qty, setQty] = useState(1);
  const [suggestions, setSuggestions] = useState<{ name: string; unit: string | null }[]>([]);
  const [here, setHere] = useState<{ userId: string; name: string }[]>([]);
  const [editing, setEditing] = useState<Item | null>(null);
  const [online, setOnline] = useState(true);
  const refreshTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const canEdit = detail.list.role !== "viewer";

  const toast = useCallback((text: string, undo?: () => void) => {
    const id = crypto.randomUUID();
    setToasts((list) => [...list, { id, text, undo }]);
    setTimeout(() => setToasts((list) => list.filter((t) => t.id !== id)), 6000);
  }, []);

  const refresh = useCallback(async () => {
    const response = await fetch(`/api/lists/${detail.list.id}`, { cache: "no-store" });
    if (response.ok) setDetail((await response.json()) as ListDetail);
  }, [detail.list.id]);

  const scheduleRefresh = useCallback(() => {
    if (refreshTimer.current) clearTimeout(refreshTimer.current);
    refreshTimer.current = setTimeout(() => {
      if (!document.hidden) void refresh();
    }, 250);
  }, [refresh]);

  // live updates from other people in the list
  useEffect(() => {
    const source = new EventSource(`/api/lists/${detail.list.id}/stream`);
    source.addEventListener("change", scheduleRefresh);
    source.addEventListener("presence", (event) => {
      try {
        setHere(JSON.parse((event as MessageEvent).data).here ?? []);
      } catch {
        /* ignore */
      }
    });
    source.addEventListener("hello", (event) => {
      try {
        setHere(JSON.parse((event as MessageEvent).data).here ?? []);
      } catch {
        /* ignore */
      }
    });
    return () => source.close();
  }, [detail.list.id, scheduleRefresh]);

  // offline queue: optimistic UI keeps working, mutations flush on reconnect
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    const flush = async () => {
      const queue = loadQueue();
      if (!queue.length) return;
      const remaining: Queued[] = [];
      for (const item of queue) {
        try {
          const response = await fetch(item.url, {
            method: item.method,
            headers: { "content-type": "application/json" },
            body: item.body === undefined ? undefined : JSON.stringify(item.body),
          });
          if (!response.ok) remaining.push(item);
        } catch {
          remaining.push(item);
        }
      }
      saveQueue(remaining);
      if (remaining.length === 0) {
        toast("Caught up after being offline");
        void refresh();
      }
    };
    window.addEventListener("online", flush);
    if (navigator.onLine) void flush();
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
      window.removeEventListener("online", flush);
    };
  }, [refresh, toast]);

  async function mutate(method: string, url: string, body?: unknown) {
    if (!navigator.onLine) {
      const queue = loadQueue();
      queue.push({ method, url, body });
      saveQueue(queue);
      return;
    }
    try {
      const response = await fetch(url, {
        method,
        headers: { "content-type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      if (!response.ok) throw new Error(String(response.status));
    } catch {
      const queue = loadQueue();
      queue.push({ method, url, body });
      saveQueue(queue);
    }
  }

  // suggestions while typing
  useEffect(() => {
    if (name.trim().length < 2) return setSuggestions([]);
    const handle = setTimeout(async () => {
      const response = await fetch(`/api/suggestions?q=${encodeURIComponent(name.trim())}`);
      const data = await response.json().catch(() => ({ suggestions: [] }));
      setSuggestions(data.suggestions ?? []);
    }, 180);
    return () => clearTimeout(handle);
  }, [name]);

  async function addItem(rawName?: string) {
    const text = (rawName ?? name).trim();
    if (!text || !canEdit) return;
    setName("");
    setQty(1);
    setSuggestions([]);
    const temp: Item = {
      id: `temp-${crypto.randomUUID()}`,
      list_id: detail.list.id,
      name: text,
      qty: qty !== 1 ? String(qty) : null,
      unit: null,
      category_id: null,
      category: null,
      store_id: null,
      store: null,
      price_cents: null,
      note: null,
      checked_at: null,
      checked_by: null,
      checked_by_name: null,
      created_by: me.id,
      created_by_name: me.name,
      position: 9999,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    setDetail((d) => ({ ...d, items: [...d.items, temp] }));
    await mutate("POST", `/api/lists/${detail.list.id}/items`, { name: text, qty: qty !== 1 ? qty : null });
    void refresh();
  }

  async function toggle(item: Item) {
    if (!canEdit) return;
    const next = item.checked_at ? null : new Date().toISOString();
    setDetail((d) => ({
      ...d,
      items: d.items.map((i) => (i.id === item.id ? { ...i, checked_at: next, checked_by: next ? me.id : null } : i)),
    }));
    await mutate("PATCH", `/api/items/${item.id}`, { checked: !item.checked_at });
    void refresh();
  }

  async function remove(item: Item) {
    if (!canEdit) return;
    setDetail((d) => ({ ...d, items: d.items.filter((i) => i.id !== item.id) }));
    await mutate("DELETE", `/api/items/${item.id}`);
    toast(`Removed ${item.name}`, async () => {
      await mutate("POST", `/api/lists/${detail.list.id}/items`, {
        name: item.name,
        qty: item.qty,
        unit: item.unit,
        price_cents: item.price_cents,
        note: item.note,
      });
      void refresh();
    });
    void refresh();
  }

  async function saveEdit(item: Item, patch: Partial<Item>) {
    setEditing(null);
    setDetail((d) => ({
      ...d,
      items: d.items.map((i) => (i.id === item.id ? { ...i, ...patch } : i)),
    }));
    await mutate("PATCH", `/api/items/${item.id}`, patch);
    void refresh();
  }

  const open = useMemo(() => detail.items.filter((i) => !i.checked_at), [detail.items]);
  const done = useMemo(() => detail.items.filter((i) => i.checked_at), [detail.items]);

  const sorted = useMemo(() => {
    const list = [...open];
    if (sort === "name") list.sort((a, b) => a.name.localeCompare(b.name));
    else if (sort === "price") list.sort((a, b) => (b.price_cents ?? 0) - (a.price_cents ?? 0));
    else list.sort((a, b) => b.created_at.localeCompare(a.created_at));
    return list;
  }, [open, sort]);

  const groups = useMemo(() => {
    if (!grouped) return [{ key: "All", items: sorted }];
    const map = new Map<string, Item[]>();
    for (const item of sorted) {
      const key = item.category ?? "Other";
      map.set(key, [...(map.get(key) ?? []), item]);
    }
    return [...map.entries()].map(([key, items]) => ({ key, items }));
  }, [sorted, grouped]);

  const spent = useMemo(() => done.reduce((sum, i) => sum + (i.price_cents ?? 0), 0), [done]);
  const budget = detail.list.budget_cents;
  const overBudget = budget !== null && spent > budget;

  return (
    <div className="pb-40">
      <header
        className="relative overflow-hidden px-4 pb-5 pt-6 md:px-8"
        style={{ background: `linear-gradient(160deg, ${detail.list.color} 0%, #1f2c25 100%)` }}
      >
        <div className="mx-auto flex w-full max-w-[960px] items-start justify-between gap-4">
          <div className="text-mint">
            <Link href="/home" className="text-[15px] text-mint/70">
              ← All lists
            </Link>
            <h1 className="mt-1 font-display text-[34px] leading-tight tracking-tight md:text-[42px]">{detail.list.name}</h1>
            <p className="mt-1 whitespace-nowrap font-mono text-[15px] text-mint/85">
              {open.length} to buy{done.length > 0 ? ` · ${done.length} bought` : ""}{spent > 0 ? ` · ${rupees(spent)}` : ""}
            </p>
            {here.length > 0 && (
              <div className="mt-3 flex items-center gap-2">
                <div className="flex -space-x-2">
                  {here.slice(0, 4).map((person) => (
                    <span
                      key={person.userId}
                      title={`${person.name} is here`}
                      className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-pine bg-mint text-[13px] font-semibold text-pine-deep"
                    >
                      {(person.name || "?").slice(0, 1).toUpperCase()}
                    </span>
                  ))}
                </div>
                <span className="text-[14px] text-mint/85">here now</span>
              </div>
            )}
          </div>
          <div className="flex shrink-0 flex-col items-end gap-2">
            <ProgressRing done={done.length} total={detail.items.length} size={72} tone="mint" />
            <Link
              href={`/lists/${detail.list.id}/share`}
              className="whitespace-nowrap rounded-full border border-mint/40 px-4 py-2 text-[15px] font-medium text-mint"
            >
              Share · {detail.members.length}
            </Link>
          </div>
        </div>
      </header>

      <div className="mx-auto w-full max-w-[960px] px-4 md:px-8">
        {budget !== null && (
          <div className="mt-4 rounded-[22px] border border-line bg-paper-2 p-4">
            <div className="flex items-baseline justify-between text-[15px]">
              <span className={overBudget ? "font-semibold text-clay" : "text-muted"}>
                {overBudget ? "Over budget" : "Budget"}
              </span>
              <span className="font-mono text-[17px]">
                {rupees(spent)} / {rupees(budget)}
              </span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-line">
              <div
                className={`h-full rounded-full ${overBudget ? "bg-clay" : "bg-pine"}`}
                style={{ width: `${Math.min(100, Math.round((spent / budget) * 100))}%` }}
              />
            </div>
          </div>
        )}

        <div className="mt-5 flex items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <button
            type="button"
            onClick={() => setGrouped((value) => !value)}
            className="tap shrink-0 whitespace-nowrap rounded-full border border-line bg-paper-2 px-4 py-2 text-[15px] font-medium"
          >
            {grouped ? "Grouped by aisle" : "Flat list"}
          </button>
          {(["recent", "name", "price"] as const).map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setSort(value)}
              aria-pressed={sort === value}
              className={`tap shrink-0 whitespace-nowrap rounded-full px-4 py-2 text-[15px] font-medium ${
                sort === value ? "bg-pine text-mint" : "border border-line bg-paper-2"
              }`}
            >
              {value === "recent" ? "Recent" : value === "name" ? "Name" : "Price"}
            </button>
          ))}
          {!online && (
            <span className="rounded-full bg-clay/15 px-3 py-1.5 text-[14px] font-medium text-clay">
              Offline — changes will sync
            </span>
          )}
        </div>

        <div className="mt-4">
          <AnimatePresence initial={false}>
            {groups.map((group) => (
              <section key={group.key} className="mb-5">
                {grouped && (
                  <h2 className="mb-2 px-1 text-[14px] font-semibold uppercase tracking-[.08em] text-muted">{group.key}</h2>
                )}
                <ul className="space-y-2">
                  <AnimatePresence initial={false}>
                    {group.items.map((item) => (
                      <motion.li
                        key={item.id}
                        layout
                        initial={{ opacity: 0, y: -6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, x: -40 }}
                        transition={{ type: "spring", stiffness: 420, damping: 34 }}
                        className="item-in"
                      >
                        <ItemRow
                          item={item}
                          showCategory={!grouped}
                          canEdit={canEdit}
                          onToggle={() => toggle(item)}
                          onDelete={() => remove(item)}
                          onEdit={() => setEditing(item)}
                        />
                      </motion.li>
                    ))}
                  </AnimatePresence>
                </ul>
              </section>
            ))}
          </AnimatePresence>

          {open.length === 0 && (
            <div className="rounded-[22px] border border-dashed border-line bg-paper-2 p-6 text-center">
              <p className="font-display text-[22px] tracking-tight">{done.length ? "Everything is bought" : "Nothing on the list yet"}</p>
              <p className="mt-1 text-[16px] text-muted">
                {done.length ? "Add the next thing from the bar below." : "Type below and press enter — it takes two seconds."}
              </p>
            </div>
          )}

          {done.length > 0 && (
            <>
              <h2 className="mb-2 mt-8 px-1 text-[14px] font-semibold uppercase tracking-[.08em] text-muted">
                Bought · {done.length}
              </h2>
              <ul className="space-y-2">
                {done.map((item) => (
                  <li key={item.id}>
                    <ItemRow
                      item={item}
                      showCategory={false}
                      canEdit={canEdit}
                      onToggle={() => toggle(item)}
                      onDelete={() => remove(item)}
                      onEdit={() => setEditing(item)}
                    />
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>

        <section className="mt-10">
          <h2 className="mb-2 px-1 text-[14px] font-semibold uppercase tracking-[.08em] text-muted">Activity</h2>
          <ul className="space-y-1">
            {detail.activity.slice(0, 12).map((entry: Activity) => (
              <li key={entry.id} className="px-1 text-[15px] text-muted">
                <span className="font-medium text-ink">{entry.actor_name ?? "Someone"}</span>{" "}
                {describe(entry)}
              </li>
            ))}
            {detail.activity.length === 0 && <li className="px-1 text-[15px] text-muted">Nothing yet.</li>}
          </ul>
        </section>
      </div>

      {canEdit && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-paper/95 px-4 pb-[max(16px,env(safe-area-inset-bottom))] pt-3 backdrop-blur md:px-8">
          <form
            className="mx-auto flex max-w-[960px] items-center gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              void addItem();
            }}
          >
            <div className="flex h-12 items-center gap-1 rounded-full border border-line bg-paper-2 px-2">
              <button type="button" aria-label="Less" onClick={() => setQty((q) => Math.max(1, q - 1))} className="tap h-9 w-9 rounded-full text-[20px] leading-none">
                −
              </button>
              <span className="min-w-6 text-center font-mono text-[16px]">{qty}</span>
              <button type="button" aria-label="More" onClick={() => setQty((q) => Math.min(99, q + 1))} className="tap h-9 w-9 rounded-full text-[20px] leading-none">
                +
              </button>
            </div>
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Add something…"
              aria-label="Add something to buy"
              enterKeyHint="send"
              className="h-12 min-w-0 flex-1 rounded-full border border-edge bg-paper-2 px-5 text-[17px] outline-none focus:border-pine"
            />
            <button type="submit" className="tap h-12 shrink-0 rounded-full bg-pine px-6 text-[16px] font-semibold text-mint">
              Add
            </button>
          </form>

          {suggestions.length > 0 && (
            <div className="mx-auto mt-2 flex max-w-[960px] flex-wrap gap-2">
              {suggestions.slice(0, 6).map((suggestion) => (
                <button
                  key={suggestion.name}
                  type="button"
                  onClick={() => void addItem(suggestion.name)}
                  className="tap rounded-full border border-line bg-paper-2 px-4 py-1.5 text-[15px]"
                >
                  {suggestion.name}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <AnimatePresence>
        {editing && (
          <EditSheet item={editing} onClose={() => setEditing(null)} onSave={(patch) => void saveEdit(editing, patch)} />
        )}
      </AnimatePresence>

      <div className="pointer-events-none fixed inset-x-0 bottom-28 z-40 flex flex-col items-center gap-2 px-4">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              className="pointer-events-auto flex items-center gap-4 rounded-full bg-pine-deep px-5 py-3 text-[15px] text-mint shadow-lg"
            >
              {t.text}
              {t.undo && (
                <button
                  type="button"
                  onClick={() => {
                    t.undo?.();
                    setToasts((list) => list.filter((x) => x.id !== t.id));
                  }}
                  className="font-semibold underline underline-offset-2"
                >
                  Undo
                </button>
              )}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}

function describe(entry: Activity) {
  const name = String((entry.detail as { name?: string })?.name ?? "");
  switch (entry.action) {
    case "item_added":
      return `added ${name}`;
    case "item_checked":
      return `bought ${name}`;
    case "item_unchecked":
      return `put ${name} back`;
    case "item_deleted":
      return `removed ${name}`;
    case "item_edited":
      return `edited ${name}`;
    case "member_added":
      return `added ${String((entry.detail as { email?: string })?.email ?? "someone")}`;
    case "member_removed":
      return "removed a member";
    case "ownership_transferred":
      return "passed the list on";
    case "list_created":
      return "started the list";
    default:
      return entry.action.replace(/_/g, " ");
  }
}

function ItemRow({
  item,
  showCategory,
  canEdit,
  onToggle,
  onDelete,
  onEdit,
}: {
  item: Item;
  showCategory: boolean;
  canEdit: boolean;
  onToggle: () => void;
  onDelete: () => void;
  onEdit: () => void;
}) {
  const checked = Boolean(item.checked_at);
  return (
    <div className="relative overflow-hidden rounded-[20px] border border-line bg-paper-2">
      <div aria-hidden="true" className="absolute inset-y-0 right-0 flex w-24 items-center justify-center bg-clay text-[15px] font-semibold text-white">
        Delete
      </div>
      <motion.div
        drag={canEdit ? "x" : false}
        dragDirectionLock
        dragSnapToOrigin
        dragConstraints={{ left: -96, right: 0 }}
        dragElastic={0.12}
        onDragEnd={(_, info) => {
          if (info.offset.x < -60) onDelete();
        }}
        className="relative flex items-center gap-3 bg-paper-2 px-3 py-3"
        style={{ touchAction: "pan-y" }}
      >
        <button
          type="button"
          onClick={onToggle}
          disabled={!canEdit}
          aria-label={checked ? `Put ${item.name} back` : `Mark ${item.name} bought`}
          aria-pressed={checked}
          className={`tap flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border-2 ${
            checked ? "border-pine bg-pine text-mint" : "border-edge bg-paper"
          }`}
        >
          {checked && (
            <span className="tick-pop text-[22px] leading-none" aria-hidden="true">
              ✓
            </span>
          )}
        </button>

        <button type="button" onClick={onEdit} disabled={!canEdit} className="min-w-0 flex-1 text-left">
          <p className={`truncate text-[18px] font-semibold ${checked ? "opacity-70" : ""}`}>
            <span className="strike" data-done={checked}>
              {item.name}
            </span>
            {item.qty && (
              <span className="ml-2 font-mono text-[15px] font-normal text-muted">
                {Number(item.qty)} {item.unit ?? ""}
              </span>
            )}
          </p>
          <p className="mt-0.5 truncate text-[14px] text-muted">
            {[
              checked && item.checked_by_name ? `bought by ${item.checked_by_name}` : showCategory ? item.category ?? "Other" : "",
              item.price_cents ? rupees(item.price_cents) : "",
              item.note ?? "",
            ]
              .filter(Boolean)
              .join(" · ") || "\u00a0"}
          </p>
        </button>
      </motion.div>
    </div>
  );
}

function EditSheet({
  item,
  onClose,
  onSave,
}: {
  item: Item;
  onClose: () => void;
  onSave: (patch: Partial<Item>) => void;
}) {
  const [name, setName] = useState(item.name);
  const [qty, setQty] = useState(item.qty ? Number(item.qty) : 1);
  const [price, setPrice] = useState(item.price_cents ? String(item.price_cents / 100) : "");
  const [note, setNote] = useState(item.note ?? "");

  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-end justify-center bg-pine-deep/50 p-0 md:items-center md:p-6"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
    >
      <motion.form
        initial={{ y: 40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 40, opacity: 0 }}
        transition={{ type: "spring", stiffness: 380, damping: 34 }}
        onClick={(event) => event.stopPropagation()}
        onSubmit={(event) => {
          event.preventDefault();
          onSave({
            name: name.trim() || item.name,
            qty: qty !== 1 ? String(qty) : null,
            price_cents: price ? Math.round(Number(price) * 100) : null,
            note: note.trim() || null,
          });
        }}
        className="w-full max-w-[520px] rounded-t-[26px] bg-paper p-5 md:rounded-[26px]"
      >
        <div className="mb-4 flex items-center justify-between">
          <h3 className="font-display text-[24px] tracking-tight">Edit item</h3>
          <button type="button" onClick={onClose} className="tap rounded-full border border-line px-4 py-2 text-[15px]">
            Close
          </button>
        </div>

        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          aria-label="Item name"
          className="h-13 w-full rounded-2xl border border-line bg-paper-2 px-4 py-3 text-[18px] outline-none focus:border-pine"
        />

        <div className="mt-3 flex items-center gap-3">
          <span className="text-[15px] text-muted">Quantity</span>
          <div className="flex h-12 items-center gap-2 rounded-full border border-line bg-paper-2 px-2">
            <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))} className="tap h-9 w-9 rounded-full text-[20px]" aria-label="Less">
              −
            </button>
            <span className="min-w-8 text-center font-mono text-[17px]">{qty}</span>
            <button type="button" onClick={() => setQty((q) => q + 1)} className="tap h-9 w-9 rounded-full text-[20px]" aria-label="More">
              +
            </button>
          </div>
          <input
            value={price}
            onChange={(event) => setPrice(event.target.value.replace(/[^\d.]/g, ""))}
            inputMode="decimal"
            placeholder="₹ price"
            aria-label="Price"
            className="h-12 w-28 rounded-full border border-line bg-paper-2 px-4 font-mono text-[16px] outline-none focus:border-pine"
          />
        </div>

        <input
          value={note}
          onChange={(event) => setNote(event.target.value)}
          placeholder="Note (brand, size…)"
          aria-label="Note"
          className="mt-3 h-12 w-full rounded-2xl border border-line bg-paper-2 px-4 text-[16px] outline-none focus:border-pine"
        />

        <button type="submit" className="tap mt-4 h-13 w-full rounded-full bg-pine py-3 text-[17px] font-semibold text-mint">
          Save
        </button>
      </motion.form>
    </motion.div>
  );
}
