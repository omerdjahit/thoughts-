import { SEED, onTopicsChange, topicsById } from "./content";

/**
 * Following works at any level: a whole territory (Sport), or just a subtopic
 * (Football, or only Arsenal). Following a topic covers everything inside it.
 */
export type Follows = Record<string, true>;

const childrenOf = new Map<string, string[]>();
const index = () => {
  childrenOf.clear();
  for (const t of SEED.topics) if (t.parentId) childrenOf.set(t.parentId, [...(childrenOf.get(t.parentId) ?? []), t.id]);
};
index();
onTopicsChange(index); // community bubbles join the tree at runtime

export const subtopicIds = (id: string) => childrenOf.get(id) ?? [];

/** The topic and its ancestors, from the topic up to its territory. */
export function lineage(id: string): string[] {
  const out: string[] = [];
  for (let t = topicsById.get(id); t; t = t.parentId ? topicsById.get(t.parentId) : undefined) out.push(t.id);
  return out;
}

/** The followed topic that covers this one (itself or an ancestor), if any. */
export function coveredBy(follows: Follows, id: string): string | undefined {
  return lineage(id).find((x) => follows[x]);
}

/** True when the topic, or anything inside it, is followed. */
export function touches(follows: Follows, id: string): boolean {
  return !!coveredBy(follows, id) || subtopicIds(id).some((k) => touches(follows, k));
}

/** How many topics inside this one are followed (for "2 of 6" style counts). */
export function followedInside(follows: Follows, id: string): number {
  return subtopicIds(id).filter((k) => touches(follows, k)).length;
}

function dropInside(next: Follows, id: string) {
  for (const k of subtopicIds(id)) {
    delete next[k];
    dropInside(next, k);
  }
}

/**
 * Follow or unfollow one topic. Following something already covered by a followed
 * parent is a no-op; unfollowing something covered by a parent turns the parent into
 * individual follows of everything else at each level, so the rest stays followed.
 */
export function toggleTopic(follows: Follows, id: string): Follows {
  const next = { ...follows };
  const cover = coveredBy(follows, id);
  if (!cover) {
    next[id] = true;
    dropInside(next, id); // the new follow already covers them
    return next;
  }
  if (cover === id) {
    delete next[id];
    return next;
  }
  // Covered by an ancestor: keep every sibling along the way followed, drop just this branch.
  delete next[cover];
  const path = lineage(id); // [id, parent, …, cover, …]
  for (let i = path.indexOf(cover) - 1; i >= 0; i--) {
    const parent = path[i + 1];
    for (const sib of subtopicIds(parent)) if (sib !== path[i]) next[sib] = true;
  }
  return next;
}

/** Follow everything in a territory, or clear it entirely. */
export function setAll(follows: Follows, id: string, on: boolean): Follows {
  const next = { ...follows };
  dropInside(next, id);
  if (on) next[id] = true;
  else delete next[id];
  return next;
}
