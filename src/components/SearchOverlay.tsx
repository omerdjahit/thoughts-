"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Search, X } from "lucide-react";
import { useUi } from "@/store/ui";
import { useContent } from "@/store/content";
import { SEED, rootOf } from "@/lib/content";
import { topicStyle } from "@/lib/topic-style";
import { ThoughtMeta } from "./ThoughtMeta";

/** Search returns topics and thoughts. (Focusing the result on the map arrives with the map engine.) */
export function SearchOverlay() {
  const open = useUi((s) => s.searchOpen);
  const setOpen = useUi((s) => s.setSearchOpen);
  const contributions = useContent((s) => s.contributions);
  const [q, setQ] = useState("");
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    input.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, setOpen]);

  const results = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (term.length < 2) return { topics: [], thoughts: [] };
    return {
      topics: SEED.topics.filter((t) => t.name.toLowerCase().includes(term)).slice(0, 8),
      thoughts: contributions
        .filter((c) => !c.parentId && c.body.toLowerCase().includes(term))
        .slice(0, 12),
    };
  }, [q, contributions]);

  if (!open) return null;

  const close = () => {
    setOpen(false);
    setQ("");
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Search"
      className="fixed inset-0 z-50 flex justify-center bg-ink/80 px-4 pt-[max(1rem,env(safe-area-inset-top))] backdrop-blur-md"
      onClick={close}
    >
      <div className="w-full max-w-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-3 rounded-2xl border border-ink-line bg-ink-raised px-4 py-3">
          <Search size={18} className="text-muted" aria-hidden />
          <input
            ref={input}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search topics and thoughts"
            className="flex-1 bg-transparent text-base outline-none placeholder:text-faint"
          />
          <button type="button" onClick={close} aria-label="Close search" className="text-muted hover:text-white">
            <X size={18} />
          </button>
        </div>

        <div className="no-scrollbar mt-3 max-h-[75dvh] space-y-5 overflow-y-auto pb-8">
          {results.topics.length > 0 && (
            <section>
              <h2 className="mb-2 px-1 text-xs font-semibold tracking-widest text-faint uppercase">Topics</h2>
              <div className="flex flex-wrap gap-2">
                {results.topics.map((t) => {
                  const root = rootOf(t.id);
                  return (
                    <Link
                      key={t.id}
                      href={`/explore#${t.id}`}
                      onClick={close}
                      className="rounded-full border px-3 py-1.5 text-sm"
                      style={{ borderColor: topicStyle(root?.id).color }}
                    >
                      {t.name}
                      {root && root.id !== t.id && <span className="text-faint"> · {root.name}</span>}
                    </Link>
                  );
                })}
              </div>
            </section>
          )}
          {results.thoughts.length > 0 && (
            <section>
              <h2 className="mb-2 px-1 text-xs font-semibold tracking-widest text-faint uppercase">Thoughts</h2>
              <ul className="space-y-2">
                {results.thoughts.map((c) => (
                  <li key={c.id}>
                    <Link
                      href={`/explore#${c.topicIds[0]}`}
                      onClick={close}
                      className="block rounded-2xl bg-white/4 px-4 py-3 hover:bg-white/8"
                    >
                      <ThoughtMeta thought={c} />
                      <p className="mt-1">{c.body}</p>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {q.trim().length >= 2 && !results.topics.length && !results.thoughts.length && (
            <p className="px-1 text-muted">Nothing yet. Maybe it&apos;s a thought worth sharing?</p>
          )}
        </div>
      </div>
    </div>
  );
}
