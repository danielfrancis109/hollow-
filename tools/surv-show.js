const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  await p.goto('http://127.0.0.1:8089/?debug', { waitUntil: 'networkidle' });
  await p.locator('[data-m=survival]').click();
  await p.locator('.modal.on .card').nth(1).click();
  await p.evaluate(() => {
    const g = window.__game();
    const T = window.THREE;
    g.time = 300; g.difficulty = 2.5; g.queue.length = 0; g.nextWaveT = 30; g.wave = 6;
    g.upgrades.push('swift', 'ranged');
    g.grantBuff('berserk'); g.grantBuff('haste'); g.grantBuff('fortune');
    g.magnets = 2; g.shardsHeld = 3; g.score = 48210; g.kills = 212; g.coins = 1840; g.level = 11;
    const f = g.flatForward();
    const at = (d, s) => { const v = g.pos.clone(); v.x += f.x * d - f.z * s; v.z += f.z * d + f.x * s; v.y = 0.5; return v; };
    g.drop('buff', at(4, -1.6), 0, 'shield');
    g.drop('buff', at(5, 1.4), 0, 'timewarp');
    g.drop('magnet', at(3.5, 0.4), 1);
    g.drop('shard', at(6.5, -0.2), 1);
    const c = g.spawnS('knight', at(11, -3).x, at(11, -3).z); c.rank = 2;
    g.spawnS('archer', at(13, 3).x, at(13, 3).z).rank = 1;
    g.spawnS('ghoul', at(9, 2.6).x, at(9, 2.6).z);
    g.spawnS('slime', at(8, -1).x, at(8, -1).z);
    g.spawnS('bomber', at(10, 0.5).x, at(10, 0.5).z);
    for (let i = 0; i < 40; i++) { g.input.fire = i > 20; g.update(1/30); for (const q of g.pickups) q.pulled = false; g.pos.set(0, 0, 0); }
    g.pitch = -0.08;
    g.shud.notify('Monsters gain Spitters!', '#ff8080', 18);
    g.shud.notify('Money Magnet 2', '#ff6b6b', 18);
  });
  console.log(await p.evaluate(() => { const g = window.__game(); return JSON.stringify({fov: g.camera.fov, rot: g.camera.rotation.toArray(), pitch: g.pitch, yaw: g.yaw, up: g.camera.up.toArray(), pos: g.camera.position.toArray(), asp: g.camera.aspect}); }));
  await p.waitForTimeout(600);
  await p.screenshot({ path: '../shots/show-survival.png' });
  await b.close();
})();
