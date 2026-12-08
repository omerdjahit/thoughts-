"use client";

import { Check, Plus } from "lucide-react";
import { useContent } from "@/store/content";
import { coveredBy } from "@/lib/follows";

export function FollowButton({ topicId, name }: { topicId: string; name: string }) {
  // Following a parent (e.g. Sport) covers its subtopics too.
  const following = useContent((s) => !!coveredBy(s.followedTopics, topicId));
  const toggle = useContent((s) => s.toggleFollow);
  return (
    <button
      type="button"
      onClick={() => toggle(topicId)}
      aria-pressed={following}
      aria-label={following ? `Unfollow ${name}` : `Follow ${name}`}
      className={`flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
        following ? "bg-white/10 text-white" : "bg-lavender-deep/80 text-white hover:bg-lavender-deep"
      }`}
    >
      {following ? <Check size={14} aria-hidden /> : <Plus size={14} aria-hidden />}
      {following ? "Following" : "Follow"}
    </button>
  );
}
