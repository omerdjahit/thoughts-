"use client";

import { useRef, useState } from "react";
import { sides } from "./scene";
import type { ContributionType } from "@/lib/types";

/** How far sideways you drag before letting go counts as a vote (same as the Quick take card). */
const DRAG_COMMIT = 70;
const DRAG_SHOW = 12;

type Side = 1 | -1;
const REST = { nx: 0, ny: 0, dx: 0, pressed: false, hover: false };

/** Presses that start on a control (a button, a link, the reply box) never move the card. */
const isControl = (t: EventTarget | null) =>
  t instanceof Element && !!t.closest("button, a, input, textarea, select, label, [role='menu'], [role='menuitem']");

/**
 * The For You card: one solid card in the middle of the screen that leans towards your
 * pointer in 3D, with a soft sheen that follows it, and can be grabbed and dragged.
 * The motion is the one from the Quick take card. When `onThrow` is given, dragging it
 * left or right far enough votes (the card springs back); otherwise it just springs back.
 * The card's colour comes from its type: --tone (question, perspective or idea).
 */
export function TiltCard({
  type,
  tone,
  aura,
  onThrow,
  className = "",
  children,
}: {
  type?: ContributionType;
  tone: string;
  aura: string;
  onThrow?: (side: Side) => void;
  className?: string;
  children: React.ReactNode;
}) {
  const card = useRef<HTMLElement>(null);
  const press = useRef<{ x: number; y: number } | null>(null);
  const [pose, setPose] = useState(REST);
  const [knock, setKnock] = useState(0);
  const words = type ? sides(type) : null;

  const locate = (e: React.PointerEvent) => {
    const r = card.current!.getBoundingClientRect();
    return {
      nx: Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1)),
      ny: Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height) * 2 - 1)),
    };
  };

  const onDown = (e: React.PointerEvent) => {
    if ((e.pointerType === "mouse" && e.button !== 0) || isControl(e.target)) return;
    press.current = { x: e.clientX, y: e.clientY };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* some browsers refuse capture for synthetic pointers; the card still works */
    }
    setPose({ ...locate(e), dx: 0, pressed: true, hover: true });
  };
  const onMove = (e: React.PointerEvent) => {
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
    // Cancelled means the browser took the touch to scroll the feed: never a vote.
    if (!cancelled && onThrow && Math.abs(pose.dx) > DRAG_COMMIT) {
      onThrow(pose.dx > 0 ? 1 : -1);
      setKnock((k) => k + 1);
    }
    setPose(REST);
  };

  const throwable = !!onThrow;
  // Cards you can't vote on still follow your finger, just more stiffly.
  const pull = throwable ? 0.9 : 0.35;
  const side: Side | 0 = throwable && pose.pressed && Math.abs(pose.dx) > DRAG_SHOW ? (pose.dx > 0 ? 1 : -1) : 0;
  const strength = pose.pressed ? Math.min(1, Math.abs(pose.dx) / DRAG_COMMIT) : 0;
  const tiltY = (pose.pressed ? 4 : 3) * pose.nx;
  const tiltX = (pose.pressed ? -3 : -2) * pose.ny;
  const dx = pose.dx * pull;
  const transform = `translateX(${dx}px) rotateZ(${dx / 40}deg) rotateY(${tiltY}deg) rotateX(${tiltX}deg) scale(${pose.pressed ? 0.985 : pose.hover ? 1.008 : 1})`;
  const settle = pose.pressed ? "transform 0.08s linear" : "transform 0.45s cubic-bezier(0.2, 1.3, 0.3, 1)";

  return (
    <div className="w-full" style={{ perspective: "1100px" }}>
      <article
        ref={card}
        data-tilt-card
        data-type={type}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={() => release(false)}
        onPointerCancel={() => release(true)}
        onPointerLeave={() => !press.current && setPose(REST)}
        className={`scene-card type-card relative w-full touch-pan-y select-none ${className}`}
        style={
          {
            "--tone": tone,
            "--aura": aura,
            transform,
            transformStyle: "preserve-3d",
            transition: settle,
            boxShadow: pose.pressed ? "0 6px 20px -12px rgb(0 0 0 / 0.8)" : pose.hover ? "0 40px 70px -34px rgb(0 0 0 / 0.75)" : undefined,
          } as React.CSSProperties
        }
      >
        {/* Light layers, clipped to the card's corners without clipping its menus. */}
        <span aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
          {throwable && (
            <>
              <span
                className="absolute inset-y-0 left-0 w-1/2"
                style={{
                  background: "linear-gradient(90deg, color-mix(in oklab, var(--color-disagree) 34%, transparent), transparent)",
                  opacity: side === -1 ? strength : 0,
                  transition: "opacity 0.15s ease",
                }}
              />
              <span
                className="absolute inset-y-0 right-0 w-1/2"
                style={{
                  background: "linear-gradient(270deg, color-mix(in oklab, var(--color-agree) 34%, transparent), transparent)",
                  opacity: side === 1 ? strength : 0,
                  transition: "opacity 0.15s ease",
                }}
              />
            </>
          )}
          {/* A soft sheen that follows the pointer, so the card feels curved. */}
          <span
            className="absolute inset-0"
            style={{
              background: `radial-gradient(60% 70% at ${(pose.nx + 1) * 50}% ${(pose.ny + 1) * 50}%, rgb(255 255 255 / ${pose.pressed ? 0.1 : 0.06}), transparent 70%)`,
              opacity: pose.hover ? 1 : 0,
              transition: "opacity 0.25s ease",
            }}
          />
          {knock > 0 && <span key={knock} className="tilt-knock absolute inset-0" />}
        </span>
        {words && throwable && (
          <>
            <span
              aria-hidden
              className="pointer-events-none absolute -top-3 left-5 z-10 rounded-full border border-disagree/60 bg-ink px-3 py-1 text-xs font-semibold tracking-wider text-disagree uppercase"
              style={{ opacity: side === -1 ? strength : 0, transform: "translateZ(30px)", transition: "opacity 0.15s ease" }}
            >
              {words.no}
            </span>
            <span
              aria-hidden
              className="pointer-events-none absolute -top-3 right-5 z-10 rounded-full border border-agree/60 bg-ink px-3 py-1 text-xs font-semibold tracking-wider text-agree uppercase"
              style={{ opacity: side === 1 ? strength : 0, transform: "translateZ(30px)", transition: "opacity 0.15s ease" }}
            >
              {words.yes}
            </span>
          </>
        )}
        <div className="relative">{children}</div>
      </article>
    </div>
  );
}
