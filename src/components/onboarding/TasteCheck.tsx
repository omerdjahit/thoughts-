"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Check, Ear, HelpCircle, Scale, Sparkles, Swords } from "lucide-react";
import { rootTopics } from "@/lib/content";
import { quickTakes, TAKES, THINKERS, type Thinker } from "@/lib/onboarding";
import { sound } from "@/lib/sound";
import { topicStyle } from "@/lib/topic-style";
import { TYPE_TONE } from "@/lib/type-style";
import type { Contribution } from "@/lib/types";
import { DEFAULT_FOLLOWS, useContent } from "@/store/content";
import { useFeedState } from "@/store/feed";
import { useOnboarding } from "@/store/onboarding";
import { SceneMeta, sides, topicOf } from "../feed/scene";
import { TiltCard } from "../feed/TiltCard";

type Step = "topics" | "takes" | "style" | "done";

/** One segment per tap-screen: topics, each quick take, how you argue. */
const SEGMENTS = 1 + TAKES + 1;

const THINKER_ICON = { debater: Swords, curious: HelpCircle, bridge: Scale, listener: Ear } as const;

/** Start from what they follow, unless it's still the starter set. */
function startingRoots(): string[] {
  const follows = Object.keys(useContent.getState().followedTopics);
  if (follows.sort().join() === [...DEFAULT_FOLLOWS].sort().join()) return [];
  return rootTopics.filter((t) => follows.includes(t.id)).map((t) => t.id);
}

/**
 * The taste check: three quick screens of taps, about 20 seconds. Pick the territories
 * that pull you in, swipe or tap on four quick takes from them (real votes, so For You
 * and the thinking profile learn from them), then say how you argue. Ends on a little
 * "your taste" card. Skippable at every step.
 */
export function TasteCheck({ onDone, onSkip }: { onDone: () => void; onSkip: () => void }) {
  const [step, setStep] = useState<Step>("topics");
  const [roots, setRoots] = useState<string[]>(startingRoots);
  const [takes, setTakes] = useState<Contribution[]>([]);
  const [i, setI] = useState(0);
  const [votes, setVotes] = useState<Record<string, 1 | -1>>({});
  const [thinker, setThinker] = useState<Thinker | null>(null);

  const toggle = (id: string) => setRoots((r) => (r.includes(id) ? r.filter((x) => x !== id) : [...r, id]));

  const toTakes = () => {
    const follows = Object.fromEntries(roots.map((r) => [r, true as const]));
    useContent.getState().setFollows(follows);
    setTakes(quickTakes(roots));
    setI(0);
    setStep("takes");
  };

  const react = (card: Contribution, v: 1 | -1 | 0) => {
    if (v) {
      const prev = useContent.getState().myVotes[card.id];
      if (prev !== v) useContent.getState().vote(card.id, v);
      useFeedState.getState().learn(card, "vote");
      setVotes((s) => ({ ...s, [card.id]: v }));
    } else useFeedState.getState().learn(card, "skip");
    if (i + 1 >= takes.length) setStep("style");
    else setI(i + 1);
  };

  const choose = (t: Thinker) => {
    setThinker(t);
    useOnboarding.getState().setThinker(t);
    setTimeout(() => setStep("done"), 280);
  };

  const done = step === "topics" ? 0 : step === "takes" ? 1 + i : step === "style" ? 1 + TAKES : SEGMENTS;

  return (
    <div role="dialog" aria-modal="true" aria-label="Your taste check" className="onboard-screen fixed inset-0 z-[85] overflow-hidden bg-ink">
      <div aria-hidden className="feed-sky">
        <span className="feed-sky-glow" />
      </div>
      <div className="relative mx-auto flex h-full w-full max-w-md flex-col px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        {step !== "done" && (
          <header className="shrink-0">
            <div className="flex items-center justify-between gap-3">
              <p className="text-[11px] font-semibold tracking-[0.16em] text-white/55 uppercase">
                Taste check<span className="text-lavender"> ·</span> {step === "topics" ? "1" : step === "takes" ? "2" : "3"} of 3
              </p>
              <button
                type="button"
                onClick={onSkip}
                className="-my-1 rounded-full px-3.5 py-1.5 text-sm font-semibold text-white/60 ring-1 ring-white/12 transition-colors hover:text-white"
              >
                Skip for now
              </button>
            </div>
            <div className="mt-3 flex gap-1" aria-hidden>
              {Array.from({ length: SEGMENTS }, (_, k) => (
                <span
                  key={k}
                  className="h-1 flex-1 rounded-full transition-colors duration-300"
                  style={{ background: k < done ? "#a78bfa" : k === done ? "rgb(167 139 250 / 0.45)" : "rgb(255 255 255 / 0.1)" }}
                />
              ))}
            </div>
          </header>
        )}

        {step === "topics" && <Topics roots={roots} toggle={toggle} onNext={toTakes} />}
        {step === "takes" && takes[i] && (
          <Takes key={takes[i].id} card={takes[i]} n={i} total={takes.length} next={takes[i + 1]} onReact={(v) => react(takes[i], v)} />
        )}
        {step === "style" && <Style chosen={thinker} onChoose={choose} />}
        {step === "done" && <Done roots={roots} votes={votes} thinker={thinker} onDone={onDone} />}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ 1. topics */

/** The map's luminous orb, in CSS: lit when picked, a tinted glass ring when not. */
function orb(color: string, on: boolean): React.CSSProperties {
  return on
    ? {
        background: `radial-gradient(circle at 34% 28%, color-mix(in oklab, ${color} 55%, white), ${color} 52%, color-mix(in oklab, ${color} 62%, #14122a))`,
        boxShadow: `0 0 28px -4px ${color}, inset 0 -6px 14px -6px rgba(0,0,0,.45)`,
        color: "white",
      }
    : {
        background: `color-mix(in oklab, ${color} 12%, #14122a)`,
        boxShadow: `inset 0 0 0 1.5px color-mix(in oklab, ${color} 55%, transparent)`,
        color: "rgba(255,255,255,.82)",
      };
}

const primaryBtn =
  "flex w-full items-center justify-center gap-2 rounded-full bg-lavender-deep px-5 py-3.5 font-semibold shadow-[0_0_30px_-8px_#a78bfa] transition-[opacity,transform] active:scale-[0.98] disabled:opacity-40";

function Topics({ roots, toggle, onNext }: { roots: string[]; toggle: (id: string) => void; onNext: () => void }) {
  const n = roots.length;
  return (
    <>
      <div className="mt-6 shrink-0">
        <h1 className="text-[1.9rem] leading-[1.1] font-bold tracking-[-0.01em]">
          What pulls you in<span className="text-lavender">?</span>
        </h1>
        <p className="mt-1.5 text-[15px] text-white/60">Tap a few. Three quick screens, about 20 seconds.</p>
      </div>
      <div className="-mx-5 flex min-h-0 flex-1 flex-col overflow-y-auto px-5">
        <ul className="my-auto grid w-full grid-cols-3 place-items-center gap-x-2 gap-y-2.5 pt-3 pb-6">
          {rootTopics.map((t, k) => {
            const on = roots.includes(t.id);
            const color = topicStyle(t.id).color;
            return (
              <li key={t.id} className={k % 3 === 1 ? "translate-y-4" : ""}>
                <span className="ob-orb-in block" style={{ animationDelay: `${k * 30}ms` }}>
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => {
                    toggle(t.id);
                    navigator.vibrate?.(8);
                  }}
                  className="ob-orb relative grid size-[min(25vw,12.5dvh,6.2rem)] place-items-center rounded-full p-1.5 text-center leading-tight font-semibold"
                  style={{ ...orb(color, on), fontSize: t.name.length > 10 ? 12 : 13.5 }}
                >
                  {t.name}
                  {on && (
                    <span className="ob-tick absolute -top-0.5 -right-0.5 grid size-6 place-items-center rounded-full bg-white text-ink shadow" aria-hidden>
                      <Check size={14} strokeWidth={3} />
                    </span>
                  )}
                </button>
                </span>
              </li>
            );
          })}
        </ul>
      </div>
      <div className="shrink-0 pt-2">
        <button type="button" disabled={!n} onClick={onNext} className={primaryBtn}>
          {n ? (
            <>
              Next <span className="opacity-70">· {n} picked</span> <ArrowRight size={16} aria-hidden />
            </>
          ) : (
            "Tap at least one"
          )}
        </button>
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ 2. quick takes */

function Takes({
  card,
  n,
  total,
  next,
  onReact,
}: {
  card: Contribution;
  n: number;
  total: number;
  next?: Contribution;
  onReact: (v: 1 | -1 | 0) => void;
}) {
  const [gone, setGone] = useState<1 | -1 | 0 | null>(null);
  const tone = TYPE_TONE[card.type];
  const words = sides(card.type);
  const { color } = topicOf(card);

  const go = (v: 1 | -1 | 0) => {
    if (gone !== null) return;
    if (v) {
      sound.knock(v === 1);
      navigator.vibrate?.(10);
    }
    setGone(v);
  };
  useEffect(() => {
    if (gone === null) return;
    const t = setTimeout(() => onReact(gone), 320);
    return () => clearTimeout(t);
  }, [gone]); // eslint-disable-line react-hooks/exhaustive-deps

  // Arrow keys work too, like the For You feed.
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") go(1);
      else if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });

  const fly = gone === 1 ? "ob-fly-right" : gone === -1 ? "ob-fly-left" : gone === 0 ? "ob-fly-up" : "";

  return (
    <>
      <div className="mt-6 shrink-0">
        <h1 className="text-[1.9rem] leading-[1.1] font-bold tracking-[-0.01em]">Quick takes</h1>
        <p className="mt-1.5 text-[15px] text-white/60">
          {n === 0 ? "Swipe right to agree, left to disagree. Or tap." : `${total - n} to go. Go with your gut.`}
        </p>
      </div>

      <div className="relative flex min-h-0 flex-1 items-center py-5">
        {/* the next card, waiting underneath */}
        {next && (
          <div
            aria-hidden
            className="type-card absolute inset-x-3 top-1/2 h-[min(46dvh,22rem)] -translate-y-[46%] scale-[0.94] rounded-[2rem] opacity-50"
            style={{ "--tone": TYPE_TONE[next.type] } as React.CSSProperties}
          />
        )}
        <div className={`ob-take-in relative w-full ${fly}`}>
          <TiltCard type={card.type} tone={tone} aura={color} onThrow={(v) => go(v)} className="px-6 pt-6 pb-6">
            <div className="flex min-h-[min(46dvh,22rem)] flex-col gap-5">
              <SceneMeta thought={card} />
              <div className="flex flex-1 flex-col justify-center">
                <p className="text-[1.65rem] leading-[1.18] font-semibold tracking-[-0.01em] text-balance">{card.body}</p>
              </div>
              <div className="flex gap-3">
                {([-1, 1] as const).map((v) => {
                  const Icon = v === 1 ? words.YesIcon : words.NoIcon;
                  return (
                    <button
                      key={v}
                      type="button"
                      onClick={() => go(v)}
                      className="vote-btn"
                      style={{ "--v": v === 1 ? "var(--color-agree)" : "var(--color-disagree)" } as React.CSSProperties}
                    >
                      <Icon size={18} aria-hidden /> {v === 1 ? words.yes : words.no}
                    </button>
                  );
                })}
              </div>
            </div>
          </TiltCard>
        </div>
      </div>

      <button type="button" onClick={() => go(0)} className="shrink-0 py-1.5 text-sm font-semibold text-white/55 hover:text-white">
        Not sure, next
      </button>
    </>
  );
}

/* ------------------------------------------------------------------ 3. how you argue */

function Style({ chosen, onChoose }: { chosen: Thinker | null; onChoose: (t: Thinker) => void }) {
  return (
    <>
      <div className="mt-6 shrink-0">
        <h1 className="text-[1.9rem] leading-[1.1] font-bold tracking-[-0.01em]">
          Someone disagrees with you. You&hellip;
        </h1>
        <p className="mt-1.5 text-[15px] text-white/60">Last one. It starts your thinking profile.</p>
      </div>
      <div className="-mx-5 flex min-h-0 flex-1 flex-col overflow-y-auto px-5">
        <ul className="my-auto grid w-full grid-cols-2 gap-3 py-5">
          {(Object.keys(THINKERS) as Thinker[]).map((t, k) => {
            const Icon = THINKER_ICON[t];
            const on = chosen === t;
            return (
              <li key={t} className="ob-orb-in" style={{ animationDelay: `${k * 50}ms` }}>
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => onChoose(t)}
                  className={`ob-thinker flex min-h-[min(19dvh,11rem)] w-full gap-3 flex-col justify-between rounded-[1.6rem] p-4 text-left ${on ? "is-on" : ""}`}
                >
                  <span className="grid size-10 place-items-center rounded-full bg-lavender/15 text-lavender">
                    <Icon size={20} aria-hidden />
                  </span>
                  <span>
                    <span className="block text-[17px] leading-tight font-bold">{THINKERS[t].pick}</span>
                    <span className="mt-1 block text-[13px] leading-snug text-white/55">{THINKERS[t].sub}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ your taste */

function Done({
  roots,
  votes,
  thinker,
  onDone,
}: {
  roots: string[];
  votes: Record<string, 1 | -1>;
  thinker: Thinker | null;
  onDone: () => void;
}) {
  const t = thinker ? THINKERS[thinker] : null;
  const vs = Object.values(votes);
  const agreed = vs.filter((v) => v === 1).length;
  const lean = !vs.length
    ? "Vote on a few thoughts and we'll learn how you lean."
    : agreed === vs.length
      ? `You agreed with all ${vs.length} takes. Easy to win over?`
      : agreed === 0
        ? `You pushed back on all ${vs.length} takes. Tough crowd.`
        : `You agreed with ${agreed} and pushed back on ${vs.length - agreed}.`;
  const names = useMemo(() => rootTopics.filter((r) => roots.includes(r.id)), [roots]);

  return (
    <div className="flex flex-1 flex-col justify-center gap-6 py-6">
      <div className="ob-take-in">
        <TiltCard tone="#a78bfa" aura="#a78bfa" className="px-6 pt-6 pb-7">
          <p className="flex items-center gap-2 text-[11px] font-semibold tracking-[0.16em] text-lavender uppercase">
            <Sparkles size={14} aria-hidden /> Your taste
          </p>
          <p className="mt-4 text-[2.1rem] leading-[1.08] font-bold tracking-[-0.01em]">{t?.title ?? "Open to anything"}</p>
          <p className="mt-2 text-[15px] leading-snug text-white/70">{t?.body ?? "You like a bit of everything."}</p>
          <p className="mt-1 text-[15px] leading-snug text-white/70">{lean}</p>
          <ul className="mt-5 flex flex-wrap gap-2">
            {names.map((r) => {
              const color = topicStyle(r.id).color;
              return (
                <li key={r.id} className="topic-chip" style={{ "--c": color } as React.CSSProperties}>
                  <span className="size-2 rounded-full" style={{ background: color, boxShadow: `0 0 8px ${color}` }} aria-hidden />
                  {r.name}
                </li>
              );
            })}
          </ul>
        </TiltCard>
      </div>
      <div>
        <button type="button" onClick={onDone} className={primaryBtn} autoFocus>
          Build my map <ArrowRight size={16} aria-hidden />
        </button>
        <p className="mt-3 text-center text-xs text-white/45">Private to you. It keeps learning as you vote and reply.</p>
      </div>
    </div>
  );
}
