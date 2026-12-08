"use client";

import { Fragment } from "react";
import { ChevronRight } from "lucide-react";
import { topicsById } from "@/lib/content";
import { topicStyle } from "@/lib/topic-style";
import { useUi } from "@/store/ui";

/**
 * Where you are on the map: All › Sport › Football › Leagues. Tap any level to jump back
 * up to it (deeper levels fold away). Hidden at the overview.
 */
export function Breadcrumbs() {
  const trail = useUi((s) => s.trail);
  const jumpTo = useUi((s) => s.jumpTo);
  if (!trail || !topicsById.has(trail)) return null;

  const chain = [];
  for (let t = topicsById.get(trail); t; t = t.parentId ? topicsById.get(t.parentId) : undefined) chain.unshift(t);
  const color = topicStyle(chain[0].id).color;

  return (
    <nav
      aria-label="Map location"
      className="no-scrollbar pointer-events-auto mx-auto mt-2 flex max-w-full items-center gap-0.5 overflow-x-auto rounded-full border border-ink-line bg-ink/75 px-1.5 py-1 text-xs whitespace-nowrap backdrop-blur"
      style={{ boxShadow: `0 0 22px -10px ${color}` }}
    >
      <button
        type="button"
        onClick={() => jumpTo(null)}
        className="rounded-full px-2.5 py-1 text-muted transition-colors hover:bg-white/5 hover:text-white"
      >
        All
      </button>
      {chain.map((t, i) => {
        const last = i === chain.length - 1;
        return (
          <Fragment key={t.id}>
            <ChevronRight size={12} className="shrink-0 text-faint" aria-hidden />
            {last ? (
              <span aria-current="location" className="rounded-full px-2.5 py-1 font-semibold" style={{ color }}>
                {t.name}
              </span>
            ) : (
              <button
                type="button"
                onClick={() => jumpTo(t.id)}
                className="rounded-full px-2.5 py-1 text-white/80 transition-colors hover:bg-white/5 hover:text-white"
              >
                {t.name}
              </button>
            )}
          </Fragment>
        );
      })}
    </nav>
  );
}
