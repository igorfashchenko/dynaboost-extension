/* DynaBoost - Edit flow's Connections pane (src/flow-editor.html).
 *
 * Every connector the flow uses - its key in connectionReferences, the
 * connection or connection reference it runs with, the actions that use it -
 * and, for each, a list of everything of that connector the environment has
 * that you can see: its connection references (Dataverse) and its
 * connections (yours and those shared with you - the designer's "Other
 * connections" too), with search and a filter by type. A click sets it in
 * the JSON, as typing it would; Save to flow writes it, as any edit.
 * Add a connector puts a new key in connectionReferences, for actions you
 * then write.
 *
 * Power Automate keeps its own rules: a connection must be yours, shared
 * with you or reached through a connection reference - Save says so when
 * it is not.
 */
(function () {
  const PRE = '/providers/Microsoft.PowerApps/apis/';

  // shared_commondataserviceforapps, from any of the ways an id is written.
  const apiOf = (id) => {
    const m = String(id || '').match(/\/apis\/([^/?#]+)/i);
    return (m ? m[1] : String(id || '')).toLowerCase();
  };

  const KNOWN = {
    shared_commondataserviceforapps: 'Microsoft Dataverse',
    shared_sharepointonline: 'SharePoint',
    shared_office365: 'Office 365 Outlook',
    shared_office365users: 'Office 365 Users',
    shared_office365groups: 'Office 365 Groups',
    shared_teams: 'Microsoft Teams',
    shared_wordonlinebusiness: 'Word Online (Business)',
    shared_excelonlinebusiness: 'Excel Online (Business)',
    shared_onedriveforbusiness: 'OneDrive for Business',
    shared_approvals: 'Approvals',
    shared_flowpush: 'Notifications',
    shared_sql: 'SQL Server',
    shared_azureblob: 'Azure Blob Storage',
    shared_keyvault: 'Azure Key Vault',
    shared_planner: 'Planner',
    shared_outlook: 'Outlook.com',
    shared_webcontents: 'HTTP with Microsoft Entra ID',
    shared_powerplatformforadmins: 'Power Platform for Admins',
    shared_flowmanagement: 'Power Automate Management',
    shared_dynamicscrmonline: 'Dynamics 365 (deprecated)'
  };

  // A connector without an icon: its letter on one of these, the same one each time (theme table colours).
  const ICON_BG = ['e9f1ff', 'e4f4e8', 'fdf1d6', 'f1eafe', 'fdf3f2', 'eef2f9'].map((h) => 'var(--dbc-bg-' + h + ')');
  const ICON_FG = ['1e4fb8', '1c6b32', '7a5410', '6d28d9', 'c42b1c', '3d4a66'].map((h) => 'var(--dbc-fg-' + h + ')');

  const SEARCH = '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="4.6" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="m10.4 10.4 3.4 3.4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
  const BACK = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3 5 8l5 5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const LINK = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6.6 9.4 9.4 6.6M7.2 4.6l1-1a2.6 2.6 0 0 1 3.7 3.7l-1 1M8.8 11.4l-1 1a2.6 2.6 0 0 1-3.7-3.7l1-1" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';
  const REF = '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="2.5" y="2.5" width="11" height="11" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M5.5 8h5M8.5 6l2 2-2 2" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  const CSS =
    'body.pane-conns aside{width:470px}' +
    '#cn-list{display:none;flex:1;overflow:auto;padding:0 0 12px}body.pane-conns #cn-list{display:block}' +
    'body.pane-conns #tab-conns{background:var(--dbc-bg-e9f1ff);color:var(--dbc-fg-10224e)}' +
    '.cn-h{display:flex;align-items:center;gap:8px;padding:12px 14px 6px;font-size:12px;font-weight:600;letter-spacing:.3px;text-transform:uppercase;color:var(--dbc-fg-56637f)}' +
    '.cn-h .cn-sp{flex:1}' +
    '.cn-h button{padding:3px 10px;font-size:12px;font-weight:600;letter-spacing:0;text-transform:none}' +
    '.cn-note{margin:2px 14px 8px;font-size:12.5px;color:var(--dbc-fg-56637f)}.cn-note.bad{color:var(--dbc-fg-a11a1a)}' +
    '.cn-card{margin:6px 10px;padding:10px 12px;border:1px solid var(--dbc-bd-e3e8f2);border-radius:8px;background:var(--dbc-bg-fff)}' +
    '.cn-card.changed{border-color:var(--dbc-bd-e3b04b);box-shadow:0 0 0 1px var(--dbc-bd-e3b04b) inset}' +
    '.cn-top{display:flex;align-items:center;gap:10px}' +
    '.cn-ic{flex:none;display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:7px;font-weight:700;font-size:13px;overflow:hidden}' +
    '.cn-ic img{width:100%;height:100%;object-fit:contain}' +
    '.cn-tt{flex:1;min-width:0}.cn-name{font-weight:600;font-size:13.5px}.cn-key{font:11.5px ui-monospace,Consolas,monospace;color:var(--dbc-fg-56637f)}' +
    '.cn-uses{flex:none;font-size:12px;color:var(--dbc-fg-56637f)}' +
    '.cn-now{display:flex;align-items:flex-start;gap:8px;margin-top:8px;padding:7px 9px;border-radius:6px;background:var(--dbc-bg-f5f7fc);font-size:12.5px}' +
    '.cn-now svg{flex:none;width:14px;height:14px;margin-top:2px;color:var(--dbc-fg-56637f)}' +
    '.cn-now b{font-weight:600}.cn-now .cn-sub{display:block;color:var(--dbc-fg-56637f)}.cn-now code{font-size:11.5px}' +
    '.cn-now.bad{background:var(--dbc-bg-fdf3f2)}.cn-now.bad svg{color:var(--dbc-fg-c42b1c)}' +
    '.cn-act{display:flex;justify-content:flex-end;gap:6px;margin-top:8px}.cn-act button{padding:4px 11px;font-size:12.5px}' +
    '.cn-add{display:block;margin:10px 10px 0;width:calc(100% - 20px);padding:8px;border-style:dashed;color:var(--dbc-fg-56637f);font-weight:600}' +
    '.cn-back{display:flex;align-items:center;gap:8px;padding:10px 14px 4px}' +
    '.cn-back button{display:inline-flex;align-items:center;gap:4px;padding:3px 9px 3px 5px;font-size:12.5px}.cn-back button svg{width:14px;height:14px;margin:0}' +
    '.cn-for{padding:2px 14px 8px;font-size:13px;color:var(--dbc-fg-56637f)}.cn-for b{color:var(--dbc-fg-10224e)}' +
    '.cn-tools{position:sticky;top:0;z-index:1;padding:8px 10px;background:var(--dbc-bg-fff);border-bottom:1px solid var(--dbc-bd-edf1f8)}' +
    '.cn-q{display:flex;align-items:center;gap:6px;padding:0 10px;border:1px solid var(--dbc-bd-c6d0e4);border-radius:6px;background:var(--dbc-bg-fff)}' +
    '.cn-q:focus-within{border-color:var(--dbc-bd-1e6bff);box-shadow:0 0 0 1px var(--dbc-bd-1e6bff)}' +
    '.cn-q svg{flex:none;width:14px;height:14px;color:var(--dbc-fg-56637f)}' +
    '.cn-q input{flex:1;min-width:0;padding:7px 0;border:none;outline:none;background:transparent;color:var(--dbc-fg-10224e);font:inherit;font-size:13px}' +
    '.cn-f{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:8px}' +
    '.cn-chip{padding:3px 10px;border:1px solid var(--dbc-bd-dde3f0);border-radius:12px;background:var(--dbc-bg-fff);color:var(--dbc-fg-56637f);font-size:12px;font-weight:600}' +
    '.cn-chip.on{border-color:var(--dbc-bd-b9cdf5);background:var(--dbc-bg-e9f1ff);color:var(--dbc-fg-1e4fb8)}' +
    '.cn-chip .nb{margin-left:5px}' +
    '.cn-f select{margin-left:auto;max-width:190px;padding:3px 6px;border:1px solid var(--dbc-bd-dde3f0);border-radius:6px;background:var(--dbc-bg-fff);color:var(--dbc-fg-10224e);font:inherit;font-size:12px}' +
    '.cn-row{display:flex;align-items:flex-start;gap:10px;margin:5px 10px;padding:8px 10px;border:1px solid var(--dbc-bd-e3e8f2);border-radius:7px;background:var(--dbc-bg-fff);cursor:pointer;transition:border-color .15s,background .15s}' +
    '.cn-row:hover,.cn-row:focus{outline:none;border-color:var(--dbc-bd-1e6bff);background:var(--dbc-bg-f7faff)}' +
    '.cn-row.cur{box-shadow:0 0 0 2px var(--dbc-bd-1e6bff) inset}' +
    '.cn-row.off{opacity:.62}' +
    '.cn-row .cn-ic{width:24px;height:24px;font-size:11.5px;border-radius:6px}' +
    '.cn-r1{display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-weight:600;font-size:13px;overflow-wrap:anywhere}' +
    '.cn-r2{margin-top:1px;font-size:12px;color:var(--dbc-fg-56637f);overflow-wrap:anywhere}' +
    '.cn-r2 code{font-size:11px}' +
    '.cn-t{padding:0 6px;border-radius:8px;font-size:10.5px;font-weight:700;letter-spacing:.2px;line-height:16px;text-transform:uppercase}' +
    '.cn-t.ref{background:var(--dbc-bg-f1eafe);color:var(--dbc-fg-6d28d9)}.cn-t.conn{background:var(--dbc-bg-eef2f9);color:var(--dbc-fg-3d4a66)}' +
    '.cn-t.bad{background:var(--dbc-bg-fdf3f2);color:var(--dbc-fg-c42b1c)}.cn-t.cur{background:var(--dbc-bg-e4f4e8);color:var(--dbc-fg-1c6b32)}' +
    '.cn-empty{padding:12px 14px;font-size:13px;color:var(--dbc-fg-56637f)}' +
    '.cn-more{margin:8px 14px 0;font-size:12px;color:var(--dbc-fg-8a95ad)}' +
    '.cn-more summary{cursor:pointer}.cn-more li{margin:2px 0}';

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  }

  function connectorName(api, hint) {
    if (hint) return hint;
    if (KNOWN[api]) return KNOWN[api];
    const bare = api.replace(/^shared_/, '');
    return bare.charAt(0).toUpperCase() + bare.slice(1);
  }

  function hash(s) {
    let h = 0;
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
    return Math.abs(h);
  }

  // The connector's own icon where the flow or the list gives one, else its letter.
  function icon(api, uri, name) {
    if (/^https:\/\//i.test(uri || '')) return '<span class="cn-ic"><img src="' + esc(uri) + '" alt="" referrerpolicy="no-referrer"></span>';
    const i = hash(api) % ICON_BG.length;
    return '<span class="cn-ic" style="background:' + ICON_BG[i] + ';color:' + ICON_FG[i] + '">' + esc((name || api.replace(/^shared_/, '') || '?').charAt(0).toUpperCase()) + '</span>';
  }

  const keyApi = (e, k) => apiOf((e && (e.id || (e.api && e.api.id))) || (e && e.apiName ? 'shared_' + e.apiName : String(k).replace(/_\d+$/, '')));

  function normConn(c) {
    const p = c.properties || {};
    const st = (Array.isArray(p.statuses) && p.statuses[0]) || {};
    const by = p.createdBy || {};
    const api = apiOf(p.apiId || c.id);
    return {
      kind: 'conn',
      id: 'c:' + String(c.name).toLowerCase(),
      name: c.name,
      api: api,
      title: p.displayName || c.name,
      icon: p.iconUri || '',
      ok: !st.status || /^connected$/i.test(st.status),
      status: st.status || '',
      error: (st.error && (st.error.message || st.error.code)) || '',
      owner: by.displayName || by.userPrincipalName || by.email || ''
    };
  }

  function normRef(r) {
    return {
      kind: 'ref',
      id: 'r:' + String(r.connectionreferencelogicalname).toLowerCase(),
      logical: r.connectionreferencelogicalname,
      api: apiOf(r.connectorid),
      title: r.connectionreferencedisplayname || r.connectionreferencelogicalname,
      connection: r.connectionid || '',
      owner: r['_ownerid_value@OData.Community.Display.V1.FormattedValue'] || '',
      ok: !!r.connectionid
    };
  }

  // Each action's host.connectionName (and the older $connections form) - how many use the key.
  function usesOf(definition) {
    const n = Object.create(null);
    const walk = (x) => {
      if (!x || typeof x !== 'object') return;
      if (Array.isArray(x)) return x.forEach(walk);
      if (x.host && typeof x.host === 'object') {
        const k = x.host.connectionName || (x.host.connection && String(x.host.connection.name || '').replace(/^.*\['([^']+)'\].*$/, '$1'));
        if (k) n[k] = (n[k] || 0) + 1;
      }
      for (const k of Object.keys(x)) if (k !== 'host') walk(x[k]);
    };
    walk(definition && definition.triggers);
    walk(definition && definition.actions);
    return n;
  }

  /* ctx: { tab, doc, where, ask, viaDynamics, getText, setText } - getText
   * the editor's JSON, setText(text, note) puts a changed one in. */
  function attach(ctx) {
    const doc = ctx.doc;
    const box = doc.getElementById('cn-list');
    let lists = null; // { refs, conns, notes, loading, error }
    let view = { mode: 'flow' }; // or { mode: 'pick', key } / { mode: 'add' }
    let shownSig = ''; // the list on screen: its mode and key
    let cardsTop = 0; // where the cards were scrolled, for the way back
    let filter = { q: '', type: 'all', api: '' };
    const changed = new Set();

    function parsed() {
      try {
        const p = JSON.parse(ctx.getText());
        return p && typeof p === 'object' && p.connectionReferences && typeof p.connectionReferences === 'object' ? p : null;
      } catch (e) {
        return null;
      }
    }

    async function load() {
      lists = { refs: [], conns: [], notes: [], loading: true };
      render();
      const notes = [];
      let got = null;
      try {
        // The flow's connectors and the one being picked for: the Flow API lists connections per connector.
        const p = parsed();
        const apis = new Set(filter.api ? [filter.api] : []);
        if (p) for (const k of Object.keys(p.connectionReferences)) apis.add(keyApi(p.connectionReferences[k], k));
        got = await ctx.ask('connections', ctx.where, { body: { apis: Array.from(apis) } });
      } catch (e) {
        notes.push({ bad: true, text: 'Power Automate did not answer: ' + e.message });
      }
      const conns = new Map();
      const refs = new Map();
      if (got) {
        (got.conns || []).forEach((c) => {
          if (c && c.name) conns.set(String(c.name).toLowerCase(), normConn(c));
        });
        (got.refs || []).forEach((r) => {
          if (r && r.connectionreferencelogicalname) refs.set(String(r.connectionreferencelogicalname).toLowerCase(), normRef(r));
        });
        // A read this page does not offer (404) is only noted; a refusal is said.
        (got.tried || []).forEach((t) =>
          notes.push(t.ok ? { text: t.from + ': ' + t.n + ' read' } : t.status === 404 ? { text: t.from + ': not offered here' } : { bad: true, text: t.from + ': ' + t.error })
        );
      }
      // The references live in Dataverse: when this page has not been there, a tab of the environment reads them.
      if (!got || !got.refsRead) {
        const v = await ctx.viaDynamics(ctx.where, 'refs');
        if (v.result && Array.isArray(v.result.refs)) {
          v.result.refs.forEach((r) => refs.set(String(r.connectionreferencelogicalname).toLowerCase(), normRef(r)));
          notes.push({ text: 'Dataverse (' + v.host + '): ' + v.result.refs.length + ' references' });
        } else {
          notes.push({
            bad: true,
            text:
              v.error === 'no-host'
                ? 'Connection references: open this environment in Dynamics 365 once, so DynaBoost knows its address - then Refresh.'
                : v.error === 'signin'
                  ? 'Connection references: sign in to ' + v.host + ', then Refresh.'
                  : 'Connection references could not be read' + (v.error ? ': ' + v.error : '') + '.'
          });
        }
      }
      lists = { refs: Array.from(refs.values()), conns: Array.from(conns.values()), notes: notes, loading: false };
      render();
    }

    const connByName = (name) => lists && lists.conns.find((c) => c.name && String(c.name).toLowerCase() === String(name || '').toLowerCase());
    const refByLogical = (l) => lists && lists.refs.find((r) => String(r.logical).toLowerCase() === String(l || '').toLowerCase());

    // What a key runs with now, in words.
    function nowHtml(e) {
      if (!lists || lists.loading) return '<div class="cn-now">' + LINK + '<span><code>' + esc(e.connectionName || '-') + '</code></span></div>';
      if (e.connectionReferenceLogicalName) {
        const r = refByLogical(e.connectionReferenceLogicalName);
        const c = r && connByName(r.connection);
        return (
          '<div class="cn-now' + (r ? '' : ' bad') + '">' + REF + '<span>' +
          (r ? '<b>' + esc(r.title) + '</b>' : '<b>Connection reference not found</b>') +
          '<span class="cn-sub">Connection reference · <code>' + esc(e.connectionReferenceLogicalName) + '</code></span>' +
          (c ? '<span class="cn-sub">runs as ' + esc(c.title) + (c.ok ? '' : ' - ' + esc(c.status || 'error')) + '</span>' : r && r.owner ? '<span class="cn-sub">owner ' + esc(r.owner) + '</span>' : '') +
          '</span></div>'
        );
      }
      const c = connByName(e.connectionName);
      return (
        '<div class="cn-now' + (c && c.ok ? '' : ' bad') + '">' + LINK + '<span>' +
        (c ? '<b>' + esc(c.title) + '</b>' : '<b>A connection you cannot see</b>') +
        '<span class="cn-sub">Connection · <code>' + esc(e.connectionName || '-') + '</code></span>' +
        (c && !c.ok ? '<span class="cn-sub">' + esc(c.status || 'Error') + (c.error ? ': ' + esc(c.error) : '') + '</span>' : '') +
        (c && c.owner ? '<span class="cn-sub">created by ' + esc(c.owner) + '</span>' : '') +
        '</span></div>'
      );
    }

    function flowView(p) {
      const refs = p.connectionReferences;
      const uses = usesOf(p.definition);
      const keys = Object.keys(refs);
      const head =
        '<div class="cn-h">In this flow<span class="cn-sp"></span><button type="button" data-cn="refresh"' + (lists && lists.loading ? ' disabled' : '') + '>' + (lists && lists.loading ? 'Reading…' : 'Refresh lists') + '</button></div>';
      const cards = keys
        .map((k) => {
          const e = refs[k] || {};
          const api = apiOf(e.id || (e.api && e.api.id) || (e.apiName ? 'shared_' + e.apiName : k.replace(/_\d+$/, '')));
          const name = connectorName(api, e.displayName);
          const n = uses[k] || 0;
          return (
            '<div class="cn-card' + (changed.has(k) ? ' changed' : '') + '">' +
            '<div class="cn-top">' + icon(api, e.iconUri, name) + '<div class="cn-tt"><div class="cn-name">' + esc(name) + '</div><div class="cn-key">' + esc(k) + '</div></div>' +
            '<span class="cn-uses">' + (n ? n + ' step' + (n > 1 ? 's' : '') : 'not used') + '</span></div>' +
            nowHtml(e) +
            '<div class="cn-act"><button type="button" class="primary" data-cn="pick" data-key="' + esc(k) + '">Change</button></div>' +
            '</div>'
          );
        })
        .join('');
      return (
        head +
        (lists && lists.notes.some((x) => x.bad) ? '<div class="cn-note bad">' + esc(lists.notes.filter((x) => x.bad).map((x) => x.text).join(' · ')) + '</div>' : '') +
        (keys.length ? cards : '<div class="cn-empty">This flow uses no connector yet.</div>') +
        '<button type="button" class="cn-add" data-cn="add">+ Add a connector</button>' +
        notesHtml()
      );
    }

    function notesHtml() {
      if (!lists || lists.loading || !lists.notes.length) return '';
      return '<details class="cn-more"><summary>Where the lists come from</summary><ul>' + lists.notes.map((x) => '<li>' + esc(x.text) + '</li>').join('') + '</ul></details>';
    }

    // The lists, for the key being changed (its connector) or for a new one (any).
    function candidates() {
      if (!lists) return [];
      const all = lists.refs.concat(lists.conns);
      return all.filter((x) => {
        if (filter.type !== 'all' && x.kind !== filter.type) return false;
        if (filter.api && x.api !== filter.api) return false;
        if (!filter.q) return true;
        const c = x.kind === 'ref' ? connByName(x.connection) : null;
        const hay = [x.title, x.owner, x.logical, x.name, x.connection, connectorName(x.api), x.api, c && c.title].join(' ').toLowerCase();
        return filter.q
          .toLowerCase()
          .split(/\s+/)
          .every((w) => !w || hay.indexOf(w) >= 0);
      });
    }

    function rowHtml(x, cur) {
      const c = x.kind === 'ref' ? connByName(x.connection) : null;
      const bad = x.kind === 'conn' ? !x.ok : !x.connection || (c && !c.ok);
      const name = connectorName(x.api);
      const line2 =
        x.kind === 'ref'
          ? (c ? 'runs as ' + esc(c.title) : x.connection ? 'connection ' + '<code>' + esc(x.connection) + '</code>' : 'no connection set') + (x.owner ? ' · owner ' + esc(x.owner) : '') + '<br><code>' + esc(x.logical) + '</code>'
          : (x.owner ? 'created by ' + esc(x.owner) + ' · ' : '') + '<code>' + esc(x.name) + '</code>' + (bad && x.error ? '<br>' + esc(x.error) : '');
      return (
        '<div class="cn-row' + (cur ? ' cur' : '') + (bad ? ' off' : '') + '" tabindex="0" role="button" data-cn="set" data-id="' + esc(x.id) + '" title="' + (x.kind === 'ref' ? 'Use this connection reference' : 'Use this connection') + '">' +
        icon(x.api, x.icon || (c && c.icon), name) +
        '<div class="cn-tt"><div class="cn-r1">' + esc(x.title) +
        '<span class="cn-t ' + (x.kind === 'ref' ? 'ref">Reference' : 'conn">Connection') + '</span>' +
        (cur ? '<span class="cn-t cur">In use</span>' : '') +
        (bad ? '<span class="cn-t bad">' + (x.kind === 'ref' && !x.connection ? 'Not connected' : 'Error') + '</span>' : '') +
        '</div><div class="cn-r2">' + (view.mode === 'add' || !filter.api ? esc(name) + ' · ' : '') + line2 + '</div></div></div>'
      );
    }

    function pickView(p) {
      const adding = view.mode === 'add';
      const e = adding ? null : p.connectionReferences[view.key] || {};
      const api = adding ? '' : apiOf(e.id || (e.api && e.api.id) || (e.apiName ? 'shared_' + e.apiName : view.key.replace(/_\d+$/, '')));
      const cur = e ? (e.connectionReferenceLogicalName ? 'r:' + String(e.connectionReferenceLogicalName).toLowerCase() : 'c:' + String(e.connectionName || '').toLowerCase()) : '';
      const list = candidates().sort((a, b) => (b.id === cur) - (a.id === cur) || (a.kind === 'ref' ? 0 : 1) - (b.kind === 'ref' ? 0 : 1) || String(a.title).localeCompare(String(b.title)));
      const base = lists ? lists.refs.concat(lists.conns).filter((x) => !filter.api || x.api === filter.api) : [];
      const count = (t) => base.filter((x) => t === 'all' || x.kind === t).length;
      const chip = (t, label) => '<button type="button" class="cn-chip' + (filter.type === t ? ' on' : '') + '" data-cn="type" data-type="' + t + '">' + label + '<span class="nb">' + count(t) + '</span></button>';
      const apis = lists ? Array.from(new Set(lists.refs.concat(lists.conns).map((x) => x.api))).sort((a, b) => connectorName(a).localeCompare(connectorName(b))) : [];
      if (api && apis.indexOf(api) < 0) apis.unshift(api);
      return (
        '<div class="cn-back"><button type="button" data-cn="back">' + BACK + 'Back</button></div>' +
        '<div class="cn-for">' + (adding ? 'Add a connector to the flow - choose a connection reference or a connection of any connector.' : 'Choose what <b>' + esc(connectorName(api, e.displayName)) + '</b> <code>' + esc(view.key) + '</code> runs with.') + '</div>' +
        '<div class="cn-tools"><label class="cn-q">' + SEARCH + '<input id="cn-q" type="search" placeholder="Search name, account, owner, schema name" value="' + esc(filter.q) + '" autocomplete="off"></label>' +
        '<div class="cn-f">' + chip('all', 'All') + chip('ref', 'References') + chip('conn', 'Connections') +
        '<select id="cn-api" title="Connector"><option value="">All connectors</option>' +
        apis.map((a) => '<option value="' + esc(a) + '"' + (a === filter.api ? ' selected' : '') + '>' + esc(connectorName(a)) + '</option>').join('') +
        '</select></div></div>' +
        (lists && lists.loading
          ? '<div class="cn-empty">' + (DynaBoost.status ? DynaBoost.status.html('busy') : '') + ' Reading the environment…</div>'
          : list.length
            ? list.map((x) => rowHtml(x, x.id === cur)).join('')
            : '<div class="cn-empty">Nothing here' + (filter.q ? ' for “' + esc(filter.q) + '”' : '') + '.' + (filter.api ? ' Try All connectors.' : '') + '</div>') +
        notesHtml()
      );
    }

    function render() {
      if (!doc.body.classList.contains('pane-conns')) return;
      const p = parsed();
      if (!p) {
        box.innerHTML = '<div class="cn-empty">The JSON has a mistake - fix it first; Connections reads the flow from it.</div>';
        return;
      }
      const keepFocus = doc.activeElement && doc.activeElement.id === 'cn-q' ? doc.activeElement.selectionStart : null;
      const top = box.scrollTop;
      box.innerHTML = view.mode === 'flow' ? flowView(p) : pickView(p);
      // Another list (Change on a card, Add a connector, back to the cards): the cards' scroll is kept for the way back, a list starts at its top.
      const sig = view.mode + '|' + (view.key || '');
      if (sig !== shownSig) {
        if (shownSig.startsWith('flow|')) cardsTop = top;
        box.scrollTop = view.mode === 'flow' ? cardsTop : 0;
        shownSig = sig;
      }
      if (keepFocus !== null || (view.mode !== 'flow' && view.fresh)) {
        const q = doc.getElementById('cn-q');
        if (q) {
          q.focus();
          const at = keepFocus === null ? q.value.length : keepFocus;
          q.setSelectionRange(at, at);
        }
        view.fresh = false;
      }
    }

    function newKey(refs, api) {
      if (!refs[api]) return api;
      for (let i = 1; ; i++) if (!refs[api + '_' + i]) return api + '_' + i;
    }

    // A click on a row: written into the JSON, as typing it would.
    function choose(id) {
      const p = parsed();
      const x = lists && lists.refs.concat(lists.conns).find((y) => y.id === id);
      if (!p || !x) return;
      if (x.kind === 'ref' && !x.connection) {
        ctx.setText(null, 'This connection reference has no connection yet - set one in its solution first.', 'bad');
        return;
      }
      const refs = p.connectionReferences;
      const key = view.mode === 'add' ? newKey(refs, x.api) : view.key;
      const was = refs[key] || {};
      const name = connectorName(x.api, view.mode === 'add' ? '' : was.displayName);
      const e = Object.assign({}, was);
      e.connectionName = x.kind === 'ref' ? x.connection : x.name;
      if (x.kind === 'ref') e.connectionReferenceLogicalName = x.logical;
      else delete e.connectionReferenceLogicalName;
      if (!e.source) e.source = 'Embedded';
      if (!e.id) e.id = PRE + x.api;
      if (!e.displayName) e.displayName = name;
      if (!e.apiName) e.apiName = x.api.replace(/^shared_/, '');
      const c = x.kind === 'conn' ? x : connByName(x.connection);
      if (!e.iconUri && c && c.icon) e.iconUri = c.icon;
      refs[key] = e;
      changed.add(key);
      ctx.setText(
        JSON.stringify(p, null, 2),
        (view.mode === 'add' ? 'Added ' + key + ' - actions use it by "connectionName": "' + key + '"' : name + ' \u2192 ' + x.title + (x.kind === 'ref' ? ' (reference)' : '')) + '. Save to flow to keep it.',
        'good'
      );
      view = { mode: 'flow' };
      render();
    }

    box.addEventListener('click', (ev) => {
      const t = ev.target.closest('[data-cn]');
      if (!t) return;
      const what = t.getAttribute('data-cn');
      if (what === 'refresh') return load();
      if (what === 'back') {
        view = { mode: 'flow' };
        return render();
      }
      if (what === 'pick' || what === 'add') {
        const p = parsed();
        let api = '';
        if (what === 'pick' && p) {
          const e = p.connectionReferences[t.getAttribute('data-key')] || {};
          api = apiOf(e.id || (e.api && e.api.id) || (e.apiName ? 'shared_' + e.apiName : t.getAttribute('data-key').replace(/_\d+$/, '')));
        }
        view = what === 'pick' ? { mode: 'pick', key: t.getAttribute('data-key'), fresh: true } : { mode: 'add', fresh: true };
        filter = { q: '', type: 'all', api: api };
        if (!lists) load();
        return render();
      }
      if (what === 'type') {
        filter.type = t.getAttribute('data-type');
        return render();
      }
      if (what === 'set') return choose(t.getAttribute('data-id'));
    });
    box.addEventListener('keydown', (ev) => {
      const t = ev.target.closest && ev.target.closest('[data-cn="set"]');
      if (t && (ev.key === 'Enter' || ev.key === ' ')) {
        ev.preventDefault();
        choose(t.getAttribute('data-id'));
      }
      if (ev.key === 'Escape' && view.mode !== 'flow') {
        ev.preventDefault();
        view = { mode: 'flow' };
        render();
      }
    });
    box.addEventListener('input', (ev) => {
      if (ev.target.id === 'cn-q') {
        filter.q = ev.target.value;
        render();
      }
    });
    box.addEventListener('change', (ev) => {
      if (ev.target.id === 'cn-api') {
        filter.api = ev.target.value;
        render();
      }
    });

    return {
      // The pane opened: the lists are read the first time.
      show() {
        if (!lists) load();
        render();
      },
      // The JSON changed under it (typing, a version loaded, a save).
      refresh() {
        render();
      },
      // How many connectors were changed or added since the last save - for Time saved, as the save is done.
      changes() {
        return changed.size;
      },
      saved() {
        changed.clear();
        render();
      }
    };
  }

  window.DynaBoostFlowConns = { css: CSS, attach: attach, apiOf: apiOf, usesOf: usesOf };
})();
