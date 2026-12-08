import { Texture } from "pixi.js";
import { rng } from "./rng";

export type BubbleStyle = "topic" | "thought";

/** Size of the generated texture and the blob radius inside it (the rest is room for glow). */
export const TEX_SIZE = 320;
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

/** An irregular, soft-edged closed shape: a circle perturbed by a few low-frequency waves. */
function blobPath(ctx: CanvasRenderingContext2D, R: number, seed: number) {
  const rand = rng(seed);
  const waves = [
    { k: 2, a: 0.035 + rand() * 0.03, p: rand() * 6.28 },
    { k: 3, a: 0.03 + rand() * 0.035, p: rand() * 6.28 },
    { k: 5, a: 0.012 + rand() * 0.015, p: rand() * 6.28 },
  ];
  const N = 96;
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

function draw(style: BubbleStyle, color: string, deep: string, variant: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = c.height = TEX_SIZE;
  const ctx = c.getContext("2d")!;
  const R = TEX_RADIUS;
  ctx.translate(TEX_SIZE / 2, TEX_SIZE / 2);
  const seed = variant * 7919 + (style === "topic" ? 13 : 29);

  // Outer luminous glow.
  blobPath(ctx, R, seed);
  ctx.shadowColor = rgba(color, style === "topic" ? 0.85 : 0.7);
  ctx.shadowBlur = style === "topic" ? 46 : 34;
  ctx.fillStyle = rgba(color, 0.9);
  ctx.fill();
  ctx.shadowBlur = 0;

  // Body.
  blobPath(ctx, R, seed);
  const g = ctx.createRadialGradient(-R * 0.35, -R * 0.4, R * 0.05, 0, 0, R * 1.08);
  if (style === "topic") {
    g.addColorStop(0, mix(color, "#ffffff", 0.35));
    g.addColorStop(0.45, color);
    g.addColorStop(1, deep);
  } else {
    g.addColorStop(0, rgba(mix(color, "#1a1530", 0.55), 0.98));
    g.addColorStop(0.65, "rgba(22, 18, 44, 0.97)");
    g.addColorStop(1, rgba(mix(color, "#1a1530", 0.35), 0.98));
  }
  ctx.fillStyle = g;
  ctx.fill();

  // Inner rim light.
  ctx.save();
  blobPath(ctx, R, seed);
  ctx.clip();
  ctx.lineWidth = style === "topic" ? 14 : 12;
  ctx.strokeStyle = rgba(style === "topic" ? mix(color, "#ffffff", 0.5) : color, style === "topic" ? 0.45 : 0.55);
  ctx.filter = "blur(4px)";
  blobPath(ctx, R, seed);
  ctx.stroke();
  ctx.restore();

  // Crisp edge.
  blobPath(ctx, R, seed);
  ctx.lineWidth = style === "topic" ? 2.5 : 3;
  ctx.strokeStyle = rgba(mix(color, "#ffffff", 0.25), style === "topic" ? 0.7 : 0.95);
  ctx.stroke();

  // Soft specular highlight, top-left.
  const h = ctx.createRadialGradient(-R * 0.38, -R * 0.45, 0, -R * 0.38, -R * 0.45, R * 0.55);
  h.addColorStop(0, `rgba(255,255,255,${style === "topic" ? 0.28 : 0.1})`);
  h.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = h;
  blobPath(ctx, R, seed);
  ctx.fill();
  return c;
}

/** Per-engine cache: a few shape variants per colour and style. */
export class BubbleTextures {
  private cache = new Map<string, Texture>();

  get(style: BubbleStyle, color: string, deep: string, seed: number): Texture {
    const variant = seed % VARIANTS;
    const key = `${style}:${color}:${variant}`;
    let t = this.cache.get(key);
    if (!t) {
      t = Texture.from(draw(style, color, deep, variant));
      this.cache.set(key, t);
    }
    return t;
  }

  /** A soft round glow used for the background atmosphere and edge pulses. */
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
