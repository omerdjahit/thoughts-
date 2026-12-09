import type { Contribution, Topic, TopicLink } from "@/lib/types";

export type NodeKind = "root" | "topic" | "thought" | "reply";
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
}

export function buildGraph({ mode, topics, topicLinks, contributions, followed }: BuildInput): MapGraph {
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
  const includedRoots = mode === "world" || sampler ? roots : followedRoots;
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
      (n.kind === "thought" && !!parent && (parent.deep || parent.depth >= 2));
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

  const layoutIds = [...nodes.values()].filter((n) => !n.deep).map((n) => n.id);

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

  for (const l of topicLinks) {
    if (nodes.has(l.source) && nodes.has(l.target)) edges.push({ from: l.source, to: l.target, kind: "bridge" });
  }

  return { mode, nodes, layoutIds, edges };
}

/** Direct children revealed when a topic is expanded (deeper topics and their thoughts). */
export function hiddenChildren(graph: MapGraph, topicId: string): MapNode[] {
  const n = graph.nodes.get(topicId);
  if (!n) return [];
  return n.children.map((id) => graph.nodes.get(id)!).filter((c) => c.deep && c.kind !== "reply");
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
