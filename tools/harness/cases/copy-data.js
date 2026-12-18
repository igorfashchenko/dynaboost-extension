// Copy data: a made-up table "Product Type" (new_producttype) in two made-up
// environments, answered by fake ones behind chrome.runtime.sendMessage
// (DB_ENV_DATA) - the tab is built in a frame, clicked through as a person
// would, and its HTML shown.
(function () {
  const FROM = 'yourorg-dev.crm4.dynamics.com';
  const TO = 'yourorg-test.crm4.dynamics.com';
  const id = (n) => '10000000-0000-0000-0000-0000000000' + (n < 10 ? '0' : '') + n;
  const unit = (n) => '20000000-0000-0000-0000-00000000000' + n;
  const group = (n) => '30000000-0000-0000-0000-00000000000' + n;
  const user = (env, n) => (env === FROM ? '4' : '5') + '0000000-0000-0000-0000-00000000000' + n;
  const L = (t) => ({ UserLocalizedLabel: { Label: t } });
  const FV = '@OData.Community.Display.V1.FormattedValue';
  const LT = '@Microsoft.Dynamics.CRM.lookuplogicalname';
  const NAV = '@Microsoft.Dynamics.CRM.associatednavigationproperty';

  const attr = (name, label, type, more) => Object.assign({ LogicalName: name, DisplayName: L(label), AttributeType: type, AttributeTypeName: { Value: type + 'Type' }, IsValidForCreate: true, IsValidForUpdate: true, IsValidForRead: true, AttributeOf: null, SourceType: 0 }, more || {});
  const TABLES = {
    new_producttype: {
      LogicalName: 'new_producttype', DisplayName: L('Product Type'), DisplayCollectionName: L('Product Types'), EntitySetName: 'new_producttypes', PrimaryIdAttribute: 'new_producttypeid', PrimaryNameAttribute: 'new_name',
      Attributes: [
        attr('new_producttypeid', 'Product Type', 'Uniqueidentifier'), attr('new_name', 'Name', 'String'), attr('new_code', 'Code', 'String'), attr('new_margin', 'Margin %', 'Decimal'), attr('new_description', 'Description', 'Memo'),
        attr('new_unitid', 'Unit', 'Lookup'), attr('new_groupid', 'Group', 'Lookup'), attr('new_parentid', 'Parent type', 'Lookup'), attr('ownerid', 'Owner', 'Owner'),
        attr('statecode', 'Status', 'State'), attr('statuscode', 'Status Reason', 'Status'), attr('createdon', 'Created On', 'DateTime', { IsValidForCreate: false, IsValidForUpdate: false }),
        attr('modifiedon', 'Modified On', 'DateTime', { IsValidForCreate: false, IsValidForUpdate: false }),
        attr('new_icon', 'Icon', 'Virtual', { AttributeTypeName: { Value: 'ImageType' } }), attr('new_legacycode', 'Legacy code', 'String')
      ]
    },
    new_unit: {
      // A unit has a key of its own: its symbol. One with the same symbol under another id cannot be made again.
      Keys: [{ KeyAttributes: ['new_symbol'] }],
      LogicalName: 'new_unit', DisplayName: L('Unit'), DisplayCollectionName: L('Units'), EntitySetName: 'new_units', PrimaryIdAttribute: 'new_unitid', PrimaryNameAttribute: 'new_name',
      Attributes: [attr('new_unitid', 'Unit', 'Uniqueidentifier'), attr('new_name', 'Name', 'String'), attr('new_symbol', 'Symbol', 'String'), attr('new_groupid', 'Group', 'Lookup'), attr('statecode', 'Status', 'State'), attr('statuscode', 'Status Reason', 'Status')]
    },
    new_group: {
      LogicalName: 'new_group', DisplayName: L('Group'), DisplayCollectionName: L('Groups'), EntitySetName: 'new_groups', PrimaryIdAttribute: 'new_groupid', PrimaryNameAttribute: 'new_name',
      Attributes: [attr('new_groupid', 'Group', 'Uniqueidentifier'), attr('new_name', 'Name', 'String'), attr('statecode', 'Status', 'State'), attr('statuscode', 'Status Reason', 'Status')]
    },
    // A campaign names its messages and its segment inside its definition - a text, as a journey does.
    new_campaign: {
      LogicalName: 'new_campaign', DisplayName: L('Campaign'), DisplayCollectionName: L('Campaigns'), EntitySetName: 'new_campaigns', PrimaryIdAttribute: 'new_campaignid', PrimaryNameAttribute: 'new_name',
      Attributes: [attr('new_campaignid', 'Campaign', 'Uniqueidentifier'), attr('new_name', 'Name', 'String'), attr('new_definition', 'Definition', 'Memo'), attr('statecode', 'Status', 'State'), attr('statuscode', 'Status Reason', 'Status')]
    },
    new_message: {
      LogicalName: 'new_message', DisplayName: L('Message'), DisplayCollectionName: L('Messages'), EntitySetName: 'new_messages', PrimaryIdAttribute: 'new_messageid', PrimaryNameAttribute: 'new_name',
      Attributes: [attr('new_messageid', 'Message', 'Uniqueidentifier'), attr('new_name', 'Name', 'String'), attr('new_text', 'Text', 'Memo'), attr('new_senderid', 'Sender', 'Lookup'), attr('statecode', 'Status', 'State'), attr('statuscode', 'Status Reason', 'Status')]
    },
    new_segment: {
      LogicalName: 'new_segment', DisplayName: L('Segment'), DisplayCollectionName: L('Segments'), EntitySetName: 'new_segments', PrimaryIdAttribute: 'new_segmentid', PrimaryNameAttribute: 'new_name',
      Attributes: [attr('new_segmentid', 'Segment', 'Uniqueidentifier'), attr('new_name', 'Name', 'String'), attr('statecode', 'Status', 'State'), attr('statuscode', 'Status Reason', 'Status')]
    },
    new_sender: {
      LogicalName: 'new_sender', DisplayName: L('Sender'), DisplayCollectionName: L('Senders'), EntitySetName: 'new_senders', PrimaryIdAttribute: 'new_senderid', PrimaryNameAttribute: 'new_name',
      Attributes: [attr('new_senderid', 'Sender', 'Uniqueidentifier'), attr('new_name', 'Name', 'String'), attr('statecode', 'Status', 'State'), attr('statuscode', 'Status Reason', 'Status')]
    },
    systemuser: { LogicalName: 'systemuser', DisplayName: L('User'), EntitySetName: 'systemusers', PrimaryIdAttribute: 'systemuserid', PrimaryNameAttribute: 'fullname', Attributes: [] },
    account: { LogicalName: 'account', DisplayName: L('Account'), EntitySetName: 'accounts', PrimaryIdAttribute: 'accountid', PrimaryNameAttribute: 'name', Attributes: [] },
    contact: { LogicalName: 'contact', DisplayName: L('Contact'), EntitySetName: 'contacts', PrimaryIdAttribute: 'contactid', PrimaryNameAttribute: 'fullname', Attributes: [] }
  };
  Object.values(TABLES).forEach((t, i) => (t.MetadataId = 'aa000000-0000-0000-0000-0000000000' + String(10 + i)));
  const SOLUTION = 'bb000000-0000-0000-0000-000000000001';
  const VIEWS = [
    { savedqueryid: id(90), name: 'Active Product Types', isdefault: true, fetchxml: '<fetch><entity name="new_producttype"><attribute name="new_name"/><order attribute="new_name"/><filter><condition attribute="statecode" operator="eq" value="0"/></filter></entity></fetch>' },
    { savedqueryid: id(91), name: 'Inactive Product Types', isdefault: false, fetchxml: '<fetch><entity name="new_producttype"><attribute name="new_name"/><filter><condition attribute="statecode" operator="eq" value="1"/></filter></entity></fetch>' }
  ];

  const look = (row, col, table, nav, toId, name) => {
    row['_' + col + '_value'] = toId;
    row['_' + col + '_value' + FV] = name;
    row['_' + col + '_value' + LT] = table;
    row['_' + col + '_value' + NAV] = nav;
    return row;
  };
  const state = (row, code) => Object.assign(row, { statecode: code, ['statecode' + FV]: code ? 'Inactive' : 'Active', statuscode: code ? 2 : 1, ['statuscode' + FV]: code ? 'Inactive' : 'Active' });

  function stores() {
    const type = (env, n, name, code, margin, opts) => {
      const o = opts || {};
      const row = state({ new_producttypeid: id(n), new_name: name, new_code: code, new_margin: margin, ['new_margin' + FV]: margin.toFixed(2), new_description: o.text || null, new_legacycode: null, modifiedon: '2026-11-' + String(2 + n).padStart(2, '0') + 'T09:1' + n + ':00Z' }, o.inactive ? 1 : 0);
      if (o.unit) look(row, 'new_unitid', 'new_unit', 'new_UnitId', unit(o.unit[0]), o.unit[1]);
      if (o.group) look(row, 'new_groupid', 'new_group', 'new_GroupId', group(o.group[0]), o.group[1]);
      if (o.parent) look(row, 'new_parentid', 'new_producttype', 'new_ParentId', id(o.parent[0]), o.parent[1]);
      look(row, 'ownerid', 'systemuser', 'ownerid', user(env, o.owner || 1), o.owner === 2 ? 'Mia Novak' : 'Alex Maker');
      return row;
    };
    const u = (n, name, symbol, g) => {
      const row = state({ new_unitid: unit(n), new_name: name, new_symbol: symbol }, 0);
      if (g) look(row, 'new_groupid', 'new_group', 'new_GroupId', group(g[0]), g[1]);
      return row;
    };
    const g = (n, name) => state({ new_groupid: group(n), new_name: name }, 0);
    const cid = (n) => '70000000-0000-0000-0000-00000000000' + n;
    const mid = (n) => '71000000-0000-0000-0000-00000000000' + n;
    const sid = (n) => '72000000-0000-0000-0000-00000000000' + n;
    const snd = (n) => '73000000-0000-0000-0000-00000000000' + n;
    const step = (n) => '7f000000-0000-0000-0000-00000000000' + n; // a step's own id: no row of any table
    const campaign = (n, name, seg, msgs) =>
      state({ new_campaignid: cid(n), new_name: name, new_definition: JSON.stringify({ segmentId: sid(seg), steps: msgs.map((m, i) => ({ id: step(i + 1), type: 'send', messageId: mid(m) })) }) }, 0);
    const message = (n, name, sender, senderName) => look(state({ new_messageid: mid(n), new_name: name, new_text: 'Hello {{firstname}}' }, 0), 'new_senderid', 'new_sender', 'new_SenderId', snd(sender), senderName);
    const marketing = {
      new_campaigns: [campaign(1, 'Welcome series', 1, [1, 2]), campaign(2, 'Renewal reminder', 2, [3]), campaign(3, 'Plain note', 0, [])],
      new_messages: [message(1, 'Welcome SMS', 1, 'Contoso'), message(2, 'Tips after a week', 1, 'Contoso'), message(3, 'Renewal SMS', 2, 'Contoso Care')],
      new_segments: [state({ new_segmentid: sid(1), new_name: 'New customers' }, 0), state({ new_segmentid: sid(2), new_name: 'Renewals in 30 days' }, 0)],
      new_senders: [state({ new_senderid: snd(1), new_name: 'Contoso' }, 0), state({ new_senderid: snd(2), new_name: 'Contoso Care' }, 0)]
    };
    marketing.new_campaigns[2].new_definition = null;
    // Named under a word that says nothing ("fallback"): found only by Search every table.
    marketing.new_campaigns[1].new_definition = marketing.new_campaigns[1].new_definition.replace('{', '{"fallback":"' + snd(2) + '",');
    const users = (env) => [
      { systemuserid: user(env, 1), domainname: 'alex.maker@example.com', azureactivedirectoryobjectid: '60000000-0000-0000-0000-000000000001', fullname: 'Alex Maker' },
      { systemuserid: user(env, 2), domainname: 'mia.novak@example.com', azureactivedirectoryobjectid: '60000000-0000-0000-0000-000000000002', fullname: 'Mia Novak' }
    ];
    return {
      [FROM]: {
        new_producttypes: [
          type(FROM, 1, 'Hardware', 'HW', 22, { unit: [1, 'Piece'], group: [1, 'Goods'] }),
          type(FROM, 2, 'Software licence', 'SW', 35.5, { unit: [2, 'Licence'], group: [2, 'Digital'], owner: 2, text: 'Sold per seat, renewed every year.' }),
          type(FROM, 3, 'Subscription', 'SUB', 30, { unit: [3, 'Month'], group: [2, 'Digital'], parent: [2, 'Software licence'] }),
          type(FROM, 4, 'Consulting', 'CON', 45, { unit: [4, 'Hour'], group: [3, 'Services'] }),
          type(FROM, 5, 'Training', 'TRN', 40, { unit: [4, 'Hour'], group: [3, 'Services'], parent: [4, 'Consulting'] }),
          type(FROM, 6, 'Support plan', 'SUP', 28, { unit: [3, 'Month'], group: [3, 'Services'] }),
          type(FROM, 7, 'Spare part', 'SP', 18, { unit: [1, 'Piece'], group: [1, 'Goods'], parent: [1, 'Hardware'] }),
          type(FROM, 8, 'Rental', 'RNT', 25, { unit: [5, 'Day'], group: [1, 'Goods'], inactive: true })
        ],
        new_units: [u(1, 'Piece', 'pc', [1, 'Goods']), u(2, 'Licence', 'lic', [2, 'Digital']), u(3, 'Month', 'mo'), u(4, 'Hour', 'h', [3, 'Services']), u(5, 'Day', 'd')],
        new_groups: [g(1, 'Goods'), g(2, 'Digital'), g(3, 'Services')],
        systemusers: users(FROM),
        solutions: [{ solutionid: SOLUTION, friendlyname: 'My Products', uniquename: 'MyProducts', ismanaged: false, isvisible: true }, { solutionid: 'bb000000-0000-0000-0000-000000000002', friendlyname: 'Campaigns', uniquename: 'Campaigns', ismanaged: false, isvisible: true }],
        solutioncomponents: ['new_producttype', 'new_unit', 'new_group'].map((n) => ({ objectid: TABLES[n].MetadataId, _solutionid_value: SOLUTION, componenttype: 1 })),
        ...marketing
      },
      [TO]: {
        new_producttypes: [
          type(TO, 1, 'Hardware', 'HW', 22, { unit: [1, 'Piece'], group: [1, 'Goods'] }),
          type(TO, 2, 'Software license', 'SW', 33, { unit: [2, 'Licence'], group: [2, 'Digital'] }),
          type(TO, 6, 'Support plan', 'SUP', 28, { unit: [1, 'Piece'], group: [1, 'Goods'] })
        ],
        new_units: [u(1, 'Piece', 'pc', [1, 'Goods']), u(2, 'Licence', 'lic', [2, 'Digital']), Object.assign(u(5, 'Day', 'd'), { new_unitid: '2f000000-0000-0000-0000-000000000005' })],
        new_groups: [g(1, 'Goods'), g(2, 'Digital')],
        new_campaigns: [],
        new_messages: [],
        new_segments: [state({ new_segmentid: sid(2), new_name: 'Renewals in 30 days' }, 0)],
        new_senders: [state({ new_senderid: snd(1), new_name: 'Contoso' }, 0)],
        systemusers: users(TO)
      }
    };
  }

  // The fake environments: what DB_ENV_DATA would bring back from a tab of each.
  function world() {
    const data = stores();
    const calls = [];
    const pidOf = (set) => Object.values(TABLES).find((t) => t.EntitySetName === set).PrimaryIdAttribute;
    function answer(host, c) {
      calls.push(host.split('.')[0] + ' ' + c.method + ' ' + c.path.split('?')[0]);
      const p = c.path;
      const env = data[host];
      let m;
      if (p.startsWith('EntityDefinitions?')) return { status: 200, data: { value: Object.values(TABLES).map((t) => Object.assign({}, t, { Attributes: undefined, IsIntersect: false, IsPrivate: false })) } };
      if ((m = /^EntityDefinitions\(LogicalName='([a-z_]+)'\)/.exec(p))) {
        const t = TABLES[m[1]];
        if (!t) return { status: 404, error: 'No such table.' };
        // The other environment has no "Legacy code" column.
        return { status: 200, data: host === TO ? Object.assign({}, t, { Attributes: t.Attributes.filter((a) => a.LogicalName !== 'new_legacycode') }) : t };
      }
      if (p.startsWith('savedqueries?')) return { status: 200, data: { value: VIEWS } };
      if ((m = /^([a-z_]+)\?fetchXml=(.*)$/.exec(p))) {
        const xml = decodeURIComponent(m[2]);
        const conds = Array.from(xml.matchAll(/attribute="([a-z_]+)" operator="eq" value="([^"]+)"/g));
        return { status: 200, data: { value: (env[m[1]] || []).filter((r) => conds.every((c) => String(r[c[1]]) === c[2])) } };
      }
      if ((m = /^([a-z_]+)\?(.*)$/.exec(p)) && c.method === 'GET') {
        if (!env[m[1]]) return { status: 404, error: 'Resource not found for the segment.' };
        const filter = decodeURIComponent((/\$filter=(.*)$/.exec(m[2]) || [])[1] || '');
        const groups = filter.split(' or ').map((g) => g.trim().replace(/^\(|\)$/g, '').split(' and ').map((x) => /^(\S+) eq (.+)$/.exec(x.trim())).filter(Boolean)).filter((g) => g.length);
        const is = (r, x) => String(r[x[1]] == null ? 'null' : r[x[1]]).toLowerCase() === x[2].replace(/^'|'$/g, '').toLowerCase();
        return { status: 200, data: { value: env[m[1]].filter((r) => groups.some((g) => g.every((x) => is(r, x)))).map((r) => Object.assign({}, r)) } };
      }
      if ((m = /^([a-z_]+)\(([0-9a-f-]{36})\)$/.exec(p))) {
        const list = env[m[1]];
        if (!list) return { status: 404, error: 'Resource not found for the segment.' };
        const pid = pidOf(m[1]);
        const at = list.findIndex((r) => r[pid] === m[2]);
        if (c.method === 'DELETE') {
          if (at < 0) return { status: 404, error: 'Does not exist.' };
          list.splice(at, 1);
          return { status: 204, data: null };
        }
        if (c.match === 'new' && at >= 0) return { status: 412, error: 'A record with matching key values already exists.' };
        if (c.match === 'there' && at < 0) return { status: 404, error: 'Does not exist.' };
        // Mia Novak is a user there too, but may not read product types there: a row given to her is refused.
        if (host === TO && m[1] === 'new_producttypes' && c.body && /5\d+-0000-0000-0000-000000000002\)$/.test(String(c.body['ownerid@odata.bind'] || ''))) {
          return { status: 403, error: "Read Privilege Check For Owner failed with exception: Principal user (Id=50000000-0000-0000-0000-000000000002, type=8, roleCount=1) is missing prvReadnew_producttype privilege on OTC=10900 for entity 'new_producttype'." };
        }
        // Consulting is refused there, as a plug-in would.
        if (host === TO && c.body && c.body.new_code === 'CON') return { status: 400, error: 'Margin above 40 % needs an approval (plug-in).' };
        const row = at >= 0 ? list[at] : { [pid]: m[2] };
        for (const [k, v] of Object.entries(c.body || {})) {
          const b = /^(.+)@odata\.bind$/.exec(k);
          if (!b) {
            row[k] = v;
            if (k === 'statecode') row['statecode' + FV] = v ? 'Inactive' : 'Active';
            if (k === 'statuscode') row['statuscode' + FV] = v === 2 ? 'Inactive' : 'Active';
            if (k === 'new_margin') row['new_margin' + FV] = Number(v).toFixed(2);
            continue;
          }
          const col = b[1] === 'ownerid' ? 'ownerid' : b[1].toLowerCase();
          const key = '_' + col + '_value';
          if (v == null) {
            for (const s of ['', FV, LT, NAV]) delete row[key + s];
            continue;
          }
          const ref = /^\/([a-z_]+)\(([0-9a-f-]{36})\)$/.exec(v);
          const table = Object.values(TABLES).find((t) => t.EntitySetName === ref[1]);
          const hit = (env[ref[1]] || []).find((r) => r[table.PrimaryIdAttribute] === ref[2]);
          if (!hit) return { status: 400, error: table.LogicalName + ' With Id = ' + ref[2] + ' Does Not Exist' };
          look(row, col, table.LogicalName, b[1], ref[2], hit[table.PrimaryNameAttribute]);
        }
        if (row.statecode == null) state(row, 0);
        if (at < 0) list.push(row);
        return { status: 204, data: null };
      }
      return { status: 400, error: 'Not in the harness: ' + p };
    }
    return { data: data, calls: calls, answer: answer };
  }

  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const rowOf = (d, name) => Array.from(d.querySelectorAll('.r')).find((l) => l.querySelector('.nm').firstChild.textContent === name);
  const tick = (name) => (d) => {
    const cb = rowOf(d, name).querySelector('input[data-pick]');
    cb.checked = true;
    cb.dispatchEvent(new Event('change', { bubbles: true }));
  };
  const check = (sel) => (d) => {
    const cb = d.querySelector(sel);
    cb.checked = true;
    cb.dispatchEvent(new Event('change', { bubbles: true }));
  };
  const click = (sel) => (d) => d.querySelector(sel).click();
  // A column in the Columns window: ticked or not, and how.
  const colRow = (d, name) => d.querySelector('.cr input[data-c="' + name + '"]');
  const tickCol = (name, on) => (d) => {
    const cb = colRow(d, name);
    if (cb.checked !== on) cb.click();
  };
  const modeCol = (name, how) => (d) => colRow(d, name).closest('.cr').querySelector('button[data-m="' + how + '"]').click();
  const openRow = (name) => (d) => rowOf(d, name).querySelector('.nm').click();
  const pause = (ms) => () => wait(ms);
  // "Copy all of them too" on every ticked row that has it - one after another, each waited for.
  const allToo = async (d) => {
    for (let i = 0; i < 12; i++) {
      const b = d.querySelector('[data-bring-all]:not([disabled])');
      if (!b) break;
      b.click();
      await wait(450);
    }
  };
  const ENVS = [{ name: 'Contoso Dev', host: FROM }, { name: 'Contoso Test', host: TO }, { name: 'Contoso Prod', host: 'yourorg.crm4.dynamics.com' }];

  async function tab(t, ctx) {
    const w0 = world();
    chrome.runtime.sendMessage = (msg) => Promise.resolve(msg && msg.type === 'DB_ENV_DATA' ? { result: msg.calls.map((c) => w0.answer(msg.host, c)) } : {});
    // What the browser keeps of earlier searches (the names of tables only).
    // And the columns chosen for a table before.
    chrome.storage.local.get = () => Promise.resolve(Object.assign({}, ctx.learnt ? { 'dynaboost.copyDataNamed': ctx.learnt } : {}, ctx.cols ? { 'dynaboost.copyDataCols': ctx.cols } : {}));
    const fr = document.createElement('iframe');
    fr.style.cssText = 'position:absolute;left:-9999px;width:1300px;height:1100px';
    document.body.appendChild(fr);
    const w = fr.contentWindow;
    const d = w.document;
    d.open();
    d.write(t.shell(FROM));
    d.close();
    t.run(w, Object.assign({ host: FROM, envs: ENVS }, ctx.at), t.connect);
    await wait(500);
    for (const s of ctx.steps) {
      await s(d);
      await wait(120);
    }
    d.querySelectorAll('input[type=checkbox]').forEach((i) => i.toggleAttribute('checked', i.checked));
    ctx.world = w0;
    const html = '<!doctype html>' + d.documentElement.outerHTML;
    fr.remove();
    return html;
  }

  const ON = { to: TO, table: 'new_producttype' };
  const ALL = [(d) => { const s = d.querySelector('#view'); s.value = ''; s.dispatchEvent(new Event('change', { bubbles: true })); }, pause(400)];
  window.harness = {
    cases: () => ({
      // Opened anywhere in the environment: its tables read, the table and the other environment to pick.
      start: { at: {}, steps: [] },
      // The table, searched - among all of them.
      table: { at: {}, steps: [click('#table'), pause(150), (d) => { const q = d.querySelector('#t-q'); q.value = 'pro'; q.dispatchEvent(new Event('input', { bubbles: true })); }] },
      // Opened inside a solution: only that solution's tables.
      solution: { at: { sol: 'bb000000-0000-0000-0000-000000000001' }, steps: [click('#table'), pause(250)] },
      // From a table's page: the table is known, the environment the rows go to is asked in the bar.
      to: { at: { table: 'new_producttype' }, steps: [] },
      // From the table's page: the rows of its default view, compared.
      compared: { at: ON, steps: [openRow('Software licence'), openRow('Subscription')] },
      // Ticked: the related rows that are not there, by table.
      related: { at: ON, steps: [tick('Subscription'), tick('Training'), tick('Software licence'), tick('Support plan')] },
      // Units copied too: their own missing row (a group) comes up in turn.
      bring: { at: ON, steps: [tick('Subscription'), tick('Training'), allToo, pause(700)] },
      // A campaign names its messages and segment inside its definition: found, shown, offered.
      inside: { at: { to: TO, table: 'new_campaign' }, steps: [pause(400), tick('Welcome series'), pause(300), openRow('Welcome series'), openRow('Renewal reminder')] },
      // Copied too: the messages and the segment, and the sender a message points at comes up in turn.
      insidebring: { at: { to: TO, table: 'new_campaign' }, json: true, steps: [pause(400), check('#all'), pause(300), allToo, pause(900), openRow('Renewal reminder'), click('#apply'), click('.dlg [data-yes]'), pause(900)] },
      // From a row's form in a model-driven app: that row, ticked and open, with what it points at.
      fromrow: { at: { to: TO, table: 'new_campaign', row: '70000000-0000-0000-0000-000000000001' }, steps: [pause(500)] },
      // The first time a table's texts are looked into, every table is searched by itself: the sender under a word that says nothing is found.
      first: { at: { to: TO, table: 'new_campaign' }, steps: [pause(400), tick('Renewal reminder'), pause(700), openRow('Renewal reminder')] },
      // Later only the quick look: what it does not recognise is counted, Search every table is there for it.
      known: { at: { to: TO, table: 'new_campaign' }, learnt: { new_campaign: { t: [], d: 1 } }, steps: [pause(400), tick('Renewal reminder'), pause(500), openRow('Renewal reminder')] },
      deep: { at: { to: TO, table: 'new_campaign' }, learnt: { new_campaign: { t: [], d: 1 } }, steps: [pause(400), tick('Renewal reminder'), pause(500), click('#deep'), pause(700), openRow('Renewal reminder')] },
      // Ctrl+S: the same question as Copy - never the browser's Save as.
      ctrls: { at: ON, steps: [check('#all'), allToo, pause(700), (d) => d.defaultView.dispatchEvent(new KeyboardEvent('keydown', { key: 's', ctrlKey: true, bubbles: true, cancelable: true })), pause(200)] },
      // The question before anything is written.
      confirm: { at: ON, steps: [check('#all'), allToo, pause(700), click('#apply')] },
      // Copied: one refused there, the rest the same now.
      copied: { at: ON, json: true, steps: ALL.concat([check('#all'), allToo, pause(700), click('#apply'), click('.dlg [data-yes]'), pause(900)]) },
      // The columns: every one with its tick and how, the ones that differ in the rows there counted.
      columns: { at: ON, steps: [pause(200), click('#cols'), pause(200)] },
      // Searched by label or schema name, only the ones that differ.
      columnsfind: { at: ON, steps: [pause(200), click('#cols'), pause(150), (d) => { const q = d.querySelector('#c-q'); q.value = 'n'; q.dispatchEvent(new Event('input', { bubbles: true })); }, click('#c-f [data-f="diff"]')] },
      // Margin and Owner unticked, Description for new rows only - the list behind is compared again.
      columnsset: { at: ON, steps: [pause(200), click('#cols'), pause(150), tickCol('new_margin', false), tickCol('ownerid', false), modeCol('new_description', 'new'), pause(150)] },
      // Kept for the table and used on Copy: Margin and Owner never written, Name and Description only to new rows.
      colscopied: { at: ON, json: true, cols: { new_producttype: { new_margin: 'skip', ownerid: 'skip', new_description: 'new', new_name: 'new' } }, steps: ALL.concat([check('#all'), allToo, pause(700), click('#apply'), click('.dlg [data-yes]'), pause(900)]) },
      // Undone: the other environment as it was.
      undone: { at: ON, json: true, steps: ALL.concat([check('#all'), allToo, pause(700), click('#apply'), click('.dlg [data-yes]'), pause(900), click('#undo'), click('.dlg [data-yes]'), pause(700)]) }
    }),
    // The tab is clicked through once: what it wrote there (data), then its HTML (render).
    data: async (t, ctx) => {
      ctx.html = await tab(t, ctx);
      if (!ctx.json) return null;
      const plain = (r) => Object.fromEntries(Object.entries(r).filter(([k]) => !k.includes('@')));
      return {
        writes: ctx.world.calls.filter((c) => /PATCH|DELETE/.test(c)),
        there: Object.fromEntries(Object.entries(ctx.world.data[TO]).filter(([k]) => k !== 'systemusers').map(([k, v]) => [k, v.map(plain)]))
      };
    },
    render: (t, ctx) => ctx.html
  };
})();
