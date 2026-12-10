/**
 * 1v1 debates: two people argue opposite sides of a Perspective or Idea over three
 * rounds (opening, rebuttal, closing), and an AI judge decides who argued better.
 * Live: both people are online at once, with 2 minutes per turn. Shared by the client and
 * the judge route; nothing here touches the network.
 */
export type Side = "for" | "against";

export const ROUNDS = ["Opening", "Rebuttal", "Closing"] as const;
export const TURNS = ROUNDS.length * 2;
export const TURN_MIN = 20;
export const TURN_MAX = 600;
export const TURN_SECONDS = 120;
/** a challenge counts as "waiting now" if its owner pinged within this long */
export const LOBBY_FRESH_MS = 45_000;

/** The practice game the demo plays out on /debate: scripted (no AI calls) and removed when the demo ends. */
export const DEMO_DEBATE = "practice-demo";

export const other = (s: Side): Side => (s === "for" ? "against" : "for");
export const SIDE_LABEL: Record<Side, string> = { for: "For", against: "Against" };

export interface DebateTurn {
  side: Side;
  body: string;
  at: string;
}

export interface Scores {
  reasoning: number;
  rebuttal: number;
  evidence: number;
  civility: number;
}

export interface Verdict {
  winner: Side | "draw";
  /** a few sentences explaining the decision, naming sides as "For" and "Against" */
  summary: string;
  scores?: Record<Side, Scores>;
  /** the two blind readings (sides swapped) disagreed, so it's a draw */
  split?: boolean;
  /** decided because one side ran out of time */
  forfeit?: boolean;
}

export type DebateStatus = "waiting" | "active" | "judging" | "done";

export interface Debate {
  id: string;
  thoughtId: string;
  status: DebateStatus;
  /** a = whoever started it */
  aId: string;
  aName: string;
  aSide: Side;
  aRating: number;
  bId: string | null;
  bName: string | null;
  bRating: number | null;
  turns: DebateTurn[];
  /** when the side to move runs out of time (active debates only) */
  deadline: string | null;
  verdict: Verdict | null;
  aDelta: number | null;
  bDelta: number | null;
  createdAt: string;
  /** last time the person waiting in the lobby was seen (waiting debates only) */
  seenAt?: string;
  /** quick match: sides are drawn when an opponent arrives */
  quick?: boolean;
  /** a practice game kept on this device (never rated): against the AI, or pass-and-play with a friend */
  practice?: "ai" | "friend";
}

/** Whose move it is: For opens each round. */
export const sideToMove = (turns: number): Side => (turns % 2 === 0 ? "for" : "against");
export const roundOf = (turn: number) => ROUNDS[Math.min(Math.floor(turn / 2), ROUNDS.length - 1)];

export const sideOf = (d: Debate, userId: string | undefined): Side | null =>
  !userId ? null : d.aId === userId ? d.aSide : d.bId === userId ? other(d.aSide) : null;

export const nameFor = (d: Debate, side: Side) => (d.aSide === side ? d.aName : (d.bName ?? "Waiting…"));
export const ratingFor = (d: Debate, side: Side) => (d.aSide === side ? d.aRating : d.bRating);
export const deltaFor = (d: Debate, side: Side) => (d.aSide === side ? d.aDelta : d.bDelta);
