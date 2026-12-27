"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Member = { userId: string; name: string; email: string; role: string };

export function ShareClient({
  listId,
  meId,
  ownerId,
  members,
}: {
  listId: string;
  meId: string;
  ownerId: string;
  members: Member[];
}) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("editor");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const amOwner = meId === ownerId;

  async function call(method: string, body: unknown) {
    setBusy(true);
    const response = await fetch(`/api/lists/${listId}/members`, {
      method,
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await response.json().catch(() => ({}));
    setBusy(false);
    if (!response.ok) return setMessage(data.error ?? "That did not work.");
    setMessage("");
    router.refresh();
  }

  return (
    <div className="mt-6">
      {amOwner && (
        <form
          className="flex flex-wrap gap-2 rounded-[22px] border border-line bg-paper-2 p-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (!email.trim()) return;
            void call("POST", { email: email.trim(), role });
            setEmail("");
          }}
        >
          <input
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="Their email"
            type="email"
            aria-label="Email to invite"
            className="h-12 min-w-0 flex-1 rounded-full border border-line bg-paper px-5 text-[16px] outline-none focus:border-pine"
          />
          <select
            value={role}
            onChange={(event) => setRole(event.target.value)}
            aria-label="Role"
            className="h-12 rounded-full border border-line bg-paper px-4 text-[15px] outline-none"
          >
            <option value="editor">Can edit</option>
            <option value="viewer">Can only look</option>
          </select>
          <button type="submit" disabled={busy} className="tap h-12 rounded-full bg-pine px-6 text-[16px] font-semibold text-mint disabled:opacity-60">
            Invite
          </button>
        </form>
      )}

      {message && (
        <p role="alert" className="mt-3 px-1 text-[15px] text-clay">
          {message}
        </p>
      )}

      <ul className="mt-5 space-y-2">
        {members.map((member) => (
          <li key={member.userId} className="flex flex-wrap items-center gap-3 rounded-[20px] border border-line bg-paper-2 px-4 py-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-line text-[15px] font-semibold">
              {(member.name || "?").slice(0, 1).toUpperCase()}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[17px] font-semibold">
                {member.name}
                {member.userId === meId && <span className="ml-2 text-[14px] font-normal text-muted">you</span>}
              </p>
              <p className="truncate text-[14px] text-muted">{member.email}</p>
            </div>
            {member.role === "owner" ? (
              <span className="rounded-full bg-pine px-4 py-1.5 text-[14px] font-medium text-mint">Owner</span>
            ) : (
              amOwner && (
                <>
                  <select
                    value={member.role}
                    onChange={(event) => void call("PATCH", { memberId: member.userId, role: event.target.value })}
                    aria-label={`Role for ${member.name}`}
                    className="h-11 rounded-full border border-line bg-paper px-4 text-[15px]"
                  >
                    <option value="editor">Can edit</option>
                    <option value="viewer">Can only look</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => void call("DELETE", { memberId: member.userId })}
                    className="tap h-11 rounded-full border border-line px-4 text-[15px] font-medium text-clay"
                  >
                    Remove
                  </button>
                  <button
                    type="button"
                    onClick={() => void call("POST", { action: "transfer", userId: member.userId })}
                    className="tap h-11 rounded-full border border-line px-4 text-[15px]"
                  >
                    Make owner
                  </button>
                </>
              )
            )}
          </li>
        ))}
      </ul>

      <p className="mt-6 text-[15px] text-muted">
        They sign in with that email at the same address and the list is already there — an invited email becomes an account the
        first time it is invited.
      </p>
    </div>
  );
}
