// Drive the full app: STEPS="text|text|..." clicks visible text in order, then plays with the keyboard.
const { chromium } = require('playwright');
const [,, out, w = '1280', h = '720'] = process.argv;
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: +w, height: +h }, hasTouch: !!process.env.TOUCH });
  const logs = [];
  p.on('console', m => { if (m.type() === 'error') logs.push('console: ' + m.text().slice(0, 300)); });
  p.on('pageerror', e => logs.push('pageerror: ' + e.message + ' ' + (e.stack || '').split('\n')[1]));
  await p.route(/fonts\.(googleapis|gstatic)|__l5e/, r => r.abort());
  if (process.env.INIT) await p.addInitScript(process.env.INIT);
  await p.goto('http://127.0.0.1:8091/index.html', { waitUntil: 'networkidle' });
  await p.waitForTimeout(1500);
  let n = 0;
  for (const step of (process.env.STEPS || '').split('|').filter(Boolean)) {
    if (step.startsWith('wait')) { await p.waitForTimeout(+step.slice(4)); continue; }
    if (step.startsWith('shot')) { await p.screenshot({ path: `${out}-${n++}.png` }); continue; }
    if (step.startsWith('key')) { await p.keyboard.press(step.slice(3)); await p.waitForTimeout(300); continue; }
    if (step.startsWith('play')) {
      const keys = ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'];
      const end = Date.now() + +step.slice(4); let i = 0;
      await p.keyboard.down('a');
      while (Date.now() < end) { const k = keys[i++ % 4]; await p.keyboard.down(k); await p.waitForTimeout(900); await p.keyboard.up(k); if (i % 3 === 0) { await p.keyboard.press('s'); await p.keyboard.press('q'); } }
      await p.keyboard.up('a');
      continue;
    }
    const loc = p.getByText(step, { exact: false }).first();
    try { await loc.click({ timeout: 4000 }); } catch (e) { logs.push('no click: ' + step); }
    await p.waitForTimeout(900);
  }
  await p.screenshot({ path: `${out}-end.png` });
  console.log(logs.slice(0, 20).join('\n') || 'no errors');
  await b.close();
})();
