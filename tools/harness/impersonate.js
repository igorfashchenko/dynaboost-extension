// Impersonate on the wire: the extension loaded in Chromium, a made-up
// environment routed, a user picked in the real picker - and what the page
// then sends to the SOAP endpoint (a dashboard's charts ask it) read back:
// the user's CallerId in each envelope, from the page, a frame, XHR and
// fetch, from the very first request of a load; nothing of the page touched
// while nobody is impersonated; you again after Stop; a hint left behind (a
// duplicated tab) not believed.
//
//   node tools/harness/impersonate.js
//
// Exit 1 when a check fails. Needs Playwright with its Chromium (as run.js).
const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..', '..');
const ORG = 'yourorg.crm4.dynamics.com';
const API = '/api/data/v9.2/';
const SOAP = '/XRMServices/2011/Organization.svc/web';
const ME = '1a2b3c4d-0000-4000-8000-0000000000aa';
const EVE = '1a2b3c4d-0000-4000-8000-0000000000e1';
const NS = 'http://schemas.microsoft.com/xrm/2011/Contracts';
const CALLER = '<CallerId xmlns="' + NS + '">' + EVE + '</CallerId>';

function extensionCopy() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dynaboost-ext-'));
  fs.cpSync(ROOT, dir, {
    recursive: true,
    filter: (src) => {
      const rel = path.relative(ROOT, src);
      if (!rel) return true;
      const top = rel.split(path.sep)[0];
      return !['tools', 'node_modules'].includes(top) && !/^[._]/.test(path.basename(src));
    }
  });
  return dir;
}

// The envelopes a page sends: with a header, with none, with an empty one,
// with a CallerId of its own, with another prefix.
const body = (tag) => '<s:Body><Execute xmlns="' + NS + '/Services"><request><RequestName>' + tag + '</RequestName></request></Execute></s:Body>';
const ENV = '<s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/">';
const VERSION = '<SdkClientVersion xmlns="' + NS + '">9.0</SdkClientVersion>';
const envelope = {
  header: (tag) => ENV + '<s:Header>' + VERSION + '</s:Header>' + body(tag) + '</s:Envelope>',
  none: (tag) => ENV + body(tag) + '</s:Envelope>',
  empty: (tag) => ENV + '<s:Header/>' + body(tag) + '</s:Envelope>',
  own: (tag) => ENV + '<s:Header><CallerId xmlns="' + NS + '">' + ME + '</CallerId>' + VERSION + '</s:Header>' + body(tag) + '</s:Envelope>',
  prefix: (tag) =>
    '<?xml version="1.0" encoding="utf-8"?><soap-env:Envelope xmlns:soap-env="http://schemas.xmlsoap.org/soap/envelope/"><soap-env:Header>' + VERSION + '</soap-env:Header>' +
    '<soap-env:Body><RequestName>' + tag + '</RequestName></soap-env:Body></soap-env:Envelope>'
};
// The same, as they should arrive while the tab works as Eve.
const expected = {
  header: (tag) => ENV + '<s:Header>' + CALLER + VERSION + '</s:Header>' + body(tag) + '</s:Envelope>',
  none: (tag) => ENV + '<s:Header>' + CALLER + '</s:Header>' + body(tag) + '</s:Envelope>',
  empty: (tag) => ENV + '<s:Header>' + CALLER + '</s:Header>' + body(tag) + '</s:Envelope>',
  own: (tag) => ENV + '<s:Header>' + CALLER + VERSION + '</s:Header>' + body(tag) + '</s:Envelope>',
  prefix: (tag) => envelope.prefix(tag).replace('<soap-env:Header>', '<soap-env:Header>' + CALLER)
};

// What the made-up pages run: a SOAP request by each means, the first of them
// before anything else on the page.
const SENDER =
  'window.soap = function (how, xml, url) {' +
  '  url = url || ' + JSON.stringify(SOAP) + ';' +
  '  var h = { "Content-Type": "text/xml; charset=utf-8", SOAPAction: "' + NS + '/Services/IOrganizationService/Execute" };' +
  '  if (how === "fetch") return fetch(url, { method: "POST", headers: h, body: xml }).then(function (r) { return r.status; });' +
  '  if (how === "request") return fetch(new Request(url, { method: "POST", headers: h, body: xml })).then(function (r) { return r.status; });' +
  '  if (how === "get") return fetch(url).then(function (r) { return r.status; });' +
  '  return new Promise(function (done) {' +
  '    var x = new XMLHttpRequest();' +
  '    x.open("POST", url, how !== "sync");' +
  '    for (var k in h) x.setRequestHeader(k, h[k]);' +
  '    x.onloadend = function () { done(x.status); };' +
  '    x.send(how === "doc" ? new DOMParser().parseFromString(xml, "text/xml") : how === "bytes" ? new TextEncoder().encode(xml) : xml);' +
  '    if (how === "sync") done(x.status);' +
  '  });' +
  '};';
const pageHtml = (where) =>
  '<!doctype html><html><head><title>Sales Hub</title><script>' + SENDER +
  'window.early = soap("xhr", ' + JSON.stringify(envelope.header(where + '-early')) + ');' +
  '</script></head><body><h1>Sales dashboard</h1>' + (where === 'page' ? '<iframe src="/uclient/blank.htm"></iframe>' : '') + '</body></html>';

const wire = []; // every SOAP request that reached the environment
let worksAs = ''; // who the made-up environment answers as, set by the test
async function environment(route) {
  const req = route.request();
  const url = new URL(req.url());
  const p = url.pathname;
  const json = (status, data) => route.fulfill({ status: status, contentType: 'application/json; odata.metadata=minimal', body: JSON.stringify(data) });
  if (p === SOAP || p === '/api/other') {
    wire.push({ method: req.method(), path: p, body: req.postData() || '', frame: req.frame() === req.frame().page().mainFrame() ? 'page' : 'frame' });
    return route.fulfill({ status: 200, contentType: 'text/xml', body: ENV + '<s:Body/></s:Envelope>' });
  }
  if (p === '/uclient/blank.htm') return route.fulfill({ status: 200, contentType: 'text/html', body: pageHtml('frame') });
  if (!p.startsWith(API)) return route.fulfill({ status: 200, contentType: 'text/html', body: pageHtml('page') });
  const q = p.slice(API.length);
  if (q === 'WhoAmI') return json(200, { UserId: req.headers()['mscrmcallerid'] || worksAs || ME });
  if (q === 'systemusers' && /fetchXml=/.test(url.search)) return json(200, { value: [{ systemuserid: worksAs || ME }] });
  if (q === 'systemusers')
    return json(200, {
      value: [{ systemuserid: EVE, fullname: 'Eve Example', firstname: 'Eve', lastname: 'Example', internalemailaddress: 'eve@example.com', domainname: 'eve@example.com', '_businessunitid_value@OData.Community.Display.V1.FormattedValue': 'Sales' }]
    });
  return json(200, { value: [] });
}

(async () => {
  const ext = extensionCopy();
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'dynaboost-profile-'));
  const context = await chromium.launchPersistentContext(profile, {
    channel: 'chromium',
    headless: true,
    proxy: { server: 'http://127.0.0.1:9' },
    args: ['--disable-extensions-except=' + ext, '--load-extension=' + ext]
  });
  const failures = [];
  const errors = [];
  const check = async (name, fn) => {
    try {
      await fn();
      console.log('ok    ' + name);
    } catch (e) {
      failures.push(name);
      console.log('FAIL  ' + name + '\n      ' + String(e.message).split('\n').join('\n      '));
    }
  };
  const got = (tag) => {
    const w = wire.filter((x) => x.body.includes('<RequestName>' + tag + '</RequestName>'));
    assert.strictEqual(w.length, 1, tag + ' reached the environment ' + w.length + ' times');
    return w[0];
  };
  try {
    await context.route((u) => u.hostname === ORG, environment);
    const worker = context.serviceWorkers()[0] || (await context.waitForEvent('serviceworker'));
    const extId = new URL(worker.url()).hostname;
    const page = await context.newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    const HOME = 'https://' + ORG + '/main.aspx?appid=1a2b3c4d-0000-4000-8000-0000000000dd&pagetype=dashboard';

    // DynaBoost's content script world of a page's top frame, as it is now.
    const inDynaBoost = async (pg, expression) => {
      const cdp = await context.newCDPSession(pg);
      const worlds = [];
      cdp.on('Runtime.executionContextCreated', (e) => worlds.push(e.context));
      await cdp.send('Runtime.enable');
      const top = (await cdp.send('Page.getFrameTree')).frameTree.frame.id;
      let world = null;
      for (let i = 0; i < 50 && !world; i++) {
        world = worlds.find((c) => c.origin === 'chrome-extension://' + extId && c.auxData && !c.auxData.isDefault && c.auxData.frameId === top);
        if (!world) await pg.waitForTimeout(100);
      }
      if (!world) throw new Error('No DynaBoost content script in the page.');
      const r = await cdp.send('Runtime.evaluate', {
        contextId: world.id,
        expression: '(async () => { for (let i = 0; i < 50 && !(window.DynaBoost && DynaBoost.toggle); i++) await new Promise((r) => setTimeout(r, 100)); return ' + expression + '; })()',
        awaitPromise: true,
        returnByValue: true
      });
      await cdp.detach();
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception ? r.exceptionDetails.exception.description : r.exceptionDetails.text);
      return r.result.value;
    };
    const native = (pg) => pg.evaluate(() => /\[native code\]/.test(String(XMLHttpRequest.prototype.send)) && /\[native code\]/.test(String(XMLHttpRequest.prototype.open)) && /\[native code\]/.test(String(window.fetch)));
    const soap = (target, how, xml, url) => target.evaluate(([h, x, u]) => window.soap(h, x, u), [how, xml, url || null]);
    const frameOf = (pg) => pg.frames().find((f) => /blank\.htm/.test(f.url()));

    // ---- nobody impersonated ----
    await page.goto(HOME);
    await page.evaluate(() => window.early);
    await soap(page, 'xhr', envelope.header('you-xhr'));
    await check('nobody impersonated: an envelope goes out as the page made it', () => {
      assert.strictEqual(got('page-early').body, envelope.header('page-early'));
      assert.strictEqual(got('you-xhr').body, envelope.header('you-xhr'));
    });
    await check('nobody impersonated: XMLHttpRequest and fetch of the page are untouched', async () => {
      assert.strictEqual(await native(page), true);
      assert.strictEqual(await page.evaluate(() => document.documentElement.getAttribute('data-dynaboost-imp')), '');
      assert.strictEqual(await page.evaluate(() => sessionStorage.getItem('dynaboost.imp.caller')), null);
    });

    // ---- Eve picked in the picker ----
    wire.length = 0;
    await inDynaBoost(page, "DynaBoost.toggle('impersonate')");
    await page.fill('.db-imp input[data-db="q"]', 'Eve');
    await page.waitForSelector('.db-imp-row');
    worksAs = EVE;
    await Promise.all([page.waitForNavigation(), page.keyboard.press('Enter')]);
    await page.waitForSelector('#dynaboost-imp');
    await page.evaluate(() => window.early);
    await check('as Eve: the label is there and the page was told', async () => {
      assert.match(await page.textContent('#dynaboost-imp'), /Eve Example/);
      assert.strictEqual(await page.evaluate(() => document.documentElement.getAttribute('data-dynaboost-imp')), EVE);
      assert.strictEqual(await page.evaluate(() => sessionStorage.getItem('dynaboost.imp.caller')), EVE);
    });
    await check('as Eve: the first request of the load - before the answer - carries her CallerId', () => {
      assert.strictEqual(got('page-early').body, expected.header('page-early'));
    });
    await check('as Eve: so does the first request of a frame', async () => {
      const frame = frameOf(page);
      assert.ok(frame, 'no frame');
      await frame.evaluate(() => window.early);
      const w = got('frame-early');
      assert.strictEqual(w.body, expected.header('frame-early'));
      assert.strictEqual(w.frame, 'frame');
    });
    for (const kind of Object.keys(envelope)) {
      await soap(page, 'xhr', envelope[kind](kind));
      await check('as Eve: an envelope with ' + ({ header: 'a header', none: 'no header', empty: 'an empty header', own: 'a CallerId of its own', prefix: 'another prefix' })[kind], () =>
        assert.strictEqual(got(kind).body, expected[kind](kind))
      );
    }
    for (const how of ['sync', 'doc', 'bytes', 'fetch', 'request']) {
      const status = await soap(page, how, envelope.header('by-' + how));
      await check('as Eve: sent by ' + ({ sync: 'a synchronous XMLHttpRequest', doc: 'XMLHttpRequest with a document', bytes: 'XMLHttpRequest with bytes', fetch: 'fetch', request: 'fetch with a Request' })[how], () => {
        assert.strictEqual(status, 200);
        assert.strictEqual(got('by-' + how).body, expected.header('by-' + how));
      });
    }
    await soap(frameOf(page), 'fetch', envelope.none('frame-fetch'));
    await check('as Eve: fetch in a frame', () => assert.strictEqual(got('frame-fetch').body, expected.none('frame-fetch')));
    await soap(page, 'xhr', envelope.header('elsewhere'), '/api/other');
    await soap(page, 'xhr', '{"RequestName":"<RequestName>json</RequestName>"}');
    await check('as Eve: a request to another address, and a body that is no envelope, are left alone', () => {
      assert.strictEqual(got('elsewhere').body, envelope.header('elsewhere'));
      assert.strictEqual(got('json').body, '{"RequestName":"<RequestName>json</RequestName>"}');
    });
    await check('as Eve: a GET of the endpoint still answers', async () => assert.strictEqual(await soap(page, 'get'), 200));

    // ---- a tab opened from this one follows it, with no hint of its own ----
    wire.length = 0;
    const [child] = await Promise.all([context.waitForEvent('page'), page.evaluate((u) => void window.open(u, '_blank', 'noopener'), HOME)]);
    child.on('pageerror', (e) => errors.push(e.message));
    await child.waitForSelector('#dynaboost-imp');
    await soap(child, 'xhr', envelope.header('child'));
    await check('a tab opened from it works as Eve too', () => assert.strictEqual(got('child').body, expected.header('child')));
    await child.close();

    // ---- Stop ----
    wire.length = 0;
    worksAs = '';
    await Promise.all([page.waitForNavigation(), page.click('#dynaboost-imp .db-imp-x')]);
    await page.evaluate(() => window.early);
    await soap(page, 'xhr', envelope.header('after-stop'));
    await check('stopped: you again - envelopes as the page made them, the page untouched', async () => {
      assert.strictEqual(got('page-early').body, envelope.header('page-early'));
      assert.strictEqual(got('after-stop').body, envelope.header('after-stop'));
      assert.strictEqual(await native(page), true);
      assert.strictEqual(await page.evaluate(() => sessionStorage.getItem('dynaboost.imp.caller')), null);
    });

    // ---- a hint left behind: a duplicated tab, a session brought back ----
    wire.length = 0;
    await page.evaluate((id) => sessionStorage.setItem('dynaboost.imp.caller', id), EVE);
    await page.reload();
    await page.evaluate(() => window.early);
    await soap(page, 'xhr', envelope.header('stale'));
    await check('a hint with no impersonation behind it is not believed', async () => {
      assert.strictEqual(got('page-early').body, envelope.header('page-early'));
      assert.strictEqual(got('stale').body, envelope.header('stale'));
      assert.strictEqual(await page.evaluate(() => sessionStorage.getItem('dynaboost.imp.caller')), null);
    });

    await check('no error on the pages', () => assert.deepStrictEqual(errors, []));
  } finally {
    await context.close();
    fs.rmSync(ext, { recursive: true, force: true });
    fs.rmSync(profile, { recursive: true, force: true });
  }
  if (failures.length) {
    console.log('\n' + failures.length + ' failed');
    process.exit(1);
  }
  console.log('\nall passed');
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
