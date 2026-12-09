const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  const logs = []; p.on('pageerror', e => logs.push(e.message));
  await p.goto('http://127.0.0.1:8089/', { waitUntil: 'networkidle' });
  await p.waitForTimeout(1500);
  await p.screenshot({ path: '../shots/ph-a.png' });
  await p.getByRole('button', { name: 'Play' }).tap();
  await p.waitForTimeout(800);
  await p.screenshot({ path: '../shots/ph-b.png' });
  await p.locator('.modal.on .card').first().tap();
  await p.waitForTimeout(3000);
  await p.screenshot({ path: '../shots/ph-c.png' });
  await ctx.setOffline(false);
  console.log(logs.join('\n'));
  await b.close();
})();
