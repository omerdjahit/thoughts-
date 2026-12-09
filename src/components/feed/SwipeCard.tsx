"use client";

import { useEffect, useRef, useState } from "react";
import { ThumbsDown, ThumbsUp } from "lucide-react";
import { primaryTopic, rootOf } from "@/lib/content";
import { sound } from "@/lib/sound";
import { TYPE_TONE } from "@/lib/type-style";
import { TYPE_LABEL, type Contribution } from "@/lib/types";
import { useContent } from "@/store/content";
import { useFeedState } from "@/store/feed";
import { TakeMeButton } from "./TakeMeButton";
import { VoteResult } from "./VoteResult";

const DRAG_COMMIT = 24; // sideways drag beyond this decides the side, whatever half you pressed
const WHEEL_COMMIT = 90;

type Side = 1 | -1;

/**
 * A quick-fire argument from the map, as a card you can push. Press down and it tilts
 * toward the side you're on: left half to disagree, right half to agree. Let go to
 * vote. Dragging sideways works too (it decides the side), as do the arrow keys, the
 * buttons and a two-finger trackpad swipe. A "Bring back" button follows every vote.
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
  const setLastSwipe = useFeedState((s) => s.setLastSwipe);

  const card = useRef<HTMLElement>(null);
  const press = useRef<{ x: number; y: number; id: number } | null>(null);
  const leaveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const wheelTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const commitRef = useRef<(v: Side) => void>(() => {});

  // nx, ny: where the pointer is on the card, -1..1 from its centre.
  const [pose, setPose] = useState({ nx: 0, ny: 0, dx: 0, pressed: false, hover: false });
  const [gone, setGone] = useState<Side | 0>(0);
  const [result, setResult] = useState<Side | 0>(0);
  const undo = useFeedState((s) => s.undo);

  const topic = primaryTopic(target);
  const root = topic ? rootOf(topic.id) : undefined;
  const tone = TYPE_TONE[target.type];

  /** Which way a release would vote right now. */
  const intent = (p = pose): Side => (Math.abs(p.dx) > DRAG_COMMIT ? (p.dx > 0 ? 1 : -1) : p.nx >= 0 ? 1 : -1);

  const commit = (v: Side) => {
    if (gone) return;
    const prev = useContent.getState().myVotes[target.id];
    // Voting the way you already voted keeps that vote (the store toggles on repeat taps).
    if (prev !== v && !vote(target.id, v)) {
      setPose({ nx: 0, ny: 0, dx: 0, pressed: false, hover: false }); // sign-in sheet opened; spring back
      return;
    }
    sound.vote(v === 1);
    navigator.vibrate?.(14);
    setLastSwipe({ key: itemKey, thoughtId: target.id, value: v, prev, at: Date.now() });
    setGone(v);
    leaveTimer.current = setTimeout(() => setResult(v), 420);
  };
  useEffect(() => {
    commitRef.current = commit;
  });
  useEffect(() => () => clearTimeout(leaveTimer.current), []);
  // "Bring back": the card returns to its voting state.
  useEffect(() => {
    if (undo?.key !== itemKey) return;
    clearTimeout(leaveTimer.current);
    /* eslint-disable react-hooks/set-state-in-effect */
    setGone(0);
    setResult(0);
    setPose({ nx: 0, ny: 0, dx: 0, pressed: false, hover: false });
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [undo, itemKey]);

  const locate = (e: React.PointerEvent) => {
    const r = card.current!.getBoundingClientRect();
    return {
      nx: Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1)),
      ny: Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height) * 2 - 1)),
    };
  };

  const onDown = (e: React.PointerEvent) => {
    if (gone || (e.pointerType === "mouse" && e.button !== 0)) return;
    press.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* some browsers refuse capture for synthetic pointers; the card still works */
    }
    sound.unlock();
    sound.pop(3);
    navigator.vibrate?.(8);
    setPose({ ...locate(e), dx: 0, pressed: true, hover: true });
  };
  const onMove = (e: React.PointerEvent) => {
    if (gone) return;
    if (!press.current) {
      if (e.pointerType === "mouse") setPose((p) => ({ ...p, ...locate(e), hover: true }));
      return;
    }
    setPose({ ...locate(e), dx: e.clientX - press.current.x, pressed: true, hover: true });
  };
  const release = (cancelled: boolean) => {
    const start = press.current;
    press.current = null;
    if (!start) return;
    const p = pose;
    // A mostly-vertical move is the page scrolling, not a vote.
    const scrolled = Math.abs(p.dx) < 10 && cancelled;
    if (cancelled && scrolled) {
      setPose({ nx: 0, ny: 0, dx: 0, pressed: false, hover: false });
      return;
    }
    commit(intent(p));
  };

  // Two-finger sideways swipe on a laptop trackpad arrives as horizontal wheel events.
  useEffect(() => {
    const el = card.current;
    if (!el) return;
    let acc = 0;
    let done = false;
    const onWheel = (e: WheelEvent) => {
      if (done || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault(); // also stops the browser's back-a-page swipe
      acc -= e.deltaX;
      setPose((p) => ({ ...p, dx: acc, pressed: true, hover: true }));
      clearTimeout(wheelTimer.current);
      if (Math.abs(acc) > WHEEL_COMMIT) {
        done = true;
        commitRef.current(acc > 0 ? 1 : -1);
        return;
      }
      wheelTimer.current = setTimeout(() => {
        acc = 0;
        setPose({ nx: 0, ny: 0, dx: 0, pressed: false, hover: false });
      }, 140);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      el.removeEventListener("wheel", onWheel);
      clearTimeout(wheelTimer.current);
    };
  }, []);

  // Arrow keys work whenever this card is the one on screen.
  const [active, setActive] = useState(false);
  useEffect(() => {
    const el = card.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => setActive(entry.intersectionRatio > 0.6), { threshold: [0, 0.6, 1] });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "TEXTAREA" || t.tagName === "INPUT")) return;
      if (e.key === "ArrowRight") commitRef.current(1);
      if (e.key === "ArrowLeft") commitRef.current(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active]);

  const side = pose.pressed ? intent() : 0;
  const strength = pose.pressed ? Math.min(1, 0.35 + Math.abs(pose.dx) / 120) : 0;
  const tiltY = (pose.pressed ? 11 : 4) * pose.nx;
  const tiltX = (pose.pressed ? -7 : -3) * pose.ny;
  const x = gone ? gone * 760 : pose.dx;
  const transform = gone
    ? `translateX(${x}px) rotateZ(${x / 24}deg) rotateY(${gone * 25}deg)`
    : `translateX(${pose.dx * 0.9}px) rotateZ(${pose.dx / 40}deg) rotateY(${tiltY}deg) rotateX(${tiltX}deg) scale(${pose.pressed ? 0.965 : pose.hover ? 1.012 : 1})`;
  const settle = pose.pressed ? "transform 0.08s linear" : "transform 0.45s cubic-bezier(0.2, 1.3, 0.3, 1)";

  if (result) return <VoteResult target={target} side={result} onNext={() => markAnswered(itemKey)} />;

  return (
    <div className="flex h-full snap-start snap-always overflow-y-auto px-4 py-3 sm:px-8">
      <div className="m-auto flex w-full max-w-md flex-col items-center gap-5 lg:max-w-2xl">
        <div className="w-full" style={{ perspective: "1100px" }}>
          <article
            ref={card}
            tabIndex={0}
            aria-label="Press the left half to disagree, the right half to agree. Or swipe, or press the arrow keys."
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={() => release(false)}
            onPointerCancel={() => release(true)}
            onPointerLeave={() => !press.current && setPose({ nx: 0, ny: 0, dx: 0, pressed: false, hover: false })}
            data-state="live"
            className="feed-card relative w-full cursor-pointer touch-pan-y overscroll-x-contain select-none overflow-hidden p-6 sm:p-8 lg:p-10"
            style={{
              "--tone": tone,
              transform,
              transformStyle: "preserve-3d",
              opacity: gone ? 0 : 1,
              transition: gone ? "transform 0.42s cubic-bezier(0.4, 0, 0.6, 1), opacity 0.42s ease" : `${settle}, opacity 0.2s ease`,
              boxShadow: pose.pressed
                ? "0 6px 20px -12px rgb(0 0 0 / 0.8)"
                : pose.hover
                  ? "0 40px 70px -34px rgb(0 0 0 / 0.75)"
                  : undefined,
            } as React.CSSProperties}
          >
            {/* Which side you're on: the half glows in its colour as you press. */}
            <span
              aria-hidden
              className="pointer-events-none absolute inset-y-0 left-0 w-1/2"
              style={{
                background: "linear-gradient(90deg, color-mix(in oklab, var(--color-disagree) 34%, transparent), transparent)",
                opacity: side === -1 ? strength : 0,
                transition: "opacity 0.15s ease",
              }}
            />
            <span
              aria-hidden
              className="pointer-events-none absolute inset-y-0 right-0 w-1/2"
              style={{
                background: "linear-gradient(270deg, color-mix(in oklab, var(--color-agree) 34%, transparent), transparent)",
                opacity: side === 1 ? strength : 0,
                transition: "opacity 0.15s ease",
              }}
            />
            {/* A soft sheen that follows the pointer, so the card feels curved. */}
            <span
              aria-hidden
              className="pointer-events-none absolute inset-0"
              style={{
                background: `radial-gradient(60% 70% at ${(pose.nx + 1) * 50}% ${(pose.ny + 1) * 50}%, rgb(255 255 255 / ${pose.pressed ? 0.1 : 0.06}), transparent 70%)`,
                opacity: pose.hover ? 1 : 0,
                transition: "opacity 0.25s ease",
              }}
            />
            <span
              aria-hidden
              className="pointer-events-none absolute top-4 left-5 rounded-full border border-disagree/60 bg-ink px-3 py-1 text-xs font-semibold tracking-wider text-disagree uppercase"
              style={{ opacity: side === -1 ? strength : 0, transform: "translateZ(30px)", transition: "opacity 0.15s ease" }}
            >
              Disagree
            </span>
            <span
              aria-hidden
              className="pointer-events-none absolute top-4 right-5 rounded-full border border-agree/60 bg-ink px-3 py-1 text-xs font-semibold tracking-wider text-agree uppercase"
              style={{ opacity: side === 1 ? strength : 0, transform: "translateZ(30px)", transition: "opacity 0.15s ease" }}
            >
              Agree
            </span>

            <div className="relative">
              <p className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-semibold tracking-[0.14em] uppercase">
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
            </div>
          </article>
        </div>

        <div className="flex items-center gap-5">
          <button
            type="button"
            onClick={() => commit(-1)}
            aria-label="Disagree"
            className="flex size-14 items-center justify-center rounded-full border border-disagree/40 text-disagree transition-colors hover:bg-disagree/10"
          >
            <ThumbsDown size={22} aria-hidden />
          </button>
          <p className="max-w-40 text-center text-xs leading-snug text-faint">Press the left or right half, or swipe</p>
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
