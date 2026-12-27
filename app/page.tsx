import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";

export default async function Index() {
  const user = await getUser();
  redirect(user ? "/home" : "/auth");
}
