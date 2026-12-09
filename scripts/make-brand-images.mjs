// Draws the home screen icons, iPhone launch screens and the link preview image into public/brand/.
// Run: node scripts/make-brand-images.mjs   (needs Playwright, installed or global; results are committed)
// Not a dependency on purpose: the images only change when the brand does.
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)("playwright");

const out = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "brand");
mkdirSync(join(out, "splash"), { recursive: true });

const font = `<link href="https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,500;9..40,800&display=block" rel="stylesheet">`;
const base = `*{margin:0;box-sizing:border-box}html,body{width:100%;height:100%;background:#101019;font-family:'DM Sans',sans-serif;overflow:hidden}`;

// The icon: a glowing lavender bubble holding a "?" on the near-black base.
// `inset` keeps the bubble inside the safe zone for Android's masked (maskable) icons.
const icon = (inset) => `<!doctype html><html><head>${font}<style>${base}
body{display:flex;align-items:center;justify-content:center;
  background:radial-gradient(70% 70% at 50% 45%, #2a1758 0%, #101019 75%)}
.b{width:${100 - inset * 2}%;height:${100 - inset * 2}%;border-radius:50%;display:flex;align-items:center;justify-content:center;
  background:radial-gradient(70% 60% at 35% 28%, #d8ccff 0%, transparent 60%), radial-gradient(100% 100% at 50% 60%, #a78bfa, #5b21b6);
  box-shadow:0 0 12vw 1vw rgba(167,139,250,.55), inset 0 0 5vw rgba(255,255,255,.35)}
.q{font-weight:800;color:#fff;font-size:${(100 - inset * 2) * 0.62}vw;line-height:1;margin-top:-4%;text-shadow:0 .6vw 3vw rgba(40,10,90,.45)}
</style></head><body><div class="b"><span class="q">?</span></div></body></html>`;

// Launch screen: the wordmark on a soft glow, matching the in-app splash.
const splash = `<!doctype html><html><head>${font}<style>${base}
body{display:flex;flex-direction:column;align-items:center;justify-content:center;
  background:radial-gradient(60% 40% at 50% 46%, rgba(124,58,237,.38), transparent 70%), #101019}
.w{font-weight:800;color:#fff;font-size:13vw;letter-spacing:-.03em}.w span{color:#a78bfa}
</style></head><body><div class="w">thoughts<span>?</span></div></body></html>`;

const og = `<!doctype html><html><head>${font}<style>${base}
body{padding:80px 90px;display:flex;flex-direction:column;justify-content:space-between;
  background:radial-gradient(55% 70% at 85% 50%, rgba(124,58,237,.45), transparent 70%), radial-gradient(40% 50% at 0% 100%, rgba(34,211,238,.12), transparent 70%), #101019}
.w{font-weight:800;color:#fff;font-size:44px;letter-spacing:-.02em}.w span{color:#a78bfa}
h1{font-weight:800;color:#fff;font-size:112px;line-height:.98;letter-spacing:-.035em}
p{color:#a1a1c2;font-size:34px;font-weight:500}
.o{position:absolute;border-radius:50%;box-shadow:0 0 60px rgba(255,255,255,.15)}
</style></head><body>
<div class="w">thoughts<span>?</span></div>
<div><h1>No clout.<br>Just ideas.</h1><p style="margin-top:28px">A living map of questions, perspectives and ideas.</p></div>
<div class="o" style="right:120px;top:120px;width:170px;height:170px;background:radial-gradient(circle at 35% 30%,#c4b5fd,#7c3aed 70%);box-shadow:0 0 90px #a78bfa"></div>
<div class="o" style="right:300px;top:330px;width:110px;height:110px;background:radial-gradient(circle at 35% 30%,#99f6e4,#0f766e 70%);box-shadow:0 0 70px #2dd4bf"></div>
<div class="o" style="right:90px;top:360px;width:130px;height:130px;background:radial-gradient(circle at 35% 30%,#fde68a,#b45309 70%);box-shadow:0 0 70px #fbbf24"></div>
<div class="o" style="right:330px;top:90px;width:80px;height:80px;background:radial-gradient(circle at 35% 30%,#fbcfe8,#be185d 70%);box-shadow:0 0 60px #f472b6"></div>
</body></html>`;

// iPhone launch screens, portrait: [css width, css height, pixel ratio]
export const SPLASH_SIZES = [
  [440, 956, 3], // 16/17 Pro Max
  [402, 874, 3], // 16/17 Pro, 17
  [420, 912, 3], // Air
  [430, 932, 3], // 14/15 Pro Max, 15/16 Plus
  [393, 852, 3], // 14 Pro, 15, 15 Pro, 16
  [428, 926, 3], // 12/13 Pro Max, 14 Plus
  [390, 844, 3], // 12, 13, 14
  [375, 812, 3], // X, XS, 11 Pro, mini
  [414, 896, 3], // XS Max, 11 Pro Max
  [414, 896, 2], // XR, 11
  [414, 736, 3], // 8 Plus
  [375, 667, 2], // SE, 8
];

const browser = await chromium.launch();

async function shot(html, w, h, dpr, file) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: dpr });
  await page.setContent(html, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  const jpeg = file.endsWith(".jpg");
  await page.screenshot({ path: join(out, file), type: jpeg ? "jpeg" : "png", ...(jpeg ? { quality: 82 } : {}) });
  await page.close();
}

await shot(icon(12), 512, 512, 1, "icon-512.png");
await shot(icon(12), 192, 192, 1, "icon-192.png");
await shot(icon(12), 180, 180, 1, "apple-touch-icon.png");
await shot(icon(22), 512, 512, 1, "icon-maskable-512.png");
await shot(og, 1200, 630, 1, "og.jpg");
for (const [w, h, dpr] of SPLASH_SIZES) await shot(splash, w, h, dpr, `splash/${w * dpr}x${h * dpr}.jpg`);

await browser.close();
console.log("brand images written to", out);
