"use client";

import { RefreshCw } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { rootOf } from "@/lib/content";
import { useFeedState } from "@/store/feed";
import { isMine, useContent } from "@/store/content";
import { useUi } from "@/store/ui";
import { dailyIdFor } from "@/lib/daily";
import { buildFeed } from "@/lib/feed-items";
import { ChainCard } from "@/components/feed/ChainCard";
import { DailyCard } from "@/components/feed/DailyCard";
import { SwipeCard } from "@/components/feed/SwipeCard";
import { UndoToast } from "@/components/feed/UndoToast";
import { ThoughtScene } from "@/components/feed/ThoughtScene";
import type { Contribution } from "@/lib/types";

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

  const showDailyNudge =
    tab === "for-you" && feed.some((i) => i.kind === "daily") && feed[feedIndex]?.kind !== "daily" && !dailyDone;

  return (
    <div className="relative flex h-full flex-col overflow-hidden">
      {/* One backdrop for the whole feed: it stays put while the cards swipe past. */}
      <div aria-hidden className="feed-backdrop">
        <span className="fb fb-1" />
        <span className="fb fb-2" />
        <span className="fb fb-3" />
        <span className="fb fb-4" />
        <span className="fb fb-5" />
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
      {pull > 0 && (
        // Floats over the feed rather than pushing it down, so the feed's size never changes mid-swipe.
        <p
          className="pointer-events-none absolute top-14 left-1/2 z-10 -translate-x-1/2 text-xs text-faint"
          style={{ opacity: Math.min(1, pull / 70) }}
        >
          {pull >= 70 ? "Release to refresh" : "Pull to refresh"}
        </p>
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
          data-feed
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
              <ThoughtScene key={i.key} thought={i.thought} />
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
