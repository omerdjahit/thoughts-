"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Bot, Gavel, Loader2, Mic, Square } from "lucide-react";
import { useDictation } from "@/lib/use-dictation";
import * as backend from "@/lib/backend";
import { checkText } from "@/lib/moderation";
import { type Debate, type Side, DEMO_DEBATE, ROUNDS, SIDE_LABEL, TURNS, TURN_MAX, TURN_MIN, nameFor, ratingFor, sideToMove } from "@/lib/debate";
import { primaryTopic, rootOf } from "@/lib/content";
import { motionFor } from "@/lib/motions";
import type { Contribution } from "@/lib/types";
import { useNotice } from "@/store/notice";
import {
  aiMove,
  findDebate,
  judgePractice,
  judgeRated,
  openDebate,
  practiceTurn,
  refreshOne,
  refreshRated,
  removePractice,
  startPractice,
  takeDebateId,
  useDebates,
} from "@/store/debates";
import { MotionSides, SideChip, VerdictCard, fmtClock, useMySide, useNow, useStatement } from "@/components/debates/DebateBits";

function useHashId() {
  const [id, setId] = useState<string | null>(null);
  useEffect(() => {
    const read = () => setId(takeDebateId());
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  return id;
}

/** A live 1v1 debate (/debate#<id>): two player bars with clocks, the rounds so far, your turn, and the verdict. */
export default function DebatePage() {
  const id = useHashId();
  const d = useDebates((s) => (id ? findDebate(s, id) : undefined));
  const [loaded, setLoaded] = useState(false);
  const rated = !!id && !id.startsWith("practice-");

  // Rated: load it and follow every move live (with a slow poll as a safety net).
  useEffect(() => {
    if (!id || !rated) return;
    let alive = true;
    void refreshOne(id).then(() => alive && setLoaded(true));
    const stop = backend.onDebateChanges(() => void refreshOne(id));
    const t = setInterval(() => void refreshOne(id), 5000);
    return () => {
      alive = false;
      stop();
      clearInterval(t);
    };
  }, [id, rated]);

  if (id === null) return null;
  if (!d)
    return (
      <div className="mx-auto max-w-2xl px-5 pt-10 text-center">
        {rated && !loaded ? (
          <Loader2 className="mx-auto animate-spin text-lavender" aria-label="Loading" />
        ) : (
          <>
            <p className="text-xl font-semibold">We couldn&rsquo;t find that debate.</p>
            <p className="mt-2 text-muted">Practice games stay on the device they were played on.</p>
            <Link href="/debates" className="mt-6 inline-block rounded-full bg-lavender-deep px-5 py-2.5 font-semibold">
              Back to debates
            </Link>
          </>
        )}
      </div>
    );
  return <Game d={d} />;
}

function Game({ d }: { d: Debate }) {
  const router = useRouter();
  const thought = useStatement(d.thoughtId);
  const mySide = useMySide(d);
  const busy = useDebates((s) => s.busy[d.id]);
  const error = useDebates((s) => s.errors[d.id]);
  const now = useNow(d.status === "active" || d.status === "waiting");
  const toMove = sideToMove(d.turns.length);
  const friend = d.practice === "friend";
  const myMove = d.status === "active" && (friend || toMove === mySide) && !busy;
  const scroller = useRef<HTMLDivElement>(null);

  // Keep the newest turn in view.
  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [d.turns.length, d.status, busy]);

  // Waiting in the lobby: say "still here" so others can match with you.
  useEffect(() => {
    if (d.practice || d.status !== "waiting" || !mySide) return;
    const ping = () => backend.pingDebate(d.id).catch(() => {});
    void ping();
    const t = setInterval(ping, 20_000);
    return () => clearInterval(t);
  }, [d.id, d.practice, d.status, mySide]);

  // Practice against the AI: if it's the AI's move (or the judge's) and nothing is under
  // way, carry on. Picks the game back up after a reload or a lost request.
  useEffect(() => {
    if (d.practice !== "ai" || busy || error) return;
    if (d.status === "active" && toMove !== d.aSide) void aiMove(d.id);
    if (d.status === "judging") void judgePractice(d.id);
  }, [d.practice, d.status, d.id, d.aSide, toMove, busy, error]);

  // Rated game finished its six turns: ask the judge (either player's device can).
  useEffect(() => {
    if (!d.practice && d.status === "judging" && mySide) void judgeRated(d.id);
  }, [d.id, d.practice, d.status, mySide]);

  // The other side's clock ran out: claim the win.
  const left = d.deadline && now ? Date.parse(d.deadline) - now : null;
  const timedOut = !d.practice && d.status === "active" && left !== null && left < -11_000;
  const claimed = useRef(false);
  useEffect(() => {
    if (!timedOut || !mySide || toMove === mySide || claimed.current) return;
    claimed.current = true;
    backend
      .claimDebateForfeit(d.id)
      .then(() => Promise.all([refreshOne(d.id), refreshRated()]))
      .catch((e) => console.warn("forfeit", e));
  }, [timedOut, mySide, toMove, d.id]);

  const cancel = async () => {
    try {
      await backend.cancelDebate(d.id);
    } catch {}
    void refreshRated();
    router.push("/debates");
  };

  const practiseInstead = async () => {
    await cancel();
    openDebate(router, startPractice(d.thoughtId, mySide ?? "for", "ai"));
  };

  if (d.status === "waiting")
    return (
      <div className="no-scrollbar pb-dock overflow-y-auto px-5 under-header pb-16 md:px-8">
        <div className="mx-auto max-w-2xl space-y-4">
          <Link href="/debates" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-white">
            <ArrowLeft size={15} aria-hidden /> Debates
          </Link>
          {thought && <p className="rounded-2xl border border-lavender/30 bg-lavender/8 px-5 py-4 text-lg font-semibold">{motionFor(d.thoughtId)?.motion ?? thought.body}</p>}
          <section className="profile-card rounded-3xl border border-ink-line p-8 text-center" aria-live="polite">
            <Loader2 className="mx-auto size-8 animate-spin text-lavender" aria-hidden />
            <h1 className="mt-4 text-2xl font-bold">Looking for an opponent…</h1>
            <p className="mt-2 text-muted">
              {d.quick ? "Either side, rated" : <>You&rsquo;ll argue <SideChip side={d.aSide} />, rated</>} {d.aRating}.
              Keep this page open: anyone online can take you on from the lobby.
            </p>
            <p className="mt-1 text-sm text-faint">Searching for {fmtWait(now - Date.parse(d.createdAt))}</p>
            <div className="mt-6 flex flex-wrap justify-center gap-2">
              <button type="button" onClick={practiseInstead} className="flex items-center gap-2 rounded-full bg-lavender-deep px-5 py-2.5 font-semibold">
                <Bot size={16} aria-hidden /> Practise vs AI instead
              </button>
              <button type="button" onClick={cancel} className="rounded-full border border-ink-line px-5 py-2.5 font-semibold hover:bg-white/5">
                Cancel
              </button>
            </div>
          </section>
        </div>
      </div>
    );

  const round = ROUNDS[Math.min(Math.floor(d.turns.length / 2), ROUNDS.length - 1)];
  const status =
    d.status === "done"
      ? "Finished"
      : d.status === "judging" || busy === "judge"
        ? "Judging"
        : busy === "ai"
          ? "AI thinking"
          : friend
            ? `${SIDE_LABEL[toMove]} to move`
            : toMove === mySide
              ? "Your move"
              : "Their move";

  // The arena: a scoreboard with both players and the clock, the statement, then the
  // exchange along a glowing spine (For on the left, Against on the right).
  return (
    <div className="flex h-full flex-col pb-[var(--dock-space)]">
      <div className="mx-auto flex min-h-0 w-full max-w-2xl flex-1 flex-col">
        <div className="px-3 pt-1">
          <Scoreboard d={d} mySide={friend ? null : mySide} now={now} status={status} />
        </div>

        <div ref={scroller} className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-3 pb-4" aria-label="The debate so far">
          <div className="relative mt-3 mb-4 px-8 text-center">
            <Link
              href="/debates"
              aria-label="Back to debates"
              className="absolute top-0 left-0 rounded-full p-1.5 text-muted hover:bg-white/5 hover:text-white"
            >
              <ArrowLeft size={17} aria-hidden />
            </Link>
            {thought && (
              <>
                <p className="text-[11px] font-bold tracking-[0.16em] text-lavender uppercase">{topicLabel(thought)}</p>
                <p className="mt-1.5 text-lg leading-snug font-semibold sm:text-xl">{motionFor(d.thoughtId)?.motion ?? thought.body}</p>
                <MotionSides thoughtId={d.thoughtId} className="mt-3 grid-cols-2" />
                {!motionFor(d.thoughtId) && (
                  <p className="mt-2 text-[13px] text-muted">
                    <span className="text-agree">For</span> agrees with this statement ·{" "}
                    <span className="text-disagree">Against</span> disagrees
                  </p>
                )}
              </>
            )}
          </div>

          <ol className="relative" aria-label="Turns">
            <span
              aria-hidden
              className="absolute top-0 bottom-0 left-1/2 w-0.5 -translate-x-1/2 bg-gradient-to-b from-lavender/0 via-lavender/50 to-lavender/0"
            />
            {d.turns.map((t, i) => (
              <li key={i} className="relative">
                {i % 2 === 0 && <RoundPill label={ROUNDS[i / 2]} />}
                <Turn side={t.side} body={t.body} who={!friend && t.side === mySide ? "You" : d.practice === "ai" ? "AI partner" : nameFor(d, t.side)} />
              </li>
            ))}
            {d.status === "active" && d.turns.length % 2 === 0 && d.turns.length < 6 && (
              <li className="relative">
                <RoundPill label={round} />
              </li>
            )}
            {busy === "ai" && (
              <li className="relative">
                <Turn side={toMove} body="" who="AI partner" typing />
              </li>
            )}
          </ol>

          {d.turns.length === 0 && d.status === "active" && !busy && (
            <p className="mt-2 text-center text-sm text-muted">For opens. Three rounds: opening, rebuttal, closing.</p>
          )}
          {(d.status === "judging" || busy === "judge") && (
            <p className="mx-auto mt-4 flex w-fit items-center gap-2 rounded-full border border-lavender/40 bg-ink-raised px-4 py-2 text-sm text-white" aria-live="polite">
              <Gavel size={15} className="text-lavender" aria-hidden /> The judge is reading the debate…
            </p>
          )}
          {error && (
            <div className="mt-4 rounded-2xl border border-disagree/40 bg-disagree/8 px-4 py-3 text-sm">
              <p>{error}</p>
              <button
                type="button"
                className="mt-2 rounded-full border border-ink-line px-4 py-1.5 font-semibold"
                onClick={() => (d.status === "judging" ? (d.practice ? judgePractice(d.id) : judgeRated(d.id)) : aiMove(d.id))}
              >
                Try again
              </button>
            </div>
          )}
          {d.status === "active" && !myMove && !busy && !error && !d.practice && (
            <p className="mt-4 text-center text-sm text-muted">
              {timedOut ? "Time's up. Settling the result…" : "Their move. It appears here the moment they send it."}
            </p>
          )}

          {d.status === "done" && (
            <div className="mt-5 space-y-3">
              <VerdictCard d={d} mySide={friend ? null : mySide} />
              <div className="flex flex-wrap gap-2">
                <Link href="/debates" className="rounded-full bg-lavender-deep px-5 py-2.5 font-semibold">
                  Play again
                </Link>
                {d.practice && (
                  <button
                    type="button"
                    onClick={() => {
                      removePractice(d.id);
                      router.push("/debates");
                    }}
                    className="rounded-full border border-ink-line px-5 py-2.5 font-semibold hover:bg-white/5"
                  >
                    Delete this practice game
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {myMove && d.id !== DEMO_DEBATE && (
          <TurnBox
            key={d.turns.length}
            d={d}
            side={toMove}
            onPost={async (body) => {
              if (d.practice) return practiceTurn(d.id, body);
              try {
                await backend.postDebateTurn(d.id, body);
                await refreshOne(d.id);
              } catch (e) {
                useNotice.getState().show(backend.explain(e));
              }
            }}
            label={friend ? `${SIDE_LABEL[toMove]} · ${round}` : round}
            hint={
              friend
                ? `Hand the device to whoever is arguing ${SIDE_LABEL[toMove].toLowerCase()}.`
                : motionFor(d.thoughtId)
                  ? `You're arguing ${SIDE_LABEL[toMove].toLowerCase()}: ${motionFor(d.thoughtId)![toMove]}`
                  : `You're arguing ${toMove === "for" ? "that this is true" : "that this is false"}.`
            }
          />
        )}
      </div>
    </div>
  );
}

function topicLabel(c: Contribution): string {
  const topic = primaryTopic(c);
  const root = topic ? rootOf(topic.id) : undefined;
  return topic && root && topic.id !== root.id ? `${root.name} · ${topic.name}` : (root?.name ?? "");
}

/** Both players either side of the clock, with six pips for the six turns. */
function Scoreboard({ d, mySide, now, status }: { d: Debate; mySide: Side | null; now: number; status: string }) {
  const left = d.status === "active" && d.deadline && now ? Date.parse(d.deadline) - now : null;
  const low = left !== null && left < 20_000;
  return (
    <section
      className="rounded-[24px] border border-ink-line bg-gradient-to-b from-[#1a1a33]/95 to-[#14142a]/95 px-3 pt-3.5 pb-3 shadow-[0_10px_40px_-20px_#7c3aed]"
      aria-label="Scoreboard"
    >
      <div className="flex items-center">
        <Player d={d} side="for" you={mySide === "for"} />
        <div className="w-[92px] shrink-0 text-center" aria-live="polite">
          <p className={`font-mono text-[22px] leading-none font-bold tabular-nums ${low ? "text-disagree" : ""}`}>
            {left !== null ? fmtClock(left) : d.status === "done" ? "—" : d.practice ? "∞" : "2:00"}
          </p>
          <p className="mt-1.5 text-[9.5px] font-bold tracking-[0.16em] text-lavender uppercase">{status}</p>
        </div>
        <Player d={d} side="against" you={mySide === "against"} right />
      </div>
      <div className="mt-3 flex justify-center gap-1.5" aria-label={`${d.turns.length} of ${TURNS} turns`}>
        {Array.from({ length: TURNS }, (_, i) => {
          const side = i % 2 === 0 ? "for" : "against";
          const done = i < d.turns.length;
          const now_ = i === d.turns.length && d.status === "active";
          return (
            <span
              key={i}
              className={`h-1 w-6 rounded-full transition-colors ${
                done ? (side === "for" ? "bg-agree" : "bg-disagree") : now_ ? (side === "for" ? "animate-pulse bg-agree/70 shadow-[0_0_10px_#6ee7b7]" : "animate-pulse bg-disagree/70 shadow-[0_0_10px_#fda4af]") : "bg-white/10"
              }`}
            />
          );
        })}
      </div>
    </section>
  );
}

function Player({ d, side, you, right = false }: { d: Debate; side: Side; you: boolean; right?: boolean }) {
  const isAi = d.practice === "ai" && side !== d.aSide;
  const name = you ? "You" : isAi ? "AI partner" : nameFor(d, side);
  const rating = ratingFor(d, side);
  const ring = side === "for" ? "border-agree text-agree bg-agree/12 shadow-[0_0_18px_-3px_#6ee7b7]" : "border-disagree text-disagree bg-disagree/12 shadow-[0_0_18px_-3px_#fda4af]";
  const initials = (you ? (d.aSide === side ? d.aName : (d.bName ?? "")) : name)
    .split(/[\s_.-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
  const meta = (
    <>
      {!d.practice && rating !== null ? `${rating} · ` : ""}
      <span className={side === "for" ? "text-agree" : "text-disagree"}>{SIDE_LABEL[side]}</span>
    </>
  );
  return (
    <div className={`flex min-w-0 flex-1 items-center gap-2.5 ${right ? "flex-row-reverse text-right" : ""}`}>
      <span className={`grid size-11 shrink-0 place-items-center rounded-full border-2 font-bold ${ring}`}>
        {isAi ? <Bot size={19} aria-hidden /> : initials || "?"}
      </span>
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold">{name}</p>
        <p className="truncate text-xs text-muted">{meta}</p>
      </div>
    </div>
  );
}

function RoundPill({ label }: { label: string }) {
  return (
    <p className="relative my-3 text-center">
      <span className="rounded-full border border-ink-line bg-ink px-3 py-1 text-[10px] font-bold tracking-[0.16em] text-faint uppercase">
        {label}
      </span>
    </p>
  );
}

/** One turn on its side of the spine, with a glowing dot on the spine. */
function Turn({ side, body, who, typing = false }: { side: Side; body: string; who: string; typing?: boolean }) {
  const left = side === "for";
  return (
    <div className={`relative mb-3 flex ${left ? "justify-start" : "justify-end"}`}>
      <span
        aria-hidden
        className={`absolute top-4 left-1/2 size-2.5 -translate-x-1/2 rounded-full ${left ? "bg-agree shadow-[0_0_10px_#6ee7b7]" : "bg-disagree shadow-[0_0_10px_#fda4af]"}`}
      />
      <div
        className={`w-[calc(50%-14px)] rounded-2xl border px-3 py-2.5 text-[14px] leading-snug whitespace-pre-wrap ${
          left ? "border-agree/40 bg-agree/[0.07]" : "border-disagree/40 bg-disagree/[0.07]"
        }`}
      >
        <p className="mb-1 text-[10px] font-bold tracking-[0.14em] uppercase">
          <span className={left ? "text-agree" : "text-disagree"}>{left ? "For" : "Against"}</span>
          <span className="text-faint"> · {who}</span>
        </p>
        {typing ? (
          <span className="flex items-center gap-1.5 text-muted" aria-label="The AI is writing">
            <Loader2 size={14} className="animate-spin" aria-hidden /> writing…
          </span>
        ) : (
          body
        )}
      </div>
    </div>
  );
}

const fmtWait = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${s % 60}s`;
};

function TurnBox({
  d,
  side,
  onPost,
  label,
  hint,
}: {
  d: Debate;
  side: Side;
  onPost: (body: string) => void | Promise<void>;
  label: string;
  hint?: string;
}) {
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const round = ROUNDS[Math.floor(d.turns.length / 2)];
  const n = text.trim().length;
  const prompts: Record<string, string> = {
    Opening: "Make your case. What's your strongest reason?",
    Rebuttal: "Answer their points directly. Where are they wrong?",
    Closing: "Sum up: why did your side argue better?",
  };
  const mic = useDictation({ text, setText, onError: (m) => useNotice.getState().show(m) });
  const send = async () => {
    if (mic.listening) mic.stop();
    const problem = checkText(text, { min: TURN_MIN, max: TURN_MAX, label: "Your turn" });
    if (problem) return useNotice.getState().show(problem);
    setSending(true);
    await onPost(text.trim());
    setSending(false);
  };
  return (
    <section
      className="rounded-t-[26px] border-t border-lavender/40 bg-ink-raised px-4 pt-3.5 pb-3 shadow-[0_-20px_50px_-25px_#a78bfa] md:mb-3 md:rounded-[26px] md:border"
      aria-label={label}
    >
      <p className="flex items-center justify-between text-sm">
        <span className="font-semibold">
          {label} · <SideChip side={side} />
        </span>
        <span className={`tabular-nums ${n > TURN_MAX ? "text-disagree" : "text-faint"}`}>
          {n}/{TURN_MAX}
        </span>
      </p>
      {hint && <p className="mt-1 text-sm text-muted">{hint}</p>}
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={mic.listening ? "Listening… speak your argument." : prompts[round]}
        rows={3}
        maxLength={TURN_MAX + 50}
        autoFocus
        style={{ outline: "none" }}
        className="mt-2 w-full resize-none rounded-xl bg-transparent px-1 py-1 text-[15px] placeholder:text-faint"
      />
      <div className="mt-2 flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          {mic.supported && (
            <button
              type="button"
              onClick={mic.toggle}
              aria-pressed={mic.listening}
              aria-label={mic.listening ? "Stop speaking" : "Speak your turn"}
              title={mic.listening ? "Stop speaking" : "Speak your turn"}
              className={`grid size-9 shrink-0 place-items-center rounded-full border transition-colors ${
                mic.listening
                  ? "animate-pulse border-disagree bg-disagree/15 text-disagree shadow-[0_0_14px_-2px_#fda4af]"
                  : "border-ink-line text-lavender hover:border-lavender/60"
              }`}
            >
              {mic.listening ? <Square size={14} fill="currentColor" /> : <Mic size={17} />}
            </button>
          )}
          <p className="text-xs text-faint">{mic.listening ? "Listening. Tap to stop." : "Argue the idea, not the person."}</p>
        </div>
        <button
          type="button"
          disabled={sending || n < TURN_MIN || n > TURN_MAX}
          onClick={send}
          className="shrink-0 rounded-full bg-lavender-deep px-5 py-2 font-semibold disabled:opacity-50"
        >
          {sending ? "Sending…" : "Send"}
        </button>
      </div>
    </section>
  );
}
