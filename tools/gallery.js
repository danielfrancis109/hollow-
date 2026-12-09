const { chromium } = require('playwright');
const [,, query, out] = process.argv;
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1400, height: 820 } });
  const logs = []; p.on('pageerror', e => logs.push(e.message)); p.on('console', m => m.type() === 'error' && logs.push(m.text()));
  await p.goto('http://127.0.0.1:8090/?' + query);
  await p.waitForFunction(() => window.done, null, { timeout: 30000 }).catch(() => {});
  await p.screenshot({ path: out });
  console.log(logs.join('\n'));
  await b.close();
})();
