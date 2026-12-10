"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import * as backend from "@/lib/backend";
import type { DebateRating } from "@/lib/backend";
import { type Debate, type DebateTurn, type Side, TURNS, other, sideToMove } from "@/lib/debate";
import { SEED } from "@/lib/content";
import { hasMotion, motionFor } from "@/lib/motions";
import { useAccount } from "./account";
import { useContent } from "./content";

/**
 * 1v1 debates. Rated games live in the shared database (supabase/debates.sql) and
 * arrive live; practice games (against the AI, or pass-and-play on one device) are
 * kept here on the device and never change a rating, like playing a bot in chess.
 */
interface DebatesState {
  practice: Debate[];
  /** rated debates, by id: mine plus open challenges in the lobby */
  remote: Record<string, Debate>;
  rating: DebateRating | null;
  /** what we're waiting on for a debate: the AI writing its turn, or the judge */
  busy: Record<string, "ai" | "judge">;
  errors: Record<string, string>;
}

export const useDebates = create<DebatesState>()(
  persist(
    () => ({ practice: [], remote: {}, rating: null, busy: {}, errors: {} }) as DebatesState,
    {
      name: "thoughts-debates-v1",
      skipHydration: true,
      partialize: (s) => ({ practice: s.practice.slice(0, 30) }) as Partial<DebatesState>,
    },
  ),
);

const set = useDebates.setState;
const get = useDebates.getState;

const setBusy = (id: string, what: "ai" | "judge" | null) =>
  set((s) => {
    const busy = { ...s.busy };
    if (what) busy[id] = what;
    else delete busy[id];
    return { busy };
  });
const setError = (id: string, msg: string | null) =>
  set((s) => {
    const errors = { ...s.errors };
    if (msg) errors[id] = msg;
    else delete errors[id];
    return { errors };
  });

/** The motion being debated (lib/motions.ts), falling back to the thought itself. */
export function statementOf(thoughtId: string): string | undefined {
  return motionFor(thoughtId)?.motion ?? useContent.getState().contributions.find((c) => c.id === thoughtId)?.body;
}

/** Only thoughts with a written motion are offered for debate, so every debate is genuinely two-sided. */
export function debatable() {
  return SEED.contributions.filter((c) => hasMotion(c.id));
}

/** A motion for quick match and practice: from topics you follow when there are a few. */
export function randomThought(): string {
  const followed = useContent.getState().followedTopics;
  const all = debatable();
  const mine = all.filter((c) => c.topicIds.some((t) => followed[t]));
  const pool = mine.length >= 3 ? mine : all;
  return pool[Math.floor(Math.random() * pool.length)].id;
}

// ---------------------------------------------------------------- practice

const patchPractice = (id: string, fn: (d: Debate) => Debate) =>
  set((s) => ({ practice: s.practice.map((d) => (d.id === id ? fn(d) : d)) }));

async function post<T>(path: string, body: unknown): Promise<T> {
  let res: Response;
  try {
    // Never wait forever: phones can leave a request hanging when the app goes to the background.
    res = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(65_000),
    });
  } catch (e) {
    const name = (e as Error)?.name;
    throw new Error(
      name === "TimeoutError" || name === "AbortError"
        ? "The AI took too long to answer. Tap Try again."
        : "Couldn't reach the AI. Check your connection and tap Try again.",
    );
  }
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error ?? `Something went wrong (${res.status})`);
  return json as T;
}

export function startPractice(thoughtId: string, side: Side, opponent: "ai" | "friend"): string {
  const me = useAccount.getState().me;
  const id = `practice-${Date.now().toString(36)}`;
  const d: Debate = {
    id,
    thoughtId,
    status: "active",
    aId: me?.id ?? "me",
    aName: me?.displayName ?? "You",
    aSide: side,
    aRating: get().rating?.rating ?? 1200,
    bId: opponent,
    bName: opponent === "ai" ? "AI sparring partner" : "Friend",
    bRating: null,
    turns: [],
    deadline: null,
    verdict: null,
    aDelta: null,
    bDelta: null,
    createdAt: new Date().toISOString(),
    practice: opponent,
  };
  set((s) => ({ practice: [d, ...s.practice] }));
  // For opens; if that's the AI, it goes first.
  if (opponent === "ai" && side === "against") void aiMove(id);
  return id;
}

export function practiceTurn(id: string, body: string) {
  const d = get().practice.find((x) => x.id === id);
  if (!d || d.status !== "active") return;
  const turn: DebateTurn = { side: sideToMove(d.turns.length), body: body.trim(), at: new Date().toISOString() };
  const turns = [...d.turns, turn];
  patchPractice(id, (x) => ({ ...x, turns, status: turns.length >= TURNS ? "judging" : "active" }));
  if (turns.length >= TURNS) void judgePractice(id);
  else if (d.practice === "ai" && sideToMove(turns.length) === other(d.aSide)) void aiMove(id);
}

export async function aiMove(id: string) {
  const d = get().practice.find((x) => x.id === id);
  const statement = d && statementOf(d.thoughtId);
  if (!d || !statement || get().busy[id]) return;
  setBusy(id, "ai");
  setError(id, null);
  try {
    const { body } = await post<{ body: string }>("/api/spar", { statement, turns: d.turns, thoughtId: d.thoughtId });
    setBusy(id, null);
    practiceTurn(id, body);
  } catch (e) {
    setBusy(id, null);
    setError(id, (e as Error).message);
  }
}

export async function judgePractice(id: string) {
  const d = get().practice.find((x) => x.id === id);
  const statement = d && statementOf(d.thoughtId);
  if (!d || !statement || get().busy[id]) return;
  setBusy(id, "judge");
  setError(id, null);
  try {
    const { verdict } = await post<{ verdict: Debate["verdict"] }>("/api/judge", { statement, turns: d.turns });
    patchPractice(id, (x) => ({ ...x, status: "done", verdict }));
  } catch (e) {
    setError(id, (e as Error).message);
  } finally {
    setBusy(id, null);
  }
}

export const removePractice = (id: string) => set((s) => ({ practice: s.practice.filter((d) => d.id !== id) }));

// ---------------------------------------------------------------- rated (shared database)

export async function refreshRated() {
  try {
    const [list, rating] = await Promise.all([backend.loadDebates(), backend.myDebateRating()]);
    set((s) => {
      const remote: Record<string, Debate> = {};
      // keep turns we already loaded
      for (const d of list) remote[d.id] = { ...d, turns: s.remote[d.id]?.turns ?? [] };
      return { remote, rating };
    });
  } catch (e) {
    console.warn("debates", e);
  }
}

export async function refreshOne(id: string) {
  try {
    const d = await backend.loadDebate(id);
    if (d) set((s) => ({ remote: { ...s.remote, [id]: d } }));
    return d;
  } catch (e) {
    setError(id, backend.explain(e));
    return null;
  }
}

/** Ask the server's judge to decide a finished rated debate (safe to call twice). */
export async function judgeRated(id: string) {
  if (get().busy[id]) return;
  setBusy(id, "judge");
  setError(id, null);
  try {
    await post("/api/judge", { id });
    await Promise.all([refreshOne(id), refreshRated()]);
  } catch (e) {
    setError(id, (e as Error).message);
  } finally {
    setBusy(id, null);
  }
}

export const findDebate = (s: DebatesState, id: string) => s.practice.find((d) => d.id === id) ?? s.remote[id];

// Client navigation here can drop the "#id" from the address, so the id is also handed over in memory.
let pendingId: string | null = null;

/** Go to a debate's page (/debate#<id>). */
export function openDebate(router: { push: (href: string) => void }, id: string) {
  pendingId = id;
  router.push(`/debate#${encodeURIComponent(id)}`);
}

/** The debate id for /debate: from the address, or the one just opened. */
export function takeDebateId(): string {
  const fromHash = decodeURIComponent(window.location.hash.slice(1));
  const id = fromHash || pendingId || "";
  pendingId = null;
  if (id && !fromHash) history.replaceState(history.state, "", `#${encodeURIComponent(id)}`);
  return id;
}

let pendingStart: string | null = null;

/** Go to /debates with a thought ready to debate (/debates#start=<id>). */
export function openStart(router: { push: (href: string) => void }, thoughtId: string) {
  pendingStart = thoughtId;
  router.push(`/debates#start=${encodeURIComponent(thoughtId)}`);
}

export function takeStartId(): string | null {
  const m = window.location.hash.match(/start=([^&]+)/);
  const id = m ? decodeURIComponent(m[1]) : pendingStart;
  pendingStart = null;
  if (id && !m) history.replaceState(history.state, "", `#start=${encodeURIComponent(id)}`);
  return id;
}
