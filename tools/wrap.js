const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const logs = []; p.on('pageerror', e => logs.push(e.message));
  await p.route(/fonts\.(googleapis|gstatic)|__l5e/, r => r.abort());
  await p.goto('http://127.0.0.1:8091/hollow-run.html', { waitUntil: 'networkidle' });
  await p.waitForTimeout(1500);
  console.log(await p.getByText('Campaign').count(), await p.getByText('First Person').count(), logs.join(' | ') || 'ok');
  await p.getByText('First Person').click(); await p.waitForTimeout(2500);
  console.log(p.url(), await p.locator('[data-m=survival]').count());
  await b.close();
})();
