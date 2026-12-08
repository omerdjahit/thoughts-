"use client";

import { useRef, useState } from "react";
import { ThumbsDown, ThumbsUp } from "lucide-react";
import { primaryTopic, rootOf } from "@/lib/content";
import { TYPE_TONE } from "@/lib/type-style";
import { TYPE_LABEL, type Contribution } from "@/lib/types";
import { useContent } from "@/store/content";
import { useFeedState } from "@/store/feed";
import { TakeMeButton } from "./TakeMeButton";

const THRESHOLD = 90;

/**
 * A quick-fire argument from the map: swipe right to agree, left to disagree
 * (or use the buttons or the arrow keys). A fast alternative to writing a reply.
 */
export function SwipeCard({
  itemKey,
  target,
  parent,
}: {
  itemKey: string;
  target: Contribution;
  parent: Contribution | undefined;
}) {
  const vote = useContent((s) => s.vote);
  const markAnswered = useFeedState((s) => s.markAnswered);
  const [dx, setDx] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [gone, setGone] = useState<1 | -1 | 0>(0);
  const start = useRef<{ x: number; id: number } | null>(null);

  const topic = primaryTopic(target);
  const root = topic ? rootOf(topic.id) : undefined;
  const tone = TYPE_TONE[target.type];

  const commit = (v: 1 | -1) => {
    // Swiping the way you already voted keeps that vote (the store toggles on repeat taps).
    if (useContent.getState().myVotes[target.id] !== v && !vote(target.id, v)) {
      setDx(0); // not signed in: the sign-in sheet opens, the card springs back
      return;
    }
    setGone(v);
    setTimeout(() => markAnswered(itemKey), 380);
  };

  const onDown = (e: React.PointerEvent) => {
    if (gone) return;
    start.current = { x: e.clientX, id: e.pointerId };
    if (e.pointerType === "mouse") e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onMove = (e: React.PointerEvent) => {
    if (!start.current || gone) return;
    const d = e.clientX - start.current.x;
    if (Math.abs(d) > 6) setDragging(true);
    setDx(d);
  };
  const onUp = () => {
    if (!start.current) return;
    start.current = null;
    setDragging(false);
    if (Math.abs(dx) > THRESHOLD) commit(dx > 0 ? 1 : -1);
    else setDx(0);
  };

  const x = gone ? gone * 700 : dx;
  const p = Math.min(Math.abs(dx) / THRESHOLD, 1);

  return (
    <div className="flex h-full snap-start snap-always overflow-y-auto px-4 py-3 sm:px-8">
      <div className="m-auto flex w-full max-w-md flex-col items-center gap-5 lg:max-w-2xl">
        <article
          tabIndex={0}
          aria-label="Swipe right to agree, left to disagree. Or press the arrow keys."
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          onKeyDown={(e) => {
            if (e.key === "ArrowRight") commit(1);
            if (e.key === "ArrowLeft") commit(-1);
          }}
          data-state="live"
          className="feed-card relative w-full cursor-grab touch-pan-y select-none p-6 active:cursor-grabbing sm:p-8 lg:p-10"
          style={{
            "--tone": tone,
            transform: `translateX(${x}px) rotate(${x / 22}deg)`,
            opacity: gone ? 0 : 1,
            transition: dragging ? "none" : "transform 0.38s cubic-bezier(0.2, 0.8, 0.2, 1), opacity 0.38s ease",
          } as React.CSSProperties}
        >
          <span
            aria-hidden
            className="pointer-events-none absolute -top-3 left-6 rounded-full border border-agree/60 bg-ink px-3 py-1 text-xs font-semibold tracking-wider text-agree uppercase"
            style={{ opacity: dx > 0 ? p : 0 }}
          >
            Agree
          </span>
          <span
            aria-hidden
            className="pointer-events-none absolute -top-3 right-6 rounded-full border border-disagree/60 bg-ink px-3 py-1 text-xs font-semibold tracking-wider text-disagree uppercase"
            style={{ opacity: dx < 0 ? p : 0 }}
          >
            Disagree
          </span>

          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-semibold tracking-[0.14em] uppercase">
            <span className="flex items-center gap-1.5" style={{ color: tone }}>
              <span className="size-1.5 rounded-full" style={{ background: tone }} aria-hidden />
              {TYPE_LABEL[target.type]}
            </span>
            <span className="text-faint">{root?.name}</span>
          </p>
          {parent && (
            <p className="mt-4 line-clamp-2 border-l-2 border-white/15 pl-3 text-sm leading-snug text-muted">
              <span className="text-faint">Replying to: </span>
              {parent.body}
            </p>
          )}
          <p className="mt-4 text-xl leading-snug font-semibold sm:text-2xl lg:text-3xl">{target.body}</p>
          <p className="mt-4 text-xs text-faint">{target.authorName ?? "Anonymous"}</p>
        </article>

        <div className="flex items-center gap-6">
          <button
            type="button"
            onClick={() => commit(-1)}
            aria-label="Disagree"
            className="flex size-14 items-center justify-center rounded-full border border-disagree/40 text-disagree transition-colors hover:bg-disagree/10"
          >
            <ThumbsDown size={22} aria-hidden />
          </button>
          <p className="text-xs text-faint">Swipe or tap</p>
          <button
            type="button"
            onClick={() => commit(1)}
            aria-label="Agree"
            className="flex size-14 items-center justify-center rounded-full border border-agree/40 text-agree transition-colors hover:bg-agree/10"
          >
            <ThumbsUp size={22} aria-hidden />
          </button>
        </div>
        <TakeMeButton thoughtId={target.id} />
      </div>
    </div>
  );
}
