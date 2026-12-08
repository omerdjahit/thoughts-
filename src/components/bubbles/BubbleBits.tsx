"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Check, Link2, Map as MapIcon, Plus, Users } from "lucide-react";
import { rootOf, topicsById } from "@/lib/content";
import { topicStyle } from "@/lib/topic-style";
import { useContent } from "@/store/content";
import { bubbleTopicId, useBubbles, type Bubble } from "@/store/bubbles";
import { useNotice } from "@/store/notice";

/** Real member count: the database's, or (on this device only) just you once you've joined. */
export function useMembers(b: Bubble) {
  const joined = useContent((s) => !!s.followedTopics[bubbleTopicId(b.id)]);
  const counted = useBubbles((s) => s.members[b.id]);
  return { joined, members: Math.max(counted ?? 0, joined ? 1 : 0) };
}

export function JoinButton({ bubble, size = "md" }: { bubble: Bubble; size?: "sm" | "md" }) {
  const { joined } = useMembers(bubble);
  const toggle = useContent((s) => s.toggleFollow);
  return (
    <button
      type="button"
      aria-pressed={joined}
      onClick={() => toggle(bubbleTopicId(bubble.id))}
      className={`flex items-center gap-1.5 rounded-full font-semibold transition-colors ${
        size === "sm" ? "px-3 py-1 text-xs" : "px-4 py-2 text-sm"
      } ${joined ? "bg-white/10 text-white" : "bg-lavender-deep text-white hover:bg-lavender-deep/90"}`}
    >
      {joined ? <Check size={14} aria-hidden /> : <Plus size={14} aria-hidden />}
      {joined ? "Joined" : "Join"}
    </button>
  );
}

export function BubbleCard({ bubble }: { bubble: Bubble }) {
  const { members } = useMembers(bubble);
  const posts = useContent((s) => s.contributions.filter((c) => c.bubbleId === bubble.id && !c.parentId).length);
  const root = rootOf(bubble.anchorTopic);
  const color = topicStyle(root?.id).color;
  return (
    <li
      className="flex items-center gap-4 rounded-3xl border border-ink-line bg-white/[0.03] p-4 transition-colors hover:bg-white/[0.06]"
      style={{ borderColor: `color-mix(in oklab, ${color} 35%, var(--color-ink-line))` }}
    >
      <span
        className="grid size-12 shrink-0 place-items-center rounded-full text-lg font-bold"
        style={{ background: `color-mix(in oklab, ${color} 25%, transparent)`, boxShadow: `0 0 18px -4px ${color}` }}
        aria-hidden
      >
        {bubble.name.slice(0, 1).toUpperCase()}
      </span>
      <Link href={`/bubbles/${encodeURIComponent(bubble.id)}`} className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{bubble.name}</span>
        <span className="block truncate text-sm text-muted">{bubble.description || topicsById.get(bubble.anchorTopic)?.name}</span>
        <span className="mt-0.5 flex items-center gap-3 text-xs text-faint">
          <span>{root?.name}</span>
          <span className="flex items-center gap-1">
            <Users size={12} aria-hidden /> {members} {members === 1 ? "member" : "members"}
          </span>
          <span>
            {posts} {posts === 1 ? "thought" : "thoughts"}
          </span>
        </span>
      </Link>
      <JoinButton bubble={bubble} size="sm" />
    </li>
  );
}

export function BubbleLinks({ bubble }: { bubble: Bubble }) {
  const [copied, setCopied] = useState(false);
  const url = useMemo(
    () => (typeof window === "undefined" ? "" : `${window.location.origin}/bubbles/${encodeURIComponent(bubble.id)}`),
    [bubble.id],
  );
  const share = async () => {
    const text = `Join "${bubble.name}" on thoughts?`;
    try {
      if (navigator.share) await navigator.share({ title: bubble.name, text, url });
      else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      }
    } catch {
      /* closed the share sheet */
    }
  };
  return (
    <div className="flex flex-wrap gap-2">
      <button
        type="button"
        onClick={share}
        className="flex items-center gap-1.5 rounded-full border border-ink-line px-4 py-2 text-sm text-muted hover:text-white"
      >
        <Link2 size={15} aria-hidden /> {copied ? "Link copied" : "Invite people"}
      </button>
      <Link
        href={`/explore#${encodeURIComponent(bubbleTopicId(bubble.id))}`}
        onClick={() => useNotice.getState().clear()}
        className="flex items-center gap-1.5 rounded-full border border-ink-line px-4 py-2 text-sm text-muted hover:text-white"
      >
        <MapIcon size={15} aria-hidden /> See it on the map
      </Link>
    </div>
  );
}
