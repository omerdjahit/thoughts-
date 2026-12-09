"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { CornerDownLeft, MessageCircle, Search, X } from "lucide-react";
import { useUi } from "@/store/ui";
import { useContent } from "@/store/content";
import { useMapShape } from "@/store/map-shape";
import { SEED, rootOf, topicsById } from "@/lib/content";
import { topicStyle } from "@/lib/topic-style";
import type { Contribution, Topic } from "@/lib/types";
import { ThoughtMeta } from "./ThoughtMeta";

type Result = { kind: "topic"; topic: Topic; score: number } | { kind: "thought"; c: Contribution; score: number };

/** "Sport › Football › VAR" */
function pathOf(t: Topic): string {
  const names: string[] = [];
  for (let x: Topic | undefined = t; x; x = x.parentId ? topicsById.get(x.parentId) : undefined) names.unshift(x.name);
  return names.join(" › ");
}

const words = (s: string) => s.toLowerCase().split(/[^a-z0-9']+/).filter(Boolean);

/**
 * Search everything: topics at any depth, thoughts and replies. Picking a result closes
 * search and flies the map straight to it, opening every level (and conversation) on the way.
 */
export function SearchOverlay() {
  const open = useUi((s) => s.searchOpen);
  const setOpen = useUi((s) => s.setSearchOpen);
  const showOnMap = useUi((s) => s.showOnMap);
  const contributions = useContent((s) => s.contributions);
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!open) return;
    input.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, setOpen]);

  const results = useMemo<Result[]>(() => {
    const terms = words(q);
    if (!terms.length || q.trim().length < 2) return [];
    const out: Result[] = [];
    for (const t of SEED.topics) {
      const name = t.name.toLowerCase();
      const path = pathOf(t).toLowerCase();
      if (!terms.every((w) => path.includes(w))) continue;
      const full = q.trim().toLowerCase();
      let score = name === full ? 100 : name.startsWith(full) ? 70 : name.includes(full) ? 50 : 30;
      score -= pathOf(t).split("›").length; // shallower first
      out.push({ kind: "topic", topic: t, score });
    }
    for (const c of contributions) {
      const body = c.body.toLowerCase();
      if (!terms.every((w) => body.includes(w))) continue;
      const bodyWords = new Set(words(c.body));
      const whole = terms.filter((w) => bodyWords.has(w)).length; // whole-word hits beat partial ones
      out.push({ kind: "thought", c, score: 10 + whole * 4 + (c.parentId ? 0 : 3) });
    }
    return out.sort((a, b) => b.score - a.score).slice(0, 40);
  }, [q, contributions]);

  const topics = results.filter((r) => r.kind === "topic").slice(0, 8);
  const thoughts = results.filter((r) => r.kind === "thought").slice(0, 20);
  const ordered = [...topics, ...thoughts];

  // Something to tap before typing: the biggest areas of the map.
  const suggestions = useMemo(() => {
    const count = new Map<string, number>();
    for (const c of contributions) if (!c.parentId) for (const t of c.topicIds) count.set(t, (count.get(t) ?? 0) + 1);
    return SEED.topics
      .filter((t) => t.parentId)
      .sort((a, b) => (count.get(b.id) ?? 0) - (count.get(a.id) ?? 0))
      .slice(0, 10);
  }, [contributions]);

  if (!open) return null;

  const close = () => {
    setOpen(false);
    setQ("");
    setActive(0);
  };

  const go = (id: string) => {
    // If it (or a topic it sits in) was hidden, bring it back: you asked for it.
    const shape = useMapShape.getState();
    const c = contributions.find((x) => x.id === id);
    const root = c?.rootId ? contributions.find((x) => x.id === c.rootId) : c;
    const ids = [id, ...(root ? [root.id, ...root.topicIds] : []), ...ancestorsOf(id)];
    for (const h of ids) if (shape.hidden[h]) shape.unhide(h);
    close();
    showOnMap(id);
    if (pathname !== "/explore") router.push("/explore");
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, ordered.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === "Enter" && ordered[active]) {
      e.preventDefault();
      const r = ordered[active];
      go(r.kind === "topic" ? r.topic.id : r.c.id);
    }
  };
  const isActive = (r: Result) => ordered[active] === r;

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
            onChange={(e) => {
              setQ(e.target.value);
              setActive(0);
            }}
            onKeyDown={onKeyDown}
            placeholder="Search topics and thoughts"
            aria-label="Search topics and thoughts"
            className="flex-1 bg-transparent text-base outline-none placeholder:text-faint"
          />
          <button type="button" onClick={close} aria-label="Close search" className="text-muted hover:text-white">
            <X size={18} />
          </button>
        </div>

        <div className="no-scrollbar mt-3 max-h-[78dvh] space-y-5 overflow-y-auto pb-8">
          {q.trim().length < 2 && (
            <section>
              <h2 className="mb-2 px-1 text-xs font-semibold tracking-widest text-faint uppercase">Jump to</h2>
              <div className="flex flex-wrap gap-2">
                {suggestions.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => go(t.id)}
                    className="rounded-full border px-3 py-1.5 text-sm transition-colors hover:bg-white/5"
                    style={{ borderColor: topicStyle(rootOf(t.id)?.id).color }}
                  >
                    {t.name}
                    <span className="text-faint"> · {rootOf(t.id)?.name}</span>
                  </button>
                ))}
              </div>
            </section>
          )}
          {topics.length > 0 && (
            <section>
              <h2 className="mb-2 px-1 text-xs font-semibold tracking-widest text-faint uppercase">Topics</h2>
              <ul className="space-y-1">
                {topics.map((r) =>
                  r.kind === "topic" ? (
                    <li key={r.topic.id}>
                      <button
                        type="button"
                        onClick={() => go(r.topic.id)}
                        className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-white/8 ${isActive(r) ? "bg-white/8" : ""}`}
                      >
                        <span
                          aria-hidden
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ background: topicStyle(rootOf(r.topic.id)?.id).color }}
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block font-semibold">{r.topic.name}</span>
                          <span className="block truncate text-xs text-faint">{pathOf(r.topic)}</span>
                        </span>
                        {isActive(r) && <CornerDownLeft size={15} className="text-faint" aria-hidden />}
                      </button>
                    </li>
                  ) : null,
                )}
              </ul>
            </section>
          )}
          {thoughts.length > 0 && (
            <section>
              <h2 className="mb-2 px-1 text-xs font-semibold tracking-widest text-faint uppercase">Thoughts</h2>
              <ul className="space-y-2">
                {thoughts.map((r) =>
                  r.kind === "thought" ? (
                    <li key={r.c.id}>
                      <button
                        type="button"
                        onClick={() => go(r.c.id)}
                        className={`block w-full rounded-2xl px-4 py-3 text-left transition-colors hover:bg-white/8 ${isActive(r) ? "bg-white/8" : "bg-white/4"}`}
                      >
                        {r.c.parentId ? (
                          <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.12em] text-muted uppercase">
                            <MessageCircle size={12} aria-hidden /> Reply
                          </p>
                        ) : (
                          <ThoughtMeta thought={r.c} />
                        )}
                        <p className="mt-1">{r.c.body}</p>
                      </button>
                    </li>
                  ) : null,
                )}
              </ul>
            </section>
          )}
          {q.trim().length >= 2 && !results.length && (
            <p className="px-1 text-muted">Nothing yet. Maybe it&apos;s a thought worth sharing?</p>
          )}
        </div>
      </div>
    </div>
  );
}

function ancestorsOf(id: string): string[] {
  const out: string[] = [];
  for (let t = topicsById.get(id); t?.parentId; t = topicsById.get(t.parentId)) out.push(t.parentId);
  return out;
}
