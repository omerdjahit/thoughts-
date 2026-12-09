import { topicStyle } from "./topic-style";
import { TYPE_TONE } from "./type-style";
import type { Contribution } from "./types";

/** Story size, so it fills a phone screen on Instagram, TikTok, WhatsApp and Snapchat. */
const W = 1080;
const H = 1920;
const PAD = 96;

function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const t = line ? `${line} ${w}` : w;
    if (ctx.measureText(t).width > maxW && line) {
      lines.push(line);
      line = w;
    } else line = t;
  }
  if (line) lines.push(line);
  return lines;
}

/** "#A78BFA" + 0.4 → "#A78BFA66" (canvas understands 8-digit hex everywhere). */
const alpha = (hex: string, a: number) => `${hex.slice(0, 7)}${Math.round(Math.max(0, Math.min(1, a)) * 255).toString(16).padStart(2, "0")}`;

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((res) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = () => res(null);
    img.src = src;
  });
}

const SENTENCE = { question: "A question", perspective: "A perspective", idea: "An idea" } as const;
const ASK = {
  question: ["What would", "you say"],
  perspective: ["Agree or", "disagree"],
  idea: ["Good idea", "or bad idea"],
} as const;

/**
 * "Editorial quote", the share poster Omer picked: a story-sized (1080x1920) poster with a
 * huge quote mark (a "?" for questions), the thought in big type, where it lives, and the
 * app's logo. In the top corner, a chain of glowing bubbles like the map: the territory
 * branches into the subtopic, which branches into this thought.
 */
export async function renderShareCard(
  thought: Contribution,
  /** Where the thought lives: its territory (e.g. Psychology) and subtopic (e.g. Overthinking). */
  place: { rootId?: string; root?: string; sub?: string },
  author?: string,
  split?: { agree: number; disagree: number },
): Promise<Blob> {
  const family = getComputedStyle(document.body).fontFamily || "sans-serif";
  try {
    await Promise.all([document.fonts.load(`500 40px ${family}`), document.fonts.load(`700 40px ${family}`), document.fonts.load(`800 40px ${family}`)]);
  } catch {
    /* fall back to whatever is available */
  }
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  const tone = TYPE_TONE[thought.type];
  const topic = topicStyle(place.rootId).color;
  const LAV = "#A78BFA";

  // Background: deep plum, with lavender light from the top corner and the topic's colour low down.
  ctx.fillStyle = "#0f0d1c";
  ctx.fillRect(0, 0, W, H);
  const glow = (x: number, y: number, r: number, color: string, a: number) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, alpha(color, a));
    g.addColorStop(1, alpha(color, 0));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  };
  glow(W, 0, 1100, "#7c3aed", 0.42);
  glow(0, H, 900, topic, 0.14);

  // The chain: territory → subtopic → this thought, linked by glowing branches.
  const bubble = (x: number, y: number, r: number, color: string, label?: string, px = 40) => {
    ctx.save();
    const fill = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r);
    fill.addColorStop(0, alpha(color, 0.3));
    fill.addColorStop(0.7, "#14122acc");
    fill.addColorStop(1, "#14122aee");
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowColor = color;
    ctx.shadowBlur = 40;
    ctx.lineWidth = Math.max(4, r * 0.05);
    ctx.strokeStyle = color;
    ctx.stroke();
    ctx.restore();
    if (label) {
      let size = px;
      ctx.font = `700 ${size}px ${family}`;
      while (ctx.measureText(label).width > r * 1.6 && size > 20) {
        size -= 2;
        ctx.font = `700 ${size}px ${family}`;
      }
      ctx.textAlign = "center";
      ctx.fillStyle = "#fff";
      ctx.fillText(label, x, y + size * 0.35);
      ctx.textAlign = "left";
    }
  };
  const branch = (x1: number, y1: number, r1: number, x2: number, y2: number, r2: number, color: string) => {
    const d = Math.hypot(x2 - x1, y2 - y1) || 1;
    const [ux, uy] = [(x2 - x1) / d, (y2 - y1) / d];
    const [ax, ay, bx, by] = [x1 + ux * r1, y1 + uy * r1, x2 - ux * r2, y2 - uy * r2];
    ctx.save();
    ctx.strokeStyle = alpha(color, 0.9);
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    ctx.shadowColor = color;
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    // a gentle S, like the map's branches
    ctx.bezierCurveTo(ax + (bx - ax) * 0.1, ay + (by - ay) * 0.6, bx - (bx - ax) * 0.1, by - (by - ay) * 0.6, bx, by);
    ctx.stroke();
    ctx.restore();
  };
  const T = { x: 900, y: 250, r: 190 };
  const S = { x: 600, y: 520, r: 105 };
  const N = { x: 840, y: 700, r: 46 };
  if (place.sub) {
    branch(T.x, T.y, T.r, S.x, S.y, S.r, topic);
    branch(S.x, S.y, S.r, N.x, N.y, N.r + 14, topic);
  } else branch(T.x, T.y, T.r, N.x, N.y, N.r + 14, topic);
  bubble(T.x, T.y, T.r, topic, place.root, 48);
  if (place.sub) bubble(S.x, S.y, S.r, topic, place.sub, 32);
  // the thought itself: a small bubble with a halo ring, like the one selected on the map
  ctx.save();
  ctx.strokeStyle = alpha(LAV, 0.5);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(N.x, N.y, N.r + 14, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  bubble(N.x, N.y, N.r, tone);

  const icon = await loadImage("/brand/icon-512.png");

  // The huge mark: a quote for perspectives and ideas, a question mark for questions.
  ctx.font = `800 400px ${family}`;
  ctx.fillStyle = LAV;
  ctx.fillText(thought.type === "question" ? "?" : "“", PAD - 14, 820);

  // The thought, as big as it fits.
  const maxW = W - PAD * 2;
  const top = 840;
  // Leave room under the text for where it lives (and who said it), then the split or the rule.
  const below = author ? 160 : 110;
  const bottom = (split && split.agree + split.disagree > 0 ? H - 420 : H - 300) - 50 - below;
  let size = 100;
  let lines: string[] = [];
  for (; size >= 46; size -= 4) {
    ctx.font = `700 ${size}px ${family}`;
    lines = wrap(ctx, thought.body, maxW);
    if (lines.length * size * 1.1 <= bottom - top) break;
  }
  ctx.fillStyle = "#fff";
  ctx.font = `700 ${size}px ${family}`;
  ctx.save();
  ctx.letterSpacing = `${-Math.round(size / 40)}px`;
  lines.forEach((l, i) => ctx.fillText(l, PAD, top + size + i * size * 1.1));
  ctx.restore();

  // Where it lives, and who said it.
  let y = top + lines.length * size * 1.1 + 90;
  ctx.save();
  ctx.shadowColor = topic;
  ctx.shadowBlur = 16;
  ctx.fillStyle = topic;
  ctx.beginPath();
  ctx.arc(PAD + 10, y - 12, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.font = `700 34px ${family}`;
  ctx.fillStyle = tone;
  const kind = SENTENCE[thought.type];
  ctx.fillText(kind, PAD + 36, y);
  const placeText = [place.root, place.sub].filter(Boolean).join(" › ");
  ctx.font = `500 34px ${family}`;
  ctx.fillStyle = "rgba(255,255,255,0.65)";
  if (placeText) ctx.fillText(` in ${placeText}`, PAD + 36 + ctx.measureText(kind).width + 4, y);
  if (author) {
    y += 54;
    ctx.fillStyle = "rgba(255,255,255,0.45)";
    ctx.fillText(`— ${author}`, PAD + 36, y);
  }

  // The real split, quietly, when there are votes.
  if (split && split.agree + split.disagree > 0) {
    const total = split.agree + split.disagree;
    const pct = Math.round((split.agree / total) * 100);
    const words = thought.type === "idea" ? ["good idea", "bad idea"] : ["agree", "disagree"];
    const by = H - 420;
    const barW = W - PAD * 2;
    ctx.fillStyle = "rgba(255,255,255,0.1)";
    ctx.beginPath();
    ctx.roundRect(PAD, by, barW, 10, 5);
    ctx.fill();
    ctx.save();
    ctx.shadowColor = "#6EE7B7";
    ctx.shadowBlur = 14;
    ctx.fillStyle = "#6EE7B7";
    ctx.beginPath();
    ctx.roundRect(PAD, by, Math.max(10, (barW * pct) / 100), 10, 5);
    ctx.fill();
    ctx.restore();
    ctx.font = `600 32px ${family}`;
    ctx.fillStyle = "#6EE7B7";
    ctx.fillText(`${pct}% ${words[0]}`, PAD, by + 58);
    ctx.textAlign = "right";
    ctx.fillStyle = "#FDA4AF";
    ctx.fillText(`${100 - pct}% ${words[1]}`, PAD + barW, by + 58);
    ctx.textAlign = "left";
  }

  // A thin lavender rule, then the logo and the question back to whoever sees it.
  const ry = H - 300;
  const rule = ctx.createLinearGradient(PAD, 0, W - PAD, 0);
  rule.addColorStop(0, LAV);
  rule.addColorStop(1, alpha(LAV, 0));
  ctx.fillStyle = rule;
  ctx.fillRect(PAD, ry, W - PAD * 2, 3);
  const fy = H - 150;
  if (icon) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(PAD, fy - 66, 84, 84, 22);
    ctx.clip();
    ctx.drawImage(icon, PAD, fy - 66, 84, 84);
    ctx.restore();
  }
  ctx.font = `800 52px ${family}`;
  ctx.fillStyle = "#fff";
  const fx = PAD + (icon ? 106 : 0);
  ctx.fillText("thoughts", fx, fy);
  ctx.fillStyle = LAV;
  ctx.fillText("?", fx + ctx.measureText("thoughts").width + 2, fy);
  const [a1, a2] = ASK[thought.type];
  ctx.textAlign = "right";
  ctx.font = `600 38px ${family}`;
  ctx.fillStyle = "rgba(255,255,255,0.8)";
  ctx.fillText(a1, W - PAD, fy - 40);
  ctx.fillText(a2, W - PAD - 24, fy + 8);
  ctx.fillStyle = LAV;
  ctx.fillText("?", W - PAD, fy + 8);
  ctx.font = `500 26px ${family}`;
  ctx.fillStyle = "rgba(255,255,255,0.4)";
  ctx.fillText(location.host, W - PAD, fy + 62);
  ctx.textAlign = "left";

  return new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error("render failed"))), "image/png"));
}
