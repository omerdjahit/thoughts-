import type { Contribution } from "./types";

/**
 * Hot zones: how lively the debate is in each topic and conversation, 0 (calm) to 1 (busiest).
 * The map uses it to make busy areas glow.
 *
 * Debate counts more than chatter: replies, pushback (disagreeing replies), long reply chains
 * and close agree/disagree splits all add heat. Activity from the last few days counts several
 * times over and fades as it ages, so a fresh argument lights up its corner of the map at once.
 * Seed content has no date, so it only counts at its plain weight.
 */
export interface HeatInput {
  contributions: Contribution[];
  votes: (c: Contribution) => { agree: number; disagree: number };
  now?: number;
}

const HOUR = 3_600_000;
/** recent activity counts up to this many times more */
const RECENT_BOOST = 5;
/** how fast that boost fades, in hours */
const RECENT_FADE = 48;

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export function computeHeat({ contributions, votes, now = Date.now() }: HeatInput): Map<string, number> {
  const byId = new Map(contributions.map((c) => [c.id, c]));
  const depthOf = (c: Contribution) => {
    let d = 0;
    for (let p = c.parentId ? byId.get(c.parentId) : undefined; p; p = p.parentId ? byId.get(p.parentId) : undefined) d++;
    return d;
  };

  const score = new Map<string, number>(); // conversation root id and topic ids
  const recent = new Map<string, number>();
  const threads = new Map<string, number>(); // conversations per topic
  const add = (m: Map<string, number>, id: string, v: number) => m.set(id, (m.get(id) ?? 0) + v);

  for (const c of contributions) {
    const age = c.createdAt ? (now - Date.parse(c.createdAt)) / HOUR : Infinity;
    const fresh = Number.isFinite(age) && age >= 0 ? Math.exp(-age / RECENT_FADE) : 0;
    const weight = 1 + RECENT_BOOST * fresh;

    let s = 0;
    if (c.parentId) {
      s += 1 + 0.35 * Math.min(depthOf(c) - 1, 4); // replies, more for long back-and-forth chains
      if (c.stance === -1) s += 0.8; // pushback is what makes it a debate
    }
    const { agree, disagree } = votes(c);
    const total = agree + disagree;
    if (total) s += 0.6 * ((2 * Math.min(agree, disagree)) / total) * Math.log1p(total); // close splits
    s *= weight;

    const root = c.rootId ?? c.id;
    add(score, root, s);
    if (fresh > 0.2) add(recent, root, fresh);
    for (const t of c.topicIds) {
      add(score, t, s);
      if (fresh > 0.2) add(recent, t, fresh);
      if (!c.parentId) add(threads, t, 1);
    }
  }

  // Compare like with like: conversations with conversations, and topics with topics at the same
  // level, by how busy they are per conversation (so big topics don't glow just for being big).
  const groups = new Map<string, { id: string; v: number }[]>();
  const levelOf = new Map<string, string>();
  for (const c of contributions) {
    if (!c.parentId) levelOf.set(c.id, "thought");
    const n = c.topicIds.length;
    c.topicIds.forEach((t, i) => levelOf.set(t, `topic${Math.min(n - 1 - i, 2)}`));
  }
  for (const [id, v] of score) {
    const level = levelOf.get(id);
    if (!level) continue;
    const per = level === "thought" ? v : v / Math.sqrt(threads.get(id) ?? 1);
    const list = groups.get(level) ?? [];
    list.push({ id, v: per });
    groups.set(level, list);
  }

  const heat = new Map<string, number>();
  for (const list of groups.values()) {
    list.sort((a, b) => a.v - b.v);
    list.forEach(({ id }, i) => {
      const pct = list.length > 1 ? i / (list.length - 1) : 0;
      // Only the busiest fifth glows at all, the very top most strongly.
      const h = Math.max(smoothstep(0.8, 1, pct), Math.min(1, (recent.get(id) ?? 0) / 3));
      if (h > 0.02) heat.set(id, h);
    });
  }
  return heat;
}
