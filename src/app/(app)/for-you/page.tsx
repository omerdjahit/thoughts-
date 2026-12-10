"use client";

import { Plus, RefreshCw, Undo2 } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { primaryTopic, rootOf, topicsById } from "@/lib/content";
import { coveredBy, lineage } from "@/lib/follows";
import { topicStyle } from "@/lib/topic-style";
import { useFeedState } from "@/store/feed";
import { isMine, useContent } from "@/store/content";
import { useUi } from "@/store/ui";
import { dailyIdFor } from "@/lib/daily";
import { buildFeed, type FeedItem } from "@/lib/feed-items";
import { FeedActions } from "@/components/feed/scene";
import { ChainCard } from "@/components/feed/ChainCard";
import { DailyCard } from "@/components/feed/DailyCard";
import { SwipeCard } from "@/components/feed/SwipeCard";
import { UndoToast } from "@/components/feed/UndoToast";
import { ThoughtScene } from "@/components/feed/ThoughtScene";
import { EditTopics } from "@/components/EditTopics";
import type { Contribution } from "@/lib/types";
import { TYPE_TONE } from "@/lib/type-style";
import type { ThoughtType } from "@/store/ui";

/** The thought a feed card is about (for learning and "See less"). */
function thoughtOf(i: FeedItem): Contribution | undefined {
  return i.kind === "thought" ? i.thought : i.kind === "swipe" ? i.target : i.kind === "chain" ? i.chain[0] : undefined;
}

function useFeed(tab: "for-you" | "following", topicFilter: string | null) {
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
  const seen = useMemo(() => (hydrated ? useFeedState.getState().seen : {}), [hydrated, shuffle, tab, topicFilter]); // eslint-disable-line react-hooks/exhaustive-deps
  // What the feed has learned about you, frozen the same way: it shapes the next deal, never the cards in front of you.
  const taste = useMemo(() => {
    const s = useFeedState.getState();
    return hydrated ? { affinity: s.affinity, seeLess: s.seeLess } : { affinity: {}, seeLess: {} };
  }, [hydrated, shuffle, tab, topicFilter]); // eslint-disable-line react-hooks/exhaustive-deps
  const items = useMemo(() => {
    // Wait for the clock so today's question is in place before anything is shown (nothing gets inserted above).
    if (!dailyToday) return [];
    // Following one topic: only that topic. Otherwise: anything you follow (a topic covers what's inside it).
    const scope: Record<string, true> = topicFilter ? { [topicFilter]: true } : followed;
    const isFollowed = (c: Contribution) => c.topicIds.some((t) => coveredBy(scope, t));
    return buildFeed(contributions, isFollowed, tab, dailyToday, shuffle, seen, taste);
  }, [contributions, followed, tab, topicFilter, dailyToday, shuffle, seen, taste]);
  return [items, !!dailyToday] as const;
}

/** The type of a feed card, for the type chips. Today's question is a question. */
function typeOf(i: FeedItem): ThoughtType | undefined {
  return i.kind === "daily" ? "question" : thoughtOf(i)?.type;
}

const TYPE_CHIPS: { id: ThoughtType | null; label: string }[] = [
  { id: null, label: "All" },
  { id: "question", label: "Questions" },
  { id: "perspective", label: "Perspectives" },
  { id: "idea", label: "Ideas" },
];

/** How many cards either side of the current one are kept built. */
const WINDOW = 2;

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
  const [topicFilter, setTopicFilter] = useState<string | null>(null);
  const followed = useContent((s) => s.followedTopics);
  const followedList = useMemo(
    () => Object.keys(followed).map((id) => topicsById.get(id)).filter((t) => !!t).sort((a, b) => a!.name.localeCompare(b!.name)) as NonNullable<ReturnType<typeof topicsById.get>>[],
    [followed],
  );
  const pickFilter = (id: string | null) => {
    setTopicFilter(id);
    setFeedIndex(0);
  };
  const [allFeed, ready] = useFeed(tab, tab === "following" ? topicFilter : null);
  const dismissed = useFeedState((s) => s.dismissed);
  const feedType = useUi((s) => s.feedType);
  const setFeedType = useUi((s) => s.setFeedType);
  const feed = useMemo(
    () => (hydrated ? allFeed.filter((i) => !answered[i.key] && !dismissed[i.key] && (!feedType || typeOf(i) === feedType)) : []),
    [allFeed, answered, dismissed, hydrated, feedType],
  );
  const scroller = useRef<HTMLDivElement>(null);
  const markSeen = useFeedState((s) => s.markSeen);
  // The card on screen counts as seen.
  useEffect(() => {
    if (hydrated && feed[feedIndex]) markSeen(feed[feedIndex].key);
  }, [hydrated, feed, feedIndex, markSeen]);

  // Learn from time spent: lingering on a card is interest, flicking straight past is a soft "not this".
  const learn = useFeedState((s) => s.learn);
  const setSwiped = useFeedState((s) => s.setSwiped);
  const onCard = useRef<{ key: string; at: number; thought?: Contribution } | null>(null);
  useEffect(() => {
    const item = feed[feedIndex];
    const prev = onCard.current;
    if (prev && prev.key !== item?.key) {
      const dt = Date.now() - prev.at;
      const t = prev.thought;
      if (t) {
        const acted = useContent.getState().myVotes[t.id] !== undefined;
        if (dt > 7000) learn(t, "linger");
        else if (dt < 1500 && !acted) learn(t, "skip");
      }
      setSwiped();
    }
    if (item && prev?.key !== item.key) onCard.current = { key: item.key, at: Date.now(), thought: thoughtOf(item) };
  }, [feed, feedIndex, learn, setSwiped]);

  // "See less of this topic": the card goes, and so do the next cards from that topic.
  const seeLessOf = useFeedState((s) => s.seeLessOf);
  const seeLess = useCallback(
    (t: Contribution) => {
      const topic = primaryTopic(t);
      if (!topic) return;
      const ahead = feed.slice(feedIndex).filter((i) => {
        const c = thoughtOf(i);
        return c && lineage(c.topicIds[0]).includes(topic.id);
      });
      seeLessOf(topic.id, topic.name, ahead.map((i) => i.key));
    },
    [feed, feedIndex, seeLessOf],
  );
  const actions = useMemo(() => ({ seeLess }), [seeLess]);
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

  // The 3D deck motion: each card near the screen learns how far it is from the middle (--p),
  // and leans, shrinks and fades by that much (see .feed-deck). Written straight to the DOM, once a frame.
  const frame = useRef(0);
  const placeCards = useCallback(() => {
    const el = scroller.current;
    if (!el || !el.clientHeight) return;
    const at = el.scrollTop / el.clientHeight;
    const from = Math.max(0, Math.floor(at) - 1);
    const to = Math.min(el.children.length - 1, Math.ceil(at) + 1);
    for (let n = from; n <= to; n++) {
      const card = el.children[n] as HTMLElement;
      const p = Math.max(-1.2, Math.min(1.2, n - at));
      card.style.setProperty("--p", p.toFixed(4));
      card.style.setProperty("--ap", Math.abs(p).toFixed(4));
    }
  }, []);
  useLayoutEffect(() => {
    placeCards();
  });
  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const onScroll = () => {
    const el = scroller.current;
    if (!el) return;
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(placeCards);
    const i = Math.round(el.scrollTop / el.clientHeight);
    if (i !== feedIndex) setFeedIndex(i);
  };

  const showDailyNudge =
    tab === "for-you" && feed.some((i) => i.kind === "daily") && feed[feedIndex]?.kind !== "daily" && !dailyDone;

  return (
    <div className="under-header relative flex flex-col overflow-hidden [--under-extra:0px]">
      {/* One calm backdrop for the whole feed: it stays put while the cards swipe past. */}
      <div aria-hidden className="feed-sky">
        <span className="feed-sky-glow" />
      </div>
      <div className="relative z-10 flex items-center gap-2 px-5 pb-1">
        <div role="tablist" aria-label="Feed" className="flex items-center gap-5">
          {(["for-you", "following"] as const).map((t) => (
            <button
              key={t}
              role="tab"
              type="button"
              aria-selected={tab === t}
              onClick={() => setTab(t)}
              className={`feed-tab py-2 text-[17px] font-semibold transition-colors ${tab === t ? "text-white" : "text-white/45 hover:text-white/80"}`}
            >
              {t === "for-you" ? "For You" : "Following"}
              {t === "following" && followedList.length > 0 && <span className="ml-1.5 text-xs font-medium text-white/40">{followedList.length}</span>}
            </button>
          ))}
        </div>
        <div className="ml-auto flex items-center gap-2">
          {showDailyNudge && (
            <button
              type="button"
              onClick={() => scroller.current?.scrollTo({ top: feed.findIndex((i) => i.kind === "daily") * scroller.current.clientHeight, behavior: "smooth" })}
              className="daily-nudge flex h-9 items-center gap-2 rounded-full px-3.5 text-sm font-medium text-white"
              aria-label="Go to today's question"
            >
              <span className="size-1.5 rounded-full bg-lavender shadow-[0_0_8px_#a78bfa]" aria-hidden /> Today
            </button>
          )}
          <button
            type="button"
            onClick={refresh}
            aria-label="Refresh feed"
            title="Fresh set of cards"
            className="flex size-9 shrink-0 items-center justify-center rounded-full bg-white/6 text-white/70 ring-1 ring-white/10 hover:bg-white/12 hover:text-white"
          >
            <RefreshCw size={15} aria-hidden className={spin ? "animate-spin" : ""} />
          </button>
        </div>
      </div>
      {/* What you want in the feed: everything, or only questions, perspectives or ideas. */}
      <div className="no-scrollbar relative z-10 flex shrink-0 items-center gap-2 overflow-x-auto px-5 pt-1 pb-2" role="toolbar" aria-label="Show">
        {TYPE_CHIPS.map((c) => (
          <button
            key={c.label}
            type="button"
            onClick={() => {
              setFeedType(c.id);
              if (scroller.current) scroller.current.scrollTop = 0;
            }}
            aria-pressed={feedType === c.id}
            className={`topic-chip ${feedType === c.id ? "is-on" : ""}`}
            style={c.id ? ({ "--c": TYPE_TONE[c.id] } as React.CSSProperties) : undefined}
          >
            {c.id && <span className="size-2 rounded-full" style={{ background: TYPE_TONE[c.id] }} aria-hidden />}
            {c.label}
          </button>
        ))}
      </div>
      {tab === "following" && (
        // Your topics, right there: tap one to see only that topic.
        <div className="no-scrollbar relative z-10 flex shrink-0 items-center gap-2 overflow-x-auto px-5 pt-1 pb-2" role="toolbar" aria-label="Your topics">
          <EditTopics label="Edit" className="topic-chip edit-topics-chip" />
          <button type="button" onClick={() => pickFilter(null)} aria-pressed={!topicFilter} className={`topic-chip ${!topicFilter ? "is-on" : ""}`}>
            All your topics
          </button>
          {followedList.map((t) => {
            const color = topicStyle(rootOf(t.id)?.id).color;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => pickFilter(topicFilter === t.id ? null : t.id)}
                aria-pressed={topicFilter === t.id}
                className={`topic-chip ${topicFilter === t.id ? "is-on" : ""}`}
                style={{ "--c": color } as React.CSSProperties}
              >
                <span className="size-2 rounded-full" style={{ background: color }} aria-hidden />
                {t.name}
              </button>
            );
          })}
          <Link href="/explore" className="topic-chip text-white/60">
            <Plus size={13} aria-hidden /> Find topics
          </Link>
        </div>
      )}
      {pull > 0 && (
        // Floats over the feed rather than pushing it down, so the feed's size never changes mid-swipe.
        <p
          className="pointer-events-none absolute top-[calc(var(--header-h,3.25rem)+3.5rem)] left-1/2 z-10 -translate-x-1/2 text-xs text-faint"
          style={{ opacity: Math.min(1, pull / 70) }}
        >
          {pull >= 70 ? "Release to refresh" : "Pull to refresh"}
        </p>
      )}
      {spin && (
        <p role="status" className="pointer-events-none absolute top-[calc(var(--header-h,3.25rem)+6rem)] left-1/2 z-20 -translate-x-1/2 rounded-full border border-ink-line bg-[#101019]/90 px-4 py-1.5 text-sm text-white">
          Fresh set of cards
        </p>
      )}
      <UndoToast />
      <SeeLessToast />
      {!hydrated || !ready ? null : feed.length === 0 ? (
        <div className="relative mx-auto mt-16 max-w-xs text-center text-muted">
          <p>
            {feedType
              ? `No ${TYPE_CHIPS.find((c) => c.id === feedType)?.label.toLowerCase()} left here right now. Tap All to see everything.`
              : allFeed.length > 0
              ? "You've answered everything in this feed. Come back later, or explore the map."
              : topicFilter
                ? "Nothing new in this topic yet. Try All your topics."
                : tab === "following"
                  ? "Tap Edit above to pick the topics you want here."
                  : "Follow a few topics on World Map and their thoughts will show up here."}
          </p>
          {allFeed.length > 0 && !feedType && (
            <button type="button" onClick={resetFeed} className="mt-4 rounded-full border border-ink-line px-4 py-2 text-sm text-white hover:bg-white/5">
              Start this feed again
            </button>
          )}
        </div>
      ) : (
        <div
          key={`${shuffle}-${tab}-${topicFilter ?? ""}-${feedType ?? ""}`}
          ref={scroller}
          onScroll={onScroll}
          onTouchStart={onTouchStart}
          onTouchMove={onTouchMove}
          onTouchEnd={onTouchEnd}
          className={`no-scrollbar relative min-h-0 flex-1 [overflow-anchor:none] snap-y snap-mandatory overflow-y-auto ${shuffle > 0 ? "feed-fresh" : ""}`}
          data-feed
          aria-label="Thought feed. Scroll for the next thought."
        >
          <FeedActions.Provider value={actions}>
          {feed.map((i, n) =>
            // Only the cards near the one on screen are built; the rest are empty, same-height slots.
            // Building hundreds of cards at once made every swipe and tap lag on phones.
            Math.abs(n - feedIndex) > WINDOW ? (
              <div key={i.key} aria-hidden className="h-full snap-start snap-always" />
            ) : i.kind === "daily" ? (
              <DailyCard key={i.key} prompt={i.prompt} />
            ) : i.kind === "thought" ? (
              <ThoughtScene key={i.key} thought={i.thought} />
            ) : i.kind === "swipe" ? (
              <SwipeCard key={i.key} itemKey={i.key} target={i.target} parent={i.parent} />
            ) : (
              <ChainCard key={i.key} itemKey={i.key} chain={i.chain} />
            ),
          )}
          </FeedActions.Provider>
        </div>
      )}
    </div>
  );
}

/** "Seeing less of Overthinking · Undo" */
function SeeLessToast() {
  const last = useFeedState((s) => s.lastSeeLess);
  const undo = useFeedState((s) => s.undoSeeLess);
  const [shown, setShown] = useState<number | null>(null);
  useEffect(() => {
    if (!last) return;
    setShown(last.at); // eslint-disable-line react-hooks/set-state-in-effect
    const t = setTimeout(() => setShown(null), 5000);
    return () => clearTimeout(t);
  }, [last]);
  if (!last || shown !== last.at) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(var(--dock-space)+1rem)] z-40 flex justify-center px-4 md:bottom-8">
      <div role="status" className="pointer-events-auto flex animate-[sheet-up_0.25s_ease-out] items-center gap-3 rounded-full border border-white/10 bg-ink-raised/95 py-2 pr-2 pl-5 text-sm shadow-xl">
        <span>
          You&rsquo;ll see less of <b>{last.name}</b>
        </span>
        <button type="button" onClick={undo} className="flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-1.5 font-semibold hover:bg-white/20">
          <Undo2 size={15} aria-hidden /> Undo
        </button>
      </div>
    </div>
  );
}
