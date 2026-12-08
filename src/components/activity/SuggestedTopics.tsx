"use client";

import { useMemo } from "react";
import { Sparkles } from "lucide-react";
import { rootOf } from "@/lib/content";
import { suggestTopics } from "@/lib/notifications";
import { topicStyle } from "@/lib/topic-style";
import { isMine, useContent } from "@/store/content";
import { FollowButton } from "../FollowButton";

/** Topics you might like, from what you vote on, save and reply to. */
export function SuggestedTopics() {
  const contributions = useContent((s) => s.contributions);
  const myVotes = useContent((s) => s.myVotes);
  const saved = useContent((s) => s.saved);
  const followed = useContent((s) => s.followedTopics);
  // Keep the list steady while following from it, so rows don't jump away under your finger.
  const suggestions = useMemo(
    () => suggestTopics({ contributions, myVotes, saved, followed, isMine }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [contributions, myVotes, saved],
  );
  if (!suggestions.length) return null;
  return (
    <section aria-labelledby="suggested-title">
      <h2 id="suggested-title" className="flex items-center gap-2 text-lg font-bold">
        <Sparkles size={17} className="text-lavender" aria-hidden /> Suggested for you
      </h2>
      <p className="mt-1 text-sm text-muted">Based on what you vote on, save and reply to.</p>
      <ul className="mt-3 divide-y divide-ink-line/70">
        {suggestions.map((t) => {
          const root = rootOf(t.id);
          return (
            <li key={t.id} className="flex items-center justify-between gap-3 py-3">
              <span className="flex min-w-0 items-center gap-3">
                <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: topicStyle(root?.id).color }} />
                <span className="truncate">
                  {root && root.id !== t.id && <span className="text-faint">{root.name} › </span>}
                  {t.name}
                </span>
              </span>
              <FollowButton topicId={t.id} name={t.name} />
            </li>
          );
        })}
      </ul>
    </section>
  );
}
