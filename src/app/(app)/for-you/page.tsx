"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { rootOf } from "@/lib/content";
import { topicStyle } from "@/lib/topic-style";
import { useContent, useReplyCount } from "@/store/content";
import { useUi } from "@/store/ui";
import { AnswerSheet } from "@/components/AnswerSheet";
import { ThoughtActions } from "@/components/ThoughtActions";
import { ThoughtMeta } from "@/components/ThoughtMeta";
import type { Contribution } from "@/lib/types";

/** Deterministic shuffle so the feed order is stable between visits. */
function seededShuffle<T>(items: T[], seed = 7): T[] {
  const a = [...items];
  let s = seed;
  for (let i = a.length - 1; i > 0; i--) {
    s = (s * 9301 + 49297) % 233280;
    const j = Math.floor((s / 233280) * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * For You blends followed topics with discovery (roughly 2 followed : 1 other for now;
 * proper ranking comes in Phase 3). Following shows only followed topics.
 */
function useFeed(tab: "for-you" | "following") {
  const contributions = useContent((s) => s.contributions);
  const followed = useContent((s) => s.followedTopics);
  return useMemo(() => {
    const roots = seededShuffle(contributions.filter((c) => !c.parentId));
    const isFollowed = (c: Contribution) => c.topicIds.some((t) => followed[t] || followed[rootOf(t)?.id ?? ""]);
    const mine = roots.filter(isFollowed);
    if (tab === "following") return mine;
    const other = roots.filter((c) => !isFollowed(c));
    const out: Contribution[] = [];
    while (mine.length || other.length) {
      if (mine.length) out.push(mine.shift()!);
      if (mine.length) out.push(mine.shift()!);
      if (other.length) out.push(other.shift()!);
    }
    return out;
  }, [contributions, followed, tab]);
}

function FeedCard({ thought }: { thought: Contribution }) {
  const root = rootOf(thought.topicIds[0]);
  const style = topicStyle(root?.id);
  const replies = useReplyCount(thought.id);
  const [open, setOpen] = useState(false);
  return (
    <div className="flex h-full snap-start snap-always flex-col items-center justify-center gap-6 px-6">
      <article
        className="thought-bubble flex aspect-[4/3.4] w-full max-w-md flex-col justify-between p-7"
        style={{ "--topic": style.color } as React.CSSProperties}
      >
        <div>
          <ThoughtMeta thought={thought} />
          <p className="mt-4 text-xl leading-snug font-bold sm:text-2xl">{thought.body}</p>
        </div>
        <button type="button" onClick={() => setOpen(true)} className="self-start text-sm text-muted hover:text-white">
          {replies > 0
            ? `${replies} ${replies === 1 ? "reply" : "replies"} · tap to join in`
            : "No replies yet. Be the first."}
        </button>
      </article>
      <ThoughtActions thought={thought} onDiscuss={() => setOpen(true)} />
      {open && <AnswerSheet thought={thought} onClose={() => setOpen(false)} />}
    </div>
  );
}

export default function ForYouPage() {
  const tab = useUi((s) => s.feedTab);
  const setTab = useUi((s) => s.setFeedTab);
  const feedIndex = useUi((s) => s.feedIndex);
  const setFeedIndex = useUi((s) => s.setFeedIndex);
  const feed = useFeed(tab);
  const scroller = useRef<HTMLDivElement>(null);

  // Restore the feed position when coming back to this tab.
  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollTop = feedIndex * el.clientHeight;
    // only on mount / tab change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  const onScroll = () => {
    const el = scroller.current;
    if (!el) return;
    const i = Math.round(el.scrollTop / el.clientHeight);
    if (i !== feedIndex) setFeedIndex(i);
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex justify-center px-4 pb-2">
        <div role="tablist" aria-label="Feed" className="flex w-full max-w-sm rounded-full border border-ink-line p-1">
          {(["for-you", "following"] as const).map((t) => (
            <button
              key={t}
              role="tab"
              type="button"
              aria-selected={tab === t}
              onClick={() => setTab(t)}
              className={`flex-1 rounded-full py-1.5 text-sm ${
                tab === t ? "bg-lavender-deep text-white" : "text-muted hover:text-white"
              }`}
            >
              {t === "for-you" ? "For You" : "Following"}
            </button>
          ))}
        </div>
      </div>
      {feed.length === 0 ? (
        <p className="mx-auto mt-16 max-w-xs text-center text-muted">
          Follow a few topics on World Map and their thoughts will show up here.
        </p>
      ) : (
        <div
          ref={scroller}
          onScroll={onScroll}
          className="no-scrollbar min-h-0 flex-1 snap-y snap-mandatory overflow-y-auto"
          aria-label="Thought feed. Scroll for the next thought."
        >
          {feed.map((c) => (
            <FeedCard key={c.id} thought={c} />
          ))}
        </div>
      )}
    </div>
  );
}
