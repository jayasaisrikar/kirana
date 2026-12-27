"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function AuthForm() {
  const router = useRouter();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [link, setLink] = useState("");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const response = await fetch(`/api/auth/${mode === "in" ? "login" : "signup"}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(mode === "in" ? { email, password } : { email, name, password }),
    });
    const data = await response.json().catch(() => ({}));
    setBusy(false);
    if (!response.ok) return setError(data.error ?? "Something went wrong.");
    router.push("/home");
    router.refresh();
  }

  async function magic() {
    setBusy(true);
    setError("");
    const response = await fetch("/api/auth/magic", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email }),
    });
    const data = await response.json().catch(() => ({}));
    setBusy(false);
    if (!response.ok) return setError(data.error ?? "Could not make a link.");
    setLink(data.link);
  }

  return (
    <div>
      <div className="mb-6 inline-flex rounded-full border border-line bg-paper-2 p-1">
        {(["in", "up"] as const).map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => setMode(value)}
            className={`tap rounded-full px-5 py-2 text-[15px] font-medium ${
              mode === value ? "bg-pine text-mint" : "text-muted"
            }`}
            aria-pressed={mode === value}
          >
            {value === "in" ? "Sign in" : "Create account"}
          </button>
        ))}
      </div>

      <form onSubmit={submit} className="space-y-3">
        {mode === "up" && (
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Your name"
            autoComplete="name"
            className="h-14 w-full rounded-full border border-line bg-paper-2 px-5 text-base outline-none focus:border-pine"
          />
        )}
        <input
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="Email"
          type="email"
          required
          autoComplete="email"
          className="h-14 w-full rounded-full border border-line bg-paper-2 px-5 text-base outline-none focus:border-pine"
        />
        <input
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          placeholder="Password"
          type="password"
          required
          autoComplete={mode === "in" ? "current-password" : "new-password"}
          className="h-14 w-full rounded-full border border-line bg-paper-2 px-5 text-base outline-none focus:border-pine"
        />
        {error && (
          <p role="alert" className="px-2 text-[15px] text-clay">
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={busy}
          className="tap h-14 w-full rounded-full bg-pine text-[17px] font-semibold text-mint disabled:opacity-60"
        >
          {busy ? "One moment…" : mode === "in" ? "Sign in" : "Create account"}
        </button>
      </form>

      <button type="button" onClick={magic} disabled={busy || !email} className="tap mt-4 w-full rounded-full py-3 text-[15px] font-medium text-muted underline decoration-line underline-offset-4 disabled:opacity-50">
        Email me a sign-in link instead
      </button>

      {link && (
        <p className="mt-3 rounded-2xl border border-line bg-paper-2 p-3 text-[14px] break-all">
          No mail service is configured on this server, so here is the link: <a className="underline" href={link}>{link}</a>
        </p>
      )}
    </div>
  );
}
