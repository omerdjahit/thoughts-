import { TYPE_TONE } from "./type-style";
import { TYPE_LABEL, type Contribution } from "./types";

const W = 1080;
const H = 1350;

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

/** Draws a polished 1080x1350 image of a thought, all on the client. */
export async function renderShareCard(thought: Contribution, topicLabel: string, author?: string, split?: { agree: number; disagree: number }): Promise<Blob> {
  const family = getComputedStyle(document.body).fontFamily || "sans-serif";
  try {
    await Promise.all([document.fonts.load(`600 40px ${family}`), document.fonts.load(`800 40px ${family}`)]);
  } catch {
    /* fall back to whatever is available */
  }
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  const tone = TYPE_TONE[thought.type];

  ctx.fillStyle = "#101019";
  ctx.fillRect(0, 0, W, H);

  const glow = (x: number, y: number, r: number, color: string, a: number) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, "transparent");
    ctx.globalAlpha = a;
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 1;
  };
  glow(W * 0.85, H * 0.12, 700, tone, 0.35);
  glow(W * 0.1, H * 0.95, 650, "#A78BFA", 0.22);

  // faint bubbles
  ctx.lineWidth = 2;
  for (const [x, y, r] of [[170, 1060, 120], [930, 1000, 70], [840, 1190, 150], [90, 1250, 50], [960, 320, 40]]) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(255,255,255,0.07)";
    ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,0.025)";
    ctx.fill();
  }

  ctx.textBaseline = "alphabetic";
  // wordmark
  ctx.font = `800 64px ${family}`;
  ctx.fillStyle = "#fff";
  ctx.fillText("thoughts", 90, 160);
  const tw = ctx.measureText("thoughts").width;
  ctx.fillStyle = "#A78BFA";
  ctx.fillText("?", 90 + tw + 2, 160);

  // type + topic
  ctx.fillStyle = tone;
  ctx.beginPath();
  ctx.arc(98, 330, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = `700 30px ${family}`;
  const label = TYPE_LABEL[thought.type].toUpperCase();
  ctx.fillText(label, 124, 341);
  const lw = ctx.measureText(label).width;
  ctx.fillStyle = "rgba(255,255,255,0.5)";
  if (topicLabel) ctx.fillText(`·  ${topicLabel.toUpperCase()}`, 124 + lw + 20, 341);

  // body, shrunk to fit
  const maxW = W - 180;
  const top = 410;
  const bottom = H - (split ? 440 : 280);
  let size = 84;
  let lines: string[] = [];
  for (; size >= 38; size -= 4) {
    ctx.font = `700 ${size}px ${family}`;
    lines = wrap(ctx, thought.body, maxW);
    if (lines.length * size * 1.22 <= bottom - top) break;
  }
  ctx.fillStyle = "#fff";
  ctx.font = `700 ${size}px ${family}`;
  lines.forEach((l, i) => ctx.fillText(l, 90, top + size + i * size * 1.22));

  // real vote split, only when there are votes
  if (split && split.agree + split.disagree > 0) {
    const total = split.agree + split.disagree;
    const pct = Math.round((split.agree / total) * 100);
    const y = H - 330;
    const barW = W - 180;
    ctx.fillStyle = "rgba(255,255,255,0.12)";
    ctx.beginPath();
    ctx.roundRect(90, y, barW, 28, 14);
    ctx.fill();
    ctx.fillStyle = "#6EE7B7";
    ctx.beginPath();
    ctx.roundRect(90, y, Math.max(28, (barW * pct) / 100), 28, 14);
    ctx.fill();
    ctx.font = `700 34px ${family}`;
    ctx.fillStyle = "#6EE7B7";
    ctx.fillText(`${pct}% agree`, 90, y + 80);
    ctx.fillStyle = "#fda4af";
    ctx.textAlign = "right";
    ctx.fillText(`${100 - pct}% disagree`, 90 + barW, y + 80);
    ctx.textAlign = "left";
  }
  // footer
  ctx.fillStyle = "rgba(255,255,255,0.55)";
  ctx.font = `500 32px ${family}`;
  if (author) ctx.fillText(author, 90, H - 150);
  ctx.fillStyle = "rgba(255,255,255,0.35)";
  ctx.font = `500 28px ${family}`;
  ctx.fillText("ideas over identities", 90, H - 95);

  return new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error("render failed"))), "image/png"));
}
