"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ArrowRight, Compass, Focus, Heart, Layers, MessagesSquare, Play, RotateCcw, Sparkles, TrendingUp } from "lucide-react";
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

const STEPS = 8;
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
 * The one-click investor demo. Drives the real app for about a minute: the map pulls
 * back to the whole world, dives into a deep branch, a conversation blooms, the crowd
 * votes and the bubble grows and shrinks, then For You and the thinking profile.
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
  const ended = useDemo((s) => s.ended);
  const finish = useDemo((s) => s.finish);
  const onboardingStage = useOnboarding((s) => s.stage);

  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const wait = (ms: number) =>
      new Promise<void>((resolve, reject) => {
        const t = setTimeout(() => {
          timers.delete(t);
          if (cancelled) reject(new Cancelled());
          else resolve();
        }, ms);
        timers.add(t);
      });
    const advance = () =>
      new Promise<void>((resolve, reject) => {
        if (cancelled) return reject(new Cancelled());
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
        const from = el.scrollTop;
        const t0 = performance.now();
        el.style.scrollSnapType = "none";
        const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
        const step = (now: number) => {
          const t = Math.min(1, (now - t0) / ms);
          el.scrollTop = from + (to - from) * ease(t);
          if (t < 1 && !cancelled) requestAnimationFrame(step);
          else {
            el.style.scrollSnapType = "";
            resolve();
          }
        };
        requestAnimationFrame(step);
      });

    /** Fade to a title card, change page behind it, then fade back in: no jump cut between screens. */
    const sceneChange = async (s: Scene, change: () => void) => {
      setCaption(null);
      setScene(s);
      await wait(420);
      change();
      await wait(950);
      setScene(null);
      await wait(350);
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
      await wait(900);
      map().jumpTo(opener);
      await wait(1300);
      say({
        step: 1,
        icon: Compass,
        title: "A living map of ideas",
        body: "Every glowing territory is a topic. Every bubble is a thought, not a person. No follower counts, no influencers.",
        color: "#A78BFA",
      });
      map().resetMap();
      await wait(1200);
      await advance();

      // 2a. A quick flash of what's out there: Money, then Football, then Psychology.
      const flash = ["money-and-work", "sport--football", "psychology"].filter((id) => topicsById.has(id));
      for (const id of flash) {
        say({
          step: 2,
          icon: Layers,
          title: "Something for everyone",
          body:
            flash
              .slice(0, flash.indexOf(id) + 1)
              .map((f) => topicsById.get(f)!.name)
              .join(", ") + "…",
          color: "#34D399",
        });
        map().jumpTo(id);
        await wait(2000);
      }
      if (flash.length) {
        await advance();
        map().resetMap();
        await wait(900);
      }

      // 2b. Drill-down, level by level.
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
        await wait(i === path.length - 1 ? 1200 : 2100);
      }
      await advance();

      // 3. Focus mode: one topic on its own, everything else out of the way.
      const focusId = path[1] ?? rootId;
      map().jumpTo(null);
      await wait(700);
      map().setFocus(focusId);
      say({
        step: 3,
        icon: Focus,
        title: "Focus on one thing",
        body: `Hold any topic and choose Focus: the rest of the map steps aside, so it's just ${topicsById.get(focusId)?.name ?? "that topic"} and what's inside it. Tap Exit to come back.`,
        color: "#FBBF24",
      });
      await wait(1800);
      await advance();
      map().setFocus(null);
      await wait(700);

      // 3. A conversation blooms.
      const convo = pickConversation(useContent.getState().contributions, path);
      if (convo) {
        say({
          step: 4,
          icon: MessagesSquare,
          title: "Conversations bloom",
          body: "Open a thought and its replies branch out around it: mint when they agree, rose when they push back.",
          color: "#22D3EE",
        });
        window.location.hash = convo.id;
        await wait(2500);
        await advance();

        // 4. The crowd votes, and the bubble grows, then shrinks.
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
          step: 5,
          icon: TrendingUp,
          title: "The crowd shapes the map",
          body: "Agreement grows a thought…",
          color: "#6EE7B7",
        });
        await wait(600);
        for (let k = 1; k <= 14; k++) {
          setExtra(k * 5, 0);
          if (k % 3 === 0) sound.vote(true);
          await wait(190);
        }
        await wait(400);
        await advance();
        say({
          step: 5,
          icon: TrendingUp,
          title: "The crowd shapes the map",
          body: "…disagreement shrinks it. Never hidden, just quieter. Every count is real people.",
          color: "#FDA4AF",
        });
        for (let k = 1; k <= 14; k++) {
          setExtra(70, k * 11);
          if (k % 3 === 0) sound.vote(false);
          await wait(190);
        }
        await wait(400);
        await advance();
        restoreVotes();
      }

      // 5. For You: a scene change, then swipe through a couple of cards to a quick-fire card.
      map().setSelectedId(null);
      history.replaceState(null, "", window.location.pathname);
      await sceneChange({ title: "For You", icon: Play, color: "#A78BFA" }, () => {
        map().setFeedTab("for-you");
        map().setFeedIndex(0);
        go("/for-you");
      });
      say({
        step: 6,
        icon: Play,
        title: "For You, one thought at a time",
        body: "A calm feed of questions, perspectives and ideas from the topics you follow. No endless timeline.",
        color: "#A78BFA",
      });
      await wait(800);
      await advance();
      const feedEl = () => document.querySelector<HTMLElement>('[aria-label^="Thought feed"]');
      const swipeHere = () => {
        const el = feedEl();
        if (!el || !el.clientHeight) return null;
        const card = el.children[Math.round(el.scrollTop / el.clientHeight)];
        return card?.querySelector<HTMLElement>('[aria-label^="Press the left half"]') ?? null;
      };
      say({
        step: 6,
        icon: Play,
        title: "Swipe up for the next thought",
        body: "Answer in a line if it grabs you, or swipe on. What you answer shapes what comes next.",
        color: "#A78BFA",
      });
      await wait(900);
      for (let k = 0; k < 4 && !swipeHere(); k++) {
        const el = feedEl();
        if (!el) break;
        setFinger({ kind: "up", rect: el.getBoundingClientRect(), n: k });
        await wait(180);
        await glide(el, (Math.round(el.scrollTop / el.clientHeight) + 1) * el.clientHeight, 650);
        await wait(250);
        setFinger(null);
        await wait(k === 0 ? 1500 : 1100);
      }
      const swipe = swipeHere();
      if (swipe) {
        say({
          step: 6,
          icon: Play,
          title: "Quick-fire arguments",
          body: "Real replies from the map, as cards. Swipe or press left to disagree, right to agree.",
          color: "#FBBF24",
        });
        await wait(900);
        setFinger({ kind: "sides", rect: swipe.getBoundingClientRect(), n: 0 });
        swipe.classList.add("demo-tilt");
        await wait(3500);
        swipe.classList.remove("demo-tilt");
        setFinger(null);
        await wait(300);
      }
      await advance();

      // 6. Follow what you care about: whole topics or just the parts you love.
      await sceneChange({ title: "Your Map", icon: Heart, color: "#F472B6" }, () => {
        go("/explore");
        map().setListView(false);
        map().setMapMode("yours");
      });
      say({
        step: 7,
        icon: Heart,
        title: "Follow what you care about",
        body: "Follow a whole topic like Sport, or just the parts you love, like Football or even Arsenal. Your Map grows around them.",
        color: "#F472B6",
      });
      await wait(900);
      map().resetMap();
      await wait(1200);
      await advance();

      // 7. The private thinking profile (a labelled sample during the demo).
      await sceneChange({ title: "Your thinking profile", icon: Sparkles, color: "#A78BFA" }, () => go("/activity"));
      say({
        step: 8,
        icon: Sparkles,
        title: "Your private thinking profile",
        body: "Which ideas you lean into, and how often you agree or push back. Only you see it. Ideas over identities.",
        color: "#A78BFA",
      });
      await wait(700);
      document.getElementById("profile")?.scrollIntoView({ behavior: "smooth", block: "start" });
      await wait(1000);
      await advance();

      setCaption(null);
      finish();
    };

    script().catch((e) => {
      if (!(e instanceof Cancelled)) console.error("demo", e);
    });

    return () => {
      cancelled = true;
      timers.forEach(clearTimeout);
      document.querySelectorAll(".demo-tilt").forEach((el) => el.classList.remove("demo-tilt"));
      restoreVotes();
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

  // Escape ends the demo at any point.
  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        exit();
      } else if ((e.key === "Enter" || e.key === "ArrowRight") && nextRef.current) {
        e.preventDefault();
        nextRef.current();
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
        className="demo-end fixed inset-0 z-[80] flex items-center justify-center bg-ink/80 p-6 backdrop-blur-md"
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
      {finger && <FingerHint finger={finger} />}
      {/* On phones the callout is a slim strip, so the map behind it stays in view. Hidden during a scene change. */}
      {(caption || !scene) && (
        <div className="pointer-events-none absolute inset-x-0 bottom-[calc(4.25rem+env(safe-area-inset-bottom))] flex justify-center px-3 md:right-auto md:bottom-6 md:left-6 md:justify-start md:px-0">
          <section
            key={run}
            className="tour-card pointer-events-auto w-full max-w-md rounded-2xl border border-white/10 bg-ink/75 px-3 py-2.5 shadow-2xl backdrop-blur-xl md:rounded-3xl md:bg-ink/85 md:p-4"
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
              <button type="button" onClick={exit} className="py-1 text-xs font-semibold text-faint hover:text-white">
                Skip demo
              </button>
              <button
                type="button"
                disabled={!nextReady}
                onClick={() => nextRef.current?.()}
                className="flex items-center gap-1.5 rounded-full bg-lavender-deep px-4 py-1.5 text-sm font-semibold shadow-[0_0_20px_-6px_#a78bfa] transition-opacity disabled:opacity-35"
              >
                {nextReady ? (caption?.step === STEPS ? "Finish" : "Next") : "Watch…"}
                {nextReady && <ArrowRight size={14} aria-hidden />}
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
