"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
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
import { motionFor } from "@/lib/motions";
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
        <p className="mt-1 line-clamp-2">{motionFor(d.thoughtId)?.motion ?? thought?.body ?? "A thought"}</p>
      </Link>
    </li>
  );
}

/** What each side argues, under a motion. */
export function MotionSides({ thoughtId, className = "" }: { thoughtId: string; className?: string }) {
  const m = motionFor(thoughtId);
  if (!m) return null;
  return (
    <dl className={`grid gap-2 text-left text-[13px] leading-snug sm:grid-cols-2 ${className}`}>
      <div className="rounded-xl border border-agree/25 bg-agree/[0.06] px-3 py-2">
        <dt className="text-[10px] font-bold tracking-[0.14em] text-agree uppercase">For argues</dt>
        <dd className="mt-0.5 text-white/85">{m.for}</dd>
      </div>
      <div className="rounded-xl border border-disagree/25 bg-disagree/[0.06] px-3 py-2">
        <dt className="text-[10px] font-bold tracking-[0.14em] text-disagree uppercase">Against argues</dt>
        <dd className="mt-0.5 text-white/85">{m.against}</dd>
      </div>
    </dl>
  );
}
