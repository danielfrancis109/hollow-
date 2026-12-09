// Fast-forward bot: drives the game logic directly, aims at the nearest monster.
const { chromium } = require('playwright');
const [,, url, out, maxSim = '600'] = process.argv;
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const logs = [];
  p.on('console', m => { if (['error', 'warning'].includes(m.type())) logs.push(m.type() + ': ' + m.text()); });
  p.on('pageerror', e => logs.push('pageerror: ' + e.message + '\n' + e.stack));
  await p.goto(url + '?debug', { waitUntil: 'networkidle' });
  await p.waitForTimeout(1500);
  await p.locator('[data-m=campaign]').click();
  let sim = 0, shot = 0;
  const shotAt = (process.env.SHOTS || "60,150,250,350").split(",").map(Number);
  const timeline = [];
  while (sim < +maxSim) {
    if (await p.locator('.modal.on .card').count()) { try { await p.locator('.modal.on .card').first().click({ timeout: 2000 }); } catch (e) { console.log('click failed, using key'); await p.screenshot({ path: out + '-clickfail.png' }); await p.keyboard.press('1'); } await p.waitForTimeout(150); continue; }
    if (await p.locator('.modal.on [data-a=again]').count()) break;
    if (shot < shotAt.length && sim >= shotAt[shot]) { await p.waitForTimeout(400); }
    const st = await p.evaluate((n) => {
      const g = window.__game();
      for (let i = 0; i < n; i++) {
        if (g.over || g.choosing || g.paused) break;
        const live = g.enemies.filter(e => e.state !== 'dying' && e.hp > 0);
        const inp = g.input;
        if (live.length) {
          live.sort((a, b) => Math.hypot(a.x - g.pos.x, a.z - g.pos.z) - Math.hypot(b.x - g.pos.x, b.z - g.pos.z));
          const e = live[0];
          const dx = e.x - g.pos.x, dz = e.z - g.pos.z, d = Math.hypot(dx, dz);
          g.yaw = Math.atan2(-dx, -dz);
          g.pitch = Math.atan2((e.y || 0) + 0.5 - 1.6 - g.pos.y, d);
          inp.fire = true;
          inp.moveY = d < 5 ? -1 : d > 12 ? 1 : 0;
          inp.moveX = Math.sin(g.time * 0.7) > 0 ? 1 : -1;
          inp.jump = live.some(x => x.action === 'slam' && x.state === 'windup');
          inp.power = Math.floor(g.time * 2) % 3;
        } else {
          inp.fire = false; inp.moveY = 0; inp.moveX = 0; inp.power = -1;
          // wander toward the secret cache
          g.yaw = Math.atan2(-(20 - g.pos.x), -(20 - g.pos.z)); inp.moveY = 1;
        }
        g.update(1 / 30);
        g.time !== undefined || (g.__t = (g.__t || 0) + 1 / 30);
      }
      const boss = g.enemies.find(e => e.def.id === 'mosswarden');
      return { t: g.time ?? g.__t, hp: Math.round(g.hp), lvl: g.level, wave: g.wave, alive: g.enemies.length, slots: g.slots.map(s => s.def.id), boss: boss ? Math.round(boss.hp) : null, over: g.over, kills: g.kills, secrets: g.secrets, coins: g.coins };
    }, 300);
    sim += 10;
    if (timeline.length === 0 || sim % 20 === 0) timeline.push(JSON.stringify(st));
    if (shot < shotAt.length && sim >= shotAt[shot]) { await p.screenshot({ path: `${out}-${shot}.png` }); shot++; }
    if (st.over) break;
  }
  await p.waitForTimeout(3000);
  await p.screenshot({ path: `${out}-end.png` });
  console.log(timeline.join('\n'));
  console.log([...new Set(logs)].slice(0, 10).join('\n'));
  await b.close();
})();
