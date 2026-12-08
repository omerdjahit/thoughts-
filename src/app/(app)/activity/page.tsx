"use client";

import { Bell } from "lucide-react";
import { rootTopics } from "@/lib/content";
import { topicStyle } from "@/lib/topic-style";
import { useContent } from "@/store/content";
import { FollowButton } from "@/components/FollowButton";
import { ThoughtMeta } from "@/components/ThoughtMeta";

/**
 * Activity: replies, agreements and mentions on your thoughts (once accounts and
 * publishing exist), plus your interests and saved thoughts.
 */
export default function ActivityPage() {
  const contributions = useContent((s) => s.contributions);
  const saved = useContent((s) => s.saved);
  const savedThoughts = contributions.filter((c) => saved[c.id]);

  return (
    <div className="no-scrollbar h-full overflow-y-auto px-5 pb-12 md:px-8">
      <div className="mx-auto max-w-2xl space-y-10">
        <section aria-labelledby="activity-title">
          <h1 id="activity-title" className="text-2xl font-bold">
            Activity
          </h1>
          <div className="mt-4 flex items-center gap-4 rounded-2xl border border-ink-line bg-white/3 p-5">
            <Bell className="shrink-0 text-lavender" aria-hidden />
            <p className="text-muted">
              Nothing here yet. When people reply to or agree with your thoughts, you&apos;ll see it here and can jump
              straight to that conversation.
            </p>
          </div>
        </section>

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

        <section aria-labelledby="saved-title">
          <h2 id="saved-title" className="text-lg font-bold">
            Saved thoughts
          </h2>
          {savedThoughts.length === 0 ? (
            <p className="mt-2 text-muted">Tap Save on any thought to keep it here.</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {savedThoughts.map((c) => (
                <li key={c.id} className="rounded-2xl bg-white/4 px-4 py-3">
                  <ThoughtMeta thought={c} />
                  <p className="mt-1">{c.body}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
