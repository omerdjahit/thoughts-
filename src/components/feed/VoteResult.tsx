"use client";

import { useMemo } from "react";
import { ArrowDown } from "lucide-react";
import { voteTotals } from "@/lib/content";
import { TYPE_TONE } from "@/lib/type-style";
import { ShareButton } from "@/components/ShareButton";
import { useContent, useVoteCounts } from "@/store/content";
import type { Contribution, VoteValue } from "@/lib/types";

/** The best-argued reply on the other side: the opposing reply with the most agreement behind it. */
function useBestOpposing(target: Contribution, mySide: VoteValue) {
  const thoughtId = target.id;
  const all = useContent((s) => s.contributions);
  const others = useContent((s) => s.otherVotes);
  const mine = useContent((s) => s.myVotes);
  return useMemo(() => {
    let opposing = all.filter((c) => c.parentId === thoughtId && c.stance === -mySide);
    // An argument with no replies of its own: the best sibling on the other side of the same conversation.
    if (!opposing.length && target.parentId && target.stance) {
      opposing = all.filter((c) => c.parentId === target.parentId && c.id !== thoughtId && c.stance === -target.stance!);
    }
    let best: Contribution | undefined;
    let bestScore = -1;
    for (const c of opposing) {
      const agree = voteTotals(c, mine[c.id], others[c.id]).agree;
      const score = agree * 1000 + Math.min(c.body.length, 240);
      if (score > bestScore) {
        best = c;
        bestScore = score;
      }
    }
    return best;
  }, [all, others, mine, target, thoughtId, mySide]);
}

/**
 * After you vote: how everyone else voted (real counts only), the best argument from the
 * other side ("Opposite day"), a share button for the hot take, and a way on to the next card.
 */
export function VoteResult({ target, side, onNext }: { target: Contribution; side: VoteValue; onNext: () => void }) {
  const { agree, disagree } = useVoteCounts(target.id);
  const opposing = useBestOpposing(target, side);
  const total = agree + disagree;
  const pct = total ? Math.round((agree / total) * 100) : 0;
  const tone = TYPE_TONE[target.type];

  return (
    <div className="flex h-full snap-start snap-always overflow-y-auto px-4 py-3 sm:px-8">
      <div className="m-auto flex w-full max-w-md flex-col items-center gap-4 lg:max-w-2xl">
        <article className="feed-card flex w-full flex-col gap-5 p-6 sm:p-8" data-state="live" style={{ "--tone": tone } as React.CSSProperties}>
          <p className="text-[11px] font-semibold tracking-[0.14em] text-faint uppercase">
            You <span className={side === 1 ? "text-agree" : "text-disagree"}>{side === 1 ? "agreed" : "disagreed"}</span>
          </p>
          <p className="text-lg leading-snug font-semibold">{target.body}</p>

          {total > 0 && (
            <div>
              <p className="mb-2 text-sm text-white/80">What everyone thinks</p>
              <div className="flex h-3 w-full overflow-hidden rounded-full bg-white/10" role="img" aria-label={`${pct}% agree, ${100 - pct}% disagree`}>
                <span className="bg-agree transition-[width] duration-700" style={{ width: `${pct}%` }} />
                <span className="bg-disagree" style={{ width: `${100 - pct}%` }} />
              </div>
              <p className="mt-2 flex justify-between text-sm">
                <span className="text-agree">{pct}% agree</span>
                <span className="text-disagree">{100 - pct}% disagree</span>
              </p>
              <p className="mt-1 text-xs text-faint">
                {total} {total === 1 ? "vote" : "votes"}
              </p>
            </div>
          )}

          {opposing && (
            <div className="rounded-2xl border border-ink-line p-4">
              <p className="text-[11px] font-semibold tracking-[0.14em] text-faint uppercase">
                Opposite day: the best case for {side === 1 ? "disagreeing" : "agreeing"}
              </p>
              <p className="mt-2 text-[15px] leading-snug">&ldquo;{opposing.body}&rdquo;</p>
              <p className="mt-1 text-xs text-faint">{opposing.authorName ?? "Anonymous"}</p>
            </div>
          )}
        </article>
        <div className="flex items-center gap-2">
          <ShareButton thought={target} split={total > 0 ? { agree, disagree } : undefined} label="Share this take" />
          <button type="button" onClick={onNext} className="flex items-center gap-1.5 rounded-full bg-white/10 px-4 py-1.5 text-sm font-semibold hover:bg-white/20">
            Next <ArrowDown size={15} aria-hidden />
          </button>
        </div>
      </div>
    </div>
  );
}
