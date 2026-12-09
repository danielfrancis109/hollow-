const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await (await b.newContext({ ...devices['iPhone 13'] })).newPage();
  await p.goto('http://127.0.0.1:8089/?debug', { waitUntil: 'networkidle' });
  await p.locator('[data-m=survival]').tap();
  await p.locator('.modal.on .card').first().tap();
  const r = await p.evaluate(() => { const g = window.__game(); g.shud.notify('hello', '#fff'); const f = document.querySelector('.feed'); const rc = f.getBoundingClientRect(); return [f.innerHTML, JSON.stringify(rc), getComputedStyle(f).bottom, getComputedStyle(f).top]; });
  await p.waitForTimeout(500); await p.screenshot({ path: '../shots/feed.png' }); console.log(r.join('\n'));
  await b.close();
})();
