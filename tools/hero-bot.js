// Survival fast-forward bot. GOD=1 keeps the hero alive to reach late waves.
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
  if (process.env.START_SHOT) await p.screenshot({ path: `${out}-start.png` });
  await p.locator('[data-m=survival]').click();
  let sim = 0, shot = 0, cards = 0;
  const shotAt = (process.env.SHOTS || "60,200,400").split(",").map(Number);
  const timeline = [];
  while (sim < +maxSim) {
    if (await p.locator('.modal.on .card').count()) {
      if (cards < 3 && process.env.CARD_SHOT) await p.screenshot({ path: `${out}-card${cards}.png` });
      cards++;
      try { await p.locator('.modal.on .card').first().click({ timeout: 2000 }); } catch (e) { await p.keyboard.press('1'); }
      await p.waitForTimeout(100); continue;
    }
    if (await p.locator('.modal.on [data-a=again]').count()) break;
    const st = await p.evaluate(([n, god]) => {
      const g = window.__game();
      for (let i = 0; i < n; i++) {
        if (g.over || g.choosing || g.paused) break;
        if (god) { g.hp = g.maxHp; g.revives = 0; }
        const live = g.enemies.filter(e => e.state !== 'dying' && e.hp > 0);
        const inp = g.input;
        // walk to loot when nothing is close
        const loot = g.pickups.filter(q => q.kind !== 'xp' && q.kind !== 'coin').sort((a, b) => a.pos.distanceTo(g.pos) - b.pos.distanceTo(g.pos))[0];
        if (live.length) {
          live.sort((a, b) => Math.hypot(a.x - g.pos.x, a.z - g.pos.z) - Math.hypot(b.x - g.pos.x, b.z - g.pos.z));
          const e = live[0];
          const dx = e.x - g.pos.x, dz = e.z - g.pos.z, d = Math.hypot(dx, dz);
          g.yaw = Math.atan2(-dx, -dz);
          g.pitch = Math.atan2((e.model.centre || 0.5) - 1.6 - g.pos.y, d);
          inp.fire = false;
          inp.moveY = d < 5 ? -1 : d > 12 ? 1 : 0;
          inp.moveX = Math.sin(g.time * 0.7) > 0 ? 1 : -1;
          inp.jump = live.some(x => x.sig && x.state === 'windup');
          inp.power = Math.floor(g.time * 2) % 4;
          if (loot && d > 7 && loot.pos.distanceTo(g.pos) < 14) { const lx = loot.pos.x - g.pos.x, lz = loot.pos.z - g.pos.z; g.yaw = Math.atan2(-lx, -lz); inp.moveY = 1; }
        } else {
          inp.fire = false; inp.moveX = 0; inp.power = -1;
          if (loot) { const lx = loot.pos.x - g.pos.x, lz = loot.pos.z - g.pos.z; g.yaw = Math.atan2(-lx, -lz); inp.moveY = 1; } else inp.moveY = 0;
        }
        g.update(1 / 30);
      }
      const boss = g.boss;
      const kinds = {};
      for (const e of g.enemies) kinds[e.def.id] = (kinds[e.def.id] || 0) + 1;
      return { t: Math.round(g.time), hp: Math.round(g.hp), lvl: g.level, wave: g.wave, diff: +g.difficulty.toFixed(2), alive: g.enemies.length, slots: g.slots.map(s => s.def.id + s.lvl), boss: boss ? `${boss.def.id}:${Math.round(boss.hp)}/${Math.round(boss.maxHp)}` : null, over: g.over, bag: g.bag.length, view: g.settings.view, tgt: g.target ? g.target.def.id : null, kills: g.kills, score: g.score, coins: g.coins, mag: g.magnets, shards: g.shardsHeld + '/' + g.shardsSpawned, rev: g.revives, ups: g.upgrades.join(','), ev: g.event && g.event.id, buffs: [...g.buffs.keys()].join(','), forms: Object.entries(g.forms).filter(x => x[1]).map(x => x.join(':')).join(','), perks: Object.entries(g.perks).map(x => x.join(':')).join(','), wf: g.weaponForm, hf: g.heroForm, pick: g.pickups.length, bul: g.bullets.length, haz: g.hazards.length, biome: g.ew.biome.id, kinds: Object.entries(kinds).map(x => x.join(':')).join(','), elites: g.enemies.filter(e => e.rank >= 0).length };
    }, [300, !!process.env.GOD]);
    sim += 10;
    if (sim % 30 === 0) timeline.push(JSON.stringify(st));
    if (shot < shotAt.length && sim >= shotAt[shot]) { await p.waitForTimeout(300); await p.screenshot({ path: `${out}-${shot}.png` }); shot++; }
    if (st.over) break;
  }
  await p.waitForTimeout(2500);
  await p.screenshot({ path: `${out}-end.png` });
  console.log(timeline.join('\n'));
  console.log([...new Set(logs)].slice(0, 12).join('\n'));
  await b.close();
})();
