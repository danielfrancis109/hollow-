const { chromium } = require('playwright');
const [,, url, out, waitMs = '6000', w = '390', h = '844'] = process.argv;
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: +(process.env.DPR || 1), hasTouch: true });
  const logs = [];
  p.on('console', m => { if (['error', 'warning'].includes(m.type())) logs.push(m.type() + ': ' + m.text()); });
  p.on('pageerror', e => logs.push('pageerror: ' + e.message));
  if (process.env.CLASSIC) await p.addInitScript(() => localStorage.setItem('hollow.view3d', '0'));
  p.on('requestfailed', r => logs.push('FAIL ' + r.url()));
  p.on('response', r => { if (r.status() >= 400) logs.push(r.status() + ' ' + r.url()); });
  if (!process.env.NOSTUB) await p.route('**/__l5e/**', r => r.fulfill({ path: require('path').resolve(__dirname, '../src/src/assets/sprite-warden.png'), contentType: 'image/png' }));
  await p.goto(url, { waitUntil: 'networkidle' });
  await p.waitForTimeout(+waitMs);
  // click through any start / guide button if present
  for (const label of (process.env.CLICK || '').split('|').filter(Boolean)) {
    const btn = p.getByRole('button', { name: new RegExp(label, 'i') }).first();
    if (await btn.count()) { await btn.click().catch(() => {}); await p.waitForTimeout(1500); }
  }
  if (process.env.HOLD) {
    // drag on the movement pad to walk around
    await p.mouse.move(+w * 0.25, +h * 0.8); await p.mouse.down(); await p.mouse.move(+w * 0.25, +h * 0.7, { steps: 5 });
    await p.waitForTimeout(+process.env.HOLD); await p.mouse.up();
  }
  if (process.env.PLAY) {
    // play with the keyboard: wander in a square while spamming attack
    const keys = ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'];
    const end = Date.now() + +process.env.PLAY;
    let i = 0;
    while (Date.now() < end) {
      const k = keys[i++ % 4];
      await p.keyboard.down(k);
      for (let j = 0; j < 6; j++) { await p.keyboard.press('a'); await p.waitForTimeout(200); }
      await p.keyboard.up(k);
    }
  }
  await p.waitForTimeout(+(process.env.AFTER || 500));
  await p.screenshot({ path: out });
  console.log(logs.slice(0, 15).join('\n'));
  await b.close();
})();
