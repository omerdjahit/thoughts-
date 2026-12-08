"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { rootOf } from "@/lib/content";
import { topicStyle } from "@/lib/topic-style";
import { useContent, useReplyCount } from "@/store/content";
import { useUi } from "@/store/ui";
import { AnswerBox } from "@/components/AnswerBox";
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
  const markAnswered = useUi((s) => s.markAnswered);
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<"idle" | "sent" | "leaving">("idle");

  // Answered: light up in the topic colour, hold a beat, float away, then drop out of the feed.
  const onSent = () => {
    setState("sent");
    setTimeout(() => setState("leaving"), 900);
    setTimeout(() => markAnswered(thought.id), 1650);
  };

  return (
    <div className="flex h-full snap-start snap-always overflow-y-auto px-4 py-3 sm:px-8">
      <div className="m-auto flex w-full max-w-md flex-col items-center gap-4 lg:max-w-3xl xl:max-w-4xl">
        <div className={`w-full ${state === "idle" ? "card-float" : ""}`}>
          <article
            data-state={state}
            className="thought-bubble flex w-full flex-col gap-5 p-6 sm:p-8 lg:p-12"
            style={{ "--topic": style.color } as React.CSSProperties}
          >
            <div>
              <ThoughtMeta thought={thought} />
              <p className="mt-3 text-xl leading-snug font-bold sm:text-2xl lg:text-4xl">{thought.body}</p>
            </div>
            <AnswerBox thought={thought} onSent={onSent} disabled={state !== "idle"} />
            <div className="flex items-center justify-between text-sm">
              <button type="button" onClick={() => setOpen(true)} className="text-muted hover:text-white">
                {state !== "idle"
                  ? "Posted. Nice one."
                  : replies > 0
                    ? `Read ${replies} ${replies === 1 ? "reply" : "replies"}`
                    : "No replies yet. Be the first."}
              </button>
            </div>
          </article>
        </div>
        <ThoughtActions thought={thought} hideVotes onDiscuss={() => setOpen(true)} />
        {open && <AnswerSheet thought={thought} onClose={() => setOpen(false)} />}
      </div>
    </div>
  );
}

export default function ForYouPage() {
  const tab = useUi((s) => s.feedTab);
  const setTab = useUi((s) => s.setFeedTab);
  const feedIndex = useUi((s) => s.feedIndex);
  const setFeedIndex = useUi((s) => s.setFeedIndex);
  const answered = useUi((s) => s.answeredIds);
  const allFeed = useFeed(tab);
  const feed = useMemo(() => allFeed.filter((c) => !answered[c.id]), [allFeed, answered]);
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
    <div className="relative flex h-full flex-col overflow-hidden">
      <div className="pointer-events-none absolute inset-0 hidden md:block" aria-hidden>
        <span className="orb -top-10 left-[6%] size-72" style={{ "--orb": "#7c3aed" } as React.CSSProperties} />
        <span className="orb top-[38%] right-[4%] size-96 [animation-delay:-5s]" style={{ "--orb": "#22d3ee" } as React.CSSProperties} />
        <span className="orb bottom-[-4rem] left-[18%] size-56 [animation-delay:-9s]" style={{ "--orb": "#f472b6" } as React.CSSProperties} />
        <span className="orb top-[18%] left-[42%] size-32 [animation-delay:-3s]" style={{ "--orb": "#a78bfa" } as React.CSSProperties} />
        <span className="orb right-[22%] bottom-[8%] size-40 [animation-delay:-7s]" style={{ "--orb": "#34d399" } as React.CSSProperties} />
      </div>
      <div className="relative flex justify-center px-4 pb-2">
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
          {allFeed.length > 0
            ? "You've answered everything in this feed. Come back later, or explore the map."
            : "Follow a few topics on World Map and their thoughts will show up here."}
        </p>
      ) : (
        <div
          ref={scroller}
          onScroll={onScroll}
          className="no-scrollbar relative min-h-0 flex-1 snap-y snap-mandatory overflow-y-auto"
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
