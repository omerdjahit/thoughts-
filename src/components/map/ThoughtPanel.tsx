"use client";

import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { Bookmark, ChevronUp, Map as MapIcon, MessageCircle, SendHorizontal, ThumbsDown, ThumbsUp, X } from "lucide-react";
import { sound } from "@/lib/sound";
import { rootOf } from "@/lib/content";
import { topicStyle } from "@/lib/topic-style";
import { canVote, type Contribution } from "@/lib/types";
import { authorLabel, useContent, useVoteCounts } from "@/store/content";
import { ShareButton } from "../ShareButton";
import { ThoughtMeta } from "../ThoughtMeta";
import { ThoughtMenu } from "../ThoughtMenu";
import { QuoteEmbed } from "../QuoteEmbed";
import { SortPicker } from "../SortPicker";
import { sortReplies, type SortMode } from "@/lib/sort";
import { draftFor, saveDraft } from "@/store/social";

const SortContext = createContext<SortMode>("best");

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

function ago(iso?: string): string {
  if (!iso) return "";
  const m = Math.max(0, (Date.now() - Date.parse(iso)) / 60000);
  if (m < 1) return "now";
  if (m < 60) return `${Math.floor(m)}m`;
  if (m < 1440) return `${Math.floor(m / 60)}h`;
  return `${Math.floor(m / 1440)}d`;
}

/**
 * Replies as a familiar thread: a small marker in the reply's stance colour, a line
 * running down to its own replies, the text, then a slim action row.
 */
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
  const sortMode = useContext(SortContext);
  const votes = useContent(
    useShallow((s) => ({ myVotes: s.myVotes, otherVotes: s.otherVotes, contributions: s.contributions })),
  );
  const kids = sortReplies(
    all.filter((c) => c.parentId === parentId),
    sortMode,
    votes,
  );
  if (!kids.length) return null;
  return (
    <ul className={depth > 0 ? "mt-1 ml-[11px] border-l border-white/10 pl-4" : "divide-y divide-white/6"}>
      {kids.map((c) => {
        const tone =
          c.stance === 1 ? "var(--color-agree)" : c.stance === -1 ? "var(--color-disagree)" : "rgba(255,255,255,0.35)";
        const who = c.authorId || c.authorName === "You" ? authorLabel(c) : null;
        const when = ago(c.createdAt);
        const replyCount = all.filter((x) => x.parentId === c.id).length;
        return (
          <li key={c.id} id={`reply-${c.id}`} className={depth > 0 ? "pt-2" : "py-3"}>
            <div
              className={`-mx-2 rounded-xl px-2 py-1 transition-colors ${highlight === c.id ? "bg-lavender/12 ring-1 ring-lavender/50" : ""}`}
            >
              <div className="flex items-center gap-2 text-xs text-faint">
                <span
                  aria-hidden
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ background: tone, boxShadow: `0 0 8px ${tone}` }}
                />
                {c.stance === 1 && <span className="font-semibold text-agree">Agrees</span>}
                {c.stance === -1 && <span className="font-semibold text-disagree">Disagrees</span>}
                {!c.stance && (
                  <span className="font-semibold text-muted">
                    {c.type === "question" ? "Asks" : depth === 0 && !c.stance ? "Answers" : "Replies"}
                  </span>
                )}
                {who && <span>· {who}</span>}
                {when && <span>· {when}</span>}
                {c.editedAt && <span>· edited</span>}
                <ThoughtMenu thought={c} className="-my-1 ml-auto shrink-0" />
              </div>
              <p
                className={`mt-1 pl-[18px] font-serif text-[15px] leading-snug ${c.deleted ? "text-faint italic" : ""}`}
              >
                {c.deleted ? "Deleted by its author." : c.body}
              </p>
              <div className="mt-1 flex items-center gap-1 pl-2.5">
                <button
                  type="button"
                  onClick={() => onPick(c.id)}
                  className="flex items-center gap-1 rounded-full px-2 py-1 text-xs text-white/70 transition-colors hover:bg-white/8 hover:text-white"
                >
                  <MessageCircle size={13} aria-hidden /> Reply
                  {replyCount > 0 && <span className="opacity-70">{replyCount}</span>}
                </button>
                <Votes c={c} size="sm" />
              </div>
            </div>
            <ReplyTree parentId={c.id} all={all} highlight={highlight} depth={depth + 1} onPick={onPick} />
          </li>
        );
      })}
    </ul>
  );
}

/** Reply to whichever bubble is selected: the thought itself or any reply (that's how branches grow). */
function ReplyBox({
  target,
  inputRef,
}: {
  target: Contribution;
  inputRef: React.RefObject<HTMLTextAreaElement | null>;
}) {
  const addReply = useContent((s) => s.addReply);
  const [text, setTextRaw] = useState(() => draftFor(target.id));
  const setText = (t: string) => {
    setTextRaw(t);
    saveDraft(target.id, t);
  };
  // Switching which bubble you reply to brings back that bubble's draft.
  const [shownFor, setShownFor] = useState(target.id);
  if (shownFor !== target.id) {
    setShownFor(target.id);
    setTextRaw(draftFor(target.id));
  }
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
          ref={inputRef}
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
          placeholder={target.parentId ? "Write your reply…" : "Add your perspective…"}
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
export function ThoughtPanel({
  selectedId,
  onClose,
  onPick,
  onMap,
  popup = false,
}: {
  selectedId: string;
  onClose: () => void;
  onPick: (id: string) => void;
  /** tuck the thread away and look at the map (the conversation stays open there) */
  onMap?: () => void;
  /** phones: show as a pop-up in the middle of the screen rather than a bottom sheet */
  popup?: boolean;
}) {
  const contributions = useContent((s) => s.contributions);
  const toggleSave = useContent((s) => s.toggleSave);
  const byId = useMemo(() => new Map(contributions.map((c) => [c.id, c])), [contributions]);
  let root = byId.get(selectedId);
  while (root?.parentId) root = byId.get(root.parentId);
  const isSaved = useContent((s) => (root ? !!s.saved[root.id] : false));
  const scroller = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const rootVotes = useVoteCounts(root?.id ?? "");
  const [sort, setSort] = useState<SortMode>("best");
  // Pop-up: let it drop away before it's gone.
  const [leaving, setLeaving] = useState(false);
  const leave = (then: () => void) => {
    if (!popup || leaving || !window.matchMedia("(max-width: 767px)").matches) return then();
    setLeaving(true);
    window.setTimeout(then, 200);
  };
  const close = () => leave(onClose);
  const toMap = onMap ? () => leave(onMap) : undefined;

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
  const topicName = rootOf(root.topicIds[0])?.name ?? "?";

  const panel = (
    <aside
      aria-label="Conversation"
      className={
        popup
          ? `relative flex max-h-full w-full max-w-md flex-col rounded-3xl border border-white/10 bg-ink-raised/95 backdrop-blur-xl md:absolute md:top-3 md:right-3 md:bottom-3 md:z-20 md:max-h-none md:w-[400px] ${leaving ? "thread-drop" : "thread-pop"}`
          : "absolute inset-x-0 bottom-[var(--bottom-nav,0px)] z-20 flex max-h-[62dvh] flex-col rounded-t-3xl border-t border-white/10 bg-ink-raised/95 backdrop-blur-xl md:inset-x-auto md:top-3 md:right-3 md:bottom-3 md:max-h-none md:w-[400px] md:rounded-3xl md:border"
      }
      style={{ boxShadow: `0 0 60px -20px ${color}` }}
    >
      {!popup && <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-white/20 md:hidden" aria-hidden />}
      <div ref={scroller} className="no-scrollbar min-h-0 flex-1 touch-pan-y overflow-y-auto overscroll-contain px-5 pb-6">
        {/* The thought, like a post: who it's from (its topic, not a person), the text, then actions. */}
        <div className="flex items-center gap-3 pt-4">
          <span
            aria-hidden
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-base font-bold text-ink"
            style={{ background: color, boxShadow: `0 0 18px -4px ${color}` }}
          >
            {topicName.charAt(0)}
          </span>
          <div className="min-w-0 flex-1">
            <ThoughtMeta thought={root} />
            <p className="mt-0.5 truncate text-xs text-faint">
              {authorLabel(root)}
              {root.createdAt ? ` · ${ago(root.createdAt)}` : ""}
            </p>
          </div>
          <div className="-mr-1 flex shrink-0 items-center self-start">
            <ThoughtMenu thought={root} />
            {toMap && (
              <button
                type="button"
                onClick={toMap}
                aria-label="Back to the map"
                title="Back to the map"
                className="flex items-center gap-1 rounded-full px-2 py-1.5 text-xs text-muted hover:bg-white/8 hover:text-white"
              >
                <MapIcon size={16} aria-hidden /> Map
              </button>
            )}
            <button
              type="button"
              onClick={close}
              aria-label="Close conversation"
              className="rounded-full p-1.5 text-muted hover:bg-white/8 hover:text-white"
            >
              <X size={18} />
            </button>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onPick(root.id)}
          className={`mt-3 block text-left font-serif text-[22px] leading-snug font-medium ${root.deleted ? "text-faint italic" : ""}`}
        >
          {root.deleted ? "Deleted by its author." : root.body}
        </button>
        {root.quoteId && <QuoteEmbed id={root.quoteId} className="mt-3" />}
        <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 border-b border-white/8 pb-3 text-sm text-muted">
          <span>
            <b className="font-semibold text-white">{count}</b> {count === 1 ? "reply" : "replies"}
          </span>
          {canVote(root.type) && (
            <>
              <span>
                <b className="font-semibold text-white">{rootVotes.agree}</b> agree
              </span>
              <span>
                <b className="font-semibold text-white">{rootVotes.disagree}</b> disagree
              </span>
            </>
          )}
        </p>
        <div className="flex flex-wrap items-center justify-between border-b border-white/8 py-1">
          <button
            type="button"
            onClick={() => {
              onPick(root.id);
              requestAnimationFrame(() => input.current?.focus());
            }}
            className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm text-white/80 hover:bg-white/8"
          >
            <MessageCircle size={16} aria-hidden /> Reply
          </button>
          <Votes c={root} />
          <button
            type="button"
            aria-pressed={isSaved}
            aria-label={isSaved ? "Saved" : "Save"}
            onClick={() => toggleSave(root.id)}
            className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm hover:bg-white/8 ${isSaved ? "text-lavender" : "text-white/80"}`}
          >
            <Bookmark size={16} aria-hidden fill={isSaved ? "currentColor" : "none"} />
          </button>
          <ShareButton thought={root} className="text-white/80" label="" />
        </div>

        {count > 1 && (
          <div className="mt-3 flex justify-end">
            <SortPicker value={sort} onChange={setSort} />
          </div>
        )}
        {count ? (
          <SortContext.Provider value={sort}>
            <ReplyTree
              parentId={root.id}
              all={replies}
              highlight={selectedId}
              depth={0}
              onPick={(id) => {
                onPick(id);
                requestAnimationFrame(() => input.current?.focus({ preventScroll: true }));
              }}
            />
          </SortContext.Provider>
        ) : (
          <p className="py-6 text-center text-sm text-muted">No replies yet. Start the conversation.</p>
        )}
      </div>
      <ReplyBox target={target} inputRef={input} />
    </aside>
  );
  if (!popup) return panel;
  // Phones: centred over a dimmed map (tap outside to close); larger screens keep the side panel.
  return (
    <div className="absolute inset-x-0 top-0 bottom-[var(--bottom-nav,0px)] z-30 flex items-center justify-center p-3 md:contents">
      <button
        type="button"
        aria-label="Close conversation"
        onClick={close}
        className={`absolute inset-0 bg-ink/55 md:hidden ${leaving ? "thread-undim" : "thread-dim"}`}
      />
      {panel}
    </div>
  );
}

function useConversation(selectedId: string) {
  const contributions = useContent((s) => s.contributions);
  return useMemo(() => {
    const byId = new Map(contributions.map((c) => [c.id, c]));
    let root = byId.get(selectedId);
    while (root?.parentId) root = byId.get(root.parentId);
    if (!root) return null;
    const ids = new Set([root.id]);
    let added = true;
    while (added) {
      added = false;
      for (const c of contributions) {
        if (c.parentId && ids.has(c.parentId) && !ids.has(c.id)) {
          ids.add(c.id);
          added = true;
        }
      }
    }
    return { root, replies: ids.size - 1 };
  }, [contributions, selectedId]);
}

/**
 * First tap on a thought: a small card so the map stays in view. "View thread" opens the
 * full conversation; "Stay on map" tucks the card into a slim pill while its replies bloom on the map.
 */
export function ThoughtPeek({
  selectedId,
  onClose,
  onThread,
  onMap,
}: {
  selectedId: string;
  onClose: () => void;
  onThread: () => void;
  onMap: () => void;
}) {
  const convo = useConversation(selectedId);
  if (!convo) return null;
  const { root, replies } = convo;
  const color = topicStyle(rootOf(root.topicIds[0])?.id).color;
  return (
    <aside
      aria-label="Thought preview"
      className="absolute inset-x-3 bottom-[calc(var(--bottom-nav,0px)+0.75rem)] z-20 rounded-3xl border border-white/10 bg-ink-raised/95 p-4 backdrop-blur-xl md:inset-x-auto md:right-4 md:bottom-4 md:w-[380px]"
      style={{ boxShadow: `0 0 50px -18px ${color}` }}
    >
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <ThoughtMeta thought={root} />
          <p className={`mt-1.5 line-clamp-3 font-serif text-[17px] leading-snug ${root.deleted ? "text-faint italic" : ""}`}>
            {root.deleted ? "Deleted by its author." : root.body}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="-mt-1 -mr-1 shrink-0 rounded-full p-1.5 text-muted hover:bg-white/8 hover:text-white"
        >
          <X size={18} />
        </button>
      </div>
      <div className="mt-2 flex items-center justify-between gap-2">
        <span className="text-xs text-muted">
          {replies ? `${replies} ${replies === 1 ? "reply" : "replies"}` : "No replies yet"}
        </span>
        <Votes c={root} size="sm" />
      </div>
      <div className="mt-3 flex gap-2">
        <button
          type="button"
          onClick={onThread}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-lavender-deep py-2.5 text-sm font-semibold transition-transform active:scale-95"
        >
          <MessageCircle size={16} aria-hidden /> View thread
        </button>
        <button
          type="button"
          onClick={onMap}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-full border border-ink-line py-2.5 text-sm text-white/85 transition-colors hover:bg-white/8 active:scale-95"
        >
          <MapIcon size={16} aria-hidden /> Stay on map
        </button>
      </div>
    </aside>
  );
}

/** "Stay on map": the conversation stays open on the map, with a slim way back to the thread. */
export function ThreadPill({ selectedId, onThread, onClose }: { selectedId: string; onThread: () => void; onClose: () => void }) {
  const convo = useConversation(selectedId);
  if (!convo) return null;
  const { root, replies } = convo;
  const color = topicStyle(rootOf(root.topicIds[0])?.id).color;
  return (
    <div
      className="absolute bottom-[calc(var(--bottom-nav,0px)+1rem)] left-1/2 z-20 flex max-w-[calc(100%-2rem)] -translate-x-1/2 items-center gap-1 rounded-full border border-white/10 bg-ink-raised/95 p-1 backdrop-blur-xl"
      style={{ boxShadow: `0 0 30px -10px ${color}` }}
    >
      <button
        type="button"
        onClick={onThread}
        className="flex items-center gap-2 rounded-full py-1.5 pr-3 pl-3 text-sm whitespace-nowrap hover:bg-white/8"
      >
        <ChevronUp size={16} className="shrink-0" aria-hidden />
        <span className="font-semibold">View thread</span>
        <span className="shrink-0 text-xs text-muted">
          {replies} {replies === 1 ? "reply" : "replies"}
        </span>
      </button>
      <button
        type="button"
        onClick={onClose}
        aria-label="Close conversation"
        className="shrink-0 rounded-full p-1.5 text-muted hover:bg-white/8 hover:text-white"
      >
        <X size={16} />
      </button>
    </div>
  );
}
