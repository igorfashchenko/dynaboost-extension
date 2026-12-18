// Edit flow's Connections pane (src/flow-connections.js) in the real editor
// page, on a made-up flow and made-up lists - a stub chrome answers for the
// Power Automate tab. Screenshots of each step in both modes in out/flow-conns:
//   NODE_PATH=$(npm root -g) node tools/harness/flow-conns.js
const { chromium } = require('playwright');
const path = require('path');
const ROOT = path.resolve(__dirname, '..', '..');
const OUT = path.join(__dirname, 'out', 'flow-conns');
require('fs').mkdirSync(OUT, { recursive: true });
const ENV = 'Default-00000000-0000-0000-0000-000000000001';
const FLOW = '11111111-2222-3333-4444-555555555555';
const API = '/providers/Microsoft.PowerApps/apis/';
const flowJson = {
  name: FLOW,
  properties: {
    displayName: 'Contoso | Order | Send confirmation',
    state: 'Started',
    lastModifiedTime: '2026-12-10T10:00:00Z',
    connectionReferences: {
      shared_commondataserviceforapps: { connectionName: 'shared-commondataser-aaaa', source: 'Embedded', id: API + 'shared_commondataserviceforapps', displayName: 'Microsoft Dataverse', apiName: 'commondataserviceforapps' },
      shared_sharepointonline: { connectionName: 'shared-sharepointonl-bbbb', source: 'Embedded', id: API + 'shared_sharepointonline', displayName: 'SharePoint', apiName: 'sharepointonline' }
    },
    definition: {
      triggers: { When_an_order_is_added: { type: 'OpenApiConnectionWebhook', inputs: { host: { apiId: API + 'shared_commondataserviceforapps', connectionName: 'shared_commondataserviceforapps', operationId: 'SubscribeWebhookTrigger' } } } },
      actions: {
        Get_order: { type: 'OpenApiConnection', inputs: { host: { connectionName: 'shared_commondataserviceforapps', operationId: 'GetItem' } } },
        Create_file: { type: 'OpenApiConnection', inputs: { host: { connectionName: 'shared_sharepointonline', operationId: 'CreateFile' } } }
      }
    }
  }
};
const conn = (name, api, title, by, status) => ({ name, id: API + api + '/connections/' + name, properties: { apiId: API + api, displayName: title, createdBy: { displayName: by }, statuses: [{ status: status || 'Connected' }], environment: { name: ENV } } });
const lists = {
  conns: [
    conn('shared-commondataser-aaaa', 'shared_commondataserviceforapps', 'alex@example.com', 'Alex Example'),
    conn('shared-commondataser-cccc', 'shared_commondataserviceforapps', 'Microsoft Dataverse', 'Alex Example', 'Error'),
    conn('shared-commondataser-svc1', 'shared_commondataserviceforapps', 'svc-flows@example.com', 'Service Account'),
    conn('shared-sharepointonl-bbbb', 'shared_sharepointonline', 'alex@example.com', 'Alex Example'),
    conn('shared-sharepointonl-svc2', 'shared_sharepointonline', 'svc-flows@example.com', 'Service Account'),
    conn('shared-office365-dddd', 'shared_office365', 'alex@example.com', 'Alex Example')
  ],
  refs: [
    { connectionreferencelogicalname: 'contoso_shareddataverse_a1b2c', connectionreferencedisplayname: 'Contoso Service Account - Dataverse', connectorid: API + 'shared_commondataserviceforapps', connectionid: 'shared-commondataser-svc1', statecode: 0, '_ownerid_value@OData.Community.Display.V1.FormattedValue': 'Service Account' },
    { connectionreferencelogicalname: 'contoso_sharedsharepoint_d3e4f', connectionreferencedisplayname: 'Contoso Service Account - SharePoint', connectorid: API + 'shared_sharepointonline', connectionid: 'shared-sharepointonl-svc2', statecode: 0, '_ownerid_value@OData.Community.Display.V1.FormattedValue': 'Service Account' },
    { connectionreferencelogicalname: 'contoso_sharedoutlook_g5h6i', connectionreferencedisplayname: 'Contoso Mailbox - Outlook', connectorid: API + 'shared_office365', connectionid: '', statecode: 0 }
  ],
  refsRead: true,
  tried: [{ from: 'Flow API · shared_sharepointonline', ok: false, status: 404, error: 'HTTP 404' }, { from: 'Dataverse', ok: true, n: 3 }]
};
(async () => {
  const browser = await chromium.launch();
  const shots = [];
  for (const theme of ['light', 'dark']) {
    const page = await browser.newPage({ viewport: { width: 1300, height: 820 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.exposeFunction('__answer', (op, body) => {
      if (op === 'get') return { via: 'flow', flow: flowJson };
      if (op === 'connections') return lists;
      if (op === 'draft') return { available: false };
      return {};
    });
    await page.addInitScript(() => {
      const noop = () => {};
      const area = { get: (k, cb) => (cb ? cb({}) : Promise.resolve({})), set: (v, cb) => (cb ? cb() : Promise.resolve()), remove: (k, cb) => (cb ? cb() : Promise.resolve()) };
      window.chrome = {
        runtime: { id: 'harness', getURL: (p) => '/' + p, sendMessage: () => Promise.resolve({}), onMessage: { addListener: noop }, lastError: undefined },
        storage: { local: area, sync: area, session: area, onChanged: { addListener: noop } },
        tabs: {
          query: (q, cb) => cb([{ id: 7, url: 'https://make.powerautomate.com/environments/x/flows/y', status: 'complete', active: true, incognito: false }]),
          sendMessage: (id, msg, cb) => window.__answer(msg.op, msg.body).then((d) => cb({ ok: true, data: d })),
          getCurrent: (cb) => cb(null)
        }
      };
    });
    await page.goto('file://' + path.join(ROOT, 'src/flow-editor.html') + '?env=' + ENV + '&flow=' + FLOW + '&theme=' + theme);
    await page.waitForSelector('#conns');
    await page.click('#conns');
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(OUT, theme + '-1-flow.png') });
    // Change Dataverse: the picker, its search
    await page.click('[data-cn="pick"][data-key="shared_commondataserviceforapps"]');
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(OUT, theme + '-2-pick.png') });
    await page.fill('#cn-q', 'svc');
    await page.waitForTimeout(150);
    await page.screenshot({ path: path.join(OUT, theme + '-3-search.png') });
    await page.click('[data-cn="type"][data-type="ref"]');
    await page.click('[data-cn="set"][data-id="r:contoso_shareddataverse_a1b2c"]');
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(OUT, theme + '-4-set.png') });
    // Add a connector: Outlook connection
    await page.click('[data-cn="add"]');
    await page.fill('#cn-q', 'office');
    await page.waitForTimeout(150);
    await page.click('[data-cn="set"][data-id="c:shared-office365-dddd"]');
    await page.waitForTimeout(300);
    const json = JSON.parse(await page.$eval('#ed', (e) => e.value));
    await page.screenshot({ path: path.join(OUT, theme + '-5-added.png') });
    console.log(theme, 'errors:', errors.length ? errors : 'none');
    console.log(theme, 'refs:', JSON.stringify(json.connectionReferences, null, 1).slice(0, 900));
    console.log(theme, 'save enabled:', await page.$eval('#save', (b) => !b.disabled), 'status:', await page.$eval('#status', (s) => s.textContent));
    await page.close();
  }
  await browser.close();
})();
