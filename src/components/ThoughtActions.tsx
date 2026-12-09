"use client";

import Link from "next/link";
import { Bookmark, Compass, MessageCircle, ThumbsDown, ThumbsUp } from "lucide-react";
import { useContent, useVoteCounts } from "@/store/content";
import { ThoughtMenu } from "./ThoughtMenu";
import { ShareButton } from "./ShareButton";
import { canVote, type Contribution } from "@/lib/types";

const btn =
  "flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm transition-colors hover:bg-white/8 disabled:opacity-40";

/**
 * Context-appropriate actions: questions get Discuss / Save / Explore;
 * perspectives and ideas also get Agree / Disagree.
 */
export function ThoughtActions({
  thought,
  compact = false,
  onDiscuss,
  hideVotes = false,
}: {
  thought: Contribution;
  compact?: boolean;
  /** Opens the answer section. Without it the Discuss button stays disabled. */
  onDiscuss?: () => void;
  /** Hide Agree/Disagree when the card already has its own side picker (For You). */
  hideVotes?: boolean;
}) {
  const vote = useContent((s) => s.vote);
  const toggleSave = useContent((s) => s.toggleSave);
  const isSaved = useContent((s) => !!s.saved[thought.id]);
  const { agree, disagree, mine } = useVoteCounts(thought.id);

  return (
    <div className={`flex flex-wrap items-center justify-center ${compact ? "gap-0.5" : "gap-1"}`}>
      {canVote(thought.type) && !hideVotes && (
        <>
          <button
            type="button"
            className={`${btn} ${mine === 1 ? "text-agree" : "text-white/85"}`}
            aria-pressed={mine === 1}
            onClick={() => vote(thought.id, 1)}
          >
            <ThumbsUp size={16} aria-hidden /> Agree{agree > 0 && <span className="text-xs opacity-70">{agree}</span>}
          </button>
          <button
            type="button"
            className={`${btn} ${mine === -1 ? "text-disagree" : "text-white/85"}`}
            aria-pressed={mine === -1}
            onClick={() => vote(thought.id, -1)}
          >
            <ThumbsDown size={16} aria-hidden /> Disagree
            {disagree > 0 && <span className="text-xs opacity-70">{disagree}</span>}
          </button>
        </>
      )}
      <button
        type="button"
        className={`${btn} text-white/85`}
        disabled={!onDiscuss}
        onClick={onDiscuss}
        title={onDiscuss ? undefined : "Conversations arrive in slice 3"}
      >
        <MessageCircle size={16} aria-hidden /> Discuss
      </button>
      <button
        type="button"
        className={`${btn} ${isSaved ? "text-lavender" : "text-white/85"}`}
        aria-pressed={isSaved}
        onClick={() => toggleSave(thought.id)}
      >
        <Bookmark size={16} aria-hidden fill={isSaved ? "currentColor" : "none"} /> {isSaved ? "Saved" : "Save"}
      </button>
      <ShareButton thought={thought} className="text-white/85" />
      <Link href={`/explore#${thought.topicIds[thought.topicIds.length - 1]}`} className={`${btn} text-white/85`}>
        <Compass size={16} aria-hidden /> Explore
      </Link>
      <ThoughtMenu thought={thought} />
    </div>
  );
}
