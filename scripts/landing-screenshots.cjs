/* eslint-disable @typescript-eslint/no-require-imports -- plain Node script */
// Retakes the app screenshots used on the landing page (public/landing/).
// Start the app first (npm run dev), then: node scripts/landing-screenshots.cjs  (BASE=http://localhost:3123 to change port)
// Uses an on-device profile with some votes and a finished practice debate, so the profile and debate shots have content.
const path = require('path');
const { chromium } = require('playwright');
const seed = require('../src/data/seed.generated.json');

const out = (f) => path.join(__dirname, '..', 'public', 'landing', f);
const now = new Date().toISOString();
const turns = [
  'Horror is where new directors get a shot. Tiny budgets mean the idea has to carry the film.',
  'Survivorship bias. You remember the five brilliant ones and forget the hundreds of cheap jump-scare films.',
  'The cheap ones exist in every genre. Horror is the one where studios still back original scripts every year.',
  'Animation and indie drama take bigger risks with form. Horror leans on the same few tricks.',
  'Those are its tools, not its limits. Horror keeps finding new things to be afraid of.',
  'Being topical is not the same as being creative.',
].map((body, i) => ({ side: i % 2 ? 'against' : 'for', body, at: now }));
const debate = {
  id: 'practice-landing', thoughtId: 't796', status: 'done', aId: 'local', aName: 'You', aSide: 'for', aRating: 1200,
  bId: 'ai', bName: 'AI sparring partner', bRating: null, turns, deadline: null, aDelta: null, bDelta: null, createdAt: now, practice: 'ai',
  verdict: {
    winner: 'for',
    summary: 'For built a clear case that horror is where original scripts and new directors get backed, and answered the survivorship point directly. Against raised good examples but leaned on assertion in the closing.',
    scores: { for: { reasoning: 8, rebuttal: 8, evidence: 7, civility: 9 }, against: { reasoning: 7, rebuttal: 6, evidence: 6, civility: 9 } },
  },
};
// A spread of votes so the thinking profile has a shape.
const votes = {};
const opinions = seed.contributions.filter((c) => c.type !== 'question');
[...new Set(opinions.map((c) => c.topicIds.at(-1)))].forEach((root, i) =>
  opinions.filter((c) => c.topicIds.at(-1) === root).slice(0, [6, 3, 8, 2, 5, 4, 7, 1, 3, 2][i % 10])
    .forEach((c, j) => (votes[c.id] = j % 3 === 2 ? -1 : 1)));

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  // Posters print the site's address: show the real one, not localhost.
  await ctx.addInitScript(() => {
    const f = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (t, ...r) {
      return f.call(this, String(t).replace(/localhost:\d+/, 'thoughts-tan-six.vercel.app'), ...r);
    };
  });
  await ctx.addInitScript(({ debate, votes }) => {
    localStorage.setItem('thoughts-onboarding-v1', JSON.stringify({ state: { stage: 'done', signals: {} }, version: 0 }));
    localStorage.setItem('thoughts-tour-done', '1');
    localStorage.setItem('thoughts-muted', '1');
    localStorage.setItem('thoughts-local-profile', 'maya');
    localStorage.setItem('thoughts-debates-v1', JSON.stringify({ state: { practice: [debate] }, version: 0 }));
    localStorage.setItem('thoughts-content-v1', JSON.stringify({
      state: { myVotes: votes, saved: {}, followedTopics: { psychology: true, music: true, technology: true, sport: true }, myReplies: [] },
      version: 0,
    }));
  }, { debate, votes });
  const p = await ctx.newPage();
  const go = async (route, file, extra) => {
    await p.goto((process.env.BASE || 'http://localhost:3000') + route, { waitUntil: 'networkidle' });
    await p.waitForTimeout(3500);
    await p.addStyleTag({ content: 'nextjs-portal{display:none!important}' });
    if (extra) await extra();
    if (file) await p.screenshot({ path: out(file), type: 'jpeg', quality: 84 });
  };
  const filter = (name) => p.getByRole('button', { name }).first().click().then(() => p.waitForTimeout(2000));
  await go('/for-you', 'for-you.jpg', async () => { await filter(/Perspectives/); await p.mouse.move(300, 330); await p.waitForTimeout(600); });
  await go('/for-you', 'for-you-ideas.jpg', async () => { await filter(/Ideas/); await p.mouse.move(320, 300); await p.waitForTimeout(800); });
  await go('/explore#movies-and-film', 'map-focus.jpg');
  await go('/debate#practice-landing', 'debate.jpg');
  await go('/profile', 'profile.jpg', async () => {
    await p.evaluate(() => {
      const el = [...document.querySelectorAll('h2,h3,p')].find((e) => e.textContent.includes('Your thinking profile'));
      el.scrollIntoView({ block: 'start' });
      el.closest('[class*=overflow-y-auto]')?.scrollBy(0, -90);
    });
    await p.waitForTimeout(1500);
  });
  // The share poster itself (1080x1920), saved at 720x1280.
  await go('/for-you', null, async () => {
    await filter(/Ideas/);
    await p.getByRole('button', { name: /Share/ }).first().click();
    await p.waitForTimeout(3500);
    const jpeg = await p.evaluate(async () => {
      const img = [...document.querySelectorAll('img')].find((i) => i.src.startsWith('blob:'));
      const c = Object.assign(document.createElement('canvas'), { width: 720, height: 1280 });
      c.getContext('2d').drawImage(await createImageBitmap(await (await fetch(img.src)).blob()), 0, 0, 720, 1280);
      return c.toDataURL('image/jpeg', 0.86);
    });
    require('fs').writeFileSync(out('poster.jpg'), Buffer.from(jpeg.split(',')[1], 'base64'));
  });
  await b.close();
})();
