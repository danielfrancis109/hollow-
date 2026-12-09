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
  const ids = (process.env.IDS || 'behemoth,overlord,leviathan,glacierking,dreadreaper,magmaexecutioner,broodqueen,verminking,prismarchon,cinderfiend,voidherald').split(',');
  for (const id of ids) {
    const r = await p.evaluate((id) => {
      const g = window.__game();
      for (const e of g.enemies) { e.hp = 0; e.state = 'dying'; e.stateT = 9; }
      g.update(1/30);
      g.queue.length = 0; g.nextWaveT = 999; g.buffT = 999; g.relicT = 999;
      const e = g.spawnS(id, g.pos.x, g.pos.z - 9);
      const moves = new Set(); let hits = 0; const hp0 = g.hp;
      for (let i = 0; i < 30 * 26; i++) {
        g.hp = g.maxHp; g.invuln = Math.min(g.invuln, 0.7);
        if (e.sig) moves.add(e.sig.name);
        const before = g.hp; g.update(1/30); if (g.hp < before) hits++;
        g.yaw = Math.atan2(-(e.x - g.pos.x), -(e.z - g.pos.z));
        if (i === 30 * 6) e.hp = e.maxHp * 0.6; // trigger phase
      }
      return id + ' moves=' + [...moves].join('|') + ' hits=' + hits + ' phase=' + e.phase + ' alive=' + g.enemies.length + ' bullets=' + g.bullets.length;
    }, id);
    console.log(r);
    if (id === (process.env.SHOT || 'behemoth')) {
      await p.evaluate((id) => { const g = window.__game(); const e = g.enemies.find(x => x.def.id === id); g.yaw = Math.atan2(-(e.x - g.pos.x), -(e.z - g.pos.z)); g.pitch = 0.12; }, id);
      await p.waitForTimeout(500);
      await p.screenshot({ path: `${out}-${id}.png` });
    }
  }
  console.log(logs.slice(0, 8).join('\n'));
  await b.close();
})();
