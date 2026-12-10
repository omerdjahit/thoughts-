"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Bot, Gavel, Loader2 } from "lucide-react";
import * as backend from "@/lib/backend";
import { checkText } from "@/lib/moderation";
import { type Debate, type Side, ROUNDS, SIDE_LABEL, TURN_MAX, TURN_MIN, other, sideToMove } from "@/lib/debate";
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
import { PlayerBar, SideChip, VerdictCard, useMySide, useNow, useStatement } from "@/components/debates/DebateBits";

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
  const top: Side = friend ? "against" : mySide ? other(mySide) : "against";
  const bottom: Side = other(top);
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
      <div className="no-scrollbar pb-dock h-full overflow-y-auto px-5 pt-3 pb-16 md:px-8">
        <div className="mx-auto max-w-2xl space-y-4">
          <Link href="/debates" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-white">
            <ArrowLeft size={15} aria-hidden /> Debates
          </Link>
          {thought && <Statement text={thought.body} />}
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

  // The match screen, chess-clock style: opponent and their clock pinned at the top, you
  // and yours at the bottom, the exchange in between.
  return (
    <div className="flex h-full flex-col pb-[var(--dock-space)]">
      <div className="mx-auto flex min-h-0 w-full max-w-2xl flex-1 flex-col gap-2 px-3 pt-1 pb-2 md:px-6">
        <PlayerBar d={d} side={top} you={!friend && top === mySide} now={now} thinking={busy === "ai" && top !== d.aSide} />

        <div className="flex items-start gap-2">
          <Link href="/debates" aria-label="Back to debates" className="mt-2 shrink-0 rounded-full p-1.5 text-muted hover:bg-white/5 hover:text-white">
            <ArrowLeft size={17} aria-hidden />
          </Link>
          {thought && <Statement text={thought.body} compact />}
        </div>
        <RoundProgress turns={d.turns.length} done={d.status === "done" || d.status === "judging"} />

        <div ref={scroller} className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-1 py-2" aria-label="The debate so far">
          <ol className="flex flex-col gap-2.5">
            {d.turns.map((t, i) => (
              <li key={i} className="flex flex-col">
                {i % 2 === 0 && (
                  <p className="my-1.5 text-center text-[10.5px] font-bold tracking-[0.16em] text-faint uppercase">
                    Round {i / 2 + 1} · {ROUNDS[i / 2]}
                  </p>
                )}
                <Bubble side={t.side} mine={t.side === bottom} body={t.body} />
              </li>
            ))}
          </ol>

          {busy === "ai" && (
            <p className="mt-3 flex items-center gap-2 text-sm text-muted">
              <Loader2 size={15} className="animate-spin" aria-hidden /> The AI is writing its{" "}
              {ROUNDS[Math.floor(d.turns.length / 2)].toLowerCase()}…
            </p>
          )}
          {(d.status === "judging" || busy === "judge") && (
            <p className="mt-3 flex items-center gap-2 rounded-2xl bg-white/4 px-4 py-3 text-muted" aria-live="polite">
              <Gavel size={16} className="text-lavender" aria-hidden /> The judge is reading the debate…
            </p>
          )}
          {error && (
            <div className="mt-3 rounded-2xl border border-disagree/40 bg-disagree/8 px-4 py-3 text-sm">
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
            <p className="mt-3 text-center text-sm text-muted">
              {timedOut ? "Time's up. Settling the result…" : "Their move. It appears here the moment they send it."}
            </p>
          )}
          {d.turns.length === 0 && d.status === "active" && !busy && (
            <p className="mt-6 text-center text-sm text-muted">For opens. Three rounds: opening, rebuttal, closing.</p>
          )}

          {d.status === "done" && (
            <div className="mt-4 space-y-3">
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

        {myMove && (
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
            label={friend ? `${SIDE_LABEL[toMove]}'s ${ROUNDS[Math.floor(d.turns.length / 2)].toLowerCase()}` : `Your ${ROUNDS[Math.floor(d.turns.length / 2)].toLowerCase()}`}
            hint={friend ? `Hand the device to whoever is arguing ${SIDE_LABEL[toMove].toLowerCase()}.` : undefined}
          />
        )}

        <PlayerBar d={d} side={bottom} you={!friend && bottom === mySide} now={now} />
      </div>
    </div>
  );
}

function Statement({ text, compact = false }: { text: string; compact?: boolean }) {
  return (
    <p
      className={`min-w-0 flex-1 rounded-2xl border border-lavender/30 bg-gradient-to-br from-lavender/12 to-cyan-400/5 font-semibold leading-snug ${
        compact ? "line-clamp-3 px-3.5 py-2.5 text-[15px]" : "px-5 py-4 text-lg"
      }`}
    >
      &ldquo;{text}&rdquo;
    </p>
  );
}

/** Three rounds, each filling For then Against. */
function RoundProgress({ turns, done }: { turns: number; done: boolean }) {
  const current = done ? -1 : Math.min(Math.floor(turns / 2), ROUNDS.length - 1);
  return (
    <div className="px-2" aria-label={done ? "All rounds done" : `Round ${current + 1} of 3, ${ROUNDS[current]}`}>
      <div className="flex gap-1.5">
        {ROUNDS.map((r, i) => (
          <div key={r} className="flex h-1.5 flex-1 overflow-hidden rounded-full bg-white/8">
            <span className={`h-full w-1/2 transition-colors ${turns > i * 2 ? "bg-agree" : ""}`} />
            <span className={`h-full w-1/2 transition-colors ${turns > i * 2 + 1 ? "bg-disagree" : ""}`} />
          </div>
        ))}
      </div>
      <div className="mt-1 flex text-[10px] font-bold tracking-[0.14em] uppercase">
        {ROUNDS.map((r, i) => (
          <span key={r} className={`flex-1 ${i === 1 ? "text-center" : i === 2 ? "text-right" : ""} ${i === current ? "text-white" : "text-faint"}`}>
            {r}
          </span>
        ))}
      </div>
    </div>
  );
}

function Bubble({ side, mine, body }: { side: Side; mine: boolean; body: string }) {
  return (
    <div
      className={`max-w-[85%] rounded-[20px] border px-4 py-2.5 text-[15px] leading-snug whitespace-pre-wrap ${
        mine ? "self-end rounded-br-md" : "self-start rounded-bl-md"
      } ${
        side === "for"
          ? mine
            ? "border-agree/45 bg-gradient-to-br from-agree/20 to-ink-raised"
            : "border-agree/35 bg-ink-raised"
          : mine
            ? "border-disagree/45 bg-gradient-to-br from-disagree/20 to-ink-raised"
            : "border-disagree/35 bg-ink-raised"
      }`}
    >
      {body}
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
  const send = async () => {
    const problem = checkText(text, { min: TURN_MIN, max: TURN_MAX, label: "Your turn" });
    if (problem) return useNotice.getState().show(problem);
    setSending(true);
    await onPost(text.trim());
    setSending(false);
  };
  return (
    <section className="rounded-[22px] border border-lavender/50 bg-ink-raised p-3.5 shadow-[0_0_40px_-14px_#a78bfa]" aria-label={label}>
      <p className="flex items-center justify-between text-sm">
        <span className="font-semibold">
          {label} <SideChip side={side} className="ml-1" />
        </span>
        <span className={`tabular-nums ${n > TURN_MAX ? "text-disagree" : "text-faint"}`}>
          {n}/{TURN_MAX}
        </span>
      </p>
      {hint && <p className="mt-1 text-sm text-muted">{hint}</p>}
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={prompts[round]}
        rows={3}
        maxLength={TURN_MAX + 50}
        autoFocus
        className="mt-2 w-full resize-none rounded-xl bg-transparent px-1 py-1 text-[15px] placeholder:text-faint focus-visible:outline-none"
      />
      <div className="mt-2 flex items-center justify-between gap-3">
        <p className="text-xs text-faint">Argue the idea, not the person.</p>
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
