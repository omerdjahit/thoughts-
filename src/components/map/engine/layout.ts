import type { MapGraph } from "./graph";
import { hash, rng } from "./rng";

export interface Point {
  x: number;
  y: number;
}

/** Gap between a parent bubble and its children, by kind. */
const GAP = { root: 110, topic: 80, thought: 60 } as const;

/**
 * Deterministic organic layout:
 * 1. territories on a jittered golden-angle spiral,
 * 2. each subtree fanned outward from its parent in an angular sector sized by its weight,
 * 3. a collision pass so bubbles never overlap.
 * The same graph always produces the same positions.
 */
export function layoutGraph(graph: MapGraph, radius: Map<string, number>, aspect = 1.5): Map<string, Point> {
  const pos = new Map<string, Point>();
  const ids = graph.layoutIds;
  const nodes = graph.nodes;
  const r = (id: string) => radius.get(id) ?? 60;

  // Subtree weights so busy branches get more room.
  const weight = new Map<string, number>();
  const w = (id: string): number => {
    if (weight.has(id)) return weight.get(id)!;
    const n = nodes.get(id)!;
    const kids = n.children.filter((c) => !nodes.get(c)!.deep);
    const v = 1 + kids.reduce((s, c) => s + w(c), 0);
    weight.set(id, v);
    return v;
  };

  const roots = ids.filter((id) => nodes.get(id)!.kind === "root");
  // World Map lays out only the territories (branches open on tap), so they can sit close
  // together, shaped to the screen: taller on a phone, wider on a laptop.
  const rootsOnly = roots.length === ids.length;
  const meanR = roots.reduce((sum, id) => sum + r(id), 0) / Math.max(1, roots.length);
  const spacing = rootsOnly ? meanR * 1.35 : graph.mode === "world" ? 1500 : 1300;
  const stretch = rootsOnly ? Math.sqrt(Math.min(2, Math.max(0.5, aspect))) : 1;
  roots.forEach((id, i) => {
    const rand = rng(hash(id));
    // Golden-angle spiral gives an even, organic spread with no grid feel.
    const a = i * 2.39996 + (rand() - 0.5) * 0.4;
    const d = i === 0 ? 0 : Math.sqrt(i) * spacing * (0.92 + rand() * 0.16);
    pos.set(id, rootsOnly ? { x: Math.cos(a) * d * stretch, y: (Math.sin(a) * d) / stretch } : { x: Math.cos(a) * d, y: Math.sin(a) * d * 0.82 });
  });

  const place = (id: string, centerAngle: number, span: number) => {
    const n = nodes.get(id)!;
    const p = pos.get(id)!;
    const kids = n.children.filter((c) => !nodes.get(c)!.deep);
    if (!kids.length) return;
    const total = kids.reduce((s, c) => s + w(c), 0);
    // Spread kids from the start of the sector; a single child sits on the centre line.
    let cursor = centerAngle - span / 2;
    const rand = rng(hash(id) ^ 0x9e3779b9);
    for (const k of kids) {
      const share = (w(k) / total) * span;
      const a = cursor + share / 2 + (rand() - 0.5) * Math.min(0.25, share * 0.3);
      cursor += share;
      const kind = n.kind === "root" ? "root" : n.kind === "topic" ? "topic" : "thought";
      // Thought kids alternate distance a little so text bubbles interlock instead of forming a ring.
      const stagger = nodes.get(k)!.kind === "thought" ? (rand() < 0.5 ? 0 : r(k) * 0.55) : rand() * 30;
      const d = r(id) + r(k) + GAP[kind] + stagger;
      pos.set(k, { x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d });
      // Children of a non-root fan outward in a narrower sector.
      const childSpan = Math.min(Math.max(share, 1.1), 2.3);
      place(k, a, childSpan);
    }
  };
  for (const id of roots) place(id, rng(hash(id))() * Math.PI * 2, Math.PI * 2);

  relax(ids, pos, r, graph, rootsOnly ? 36 : 70);
  return pos;
}

/** Push overlapping bubbles apart while gently keeping tree edges short. */
function relax(ids: string[], pos: Map<string, Point>, r: (id: string) => number, graph: MapGraph, PAD: number) {
  const pts = ids.map((id) => pos.get(id)!);
  const rad = ids.map(r);
  const mass = ids.map((id) => {
    const k = graph.nodes.get(id)!.kind;
    return k === "root" ? 6 : k === "topic" ? 2 : 1;
  });
  const index = new Map(ids.map((id, i) => [id, i]));
  const treeEdges = graph.edges
    .filter((e) => e.kind === "tree" && index.has(e.from) && index.has(e.to))
    .map((e) => [index.get(e.from)!, index.get(e.to)!] as const);
  const rest = treeEdges.map(([a, b]) => Math.hypot(pts[a].x - pts[b].x, pts[a].y - pts[b].y));

  for (let iter = 0; iter < 260; iter++) {
    let moved = 0;
    for (let i = 0; i < pts.length; i++) {
      for (let j = i + 1; j < pts.length; j++) {
        const dx = pts[j].x - pts[i].x;
        const dy = pts[j].y - pts[i].y;
        const min = rad[i] + rad[j] + PAD;
        const d2 = dx * dx + dy * dy;
        if (d2 >= min * min) continue;
        const d = Math.sqrt(d2) || 0.01;
        const push = (min - d) / 2;
        const ux = dx / d;
        const uy = dy / d;
        const mi = mass[j] / (mass[i] + mass[j]);
        const mj = mass[i] / (mass[i] + mass[j]);
        pts[i].x -= ux * push * mi * 2;
        pts[i].y -= uy * push * mi * 2;
        pts[j].x += ux * push * mj * 2;
        pts[j].y += uy * push * mj * 2;
        moved++;
      }
    }
    // Springs pull stretched edges back toward their original length.
    treeEdges.forEach(([a, b], k) => {
      const dx = pts[b].x - pts[a].x;
      const dy = pts[b].y - pts[a].y;
      const d = Math.hypot(dx, dy) || 0.01;
      if (d <= rest[k] * 1.15) return;
      const pull = (d - rest[k] * 1.15) * 0.08;
      const ma = mass[b] / (mass[a] + mass[b]);
      pts[a].x += (dx / d) * pull * ma;
      pts[a].y += (dy / d) * pull * ma;
      pts[b].x -= (dx / d) * pull * (1 - ma);
      pts[b].y -= (dy / d) * pull * (1 - ma);
    });
    if (!moved && iter > 20) break;
  }
}

/** Where a conversation's replies bloom: an arc pointing away from the thought's topic. */
export function bloomPositions(
  graph: MapGraph,
  rootId: string,
  origin: Point,
  awayFrom: Point,
  radius: Map<string, number>,
): Map<string, Point> {
  const out = new Map<string, Point>();
  const r = (id: string) => radius.get(id) ?? 60;
  const baseAngle = Math.atan2(origin.y - awayFrom.y, origin.x - awayFrom.x);

  const fan = (id: string, at: Point, angle: number, span: number) => {
    const kids = graph.nodes.get(id)!.children.filter((c) => graph.nodes.get(c)!.kind === "reply");
    if (!kids.length) return;
    const step = kids.length > 1 ? span / (kids.length - 1) : 0;
    kids.forEach((k, i) => {
      const a = kids.length > 1 ? angle - span / 2 + step * i : angle;
      const d = r(id) + r(k) + 50;
      const p = { x: at.x + Math.cos(a) * d, y: at.y + Math.sin(a) * d };
      out.set(k, p);
      fan(k, p, a, Math.min(span * 0.8, 1.2));
    });
  };
  const n = graph.nodes.get(rootId)!.children.length;
  fan(rootId, origin, baseAngle, Math.min(Math.PI * 1.2, 0.85 * Math.max(1, n)));
  return out;
}
