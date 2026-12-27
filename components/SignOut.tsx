"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function SignOut() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        await fetch("/api/auth/logout", { method: "POST" });
        router.push("/auth");
        router.refresh();
      }}
      className="tap rounded-full border border-line px-5 py-2.5 text-[16px] font-medium"
    >
      {busy ? "Signing out…" : "Sign out"}
    </button>
  );
}
