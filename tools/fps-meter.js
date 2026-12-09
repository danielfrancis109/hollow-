const { chromium } = require('playwright');
(async () => {
  for (const cam of ['chase', 'overhead']) {
    const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
    const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
    await p.route(/fonts\.(googleapis|gstatic)|__l5e/, r => r.abort());
    await p.addInitScript(`localStorage.setItem('hollow.cam3d','${cam}')`);
    await p.goto('http://127.0.0.1:8091/index.html', { waitUntil: 'networkidle' });
    await p.waitForTimeout(1200);
    for (const t of ['Campaign', 'Mossy', 'Skip']) { await p.getByText(t).first().click(); await p.waitForTimeout(1500); }
    await p.waitForTimeout(2000);
    const f = await p.evaluate(() => new Promise(res => { let n = 0; const t0 = performance.now(); const tick = () => { n++; if (performance.now() - t0 < 5000) requestAnimationFrame(tick); else res(n / 5); }; requestAnimationFrame(tick); }));
    console.log(cam, 'fps', f);
    await b.close();
  }
})();
