"use client";

import { useEffect, useRef, useState } from "react";
import { Bookmark, MapPin, MessageCircle, PenLine, ThumbsDown, ThumbsUp, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { TYPE_TONE } from "@/lib/type-style";
import { canVote, type Contribution } from "@/lib/types";
import { useContent, useReplies, useVoteCounts } from "@/store/content";
import { useFeedState } from "@/store/feed";
import { AnswerBox } from "@/components/AnswerBox";
import { AnswerSheet } from "@/components/AnswerSheet";
import { QuoteEmbed } from "@/components/QuoteEmbed";
import { ShareButton } from "@/components/ShareButton";
import { ThoughtMenu } from "@/components/ThoughtMenu";
import { FeedSlot } from "./FeedSlot";
import { Aura, DockButton, SceneMeta, thoughtSize, topicOf } from "./scene";

/**
 * One thought, full screen: big poster-style text inside a glowing bubble in its topic's
 * colour, the best reply underneath, then one-tap Agree / Disagree and "Your thoughts?".
 */
export function ThoughtScene({ thought }: { thought: Contribution }) {
  const router = useRouter();
  const { color } = topicOf(thought);
  const tone = TYPE_TONE[thought.type];
  const replies = useReplies(thought.id);
  const top = replies.find((r) => r.body.length <= 180) ?? replies[0];
  const markAnswered = useFeedState((s) => s.markAnswered);
  const vote = useContent((s) => s.vote);
  const toggleSave = useContent((s) => s.toggleSave);
  const isSaved = useContent((s) => !!s.saved[thought.id]);
  const { agree, disagree, mine } = useVoteCounts(thought.id);
  const voteable = canVote(thought.type);
  const [open, setOpen] = useState(false);
  const [composing, setComposing] = useState(false);
  const [state, setState] = useState<"idle" | "sent" | "leaving">("idle");
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (composing) box.current?.querySelector("textarea")?.focus({ preventScroll: true });
  }, [composing]);

  // Answered: light up, hold a beat, float away, then stay gone (also after a reload).
  const onSent = () => {
    setState("sent");
    setTimeout(() => setState("leaving"), 900);
    setTimeout(() => markAnswered(thought.id), 1650);
  };

  const total = agree + disagree;
  const pct = total ? Math.round((agree / total) * 100) : 0;

  return (
    <FeedSlot aura={<Aura color={color} accent={tone} />}>
      <div
        data-state={state}
        className={`flex w-full max-w-md flex-col gap-6 lg:max-w-3xl ${state === "leaving" ? "scene-leaving" : ""}`}
        style={{ "--aura": color, "--tone": tone } as React.CSSProperties}
      >
        <SceneMeta thought={thought} right={<ThoughtMenu thought={thought} />} />

        <div>
          <p className={`font-semibold tracking-[-0.01em] text-balance ${thoughtSize(thought.body)}`}>{thought.body}</p>
          {thought.quoteId && <QuoteEmbed id={thought.quoteId} className="mt-4" />}
        </div>

        {top && !composing && (
          <button type="button" onClick={() => setOpen(true)} className="reply-bubble self-start">
            <span className="line-clamp-2 text-[15px] leading-snug text-white/85">{top.body}</span>
            <span className="mt-1 block text-xs text-faint">
              {top.authorName ?? "Anonymous"}
              {replies.length > 1 ? ` · ${replies.length - 1} more ${replies.length === 2 ? "reply" : "replies"}` : ""}
            </span>
          </button>
        )}

        {state !== "idle" ? (
          <p className="text-base font-semibold" style={{ color }}>
            Posted. It&rsquo;s on the map now.
          </p>
        ) : composing ? (
          <div ref={box} className="relative">
            <AnswerBox thought={thought} onSent={onSent} />
            <button
              type="button"
              onClick={() => setComposing(false)}
              aria-label="Close"
              className="absolute -top-3 -right-2 flex size-8 items-center justify-center rounded-full bg-ink-raised text-muted shadow-lg ring-1 ring-white/10 hover:text-white"
            >
              <X size={15} />
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {voteable && (
              <div className="flex gap-3">
                <button
                  type="button"
                  aria-pressed={mine === -1}
                  onClick={() => vote(thought.id, -1)}
                  className="vote-btn"
                  style={{ "--v": "var(--color-disagree)" } as React.CSSProperties}
                >
                  <ThumbsDown size={18} aria-hidden /> Disagree
                </button>
                <button
                  type="button"
                  aria-pressed={mine === 1}
                  onClick={() => vote(thought.id, 1)}
                  className="vote-btn"
                  style={{ "--v": "var(--color-agree)" } as React.CSSProperties}
                >
                  <ThumbsUp size={18} aria-hidden /> Agree
                </button>
              </div>
            )}
            {voteable && mine && total > 0 && (
              <div className="flex items-center gap-3 text-xs" aria-label={`${pct}% agree, ${100 - pct}% disagree, ${total} votes`}>
                <span className="text-disagree">{100 - pct}%</span>
                <span className="flex h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
                  <span className="bg-disagree" style={{ width: `${100 - pct}%` }} />
                  <span className="bg-agree" style={{ width: `${pct}%` }} />
                </span>
                <span className="text-agree">{pct}%</span>
                <span className="text-faint">
                  {total} {total === 1 ? "vote" : "votes"}
                </span>
              </div>
            )}
            <button type="button" onClick={() => setComposing(true)} className="compose-pill">
              <span className="flex-1">
                {voteable ? (mine === 1 ? "Why do you agree" : mine === -1 ? "Why do you disagree" : "Your thoughts") : "Your thoughts"}
                <span className="text-lavender">?</span>
              </span>
              <span className="flex size-9 items-center justify-center rounded-full bg-white/8 text-white/70">
                <PenLine size={16} aria-hidden />
              </span>
            </button>
          </div>
        )}

        <div className="flex items-start justify-between px-1">
          <DockButton label="Replies" caption={replies.length ? `${replies.length} ${replies.length === 1 ? "reply" : "replies"}` : "Reply"} onClick={() => setOpen(true)}>
            <MessageCircle size={18} aria-hidden />
          </DockButton>
          <DockButton label={isSaved ? "Saved" : "Save"} active={isSaved} onClick={() => toggleSave(thought.id)}>
            <Bookmark size={18} aria-hidden fill={isSaved ? "currentColor" : "none"} />
          </DockButton>
          <ShareButton thought={thought} dock />
          <DockButton label="Take me to this thought on the map" caption="Map" onClick={() => router.push(`/explore#${encodeURIComponent(thought.id)}`)}>
            <MapPin size={18} aria-hidden />
          </DockButton>
        </div>
        {open && <AnswerSheet thought={thought} onClose={() => setOpen(false)} />}
      </div>
    </FeedSlot>
  );
}
