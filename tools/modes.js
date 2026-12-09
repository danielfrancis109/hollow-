// Runs each mode of the full app with an unlocked profile and reports errors + screenshots.
const { chromium } = require('playwright');
const scenarios = JSON.parse(process.argv[2]);
(async () => {
  for (const sc of scenarios) {
    const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
    const p = await b.newPage({ viewport: { width: sc.w || 960, height: sc.h || 540 }, hasTouch: !!sc.touch });
    const logs = [];
    p.on('console', m => { if (m.type() === 'error') logs.push('console: ' + m.text().slice(0, 200)); });
    p.on('pageerror', e => logs.push('pageerror: ' + e.message + ' @' + (e.stack || '').split('\n')[1]));
    await p.route(/fonts\.(googleapis|gstatic)|__l5e/, r => r.abort());
    await p.addInitScript(([cam, hero, weapon, prefs]) => {
      localStorage.setItem('hollow.cam3d', cam);
      const k = 'hollow-run-profile-v1';
      const ids = ['bow','axes','staff','crossbow','knives','shortsword','prism','storm','pyre'];
      const pr = JSON.parse(localStorage.getItem(k) || '{}');
      pr.unlockedLevel = 28; pr.unlockedTrek = 20; pr.coins = 99999; pr.heroLevel = 30;
      pr.weapons = Object.fromEntries(ids.map(w => [w, { unlocked: true, level: 5, xp: 0 }]));
      pr.selectedWeapon = weapon; pr.hero = hero;
      localStorage.setItem(k, JSON.stringify(pr));
      localStorage.setItem('hollow.play3d', JSON.stringify(prefs));
    }, [sc.cam || 'chase', sc.hero || 'kael', sc.weapon || 'bow', sc.prefs || { view: 'hero', autoAim: true, autoFire: false }]);
    await p.goto('http://127.0.0.1:8091/index.html?debug', { waitUntil: 'networkidle' });
    await p.waitForTimeout(1200);
    for (const st of sc.steps) {
      if (typeof st !== 'string') continue;
      if (/^\d+$/.test(st)) { await p.waitForTimeout(+st); continue; }
      if (typeof st === 'number') { await p.waitForTimeout(st); continue; }
      if (st === 'shot') { await p.screenshot({ path: `shots/m-${sc.name}-${Date.now() % 100000}.png` }); continue; }
      if (st.startsWith('js:')) { await p.evaluate(st.slice(3)).catch(e => logs.push('js: ' + e.message)); continue; }
      if (st.startsWith('key:')) { await p.keyboard.press(st.slice(4)); await p.waitForTimeout(300); continue; }
      if (st.startsWith('hold:')) { const [, k, ms] = st.split(':'); await p.keyboard.down(k); await p.waitForTimeout(+ms); await p.keyboard.up(k); continue; }
      if (st.startsWith('?')) { const l = p.getByText(st.slice(1)).first(); if (await l.count()) { await l.click().catch(() => {}); await p.waitForTimeout(800); } continue; }
      try { const btn = p.getByRole('button', { name: st }); if (await btn.count()) await btn.first().click({ timeout: 5000 }); else await p.getByText(st).first().click({ timeout: 5000 }); } catch (e) { logs.push('no click: ' + st + ' ' + String(e.message).split('\n').slice(0,12).join(' / ')); }
      await p.waitForTimeout(900);
    }
    await p.screenshot({ path: `shots/m-${sc.name}.png` });
    console.log(sc.name + ': ' + (logs.slice(0, 8).join(' | ') || 'ok'));
    await b.close();
  }
})();
