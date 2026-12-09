import type { Contribution, Topic, TopicLink } from "@/lib/types";

export type NodeKind = "root" | "topic" | "thought" | "reply" | "more";

/** How many branches a level shows before the rest fold into a "+N more" bubble. */
export const LEVEL_LIMIT = 6;
export type MapMode = "world" | "yours";

export interface MapNode {
  id: string;
  kind: NodeKind;
  /** text shown in the bubble */
  label: string;
  /** structural parent on the map (topic for thoughts, thought/reply for replies) */
  parentId: string | null;
  /** id of the top-level territory, used for colour */
  rootTopicId: string;
  /** topic depth: root 0, subtopic 1, deeper 2+ (thoughts/replies use their topic's depth + 1) */
  depth: number;
  contribution?: Contribution;
  children: string[];
  /**
   * Hidden until its parent topic is expanded: topics two or more levels down, and
   * thoughts that live in them. Keeps the map uncluttered while allowing unlimited depth.
   */
  deep: boolean;
  /** Beyond the busiest few at its level: waits behind the parent's "+N more" bubble. */
  extra?: boolean;
  /** favourited: always shown at its level, marked with a star */
  fav?: boolean;
}

export interface MapEdge {
  from: string;
  to: string;
  kind: "tree" | "bridge";
}

export interface MapGraph {
  mode: MapMode;
  nodes: Map<string, MapNode>;
  /** laid-out nodes: always-visible topics and thoughts (deep topics and replies bloom on demand) */
  layoutIds: string[];
  edges: MapEdge[];
}

interface BuildInput {
  mode: MapMode;
  topics: Topic[];
  topicLinks: TopicLink[];
  contributions: Contribution[];
  followed: Record<string, true>;
  /** bubbles the person hid (with everything inside them) */
  hidden?: Record<string, true>;
  /** bubbles the person favourited */
  favourites?: Record<string, true>;
}

export function buildGraph({
  mode,
  topics,
  topicLinks,
  contributions,
  followed,
  hidden = {},
  favourites = {},
}: BuildInput): MapGraph {
  const nodes = new Map<string, MapNode>();
  const edges: MapEdge[] = [];
  const topicById = new Map(topics.map((t) => [t.id, t]));
  const rootOf = (id: string): Topic => {
    let t = topicById.get(id)!;
    while (t.parentId) t = topicById.get(t.parentId)!;
    return t;
  };
  const depthOf = (id: string) => {
    let d = 0;
    for (let t = topicById.get(id); t?.parentId; t = topicById.get(t.parentId)) d++;
    return d;
  };

  const roots = topics.filter((t) => !t.parentId);
  const kidsOf = new Map<string, string[]>();
  for (const t of topics) if (t.parentId) kidsOf.set(t.parentId, [...(kidsOf.get(t.parentId) ?? []), t.id]);
  // A followed topic covers everything inside it. Its ancestors are shown as the path to it.
  const covered = (id: string): boolean => {
    for (let t = topicById.get(id); t; t = t.parentId ? topicById.get(t.parentId) : undefined) if (followed[t.id]) return true;
    return false;
  };
  const leadsToFollow = (id: string): boolean => !!followed[id] || (kidsOf.get(id) ?? []).some(leadsToFollow);
  const followedRoots = roots.filter((r) => leadsToFollow(r.id));
  const personal = mode === "yours" && followedRoots.length > 0;
  // Your Map with no follows: a diverse starter map, a couple of branches from every territory.
  const sampler = mode === "yours" && !personal;
  const includedRoots = (mode === "world" || sampler ? roots : followedRoots).filter((r) => !hidden[r.id]);
  const rootSet = new Set(includedRoots.map((r) => r.id));

  const rootThoughts = contributions.filter((c) => !c.parentId);
  const thoughtsByTopic = new Map<string, Contribution[]>();
  for (const c of rootThoughts) {
    const list = thoughtsByTopic.get(c.topicIds[0]) ?? [];
    list.push(c);
    thoughtsByTopic.set(c.topicIds[0], list);
  }
  const hasContent = (topicId: string): boolean =>
    (thoughtsByTopic.get(topicId)?.length ?? 0) > 0 ||
    topics.some((t) => t.parentId === topicId && hasContent(t.id));

  const add = (n: Omit<MapNode, "children" | "deep">) => {
    const parent = n.parentId ? nodes.get(n.parentId) : undefined;
    const deep =
      n.kind === "reply" ||
      (n.kind === "topic" && n.depth >= 2) ||
      (n.kind === "thought" && !!parent && (parent.deep || parent.depth >= 1));
    const node: MapNode = { ...n, children: [], deep };
    nodes.set(n.id, node);
    if (n.parentId) {
      nodes.get(n.parentId)?.children.push(n.id);
      edges.push({ from: n.parentId, to: n.id, kind: "tree" });
    }
    return node;
  };

  for (const root of includedRoots) {
    add({ id: root.id, kind: "root", label: root.name, parentId: null, rootTopicId: root.id, depth: 0 });
  }

  // Subtopics, breadth-first so parents exist before children.
  let frontier = includedRoots.map((r) => r.id);
  while (frontier.length) {
    const next: string[] = [];
    for (const pid of frontier) {
      let subs = topics.filter(
        (t) =>
          t.parentId === pid &&
          !hidden[t.id] &&
          (mode === "world" || hasContent(t.id)) &&
          (!personal || covered(t.id) || leadsToFollow(t.id)),
      );
      if (sampler && pid === rootOf(pid).id) subs = subs.slice(0, 2);
      for (const s of subs) {
        add({ id: s.id, kind: "topic", label: s.name, parentId: pid, rootTopicId: rootOf(s.id).id, depth: depthOf(s.id) });
        next.push(s.id);
      }
    }
    frontier = next;
  }

  // Thoughts attach to their most specific topic that is on this map.
  for (const c of rootThoughts) {
    if (hidden[c.id] || c.topicIds.some((id) => hidden[id])) continue;
    const topicId = c.topicIds.find((id) => nodes.has(id));
    if (!topicId || !rootSet.has(rootOf(topicId).id)) continue;
    // On Your Map, a topic that is only the path to a followed subtopic doesn't bring its own thoughts.
    if (personal && !covered(topicId)) continue;
    if (sampler && (nodes.get(topicId)!.children.filter((id) => nodes.get(id)?.kind === "thought").length ?? 0) >= 1)
      continue;
    add({
      id: c.id,
      kind: "thought",
      label: c.deleted ? "Deleted" : c.body,
      parentId: topicId,
      rootTopicId: rootOf(topicId).id,
      depth: nodes.get(topicId)!.depth + 1,
      contribution: c,
    });
  }

  // Replies: present in the graph, laid out only when their conversation is opened.
  const replies = contributions.filter((c) => c.parentId);
  let pending = replies.filter((r) => nodes.has(r.parentId!));
  while (pending.length) {
    for (const r of pending) {
      const parent = nodes.get(r.parentId!)!;
      add({
        id: r.id,
        kind: "reply",
        label: r.deleted ? "Deleted" : r.body,
        parentId: parent.id,
        rootTopicId: parent.rootTopicId,
        depth: parent.depth + 1,
        contribution: r,
      });
    }
    pending = replies.filter((r) => !nodes.has(r.id) && nodes.has(r.parentId!));
  }

  for (const id of Object.keys(favourites)) {
    const n = nodes.get(id);
    if (n) n.fav = true;
  }
  simplify(nodes, edges);
  // World Map overview is just the territories, packed close together: every branch
  // (subtopics, thoughts, "+N more") waits until you tap its topic.
  if (mode === "world") for (const n of nodes.values()) if (n.kind !== "root") n.deep = true;
  const layoutIds = [...nodes.values()].filter((n) => !n.deep).map((n) => n.id);

  for (const l of topicLinks) {
    if (mode === "world") break; // no connecting lines on the overview
    if (nodes.has(l.source) && nodes.has(l.target) && !nodes.get(l.source)!.deep && !nodes.get(l.target)!.deep)
      edges.push({ from: l.source, to: l.target, kind: "bridge" });
  }

  return { mode, nodes, layoutIds, edges };
}

/**
 * Keep every level calm: each topic shows its busiest few branches (subtopics first, then its
 * liveliest thoughts) and folds the rest behind one "+N more" bubble.
 */
function simplify(nodes: Map<string, MapNode>, edges: MapEdge[]) {
  // Activity: replies in a thought's conversation; for a topic, everything inside it.
  const activity = new Map<string, number>();
  const act = (id: string): number => {
    if (activity.has(id)) return activity.get(id)!;
    const n = nodes.get(id)!;
    const v = (n.kind === "reply" || n.kind === "thought" ? 1 : 0) + n.children.reduce((s, c) => s + act(c), 0);
    activity.set(id, v);
    return v;
  };
  const markDeep = (id: string) => {
    const n = nodes.get(id)!;
    n.deep = true;
    n.children.forEach(markDeep);
  };
  for (const n of [...nodes.values()]) {
    if (n.kind !== "root" && n.kind !== "topic") continue;
    const kids = n.children.map((id) => nodes.get(id)!).filter((c) => c.kind === "topic" || c.kind === "thought");
    if (kids.length <= LEVEL_LIMIT + 1) continue; // folding away a single bubble helps nobody
    // Favourites first, then the busiest.
    const rank = (list: MapNode[]) =>
      [...list].sort((a, b) => Number(!!b.fav) - Number(!!a.fav) || act(b.id) - act(a.id) || (a.id < b.id ? -1 : 1));
    const topics = rank(kids.filter((c) => c.kind === "topic"));
    const thoughts = rank(kids.filter((c) => c.kind === "thought"));
    // Mostly subtopics (they lead somewhere), plus the liveliest couple of thoughts.
    const keepThoughts = Math.min(thoughts.length, Math.max(2, LEVEL_LIMIT - topics.length));
    const keep = new Set(
      [...topics.slice(0, LEVEL_LIMIT - keepThoughts), ...thoughts.slice(0, keepThoughts), ...kids.filter((k) => k.fav)].map(
        (k) => k.id,
      ),
    );
    const extras = kids.filter((k) => !keep.has(k.id));
    for (const k of extras) {
      k.extra = true;
      markDeep(k.id);
    }
    const more: MapNode = {
      id: `${n.id}::more`,
      kind: "more",
      label: `+${extras.length} more`,
      parentId: n.id,
      rootTopicId: n.rootTopicId,
      depth: n.depth + 1,
      children: [],
      deep: n.deep || (n.kind === "topic" && n.depth >= 1),
    };
    nodes.set(more.id, more);
    n.children.push(more.id);
    edges.push({ from: n.id, to: more.id, kind: "tree" });
  }
  // A subtopic's own branches open when you tap it.
  for (const n of nodes.values()) {
    if (n.parentId && nodes.get(n.parentId)!.deep && !n.deep) markDeep(n.id);
  }
}

/** Direct children revealed when a topic is expanded (deeper topics, their thoughts and a "+N more"). */
export function hiddenChildren(graph: MapGraph, topicId: string): MapNode[] {
  const n = graph.nodes.get(topicId);
  if (!n) return [];
  return n.children.map((id) => graph.nodes.get(id)!).filter((c) => c.deep && c.kind !== "reply" && !c.extra);
}

/** The branches folded behind a topic's "+N more" bubble. */
export function extraChildren(graph: MapGraph, topicId: string): MapNode[] {
  const n = graph.nodes.get(topicId);
  if (!n) return [];
  return n.children.map((id) => graph.nodes.get(id)!).filter((c) => c.extra);
}

/** Topic ancestors from the top territory down to (not including) the node. */
export function ancestors(graph: MapGraph, id: string): string[] {
  const out: string[] = [];
  let n = graph.nodes.get(id);
  while (n?.parentId) {
    out.unshift(n.parentId);
    n = graph.nodes.get(n.parentId);
  }
  return out;
}

/** Root thought id of a thought or reply. */
export function conversationRoot(graph: MapGraph, id: string): string {
  let n = graph.nodes.get(id);
  while (n && n.kind === "reply" && n.parentId) n = graph.nodes.get(n.parentId);
  return n?.id ?? id;
}
