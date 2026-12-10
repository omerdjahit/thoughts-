"use client";

import { createContext, useContext } from "react";
import { Check, ChevronUp, CircleHelp, Lightbulb, LightbulbOff, MessageSquareQuote, Plus, ThumbsDown, ThumbsUp } from "lucide-react";
import { primaryTopic, rootOf } from "@/lib/content";
import { coveredBy } from "@/lib/follows";
import { topicStyle } from "@/lib/topic-style";
import { TYPE_TONE } from "@/lib/type-style";
import type { Contribution, ContributionType } from "@/lib/types";
import { useContent } from "@/store/content";
import { useFeedState } from "@/store/feed";
import { ThoughtMenu } from "@/components/ThoughtMenu";

/**
 * Shared pieces of the For You "scene" look. The glowing backdrop is one layer for the whole
 * feed (FeedBackdrop), so it stays put as you swipe; each card carries its topic colour as an accent.
 */

export function topicOf(thought: Contribution) {
  const topic = primaryTopic(thought);
  const root = topic ? rootOf(topic.id) : undefined;
  return { topic, root, color: topicStyle(root?.id).color, deep: topicStyle(root?.id).deep };
}

/** The words for each side. Ideas are judged good or bad; perspectives are agreed or disagreed with. */
export function sides(type: ContributionType) {
  return type === "idea"
    ? { yes: "Good idea", no: "Bad idea", yesDone: "Good idea", noDone: "Bad idea", yesShort: "good idea", noShort: "bad idea", YesIcon: Lightbulb, NoIcon: LightbulbOff, ask: "Good idea or bad idea?" }
    : { yes: "Agree", no: "Disagree", yesDone: "You agreed", noDone: "You disagreed", yesShort: "agree", noShort: "disagree", YesIcon: ThumbsUp, NoIcon: ThumbsDown, ask: "Do you agree?" };
}

const TYPE_ICON = { question: CircleHelp, perspective: MessageSquareQuote, idea: Lightbulb } as const;
const TYPE_SENTENCE = { question: "A question", perspective: "A perspective", idea: "An idea" } as const;

/** Actions the page gives every card (it knows the feed order). */
export const FeedActions = createContext<{ seeLess: (thought: Contribution) => void }>({ seeLess: () => {} });

/** + / ✓ to follow the card's topic, right where you see it. */
function FollowMini({ topicId, name, color }: { topicId: string; name: string; color: string }) {
  const following = useContent((s) => !!coveredBy(s.followedTopics, topicId));
  const toggle = useContent((s) => s.toggleFollow);
  return (
    <button
      type="button"
      onClick={() => toggle(topicId)}
      aria-pressed={following}
      aria-label={following ? `Following ${name}. Tap to unfollow` : `Follow ${name}`}
      className="flex h-7 shrink-0 items-center gap-1 rounded-full px-2.5 text-[11px] font-semibold transition-colors"
      style={
        following
          ? { color: "rgb(255 255 255 / 0.6)", background: "rgb(255 255 255 / 0.06)" }
          : { color, background: `color-mix(in oklab, ${color} 14%, transparent)`, boxShadow: `inset 0 0 0 1px color-mix(in oklab, ${color} 45%, transparent)` }
      }
    >
      {following ? <Check size={12} aria-hidden /> : <Plus size={12} aria-hidden />}
      {following ? "Following" : "Follow"}
    </button>
  );
}

/**
 * The top of every card, in plain words: what it is ("An idea"), where it lives
 * (Psychology › Overthinking), a Follow button for that topic, and the ⋯ menu.
 */
export function SceneMeta({ thought, menu = false }: { thought: Contribution; menu?: boolean }) {
  const { topic, root, color } = topicOf(thought);
  const tone = TYPE_TONE[thought.type];
  const Icon = TYPE_ICON[thought.type];
  const { seeLess } = useContext(FeedActions);
  const place = topic ?? root;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <span className="flex items-center gap-1.5 text-[15px] font-semibold" style={{ color: tone }}>
          <Icon size={17} aria-hidden /> {TYPE_SENTENCE[thought.type]}
        </span>
        {menu && (
          <span className="ml-auto shrink-0">
            <ThoughtMenu thought={thought} seeLess={place ? { label: `See less of ${place.name}`, run: () => seeLess(thought) } : undefined} />
          </span>
        )}
      </div>
      <div className="flex min-w-0 items-center gap-2 text-[13px]">
        <span className="text-white/50">in</span>
        <span className="flex min-w-0 items-center gap-1.5 font-semibold" style={{ color }}>
          <span className="size-2 shrink-0 rounded-full" style={{ background: color, boxShadow: `0 0 10px ${color}` }} aria-hidden />
          <span className="truncate">
            {root?.name}
            {topic && root && topic.id !== root.id && <span className="text-white/60"> › {topic.name}</span>}
          </span>
        </span>
        {place && <FollowMini topicId={place.id} name={place.name} color={color} />}
      </div>
    </div>
  );
}

/** A faint "swipe up" nudge, until you've swiped once. */
export function SwipeHint() {
  const swiped = useFeedState((s) => s.swiped);
  if (swiped) return null;
  return (
    <p className="flex items-center justify-center gap-1.5 text-xs text-white/45">
      <ChevronUp size={14} aria-hidden /> Not for you? Swipe up for the next one
    </p>
  );
}

/**
 * Big type for short thoughts, calmer type for long ones, so every card reads like a poster.
 * Inside a card (less room) everything steps down one size.
 */
export function thoughtSize(text: string, inCard = false) {
  const n = text.length + (inCard ? 70 : 0);
  if (n <= 70) return "text-[2rem] leading-[1.12] sm:text-[2.6rem] lg:text-6xl";
  if (n <= 130) return "text-[1.7rem] leading-[1.16] sm:text-[2.2rem] lg:text-5xl";
  if (n <= 220) return "text-[1.4rem] leading-[1.22] sm:text-3xl lg:text-4xl";
  return "text-[1.15rem] leading-snug sm:text-2xl lg:text-3xl";
}

/** A round action with a tiny caption, used in the row under each thought. */
export function DockButton({
  label,
  caption,
  onClick,
  active,
  activeClass = "text-lavender",
  children,
}: {
  label: string;
  caption?: string;
  onClick?: () => void;
  active?: boolean;
  activeClass?: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={active}
      onClick={onClick}
      className={`group flex flex-col items-center gap-1 text-[11px] ${active ? activeClass : "text-white/70"}`}
    >
      <span className="dock-btn">{children}</span>
      <span className="leading-none">{caption ?? label}</span>
    </button>
  );
}
