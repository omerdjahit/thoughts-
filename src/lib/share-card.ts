import type { Contribution } from "./types";

/** Story size, so it fills a phone screen on Instagram, TikTok, WhatsApp and Snapchat. */
const W = 1080;
const H = 1920;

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

/** Soft light, faded to nothing at its edge. */
function light(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, color: string, a: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, ry / rx);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
  g.addColorStop(0, alpha(color, a));
  g.addColorStop(0.5, alpha(color, a * 0.8));
  g.addColorStop(0.8, alpha(color, a * 0.3));
  g.addColorStop(1, alpha(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(-rx, -rx, rx * 2, rx * 2);
  ctx.restore();
}

/** A tile of film grain, drawn over everything for texture. */
function grain(): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d")!;
  const img = g.createImageData(256, 256);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = Math.random() * 255;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return c;
}

/**
 * "Nebula", the share poster Omer picked: a story-sized (1080x1920) poster on a glowing
 * nebula of violet, magenta, teal and gold, with the thought on a glass card in the middle
 * (plus the top reply, and the real vote split when there is one), and the thoughts? logo
 * with a line about the app underneath.
 */
export async function renderShareCard(
  thought: Contribution,
  /** Where the thought lives: its territory (e.g. Psychology) and subtopic (e.g. Overthinking). */
  place: { rootId?: string; root?: string; sub?: string },
  author?: string,
  split?: { agree: number; disagree: number },
  /** The top reply, shown under the thought. */
  reply?: string,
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
  const LAV = "#A78BFA";
  const PINK = "#F0ABFC";

  // The nebula: overlapping coloured light on near-black, brightest in the upper half.
  ctx.fillStyle = "#04030a";
  ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = "lighter";
  light(ctx, 280, 520, 640, 560, "#7c3aed", 1);
  light(ctx, 800, 860, 560, 480, "#db2777", 0.85);
  light(ctx, 300, 1200, 560, 460, "#0891b2", 0.9);
  light(ctx, 820, 380, 320, 320, "#f59e0b", 0.45);
  light(ctx, 860, 1620, 520, 420, "#7c3aed", 0.45);
  light(ctx, 120, 1780, 420, 360, "#0891b2", 0.35);
  ctx.globalCompositeOperation = "source-over";

  // Stars, placed the same way every time.
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 90; i++) {
    const r = rnd() < 0.15 ? 2.4 : 1.3;
    ctx.fillStyle = `rgba(255,255,255,${0.35 + rnd() * 0.5})`;
    ctx.beginPath();
    ctx.arc(rnd() * W, rnd() * H, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Vignette, so the edges fall into darkness.
  const vg = ctx.createRadialGradient(W / 2, H * 0.45, H * 0.3, W / 2, H * 0.45, H * 0.75);
  vg.addColorStop(0, "rgba(0,0,0,0)");
  vg.addColorStop(1, "rgba(0,0,0,0.55)");
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);

  // --- Measure the card's contents so it can sit in the middle.
  const CX = 70;
  const CW = W - CX * 2;
  const IN = 64;
  const textW = CW - IN * 2;
  const kind = SENTENCE[thought.type].toUpperCase();
  const placeText = [place.root, place.sub].filter(Boolean).join(" › ");

  let size = 88;
  let lines: string[] = [];
  for (; size >= 46; size -= 4) {
    ctx.font = `800 ${size}px ${family}`;
    lines = wrap(ctx, thought.body, textW);
    if (lines.length * size * 1.08 <= 620) break;
  }
  const lead = size * 1.08;

  ctx.font = `500 36px ${family}`;
  const replyLines = reply ? wrap(ctx, `“${reply}”`, textW).slice(0, 4) : [];
  if (reply && replyLines.length === 4 && wrap(ctx, `“${reply}”`, textW).length > 4) replyLines[3] = replyLines[3].replace(/\s*\S*$/, "…”");
  const total = split ? split.agree + split.disagree : 0;

  let cardH = IN + 34 + 40 + lines.length * lead;
  if (author) cardH += 64;
  if (replyLines.length) cardH += 50 + 2 + 46 + 40 + replyLines.length * 50 - 4;
  if (total > 0) cardH += 60 + 10 + 56;
  cardH += IN;

  const adH = 250;
  // The card's middle sits at the poster's middle (nudged up if the logo and line would not fit).
  const CY = Math.max(120, Math.min(Math.round((H - cardH) / 2), H - adH - 60 - cardH));

  // --- The glass card.
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.6)";
  ctx.shadowBlur = 120;
  ctx.shadowOffsetY = 40;
  ctx.fillStyle = "rgba(14,11,26,0.55)";
  ctx.beginPath();
  ctx.roundRect(CX, CY, CW, cardH, 56);
  ctx.fill();
  ctx.restore();
  const sheen = ctx.createLinearGradient(CX, CY, CX + CW * 0.6, CY + cardH);
  sheen.addColorStop(0, "rgba(255,255,255,0.14)");
  sheen.addColorStop(1, "rgba(255,255,255,0.02)");
  ctx.fillStyle = sheen;
  ctx.beginPath();
  ctx.roundRect(CX, CY, CW, cardH, 56);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.2)";
  ctx.lineWidth = 2;
  ctx.stroke();
  // a bright top edge, like light catching glass
  const edge = ctx.createLinearGradient(CX, 0, CX + CW, 0);
  edge.addColorStop(0, "rgba(255,255,255,0)");
  edge.addColorStop(0.5, "rgba(255,255,255,0.6)");
  edge.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = edge;
  ctx.fillRect(CX + 60, CY, CW - 120, 2);

  const x = CX + IN;
  let y = CY + IN + 26;

  // Kind and place.
  ctx.font = `700 28px ${family}`;
  ctx.letterSpacing = "6px";
  ctx.fillStyle = PINK;
  ctx.fillText(kind, x, y);
  if (placeText) {
    const kw = ctx.measureText(kind).width;
    ctx.letterSpacing = "0px";
    ctx.font = `600 30px ${family}`;
    ctx.fillStyle = "rgba(255,255,255,0.6)";
    let t = ` · ${placeText}`;
    while (ctx.measureText(t).width > textW - kw - 8 && t.length > 4) t = t.slice(0, -2) + "…";
    ctx.fillText(t, x + kw + 4, y);
  }
  ctx.letterSpacing = "0px";

  // The thought.
  y += 40;
  ctx.fillStyle = "#fff";
  ctx.font = `800 ${size}px ${family}`;
  ctx.letterSpacing = `${-Math.round(size / 30)}px`;
  lines.forEach((l, i) => ctx.fillText(l, x, y + size * 0.92 + i * lead));
  ctx.letterSpacing = "0px";
  y += lines.length * lead;

  if (author) {
    y += 64;
    ctx.font = `500 32px ${family}`;
    ctx.fillStyle = "rgba(255,255,255,0.5)";
    ctx.fillText(`— ${author}`, x, y - 10);
  }

  // The top reply.
  if (replyLines.length) {
    y += 50;
    ctx.fillStyle = "rgba(255,255,255,0.14)";
    ctx.fillRect(x, y, textW, 2);
    y += 2 + 46;
    ctx.font = `700 22px ${family}`;
    ctx.letterSpacing = "4px";
    ctx.fillStyle = "rgba(255,255,255,0.45)";
    ctx.fillText("TOP REPLY", x, y);
    ctx.letterSpacing = "0px";
    y += 40;
    ctx.font = `500 36px ${family}`;
    ctx.fillStyle = "rgba(255,255,255,0.78)";
    replyLines.forEach((l, i) => ctx.fillText(l, x, y + 26 + i * 50));
    y += replyLines.length * 50 - 4;
  }

  // The real split, when there are votes.
  if (split && total > 0) {
    const pct = Math.round((split.agree / total) * 100);
    const words = thought.type === "idea" ? ["good idea", "bad idea"] : ["agree", "disagree"];
    y += 60;
    ctx.fillStyle = "rgba(255,255,255,0.12)";
    ctx.beginPath();
    ctx.roundRect(x, y, textW, 10, 5);
    ctx.fill();
    ctx.save();
    ctx.shadowColor = "#6EE7B7";
    ctx.shadowBlur = 14;
    ctx.fillStyle = "#6EE7B7";
    ctx.beginPath();
    ctx.roundRect(x, y, Math.max(10, (textW * pct) / 100), 10, 5);
    ctx.fill();
    ctx.restore();
    y += 10 + 46;
    ctx.font = `600 30px ${family}`;
    ctx.fillStyle = "#6EE7B7";
    ctx.fillText(`${pct}% ${words[0]}`, x, y);
    ctx.textAlign = "right";
    ctx.fillStyle = "#FDA4AF";
    ctx.fillText(`${100 - pct}% ${words[1]}`, x + textW, y);
    ctx.textAlign = "left";
  }

  // --- Underneath: the logo and a line about the app.
  const icon = await loadImage("/brand/icon-512.png");
  const ay = CY + cardH + 110;
  ctx.font = `800 56px ${family}`;
  const wordW = ctx.measureText("thoughts?").width;
  const logoW = (icon ? 92 + 22 : 0) + wordW;
  let lx = (W - logoW) / 2;
  if (icon) {
    ctx.save();
    ctx.shadowColor = "#7c3aed";
    ctx.shadowBlur = 40;
    ctx.beginPath();
    ctx.roundRect(lx, ay - 70, 92, 92, 24);
    ctx.clip();
    ctx.drawImage(icon, lx, ay - 70, 92, 92);
    ctx.restore();
    lx += 92 + 22;
  }
  ctx.fillStyle = "#fff";
  ctx.fillText("thoughts", lx, ay);
  ctx.fillStyle = LAV;
  ctx.fillText("?", lx + ctx.measureText("thoughts").width + 2, ay);

  ctx.textAlign = "center";
  ctx.font = `700 40px ${family}`;
  ctx.fillStyle = "rgba(255,255,255,0.92)";
  ctx.fillText("Ideas over identities.", W / 2, ay + 84);
  ctx.font = `500 32px ${family}`;
  ctx.fillStyle = "rgba(255,255,255,0.6)";
  ctx.fillText("Explore a living map of thoughts, and add yours.", W / 2, ay + 134);
  ctx.font = `600 28px ${family}`;
  ctx.fillStyle = alpha(LAV, 0.9);
  ctx.fillText(location.host, W / 2, ay + 184);
  ctx.textAlign = "left";

  // Film grain over everything.
  ctx.save();
  ctx.globalCompositeOperation = "overlay";
  ctx.globalAlpha = 0.09;
  ctx.fillStyle = ctx.createPattern(grain(), "repeat")!;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();

  return new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error("render failed"))), "image/png"));
}
