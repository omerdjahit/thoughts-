"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Bookmark, SendHorizontal, ThumbsDown, ThumbsUp, X } from "lucide-react";
import { sound } from "@/lib/sound";
import { rootOf } from "@/lib/content";
import { topicStyle } from "@/lib/topic-style";
import { canVote, type Contribution } from "@/lib/types";
import { authorLabel, useContent, useVoteCounts } from "@/store/content";
import { ThoughtMeta } from "../ThoughtMeta";

function Votes({ c, size = "md" }: { c: Contribution; size?: "sm" | "md" }) {
  const rawVote = useContent((s) => s.vote);
  const { agree, disagree, mine } = useVoteCounts(c.id);
  const vote = (id: string, v: 1 | -1) => {
    if (rawVote(id, v) && mine !== v) sound.vote(v === 1);
  };
  if (!canVote(c.type)) return null;
  const cls = size === "sm" ? "px-2 py-1 text-xs gap-1" : "px-3 py-1.5 text-sm gap-1.5";
  const icon = size === "sm" ? 13 : 16;
  return (
    <div className="flex items-center gap-1">
      <button
        type="button"
        aria-pressed={mine === 1}
        onClick={() => vote(c.id, 1)}
        className={`flex items-center rounded-full transition-colors hover:bg-white/8 ${cls} ${mine === 1 ? "bg-agree/15 text-agree" : "text-white/80"}`}
      >
        <ThumbsUp size={icon} aria-hidden /> Agree{agree > 0 && <span className="opacity-70">{agree}</span>}
      </button>
      <button
        type="button"
        aria-pressed={mine === -1}
        onClick={() => vote(c.id, -1)}
        className={`flex items-center rounded-full transition-colors hover:bg-white/8 ${cls} ${mine === -1 ? "bg-disagree/15 text-disagree" : "text-white/80"}`}
      >
        <ThumbsDown size={icon} aria-hidden /> Disagree{disagree > 0 && <span className="opacity-70">{disagree}</span>}
      </button>
    </div>
  );
}

function ReplyTree({
  parentId,
  all,
  highlight,
  depth,
  onPick,
}: {
  parentId: string;
  all: Contribution[];
  highlight: string | null;
  depth: number;
  onPick: (id: string) => void;
}) {
  const kids = all.filter((c) => c.parentId === parentId);
  if (!kids.length) return null;
  return (
    <ul className={depth > 0 ? "mt-2 ml-3 border-l border-white/10 pl-3" : "space-y-3"}>
      {kids.map((c) => (
        <li key={c.id} id={`reply-${c.id}`} className={depth > 0 ? "mt-2" : ""}>
          <div
            className={`rounded-2xl px-4 py-3 transition-colors ${
              highlight === c.id ? "bg-lavender/15 ring-1 ring-lavender/60" : "bg-white/4"
            }`}
          >
            <button type="button" onClick={() => onPick(c.id)} className="block w-full text-left">
              <span className="text-[10px] font-semibold tracking-widest text-faint uppercase">
                {c.authorId || c.authorName === "You" ? `${authorLabel(c)} · ` : ""}
                {c.type}
                {c.stance === 1 && <span className="text-agree/80"> · agrees</span>}
                {c.stance === -1 && <span className="text-disagree/80"> · disagrees</span>}
              </span>
              <p className="mt-0.5 font-serif text-[15px] leading-snug">{c.body}</p>
            </button>
            <div className="mt-2 -ml-2">
              <Votes c={c} size="sm" />
            </div>
          </div>
          <ReplyTree parentId={c.id} all={all} highlight={highlight} depth={depth + 1} onPick={onPick} />
        </li>
      ))}
    </ul>
  );
}

/** Reply to whichever bubble is selected: the thought itself or any reply (that's how branches grow). */
function ReplyBox({ target }: { target: Contribution }) {
  const addReply = useContent((s) => s.addReply);
  const [text, setText] = useState("");
  const [stance, setStance] = useState<1 | -1 | undefined>(undefined);
  const votable = canVote(target.type);
  const send = () => {
    if (!text.trim()) return;
    if (!addReply(target.id, text, votable ? stance : undefined)) return;
    sound.chime(3, 0, 0.06);
    setText("");
    setStance(undefined);
  };
  return (
    <div className="border-t border-white/10 px-4 pt-3 pb-4">
      <p className="mb-2 truncate text-xs text-faint">
        Replying to <span className="text-muted">&ldquo;{target.body}&rdquo;</span>
      </p>
      {votable && (
        <div className="mb-2 flex gap-2">
          {([1, -1] as const).map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={stance === v}
              onClick={() => setStance(stance === v ? undefined : v)}
              className={`rounded-full border px-3 py-1 text-xs transition-colors ${
                stance === v
                  ? v === 1
                    ? "border-agree/60 bg-agree/15 text-agree"
                    : "border-disagree/60 bg-disagree/15 text-disagree"
                  : "border-ink-line text-muted hover:text-white"
              }`}
            >
              {v === 1 ? "I agree" : "I disagree"}
            </button>
          ))}
        </div>
      )}
      <form
        className="flex items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send();
            }
          }}
          rows={1}
          maxLength={280}
          placeholder="Add your perspective…"
          className="max-h-28 min-h-10 flex-1 resize-none rounded-2xl border border-ink-line bg-ink/60 px-4 py-2.5 text-sm outline-none placeholder:text-faint focus:border-lavender"
        />
        <button
          type="submit"
          disabled={!text.trim()}
          aria-label="Post reply"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-lavender-deep transition-opacity disabled:opacity-40"
        >
          <SendHorizontal size={17} />
        </button>
      </form>
    </div>
  );
}

/**
 * The open conversation: the thought, its perspectives as a branching tree,
 * and real votes (shared with every other view).
 */
export function ThoughtPanel({ selectedId, onClose, onPick }: { selectedId: string; onClose: () => void; onPick: (id: string) => void }) {
  const contributions = useContent((s) => s.contributions);
  const toggleSave = useContent((s) => s.toggleSave);
  const byId = useMemo(() => new Map(contributions.map((c) => [c.id, c])), [contributions]);
  let root = byId.get(selectedId);
  while (root?.parentId) root = byId.get(root.parentId);
  const isSaved = useContent((s) => (root ? !!s.saved[root.id] : false));
  const scroller = useRef<HTMLDivElement>(null);

  const replies = useMemo(() => {
    if (!root) return [];
    const ids = new Set([root.id]);
    const out: Contribution[] = [];
    let added = true;
    while (added) {
      added = false;
      for (const c of contributions) {
        if (c.parentId && ids.has(c.parentId) && !ids.has(c.id)) {
          ids.add(c.id);
          out.push(c);
          added = true;
        }
      }
    }
    return out;
  }, [contributions, root]);

  useEffect(() => {
    if (!root || selectedId === root.id) {
      scroller.current?.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    document.getElementById(`reply-${selectedId}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [selectedId, root]);

  if (!root) return null;
  const target = byId.get(selectedId) ?? root;
  const color = topicStyle(rootOf(root.topicIds[0])?.id).color;
  const count = replies.length;

  return (
    <aside
      aria-label="Conversation"
      className="absolute inset-x-0 bottom-0 z-20 flex max-h-[50dvh] flex-col rounded-t-3xl border-t border-white/10 bg-ink-raised/95 backdrop-blur-xl md:inset-x-auto md:top-3 md:right-3 md:bottom-3 md:max-h-none md:w-[400px] md:rounded-3xl md:border"
      style={{ boxShadow: `0 0 60px -20px ${color}` }}
    >
      <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-white/20 md:hidden" aria-hidden />
      <div className="flex items-start justify-between gap-3 px-5 pt-4">
        <ThoughtMeta thought={root} />
        <button type="button" onClick={onClose} aria-label="Close conversation" className="-mt-1 -mr-1 rounded-full p-1.5 text-muted hover:bg-white/8 hover:text-white">
          <X size={18} />
        </button>
      </div>
      <div ref={scroller} className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-5 pb-6">
        <button
          type="button"
          onClick={() => onPick(root.id)}
          className="mt-2 block text-left font-serif text-[22px] leading-snug font-medium"
        >
          {root.body}
        </button>
        <div className="mt-3 flex flex-wrap items-center gap-1 -ml-2">
          <Votes c={root} />
          <button
            type="button"
            aria-pressed={isSaved}
            onClick={() => toggleSave(root.id)}
            className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm hover:bg-white/8 ${isSaved ? "text-lavender" : "text-white/80"}`}
          >
            <Bookmark size={16} aria-hidden fill={isSaved ? "currentColor" : "none"} /> {isSaved ? "Saved" : "Save"}
          </button>
        </div>

        <h3 className="mt-6 mb-3 text-xs font-semibold tracking-widest text-faint uppercase">
          {count ? `${count} ${count === 1 ? "perspective" : "perspectives"}` : "No perspectives yet"}
        </h3>
        {count ? (
          <ReplyTree parentId={root.id} all={replies} highlight={selectedId} depth={0} onPick={onPick} />
        ) : (
          <p className="text-sm text-muted">Be the first to share a perspective.</p>
        )}
      </div>
      <ReplyBox target={target} />
    </aside>
  );
}
