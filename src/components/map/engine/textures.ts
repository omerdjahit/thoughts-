import { Texture } from "pixi.js";
import { rng } from "./rng";

/**
 * Bubble looks, deliberately restrained:
 * - topic: dark tinted glass in its territory's (muted) tone, softly lit from the top left
 * - thoughts and replies: one calm neutral glass for every type; the type shows only in a
 *   fine rim tone and the small label above the text (set by the engine)
 * Shadows are soft and dark, with only a whisper of colour.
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
  const seed = variant * 7919 + (style === "topic" ? 1 : 2) * 31;
  const topic = style === "topic";

  // Soft drop shadow for depth, plus the faintest tint of colour around the edge.
  ctx.save();
  blobPath(ctx, R * 0.98, seed);
  ctx.shadowColor = "rgba(0,0,0,0.55)";
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 5;
  ctx.fillStyle = rgba(INK, 1);
  ctx.fill();
  ctx.restore();
  ctx.save();
  blobPath(ctx, R * 0.99, seed);
  ctx.shadowColor = rgba(topic ? body : rim, topic ? 0.22 : 0.12);
  ctx.shadowBlur = 12;
  ctx.fillStyle = rgba(INK, 1);
  ctx.fill();
  ctx.restore();

  // Body.
  blobPath(ctx, R, seed);
  const g = ctx.createRadialGradient(-R * 0.35, -R * 0.4, R * 0.05, 0, 0, R * 1.05);
  if (topic) {
    g.addColorStop(0, mix(body, INK, 0.32));
    g.addColorStop(0.55, mix(body, INK, 0.55));
    g.addColorStop(1, mix(deep, INK, 0.45));
  } else {
    g.addColorStop(0, mix(body, INK, 0.84));
    g.addColorStop(1, mix(body, INK, 0.93));
  }
  ctx.fillStyle = g;
  ctx.fill();

  // Faint inner light along the rim, like the edge of glass.
  ctx.save();
  blobPath(ctx, R, seed);
  ctx.clip();
  ctx.filter = "blur(6px)";
  blobPath(ctx, R, seed);
  ctx.lineWidth = 8;
  ctx.strokeStyle = topic ? rgba(mix(body, "#ffffff", 0.3), 0.22) : "rgba(255,255,255,0.05)";
  ctx.stroke();
  ctx.restore();

  // Fine edge: the only place a thought's type colour appears on the bubble itself.
  blobPath(ctx, R, seed);
  ctx.lineWidth = topic ? 1.2 : 1.3;
  ctx.strokeStyle = topic ? rgba(mix(body, "#ffffff", 0.25), 0.5) : rgba(rim, 0.55);
  ctx.stroke();

  // Gentle sheen.
  const h = ctx.createRadialGradient(-R * 0.4, -R * 0.48, 0, -R * 0.4, -R * 0.48, R * 0.65);
  h.addColorStop(0, `rgba(255,255,255,${topic ? 0.1 : 0.035})`);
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
