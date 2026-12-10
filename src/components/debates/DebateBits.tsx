"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Bot, Clock3, Users } from "lucide-react";
import {
  type Debate,
  type Scores,
  type Side,
  SIDE_LABEL,
  deltaFor,
  nameFor,
  ratingFor,
  sideOf,
  sideToMove,
} from "@/lib/debate";
import { useContent } from "@/store/content";
import { useAccount } from "@/store/account";
import { openDebate } from "@/store/debates";

/** Re-renders every second (for clocks). */
export function useNow(on = true) {
  const [now, setNow] = useState(0);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    if (!on) return () => clearTimeout(first);
    const t = setInterval(tick, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(t);
    };
  }, [on]);
  return now;
}

export const useStatement = (thoughtId: string | undefined) =>
  useContent((s) => (thoughtId ? s.contributions.find((c) => c.id === thoughtId) : undefined));

/** Which side "you" play: your account's side in a rated game, the starter's side in practice. */
export function useMySide(d: Debate | undefined): Side | null {
  const me = useAccount((s) => s.me);
  if (!d) return null;
  if (d.practice) return d.aSide;
  return sideOf(d, me?.id);
}

export function SideChip({ side, className = "" }: { side: Side; className?: string }) {
  return (
    <span
      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold tracking-wide uppercase ${
        side === "for" ? "bg-agree/15 text-agree" : "bg-disagree/15 text-disagree"
      } ${className}`}
    >
      {SIDE_LABEL[side]}
    </span>
  );
}

export const fmtClock = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

/** A player strip, chess-clock style: avatar, name, rating and side, with their clock on the right. */
export function PlayerBar({ d, side, you, now, thinking = false }: { d: Debate; side: Side; you: boolean; now: number; thinking?: boolean }) {
  const toMove = d.status === "active" && sideToMove(d.turns.length) === side;
  const left = toMove && d.deadline && now ? Date.parse(d.deadline) - now : null;
  const rating = ratingFor(d, side);
  const isAi = d.practice === "ai" && side !== d.aSide;
  const name = you ? "You" : isAi ? "Sparring partner" : nameFor(d, side);
  const tone = side === "for" ? "text-agree bg-agree/15 shadow-[0_0_18px_-4px_#6ee7b7]" : "text-disagree bg-disagree/15 shadow-[0_0_18px_-4px_#fda4af]";
  return (
    <div
      className={`flex items-center gap-3 rounded-[20px] border px-3.5 py-2.5 transition-colors ${
        toMove ? "border-lavender/50 bg-lavender/8" : "border-ink-line bg-white/4"
      }`}
    >
      <span className={`grid size-10 shrink-0 place-items-center rounded-[14px] font-bold ${tone}`}>
        {isAi ? <Bot size={19} aria-hidden /> : you ? (name[0] ?? "Y") : <Users size={17} aria-hidden />}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate leading-tight font-semibold">
          {name} <span className="font-normal text-muted">{d.practice ? "· practice" : rating !== null ? rating : ""}</span>
        </p>
        <SideChip side={side} className="mt-1 inline-block" />
      </div>
      {left !== null ? (
        <span
          className={`flex items-center rounded-xl px-3 py-1.5 font-mono text-[22px] leading-none font-semibold tabular-nums ${
            left < 20_000 ? "bg-disagree text-ink" : "bg-white text-ink shadow-[0_0_24px_-4px_#a78bfa]"
          }`}
          aria-label={`${fmtClock(left)} left`}
        >
          {fmtClock(left)}
        </span>
      ) : d.status === "active" && !d.practice ? (
        <span className="rounded-xl bg-white/6 px-3 py-1.5 font-mono text-[22px] leading-none text-white/40 tabular-nums">2:00</span>
      ) : toMove ? (
        <span className="flex items-center gap-1.5 rounded-xl bg-lavender/15 px-3 py-1.5 text-sm font-semibold text-lavender">
          {thinking ? <Clock3 size={14} className="animate-pulse" aria-hidden /> : null}
          {thinking ? "Thinking" : "To move"}
        </span>
      ) : null}
    </div>
  );
}

const CRITERIA: { key: keyof Scores; label: string }[] = [
  { key: "reasoning", label: "Reasoning" },
  { key: "rebuttal", label: "Rebuttal" },
  { key: "evidence", label: "Evidence" },
  { key: "civility", label: "Civility" },
];

export function VerdictCard({ d, mySide }: { d: Debate; mySide: Side | null }) {
  const v = d.verdict;
  if (!v) return null;
  const friend = d.practice === "friend";
  const title =
    v.winner === "draw"
      ? "Draw"
      : friend || !mySide
        ? `${SIDE_LABEL[v.winner]} wins`
        : v.winner === mySide
          ? "You won"
          : "You lost";
  const delta = mySide ? deltaFor(d, mySide) : null;
  const rating = mySide ? ratingFor(d, mySide) : null;
  return (
    <section className="profile-card rounded-3xl border border-ink-line p-6" aria-live="polite">
      <p className="text-xs font-semibold tracking-[0.14em] text-lavender uppercase">The judge&rsquo;s decision</p>
      <h2 className="mt-1 text-3xl font-bold">{title}</h2>
      {delta !== null && rating !== null && !d.practice && (
        <p className="mt-1 text-lg">
          Rating {rating + delta}{" "}
          <span className={delta > 0 ? "text-agree" : delta < 0 ? "text-disagree" : "text-muted"}>
            ({delta > 0 ? "+" : ""}
            {delta})
          </span>
        </p>
      )}
      {d.practice && <p className="mt-1 text-sm text-muted">Practice game, so no rating change.</p>}
      <p className="mt-3 text-white/90">{v.summary}</p>
      {v.scores && (
        <table className="mt-5 w-full text-sm">
          <thead>
            <tr className="text-left text-muted">
              <th className="pb-2 font-medium">Scored on</th>
              <th className="pb-2 text-right font-medium">For</th>
              <th className="pb-2 text-right font-medium">Against</th>
            </tr>
          </thead>
          <tbody>
            {CRITERIA.map(({ key, label }) => (
              <tr key={key} className="border-t border-ink-line/60">
                <td className="py-2">{label}</td>
                <td className="py-2 text-right tabular-nums text-agree">{v.scores!.for[key]}/10</td>
                <td className="py-2 text-right tabular-nums text-disagree">{v.scores!.against[key]}/10</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="mt-4 text-xs text-faint">
        The judge reads the debate without names, twice with the sides swapped, and scores how well each side argued,
        not which side is right.
      </p>
    </section>
  );
}

/** One line in "Your debates". */
export function DebateRow({ d, meId }: { d: Debate; meId?: string }) {
  const router = useRouter();
  const thought = useStatement(d.thoughtId);
  const mySide = d.practice ? d.aSide : sideOf(d, meId);
  const opp = mySide ? nameFor(d, mySide === "for" ? "against" : "for") : d.aName;
  let status: React.ReactNode = "In progress";
  if (d.status === "waiting") status = "Looking for an opponent";
  else if (d.status === "judging") status = "With the judge";
  else if (d.status === "done" && d.verdict) {
    const delta = mySide && !d.practice ? deltaFor(d, mySide) : null;
    const res = d.verdict.winner === "draw" ? "Draw" : d.verdict.winner === mySide ? "Won" : "Lost";
    status = (
      <span className={res === "Won" ? "text-agree" : res === "Lost" ? "text-disagree" : ""}>
        {d.practice === "friend" ? `${SIDE_LABEL[d.verdict.winner as Side] ?? "Draw"}${d.verdict.winner === "draw" ? "" : " won"}` : res}
        {delta !== null && ` ${delta > 0 ? "+" : ""}${delta}`}
      </span>
    );
  } else if (d.status === "active" && mySide && sideToMove(d.turns.length) === mySide) status = <span className="text-lavender">Your move</span>;
  return (
    <li>
      <Link
        href={`/debate#${encodeURIComponent(d.id)}`}
        onClick={(e) => {
          e.preventDefault();
          openDebate(router, d.id);
        }}
        className="block rounded-2xl bg-white/4 px-4 py-3 hover:bg-white/6"
      >
        <p className="flex items-center justify-between gap-3 text-sm">
          <span className="flex items-center gap-2 text-muted">
            {mySide && <SideChip side={mySide} />} vs {opp ?? "…"}
          </span>
          <span className="shrink-0 font-semibold">{status}</span>
        </p>
        <p className="mt-1 line-clamp-2">{thought?.body ?? "A thought"}</p>
      </Link>
    </li>
  );
}
