import { Texture } from "pixi.js";
import { rng } from "./rng";

/**
 * Bubble looks:
 * - topic: a softly lit, filled orb in its territory's colour
 * - question: deep and open, with a thin luminous ring (it's asking, not stating)
 * - perspective: a fuller tinted body (a position someone holds)
 * - idea: a warm bright core, like a light switching on
 * - reply: a lighter, smaller version of perspective
 * Rims carry the type colour (shared with For You); bodies carry a hint of the topic colour.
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
  const c = document.createElement("canvas");
  c.width = c.height = TEX_SIZE;
  const ctx = c.getContext("2d")!;
  const R = TEX_RADIUS;
  ctx.translate(TEX_SIZE / 2, TEX_SIZE / 2);
  const seed = variant * 7919 + style.length * 31;

  // Subtle outer glow: a whisper, not a halo.
  ctx.save();
  blobPath(ctx, R * 0.985, seed);
  ctx.shadowColor = rgba(style === "topic" ? body : rim, style === "topic" ? 0.5 : 0.38);
  ctx.shadowBlur = style === "topic" ? 22 : 14;
  ctx.fillStyle = rgba(INK, 1);
  ctx.fill();
  ctx.restore();

  // Body.
  blobPath(ctx, R, seed);
  let g: CanvasGradient;
  switch (style) {
    case "topic":
      g = ctx.createRadialGradient(-R * 0.3, -R * 0.35, R * 0.05, 0, 0, R * 1.05);
      g.addColorStop(0, mix(body, "#ffffff", 0.28));
      g.addColorStop(0.5, body);
      g.addColorStop(1, mix(deep, INK, 0.15));
      break;
    case "question":
      g = ctx.createRadialGradient(0, 0, R * 0.1, 0, 0, R);
      g.addColorStop(0, mix(body, INK, 0.9));
      g.addColorStop(0.82, mix(body, INK, 0.86));
      g.addColorStop(1, mix(rim, INK, 0.62));
      break;
    case "idea":
      g = ctx.createRadialGradient(0, -R * 0.1, R * 0.02, 0, 0, R);
      g.addColorStop(0, mix(rim, INK, 0.45));
      g.addColorStop(0.45, mix(body, INK, 0.75));
      g.addColorStop(1, mix(body, INK, 0.82));
      break;
    case "reply":
      g = ctx.createRadialGradient(-R * 0.25, -R * 0.3, R * 0.05, 0, 0, R);
      g.addColorStop(0, mix(rim, INK, 0.72));
      g.addColorStop(1, mix(body, INK, 0.84));
      break;
    default: // perspective
      g = ctx.createRadialGradient(-R * 0.25, -R * 0.3, R * 0.05, 0, 0, R);
      g.addColorStop(0, mix(body, INK, 0.55));
      g.addColorStop(0.7, mix(body, INK, 0.72));
      g.addColorStop(1, mix(rim, INK, 0.6));
  }
  ctx.fillStyle = g;
  ctx.fill();

  // Soft inner rim light.
  ctx.save();
  blobPath(ctx, R, seed);
  ctx.clip();
  ctx.filter = "blur(5px)";
  blobPath(ctx, R, seed);
  ctx.lineWidth = 10;
  ctx.strokeStyle = rgba(style === "topic" ? mix(body, "#ffffff", 0.4) : rim, style === "topic" ? 0.35 : 0.4);
  ctx.stroke();
  ctx.restore();

  // Fine edge.
  blobPath(ctx, R, seed);
  ctx.lineWidth = style === "question" ? 2.2 : 1.4;
  ctx.strokeStyle = rgba(style === "topic" ? mix(body, "#ffffff", 0.35) : rim, style === "question" ? 0.85 : 0.6);
  ctx.stroke();
  if (style === "question") {
    // A second faint ring: questions are open, they invite you in.
    blobPath(ctx, R * 0.9, seed + 1);
    ctx.lineWidth = 1;
    ctx.strokeStyle = rgba(rim, 0.22);
    ctx.stroke();
  }

  // Gentle specular sheen.
  const h = ctx.createRadialGradient(-R * 0.38, -R * 0.45, 0, -R * 0.38, -R * 0.45, R * 0.6);
  h.addColorStop(0, `rgba(255,255,255,${style === "topic" ? 0.22 : 0.06})`);
  h.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = h;
  blobPath(ctx, R, seed);
  ctx.fill();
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
