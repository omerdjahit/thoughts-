"use client";

import { createPortal } from "react-dom";
import { useEffect, useRef, useState } from "react";
import { Send, X } from "lucide-react";
import { useShallow } from "zustand/react/shallow";
import { authorLabel, useContent, useReplies } from "@/store/content";
import { draftFor, saveDraft } from "@/store/social";
import { sortReplies, type SortMode } from "@/lib/sort";
import { ThoughtMenu } from "./ThoughtMenu";
import { QuoteEmbed } from "./QuoteEmbed";
import { SortPicker } from "./SortPicker";
import { canVote, type Contribution, type VoteValue } from "@/lib/types";
import { ThoughtMeta } from "./ThoughtMeta";

type Filter = "all" | VoteValue;

const FILTERS: { key: Filter; label: string }[] = [
  { key: "all", label: "All" },
  { key: 1, label: "Agree" },
  { key: -1, label: "Disagree" },
];

/**
 * The answer section for a thought: an All / Agree / Disagree switch (not shown for
 * questions, which have no agree/disagree), the replies, and a reply box pinned to the bottom.
 */
export function AnswerSheet({ thought, onClose }: { thought: Contribution; onClose: () => void }) {
  const replies = useReplies(thought.id);
  const addReply = useContent((s) => s.addReply);
  const voteable = canVote(thought.type);
  const [filter, setFilter] = useState<Filter>("all");
  const [draft, setDraftRaw] = useState(() => draftFor(thought.id));
  const setDraft = (t: string) => {
    setDraftRaw(t);
    saveDraft(thought.id, t);
  };
  const [sort, setSort] = useState<SortMode>("best");
  const votes = useContent(useShallow((s) => ({ myVotes: s.myVotes, otherVotes: s.otherVotes, contributions: s.contributions })));
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const count = (f: Filter) => (f === "all" ? replies.length : replies.filter((r) => r.stance === f).length);
  const shown = sortReplies(filter === "all" || !voteable ? replies : replies.filter((r) => r.stance === filter), sort, votes);
  // The reply takes the side you're viewing; on "All" it's a plain reply.
  const stance: VoteValue | undefined = voteable && filter !== "all" ? filter : undefined;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    if (!addReply(thought.id, draft, stance)) return;
    setDraft("");
    requestAnimationFrame(() => listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" }));
  };

  const placeholder = !voteable
    ? "Add your perspective…"
    : filter === 1
      ? "Why do you agree?"
      : filter === -1
        ? "Why do you disagree?"
        : "Add your thoughts…";

  // Drawn on the page itself, so a tilted (3D) feed card around it can't trap or skew it.
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center" role="dialog" aria-modal="true" aria-label="Replies">
      <button type="button" aria-label="Close replies" onClick={onClose} className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
      <section className="relative flex max-h-[88dvh] min-h-[60dvh] w-full max-w-xl flex-col rounded-t-[2rem] border border-b-0 border-ink-line bg-ink-raised shadow-2xl animate-[sheet-up_0.28s_ease-out]">
        <header className="px-5 pt-3 pb-3">
          <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-white/15" aria-hidden />
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <ThoughtMeta thought={thought} />
              <p className="mt-1.5 line-clamp-3 text-base leading-snug font-semibold">{thought.body}</p>
            </div>
            <div className="flex shrink-0 items-center">
              <ThoughtMenu thought={thought} />
              <button type="button" onClick={onClose} aria-label="Close" className="rounded-full p-1.5 text-muted hover:bg-white/8 hover:text-white">
                <X size={20} />
              </button>
            </div>
          </div>
          {thought.quoteId && <QuoteEmbed id={thought.quoteId} className="mt-3" />}
          {voteable && (
            <div role="tablist" aria-label="Filter replies" className="mt-4 flex rounded-full border border-ink-line bg-ink/60 p-1">
              {FILTERS.map((f) => {
                const active = filter === f.key;
                const tone = f.key === 1 ? "bg-agree/20 text-agree" : f.key === -1 ? "bg-disagree/20 text-disagree" : "bg-white/10 text-white";
                return (
                  <button
                    key={String(f.key)}
                    role="tab"
                    type="button"
                    aria-selected={active}
                    onClick={() => setFilter(f.key)}
                    className={`flex-1 rounded-full py-2 text-sm font-semibold transition-colors ${active ? tone : "text-muted hover:text-white"}`}
                  >
                    {f.label} <span className="text-xs opacity-75">{count(f.key)}</span>
                  </button>
                );
              })}
            </div>
          )}
          {replies.length > 1 && (
            <div className="mt-3 flex justify-end">
              <SortPicker value={sort} onChange={setSort} />
            </div>
          )}
        </header>

        <div ref={listRef} className="no-scrollbar min-h-0 flex-1 space-y-3 overflow-y-auto px-5 pb-4">
          {shown.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted">
              {filter === 1
                ? "Nobody has agreed in writing yet. Be the first."
                : filter === -1
                  ? "Nobody has disagreed in writing yet. Be the first."
                  : "No replies yet. Be the first to answer."}
            </p>
          ) : (
            shown.map((r) => (
              <article key={r.id} className="rounded-2xl border border-ink-line bg-ink/50 px-4 py-3">
                <div className="flex items-start justify-between gap-2">
                <p className="flex items-center gap-2 text-xs font-semibold text-muted">
                  {authorLabel(r)}
                  {r.editedAt && <span className="font-normal text-faint">edited</span>}
                  {r.stance && (
                    <span className={`rounded-full px-2 py-0.5 text-[10px] tracking-wide uppercase ${r.stance === 1 ? "bg-agree/10 text-agree" : "bg-disagree/10 text-disagree"}`}>
                      {r.stance === 1 ? "Agrees" : "Disagrees"}
                    </span>
                  )}
                </p>
                <ThoughtMenu thought={r} className="-mt-1.5 -mr-2" />
                </div>
                <p className={`mt-1 text-[15px] leading-snug ${r.deleted ? "text-faint italic" : ""}`}>
                  {r.deleted ? "Deleted by its author." : r.body}
                </p>
              </article>
            ))
          )}
        </div>

        <form onSubmit={submit} className="safe-bottom flex items-end gap-2 border-t border-ink-line px-4 pt-3">
          <label className="sr-only" htmlFor="reply-box">
            Your reply
          </label>
          <textarea
            id="reply-box"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) submit(e);
            }}
            rows={1}
            maxLength={500}
            placeholder={placeholder}
            className="max-h-32 min-h-11 flex-1 resize-none rounded-2xl border border-ink-line bg-ink px-4 py-2.5 text-base text-white placeholder:text-faint focus:border-white/30 focus-visible:outline-none"
          />
          <button
            type="submit"
            disabled={!draft.trim()}
            aria-label="Post reply"
            className="mb-0.5 flex size-11 shrink-0 items-center justify-center rounded-full bg-white/90 text-ink transition-opacity disabled:opacity-30"
          >
            <Send size={18} />
          </button>
        </form>
      </section>
    </div>
  , document.body);
}
