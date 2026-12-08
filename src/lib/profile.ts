import { rootOf, rootTopics, topicsById } from "./content";
import type { Contribution, ContributionType, VoteValue } from "./types";

/**
 * The private "thinking profile": a summary of how you engage, built only from your own
 * actions on this device or account (votes, saves, replies, thoughts). Never shared.
 */
export interface ThinkingProfile {
  /** every top-level territory, strongest first, with a 0..1 share of your attention */
  territories: { id: string; name: string; weight: number; share: number }[];
  /** the most specific subtopics you keep coming back to */
  subtopics: { id: string; name: string; rootId: string; weight: number }[];
  agree: number;
  disagree: number;
  types: Record<ContributionType, number>;
  counts: { votes: number; replies: number; thoughts: number; saves: number };
  /** total interactions counted */
  total: number;
}

const WEIGHT = { vote: 1, save: 2, reply: 3, thought: 4 } as const;

export function buildProfile(input: {
  contributions: Contribution[];
  myVotes: Record<string, VoteValue>;
  saved: Record<string, true>;
  isMine: (c: Contribution) => boolean;
}): ThinkingProfile {
  const byId = new Map(input.contributions.map((c) => [c.id, c]));
  const rootW = new Map<string, number>();
  const subW = new Map<string, number>();
  const types: Record<ContributionType, number> = { question: 0, perspective: 0, idea: 0 };
  const counts = { votes: 0, replies: 0, thoughts: 0, saves: 0 };
  let agree = 0;
  let disagree = 0;

  const touch = (c: Contribution | undefined, w: number) => {
    if (!c) return;
    const specific = c.topicIds[0];
    const root = specific ? rootOf(specific) : undefined;
    if (!root) return;
    rootW.set(root.id, (rootW.get(root.id) ?? 0) + w);
    if (specific !== root.id) subW.set(specific, (subW.get(specific) ?? 0) + w);
    const rootThought = c.rootId ? byId.get(c.rootId) : c;
    types[(rootThought ?? c).type] += 1;
  };

  for (const [id, v] of Object.entries(input.myVotes)) {
    const c = byId.get(id);
    if (!c) continue;
    counts.votes++;
    if (v === 1) agree++;
    else disagree++;
    touch(c, WEIGHT.vote);
  }
  for (const id of Object.keys(input.saved)) {
    const c = byId.get(id);
    if (!c) continue;
    counts.saves++;
    touch(c, WEIGHT.save);
  }
  for (const c of input.contributions) {
    if (!input.isMine(c)) continue;
    if (c.parentId) {
      counts.replies++;
      if (c.stance === 1) agree++;
      else if (c.stance === -1) disagree++;
      touch(c, WEIGHT.reply);
    } else {
      counts.thoughts++;
      touch(c, WEIGHT.thought);
    }
  }

  return finish(rootW, subW, { agree, disagree, types, counts });
}

function finish(
  rootW: Map<string, number>,
  subW: Map<string, number>,
  rest: Pick<ThinkingProfile, "agree" | "disagree" | "types" | "counts">,
): ThinkingProfile {
  const sum = [...rootW.values()].reduce((a, b) => a + b, 0);
  const territories = rootTopics
    .map((t) => {
      const weight = rootW.get(t.id) ?? 0;
      return { id: t.id, name: t.name, weight, share: sum ? weight / sum : 0 };
    })
    .sort((a, b) => b.weight - a.weight);
  const subtopics = [...subW.entries()]
    .map(([id, weight]) => {
      const t = topicsById.get(id);
      return t ? { id, name: t.name, rootId: rootOf(id)?.id ?? id, weight } : null;
    })
    .filter((x): x is NonNullable<typeof x> => !!x)
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 5);
  const c = rest.counts;
  return { territories, subtopics, ...rest, total: c.votes + c.saves + c.replies + c.thoughts };
}

/** A one-line read on how you engage, in plain words. */
export function describe(p: ThinkingProfile): { title: string; body: string } {
  const sides = p.agree + p.disagree;
  const top = p.territories[0];
  const touched = p.territories.filter((t) => t.weight > 0).length;
  const focus =
    top && top.share >= 0.45
      ? `You go deep on ${top.name}.`
      : touched >= 5
        ? `You roam widely, across ${touched} territories.`
        : top
          ? `${top.name} pulls you in most.`
          : "";
  if (p.total < 3) return { title: "Just getting started", body: "Agree, disagree, save or reply a few times and your profile will take shape." };
  if (sides < 3) return { title: "Quiet observer", body: `${focus} You read and save more than you take sides.` };
  const rate = p.agree / sides;
  if (rate >= 0.7) return { title: "Finds common ground", body: `${focus} You agree far more often than you push back.` };
  if (rate <= 0.35) return { title: "Healthy sceptic", body: `${focus} You push back more often than you agree.` };
  return { title: "Weighs both sides", body: `${focus} You agree and disagree in almost equal measure.` };
}

/** A believable profile shown only during the investor demo, so a fresh device has something to show. */
export function sampleProfile(): ThinkingProfile {
  const rootW = new Map<string, number>();
  const subW = new Map<string, number>();
  const pick = (ids: string[]) => ids.find((id) => topicsById.has(id));
  const plan: [string, number][] = [
    ["psychology", 24],
    ["philosophy", 15],
    ["technology", 12],
    ["sport", 9],
    ["music", 6],
    ["life", 4],
    ["food", 2],
  ];
  for (const [id, w] of plan) if (topicsById.has(id)) rootW.set(id, w);
  for (const r of [...rootW.keys()].slice(0, 4)) {
    const kids = [...topicsById.values()].filter((t) => t.parentId === r);
    const k = pick(kids.map((t) => t.id));
    if (k) subW.set(k, (rootW.get(r) ?? 0) * 0.6);
  }
  return finish(rootW, subW, {
    agree: 23,
    disagree: 14,
    types: { question: 14, perspective: 21, idea: 9 },
    counts: { votes: 37, replies: 6, thoughts: 2, saves: 5 },
  });
}
