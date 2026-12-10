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
import { ThoughtMeta } from "@/components/ThoughtMeta";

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
  const endRef = useRef<HTMLDivElement>(null);

  // Keep the newest turn in view.
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [d.turns.length, d.status]);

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

  return (
    <div className="no-scrollbar pb-dock h-full overflow-y-auto px-5 pt-3 pb-16 md:px-8">
      <div className="mx-auto max-w-2xl space-y-4">
        <Link href="/debates" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-white">
          <ArrowLeft size={15} aria-hidden /> Debates
        </Link>

        {thought && (
          <section className="rounded-3xl border border-ink-line bg-white/3 p-5">
            <ThoughtMeta thought={thought} />
            <p className="mt-1 text-lg leading-snug font-semibold">{thought.body}</p>
          </section>
        )}

        {d.status === "waiting" ? (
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
        ) : (
          <>
            <PlayerBar d={d} side={top} you={!friend && top === mySide} now={now} />

            <ol className="space-y-3" aria-label="The debate so far">
              {d.turns.map((t, i) => (
                <li key={i} className={`flex flex-col ${t.side === bottom ? "items-end" : "items-start"}`}>
                  {i % 2 === 0 && (
                    <p className="mb-2 w-full text-center text-[11px] font-semibold tracking-[0.14em] text-faint uppercase">
                      Round {i / 2 + 1} · {ROUNDS[i / 2]}
                    </p>
                  )}
                  <div
                    className={`max-w-[88%] rounded-2xl border px-4 py-3 ${
                      t.side === "for" ? "border-agree/30 bg-agree/6" : "border-disagree/30 bg-disagree/6"
                    }`}
                  >
                    <SideChip side={t.side} />
                    <p className="mt-1.5 whitespace-pre-wrap">{t.body}</p>
                  </div>
                </li>
              ))}
            </ol>

            {busy === "ai" && (
              <p className="flex items-center gap-2 text-muted">
                <Loader2 size={16} className="animate-spin" aria-hidden /> The AI is writing its {ROUNDS[Math.floor(d.turns.length / 2)].toLowerCase()}…
              </p>
            )}
            {(d.status === "judging" || busy === "judge") && (
              <p className="flex items-center gap-2 rounded-2xl bg-white/4 px-4 py-3 text-muted" aria-live="polite">
                <Gavel size={16} className="text-lavender" aria-hidden /> The judge is reading the debate…
              </p>
            )}
            {error && (
              <div className="rounded-2xl border border-disagree/40 bg-disagree/8 px-4 py-3 text-sm">
                <p>{error}</p>
                <button
                  type="button"
                  className="mt-2 rounded-full border border-ink-line px-4 py-1.5 font-semibold"
                  onClick={() =>
                    d.status === "judging" ? (d.practice ? judgePractice(d.id) : judgeRated(d.id)) : aiMove(d.id)
                  }
                >
                  Try again
                </button>
              </div>
            )}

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
                label={friend ? `${SIDE_LABEL[toMove]}'s turn` : "Your turn"}
                hint={friend ? `Hand the device to whoever is arguing ${SIDE_LABEL[toMove].toLowerCase()}.` : undefined}
              />
            )}
            {d.status === "active" && !myMove && !busy && !d.practice && (
              <p className="text-center text-sm text-muted">
                {timedOut ? "Time's up. Settling the result…" : "Their move. Their turn appears here the moment they send it."}
              </p>
            )}

            <div ref={endRef} />
            <PlayerBar d={d} side={bottom} you={!friend && bottom === mySide} now={now} />

            {d.status === "done" && (
              <>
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
              </>
            )}
          </>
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
  const send = async () => {
    const problem = checkText(text, { min: TURN_MIN, max: TURN_MAX, label: "Your turn" });
    if (problem) return useNotice.getState().show(problem);
    setSending(true);
    await onPost(text.trim());
    setSending(false);
  };
  return (
    <section className="rounded-3xl border border-lavender/50 bg-lavender/6 p-4" aria-label={label}>
      <p className="flex items-center justify-between text-sm">
        <span className="font-semibold">
          {label} · {round} <SideChip side={side} className="ml-1" />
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
        rows={4}
        maxLength={TURN_MAX + 50}
        autoFocus
        className="mt-3 w-full resize-none rounded-2xl border border-ink-line bg-ink/70 px-4 py-3 outline-none focus:border-lavender"
      />
      <div className="mt-2 flex items-center justify-between gap-3">
        <p className="text-xs text-faint">Argue the idea, not the person. The judge marks down insults.</p>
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
