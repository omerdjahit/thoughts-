"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Flame, MessageCircle, PenLine, X } from "lucide-react";
import { AnswerBox } from "@/components/AnswerBox";
import { AnswerSheet } from "@/components/AnswerSheet";
import { ShareButton } from "@/components/ShareButton";
import { dailyStreak } from "@/lib/streak";
import { isMine, useContent, useReplies } from "@/store/content";
import type { Contribution } from "@/lib/types";
import { FeedSlot } from "./FeedSlot";
import { TiltCard } from "./TiltCard";
import { TYPE_TONE } from "@/lib/type-style";
import { DockButton, SwipeHint, thoughtSize } from "./scene";

const LAVENDER = "#A78BFA";

/** Today's question: pinned first in For You, stays after you answer. */
export function DailyCard({ prompt }: { prompt: Contribution }) {
  const replies = useReplies(prompt.id);
  const contributions = useContent((s) => s.contributions);
  const streak = dailyStreak(contributions, isMine);
  const [open, setOpen] = useState(false);
  const [composing, setComposing] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const mine = replies.find(isMine);
  const others = replies.filter((r) => !isMine(r) && r.body.length <= 160).slice(0, 2);
  const [date, setDate] = useState("");
  useEffect(() => {
    setDate(new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })); // eslint-disable-line react-hooks/set-state-in-effect
  }, []);
  useEffect(() => {
    if (composing) box.current?.querySelector("textarea")?.focus({ preventScroll: true });
  }, [composing]);

  return (
    <FeedSlot>
      <div
        id="daily-card"
        className="flex w-full max-w-md flex-col items-center gap-6 text-center lg:max-w-3xl"
        style={{ "--aura": LAVENDER, "--tone": LAVENDER } as React.CSSProperties}
      >
        <TiltCard type="question" tone={TYPE_TONE.question} aura={LAVENDER} className="p-6 sm:p-8 lg:p-10">
        <div className="flex flex-col items-center gap-6">
        <div className="flex flex-col items-center gap-2">
          <span className="daily-chip">Today&rsquo;s question</span>
          <span className="text-xs text-white/55">{date}</span>
        </div>

        <p className={`font-semibold tracking-[-0.01em] text-balance ${thoughtSize(prompt.body)}`}>{prompt.body}</p>

        {streak > 0 && (
          <p className="flex items-center gap-1.5 rounded-full bg-white/6 px-3 py-1 text-sm text-white/85" title="Days in a row you've answered">
            <Flame size={15} aria-hidden className="text-[#fbbf24]" /> {streak} day{streak === 1 ? "" : "s"} in a row
          </p>
        )}

        {mine ? (
          <div className="reply-bubble w-full">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-agree">
              <Check size={14} aria-hidden /> You answered
            </p>
            <p className="mt-1 text-base leading-snug">{mine.body}</p>
            <p className="mt-1 text-xs text-faint">
              {streak > 1 ? `That's ${streak} days in a row. Come back tomorrow to keep it going.` : "Come back tomorrow for a new question and start a streak."}
            </p>
          </div>
        ) : composing ? (
          <div ref={box} className="relative w-full text-left">
            <AnswerBox thought={prompt} onSent={() => setComposing(false)} />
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
          <button type="button" onClick={() => setComposing(true)} className="compose-pill compose-glow">
            <span className="flex-1">
              Your answer<span className="text-lavender">?</span>
              <span className="ml-1.5 text-xs text-white/35">optional</span>
            </span>
            <span className="flex size-9 items-center justify-center rounded-full bg-lavender text-[#12121c]">
              <PenLine size={16} aria-hidden />
            </span>
          </button>
        )}

        {others.length > 0 && !composing && (
          <ul className="flex w-full flex-col gap-2.5">
            {others.map((r, i) => (
              <li key={r.id} className={`reply-bubble max-w-[88%] text-left ${i % 2 ? "mirror self-end" : "self-start"}`}>
                <span className="line-clamp-2 text-[15px] leading-snug text-white/85">{r.body}</span>
                <span className="mt-1 block text-xs text-faint">{r.authorName ?? "Anonymous"}</span>
              </li>
            ))}
          </ul>
        )}
        </div>
        </TiltCard>

        <div className="flex items-start gap-8">
          <DockButton label="Read all answers" caption={replies.length ? `${replies.length} answers` : "Answers"} onClick={() => setOpen(true)}>
            <MessageCircle size={18} aria-hidden />
          </DockButton>
          <ShareButton thought={prompt} dock />
        </div>
        <SwipeHint />
        {open && <AnswerSheet thought={prompt} onClose={() => setOpen(false)} />}
      </div>
    </FeedSlot>
  );
}
