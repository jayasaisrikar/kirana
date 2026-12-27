"use client";

import { useCallback, useEffect, useState } from "react";

type Token = {
  id: string;
  name: string;
  prefix: string;
  created_at: string;
  last_used_at: string | null;
  revoked: boolean;
};

const shortDate = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "never";

export function AgentAccess() {
  const [tokens, setTokens] = useState<Token[]>([]);
  const [name, setName] = useState("");
  const [fresh, setFresh] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    const response = await fetch("/api/v1/tokens", { cache: "no-store" });
    if (!response.ok) return;
    const data = await response.json();
    setTokens(data.tokens ?? []);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function mint() {
    setBusy(true);
    setError("");
    const response = await fetch("/api/v1/tokens", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: name.trim() || "agent" }),
    });
    const data = await response.json().catch(() => ({}));
    setBusy(false);
    if (!response.ok) return setError(data.error ?? "Could not create the token.");
    setFresh(data.token);
    setName("");
    void load();
  }

  async function revoke(id: string) {
    setBusy(true);
    await fetch(`/api/v1/tokens/${id}`, { method: "DELETE" });
    setBusy(false);
    void load();
  }

  return (
    <section className="mt-4 rounded-[22px] border border-line bg-paper-2 p-5">
      <p className="text-[14px] font-semibold uppercase tracking-[.08em] text-muted">Agent access</p>
      <p className="mt-1 max-w-[60ch] text-[15px] text-muted">
        A token lets an AI agent add and tick off items for you. It acts as your account and sees only your lists.
        Keep it out of anything public.
      </p>

      {fresh ? (
        <div className="mt-4 rounded-[18px] border border-pine/25 bg-paper p-4">
          <p className="text-[15px] font-semibold">Your new token — copy it now, it will not be shown again</p>
          <div className="mt-2 flex items-center gap-2">
            <code className="min-w-0 flex-1 overflow-x-auto rounded-full bg-pine px-4 py-2.5 font-mono text-[15px] text-mint">
              {fresh}
            </code>
            <button
              type="button"
              onClick={async () => {
                await navigator.clipboard.writeText(fresh);
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              }}
              className="tap h-11 shrink-0 rounded-full bg-pine px-5 text-[15px] font-semibold text-mint"
            >
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
          <p className="mt-3 text-[14px] text-muted">Give this to the agent:</p>
          <pre className="mt-1 overflow-x-auto rounded-[14px] bg-pine-deep px-4 py-3 font-mono text-[13px] leading-relaxed text-mint">
{`curl -H "Authorization: Bearer ${fresh}" \\
  https://<this-host>/api/v1/lists`}
          </pre>
          <button type="button" onClick={() => setFresh(null)} className="tap mt-3 text-[15px] font-medium underline underline-offset-2">
            I saved it
          </button>
        </div>
      ) : (
        <form
          className="mt-4 flex flex-wrap gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            void mint();
          }}
        >
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="What is it for? (Muse)"
            aria-label="Token name"
            className="h-12 min-w-0 flex-1 rounded-full border border-edge bg-paper px-5 text-[16px] outline-none focus:border-pine"
          />
          <button
            type="submit"
            disabled={busy}
            className="tap h-12 shrink-0 rounded-full bg-pine px-6 text-[16px] font-semibold text-mint disabled:opacity-60"
          >
            {busy ? "Creating…" : "Create token"}
          </button>
        </form>
      )}

      {error && (
        <p role="alert" className="mt-3 text-[15px] text-clay">
          {error}
        </p>
      )}

      {tokens.length > 0 && (
        <ul className="mt-4 space-y-2">
          {tokens.map((token) => (
            <li key={token.id} className="flex flex-wrap items-center gap-3 rounded-[18px] border border-line bg-paper px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-[16px] font-semibold">
                  {token.name}
                  {token.revoked && <span className="ml-2 text-[14px] font-normal text-clay">revoked</span>}
                </p>
                <p className="font-mono text-[13px] text-muted">
                  {token.prefix}… · created {shortDate(token.created_at)} · last used {shortDate(token.last_used_at)}
                </p>
              </div>
              {!token.revoked && (
                <button
                  type="button"
                  onClick={() => void revoke(token.id)}
                  disabled={busy}
                  className="tap h-11 shrink-0 rounded-full border border-line px-4 text-[15px] font-medium text-clay"
                >
                  Revoke
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      <p className="mt-4 text-[14px] text-muted">
        Agents can read <span className="font-mono">/llms.txt</span> for the whole API, or call{" "}
        <span className="font-mono">/api/v1</span> to get a self-describing index.
      </p>
    </section>
  );
}
