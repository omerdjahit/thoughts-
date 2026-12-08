"use client"; // Error boundaries must be Client Components

import { useEffect } from "react";
import Link from "next/link";

/** Friendly fallback if a tab crashes. The header and tabs stay, so people can move on. */
export default function TabError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div role="alert" className="flex h-full flex-col items-center justify-center gap-4 px-8 text-center">
      <p className="text-4xl text-lavender" aria-hidden>
        ?
      </p>
      <h1 className="text-xl font-semibold">That thought got tangled.</h1>
      <p className="max-w-sm text-sm text-muted">Something went wrong on this screen. Try again, or head back to the map.</p>
      <div className="flex gap-3">
        <button
          type="button"
          onClick={() => retry()}
          className="rounded-full bg-lavender-deep px-5 py-2.5 text-sm font-semibold text-white hover:bg-lavender-deep/85"
        >
          Try again
        </button>
        <Link href="/explore" className="rounded-full border border-ink-line px-5 py-2.5 text-sm font-semibold text-muted hover:text-white">
          Back to Explore
        </Link>
      </div>
    </div>
  );
}
