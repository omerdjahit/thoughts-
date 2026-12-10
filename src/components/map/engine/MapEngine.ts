import { Application, Circle, Container, Graphics, Sprite, Text, type FederatedPointerEvent } from "pixi.js";
import { sound } from "@/lib/sound";
import { topicStyle } from "@/lib/topic-style";
import { STANCE_TONE, TYPE_TONE } from "@/lib/type-style";
import { activeTheme } from "@/lib/theme";
import { TYPE_LABEL, canVote } from "@/lib/types";
import type { MapGraph, MapNode } from "./graph";
import { ancestors, conversationRoot, extraChildren, hiddenChildren } from "./graph";
import { bloomPositions, layoutGraph, type Point } from "./layout";
import { clamp, easeInOutCubic, hash, lerp, rng, smoothstep } from "./rng";

const easeOutCubic = (k: number) => 1 - Math.pow(1 - k, 3);
import { BubbleTextures, HOLLOW_LOOKS, TEX_RADIUS, type BubbleStyle, type HollowLook } from "./textures";

export interface Camera {
  /** world point at the centre of the screen */
  x: number;
  y: number;
  scale: number;
}

export interface EngineOptions {
  /** CSS font-families (next/font registers them under generated names) */
  fonts: { sans: string; serif: string };
  /** agree/disagree totals for a contribution, used to size bubbles */
  votes: (id: string) => { agree: number; disagree: number };
  /** how busy the debate is around a topic or thought, 0..1 (hot zones glow) */
  heat?: (id: string) => number;
}

export interface EngineCallbacks {
  /** a thought or reply was tapped (or the selection was cleared) */
  onSelect: (id: string | null) => void;
  /** first drag/zoom, to dismiss hints */
  onInteract?: () => void;
  /** the topic level being looked at changed (breadcrumb trail); null = overview */
  onTrail?: (topicId: string | null) => void;
  /** long-press (or right-click) on a topic or thought: show its menu at this screen point */
  onMenu?: (id: string, x: number, y: number) => void;
  /** any tap on the map (empty: on open space); return true to swallow it (clear view uses this) */
  onTap?: (empty: boolean) => boolean;
}

interface NodeView {
  node: MapNode;
  c: Container;
  bubble: Sprite;
  label: Text;
  eyebrow?: Text;
  badge?: Text;
  r: number;
  /** resting position */
  base: Point;
  /** current animated position */
  p: Point;
  /** label font size in world units, for legibility-based fading */
  font: number;
  /** vote-driven size multiplier (animated towards sizeTarget) */
  size: number;
  sizeTarget: number;
  /** where this bubble lives when nothing nearby is open; base is where it is right now */
  home: Point;
  phase: number;
  freq: number;
  hover: number;
  hoverTarget: number;
  /** semantic-zoom visibility 0..1 */
  alpha: number;
  /** 0..1 presence for nodes that appear on demand (deep topics, replies) */
  bloom: number;
  bloomTarget: number;
  bloomDelay: number;
  /** created on demand; animates out from its parent */
  dynamic: boolean;
  /** current float offset (p = resting glide position + float); edges ignore it */
  fx: number;
  fy: number;
  /** hot-zone glow behind the bubble (animated towards heatTarget) */
  heat: number;
  heatTarget: number;
  /** 0 = on your current path (full glow), 1 = off it (hollow outline, still readable) */
  hollow: number;
  /** the hollow look, made the first time this bubble leaves the path */
  shell?: Sprite;
  /** what the shell is drawn from */
  shellKey: { rim: string; topic: boolean; seed: number };
  halo?: Sprite;
  /** sparks drifting off the busiest bubbles */
  embers?: Sprite[];
}

/**
 * One connector, kept as its own Graphics so its curve is only rebuilt when an end
 * actually moves (a branch opening, a bubble gliding aside). Fading it in or out is
 * just an alpha change. Rebuilding every connector every frame was the main cause of lag.
 */
interface EdgeView {
  g: Graphics;
  pulse: Sprite | null;
  /** what the curve was last built from */
  ax: number;
  ay: number;
  bx: number;
  by: number;
  ra: number;
  rb: number;
  /** the built curve, for placing the travelling pulse */
  sx: number;
  sy: number;
  cx: number;
  cy: number;
  ex: number;
  ey: number;
  width: number;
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
 * calm floating bubbles, curved living connectors, topics that open level by level,
 * and conversations that bloom out of a thought. Pure TypeScript; React mounts it.
 */
export class MapEngine {
  private app = new Application();
  private ready = false;
  private destroyed = false;
  private textures = new BubbleTextures();
  private world = new Container();
  private atmosphere = new Container();
  private dust = new Container();
  private edgesG = new Container();
  private pulsesG = new Container();
  /** hot-zone glows, under every bubble so they never tint a neighbour's text */
  private heatLayer = new Container();
  private nodesLayer = new Container();
  private dynamicLayer = new Container();
  private fxG = new Graphics();
  private views = new Map<string, NodeView>();
  private edgeViews = new Map<string, EdgeView>();
  /** Focus mode: only this topic and everything inside it stays on the map */
  private focusId: string | null = null;
  private focusSet: Set<string> | null = null;
  /** Which bubbles are on the path you're taking (memo, cleared when the trail or graph changes) */
  private pathMemo = new Map<string, boolean>();
  private hollowLook: HollowLook | "off" = MapEngine.readHollowLook();
  private calm = 0;
  /** 0 = full effects; 1 and 2 trade sparkle for smoothness on slower devices */
  private quality = 0;
  private perf = { frames: 0, slow: 0, since: 0 };
  private graph: MapGraph | null = null;
  private pendingCamera: Camera | null = null;
  private cam: Camera = { x: 0, y: 0, scale: 0.5 };
  private lastCam: Camera = { x: 0, y: 0, scale: 1 };
  private velocity = { x: 0, y: 0 };
  private fly: { from: Camera; to: Camera; start: number; dur: number } | null = null;
  private pointers = new Map<number, { x: number; y: number }>();
  private pinch: { dist: number; mid: Point } | null = null;
  private dragged = false;
  private downAt = { x: 0, y: 0 };
  private pressTimer: ReturnType<typeof setTimeout> | undefined;
  /** a long-press just opened a menu, so the tap that ends it does nothing */
  private longPressed = false;
  private lastMove = 0;
  private ripples: Ripple[] = [];
  private selected: string | null = null;
  private openConversation: string | null = null;
  /** topics whose deeper branches are open */
  private expanded = new Set<string>();
  private insets = { right: 0, bottom: 0 };
  private reduceMotion = false;
  private time = 0;
  private lastCameraChange = 0;
  private textRes = 0;
  private stillness = 0;
  private interacted = false;
  /** the last zoom was the person zooming out by hand (not a fly) */
  private handZoomOut = false;
  /** show only thoughts of this type (null: every type) */
  private typeFilter: string | null = null;
  private lastZoomInput = 0;
  /** world-space box around everything showing; the camera stays inside it */
  private bounds = { minX: -1000, maxX: 1000, minY: -1000, maxY: 1000 };

  constructor(
    private host: HTMLElement,
    private cb: EngineCallbacks,
    private opts: EngineOptions,
  ) {}

  async init() {
    this.reduceMotion =
      window.matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.reduceMotion === "1";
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
    this.world.addChild(this.edgesG, this.pulsesG, this.heatLayer, this.nodesLayer, this.dynamicLayer, this.fxG);
    this.buildAtmosphere();

    // Tapping empty space closes an open conversation.
    this.app.stage.eventMode = "static";
    this.app.stage.hitArea = this.app.screen;
    this.app.stage.on("pointertap", (e: FederatedPointerEvent) => {
      if (e.target !== this.app.stage || this.dragged) return;
      if (this.cb.onTap?.(true)) return;
      this.select(null);
    });

    canvas.addEventListener("pointerdown", this.onPointerDown);
    window.addEventListener("pointermove", this.onPointerMove);
    window.addEventListener("pointerup", this.onPointerUp);
    window.addEventListener("pointercancel", this.onPointerUp);
    canvas.addEventListener("wheel", this.onWheel, { passive: false });
    canvas.addEventListener("gesturestart", this.prevent as EventListener);
    canvas.addEventListener("contextmenu", this.prevent as EventListener);

    // Start lighter on modest phones; the frame-rate watch takes it from there.
    const nav = navigator as Navigator & { deviceMemory?: number };
    if ((nav.deviceMemory && nav.deviceMemory <= 4) || (navigator.hardwareConcurrency || 8) <= 4) this.setQuality(1);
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
    canvas.removeEventListener("contextmenu", this.prevent as EventListener);
    clearTimeout(this.pressTimer);
    this.app.destroy(true, { children: true });
    this.textures.destroy();
  }

  // ---------------------------------------------------------------- public API

  /** Replace the whole graph (map mode or follows changed). */
  setGraph(graph: MapGraph, camera: Camera | null, expanded: string[] = [], keepTrail = false) {
    const trail = keepTrail ? this.trailId : null;
    this.graph = graph;
    this.pathMemo.clear();
    this.pendingCamera = camera;
    this.pendingExpanded = expanded;
    this.expanded.clear();
    if (!keepTrail) this.setTrail(null);
    if (this.ready) this.rebuild();
    // Same map reshaped (follows, hidden, favourites): stay at the same level if it's still there.
    if (keepTrail) this.setTrail(trail && graph.nodes.has(trail) ? trail : null);
    if (this.focusId) {
      if (!graph.nodes.has(this.focusId)) this.focusId = null;
      this.focusSet = this.focusId ? this.subtree(this.focusId) : null;
    }
  }

  /**
   * Breadcrumb jump: show one topic's level. Anything opened below it folds away, its own
   * next level opens, and the camera frames it. null goes back to the overview.
   */
  goLevel(id: string | null) {
    const g = this.graph;
    if (!id || !g?.nodes.has(id)) {
      this.resetView();
      return;
    }
    this.select(null);
    this.revealPath(id);
    if (this.expanded.has(id)) this.collapseTopic(id, false);
    const v = this.views.get(id);
    if (!v) return;
    if (hiddenChildren(g, id).length) this.expandTopic(id);
    else this.focusTopic(v);
  }

  /**
   * Coming back to the map (after another tab): show the level you were last on, if it's
   * still on screen. Levels you only zoomed into aren't in the reopened set, so the
   * restore alone would land one level too high.
   */
  restoreTrail(id: string | null) {
    if (!id) return;
    if (this.graph?.nodes.has(id) && this.views.has(id) && this.isShowing(id)) this.setTrail(id);
  }

  private trailId: string | null = null;
  private pendingExpanded: string[] = [];

  /** Open topic levels, in the order they were opened (to restore them later). */
  getExpanded(): string[] {
    return [...this.expanded];
  }
  private setTrail(id: string | null) {
    if (id === this.trailId) return;
    this.trailId = id;
    this.pathMemo.clear();
    this.cb.onTrail?.(id);
  }

  /**
   * Same map, new content (someone posted a thought or reply): add just the new bubbles
   * where they belong, without redrawing anything else.
   */
  mergeGraph(graph: MapGraph) {
    const old = this.graph;
    this.graph = graph;
    this.pathMemo.clear();
    if (this.focusId) this.focusSet = graph.nodes.has(this.focusId) ? this.subtree(this.focusId) : null;
    if (!this.ready || !old) return;
    for (const n of graph.nodes.values()) {
      if (old.nodes.has(n.id) || this.views.has(n.id)) continue;
      if (n.parentId) this.refreshCounts(n.parentId);
      const parentShowing = n.parentId ? this.isShowing(n.parentId) : false;
      if (n.kind === "reply") {
        if (this.openConversation && conversationRoot(graph, n.id) === this.openConversation) {
          // Re-bloom the conversation; existing replies glide to their new spots, the new one pops in.
          this.openBranch(this.openConversation, true);
        }
      } else if (!n.deep || (n.parentId && this.expanded.has(n.parentId))) {
        if (parentShowing) this.revealNodes(n.parentId!, [n], false);
      }
    }
  }

  /**
   * Focus mode: a calm space for one topic. Everything outside it fades away and stops
   * responding, the background quietens, and the topic opens up. null leaves focus.
   */
  setFocus(id: string | null) {
    const g = this.graph;
    if (!g) return;
    if (id && !g.nodes.has(id)) id = null;
    if (id === this.focusId) return;
    this.focusId = id;
    this.focusSet = id ? this.subtree(id) : null;
    if (!id) return;
    this.select(null);
    this.revealPath(id);
    if (hiddenChildren(g, id).length && !this.expanded.has(id)) this.expandTopic(id, false);
    if (extraChildren(g, id).length) this.openMore(id, false);
    const v = this.views.get(id);
    if (v) this.focusTopic(v);
  }

  private subtree(id: string): Set<string> {
    const g = this.graph!;
    const out = new Set<string>();
    const stack = [id];
    while (stack.length) {
      const cur = stack.pop()!;
      if (out.has(cur)) continue;
      out.add(cur);
      stack.push(...(g.nodes.get(cur)?.children ?? []));
    }
    return out;
  }

  /**
   * On the path you're taking: the level you're on, everything inside it, and the levels
   * above it. With no path (the overview) everything counts as on it.
   */
  private onPath(id: string): boolean {
    const trail = this.trailId;
    const g = this.graph;
    if (!trail || !g || this.hollowLook === "off") return true;
    let hit = this.pathMemo.get(id);
    if (hit !== undefined) return hit;
    hit = false;
    for (let n = g.nodes.get(id); n; n = n.parentId ? g.nodes.get(n.parentId) : undefined) {
      if (n.id === trail) {
        hit = true;
        break;
      }
    }
    if (!hit) hit = ancestors(g, trail).includes(id);
    this.pathMemo.set(id, hit);
    return hit;
  }

  /**
   * Which hollow look to use. Preview links can try each with ?hollow=outline|ghost|dashed|off;
   * the choice sticks on this device.
   */
  private static readHollowLook(): HollowLook | "off" {
    if (typeof window === "undefined") return "outline";
    const ok = (v: string | null): v is HollowLook | "off" => v === "off" || HOLLOW_LOOKS.includes(v as HollowLook);
    const q = new URLSearchParams(window.location.search).get("hollow");
    try {
      if (ok(q)) localStorage.setItem("thoughts:hollow", q);
      const saved = localStorage.getItem("thoughts:hollow");
      if (ok(saved)) return saved;
    } catch {}
    return ok(q) ? q : "outline";
  }

  /** Show only one type of thought (question, idea, perspective), or all of them (null). */
  setTypeFilter(type: string | null) {
    this.typeFilter = type;
    const g = this.graph;
    const root = this.selected && g ? g.nodes.get(conversationRoot(g, this.selected)) : undefined;
    if (type && root && this.filteredOut(root)) this.select(null);
  }

  private filteredOut(n: MapNode) {
    return !!this.typeFilter && n.kind === "thought" && !!n.contribution && n.contribution.type !== this.typeFilter;
  }

  /** Activity changed: hot zones brighten or cool down smoothly. */
  refreshHeat() {
    for (const v of this.views.values()) this.applyHeat(v, false);
  }

  /** Votes changed: bubbles smoothly grow or shrink to match. */
  refreshSizes() {
    for (const v of this.views.values()) v.sizeTarget = this.sizeFor(v.node);
  }

  /** Back to the full overview. */
  resetView() {
    this.select(null);
    // Tidy up: fold every opened level away, back to the overview.
    for (const id of [...this.expanded].reverse()) if (this.expanded.has(id)) this.collapseTopic(id, false);
    this.setTrail(null);
    const c = this.overviewCamera();
    this.flyTo(c, c.scale, 800);
  }

  /** The whole map in view, framed in the space between the top and bottom controls. */
  private overviewCamera(): Camera {
    const b = this.bounds;
    const f = this.frame();
    const scale = this.minScale();
    return { x: (b.minX + b.maxX) / 2, y: (b.minY + b.maxY) / 2 - (f.top - f.bottom) / 2 / scale, scale };
  }

  /** Screen space the floating controls cover (map toggle and breadcrumbs above, buttons below). */
  private frame() {
    // Phones: map toggle (with the filter chip) and breadcrumbs. Larger screens add the filter row.
    const phone = (this.host.clientWidth || 1200) < 768;
    return { top: phone ? 84 : 132, bottom: 84 + overMapNavHeight(), side: 12 };
  }

  getCamera(): Camera {
    return { ...(this.fly ? this.fly.to : this.cam) };
  }

  /** Screen space covered by UI (side panel / bottom sheet), so focus lands in the visible part. */
  /** Space the conversation panel covers: a side panel on desktop, a bottom sheet on phones. */
  static panelInsets(view: "none" | "peek" | "thread" | "map") {
    const mobile = window.innerWidth < 768;
    const nav = overMapNavHeight();
    if (view === "none") return { right: 0, bottom: nav };
    // The preview card and the "back to thread" pill sit along the bottom.
    if (view === "peek") return { right: 0, bottom: nav + (mobile ? 250 : 200) };
    if (view === "map") return { right: 0, bottom: nav + 90 };
    return { right: mobile ? 0 : 420, bottom: mobile ? nav + window.innerHeight * 0.62 : 0 };
  }

  setInsets(right: number, bottom: number) {
    if (right === this.insets.right && bottom === this.insets.bottom) return;
    this.insets = { right, bottom };
    const v = this.selected ? this.views.get(this.selected) : undefined;
    if (!v) return;
    const s = this.targetScale();
    if (this.fly) {
      // Already flying to it (the panel opened as a result of the tap): adjust the
      // destination instead of restarting the move, which would stutter.
      this.fly.to = this.clampCamera({ ...this.centerFor(v.base, s), scale: s });
    } else {
      this.flyTo(this.centerFor(v.base, s), s, 450);
    }
  }

  has(id: string) {
    return !!this.graph?.nodes.has(id);
  }

  /** Fly to any node (deep link / search), opening the branches above it first. */
  focus(id: string) {
    const g = this.graph;
    const n = g?.nodes.get(id);
    if (!g || !n) return;
    this.revealPath(n.kind === "reply" ? conversationRoot(g, id) : id);
    if (n.kind === "thought" || n.kind === "reply") {
      this.select(id);
      return;
    }
    const v = this.views.get(id);
    if (!v) return;
    if (hiddenChildren(g, id).length && !this.expanded.has(id)) this.expandTopic(id);
    else this.focusTopic(v);
  }

  /** Select a thought/reply (opens its conversation) or clear the selection. */
  select(id: string | null) {
    if (id === this.selected) return;
    const g = this.graph;
    this.selected = id;
    const convo = id && g ? conversationRoot(g, id) : null;
    const opening = !!convo && convo !== this.openConversation;
    if (convo !== this.openConversation) {
      if (this.openConversation) this.hideBelow(this.openConversation, true);
      this.openConversation = convo;
      if (convo) this.setTrail(g!.nodes.get(convo)?.parentId ?? null);
      if (convo) {
        const n = this.openBranch(convo, false);
        if (n) sound.chime(n, this.reduceMotion ? 0 : 0.14, 0.07);
      }
    }
    if (id) {
      const v = this.views.get(id);
      if (v) {
        this.addRipple(v);
        // The conversation panel is about to open: aim for the space beside it from the start,
        // so the camera never has to change course mid-flight (that read as a jolt).
        this.insets = MapEngine.panelInsets("peek");
        if (opening) {
          // Frame the whole conversation (the thought and its replies) above the preview card.
          const vs = [...this.views.values()].filter(
            (x) => x.bloomTarget > 0 && (x.node.id === convo || (x.node.kind === "reply" && conversationRoot(g!, x.node.id) === convo)),
          );
          const b = bounds(vs.map((x) => ({ x: x.base.x, y: x.base.y, r: x.r * x.sizeTarget })));
          const f = this.frame();
          const w = (this.host.clientWidth || 1200) - this.insets.right - f.side * 2;
          const h = (this.host.clientHeight || 800) - this.insets.bottom - f.top;
          const fit = Math.min(w / (b.maxX - b.minX + 60), h / (b.maxY - b.minY + 60));
          const phone = this.host.clientWidth < 700;
          // Close enough to read the replies; a big conversation spills past the edges (drag to see it).
          const readable = phone ? 0.5 : 0.55;
          const s = clamp(fit, readable, phone ? 0.75 : 0.9);
          const mid = { x: (b.minX + b.maxX) / 2, y: (b.minY + b.maxY) / 2 };
          const k = fit < readable ? 0.45 : 0;
          const at = { x: lerp(mid.x, v.base.x, k), y: lerp(mid.y, v.base.y, k) };
          this.flyTo(this.centerFor(at, s), s, 650);
        } else {
          const s = Math.max(this.targetScale(), 0.45);
          this.flyTo(this.centerFor(v.base, s), s, 500);
        }
      }
    }
    this.cb.onSelect(id);
  }

  /** Keyboard access: arrows pan, +/- zoom, 0 resets, Escape closes. */
  key(e: KeyboardEvent) {
    sound.unlock();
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

  // ---------------------------------------------------------------- scene building

  private buildAtmosphere() {
    const colors = ["#7C3AED", "#A78BFA", "#2DD4BF", "#F472B6", "#60A5FA", "#FBBF24"];
    const rand = rng(42);
    for (let i = 0; i < 14; i++) {
      const s = new Sprite(this.textures.glow(colors[i % colors.length]));
      s.anchor.set(0.5);
      s.alpha = 0.07 + rand() * 0.07;
      s.scale.set(6 + rand() * 6);
      (s as Sprite & { seed: number }).seed = rand() * 100;
      this.atmosphere.addChild(s);
    }
    for (let i = 0; i < 220; i++) {
      const s = new Sprite(this.textures.glow("#C4B5FD"));
      s.anchor.set(0.5);
      s.scale.set(0.03 + rand() * 0.05);
      s.alpha = 0.15 + rand() * 0.4;
      (s as Sprite & { seed: number }).seed = rand() * 100;
      this.dust.addChild(s);
    }
  }

  private styleFor(n: MapNode): { style: BubbleStyle; rim: string; eyebrow?: { text: string; color: string } } {
    const topic = topicStyle(n.rootTopicId);
    if (n.kind === "root" || n.kind === "topic") return { style: "topic", rim: topic.color };
    if (n.kind === "more") return { style: "reply", rim: topic.color };
    const c = n.contribution!;
    if (n.kind === "reply" && c.stance) {
      const agree = c.stance === 1;
      const tone = agree ? STANCE_TONE.agree : STANCE_TONE.disagree;
      return { style: "reply", rim: tone, eyebrow: { text: agree ? "AGREES" : "DISAGREES", color: tone } };
    }
    const tone = TYPE_TONE[c.type];
    const style: BubbleStyle = n.kind === "reply" ? (c.type === "question" ? "question" : "reply") : c.type;
    // Vision-deck themes glow in the topic's colour; the type lives in the label.
    const rim = activeTheme().map.thoughtRim === "topic" ? topic.color : tone;
    return { style, rim, eyebrow: { text: TYPE_LABEL[c.type].toUpperCase(), color: tone } };
  }

  private makeView(n: MapNode, dynamic: boolean): NodeView {
    const topic = topicStyle(n.rootTopicId);
    const isTopic = n.kind === "root" || n.kind === "topic" || n.kind === "more";
    const seed = hash(n.id);
    const c = new Container();
    const look = this.styleFor(n);
    const worldMode = this.graph?.mode === "world";
    const res = Math.min(window.devicePixelRatio || 1, 2);

    const fontSize =
      n.kind === "root" ? (worldMode ? 68 : 46) : n.kind === "topic" ? (n.depth > 1 ? 24 : 28) : n.kind === "thought" ? 20 : n.kind === "more" ? 22 : 17;
    const wrap = n.kind === "thought" ? 220 : n.kind === "reply" ? 190 : 400;
    const label = new Text({
      text: isTopic ? (n.fav ? `★ ${n.label}` : n.label) : clip(n.label, 150),
      resolution: res,
      style: {
        fontFamily: isTopic ? this.opts.fonts.sans : this.opts.fonts.serif,
        fontSize,
        fontWeight: isTopic ? "600" : "400",
        fill: 0xffffff,
        align: "center",
        wordWrap: true,
        wordWrapWidth: wrap,
        lineHeight: Math.round(fontSize * (isTopic ? 1.15 : 1.28)),
        letterSpacing: isTopic ? 0.3 : 0,
      },
    });
    label.anchor.set(0.5);

    let eyebrow: Text | undefined;
    if (look.eyebrow) {
      eyebrow = new Text({
        text: (n.fav ? "★ " : "") + this.eyebrowText(n, look.eyebrow.text),
        resolution: res,
        style: { fontFamily: this.opts.fonts.sans, fontSize: n.kind === "reply" ? 10 : 11, fontWeight: "600", fill: hexNum(look.eyebrow.color), letterSpacing: 2 },
      });
      eyebrow.anchor.set(0.5);
    }

    // Topics with deeper branches show how many are waiting inside.
    let badge: Text | undefined;
    const g = this.graph;
    const count = g && isTopic && n.kind !== "more" ? this.countLabel(n.id) : "";
    if (count) {
      badge = new Text({
        text: count,
        resolution: res,
        style: { fontFamily: this.opts.fonts.sans, fontSize: n.kind === "root" ? 20 : 14, fontWeight: "500", fill: 0xffffff, letterSpacing: 0.3 },
      });
      badge.anchor.set(0.5);
      badge.alpha = 0.75;
    }

    // Bubble size follows its content, so long thoughts get room and topics read as territories.
    const textH = label.height + (eyebrow ? 24 : 0) + (badge ? 22 : 0);
    const textR = Math.hypot(label.width / 2, textH / 2);
    const r =
      n.kind === "more"
        ? Math.max(66, textR + 20)
        : n.kind === "root"
        ? Math.max(worldMode ? 230 : 170, textR + 40)
        : n.kind === "topic"
          ? Math.max(n.depth > 1 ? 84 : 98, textR + 28)
          : Math.max(n.kind === "reply" ? 82 : 96, textR + 22);
    if (eyebrow) {
      label.y = 11;
      eyebrow.y = label.y - label.height / 2 - 14;
    }
    if (badge) {
      label.y = -10;
      badge.y = label.height / 2 + 4;
    }

    const bubble = new Sprite(this.textures.get(look.style, look.rim, topic.color, topic.deep, seed));
    bubble.anchor.set(0.5);
    bubble.scale.set(r / TEX_RADIUS);
    c.addChild(bubble);
    c.addChild(label);
    if (eyebrow) c.addChild(eyebrow);
    if (badge) c.addChild(badge);
    c.eventMode = "static";
    c.cursor = "pointer";
    c.hitArea = new Circle(0, 0, r);
    // Hover is for mouse only; on touch it would stick and make bubbles jump.
    c.on("pointerover", (e: FederatedPointerEvent) => {
      if (e.pointerType === "mouse") view.hoverTarget = 1;
    });
    c.on("pointerout", () => (view.hoverTarget = 0));
    c.on("pointertap", () => {
      if (this.longPressed) {
        this.longPressed = false;
        return;
      }
      if (this.dragged) return;
      if (this.cb.onTap?.(false)) return;
      this.onNodeTap(view);
    });
    // Hold a bubble (or right-click it) for its menu: favourite, hide, focus.
    const menuable = n.kind === "root" || n.kind === "topic" || n.kind === "thought";
    if (menuable) {
      c.on("pointerdown", (e: FederatedPointerEvent) => {
        this.longPressed = false;
        clearTimeout(this.pressTimer);
        if (e.button === 2) return;
        const { x, y } = e.global;
        this.pressTimer = setTimeout(() => {
          if (this.dragged || this.pointers.size !== 1) return;
          this.longPressed = true;
          navigator.vibrate?.(12);
          this.cb.onMenu?.(n.id, x, y);
        }, 480);
      });
      c.on("rightdown", (e: FederatedPointerEvent) => {
        clearTimeout(this.pressTimer);
        this.cb.onMenu?.(n.id, e.global.x, e.global.y);
      });
    }

    const rand = rng(seed);
    const view: NodeView = {
      node: n,
      c,
      bubble,
      label,
      eyebrow,
      badge,
      r,
      base: { x: 0, y: 0 },
      home: { x: 0, y: 0 },
      p: { x: 0, y: 0 },
      font: fontSize,
      size: 1,
      sizeTarget: 1,
      phase: rand() * Math.PI * 2,
      freq: 0.7 + rand() * 0.6,
      hover: 0,
      hoverTarget: 0,
      alpha: dynamic ? 1 : 1,
      bloom: dynamic ? 0 : 1,
      bloomTarget: dynamic ? 0 : 1,
      bloomDelay: 0,
      dynamic,
      heat: 0,
      heatTarget: 0,
      hollow: 0,
      shellKey: { rim: look.rim, topic: isTopic, seed },
      fx: 0,
      fy: 0,
    };
    view.size = view.sizeTarget = this.sizeFor(n);
    this.applyHeat(view, true);
    return view;
  }

  /**
   * Hot zones: a soft glow in the topic's colour behind busy topics and conversations,
   * brighter the busier the debate. Replies stay plain; they're already in the spotlight.
   */
  private applyHeat(v: NodeView, instant: boolean) {
    const n = v.node;
    const h = n.kind === "reply" ? 0 : (this.opts.heat?.(n.id) ?? 0);
    v.heatTarget = h;
    if (instant) v.heat = h;
    if (h > 0 && !v.halo) {
      const halo = new Sprite(this.textures.glow(topicStyle(n.rootTopicId).color));
      halo.anchor.set(0.5);
      halo.blendMode = "add";
      halo.eventMode = "none";
      halo.alpha = 0;
      this.heatLayer.addChild(halo);
      v.halo = halo;
    }
    // The busiest few also give off slow sparks, so hot zones read at a glance.
    if (h > 0.6 && !v.embers && !this.reduceMotion) {
      const tex = this.textures.glow("#FFFFFF");
      v.embers = Array.from({ length: n.kind === "thought" ? 3 : 5 }, () => {
        const e = new Sprite(tex);
        e.anchor.set(0.5);
        e.blendMode = "add";
        e.eventMode = "none";
        e.tint = hexNum(topicStyle(n.rootTopicId).color);
        e.alpha = 0;
        this.heatLayer.addChild(e);
        return e;
      });
    }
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
    return clamp(1 + 0.28 * Math.tanh(net / 25) + 0.08 * Math.tanh(total / 60), 0.8, 1.36);
  }

  private rebuild() {
    const g = this.graph!;
    for (const ev of this.edgeViews.values()) {
      ev.g.destroy();
      ev.pulse?.destroy();
    }
    this.edgeViews.clear();
    for (const v of this.views.values()) {
      v.c.destroy({ children: true });
      v.halo?.destroy();
      v.embers?.forEach((e) => e.destroy());
    }
    this.views.clear();
    const keep = this.selected && g.nodes.has(this.selected) ? this.selected : null;
    if (this.selected && !keep) this.cb.onSelect(null);
    this.selected = null;
    this.openConversation = null;

    // Big things underneath small things.
    const order = { root: 0, topic: 1, more: 2, thought: 2, reply: 3 } as const;
    const base = g.layoutIds.map((id) => g.nodes.get(id)!).sort((a, b) => order[a.kind] - order[b.kind]);
    for (const n of base) {
      const v = this.makeView(n, false);
      this.views.set(n.id, v);
      this.nodesLayer.addChild(v.c);
    }

    const radius = new Map([...this.views].map(([id, v]) => [id, v.r * v.size]));
    const f = this.frame();
    const aspect = ((this.host.clientWidth || 1200) - f.side * 2) / Math.max(200, (this.host.clientHeight || 800) - f.top - f.bottom);
    const pos = layoutGraph(g, radius, aspect);
    for (const [id, p] of pos) {
      const v = this.views.get(id)!;
      v.base = { ...p };
      v.home = { ...p };
      v.p = { ...p };
    }
    this.recomputeBounds();

    this.fly = null;
    this.velocity = { x: 0, y: 0 };
    // Re-open the levels that were open last time, instantly, so the saved camera still
    // looks at bubbles rather than the empty space where a branch used to be.
    for (const id of this.pendingExpanded) {
      const n = g.nodes.get(id);
      if (n?.kind === "more") {
        if (n.parentId && this.isShowing(n.parentId) && !this.expanded.has(id)) this.openMore(n.parentId, false, true);
        continue;
      }
      if (!n || this.expanded.has(id) || !this.views.has(id)) continue;
      if (n.parentId && n.deep && !this.expanded.has(n.parentId)) continue;
      this.expandTopic(id, false, true);
    }
    this.pendingExpanded = [];
    for (const v of this.views.values()) v.p = { ...v.base };
    this.cam = this.pendingCamera ?? this.initialCamera();
    this.cam.scale = Math.max(this.cam.scale, this.minScale());
    this.pendingCamera = null;
    if (keep) this.focus(keep);
    this.textRes = 0;
  }

  private recomputeBounds() {
    const all = [...this.views.values()].filter((v) => v.bloomTarget > 0);
    if (!all.length) return;
    const pad = 80;
    this.bounds = {
      minX: Math.min(...all.map((v) => v.base.x - v.r * v.sizeTarget)) - pad,
      maxX: Math.max(...all.map((v) => v.base.x + v.r * v.sizeTarget)) + pad,
      minY: Math.min(...all.map((v) => v.base.y - v.r * v.sizeTarget)) - pad,
      maxY: Math.max(...all.map((v) => v.base.y + v.r * v.sizeTarget)) + pad,
    };
  }

  private initialCamera(): Camera {
    const g = this.graph!;
    const w = this.host.clientWidth || 1200;
    const h = this.host.clientHeight || 800;
    const mobile = w < 700;
    if (g.mode === "world") return this.overviewCamera();
    // Your Map opens on the first interest cluster, with real thoughts readable straight away.
    const first = [...this.views.values()].find((v) => v.node.kind === "root");
    if (!first) return { x: 0, y: 0, scale: 0.6 };
    const cluster = [...this.views.values()].filter((v) => v.node.rootTopicId === first.node.rootTopicId);
    const cb = bounds(cluster.map((v) => ({ x: v.base.x, y: v.base.y, r: v.r })));
    const fit = Math.min(w / (cb.maxX - cb.minX), h / (cb.maxY - cb.minY)) * 1.05;
    const scale = clamp(fit, mobile ? 0.4 : 0.38, 0.8);
    return { x: (cb.minX + cb.maxX) / 2, y: (cb.minY + cb.maxY) / 2, scale };
  }

  // ---------------------------------------------------------------- branches (topics and conversations)

  private isShowing(id: string) {
    const v = this.views.get(id);
    return !!v && v.bloomTarget > 0;
  }

  private ensureView(n: MapNode): NodeView {
    let v = this.views.get(n.id);
    if (!v) {
      v = this.makeView(n, true);
      v.c.visible = false;
      this.views.set(n.id, v);
      (n.kind === "reply" ? this.dynamicLayer : this.nodesLayer).addChild(v.c);
    }
    return v;
  }

  /** Open a topic's next level: its deeper subtopics and their thoughts bloom out. */
  private expandTopic(id: string, fly = true, instant = false) {
    const g = this.graph!;
    const kids = hiddenChildren(g, id);
    if (!kids.length) return 0;
    this.expanded.add(id);
    this.setTrail(id);
    this.revealNodes(id, kids, instant);
    const v = this.views.get(id)!;

    if (fly) this.flyToBranch(v, kids.map((k) => this.views.get(k.id)!));
    return kids.length;
  }

  private collapseTopic(id: string, updateTrail = true) {
    const n = this.graph!.nodes.get(id);
    if (n?.kind === "more") {
      this.closeMore(n.parentId!);
      return;
    }
    this.expanded.delete(id);
    if (updateTrail) this.setTrail(n?.parentId ?? null);
    this.hideBelow(id, false);
  }

  /** A topic's plain-English count, e.g. "12 thoughts" (real counts, everything inside it). */
  private countLabel(id: string): string {
    const g = this.graph;
    if (!g) return "";
    let thoughts = 0;
    const stack = [id];
    while (stack.length) {
      const n = g.nodes.get(stack.pop()!);
      if (!n) continue;
      if (n.kind === "thought") thoughts++;
      else if (n.kind === "root" || n.kind === "topic") stack.push(...n.children);
    }
    return thoughts ? `${thoughts} thought${thoughts === 1 ? "" : "s"}` : "";
  }

  /** A thought's small label: its type, and how many replies it has (real count). */
  private eyebrowText(n: MapNode, base: string): string {
    if (n.kind !== "thought" || !this.graph) return base;
    let replies = 0;
    const stack = [...n.children];
    while (stack.length) {
      const c = this.graph.nodes.get(stack.pop()!);
      if (c?.kind !== "reply") continue;
      replies++;
      stack.push(...c.children);
    }
    return replies ? `${base} · ${replies} ${replies === 1 ? "REPLY" : "REPLIES"}` : base;
  }

  /** "+N more": the quieter branches of a level bloom out and the bubble steps aside. */
  private openMore(parentId: string, fly = true, instant = false) {
    const g = this.graph!;
    const moreId = `${parentId}::more`;
    const extras = extraChildren(g, parentId);
    const parent = this.views.get(parentId);
    if (!extras.length || !parent || this.expanded.has(moreId)) return;
    this.expanded.add(moreId);
    const mv = this.views.get(moreId);
    if (mv) {
      mv.dynamic = true;
      mv.bloom = instant ? 0 : Math.max(mv.bloom, 0.999);
      mv.bloomTarget = 0;
      mv.bloomDelay = this.time;
    }
    this.setTrail(parentId);
    this.revealNodes(parentId, extras, instant);
    if (fly) this.flyToBranch(parent, extras.map((k) => this.views.get(k.id)!));
  }

  /** Fold a level's quieter branches back behind its "+N more". */
  private closeMore(parentId: string) {
    const moreId = `${parentId}::more`;
    if (!this.expanded.has(moreId)) return;
    this.expanded.delete(moreId);
    const g = this.graph!;
    for (const k of extraChildren(g, parentId)) {
      const v = this.views.get(k.id);
      if (v && v.bloomTarget > 0) {
        v.bloomTarget = 0;
        v.bloomDelay = this.time;
      }
      if (this.expanded.has(k.id)) this.collapseTopic(k.id, false);
      this.hideBelow(k.id, false);
    }
    const mv = this.views.get(moreId);
    if (mv && this.isShowing(parentId)) {
      mv.bloomTarget = 1;
      mv.bloomDelay = this.time;
    }
    this.settle(new Set(), new Set());
  }

  /** Make sure a node is on the map: open every level above it (and any "+N more" it sits behind). */
  private revealPath(id: string) {
    const g = this.graph!;
    const chain = [...ancestors(g, id), id];
    chain.forEach((a, i) => {
      const an = g.nodes.get(a);
      if (!an) return;
      if (an.extra && an.parentId) this.openMore(an.parentId, false);
      const last = i === chain.length - 1;
      if (!last && (an.kind === "topic" || an.kind === "root") && hiddenChildren(g, a).length && !this.expanded.has(a)) {
        this.expandTopic(a, false);
      }
    });
  }

  /** New content: update the counts on every bubble above it ("12 thoughts", "3 replies"). */
  private refreshCounts(id: string) {
    const g = this.graph!;
    for (let n = g.nodes.get(id); n; n = n.parentId ? g.nodes.get(n.parentId) : undefined) {
      const v = this.views.get(n.id);
      if (!v) continue;
      if (v.badge && (n.kind === "root" || n.kind === "topic")) v.badge.text = this.countLabel(n.id);
      const base = this.styleFor(n).eyebrow?.text;
      if (v.eyebrow && base) v.eyebrow.text = (n.fav ? "★ " : "") + this.eyebrowText(n, base);
    }
  }

  /** Open a thought's whole conversation (all reply levels). Returns how many replies. */
  private openBranch(rootId: string, keepExisting: boolean): number {
    const g = this.graph!;
    const v = this.views.get(rootId);
    if (!v) return 0;
    const stack = [...g.nodes.get(rootId)!.children];
    while (stack.length) {
      const n = g.nodes.get(stack.shift()!)!;
      if (n.kind !== "reply") continue;
      this.ensureView(n);
      stack.push(...n.children);
    }
    const parent = v.node.parentId ? this.views.get(v.node.parentId) : undefined;
    const radius = new Map([...this.views].map(([id, x]) => [id, x.r * x.sizeTarget]));
    const pos = bloomPositions(g, rootId, v.base, parent?.base ?? { x: v.base.x - 1, y: v.base.y }, radius);
    const ids = [...pos.keys()];
    let i = 0;
    for (const id of ids) {
      const rv = this.views.get(id)!;
      const wasOpen = rv.bloomTarget > 0 && rv.bloom > 0.5;
      rv.base = { ...pos.get(id)! };
      rv.home = { ...pos.get(id)! };
      rv.bloomTarget = 1;
      rv.c.visible = true;
      if (keepExisting && wasOpen) continue; // glides to its new spot
      rv.p = { ...v.p };
      rv.bloom = 0;
      rv.bloomDelay = this.time + (this.reduceMotion ? 0 : 120 + i++ * 70);
    }
    this.settle(new Set([rootId]), new Set(ids));
    return ids.length;
  }

  /** Show some children of a parent, fanned outward and pushed clear of everything else. */
  private revealNodes(parentId: string, kids: MapNode[], instant: boolean) {
    const parent = this.views.get(parentId);
    if (!parent) return;
    const grand = parent.node.parentId ? this.views.get(parent.node.parentId) : undefined;
    const away = grand ? Math.atan2(parent.base.y - grand.base.y, parent.base.x - grand.base.x) : rng(hash(parentId))() * Math.PI * 2;
    const views = kids.map((k) => this.ensureView(k));
    const n = views.length;
    // A territory opens all the way round; deeper levels fan away from where they came from.
    const span = grand ? Math.min(Math.PI * 1.4, 0.8 * Math.max(1, n)) : n > 1 ? (Math.PI * 2 * (n - 1)) / n : 0;
    const pos = new Map<string, Point>();
    views.forEach((kv, i) => {
      const a = n > 1 ? away - span / 2 + (span / (n - 1)) * i : away;
      const stagger = kv.node.kind === "thought" && i % 2 ? kv.r * 0.6 : 0;
      const d = parent.r + kv.r * kv.sizeTarget + 90 + stagger;
      pos.set(kv.node.id, { x: parent.base.x + Math.cos(a) * d, y: parent.base.y + Math.sin(a) * d });
    });
    let i = 0;
    for (const kv of views) {
      kv.base = { ...pos.get(kv.node.id)! };
      kv.home = { ...pos.get(kv.node.id)! };
      kv.bloomTarget = 1;
      kv.c.visible = true;
      kv.p = { ...parent.p };
      kv.bloom = instant ? 1 : 0;
      kv.bloomDelay = this.time + (this.reduceMotion || instant ? 0 : 80 + i++ * 60);
    }
    if (!instant && n) sound.chime(Math.min(n, 6), 0.08, 0.06);
    this.settle(new Set([parentId]), new Set(views.map((v) => v.node.id)));
  }

  /**
   * Make room: everything showing is relaxed until nothing overlaps. Newly opened bubbles
   * stay close to their parent and the neighbours step aside (gliding, not jumping); every
   * bubble is pulled gently towards its home, so neighbours drift back once a branch closes.
   */
  private settle(pinned: Set<string>, fresh: Set<string>) {
    const vs = [...this.views.values()].filter((v) => v.bloomTarget > 0);
    const n = vs.length;
    const P = vs.map((v) => ({ x: v.base.x, y: v.base.y }));
    const H = vs.map((v) => v.home);
    const R = vs.map((v) => v.r * v.sizeTarget);
    const W = vs.map((v) => (pinned.has(v.node.id) ? 0 : fresh.has(v.node.id) ? 0.35 : 1));
    const F = vs.map((v) => fresh.has(v.node.id));
    const PAD = 34;
    for (let iter = 0; iter < 260; iter++) {
      const pull = iter < 170 ? 0.05 : 0;
      if (pull) {
        for (let i = 0; i < n; i++) {
          if (!W[i]) continue;
          P[i].x += (H[i].x - P[i].x) * pull;
          P[i].y += (H[i].y - P[i].y) * pull;
        }
      }
      let clash = false;
      for (let i = 0; i < n; i++) {
        for (let j = i + 1; j < n; j++) {
          const wt = W[i] + W[j];
          if (!wt) continue;
          const dx = P[j].x - P[i].x;
          const dy = P[j].y - P[i].y;
          const min = R[i] + R[j] + (F[i] && F[j] ? PAD * 0.75 : PAD);
          if (Math.abs(dx) >= min || Math.abs(dy) >= min) continue;
          const d2 = dx * dx + dy * dy;
          if (d2 >= min * min) continue;
          clash = true;
          const d = Math.sqrt(d2) || 0.01;
          const push = (min - d) * 0.6;
          const ux = d2 ? dx / d : Math.cos(i + j);
          const uy = d2 ? dy / d : Math.sin(i + j);
          P[i].x -= ux * push * (W[i] / wt);
          P[i].y -= uy * push * (W[i] / wt);
          P[j].x += ux * push * (W[j] / wt);
          P[j].y += uy * push * (W[j] / wt);
        }
      }
      if (!clash && !pull) break;
    }
    vs.forEach((v, i) => (v.base = P[i]));
    this.recomputeBounds();
  }

  /** Hide every on-demand bubble below a node (replies, or deeper topics and their thoughts). */
  private hideBelow(id: string, repliesOnly: boolean) {
    const g = this.graph!;
    const stack = [...(g.nodes.get(id)?.children ?? [])];
    while (stack.length) {
      const cid = stack.pop()!;
      const n = g.nodes.get(cid);
      if (!n || !n.deep) continue;
      if (repliesOnly && n.kind !== "reply") continue;
      const v = this.views.get(cid);
      if (v && v.bloomTarget > 0) {
        v.bloomTarget = 0;
        v.bloomDelay = this.time;
      }
      if (n.kind !== "reply" && this.expanded.has(cid)) {
        this.expanded.delete(cid);

      }
      if (this.openConversation === cid) {
        this.openConversation = null;
        if (this.selected) {
          this.selected = null;
          this.cb.onSelect(null);
        }
      }
      stack.push(...n.children);
    }
    this.settle(new Set(), new Set());
  }

  // ---------------------------------------------------------------- interactions

  private onNodeTap(v: NodeView) {
    const k = v.node.kind;
    sound.pop(k === "root" ? 0 : k === "topic" ? 1 : k === "thought" ? 2 : 3);
    if (k === "thought" || k === "reply") {
      this.select(v.node.id);
      return;
    }
    this.select(null);
    this.addRipple(v);
    if (k === "more") {
      this.openMore(v.node.parentId!);
      return;
    }
    const g = this.graph!;
    const hasHidden = hiddenChildren(g, v.node.id).length > 0;
    if (hasHidden && !this.expanded.has(v.node.id)) this.expandTopic(v.node.id);
    else if (hasHidden) this.collapseTopic(v.node.id);
    else this.focusTopic(v);
  }

  /** Zoom so a topic and its showing branches fill the view. */
  private focusTopic(v: NodeView) {
    this.setTrail(v.node.id);
    const kids = v.node.children.map((id) => this.views.get(id)!).filter((c) => c && c.bloomTarget > 0 && c.node.kind !== "reply");
    this.flyToBranch(v, kids);
  }

  private flyToBranch(v: NodeView, kids: NodeView[]) {
    const pts = [v, ...kids].map((x) => ({ x: x.base.x, y: x.base.y, r: x.r }));
    const b = bounds(pts);
    const w = this.host.clientWidth;
    const h = this.host.clientHeight;
    const fit = Math.min(w / (b.maxX - b.minX + 160), h / (b.maxY - b.minY + 160));
    // When thoughts open, get close enough to read them, even if a few spill off the edge
    // of a phone screen (drag to see them); otherwise the bubbles look empty.
    const readable = kids.some((k) => k.node.kind === "thought") ? 0.48 : 0.3;
    const scale = clamp(fit, Math.max(this.minScale(), readable), 0.8);
    const center = { x: (b.minX + b.maxX) / 2, y: (b.minY + b.maxY) / 2 };
    if (fit < readable) {
      // Lean towards the topic itself so you can see where you are.
      center.x = lerp(center.x, v.base.x, 0.35);
      center.y = lerp(center.y, v.base.y, 0.35);
    }
    this.flyTo(center, scale, 750);
  }

  private addRipple(v: NodeView) {
    if (this.reduceMotion) return;
    const color = v.node.contribution ? TYPE_TONE[v.node.contribution.type] : topicStyle(v.node.rootTopicId).color;
    this.ripples.push({ x: v.p.x, y: v.p.y, r: v.r * v.size, color: hexNum(color), start: this.time });
  }

  private targetScale() {
    return this.fly ? this.fly.to.scale : this.cam.scale;
  }

  /** Camera centre that puts a world point in the middle of the unobstructed area. */
  private centerFor(p: Point, scale: number): Point {
    // The floating controls along the top cover a strip too.
    const top = this.frame().top;
    return { x: p.x + this.insets.right / 2 / scale, y: p.y + (this.insets.bottom - top) / 2 / scale };
  }

  /** Furthest zoom-out: the whole map fits on screen, and no further. */
  private minScale() {
    const w = this.host.clientWidth || 1200;
    const h = this.host.clientHeight || 800;
    const b = this.bounds;
    const f = this.frame();
    const fw = Math.max(w * 0.6, w - f.side * 2);
    const fh = Math.max(h * 0.6, h - f.top - f.bottom);
    return Math.max(ABS_MIN_SCALE, Math.min(fw / (b.maxX - b.minX), fh / (b.maxY - b.minY)));
  }

  /** Keep the camera over the map so the screen never drifts into empty space. */
  private clampCamera(c: Camera): Camera {
    const w = this.host.clientWidth || 1200;
    const h = this.host.clientHeight || 800;
    const b = this.bounds;
    const s = c.scale;
    const ax = (lo: number, hi: number, half: number, v: number, extra: number) => {
      let a = lo + half;
      let b = hi - half + extra;
      // Map smaller than the screen (fully zoomed out): it can still slide around inside it.
      if (a > b) [a, b] = [b, a];
      // A little give past the edges, so a drag always moves the map.
      const give = half * 0.35;
      return clamp(v, a - give, b + give);
    };
    return {
      scale: s,
      x: ax(b.minX, b.maxX, w / 2 / s, c.x, this.insets.right / s),
      y: ax(b.minY, b.maxY, h / 2 / s, c.y, this.insets.bottom / s),
    };
  }

  private flyTo(center: Point, scale: number, dur: number) {
    this.handZoomOut = false;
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
    sound.unlock();
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.pointers.size === 1) {
      this.dragged = false;
      this.downAt = { x: e.clientX, y: e.clientY };
      // Grabbing the map stops momentum, but a tap shouldn't cancel a fly that's already going.
      this.velocity = { x: 0, y: 0 };
    } else if (this.pointers.size === 2) {
      this.dragged = true; // a pinch is never a tap
      this.fly = null;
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
      if (!this.dragged && Math.hypot(cur.x - this.downAt.x, cur.y - this.downAt.y) > 8) {
        this.dragged = true;
        this.fly = null;
        this.markInteract();
      }
      if (!this.dragged) return;
      this.cam.x -= dx / this.cam.scale;
      this.cam.y -= dy / this.cam.scale;
      const dt = Math.max(1, now - this.lastMove);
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
    clearTimeout(this.pressTimer);
    if (!this.pointers.delete(e.pointerId)) return;
    if (this.pointers.size < 2) this.pinch = null;
    if (this.pointers.size === 1) {
      const [p] = [...this.pointers.values()];
      this.downAt = p;
      this.velocity = { x: 0, y: 0 };
    }
    if (this.pointers.size === 0 && (performance.now() - this.lastMove > 80 || this.reduceMotion || !this.dragged)) {
      this.velocity = { x: 0, y: 0 };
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
    if (factor !== 1) this.handZoomOut = factor < 1;
    this.lastZoomInput = this.time;
    this.cam.scale = clamp(this.cam.scale * factor, this.minScale(), MAX_SCALE);
    this.cam.x = before.x - (screen.x - w / 2) / this.cam.scale;
    this.cam.y = before.y - (screen.y - h / 2) / this.cam.scale;
  }

  /**
   * Zoomed all the way out by hand (pinch or scroll) with levels open: fold them away so the
   * overview is just the topics again, and frame it.
   */
  private foldWhenZoomedOut(t: number) {
    if (this.graph?.mode !== "world" || !this.expanded.size || this.fly || this.pointers.size) return;
    if (this.selected || this.focusId || !this.handZoomOut) return;
    // Wait until the pinch or scroll has really finished (scrolling on at the limit moves nothing).
    if (t - this.lastCameraChange < 350 || t - this.lastZoomInput < 450 || this.cam.scale > this.minScale() * 1.04) return;
    this.resetView();
  }

  private toWorld(s: Point): Point {
    const w = this.app.screen.width;
    const h = this.app.screen.height;
    return { x: this.cam.x + (s.x - w / 2) / this.cam.scale, y: this.cam.y + (s.y - h / 2) / this.cam.scale };
  }

  // ---------------------------------------------------------------- frame loop

  private update(dtMs: number) {
    this.watchFrameRate(dtMs);
    const dt = Math.min(dtMs, 50);
    this.time += dt;
    const t = this.time;
    const w = this.app.screen.width;
    const h = this.app.screen.height;

    if (this.fly) {
      const k = clamp((t - this.fly.start) / this.fly.dur, 0, 1);
      const e = easeInOutCubic(k);
      const { from, to } = this.fly;
      this.cam.scale = Math.exp(lerp(Math.log(from.scale), Math.log(to.scale), e));
      this.cam.x = lerp(from.x, to.x, e);
      this.cam.y = lerp(from.y, to.y, e);
      if (k >= 1) this.fly = null;
    } else if (this.pointers.size === 0 && (Math.abs(this.velocity.x) > 0.005 || Math.abs(this.velocity.y) > 0.005)) {
      this.cam.x -= (this.velocity.x * dt) / this.cam.scale;
      this.cam.y -= (this.velocity.y * dt) / this.cam.scale;
      const decay = Math.pow(0.94, dt / 16.7);
      this.velocity.x *= decay;
      this.velocity.y *= decay;
    }
    if (!this.fly) {
      this.cam.scale = Math.max(this.cam.scale, this.minScale());
      const c = this.clampCamera(this.cam);
      if (c.x !== this.cam.x) this.velocity.x = 0;
      if (c.y !== this.cam.y) this.velocity.y = 0;
      this.cam = c;
    }

    this.foldWhenZoomedOut(t);

    const moved =
      Math.hypot(this.cam.x - this.lastCam.x, this.cam.y - this.lastCam.y) * this.cam.scale +
      Math.abs(Math.log(this.cam.scale / this.lastCam.scale)) * 600;
    if (moved > 0.05) this.lastCameraChange = t;
    sound.roam(moved / dt);
    this.lastCam = { ...this.cam };

    const s = this.cam.scale;
    this.world.scale.set(s);
    this.world.position.set(w / 2 - this.cam.x * s, h / 2 - this.cam.y * s);

    // Focus mode quietens the background.
    this.calm = lerp(this.calm, this.focusId ? 1 : 0, 1 - Math.pow(0.95, dt / 16.7));
    this.atmosphere.alpha = 1 - 0.65 * this.calm;
    this.dust.alpha = 1 - 0.8 * this.calm;
    for (const child of this.atmosphere.children) {
      const sp = child as Sprite & { seed: number };
      const drift = this.reduceMotion ? 0 : Math.sin(t * 0.00005 + sp.seed) * 120;
      sp.x = ((sp.seed * 997) % 4000) - 2000 - this.cam.x * 0.08 + drift + w / 2;
      sp.y = ((sp.seed * 613) % 3000) - 1500 - this.cam.y * 0.08 + h / 2;
    }
    for (const child of this.dust.children) {
      const sp = child as Sprite & { seed: number };
      const drift = this.reduceMotion ? 0 : t * 0.004 * (0.5 + (sp.seed % 1));
      sp.x = mod(((sp.seed * 7919) % 3000) - this.cam.x * 0.25 * Math.min(1, s * 2) + drift, w + 40) - 20;
      sp.y = mod(((sp.seed * 104729) % 3000) - this.cam.y * 0.25 * Math.min(1, s * 2) - drift * 0.4, h + 40) - 20;
    }

    const margin = 260 / s;
    const view = {
      minX: this.cam.x - w / 2 / s - margin,
      maxX: this.cam.x + w / 2 / s + margin,
      minY: this.cam.y - h / 2 / s - margin,
      maxY: this.cam.y + h / 2 / s + margin,
    };

    // Text is re-rendered for sharpness only once the camera has fully settled.
    const settled = !this.fly && this.pointers.size === 0 && t - this.lastCameraChange > 300;
    if (settled) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const want = clamp(Math.ceil(dpr * s * 1.15 * 2) / 2, 0.5, this.quality ? 2 : 3);
      if (!this.textRes || want / this.textRes > 1.4 || this.textRes / want > 1.8) this.textRes = want;
    }
    // Re-rendering text is costly; spread it over frames so stopping a zoom never stutters.
    let resBudget = this.quality ? 2 : 4;

    const spot = this.openConversation;
    const motion = this.reduceMotion ? 0 : 1;
    // While the camera moves or a conversation is open, the whole scene eases to a stop:
    // drifting bubbles under a moving camera read as shaking.
    const camMoving = !!this.fly || this.pointers.size > 0 || t - this.lastCameraChange < 250;
    const wantStill = camMoving || !!this.openConversation ? 1 : 0;
    this.stillness = lerp(this.stillness, wantStill, 1 - Math.pow(wantStill ? 0.9 : 0.985, dt / 16.7));
    // Float is capped in screen pixels so zoomed-in bubbles drift gently instead of wobbling.
    const floatCap = 2.5 / s;

    for (const v of this.views.values()) {
      const n = v.node;

      // Appear / disappear for on-demand bubbles.
      if (v.dynamic) {
        if (t >= v.bloomDelay) {
          const speed = dt / 420;
          // Grow towards 1 or shrink towards 0; once there, hold still (no flip-flopping at 1).
          if (v.bloomTarget > 0) v.bloom = Math.min(1, v.bloom + speed);
          else v.bloom = Math.max(0, v.bloom - speed * 1.8);
        }
        if (v.bloom <= 0 && v.bloomTarget === 0) {
          v.c.visible = false;
          if (v.halo) v.halo.visible = false;
          v.embers?.forEach((e) => (e.visible = false));
          continue;
        }
      }

      // Semantic zoom: everything is present even zoomed out; detail brightens as you get closer.
      let target = 1;
      if (n.kind === "topic") target = 0.75 + 0.25 * smoothstep(0.1, 0.25, s);
      if (n.kind === "thought") target = 0.55 + 0.45 * smoothstep(0.15, 0.35, s);
      const inConvo = !!spot && (n.id === spot || (n.kind === "reply" && conversationRoot(this.graph!, n.id) === spot));
      if (spot && !inConvo) target *= n.kind === "root" ? 0.55 : 0.3;
      if (this.focusSet && !this.focusSet.has(n.id)) target = 0;
      if (this.filteredOut(n)) target = 0;
      v.alpha = lerp(v.alpha, target, 1 - Math.pow(0.82, dt / 16.7));
      // Hover only counts while the map is at rest, so bubbles sliding under a still
      // cursor (during a fly or drag) don't pulse.
      v.hover = lerp(v.hover, camMoving ? 0 : v.hoverTarget, 1 - Math.pow(0.85, dt / 16.7));
      v.size = lerp(v.size, v.sizeTarget, 1 - Math.pow(0.88, dt / 16.7));
      // Off your path: ease into the hollow look (and back when you step onto it).
      v.hollow = lerp(v.hollow, this.onPath(n.id) ? 0 : 1, 1 - Math.pow(0.9, dt / 16.7));
      if (v.hollow < 0.002) v.hollow = 0;

      // Calm float; the open conversation holds still so it's easy to read.
      const amp = Math.min(n.kind === "root" ? 7 : 5, floatCap) * motion * (1 - this.stillness);
      const fx = Math.sin(t * 0.00045 * v.freq + v.phase) * amp;
      const fy = Math.cos(t * 0.00038 * v.freq + v.phase * 1.7) * amp;
      const tx = v.base.x + fx;
      const ty = v.base.y + fy;
      v.fx = fx;
      v.fy = fy;
      if (v.dynamic && n.parentId) {
        const parent = this.views.get(n.parentId);
        const from = parent ? parent.p : v.p;
        if (v.bloom < 1) {
          const e = easeOutCubic(v.bloom); // glide out, no bounce
          v.p.x = lerp(from.x, tx, e);
          v.p.y = lerp(from.y, ty, e);
        } else {
          // Glide (not jump) when a branch re-arranges.
          v.p.x = lerp(v.p.x, tx, 1 - Math.pow(0.85, dt / 16.7));
          v.p.y = lerp(v.p.y, ty, 1 - Math.pow(0.85, dt / 16.7));
        }
      } else {
        // Base bubbles glide when a neighbour makes room.
        v.p.x = lerp(v.p.x, tx, 1 - Math.pow(0.88, dt / 16.7));
        v.p.y = lerp(v.p.y, ty, 1 - Math.pow(0.88, dt / 16.7));
      }

      const R = v.r * v.size;
      const onScreen = v.p.x + R > view.minX && v.p.x - R < view.minX + (view.maxX - view.minX) && v.p.y + R > view.minY && v.p.y - R < view.maxY;
      const visible = onScreen && v.alpha > 0.02;
      v.c.visible = visible;
      if (v.halo && !visible) v.halo.visible = false;
      if (v.embers && !visible) v.embers.forEach((e) => (e.visible = false));
      if (!visible) continue;

      const pop = v.dynamic ? 0.6 + 0.4 * easeOutCubic(v.bloom) : 1;
      v.c.position.set(v.p.x, v.p.y);
      // No size jump on select, and only a whisper of growth on hover.
      // Hollow bubbles step back a touch, so the path reads as the foreground.
      v.c.scale.set(pop * v.size * (1 + 0.02 * v.hover) * (1 - 0.06 * v.hollow));
      v.c.alpha = v.alpha * (v.dynamic ? Math.min(1, v.bloom * 1.5) : 1);
      v.c.eventMode = v.c.alpha > 0.4 ? "static" : "none";
      if (this.focusSet && !this.focusSet.has(n.id)) v.c.eventMode = "none";

      // Free-flowing shape: the bubble (not its text) slowly turns and stretches.
      const m = motion * (1 - this.stillness);
      v.bubble.rotation = Math.sin(t * 0.00021 * v.freq + v.phase) * 0.09 * m;
      const stretch = Math.sin(t * 0.00033 * v.freq + v.phase * 2.3) * 0.025 * m;
      const base = v.r / TEX_RADIUS;
      v.bubble.scale.set(base * (1 + stretch), base * (1 - stretch));
      if (v.hollow > 0 && !v.shell && this.hollowLook !== "off") {
        const k = v.shellKey;
        v.shell = new Sprite(this.textures.hollow(this.hollowLook, k.rim, k.topic, k.seed));
        v.shell.anchor.set(0.5);
        v.c.addChildAt(v.shell, 1);
      }
      if (v.shell) {
        v.shell.visible = v.hollow > 0;
        v.shell.alpha = v.hollow;
        v.shell.rotation = v.bubble.rotation;
        v.shell.scale.copyFrom(v.bubble.scale);
      }
      v.bubble.alpha = 1 - v.hollow;
      v.bubble.visible = v.hollow < 1 - 0.002;

      const legible = n.kind === "root" ? 1 : smoothstep(6.5, 9.5, v.font * s);
      // Off-path text stays readable, just quieter.
      const quiet = 1 - 0.3 * v.hollow;
      v.label.alpha = smoothstep(0.35, 0.8, v.alpha) * legible * quiet;
      if (v.eyebrow) v.eyebrow.alpha = v.label.alpha;
      if (v.badge) v.badge.alpha = 0.75 * smoothstep(0.35, 0.8, v.alpha) * (n.kind === "root" ? 1 : legible) * quiet;
      // Territory names stay readable at any zoom, like region names on a map.
      if (n.kind === "root") {
        const k = Math.max(1, 15 / (v.font * s * v.c.scale.x));
        v.label.scale.set(k);
        if (v.badge) v.badge.scale.set(k);
      }

      if (v.halo) {
        v.heat = lerp(v.heat, v.heatTarget, 1 - Math.pow(0.97, dt / 16.7));
        // A slow breath, like embers; still for reduced motion.
        const breath = 0.82 + 0.18 * Math.sin(t * 0.0011 * v.freq + v.phase) * motion;
        v.halo.alpha = v.c.alpha * v.heat * breath * (n.kind === "thought" ? 0.55 : 0.8) * (1 - v.hollow);
        // The glow reaches past the bubble's edge, wider the hotter it is.
        v.halo.position.set(v.p.x, v.p.y);
        // Zoomed out, topic glows spread wider so hot zones read across the whole map.
        const spread = n.kind === "thought" ? 1 : lerp(2.4, 1, smoothstep(0.08, 0.4, s));
        v.halo.scale.set(v.c.scale.x * spread * ((v.r * (1.45 + 0.35 * v.heat)) / 64) * (1 + 0.04 * (breath - 0.82) * motion));
        v.halo.visible = v.halo.alpha > 0.01;
      }
      if (v.embers && this.quality === 0) {
        // Each spark rises from the rim, drifts outward and fades, then starts again.
        const R = v.r * v.c.scale.x;
        const strength = smoothstep(0.55, 0.9, v.heat) * v.c.alpha * (1 - v.hollow);
        const dot = Math.max(3 / s, R * 0.05) / 64;
        v.embers.forEach((e, i) => {
          const period = 4200 + i * 730;
          const k = mod(t + v.phase * 1000 + i * 1900, period) / period;
          const a = v.phase + i * 2.39996 + k * 0.5;
          const dist = R * (0.95 + 0.45 * k);
          e.position.set(v.p.x + Math.cos(a) * dist, v.p.y + Math.sin(a) * dist - R * 0.35 * k);
          e.scale.set(dot * (1 - 0.4 * k));
          e.alpha = strength * Math.sin(Math.PI * k) * 0.9;
          e.visible = e.alpha > 0.01;
        });
      }

      if (settled && resBudget > 0 && v.label.alpha > 0.05 && v.label.resolution !== this.textRes) {
        v.label.resolution = this.textRes;
        if (v.eyebrow) v.eyebrow.resolution = this.textRes;
        resBudget--;
      }
    }

    this.drawEdges(view);
    this.drawFx();
  }

  private drawEdges(view: { minX: number; maxX: number; minY: number; maxY: number }) {
    if (!this.graph) return;
    const lineK = activeTheme().map.edgeLine;
    const t = this.time;
    const s = this.cam.scale;
    // How far an end may drift before its curve is rebuilt: under a pixel on screen,
    // and hidden anyway because connectors start just inside each bubble.
    const tol = Math.max(0.6, 0.8 / s);
    const pulses = !this.reduceMotion && this.quality < 2 && !this.focusId;
    for (const e of this.graph.edges) {
      const id = `${e.from}>${e.to}`;
      let ev = this.edgeViews.get(id);
      const a = this.views.get(e.from);
      const b = this.views.get(e.to);
      const vis = a && b ? Math.min(this.presence(a), this.presence(b)) : 0;
      if (!a || !b || vis < 0.03) {
        if (ev) {
          ev.g.visible = false;
          if (ev.pulse) ev.pulse.visible = false;
        }
        continue;
      }
      const ax = a.p.x - a.fx;
      const ay = a.p.y - a.fy;
      const bx = b.p.x - b.fx;
      const by = b.p.y - b.fy;
      const off =
        Math.max(ax, bx) < view.minX || Math.min(ax, bx) > view.maxX || Math.max(ay, by) < view.minY || Math.min(ay, by) > view.maxY;
      if (off) {
        if (ev) {
          ev.g.visible = false;
          if (ev.pulse) ev.pulse.visible = false;
        }
        continue;
      }
      const ra = a.r * a.size * this.pop(a) * 0.9;
      const rb = b.r * b.size * this.pop(b) * 0.9;
      const stance = b.node.contribution?.stance;
      const colorHex = stance === 1 ? STANCE_TONE.agree : stance === -1 ? STANCE_TONE.disagree : topicStyle(b.node.rootTopicId).color;
      const color = hexNum(colorHex);
      if (!ev) {
        const g = new Graphics();
        this.edgesG.addChild(g);
        ev = { g, pulse: null, ax: NaN, ay: 0, bx: 0, by: 0, ra: 0, rb: 0, sx: 0, sy: 0, cx: 0, cy: 0, ex: 0, ey: 0, width: 0 };
        this.edgeViews.set(id, ev);
      }
      const moved =
        !(Math.abs(ev.ax - ax) < tol && Math.abs(ev.ay - ay) < tol && Math.abs(ev.bx - bx) < tol && Math.abs(ev.by - by) < tol) ||
        Math.abs(ev.ra - ra) > tol ||
        Math.abs(ev.rb - rb) > tol;
      if (moved) {
        Object.assign(ev, { ax, ay, bx, by, ra, rb });
        const g = ev.g;
        g.clear();
        const dx = bx - ax;
        const dy = by - ay;
        const len = Math.hypot(dx, dy) || 1;
        const ux = dx / len;
        const uy = dy / len;
        ev.width = 0;
        if (len >= ra + rb) {
          const sx = ax + ux * ra;
          const sy = ay + uy * ra;
          const ex = bx - ux * rb;
          const ey = by - uy * rb;
          const bend = (hash(e.from + e.to) % 2 ? 1 : -1) * len * (e.kind === "bridge" ? 0.22 : 0.14);
          const cx = (sx + ex) / 2 - uy * bend;
          const cy = (sy + ey) / 2 + ux * bend;
          Object.assign(ev, { sx, sy, cx, cy, ex, ey });
          if (e.kind === "bridge") {
            for (let i = 1; i < 24; i++) {
              const p = quad(sx, sy, cx, cy, ex, ey, i / 24);
              g.circle(p.x, p.y, 2.6);
            }
            g.fill({ color: 0xc4b5fd, alpha: 0.28 });
          } else {
            const width = a.node.kind === "root" ? 5 : a.node.kind === "topic" ? 3.5 : 2.5;
            ev.width = width;
            if (this.quality < 2) g.moveTo(sx, sy).quadraticCurveTo(cx, cy, ex, ey).stroke({ width: width * 2.6, color, alpha: 0.12 * lineK, cap: "round" });
            g.moveTo(sx, sy).quadraticCurveTo(cx, cy, ex, ey).stroke({ width, color, alpha: 0.65 * lineK, cap: "round" });
          }
        }
      }
      // Connectors that leave your path fade back with the hollow bubbles.
      const away = Math.max(a.hollow, b.hollow);
      ev.g.visible = true;
      ev.g.alpha = vis * (1 - 0.7 * away);

      // A soft light travels along each connector.
      if (pulses && ev.width && vis > 0.3 && away < 0.5) {
        if (!ev.pulse) {
          ev.pulse = new Sprite(this.textures.glow("#FFFFFF"));
          ev.pulse.anchor.set(0.5);
          ev.pulse.tint = color;
          ev.pulse.eventMode = "none";
          this.pulsesG.addChild(ev.pulse);
        }
        const phase = (((t * 0.0002 + (hash(e.to) % 1000) / 1000) % 1) + 1) % 1;
        const p = quad(ev.sx, ev.sy, ev.cx, ev.cy, ev.ex, ev.ey, phase);
        ev.pulse.position.set(p.x, p.y);
        ev.pulse.scale.set((ev.width * 2.4) / 64);
        ev.pulse.alpha = Math.sin(phase * Math.PI) * vis * 0.95;
        ev.pulse.visible = true;
      } else if (ev.pulse) ev.pulse.visible = false;
    }
  }

  /**
   * Adaptive quality: if frames keep coming in slow, step down (sharpness, dust, sparks,
   * travelling lights) so the map stays smooth. Never steps back up within a visit.
   */
  private watchFrameRate(dtMs: number) {
    if (this.quality >= 2 || document.hidden) return;
    const p = this.perf;
    if (!p.since) p.since = this.time + 1500; // let the first paint and textures settle
    if (this.time < p.since || dtMs > 250) return; // ignore start-up and tab switches
    p.frames++;
    if (dtMs > 26) p.slow++;
    if (p.frames < 90) return;
    if (p.slow / p.frames > 0.4) this.setQuality(this.quality + 1);
    p.frames = p.slow = 0;
    p.since = this.time + 600;
  }

  private setQuality(q: number) {
    this.quality = q;
    const dpr = window.devicePixelRatio || 1;
    // Never below 1.5 on sharp screens: blurry text looks broken, and costs more than it saves.
    this.app.renderer.resolution = Math.min(dpr, q === 0 ? 2 : 1.5);
    this.dust.visible = q === 0;
    this.atmosphere.children.forEach((c, i) => (c.visible = q === 0 || i % 2 === 0));
    for (const v of this.views.values()) v.embers?.forEach((e) => (e.visible = false));
    // Rebuild connectors without their soft outer glow on the lowest setting.
    for (const ev of this.edgeViews.values()) ev.ax = NaN;
    this.textRes = 0;
  }

  /** How present a bubble is right now (semantic zoom, focus dimming, blooming in or out). */
  private presence(v: NodeView): number {
    if (v.dynamic && v.bloom <= 0 && v.bloomTarget === 0) return 0;
    return v.alpha * (v.dynamic ? Math.min(1, v.bloom * 1.5) : 1);
  }

  private pop(v: NodeView): number {
    return v.dynamic ? 0.6 + 0.4 * easeOutCubic(v.bloom) : 1;
  }

  private drawFx() {
    const g = this.fxG;
    g.clear();
    const t = this.time;
    this.ripples = this.ripples.filter((r) => t - r.start < 900);
    for (const r of this.ripples) {
      const k = (t - r.start) / 900;
      const e = 1 - Math.pow(1 - k, 3);
      g.circle(r.x, r.y, r.r * (1 + e * 0.7)).stroke({ width: 3 * (1 - k) + 0.5, color: r.color, alpha: 0.45 * (1 - k) });
    }
    if (this.selected) {
      const v = this.views.get(this.selected);
      if (v && v.c.visible) {
        const pulse = this.reduceMotion ? 0 : Math.sin(t * 0.003) * 3;
        const color = hexNum(v.node.contribution ? TYPE_TONE[v.node.contribution.type] : topicStyle(v.node.rootTopicId).color);
        const R = v.r * v.c.scale.x;
        g.circle(v.p.x, v.p.y, R + 14 + pulse).stroke({ width: 2, color, alpha: 0.6 });
        g.circle(v.p.x, v.p.y, R + 26 + pulse * 1.4).stroke({ width: 1.2, color, alpha: 0.2 });
      }
    }
  }
}

/** Phones: the tab bar floats over the bottom of the map. How tall it is (0 when it doesn't). */
function overMapNavHeight(): number {
  if (typeof document === "undefined") return 0;
  const nav = document.querySelector<HTMLElement>("nav[data-over-map]");
  return nav && nav.offsetParent !== null ? nav.offsetHeight : 0;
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
