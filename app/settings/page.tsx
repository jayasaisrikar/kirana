import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { meta } from "@/lib/queries";
import { SignOut } from "@/components/SignOut";
import { AgentAccess } from "@/components/AgentAccess";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const user = await requireUser();
  const { categories, stores } = await meta(user.id);

  return (
    <main className="mx-auto w-full max-w-[760px] px-4 pb-24 pt-6 md:px-8">
      <Link href="/home" className="text-[15px] text-muted">
        ← Your lists
      </Link>
      <h1 className="mt-2 font-display text-[34px] leading-tight tracking-tight">Settings</h1>

      <section className="mt-6 rounded-[22px] border border-line bg-paper-2 p-5">
        <p className="text-[14px] font-semibold uppercase tracking-[.08em] text-muted">Account</p>
        <p className="mt-2 text-[19px] font-semibold">{user.name || user.email.split("@")[0]}</p>
        <p className="text-[15px] text-muted">{user.email}</p>
        <div className="mt-4">
          <SignOut />
        </div>
      </section>

      <AgentAccess />

      <section className="mt-4 rounded-[22px] border border-line bg-paper-2 p-5">
        <p className="text-[14px] font-semibold uppercase tracking-[.08em] text-muted">Aisles</p>
        <p className="mt-1 text-[15px] text-muted">Items are grouped by these on every list.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {categories.map((category: { id: number; name: string }) => (
            <span key={category.id} className="rounded-full border border-line px-4 py-1.5 text-[15px]">
              {category.name}
            </span>
          ))}
        </div>
      </section>

      <section className="mt-4 rounded-[22px] border border-line bg-paper-2 p-5">
        <p className="text-[14px] font-semibold uppercase tracking-[.08em] text-muted">Shops</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {stores.map((store: { id: number; name: string }) => (
            <span key={store.id} className="rounded-full border border-line px-4 py-1.5 text-[15px]">
              {store.name}
            </span>
          ))}
        </div>
      </section>
    </main>
  );
}
