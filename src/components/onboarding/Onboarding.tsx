"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ArrowRight, Check, ChevronDown, Map as MapIcon, Sparkles, UserRound, Wand2 } from "lucide-react";
import { rootOf, rootTopics, subtopicsOf, topicsById } from "@/lib/content";
import { coveredBy, followedInside, setAll, subtopicIds, toggleTopic, touches } from "@/lib/follows";
import { figureCards, inferFollows, topicPath, warmupCards } from "@/lib/onboarding";
import { topicStyle } from "@/lib/topic-style";
import { TYPE_TONE } from "@/lib/type-style";
import { TYPE_LABEL, type Contribution, type Topic } from "@/lib/types";
import { backendEnabled } from "@/lib/supabase";
import { hasProfile, useAccount } from "@/store/account";
import { DEFAULT_FOLLOWS, useContent } from "@/store/content";
import { useDemo } from "@/store/demo";
import { useNotice } from "@/store/notice";
import { useOnboarding, type Signal, type Stage } from "@/store/onboarding";
import { useUi } from "@/store/ui";
import { AnswerBox } from "../AnswerBox";
import { Logo } from "../Logo";

const TOUR_KEY = "thoughts-tour-done";

/**
 * The first-visit journey (see store/onboarding.ts): demo → make an account (or an
 * "are you sure?") → five warm-up cards → choose topics, or "Let us figure it out"
 * → your map. Mounted once by the app shell; renders nothing once it's done.
 */
export function Onboarding() {
  const [hydrated, setHydrated] = useState(false);
  const stage = useOnboarding((s) => s.stage);
  const setStage = useOnboarding((s) => s.setStage);
  const status = useAccount((s) => s.status);
  const me = useAccount((s) => s.me);
  const sheetOpen = useAccount((s) => s.sheetOpen);
  const profile = hasProfile({ status, me });
  const demoActive = useDemo((s) => s.active);
  const demoEnded = useDemo((s) => s.ended);
  const sawDemo = useRef(false);
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    Promise.resolve(useOnboarding.persist.rehydrate()).then(() => setHydrated(true));
  }, []);

  // /welcome replays the whole journey.
  useEffect(() => {
    if (pathname === "/welcome") {
      useOnboarding.getState().restart();
      sawDemo.current = false;
    }
  }, [pathname]);

  useEffect(() => {
    if (!hydrated || status === "loading") return;
    if (demoActive) sawDemo.current = true;

    if (stage === "new") {
      // Someone already signed in on this device has been here before.
      if (status === "signed-in") return setStage("done");
      try {
        localStorage.setItem(TOUR_KEY, "1"); // the demo replaces the short map tour
      } catch {}
      setStage("demo");
      if (!useDemo.getState().active) useDemo.getState().start();
      return;
    }

    if (stage === "demo") {
      if (!demoActive && !sawDemo.current) {
        useDemo.getState().start(); // e.g. reloaded mid-demo
        return;
      }
      if (sawDemo.current && (demoEnded || !demoActive)) {
        if (useDemo.getState().active) useDemo.getState().stop();
        router.replace("/explore");
        setStage(profile ? "warmup" : "prompt");
      }
      return;
    }

    if (stage === "signup") {
      if (profile) setStage("warmup");
      else if (!sheetOpen) setStage("confirm-skip"); // closed the sheet without signing up
    }
  }, [hydrated, stage, status, profile, sheetOpen, demoActive, demoEnded, setStage, router]);

  if (!hydrated) return null;

  const finish = (message: string) => {
    setStage("done");
    try {
      localStorage.setItem(TOUR_KEY, "1");
    } catch {}
    const ui = useUi.getState();
    ui.setSelectedId(null);
    ui.setListView(false);
    ui.setMapMode("yours");
    router.replace("/explore");
    requestAnimationFrame(() => useUi.getState().resetMap());
    useNotice.getState().show(message);
  };

  const signUp = () => {
    setStage("signup");
    useAccount.getState().openSheet("to build your map", "sign-up");
  };

  switch (stage) {
    case "prompt":
      return <Invite onCreate={signUp} onLater={() => setStage("confirm-skip")} />;
    case "confirm-skip":
      return (
        <AreYouSure
          onCreate={signUp}
          onBrowse={() => {
            setStage("done");
            router.replace("/explore");
          }}
        />
      );
    case "warmup":
      return <CardRun key="warmup" kind="warmup" cards={warmupCards()} onDone={() => setStage("topics")} />;
    case "topics":
      return (
        <TopicPicker
          onFigure={() => setStage("figure")}
          onDone={() => finish("Your map is ready. Follow or unfollow topics any time.")}
        />
      );
    case "figure":
      return (
        <CardRun
          key="figure"
          kind="figure"
          cards={figureCards()}
          onDone={() => {
            const follows = inferFollows(useOnboarding.getState().signals, DEFAULT_FOLLOWS);
            useContent.getState().setFollows(follows);
            setStage("result");
          }}
        />
      );
    case "result":
      return <Result onAdjust={() => setStage("topics")} onDone={() => finish("Your map is ready. It keeps learning as you go.")} />;
    default:
      return null;
  }
}

/* ------------------------------------------------------------------ shells */

function Screen({ children, wide = false, label }: { children: React.ReactNode; wide?: boolean; label: string }) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={label}
      className="onboard-screen fixed inset-0 z-[85] overflow-y-auto bg-ink/90 backdrop-blur-xl"
    >
      <div className={`mx-auto flex min-h-full w-full flex-col justify-center px-5 py-10 ${wide ? "max-w-2xl" : "max-w-md"}`}>
        {children}
      </div>
    </div>
  );
}

const primaryBtn =
  "flex w-full items-center justify-center gap-2 rounded-full bg-lavender-deep px-5 py-3.5 font-semibold shadow-[0_0_30px_-8px_#a78bfa] transition-opacity disabled:opacity-40";
const quietBtn = "w-full rounded-full border border-ink-line px-5 py-3 font-semibold text-muted transition-colors hover:text-white";

/* ------------------------------------------------------------------ invite */

function Invite({ onCreate, onLater }: { onCreate: () => void; onLater: () => void }) {
  const perks = [
    { Icon: MapIcon, title: "Your own map", body: "Built around the topics and subtopics you care about." },
    { Icon: Sparkles, title: "Your thinking profile", body: "Private to you: what you lean into, and how you argue." },
    { Icon: UserRound, title: "A voice, not a follower count", body: "Post, reply and vote under a display name." },
  ];
  return (
    <Screen label="Make it yours">
      <Logo className="text-4xl" />
      <h1 className="mt-6 text-3xl leading-tight font-bold">Now make it yours.</h1>
      <p className="mt-2 text-muted">Create a free account to choose your topics and build your own map.</p>
      <ul className="mt-7 space-y-4">
        {perks.map(({ Icon, title, body }) => (
          <li key={title} className="flex gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-lavender/15 text-lavender">
              <Icon size={18} aria-hidden />
            </span>
            <span>
              <span className="block font-semibold">{title}</span>
              <span className="block text-sm text-muted">{body}</span>
            </span>
          </li>
        ))}
      </ul>
      <div className="mt-8 space-y-3">
        <button type="button" onClick={onCreate} className={primaryBtn} autoFocus>
          Create my account <ArrowRight size={16} aria-hidden />
        </button>
        <button type="button" onClick={onLater} className={quietBtn}>
          Not now
        </button>
        {backendEnabled && (
          <button
            type="button"
            onClick={() => {
              useOnboarding.getState().setStage("signup");
              useAccount.getState().openSheet("to build your map", "sign-in");
            }}
            className="w-full pt-1 text-sm text-lavender hover:underline"
          >
            Already have an account? Sign in
          </button>
        )}
      </div>
      <p className="mt-6 text-center text-xs text-faint">18+ only. Free, and it takes under a minute.</p>
    </Screen>
  );
}

function AreYouSure({ onCreate, onBrowse }: { onCreate: () => void; onBrowse: () => void }) {
  return (
    <Screen label="Are you sure?">
      <h1 className="text-3xl leading-tight font-bold">Are you sure?</h1>
      <p className="mt-3 leading-relaxed text-muted">
        Without an account you&rsquo;ll miss out on your <span className="text-white">thinking profile</span> and a{" "}
        <span className="text-white">custom map of your interests</span>. You can still look around, but you won&rsquo;t be able to
        shape the map.
      </p>
      <div className="mt-8 space-y-3">
        <button type="button" onClick={onCreate} className={primaryBtn} autoFocus>
          Create my account <ArrowRight size={16} aria-hidden />
        </button>
        <button type="button" onClick={onBrowse} className={quietBtn}>
          Yes, just browse
        </button>
      </div>
    </Screen>
  );
}

/* ------------------------------------------------------------------ cards */

const COPY = {
  warmup: {
    eyebrow: "Warm-up",
    title: "This is how For You works",
    body: "One thought at a time. Answer in a line, and your answer joins the conversation on the map.",
  },
  figure: {
    eyebrow: "Finding your topics",
    title: "Answer what grabs you",
    body: "Tap Not interested on the rest. We'll build your map from what you engage with.",
  },
};

function CardRun({ kind, cards, onDone }: { kind: "warmup" | "figure"; cards: Contribution[]; onDone: () => void }) {
  const [i, setI] = useState(0);
  const [added, setAdded] = useState<Contribution | null>(null);
  const signal = useOnboarding((s) => s.signal);
  const copy = COPY[kind];
  const card = cards[i];

  const next = (s: Signal) => {
    signal(card.id, s);
    setAdded(null);
    if (i + 1 >= cards.length) onDone();
    else setI(i + 1);
  };

  useEffect(() => {
    if (!added) return;
    const t = setTimeout(() => next("engaged"), 2200);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [added]);

  if (!card) return null;
  const tone = TYPE_TONE[card.type];
  const path = topicPath(card);
  const color = topicStyle(rootOf(card.topicIds[0])?.id).color;

  return (
    <Screen label={copy.title}>
      <p className="text-[11px] font-semibold tracking-[0.14em] text-faint uppercase">
        {copy.eyebrow} · {i + 1} of {cards.length}
      </p>
      <div className="mt-2 flex gap-1.5" aria-hidden>
        {cards.map((c, k) => (
          <span key={c.id} className={`h-1 flex-1 rounded-full ${k < i ? "bg-lavender" : k === i ? "bg-lavender/60" : "bg-white/10"}`} />
        ))}
      </div>
      {i === 0 && (
        <div className="mt-5">
          <h1 className="text-2xl font-bold">{copy.title}</h1>
          <p className="mt-1 text-sm text-muted">{copy.body}</p>
        </div>
      )}

      <article
        key={card.id}
        className="feed-card onboard-card mt-6 flex w-full flex-col gap-5 p-6"
        style={{ "--tone": tone } as React.CSSProperties}
      >
        <div>
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-semibold tracking-[0.14em] uppercase">
            <span className="flex items-center gap-1.5" style={{ color: tone }}>
              <span className="size-1.5 rounded-full" style={{ background: tone }} aria-hidden />
              {TYPE_LABEL[card.type]}
            </span>
            <span className="text-faint">{path.join(" · ")}</span>
          </p>
          <p className="mt-3 text-xl leading-snug font-semibold sm:text-2xl">{card.body}</p>
        </div>
        {added ? (
          <AddedToMap reply={added} thought={card} path={path} color={color} />
        ) : (
          <AnswerBox
            thought={card}
            onSent={() => {
              const mine = useContent.getState().contributions.filter((c) => c.parentId === card.id).at(-1);
              setAdded(mine ?? card);
            }}
          />
        )}
      </article>

      {!added && (
        <div className="mt-4 flex gap-3">
          {kind === "figure" && (
            <button type="button" onClick={() => next("not-interested")} className={`${quietBtn} flex-1`}>
              Not interested
            </button>
          )}
          <button type="button" onClick={() => next("skipped")} className={`${quietBtn} flex-1`}>
            {kind === "figure" ? "Skip" : "Skip this one"}
          </button>
        </div>
      )}
      {i === 0 && kind === "warmup" && !added && (
        <p className="mt-4 text-center text-xs text-faint">
          {TYPE_LABEL[card.type]}s get an answer. Perspectives and ideas also get a side: agree or disagree.
        </p>
      )}
    </Screen>
  );
}

/** A tiny map: the topic, the thought, and your answer blooming out of it. */
function AddedToMap({ reply, thought, path, color }: { reply: Contribution; thought: Contribution; path: string[]; color: string }) {
  const stance = reply.stance === 1 ? "var(--color-agree)" : reply.stance === -1 ? "var(--color-disagree)" : "#A78BFA";
  return (
    <div className="flex flex-col items-center gap-3 py-2" role="status">
      <svg viewBox="0 0 320 120" className="w-full max-w-xs" aria-hidden>
        <line x1="70" y1="60" x2="160" y2="60" stroke={color} strokeOpacity="0.5" strokeWidth="2" />
        <line className="ob-line" x1="160" y1="60" x2="255" y2="60" stroke={stance} strokeWidth="2" />
        <circle cx="70" cy="60" r="38" fill={color} fillOpacity="0.18" stroke={color} strokeOpacity="0.7" />
        <text x="70" y="64" textAnchor="middle" fontSize="11" fontWeight="600" fill="white">
          {(path.at(-1) ?? "").slice(0, 12)}
        </text>
        <circle cx="160" cy="60" r="20" fill="#101019" stroke={TYPE_TONE[thought.type]} strokeWidth="2" />
        <circle className="ob-pop" cx="255" cy="60" r="24" fill={stance} fillOpacity="0.2" stroke={stance} strokeWidth="2" />
        <text className="ob-pop" x="255" y="64" textAnchor="middle" fontSize="11" fontWeight="700" fill="white">
          You
        </text>
      </svg>
      <p className="text-center font-semibold">Added to the map</p>
      <p className="-mt-2 text-center text-sm text-muted">{path.join(" › ")}</p>
    </div>
  );
}

/* ------------------------------------------------------------------ topics */

function TopicPicker({ onFigure, onDone }: { onFigure: () => void; onDone: () => void }) {
  const follows = useContent((s) => s.followedTopics);
  const setFollows = useContent((s) => s.setFollows);
  const [open, setOpen] = useState<Record<string, boolean>>({});

  // Start from a clean slate unless they've already chosen something.
  useEffect(() => {
    const keys = Object.keys(useContent.getState().followedTopics).sort();
    if (keys.join() === [...DEFAULT_FOLLOWS].sort().join()) setFollows({});
  }, [setFollows]);

  const count = Object.keys(follows).length;
  const toggleOpen = (id: string) => setOpen((o) => ({ ...o, [id]: !o[id] }));

  return (
    <Screen wide label="Choose your topics">
      <h1 className="text-3xl leading-tight font-bold">What are you into?</h1>
      <p className="mt-2 text-muted">Follow a whole topic, or open it and pick just the parts you love.</p>

      <button
        type="button"
        onClick={onFigure}
        className="figure-option mt-6 flex w-full items-center gap-4 rounded-3xl border border-lavender/40 bg-lavender/10 p-4 text-left transition-colors hover:bg-lavender/15"
      >
        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-lavender-deep">
          <Wand2 size={20} aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">Let us figure it out</span>
          <span className="block text-sm text-muted">Answer a few quick cards. We&rsquo;ll build your map from what you engage with.</span>
        </span>
        <ArrowRight size={18} className="shrink-0 text-lavender" aria-hidden />
      </button>

      <p className="mt-8 mb-3 text-xs font-semibold tracking-[0.14em] text-faint uppercase">Or choose yourself</p>
      <ul className="space-y-2.5 pb-28">
        {rootTopics.map((t) => (
          <TerritoryRow key={t.id} topic={t} follows={follows} open={!!open[t.id]} onOpen={() => toggleOpen(t.id)} setFollows={setFollows} />
        ))}
      </ul>

      <div className="fixed inset-x-0 bottom-0 z-[86] bg-gradient-to-t from-ink via-ink/95 to-transparent px-5 pt-8 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto max-w-2xl">
          <button type="button" disabled={!count} onClick={onDone} className={primaryBtn}>
            {count ? (
              <>
                Build my map <span className="opacity-70">· {count} followed</span>
              </>
            ) : (
              "Pick at least one topic"
            )}
          </button>
        </div>
      </div>
    </Screen>
  );
}

function TerritoryRow({
  topic,
  follows,
  open,
  onOpen,
  setFollows,
}: {
  topic: Topic;
  follows: Record<string, true>;
  open: boolean;
  onOpen: () => void;
  setFollows: (f: Record<string, true>) => void;
}) {
  const color = topicStyle(topic.id).color;
  const all = !!follows[topic.id];
  const some = !all && touches(follows, topic.id);
  const subs = subtopicsOf(topic.id);
  const inside = followedInside(follows, topic.id);

  return (
    <li
      className="rounded-3xl border bg-white/[0.03] transition-colors"
      style={{ borderColor: all || some ? `color-mix(in oklab, ${color} 55%, transparent)` : "var(--color-ink-line)" }}
    >
      <div className="flex items-center gap-3 p-3 pl-4">
        <span className="size-3 shrink-0 rounded-full" style={{ background: color, boxShadow: `0 0 12px ${color}` }} aria-hidden />
        <button type="button" onClick={onOpen} aria-expanded={open} className="flex min-w-0 flex-1 items-center gap-2 text-left">
          <span className="truncate font-semibold">{topic.name}</span>
          <span className="shrink-0 text-xs text-faint">
            {all ? "Everything" : some ? `${inside} of ${subs.length}` : `${subs.length} subtopics`}
          </span>
          <ChevronDown size={16} className={`ml-auto shrink-0 text-muted transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
        </button>
        <button
          type="button"
          aria-pressed={all}
          onClick={() => setFollows(setAll(follows, topic.id, !all))}
          className={`flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
            all ? "bg-white/12 text-white" : "bg-lavender-deep/80 text-white hover:bg-lavender-deep"
          }`}
        >
          {all && <Check size={13} aria-hidden />}
          {all ? "Following all" : "Follow all"}
        </button>
      </div>
      {open && (
        <div className="border-t border-white/6 px-4 pt-3 pb-4">
          <SubtopicChips parentId={topic.id} follows={follows} setFollows={setFollows} color={color} />
        </div>
      )}
    </li>
  );
}

/** Subtopics as chips. A chip with more inside opens its own row of chips, as deep as the topic goes. */
function SubtopicChips({
  parentId,
  follows,
  setFollows,
  color,
  depth = 0,
}: {
  parentId: string;
  follows: Record<string, true>;
  setFollows: (f: Record<string, true>) => void;
  color: string;
  depth?: number;
}) {
  const [open, setOpen] = useState<string | null>(null);
  const subs = useMemo(() => subtopicsOf(parentId), [parentId]);
  const openTopic = open ? topicsById.get(open) : undefined;

  return (
    <div className={depth ? "mt-3 border-l border-white/10 pl-3" : ""}>
      <div className="flex flex-wrap gap-2">
        {subs.map((s) => {
          const on = !!coveredBy(follows, s.id);
          const partial = !on && touches(follows, s.id);
          const more = subtopicIds(s.id).length;
          return (
            <span
              key={s.id}
              className="flex items-center overflow-hidden rounded-full border text-sm transition-colors"
              style={{
                borderColor: on || partial ? color : "var(--color-ink-line)",
                background: on ? `color-mix(in oklab, ${color} 22%, transparent)` : "transparent",
              }}
            >
              <button
                type="button"
                aria-pressed={on}
                onClick={() => setFollows(toggleTopic(follows, s.id))}
                className="flex items-center gap-1.5 py-1.5 pr-2 pl-3"
              >
                {on && <Check size={13} aria-hidden />}
                {s.name}
              </button>
              {more > 0 && (
                <button
                  type="button"
                  onClick={() => setOpen(open === s.id ? null : s.id)}
                  aria-expanded={open === s.id}
                  aria-label={`Show ${s.name} subtopics`}
                  className="border-l border-white/10 py-1.5 pr-2.5 pl-2 text-xs text-muted hover:text-white"
                >
                  +{more}
                </button>
              )}
            </span>
          );
        })}
      </div>
      {openTopic && (
        <div className="mt-3">
          <div className="flex items-center justify-between gap-2 text-xs text-faint">
            <span>Inside {openTopic.name}</span>
            <button
              type="button"
              onClick={() => setFollows(setAll(follows, openTopic.id, !follows[openTopic.id]))}
              className="font-semibold text-lavender hover:underline"
            >
              {follows[openTopic.id] ? `Unfollow all of ${openTopic.name}` : `Follow all of ${openTopic.name}`}
            </button>
          </div>
          <SubtopicChips parentId={openTopic.id} follows={follows} setFollows={setFollows} color={color} depth={depth + 1} />
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ result */

function Result({ onAdjust, onDone }: { onAdjust: () => void; onDone: () => void }) {
  const follows = useContent((s) => s.followedTopics);
  const ids = Object.keys(follows);
  return (
    <Screen label="Your map">
      <span className="grid size-14 place-items-center rounded-full bg-lavender-deep shadow-[0_0_40px_-6px_#a78bfa]">
        <Sparkles size={24} aria-hidden />
      </span>
      <h1 className="mt-6 text-3xl leading-tight font-bold">Here&rsquo;s your map.</h1>
      <p className="mt-2 text-muted">From what you answered, we think you&rsquo;ll like:</p>
      <ul className="mt-5 flex flex-wrap gap-2">
        {ids.map((id) => {
          const t = topicsById.get(id);
          const root = rootOf(id);
          const color = topicStyle(root?.id).color;
          return (
            <li
              key={id}
              className="rounded-full border px-3 py-1.5 text-sm"
              style={{ borderColor: color, background: `color-mix(in oklab, ${color} 18%, transparent)` }}
            >
              {root && root.id !== id ? <span className="text-white/60">{root.name} › </span> : null}
              {t?.name ?? id}
            </li>
          );
        })}
      </ul>
      <p className="mt-4 text-sm text-faint">It keeps learning: follow or unfollow anything from the map.</p>
      <div className="mt-8 space-y-3">
        <button type="button" onClick={onDone} className={primaryBtn} autoFocus>
          Looks good, show me <ArrowRight size={16} aria-hidden />
        </button>
        <button type="button" onClick={onAdjust} className={quietBtn}>
          Adjust topics
        </button>
      </div>
    </Screen>
  );
}

export type { Stage };
