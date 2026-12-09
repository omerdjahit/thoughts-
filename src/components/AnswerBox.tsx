"use client";

import { useState } from "react";
import { Lightbulb, LightbulbOff, Send, ThumbsDown, ThumbsUp } from "lucide-react";
import { LogoMark } from "./Logo";
import { useContent } from "@/store/content";
import { draftFor, saveDraft } from "@/store/social";
import { canVote, type Contribution, type VoteValue } from "@/lib/types";

/**
 * The response section inside a For You card: the thoughts? wordmark, a side picker
 * (Perspectives and Ideas only) and a text box. Questions just take an answer.
 */
export function AnswerBox({ thought, onSent, disabled }: { thought: Contribution; onSent: () => void; disabled?: boolean }) {
  const addReply = useContent((s) => s.addReply);
  const vote = useContent((s) => s.vote);
  const myVote = useContent((s) => s.myVotes[thought.id]);
  const voteable = canVote(thought.type);
  const idea = thought.type === "idea";
  // Starts on the side you already voted, if any.
  const [side, setSide] = useState<VoteValue | null>(myVote ?? null);
  const [draft, setDraftRaw] = useState(() => draftFor(thought.id));
  const setDraft = (t: string) => {
    setDraftRaw(t);
    saveDraft(thought.id, t);
  };
  const ready = !disabled && draft.trim().length > 0 && (!voteable || side !== null);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ready) return;
    if (!addReply(thought.id, draft, side ?? undefined)) return;
    saveDraft(thought.id, "");
    // Picking a side also records your vote on the thought, so there is one place to agree or disagree.
    if (side && myVote !== side) vote(thought.id, side);
    onSent();
  };

  const sideBtn = (v: VoteValue, label: string, Icon: typeof ThumbsUp, on: string) => (
    <button
      type="button"
      aria-pressed={side === v}
      onClick={() => setSide(v)}
      className={`flex flex-1 items-center justify-center gap-1.5 rounded-full py-1.5 text-sm font-semibold transition-colors ${
        side === v ? on : "text-muted hover:text-white"
      }`}
    >
      <Icon size={15} aria-hidden /> {label}
    </button>
  );

  return (
    <form onSubmit={submit} className="rounded-3xl border border-white/8 bg-black/25 p-3.5 backdrop-blur-sm sm:p-4">
      <div className="flex items-center justify-between gap-3">
        <LogoMark className="text-xl sm:text-2xl" />
        {voteable && (
          <div role="group" aria-label="Your side" className={`flex rounded-full border border-white/10 bg-black/30 p-0.5 ${idea ? "w-56" : "w-44"}`}>
            {sideBtn(1, idea ? "Good idea" : "Agree", idea ? Lightbulb : ThumbsUp, "bg-agree/20 text-agree")}
            {sideBtn(-1, idea ? "Bad idea" : "Disagree", idea ? LightbulbOff : ThumbsDown, "bg-disagree/20 text-disagree")}
          </div>
        )}
      </div>
      <div className="mt-3 flex items-end gap-2">
        <label htmlFor={`answer-${thought.id}`} className="sr-only">
          Your response
        </label>
        <textarea
          id={`answer-${thought.id}`}
          value={draft}
          disabled={disabled}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) submit(e);
          }}
          rows={2}
          maxLength={500}
          placeholder={
            !voteable
              ? "Your answer…"
              : side === 1
                ? idea
                  ? "Why is it a good idea?"
                  : "Why do you agree?"
                : side === -1
                  ? idea
                    ? "Why is it a bad idea?"
                    : "Why do you disagree?"
                  : "Pick a side, then say why…"
          }
          className="min-h-14 flex-1 resize-none rounded-2xl border border-white/10 bg-black/40 px-4 py-2.5 text-base text-white placeholder:text-white/40 tone-focus focus-visible:outline-none"
        />
        <button
          type="submit"
          disabled={!ready}
          aria-label="Post response"
          className="tone-send mb-1 flex size-11 shrink-0 items-center justify-center rounded-full transition-opacity disabled:opacity-35"
        >
          <Send size={18} />
        </button>
      </div>
    </form>
  );
}
