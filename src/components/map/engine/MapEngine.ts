import { Application, Circle, Container, Graphics, Sprite, Text, type FederatedPointerEvent } from "pixi.js";
import { sound } from "@/lib/sound";
import { topicStyle } from "@/lib/topic-style";
import { TYPE_LABEL, canVote } from "@/lib/types";
import type { MapGraph, MapNode } from "./graph";
import { conversationRoot } from "./graph";
import { bloomPositions, layoutGraph, type Point } from "./layout";
import { clamp, easeInOutCubic, easeOutBack, hash, lerp, rng, smoothstep } from "./rng";
import { BubbleTextures, TEX_RADIUS } from "./textures";

export interface Camera {
  /** world point at the centre of the screen */
  x: number;
  y: number;
  scale: number;
}

export interface EngineOptions {
  /** CSS font-family of the app font (next/font gives it a generated name) */
  font: string;
  /** agree/disagree totals for a contribution, used to size bubbles */
  votes: (id: string) => { agree: number; disagree: number };
}

export interface EngineCallbacks {
  /** a thought or reply was tapped (or the selection was cleared) */
  onSelect: (id: string | null) => void;
  /** first drag/zoom, to dismiss hints */
  onInteract?: () => void;
}

interface NodeView {
  node: MapNode;
  c: Container;
  bubble: Sprite;
  label: Text;
  eyebrow?: Text;
  r: number;
  base: Point;
  /** current animated position (base + float) */
  p: Point;
  phase: number;
  freq: number;
  hover: number;
  hoverTarget: number;
  /** semantic-zoom visibility 0..1 */
  alpha: number;
  /** label font size in world units, for legibility-based fading */
  font: number;
  /** vote-driven size multiplier (animated towards sizeTarget) */
  size: number;
  sizeTarget: number;
  /** 0..1 pop-in for replies */
  bloom: number;
  bloomTarget: number;
  bloomDelay: number;
}

interface Ripple {
  x: number;
  y: number;
  r: number;
  color: number;
  start: number;
}

const ABS_MIN_SCALE = 0.04;
const MAX_SCALE = 3;

const hexNum = (hex: string) => parseInt(hex.slice(1), 16);

/**
 * The Explore map: a Pixi (WebGL) scene with a continuous camera, semantic zoom,
 * floating organic bubbles, curved living connectors and blooming conversations.
 * Pure TypeScript; React only mounts it and listens to callbacks.
 */
export class MapEngine {
  private app = new Application();
  private ready = false;
  private destroyed = false;
  private textures = new BubbleTextures();
  private world = new Container();
  private atmosphere = new Container();
  private dust = new Container();
  private edgesG = new Graphics();
  private pulsesG = new Graphics();
  private nodesLayer = new Container();
  private repliesLayer = new Container();
  private fxG = new Graphics();
  private views = new Map<string, NodeView>();
  private graph: MapGraph | null = null;
  private cam: Camera = { x: 0, y: 0, scale: 0.5 };
  private velocity = { x: 0, y: 0 };
  private fly: { from: Camera; to: Camera; start: number; dur: number } | null = null;
  private pointers = new Map<number, { x: number; y: number }>();
  private pinch: { dist: number; mid: Point } | null = null;
  private dragged = false;
  private downAt = { x: 0, y: 0 };
  private lastMove = 0;
  private ripples: Ripple[] = [];
  private selected: string | null = null;
  private openConversation: string | null = null;
  private insets = { right: 0, bottom: 0 };
  private reduceMotion = false;
  private time = 0;
  private lastZoomChange = 0;
  private textResScale = 0;
  private interacted = false;
  /** world-space box around all laid-out bubbles; the camera stays inside it */
  private bounds = { minX: -1000, maxX: 1000, minY: -1000, maxY: 1000 };
  private lastCam: Camera = { x: 0, y: 0, scale: 1 };

  constructor(
    private host: HTMLElement,
    private cb: EngineCallbacks,
    private opts: EngineOptions,
  ) {}

  async init() {
    this.reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    await this.app.init({
      resizeTo: this.host,
      backgroundAlpha: 0,
      antialias: true,
      autoDensity: true,
      resolution: Math.min(window.devicePixelRatio || 1, 2),
      preference: "webgl",
    });
    if (this.destroyed) {
      this.app.destroy(true);
      return;
    }
    const canvas = this.app.canvas;
    canvas.style.touchAction = "none";
    canvas.style.display = "block";
    this.host.appendChild(canvas);

    this.app.stage.addChild(this.atmosphere, this.dust, this.world);
    this.world.addChild(this.edgesG, this.pulsesG, this.nodesLayer, this.repliesLayer, this.fxG);
    this.buildAtmosphere();

    // Tapping empty space closes an open conversation.
    this.app.stage.eventMode = "static";
    this.app.stage.hitArea = this.app.screen;
    this.app.stage.on("pointertap", (e: FederatedPointerEvent) => {
      if (e.target === this.app.stage && !this.dragged) this.select(null);
    });

    canvas.addEventListener("pointerdown", this.onPointerDown);
    window.addEventListener("pointermove", this.onPointerMove);
    window.addEventListener("pointerup", this.onPointerUp);
    window.addEventListener("pointercancel", this.onPointerUp);
    canvas.addEventListener("wheel", this.onWheel, { passive: false });
    // Safari trackpad pinch
    canvas.addEventListener("gesturestart", this.prevent as EventListener);

    this.app.ticker.add((t) => this.update(t.deltaMS));
    this.ready = true;
    if (this.graph) this.rebuild();
  }

  destroy() {
    this.destroyed = true;
    if (!this.ready) return;
    const canvas = this.app.canvas;
    canvas.removeEventListener("pointerdown", this.onPointerDown);
    window.removeEventListener("pointermove", this.onPointerMove);
    window.removeEventListener("pointerup", this.onPointerUp);
    window.removeEventListener("pointercancel", this.onPointerUp);
    canvas.removeEventListener("wheel", this.onWheel);
    canvas.removeEventListener("gesturestart", this.prevent as EventListener);
    this.app.destroy(true, { children: true });
    this.textures.destroy();
  }

  // ---------------------------------------------------------------- public API

  setGraph(graph: MapGraph, camera: Camera | null) {
    this.graph = graph;
    this.pendingCamera = camera;
    if (this.ready) this.rebuild();
  }

  /** Votes changed: bubbles smoothly grow or shrink to match. */
  refreshSizes() {
    for (const v of this.views.values()) v.sizeTarget = this.sizeFor(v.node);
  }

  /** Back to the full overview. */
  resetView() {
    this.select(null);
    const b = this.bounds;
    this.flyTo({ x: (b.minX + b.maxX) / 2, y: (b.minY + b.maxY) / 2 }, this.minScale(), 800);
  }
  private pendingCamera: Camera | null = null;

  /** Sound and other effects need a user gesture first. */
  private unlockAudio = () => sound.unlock();

  getCamera(): Camera {
    return { ...(this.fly ? this.fly.to : this.cam) };
  }

  /** Screen space covered by UI (side panel / bottom sheet), so focus lands in the visible part. */
  setInsets(right: number, bottom: number) {
    if (right === this.insets.right && bottom === this.insets.bottom) return;
    this.insets = { right, bottom };
    // Re-centre the open thought in the part of the screen that is still visible.
    const v = this.selected ? this.views.get(this.selected) : undefined;
    if (v) {
      const s = this.targetScale();
      this.flyTo(this.centerFor(v.base, s), s, 450);
    }
  }

  has(id: string) {
    return !!this.graph?.nodes.has(id);
  }

  /** Fly to a node (deep link / search). Thoughts and replies open their conversation. */
  focus(id: string) {
    const v = this.views.get(id);
    const n = this.graph?.nodes.get(id);
    if (!n) return;
    if (n.kind === "thought" || n.kind === "reply") {
      this.select(id);
      return;
    }
    if (v) this.focusTopic(v);
  }

  /** Select a thought/reply (opens its conversation) or clear the selection. */
  select(id: string | null) {
    if (id === this.selected) return;
    const g = this.graph;
    this.selected = id;
    const convo = id && g ? conversationRoot(g, id) : null;
    if (convo !== this.openConversation) {
      if (this.openConversation) this.collapse(this.openConversation);
      this.openConversation = convo;
      if (convo) {
        const n = this.bloom(convo);
        if (n) sound.chime(n, this.reduceMotion ? 0 : 0.14, 0.07);
      }
    }
    if (id) {
      const v = this.views.get(id);
      if (v) {
        this.addRipple(v);
        // A comfortable reading zoom with room for the replies to bloom around it.
        const s = this.host.clientWidth < 700 ? 0.8 : 0.95;
        this.flyTo(this.centerFor(v.base, s), s, 650);
      }
    }
    this.cb.onSelect(id);
  }

  // ---------------------------------------------------------------- scene building

  private buildAtmosphere() {
    // Big slow blurred colour fields, like the artwork's background bubbles.
    const colors = ["#7C3AED", "#A78BFA", "#2DD4BF", "#F472B6", "#60A5FA", "#FBBF24"];
    const rand = rng(42);
    for (let i = 0; i < 14; i++) {
      const s = new Sprite(this.textures.glow(colors[i % colors.length]));
      s.anchor.set(0.5);
      s.alpha = 0.08 + rand() * 0.08;
      s.scale.set(6 + rand() * 6);
      s.position.set((rand() - 0.5) * 4000, (rand() - 0.5) * 3000);
      (s as Sprite & { seed: number }).seed = rand() * 100;
      this.atmosphere.addChild(s);
    }
    // Fine dust drifting at a different depth for parallax.
    for (let i = 0; i < 240; i++) {
      const s = new Sprite(this.textures.glow("#C4B5FD"));
      s.anchor.set(0.5);
      s.scale.set(0.03 + rand() * 0.05);
      s.alpha = 0.15 + rand() * 0.4;
      s.position.set(rand() * 3000, rand() * 3000);
      (s as Sprite & { seed: number }).seed = rand() * 100;
      this.dust.addChild(s);
    }
  }

  private makeView(n: MapNode): NodeView {
    const style = topicStyle(n.rootTopicId);
    const isTopic = n.kind === "root" || n.kind === "topic";
    const seed = hash(n.id);
    const c = new Container();

    const worldMode = this.graph?.mode === "world";
    const fontSize = n.kind === "root" ? (worldMode ? 70 : 46) : n.kind === "topic" ? (n.depth > 1 ? 24 : 28) : n.kind === "thought" ? 19 : 16;
    const wrap = n.kind === "thought" ? 210 : n.kind === "reply" ? 180 : 400;
    const res = Math.min(window.devicePixelRatio || 1, 2);
    const text = isTopic ? n.label : clip(n.label, 150);
    const label = new Text({
      text,
      resolution: res,
      style: {
        fontFamily: this.opts.font,
        fontSize,
        fontWeight: isTopic ? "800" : "600",
        fill: 0xffffff,
        align: "center",
        wordWrap: true,
        wordWrapWidth: wrap,
        lineHeight: Math.round(fontSize * 1.22),
        dropShadow: isTopic ? { color: 0x000000, alpha: 0.35, blur: 6, distance: 0, angle: 0 } : undefined,
      },
    });
    label.anchor.set(0.5);

    let eyebrow: Text | undefined;
    if (!isTopic && n.contribution) {
      eyebrow = new Text({
        text: TYPE_LABEL[n.contribution.type].toUpperCase(),
        resolution: res,
        style: { fontFamily: this.opts.font, fontSize: n.kind === "reply" ? 10 : 11, fontWeight: "700", fill: hexNum(style.color), letterSpacing: 1.5 },
      });
      eyebrow.anchor.set(0.5);
    }

    // Bubble size follows its content, so long thoughts get room and topics read as territories.
    const textR = Math.hypot(label.width / 2, (label.height + (eyebrow ? 22 : 0)) / 2);
    const r =
      n.kind === "root" ? Math.max(worldMode ? 240 : 175, textR + 36) : n.kind === "topic" ? Math.max(n.depth > 1 ? 82 : 96, textR + 26) : Math.max(n.kind === "reply" ? 78 : 92, textR + 20);
    if (eyebrow) {
      label.y = 10;
      eyebrow.y = -label.height / 2 - 4;
    }

    const bubble = new Sprite(this.textures.get(isTopic ? "topic" : "thought", style.color, style.deep, seed));
    bubble.anchor.set(0.5);
    bubble.scale.set(r / TEX_RADIUS);
    // Bubble texture includes glow padding, so only the blob itself is clickable.
    c.addChild(bubble, label);
    if (eyebrow) c.addChild(eyebrow);
    c.eventMode = "static";
    c.cursor = "pointer";
    c.hitArea = new Circle(0, 0, r);
    c.on("pointerover", () => (view.hoverTarget = 1));
    c.on("pointerout", () => (view.hoverTarget = 0));
    c.on("pointertap", () => !this.dragged && this.onNodeTap(view));

    const rand = rng(seed);
    const view: NodeView = {
      node: n,
      c,
      bubble,
      label,
      eyebrow,
      r,
      base: { x: 0, y: 0 },
      p: { x: 0, y: 0 },
      font: fontSize,
      size: 1,
      sizeTarget: 1,
      phase: rand() * Math.PI * 2,
      freq: 0.7 + rand() * 0.6,
      hover: 0,
      hoverTarget: 0,
      alpha: n.kind === "reply" ? 0 : 1,
      bloom: n.kind === "reply" ? 0 : 1,
      bloomTarget: n.kind === "reply" ? 0 : 1,
      bloomDelay: 0,
    };
    view.size = view.sizeTarget = this.sizeFor(n);
    return view;
  }

  /**
   * Prominence from votes: net agreement grows a bubble, net disagreement shrinks it,
   * and lots of engagement either way adds a little. Capped both ways so minority
   * views stay visible and nothing dominates.
   */
  private sizeFor(n: MapNode): number {
    const c = n.contribution;
    if (!c || !canVote(c.type)) return 1;
    const { agree, disagree } = this.opts.votes(c.id);
    const net = agree - disagree;
    const total = agree + disagree;
    return clamp(1 + 0.3 * Math.tanh(net / 25) + 0.1 * Math.tanh(total / 60), 0.78, 1.4);
  }

  private rebuild() {
    const g = this.graph!;
    for (const v of this.views.values()) v.c.destroy({ children: true });
    this.views.clear();
    // Keep an open conversation open when the data changes (e.g. you just replied).
    const keep = this.selected && g.nodes.has(this.selected) ? this.selected : null;
    if (this.selected && !keep) this.cb.onSelect(null);
    this.selected = null;
    this.openConversation = null;

    // Draw big things underneath small things. Replies are created when their conversation opens.
    const order = { root: 0, topic: 1, thought: 2, reply: 3 } as const;
    const sorted = [...g.nodes.values()].filter((n) => n.kind !== "reply").sort((a, b) => order[a.kind] - order[b.kind]);
    for (const n of sorted) {
      const v = this.makeView(n);
      this.views.set(n.id, v);
      this.nodesLayer.addChild(v.c);
    }

    const radius = new Map([...this.views].map(([id, v]) => [id, v.r * v.size]));
    const pos = layoutGraph(g, radius);
    for (const [id, p] of pos) {
      const v = this.views.get(id)!;
      v.base = { ...p };
      v.p = { ...p };
    }
    const all = [...this.views.values()];
    const pad = 60;
    this.bounds = {
      minX: Math.min(...all.map((v) => v.base.x - v.r * v.size)) - pad,
      maxX: Math.max(...all.map((v) => v.base.x + v.r * v.size)) + pad,
      minY: Math.min(...all.map((v) => v.base.y - v.r * v.size)) - pad,
      maxY: Math.max(...all.map((v) => v.base.y + v.r * v.size)) + pad,
    };

    this.fly = null;
    this.velocity = { x: 0, y: 0 };
    this.cam = this.pendingCamera ?? this.initialCamera();
    this.cam.scale = Math.max(this.cam.scale, this.minScale());
    this.pendingCamera = null;
    if (keep) {
      this.selected = keep;
      this.openConversation = conversationRoot(g, keep);
      this.bloom(this.openConversation, true);
    }
    this.textResScale = 0;
  }

  private initialCamera(): Camera {
    const g = this.graph!;
    const w = this.host.clientWidth || 1200;
    const h = this.host.clientHeight || 800;
    const mobile = w < 700;
    const roots = [...this.views.values()].filter((v) => v.node.kind === "root");
    if (g.mode === "world") {
      // The whole world, a touch closer than the absolute limit so it fills the screen.
      const b = this.bounds;
      return { x: (b.minX + b.maxX) / 2, y: (b.minY + b.maxY) / 2, scale: this.minScale() * 1.12 };
    }
    // Your Map opens on the first interest cluster, with real thoughts readable straight away.
    const first = roots[0];
    if (!first) return { x: 0, y: 0, scale: 0.6 };
    const cluster = [...this.views.values()].filter(
      (v) => v.node.kind !== "reply" && v.node.rootTopicId === first.node.rootTopicId,
    );
    const b = bounds(cluster.map((v) => ({ x: v.base.x, y: v.base.y, r: v.r })));
    const fit = Math.min(w / (b.maxX - b.minX), h / (b.maxY - b.minY)) * 1.05;
    const scale = clamp(fit, mobile ? 0.42 : 0.4, 0.8);
    return { x: (b.minX + b.maxX) / 2, y: (b.minY + b.maxY) / 2, scale };
  }

  // ---------------------------------------------------------------- interactions

  private onNodeTap(v: NodeView) {
    const k = v.node.kind;
    sound.pop(k === "root" ? 0 : k === "topic" ? 1 : k === "thought" ? 2 : 3);
    if (k === "thought" || k === "reply") {
      this.select(v.node.id);
    } else {
      this.select(null);
      this.focusTopic(v);
    }
  }

  /** Zoom so a topic and its branches fill the view; children fade in on the way. */
  private focusTopic(v: NodeView) {
    this.addRipple(v);
    const kids = v.node.children
      .map((id) => this.views.get(id)!)
      .filter((c) => c && c.node.kind !== "reply");
    const pts = [v, ...kids].map((x) => ({ x: x.base.x, y: x.base.y, r: x.r }));
    const b = bounds(pts);
    const w = this.host.clientWidth;
    const h = this.host.clientHeight;
    const fit = Math.min(w / (b.maxX - b.minX + 120), h / (b.maxY - b.minY + 120));
    const minForKids = this.graph?.mode === "world" ? (v.node.kind === "root" ? 0.42 : 0.7) : 0.55;
    const scale = clamp(Math.max(fit, minForKids), this.minScale(), 1.6);
    this.flyTo({ x: (b.minX + b.maxX) / 2, y: (b.minY + b.maxY) / 2 }, scale, 750);
  }

  /** Open a conversation: its replies pop out from the thought. Returns how many. */
  private bloom(rootId: string, instant = false): number {
    const g = this.graph!;
    const v = this.views.get(rootId);
    if (!v) return 0;
    // Create reply bubbles on first open.
    const stack = [...g.nodes.get(rootId)!.children];
    while (stack.length) {
      const id = stack.shift()!;
      const n = g.nodes.get(id)!;
      if (n.kind !== "reply") continue;
      if (!this.views.has(id)) {
        const rv = this.makeView(n);
        rv.c.visible = false;
        this.views.set(id, rv);
        this.repliesLayer.addChild(rv.c);
      }
      stack.push(...n.children);
    }
    const parent = v.node.parentId ? this.views.get(v.node.parentId) : undefined;
    const radius = new Map([...this.views].map(([id, x]) => [id, x.r * x.sizeTarget]));
    const pos = bloomPositions(g, rootId, v.base, parent?.base ?? { x: v.base.x - 1, y: v.base.y }, radius);
    let i = 0;
    for (const [id, p] of pos) {
      const rv = this.views.get(id)!;
      const wasOpen = rv.bloom > 0.5;
      rv.base = p;
      rv.c.visible = true;
      rv.bloomTarget = 1;
      if (instant && wasOpen) continue;
      if (!instant || !wasOpen) {
        rv.p = { ...v.p };
        rv.bloom = instant ? rv.bloom : 0;
        rv.bloomDelay = this.time + (this.reduceMotion || instant ? 0 : 120 + i++ * 70);
      }
    }
    return pos.size;
  }

  private collapse(rootId: string) {
    const g = this.graph!;
    const stack = [...(g.nodes.get(rootId)?.children ?? [])];
    while (stack.length) {
      const id = stack.pop()!;
      const n = g.nodes.get(id);
      if (n?.kind !== "reply") continue;
      const rv = this.views.get(id)!;
      rv.bloomTarget = 0;
      rv.bloomDelay = this.time;
      stack.push(...n.children);
    }
  }

  private addRipple(v: NodeView) {
    if (this.reduceMotion) return;
    this.ripples.push({ x: v.p.x, y: v.p.y, r: v.r, color: hexNum(topicStyle(v.node.rootTopicId).color), start: this.time });
  }

  private targetScale() {
    return this.fly ? this.fly.to.scale : this.cam.scale;
  }

  /** Camera centre that puts a world point in the middle of the unobstructed area. */
  private centerFor(p: Point, scale: number): Point {
    return { x: p.x + this.insets.right / 2 / scale, y: p.y + this.insets.bottom / 2 / scale };
  }

  /** Furthest zoom-out: the whole map fits on screen, and no further. */
  private minScale() {
    const w = this.host.clientWidth || 1200;
    const h = this.host.clientHeight || 800;
    const b = this.bounds;
    return Math.max(ABS_MIN_SCALE, Math.min(w / (b.maxX - b.minX), h / (b.maxY - b.minY)));
  }

  /** Keep the camera over the map so the screen never drifts into empty space. */
  private clampCamera(c: Camera): Camera {
    const w = this.host.clientWidth || 1200;
    const h = this.host.clientHeight || 800;
    const b = this.bounds;
    const s = c.scale;
    const ax = (lo: number, hi: number, half: number, v: number, extra: number) => {
      if (hi - lo <= half * 2) return (lo + hi) / 2;
      return clamp(v, lo + half, hi - half + extra);
    };
    return {
      scale: s,
      x: ax(b.minX, b.maxX, w / 2 / s, c.x, this.insets.right / s),
      y: ax(b.minY, b.maxY, h / 2 / s, c.y, this.insets.bottom / s),
    };
  }

  private flyTo(center: Point, scale: number, dur: number) {
    const to = this.clampCamera({ x: center.x, y: center.y, scale: clamp(scale, this.minScale(), MAX_SCALE) });
    const travel = Math.hypot(to.x - this.cam.x, to.y - this.cam.y) * to.scale + Math.abs(Math.log(to.scale / this.cam.scale)) * 400;
    if (dur >= 400 && travel > 120) sound.whoosh(Math.min(0.9, dur / 1000 + 0.15));
    this.velocity = { x: 0, y: 0 };
    if (this.reduceMotion) {
      this.cam = to;
      this.fly = null;
      return;
    }
    this.fly = { from: { ...this.cam }, to, start: this.time, dur };
  }

  private markInteract() {
    if (this.interacted) return;
    this.interacted = true;
    this.cb.onInteract?.();
  }

  private prevent = (e: Event) => e.preventDefault();

  private onPointerDown = (e: PointerEvent) => {
    this.unlockAudio();
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    this.fly = null;
    this.velocity = { x: 0, y: 0 };
    if (this.pointers.size === 1) {
      this.dragged = false;
      this.downAt = { x: e.clientX, y: e.clientY };
    } else if (this.pointers.size === 2) {
      this.dragged = true; // a pinch is never a tap
      this.pinch = this.pinchState();
    }
  };

  private onPointerMove = (e: PointerEvent) => {
    const prev = this.pointers.get(e.pointerId);
    if (!prev) return;
    const now = performance.now();
    const cur = { x: e.clientX, y: e.clientY };
    this.pointers.set(e.pointerId, cur);

    if (this.pointers.size === 1) {
      const dx = cur.x - prev.x;
      const dy = cur.y - prev.y;
      if (!this.dragged && Math.hypot(cur.x - this.downAt.x, cur.y - this.downAt.y) > 6) {
        this.dragged = true;
        this.markInteract();
      }
      if (!this.dragged) return;
      this.cam.x -= dx / this.cam.scale;
      this.cam.y -= dy / this.cam.scale;
      const dt = Math.max(1, now - this.lastMove);
      // Smoothed velocity (screen px per ms) for momentum on release.
      this.velocity.x = lerp(this.velocity.x, dx / dt, 0.4);
      this.velocity.y = lerp(this.velocity.y, dy / dt, 0.4);
      this.lastMove = now;
    } else if (this.pointers.size === 2 && this.pinch) {
      const next = this.pinchState();
      this.zoomAt(next.mid, next.dist / this.pinch.dist);
      this.cam.x -= (next.mid.x - this.pinch.mid.x) / this.cam.scale;
      this.cam.y -= (next.mid.y - this.pinch.mid.y) / this.cam.scale;
      this.pinch = next;
      this.markInteract();
    }
  };

  private onPointerUp = (e: PointerEvent) => {
    if (!this.pointers.delete(e.pointerId)) return;
    if (this.pointers.size < 2) this.pinch = null;
    if (this.pointers.size === 1) {
      // Continue as a drag with the remaining finger without a jump.
      const [p] = [...this.pointers.values()];
      this.downAt = p;
      this.velocity = { x: 0, y: 0 };
    }
    if (this.pointers.size === 0) {
      if (performance.now() - this.lastMove > 80 || this.reduceMotion) this.velocity = { x: 0, y: 0 };
    }
  };

  private onWheel = (e: WheelEvent) => {
    e.preventDefault();
    this.fly = null;
    this.velocity = { x: 0, y: 0 };
    this.markInteract();
    const rect = this.app.canvas.getBoundingClientRect();
    const pt = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
    // Trackpad pinch arrives as ctrl+wheel with small deltas; mouse wheels jump more.
    const k = e.ctrlKey ? 0.012 : 0.0022;
    this.zoomAt(pt, Math.exp(-dy * k));
  };

  private pinchState() {
    const [a, b] = [...this.pointers.values()];
    const rect = this.app.canvas.getBoundingClientRect();
    return {
      dist: Math.max(10, Math.hypot(a.x - b.x, a.y - b.y)),
      mid: { x: (a.x + b.x) / 2 - rect.left, y: (a.y + b.y) / 2 - rect.top },
    };
  }

  /** Zoom keeping the world point under the cursor fixed. */
  private zoomAt(screen: Point, factor: number) {
    const w = this.app.screen.width;
    const h = this.app.screen.height;
    const before = this.toWorld(screen);
    this.cam.scale = clamp(this.cam.scale * factor, this.minScale(), MAX_SCALE);
    this.cam.x = before.x - (screen.x - w / 2) / this.cam.scale;
    this.cam.y = before.y - (screen.y - h / 2) / this.cam.scale;
    this.lastZoomChange = this.time;
  }

  private toWorld(s: Point): Point {
    const w = this.app.screen.width;
    const h = this.app.screen.height;
    return { x: this.cam.x + (s.x - w / 2) / this.cam.scale, y: this.cam.y + (s.y - h / 2) / this.cam.scale };
  }

  /** Keyboard access: arrows pan, +/- zoom, Escape closes. */
  key(e: KeyboardEvent) {
    this.unlockAudio();
    const step = 90 / this.cam.scale;
    const center = { x: this.app.screen.width / 2, y: this.app.screen.height / 2 };
    const map: Record<string, () => void> = {
      ArrowLeft: () => this.flyTo({ x: this.cam.x - step, y: this.cam.y }, this.cam.scale, 200),
      ArrowRight: () => this.flyTo({ x: this.cam.x + step, y: this.cam.y }, this.cam.scale, 200),
      ArrowUp: () => this.flyTo({ x: this.cam.x, y: this.cam.y - step }, this.cam.scale, 200),
      ArrowDown: () => this.flyTo({ x: this.cam.x, y: this.cam.y + step }, this.cam.scale, 200),
      "+": () => this.zoomAt(center, 1.25),
      "=": () => this.zoomAt(center, 1.25),
      "-": () => this.zoomAt(center, 0.8),
      "0": () => this.resetView(),
      Escape: () => this.select(null),
    };
    const fn = map[e.key];
    if (fn) {
      e.preventDefault();
      fn();
    }
  }

  // ---------------------------------------------------------------- frame loop

  private update(dtMs: number) {
    const dt = Math.min(dtMs, 50);
    this.time += dt;
    const t = this.time;
    const w = this.app.screen.width;
    const h = this.app.screen.height;

    // Camera: fly animation, else momentum.
    if (this.fly) {
      const k = clamp((t - this.fly.start) / this.fly.dur, 0, 1);
      const e = easeInOutCubic(k);
      const { from, to } = this.fly;
      // Interpolate zoom in log space so it feels even.
      this.cam.scale = Math.exp(lerp(Math.log(from.scale), Math.log(to.scale), e));
      this.cam.x = lerp(from.x, to.x, e);
      this.cam.y = lerp(from.y, to.y, e);
      this.lastZoomChange = t;
      if (k >= 1) this.fly = null;
    } else if (this.pointers.size === 0 && (Math.abs(this.velocity.x) > 0.005 || Math.abs(this.velocity.y) > 0.005)) {
      this.cam.x -= (this.velocity.x * dt) / this.cam.scale;
      this.cam.y -= (this.velocity.y * dt) / this.cam.scale;
      const decay = Math.pow(0.94, dt / 16.7);
      this.velocity.x *= decay;
      this.velocity.y *= decay;
    }

    if (!this.fly) {
      const c = this.clampCamera(this.cam);
      if (c.x !== this.cam.x) this.velocity.x = 0;
      if (c.y !== this.cam.y) this.velocity.y = 0;
      this.cam = c;
    }
    // Roaming sound follows how fast the view is moving (pan and zoom).
    const moved =
      Math.hypot(this.cam.x - this.lastCam.x, this.cam.y - this.lastCam.y) * this.cam.scale +
      Math.abs(Math.log(this.cam.scale / this.lastCam.scale)) * 600;
    sound.roam(moved / dt);
    this.lastCam = { ...this.cam };

    const s = this.cam.scale;
    this.world.scale.set(s);
    this.world.position.set(w / 2 - this.cam.x * s, h / 2 - this.cam.y * s);

    // Parallax background layers.
    for (const child of this.atmosphere.children) {
      const sp = child as Sprite & { seed: number };
      const drift = this.reduceMotion ? 0 : Math.sin(t * 0.00005 + sp.seed) * 120;
      sp.x = ((sp.seed * 997) % 4000) - 2000 - this.cam.x * 0.08 + drift + w / 2;
      sp.y = ((sp.seed * 613) % 3000) - 1500 - this.cam.y * 0.08 + w * 0 + h / 2;
    }
    for (const child of this.dust.children) {
      const sp = child as Sprite & { seed: number };
      const drift = this.reduceMotion ? 0 : t * 0.004 * (0.5 + (sp.seed % 1));
      sp.x = mod((sp.seed * 7919) % 3000 - this.cam.x * 0.25 * Math.min(1, s * 2) + drift, w + 40) - 20;
      sp.y = mod((sp.seed * 104729) % 3000 - this.cam.y * 0.25 * Math.min(1, s * 2) - drift * 0.4, h + 40) - 20;
    }

    // Visible world rectangle (+ margin) for culling.
    const margin = 260 / s;
    const view = {
      minX: this.cam.x - w / 2 / s - margin,
      maxX: this.cam.x + w / 2 / s + margin,
      minY: this.cam.y - h / 2 / s - margin,
      maxY: this.cam.y + h / 2 / s + margin,
    };

    const settled = this.time - this.lastZoomChange > 180 && this.pointers.size < 2;
    if (settled) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.textResScale = clamp(Math.ceil(dpr * s * 1.15 * 2) / 2, 0.5, 4);
    }
    let resBudget = 14;
    const spot = this.openConversation;
    const floatAmp = this.reduceMotion ? 0 : 1;

    for (const v of this.views.values()) {
      const n = v.node;
      // Semantic zoom: broad topics first, details as you get closer.
      let target = 1;
      // Semantic zoom: everything is present even fully zoomed out (so the map never looks
      // empty); detail bubbles start softer and brighten as you get closer, and text only
      // appears once it is legible.
      if (n.kind === "topic") target = 0.75 + 0.25 * smoothstep(0.1, 0.25, s);
      if (n.kind === "thought") target = 0.55 + 0.45 * smoothstep(0.15, 0.35, s);
      if (n.kind === "reply") target = 1;
      // Spotlight the open conversation; dim the rest.
      if (spot) {
        const inConvo = n.id === spot || (n.kind === "reply" && this.graph && conversationRoot(this.graph, n.id) === spot);
        if (!inConvo) target *= n.kind === "root" ? 0.55 : 0.28;
      }
      v.alpha = lerp(v.alpha, target, 1 - Math.pow(0.82, dt / 16.7));
      v.hover = lerp(v.hover, v.hoverTarget, 1 - Math.pow(0.75, dt / 16.7));
      v.size = lerp(v.size, v.sizeTarget, 1 - Math.pow(0.88, dt / 16.7));

      // Reply bloom.
      if (n.kind === "reply") {
        if (t >= v.bloomDelay) {
          const speed = dt / 380;
          v.bloom = v.bloomTarget > v.bloom ? Math.min(1, v.bloom + speed) : Math.max(0, v.bloom - speed * 1.6);
        }
        if (v.bloom <= 0 && v.bloomTarget === 0) {
          v.c.visible = false;
          continue;
        }
      }

      // Gentle float, each bubble on its own rhythm.
      const amp = (n.kind === "root" ? 9 : n.kind === "topic" ? 7 : 6) * floatAmp;
      const fx = Math.sin(t * 0.00055 * v.freq + v.phase) * amp;
      const fy = Math.cos(t * 0.00047 * v.freq + v.phase * 1.7) * amp * 1.2;
      if (n.kind === "reply" && n.parentId) {
        const parent = this.views.get(n.parentId)!;
        const e = easeOutBack(v.bloom);
        v.p.x = lerp(parent.p.x, v.base.x + fx, e);
        v.p.y = lerp(parent.p.y, v.base.y + fy, e);
      } else {
        v.p.x = v.base.x + fx;
        v.p.y = v.base.y + fy;
      }

      const onScreen =
        v.p.x + v.r > view.minX && v.p.x - v.r < view.maxX && v.p.y + v.r > view.minY && v.p.y - v.r < view.maxY;
      const visible = onScreen && v.alpha > 0.02;
      v.c.visible = visible;
      if (!visible) continue;

      const breathe = 1 + Math.sin(t * 0.0012 * v.freq + v.phase) * 0.012 * floatAmp;
      const pop = n.kind === "reply" ? easeOutBack(v.bloom) : 0.85 + 0.15 * v.alpha;
      const sel = n.id === this.selected ? 0.06 : 0;
      v.c.position.set(v.p.x, v.p.y);
      v.c.scale.set(breathe * pop * v.size * (1 + 0.07 * v.hover + sel));
      v.c.alpha = v.alpha * (n.kind === "reply" ? Math.min(1, v.bloom * 1.5) : 1);
      v.c.eventMode = v.alpha > 0.5 ? "static" : "none";
      // Text appears once it is big enough on screen to read, so tiny text never clutters.
      const legible = n.kind === "root" ? 1 : smoothstep(6.5, 9.5, v.font * s);
      v.label.alpha = smoothstep(0.35, 0.8, v.alpha) * legible;
      // Territory names stay readable at any zoom, like region names on a map.
      if (n.kind === "root") {
        const k = Math.max(1, 15 / (v.font * s * v.c.scale.x));
        v.label.scale.set(k);
      }
      if (v.eyebrow) v.eyebrow.alpha = v.label.alpha;

      // Re-render text at a resolution matching the zoom once it settles (a few per frame).
      if (settled && resBudget > 0 && v.label.resolution !== this.textResScale) {
        v.label.resolution = this.textResScale;
        if (v.eyebrow) v.eyebrow.resolution = this.textResScale;
        resBudget--;
      }
    }

    this.drawEdges(view);
    this.drawFx();
  }

  private drawEdges(view: { minX: number; maxX: number; minY: number; maxY: number }) {
    const g = this.edgesG;
    const pg = this.pulsesG;
    g.clear();
    pg.clear();
    if (!this.graph) return;
    const t = this.time;
    for (const e of this.graph.edges) {
      const a = this.views.get(e.from);
      const b = this.views.get(e.to);
      if (!a || !b) continue;
      if (b.node.kind === "reply" && b.bloom <= 0) continue;
      const alpha = Math.min(a.c.visible ? a.alpha : 0, b.c.visible ? b.alpha : 0) * (b.node.kind === "reply" ? b.bloom : 1);
      if (alpha < 0.02 && !(a.c.visible || b.c.visible)) continue;
      const minX = Math.min(a.p.x, b.p.x);
      const maxX = Math.max(a.p.x, b.p.x);
      const minY = Math.min(a.p.y, b.p.y);
      const maxY = Math.max(a.p.y, b.p.y);
      if (maxX < view.minX || minX > view.maxX || maxY < view.minY || minY > view.maxY) continue;

      const dx = b.p.x - a.p.x;
      const dy = b.p.y - a.p.y;
      const len = Math.hypot(dx, dy) || 1;
      // Start/end at bubble edges, curve sideways for an organic, hand-drawn feel.
      const ux = dx / len;
      const uy = dy / len;
      const sx = a.p.x + ux * a.r * a.size * 0.92;
      const sy = a.p.y + uy * a.r * a.size * 0.92;
      const ex = b.p.x - ux * b.r * b.size * 0.92;
      const ey = b.p.y - uy * b.r * b.size * 0.92;
      const bend = (hash(e.from + e.to) % 2 ? 1 : -1) * len * (e.kind === "bridge" ? 0.22 : 0.12);
      const cx = (sx + ex) / 2 - uy * bend;
      const cy = (sy + ey) / 2 + ux * bend;
      const color = hexNum(topicStyle(b.node.rootTopicId).color);
      const vis = Math.min(a.alpha, b.alpha);

      if (e.kind === "bridge") {
        // Cross-topic links: faint lavender, dotted.
        if (vis < 0.05) continue;
        for (let i = 1; i < 24; i++) {
          const p = quad(sx, sy, cx, cy, ex, ey, i / 24);
          g.circle(p.x, p.y, 3.2);
        }
        g.fill({ color: 0xc4b5fd, alpha: 0.35 * vis });
        continue;
      }

      const width = a.node.kind === "root" ? 7 : a.node.kind === "topic" ? 5 : 3.5;
      g.moveTo(sx, sy).quadraticCurveTo(cx, cy, ex, ey).stroke({ width: width * 2.6, color, alpha: 0.12 * vis, cap: "round" });
      g.moveTo(sx, sy).quadraticCurveTo(cx, cy, ex, ey).stroke({ width, color, alpha: 0.7 * vis, cap: "round" });

      // A soft pulse of light travelling outward along each connection.
      if (!this.reduceMotion && vis > 0.3) {
        const phase = ((t * 0.00022 + (hash(e.to) % 1000) / 1000) % 1 + 1) % 1;
        const p = quad(sx, sy, cx, cy, ex, ey, phase);
        const fade = Math.sin(phase * Math.PI);
        pg.circle(p.x, p.y, width * 2.2).fill({ color: 0xffffff, alpha: 0.18 * fade * vis });
        pg.circle(p.x, p.y, width * 1.1).fill({ color, alpha: 0.9 * fade * vis });
      }
    }
  }

  private drawFx() {
    const g = this.fxG;
    g.clear();
    const t = this.time;
    this.ripples = this.ripples.filter((r) => t - r.start < 900);
    for (const r of this.ripples) {
      const k = (t - r.start) / 900;
      const e = 1 - Math.pow(1 - k, 3);
      g.circle(r.x, r.y, r.r * (1 + e * 0.9)).stroke({ width: 6 * (1 - k) + 1, color: r.color, alpha: 0.55 * (1 - k) });
    }
    // Selection halo.
    if (this.selected) {
      const v = this.views.get(this.selected);
      if (v && v.c.visible) {
        const pulse = this.reduceMotion ? 0 : Math.sin(t * 0.004) * 4;
        const color = hexNum(topicStyle(v.node.rootTopicId).color);
        g.circle(v.p.x, v.p.y, v.r * v.c.scale.x + 16 + pulse).stroke({ width: 3, color, alpha: 0.75 });
        g.circle(v.p.x, v.p.y, v.r * v.c.scale.x + 30 + pulse * 1.5).stroke({ width: 2, color, alpha: 0.25 });
      }
    }
  }
}

function quad(x0: number, y0: number, cx: number, cy: number, x1: number, y1: number, t: number): Point {
  const u = 1 - t;
  return { x: u * u * x0 + 2 * u * t * cx + t * t * x1, y: u * u * y0 + 2 * u * t * cy + t * t * y1 };
}

function bounds(pts: { x: number; y: number; r: number }[]) {
  return {
    minX: Math.min(...pts.map((p) => p.x - p.r)),
    maxX: Math.max(...pts.map((p) => p.x + p.r)),
    minY: Math.min(...pts.map((p) => p.y - p.r)),
    maxY: Math.max(...pts.map((p) => p.y + p.r)),
  };
}

function mod(a: number, n: number) {
  return ((a % n) + n) % n;
}

function clip(s: string, max: number) {
  return s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s;
}
