"use client";

import { RefreshCw } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { primaryTopic, rootOf } from "@/lib/content";
import { TYPE_TONE } from "@/lib/type-style";
import { TYPE_LABEL } from "@/lib/types";
import { useFeedState } from "@/store/feed";
import { isMine, useContent, useReplies } from "@/store/content";
import { useUi } from "@/store/ui";
import { AnswerBox } from "@/components/AnswerBox";
import { QuoteEmbed } from "@/components/QuoteEmbed";
import { AnswerSheet } from "@/components/AnswerSheet";
import { ThoughtActions } from "@/components/ThoughtActions";
import { dailyIdFor } from "@/lib/daily";
import { buildFeed } from "@/lib/feed-items";
import { ChainCard } from "@/components/feed/ChainCard";
import { DailyCard } from "@/components/feed/DailyCard";
import { SwipeCard } from "@/components/feed/SwipeCard";
import { UndoToast } from "@/components/feed/UndoToast";
import { TakeMeButton } from "@/components/feed/TakeMeButton";
import type { Contribution } from "@/lib/types";
import { FeedSlot } from "@/components/feed/FeedSlot";

function useFeed(tab: "for-you" | "following") {
  const contributions = useContent((s) => s.contributions);
  const followed = useContent((s) => s.followedTopics);
  const [dailyToday, setDaily] = useState<string>();
  useEffect(() => {
    // Read the clock after mount so the page can still be prerendered.
    setDaily(dailyIdFor(Date.now())); // eslint-disable-line react-hooks/set-state-in-effect
  }, []);
  const shuffle = useFeedState((s) => s.shuffle);
  const hydrated = useFeedState((s) => s.hydrated);
  // What had been seen when this feed was dealt. Frozen until the next refresh, so cards never jump while you read.
  const seen = useMemo(() => (hydrated ? useFeedState.getState().seen : {}), [hydrated, shuffle, tab]); // eslint-disable-line react-hooks/exhaustive-deps
  const items = useMemo(() => {
    // Wait for the clock so today's question is in place before anything is shown (nothing gets inserted above).
    if (!dailyToday) return [];
    const isFollowed = (c: Contribution) => c.topicIds.some((t) => followed[t] || followed[rootOf(t)?.id ?? ""]);
    return buildFeed(contributions, isFollowed, tab, dailyToday, shuffle, seen);
  }, [contributions, followed, tab, dailyToday, shuffle, seen]);
  return [items, !!dailyToday] as const;
}

/** How many cards either side of the current one are kept built. */
const WINDOW = 2;

function FeedCard({ thought }: { thought: Contribution }) {
  const topic = primaryTopic(thought);
  const root = topic ? rootOf(topic.id) : undefined;
  const topicLabel = topic && root && topic.id !== root.id ? `${root.name} · ${topic.name}` : (root?.name ?? "");
  const replies = useReplies(thought.id);
  const top = replies.find((r) => r.body.length <= 180) ?? replies[0];
  const markAnswered = useFeedState((s) => s.markAnswered);
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<"idle" | "sent" | "leaving">("idle");
  const tone = TYPE_TONE[thought.type];

  // Answered: light up, hold a beat, float away, then stay gone (also after a reload).
  const onSent = () => {
    setState("sent");
    setTimeout(() => setState("leaving"), 900);
    setTimeout(() => markAnswered(thought.id), 1650);
  };

  return (
    <FeedSlot>
      <div className="m-auto flex w-full max-w-md flex-col items-center gap-4 lg:max-w-3xl xl:max-w-4xl">
        <div className={`w-full ${state === "idle" ? "card-float" : ""}`}>
          <article
            data-state={state}
            className="feed-card flex w-full flex-col gap-5 p-6 sm:p-8 lg:p-12"
            style={{ "--tone": tone } as React.CSSProperties}
          >
            <div>
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-semibold tracking-[0.14em] uppercase">
                <span className="flex items-center gap-1.5" style={{ color: tone }}>
                  <span className="size-1.5 rounded-full" style={{ background: tone }} aria-hidden />
                  {TYPE_LABEL[thought.type]}
                </span>
                <span className="text-faint">{topicLabel}</span>
              </p>
              <p className="mt-3 text-xl leading-snug font-semibold sm:text-2xl lg:text-4xl">{thought.body}</p>
              {thought.quoteId && <QuoteEmbed id={thought.quoteId} className="mt-4" />}
            </div>
            {top && (
              <button
                type="button"
                onClick={() => setOpen(true)}
                className="border-l-2 py-0.5 pl-3 text-left text-sm leading-snug text-white/70 hover:text-white"
                style={{ borderColor: "color-mix(in oklab, var(--tone) 55%, transparent)" }}
              >
                <span className="line-clamp-2">&ldquo;{top.body}&rdquo;</span>
                <span className="mt-0.5 block text-xs text-faint">
                  {top.authorName ?? "Anonymous"}
                  {replies.length > 1 ? ` · ${replies.length - 1} more` : ""}
                </span>
              </button>
            )}
            <AnswerBox thought={thought} onSent={onSent} disabled={state !== "idle"} />
            {(state !== "idle" || !top) && (
              <p className="text-sm text-muted">{state !== "idle" ? "Posted. Nice one." : "No replies yet. Be the first."}</p>
            )}
          </article>
        </div>
        <ThoughtActions thought={thought} hideVotes onDiscuss={() => setOpen(true)} />
        <TakeMeButton thoughtId={thought.id} />
        {open && <AnswerSheet thought={thought} onClose={() => setOpen(false)} />}
      </div>
    </FeedSlot>
  );
}

export default function ForYouPage() {
  const tab = useUi((s) => s.feedTab);
  const setTab = useUi((s) => s.setFeedTab);
  const feedIndex = useUi((s) => s.feedIndex);
  const setFeedIndex = useUi((s) => s.setFeedIndex);
  const answered = useFeedState((s) => s.answeredIds);
  const hydrated = useFeedState((s) => s.hydrated);
  const resetFeed = useFeedState((s) => s.reset);
  const refreshFeed = useFeedState((s) => s.refresh);
  const shuffle = useFeedState((s) => s.shuffle);
  const [spin, setSpin] = useState(false);
  const [pull, setPull] = useState(0);
  const pullStart = useRef<number | null>(null);
  const refresh = () => {
    setSpin(true);
    setTimeout(() => setSpin(false), 700);
    refreshFeed();
    setFeedIndex(0);
    if (scroller.current) scroller.current.scrollTop = 0;
  };
  useEffect(() => {
    void useFeedState.persist.rehydrate();
  }, []);
  const [allFeed, ready] = useFeed(tab);
  const feed = useMemo(() => (hydrated ? allFeed.filter((i) => !answered[i.key]) : []), [allFeed, answered, hydrated]);
  const scroller = useRef<HTMLDivElement>(null);
  const markSeen = useFeedState((s) => s.markSeen);
  // The card on screen counts as seen.
  useEffect(() => {
    if (hydrated && feed[feedIndex]) markSeen(feed[feedIndex].key);
  }, [hydrated, feed, feedIndex, markSeen]);
  const contributions = useContent((s) => s.contributions);
  const dailyItem = feed.find((i) => i.kind === "daily");
  const dailyDone =
    !dailyItem || dailyItem.kind !== "daily" || contributions.some((c) => c.parentId === dailyItem.prompt.id && isMine(c));

  // Restore the feed position when coming back to this tab.
  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollTop = feedIndex * el.clientHeight;
    // only on mount / tab change / once the feed has loaded
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, hydrated]);

  // Pull down from the top to refresh (phones).
  const onTouchStart = (e: React.TouchEvent) => {
    pullStart.current = scroller.current && scroller.current.scrollTop <= 0 ? e.touches[0].clientY : null;
  };
  const onTouchMove = (e: React.TouchEvent) => {
    if (pullStart.current === null) return;
    setPull(Math.max(0, Math.min(90, e.touches[0].clientY - pullStart.current)));
  };
  const onTouchEnd = () => {
    if (pull >= 70) refresh();
    pullStart.current = null;
    setPull(0);
  };

  const onScroll = () => {
    const el = scroller.current;
    if (!el) return;
    const i = Math.round(el.scrollTop / el.clientHeight);
    if (i !== feedIndex) setFeedIndex(i);
  };

  return (
    <div className="relative flex h-full flex-col overflow-hidden">
      <div className="pointer-events-none absolute inset-0 hidden md:block" aria-hidden>
        <span className="orb -top-10 left-[6%] size-72" style={{ "--orb": "var(--orb-1)" } as React.CSSProperties} />
        <span className="orb top-[38%] right-[4%] size-96 [animation-delay:-5s]" style={{ "--orb": "var(--orb-2)" } as React.CSSProperties} />
        <span className="orb bottom-[-4rem] left-[18%] size-56 [animation-delay:-9s]" style={{ "--orb": "var(--orb-3)" } as React.CSSProperties} />
        <span className="orb top-[18%] left-[42%] size-32 [animation-delay:-3s]" style={{ "--orb": "var(--orb-4)" } as React.CSSProperties} />
        <span className="orb right-[22%] bottom-[8%] size-40 [animation-delay:-7s]" style={{ "--orb": "var(--orb-5)" } as React.CSSProperties} />
      </div>
      <div className="relative flex items-center justify-center gap-2 px-4 pb-2">
        <div role="tablist" aria-label="Feed" className="flex w-full max-w-sm rounded-full border border-ink-line p-1">
          {(["for-you", "following"] as const).map((t) => (
            <button
              key={t}
              role="tab"
              type="button"
              aria-selected={tab === t}
              onClick={() => setTab(t)}
              className={`flex-1 rounded-full py-1.5 text-sm ${
                tab === t ? "bg-white/10 text-white" : "text-muted hover:text-white"
              }`}
            >
              {t === "for-you" ? "For You" : "Following"}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={refresh}
          aria-label="Refresh feed"
          title="Fresh set of cards"
          className="flex size-10 shrink-0 items-center justify-center rounded-full border border-ink-line text-muted hover:bg-white/5 hover:text-white"
        >
          <RefreshCw size={16} aria-hidden className={spin ? "animate-spin" : ""} />
        </button>
      </div>
      {pull > 0 && (
        // Floats over the feed rather than pushing it down, so the feed's size never changes mid-swipe.
        <p
          className="pointer-events-none absolute top-14 left-1/2 z-10 -translate-x-1/2 text-xs text-faint"
          style={{ opacity: Math.min(1, pull / 70) }}
        >
          {pull >= 70 ? "Release to refresh" : "Pull to refresh"}
        </p>
      )}
      {tab === "for-you" && feed.some((i) => i.kind === "daily") && feed[feedIndex]?.kind !== "daily" && !dailyDone && (
        <button
          type="button"
          onClick={() => scroller.current?.scrollTo({ top: feed.findIndex((i) => i.kind === "daily") * scroller.current.clientHeight, behavior: "smooth" })}
          className="absolute top-[3.6rem] left-1/2 z-10 flex -translate-x-1/2 items-center gap-2 rounded-full border border-lavender/50 bg-lavender/15 px-4 py-1.5 text-sm text-white hover:bg-lavender/25"
        >
          <span className="size-1.5 rounded-full bg-lavender" aria-hidden /> Today&rsquo;s question is waiting
        </button>
      )}
      {spin && (
        <p role="status" className="pointer-events-none absolute top-24 left-1/2 z-20 -translate-x-1/2 rounded-full border border-ink-line bg-[#101019]/90 px-4 py-1.5 text-sm text-white">
          Fresh set of cards
        </p>
      )}
      <UndoToast />
      {!hydrated || !ready ? null : feed.length === 0 ? (
        <div className="relative mx-auto mt-16 max-w-xs text-center text-muted">
          <p>
            {allFeed.length > 0
              ? "You've answered everything in this feed. Come back later, or explore the map."
              : "Follow a few topics on World Map and their thoughts will show up here."}
          </p>
          {allFeed.length > 0 && (
            <button type="button" onClick={resetFeed} className="mt-4 rounded-full border border-ink-line px-4 py-2 text-sm text-white hover:bg-white/5">
              Start this feed again
            </button>
          )}
        </div>
      ) : (
        <div
          key={shuffle}
          ref={scroller}
          onScroll={onScroll}
          onTouchStart={onTouchStart}
          onTouchMove={onTouchMove}
          onTouchEnd={onTouchEnd}
          className={`no-scrollbar relative min-h-0 flex-1 [overflow-anchor:none] snap-y snap-mandatory overflow-y-auto ${shuffle > 0 ? "feed-fresh" : ""}`}
          aria-label="Thought feed. Scroll for the next thought."
        >
          {feed.map((i, n) =>
            // Only the cards near the one on screen are built; the rest are empty, same-height slots.
            // Building hundreds of cards at once made every swipe and tap lag on phones.
            Math.abs(n - feedIndex) > WINDOW ? (
              <div key={i.key} aria-hidden className="h-full snap-start snap-always" />
            ) : i.kind === "daily" ? (
              <DailyCard key={i.key} prompt={i.prompt} />
            ) : i.kind === "thought" ? (
              <FeedCard key={i.key} thought={i.thought} />
            ) : i.kind === "swipe" ? (
              <SwipeCard key={i.key} itemKey={i.key} target={i.target} parent={i.parent} />
            ) : (
              <ChainCard key={i.key} itemKey={i.key} chain={i.chain} />
            ),
          )}
        </div>
      )}
    </div>
  );
}
