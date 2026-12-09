"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { ChevronRight, Flame, Hand, Layers, ZoomIn } from "lucide-react";

const KEY = "thoughts-tour-done";
const STEP_MS = 3400;

const STEPS = [
  {
    icon: Hand,
    title: "Tap a thought",
    body: "Open it to read every perspective, agree, disagree or reply.",
    color: "#A78BFA",
  },
  {
    icon: ZoomIn,
    title: "Pinch or scroll to zoom",
    body: "Drift out to see every topic, or lean in to read the thoughts.",
    color: "#22D3EE",
  },
  {
    icon: Layers,
    title: "Tap a topic to go deeper",
    body: "Sport opens Football, then Leagues, then your club. The +N shows there's more.",
    color: "#34D399",
  },
  {
    icon: Flame,
    title: "Follow the glow",
    body: "Brighter, sparking areas are where the debate is busiest.",
    color: "#F472B6",
  },
];

// Whether the tour has been seen lives in localStorage; read it without a hydration mismatch.
const listeners = new Set<() => void>();
function seen() {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return true;
  }
}
function markSeen() {
  try {
    localStorage.setItem(KEY, "1");
  } catch {}
  listeners.forEach((l) => l());
}
export function useTourDone() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    seen,
    () => true,
  );
}

/**
 * A ten-second welcome on the first visit to Explore: three steps that advance on their
 * own (or with Next), skippable at any time, never shown again once finished or skipped.
 */
export function IntroTour() {
  const done = useTourDone();
  const [step, setStep] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (done || paused) return;
    const t = setTimeout(() => (step < STEPS.length - 1 ? setStep(step + 1) : markSeen()), STEP_MS);
    return () => clearTimeout(t);
  }, [step, paused, done]);

  if (done) return null;
  const s = STEPS[step];
  const Icon = s.icon;
  const last = step === STEPS.length - 1;

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-[calc(var(--bottom-nav,0px)+5rem)] z-20 flex justify-center px-4 md:bottom-24">
      <section
        role="dialog"
        aria-label="Welcome to thoughts?"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        className="tour-card pointer-events-auto w-full max-w-sm rounded-3xl border border-white/10 bg-ink/85 p-5 backdrop-blur-xl"
        style={{ "--tour": s.color } as React.CSSProperties}
      >
        <div className="flex items-start gap-4">
          <div key={step} className="tour-orb grid size-14 shrink-0 place-items-center rounded-full">
            <Icon size={22} aria-hidden />
          </div>
          <div key={`t${step}`} className="tour-text min-w-0">
            <p className="text-[11px] font-semibold tracking-[0.14em] text-faint uppercase">
              Welcome · {step + 1} of {STEPS.length}
            </p>
            <h2 className="mt-1 text-lg leading-tight font-semibold">{s.title}</h2>
            <p className="mt-1 text-sm leading-snug text-muted">{s.body}</p>
          </div>
        </div>

        <div className="mt-4 flex items-center gap-3">
          <div className="flex flex-1 gap-1.5" aria-hidden>
            {STEPS.map((x, i) => (
              <span key={x.title} className="h-1 flex-1 overflow-hidden rounded-full bg-white/10">
                <span
                  key={`${i}-${step}-${paused}`}
                  className={`block h-full rounded-full ${i === step && !paused ? "tour-progress" : ""}`}
                  style={{
                    background: x.color,
                    width: i < step ? "100%" : i === step && paused ? "50%" : i === step ? undefined : "0%",
                    animationDuration: `${STEP_MS}ms`,
                  }}
                />
              </span>
            ))}
          </div>
          <button type="button" onClick={markSeen} className="rounded-full px-3 py-1.5 text-xs text-muted hover:text-white">
            Skip
          </button>
          <button
            type="button"
            onClick={() => (last ? markSeen() : setStep(step + 1))}
            className="flex items-center gap-1 rounded-full bg-lavender-deep px-3.5 py-1.5 text-xs font-semibold shadow-[0_0_18px_-4px_#7c3aed]"
          >
            {last ? "Start exploring" : "Next"}
            {!last && <ChevronRight size={14} aria-hidden />}
          </button>
        </div>
      </section>
    </div>
  );
}
