import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { SearchClient } from "@/components/SearchClient";

export const dynamic = "force-dynamic";

export default async function SearchPage() {
  await requireUser();
  return (
    <main className="mx-auto w-full max-w-[760px] px-4 pb-24 pt-6 md:px-8">
      <Link href="/home" className="text-[15px] text-muted">
        ← All lists
      </Link>
      <h1 className="mt-2 font-display text-[34px] leading-tight tracking-tight">Search everything</h1>
      <p className="mt-1 text-[16px] text-muted">Every list you are part of, in one search.</p>
      <SearchClient />
    </main>
  );
}
