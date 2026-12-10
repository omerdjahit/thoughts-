"use client";

import { useEffect, useRef, useState } from "react";
import { Bookmark, MapPin, MessageCircle, PenLine, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { sound } from "@/lib/sound";
import { TYPE_TONE } from "@/lib/type-style";
import { canVote, type Contribution, type VoteValue } from "@/lib/types";
import { useContent, useReplies, useVoteCounts } from "@/store/content";
import { useFeedState } from "@/store/feed";
import { AnswerBox } from "@/components/AnswerBox";
import { AnswerSheet } from "@/components/AnswerSheet";
import { QuoteEmbed } from "@/components/QuoteEmbed";
import { ShareButton } from "@/components/ShareButton";
import { FeedSlot } from "./FeedSlot";
import { TiltCard } from "./TiltCard";
import { DockButton, SceneMeta, SwipeHint, sides, thoughtSize, topicOf } from "./scene";

/**
 * One thought, full screen and easy to read at a glance: what it is and where it lives
 * at the top, the thought in big type, the top reply, then clearly labelled actions.
 * Nothing is required: swiping up moves on, and the feed learns from what you do.
 */
export function ThoughtScene({ thought }: { thought: Contribution }) {
  const router = useRouter();
  const { color } = topicOf(thought);
  const tone = TYPE_TONE[thought.type];
  const replies = useReplies(thought.id);
  const top = replies.find((r) => r.body.length <= 180) ?? replies[0];
  const markAnswered = useFeedState((s) => s.markAnswered);
  const learn = useFeedState((s) => s.learn);
  const vote = useContent((s) => s.vote);
  const toggleSave = useContent((s) => s.toggleSave);
  const isSaved = useContent((s) => !!s.saved[thought.id]);
  const { agree, disagree, mine } = useVoteCounts(thought.id);
  const voteable = canVote(thought.type);
  const words = sides(thought.type);
  const [open, setOpen] = useState(false);
  const [composing, setComposing] = useState(false);
  const [state, setState] = useState<"idle" | "sent" | "leaving">("idle");
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (composing) box.current?.querySelector("textarea")?.focus({ preventScroll: true });
  }, [composing]);

  // Answered: light up, hold a beat, float away, then stay gone (also after a reload).
  const onSent = () => {
    learn(thought, "reply");
    setState("sent");
    setTimeout(() => setState("leaving"), 900);
    setTimeout(() => markAnswered(thought.id), 1650);
  };

  const pick = (v: VoteValue) => {
    sound.unlock();
    const changed = mine !== v;
    if (!vote(thought.id, v)) return;
    if (changed) {
      sound.knock(v === 1);
      learn(thought, "vote");
    }
  };

  const total = agree + disagree;
  const pct = total ? Math.round((agree / total) * 100) : 0;

  return (
    <FeedSlot>
      <div
        data-state={state}
        className={`flex w-full max-w-md flex-col gap-5 lg:max-w-3xl ${state === "leaving" ? "scene-leaving" : ""}`}
        style={{ "--aura": color, "--tone": tone } as React.CSSProperties}
      >
        <TiltCard type={thought.type} tone={tone} aura={color} onThrow={voteable && state === "idle" && !composing ? (v) => mine !== v && pick(v) : undefined} className="p-6 sm:p-8 lg:p-10">
        <div className="flex flex-col gap-5">
        <SceneMeta thought={thought} menu />

        <div>
          <p className={`font-semibold tracking-[-0.01em] text-balance ${thoughtSize(thought.body)}`}>{thought.body}</p>
          {thought.quoteId && <QuoteEmbed id={thought.quoteId} className="mt-4" />}
        </div>

        {top && !composing && (
          <button type="button" onClick={() => setOpen(true)} className="reply-bubble self-start">
            <span className="mb-1 block text-[11px] font-semibold tracking-wide text-white/45 uppercase">Top reply</span>
            <span className="line-clamp-2 text-[15px] leading-snug text-white/85">{top.body}</span>
            <span className="mt-1 block text-xs text-faint">
              {top.authorName ?? "Anonymous"}
              {replies.length > 1 ? ` · see all ${replies.length} replies` : ""}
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
                  onClick={() => pick(-1)}
                  className="vote-btn"
                  style={{ "--v": "var(--color-disagree)" } as React.CSSProperties}
                >
                  <words.NoIcon size={18} aria-hidden /> {words.no}
                </button>
                <button
                  type="button"
                  aria-pressed={mine === 1}
                  onClick={() => pick(1)}
                  className="vote-btn"
                  style={{ "--v": "var(--color-agree)" } as React.CSSProperties}
                >
                  <words.YesIcon size={18} aria-hidden /> {words.yes}
                </button>
              </div>
            )}
            {voteable && mine && total > 0 && (
              <div className="flex items-center gap-3 text-xs" aria-label={`${pct}% ${words.yesShort}, ${100 - pct}% ${words.noShort}, ${total} votes`}>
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
            {mine === 1 && (
              // Liked it? Sharing is right there.
              <ShareButton thought={thought} split={total > 0 ? { agree, disagree } : undefined} prompt />
            )}
            <button type="button" onClick={() => setComposing(true)} className="compose-pill">
              <span className="flex-1">
                {voteable ? (mine === 1 ? "Why do you think so" : mine === -1 ? "Why not" : "Add your thoughts") : "Answer this"}
                <span className="text-lavender">?</span>
                <span className="ml-1.5 text-xs text-white/35">optional</span>
              </span>
              <span className="flex size-9 items-center justify-center rounded-full bg-white/8 text-white/70">
                <PenLine size={16} aria-hidden />
              </span>
            </button>
          </div>
        )}
        </div>
        </TiltCard>

        <div className="flex items-start justify-between px-1">
          <DockButton label="Replies" caption={replies.length ? `${replies.length} ${replies.length === 1 ? "reply" : "replies"}` : "Replies"} onClick={() => setOpen(true)}>
            <MessageCircle size={18} aria-hidden />
          </DockButton>
          <DockButton
            label={isSaved ? "Saved" : "Save"}
            active={isSaved}
            onClick={() => {
              if (!isSaved) learn(thought, "save");
              toggleSave(thought.id);
            }}
          >
            <Bookmark size={18} aria-hidden fill={isSaved ? "currentColor" : "none"} />
          </DockButton>
          <ShareButton thought={thought} split={total > 0 ? { agree, disagree } : undefined} dock />
          <DockButton label="Take me to this thought on the map" caption="On the map" onClick={() => router.push(`/explore#${encodeURIComponent(thought.id)}`)}>
            <MapPin size={18} aria-hidden />
          </DockButton>
        </div>
        <SwipeHint />
        {open && <AnswerSheet thought={thought} onClose={() => setOpen(false)} />}
      </div>
    </FeedSlot>
  );
}
