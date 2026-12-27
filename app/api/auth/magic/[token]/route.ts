import { redirect } from "next/navigation";
import { createSession, consumeMagicLink } from "@/lib/auth";

export async function GET(_: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const userId = await consumeMagicLink(token);
  if (!userId) redirect("/auth?error=link-expired");
  await createSession(userId);
  redirect("/home");
}
