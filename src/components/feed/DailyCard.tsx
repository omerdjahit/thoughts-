"use client";

import { useEffect, useState } from "react";
import { Check, Flame } from "lucide-react";
import { TYPE_TONE } from "@/lib/type-style";
import { AnswerBox } from "@/components/AnswerBox";
import { AnswerSheet } from "@/components/AnswerSheet";
import { ShareButton } from "@/components/ShareButton";
import { dailyStreak } from "@/lib/streak";
import { isMine, useContent, useReplies } from "@/store/content";
import type { Contribution } from "@/lib/types";

/** Today's question: pinned first in For You, stays after you answer. */
export function DailyCard({ prompt }: { prompt: Contribution }) {
  const replies = useReplies(prompt.id);
  const contributions = useContent((s) => s.contributions);
  const streak = dailyStreak(contributions, isMine);
  const [open, setOpen] = useState(false);
  const mine = replies.find(isMine);
  const others = replies.filter((r) => !isMine(r)).slice(0, 3);
  const tone = TYPE_TONE.question;
  const [date, setDate] = useState("");
  useEffect(() => {
    setDate(new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })); // eslint-disable-line react-hooks/set-state-in-effect
  }, []);

  return (
    <div className="flex h-full snap-start snap-always overflow-y-auto px-4 py-3 sm:px-8">
      <div className="m-auto flex w-full max-w-md flex-col items-center gap-4 lg:max-w-3xl xl:max-w-4xl">
        <article id="daily-card" className="feed-card daily-glow flex w-full flex-col gap-5 p-6 sm:p-8 lg:p-12" style={{ "--tone": tone } as React.CSSProperties}>
          <div>
            <p className="flex flex-wrap items-center gap-x-3 text-[11px] font-semibold tracking-[0.14em] uppercase">
              <span className="rounded-full bg-lavender/15 px-2.5 py-1 text-lavender">Today&rsquo;s question</span>
              <span className="text-faint">{date}</span>
              {streak > 0 && (
                <span className="ml-auto flex items-center gap-1 text-white/80" title="Days in a row you've answered">
                  <Flame size={14} aria-hidden className="text-lavender" /> {streak} day{streak === 1 ? "" : "s"} in a row
                </span>
              )}
            </p>
            <p className="mt-3 text-2xl leading-snug font-semibold sm:text-3xl lg:text-5xl">{prompt.body}</p>
          </div>
          {mine ? (
            <div className="flex flex-col gap-2 rounded-2xl border border-ink-line p-4">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-agree">
                <Check size={14} aria-hidden /> You answered
              </p>
              <p className="text-base leading-snug">&ldquo;{mine.body}&rdquo;</p>
              <p className="text-xs text-faint">{streak > 1 ? `That's ${streak} days in a row. Come back tomorrow to keep it going.` : "Come back tomorrow for a new question and start a streak."}</p>
            </div>
          ) : (
            <AnswerBox thought={prompt} onSent={() => {}} />
          )}
          {others.length > 0 && (
            <ul className="space-y-2">
              {others.map((r) => (
                <li key={r.id} className="border-l-2 pl-3 text-sm leading-snug text-white/70" style={{ borderColor: "color-mix(in oklab, var(--tone) 55%, transparent)" }}>
                  <span className="line-clamp-2">&ldquo;{r.body}&rdquo;</span>
                  <span className="block text-xs text-faint">{r.authorName ?? "Anonymous"}</span>
                </li>
              ))}
            </ul>
          )}
        </article>
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => setOpen(true)} className="rounded-full px-3 py-1.5 text-sm text-white/85 hover:bg-white/8">
            {replies.length > 0 ? `Read all ${replies.length} answers` : "No answers yet"}
          </button>
          <ShareButton thought={prompt} />
        </div>
        {open && <AnswerSheet thought={prompt} onClose={() => setOpen(false)} />}
      </div>
    </div>
  );
}
