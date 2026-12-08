"use client";

import { useRouter } from "next/navigation";
import { ArrowUpRight } from "lucide-react";
import { primaryTopic, rootOf, voteTotals } from "@/lib/content";
import { TYPE_TONE } from "@/lib/type-style";
import { TYPE_LABEL, type Contribution } from "@/lib/types";
import { useContent } from "@/store/content";
import { useUi } from "@/store/ui";

/** A thought with what is happening on it: votes, your part, and the latest replies from others. */
export function ThreadCard({
  thought,
  mine,
  replies,
  yourReply,
}: {
  thought: Contribution;
  /** the current user's vote on this thought */
  mine?: 1 | -1;
  /** replies from other people */
  replies: Contribution[];
  /** the current user's own latest reply, if any */
  yourReply?: Contribution;
}) {
  const router = useRouter();
  const setSelectedId = useUi((s) => s.setSelectedId);
  const topic = primaryTopic(thought);
  const root = topic ? rootOf(topic.id) : undefined;
  const tone = TYPE_TONE[thought.type];
  const totals = voteTotals(thought, mine);
  const latest = replies.slice(-2).reverse();

  const open = () => {
    setSelectedId(thought.id);
    router.push("/explore");
  };

  return (
    <article className="rounded-3xl border border-ink-line bg-white/3 p-5">
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-semibold tracking-[0.14em] uppercase">
        <span className="flex items-center gap-1.5" style={{ color: tone }}>
          <span className="size-1.5 rounded-full" style={{ background: tone }} aria-hidden />
          {TYPE_LABEL[thought.type]}
        </span>
        <span className="text-faint">{root?.name}</span>
      </p>
      <p className="mt-2 text-lg leading-snug font-semibold">{thought.body}</p>

      <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
        {totals.agree > 0 && <span className="text-agree">{totals.agree} agree</span>}
        {totals.disagree > 0 && <span className="text-disagree">{totals.disagree} disagree</span>}
        <span>
          {replies.length} {replies.length === 1 ? "reply" : "replies"}
        </span>
        {mine && <span>You {mine === 1 ? "agreed" : "disagreed"}</span>}
      </p>

      {yourReply && (
        <p className="mt-3 border-l-2 border-white/15 pl-3 text-sm text-white/80">
          <span className="text-faint">You: </span>
          {yourReply.body}
        </p>
      )}

      {latest.length > 0 && (
        <ul className="mt-3 space-y-2">
          {latest.map((r) => (
            <li key={r.id} className="rounded-2xl bg-white/4 px-4 py-2.5 text-sm leading-snug">
              <span className="block text-xs text-faint">
                {r.authorName ?? "Anonymous"}
                {r.stance ? ` · ${r.stance === 1 ? "agrees" : "disagrees"}` : ""}
              </span>
              {r.body}
            </li>
          ))}
        </ul>
      )}

      <button
        type="button"
        onClick={open}
        className="mt-4 inline-flex items-center gap-1 text-sm text-muted hover:text-white"
      >
        Open conversation <ArrowUpRight size={14} aria-hidden />
      </button>
    </article>
  );
}

export function useThreadActivity() {
  const contributions = useContent((s) => s.contributions);
  const myVotes = useContent((s) => s.myVotes);
  const myReplies = useContent((s) => s.myReplies);
  const byId = new Map(contributions.map((c) => [c.id, c]));
  const rootIdOf = (c: Contribution) => c.rootId ?? c.id;
  const repliesFromOthers = (rootId: string) =>
    contributions.filter((c) => c.rootId === rootId && c.authorName !== "You");

  // Thoughts you posted, newest first.
  const yours = myReplies.filter((c) => !c.parentId).reverse();
  const yoursIds = new Set(yours.map((c) => c.id));

  // Threads you took part in (replied or voted), minus your own thoughts.
  const joined = new Map<string, { thought: Contribution; yourReply?: Contribution }>();
  for (const r of myReplies.filter((c) => c.parentId)) {
    const root = byId.get(r.rootId ?? "");
    if (root && !yoursIds.has(root.id)) joined.set(root.id, { thought: root, yourReply: r });
  }
  for (const id of Object.keys(myVotes)) {
    const c = byId.get(id);
    const root = c ? byId.get(rootIdOf(c)) : undefined;
    if (root && !yoursIds.has(root.id) && !joined.has(root.id)) joined.set(root.id, { thought: root });
  }
  return { yours, joined: [...joined.values()].reverse(), repliesFromOthers, myVotes };
}
