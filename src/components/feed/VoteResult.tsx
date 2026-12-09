"use client";

import { useMemo } from "react";
import { ArrowDown } from "lucide-react";
import { voteTotals } from "@/lib/content";
import { TYPE_TONE } from "@/lib/type-style";
import { ShareButton } from "@/components/ShareButton";
import { useContent, useVoteCounts } from "@/store/content";
import type { Contribution, VoteValue } from "@/lib/types";
import { FeedSlot } from "./FeedSlot";
import { sides, topicOf } from "./scene";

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
  const { color } = topicOf(target);
  const words = sides(target.type);

  return (
    <FeedSlot>
      <div className="m-auto flex w-full max-w-md flex-col items-center gap-6 lg:max-w-2xl" style={{ "--aura": color, "--tone": tone } as React.CSSProperties}>
        <p className={`text-[11px] font-semibold tracking-[0.18em] uppercase ${side === 1 ? "text-agree" : "text-disagree"}`}>
          {target.type === "idea" ? `You said ${side === 1 ? "good" : "bad"} idea` : side === 1 ? "You agreed" : "You disagreed"}
        </p>
        <p className="text-center text-xl leading-snug font-semibold text-balance text-white/90">{target.body}</p>

        {total > 0 && (
          <div className="w-full">
            <p className="mb-3 text-center text-sm text-white/60">What everyone thinks</p>
            <div className="flex items-end justify-between">
              <p className="text-agree">
                <span className="block text-5xl font-semibold tracking-tight [text-shadow:0_0_24px_currentColor]">{pct}%</span>
                <span className="text-sm">{words.yesShort}</span>
              </p>
              <p className="text-right text-disagree">
                <span className="block text-5xl font-semibold tracking-tight [text-shadow:0_0_24px_currentColor]">{100 - pct}%</span>
                <span className="text-sm">{words.noShort}</span>
              </p>
            </div>
            <div className="mt-3 flex h-2.5 w-full gap-1" role="img" aria-label={`${pct}% ${words.yesShort}, ${100 - pct}% ${words.noShort}`}>
              {pct > 0 && <span className="split-bar rounded-full bg-agree text-agree" style={{ width: `${pct}%` }} />}
              {pct < 100 && <span className="split-bar rounded-full bg-disagree text-disagree" style={{ width: `${100 - pct}%`, transformOrigin: "right" }} />}
            </div>
            <p className="mt-2 text-center text-xs text-faint">
              {total} {total === 1 ? "vote" : "votes"}
            </p>
          </div>
        )}

        {opposing && (
          <div className="reply-bubble w-full" style={{ "--aura": side === 1 ? "#FDA4AF" : "#6EE7B7" } as React.CSSProperties}>
            <p className={`text-[11px] font-semibold tracking-[0.14em] uppercase ${side === 1 ? "text-disagree" : "text-agree"}`}>
              Opposite day · the best case for the other side
            </p>
            <p className="mt-2 text-[15px] leading-snug">{opposing.body}</p>
            <p className="mt-1 text-xs text-faint">{opposing.authorName ?? "Anonymous"}</p>
          </div>
        )}
        {side === 1 && <ShareButton thought={target} split={total > 0 ? { agree, disagree } : undefined} prompt />}
        <div className="flex items-center gap-3">
          {side !== 1 && <ShareButton thought={target} split={total > 0 ? { agree, disagree } : undefined} label="Share this take" className="ring-1 ring-white/12" />}
          <button type="button" onClick={onNext} className="flex items-center gap-1.5 rounded-full bg-white px-5 py-2 text-sm font-semibold text-[#12121c] hover:bg-white/90">
            Next <ArrowDown size={15} aria-hidden />
          </button>
        </div>
      </div>
    </FeedSlot>
  );
}
