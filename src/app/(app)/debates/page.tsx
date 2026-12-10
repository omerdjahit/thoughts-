"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Bot, Swords, Users, Zap } from "lucide-react";
import { backendEnabled } from "@/lib/supabase";
import * as backend from "@/lib/backend";
import { type Side, LOBBY_FRESH_MS } from "@/lib/debate";
import { PROVISIONAL_GAMES } from "@/lib/elo";
import { hasProfile, requireAccount, useAccount } from "@/store/account";
import { useNotice } from "@/store/notice";
import { openDebate, randomThought, takeStartId, refreshRated, startPractice, useDebates } from "@/store/debates";
import { DebateRow, SideChip, useNow, useStatement } from "@/components/debates/DebateBits";
import { motionFor } from "@/lib/motions";

/** The thought to start a debate on, from the address: /debates#start=<id>. */
function useStartId() {
  const [id, setId] = useState<string | null>(null);
  useEffect(() => {
    const read = () => setId(takeStartId());
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  return id;
}

/**
 * /debates: 1v1 debates, like a game of chess about an idea. Quick match finds someone
 * near your rating who's online now; an AI judge decides who argued better; your
 * rating moves with every rated game. Practice games (AI or a friend on this device)
 * are unrated.
 */
export default function DebatesPage() {
  const router = useRouter();
  const startId = useStartId();
  const me = useAccount((s) => s.me);
  const status = useAccount((s) => s.status);
  const rating = useDebates((s) => s.rating);
  const remote = useDebates((s) => s.remote);
  const practice = useDebates((s) => s.practice);
  const now = useNow();
  const [joining, setJoining] = useState(false);
  const rated = backendEnabled;
  const signedIn = status === "signed-in";

  useEffect(() => {
    if (!rated || !signedIn) return;
    void refreshRated();
    const stop = backend.onDebateChanges(() => void refreshRated());
    const t = setInterval(() => void refreshRated(), 15_000);
    return () => {
      stop();
      clearInterval(t);
    };
  }, [rated, signedIn]);

  const all = Object.values(remote);
  const lobby = all.filter(
    (d) => d.status === "waiting" && d.aId !== me?.id && now - Date.parse(d.seenAt ?? "") < LOBBY_FRESH_MS,
  );
  const mine = [...all.filter((d) => d.aId === me?.id || d.bId === me?.id), ...practice].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  );

  const findOpponent = async (thoughtId: string, side: Side | "any") => {
    if (!rated) return useNotice.getState().show("Rated games start once accounts are switched on. Try practice for now.");
    if (!requireAccount("to play rated debates")) return;
    setJoining(true);
    try {
      const id = await backend.joinDebate(thoughtId, side);
      openDebate(router, id);
    } catch (e) {
      useNotice.getState().show(backend.explain(e));
    } finally {
      setJoining(false);
    }
  };

  const accept = async (id: string) => {
    if (!requireAccount("to play rated debates")) return;
    try {
      await backend.acceptDebate(id);
      openDebate(router, id);
    } catch (e) {
      useNotice.getState().show(backend.explain(e));
      void refreshRated();
    }
  };

  const practise = (thoughtId: string, side: Side | "any", opponent: "ai" | "friend") => {
    const s: Side = side === "any" ? (Math.random() < 0.5 ? "for" : "against") : side;
    openDebate(router, startPractice(thoughtId, s, opponent));
  };

  return (
    <div className="no-scrollbar pb-dock overflow-y-auto px-5 under-header pb-16 md:px-8">
      <div className="mx-auto max-w-2xl space-y-8">
        {startId && (
          <StartCard
            thoughtId={startId}
            busy={joining}
            onFind={(side) => findOpponent(startId, side)}
            onPractice={(side, opp) => practise(startId, side, opp)}
          />
        )}

        <section className="profile-card relative overflow-hidden rounded-3xl border border-ink-line p-6 sm:p-8">
          <p className="flex items-center gap-2 text-xs font-semibold tracking-[0.14em] text-lavender uppercase">
            <Swords size={14} aria-hidden /> 1v1 debates
          </p>
          <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="text-3xl leading-tight font-bold">Argue it out.</h1>
              <p className="mt-2 max-w-md text-muted">
                Two people, opposite sides, three rounds, 2 minutes a turn. An AI judge decides who argued better, and
                your rating moves with every game.
              </p>
            </div>
            <div className="sm:text-right" aria-label="Your debate rating">
              <p className="text-4xl font-bold tabular-nums">{rating?.rating ?? 1200}</p>
              <p className="text-sm text-muted">
                {rating && rating.games > 0
                  ? `${rating.wins}W · ${rating.losses}L · ${rating.draws}D${rating.games < PROVISIONAL_GAMES ? " · provisional" : ""}`
                  : "your rating"}
              </p>
            </div>
          </div>
          <div className="mt-6 grid gap-2 sm:grid-cols-3">
            <button
              type="button"
              disabled={joining}
              onClick={() => findOpponent(randomThought(), "any")}
              className="flex items-center justify-center gap-2 rounded-2xl bg-lavender-deep px-4 py-3.5 font-semibold shadow-[0_0_30px_-8px_#a78bfa] disabled:opacity-60"
            >
              <Zap size={17} aria-hidden /> {joining ? "Finding…" : "Quick match"}
            </button>
            <button
              type="button"
              onClick={() => practise(randomThought(), "any", "ai")}
              className="flex items-center justify-center gap-2 rounded-2xl border border-ink-line px-4 py-3.5 font-semibold hover:bg-white/5"
            >
              <Bot size={17} aria-hidden /> Practice vs AI
            </button>
            <button
              type="button"
              onClick={() => practise(randomThought(), "any", "friend")}
              className="flex items-center justify-center gap-2 rounded-2xl border border-ink-line px-4 py-3.5 font-semibold hover:bg-white/5"
            >
              <Users size={17} aria-hidden /> Pass and play
            </button>
          </div>
          <p className="mt-3 text-xs text-faint">
            {!rated
              ? "Rated games start once accounts are switched on. Practice games work now and never change your rating."
              : !hasProfile()
                ? "Quick match needs an account. Practice games never change your rating."
                : "Quick match picks a thought you follow and finds someone close to your rating. Want a particular thought? Use ⋯ on it and choose Debate this."}
          </p>
        </section>

        {rated && (
          <section aria-labelledby="lobby-title">
            <h2 id="lobby-title" className="flex items-center gap-2 text-lg font-bold">
              Waiting now
              {lobby.length > 0 && <span className="size-2 rounded-full bg-agree shadow-[0_0_8px_#6ee7b7]" aria-hidden />}
            </h2>
            {lobby.length === 0 ? (
              <p className="mt-2 text-muted">
                Nobody is waiting right now. Start a quick match and others will see you here, or practise against the AI
                while you wait.
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {lobby.map((d) => (
                  <LobbyRow key={d.id} thoughtId={d.thoughtId} rating={d.aRating} side={d.quick ? null : d.aSide} onAccept={() => accept(d.id)} />
                ))}
              </ul>
            )}
          </section>
        )}

        <section aria-labelledby="mine-title">
          <h2 id="mine-title" className="text-lg font-bold">
            Your debates
          </h2>
          {mine.length === 0 ? (
            <p className="mt-2 text-muted">No debates yet. Your games and results will show here.</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {mine.slice(0, 30).map((d) => (
                <DebateRow key={d.id} d={d} meId={me?.id} />
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

function LobbyRow({ thoughtId, rating, side, onAccept }: { thoughtId: string; rating: number; side: Side | null; onAccept: () => void }) {
  const thought = useStatement(thoughtId);
  return (
    <li className="flex items-center gap-3 rounded-2xl bg-white/4 px-4 py-3">
      <div className="min-w-0 flex-1">
        <p className="text-sm text-muted">
          Rated {rating} · {side ? <>arguing <SideChip side={side} /></> : "either side"}
        </p>
        <p className="mt-1 line-clamp-2">{motionFor(thoughtId)?.motion ?? thought?.body ?? "A thought"}</p>
      </div>
      <button type="button" onClick={onAccept} className="shrink-0 rounded-full bg-lavender-deep px-4 py-2 text-sm font-semibold">
        Play
      </button>
    </li>
  );
}

function StartCard({
  thoughtId,
  busy,
  onFind,
  onPractice,
}: {
  thoughtId: string;
  busy: boolean;
  onFind: (side: Side | "any") => void;
  onPractice: (side: Side | "any", opp: "ai" | "friend") => void;
}) {
  const thought = useStatement(thoughtId);
  const motion = motionFor(thoughtId);
  const [side, setSide] = useState<Side | "any">("any");
  if (!thought) return null;
  if (!motion)
    return (
      <section className="rounded-3xl border border-ink-line bg-white/3 p-6">
        <p className="font-semibold">This thought isn&rsquo;t set up for debates.</p>
        <p className="mt-1 text-muted">
          Debates need a clear claim with two real sides. Try Quick match or Practice below for one that is.
        </p>
      </section>
    );
  const option = (s: Side | "any", title: string, line?: string) => (
    <button
      key={s}
      type="button"
      role="radio"
      aria-checked={side === s}
      onClick={() => setSide(s)}
      className={`rounded-2xl border px-4 py-3 text-left transition-colors ${
        side === s
          ? s === "for"
            ? "border-agree bg-agree/12"
            : s === "against"
              ? "border-disagree bg-disagree/12"
              : "border-lavender bg-lavender/15"
          : "border-ink-line hover:bg-white/4"
      } ${s === "any" ? "sm:col-span-2" : ""}`}
    >
      <span className={`text-sm font-semibold ${s === "for" ? "text-agree" : s === "against" ? "text-disagree" : ""}`}>{title}</span>
      {line && <span className="mt-0.5 block text-[13px] leading-snug text-white/80">{line}</span>}
    </button>
  );
  return (
    <section className="rounded-3xl border border-lavender/40 bg-lavender/6 p-6" aria-labelledby="start-title">
      <h2 id="start-title" className="text-xs font-semibold tracking-[0.14em] text-lavender uppercase">
        Debate this motion
      </h2>
      <p className="mt-2 text-xl leading-snug font-semibold">{motion.motion}</p>
      <p className="mt-1 text-xs text-faint">From the thought: &ldquo;{thought.body}&rdquo;</p>
      <div className="mt-4 grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Your side">
        {option("for", "Argue for", motion.for)}
        {option("against", "Argue against", motion.against)}
        {option("any", "Either side")}
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" disabled={busy} onClick={() => onFind(side)} className="rounded-full bg-lavender-deep px-5 py-2.5 font-semibold disabled:opacity-60">
          {busy ? "Finding…" : "Find an opponent"}
        </button>
        <button type="button" onClick={() => onPractice(side, "ai")} className="rounded-full border border-ink-line px-5 py-2.5 font-semibold hover:bg-white/5">
          Practice vs AI
        </button>
        <button type="button" onClick={() => onPractice(side, "friend")} className="rounded-full border border-ink-line px-5 py-2.5 font-semibold hover:bg-white/5">
          Pass and play
        </button>
      </div>
    </section>
  );
}
