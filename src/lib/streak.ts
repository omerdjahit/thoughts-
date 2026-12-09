import { isDailyId } from "./daily";
import type { Contribution } from "./types";

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

/**
 * Days in a row you answered the daily question, counted back from today. If you haven't
 * answered yet today the streak is still alive (counted from yesterday), it just isn't extended.
 */
export function dailyStreak(contributions: Contribution[], isMine: (c: Contribution) => boolean, now = new Date()): number {
  const days = new Set<string>();
  for (const c of contributions) {
    if (c.parentId && isDailyId(c.parentId) && c.createdAt && isMine(c)) days.add(dayKey(new Date(c.createdAt)));
  }
  const d = new Date(now);
  if (!days.has(dayKey(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (days.has(dayKey(d))) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}
