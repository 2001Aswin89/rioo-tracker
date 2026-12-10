import { Suspense } from "react";
import { LoginForm } from "./LoginForm";

export const metadata = { title: "Sign in" };

async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { next } = await searchParams;
  return (
    <main className="grid min-h-svh place-items-center px-4">
      <div className="w-full max-w-sm rounded-2xl border border-line bg-card p-6">
        <p className="text-lg font-bold tracking-tight">
          RIOO <span className="font-normal text-sub">Tracker</span>
        </p>
        <h1 className="mt-4 text-xl font-semibold">Team sign in</h1>
        <p className="mt-1 text-sm text-sub">Enter the team passcode. Clients don&apos;t need this: they use their own link.</p>
        <LoginForm next={typeof next === "string" ? next : "/"} />
      </div>
    </main>
  );
}

/* Live data streams in behind a skeleton (Cache Components: request-time reads sit inside <Suspense>). */
export default function Page(props: PageProps<"/login">) {
  return (
    <Suspense fallback={null}>
      <LoginPage {...props} />
    </Suspense>
  );
}
