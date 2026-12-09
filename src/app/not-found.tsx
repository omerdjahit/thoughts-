import Link from "next/link";
import { Logo } from "@/components/Logo";

export default function NotFound() {
  return (
    <main className="ambient flex h-dvh flex-col items-center justify-center gap-4 px-8 text-center">
      <Logo className="text-3xl" />
      <h1 className="mt-4 text-xl font-semibold">This page wandered off.</h1>
      <p className="max-w-sm text-sm text-muted">The link may be old, or the thought has moved. Plenty more to explore on the map.</p>
      <Link
        href="/explore"
        className="mt-2 rounded-full bg-lavender-deep px-5 py-2.5 text-sm font-semibold text-white hover:bg-lavender-deep/85"
      >
        Go to Explore
      </Link>
    </main>
  );
}
