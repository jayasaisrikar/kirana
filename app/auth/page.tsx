import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { AuthForm } from "@/components/AuthForm";

export default async function AuthPage() {
  const user = await getUser();
  if (user) redirect("/home");
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[420px] flex-col justify-center px-6 py-10">
      <div className="mb-8">
        <span className="mb-6 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-pine text-mint">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M4 9h16l-1.6 9.2A2 2 0 0 1 16.4 20H7.6a2 2 0 0 1-2-1.8L4 9Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
            <path d="M9 9V7a3 3 0 0 1 6 0v2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        </span>
        <h1 className="font-display text-4xl leading-[1.05] tracking-tight">Kirana</h1>
        <p className="mt-2 text-muted">One list the whole house can add to.</p>
      </div>
      <AuthForm />
    </main>
  );
}
