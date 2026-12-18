// The calls background.js makes into an environment, checked on the wire:
// the extension loaded in Chromium, the Web API of two made-up environments
// routed, the messages sent from a content script as a tool sends them, and
// what reaches the environment - method, address, headers, body - compared
// with what was sent. The tab cases (run.js) stub chrome.runtime.sendMessage
// and never reach background.js; this runs its real path: DB_ENV_DATA (Copy
// data) and DB_ENV_API (Copy view columns), the calls they refuse, apiHere in
// the page's own tab and in a tab of our own.
//
//   node tools/harness/env-api.js
//
// Exit 1 when a check fails. Needs Playwright with its Chromium (as run.js).
const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..', '..');
const DEV = 'contoso-dev.crm4.dynamics.com';
const TEST = 'contoso-test.crm4.dynamics.com';
const API = '/api/data/v9.2/';
const ID = {
  changed: '1a2b3c4d-0000-4000-8000-000000000001',
  made: '1a2b3c4d-0000-4000-8000-000000000002',
  view: '1a2b3c4d-0000-4000-8000-000000000003',
  created: '1a2b3c4d-0000-4000-8000-000000000004'
};
const REFUSED = 'Not a call DynaBoost makes.';

// The extension as Chrome loads it: the repo without its tools, its git and
// anything Chrome refuses in an extension (a name starting with _ or .).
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

// The two environments: every request kept, the Web API answered with made-up rows.
const wire = [];
async function environment(route) {
  const req = route.request();
  const url = new URL(req.url());
  const body = req.postData();
  wire.push({ host: url.hostname, method: req.method(), path: url.pathname + url.search, headers: req.headers(), body: body });
  const json = (status, data, headers) => route.fulfill({ status: status, contentType: 'application/json; odata.metadata=minimal', headers: headers || {}, body: data === undefined ? '' : JSON.stringify(data) });
  if (!url.pathname.startsWith(API)) return route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>Contoso</title><body>Contoso</body>' });
  const p = url.pathname.slice(API.length);
  // A slow answer, for the checks of when our tab goes.
  if (/slow/.test(url.search)) await new Promise((r) => setTimeout(r, 1500));
  if (p === 'WhoAmI') return json(200, { UserId: '1a2b3c4d-0000-4000-8000-0000000000aa', BusinessUnitId: '1a2b3c4d-0000-4000-8000-0000000000bb', OrganizationId: '1a2b3c4d-0000-4000-8000-0000000000cc' });
  if (req.method() === 'PATCH' || req.method() === 'DELETE') return json(204);
  if (req.method() === 'POST' && p === 'savedqueries') return json(201, { savedqueryid: ID.created, name: 'Active Accounts (copy)' });
  if (req.method() === 'POST') return json(204);
  if (p.startsWith('accounts')) return json(200, { value: [{ accountid: ID.changed, name: 'Fabrikam', description: 'A made-up account' }] });
  if (p.startsWith('savedqueries(')) return json(200, { savedqueryid: ID.view, name: 'Active Accounts', layoutxml: '<grid/>', fetchxml: '<fetch/>' });
  return json(200, { value: [] });
}

(async () => {
  const ext = extensionCopy();
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'dynaboost-profile-'));
  // The full Chromium, headless: the headless shell loads no extension.
  const context = await chromium.launchPersistentContext(profile, {
    channel: 'chromium',
    headless: true,
    // Nothing leaves the machine: what the routes below do not answer fails here.
    proxy: { server: 'http://127.0.0.1:9' },
    args: ['--disable-extensions-except=' + ext, '--load-extension=' + ext]
  });
  const failures = [];
  const errors = [];
  try {
    await context.route((u) => u.hostname === DEV || u.hostname === TEST, environment);
    const worker = context.serviceWorkers()[0] || (await context.waitForEvent('serviceworker'));
    const extId = new URL(worker.url()).hostname;

    // The page a tool is opened from: an app of Contoso Dev, with DynaBoost's content scripts in it.
    const page = await context.newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto('https://' + DEV + '/main.aspx?appid=1a2b3c4d-0000-4000-8000-0000000000dd');
    const cdp = await context.newCDPSession(page);
    const worlds = [];
    cdp.on('Runtime.executionContextCreated', (e) => worlds.push(e.context));
    await cdp.send('Runtime.enable');
    let world = null;
    for (let i = 0; i < 50 && !world; i++) {
      world = worlds.find((c) => c.origin === 'chrome-extension://' + extId && c.auxData && !c.auxData.isDefault);
      if (!world) await page.waitForTimeout(100);
    }
    if (!world) throw new Error('No DynaBoost content script in the page.');
    // A message to background.js as a tool sends it - DynaBoost.send from the content script.
    const send = async (msg) => {
      const r = await cdp.send('Runtime.evaluate', {
        contextId: world.id,
        expression: '(async () => { for (let i = 0; i < 50 && !(window.DynaBoost && DynaBoost.send); i++) await new Promise((r) => setTimeout(r, 100)); return DynaBoost.send(' + JSON.stringify(msg) + '); })()',
        awaitPromise: true,
        returnByValue: true
      });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception ? r.exceptionDetails.exception.description : r.exceptionDetails.text);
      return r.result.value;
    };
    const sent = (host, method, p) => wire.filter((w) => w.host === host && w.method === method && w.path === API + p);
    const check = async (name, fn) => {
      try {
        await fn();
        console.log('ok    ' + name);
      } catch (e) {
        failures.push(name);
        console.log('FAIL  ' + name + '\n      ' + e.message.split('\n').join('\n      '));
      }
    };
    const one = (host, method, p) => {
      const got = sent(host, method, p);
      assert.strictEqual(got.length, 1, method + ' ' + p + ' reached ' + host + ' ' + got.length + ' times');
      return got[0];
    };
    const statuses = (r) => {
      assert.ok(r && Array.isArray(r.result), 'no result: ' + JSON.stringify(r));
      return r.result.map((x) => x.status + (x.error ? ' ' + x.error : ''));
    };

    // Copy data's copy and its Undo, into the other environment (a tab of our own).
    const changed = { name: 'Fabrikam', description: null, telephone1: '555-0100', 'parentaccountid@odata.bind': null, 'primarycontactid@odata.bind': '/contacts(1a2b3c4d-0000-4000-8000-000000000005)' };
    const put = { description: 'A made-up account', 'parentaccountid@odata.bind': '/accounts(1a2b3c4d-0000-4000-8000-000000000006)', telephone1: null };
    let r = await send({
      type: 'DB_ENV_DATA',
      host: TEST,
      calls: [
        { method: 'GET', path: 'accounts?$select=name,description&$filter=accountid eq ' + ID.changed },
        { method: 'PATCH', path: 'accounts(' + ID.changed + ')', body: changed, match: 'there' },
        { method: 'PATCH', path: 'accounts(' + ID.made + ')', body: { name: 'Northwind', description: null }, match: 'new' },
        { method: 'DELETE', path: 'accounts(' + ID.made + ')' }
      ]
    });
    await check('DB_ENV_DATA in a tab of our own: GET, PATCH, DELETE answered', () =>
      assert.deepStrictEqual(statuses(r), ['200', '204', '204', '204'], 'answers: ' + JSON.stringify(r))
    );
    await check('DB_ENV_DATA: a PATCH keeps its null columns and lookups (emptied there)', () => {
      const w = one(TEST, 'PATCH', 'accounts(' + ID.changed + ')');
      assert.deepStrictEqual(JSON.parse(w.body), changed);
      assert.strictEqual(w.headers['if-match'], '*');
      assert.match(w.headers['content-type'] || '', /^application\/json/);
    });
    await check('DB_ENV_DATA: a row only made carries If-None-Match: *', () => {
      const w = one(TEST, 'PATCH', 'accounts(' + ID.made + ')');
      assert.deepStrictEqual(JSON.parse(w.body), { name: 'Northwind', description: null });
      assert.strictEqual(w.headers['if-none-match'], '*');
    });
    await check('DB_ENV_DATA: Undo deletes a row the copy made - a DELETE with no body', () => {
      const w = one(TEST, 'DELETE', 'accounts(' + ID.made + ')');
      assert.ok(!w.body, 'a body: ' + w.body);
      assert.ok(!w.headers['content-type'], 'a Content-Type: ' + w.headers['content-type']);
    });

    // Undo putting a row back, in the environment the page is of (its own tab, borrowed).
    const before = wire.length;
    r = await send({
      type: 'DB_ENV_DATA',
      host: DEV,
      calls: [
        { method: 'PATCH', path: 'accounts(' + ID.changed + ')', body: put, match: 'there' },
        { method: 'DELETE', path: 'accounts(' + ID.made + ')' }
      ]
    });
    await check('DB_ENV_DATA in the page\'s own tab: Undo puts back an empty column and deletes', () => {
      assert.deepStrictEqual(statuses(r), ['204', '204'], 'answers: ' + JSON.stringify(r));
      const mine = wire.slice(before);
      const w = mine.filter((x) => x.host === DEV && x.method === 'PATCH');
      assert.strictEqual(w.length, 1, 'PATCHes: ' + w.length);
      assert.deepStrictEqual(JSON.parse(w[0].body), put);
      assert.strictEqual(mine.filter((x) => x.host === DEV && x.method === 'DELETE').length, 1);
    });

    // What is not a call Copy data makes is refused before anything goes out.
    const refused = [
      ['a DELETE with a body', { method: 'DELETE', path: 'accounts(' + ID.made + ')', body: {} }],
      ['a PATCH with no body', { method: 'PATCH', path: 'accounts(' + ID.made + ')' }],
      ['a GET with a body', { method: 'GET', path: 'accounts?$select=name', body: { name: 'x' } }],
      ['an action', { method: 'PATCH', path: 'WinOpportunity', body: {} }],
      ['metadata written', { method: 'PATCH', path: 'EntityDefinitions(' + ID.view + ')', body: {} }],
      ['a path that leaves the API', { method: 'DELETE', path: '../accounts(' + ID.made + ')' }]
    ];
    for (const [name, call] of refused) {
      const n = wire.length;
      const got = await send({ type: 'DB_ENV_DATA', host: TEST, calls: [call] });
      await check('DB_ENV_DATA refuses ' + name, () => {
        assert.deepStrictEqual(got, { error: REFUSED });
        assert.strictEqual(wire.length, n, 'something reached the environment');
      });
    }

    // Copy view columns: the same apiHere, by DB_ENV_API.
    const layout = { layoutxml: '<grid name="resultset"><row name="result" id="accountid"><cell name="name" width="300" /></row></grid>', fetchxml: '<fetch><entity name="account"><attribute name="name" /></entity></fetch>' };
    const made = { name: 'Active Accounts (copy)', returnedtypecode: 'account', querytype: 0, isdefault: false, layoutxml: layout.layoutxml, fetchxml: layout.fetchxml };
    const publish = { ParameterXml: '<importexportxml><entities><entity>account</entity></entities></importexportxml>' };
    r = await send({
      type: 'DB_ENV_API',
      host: TEST,
      calls: [
        { method: 'GET', path: 'savedqueries(' + ID.view + ')?$select=layoutxml,fetchxml' },
        { method: 'PATCH', path: 'savedqueries(' + ID.view + ')', body: layout },
        { method: 'POST', path: 'savedqueries?$select=savedqueryid,name', body: made, prefer: 'return=representation' },
        { method: 'POST', path: 'PublishXml', body: publish }
      ]
    });
    await check('DB_ENV_API: a view read, written, made, published - bodies as sent', () => {
      assert.deepStrictEqual(statuses(r), ['200', '204', '201', '204'], 'answers: ' + JSON.stringify(r));
      assert.strictEqual(r.result[0].data.savedqueryid, ID.view);
      assert.strictEqual(r.result[2].data.savedqueryid, ID.created);
      assert.deepStrictEqual(JSON.parse(one(TEST, 'PATCH', 'savedqueries(' + ID.view + ')').body), layout);
      const post = one(TEST, 'POST', 'savedqueries?$select=savedqueryid,name');
      assert.deepStrictEqual(JSON.parse(post.body), made);
      assert.strictEqual(post.headers.prefer, 'return=representation');
      assert.deepStrictEqual(JSON.parse(one(TEST, 'POST', 'PublishXml').body), publish);
    });
    const n = wire.length;
    const got = await send({ type: 'DB_ENV_API', host: TEST, calls: [{ method: 'PATCH', path: 'accounts(' + ID.changed + ')', body: { name: 'x' } }] });
    await check('DB_ENV_API refuses a row written', () => {
      assert.deepStrictEqual(got, { error: REFUSED });
      assert.strictEqual(wire.length, n, 'something reached the environment');
    });

    // Our tab of the other environment: gone as soon as the tool says it is done.
    const ours = () => context.pages().filter((x) => !x.isClosed() && x.url().includes('//' + TEST + '/')).length;
    const goneWithin = async (ms) => {
      const t = Date.now();
      while (ours() && Date.now() - t < ms) await page.waitForTimeout(50);
      return ours() ? -1 : Date.now() - t;
    };
    await check('DB_ENV_DONE: our tab goes at once, not after its own wait', async () => {
      await send({ type: 'DB_ENV_API', host: TEST, calls: [{ method: 'GET', path: 'savedqueries(' + ID.view + ')?$select=name' }] });
      assert.strictEqual(ours(), 1, 'no tab of our own after a call');
      send({ type: 'DB_ENV_DONE', host: TEST }).catch(() => {});
      const ms = await goneWithin(2000);
      assert.ok(ms >= 0, 'the tab is still there 2 s after DB_ENV_DONE');
    });
    await check('DB_ENV_DONE while a call runs: the tab goes as that call ends', async () => {
      const call = send({ type: 'DB_ENV_API', host: TEST, calls: [{ method: 'GET', path: 'savedqueries(' + ID.view + ')?$select=name&slow=1' }] });
      await page.waitForTimeout(700);
      send({ type: 'DB_ENV_DONE', host: TEST }).catch(() => {});
      await page.waitForTimeout(200);
      assert.strictEqual(ours(), 1, 'the tab went while its call was running');
      const got = await call;
      assert.strictEqual(statuses(got)[0], '200');
      const ms = await goneWithin(2000);
      assert.ok(ms >= 0, 'the tab is still there 2 s after its last call ended');
    });
  } catch (e) {
    failures.push(e.message);
    console.log('FAIL  ' + e.stack);
  } finally {
    await context.close();
    fs.rmSync(ext, { recursive: true, force: true });
    fs.rmSync(profile, { recursive: true, force: true });
  }
  if (errors.length) console.log('page errors (not failures): ' + errors.join(' | '));
  console.log(failures.length ? failures.length + ' failed' : 'all passed');
  process.exit(failures.length ? 1 : 0);
})();
