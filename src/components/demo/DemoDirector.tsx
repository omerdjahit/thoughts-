"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ArrowRight, Compass, Heart, Layers, MessagesSquare, Play, RotateCcw, Sparkles, Swords, TrendingUp, X } from "lucide-react";
import { DEMO_DEBATE, type Debate, type DebateTurn, type Side } from "@/lib/debate";
import { MOTIONS } from "@/lib/motions";
import { useDebates } from "@/store/debates";
import { SEED, topicsById } from "@/lib/content";
import { sound } from "@/lib/sound";
import { canVote, type Contribution } from "@/lib/types";
import { useAccount } from "@/store/account";
import { useContent } from "@/store/content";
import { useDemo } from "@/store/demo";
import { useOnboarding } from "@/store/onboarding";
import { useUi } from "@/store/ui";
import { Logo } from "@/components/Logo";


interface Caption {
  step: number;
  icon: typeof Compass;
  title: string;
  body: string;
  color: string;
}

interface Scene {
  title: string;
  icon: typeof Compass;
  color: string;
}

/** A pretend fingertip over the feed: swiping up, or pressing left then right on a quick-fire card. */
interface Finger {
  kind: "up" | "sides";
  rect: DOMRect;
  n: number;
}

const STEPS = 7;

const DEMO_MOTION = "t873";
const DEMO_TURNS: [Side, string][] = [
  ["for", "We don't put off what's hard, we put off what we might do badly. A blank page can't fail yet."],
  ["against", "Sometimes it's simpler. Scrolling is nicer than a tax form. Not every delay hides a deep fear."],
  ["for", "Then why do we happily do hard things we're good at? It's the risk of looking bad that stops us."],
  ["against", "Fear explains some of it, but calling it all fear lets real habits off the hook."],
];
class Cancelled extends Error {}

/** The deepest branch under a territory, e.g. Sport › Football › Leagues › Premier League › Clubs › Arsenal. */
function deepestPath(rootId: string): string[] {
  const kids = new Map<string, string[]>();
  for (const t of SEED.topics) if (t.parentId) kids.set(t.parentId, [...(kids.get(t.parentId) ?? []), t.id]);
  const walk = (id: string): string[] => {
    const best = (kids.get(id) ?? []).map(walk).sort((a, b) => b.length - a.length)[0] ?? [];
    return [id, ...best];
  };
  return walk(rootId);
}

/** A lively conversation to show off: a votable thought with lots of replies, ideally on the branch we just visited. */
function pickConversation(all: Contribution[], path: string[]): Contribution | undefined {
  const replies = new Map<string, number>();
  for (const c of all) if (c.rootId) replies.set(c.rootId, (replies.get(c.rootId) ?? 0) + 1);
  const onPath = new Set(path);
  return all
    .filter((c) => !c.parentId && canVote(c.type) && (replies.get(c.id) ?? 0) >= 2)
    .map((c) => ({
      c,
      score: (replies.get(c.id) ?? 0) + (c.topicIds.some((t) => onPath.has(t)) ? 4 : 0),
    }))
    .sort((a, b) => b.score - a.score)[0]?.c;
}

/**
 * The one-click investor demo. Drives the real app for about half a minute, in seven
 * steps: the map pulls back to the whole world, dives into a deep branch, a conversation
 * blooms, the crowd votes and the bubble grows and shrinks, then For You, a 1v1 debate and your profile.
 * Next is always live: pressed mid-animation it finishes the step at once.
 * Every change is temporary and put back when the demo ends or is closed.
 */
export function DemoDirector() {
  const active = useDemo((s) => s.active);
  const run = useDemo((s) => s.run);
  const stop = useDemo((s) => s.stop);
  const start = useDemo((s) => s.start);
  const router = useRouter();
  const routerRef = useRef(router);
  const pathname = usePathname();
  const pathRef = useRef(pathname);
  useEffect(() => {
    routerRef.current = router;
    pathRef.current = pathname;
  });
  const [caption, setCaption] = useState<Caption | null>(null);
  const [scene, setScene] = useState<Scene | null>(null);
  const [finger, setFinger] = useState<Finger | null>(null);
  /** Self-paced: each step waits here for Next, which shows once the step's animation has played. */
  const [nextReady, setNextReady] = useState(false);
  const nextRef = useRef<(() => void) | null>(null);
  const hurryRef = useRef<(() => void) | null>(null);
  const ended = useDemo((s) => s.ended);
  const finish = useDemo((s) => s.finish);
  const onboardingStage = useOnboarding((s) => s.stage);

  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    /** Pending pauses, so Next can cut the current animation short. */
    const pending = new Map<ReturnType<typeof setTimeout>, () => void>();
    /** Next was pressed mid-step: play the rest of the step instantly, then move on. */
    let hurry = false;
    const wait = (ms: number) =>
      new Promise<void>((resolve, reject) => {
        if (cancelled) return reject(new Cancelled());
        if (hurry) return resolve();
        const t = setTimeout(() => {
          pending.delete(t);
          if (cancelled) reject(new Cancelled());
          else resolve();
        }, ms);
        pending.set(t, resolve);
      });
    hurryRef.current = () => {
      hurry = true;
      for (const [t, resolve] of pending) {
        clearTimeout(t);
        resolve();
      }
      pending.clear();
    };
    const advance = () =>
      new Promise<void>((resolve, reject) => {
        if (cancelled) return reject(new Cancelled());
        if (hurry) {
          hurry = false;
          return resolve();
        }
        nextRef.current = () => {
          nextRef.current = null;
          setNextReady(false);
          if (cancelled) reject(new Cancelled());
          else resolve();
        };
        setNextReady(true);
      });
    const go = (href: string) => {
      if (pathRef.current !== href) routerRef.current.replace(href);
    };

    // What to put back afterwards.
    const ui = useUi.getState();
    const before = {
      mode: ui.mapMode,
      listView: ui.listView,
      feedTab: ui.feedTab,
      feedIndex: ui.feedIndex,
    };
    let boosted: {
      id: string;
      prev: { agree: number; disagree: number } | undefined;
    } | null = null;
    const restoreVotes = () => {
      if (!boosted) return;
      const { id, prev } = boosted;
      useContent.setState((s) => {
        const otherVotes = { ...s.otherVotes };
        if (prev) otherVotes[id] = prev;
        else delete otherVotes[id];
        return { otherVotes };
      });
      boosted = null;
    };

    sound.unlock();
    useAccount.getState().closeSheet();
    useUi.getState().setSearchOpen(false);

    /** Smoothly scroll the feed to `to`, with snapping paused so it glides like a real swipe. */
    const glide = (el: HTMLElement, to: number, ms: number) =>
      new Promise<void>((resolve) => {
        if (hurry) {
          el.scrollTop = to;
          return resolve();
        }
        const from = el.scrollTop;
        const t0 = performance.now();
        el.style.scrollSnapType = "none";
        const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
        const step = (now: number) => {
          const t = Math.min(1, (now - t0) / ms);
          el.scrollTop = from + (to - from) * ease(t);
          if (t < 1 && !cancelled && !hurry) requestAnimationFrame(step);
          else {
            if (hurry) el.scrollTop = to;
            el.style.scrollSnapType = "";
            resolve();
          }
        };
        requestAnimationFrame(step);
      });

    /** Fade to a title card, change page behind it, then fade back in: no jump cut between screens. */
    const sceneChange = async (s: Scene, change: () => void) => {
      setScene(s);
      await wait(260);
      change();
      await wait(520);
      setScene(null);
      await wait(220);
    };

    const script = async () => {
      const say = (c: Caption) => setCaption(c);
      const map = useUi.getState;

      // 1. Fly-in: start close on one territory, then pull back to reveal the whole world.
      go("/explore");
      map().setListView(false);
      map().setSelectedId(null);
      map().setMapMode("world");
      const rootId = topicsById.has("sport") ? "sport" : SEED.topics.find((t) => !t.parentId)!.id;
      const path = deepestPath(rootId);
      const opener = SEED.topics.find((t) => !t.parentId && t.id !== rootId)?.id ?? rootId;
      await wait(450);
      map().jumpTo(opener);
      await wait(700);
      say({
        step: 1,
        icon: Compass,
        title: "A living map of ideas",
        body: "Every glowing territory is a topic. Every bubble is a thought, not a person. No follower counts, no influencers.",
        color: "#A78BFA",
      });
      map().resetMap();
      await wait(800);
      await advance();

      // 2. Drill-down, level by level, at a brisk pace.
      const names = path.map((id) => topicsById.get(id)?.name ?? id);
      for (let i = 0; i < path.length; i++) {
        say({
          step: 2,
          icon: Layers,
          title: "Go as deep as you like",
          body: names.slice(0, i + 1).join(" › ") + (i < path.length - 1 ? " ›" : ". Tap any topic and its next level blooms out."),
          color: "#34D399",
        });
        map().jumpTo(path[i]);
        await wait(i === path.length - 1 ? 700 : 1050);
      }
      await advance();

      // 3. A conversation blooms, then the crowd votes and the bubble grows and shrinks.
      const convo = pickConversation(useContent.getState().contributions, path);
      if (convo) {
        say({
          step: 3,
          icon: MessagesSquare,
          title: "Conversations bloom",
          body: "Open a thought and its replies branch out around it: mint when they agree, rose when they push back.",
          color: "#22D3EE",
        });
        window.location.hash = convo.id;
        await wait(1500);
        await advance();

        const prev = useContent.getState().otherVotes[convo.id];
        boosted = { id: convo.id, prev };
        const base = prev ?? { agree: 0, disagree: 0 };
        const setExtra = (agree: number, disagree: number) =>
          useContent.setState((s) => ({
            otherVotes: {
              ...s.otherVotes,
              [convo.id]: {
                agree: base.agree + agree,
                disagree: base.disagree + disagree,
              },
            },
          }));
        say({
          step: 4,
          icon: TrendingUp,
          title: "The crowd shapes the map",
          body: "Agreement grows a thought, disagreement shrinks it. Never hidden, just quieter.",
          color: "#6EE7B7",
        });
        for (let k = 1; k <= 10; k++) {
          setExtra(k * 7, 0);
          if (k % 3 === 0) sound.vote(true);
          await wait(110);
        }
        await wait(350);
        for (let k = 1; k <= 10; k++) {
          setExtra(70, k * 15);
          if (k % 3 === 0) sound.vote(false);
          await wait(110);
        }
        await wait(300);
        await advance();
        restoreVotes();
      }

      // 5. For You: a quick cut, one swipe, then a quick-fire card leaning each way.
      map().setSelectedId(null);
      history.replaceState(null, "", window.location.pathname);
      await sceneChange({ title: "For You", icon: Play, color: "#A78BFA" }, () => {
        map().setFeedTab("for-you");
        map().setFeedIndex(0);
        go("/for-you");
      });
      say({
        step: 5,
        icon: Play,
        title: "For You, one thought at a time",
        body: "Swipe up for the next one. Answer in a line if it grabs you. What you answer shapes what comes next.",
        color: "#A78BFA",
      });
      const feedEl = () => document.querySelector<HTMLElement>('[aria-label^="Thought feed"]');
      const swipeHere = () => {
        const el = feedEl();
        if (!el || !el.clientHeight) return null;
        const card = el.children[Math.round(el.scrollTop / el.clientHeight)];
        return card?.querySelector<HTMLElement>("[data-swipe-card]") ?? null;
      };
      await wait(700);
      for (let k = 0; k < 4 && !swipeHere(); k++) {
        const el = feedEl();
        if (!el) break;
        setFinger({ kind: "up", rect: el.getBoundingClientRect(), n: k });
        await wait(120);
        await glide(el, (Math.round(el.scrollTop / el.clientHeight) + 1) * el.clientHeight, 480);
        await wait(150);
        setFinger(null);
        await wait(k === 0 ? 700 : 400);
      }
      const swipe = swipeHere();
      if (swipe) {
        say({
          step: 5,
          icon: Play,
          title: "Quick-fire arguments",
          body: "Real replies from the map, as cards. Throw left to disagree, right to agree.",
          color: "#FBBF24",
        });
        await wait(400);
        setFinger({ kind: "sides", rect: swipe.getBoundingClientRect(), n: 0 });
        swipe.classList.add("demo-tilt");
        await wait(2200);
        swipe.classList.remove("demo-tilt");
        setFinger(null);
      }
      await advance();

      // 6. A 1v1 debate plays out: pick a side, argue in rounds, then the AI judge decides.
      const removeDebate = () =>
        useDebates.setState((s) => ({ practice: s.practice.filter((d) => d.id !== DEMO_DEBATE) }));
      const motionId = MOTIONS[DEMO_MOTION] ? DEMO_MOTION : Object.keys(MOTIONS)[0];
      const t0 = Date.now();
      const debate: Debate = {
        id: DEMO_DEBATE,
        thoughtId: motionId,
        status: "active",
        aId: "me",
        aName: "You",
        aSide: "for",
        aRating: 1200,
        bId: "friend",
        bName: "Opponent",
        bRating: null,
        turns: [],
        deadline: null,
        verdict: null,
        aDelta: null,
        bDelta: null,
        createdAt: new Date(t0).toISOString(),
        practice: "friend",
      };
      const setDebate = (fn: (d: Debate) => Debate) =>
        useDebates.setState((s) => ({ practice: s.practice.map((d) => (d.id === DEMO_DEBATE ? fn(d) : d)) }));
      removeDebate();
      useDebates.setState((s) => ({ practice: [debate, ...s.practice] }));
      await sceneChange({ title: "1v1 debates", icon: Swords, color: "#FB923C" }, () => go(`/debate#${DEMO_DEBATE}`));
      say({
        step: 6,
        icon: Swords,
        title: "Argue it out, 1v1",
        body: "Tap the swords, pick a motion and a side, then argue it live: opening, rebuttal, closing.",
        color: "#FB923C",
      });
      await wait(700);
      for (let k = 0; k < DEMO_TURNS.length; k++) {
        const [side, body] = DEMO_TURNS[k];
        const turn: DebateTurn = { side, body, at: new Date(t0 + k * 60_000).toISOString() };
        setDebate((d) => ({ ...d, turns: [...d.turns, turn] }));
        await wait(1100);
      }
      setDebate((d) => ({ ...d, status: "judging" }));
      await wait(900);
      setDebate((d) => ({
        ...d,
        status: "done",
        verdict: {
          winner: "for",
          summary:
            "For explained why people delay hard things they're good at, and Against never answered it. Against's point about habits was fair but came too late to turn the debate.",
          scores: {
            for: { reasoning: 8, rebuttal: 8, evidence: 6, civility: 9 },
            against: { reasoning: 7, rebuttal: 6, evidence: 6, civility: 9 },
          },
        },
      }));
      say({
        step: 6,
        icon: Swords,
        title: "An AI judge decides",
        body: "It scores how well each side argued, not who's right. Win and your debate rating climbs. Practise against the AI any time.",
        color: "#FB923C",
      });
      await wait(500);
      // Show the decision from its title, above the caption.
      document
        .querySelector('[aria-label="The debate so far"] section')
        ?.scrollIntoView({ behavior: hurry ? "auto" : "smooth", block: "start" });
      await wait(600);
      await advance();

      // 7. Your Map and the private thinking profile, together on the way out.
      await sceneChange({ title: "Made for you", icon: Heart, color: "#F472B6" }, () => go("/profile"));
      say({
        step: 7,
        icon: Sparkles,
        title: "Your map, your thinking profile",
        body: "Follow a whole topic or just the parts you love, and Your Map grows around them. Your thinking profile shows how you argue. Only you see it.",
        color: "#F472B6",
      });
      await wait(500);
      document.getElementById("profile")?.scrollIntoView({ behavior: "smooth", block: "start" });
      await wait(700);
      removeDebate();
      await advance();

      setCaption(null);
      finish();
    };

    script().catch((e) => {
      if (!(e instanceof Cancelled)) console.error("demo", e);
    });

    return () => {
      cancelled = true;
      pending.forEach((_, t) => clearTimeout(t));
      pending.clear();
      hurryRef.current = null;
      document.querySelectorAll(".demo-tilt").forEach((el) => el.classList.remove("demo-tilt"));
      restoreVotes();
      useDebates.setState((d) => ({ practice: d.practice.filter((x) => x.id !== DEMO_DEBATE) }));
      const s = useUi.getState();
      s.setSelectedId(null);
      s.setListView(before.listView);
      if (s.feedTab !== before.feedTab) s.setFeedTab(before.feedTab);
      s.setFeedIndex(before.feedIndex);
      if (s.mapMode !== before.mode) s.setMapMode(before.mode);
      if (window.location.hash) history.replaceState(null, "", window.location.pathname);
      document.querySelectorAll<HTMLElement>('[aria-label^="Thought feed"]').forEach((el) => (el.style.scrollSnapType = ""));
      s.setFocus(null);
      setCaption(null);
      setScene(null);
      setFinger(null);
      nextRef.current = null;
      setNextReady(false);
    };
  }, [active, run, finish]);

  const exit = () => {
    stop();
    router.replace("/explore");
    requestAnimationFrame(() => useUi.getState().resetMap());
  };

  /** Next moves on straight away: mid-animation, it plays the rest of the step instantly. */
  const next = () => {
    if (nextRef.current) nextRef.current();
    else hurryRef.current?.();
  };

  // Escape ends the demo at any point.
  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        exit();
      } else if (e.key === "Enter" || e.key === "ArrowRight") {
        e.preventDefault();
        next();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  });

  if (!active) return null;

  // First visit: the onboarding journey takes over from the closing card.
  if (ended && onboardingStage === "demo") return null;

  if (ended)
    return (
      <div
        className="demo-end fixed inset-0 z-[80] flex items-center justify-center bg-ink p-6"
        role="dialog"
        aria-label="Demo finished"
      >
        <div className="flex max-w-sm flex-col items-center text-center">
          <Logo className="text-5xl" />
          <p className="mt-4 text-xl font-semibold">Ideas over identities.</p>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            A living map of what people think, where the best thought wins, not the biggest name.
          </p>
          <div className="mt-8 flex w-full flex-col gap-3 sm:flex-row">
            <button
              type="button"
              onClick={exit}
              className="flex flex-1 items-center justify-center gap-2 rounded-full bg-lavender-deep px-5 py-3 font-semibold shadow-[0_0_30px_-6px_#a78bfa]"
            >
              Start exploring <ArrowRight size={16} aria-hidden />
            </button>
            <button
              type="button"
              onClick={start}
              className="flex flex-1 items-center justify-center gap-2 rounded-full border border-ink-line px-5 py-3 font-semibold text-muted hover:text-white"
            >
              <RotateCcw size={16} aria-hidden /> Watch again
            </button>
          </div>
        </div>
      </div>
    );

  const Icon = caption?.icon ?? Compass;
  return (
    <div className="fixed inset-0 z-[80]" aria-live="polite">
      {/* The demo drives the app; this layer stops stray taps from knocking it off course. */}
      <div className="absolute inset-0" onPointerDown={(e) => e.preventDefault()} />
      <SceneVeil scene={scene} />
      <button
        type="button"
        onClick={exit}
        className="absolute top-[calc(0.75rem+env(safe-area-inset-top))] right-3 z-10 flex items-center gap-1.5 rounded-full border border-white/20 bg-ink px-4 py-2 text-sm font-semibold text-white shadow-lg hover:bg-ink-line"
      >
        Skip demo <X size={15} aria-hidden />
      </button>
      {finger && <FingerHint finger={finger} />}
      {/* On phones the callout is a slim, solid strip: the app shows around it, never through it. Hidden during a scene change. */}
      {!scene && (
        <div className="pointer-events-none absolute inset-x-0 bottom-[calc(4.25rem+env(safe-area-inset-bottom))] flex justify-center px-3 md:right-auto md:bottom-6 md:left-6 md:justify-start md:px-0">
          <section
            key={run}
            className="tour-card pointer-events-auto w-full max-w-md rounded-2xl border border-white/10 bg-ink-raised px-3 py-2.5 shadow-2xl md:rounded-3xl md:p-4"
            style={{ "--tour": caption?.color ?? "#A78BFA" } as React.CSSProperties}
          >
            <div className="flex items-start gap-3">
              <div key={caption?.title} className="tour-orb hidden size-11 shrink-0 place-items-center rounded-full md:grid">
                <Icon size={18} aria-hidden />
              </div>
              <div key={`${caption?.title}-${caption?.body}`} className="tour-text min-w-0 flex-1">
                <p className="text-[10px] font-semibold tracking-[0.14em] text-faint uppercase md:text-[11px]">
                  Demo · {caption ? `${caption.step} of ${STEPS}` : "starting"}
                </p>
                <p className="text-sm leading-snug font-semibold md:mt-0.5 md:text-base">{caption?.title ?? "Getting the map ready…"}</p>
                {caption && (
                  <p className="mt-0.5 line-clamp-2 text-xs leading-snug text-muted md:mt-1 md:line-clamp-none md:text-sm">
                    {caption.body}
                  </p>
                )}
              </div>
            </div>
            <div className="mt-2.5 flex items-center justify-between gap-3">
              <button type="button" onClick={exit} className="py-1 text-xs font-semibold text-muted hover:text-white">
                Skip demo
              </button>
              <button
                type="button"
                onClick={next}
                className={`flex items-center gap-1.5 rounded-full bg-lavender-deep px-4 py-1.5 text-sm font-semibold shadow-[0_0_20px_-6px_#a78bfa] transition-opacity ${nextReady ? "" : "opacity-70"}`}
              >
                {caption?.step === STEPS ? "Finish" : "Next"}
                <ArrowRight size={14} aria-hidden />
              </button>
            </div>
            <div className="mt-2 h-0.5 overflow-hidden rounded-full bg-white/8 md:mt-3 md:h-1" aria-hidden>
              <div
                className="h-full rounded-full bg-lavender transition-[width] duration-500"
                style={{ width: `${((caption?.step ?? 0) / STEPS) * 100}%` }}
              />
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

/** The title card between screens. Always mounted while the demo runs, so it can fade both ways. */
function SceneVeil({ scene }: { scene: Scene | null }) {
  const [last, setLast] = useState<Scene | null>(scene);
  if (scene && scene !== last) setLast(scene);
  const shown = scene ?? last;
  const Icon = shown?.icon ?? Compass;
  return (
    <div
      aria-hidden={!scene}
      className={`demo-veil pointer-events-none absolute inset-0 flex flex-col items-center justify-center bg-ink ${scene ? "opacity-100" : "opacity-0"}`}
      style={{ "--tour": shown?.color ?? "#A78BFA" } as React.CSSProperties}
    >
      {shown && (
        <div key={shown.title} className="demo-veil-title flex flex-col items-center gap-4">
          <div className="tour-orb grid size-16 place-items-center rounded-full">
            <Icon size={26} aria-hidden />
          </div>
          <p className="text-2xl font-bold">{shown.title}</p>
        </div>
      )}
    </div>
  );
}

function FingerHint({ finger }: { finger: Finger }) {
  const { rect, kind, n } = finger;
  return (
    <div
      key={`${kind}-${n}`}
      aria-hidden
      className="pointer-events-none absolute"
      style={{
        left: rect.left,
        top: rect.top,
        width: rect.width,
        height: rect.height,
      }}
    >
      <span
        className={`demo-finger absolute size-12 rounded-full ${kind === "up" ? "demo-finger-up" : "demo-finger-sides"}`}
        style={
          {
            left: "50%",
            top: kind === "up" ? "72%" : "50%",
            "--w": `${rect.width}px`,
          } as React.CSSProperties
        }
      />
    </div>
  );
}
