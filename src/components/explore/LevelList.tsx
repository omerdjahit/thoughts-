"use client";

import { useMemo, useState } from "react";
import { Bookmark, ChevronRight, MessageCircle, ThumbsDown, ThumbsUp } from "lucide-react";
import { subtopicsOf, topicsById } from "@/lib/content";
import { topicStyle } from "@/lib/topic-style";
import { rootOf } from "@/lib/content";
import { useContent, useVoteCounts } from "@/store/content";
import { canVote, type Contribution } from "@/lib/types";
import { useUi } from "@/store/ui";
import { FollowButton } from "../FollowButton";
import { ShareButton } from "../ShareButton";
import { ThoughtMeta } from "../ThoughtMeta";

type Sort = "busiest" | "newest";
const PAGE = 20;

/**
 * List view of one map level, like a subreddit: the topic, its subtopics as chips, then every
 * thought inside it as a readable card. Tapping a card opens the same conversation as the map.
 */
export function LevelList({ topicId }: { topicId: string }) {
  const contributions = useContent((s) => s.contributions);
  const setTrail = useUi((s) => s.setTrail);
  const setSelectedId = useUi((s) => s.setSelectedId);
  const [sort, setSort] = useState<Sort>("busiest");
  const [shown, setShown] = useState(PAGE);
  const topic = topicsById.get(topicId)!;
  const color = topicStyle(rootOf(topicId)?.id ?? topicId).color;

  const { thoughts, replies } = useMemo(() => {
    const replies = new Map<string, number>();
    for (const c of contributions) if (c.rootId) replies.set(c.rootId, (replies.get(c.rootId) ?? 0) + 1);
    const thoughts = contributions.filter((c) => !c.parentId && c.topicIds.includes(topicId));
    return { thoughts, replies };
  }, [contributions, topicId]);

  const sorted = useMemo(() => {
    const list = [...thoughts];
    if (sort === "busiest") list.sort((a, b) => (replies.get(b.id) ?? 0) - (replies.get(a.id) ?? 0));
    else list.reverse(); // newest last in the store
    return list;
  }, [thoughts, replies, sort]);

  const subs = subtopicsOf(topicId);
  const countIn = (id: string) => thoughts.filter((c) => c.topicIds.includes(id)).length;

  return (
    <div className="mx-auto max-w-2xl">
      <header className="mb-5 flex items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold" style={{ color }}>
            {topic.name}
          </h1>
          <p className="mt-1 text-sm text-muted">
            {thoughts.length} {thoughts.length === 1 ? "thought" : "thoughts"}
          </p>
        </div>
        <FollowButton topicId={topic.id} name={topic.name} />
      </header>

      {subs.length > 0 && (
        <ul className="mb-6 flex flex-wrap gap-2" aria-label={`Inside ${topic.name}`}>
          {subs.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                onClick={() => {
                  setTrail(s.id);
                  setShown(PAGE);
                }}
                className="flex items-center gap-1 rounded-full border px-3 py-1.5 text-sm transition-colors hover:bg-white/5"
                style={{
                  borderColor: `color-mix(in oklab, ${color} 50%, transparent)`,
                }}
              >
                {s.name}
                <span className="text-xs text-faint">{countIn(s.id)}</span>
                <ChevronRight size={14} className="text-faint" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}

      <div role="tablist" aria-label="Sort thoughts" className="mb-4 flex gap-1 text-sm">
        {(["busiest", "newest"] as const).map((s) => (
          <button
            key={s}
            type="button"
            role="tab"
            aria-selected={sort === s}
            onClick={() => setSort(s)}
            className={`rounded-full px-3 py-1.5 transition-colors ${sort === s ? "bg-white/10 text-white" : "text-muted hover:text-white"}`}
          >
            {s === "busiest" ? "Busiest" : "Newest"}
          </button>
        ))}
      </div>

      {sorted.length === 0 && (
        <p className="py-10 text-center text-muted">No thoughts here yet. Be the first to share one.</p>
      )}

      <ul className="space-y-3">
        {sorted.slice(0, shown).map((c) => {
          const n = replies.get(c.id) ?? 0;
          return (
            <li key={c.id}>
              <article
                className="thought-bubble cursor-pointer p-5 transition-colors hover:bg-white/[0.03]"
                style={{ "--topic": color } as React.CSSProperties}
                onClick={(e) => {
                  // Buttons inside the card (vote, save, share) do their own thing.
                  if ((e.target as HTMLElement).closest("button, a")) return;
                  setSelectedId(c.id);
                }}
              >
                <ThoughtMeta thought={c} />
                <p className="mt-2 font-serif text-lg leading-snug font-medium">{c.body}</p>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedId(c.id)}
                    className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm text-white/85 transition-colors hover:bg-white/8"
                  >
                    <MessageCircle size={16} aria-hidden />
                    {n ? `${n} ${n === 1 ? "reply" : "replies"}` : "Reply"}
                  </button>
                  <CardActions thought={c} />
                </div>
              </article>
            </li>
          );
        })}
      </ul>
      {sorted.length > shown && (
        <button
          type="button"
          onClick={() => setShown((s) => s + PAGE)}
          className="mx-auto mt-5 block rounded-full border border-ink-line px-5 py-2 text-sm text-muted transition-colors hover:text-white"
        >
          Show more
        </button>
      )}
    </div>
  );
}

const act = "flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-sm transition-colors hover:bg-white/8";

/** The slim action row on a list card: agree/disagree (not on questions), save, share. */
function CardActions({ thought }: { thought: Contribution }) {
  const vote = useContent((s) => s.vote);
  const toggleSave = useContent((s) => s.toggleSave);
  const saved = useContent((s) => !!s.saved[thought.id]);
  const { agree, disagree, mine } = useVoteCounts(thought.id);
  return (
    <div className="flex items-center gap-0.5">
      {canVote(thought.type) && (
        <>
          <button
            type="button"
            aria-pressed={mine === 1}
            aria-label={`Agree (${agree})`}
            onClick={() => vote(thought.id, 1)}
            className={`${act} ${mine === 1 ? "text-agree" : "text-white/80"}`}
          >
            <ThumbsUp size={15} aria-hidden />
            {agree > 0 && <span className="text-xs">{agree}</span>}
          </button>
          <button
            type="button"
            aria-pressed={mine === -1}
            aria-label={`Disagree (${disagree})`}
            onClick={() => vote(thought.id, -1)}
            className={`${act} ${mine === -1 ? "text-disagree" : "text-white/80"}`}
          >
            <ThumbsDown size={15} aria-hidden />
            {disagree > 0 && <span className="text-xs">{disagree}</span>}
          </button>
        </>
      )}
      <button
        type="button"
        aria-pressed={saved}
        aria-label={saved ? "Saved" : "Save"}
        onClick={() => toggleSave(thought.id)}
        className={`${act} ${saved ? "text-lavender" : "text-white/80"}`}
      >
        <Bookmark size={15} aria-hidden fill={saved ? "currentColor" : "none"} />
      </button>
      <ShareButton thought={thought} className="text-white/80" />
    </div>
  );
}
