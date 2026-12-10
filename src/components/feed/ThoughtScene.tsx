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
import { SceneMeta, SwipeHint, sides, thoughtSize, topicOf } from "./scene";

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
        className={`flex w-full max-w-md flex-col gap-4 lg:max-w-3xl ${state === "leaving" ? "scene-leaving" : ""}`}
        style={{ "--aura": color, "--tone": tone } as React.CSSProperties}
      >
        <TiltCard type={thought.type} tone={tone} aura={color} onThrow={voteable && state === "idle" && !composing ? (v) => mine !== v && pick(v) : undefined} className="px-6 pt-6 pb-4 sm:px-8 sm:pt-8 lg:px-10 lg:pt-10">
        <div className="flex min-h-[min(60dvh,34rem)] flex-col gap-5">
        <SceneMeta thought={thought} menu />

        {/* The thought itself is the point of the card: it takes the free room and sits in the middle of it. */}
        <div className="flex flex-1 flex-col justify-center py-1">
          <p className={`font-semibold tracking-[-0.01em] text-balance ${thoughtSize(thought.body)}`}>{thought.body}</p>
          {thought.quoteId && <QuoteEmbed id={thought.quoteId} className="mt-4" />}
        </div>

        {top && !composing && (
          <button type="button" onClick={() => setOpen(true)} className="top-reply">
            <span className="line-clamp-2 text-[15px] leading-snug text-white/75">{top.body}</span>
            <span className="mt-1 block text-xs text-faint">
              {top.authorName ?? "Anonymous"}
              {replies.length > 1 ? ` · ${replies.length} replies` : ""}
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
            {voteable ? (
              // Voting never changes the card's shape: the split shows inside the two buttons.
              <div className="flex gap-3">
                {([-1, 1] as const).map((v) => {
                  const Icon = v === 1 ? words.YesIcon : words.NoIcon;
                  const share = v === 1 ? pct : 100 - pct;
                  const shown = !!mine && total > 0;
                  return (
                    <button
                      key={v}
                      type="button"
                      aria-pressed={mine === v}
                      onClick={() => pick(v)}
                      aria-label={`${v === 1 ? words.yes : words.no}${shown ? `, ${share}% of ${total} ${total === 1 ? "vote" : "votes"}` : ""}`}
                      className="vote-btn"
                      style={{ "--v": v === 1 ? "var(--color-agree)" : "var(--color-disagree)" } as React.CSSProperties}
                    >
                      <Icon size={18} aria-hidden /> {v === 1 ? words.yes : words.no}
                      {shown && <span className="vote-pct">{share}%</span>}
                    </button>
                  );
                })}
              </div>
            ) : (
              <button type="button" onClick={() => setComposing(true)} className="compose-pill">
                <span className="flex-1">
                  Answer this<span className="text-lavender">?</span>
                </span>
                <span className="flex size-9 items-center justify-center rounded-full bg-white/8 text-white/70">
                  <PenLine size={16} aria-hidden />
                </span>
              </button>
            )}

            {/* One quiet row of small actions at the foot of the card. */}
            <div className="card-acts">
              <button type="button" onClick={() => setOpen(true)} aria-label={replies.length ? `See ${replies.length} ${replies.length === 1 ? "reply" : "replies"}` : "Replies"} title="Replies" className="card-act gap-1.5 px-2.5">
                <MessageCircle size={18} aria-hidden />
                {replies.length > 0 && <span className="text-[13px] tabular-nums">{replies.length}</span>}
              </button>
              <button
                type="button"
                aria-label={isSaved ? "Saved" : "Save"}
                title={isSaved ? "Saved" : "Save"}
                aria-pressed={isSaved}
                onClick={() => {
                  if (!isSaved) learn(thought, "save");
                  toggleSave(thought.id);
                }}
                className="card-act"
              >
                <Bookmark size={18} aria-hidden fill={isSaved ? "currentColor" : "none"} />
              </button>
              <ShareButton thought={thought} split={total > 0 ? { agree, disagree } : undefined} icon label="Share as a poster" />
              <button type="button" aria-label="Take me to this thought on the map" title="On the map" onClick={() => router.push(`/explore#${encodeURIComponent(thought.id)}`)} className="card-act">
                <MapPin size={18} aria-hidden />
              </button>
              {voteable && (
                <button type="button" onClick={() => setComposing(true)} className="card-act ml-auto gap-1.5 px-3 text-[13px] font-medium">
                  <PenLine size={15} aria-hidden />
                  {mine === 1 ? "Why?" : mine === -1 ? "Why not?" : "Reply"}
                </button>
              )}
            </div>
          </div>
        )}
        </div>
        </TiltCard>

        <SwipeHint />
        {open && <AnswerSheet thought={thought} onClose={() => setOpen(false)} />}
      </div>
    </FeedSlot>
  );
}
