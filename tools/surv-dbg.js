const { chromium } = require('playwright');
const [,, url, out] = process.argv;
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const logs = [];
  p.on('pageerror', e => logs.push('pageerror: ' + e.message + '\n' + e.stack));
  p.on('console', m => { if (m.type() === 'error') logs.push(m.text()); });
  await p.goto(url + '?debug', { waitUntil: 'networkidle' });
  await p.locator('[data-m=survival]').click();
  await p.locator('.modal.on .card').first().click();
  const r = await p.evaluate(() => {
    const g = window.__game();
    const out = [];
    g.wave = 9; g.nextWaveT = 0; g.bossTier = 1;
    g.update(1/30);
    out.push('queue after w10: ' + g.queue.slice(0, 3).join(',') + ' wave ' + g.wave + ' choosing ' + g.choosing);
    for (let i = 0; i < 60; i++) g.update(1/30);
    out.push('enemies: ' + g.enemies.map(e => e.def.id).filter(id => !['slime','rat','mite','gnat','spitter','archer','ghoul','bomber','wisp','sniper','harrier'].includes(id)).join(',') + ' boss ' + (g.boss && g.boss.def.id));
    return out;
  });
  console.log(r.join('\n'));
  console.log(logs.join('\n'));
  await b.close();
})();
