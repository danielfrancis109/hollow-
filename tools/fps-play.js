const { chromium } = require('playwright');
const [,, url, outPrefix, seconds = '60', w = '1280', h = '720'] = process.argv;
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: +(process.env.DPR || 1), hasTouch: false });
  const logs = [];
  p.on('console', m => { if (['error', 'warning'].includes(m.type())) logs.push(m.type() + ': ' + m.text()); });
  p.on('pageerror', e => logs.push('pageerror: ' + e.message));
  await p.goto(url, { waitUntil: 'networkidle' });
  await p.waitForTimeout(2500);
  await p.getByRole('button', { name: 'Play' }).click();
  await p.waitForTimeout(1200);
  const shotsAt = (process.env.SHOTS || '8,25,45').split(',').map(Number);
  const start = Date.now();
  let shot = 0;
  const cx = +w / 2, cy = +h / 2;
  await p.mouse.move(cx, cy);
  let turn = 0;
  while ((Date.now() - start) / 1000 < +seconds) {
    // answer any power / perk pick
    if (await p.locator('.modal.on .card').count()) { await p.keyboard.press('1'); await p.waitForTimeout(500); continue; }
    if (await p.locator('.modal.on [data-a=again]').count()) break;
    const keys = ['w', 'a', 's', 'd'];
    const k = keys[turn % 4];
    await p.keyboard.down(k);
    await p.mouse.down();
    // drag to look (pointer lock is refused headless, so drag-look is used)
    for (let i = 0; i < 8; i++) { await p.mouse.move(cx + Math.sin(turn + i / 8) * 120, cy + 10, { steps: 2 }); await p.waitForTimeout(90); }
    await p.mouse.up();
    await p.keyboard.up(k);
    for (const s of ['1', '2', '3']) await p.keyboard.press(s);
    if (turn % 5 === 2) await p.keyboard.press('f');
    turn++;
    const t = (Date.now() - start) / 1000;
    if (shot < shotsAt.length && t >= shotsAt[shot]) { await p.screenshot({ path: `${outPrefix}-${shot}.png` }); shot++; }
  }
  await p.screenshot({ path: `${outPrefix}-end.png` });
  console.log([...new Set(logs)].slice(0, 15).join('\n'));
  await b.close();
})();
