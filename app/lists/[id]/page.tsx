import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getList } from "@/lib/queries";
import { ListClient } from "@/components/ListClient";

export const dynamic = "force-dynamic";

export default async function ListPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const detail = await getList(user.id, id);
  if (!detail) notFound();
  return <ListClient initial={detail} me={{ id: user.id, name: user.name || user.email }} />;
}
