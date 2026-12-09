"use client";

import { primaryTopic, rootOf } from "@/lib/content";
import { topicStyle } from "@/lib/topic-style";
import { TYPE_TONE } from "@/lib/type-style";
import { TYPE_LABEL, type Contribution } from "@/lib/types";

/**
 * Shared pieces of the For You "scene" look. The glowing backdrop is one layer for the whole
 * feed (FeedBackdrop), so it stays put as you swipe; each card carries its topic colour as an accent.
 */

export function topicOf(thought: Contribution) {
  const topic = primaryTopic(thought);
  const root = topic ? rootOf(topic.id) : undefined;
  return { topic, root, color: topicStyle(root?.id).color, deep: topicStyle(root?.id).deep };
}

/** Topic and type, as a little glowing breadcrumb. */
export function SceneMeta({ thought, right }: { thought: Contribution; right?: React.ReactNode }) {
  const { topic, root, color } = topicOf(thought);
  const tone = TYPE_TONE[thought.type];
  return (
    <div className="flex items-center gap-2 text-[12px] font-semibold">
      <span
        className="flex min-w-0 items-center gap-2 rounded-full py-1 pr-3 pl-2"
        style={{ background: `color-mix(in oklab, ${color} 14%, transparent)`, color }}
      >
        <span className="size-2 shrink-0 rounded-full" style={{ background: color, boxShadow: `0 0 10px ${color}` }} aria-hidden />
        <span className="truncate">
          {root?.name}
          {topic && root && topic.id !== root.id && <span className="text-white/55"> · {topic.name}</span>}
        </span>
      </span>
      <span className="shrink-0 tracking-[0.14em] uppercase" style={{ color: tone }}>
        {TYPE_LABEL[thought.type]}
      </span>
      {right && <span className="ml-auto shrink-0">{right}</span>}
    </div>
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
