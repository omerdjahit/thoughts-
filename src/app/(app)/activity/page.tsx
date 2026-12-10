"use client";

import { useState } from "react";
import Link from "next/link";
import { Bell, CircleDot, Settings, Swords } from "lucide-react";
import { useSocial } from "@/store/social";
import { ThoughtMenu } from "@/components/ThoughtMenu";
import { Notifications } from "@/components/activity/Notifications";
import { SuggestedTopics } from "@/components/activity/SuggestedTopics";
import { rootTopics } from "@/lib/content";
import { topicStyle } from "@/lib/topic-style";
import { useContent } from "@/store/content";
import { FollowButton } from "@/components/FollowButton";
import { ThoughtMeta } from "@/components/ThoughtMeta";
import { ThreadCard, useThreadActivity } from "@/components/activity/ThreadCard";
import { ThinkingProfile } from "@/components/activity/ThinkingProfile";

/**
 * Activity: what is happening on your thoughts, the conversations you have joined,
 * plus your interests and saved thoughts. Built from the local content store for now;
 * with accounts and a shared database it will also show other people's replies live.
 */
export default function ActivityPage() {
  const contributions = useContent((s) => s.contributions);
  const saved = useContent((s) => s.saved);
  const hideProfile = useSocial((s) => s.settings.hideProfile);
  const collections = useSocial((s) => s.collections);
  const [collection, setCollection] = useState<string | null>(null);
  const inCollection = collections.find((c) => c.id === collection);
  const savedThoughts = contributions.filter((c) => saved[c.id] && (!inCollection || inCollection.ids.includes(c.id)));
  const { yours, joined, repliesFromOthers, myVotes } = useThreadActivity();
  const empty = yours.length === 0 && joined.length === 0;

  return (
    <div className="no-scrollbar pb-dock h-full overflow-y-auto px-5 pt-3 pb-12 md:px-8">
      <div className="mx-auto max-w-2xl space-y-10">
        <section aria-labelledby="activity-title">
          <h1 id="activity-title" className="text-2xl font-bold">
            Activity
          </h1>
          {empty && (
            <div className="mt-4 flex items-center gap-4 rounded-2xl border border-ink-line bg-white/3 p-5">
              <Bell className="shrink-0 text-lavender" aria-hidden />
              <p className="text-muted">
                Nothing here yet. Post a thought, reply to one, or tap Agree or Disagree, and the conversation will
                show up here with its latest replies.
              </p>
            </div>
          )}
        </section>

        <Notifications />

        {!hideProfile && <ThinkingProfile />}

        {yours.length > 0 && (
          <section aria-labelledby="yours-title">
            <h2 id="yours-title" className="text-lg font-bold">
              On your thoughts
            </h2>
            <div className="mt-3 space-y-3">
              {yours.map((t) => (
                <ThreadCard key={t.id} thought={t} mine={myVotes[t.id]} replies={repliesFromOthers(t.id)} />
              ))}
            </div>
          </section>
        )}

        {joined.length > 0 && (
          <section aria-labelledby="joined-title">
            <h2 id="joined-title" className="text-lg font-bold">
              Conversations you joined
            </h2>
            <div className="mt-3 space-y-3">
              {joined.map(({ thought, yourReply }) => (
                <ThreadCard
                  key={thought.id}
                  thought={thought}
                  mine={myVotes[thought.id]}
                  replies={repliesFromOthers(thought.id)}
                  yourReply={yourReply}
                />
              ))}
            </div>
          </section>
        )}

        <section aria-labelledby="interests-title">
          <h2 id="interests-title" className="text-lg font-bold">
            Your interests
          </h2>
          <ul className="mt-3 divide-y divide-ink-line/70">
            {rootTopics.map((t) => (
              <li key={t.id} className="flex items-center justify-between py-3">
                <span className="flex items-center gap-3">
                  <span
                    aria-hidden
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ background: topicStyle(t.id).color }}
                  />
                  {t.name}
                </span>
                <FollowButton topicId={t.id} name={t.name} />
              </li>
            ))}
          </ul>
        </section>

        <SuggestedTopics />

        <section aria-labelledby="saved-title">
          <h2 id="saved-title" className="text-lg font-bold">
            Saved thoughts
          </h2>
          {collections.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2" role="radiogroup" aria-label="Collections">
              {[{ id: null as string | null, name: "All saved", n: Object.keys(saved).length }, ...collections.map((c) => ({ id: c.id as string | null, name: c.name, n: c.ids.length }))].map((c) => (
                <button
                  key={c.id ?? "all"}
                  type="button"
                  role="radio"
                  aria-checked={collection === c.id}
                  onClick={() => setCollection(c.id)}
                  className={`rounded-full border px-3 py-1.5 text-sm transition-colors ${
                    collection === c.id ? "border-lavender bg-lavender/15 text-white" : "border-ink-line text-muted hover:text-white"
                  }`}
                >
                  {c.name} <span className="text-faint">{c.n}</span>
                </button>
              ))}
            </div>
          )}
          {savedThoughts.length === 0 ? (
            <p className="mt-2 text-muted">
              {inCollection ? "Nothing in this collection yet. Use ⋯ on a thought to add it." : "Tap Save on any thought to keep it here. Use ⋯ to sort them into collections."}
            </p>
          ) : (
            <ul className="mt-3 space-y-2">
              {savedThoughts.map((c) => (
                <li key={c.id} className="flex items-start gap-2 rounded-2xl bg-white/4 px-4 py-3">
                  <Link href={`/explore#${encodeURIComponent(c.id)}`} className="min-w-0 flex-1">
                    <ThoughtMeta thought={c} />
                    <p className="mt-1">{c.body}</p>
                  </Link>
                  <ThoughtMenu thought={c} className="-mr-2 shrink-0" />
                </li>
              ))}
            </ul>
          )}
        </section>

        <nav aria-label="More" className="flex flex-wrap gap-2 border-t border-ink-line pt-6">
          <Link href="/debates" className="flex items-center gap-1.5 rounded-full border border-ink-line px-4 py-2 text-sm text-muted hover:text-white">
            <Swords size={15} aria-hidden /> 1v1 debates
          </Link>
          <Link href="/bubbles" className="flex items-center gap-1.5 rounded-full border border-ink-line px-4 py-2 text-sm text-muted hover:text-white">
            <CircleDot size={15} aria-hidden /> Community bubbles
          </Link>
          <Link href="/settings" className="flex items-center gap-1.5 rounded-full border border-ink-line px-4 py-2 text-sm text-muted hover:text-white">
            <Settings size={15} aria-hidden /> Settings
          </Link>
        </nav>
      </div>
    </div>
  );
}
