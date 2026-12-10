import { Texture } from "pixi.js";
import { rng } from "./rng";
import { activeTheme } from "@/lib/theme";

/**
 * Bubble looks come from the active theme (src/lib/theme.ts): how topics are filled
 * (luminous orb, tinted glass or jewel), how strongly everything glows, and which
 * colour a thought's rim takes. Thoughts and replies share one glass look; their type
 * shows in the rim (when the theme says so) and in the small label the engine adds.
 */
export type BubbleStyle = "topic" | "question" | "perspective" | "idea" | "reply";

export const TEX_SIZE = 288;
export const TEX_RADIUS = 112;
const VARIANTS = 3;

function rgba(hex: string, a: number) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}

function mix(hex: string, to: string, t: number) {
  const a = parseInt(hex.slice(1), 16);
  const b = parseInt(to.slice(1), 16);
  const ch = (s: number) => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t);
  return `#${((ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).padStart(6, "0")}`;
}

/** A smooth, free-flowing closed shape: a circle gently perturbed by two low waves. */
function blobPath(ctx: CanvasRenderingContext2D, R: number, seed: number) {
  const rand = rng(seed);
  const waves = [
    { k: 2, a: 0.03 + rand() * 0.025, p: rand() * 6.28 },
    { k: 3, a: 0.015 + rand() * 0.02, p: rand() * 6.28 },
  ];
  const N = 128;
  ctx.beginPath();
  for (let i = 0; i <= N; i++) {
    const t = (i / N) * Math.PI * 2;
    const rr = R * (1 + waves.reduce((s, w) => s + w.a * Math.sin(w.k * t + w.p), 0));
    const x = Math.cos(t) * rr;
    const y = Math.sin(t) * rr;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

const INK = "#14122a";

function draw(style: BubbleStyle, rim: string, body: string, deep: string, variant: number): HTMLCanvasElement {
  const T = activeTheme().map;
  const c = document.createElement("canvas");
  c.width = c.height = TEX_SIZE;
  const ctx = c.getContext("2d")!;
  const R = TEX_RADIUS;
  ctx.translate(TEX_SIZE / 2, TEX_SIZE / 2);
  const seed = variant * 7919 + (style === "topic" ? 1 : 2) * 31;
  const topic = style === "topic";
  const glowColor = topic ? body : rim;

  // A soft dark shadow for depth, then the theme's coloured glow.
  ctx.save();
  blobPath(ctx, R * 0.98, seed);
  ctx.shadowColor = "rgba(0,0,0,0.5)";
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = rgba(INK, 1);
  ctx.fill();
  ctx.restore();
  ctx.save();
  blobPath(ctx, R * 0.99, seed);
  ctx.shadowColor = rgba(glowColor, T.glowAlpha);
  ctx.shadowBlur = topic ? T.glowTopic : T.glowThought;
  ctx.fillStyle = rgba(INK, 1);
  ctx.fill();
  ctx.restore();

  // Body.
  blobPath(ctx, R, seed);
  const g = ctx.createRadialGradient(-R * 0.35, -R * 0.4, R * 0.05, 0, 0, R * 1.05);
  if (topic && T.topicFill === "luminous") {
    g.addColorStop(0, mix(body, "#ffffff", 0.3));
    g.addColorStop(0.45, body);
    g.addColorStop(1, mix(deep, INK, 0.1));
  } else if (topic && T.topicFill === "jewel") {
    g.addColorStop(0, mix(body, "#ffffff", 0.12));
    g.addColorStop(0.5, mix(body, deep, 0.45));
    g.addColorStop(1, mix(deep, INK, 0.35));
  } else if (topic) {
    g.addColorStop(0, mix(body, INK, 0.32));
    g.addColorStop(0.55, mix(body, INK, 0.55));
    g.addColorStop(1, mix(deep, INK, 0.45));
  } else {
    // Thoughts: dark glass carrying a breath of its rim colour.
    g.addColorStop(0, mix(rim, INK, T.thoughtInk - 0.06));
    g.addColorStop(0.7, mix(rim, INK, T.thoughtInk + 0.04));
    g.addColorStop(1, mix(rim, INK, T.thoughtInk - 0.1));
  }
  ctx.fillStyle = g;
  ctx.fill();

  // Iridescent wash across topics (Aurora).
  if (topic && T.iris) {
    ctx.save();
    blobPath(ctx, R, seed);
    ctx.clip();
    const w = ctx.createLinearGradient(-R, R, R, -R);
    w.addColorStop(0, rgba(T.iris, 0.42));
    w.addColorStop(0.55, rgba(T.iris, 0));
    ctx.fillStyle = w;
    ctx.fillRect(-R, -R, R * 2, R * 2);
    ctx.restore();
  }

  // Light just inside the rim, like the edge of lit glass.
  ctx.save();
  blobPath(ctx, R, seed);
  ctx.clip();
  ctx.filter = "blur(7px)";
  blobPath(ctx, R, seed);
  ctx.lineWidth = topic ? 10 : 12;
  ctx.strokeStyle = topic ? rgba(mix(body, "#ffffff", 0.4), Math.min(0.45, T.innerAlpha + 0.1)) : rgba(rim, T.innerAlpha);
  ctx.stroke();
  ctx.restore();

  // Fine edge.
  blobPath(ctx, R, seed);
  ctx.lineWidth = topic ? Math.max(1.2, T.edgeWidth - 0.4) : T.edgeWidth;
  const edge = T.edgeColor ?? (topic ? mix(body, "#ffffff", 0.35) : rim);
  ctx.strokeStyle = rgba(edge, topic ? Math.min(0.7, T.edgeAlpha) : T.edgeAlpha);
  ctx.stroke();

  // Sheen.
  const h = ctx.createRadialGradient(-R * 0.4, -R * 0.48, 0, -R * 0.4, -R * 0.48, R * 0.65);
  h.addColorStop(0, `rgba(255,255,255,${topic ? (T.topicFill === "glass" ? 0.1 : 0.24) : 0.06})`);
  h.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = h;
  blobPath(ctx, R, seed);
  ctx.fill();
  return c;
}

/**
 * How bubbles off your current path look: kept readable, but with the glow and colour
 * taken out so the path you're on stands forward.
 *  - outline: a dark, see-through middle and a thin coloured rim
 *  - ghost:   a faint wash of colour and a soft rim, like frosted glass
 *  - dashed:  a dotted rim around an almost empty middle, like a pencil sketch
 */
export type HollowLook = "outline" | "ghost" | "dashed";
export const HOLLOW_LOOKS: HollowLook[] = ["outline", "ghost", "dashed"];

function drawHollow(look: HollowLook, rim: string, variant: number, topic: boolean): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = c.height = TEX_SIZE;
  const ctx = c.getContext("2d")!;
  const R = TEX_RADIUS;
  ctx.translate(TEX_SIZE / 2, TEX_SIZE / 2);
  const seed = variant * 7919 + (topic ? 1 : 2) * 31;

  // Middle: dark enough that connectors behind it don't cross the text.
  blobPath(ctx, R, seed);
  if (look === "ghost") {
    const g = ctx.createRadialGradient(-R * 0.35, -R * 0.4, R * 0.05, 0, 0, R * 1.05);
    g.addColorStop(0, rgba(mix(rim, INK, 0.35), 0.5));
    g.addColorStop(1, rgba(mix(rim, INK, 0.6), 0.6));
    ctx.fillStyle = g;
  } else {
    ctx.fillStyle = rgba(INK, look === "outline" ? 0.82 : 0.7);
  }
  ctx.fill();

  // Rim.
  blobPath(ctx, R - 1.5, seed);
  if (look === "dashed") {
    ctx.setLineDash([7, 9]);
    ctx.lineCap = "round";
    ctx.lineWidth = 3;
    ctx.strokeStyle = rgba(rim, 0.75);
  } else if (look === "ghost") {
    ctx.lineWidth = 2;
    ctx.strokeStyle = rgba(mix(rim, "#ffffff", 0.3), 0.4);
  } else {
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = rgba(rim, 0.7);
  }
  ctx.stroke();
  return c;
}

/** Per-engine cache: a few shape variants per look and colour pair. */
export class BubbleTextures {
  private cache = new Map<string, Texture>();

  get(style: BubbleStyle, rim: string, body: string, deep: string, seed: number): Texture {
    const variant = seed % VARIANTS;
    const key = `${style}:${rim}:${body}:${variant}`;
    let t = this.cache.get(key);
    if (!t) {
      t = Texture.from(draw(style, rim, body, deep, variant));
      this.cache.set(key, t);
    }
    return t;
  }

  /** The hollow look for a bubble that's off your current path. */
  hollow(look: HollowLook, rim: string, topic: boolean, seed: number): Texture {
    const variant = seed % VARIANTS;
    const key = `hollow:${look}:${rim}:${topic}:${variant}`;
    let t = this.cache.get(key);
    if (!t) {
      t = Texture.from(drawHollow(look, rim, variant, topic));
      this.cache.set(key, t);
    }
    return t;
  }

  /** A soft round glow used for the background atmosphere. */
  glow(color: string): Texture {
    const key = `glow:${color}`;
    let t = this.cache.get(key);
    if (!t) {
      const c = document.createElement("canvas");
      c.width = c.height = 128;
      const ctx = c.getContext("2d")!;
      const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, rgba(color, 1));
      g.addColorStop(0.35, rgba(color, 0.45));
      g.addColorStop(1, rgba(color, 0));
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 128, 128);
      t = Texture.from(c);
      this.cache.set(key, t);
    }
    return t;
  }

  destroy() {
    for (const t of this.cache.values()) t.destroy(true);
    this.cache.clear();
  }
}
