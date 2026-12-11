import Link from "next/link";

export default function NotFound() {
  return (
    <main className="grid min-h-svh place-items-center px-4">
      <div className="max-w-sm text-center">
        <p className="text-lg font-bold tracking-tight">
          RIOO <span className="font-normal text-sub">Tracker</span>
        </p>
        <h1 className="mt-4 text-xl font-semibold">Page not found</h1>
        <p className="mt-2 text-sm text-sub">That page doesn&apos;t exist.</p>
        <Link href="/" className="mt-5 inline-block rounded-lg bg-ink px-4 py-2 text-sm font-medium text-white hover:bg-ink/85">
          Go to the dashboard
        </Link>
      </div>
    </main>
  );
}
