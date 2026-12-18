// Plugin traces: a made-up environment's plug-in trace log - a failed save
// with a plug-in run by another (depth 2), a slow one, an async call that
// failed with its system job, an error a plug-in caught and wrote in its
// trace, and quiet ones - answered by a fake Web API. The tab is built in a
// frame, clicked through, and shown.
(function () {
  const HOST = 'yourorg.crm4.dynamics.com';
  const id = (n) => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
  const ago = (min, sec) => new Date(Date.now() - (min * 60 + (sec || 0)) * 1000).toISOString();
  const STEP = { vat: id(901), erp: id(902), calc: id(903), audit: id(904), hub: id(905), defaults: id(906), win: id(907) };
  const NAMES = {
    [STEP.vat]: ['Contoso.Plugins.Account.ValidateVat: Update of account', 20],
    [STEP.erp]: ['Contoso.Plugins.Account.SyncToErp: Update of account', 40],
    [STEP.calc]: ['Contoso.Plugins.Opportunity.Recalculate: Update of opportunity', 40],
    [STEP.audit]: ['Contoso.Plugins.Opportunity.TotalsAudit: Update of opportunity', 40],
    [STEP.hub]: ['Contoso.Plugins.Contact.NotifyHub: Create of contact', 40],
    [STEP.defaults]: ['Contoso.Plugins.Contact.SetDefaults: Create of contact', 20],
    [STEP.win]: ['Contoso.Plugins.Opportunity.OnWin: Win of opportunity', 20]
  };
  const FAULT = (msg) =>
    'Unhandled exception: \nException type: System.ServiceModel.FaultException`1[Microsoft.Xrm.Sdk.OrganizationServiceFault]\nMessage: ' + msg +
    '\nDetail: \n<OrganizationServiceFault xmlns:i="http://www.w3.org/2001/XMLSchema-instance" xmlns="http://schemas.microsoft.com/xrm/2011/Contracts">\n  <ErrorCode>-2147220891</ErrorCode>\n  <Message>' + msg + '</Message>\n</OrganizationServiceFault>';
  let n = 0;
  const row = (corr, min, sec, type, step, msg, table, o) =>
    Object.assign(
      {
        plugintracelogid: id(++n), correlationid: corr, requestid: id(500 + n), createdon: ago(min, sec), performanceexecutionstarttime: ago(min, sec + 1),
        typename: 'Contoso.Plugins.' + type, pluginstepid: step, messagename: msg, primaryentity: table, mode: 0, depth: 1, operationtype: 1,
        performanceexecutionduration: 50, exceptiondetails: '', messageblock: ''
      },
      o
    );
  const C = { vat: id(101), calc: id(102), hub: id(103), ok: id(104), win: id(105), quiet: id(106) };
  const ROWS = [
    row(C.vat, 3, 10, 'Account.ValidateVat', STEP.vat, 'Update', 'account', { performanceexecutionduration: 84, messageblock: 'Entered ValidateVat\nCountry: PL\nChecking the VAT number format\nVAT number OK' }),
    row(C.vat, 3, 9, 'Account.SyncToErp', STEP.erp, 'Update', 'account', { performanceexecutionduration: 1320, messageblock: 'Building the ERP payload\nCalling https://erp.example.com/api/accounts\nERP answered 200 in 1250 ms\nUpdating the account with the ERP number' }),
    row(C.vat, 3, 8, 'Account.ValidateVat', STEP.vat, 'Update', 'account', {
      depth: 2, performanceexecutionduration: 61, exceptiondetails: FAULT('VAT number is invalid for country PL.'),
      messageblock: 'Entered ValidateVat (depth 2)\nCountry: PL\nChecking the VAT number format\nThrowing InvalidPluginExecutionException: VAT number is invalid for country PL.'
    }),
    row(C.calc, 9, 0, 'Opportunity.Recalculate', STEP.calc, 'Update', 'opportunity', { performanceexecutionduration: 4210, messageblock: 'Recalculating 48 product lines\nRetrieve lines: 3900 ms\nUpdate totals: 290 ms' }),
    row(C.calc, 8, 58, 'Opportunity.TotalsAudit', STEP.audit, 'Update', 'opportunity', { depth: 2, performanceexecutionduration: 95, messageblock: 'Totals changed, writing an audit note' }),
    row(C.hub, 14, 0, 'Contact.SetDefaults', STEP.defaults, 'Create', 'contact', { performanceexecutionduration: 22, messageblock: 'Defaults set: language, region' }),
    row(C.hub, 13, 20, 'Contact.NotifyHub', STEP.hub, 'Create', 'contact', {
      mode: 1, performanceexecutionduration: 30012, exceptiondetails: 'System.ServiceModel.FaultException`1[Microsoft.Xrm.Sdk.OrganizationServiceFault]: The remote server returned an error: (503) Server Unavailable. (Fault Detail is equal to Exception details: ErrorCode: 0x80040265)',
      messageblock: 'Sending the contact to https://hub.example.com\nAttempt 1 of 3\nWebException: The remote server returned an error: (503) Server Unavailable.'
    }),
    row(C.ok, 21, 0, 'Account.ValidateVat', STEP.vat, 'Create', 'account', { performanceexecutionduration: 70, messageblock: 'Entered ValidateVat\nCountry: DE\nVAT number OK' }),
    row(C.ok, 20, 59, 'Account.SyncToErp', STEP.erp, 'Create', 'account', { performanceexecutionduration: 980, messageblock: 'Building the ERP payload\nERP answered 200 in 930 ms' }),
    row(C.win, 33, 0, 'Opportunity.OnWin', STEP.win, 'Win', 'opportunity', {
      performanceexecutionduration: 140, messageblock: 'Closing the opportunity as won\nChecking the price list\nAn error occurred while closing the opportunity: the price list is inactive.\nHandled - returning without an exception'
    }),
    row(C.quiet, 41, 0, 'Contact.SetDefaults', STEP.defaults, 'Create', 'contact', { performanceexecutionduration: 18, messageblock: 'Nothing to change' })
  ];
  const PHRASES = ['inner exception:', 'an error occurred', 'an error occured'];
  const isErr = (r) => !!r.exceptiondetails || PHRASES.some((p) => r.messageblock.toLowerCase().includes(p));
  const pick = (r, cols) => Object.fromEntries(cols.split(',').map((c) => [c, r[c]]).filter(([, v]) => v !== undefined).map(([k, v]) => [k, k === 'exceptiondetails' && !v ? null : v]));

  let ctx = {};
  function webApi(path, opts) {
    const p = decodeURIComponent(path);
    if (opts && opts.method === 'PATCH') return Promise.resolve(null);
    if (p.startsWith('EntityDefinitions?')) return Promise.resolve({ value: [['account', 'Account'], ['contact', 'Contact'], ['opportunity', 'Opportunity'], ['lead', 'Lead']].map(([l, d]) => ({ LogicalName: l, DisplayName: { UserLocalizedLabel: { Label: d } } })) });
    if (p.startsWith('organizations')) return Promise.resolve({ value: [{ organizationid: id(1), plugintracelogsetting: ctx.off ? 0 : 2 }] });
    if (p.startsWith('solutions?')) return Promise.resolve({ value: [{ solutionid: id(11), friendlyname: 'Contoso Core', uniquename: 'ContosoCore', ismanaged: false }, { solutionid: id(12), friendlyname: 'Contoso Sales', uniquename: 'ContosoSales', ismanaged: false }, { solutionid: id(13), friendlyname: 'Partner Connector', uniquename: 'PartnerConnector', ismanaged: true }] });
    if (p.startsWith('sdkmessageprocessingsteps?') && p.includes('customizationlevel')) {
      // Steps registered on a table with no trace in the window: listed with (0).
      return Promise.resolve({ value: [{ sdkmessagefilterid: { primaryobjecttypecode: 'lead' }, plugintypeid: { typename: 'Contoso.Plugins.Lead.Qualify' } }, { sdkmessagefilterid: { primaryobjecttypecode: 'account' }, plugintypeid: { typename: 'Contoso.Plugins.Account.ValidateVat' } }] });
    }
    if (p.startsWith('sdkmessageprocessingsteps')) return Promise.resolve({ value: Object.keys(NAMES).filter((k) => p.includes(k)).map((k) => ({ sdkmessageprocessingstepid: k, name: NAMES[k][0], stage: NAMES[k][1] })) });
    if (p.startsWith('asyncoperations')) return Promise.resolve({ value: p.includes(C.hub) ? [{ asyncoperationid: id(701), name: 'Contoso.Plugins.Contact.NotifyHub: Create of contact', statuscode: 31, 'statuscode@OData.Community.Display.V1.FormattedValue': 'Failed', retrycount: 3, completedon: ago(12), friendlymessage: 'The remote server returned an error: (503) Server Unavailable.' }] : [] });
    const rows = ctx.off ? [] : ROWS;
    if (p.includes('fetchXml=') && p.includes('alias="k"')) {
      const attr = p.match(/<attribute name="(\w+)" groupby="true" alias="k"/)[1];
      const g = new Map();
      for (const r of rows) g.set(r[attr], (g.get(r[attr]) || 0) + 37);
      return Promise.resolve({ value: Array.from(g, ([k, n]) => ({ k: k, n: n })) });
    }
    if (p.includes('fetchXml=')) {
      const errs = p.includes('not-null');
      const g = new Map();
      for (const r of rows.filter((r) => !errs || isErr(r))) {
        const k = [r.typename, r.messagename, r.primaryentity, r.mode].join('|');
        const a = g.get(k) || { t: r.typename, m: r.messagename, e: r.primaryentity, mo: r.mode, n: 0, sum: 0, max: 0 };
        a.n++;
        a.sum += r.performanceexecutionduration;
        a.max = Math.max(a.max, r.performanceexecutionduration);
        g.set(k, a);
      }
      // A busy environment counts in hundreds.
      return Promise.resolve({ value: Array.from(g.values()).map((a) => ({ t: a.t, m: a.m, e: a.e, mo: a.mo, n: a.n * 37, avg: a.sum / a.n, max: a.max })) });
    }
    if (p.startsWith('plugintracelogs?')) {
      const cols = p.match(/\$select=([^&]+)/)[1];
      let list = rows;
      const corr = p.match(/correlationid eq ([0-9a-f-]{36})/) || p.match(/PropertyName='correlationid',PropertyValues=\[([^\]]+)\]/);
      if (corr) list = list.filter((r) => corr[1].includes(r.correlationid));
      if (p.includes('exceptiondetails ne null')) list = list.filter(isErr);
      const table = p.match(/primaryentity eq '([a-z_]+)'/);
      if (table) list = list.filter((r) => r.primaryentity === table[1]);
      list = list.slice().sort((a, b) => (p.includes('createdon desc') ? b.createdon.localeCompare(a.createdon) : a.createdon.localeCompare(b.createdon)));
      return Promise.resolve({ value: list.map((r) => pick(r, cols)) });
    }
    return Promise.resolve({ value: [] });
  }

  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const click = (sel) => (d) => d.querySelector(sel).click();
  const pause = (ms) => () => wait(ms);

  async function tab(t, steps) {
    ctx = steps.ctx || {};
    DynaBoost.webApi = webApi;
    const fr = document.createElement('iframe');
    fr.style.cssText = 'position:absolute;left:-9999px;width:1400px;height:1000px';
    document.body.appendChild(fr);
    const w = fr.contentWindow;
    const d = w.document;
    w.confirm = () => true;
    d.open();
    d.write(t.shell(HOST));
    d.close();
    await t.run(w, { host: HOST, table: steps.table || '' });
    await wait(300);
    for (const s of steps) {
      await s(d);
      await wait(150);
    }
    d.querySelectorAll('input[type=checkbox]').forEach((i) => i.toggleAttribute('checked', i.checked));
    d.querySelectorAll('select').forEach((s) => s.querySelectorAll('option').forEach((o) => o.toggleAttribute('selected', o.selected)));
    const html = '<!doctype html>' + d.documentElement.outerHTML;
    fr.remove();
    return html;
  }

  window.harness = {
    cases: () => ({
      // Opened: the newest failed save picked, its failing step open.
      list: [],
      // A save that worked but was slow: the gold bar.
      slow: [click('.ex[data-x="' + C.calc + '"]'), pause(200)],
      // An async call that failed, with its system job.
      async: [click('.ex[data-x="' + C.hub + '"]'), pause(200)],
      // An error the plug-in caught and wrote down - found when opened.
      caught: [click('.ex[data-x="' + C.win + '"]'), pause(250)],
      // Only errors.
      errors: [(d) => { const c = d.getElementById('err'); c.checked = true; c.dispatchEvent(new Event('change')); }, pause(300)],
      // Runs, errors and times per plug-in.
      plug: [click('[data-view="plug"]'), pause(300)],
      // The JSON, every execution with its traces.
      json: [click('[data-view="json"]'), pause(400)],
      // Opened on a contact: that table only.
      table: Object.assign([pause(100)], { table: 'contact' }),
      // The tables to pick from: every one with traces in the window, counted, and those with steps but nothing now.
      tables: [click('#tbl'), pause(300)],
      // The solutions: searched by display or unique name.
      solutions: [click('#sol'), pause(300)],
      // Searched: by the display name or the logical name.
      search: [click('#tbl'), pause(200), (d) => { const i = d.querySelector('.pick-pop input'); i.value = 'con'; i.dispatchEvent(new Event('input')); }, pause(100)],
      // The log is off: nothing kept, and it says how to turn it on.
      off: Object.assign([pause(100)], { ctx: { off: true } })
    }),
    render: (t, steps) => tab(t, steps)
  };
})();
