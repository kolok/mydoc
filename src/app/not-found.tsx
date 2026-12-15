import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex h-full flex-col items-center justify-center gap-3 text-center">
      <div className="text-5xl">🔍</div>
      <h1 className="text-xl font-semibold">This page does not exist</h1>
      <p className="text-sm text-muted-foreground">It may have been deleted, or you may not have access.</p>
      <Link href="/" className="mt-2 rounded-md bg-primary px-3 py-1.5 text-sm text-primary-foreground">
        Back to home
      </Link>
    </main>
  );
}
