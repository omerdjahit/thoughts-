/* eslint-disable @typescript-eslint/no-require-imports -- plain Node script */
// Retakes the app screenshots used on the landing page (public/landing/).
// Start the app first (npm run dev), then: node scripts/landing-screenshots.cjs  (BASE=http://localhost:3123 to change port)
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: false, hasTouch: false });
  await ctx.addInitScript(() => {
    localStorage.setItem('thoughts-onboarding-v1', JSON.stringify({ state: { stage: 'done', signals: {} }, version: 0 }));
    localStorage.setItem('thoughts-tour-done', '1');
    localStorage.setItem('thoughts-muted', '1');
  });
  const p = await ctx.newPage();
  const go = async (path, file, extra) => {
    await p.goto((process.env.BASE || 'http://localhost:3000') + path, { waitUntil: 'networkidle' });
    await p.waitForTimeout(3500);
    await p.addStyleTag({ content: 'nextjs-portal{display:none!important}' });
    if (extra) await extra();
    await p.screenshot({ path: require('path').join(__dirname, '..', 'public', 'landing', file), type: 'jpeg', quality: 86 });
  };
  await go('/explore', 'map.jpg', async () => { await p.getByText('World Map', { exact: true }).first().click(); await p.waitForTimeout(2500); await p.mouse.move(195, 430); for (let i=0;i<4;i++){ await p.mouse.wheel(0,-120); await p.waitForTimeout(150);} await p.waitForTimeout(2500); });
  await go('/for-you', 'for-you.jpg');
  await go('/for-you', 'conversation.jpg', async () => { await p.getByRole('button', { name: /Discuss/ }).first().click(); await p.waitForTimeout(3000); });
  await b.close();
})();
