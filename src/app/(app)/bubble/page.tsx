"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Users } from "lucide-react";
import { lineage } from "@/lib/follows";
import { rootOf } from "@/lib/content";
import { topicStyle } from "@/lib/topic-style";
import { TYPE_LABEL, type Contribution, type ContributionType } from "@/lib/types";
import { allBubbles, bubbleTopicId, useBubbles } from "@/store/bubbles";
import { useContent } from "@/store/content";
import { draftFor, saveDraft } from "@/store/social";
import { BubbleLinks, JoinButton, useMembers } from "@/components/bubbles/BubbleBits";
import { ThoughtMeta } from "@/components/ThoughtMeta";
import { ThoughtActions } from "@/components/ThoughtActions";
import { AnswerSheet } from "@/components/AnswerSheet";

const TYPES: ContributionType[] = ["question", "perspective", "idea"];

/** The bubble id from the address, e.g. /bubble#abc123 (a hash, so the page stays static). */
function useHashId() {
  const [id, setId] = useState<string | null>(null);
  useEffect(() => {
    const read = () => setId(decodeURIComponent(window.location.hash.slice(1)));
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  return id;
}

/** One community bubble (/bubble#<id>): who it's for, its thoughts (newest first), and a box to post in it. */
export default function BubblePage() {
  const hashId = useHashId();
  const id = hashId ?? "";
  const local = useBubbles((s) => s.local);
  const remote = useBubbles((s) => s.remote);
  const bubble = allBubbles({ local, remote }).find((b) => b.id === id);
  const contributions = useContent((s) => s.contributions);
  const posts = useMemo(
    () => contributions.filter((c) => c.bubbleId === id && !c.parentId).sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? "")),
    [contributions, id],
  );
  const [open, setOpen] = useState<Contribution | null>(null);

  if (hashId === null) return null; // still reading the address
  if (!bubble)
    return (
      <div className="mx-auto max-w-2xl px-5 pt-10 text-center">
        <p className="text-xl font-semibold">We couldn&rsquo;t find that bubble.</p>
        <p className="mt-2 text-muted">It may have been created on another device before shared accounts were switched on.</p>
        <Link href="/bubbles" className="mt-6 inline-block rounded-full bg-lavender-deep px-5 py-2.5 font-semibold">
          See all bubbles
        </Link>
      </div>
    );

  const root = rootOf(bubble.anchorTopic);
  const color = topicStyle(root?.id).color;

  return (
    <div className="no-scrollbar pb-dock overflow-y-auto px-5 under-header pb-16 md:px-8">
      <div className="mx-auto max-w-2xl space-y-6">
        <Link href="/bubbles" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-white">
          <ArrowLeft size={15} aria-hidden /> All bubbles
        </Link>
        <header
          className="rounded-3xl border p-6"
          style={{ borderColor: `color-mix(in oklab, ${color} 45%, transparent)`, boxShadow: `0 0 60px -30px ${color}` }}
        >
          <p className="text-xs font-semibold tracking-[0.14em] uppercase" style={{ color }}>
            {root?.name} · Bubble
          </p>
          <div className="mt-1 flex items-start justify-between gap-4">
            <h1 className="text-3xl leading-tight font-bold">{bubble.name}</h1>
            <JoinButton bubble={bubble} />
          </div>
          {bubble.description && <p className="mt-2 text-muted">{bubble.description}</p>}
          <Members bubble={bubble} posts={posts.length} />
          <div className="mt-4">
            <BubbleLinks bubble={bubble} />
          </div>
        </header>

        <BubbleComposer bubbleId={bubble.id} anchorTopic={bubble.anchorTopic} />

        <section aria-label="Thoughts in this bubble" className="space-y-3">
          {posts.length === 0 && <p className="text-muted">Nothing here yet. Start the first conversation.</p>}
          {posts.map((c) => (
            <article key={c.id} className="thought-bubble p-5" style={{ "--topic": color } as React.CSSProperties}>
              <ThoughtMeta thought={c} />
              <p className="mt-2 text-lg leading-snug">{c.body}</p>
              <div className="mt-3 -ml-2">
                <ThoughtActions thought={c} compact onDiscuss={() => setOpen(c)} />
              </div>
            </article>
          ))}
        </section>
      </div>
      {open && <AnswerSheet thought={open} onClose={() => setOpen(null)} />}
    </div>
  );
}

function Members({ bubble, posts }: { bubble: Parameters<typeof useMembers>[0]; posts: number }) {
  const { members } = useMembers(bubble);
  return (
    <p className="mt-3 flex items-center gap-3 text-sm text-faint">
      <span className="flex items-center gap-1">
        <Users size={14} aria-hidden /> {members} {members === 1 ? "member" : "members"}
      </span>
      <span>
        {posts} {posts === 1 ? "thought" : "thoughts"}
      </span>
    </p>
  );
}

function BubbleComposer({ bubbleId, anchorTopic }: { bubbleId: string; anchorTopic: string }) {
  const addThought = useContent((s) => s.addThought);
  const key = `bubble:${bubbleId}`;
  const [type, setType] = useState<ContributionType>("question");
  const [body, setBody] = useState(() => draftFor(key));
  const post = () => {
    const id = addThought({ type, body, topicIds: [bubbleTopicId(bubbleId), ...lineage(anchorTopic)], bubbleId });
    if (!id) return;
    setBody("");
    saveDraft(key, "");
    // Posting in a bubble means you're part of it.
    const c = useContent.getState();
    if (!c.followedTopics[bubbleTopicId(bubbleId)]) c.toggleFollow(bubbleTopicId(bubbleId));
  };
  return (
    <form
      className="rounded-3xl border border-ink-line bg-white/[0.03] p-4"
      onSubmit={(e) => {
        e.preventDefault();
        post();
      }}
    >
      <div role="radiogroup" aria-label="Type" className="flex gap-2">
        {TYPES.map((t) => (
          <button
            key={t}
            type="button"
            role="radio"
            aria-checked={type === t}
            onClick={() => setType(t)}
            className={`flex-1 rounded-full border py-1.5 text-sm transition-colors ${
              type === t ? "border-lavender bg-lavender-deep/70 text-white" : "border-ink-line text-muted hover:text-white"
            }`}
          >
            {TYPE_LABEL[t]}
          </button>
        ))}
      </div>
      <textarea
        value={body}
        onChange={(e) => {
          setBody(e.target.value);
          saveDraft(key, e.target.value);
        }}
        rows={3}
        maxLength={280}
        placeholder="Share something with this bubble…"
        className="mt-3 w-full resize-none rounded-2xl border border-ink-line bg-ink/60 p-3 text-base outline-none placeholder:text-faint focus:border-lavender"
      />
      <div className="mt-2 flex items-center justify-between">
        <span className="text-xs text-faint">{body.length}/280</span>
        <button type="submit" disabled={!body.trim()} className="rounded-full bg-lavender-deep px-5 py-2 text-sm font-semibold disabled:opacity-40">
          Post
        </button>
      </div>
    </form>
  );
}
