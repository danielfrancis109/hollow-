const { chromium, devices } = require('playwright');
const [,, url, out] = process.argv;
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  await p.route(/fonts\.(googleapis|gstatic)/, r => r.abort());
  await p.goto(url + '?debug', { waitUntil: 'networkidle' });
  await p.waitForTimeout(800);
  await p.screenshot({ path: `${out}-start.png` });
  await p.locator('[data-m=survival]').tap();
  await p.locator('.modal.on .card').first().tap();
  await p.evaluate(() => {
    const g = window.__game();
    g.grantBuff('power'); g.grantBuff('berserk'); g.grantBuff('haste');
    g.wave = 2; g.nextWaveT = 0; g.lastEvent = 'hunt';
    for (let i = 0; i < 90; i++) g.update(1/30);
    g.spawnS('verminking', g.pos.x, g.pos.z - 8);
    for (let i = 0; i < 30; i++) g.update(1/30);
    g.shud.notify('Monsters gain Swift!', '#ff8080', 20);
    g.shud.notify('Money Magnet 1', '#ff6b6b', 18);
    g.bag.push({kind:'health',value:25});
  });
  await p.waitForTimeout(400);
  await p.screenshot({ path: `${out}-play.png` });
  await b.close();
})();
