import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { dueRecurring, listMine } from "@/lib/queries";
import { money } from "@/lib/api";
import { QuickAdd } from "@/components/QuickAdd";
import { Odometer } from "@/components/Odometer";
import { ProgressRing } from "@/components/ProgressRing";

export const dynamic = "force-dynamic";

export default async function Home() {
  const user = await requireUser();
  const [lists, due] = await Promise.all([listMine(user.id), dueRecurring(user.id)]);
  const mine = lists.filter((l) => l.role === "owner");
  const shared = lists.filter((l) => l.role !== "owner");
  const openTotal = lists.reduce((sum, l) => sum + l.open_count, 0);
  const spentTotal = lists.reduce((sum, l) => sum + l.spent_cents, 0);
  const budgetTotal = lists.reduce((sum, l) => sum + (l.budget_cents ?? 0), 0);

  return (
    <main className="mx-auto w-full max-w-[1180px] px-4 pb-28 pt-6 md:px-8 md:pt-10">
      <header className="mb-6 flex items-end justify-between gap-4">
        <div>
          <p className="text-[15px] text-muted">Namaste, {user.name || user.email.split("@")[0]}</p>
          <h1 className="font-display text-[34px] leading-[1.05] tracking-tight md:text-[44px]">Your lists</h1>
        </div>
        <nav className="flex items-center gap-2">
          <Link href="/search" className="tap rounded-full border border-line bg-paper-2 px-4 py-2 text-[15px] font-medium">
            Search
          </Link>
          <Link href="/settings" className="tap rounded-full border border-line bg-paper-2 px-4 py-2 text-[15px] font-medium">
            Settings
          </Link>
        </nav>
      </header>

      <section className="grid grid-cols-1 gap-3 md:grid-cols-6">
        <div className="rounded-[24px] border border-line bg-pine p-5 text-mint md:col-span-3 md:row-span-1">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-[15px] text-mint/70">Things to buy</p>
              <p className="font-mono text-[44px] leading-none tracking-tight">
                <Odometer value={openTotal} />
              </p>
            </div>
            <ProgressRing done={lists.reduce((s, l) => s + (l.total_count - l.open_count), 0)} total={lists.reduce((s, l) => s + l.total_count, 0)} size={68} tone="mint" />
          </div>
          <QuickAdd lists={lists.map((l) => ({ id: l.id, name: l.name }))} />
        </div>

        <div className="rounded-[24px] border border-line bg-paper-2 p-5 md:col-span-3">
          <p className="text-[15px] text-muted">Spent so far</p>
          <p className="font-mono text-[40px] leading-none tracking-tight">
            <Odometer value={spentTotal / 100} prefix="₹" />
          </p>
          {budgetTotal > 0 && (
            <div className="mt-4">
              <div className="h-2 w-full overflow-hidden rounded-full bg-line">
                <div
                  className="h-full rounded-full bg-clay"
                  style={{ width: `${Math.min(100, Math.round((spentTotal / budgetTotal) * 100))}%` }}
                />
              </div>
              <p className="mt-2 text-[14px] text-muted">
                of {money(budgetTotal)} budget across {lists.length} list{lists.length === 1 ? "" : "s"}
              </p>
            </div>
          )}
        </div>

        {due.length > 0 && (
          <div className="rounded-[24px] border border-line bg-paper-2 p-5 md:col-span-2">
            <p className="text-[15px] text-muted">Due again</p>
            <ul className="mt-3 space-y-2">
              {due.slice(0, 4).map((rule: { id: string; name: string; list_name: string }) => (
                <li key={rule.id} className="flex items-baseline justify-between gap-3">
                  <span className="text-[17px] font-medium">{rule.name}</span>
                  <span className="text-[14px] text-muted">{rule.list_name}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {lists.length === 0 && (
          <div className="rounded-[24px] border border-dashed border-line bg-paper-2 p-6 md:col-span-6">
            <h2 className="font-display text-[26px] tracking-tight">Start with one list</h2>
            <p className="mt-1 max-w-[52ch] text-[16px] text-muted">
              A list is shared with whoever you invite. Add things as you remember them, tick them off in the shop, and everyone sees it at once.
            </p>
            <QuickAdd lists={[]} firstRun />
          </div>
        )}

        {mine.map((list, index) => (
          <Link
            key={list.id}
            href={`/lists/${list.id}`}
            className={`tap group block rounded-[24px] border border-line bg-paper-2 p-5 hover:border-pine ${
              index === 0 ? "md:col-span-4" : index === 1 ? "md:col-span-2" : "md:col-span-2"
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-display text-[24px] leading-tight tracking-tight">{list.name}</p>
                <p className="mt-1 text-[15px] text-muted">
                  {list.open_count === 0 ? "All done" : `${list.open_count} to buy`}
                  {list.budget_cents ? ` · ${money(list.spent_cents)} of ${money(list.budget_cents)}` : ""}
                </p>
              </div>
              <ProgressRing done={list.total_count - list.open_count} total={list.total_count} size={52} tone="pine" />
            </div>
            <div className="mt-4 flex items-center gap-2">
              {list.members.slice(0, 4).map((member) => (
                <span
                  key={member.userId}
                  title={member.name}
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-line text-[13px] font-semibold text-ink"
                >
                  {(member.name || "?").slice(0, 1).toUpperCase()}
                </span>
              ))}
              {list.members.length > 4 && <span className="text-[14px] text-muted">+{list.members.length - 4}</span>}
            </div>
          </Link>
        ))}

        {shared.length > 0 && (
          <div className="rounded-[24px] border border-line bg-paper-2 p-5 md:col-span-6">
            <p className="text-[15px] text-muted">Shared with you</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {shared.map((list) => (
                <Link
                  key={list.id}
                  href={`/lists/${list.id}`}
                  className="tap flex items-center gap-2 rounded-full border border-line px-4 py-2 text-[16px] font-medium"
                >
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: list.color }} />
                  {list.name}
                  <span className="text-[14px] text-muted">{list.open_count}</span>
                </Link>
              ))}
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
