import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getList } from "@/lib/queries";
import { ShareClient } from "@/components/ShareClient";

export const dynamic = "force-dynamic";

export default async function SharePage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const detail = await getList(user.id, id);
  if (!detail) notFound();

  return (
    <main className="mx-auto w-full max-w-[760px] px-4 pb-24 pt-6 md:px-8">
      <Link href={`/lists/${id}`} className="text-[15px] text-muted">
        ← {detail.list.name}
      </Link>
      <h1 className="mt-2 font-display text-[34px] leading-tight tracking-tight">Who shares this list</h1>
      <p className="mt-1 text-[16px] text-muted">
        Everyone here sees the same list live. Editors can add and tick off, viewers can only look.
      </p>
      <ShareClient listId={id} meId={user.id} ownerId={detail.list.owner_id} members={detail.members} />
    </main>
  );
}
