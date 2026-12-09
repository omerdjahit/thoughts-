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

/** A small seeded random, so the same thought always gets the same sky. */
function rng(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((res) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = () => res(null);
    img.src = src;
  });
}

const KICKER = { question: "A QUESTION", perspective: "A PERSPECTIVE", idea: "AN IDEA" } as const;

/**
 * A story-sized poster of a thought, drawn on the client: a night sky with a glowing
 * bubble in the topic's colour (like the map), the thought in big type, the real vote
 * split if there is one, and a branded "What do you think?" footer.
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
  const rand = rng(thought.id);

  // Night sky.
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, "#17122e");
  sky.addColorStop(0.55, "#0f0d1d");
  sky.addColorStop(1, "#0a0a12");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  const glow = (x: number, y: number, r: number, color: string, a: number) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, alpha(color, 0));
    ctx.globalAlpha = a;
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 1;
  };
  glow(W * 0.5, H * 0.08, 900, "#7c3aed", 0.35);
  glow(W * 0.9, H * 0.92, 700, topic, 0.16);

  // Star dust.
  for (let i = 0; i < 140; i++) {
    const r = rand() < 0.9 ? 1 + rand() * 1.4 : 2.4 + rand() * 1.4;
    ctx.globalAlpha = 0.15 + rand() * 0.45;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(rand() * W, rand() * H, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // A luminous bubble, like a territory on the map.
  const bubble = (x: number, y: number, r: number, color: string, strength: number) => {
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 90 * strength;
    const fill = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.05, x, y, r);
    fill.addColorStop(0, alpha(color, 0.4));
    fill.addColorStop(0.6, alpha(color, 0.12));
    fill.addColorStop(1, alpha(color, 0.04));
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = alpha(color, 0.7 * strength);
    ctx.stroke();
    ctx.restore();
    // a soft highlight, so it reads as glass
    const hl = ctx.createRadialGradient(x - r * 0.4, y - r * 0.45, 0, x - r * 0.4, y - r * 0.45, r * 0.5);
    hl.addColorStop(0, "rgba(255,255,255,0.14)");
    hl.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = hl;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  };
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";

  // The app icon and wordmark.
  const icon = await loadImage("/brand/icon-512.png");
  let wx = PAD;
  if (icon) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(PAD, 92, 108, 108, 26);
    ctx.clip();
    ctx.drawImage(icon, PAD, 92, 108, 108);
    ctx.restore();
    wx = PAD + 108 + 26;
  }
  ctx.font = `800 62px ${family}`;
  ctx.fillStyle = "#fff";
  ctx.fillText("thoughts", wx, 168);
  const tw = ctx.measureText("thoughts").width;
  ctx.fillStyle = "#A78BFA";
  ctx.fillText("?", wx + tw + 2, 168);


  // Bubble and branch, like the map: territory → subtopic → this thought.
  // A branch starts and ends at the rims (r1, r2), so it never shows through a bubble.
  const branch = (x1: number, y1: number, x2: number, y2: number, color: string, r1 = 0, r2 = 0) => {
    const d = Math.hypot(x2 - x1, y2 - y1) || 1;
    const ux = (x2 - x1) / d;
    const uy = (y2 - y1) / d;
    x1 += ux * r1;
    y1 += uy * r1;
    x2 -= ux * r2;
    y2 -= uy * r2;
    ctx.save();
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    ctx.shadowColor = color;
    ctx.shadowBlur = 24;
    const g = ctx.createLinearGradient(x1, y1, x2, y2);
    g.addColorStop(0, alpha(color, 0.85));
    g.addColorStop(1, alpha(color, 0.45));
    ctx.strokeStyle = g;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    const my = (y1 + y2) / 2;
    ctx.bezierCurveTo(x1, my, x2, my, x2, y2);
    ctx.stroke();
    ctx.restore();
  };
  const label = (text: string, x: number, y: number, maxW: number, px: number) => {
    let size = px;
    ctx.font = `700 ${size}px ${family}`;
    while (ctx.measureText(text).width > maxW && size > 22) {
      size -= 2;
      ctx.font = `700 ${size}px ${family}`;
    }
    ctx.textAlign = "center";
    ctx.fillStyle = "#fff";
    ctx.shadowColor = "rgba(0,0,0,0.45)";
    ctx.shadowBlur = 12;
    ctx.fillText(text, x, y + size * 0.35);
    ctx.shadowBlur = 0;
    ctx.textAlign = "left";
  };

  // The thought card: measure the text first so the card hugs it.
  const cardX = PAD - 16;
  const cardW = W - cardX * 2;
  const inner = cardW - 120;
  const cardTop = 880;
  const maxBottom = H - (split ? 600 : 440);
  let size = 92;
  let lines: string[] = [];
  for (; size >= 42; size -= 4) {
    ctx.font = `700 ${size}px ${family}`;
    lines = wrap(ctx, thought.body, inner);
    if (cardTop + 150 + lines.length * size * 1.18 + (author ? 90 : 40) <= maxBottom) break;
  }
  const cardH = 150 + lines.length * size * 1.18 + (author ? 100 : 56);

  const tX = 770;
  const tY = 400;
  const sX = 300;
  const sY = 650;
  const anchorX = place.sub ? sX : tX;
  // branches first, so bubbles sit on top of them
  if (place.sub) branch(tX, tY, sX, sY, topic, 170, 112);
  branch(anchorX, place.sub ? sY : tY, Math.min(Math.max(anchorX, cardX + 120), cardX + cardW - 120), cardTop, topic, place.sub ? 112 : 170, 0);
  // two small replies budding off the card, like a conversation blooming
  const r1 = { x: cardX + cardW - 80, y: cardTop + cardH + 90 };
  const r2 = { x: cardX + cardW - 230, y: cardTop + cardH + 150 };
  if (!split) {
    branch(cardX + cardW - 140, cardTop + cardH, r1.x, r1.y, tone, 0, 30);
    branch(cardX + cardW - 200, cardTop + cardH, r2.x, r2.y, tone, 0, 22);
  }

  bubble(tX, tY, 170, topic, 1);
  if (place.root) label(place.root, tX, tY, 290, 52);
  if (place.sub) {
    bubble(sX, sY, 112, topic, 0.85);
    label(place.sub, sX, sY, 190, 36);
  }
  bubble(W * 0.14, 300, 40, "#A78BFA", 0.7);
  bubble(W * 0.93, 760, 26, "#22D3EE", 0.6);
  if (!split) {
    bubble(r1.x, r1.y, 30, tone, 0.8);
    bubble(r2.x, r2.y, 22, tone, 0.7);
  }

  // The card itself: dark glass with a glowing rim in the topic's colour.
  ctx.save();
  ctx.shadowColor = topic;
  ctx.shadowBlur = 70;
  const cardFill = ctx.createLinearGradient(0, cardTop, 0, cardTop + cardH);
  cardFill.addColorStop(0, "#1d1838");
  cardFill.addColorStop(1, "#12111f");
  ctx.fillStyle = cardFill;
  ctx.beginPath();
  ctx.roundRect(cardX, cardTop, cardW, cardH, 64);
  ctx.fill();
  ctx.restore();
  ctx.lineWidth = 3;
  ctx.strokeStyle = alpha(topic, 0.85);
  ctx.beginPath();
  ctx.roundRect(cardX, cardTop, cardW, cardH, 64);
  ctx.stroke();
  const sheen = ctx.createRadialGradient(cardX + 120, cardTop + 40, 0, cardX + 120, cardTop + 40, 520);
  sheen.addColorStop(0, alpha(topic, 0.22));
  sheen.addColorStop(1, alpha(topic, 0));
  ctx.fillStyle = sheen;
  ctx.beginPath();
  ctx.roundRect(cardX, cardTop, cardW, cardH, 64);
  ctx.fill();

  // Inside the card: what it is, then the thought.
  const tx = cardX + 60;
  ctx.font = `700 30px ${family}`;
  ctx.fillStyle = tone;
  ctx.save();
  ctx.letterSpacing = "6px";
  ctx.fillText(KICKER[thought.type], tx, cardTop + 92);
  ctx.restore();
  ctx.fillStyle = "#fff";
  ctx.font = `700 ${size}px ${family}`;
  lines.forEach((l, i) => ctx.fillText(l, tx, cardTop + 130 + size + i * size * 1.18));
  if (author) {
    ctx.font = `500 32px ${family}`;
    ctx.fillStyle = "rgba(255,255,255,0.5)";
    ctx.fillText(`\u2014 ${author}`, tx, cardTop + cardH - 52);
  }

  // The real split, only when there are votes.
  if (split && split.agree + split.disagree > 0) {
    const total = split.agree + split.disagree;
    const pct = Math.round((split.agree / total) * 100);
    const words = thought.type === "idea" ? ["good idea", "bad idea"] : ["agree", "disagree"];
    const by = Math.min(H - 470, cardTop + cardH + 120);
    const barW = W - PAD * 2;
    const gap = 10;
    const aw = pct === 0 ? 0 : pct === 100 ? barW : Math.max(24, (barW - gap) * (pct / 100));
    ctx.save();
    ctx.shadowBlur = 26;
    if (aw > 0) {
      ctx.shadowColor = "#6EE7B7";
      ctx.fillStyle = "#6EE7B7";
      ctx.beginPath();
      ctx.roundRect(PAD, by, aw, 22, 11);
      ctx.fill();
    }
    if (pct < 100) {
      ctx.shadowColor = "#FDA4AF";
      ctx.fillStyle = "#FDA4AF";
      ctx.beginPath();
      ctx.roundRect(PAD + (aw > 0 ? aw + gap : 0), by, barW - (aw > 0 ? aw + gap : 0), 22, 11);
      ctx.fill();
    }
    ctx.restore();
    ctx.font = `700 44px ${family}`;
    ctx.fillStyle = "#6EE7B7";
    ctx.fillText(`${pct}% ${words[0]}`, PAD, by + 84);
    ctx.textAlign = "right";
    ctx.fillStyle = "#FDA4AF";
    ctx.fillText(`${100 - pct}% ${words[1]}`, PAD + barW, by + 84);
    ctx.textAlign = "left";
    ctx.font = `500 28px ${family}`;
    ctx.fillStyle = "rgba(255,255,255,0.4)";
    ctx.fillText(`${total} ${total === 1 ? "vote" : "votes"} on thoughts?`, PAD, by + 132);
  }

  // Footer: a glass pill that invites people in.
  const fy = H - 250;
  const fw = W - PAD * 2;
  ctx.fillStyle = "rgba(255,255,255,0.06)";
  ctx.strokeStyle = "rgba(167,139,250,0.55)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(PAD, fy, fw, 150, 75);
  ctx.fill();
  ctx.stroke();
  ctx.font = `700 44px ${family}`;
  ctx.fillStyle = "#fff";
  ctx.fillText("What do you think", PAD + 64, fy + 70);
  const qw = ctx.measureText("What do you think").width;
  ctx.fillStyle = "#A78BFA";
  ctx.fillText("?", PAD + 64 + qw + 2, fy + 70);
  ctx.font = `500 28px ${family}`;
  ctx.fillStyle = "rgba(255,255,255,0.55)";
  ctx.fillText(`Answer on ${location.host}`, PAD + 64, fy + 114);
  // a little arrow bubble on the right
  ctx.fillStyle = "#A78BFA";
  ctx.beginPath();
  ctx.arc(PAD + fw - 75, fy + 75, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#12121c";
  ctx.lineWidth = 6;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(PAD + fw - 92, fy + 75);
  ctx.lineTo(PAD + fw - 58, fy + 75);
  ctx.moveTo(PAD + fw - 72, fy + 60);
  ctx.lineTo(PAD + fw - 58, fy + 75);
  ctx.lineTo(PAD + fw - 72, fy + 90);
  ctx.stroke();

  ctx.font = `500 26px ${family}`;
  ctx.fillStyle = "rgba(255,255,255,0.32)";
  ctx.textAlign = "center";
  ctx.fillText("ideas over identities", W / 2, H - 52);

  return new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error("render failed"))), "image/png"));
}
