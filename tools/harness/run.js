// Runs a case file in Chromium and leaves screenshots and data in
// tools/harness/out/<case>/: <key>-light.png, <key>-dark.png, <key>.json.
//
//   node tools/harness/run.js export-run          every case
//   node tools/harness/run.js export-run main     one case
//
// Needs Playwright with Chromium (npm i -D playwright && npx playwright
// install chromium, anywhere on the machine - NODE_PATH points at it).
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..', '..');
const name = process.argv[2];
const only = process.argv[3];
if (!name) {
  console.error('which case? one of: ' + fs.readdirSync(path.join(__dirname, 'cases')).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).join(', '));
  process.exit(2);
}
const cfg = JSON.parse(fs.readFileSync(path.join(__dirname, 'cases', name + '.json'), 'utf8'));
const out = path.join(__dirname, 'out', name);
fs.mkdirSync(out, { recursive: true });
const built = path.join(out, '.feature.js');
fs.writeFileSync(built, execFileSync('python3', [path.join(__dirname, 'expose.py'), path.join(ROOT, cfg.feature)].concat(cfg.expose || [])));

(async () => {
  const browser = await chromium.launch();
  const failures = [];
  for (const dark of [false, true]) {
    const page = await browser.newPage({ viewport: { width: (cfg.viewport || [1300, 1400])[0], height: (cfg.viewport || [1300, 1400])[1] } });
    page.on('pageerror', (e) => failures.push((dark ? 'dark: ' : 'light: ') + e.message));
    await page.goto('about:blank');
    await page.addScriptTag({ path: path.join(__dirname, 'stub.js') });
    for (const f of cfg.with || []) await page.addScriptTag({ path: path.join(ROOT, f) });
    await page.addScriptTag({ path: built });
    await page.addScriptTag({ path: path.join(__dirname, 'cases', name + '.js') });
    const keys = await page.evaluate(() => Object.keys(window.harness.cases()));
    for (const key of keys) {
      if (only && key !== only) continue;
      const data = await page.evaluate(
        async ([key, dark]) => {
          const h = window.harness;
          const ctx = h.cases()[key];
          // data and render may answer at once or with a promise (a tab built as it is in use).
          const data = h.data ? await h.data(window.__t, ctx) : null;
          const html = await h.render(window.__t, ctx);
          document.open();
          document.write(html);
          document.close();
          if (window.DynaBoost && DynaBoost.themeTab) DynaBoost.themeTab(window, dark);
          return data;
        },
        [key, dark]
      );
      await page.waitForTimeout(200);
      await page.screenshot({ path: path.join(out, key + (dark ? '-dark' : '-light') + '.png'), fullPage: true });
      if (!dark && data) fs.writeFileSync(path.join(out, key + '.json'), JSON.stringify(data, null, 1));
      console.log((dark ? 'dark  ' : 'light ') + key);
    }
    await page.close();
  }
  await browser.close();
  fs.unlinkSync(built);
  if (failures.length) {
    console.error('page errors:\n  ' + failures.join('\n  '));
    process.exit(1);
  }
  console.log('see ' + path.relative(ROOT, out));
})();
