"use client";

import { useState } from "react";
import Link from "next/link";
import { ThoughtMenu } from "@/components/ThoughtMenu";
import { ThoughtMeta } from "@/components/ThoughtMeta";
import { useContent } from "@/store/content";
import { useSocial } from "@/store/social";

/** Your saved thoughts, sorted into collections with ⋯ (on Profile). */
export function SavedThoughts() {
  const contributions = useContent((s) => s.contributions);
  const saved = useContent((s) => s.saved);
  const collections = useSocial((s) => s.collections);
  const [collection, setCollection] = useState<string | null>(null);
  const inCollection = collections.find((c) => c.id === collection);
  const savedThoughts = contributions.filter((c) => saved[c.id] && (!inCollection || inCollection.ids.includes(c.id)));

  return (
    <section aria-labelledby="saved-title">
      <h2 id="saved-title" className="text-lg font-bold">
        Saved thoughts
      </h2>
      {collections.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2" role="radiogroup" aria-label="Collections">
          {[{ id: null as string | null, name: "All saved", n: Object.keys(saved).length }, ...collections.map((c) => ({ id: c.id as string | null, name: c.name, n: c.ids.length }))].map((c) => (
            <button
              key={c.id ?? "all"}
              type="button"
              role="radio"
              aria-checked={collection === c.id}
              onClick={() => setCollection(c.id)}
              className={`rounded-full border px-3 py-1.5 text-sm transition-colors ${
                collection === c.id ? "border-lavender bg-lavender/15 text-white" : "border-ink-line text-muted hover:text-white"
              }`}
            >
              {c.name} <span className="text-faint">{c.n}</span>
            </button>
          ))}
        </div>
      )}
      {savedThoughts.length === 0 ? (
        <p className="mt-2 text-muted">
          {inCollection ? "Nothing in this collection yet. Use ⋯ on a thought to add it." : "Tap Save on any thought to keep it here. Use ⋯ to sort them into collections."}
        </p>
      ) : (
        <ul className="mt-3 space-y-2">
          {savedThoughts.map((c) => (
            <li key={c.id} className="flex items-start gap-2 rounded-2xl bg-white/4 px-4 py-3">
              <Link href={`/explore#${encodeURIComponent(c.id)}`} className="min-w-0 flex-1">
                <ThoughtMeta thought={c} />
                <p className="mt-1">{c.body}</p>
              </Link>
              <ThoughtMenu thought={c} className="-mr-2 shrink-0" />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
