/* Feature: Copy data - rows of a table copied from the environment you are
 * in to another one, each with the same id - the product types a product
 * points at, a list of settings, a few templates, a journey with its
 * messages: tens or hundreds of rows, not a migration. In make.powerapps.com:
 * from a table (its rows, columns, views ...) the table is the one you are
 * in, anywhere else in an environment the tab asks for it. In a model-driven
 * app: on a list, its table and view; on a row's form, that row - ticked,
 * with what it points at.
 *
 * The tab: To (the other environment), the table, the rows of one of its
 * public views (or all, the first 500). Every row is compared with the row of
 * the same id there: New, Different (which columns, old -> new) or Same. Tick
 * rows, Copy: a new row is made with its id, a different one gets only the
 * columns that differ. Nothing is deleted. Undo takes back the last copy -
 * the rows it made deleted, the ones it changed put back.
 *
 * A lookup is kept when the row it points at is there too (the same id), or
 * is being copied in the same go. Users, teams, business units and currencies
 * have other ids in every environment: they are found by their own key (a
 * user by Entra ID or user name, a team or business unit by name, a currency
 * by its code). A row a lookup points at that is not there is listed under
 * "Related rows not in ..." - by table, to be copied too if ticked (their own
 * missing rows are listed in turn); unticked, the lookup stays empty.
 * A row can also name rows inside a text - a journey its messages and
 * segments, in its definition: the ids in its text columns are looked up in
 * the environment you are in, and what is found is a link like a lookup.
 *
 * Not copied: file and image columns, activity parties, calculated and
 * rollup columns, who created or modified a row and when. A row that is not
 * active is made, then set to its status. The other environment's plug-ins
 * and flows run as for any save.
 *
 * make.powerapps.com cannot call an environment's Web API: the calls go to a
 * tab of each environment (background.js, DB_ENV_DATA) - rows read, a row
 * written or (Undo) deleted by its id, nothing else. What is read stays in
 * the tab: nothing of the rows is kept in the browser.
 */
(function () {
  if (DynaBoost.off) return;
  const ICON =
    '<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">' +
    '<ellipse cx="7" cy="6.5" rx="4" ry="2" stroke="#3D8BFF" stroke-width="1.6"/>' +
    '<path d="M3 6.5v6c0 1.1 1.8 2 4 2s4-.9 4-2v-6" stroke="#3D8BFF" stroke-width="1.6"/>' +
    '<ellipse cx="17" cy="11.5" rx="4" ry="2" stroke="#3D8BFF" stroke-width="1.6"/>' +
    '<path d="M13 11.5v6c0 1.1 1.8 2 4 2s4-.9 4-2v-6" stroke="#3D8BFF" stroke-width="1.6"/>' +
    '<path d="M12.5 5h5m0 0-2-2m2 2-2 2" stroke="#E3B04B" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>' +
    '</svg>';

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const clean = (id) => String(id || '').replace(/[{}]/g, '').toLowerCase();
  const why = (e) => String((e && e.message) || 'it refused').replace(/\.+$/, '');
  const label = (l) => (l && ((l.UserLocalizedLabel && l.UserLocalizedLabel.Label) || ((l.LocalizedLabels || [])[0] || {}).Label)) || '';
  const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many || one + 's');

  const MAX_ROWS = 500; // a go: tens or hundreds of rows
  const CHUNK = 25; // rows read by id in one call
  const MAX_NAMED = 400; // ids found inside texts, looked up in one go
  // Tables that shadow others' rows under the same ids (analytics, logs): never what a text means.
  const SHADOW = /analytics|_cio_|insight|statistic|metric|aggregat|history|(^|_)logs?($|_)/;
  // chrome.storage.local: { table: { t: [tables its rows were found to name inside their texts], d: every table was searched once } } - names of tables only.
  const NAMED_KEY = 'dynaboost.copyDataNamed';
  // chrome.storage.local: { table: { column: 'new' | 'skip' | 'all' } } - how a column is copied, where it is not
  // Always; '@status' for the rows' status. Names of tables and columns only.
  const COLS_KEY = 'dynaboost.copyDataCols';
  // Where a journey's ids lead, known from the start (Customer Insights - Journeys): looked at first; a table an environment lacks is skipped.
  // The last two: the sender of a text message - a number set up in each environment, shown so that one that is missing is seen.
  const MESSAGES = ['msdynmkt_email', 'msdynmkt_sms', 'msdynmkt_pushnotification', 'msdynmkt_customchannelmessage', 'msdynmkt_segment', 'msdynmkt_channeldefinition', 'msdynmkt_journey', 'msdynmkt_emailtemplate', 'msdynmkt_contentblock', 'msdynmkt_brandprofile', 'msdynmkt_compliancesettings4', 'msdyn_channelinstance', 'msdyn_channelinstanceaccount'];
  const SEEDS = { msdynmkt_journey: MESSAGES, msdynmkt_email: MESSAGES, msdynmkt_sms: MESSAGES, msdynmkt_pushnotification: MESSAGES, msdynmkt_segment: MESSAGES };
  const GUIDS = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;
  // What is published in its app (Customer Insights - Journeys): a copy starts as a draft, its status is not carried.
  const DRAFTS = /^msdynmkt_/;
  // Dataverse's words when the owner a row is given may not read its table.
  const OWNER_REFUSED = /Privilege Check For Owner|principal (user|team)[^.]*is missing prv/i;
  const HOST_RE = /^[a-z0-9-]+(\.[a-z0-9-]+)*\.dynamics\.com$/;
  const FORMATTED = '@OData.Community.Display.V1.FormattedValue';
  const LOOKUP_TABLE = '@Microsoft.Dynamics.CRM.lookuplogicalname';
  const LOOKUP_NAV = '@Microsoft.Dynamics.CRM.associatednavigationproperty';

  // Never written: the row's own history, what Dataverse works out itself.
  const NEVER = new Set(['createdon', 'createdby', 'createdonbehalfby', 'modifiedon', 'modifiedby', 'modifiedonbehalfby', 'versionnumber', 'importsequencenumber', 'overriddencreatedon', 'timezoneruleversionnumber', 'utcconversiontimezonecode', 'owningbusinessunit', 'owninguser', 'owningteam', 'exchangerate', 'statecode', 'statuscode']);
  // Rows with another id in every environment: found there by their own key.
  const MAPPED = {
    systemuser: { set: 'systemusers', id: 'systemuserid', keys: [['azureactivedirectoryobjectid', false], ['domainname', true]] },
    team: { set: 'teams', id: 'teamid', keys: [['name', true]] },
    businessunit: { set: 'businessunits', id: 'businessunitid', keys: [['name', true]], root: '_parentbusinessunitid_value' },
    transactioncurrency: { set: 'transactioncurrencies', id: 'transactioncurrencyid', keys: [['isocurrencycode', true]] }
  };

  // ---------- where: make.powerapps.com, in an environment ----------

  function here() {
    // A model-driven app, on a table's list or one of its rows: this environment, that table.
    if (/\.dynamics\.com$/i.test(location.hostname)) {
      const pg = DynaBoost.page();
      if (!pg.etn || (pg.type !== 'entitylist' && pg.type !== 'entityrecord')) return null;
      // A personal view (4230) is no view of the table.
      return { host: location.hostname.toLowerCase(), table: pg.etn, view: pg.type === 'entitylist' && pg.viewType !== '4230' ? pg.viewId || '' : '', row: pg.type === 'entityrecord' ? pg.id || '' : '' };
    }
    if (location.hostname !== 'make.powerapps.com') return null;
    const p = location.pathname;
    if (/\/canvas(\/|$)/i.test(p)) return null;
    const m = (re) => (re.exec(p) || [])[1] || '';
    const env = clean(m(/\/(?:environments|e)\/((?:default-)?[0-9a-f-]{36})(?:\/|$)/i));
    if (!env) return null;
    let table = m(/\/(?:entity|entities|tables)\/([A-Za-z0-9_-]{1,128})(?:\/|$)/i);
    if (/^(entity|entities|tables)$/i.test(table) || (!GUID.test(table) && !/^[a-z][a-z0-9_]*$/i.test(table))) table = '';
    // In a solution: the table is looked for among that solution's tables first.
    return { env: env, table: GUID.test(table) ? clean(table) : table.toLowerCase(), sol: clean(m(/\/(?:solutions|s)\/([0-9a-f-]{36})(?:\/|$)/i)) };
  }

  // Before a tab of an environment opens in the background: Compare's question, with its "Don't ask again".
  const OPEN_NOTE = 'It reads with your own sign-in; rows are written only when you click Copy. Nothing is sent anywhere else.';
  const mayOpen = (win, what, hosts) => (DynaBoost.envCompare && DynaBoost.envCompare.mayOpen ? DynaBoost.envCompare.mayOpen(win, what, hosts, OPEN_NOTE) : Promise.resolve(true));

  // ---------- the Web API, in a tab of an environment ----------

  /* api(path, opts) as DynaBoost.webApi - the calls made in the same turn
   * travel together (20 at most), one trip to the environment's tab. A call
   * the environment asks to slow down (429) is tried again, three times. */
  function connect(host) {
    let queue = [];
    let timer = null;
    const say = (r) =>
      r && r.error === 'signin'
        ? 'Sign in to ' + host + ' - open it in a tab - and try again.'
        : r && r.error === 'unreachable'
        ? host + ' could not be reached.'
        : (r && r.error) || 'No answer from ' + host + '.';
    /* Nothing asked and nothing on its way for a moment: the environment's tab
     * in the background can go (background.js closes it at once; the next call
     * opens one again). */
    let flying = 0;
    let idle = null;
    const rest = () => {
      clearTimeout(idle);
      if (flying || queue.length) return;
      idle = setTimeout(() => !flying && !queue.length && DynaBoost.send({ type: 'DB_ENV_DONE', host: host }).catch(() => {}), 900);
    };
    async function flush() {
      const batch = queue.splice(0, 20);
      timer = queue.length ? setTimeout(flush, 0) : null;
      let r;
      flying++;
      clearTimeout(idle);
      try {
        r = await DynaBoost.send({ type: 'DB_ENV_DATA', host: host, calls: batch.map((b) => b.call) });
      } catch (e) {
        r = { error: 'DynaBoost was updated - reload the page this tab was opened from.' };
      }
      flying--;
      // After the answers are handed out: what they start is asked first.
      setTimeout(rest, 0);
      batch.forEach((b, i) => {
        const x = r && !r.error && Array.isArray(r.result) ? r.result[i] : null;
        if (!x) return b.reject(Object.assign(new Error(say(r)), { status: 0 }));
        if (x.status === 429 && b.tries < 3) {
          b.tries++;
          return setTimeout(() => push(b), 2000 * b.tries);
        }
        if (x.error) return b.reject(Object.assign(new Error(x.error), { status: x.status }));
        b.resolve(x.data);
      });
    }
    function push(b) {
      queue.push(b);
      if (!timer) timer = setTimeout(flush, 0);
    }
    function api(path, opts) {
      const o = opts || {};
      return new Promise((resolve, reject) => {
        push({ call: { method: o.method || 'GET', path: path, body: o.body, prefer: o.prefer, match: o.match }, resolve: resolve, reject: reject, tries: 0 });
      });
    }
    return { host: host, api: api };
  }

  // fn over the items, n at a time; what each gave, in their order.
  async function pool(items, n, fn) {
    const out = new Array(items.length);
    let at = 0;
    const worker = async () => {
      while (at < items.length) {
        const i = at++;
        out[i] = await fn(items[i], i);
      }
    };
    await Promise.all(Array.from({ length: Math.min(n, items.length) }, worker));
    return out;
  }
  const chunks = (list, n) => {
    const out = [];
    for (let i = 0; i < list.length; i += n) out.push(list.slice(i, i + n));
    return out;
  };
  const quote = (v) => "'" + String(v).replace(/'/g, "''") + "'";
  const anyOf = (col, values, quoted) => values.map((v) => col + ' eq ' + (quoted ? quote(v) : v)).join(' or ');

  // ---------- a table, in both environments ----------

  const ATTRS = 'LogicalName,DisplayName,AttributeType,AttributeTypeName,IsValidForCreate,IsValidForUpdate,IsValidForRead,AttributeOf';
  const tableQuery = (name, more) =>
    "EntityDefinitions(LogicalName='" + encodeURIComponent(name) + "')?$select=LogicalName,DisplayName,DisplayCollectionName,EntitySetName,PrimaryIdAttribute,PrimaryNameAttribute&$expand=Attributes($select=" + ATTRS + (more ? ',SourceType' : '') + '),Keys($select=KeyAttributes)';
  // Keys: the table's alternate keys - a row with the same key under another id cannot be made there.
  // Where an environment does not tell SourceType, without it.
  const readTable = (api, name) => api(tableQuery(name, true)).catch((e) => (e.status === 400 ? api(tableQuery(name, false)) : Promise.reject(e)));

  /* What of a table can be copied: the columns both environments have and
   * let be written. { name, label, set, pid, pname, cols, state, skipped,
   * absent (columns the other environment lacks), missing (no such table) }. */
  function columnsOf(a, b) {
    const there = new Map(((b && b.Attributes) || []).map((x) => [x.LogicalName, x]));
    const cols = [];
    const skipped = { files: 0, parties: 0 };
    const absent = [];
    for (const x of a.Attributes || []) {
      const n = x.LogicalName;
      const type = x.AttributeType;
      const typeName = (x.AttributeTypeName && x.AttributeTypeName.Value) || '';
      if (n === a.PrimaryIdAttribute || NEVER.has(n) || x.AttributeOf || x.IsValidForRead === false) continue;
      if (typeName === 'FileType' || typeName === 'ImageType') {
        skipped.files++;
        continue;
      }
      if (type === 'PartyList') {
        skipped.parties++;
        continue;
      }
      if (x.SourceType === 1 || x.SourceType === 2) continue; // calculated, rollup
      if (type === 'Virtual' && typeName !== 'MultiSelectPicklistType') continue;
      if (type === 'ManagedProperty' || type === 'CalendarRules') continue;
      if (!x.IsValidForCreate && !x.IsValidForUpdate) continue;
      const y = there.get(n);
      if (!y) {
        if (b) absent.push(label(x.DisplayName) || n);
        continue;
      }
      cols.push({
        name: n,
        label: label(x.DisplayName) || n,
        lookup: type === 'Lookup' || type === 'Customer' || type === 'Owner',
        type: typeName === 'MultiSelectPicklistType' ? 'Multi' : type,
        create: !!x.IsValidForCreate && !!y.IsValidForCreate,
        update: !!x.IsValidForUpdate && !!y.IsValidForUpdate
      });
    }
    const has = (n) => (a.Attributes || []).some((x) => x.LogicalName === n) && there.has(n);
    return {
      name: a.LogicalName,
      label: label(a.DisplayName) || a.LogicalName,
      plural: label(a.DisplayCollectionName) || label(a.DisplayName) || a.LogicalName,
      set: a.EntitySetName,
      pid: a.PrimaryIdAttribute,
      pname: a.PrimaryNameAttribute,
      cols: cols,
      state: has('statecode') && has('statuscode'),
      modified: (a.Attributes || []).some((x) => x.LogicalName === 'modifiedon'),
      owner: cols.some((c) => c.name === 'ownerid'),
      // The other environment's alternate keys made of plain columns (text, numbers): [[column, quoted]].
      keys: ((b && b.Keys) || [])
        .map((k) => (k.KeyAttributes || []).map((n) => [n, (a.Attributes || []).find((x) => x.LogicalName === n)]))
        .filter((k) => k.length && k.every(([, x]) => x && /^(String|Memo|Integer|BigInt|Picklist|Uniqueidentifier)$/.test(x.AttributeType)))
        .map((k) => k.map(([n, x]) => [n, /^(String|Memo)$/.test(x.AttributeType)])),
      skipped: skipped,
      absent: absent,
      missing: !b
    };
  }

  const same = (a, b, type) => {
    const none = (v) => v == null || v === '';
    if (none(a) || none(b)) return none(a) && none(b);
    if (type === 'DateTime') return Date.parse(a) === Date.parse(b) || String(a) === String(b);
    if (type === 'Multi') return String(a).split(',').map((x) => x.trim()).sort().join() === String(b).split(',').map((x) => x.trim()).sort().join();
    if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) < 1e-9;
    return String(a) === String(b);
  };
  // A value as the tab says it: Dataverse's own words for it, cut short.
  const shown = (row, key) => {
    const v = row[key + FORMATTED] != null ? row[key + FORMATTED] : row[key];
    if (v == null || v === '') return '–';
    const s = String(v).replace(/\s+/g, ' ');
    return s.length > 80 ? s.slice(0, 78) + '…' : s;
  };

  // The view's fetch with its filter kept and only these columns read, the first rows.
  function listFetch(fetchxml, T, top) {
    let doc = fetchxml ? new DOMParser().parseFromString(fetchxml, 'text/xml') : null;
    if (doc && (doc.getElementsByTagName('parsererror').length || !doc.querySelector('fetch > entity'))) doc = null;
    if (!doc) doc = new DOMParser().parseFromString('<fetch><entity name="' + T.name + '"><order attribute="' + (T.pname || T.pid) + '" /></entity></fetch>', 'text/xml');
    const fetch = doc.documentElement;
    for (const a of ['page', 'count', 'paging-cookie', 'returntotalrecordcount', 'aggregate']) fetch.removeAttribute(a);
    fetch.setAttribute('top', String(top));
    Array.from(doc.querySelectorAll('attribute, all-attributes')).forEach((x) => x.remove());
    const main = doc.querySelector('fetch > entity');
    for (const n of [T.pid, T.pname].filter(Boolean)) {
      const el = doc.createElement('attribute');
      el.setAttribute('name', n);
      main.insertBefore(el, main.firstChild);
    }
    return new XMLSerializer().serializeToString(fetch);
  }

  // ---------- the tab ----------

  const CSS =
    '[hidden]{display:none!important}' +
    'body{margin:0;background:var(--dbc-bg-f5f7fc);color:var(--dbc-fg-10224e);font:14px/1.45 "Segoe UI",system-ui,sans-serif}' +
    'header{padding:16px 22px 12px}' +
    'body>header{position:sticky;top:0;z-index:6}' +
    '.tb{position:sticky;top:var(--head,80px);z-index:5;padding:10px 22px;border-bottom:1px solid var(--dbc-bd-dde3f0);background:var(--dbc-bg-f5f7fc)}' +
    '.wrap{padding:16px 22px 96px}' +
    'button,select,input[type=text],input[type=search]{padding:6px 11px;border:1px solid var(--dbc-bd-c6d0e4);border-radius:6px;background:var(--dbc-bg-fff);color:var(--dbc-fg-10224e);font:inherit;font-size:13px}' +
    'button{cursor:pointer}button:hover{border-color:var(--dbc-bd-1e6bff);color:var(--dbc-fg-1e6bff)}' +
    'button.primary{background:var(--dbc-bg-1e6bff);border-color:var(--dbc-bd-1e6bff);color:var(--dbc-fg-fff);font-weight:600}button.primary:hover{background:var(--dbc-bg-155ee0);color:var(--dbc-fg-fff)}' +
    'button:disabled,button:disabled:hover{opacity:.5;cursor:default;border-color:var(--dbc-bd-c6d0e4);color:var(--dbc-fg-10224e)}button.primary:disabled{background:var(--dbc-bg-1e6bff);color:var(--dbc-fg-fff)}' +
    'select{max-width:320px;font-weight:600}input[type=search]{width:190px}select.ask{border-color:var(--dbc-bd-1e6bff);box-shadow:0 0 0 2px var(--dbc-bd-b9cdf5)}' +
    'input:focus,select:focus{outline:2px solid var(--dbc-bd-1e6bff);outline-offset:-1px;border-color:var(--dbc-bd-1e6bff)}' +
    'input[type=checkbox]{width:15px;height:15px;margin:0;accent-color:var(--dbc-bd-1e6bff);cursor:pointer}input[type=checkbox]:disabled{cursor:default}' +
    '.bar{display:flex;align-items:center;gap:10px 14px;flex-wrap:wrap;margin:0}.bar+.bar{margin-top:10px}' +
    '.bar .k{font-size:12px;font-weight:600;color:var(--dbc-fg-56637f)}.bar .k.gap{margin-left:14px}#table small{margin-left:4px;color:var(--dbc-fg-97a5c6);font:11.5px ui-monospace,Consolas,monospace}' +
    '.env{display:inline-flex;align-items:baseline;gap:7px;padding:5px 11px;border:1px solid var(--dbc-bd-dde3f0);border-radius:6px;background:var(--dbc-bg-fff);font-weight:600;font-size:13px}.env small{font-weight:400;color:var(--dbc-fg-56637f)}' +
    '.arrow{color:var(--dbc-fg-9a6a12);font-weight:600}' +
    '.seg{display:inline-flex;border:1px solid var(--dbc-bd-c6d0e4);border-radius:6px;overflow:hidden;background:var(--dbc-bg-fff)}' +
    '.seg button{border:0;border-radius:0;padding:5px 12px;background:var(--dbc-bg-fff);color:var(--dbc-fg-10224e)}.seg button+button{border-left:1px solid var(--dbc-bd-dde3f0)}' +
    '.seg button[aria-pressed="true"]{background:var(--dbc-bg-e9f1ff);color:var(--dbc-fg-1e6bff);box-shadow:inset 0 -2px 0 var(--dbc-bd-1e6bff)}' +
    '.seg small{margin-left:5px;color:var(--dbc-fg-97a5c6);font-size:11px}' +
    'label.opt{display:inline-flex;align-items:center;gap:6px;font-size:13px;color:var(--dbc-fg-56637f);cursor:pointer}' +
    '.sp{flex:1}' +
    '.hint{margin-top:8px;font-size:12.5px;color:var(--dbc-fg-56637f)}.hint b{color:var(--dbc-fg-10224e)}' +
    '.card{margin:0 0 16px;padding:12px 14px;background:var(--dbc-bg-fff);border:1px solid var(--dbc-bd-dde3f0);border-radius:8px}' +
    '.d.in{background:var(--dbc-bg-e9f1ff);color:var(--dbc-fg-1e4fb8)}' +
    'h3{display:flex;align-items:center;gap:10px;margin:0 0 8px;font-size:12px;font-weight:600;color:var(--dbc-fg-56637f);letter-spacing:.04em;text-transform:uppercase}h3 label{display:inline-flex;align-items:center;gap:7px;cursor:pointer}' +
    '.list{display:grid;gap:6px}' +
    '.r{display:grid;grid-template-columns:22px 1fr auto;gap:3px 10px;align-items:start;padding:9px 14px;background:var(--dbc-bg-fff);border:1px solid var(--dbc-bd-dde3f0);border-radius:8px}' +
    '.r.on{border-color:var(--dbc-bd-1e6bff);background:var(--dbc-bg-f7faff)}.r.off{opacity:.62}' +
    '.r>input{margin-top:3px}.r .st{display:inline-flex;align-items:center;margin-right:4px}.r .st .db-st{width:18px;height:18px}' +
    '.r .nm{font-weight:600;min-width:0;overflow-wrap:anywhere;cursor:pointer}.r .nm small{margin-left:8px;font:11px ui-monospace,Consolas,monospace;color:var(--dbc-fg-97a5c6);font-weight:400}' +
    '.r .chg{grid-column:3;grid-row:1;display:flex;flex-wrap:wrap;justify-content:flex-end;gap:4px;max-width:52vw}' +
    '.r .more{grid-column:2/4;font-size:12.5px;color:var(--dbc-fg-56637f)}.r .err{grid-column:2/4;font-size:12.5px;color:var(--dbc-fg-a11a1a)}' +
    '.d{padding:1px 8px;border-radius:9px;font-size:12px;font-weight:600;white-space:nowrap}' +
    '.d.add{background:var(--dbc-bg-e4f4e8);color:var(--dbc-fg-1c6b32)}.d.mv{background:var(--dbc-bg-eef2f9);color:var(--dbc-fg-56637f)}.d.same{color:var(--dbc-fg-97a5c6);font-weight:400}.d.warn{background:var(--dbc-bg-fdf1d6);color:var(--dbc-fg-7a5410)}.d.bad{background:var(--dbc-bg-fde8e8);color:var(--dbc-fg-a11a1a)}' +
    'table.df{border-collapse:collapse;margin-top:4px;font-size:12.5px}.df td{padding:2px 14px 2px 0;vertical-align:top}.df td:first-child{color:var(--dbc-fg-56637f);white-space:nowrap}.df .old{color:var(--dbc-fg-97a5c6);text-decoration:line-through}.df .new{color:var(--dbc-fg-10224e)}.df .gap{color:var(--dbc-fg-7a5410)}.df i{font-style:normal;color:var(--dbc-fg-97a5c6);font-size:11px}.more .pt{margin-top:8px;font-size:11px;font-weight:600;letter-spacing:.04em;text-transform:uppercase;color:var(--dbc-fg-97a5c6)}' +
    '.tf{display:inline-flex}.tf select{border-radius:6px 0 0 6px;border-right:0;font-weight:400;max-width:none}.tf input[type=search]{width:150px;border-radius:0 6px 6px 0}' +
    '.r .nm .mt{margin-left:10px;font-size:12px;font-weight:400;color:var(--dbc-fg-56637f);white-space:nowrap}' +
    '.df.rl td{padding-top:3px;padding-bottom:3px}.df.rl td.cb{width:18px;padding-right:8px}.df.rl i{font-style:normal;color:var(--dbc-fg-97a5c6);font-size:11px}' +
    '.more .pt{display:flex;align-items:center;gap:12px}button.lk{padding:0;border:0;background:none;color:var(--dbc-fg-1e6bff);font:600 12px "Segoe UI",system-ui,sans-serif;letter-spacing:0;text-transform:none;white-space:nowrap}button.lk:hover{text-decoration:underline}button.lk:disabled{opacity:.5}' +
    '.unk{display:flex;align-items:center;gap:12px;margin:0 0 14px;padding:9px 14px;border:1px solid var(--dbc-bd-dde3f0);border-left:3px solid var(--dbc-bd-e3b04b);border-radius:8px;background:var(--dbc-bg-fff);font-size:12.5px;color:var(--dbc-fg-56637f)}.unk span{flex:1}' +
    'input[type=date]{padding:5px 8px;border:1px solid var(--dbc-bd-c6d0e4);border-radius:6px;background:var(--dbc-bg-fff);color:var(--dbc-fg-10224e);font:inherit;font-size:13px}' +
    '.foot{position:fixed;left:0;right:0;bottom:0;z-index:5;display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding:12px 22px;background:var(--dbc-bg-fff);border-top:1px solid var(--dbc-bd-dde3f0)}' +
    '.msg{flex:1;min-width:0;display:flex;align-items:center;gap:14px;font-size:13px;color:var(--dbc-fg-56637f)}' +
    '.foot .rt{display:flex;align-items:center;gap:10px;margin-left:auto}' +
    '.wait{display:flex;align-items:center;gap:16px;padding:30px 4px;color:var(--dbc-fg-56637f)}' +
    '.bad{color:var(--dbc-fg-a11a1a)}' +
    '.dlg-bg{position:fixed;inset:0;z-index:20;display:flex;align-items:flex-start;justify-content:center;padding-top:12vh;background:rgba(12,19,37,.32)}' +
    '.dlg{width:min(520px,calc(100vw - 32px));box-sizing:border-box;margin:0;padding:18px 20px;box-shadow:0 12px 40px rgba(12,19,37,.25)}' +
    '.dlg h2{margin:0 0 12px;font-size:16px;font-weight:600}.dlg p{margin:0 0 12px;font-size:13px;color:var(--dbc-fg-56637f)}.dlg p b{color:var(--dbc-fg-10224e)}' +
    '.dlg input[type=search],.dlg input[type=text]{box-sizing:border-box;width:100%}' +
    '.dlg .row{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:14px}.dlg .err{color:var(--dbc-fg-a11a1a);font-size:12.5px}' +
    '.pick{max-height:46vh;overflow:auto;margin-top:8px;border:1px solid var(--dbc-bd-dde3f0);border-radius:6px}' +
    '.pick button{display:block;width:100%;padding:7px 11px;border:0;border-bottom:1px solid var(--dbc-bd-edf1f8);border-radius:0;background:var(--dbc-bg-fff);color:var(--dbc-fg-10224e);text-align:left}' +
    '.pick button:hover,.pick button:focus{background:var(--dbc-bg-f7faff);color:var(--dbc-fg-10224e);outline:none;box-shadow:inset 3px 0 0 var(--dbc-bd-1e6bff)}.pick small{margin-left:8px;font:11.5px ui-monospace,Consolas,monospace;color:var(--dbc-fg-97a5c6)}' +
    '.dlg select{box-sizing:border-box;width:100%;max-width:none;margin:0 0 8px}.dlg .dim{margin-left:auto;font-size:12px;color:var(--dbc-fg-56637f)}' +
    '.pick .none{padding:10px 11px;color:var(--dbc-fg-56637f);font-size:13px}' +
    // The Columns window
    '#cols small{margin-left:6px;color:var(--dbc-fg-97a5c6);font-size:11.5px;font-weight:400}' +
    '.dlg.wide{width:min(900px,calc(100vw - 32px))}.dlg h2 small{margin-left:8px;font-weight:400;font-size:12.5px;color:var(--dbc-fg-56637f)}' +
    '.cf{display:flex;gap:10px;align-items:center;flex-wrap:wrap}.dlg .cf input[type=search]{flex:1;min-width:240px;width:auto}' +
    '.cb{display:flex;gap:6px 14px;align-items:center;flex-wrap:wrap;margin:12px 0 6px;font-size:13px}.cb .dim{margin:0;font-size:12px;color:var(--dbc-fg-56637f)}.cb .lk{font-size:12.5px}' +
    '.cl{max-height:50vh;overflow:auto;border:1px solid var(--dbc-bd-dde3f0);border-radius:6px}' +
    '.cr{display:grid;grid-template-columns:20px minmax(0,1fr) auto auto auto;gap:4px 14px;align-items:center;padding:6px 10px;border-bottom:1px solid var(--dbc-bd-edf1f8);cursor:pointer;user-select:none}' +
    '.cr:hover{background:var(--dbc-bg-f7faff)}.cr:last-child{border-bottom:0}.cr.off .cn,.cr.off .ct{opacity:.5}' +
    '.cn{min-width:0;overflow-wrap:anywhere}.cn b{font-weight:600}.cn code{margin-left:8px;font:11.5px ui-monospace,Consolas,monospace;color:var(--dbc-fg-97a5c6)}' +
    '.ct{font-size:12px;color:var(--dbc-fg-56637f);white-space:nowrap}.cd{min-width:0}' +
    '.cm button{padding:3px 10px;font-size:12px}.cm button:disabled{opacity:.35}' +
    '.cl mark{background:var(--dbc-bg-ffe1a1);color:inherit;border-radius:2px}.cl .none{padding:12px;color:var(--dbc-fg-56637f);font-size:13px}' +
    '.cx{margin:10px 0 0!important;font-size:12px!important;color:var(--dbc-fg-97a5c6)!important}';

  // The tab before anything is read.
  function shell(host) {
    return (
      '<!doctype html><meta charset="utf-8"><title>Copy data</title>' +
      '<style>' + DynaBoost.status.css + CSS + DynaBoost.tabCss + '</style>' +
      '<body><header><h1>Copy data</h1><div class="crumbs" id="crumbs">' + esc(host) + '</div></header><div class="tb" id="tb" hidden></div>' +
      '<div class="wrap"><main id="main"><div class="wait">' + DynaBoost.status.html('busy') + '<span>Reading the environment…</span></div></main></div>' +
      '<div class="foot" id="foot" hidden></div><div id="dlg"></div>'
    );
  }

  async function open() {
    const at = here();
    if (!at) return;
    const asked = Date.now();
    let host = at.host || null;
    try {
      if (!host) host = DynaBoost.orgHost ? await DynaBoost.orgHost(at.env) : null;
    } catch (e) {
      host = null;
    }
    if (!host) {
      DynaBoost.toast('The environment’s address is not known', 'Open the environment once from the maker’s environment picker, then try again.', true);
      return;
    }
    // From the maker portal the environment itself is read in a tab of our own: asked first, as Compare asks.
    if (host !== location.hostname.toLowerCase() && !(await mayOpen(null, 'read the tables and rows of this environment', [host]))) return;
    const tab = window.open('', '_blank');
    if (!tab) {
      if (Date.now() - asked > 4000) DynaBoost.toast('The environment’s address is kept', 'Click Open to open the tab.', false, { label: 'Open', run: open });
      else DynaBoost.toast('The tab was blocked', 'Allow pop-ups for this site and try again.', true);
      return;
    }
    tab.document.write(shell(host));
    tab.document.close();
    DynaBoost.themeTab(tab);
    // The tab runs on this page's script: once the page is closed or reloaded, it says so instead of going quiet.
    const gone = () => {
      if (tab.closed) return;
      const d = tab.document;
      d.querySelectorAll('button, input, select').forEach((x) => {
        x.disabled = true;
      });
      const foot = d.getElementById('foot');
      if (foot) {
        foot.hidden = false;
        foot.innerHTML = '<span class="msg bad">' + DynaBoost.status.html('bad') + '<span>The page this tab was opened from was closed or reloaded - this tab no longer works. What was copied stays copied; open Copy data again.</span></span>';
      }
    };
    window.addEventListener('pagehide', gone);
    tab.addEventListener('pagehide', () => window.removeEventListener('pagehide', gone));
    // Your environments: as the maker portal lists them (kept from your last visit there), and the ones open in tabs.
    let envs = [];
    try {
      envs = DynaBoost.envCompare ? (await DynaBoost.envCompare.environments(at.host ? 0 : 2500)).slice() : [];
    } catch (e) {
      envs = [];
    }
    try {
      const known = await DynaBoost.send({ type: 'DB_ENV_SOURCES' });
      const add = (name, h) => HOST_RE.test(h || '') && !envs.some((e) => e.host === h) && envs.push({ name: name || h, host: h });
      (((known && known.stored) || {}).list || []).forEach((e) => add(e && e.name, e && e.host));
      ((known && known.open) || []).forEach((h) => add('', h));
    } catch (e) {
      /* the list as it is */
    }
    run(tab, { host: host, table: at.table, view: at.view || '', row: at.row || '', sol: at.sol || '', envs: envs }, connect).catch((e) => {
      if (tab.closed) return;
      tab.document.getElementById('main').innerHTML = '<div class="wait bad">' + DynaBoost.status.html('bad') + '<span>' + esc(e.message || 'The environment could not be read.') + '</span></div>';
    });
  }

  /* at: { host (from), table (a name, a MetadataId or ''), view and row (of that
   * table: the list's view, the row of the form it was opened on), envs: [{ name, host }] } */
  async function run(tab, at, connectTo) {
    const doc = tab.document;
    const get = (id) => doc.getElementById(id);
    const src = connectTo(at.host);
    const envs = (at.envs || []).filter((e) => e && HOST_RE.test(e.host || ''));
    const nameOf = (host) => (envs.find((e) => e.host === host) || {}).name || host;
    const others = envs.filter((e) => e.host !== at.host);

    let dst = null; // the other environment, once picked
    let T = null; // the table: columnsOf() - read once both environments are known
    let want = ''; // the table picked, by name
    let views = [];
    let viewId = '';
    let rows = []; // [{ id, name }] as listed, at most MAX_ROWS
    let over = false; // the view has more rows than MAX_ROWS
    let rowId = ''; // the row of the form the tab was opened on, while its table is the one shown
    // The table picker: every table, or the tables of one of your solutions.
    const DEFAULT_SOLUTION = 'fd140aaf-4df4-11dd-bd17-0019b9312238';
    let solId = clean(at.sol) === DEFAULT_SOLUTION ? '' : clean(at.sol || '');
    let solutions = null; // [{ id, name }] - the unmanaged ones, read when the picker first opens
    const solTables = new Map(); // solution -> Promise of the Set of its tables' MetadataIds
    const start = { table: '', view: at.view || '', row: at.row || '' }; // what the page it was opened on showed
    let srcRows = new Map(); // id -> row, of the table
    let dstRows = new Map();
    let picked = new Set();
    let shownKind = 'all';
    let text = '';
    let opened = new Set(); // rows showing their columns
    let results = new Map(); // id -> { ok, error } of the last copy
    let busy = '';
    let message = null; // { kind, text }
    let stamp = 0; // what is being read: a later choice drops an earlier answer
    let log = null; // the last copy, for Undo: { made: [{ set, id }], changed: [{ set, id, body }], to }

    // The related rows: by table.
    const tables = new Map(); // name -> Promise of columnsOf
    const have = new Map(); // table -> Map(id -> true | false): is the row there
    const maps = new Map(); // a MAPPED table -> Map(id here -> id there | null)
    const extra = new Map(); // table -> Map(id -> row): related rows read, to be copied too
    const bring = new Set(); // 'table:id' - related rows that are copied too
    const alias = new Map(); // table -> Map(id here -> id there, of a row there under another id; '' none)
    const bkey = (table, id) => table + ':' + id;
    let colModes = {}; // COLS_KEY: how the columns of each table are copied
    let ownerF = ''; // rows of this owner only
    let statusF = ''; // rows in this status only, by its name
    let textNot = false; // the name filter leaves the rows that do not hold the words
    let dateF = ''; // '', 'today', '7', '30', 'since'
    let sinceF = ''; // yyyy-mm-dd
    let sets = new Map(); // table -> { set, pid, pname, label }
    let allTables = [];

    const of = (map, key, make) => {
      if (!map.has(key)) map.set(key, make());
      return map.get(key);
    };

    function tableOf(name) {
      return of(tables, name, () => {
        const p = Promise.all([readTable(src.api, name), readTable(dst.api, name).catch((e) => (e.status === 404 ? null : Promise.reject(e)))]).then(([a, b]) => columnsOf(a, b));
        p.catch(() => tables.delete(name));
        return p;
      });
    }

    // The rows of a table by id, whole: only the columns that are copied.
    async function readRows(api, C, ids) {
      const select = [C.pid, C.pname].concat(C.state ? ['statecode', 'statuscode'] : [], C.modified ? ['modifiedon'] : [], C.cols.map((c) => (c.lookup ? '_' + c.name + '_value' : c.name))).filter(Boolean);
      const sel = select.join(',');
      const out = new Map();
      await pool(chunks(ids, CHUNK), 3, async (part) => {
        const r = await api(C.set + '?' + (sel.length < 9000 ? '$select=' + sel + '&' : '') + '$filter=' + anyOf(C.pid, part));
        for (const row of r.value || []) out.set(clean(row[C.pid]), row);
      });
      return out;
    }

    // Which of these rows of a table are in the other environment.
    async function check(table, ids) {
      const known = of(have, table, () => new Map());
      const ask = ids.filter((id) => !known.has(id));
      const s = sets.get(table);
      if (!ask.length) return;
      if (!s) return ask.forEach((id) => known.set(id, false));
      await pool(chunks(ask, CHUNK), 3, async (part) => {
        let found = [];
        try {
          found = ((await dst.api(s.set + '?$select=' + s.pid + '&$filter=' + anyOf(s.pid, part))).value || []).map((r) => clean(r[s.pid]));
        } catch (e) {
          if (e.status !== 404 && e.status !== 400) throw e; // no such table there: none of them
        }
        part.forEach((id) => known.set(id, found.includes(id)));
      });
      const lost = ask.filter((id) => !known.get(id));
      if (lost.length) await otherIds(table, lost).catch(() => {});
    }

    /* A row that is not there by its id may be there all the same - made
     * there by hand, or by the system, under an id of its own - when the
     * table has an alternate key (a unique name): making it again is refused.
     * Found by its key, it is "there under another id": a lookup is set to
     * that row; it is never made. alias: table -> Map(id here -> id there). */
    async function otherIds(table, ids) {
      const s = sets.get(table);
      if (!s || MAPPED[table]) return;
      const p = tableOf(table);
      const C = await p;
      p.done = C;
      if (C.missing || !C.keys.length) return;
      const known = of(alias, table, () => new Map());
      const ask = ids.filter((id) => !known.has(id));
      if (!ask.length) return;
      ask.forEach((id) => known.set(id, ''));
      const cols = Array.from(new Set([].concat(...C.keys.map((k) => k.map((x) => x[0])))));
      const mine = [];
      await pool(chunks(ask, CHUNK), 3, async (part) => {
        const r = await src.api(C.set + '?$select=' + [C.pid].concat(cols).join(',') + '&$filter=' + anyOf(C.pid, part));
        mine.push.apply(mine, r.value || []);
      });
      const val = (v, quoted) => (quoted ? quote(v) : String(v));
      for (const key of C.keys) {
        const want = mine.filter((r) => !known.get(clean(r[C.pid])) && key.every(([n]) => r[n] != null && r[n] !== ''));
        const sig = (r) => key.map(([n]) => String(r[n]).toLowerCase()).join('\u0001');
        await pool(chunks(want, 10), 3, async (part) => {
          const filter = part.map((r) => '(' + key.map(([n, q]) => n + ' eq ' + val(r[n], q)).join(' and ') + ')').join(' or ');
          const r = await dst.api(C.set + '?$select=' + [C.pid].concat(key.map((x) => x[0])).join(',') + '&$filter=' + encodeURIComponent(filter)).catch(() => ({ value: [] }));
          const there = new Map((r.value || []).map((x) => [sig(x), clean(x[C.pid])]));
          part.forEach((x) => there.has(sig(x)) && known.set(clean(x[C.pid]), there.get(sig(x))));
        });
      }
    }

    // Users, teams, business units, currencies: each one's row there, by its key.
    async function mapRows(table, ids) {
      const M = MAPPED[table];
      const known = of(maps, table, () => new Map());
      const ask = ids.filter((id) => !known.has(id));
      if (!ask.length) return;
      const cols = M.keys.map((k) => k[0]).concat(M.root ? [M.root] : []);
      const mine = [];
      await pool(chunks(ask, CHUNK), 3, async (part) => {
        const r = await src.api(M.set + '?$select=' + cols.join(',') + '&$filter=' + anyOf(M.id, part)).catch(() => ({ value: [] }));
        mine.push.apply(mine, r.value || []);
      });
      ask.forEach((id) => known.set(id, null));
      let left = mine;
      if (M.root) {
        // The top business unit carries the environment's name: top to top.
        const tops = left.filter((r) => !r[M.root]);
        if (tops.length) {
          const r = await dst.api(M.set + '?$select=' + M.id + '&$filter=' + M.root + ' eq null').catch(() => ({ value: [] }));
          const top = (r.value || [])[0];
          if (top) tops.forEach((t) => known.set(clean(t[M.id]), clean(top[M.id])));
        }
        left = left.filter((r) => r[M.root]);
      }
      for (const [key, quoted] of M.keys) {
        const want = left.filter((r) => known.get(clean(r[M.id])) == null && r[key] != null && r[key] !== '');
        if (!want.length) continue;
        const values = Array.from(new Set(want.map((r) => String(r[key]))));
        const there = new Map();
        await pool(chunks(values, 15), 3, async (part) => {
          const r = await dst.api(M.set + '?$select=' + M.id + ',' + key + '&$filter=' + anyOf(key, part, quoted)).catch(() => ({ value: [] }));
          for (const x of r.value || []) there.set(String(x[key]).toLowerCase(), clean(x[M.id]));
        });
        want.forEach((r) => there.has(String(r[key]).toLowerCase()) && known.set(clean(r[M.id]), there.get(String(r[key]).toLowerCase())));
      }
    }

    // What the lookups of these rows point at: asked about there, table by table.
    async function learn(C, list) {
      const refs = new Map();
      for (const row of list) {
        for (const c of C.cols) {
          if (!c.lookup) continue;
          const id = clean(row['_' + c.name + '_value']);
          const table = row['_' + c.name + '_value' + LOOKUP_TABLE];
          if (id && table) of(refs, table, () => new Set()).add(id);
        }
        for (const e of insideOf(C, row)) of(refs, e.table, () => new Set()).add(e.id);
      }
      await Promise.all(Array.from(refs, ([table, ids]) => (MAPPED[table] ? mapRows(table, Array.from(ids)) : check(table, Array.from(ids)))));
    }

    // ---------- rows named inside a text ----------

    /* A journey names its messages and segments inside its definition - a
     * text, not lookups. The ids in the text columns of a row are counted as
     * the rows are read (nothing is asked). When a row is ticked they are
     * looked up in the environment you are in, the quick way: in the tables
     * the text speaks of - by name, or by the word before an id ("segmentId")
     * - and the ones such ids were found in before (kept, as table names).
     * What is not found that way stays "not recognised" until Search every
     * table is clicked: the other tables of the same publisher (msdynmkt_ ...).
     * A row found is a link like a lookup: shown, checked there, copied too
     * when ticked - the text keeps the id, so the copy points at it. */
    const texts = new Map(); // 'table:id' of a row -> Map(id in its texts -> the column's label)
    const named = new Map(); // an id -> { table, name }; null: searched in every table, no row
    const quick = new Set(); // ids looked up the quick way
    let learnt = {}; // NAMED_KEY
    let stopDeep = false; // Stop was clicked while every table is searched
    const noAuto = new Set(); // tables whose search was stopped: not started by itself again in this tab
    // What is known of a table: the tables its texts were found to name, and whether every table was searched once.
    const known = (table) => {
      const k = learnt[table];
      return { tables: new Set((Array.isArray(k) ? k : (k && k.t) || []).concat(SEEDS[table] || [])), deep: !!(k && k.d) };
    };
    const keepKnown = (table, tablesFound, deep) => {
      learnt[table] = { t: Array.from(tablesFound).filter((t) => !(SEEDS[table] || []).includes(t)).slice(-30), d: deep ? 1 : 0 };
      learnt = Object.fromEntries(Object.keys(learnt).slice(-40).map((k) => [k, learnt[k]]));
      try {
        chrome.storage.local.set({ [NAMED_KEY]: learnt });
      } catch (e) {
        /* kept for this tab only */
      }
    };

    const keyOf = (C, row) => C.name + ':' + clean(row[C.pid]);
    // The ids in the text columns of a row: Map(id -> the column's label).
    function idsIn(C, row) {
      return of(texts, keyOf(C, row), () => {
        const skip = new Set([clean(row[C.pid])]);
        for (const c of C.cols) if (c.lookup) skip.add(clean(row['_' + c.name + '_value']));
        const out = new Map();
        for (const c of C.cols) {
          if (c.lookup || (c.type !== 'String' && c.type !== 'Memo') || modeOf(C, c.name) === 'skip') continue;
          const v = row[c.name];
          if (typeof v !== 'string' || v.length < 36) continue;
          for (const m of v.match(GUIDS) || []) {
            const id = m.toLowerCase();
            if (!skip.has(id) && !out.has(id) && !/^0{8}-0{4}-/.test(id)) out.set(id, c.label);
          }
        }
        return out;
      });
    }
    // The rows a row names inside its texts, as far as they are known.
    const insideOf = (C, row) => {
      const out = [];
      for (const [id, label] of idsIn(C, row)) if (named.get(id)) out.push({ label: label, table: named.get(id).table, id: id, name: named.get(id).name });
      return out;
    };
    const lookedInto = (C, row) => Array.from(idsIn(C, row).keys()).every((id) => quick.has(id) || named.has(id));
    // Ids of a row neither found the quick way nor searched for everywhere.
    const unknownIn = (C, row) => Array.from(idsIn(C, row).keys()).filter((id) => quick.has(id) && !named.has(id));

    /* deep: every table of the publisher, for the ids the quick way did not find. */
    async function scan(C, list, deep, say) {
      const all = new Set();
      let text = '';
      for (const row of list) {
        let any = false;
        for (const id of idsIn(C, row).keys()) {
          if (named.has(id) || (!deep && quick.has(id))) continue;
          all.add(id);
          any = true;
        }
        if (any) for (const c of C.cols) if (!c.lookup && typeof row[c.name] === 'string' && row[c.name].length >= 36 && text.length < 300000) text += row[c.name].toLowerCase() + '\n';
      }
      const asked = Array.from(all).slice(0, MAX_NAMED);
      const left = new Set(asked);
      if (!left.size) return;
      // The tables the text speaks of - by name, or by the word before an id - and the ones found before.
      const words = new Set();
      text.replace(/"([a-z0-9_]{4,40})"\s*:\s*\[?\s*"?\{?[0-9a-f]{8}-/g, (m, k) => {
        const w = k.replace(/_?ids?$/, '').replace(/[^a-z]/g, '');
        if (w.length >= 4) words.add(w);
        return m;
      });
      const prefix = (C.name.match(/^[a-z0-9]+_/) || [''])[0];
      const can = Array.from(sets.values()).filter((t) => t.pid && !t.intersect && !t.virtual && t.name !== 'activitypointer' && !SHADOW.test(t.name));
      const tail = (t) => t.name.slice(t.name.indexOf('_') + 1);
      const was = known(C.name);
      const before = was.tables;
      const first = can.filter((t) => before.has(t.name) || (t.name.length >= 5 && text.includes(t.name)) || Array.from(words).some((w) => tail(t).includes(w) || (tail(t).length >= 3 && w.includes(tail(t)))));
      const tabs = deep ? (prefix ? can.filter((t) => t.name.startsWith(prefix) && !first.includes(t)).slice(0, 400) : []) : first;
      let n = 0;
      let found = false;
      stopDeep = false;
      await pool(tabs, 20, async (t) => {
        if (stopDeep || !left.size) return;
        for (const part of chunks(Array.from(left), 40)) {
          try {
            const r = await src.api(t.set + '?$select=' + t.pid + (t.pname ? ',' + t.pname : '') + '&$filter=' + anyOf(t.pid, part));
            for (const x of r.value || []) {
              const id = clean(x[t.pid]);
              if (!left.delete(id)) continue;
              named.set(id, { table: t.name, name: String((t.pname && x[t.pname]) || '') || '(no name) ' + id.slice(0, 8) });
              if (!before.has(t.name)) {
                before.add(t.name);
                found = true;
              }
            }
          } catch (e) {
            /* a table that cannot be read this way holds none of them */
          }
        }
        if (say) say(++n, tabs.length);
      });
      asked.forEach((id) => quick.add(id));
      const whole = deep && !stopDeep;
      // Searched everywhere and not found: no row - a step's own id, as a journey's.
      if (whole) left.forEach((id) => named.set(id, null));
      if (deep && stopDeep) noAuto.add(C.name);
      // Where such ids were found - and that every table was searched once: the quick look is enough from then on.
      if (found || (whole && !was.deep)) keepKnown(C.name, before, was.deep || whole);
    }

    // ---------- what a copy of a row would write ----------

    // A row made in this copy: a ticked new one, or a related row that is copied too.
    const isNew = (table, id) =>
      (table === T.name && picked.has(id) && srcRows.has(id) && !dstRows.has(id)) ||
      (bring.has(bkey(table, id)) && wanted(table, id) && !!(extra.get(table) || new Map()).get(id) && !(have.get(table) || new Map()).get(id));
    const otherOf = (table, id) => (alias.get(table) || new Map()).get(id) || '';

    // Where a lookup's row is there: { id, run (made in this copy) } or null.
    function resolve(table, id) {
      if (MAPPED[table]) {
        const to = (maps.get(table) || new Map()).get(id);
        return to ? { id: to } : null;
      }
      if (table === T.name && dstRows.has(id)) return { id: id };
      if ((have.get(table) || new Map()).get(id)) return { id: id };
      // There under another id: a lookup goes to that row.
      if (otherOf(table, id)) return { id: otherOf(table, id), other: true };
      if (isNew(table, id)) return { id: id, run: true };
      return null;
    }

    /* { exists, body (what is written at once), refs (lookups to rows made in
     * the same copy: [{ bind, set, table, id }]), state, undo, diffs: [{ label,
     * from, to }], gaps: [{ label, table, id, name }], links: everything the
     * row points at - [{ label, table, id, name, inside, state: 'there' | 'run'
     * (copied too) | 'gap' (not there) | 'nokey' (a user, team ... not found) }] } */
    /* How a column of a table is copied - the Columns window, kept per table:
     * 'all' - compared, written to a new row and to a row that is there;
     * 'new' - written only when the row is made there (a row there keeps its
     * value, not compared); 'skip' - neither (a new row gets its default; the
     * owner: you). '@status' is the rows' status - off by default for tables
     * whose copies start as drafts. A related table with no owner choice of
     * its own takes the one of the table copied. */
    const baseMode = (table, name) => (name === '@status' && DRAFTS.test(table) ? 'skip' : 'all');
    function modeOf(C, name) {
      const own = (colModes[C.name] || {})[name];
      if (own) return own;
      if (name === 'ownerid' && T && C.name !== T.name) return modeOf(T, 'ownerid');
      return baseMode(C.name, name);
    }
    function setModes(table, changes) {
      const m = Object.assign({}, colModes[table]);
      for (const [name, how] of changes) {
        if (how === baseMode(table, name)) delete m[name];
        else m[name] = how;
      }
      colModes = Object.assign({}, colModes);
      if (Object.keys(m).length) colModes[table] = m;
      else delete colModes[table];
      try {
        chrome.storage.local.set({ [COLS_KEY]: colModes }).catch(() => {});
      } catch (e) {
        // the extension was updated meanwhile - kept for this tab
      }
      // The ids inside the texts follow the columns read.
      texts.clear();
      // A ticked row that has nothing left to copy is no longer ticked.
      for (const id of Array.from(picked)) if (srcRows.has(id) && !/^(new|diff)$/.test(kindOf(planOf(id)))) picked.delete(id);
    }

    // everything: as if every column were copied Always - what differs, for the Columns window.
    function plan(C, row, there, everything) {
      const exists = !!there;
      const body = {};
      const undo = {};
      const refs = [];
      const diffs = [];
      const gaps = [];
      const links = [];
      let ownerBind = ''; // the owner as written: left out again should the other environment refuse it
      for (const c of C.cols) {
        if (exists ? !c.update : !c.create) continue;
        const how = everything ? 'all' : modeOf(C, c.name);
        if (how === 'skip' || (how === 'new' && exists)) {
          // Not copied. The owner left out: a new row is made by you (said under it), one that is there keeps its own (nothing to say).
          if (how === 'skip' && !exists && c.name === 'ownerid' && clean(row._ownerid_value)) links.push({ label: c.label, table: row['_ownerid_value' + LOOKUP_TABLE], id: clean(row._ownerid_value), name: shown(row, '_ownerid_value'), state: 'mine' });
          continue;
        }
        if (!c.lookup) {
          const v = row[c.name];
          if (exists) {
            if (same(v, there[c.name], c.type)) continue;
            body[c.name] = v == null ? null : v;
            undo[c.name] = there[c.name] == null ? null : there[c.name];
            diffs.push({ name: c.name, label: c.label, from: shown(there, c.name), to: shown(row, c.name) });
          } else if (v != null && v !== '') {
            body[c.name] = v;
          }
          continue;
        }
        const key = '_' + c.name + '_value';
        const id = clean(row[key]);
        const table = row[key + LOOKUP_TABLE];
        const was = exists ? clean(there[key]) : '';
        const wasNav = exists && was ? there[key + LOOKUP_NAV] : '';
        const wasSet = exists && was ? (sets.get(there[key + LOOKUP_TABLE]) || {}).set : '';
        if (!id) {
          // Empty here, set there: emptied.
          if (was && wasNav && c.name !== 'ownerid') {
            body[wasNav + '@odata.bind'] = null;
            if (wasSet) undo[wasNav + '@odata.bind'] = '/' + wasSet + '(' + was + ')';
            diffs.push({ name: c.name, label: c.label, from: shown(there, key), to: '–' });
          }
          continue;
        }
        const nav = row[key + LOOKUP_NAV];
        const s = sets.get(table);
        const to = nav && s ? resolve(table, id) : null;
        links.push({ label: c.label, table: table, id: id, name: shown(row, key), state: to ? (to.run ? 'run' : to.other ? 'other' : 'there') : MAPPED[table] ? 'nokey' : exists && was === id ? 'there' : 'gap' });
        if (!to) {
          // Not there: left as it is. An owner not found is no gap - the row is yours.
          if (!MAPPED[table] && !(exists && was === id)) gaps.push({ col: c.name, label: c.label, table: table, id: id, name: shown(row, key) });
          else if (MAPPED[table] && c.name !== 'ownerid' && !exists) gaps.push({ label: c.label, table: table, id: id, name: shown(row, key), mapped: true });
          continue;
        }
        if (exists && was === to.id) continue;
        const bind = nav + '@odata.bind';
        if (to.run) refs.push({ bind: bind, set: s.set, table: table, id: to.id });
        else body[bind] = '/' + s.set + '(' + to.id + ')';
        if (c.name === 'ownerid') ownerBind = bind;
        if (exists) {
          if (was && wasSet && wasNav) undo[wasNav + '@odata.bind'] = '/' + wasSet + '(' + was + ')';
          else undo[bind] = null;
          diffs.push({ name: c.name, label: c.label, from: was ? shown(there, key) : '–', to: shown(row, key) });
        }
      }
      // The rows named inside its texts: nothing to write - the text has the id - but they are copied first.
      for (const e of insideOf(C, row)) {
        const to = sets.get(e.table) ? resolve(e.table, e.id) : null;
        links.push({ label: e.label, table: e.table, id: e.id, name: e.name, inside: true, state: to ? (to.run ? 'run' : to.other ? 'other' : 'there') : MAPPED[e.table] ? 'nokey' : 'gap' });
        if (!to) gaps.push({ label: e.label, table: e.table, id: e.id, name: e.name, inside: true, mapped: !!MAPPED[e.table] });
        else if (to.run) refs.push({ bind: '', set: '', table: e.table, id: e.id });
      }
      // Status: with the other columns of a row that is there; after the making of a new one.
      let state = null;
      const sm = everything ? 'all' : modeOf(C, '@status');
      if (C.state && sm !== 'skip' && !(sm === 'new' && exists) && row.statecode != null) {
        if (exists) {
          if (!same(row.statecode, there.statecode) || !same(row.statuscode, there.statuscode)) {
            body.statecode = row.statecode;
            body.statuscode = row.statuscode;
            undo.statecode = there.statecode;
            undo.statuscode = there.statuscode;
            diffs.push({ name: '@status', label: 'Status', from: shown(there, 'statecode') + ' · ' + shown(there, 'statuscode'), to: shown(row, 'statecode') + ' · ' + shown(row, 'statuscode') });
          }
        } else if (row.statecode === 0) {
          if (row.statuscode != null) body.statuscode = row.statuscode;
        } else {
          state = { statecode: row.statecode, statuscode: row.statuscode };
        }
      }
      // Not there by its id, but there by its key under another id: it cannot be made.
      const other = !exists ? otherOf(C.name, clean(row[C.pid])) : '';
      return { exists: exists, other: other, ownerBind: ownerBind, body: body, refs: refs, state: state, undo: undo, diffs: diffs, gaps: gaps, links: links, writes: !other && (!exists || Object.keys(body).length > 0 || refs.some((r) => r.bind)) };
    }

    const planOf = (id) => plan(T, srcRows.get(id), dstRows.get(id));
    // A row whose lookup points at a row that is not there differs too: with that row copied, it would be written.
    const kindOf = (p) => (p.other ? 'other' : !p.exists ? 'new' : p.writes || p.gaps.some((g) => !g.mapped) ? 'diff' : 'same');

    const doneOf = (table) => (tables.get(table) && tables.get(table).done) || null;
    // The ticked rows and the related rows copied with them: [C, row].
    function inPlay() {
      const out = [];
      for (const id of picked) if (srcRows.has(id)) out.push([T, srcRows.get(id)]);
      for (const [table, ids] of wants) {
        const C = doneOf(table);
        if (!C || C.missing) continue;
        for (const id of ids) {
          const row = (extra.get(table) || new Map()).get(id);
          if (row) out.push([C, row]);
        }
      }
      return out;
    }
    // A related row is copied while something that is copied points at it.
    let wants = new Map();
    const wanted = (table, id) => (wants.get(table) || new Set()).has(id);
    function settleWants() {
      wants = new Map();
      let grew = true;
      const seen = new Set();
      const walk = (p) => p.gaps.concat(p.refs).forEach((g) => {
        if (g.mapped || !bring.has(bkey(g.table, g.id))) return;
        const set = of(wants, g.table, () => new Set());
        if (!set.has(g.id)) {
          set.add(g.id);
          grew = true;
        }
      });
      for (const id of picked) if (srcRows.has(id)) walk(planOf(id));
      while (grew) {
        grew = false;
        for (const [table, ids] of wants) {
          const C = doneOf(table);
          if (!C || C.missing) continue;
          for (const id of ids) {
            const row = (extra.get(table) || new Map()).get(id);
            if (!row || seen.has(table + ':' + id)) continue;
            seen.add(table + ':' + id);
            walk(plan(C, row, null));
          }
        }
      }
    }

    /* The ticked rows looked into (the quick way), the ticked tables' missing
     * rows read, and what those point at in turn - until nothing new comes
     * up. One at a time: a tick meanwhile is taken up when this one is done.
     * The list stays as it is and can be ticked on. */
    const soft = () => /^(Reading the related|Looking|Searching)/.test(busy);
    let settling = false;
    let again = false;
    let deepAsked = false; // Search every table was clicked
    async function settle() {
      if (settling) {
        again = true;
        return draw();
      }
      settling = true;
      try {
        do {
          again = false;
          await settleOnce();
        } while (again);
      } finally {
        settling = false;
      }
    }
    async function settleOnce() {
      const mine = ++stamp;
      const deep = deepAsked;
      deepAsked = false;
      const say = (what) => (n, total) => {
        busy = what + n + ' of ' + plural(total, 'table');
        const el = get('foot').querySelector('.msg span:last-child');
        if (el) el.textContent = busy;
      };
      const byTable = (pairs) => {
        const m = new Map();
        pairs.forEach(([C, row]) => of(m, C, () => []).push(row));
        return Array.from(m);
      };
      for (let round = 0; round < 10; round++) {
        settleWants();
        const play = inPlay();
        const look = byTable(play.filter(([C, row]) => !lookedInto(C, row)));
        // Every table: when asked - and by itself the first time a table's texts are looked into, to learn where its ids lead.
        const search = byTable(play.filter(([C, row]) => lookedInto(C, row) && unknownIn(C, row).length && (deep || (!known(C.name).deep && !noAuto.has(C.name)))));
        const todo = [];
        for (const [table, all] of wants) {
          const store = extra.get(table) || new Map();
          const ids = Array.from(all).filter((id) => !store.has(id) && !(have.get(table) || new Map()).get(id));
          if (ids.length) todo.push([table, ids]);
        }
        if (!look.length && !search.length && !todo.length) break;
        busy = look.length ? 'Looking up the ids inside…' : search.length ? 'Searching every table…' : 'Reading the related rows…';
        draw();
        for (const [C, list] of look) {
          await scan(C, list, false, say('Looking up the ids inside… '));
          await learn(C, list);
        }
        if (look.length) {
          // What was found is shown at once; the rest goes on below.
          if (mine !== stamp) return;
          draw();
        }
        for (const [C, list] of search) {
          busy = 'Searching every table…';
          draw();
          await scan(C, list, true, say('Searching every table for the ids left… '));
          await learn(C, list);
        }
        for (const [table, ids] of todo) {
          const p = tableOf(table);
          const C = await p;
          p.done = C;
          const store = of(extra, table, () => new Map());
          if (C.missing) {
            ids.forEach((id) => store.set(id, null));
            continue;
          }
          const read = await readRows(src.api, C, ids);
          ids.forEach((id) => store.set(id, read.get(id) || null));
          await learn(C, Array.from(read.values()));
        }
        if (mine !== stamp) return;
      }
      if (mine !== stamp) return;
      settleWants();
      busy = '';
      draw();
    }

    // ---------- drawing ----------

    const chip = (cls, t, title) => '<span class="d ' + cls + '"' + (title ? ' title="' + esc(title) + '"' : '') + '>' + esc(t) + '</span>';

    function toolbar() {
      const tb = get('tb');
      tb.hidden = false;
      const known = others.slice();
      if (dst && !known.some((e) => e.host === dst.host)) known.push({ name: dst.host, host: dst.host });
      const to =
        '<select id="to"' + (dst ? '' : ' class="ask"') + '>' + (dst ? '' : '<option value="">Pick the environment…</option>') +
        known.map((e) => '<option value="' + esc(e.host) + '"' + (dst && dst.host === e.host ? ' selected' : '') + '>' + esc(e.name) + (e.name !== e.host ? ' · ' + esc(e.host) : '') + '</option>').join('') +
        '<option value="?">Another address…</option></select>';
      const wanted = T || (want && sets.get(want) ? { label: sets.get(want).label, name: want } : null);
      tb.innerHTML =
        '<div class="bar"><span class="k">From</span><span class="env">' + esc(nameOf(at.host)) + (nameOf(at.host) !== at.host ? ' <small>' + esc(at.host) + '</small>' : '') + '</span>' +
        '<span class="arrow">→</span><span class="k">To</span>' + to +
        '<span class="k gap">Table</span><button type="button" id="table"' + (allTables.length ? '' : ' disabled') + '>' + (wanted ? '<b>' + esc(wanted.label) + '</b> <small>' + esc(wanted.name) + '</small>' : 'Pick a table…') + '</button></div>' +
        (T && !T.missing
          ? '<div class="bar"><span class="k">Rows of</span><select id="view">' + (rowId ? '<option value="@row"' + (viewId === '@row' ? ' selected' : '') + '>This row</option>' : '') + '<option value="">All rows</option>' + views.map((v) => '<option value="' + v.id + '"' + (v.id === viewId ? ' selected' : '') + '>' + esc(v.name) + '</option>').join('') + '</select>' +
            '<span class="seg" id="kinds"></span><span class="tf"><select id="textMode" title="The rows whose name holds the words - or the ones whose name does not"><option value="has"' + (textNot ? '' : ' selected') + '>Name contains</option><option value="not"' + (textNot ? ' selected' : '') + '>Name doesn’t contain</option></select>' +
            '<input type="search" id="text" placeholder="words" value="' + esc(text) + '"></span>' +
            (T.state && statuses().length > 1
              ? '<select id="statusF" title="Rows in one status"><option value="">All statuses</option>' + statuses().map((o) => '<option' + (o === statusF ? ' selected' : '') + '>' + esc(o) + '</option>').join('') + '</select>'
              : '') +
            (T.owner && owners().length > 1
              ? '<select id="owner" title="Rows of one owner"><option value="">All owners</option>' + owners().map((o) => '<option' + (o === ownerF ? ' selected' : '') + '>' + esc(o) + '</option>').join('') + '</select>'
              : '') +
            (T.modified
              ? '<select id="date" title="Rows by when they were last modified">' +
                [['', 'Modified any time'], ['today', 'Modified today'], ['7', 'Last 7 days'], ['30', 'Last 30 days'], ['since', 'Since a day…']].map(([v, t]) => '<option value="' + v + '"' + (v === dateF ? ' selected' : '') + '>' + t + '</option>').join('') +
                '</select>' + (dateF === 'since' ? '<input type="date" id="since" value="' + esc(sinceF) + '" title="Modified on this day or later">' : '')
              : '') +
            (T.owner
              ? '<select id="ownerMode" title="Who owns the rows there. The same user: found there by Entra ID or user name - where there is none, or they may not read the table there, the row is yours. Me: a new row is yours, a row that is there keeps its owner">' +
                [['all', 'Owner: the same user'], ['new', 'Owner: the same user, new rows only'], ['skip', 'Owner: me']].map(([v, t]) => '<option value="' + v + '"' + (modeOf(T, 'ownerid') === v ? ' selected' : '') + '>' + t + '</option>').join('') + '</select>'
              : '') +
            (T.state ? '<label class="opt" title="Off: a new row starts in its first status (a draft), a row that is there keeps its own"><input type="checkbox" id="status"' + (modeOf(T, '@status') !== 'skip' ? ' checked' : '') + '>Copy status</label>' : '') +
            '<button type="button" id="cols" title="Which columns are compared and copied, and how">Columns<small id="cols-n">' + esc(colsSummary()) + '</small></button>' +
            '<span class="sp"></span><button type="button" id="again">Read again</button></div>'
          : '') +
        '<div class="hint" id="hint"></div>';
      measure();
    }
    // The header's height, for what sticks under it.
    function measure() {
      const head = doc.querySelector('body > header');
      if (head) doc.documentElement.style.setProperty('--head', head.offsetHeight + 'px');
    }

    // A date as the tab says it: 12 Nov 2026, 10:42.
    const when = (iso) => {
      const d = new Date(iso);
      return isNaN(d) ? '' : d.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
    };
    const ownerOf = (row) => (T.owner && row._ownerid_value ? shown(row, '_ownerid_value') : '');
    const owners = () => Array.from(new Set(Array.from(srcRows.values(), ownerOf).filter(Boolean))).sort((a, b) => a.localeCompare(b));
    // A row's status as the environment words it: its status reason (Draft, Live ...), else its state.
    const statusOf = (row) => (!T.state ? '' : row.statuscode != null ? shown(row, 'statuscode') : row.statecode != null ? shown(row, 'statecode') : '');
    const statuses = () => Array.from(new Set(Array.from(srcRows.values(), statusOf).filter(Boolean))).sort((a, b) => a.localeCompare(b));
    // The rows the filters leave: by name, owner and when they were last modified.
    function base() {
      const q = text.trim().toLowerCase();
      const from = dateF === 'today' ? new Date().setHours(0, 0, 0, 0) : dateF === 'since' ? (sinceF ? new Date(sinceF + 'T00:00:00').getTime() : 0) : dateF ? Date.now() - Number(dateF) * 864e5 : 0;
      return rows.filter((r) => {
        const row = srcRows.get(r.id);
        if (!row || (q && r.name.toLowerCase().includes(q) === textNot)) return false;
        if (ownerF && ownerOf(row) !== ownerF) return false;
        if (statusF && statusOf(row) !== statusF) return false;
        return !from || Date.parse(row.modifiedon) >= from;
      });
    }
    // A row there under another id counts with the different ones.
    const shownAs = (p) => (kindOf(p) === 'other' ? 'diff' : kindOf(p));
    function counts(list) {
      const n = { all: list.length, new: 0, diff: 0, same: 0 };
      for (const r of list) n[shownAs(planOf(r.id))]++;
      return n;
    }
    const visible = () => base().filter((r) => shownKind === 'all' || shownAs(planOf(r.id)) === shownKind);

    // A related row can be copied too: not there, its table is, and it is no row of the list (those are ticked there).
    const canBring = (l) => (l.state === 'gap' || l.state === 'run') && !MAPPED[l.table] && !!sets.get(l.table) && !(doneOf(l.table) || {}).missing && !(l.table === T.name && srcRows.has(l.id));
    /* What a row points at, under it: each lookup and each row named inside
     * its texts, where it stands there, and a box to copy it too - and under
     * a row that is copied too, what that one points at in turn. */
    function relRows(C, p, depth, path) {
      const there = nameOf(dst.host);
      const ownerLabel = (C.cols.find((c) => c.name === 'ownerid') || {}).label;
      const mark = {
        there: chip('in', 'in ' + there),
        other: chip('in', 'in ' + there + ' · another id', 'There by its key, under an id of its own: it is not made again. A lookup is set to that row; an id inside a text still says the id here.'),
        run: chip('add', 'copied too'),
        gap: chip('warn', 'not in ' + there),
        nokey: chip('mv', 'not found in ' + there),
        mine: chip('mv', 'the copy is yours')
      };
      return p.links
        .map((l) => {
          const key = bkey(l.table, l.id);
          const s = sets.get(l.table);
          const C2 = doneOf(l.table);
          const mine = l.table === T.name && srcRows.has(l.id);
          const on = bring.has(key);
          let html =
            '<tr><td class="cb">' + (canBring(l) ? '<input type="checkbox" data-bring="' + esc(key) + '"' + (on ? ' checked' : '') + (busy && !soft() ? ' disabled' : '') + ' title="Copy this row too">' : '') + '</td>' +
            '<td style="padding-left:' + depth * 18 + 'px">' + (depth ? '<i>↳</i> ' : '') + esc(l.label) + (l.inside ? ' <i>inside</i>' : '') + '</td><td>' + esc((s && s.label) || l.table) + '</td><td class="new">' + esc(l.name) + '</td>' +
            '<td>' + mark[l.state] + (l.label === ownerLabel && l.state === 'nokey' ? ' <i>the copy is yours</i>' : '') + (mine && l.state === 'gap' ? ' <i>a row of this list - tick it there</i>' : '') + (C2 && C2.missing && l.state === 'gap' ? ' <i>no such table there</i>' : '') + '</td></tr>';
          if (on && l.state === 'run' && depth < 4 && !path.includes(key)) {
            const child = (extra.get(l.table) || new Map()).get(l.id);
            if (child && C2) html += relRows(C2, plan(C2, child, null), depth + 1, path.concat(key));
          }
          return html;
        })
        .join('');
    }
    // Every related row of a ticked row that is not there, ticked - and theirs in turn, as they are read.
    async function bringAll(id) {
      for (let round = 0; round < 6; round++) {
        settleWants();
        const add = [];
        (function down(C, p, path) {
          p.links.forEach((l) => {
            const key = bkey(l.table, l.id);
            if (l.state === 'gap' && canBring(l) && !bring.has(key)) add.push(key);
            if (bring.has(key) && l.state === 'run' && !path.includes(key)) {
              const child = (extra.get(l.table) || new Map()).get(l.id);
              const C2 = doneOf(l.table);
              if (child && C2) down(C2, plan(C2, child, null), path.concat(key));
            }
          });
        })(T, planOf(id), []);
        if (!add.length) break;
        add.forEach((k) => bring.add(k));
        await settle();
        while (settling) await new Promise((r) => setTimeout(r, 120));
      }
    }

    function draw() {
      if (tab.closed) return;
      const main = get('main');
      const foot = get('foot');
      const kinds = get('kinds');
      const hint = get('hint');
      if (!T) {
        const todo = busy
          ? DynaBoost.status.html('busy') + '<span>' + esc(busy) + '</span>'
          : '<span>' + (!want ? 'Pick the <b>table</b> whose rows you copy' + (dst ? '.' : ', and the environment they go <b>to</b>.') : 'Pick the environment the rows of <b>' + esc((sets.get(want) || {}).label || want) + '</b> go <b>to</b>.') +
            ' They are read from <b>' + esc(nameOf(at.host)) + '</b>, compared, and copied only when you say so.</span>';
        main.innerHTML = '<div class="wait">' + todo + '</div>';
        foot.hidden = true;
        return;
      }
      if (T.missing) {
        main.innerHTML = '<div class="wait bad">' + DynaBoost.status.html('bad') + '<span><b>' + esc(T.label) + '</b> (' + esc(T.name) + ') is not a table of ' + esc(nameOf(dst.host)) + ' - bring it there with its solution first.</span></div>';
        foot.hidden = true;
        return;
      }
      settleWants();
      const n = counts(base());
      if (kinds) {
        kinds.innerHTML = [['all', 'All'], ['new', 'New'], ['diff', 'Different'], ['same', 'Same']]
          .map(([k, t]) => '<button type="button" data-kind="' + k + '" aria-pressed="' + (shownKind === k) + '">' + t + '<small>' + n[k] + '</small></button>')
          .join('');
      }
      if (hint) {
        const notes = [];
        if (over) notes.push('<b>More than ' + MAX_ROWS + ' rows</b> - the first ' + MAX_ROWS + ' are here; a view narrows them.');
        if (T.absent.length) notes.push(plural(T.absent.length, 'column') + ' not in ' + esc(nameOf(dst.host)) + ', left out: ' + esc(T.absent.slice(0, 6).join(', ')) + (T.absent.length > 6 ? ' …' : '') + '.');
        if (T.skipped.files) notes.push(plural(T.skipped.files, 'file or image column') + ' not copied.');
        if (T.skipped.parties) notes.push('Activity parties (To, From …) are not copied.');
        if (T.state && modeOf(T, '@status') === 'skip') notes.push('Status is not copied: a new row starts in its first status' + (DRAFTS.test(T.name) ? ' - a draft, to be published there' : '') + '.');
        hint.innerHTML = notes.join(' ') || 'A row is found there by its id. A new one is made with the same id; a different one gets only the columns that differ. Nothing is deleted.';
      }
      const list = visible();
      const there = nameOf(dst.host);
      const unknown = new Set();
      inPlay().forEach(([C, row]) => unknownIn(C, row).forEach((id) => unknown.add(id)));
      let html = unknown.size
        ? '<div class="unk"><span>' + plural(unknown.size, 'id') + ' inside the texts of the ticked rows ' + (unknown.size === 1 ? 'is' : 'are') + ' not recognised - steps of a journey have ids too, a message of another kind may be among them.</span>' +
          '<button type="button" id="deep"' + (busy ? ' disabled' : '') + '>Search every table</button></div>'
        : '';
      if (busy && !soft()) {
        html += '<div class="wait">' + DynaBoost.status.html('busy') + '<span>' + esc(busy) + '</span></div>';
      } else if (!rows.length) {
        html += '<div class="wait"><span>' + (viewId === '@row' ? 'The row is not there any more' : 'No rows' + (viewId ? ' in this view' : '')) + '.</span></div>';
      } else {
        const can = list.filter((r) => /^(new|diff)$/.test(kindOf(planOf(r.id))));
        const allOn = can.length > 0 && can.every((r) => picked.has(r.id));
        html +=
          '<h3><label><input type="checkbox" id="all"' + (allOn ? ' checked' : '') + (can.length ? '' : ' disabled') + '>' + esc(T.plural) + ' · ' + list.length + (list.length !== rows.length ? ' of ' + rows.length : '') + '</label></h3><div class="list">' +
          list
            .map((r) => {
              const p = planOf(r.id);
              const kind = kindOf(p);
              const res = results.get(r.id);
              const chips = [];
              if (kind === 'new') chips.push(chip('add', 'New'));
              else if (kind === 'diff') {
                chips.push(chip('warn', 'Different'));
                p.diffs.slice(0, 3).forEach((d) => chips.push(chip('mv', d.label, d.from + ' → ' + d.to)));
                if (p.diffs.length > 3) chips.push(chip('mv', '+' + (p.diffs.length - 3)));
              } else if (kind === 'other') chips.push(chip('warn', 'In ' + there + ' under another id', 'A row with the same key - its unique name - is there under an id of its own. It cannot be made again, and is not copied.'));
              else chips.push(chip('same', 'Same'));
              const row = srcRows.get(r.id);
              const empty = p.gaps.filter((g) => !g.mapped);
              const too = p.links.filter((l) => l.state === 'run' && !(l.table === T.name && srcRows.has(l.id))).length;
              const got = p.links.filter((l) => l.state === 'there' && !MAPPED[l.table]).length;
              const ids = idsIn(T, row).size;
              if (ids && !lookedInto(T, row)) chips.push(chip('mv', plural(ids, 'id') + ' inside', 'Ids inside its texts - what they name is looked up when the row is ticked'));
              if (got) chips.push(chip('in', got + ' related in ' + there));
              if (too) chips.push(chip('add', too + ' related copied too'));
              if (empty.length) chips.push(chip('warn', empty.length + ' related not in ' + there, empty.map((g) => g.label + ': ' + g.name).join('\n')));
              const isOpen = opened.has(r.id);
              const mine = picked.has(r.id);
              // Under the row: what it changes (opened), and what it points at (opened or ticked) - each to be copied too.
              const links = p.links.filter((l) => isOpen || !MAPPED[l.table]);
              const lacks = p.links.filter((l) => l.state === 'gap' && canBring(l)).length;
              let more = '';
              if (isOpen || (mine && links.length)) {
                const lines = isOpen ? p.diffs.map((d) => '<tr><td>' + esc(d.label) + '</td><td><span class="old">' + esc(d.from) + '</span></td><td class="new">' + esc(d.to) + '</td></tr>') : [];
                more =
                  '<div class="more">' +
                  (!isOpen ? '' : kind === 'new' ? 'Made with ' + plural(Object.keys(p.body).length + p.refs.filter((x) => x.bind).length, 'column') + '.' : kind === 'other' ? '' : !lines.length ? 'Every copied column is the same there.' : '') +
                  (lines.length ? '<table class="df">' + lines.join('') + '</table>' : '') +
                  (links.length
                    ? '<div class="pt">Related rows' + (lacks ? '<button type="button" class="lk" data-bring-all="' + r.id + '"' + (busy ? ' disabled' : '') + '>Copy all of them too</button>' : '') + '</div>' +
                      '<table class="df rl">' + relRows(T, Object.assign({}, p, { links: links }), 0, []) + '</table>'
                    : '') +
                  (ids && !lookedInto(T, row) ? '<div class="pt">' + plural(ids, 'id') + ' inside its texts - looked up when it is ticked</div>' : '') +
                  '</div>';
              }
              return (
                '<div class="r' + (picked.has(r.id) ? ' on' : '') + (kind === 'same' || kind === 'other' ? ' off' : '') + '" data-row="' + r.id + '">' +
                '<input type="checkbox" data-pick="' + r.id + '"' + (picked.has(r.id) ? ' checked' : '') + (busy && !soft() ? ' disabled' : '') + '>' +
                '<span class="nm" data-open="' + r.id + '">' + esc(r.name) + '<small>' + r.id.slice(0, 8) + '</small>' +
                ((statusOf(row) || ownerOf(row) || row.modifiedon) ? '<span class="mt">' + esc([statusOf(row), ownerOf(row), row.modifiedon ? when(row.modifiedon) : ''].filter(Boolean).join(' · ')) + '</span>' : '') + '</span>' +
                '<span class="chg">' + (res ? '<span class="st">' + DynaBoost.status.html(res.ok ? 'ok' : 'bad') + '</span>' : '') + chips.join('') + '</span>' +
                more +
                (res && !res.ok ? '<span class="err">Not copied - ' + esc(res.error) + '.</span>' : res && res.note ? '<span class="more">' + esc(res.note) + '.</span>' : '') +
                '</div>'
              );
            })
            .join('') +
          '</div>';
      }
      main.innerHTML = html;

      foot.hidden = false;
      const jobs = picked.size ? build() : [];
      const also = jobs.length - picked.size;
      const msg = soft()
        ? '<span class="msg">' + DynaBoost.status.html('busy') + '<span>' + esc(busy) + '</span></span>' + (/^Searching/.test(busy) ? '<button type="button" id="stop" title="What was found so far stays; the rest is left not recognised">Stop searching</button>' : '')
        : message
        ? '<span class="msg' + (message.kind === 'bad' ? ' bad' : '') + '">' + DynaBoost.status.html(message.kind) + '<span>' + message.text + '</span></span>'
        : '<span class="msg"><span>' + (picked.size ? plural(picked.size, 'row') + ' ticked' + (also > 0 ? ' + ' + plural(also, 'related row') : '') + '.' : 'Tick the rows to copy.') + '</span></span>';
      foot.innerHTML =
        msg +
        '<span class="rt">' + (log ? '<button type="button" id="undo"' + (busy ? ' disabled' : '') + '>Undo</button>' : '') +
        '<button type="button" class="primary" id="apply"' + (!jobs.length || busy ? ' disabled' : '') + '>Copy ' + (jobs.length ? plural(jobs.length, 'row') + ' ' : '') + 'to ' + esc(nameOf(dst.host)) + '</button></span>';
    }

    // ---------- reading ----------

    async function setTarget(host) {
      // The other environment is read - and, on Copy, written - in a tab of our own.
      if (!(await mayOpen(tab, 'compare the rows with the ones there', [host]))) return toolbar();
      dst = connectTo(host);
      T = null;
      tables.clear();
      have.clear();
      alias.clear();
      maps.clear();
      extra.clear();
      bring.clear();
      log = null;
      message = null;
      toolbar();
      if (want) return loadTable(want);
      draw();
    }

    async function loadTables() {
      if (allTables.length) return;
      const cols = 'EntityDefinitions?$select=LogicalName,MetadataId,DisplayName,EntitySetName,PrimaryIdAttribute,PrimaryNameAttribute,IsIntersect,IsPrivate';
      // DataProviderId: a virtual table's - where an environment does not tell it, without.
      const r = await src.api(cols + ',DataProviderId').catch((e) => (e.status === 400 ? src.api(cols) : Promise.reject(e)));
      sets = new Map();
      allTables = [];
      for (const d of r.value || []) {
        if (!d.EntitySetName) continue;
        const item = { name: d.LogicalName, label: label(d.DisplayName) || d.LogicalName, set: d.EntitySetName, pid: d.PrimaryIdAttribute, pname: d.PrimaryNameAttribute, intersect: !!d.IsIntersect, virtual: !!d.DataProviderId, mid: clean(d.MetadataId) };
        sets.set(d.LogicalName, item);
        if (!d.IsIntersect && !d.IsPrivate) allTables.push(item);
      }
      allTables.sort((a, b) => a.label.localeCompare(b.label));
    }

    async function loadTable(name) {
      want = name;
      if (!dst) {
        // The table is known; its rows are read once the other environment is.
        toolbar();
        return draw();
      }
      const mine = ++stamp;
      T = null;
      views = [];
      viewId = '';
      rows = [];
      picked = new Set();
      results = new Map();
      message = null;
      busy = 'Reading the table…';
      toolbar();
      draw();
      try {
        await loadTables();
        const p = tableOf(name);
        const [C, v] = await Promise.all([
          p,
          src.api("savedqueries?$select=savedqueryid,name,fetchxml,isdefault&$filter=returnedtypecode eq '" + encodeURIComponent(name) + "' and querytype eq 0 and statecode eq 0&$orderby=name asc").catch(() => ({ value: [] }))
        ]);
        if (mine !== stamp) return;
        p.done = C;
        T = C;
        views = (v.value || []).map((x) => ({ id: clean(x.savedqueryid), name: x.name, fetchxml: x.fetchxml, isDefault: !!x.isdefault }));
        // From a row's form: that row. From a list: its view. Else the table's default view.
        const own = name === start.table;
        rowId = own && GUID.test(start.row) ? clean(start.row) : '';
        viewId = rowId ? '@row' : ((own && views.find((x) => x.id === clean(start.view))) || views.find((x) => x.isDefault) || { id: '' }).id;
        doc.title = 'Copy data – ' + T.label;
        get('crumbs').innerHTML = esc(at.host) + ' → ' + esc(dst.host) + ' · <b>' + esc(T.label) + '</b> <code>' + esc(T.name) + '</code>';
        toolbar();
        if (T.missing) {
          busy = '';
          return draw();
        }
        await loadRows();
      } catch (e) {
        if (mine !== stamp) return;
        busy = '';
        T = null;
        toolbar();
        draw();
        get('main').innerHTML = '<div class="wait bad">' + DynaBoost.status.html('bad') + '<span>' + esc(why(e)) + '.</span></div>';
      }
    }

    async function loadRows() {
      const mine = ++stamp;
      rows = [];
      srcRows = new Map();
      dstRows = new Map();
      picked = new Set();
      opened = new Set();
      results = new Map();
      extra.clear();
      bring.clear();
      texts.clear();
      busy = 'Reading the rows…';
      draw();
      try {
        const view = views.find((v) => v.id === viewId);
        const one = viewId === '@row' ? '<fetch><entity name="' + T.name + '"><filter><condition attribute="' + T.pid + '" operator="eq" value="' + rowId + '" /></filter></entity></fetch>' : '';
        const r = await src.api(T.set + '?fetchXml=' + encodeURIComponent(listFetch(one || (view && view.fetchxml), T, MAX_ROWS + 1)));
        if (mine !== stamp) return;
        const seen = new Set();
        const list = [];
        for (const row of r.value || []) {
          const id = clean(row[T.pid]);
          if (!id || seen.has(id)) continue;
          seen.add(id);
          list.push({ id: id, name: String((T.pname && row[T.pname]) || id) });
        }
        over = list.length > MAX_ROWS;
        rows = list.slice(0, MAX_ROWS);
        const ids = rows.map((x) => x.id);
        busy = 'Comparing ' + plural(ids.length, 'row') + ' with ' + nameOf(dst.host) + '…';
        draw();
        const [a, b] = await Promise.all([readRows(src.api, T, ids), readRows(dst.api, T, ids)]);
        if (mine !== stamp) return;
        const all = Array.from(a.values());
        await learn(T, all);
        if (mine !== stamp) return;
        // A new row may be there all the same, by its key under another id.
        await otherIds(T.name, ids.filter((id) => a.has(id) && !b.has(id))).catch(() => {});
        if (mine !== stamp) return;
        srcRows = a;
        dstRows = b;
        busy = '';
        // The owners to pick from are known now.
        if (ownerF && !owners().includes(ownerF)) ownerF = '';
        if (statusF && !statuses().includes(statusF)) statusF = '';
        toolbar();
        if (viewId === '@row' && a.has(rowId)) {
          // The row of the form: ticked and open, with what it points at.
          picked.add(rowId);
          opened.add(rowId);
          return settle();
        }
        draw();
      } catch (e) {
        if (mine !== stamp) return;
        busy = '';
        rows = [];
        draw();
        get('main').innerHTML = '<div class="wait bad">' + DynaBoost.status.html('bad') + '<span>' + esc(why(e)) + '.</span></div>';
      }
    }

    // ---------- copying ----------

    // What a copy does, row by row: the related rows first, then the ticked ones.
    function build() {
      settleWants();
      const jobs = [];
      for (const [table, ids] of wants) {
        const C = tables.get(table) && tables.get(table).done;
        if (!C || C.missing) continue;
        for (const id of ids) {
          const row = (extra.get(table) || new Map()).get(id);
          if (table === T.name && picked.has(id) && srcRows.has(id)) continue; // ticked in the list: copied as one of its rows
          if (row && !(have.get(table) || new Map()).get(id)) jobs.push({ C: C, id: id, key: table + ':' + id, p: plan(C, row, null), related: true });
        }
      }
      for (const r of rows) {
        if (!picked.has(r.id) || !srcRows.has(r.id)) continue;
        const p = planOf(r.id);
        if (p.writes) jobs.push({ C: T, id: r.id, key: T.name + ':' + r.id, p: p });
      }
      return jobs;
    }

    async function apply() {
      const jobs = build();
      if (!jobs.length || busy) return;
      const made = jobs.filter((j) => !j.p.exists).length;
      const also = jobs.filter((j) => j.related).length;
      const ok = await dialogConfirm(
        'Copy to ' + nameOf(dst.host) + '?',
        '<p>' + plural(jobs.length, 'row') + ' written into <b>' + esc(nameOf(dst.host)) + '</b> (' + esc(dst.host) + '): ' + made + ' new, ' + (jobs.length - made) + ' changed' + (also ? ' - ' + plural(also, 'related row') + ' among them' : '') + '.</p>' +
          '<p>Its plug-ins and flows run as for any save. Undo takes this copy back.</p>',
        'Copy'
      );
      if (!ok) return;
      const mine = ++stamp;
      busy = 'Copying…';
      message = null;
      results = new Map();
      draw();
      const pending = new Map(jobs.map((j) => [j.key, j]));
      const done = new Set();
      const later = []; // lookups to rows made in the same go, set after both are there
      const run = { made: [], changed: [], to: dst.host };
      let failed = 0;
      let n = 0;
      const say = () => {
        busy = 'Copying… ' + n + ' of ' + jobs.length;
        const el = get('main').querySelector('.wait span');
        if (el) el.textContent = busy;
      };
      while (pending.size) {
        // A row goes once the rows its lookups need are there; a ring of them goes together, the lookups after.
        let wave = Array.from(pending.values()).filter((j) => j.p.refs.every((r) => !pending.has(r.table + ':' + r.id)));
        const ring = !wave.length;
        if (ring) wave = Array.from(pending.values());
        wave.forEach((j) => pending.delete(j.key));
        await pool(wave, 6, async (j) => {
          const body = Object.assign({}, j.p.body);
          const wait = [];
          for (const r of j.p.refs) {
            if (!r.bind) continue; // named inside a text: the text has the id
            if (done.has(r.table + ':' + r.id)) body[r.bind] = '/' + r.set + '(' + r.id + ')';
            else if (ring && wave.some((w) => w.key === r.table + ':' + r.id)) wait.push(r);
          }
          try {
            const write = () => dst.api(j.C.set + '(' + j.id + ')', { method: 'PATCH', body: body, match: j.p.exists ? 'there' : 'new' });
            await write().catch((e) => {
              /* The owner here is a user there too, but one who may not read
               * this table there: Dataverse refuses the row. Written again
               * without the owner - a new row is yours, one that is there
               * keeps its owner. */
              if (!j.p.ownerBind || !(j.p.ownerBind in body) || !OWNER_REFUSED.test(e.message || '')) throw e;
              delete body[j.p.ownerBind];
              j.yours = true;
              return write();
            });
            done.add(j.key);
            if (j.p.exists) run.changed.push({ set: j.C.set, id: j.id, body: j.p.undo });
            else run.made.push({ set: j.C.set, id: j.id });
            wait.forEach((r) => later.push({ j: j, r: r }));
            if (!j.p.exists) of(have, j.C.name, () => new Map()).set(j.id, true);
            if (!j.related) results.set(j.id, { ok: true, note: j.yours ? (j.p.exists ? 'Its owner there is kept' : 'Yours there') + ' - its owner here may not read this table in ' + nameOf(dst.host) : '' });
          } catch (e) {
            failed++;
            if (!j.related) results.set(j.id, { ok: false, error: e.status === 412 ? (j.p.exists ? 'the row is no longer there' : 'a row with this id was made there meanwhile') : why(e) });
            else j.error = why(e);
          }
          n++;
          say();
        });
      }
      // The lookups of a ring, then the status of rows that are not active.
      await pool(later.filter((x) => done.has(x.r.table + ':' + x.r.id)), 6, (x) =>
        dst.api(x.j.C.set + '(' + x.j.id + ')', { method: 'PATCH', body: { [x.r.bind]: '/' + x.r.set + '(' + x.r.id + ')' }, match: 'there' }).catch(() => {})
      );
      const stateErrors = [];
      await pool(jobs.filter((j) => j.p.state && done.has(j.key)), 6, (j) =>
        dst.api(j.C.set + '(' + j.id + ')', { method: 'PATCH', body: j.p.state, match: 'there' }).catch((e) => {
          stateErrors.push(j.id);
          if (!j.related) results.set(j.id, { ok: false, error: 'made, but its status could not be set: ' + why(e) });
        })
      );
      const relatedErrors = jobs.filter((j) => j.related && j.error);
      // What is there now.
      try {
        const ids = jobs.filter((j) => !j.related).map((j) => j.id);
        const fresh = await readRows(dst.api, T, ids);
        ids.forEach((id) => (fresh.has(id) ? dstRows.set(id, fresh.get(id)) : dstRows.delete(id)));
      } catch (e) {
        /* the list keeps what it had */
      }
      if (mine !== stamp) return;
      for (const [id, r] of results) if (r.ok) picked.delete(id);
      log = run.made.length || run.changed.length ? run : null;
      busy = '';
      const copied = done.size;
      message = {
        kind: failed || stateErrors.length ? 'bad' : 'ok',
        text:
          plural(copied, 'row') + ' copied to ' + esc(nameOf(dst.host)) + (failed ? ', ' + failed + ' not' : '') + '.' +
          (jobs.some((j) => j.yours && j.related) ? ' ' + plural(jobs.filter((j) => j.yours && j.related).length, 'related row') + ' made yours - their owner here may not read their table there.' : '') +
          (relatedErrors.length ? ' Related rows not copied: ' + esc(relatedErrors.slice(0, 3).map((j) => (j.C.label + ' ' + (j.p.body[j.C.pname] || j.id) + ' - ' + j.error)).join('; ')) + '.' : '')
      };
      if (copied) DynaBoost.saved('copy-data');
      draw();
    }

    async function undo() {
      if (!log || busy) return;
      const run = log;
      const ok = await dialogConfirm(
        'Undo the last copy?',
        '<p>In <b>' + esc(nameOf(run.to)) + '</b>: ' + plural(run.made.length, 'row') + ' it made deleted, ' + plural(run.changed.length, 'row') + ' it changed put back as they were.</p>',
        'Undo'
      );
      if (!ok) return;
      const mine = ++stamp;
      busy = 'Undoing…';
      message = null;
      draw();
      let failed = 0;
      let first = '';
      const fail = (e) => {
        failed++;
        first = first || why(e);
      };
      await pool(run.changed, 6, (c) => dst.api(c.set + '(' + c.id + ')', { method: 'PATCH', body: c.body, match: 'there' }).catch(fail));
      // The rows made, the last first: what points at a row goes before it.
      const left = [];
      for (const m of run.made.slice().reverse()) {
        try {
          await dst.api(m.set + '(' + m.id + ')', { method: 'DELETE' });
          const known = Array.from(sets.values()).find((s) => s.set === m.set);
          if (known && have.has(known.name)) have.get(known.name).set(m.id, false);
        } catch (e) {
          if (e.status === 404) continue;
          left.push(m);
          fail(e);
        }
      }
      try {
        const ids = rows.map((r) => r.id).filter((id) => run.made.concat(run.changed).some((x) => x.id === id));
        const fresh = await readRows(dst.api, T, ids);
        ids.forEach((id) => (fresh.has(id) ? dstRows.set(id, fresh.get(id)) : dstRows.delete(id)));
      } catch (e) {
        /* the list keeps what it had */
      }
      if (mine !== stamp) return;
      results = new Map();
      log = left.length ? { made: left, changed: [], to: run.to } : null;
      busy = '';
      message = failed
        ? { kind: 'bad', text: 'Undone, but for ' + plural(failed, 'row') + ': ' + esc(first) + '.' }
        : { kind: 'ok', text: 'Undone: ' + esc(nameOf(run.to)) + ' is as it was before the copy.' };
      draw();
    }

    // ---------- dialogs ----------

    function dialog(html, onReady, cls) {
      return new Promise((resolve) => {
        const box = get('dlg');
        box.innerHTML = '<div class="dlg-bg"><div class="card dlg' + (cls ? ' ' + cls : '') + '" role="dialog" aria-modal="true">' + html + '</div></div>';
        const close = (v) => {
          box.innerHTML = '';
          doc.removeEventListener('keydown', key, true);
          resolve(v);
        };
        const key = (e) => {
          if (e.key === 'Escape') close(null);
        };
        doc.addEventListener('keydown', key, true);
        box.firstChild.addEventListener('mousedown', (e) => {
          if (e.target === box.firstChild) close(null);
        });
        onReady(box, close);
      });
    }

    function dialogConfirm(title, body, go) {
      return dialog('<h2>' + esc(title) + '</h2>' + body + '<div class="row"><button type="button" class="primary" data-yes>' + esc(go) + '</button><button type="button" data-no>Cancel</button></div>', (box, close) => {
        box.querySelector('[data-yes]').addEventListener('click', () => close(true));
        box.querySelector('[data-no]').addEventListener('click', () => close(null));
        box.querySelector('[data-no]').focus();
      });
    }

    // An environment the list does not have: its address.
    function dialogAddress() {
      return dialog(
        '<h2>Copy to which environment?</h2><p>The address of the environment the rows go to. Nothing is written before you tick rows and click Copy.</p>' +
          '<input type="text" id="env-host" placeholder="yourorg.crm4.dynamics.com" autocomplete="off" spellcheck="false">' +
          '<div class="row"><button type="button" class="primary" id="env-go">Use this address</button><button type="button" data-no>Cancel</button><span class="err" id="env-err"></span></div>',
        (box, close) => {
          const go = () => {
            const host = box.querySelector('#env-host').value.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
            if (!HOST_RE.test(host)) return (box.querySelector('#env-err').textContent = 'Not a *.dynamics.com address.');
            if (host === at.host) return (box.querySelector('#env-err').textContent = 'That is the environment the rows come from.');
            close(host);
          };
          box.querySelector('#env-go').addEventListener('click', go);
          box.querySelector('#env-host').addEventListener('keydown', (e) => e.key === 'Enter' && go());
          box.querySelector('[data-no]').addEventListener('click', () => close(null));
          box.querySelector('#env-host').focus();
        }
      );
    }

    const readSolutions = () =>
      src
        .api('solutions?$select=solutionid,friendlyname,uniquename&$filter=ismanaged eq false and isvisible eq true')
        .then((r) => (r.value || []).filter((x) => x.uniquename !== 'Default' && clean(x.solutionid) !== DEFAULT_SOLUTION).map((x) => ({ id: clean(x.solutionid), name: x.friendlyname || x.uniquename })).sort((a, b) => a.name.localeCompare(b.name)))
        .catch(() => []);
    // The tables of a solution: its components of type 1, by the tables' MetadataId.
    const tablesOfSolution = (id) =>
      of(solTables, id, () => {
        const p = src.api('solutioncomponents?$select=objectid&$filter=_solutionid_value eq ' + id + ' and componenttype eq 1').then((r) => new Set((r.value || []).map((x) => clean(x.objectid))));
        p.catch(() => solTables.delete(id));
        return p;
      });

    async function pickTable() {
      if (!allTables.length || busy) return;
      const name = await dialog(
        '<h2>Which table?</h2><select id="t-sol" hidden></select>' +
          '<input type="search" id="t-q" placeholder="Search by name - Product Type, new_producttype" autocomplete="off"><div class="pick" id="t-list"></div><div class="row"><button type="button" data-no>Cancel</button><span class="dim" id="t-n"></span></div>',
        (box, close) => {
          const q = box.querySelector('#t-q');
          const list = box.querySelector('#t-list');
          const sol = box.querySelector('#t-sol');
          let inSol = null; // the picked solution's tables, once read
          const fill = () => {
            const t = q.value.trim().toLowerCase();
            if (solId && !inSol) {
              list.innerHTML = '<div class="none">Reading the solution’s tables…</div>';
              box.querySelector('#t-n').textContent = '';
              return;
            }
            const from = solId ? allTables.filter((x) => inSol.has(x.mid)) : allTables;
            const hit = from.filter((x) => !t || x.label.toLowerCase().includes(t) || x.name.includes(t));
            // What starts with the words comes first.
            hit.sort((a, b) => (b.label.toLowerCase().startsWith(t) || b.name.startsWith(t)) - (a.label.toLowerCase().startsWith(t) || a.name.startsWith(t)));
            list.innerHTML = hit.length
              ? hit.map((x) => '<button type="button" data-table="' + esc(x.name) + '">' + esc(x.label) + '<small>' + esc(x.name) + '</small></button>').join('')
              : '<div class="none">' + (solId && !from.length ? 'This solution holds no table.' : 'No table like that' + (solId ? ' in this solution.' : '.')) + '</div>';
            box.querySelector('#t-n').textContent = plural(hit.length, 'table') + (solId ? ' of the solution' : '');
          };
          const pickSolution = async (id) => {
            solId = id;
            inSol = null;
            fill();
            if (!id) return;
            const set = await tablesOfSolution(id).catch(() => new Set());
            if (solId !== id || !box.isConnected) return;
            inSol = set;
            fill();
          };
          // Your solutions, once: with one picked, only its tables are listed.
          (async () => {
            if (!solutions) solutions = await readSolutions();
            if (!box.isConnected || !solutions.length) return;
            if (solId && !solutions.some((x) => x.id === solId)) solId = '';
            sol.innerHTML = '<option value="">All tables</option>' + solutions.map((x) => '<option value="' + x.id + '"' + (x.id === solId ? ' selected' : '') + '>Solution: ' + esc(x.name) + '</option>').join('');
            sol.hidden = false;
          })();
          pickSolution(solId);
          sol.addEventListener('change', () => pickSolution(sol.value));
          q.addEventListener('input', fill);
          q.addEventListener('keydown', (e) => {
            const first = list.querySelector('[data-table]');
            if (e.key === 'Enter' && first) close(first.getAttribute('data-table'));
          });
          list.addEventListener('click', (e) => {
            const b = e.target.closest('[data-table]');
            if (b) close(b.getAttribute('data-table'));
          });
          box.querySelector('[data-no]').addEventListener('click', () => close(null));
          q.focus();
        }
      );
      if (name) loadTable(name);
    }

    // ---------- the columns: which are copied, and how ----------

    const TYPE_NAMES = {
      String: 'Text', Memo: 'Text, multiple lines', Integer: 'Whole number', BigInt: 'Big number', Decimal: 'Decimal', Double: 'Float', Money: 'Currency',
      Boolean: 'Yes / No', DateTime: 'Date and time', Picklist: 'Choice', Multi: 'Choices', Lookup: 'Lookup', Customer: 'Customer', Owner: 'Owner',
      Uniqueidentifier: 'Unique id', EntityName: 'Table name', Status: 'Status'
    };

    // The button's word: what is not copied Always.
    function colsSummary() {
      if (!T || T.missing) return '';
      const names = (T.state ? ['@status'] : []).concat(T.cols.map((c) => c.name));
      const off = names.filter((n) => modeOf(T, n) === 'skip').length;
      const fresh = names.filter((n) => modeOf(T, n) === 'new').length;
      return off || fresh ? [off ? off + ' not copied' : '', fresh ? fresh + ' new rows only' : ''].filter(Boolean).join(' · ') : 'all ' + names.length;
    }

    /* Every column of the table - and its status - with a tick (copied or
     * not) and how (Always, or New rows only): searched by label and schema
     * name, filtered (copied, new rows only, not copied, the ones that differ
     * in the rows there), all ticked or unticked at once, Shift for a range.
     * A change is used at once - the list behind it is compared again - and
     * kept for the table. */
    async function chooseColumns() {
      if (!T || T.missing || busy) return;
      const there = nameOf(dst.host);
      // In how many rows that are there each column differs - as if every column were copied.
      const differ = new Map();
      for (const r of rows) {
        const row = srcRows.get(r.id);
        const dstRow = dstRows.get(r.id);
        if (!row || !dstRow) continue;
        // What it changes there, and a lookup whose row is not there yet (it differs too).
        const p = plan(T, row, dstRow, true);
        for (const n of new Set(p.diffs.map((d) => d.name).concat(p.gaps.filter((g) => g.col).map((g) => g.col)))) differ.set(n, (differ.get(n) || 0) + 1);
      }
      const items = (T.state ? [{ name: '@status', label: 'Status', schema: 'statecode · statuscode', type: 'Status and reason', only: '' }] : []).concat(
        T.cols
          .map((c) => ({ name: c.name, label: c.label, schema: c.name, type: TYPE_NAMES[c.type] || c.type, only: !c.update ? 'set when made' : !c.create ? 'not set when made' : '' }))
          .sort((a, b) => a.label.localeCompare(b.label))
      );
      const how = (it) => modeOf(T, it.name);
      let q = '';
      let show = 'all'; // all | on | new | off | diff
      let last = -1; // the row ticked last, for Shift
      const notes = ['Created and modified (on, by), the version and the owning business unit are never copied'];
      if (T.absent.length) notes.push('not in ' + there + ': ' + T.absent.join(', '));
      if (T.skipped.files) notes.push(plural(T.skipped.files, 'file or image column') + ' not copied');
      if (T.skipped.parties) notes.push('activity parties not copied');

      await dialog(
        '<h2>Columns <small>' + esc(T.label) + ' · ' + esc(T.name) + '</small></h2>' +
          '<p>Ticked: compared and copied to <b>' + esc(there) + '</b> \u2013 <b>Always</b>, or <b>New rows only</b> (a row that is there keeps its value). Not ticked: not compared, not copied \u2013 a new row gets its default, and the owner is you. Kept for this table.</p>' +
          '<div class="cf"><input type="search" id="c-q" placeholder="Search by label or schema name \u2013 Owner, new_code" autocomplete="off" spellcheck="false"><span class="seg" id="c-f"></span></div>' +
          '<div class="cb"><label class="opt"><input type="checkbox" id="c-all"><span id="c-alln">All</span></label>' +
          '<button type="button" class="lk" data-bulk="on">Tick all</button><button type="button" class="lk" data-bulk="off">Untick all</button>' +
          '<span class="sp"></span><span class="dim">The ticked ones:</span><button type="button" class="lk" data-bulk="all">Always</button><button type="button" class="lk" data-bulk="new">New rows only</button>' +
          '<span class="dim">\u00b7</span><button type="button" class="lk" data-bulk="reset" title="As it came: every column copied Always">Reset</button></div>' +
          '<div class="cl" id="c-list"></div>' +
          '<div class="row"><button type="button" class="primary" data-no>Done</button><span class="dim" id="c-n"></span></div>' +
          '<p class="cx">' + esc(notes.join(' \u00b7 ')) + '.</p>',
        (box, close) => {
          const list = box.querySelector('#c-list');
          const mark = (text) => {
            const t = q.trim();
            const i = t ? text.toLowerCase().indexOf(t.toLowerCase()) : -1;
            return i < 0 ? esc(text) : esc(text.slice(0, i)) + '<mark>' + esc(text.slice(i, i + t.length)) + '</mark>' + esc(text.slice(i + t.length));
          };
          const shownItems = () => {
            const t = q.trim().toLowerCase();
            return items.filter((it) => {
              if (t && !it.label.toLowerCase().includes(t) && !it.schema.toLowerCase().includes(t)) return false;
              const h = how(it);
              return show === 'all' || (show === 'on' ? h !== 'skip' : show === 'new' ? h === 'new' : show === 'off' ? h === 'skip' : (differ.get(it.name) || 0) > 0);
            });
          };
          function fill(focus) {
            const shown = shownItems();
            const n = { all: items.length, on: 0, new: 0, off: 0, diff: 0 };
            for (const it of items) {
              const h = how(it);
              if (h !== 'skip') n.on++;
              if (h === 'new') n.new++;
              if (h === 'skip') n.off++;
              if (differ.get(it.name)) n.diff++;
            }
            box.querySelector('#c-f').innerHTML = [['all', 'All'], ['on', 'Copied'], ['new', 'New rows only'], ['off', 'Not copied'], ['diff', 'Differ']]
              .map(([k, t]) => '<button type="button" data-f="' + k + '" aria-pressed="' + (show === k) + '"' + (k === 'diff' ? ' title="Columns whose value is different in rows that are there"' : '') + '>' + t + '<small>' + n[k] + '</small></button>')
              .join('');
            const ons = shown.filter((it) => how(it) !== 'skip').length;
            const all = box.querySelector('#c-all');
            all.disabled = !shown.length;
            all.checked = shown.length > 0 && ons === shown.length;
            all.indeterminate = ons > 0 && ons < shown.length;
            box.querySelector('#c-alln').textContent = q.trim() || show !== 'all' ? 'All ' + shown.length + ' shown' : 'All';
            list.innerHTML = shown.length
              ? shown
                  .map((it, i) => {
                    const h = how(it);
                    const on = h !== 'skip';
                    const d = differ.get(it.name) || 0;
                    return (
                      '<div class="cr' + (on ? '' : ' off') + '" data-i="' + i + '">' +
                      '<input type="checkbox" data-c="' + esc(it.name) + '"' + (on ? ' checked' : '') + ' aria-label="Copy ' + esc(it.label) + '">' +
                      '<span class="cn"><b>' + mark(it.label) + '</b><code>' + mark(it.schema) + '</code></span>' +
                      '<span class="ct">' + esc(it.type) + (it.only ? ' \u00b7 ' + esc(it.only) : '') + '</span>' +
                      '<span class="cd">' + (d ? '<span class="d warn" title="Rows that are there with another value">differs in ' + plural(d, 'row') + '</span>' : '') + '</span>' +
                      '<span class="seg cm">' +
                      [['all', 'Always'], ['new', 'New rows only']].map(([v, t]) => '<button type="button" data-m="' + v + '" aria-pressed="' + (on && h === v) + '"' + (on ? '' : ' disabled') + '>' + t + '</button>').join('') +
                      '</span></div>'
                    );
                  })
                  .join('')
              : '<div class="none">' + (q.trim() ? 'No column like that' + (show !== 'all' ? ' here' : '') + '.' : 'None here.') + '</div>';
            box.querySelector('#c-n').textContent = n.on + ' of ' + n.all + ' copied' + (n.new ? ' \u00b7 ' + n.new + ' for new rows only' : '');
            if (focus) {
              const el = Array.from(list.querySelectorAll('input[data-c]')).find((x) => x.getAttribute('data-c') === focus);
              if (el) el.focus();
            }
          }
          // Used at once: the list behind is compared again, the bar shows the owner and the status as they are now.
          const changed = (focus) => {
            fill(focus);
            toolbar();
            draw();
          };
          const setRows = (rowsOf, h) => setModes(T.name, rowsOf.map((it) => [it.name, h === 'on' ? (how(it) === 'new' ? 'new' : 'all') : h === 'off' ? 'skip' : h === 'reset' ? baseMode(T.name, it.name) : h]));
          function tick(i, on, shift, viaKeys) {
            const shown = shownItems();
            const range = shift && last >= 0 ? shown.slice(Math.min(last, i), Math.max(last, i) + 1) : [shown[i]];
            setRows(range.filter(Boolean), on ? 'on' : 'off');
            last = i;
            changed(viaKeys ? shown[i].name : '');
          }
          list.addEventListener('click', (e) => {
            const r = e.target.closest('.cr');
            if (!r) return;
            const i = +r.getAttribute('data-i');
            const it = shownItems()[i];
            const m = e.target.closest('button[data-m]');
            if (m) {
              if (!m.disabled) setModes(T.name, [[it.name, m.getAttribute('data-m')]]);
              return changed('');
            }
            const cb = r.querySelector('input[data-c]');
            // A click on the row is a click on its tick.
            const on = e.target === cb ? cb.checked : !cb.checked;
            tick(i, on, e.shiftKey, e.detail === 0);
          });
          box.querySelector('#c-q').addEventListener('input', (e) => {
            q = e.target.value;
            last = -1;
            fill('');
          });
          box.addEventListener('click', (e) => {
            const f = e.target.closest('[data-f]');
            if (f) {
              show = f.getAttribute('data-f');
              last = -1;
              return fill('');
            }
            const b = e.target.closest('[data-bulk]');
            if (!b) return;
            const kind = b.getAttribute('data-bulk');
            const shown = shownItems();
            setRows(kind === 'all' || kind === 'new' ? shown.filter((it) => how(it) !== 'skip') : shown, kind);
            changed('');
          });
          box.querySelector('#c-all').addEventListener('change', (e) => {
            setRows(shownItems(), e.target.checked ? 'on' : 'off');
            changed('');
          });
          box.querySelector('[data-no]').addEventListener('click', () => close(null));
          fill('');
          box.querySelector('#c-q').focus();
        },
        'wide'
      );
    }

    // ---------- the clicks ----------

    // Ctrl+S: the open dialog's own button (Copy in the question, Done in Columns), else Copy.
    DynaBoost.saveKey(doc, () => doc.querySelector('#dlg .dlg .primary') || get('apply'));
    doc.addEventListener('click', (e) => {
      const t = e.target;
      const b = t.closest('button');
      if (b && b.id === 'table') return pickTable();
      if (b && b.id === 'cols') return chooseColumns();
      if (b && b.id === 'again') return !busy && loadRows();
      if (b && b.id === 'apply') return apply().catch(showError);
      if (b && b.id === 'undo') return undo().catch(showError);
      if (b && b.id === 'stop') {
        stopDeep = true;
        b.disabled = true;
        return;
      }
      if (b && b.hasAttribute('data-bring-all')) return !busy && bringAll(b.getAttribute('data-bring-all')).catch(showError);
      if (b && b.id === 'deep') {
        deepAsked = true;
        return settle().catch(showError);
      }
      if (b && b.hasAttribute('data-kind')) {
        shownKind = b.getAttribute('data-kind');
        return draw();
      }
      const o = t.closest('[data-open]');
      if (o) {
        const id = o.getAttribute('data-open');
        if (!opened.delete(id)) opened.add(id);
        draw();
      }
    });
    doc.addEventListener('change', (e) => {
      const t = e.target;
      if (t.id === 'to') {
        if (busy) return toolbar();
        if (t.value === '?') {
          return dialogAddress().then((host) => (host ? setTarget(host) : toolbar()));
        }
        return t.value && setTarget(t.value);
      }
      if (t.id === 'statusF') {
        statusF = t.value;
        return draw();
      }
      if (t.id === 'textMode') {
        textNot = t.value === 'not';
        return draw();
      }
      if (t.id === 'ownerMode') {
        setModes(T.name, [['ownerid', t.value]]);
        return draw();
      }
      if (t.id === 'owner') {
        ownerF = t.value;
        return draw();
      }
      if (t.id === 'date') {
        dateF = t.value;
        toolbar();
        return draw();
      }
      if (t.id === 'since') {
        sinceF = t.value;
        return draw();
      }
      if (t.id === 'status') {
        setModes(T.name, [['@status', t.checked ? 'all' : 'skip']]);
        toolbar();
        return draw();
      }
      if (t.id === 'view') {
        viewId = t.value;
        return loadRows();
      }
      if (t.id === 'all') {
        visible().forEach((r) => (t.checked && /^(new|diff)$/.test(kindOf(planOf(r.id))) ? picked.add(r.id) : picked.delete(r.id)));
        message = null;
        return settle().catch(showError);
      }
      if (t.hasAttribute('data-pick')) {
        const id = t.getAttribute('data-pick');
        if (t.checked) picked.add(id);
        else picked.delete(id);
        message = null;
        return settle().catch(showError);
      }
      if (t.hasAttribute('data-bring')) {
        const table = t.getAttribute('data-bring');
        if (t.checked) bring.add(table);
        else bring.delete(table);
        return settle().catch(showError);
      }
    });
    doc.addEventListener('input', (e) => {
      if (e.target.id !== 'text') return;
      text = e.target.value;
      draw();
    });
    function showError(e) {
      busy = '';
      message = { kind: 'bad', text: esc(why(e)) + '.' };
      draw();
    }
    // Closing asks while a copy is on, here and on the page the tab was opened from.
    tab.addEventListener('beforeunload', (e) => {
      if (!/^(Copying|Undoing)/.test(busy)) return;
      e.preventDefault();
      e.returnValue = '';
    });
    const leaving = (e) => {
      if (!/^(Copying|Undoing)/.test(busy) || tab.closed) return;
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', leaving);
    tab.addEventListener('pagehide', () => window.removeEventListener('beforeunload', leaving));
    tab.addEventListener('resize', measure);

    try {
      const kept = await chrome.storage.local.get([NAMED_KEY, COLS_KEY]);
      learnt = Object.assign({}, kept[NAMED_KEY]);
      colModes = Object.assign({}, kept[COLS_KEY]);
    } catch (e) {
      learnt = {};
    }
    toolbar();
    busy = 'Reading the tables…';
    draw();
    await loadTables();
    busy = '';
    let name = at.table;
    if (GUID.test(name)) name = (await src.api('EntityDefinitions(' + name + ')?$select=LogicalName')).LogicalName;
    start.table = name;
    if (at.to) dst = connectTo(at.to);
    toolbar();
    if (name) return loadTable(name);
    draw();
  }

  DynaBoost.register({
    id: 'copy-data',
    name: 'Copy data',
    // With the maker's table tools there, with the record tools in a model-driven app.
    group: location.hostname === 'make.powerapps.com' ? 'Lists and grids' : 'Records',
    hosts: ['make.powerapps.com', 'dynamics.com'],
    when: () => !!here(),
    type: 'action',
    hint: 'Rows of a table copied to another environment, each with the same id - compared first, with Undo',
    icon: ICON,
    onRun: open
  });
})();
