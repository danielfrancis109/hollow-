const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  await p.goto('http://127.0.0.1:8089/?debug', { waitUntil: 'networkidle' });
  await p.waitForTimeout(1500);
  await p.getByRole('button', { name: 'Play' }).click();
  await p.waitForTimeout(800);
  const r = await p.evaluate(() => {
    const c = document.querySelector('.modal.on .card'); const bb = c.getBoundingClientRect();
    const hit = document.elementFromPoint(bb.x + bb.width / 2, bb.y + bb.height / 2);
    return { bb: [bb.x, bb.y, bb.width, bb.height], hit: hit.className, modals: document.querySelectorAll('.modal').length, hitPath: hit.outerHTML.slice(0, 120) };
  });
  console.log(JSON.stringify(r)); console.log(await p.evaluate(() => { const c=document.querySelector('.modal.on .card'); window.__c=c; window.__ev=[]; for (const t of ['pointerdown','mousedown','pointerup','mouseup','click']) document.addEventListener(t, (e) => window.__ev.push(t+':'+(e.target.className||e.target.tagName)+(e.defaultPrevented?'(prevented)':'')), true); return 'onclick:' + typeof c.onclick; })); await p.mouse.click(r.bb[0]+r.bb[2]/2, r.bb[1]+r.bb[3]/2); console.log(await p.evaluate(() => 'same el:' + (document.querySelector('.modal.on .card')===window.__c) + ' connected:' + window.__c.isConnected + ' ev:' + window.__ev.join(',') + ' title:' + document.querySelector('.modal.on h2, .modal.on h1')?.textContent)); await p.waitForTimeout(500); console.log('after click modal on:', await p.locator('.modal.on').count(), 'slots:', await p.evaluate(() => window.__game().slots.length)); const ev = await p.evaluate(() => { const c=document.querySelector('.card'); return c ? getComputedStyle(c).pointerEvents + ' ' + getComputedStyle(document.querySelector('.box')).pointerEvents : 'none'; }); console.log(ev);
  await p.screenshot({ path: '../shots/modal.png' });
  await b.close();
})();
