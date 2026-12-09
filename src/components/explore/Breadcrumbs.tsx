"use client";

import { Fragment } from "react";
import { ArrowLeft, ChevronRight, Focus, Hand } from "lucide-react";
import { topicsById } from "@/lib/content";
import { topicStyle } from "@/lib/topic-style";
import { useUi } from "@/store/ui";

/**
 * You are here: a big Back button, then All › Sport › Football › Leagues. Tap any level to
 * jump back up to it (deeper levels fold away). At the overview it says what to do.
 */
export function Breadcrumbs({
  onJump,
  overviewHint = true,
}: { onJump?: (id: string | null) => void; overviewHint?: boolean } = {}) {
  const trail = useUi((s) => s.trail);
  const mapJump = useUi((s) => s.jumpTo);
  const jumpTo = onJump ?? mapJump;
  const setFocus = useUi((s) => s.setFocus);
  if (!trail || !topicsById.has(trail)) {
    if (!overviewHint) return null;
    return (
      <p className="pointer-events-none mt-1.5 flex items-center gap-1.5 rounded-full border border-ink-line bg-ink/60 px-3 py-1 text-[11px] text-muted backdrop-blur md:mt-2 md:py-1.5 md:text-xs">
        <Hand size={13} aria-hidden /> Tap a topic to explore · hold one for options
      </p>
    );
  }

  const chain = [];
  for (let t = topicsById.get(trail); t; t = t.parentId ? topicsById.get(t.parentId) : undefined) chain.unshift(t);
  const color = topicStyle(chain[0].id).color;
  const parent = chain.length > 1 ? chain[chain.length - 2].id : null;

  return (
    <div className="pointer-events-auto mt-1.5 flex max-w-full items-center gap-1.5 md:mt-2 md:gap-2">
      <button
        type="button"
        onClick={() => jumpTo(parent)}
        aria-label={parent ? `Back to ${topicsById.get(parent)!.name}` : "Back to all topics"}
        className="flex shrink-0 items-center gap-1 rounded-full border border-ink-line bg-ink/80 py-1.5 pr-3 pl-2 text-xs font-semibold md:gap-1.5 md:py-2 md:pr-3.5 md:pl-2.5 md:text-sm text-white backdrop-blur transition-colors hover:bg-white/10 active:scale-95"
        style={{ boxShadow: `0 0 22px -10px ${color}` }}
      >
        <ArrowLeft size={16} aria-hidden /> Back
      </button>
      <nav
        // Long trails scroll; keep the level you're on in view.
        ref={(el) => {
          if (el) el.scrollLeft = el.scrollWidth;
        }}
        aria-label="Map location"
        className="no-scrollbar flex min-w-0 items-center gap-0.5 overflow-x-auto rounded-full border border-ink-line bg-ink/75 px-1 py-0.5 text-xs md:px-1.5 md:py-1 whitespace-nowrap backdrop-blur"
        style={{ boxShadow: `0 0 22px -10px ${color}` }}
      >
        <button
          type="button"
          onClick={() => jumpTo(null)}
          className="rounded-full px-2 py-1 md:px-2.5 text-muted transition-colors hover:bg-white/5 hover:text-white"
        >
          All
        </button>
        {chain.map((t, i) => {
          const last = i === chain.length - 1;
          return (
            <Fragment key={t.id}>
              <ChevronRight size={12} className="shrink-0 text-faint" aria-hidden />
              {last ? (
                <span aria-current="location" className="rounded-full px-2 py-1 md:px-2.5 font-semibold" style={{ color }}>
                  {t.name}
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => jumpTo(t.id)}
                  className="rounded-full px-2 py-1 md:px-2.5 text-white/80 transition-colors hover:bg-white/5 hover:text-white"
                >
                  {t.name}
                </button>
              )}
            </Fragment>
          );
        })}
      </nav>
      {!onJump && (
        <button
          type="button"
          onClick={() => setFocus(trail)}
          aria-label={`Focus on ${chain[chain.length - 1].name}`}
          title="Focus: hide everything else"
          className="flex shrink-0 items-center rounded-full border border-ink-line bg-ink/80 p-1.5 text-white/85 md:p-2 backdrop-blur transition-colors hover:bg-white/10"
        >
          <Focus size={16} aria-hidden />
        </button>
      )}
    </div>
  );
}
