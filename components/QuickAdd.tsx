"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function QuickAdd({ lists, firstRun }: { lists: { id: string; name: string }[]; firstRun?: boolean }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [target, setTarget] = useState(lists[0]?.id ?? "");
  const [busy, setBusy] = useState(false);

  if (firstRun) {
    return (
      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          const response = await fetch("/api/lists", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ name: "Groceries", seed: true }),
          });
          const data = await response.json().catch(() => ({}));
          setBusy(false);
          if (data.id) {
            router.push(`/lists/${data.id}`);
            router.refresh();
          }
        }}
        className="tap mt-5 h-14 rounded-full bg-pine px-7 text-[17px] font-semibold text-mint disabled:opacity-60"
      >
        {busy ? "Making your list…" : "Create a Groceries list with 6 starters"}
      </button>
    );
  }

  return (
    <form
      className="mt-5 flex gap-2"
      onSubmit={async (event) => {
        event.preventDefault();
        const text = name.trim();
        if (!text || !target) return;
        setName("");
        setBusy(true);
        await fetch(`/api/lists/${target}/items`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ name: text }),
        });
        setBusy(false);
        router.refresh();
      }}
    >
      <input
        value={name}
        onChange={(event) => setName(event.target.value)}
        placeholder="Add to a list…"
        aria-label="Quick add"
        className="h-12 min-w-0 flex-1 rounded-full border border-mint/25 bg-pine-deep/40 px-5 text-[16px] text-mint placeholder:text-mint/50 outline-none focus:border-mint"
      />
      {lists.length > 1 && (
        <select
          value={target}
          onChange={(event) => setTarget(event.target.value)}
          aria-label="Which list"
          className="h-12 rounded-full border border-mint/25 bg-pine-deep/40 px-3 text-[15px] text-mint outline-none"
        >
          {lists.map((list) => (
            <option key={list.id} value={list.id} className="text-ink">
              {list.name}
            </option>
          ))}
        </select>
      )}
      <button
        type="submit"
        disabled={busy}
        className="tap h-12 rounded-full bg-mint px-6 text-[16px] font-semibold text-pine-deep disabled:opacity-60"
      >
        Add
      </button>
    </form>
  );
}
