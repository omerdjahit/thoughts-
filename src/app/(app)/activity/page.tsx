"use client";

import Link from "next/link";
import { Bell, CircleDot, Swords } from "lucide-react";
import { Notifications } from "@/components/activity/Notifications";
import { SuggestedTopics } from "@/components/activity/SuggestedTopics";
import { ThreadCard, useThreadActivity } from "@/components/activity/ThreadCard";

/**
 * Activity: what is happening on your thoughts and the conversations you have joined.
 * Your own things (thinking profile, topics, debate rating, saved thoughts) live on Profile.
 */
export default function ActivityPage() {
  const { yours, joined, repliesFromOthers, myVotes } = useThreadActivity();
  const empty = yours.length === 0 && joined.length === 0;

  return (
    <div className="no-scrollbar pb-dock overflow-y-auto px-5 under-header pb-12 md:px-8">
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

        <SuggestedTopics />

        <nav aria-label="More" className="flex flex-wrap gap-2 border-t border-ink-line pt-6">
          <Link href="/debates" className="flex items-center gap-1.5 rounded-full border border-ink-line px-4 py-2 text-sm text-muted hover:text-white">
            <Swords size={15} aria-hidden /> 1v1 debates
          </Link>
          <Link href="/bubbles" className="flex items-center gap-1.5 rounded-full border border-ink-line px-4 py-2 text-sm text-muted hover:text-white">
            <CircleDot size={15} aria-hidden /> Community bubbles
          </Link>
        </nav>
      </div>
    </div>
  );
}
