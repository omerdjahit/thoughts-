/**
 * Elo ratings for 1v1 debates, the same maths chess uses. Everyone starts at 1200.
 * Ratings move faster for your first few debates (K = 40) and steadier after (K = 20).
 * Mirrored in supabase/debates.sql (settle_debate) for debates in the shared database.
 */
export const START_RATING = 1200;
export const PROVISIONAL_GAMES = 10;

export const kFactor = (games: number) => (games < PROVISIONAL_GAMES ? 40 : 20);

/** Chance that a player rated `a` beats one rated `b` (0..1). */
export const expected = (a: number, b: number) => 1 / (1 + 10 ** ((b - a) / 400));

/** Rating change for a player: score is 1 for a win, 0.5 for a draw, 0 for a loss. */
export function eloDelta(rating: number, opponent: number, score: 0 | 0.5 | 1, games: number): number {
  return Math.round(kFactor(games) * (score - expected(rating, opponent)));
}
