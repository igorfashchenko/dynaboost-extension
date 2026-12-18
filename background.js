/* The manifest injects the content scripts into new pages. Tabs that were
 * already open when the extension was installed or updated get them from
 * here, from the same list in the manifest: at once, and again on a toolbar
 * click if that did not reach them. */
const SCRIPT = chrome.runtime.getManifest().content_scripts[0];
const FILES = SCRIPT.js;
const CSS = SCRIPT.css || [];
// SharePoint gets only the panel (the id of a list or library) - its own, lighter list.
const SP_SCRIPT = chrome.runtime.getManifest().content_scripts.find((c) => c.matches.includes('https://*.sharepoint.com/*'));
const isSharePoint = (url) => {
  try {
    return new URL(url).hostname.toLowerCase().endsWith('.sharepoint.com');
  } catch (e) {
    return false;
  }
};

// The same sites as the manifest's matches, minus its exclude_matches.
const NOT_DEVOPS = ['code.visualstudio.com', 'marketplace.visualstudio.com', 'app.vssps.visualstudio.com'];

function isSupported(url) {
  let host = '';
  try {
    host = new URL(url).hostname.toLowerCase();
  } catch (e) {
    return false;
  }
  return (
    host === 'make.powerapps.com' ||
    host === 'make.powerautomate.com' ||
    host.endsWith('.dynamics.com') ||
    host === 'dev.azure.com' ||
    (host.endsWith('.visualstudio.com') && !NOT_DEVOPS.includes(host)) ||
    host.endsWith('.sharepoint.com')
  );
}

async function inject(tabId, url) {
  const sp = isSharePoint(url) && SP_SCRIPT;
  // A page that already has this DynaBoost keeps it - a second copy would run
  // every feature twice (a page loading while DynaBoost is installed gets one
  // from the manifest too).
  const [probe] = await chrome.scripting.executeScript({
    target: { tabId: tabId },
    func: () => !!(window.DynaBoost && window.DynaBoost.register && !window.DynaBoost.retired)
  });
  if (probe && probe.result) return;
  await chrome.scripting.insertCSS({ target: { tabId: tabId }, files: sp ? SP_SCRIPT.css : CSS });
  await chrome.scripting.executeScript({ target: { tabId: tabId }, files: sp ? SP_SCRIPT.js : FILES });
}

async function openPanel(tab) {
  if (!tab.id || !isSupported(tab.url)) return;
  try {
    await chrome.tabs.sendMessage(tab.id, { type: 'DB_TOGGLE_PANEL' });
  } catch (e) {
    // Not injected yet (the tab was open before an install or update):
    // inject and retry once.
    try {
      await inject(tab.id, tab.url);
      await chrome.tabs.sendMessage(tab.id, { type: 'DB_TOGGLE_PANEL' });
    } catch (e2) {
      // The tab closed, scripts cannot run on this page, or the page holds a
      // copy put in while DynaBoost was being reloaded - only a reload helps.
      askReload(tab.id).catch(() => {});
    }
  }
}

function askReload(tabId) {
  return chrome.scripting.executeScript({
    target: { tabId: tabId },
    func: () => {
      let layer = document.getElementById('dynaboost-toast');
      if (!layer) {
        layer = document.createElement('div');
        layer.id = 'dynaboost-toast';
        document.body.appendChild(layer);
      }
      layer.classList.toggle('db-dark', matchMedia('(prefers-color-scheme: dark)').matches);
      const card = document.createElement('div');
      card.className = 'db-toast db-toast-error';
      card.innerHTML =
        '<div class="db-toast-row"><span class="db-toast-mark">!</span><div class="db-toast-text">' +
        '<div class="db-toast-title">Reload this page to use DynaBoost</div>' +
        '<div class="db-toast-sub">DynaBoost was updated while the page was open.</div></div></div>';
      layer.appendChild(card);
      setTimeout(() => card.remove(), 6000);
    }
  });
}

chrome.action.onClicked.addListener(openPanel);

// After an update the copy running in an open tab is cut off and steps aside
// (core.js); the new one goes in straight away, so the tab keeps its tools.
chrome.runtime.onInstalled.addListener(async (details) => {
  // Not on a browser update: the tabs then still have their copy.
  if (details.reason !== 'install' && details.reason !== 'update') return;
  // A new version lights the dot on the heart in the panel (core.js), until
  // Say thanks is opened.
  if (details.reason === 'update') {
    const key = 'dynaboost.use';
    const use = (await chrome.storage.local.get(key))[key] || { since: Date.now(), n: 0 };
    await chrome.storage.local.set({ [key]: Object.assign({}, use, { seen: false, news: chrome.runtime.getManifest().version }) });
    // And a dot on the (i), until What's new is opened from it; and the
    // panel's tour of what is new, at its next opening (core.js).
    await chrome.storage.local.set({ [WHATS_NEW]: chrome.runtime.getManifest().version, 'dynaboost.tour': chrome.runtime.getManifest().version });
  }
  const tabs = await chrome.tabs.query({});
  for (const tab of tabs) {
    if (!tab.id || tab.discarded || !isSupported(tab.url)) continue;
    inject(tab.id, tab.url).catch(() => {
      // Closed meanwhile, or a page scripts cannot run on.
    });
  }
});

// ---------- backups kept in this browser ----------

/* Edit flow, Edit journey and Copy view columns keep the version a save
 * replaces, in chrome.storage.local: the 5 newest of each, none older than 14 days (the
 * editors trim them when they save). Trimmed here too when the browser starts
 * or DynaBoost is installed or updated, so old ones go even if the editor is
 * never opened again. A flow backup older than this rule kept the flow twice
 * (as text and as objects): only the text stays. */
const BACKUPS = ['dynaboost.flowBackups', 'dynaboost.journeyBackups', 'dynaboost.viewBackups'];
const BACKUPS_KEPT = 5;
const BACKUP_DAYS = 14;

async function trimBackups() {
  const data = await chrome.storage.local.get(BACKUPS);
  const cut = Date.now() - BACKUP_DAYS * 86400000;
  const out = {};
  for (const key of BACKUPS) {
    const list = data[key];
    if (!Array.isArray(list)) continue;
    const kept = list
      .filter((b) => b && Date.parse(b.savedAt) > cut)
      .slice(0, BACKUPS_KEPT)
      .map((b) => {
        if (typeof b.text !== 'string' || !('definition' in b || 'connectionReferences' in b)) return b;
        const c = Object.assign({}, b);
        delete c.definition;
        delete c.connectionReferences;
        return c;
      });
    if (JSON.stringify(kept) !== JSON.stringify(list)) out[key] = kept;
  }
  if (Object.keys(out).length) await chrome.storage.local.set(out);
}

chrome.runtime.onStartup.addListener(() => trimBackups().catch(() => {}));
chrome.runtime.onInstalled.addListener(() => trimBackups().catch(() => {}));

// ---------- another environment, for the compare tools ----------

/* Compare (env-compare.js) reads the other
 * environment in a tab of its own - opened in the background for the moment
 * and closed again (tabFor) - with the user's own
 * sign-in. Nothing is read across sites. The list of environments comes from
 * the maker portal - what its own answer held (names and addresses), read in
 * a make.powerapps.com tab the same way.
 * The page asks first (DynaBoost's own dialog) unless the user turned that
 * off; this only does what it was asked. */
const ENV_LIST_KEY = 'dynaboost.environments';
const MAKER = 'make.powerapps.com';

const hostOf = (url) => {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch (e) {
    return '';
  }
};
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

async function tabOnHost(host) {
  const tabs = await chrome.tabs.query({ url: 'https://' + host + '/*' });
  return tabs.find((t) => !t.discarded && t.status === 'complete') || tabs.find((t) => !t.discarded) || null;
}

// Loaded on the host itself: 'ok'. Held elsewhere - the sign-in page, whose
// address DynaBoost may not even see - for longer than a signed-in browser
// takes to pass it: 'signin'.
async function settle(tabId, host, ms) {
  const end = Date.now() + ms;
  let away = 0;
  while (Date.now() < end) {
    let tab;
    try {
      tab = await chrome.tabs.get(tabId);
    } catch (e) {
      return 'closed';
    }
    const h = hostOf(tab.url || tab.pendingUrl);
    if (tab.status === 'complete' && h === host) return 'ok';
    if (tab.status === 'complete' && h !== host) {
      if (!away) away = Date.now();
      if (Date.now() - away > 9000) return 'signin';
    } else away = 0;
    await pause(300);
  }
  return 'timeout';
}

async function runIn(tabId, func, args) {
  await inject(tabId);
  const [r] = await chrome.scripting.executeScript({ target: { tabId: tabId }, func: func, args: args || [] });
  return r ? r.result : null;
}

const readHere = (req) =>
  window.DynaBoost && window.DynaBoost.envCompare ? window.DynaBoost.envCompare.read(req) : { error: 'DynaBoost is not ready in that tab.' };

/* One read in the other environment: { result } or { error: 'signin' |
 * 'unreachable' | message }. A tab opened here is closed again, whatever the
 * outcome. */
function readEnvironment(host, req, opener) {
  return runInEnvironment(host, readHere, [req], opener);
}

/* My shortcuts: the solutions a model-driven app is in, read in a tab of its
 * environment - with the environment's id and the app's (its unique name
 * is enough to find it). */
async function appSolutionsHere(app) {
  const get = async (path) => {
    const res = await fetch('/api/data/v9.2/' + path, { credentials: 'same-origin', headers: { Accept: 'application/json', 'OData-Version': '4.0' } });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return res.json();
  };
  try {
    const guid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    let id = String(app || '').toLowerCase();
    let name = '';
    if (!guid.test(id)) {
      const r = await get("appmodules?$select=appmoduleid,name&$filter=uniquename eq '" + id.replace(/'/g, "''") + "'");
      const a = (r.value || [])[0];
      if (!a) return { error: 'The app was not found in this environment.' };
      id = String(a.appmoduleid).toLowerCase();
      name = a.name || '';
    }
    const org = await get("RetrieveCurrentOrganization(AccessType=@p)?@p=Microsoft.Dynamics.CRM.EndpointAccessType'Default'");
    const comps = await get(
      'solutioncomponents?$select=componenttype&$filter=objectid eq ' + id + ' and componenttype eq 80' +
        '&$expand=solutionid($select=solutionid,friendlyname,uniquename,ismanaged,isvisible,version)'
    );
    return {
      env: (org && org.Detail && org.Detail.EnvironmentId) || '',
      app: id,
      name: name,
      solutions: (comps.value || []).map((c) => c.solutionid).filter(Boolean)
    };
  } catch (e) {
    return { error: e.message };
  }
}

/* Not signed in to an environment, its Web API answers 401 with no page at
 * all: the browser shows its own error page, and nothing can be run in it.
 * PAGE_DOWN stands for that answer - the tab then goes through the sign-in. */
const PAGE_DOWN = { error: 'HTTP 401 (the page did not load)' };
/* A call into a page that goes away under it (the app, sent on to another
 * address while it loads) never answers: after a while it is given up, said
 * and not waited for. */
const RUN_MS = 90000;
const runInPage = (tabId, func, args) => {
  // A long read is not cut by this script being put to sleep under it.
  const beat = setInterval(awake, 15000);
  return Promise.race([
    runIn(tabId, func, args).catch((e) => (/error page/i.test(e.message) ? PAGE_DOWN : Promise.reject(e))),
    pause(RUN_MS).then(() => ({ error: 'No answer from the environment in ' + RUN_MS / 1000 + ' s - try again.' }))
  ]).finally(() => clearInterval(beat));
};

/* A tab of our own through the sign-in, as opening the app would - then back
 * on the Web API's own address: a page that goes nowhere while a call runs
 * in it (the app's page is sent on while it loads, and takes the call with
 * it). 'ok', 'signin' or what settle() says. */
async function throughSignIn(tabId, host) {
  await chrome.tabs.update(tabId, { url: 'https://' + host + '/main.aspx' });
  const state = await settle(tabId, host, 30000);
  if (state !== 'ok') return state;
  await chrome.tabs.update(tabId, { url: 'https://' + host + API_PAGE });
  await pause(400);
  return settle(tabId, host, 20000);
}

async function runInEnvironment(host, func, args, opener) {
  const key = host + (opener && opener.incognito ? ' incognito' : '');
  let held = 0;
  try {
    const got = await tabFor(host, opener, key, true);
    if (got.error) return { error: got.error };
    const tab = got.tab;
    held = got.held;
    const ours = !!held;
    let result = await runInPage(tab.id, func, args);
    // The Web API answered 401: the environment wants a sign-in - in a tab of
    // our own, go through it once, as opening the app would.
    if (result && /^HTTP 401\b/.test(result.error || '') && ours) {
      const state = await throughSignIn(tab.id, host);
      if (state !== 'ok') return { error: state === 'signin' ? 'signin' : 'unreachable' };
      result = await runInPage(tab.id, func, args);
    }
    if (result && /^HTTP 40[13]\b/.test(result.error || '')) return { error: 'signin', detail: result.error };
    return result && result.error ? { error: result.error } : { result: result };
  } catch (e) {
    return { error: e.message };
  } finally {
    if (held) releaseApiTab(key, held);
  }
}

const listHere = (wait) =>
  window.DynaBoost && window.DynaBoost.envCompare ? window.DynaBoost.envCompare.environments(wait) : null;

/* The list of environments, read in a make.powerapps.com tab: the user's own
 * if one is open (unless `fresh`), else one opened in the background and
 * closed again. A tab opened before this DynaBoost has not seen the portal's
 * answer - { error: 'empty', open: true } then, and the page may ask for a
 * fresh one. The page can stop it (DB_ENV_CANCEL with the same job): its
 * background tab closes at once. */
const envJobs = new Map(); // sender tab id + ':' + job -> { tabId, cancelled }

async function refreshEnvironments(opener, job, fresh) {
  const key = opener.id + ':' + job;
  const state = { tabId: null, cancelled: false };
  envJobs.set(key, state);
  let tab = fresh ? null : await tabOnHost(MAKER);
  const ours = !tab;
  try {
    if (ours) {
      tab = await chrome.tabs.create({ url: 'https://' + MAKER + '/', active: false, windowId: opener.windowId, index: opener.index + 1 });
      state.tabId = tab.id;
      if (state.cancelled) return { error: 'cancelled' };
      const loaded = await settle(tab.id, MAKER, 30000);
      if (state.cancelled) return { error: 'cancelled' };
      if (loaded === 'signin') return { error: 'signin' };
      if (loaded !== 'ok') return { error: 'unreachable' };
    }
    // The portal reads its list a few seconds after it loads; an open tab has it already.
    const list = await runIn(tab.id, listHere, [ours ? 20000 : 3000]);
    if (state.cancelled) return { error: 'cancelled' };
    if (!list || !list.length) return { error: 'empty', open: !ours };
    const stored = { at: Date.now(), list: list };
    await chrome.storage.local.set({ [ENV_LIST_KEY]: stored });
    return { result: stored };
  } catch (e) {
    return { error: state.cancelled ? 'cancelled' : e.message };
  } finally {
    envJobs.delete(key);
    if (ours && tab) chrome.tabs.remove(tab.id).catch(() => {});
  }
}

function cancelEnvJob(opener, job) {
  const state = envJobs.get(opener.id + ':' + job);
  if (!state) return;
  state.cancelled = true;
  if (state.tabId) chrome.tabs.remove(state.tabId).catch(() => {});
}

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (!msg || !sender.tab || !/^DB_ENV_/.test(msg.type || '')) return;
  const host = String(msg.host || '').toLowerCase();
  if (msg.host !== undefined && !/^[a-z0-9-]+(\.[a-z0-9-]+)*\.dynamics\.com$/.test(host)) {
    reply({ error: 'Not a Dynamics 365 address.' });
    return;
  }
  if (msg.type === 'DB_ENV_SOURCES') {
    // The open Dynamics tabs (their hosts) and the list kept from the maker portal.
    Promise.all([chrome.tabs.query({ url: 'https://*.dynamics.com/*' }), chrome.storage.local.get(ENV_LIST_KEY), tabOnHost(MAKER)])
      .then(([tabs, d, maker]) => {
        const open = Array.from(new Set(tabs.map((t) => hostOf(t.url)).filter((h) => /\.dynamics\.com$/.test(h))));
        reply({ open: open, stored: d[ENV_LIST_KEY] || null, maker: !!maker });
      })
      .catch((e) => reply({ error: e.message }));
    return true;
  }
  if (msg.type === 'DB_ENV_READ') {
    readEnvironment(host, msg.req, sender.tab).then(reply);
    return true;
  }
  if (msg.type === 'DB_ENV_REFRESH') {
    refreshEnvironments(sender.tab, String(msg.job || ''), !!msg.fresh).then(reply);
    return true;
  }
  if (msg.type === 'DB_ENV_APP_SOLUTIONS') {
    runInEnvironment(host, appSolutionsHere, [String(msg.app || '').slice(0, 120)], sender.tab).then(reply);
    return true;
  }
  if (msg.type === 'DB_ENV_API') {
    const calls = (Array.isArray(msg.calls) ? msg.calls : []).slice(0, 60).map((c) => ({
      method: /^(GET|POST|PATCH)$/.test(c && c.method) ? c.method : 'GET',
      path: String((c && c.path) || ''),
      body: c && c.body !== undefined ? c.body : undefined,
      prefer: c && typeof c.prefer === 'string' ? c.prefer : undefined
    }));
    if (!calls.length || !calls.every(apiCallOk)) {
      reply({ error: 'Not a call DynaBoost makes.' });
      return;
    }
    apiInEnvironment(host, calls, !!msg.serial, sender.tab).then(reply);
    return true;
  }
  if (msg.type === 'DB_ENV_DATA') {
    const calls = (Array.isArray(msg.calls) ? msg.calls : []).slice(0, 60).map((c) => ({
      method: /^(GET|PATCH|DELETE)$/.test(c && c.method) ? c.method : 'GET',
      path: String((c && c.path) || ''),
      body: c && c.body !== undefined ? c.body : undefined,
      prefer: c && typeof c.prefer === 'string' ? c.prefer : undefined,
      match: c && (c.match === 'new' || c.match === 'there') ? c.match : undefined
    }));
    if (!calls.length || !calls.every(dataCallOk)) {
      reply({ error: 'Not a call DynaBoost makes.' });
      return;
    }
    apiInEnvironment(host, calls, !!msg.serial, sender.tab).then(reply);
    return true;
  }
  if (msg.type === 'DB_ENV_CANCEL') {
    cancelEnvJob(sender.tab, String(msg.job || ''));
    return;
  }
  if (msg.type === 'DB_ENV_DONE') {
    // A tool has read what it wanted of an environment: our tab of it goes now, not a little later.
    doneWithTab(host + (sender.tab.incognito ? ' incognito' : ''));
    return;
  }
});

// ---------- Copy view columns: an environment's Web API, from make.powerapps.com ----------

/* make.powerapps.com cannot call the Web API of the environment it shows -
 * Copy view columns (view-columns.js) asks here instead: a batch of calls,
 * run in a tab of that environment with its sign-in - one opened in the
 * background (tabFor) and kept a little while after the last batch, so that
 * the next one does not wait for a tab again, unless the tool says it is done. Only the calls the tool makes, each with its method:
 * views, the tables' definitions, publishing, solutions. */
/* The page a tab of our own opens in an environment: WhoAmI - a few bytes,
 * where the Web API's root lists every table of the environment (hundreds of
 * kilobytes, slow to load in a tab in the background). Any page of the
 * environment will do: the calls are made from it with its sign-in. */
const API_PAGE = '/api/data/v9.2/WhoAmI';

const API_CALLS = {
  GET: /^(savedqueries[(?/]|EntityDefinitions\(|solutions\(|solutioncomponents\?|RetrieveCurrentOrganization\()/,
  PATCH: /^savedqueries\([0-9a-f-]{36}\)$/,
  POST: /^(savedqueries(\?|$)|PublishXml$|AddSolutionComponent$)/
};
// No dot segments, no other address: they would leave the path.
// No control character either: a tab or a line end inside ".." is dropped by the browser as it reads the address, and the dots would work.
const pathOk = (path) => !/\.\.|%2e|\\|^[a-z]+:|^\/\/|[\x00-\x1f\x7f]/i.test(path);
const apiCallOk = (c) => pathOk(c.path) && API_CALLS[c.method].test(c.path);

/* Copy data (copy-data.js) reads and writes rows the same way, in a tab of
 * each of its two environments: the tables' definitions and rows read, a row
 * written or - for Undo - deleted by its id, one row a call. Nothing else:
 * no action, no function, no metadata written. */
const DATA_CALLS = {
  GET: /^(EntityDefinitions[(?]|[a-z][a-z0-9_]*\?)/,
  PATCH: /^[a-z][a-z0-9_]*\([0-9a-f-]{36}\)$/,
  DELETE: /^[a-z][a-z0-9_]*\([0-9a-f-]{36}\)$/
};
// A body on a PATCH only: a GET and a DELETE (Undo) carry none.
const dataCallOk = (c) => pathOk(c.path) && DATA_CALLS[c.method].test(c.path) && (c.method === 'PATCH') === (c.body !== undefined);
// Under the 30 s Chrome gives an idle service worker: the timer that closes the tab must still be there.
const API_TAB_KEPT = 12000;
const apiTabs = new Map(); // host (+ incognito) -> { id, runs, timer, born } - a tab DynaBoost opened

/* Chrome puts this background script to sleep after 30 s with nothing to
 * do - a call still running in a page, or a timer still to fire, does not
 * count. awake() says "still here" (any extension call does), so a wait
 * that matters is not cut: called while a call runs in a page, and when a
 * tab of our own is left to be closed a little later. */
const awake = () => chrome.runtime.getPlatformInfo().catch(() => {});

/* The tabs of our own that are open, by id, in the browser's session memory:
 * should this script be put to sleep before it closed one, the next time it
 * wakes - at any click on DynaBoost - it closes what was left. */
const OWN_TABS_KEY = 'dynaboost.ownTabs';
let ownTabs = Promise.resolve();
const noteOwnTab = (id, open) => {
  ownTabs = ownTabs
    .then(() => chrome.storage.session.get(OWN_TABS_KEY))
    .then((d) => {
      const ids = new Set(d[OWN_TABS_KEY] || []);
      if (open) ids.add(id);
      else ids.delete(id);
      return chrome.storage.session.set({ [OWN_TABS_KEY]: Array.from(ids) });
    })
    .catch(() => {});
};
// Woken up: nothing of ours runs any more, so a tab still on the list was left behind.
chrome.storage.session
  .get(OWN_TABS_KEY)
  .then((d) => {
    const left = (d[OWN_TABS_KEY] || []).filter((id) => !Array.from(apiTabs.values()).some((k) => k.id === id));
    left.forEach((id) => chrome.tabs.remove(id).catch(() => {}));
    if (left.length) left.forEach((id) => noteOwnTab(id, false));
  })
  .catch(() => {});

/* The calls come as JSON text: chrome.scripting.executeScript drops a
 * property set to null from an object in its args, and a column emptied
 * (Copy data's copy, its Undo) is just that. */
async function apiHere(json, serial) {
  const calls = JSON.parse(json);
  const one = async (c) => {
    try {
      const res = await fetch('/api/data/v9.2/' + c.path, {
        method: c.method,
        credentials: 'same-origin',
        headers: Object.assign(
          { Accept: 'application/json', 'OData-MaxVersion': '4.0', 'OData-Version': '4.0', Prefer: c.prefer || 'odata.include-annotations="*"' },
          c.body !== undefined ? { 'Content-Type': 'application/json; charset=utf-8' } : {},
          // A row only made (never written over), or only changed (never made).
          c.match === 'new' ? { 'If-None-Match': '*' } : c.match === 'there' ? { 'If-Match': '*' } : {}
        ),
        body: c.body !== undefined ? JSON.stringify(c.body) : undefined
      });
      const text = await res.text();
      let data = null;
      try {
        data = text ? JSON.parse(text) : null;
      } catch (e) {
        /* not JSON */
      }
      if (!res.ok) return { status: res.status, error: (data && data.error && data.error.message) || 'HTTP ' + res.status };
      return { status: res.status, data: data };
    } catch (e) {
      return { status: 0, error: e.message };
    }
  };
  if (!serial) return Promise.all(calls.map(one));
  const out = [];
  for (const c of calls) out.push(await one(c));
  return out;
}

// A batch runs in our tab: nothing closes it meanwhile.
function holdApiTab(key, id) {
  const kept = apiTabs.get(key);
  if (kept) clearTimeout(kept.timer);
  const same = kept && kept.id === id;
  apiTabs.set(key, { id: id, runs: (same ? kept.runs : 0) + 1, timer: null, born: same ? kept.born : Date.now() });
  if (!same) noteOwnTab(id, true);
}
// A tool is done with an environment: the tab of our own goes at once - or, a call still running in it, as that call ends.
function doneWithTab(key) {
  const kept = apiTabs.get(key);
  if (!kept) return;
  if (kept.runs > 0) {
    kept.done = true;
    return;
  }
  clearTimeout(kept.timer);
  apiTabs.delete(key);
  chrome.tabs.remove(kept.id).catch(() => {});
  noteOwnTab(kept.id, false);
}
// The last batch is over: the tab goes a little later, unless another comes -
// or at once, when the tool says it is done (DB_ENV_DONE). The wait is what
// is left for a tool that does not say.
function releaseApiTab(key, id) {
  const kept = apiTabs.get(key);
  if (!kept || kept.id !== id || --kept.runs > 0) return;
  // The tool said it was done while this ran: now.
  if (kept.done) return doneWithTab(key);
  // Still here until the tab is closed.
  awake();
  kept.timer = setTimeout(() => {
    if (apiTabs.get(key) === kept) apiTabs.delete(key);
    chrome.tabs.remove(id).catch(() => {});
    noteOwnTab(id, false);
  }, API_TAB_KEPT);
}

/* The tab a call into an environment runs in. The one the tool was started
 * from, when it is that environment's and may be used - it is awake: its
 * page is running the tool. Else a tab of our own, opened in the background
 * on the Web API's address and kept a little while. Never another tab you
 * happen to have open: a tab in the background may be asleep - browsers put
 * them to sleep - and a call would wait in it until you looked at it.
 * { tab, held (our tab's id, to release) } or { error }. */
const API_TAB_AGE = 120000; // a tab of our own older than this is not taken up again: a new one
const opening = new Map(); // key -> the tab of our own being opened
async function tabFor(host, opener, key, borrow) {
  if (borrow && opener && hostOf(opener.url) === host) return { tab: opener, held: 0 };
  for (let turn = 0; turn < 6; turn++) {
    const kept = apiTabs.get(key);
    if (kept) {
      const tab = await chrome.tabs.get(kept.id).catch(() => null);
      if (tab && !tab.discarded && !tab.frozen && (kept.runs > 0 || Date.now() - kept.born < API_TAB_AGE)) {
        holdApiTab(key, tab.id);
        return { tab: tab, held: tab.id };
      }
      if (apiTabs.get(key) === kept) {
        clearTimeout(kept.timer);
        apiTabs.delete(key);
        if (tab) chrome.tabs.remove(tab.id).catch(() => {});
        noteOwnTab(kept.id, false);
      }
      continue;
    }
    // Another call is opening one: wait for it and take the same.
    if (opening.has(key)) {
      await opening.get(key).catch(() => {});
      continue;
    }
    const p = (async () => {
      const tab = await chrome.tabs.create({ url: 'https://' + host + API_PAGE, active: false, windowId: opener.windowId, index: opener.index + 1 });
      holdApiTab(key, tab.id);
      return { tab: tab, state: await settle(tab.id, host, 30000) };
    })();
    opening.set(key, p);
    try {
      const r = await p;
      if (r.state === 'ok') return { tab: r.tab, held: r.tab.id };
      const mine = apiTabs.get(key);
      if (mine && mine.id === r.tab.id) apiTabs.delete(key);
      chrome.tabs.remove(r.tab.id).catch(() => {});
      noteOwnTab(r.tab.id, false);
      return { error: r.state === 'signin' ? 'signin' : 'unreachable' };
    } finally {
      opening.delete(key);
    }
  }
  return { error: 'unreachable' };
}

async function apiInEnvironment(host, calls, serial, opener) {
  const key = host + (opener.incognito ? ' incognito' : '');
  let held = 0; // our tab, held while this batch runs
  try {
    // The tab it was started from, unless it impersonates someone: the calls are yours.
    const imp = (await chrome.storage.session.get(IMP_KEY + opener.id))[IMP_KEY + opener.id];
    const got = await tabFor(host, opener, key, !imp);
    if (got.error) return { error: got.error };
    const tab = got.tab;
    held = got.held;
    const ours = !!held;
    // Writes go once: a 401 answers before anything is done, so only then is it tried again.
    let result = await runInPage(tab.id, apiHere, [JSON.stringify(calls), serial]);
    const refused = (r) => r === PAGE_DOWN || (Array.isArray(r) && r.some((x) => x.status === 401));
    if (refused(result) && ours) {
      // The environment wants a sign-in - in our tab, go through it once, as opening the app would.
      const state = await throughSignIn(tab.id, host);
      if (state !== 'ok') return { error: state === 'signin' ? 'signin' : 'unreachable' };
      result = await runInPage(tab.id, apiHere, [JSON.stringify(calls), serial]);
    }
    if (refused(result)) return { error: 'signin' };
    return Array.isArray(result) ? { result: result } : { error: 'No answer from the environment.' };
  } catch (e) {
    return { error: e.message };
  } finally {
    if (held) releaseApiTab(key, held);
  }
}

// ---------- Edit flow: a solution flow's draft, in its Dynamics tab ----------

/* A solution flow's draft lives in Dataverse. The Power Automate page can
 * reach it only once its designer has; this reads it - and publishes it -
 * in a tab of the flow's own environment instead, with the sign-in that tab
 * has: one open, or one opened in the background for a moment and closed
 * again (noOpen: only an open one). Asked only by Edit flow's page. */
async function dvFlowHere(op, id, on) {
  const api = location.origin + '/api/data/v9.2/';
  const call = async (method, path, body, extra) => {
    const res = await fetch(api + path, {
      method: method,
      credentials: 'same-origin',
      headers: Object.assign({ Accept: 'application/json', 'OData-MaxVersion': '4.0', 'OData-Version': '4.0' }, body ? { 'Content-Type': 'application/json' } : {}, extra || {}),
      body: body ? JSON.stringify(body) : undefined
    });
    const text = await res.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch (e) {
      /* not JSON */
    }
    if (!res.ok) throw Object.assign(new Error((data && data.error && data.error.message) || 'HTTP ' + res.status), { status: res.status });
    return data;
  };
  try {
    if (op === 'publish') {
      await call('POST', 'PublishComponent?ActivateFlowOnPublish=' + (on ? 'true' : 'false'), { Target: '/workflows(' + id + ')' });
      return { ok: true };
    }
    // Edit flow's Connections: the environment's connection references - read only.
    if (op === 'refs') {
      const refs = [];
      let next = 'connectionreferences?$select=connectionreferenceid,connectionreferencelogicalname,connectionreferencedisplayname,connectorid,connectionid,statecode,_ownerid_value,modifiedon&$filter=statecode eq 0';
      for (let i = 0; next && i < 20; i++) {
        const r = await call('GET', next, null, { Prefer: 'odata.include-annotations="OData.Community.Display.V1.FormattedValue"' });
        (r.value || []).forEach((x) => refs.push(x));
        const link = r['@odata.nextLink'];
        next = link && link.indexOf(api) === 0 ? link.slice(api.length) : null;
      }
      return { refs: refs };
    }
    const path = 'workflows(' + id + ')?$select=name,clientdata,statecode,modifiedon,componentstate';
    const latest = await call('GET', path, null, { 'MSCRM.IncludeUnpublished': 'true' });
    let published = null;
    try {
      published = await call('GET', path);
    } catch (e) {
      if (e.status !== 404 && e.status !== 400) throw e;
    }
    let p = {};
    try {
      p = (JSON.parse(latest.clientdata || 'null') || {}).properties || {};
    } catch (e) {
      /* not JSON */
    }
    return {
      available: true,
      published: !!published,
      // An unpublished row (componentstate 1) is a draft even when its content matches.
      hasDraft: !(published && published.clientdata === latest.clientdata && latest.componentstate !== 1),
      name: latest.name || '',
      on: latest.statecode === 1,
      modified: latest.modifiedon || '',
      definition: p.definition || null,
      connectionReferences: p.connectionReferences || {}
    };
  } catch (e) {
    return { error: e.message, status: e.status || 0 };
  }
}

async function dvFlow(host, op, id, on, opener, noOpen) {
  let tab = await tabOnHost(host);
  let ours = false;
  const run = async () => {
    const [r] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: dvFlowHere, args: [op, id, !!on] });
    return r ? r.result : { error: 'No answer from the ' + host + ' tab.' };
  };
  try {
    if (!tab) {
      if (noOpen) return { error: 'no-tab' };
      ours = true;
      tab = await chrome.tabs.create({ url: 'https://' + host + API_PAGE, active: false, windowId: opener.windowId, index: opener.index + 1 });
      const state = await settle(tab.id, host, 30000);
      if (state !== 'ok') return { error: state === 'signin' ? 'signin' : 'unreachable' };
    }
    let r = await run();
    // 401: the environment wants a sign-in - in a tab of our own, go through
    // it once, as opening the app would.
    if (r && r.status === 401 && ours) {
      await chrome.tabs.update(tab.id, { url: 'https://' + host + '/main.aspx' });
      const state = await settle(tab.id, host, 30000);
      if (state !== 'ok') return { error: state === 'signin' ? 'signin' : 'unreachable' };
      r = await run();
    }
    if (r && r.status === 401) return { error: 'signin' };
    return r;
  } catch (e) {
    return { error: e.message };
  } finally {
    if (ours && tab) chrome.tabs.remove(tab.id).catch(() => {});
  }
}

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (!msg || msg.type !== 'DB_DV_FLOW') return;
  // Only DynaBoost's own Edit flow page, about a flow and a Dynamics host.
  const host = String(msg.host || '').toLowerCase();
  const ok =
    sender.id === chrome.runtime.id &&
    String(sender.url || '').startsWith(chrome.runtime.getURL('src/flow-editor.html')) &&
    sender.tab &&
    /^[a-z0-9-]+(\.[a-z0-9-]+)*\.dynamics\.com$/.test(host) &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(msg.id || '')) &&
    (msg.op === 'draft' || msg.op === 'publish' || msg.op === 'refs');
  if (!ok) {
    reply({ error: 'Not allowed.' });
    return;
  }
  dvFlow(host, msg.op, String(msg.id).toLowerCase(), !!msg.on, sender.tab, !!msg.noOpen).then(reply);
  return true;
});

// ---------- clipboard read for content scripts ----------

const OFFSCREEN = 'src/offscreen.html';

async function readClipboard() {
  const url = chrome.runtime.getURL(OFFSCREEN);
  const open = await chrome.runtime.getContexts({ contextTypes: ['OFFSCREEN_DOCUMENT'], documentUrls: [url] });
  if (!open.length) {
    await chrome.offscreen.createDocument({
      url: OFFSCREEN,
      reasons: ['CLIPBOARD'],
      justification: 'Read the YAML the user copied from Power Apps Studio, on their click'
    });
  }
  return chrome.runtime.sendMessage({ type: 'DB_OFFSCREEN_READ_CLIPBOARD' });
}

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (!msg || msg.type !== 'DB_READ_CLIPBOARD' || !sender.tab) return;
  readClipboard().then(
    (r) => reply(r || { ok: false, text: '' }),
    (e) => reply({ ok: false, text: '', error: String(e && e.message) })
  );
  return true;
});

/* An extension page cannot open in an incognito (InPrivate) window
 * (spanning mode), nor be tied to an incognito tab as its opener: it goes to
 * a regular window of the browser - the last one used - and when every open
 * window is incognito, to a new regular window. */
async function openOutsideIncognito(url) {
  let wins = [];
  try {
    wins = await chrome.windows.getAll({ windowTypes: ['normal'] });
  } catch (e) {
    /* none to choose from */
  }
  const regular = wins.filter((w) => !w.incognito).sort((a, b) => (b.focused ? 1 : 0) - (a.focused ? 1 : 0) || b.id - a.id)[0];
  if (regular) {
    const tab = await chrome.tabs.create({ url: url, windowId: regular.id, active: true });
    await chrome.windows.update(regular.id, { focused: true }).catch(() => {});
    return tab;
  }
  return chrome.windows.create({ url: url, focused: true, incognito: false });
}

// Edit flow's editor is an extension page next to the flow's tab, so
// reloading that tab does not close it. Answers { ok, incognito, error }.
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (!msg || msg.type !== 'DB_OPEN_FLOW_EDITOR' || !sender.tab) return;
  const url =
    chrome.runtime.getURL('src/flow-editor.html') +
    '?env=' + encodeURIComponent(msg.env || '') +
    '&flow=' + encodeURIComponent(msg.flow || '') +
    '&tab=' + sender.tab.id +
    (sender.tab.incognito ? '&incognito=1' : '') +
    (msg.dark ? '&theme=dark' : '');
  const opening = sender.tab.incognito ? openOutsideIncognito(url) : chrome.tabs.create({ url: url, index: sender.tab.index + 1, openerTabId: sender.tab.id });
  opening.then(
    () => reply({ ok: true, incognito: !!sender.tab.incognito }),
    (e) => reply({ ok: false, incognito: !!sender.tab.incognito, error: String((e && e.message) || e) })
  );
  return true;
});

// The (i) in the panel: the help page next to this tab. The first one of a
// version - after DynaBoost is installed or updated - opens at the top, read
// once; the next ones, after a browser restart too, at the section of the
// page they come from.
const HELP_OPENED = 'dynaboost.helpOpened'; // the version the help was last opened in

// Set on an update (onInstalled): the (i) wears a dot and opens What's new.
const WHATS_NEW = 'dynaboost.whatsNew';

async function newsDue() {
  try {
    if (!(await chrome.storage.local.get(WHATS_NEW))[WHATS_NEW]) return false;
    await chrome.storage.local.remove(WHATS_NEW);
    return true;
  } catch (e) {
    return false;
  }
}

async function firstHelp() {
  try {
    const version = chrome.runtime.getManifest().version;
    if ((await chrome.storage.local.get(HELP_OPENED))[HELP_OPENED] === version) return false;
    await chrome.storage.local.set({ [HELP_OPENED]: version });
    return true;
  } catch (e) {
    return false;
  }
}

chrome.runtime.onMessage.addListener((msg, sender) => {
  if (!msg || msg.type !== 'DB_OPEN_HELP' || !sender.tab) return;
  const here = (Array.isArray(msg.here) ? msg.here : []).filter((id) => /^[a-z0-9-]{1,40}$/.test(id)).slice(0, 40);
  Promise.all([firstHelp(), newsDue()]).then(([first, news]) => {
    const url =
      chrome.runtime.getURL('src/help.html') +
      '?here=' + here.join(',') +
      (msg.dark ? '&theme=dark' : '') +
      // The kind of page, for Report a bug: "Dynamics 365 · Record".
      (/^[A-Za-z0-9 ·]{1,40}$/.test(msg.page || '') ? '&page=' + encodeURIComponent(msg.page) : '') +
      // What's new: with the dot on, or asked for (the tour's last step).
      (news || msg.news === true ? '&news=1' : first ? '&top=1' : '');
    chrome.tabs.create({ url: url, index: sender.tab.index + 1 });
  });
});

/* The gear in the panel, and Open in Settings in the help: the Settings page
 * (src/settings.html) - one tab of it, also when Chrome's Options opened it.
 * One already open comes to the front, its window too, at the setting asked
 * for (#find-field: the page goes there on a hashchange and drops the hash
 * from its address, so the same setting asked for again is a change too);
 * else a new one next to the tab asking, in its light or dark (?theme=, the
 * first paint - then the page follows Appearance). */
const SETTINGS_PAGE = chrome.runtime.getURL('src/settings.html');

async function openSettings(msg, from) {
  const at = typeof msg.at === 'string' && /^[a-z0-9-]{1,40}$/.test(msg.at) ? '#' + msg.at : '';
  // From the tour of what is new: the page marks what is new in it (settings.js).
  const tour = typeof msg.tour === 'string' && /^\d+\.\d+$/.test(msg.tour) ? '&tour=' + msg.tour : '';
  let open = null;
  try {
    const tabs = await chrome.runtime.getContexts({ contextTypes: ['TAB'] });
    open = tabs.find((c) => c.tabId >= 0 && String(c.documentUrl || '').split(/[?#]/)[0] === SETTINGS_PAGE) || null;
  } catch (e) {
    /* none found: a new one */
  }
  if (open) {
    try {
      const props = { active: true };
      // From the tour, an open Settings tab is loaded again with its marks.
      if (tour) props.url = SETTINGS_PAGE + '?theme=' + (msg.dark ? 'dark' : 'light') + tour + at;
      else if (at) {
        const now = String(open.documentUrl);
        props.url = now.split('#')[0] + at;
        // Still at that setting: an empty hash first, or no hashchange - no
        // gold ring to show where it is.
        if (now.endsWith(at)) await chrome.tabs.update(open.tabId, { url: now.split('#')[0] + '#' });
      }
      await chrome.tabs.update(open.tabId, props);
      await chrome.windows.update(open.windowId, { focused: true });
      return;
    } catch (e) {
      /* closed meanwhile: a new one */
    }
  }
  const url = SETTINGS_PAGE + '?theme=' + (msg.dark ? 'dark' : 'light') + tour + at;
  // As Edit flow's editor: from an incognito window, in a regular one.
  if (!from || from.incognito) await chrome.tabs.create({ url: url });
  else await chrome.tabs.create({ url: url, windowId: from.windowId, index: from.index + 1, openerTabId: from.id });
}

chrome.runtime.onMessage.addListener((msg, sender) => {
  if (!msg || msg.type !== 'DB_OPEN_SETTINGS' || sender.id !== chrome.runtime.id) return;
  openSettings(msg, sender.tab).catch(() => {});
});

// make.powerapps.com shows a solution's cloud flow in a frame from
// make.powerautomate.com. The frame reports which tiles work in it and the
// page's panel runs them through here - a page script cannot send these.
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (!msg || !sender.tab) return;
  const tabId = sender.tab.id;
  const fromFrame = sender.frameId > 0;
  if (msg.type === 'DB_FRAME_HERE' && fromFrame) {
    chrome.tabs
      .sendMessage(tabId, { type: 'DB_FRAME_HERE', ids: msg.ids || [], frameId: sender.frameId }, { frameId: 0 })
      .catch(() => {});
    return;
  }
  if (msg.type === 'DB_FRAME_PING' && !fromFrame) {
    chrome.tabs.sendMessage(tabId, { type: 'DB_FRAME_PING' }).catch(() => {});
    return;
  }
  if ((msg.type === 'DB_FRAME_RUN' || msg.type === 'DB_FRAME_ASK') && !fromFrame && msg.frameId > 0) {
    chrome.tabs
      .sendMessage(tabId, { type: msg.type, id: msg.id, op: msg.op, payload: msg.payload }, { frameId: msg.frameId })
      .then(
        (r) => reply(r),
        (e) => reply({ error: String((e && e.message) || e) })
      );
    return true;
  }
});

// Fallback for flow frames that have not reported in when the panel opens:
// inject DynaBoost into them from here.
const FRAME_SCRIPT = chrome.runtime
  .getManifest()
  .content_scripts.find((c) => c.all_frames && !c.world && c.matches.some((m) => m.indexOf('/widgets/') >= 0));
const FLOW_WIDGET = /^https:\/\/make\.powerautomate\.com\/(?:[^/?#]+\/)?widgets\//i;

async function injectFlowFrames(tabId) {
  const seen = await chrome.scripting.executeScript({
    target: { tabId: tabId, allFrames: true },
    func: () => ({ url: location.href, loaded: !!(window.DynaBoost && window.DynaBoost.register) })
  });
  const flows = seen.filter((r) => r.frameId > 0 && r.result && FLOW_WIDGET.test(r.result.url));
  const frameIds = flows.filter((r) => !r.result.loaded).map((r) => r.frameId);
  if (!frameIds.length) return { present: flows.length };
  const target = { tabId: tabId, frameIds: frameIds };
  await chrome.scripting.executeScript({ target: target, files: ['src/features/flow-edit-hook.js'], world: 'MAIN' });
  if (FRAME_SCRIPT.css && FRAME_SCRIPT.css.length) await chrome.scripting.insertCSS({ target: target, files: FRAME_SCRIPT.css });
  await chrome.scripting.executeScript({ target: target, files: FRAME_SCRIPT.js });
  return { injected: frameIds.length, present: flows.length };
}

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (!msg || msg.type !== 'DB_FRAME_INJECT' || !sender.tab || sender.frameId) return;
  injectFlowFrames(sender.tab.id).then(
    (r) => reply(r),
    (e) => reply({ error: String((e && e.message) || e) })
  );
  return true;
});

/* App checker report: the newest canvas-check-hook.js into the tab's Studio
 * frames - a frame keeps the copy it loaded with, older after an update; the
 * new copy takes over from it. */
const STUDIO_FRAME = /^https:\/\/[^/]+\.gateway\.prod\.island\.powerapps\.com\//i;

const STUDIO_HOOKS = { check: 'src/features/canvas-check-hook.js', code: 'src/features/canvas-code-hook.js' };

async function injectStudioHook(tabId, hook) {
  const seen = await chrome.scripting.executeScript({ target: { tabId: tabId, allFrames: true }, func: () => location.href });
  const frameIds = seen.filter((r) => r.frameId > 0 && STUDIO_FRAME.test(r.result || '')).map((r) => r.frameId);
  if (!frameIds.length) return { injected: 0 };
  await chrome.scripting.executeScript({ target: { tabId: tabId, frameIds: frameIds }, files: [STUDIO_HOOKS[hook] || STUDIO_HOOKS.check], world: 'MAIN' });
  return { injected: frameIds.length };
}

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (!msg || msg.type !== 'DB_STUDIO_HOOK' || !sender.tab || sender.frameId) return;
  injectStudioHook(sender.tab.id, msg.hook).then(
    (r) => reply(r),
    (e) => reply({ error: String((e && e.message) || e) })
  );
  return true;
});

// Apply to Studio: bring the Studio tab to the front first - a background
// tab does not render menus.
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (!msg || msg.type !== 'DB_FOCUS_SENDER_TAB' || !sender.tab) return;
  chrome.tabs.update(sender.tab.id, { active: true }).then(
    () => chrome.windows.update(sender.tab.windowId, { focused: true }),
    () => {}
  ).then(() => reply(true), () => reply(false));
  return true;
});

// ---------- Time saved ----------

/* What one use of a tool saves, in seconds - the owner's numbers. A tool
 * that is not here (or is at 0) is not counted; a new tool gets its number
 * from the owner (kept on the conservative side). 'tool:action' is one action of a tool with its own time
 * (DynaBoost.saved('journey', 'save')). Each use adds its time to
 * dynaboost.saved:
 *   { since, total, n, tools: { id: [uses, seconds] }, months: { 'YYYY-MM': seconds } }
 * The tools say when a use happened (DynaBoost.saved(id)); here the uses
 * are added up and written once a second at most, one write at a time, so
 * tabs counting at once do not overwrite each other. */
const SAVED = {
  'solution-pins': 15,
  'table-export': 120,
  'open-all': 2,
  'auto-advanced': 2,
  'column-defaults': 2,
  'lower-schema': 2,
  'classic-open': 60,
  'canvas-code': 900,
  'canvas-tree': 30,
  'flow-edit': 2700,
  'flow-run-export': 900,
  'flow-run-export:record': 10,
  'flow-run-export:file': 10,
  'flow-run-export:child': 10,
  'flow-run-export:anonymised': 60,
  'flow-run-export:iteration': 900,
  'expand-all': 30,
  'form-dump': 900,
  'compare:form': 1800,
  'compare:record': 300,
  'form-editor': 60,
  'table-open': 60,
  'view-editor': 60,
  'logical-names': 30,
  'copy-record': 30,
  impersonate: 120,
  'advanced-find': 30,
  'system-jobs': 30,
  workflow: 120,
  'workflow:save': 900,
  'journey:copy': 300,
  'journey:save': 1800,
  'ado-workitem': 30,
  'ado-taskboard-expand': 30,
  'wiki-expand': 30,
  'wiki-tree': 60,
  'canvas-check': 120,
  'any-table': 30,
  'solution-pins:designer': 60,
  'record-history': 60,
  'last-change': 30,
  'clear-cache': 30,
  'component-names': 10,
  'open-objects': 3,
  'ctrl-save': 2,
  'panel-scroll': 2,
  'form-dump:code': 30,
  'form-dump:edit': 30,
  'view-columns': 60, // one Apply
  'view-columns:duplicate': 15, // one new view
  'copy-data': 60, // one Copy done
  'find-field': 5, // one field gone to
  'copy-code': 2, // one click
  'copy-choices': 10, // one click
  'flow-edit:connection': 30, // a connector changed or added in Edit flow's Connections, saved to the flow
  'plugin-traces': 60, // the tab opened
  'panel-keys': 2 // the panel opened by its keys
};
const SAVED_KEY = 'dynaboost.saved';
let savedQueue = Object.create(null);
let savedTimer = 0;
let savedChain = Promise.resolve();

async function writeSaved() {
  const queue = savedQueue;
  savedQueue = Object.create(null);
  const d = (await chrome.storage.local.get(SAVED_KEY))[SAVED_KEY];
  const now = new Date();
  const s = d && typeof d === 'object' && d.tools ? d : { since: now.getTime(), total: 0, n: 0, tools: {}, months: {} };
  const month = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0');
  for (const id in queue) {
    const uses = queue[id];
    const secs = uses * SAVED[id];
    const t = s.tools[id] || [0, 0];
    s.tools[id] = [t[0] + uses, t[1] + secs];
    s.months[month] = (s.months[month] || 0) + secs;
    s.total += secs;
    s.n += uses;
  }
  await chrome.storage.local.set({ [SAVED_KEY]: s });
}

function countSaved(id) {
  if (!Object.prototype.hasOwnProperty.call(SAVED, id) || !(SAVED[id] > 0)) return;
  savedQueue[id] = (savedQueue[id] || 0) + 1;
  if (savedTimer) return;
  savedTimer = setTimeout(() => {
    savedTimer = 0;
    savedChain = savedChain.then(writeSaved).catch(() => {});
  }, 1000);
}

chrome.runtime.onMessage.addListener((msg, sender) => {
  if (!msg || msg.type !== 'DB_SAVED' || sender.id !== chrome.runtime.id) return;
  countSaved(String(msg.id || '') + (msg.what ? ':' + String(msg.what) : ''));
});

// ---------- Impersonate ----------

/* A session rule per tab (rule id = tab id) adds MSCRMCallerID to the
 * requests the environment's own pages make to it. Dataverse honours it for
 * a caller with the Act on Behalf of Another User privilege. Other tabs and
 * other sites in the same tab are not affected; the rule goes when stopped
 * or when the tab closes. The label's data is kept in storage.session. */
const IMP_KEY = 'dynaboost.imp.';
const IMP_GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const IMP_ORG = /^[a-z0-9-]+\.crm\d*\.dynamics\.com$/i;

async function impGet(tabId) {
  const key = IMP_KEY + tabId;
  return (await chrome.storage.session.get(key))[key] || null;
}

async function impSet(tabId, imp) {
  await chrome.declarativeNetRequest.updateSessionRules({
    removeRuleIds: [tabId],
    addRules: imp
      ? [
          {
            id: tabId,
            priority: 1,
            action: { type: 'modifyHeaders', requestHeaders: [{ header: 'MSCRMCallerID', operation: 'set', value: imp.id }] },
            condition: { tabIds: [tabId], requestDomains: [imp.host], initiatorDomains: [imp.host], resourceTypes: ['xmlhttprequest'] }
          }
        ]
      : []
  });
  if (imp) await chrome.storage.session.set({ [IMP_KEY + tabId]: imp });
  else await chrome.storage.session.remove(IMP_KEY + tabId);
}

// Only what the label needs, and only for the org the tab is on.
function impClean(user, host) {
  if (!user || !IMP_GUID.test(user.id || '') || !IMP_ORG.test(host)) return null;
  const text = (v, n) => String(v || '').slice(0, n);
  return { host: host, id: user.id.toLowerCase(), name: text(user.name, 160), email: text(user.email, 200), bu: text(user.bu, 160), reflects: !!user.reflects };
}

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (!msg || !sender.tab || sender.frameId) return;
  const tabId = sender.tab.id;
  if (msg.type === 'DB_IMP_GET') {
    impGet(tabId).then(reply, () => reply(null));
    return true;
  }
  if (msg.type === 'DB_IMP_SET') {
    let host = '';
    try {
      host = new URL(sender.url).hostname.toLowerCase();
    } catch (e) {
      /* no page, no rule */
    }
    const imp = msg.user ? impClean(msg.user, host) : null;
    if (msg.user && !imp) {
      reply({ error: 'Not a user of this environment.' });
      return;
    }
    impSet(tabId, imp).then(
      () => reply({ ok: true }),
      (e) => reply({ error: String((e && e.message) || e) })
    );
    return true;
  }
});

// Clear cache (clear-cache.js): what the site a tab is on keeps in the browser -
// its own address only, never cookies - then the tab reloads past the
// browser's cache. Only DynaBoost's own sites.
const CLEAR_SITES = /(^|\.)(dynamics\.com|visualstudio\.com)$|^(make\.powerapps\.com|make\.powerautomate\.com|dev\.azure\.com)$/i;
const CLEAR_KINDS = { data: ['indexedDB'], local: ['localStorage'], files: ['cache', 'cacheStorage'], workers: ['serviceWorkers'] };

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (!msg || msg.type !== 'DB_CLEAR_SITE' || !sender.tab || sender.frameId) return;
  let origin = '';
  try {
    const u = new URL(sender.url);
    if (u.protocol === 'https:' && CLEAR_SITES.test(u.hostname)) origin = u.origin;
  } catch (e) {
    /* no page */
  }
  if (!origin) {
    reply({ error: 'Only on a page DynaBoost works on.' });
    return;
  }
  const data = {};
  for (const kind of Array.isArray(msg.what) ? msg.what : []) for (const t of CLEAR_KINDS[kind] || []) data[t] = true;
  const tabId = sender.tab.id;
  (Object.keys(data).length ? chrome.browsingData.remove({ origins: [origin] }, data) : Promise.resolve())
    .then(() => {
      reply({ ok: true });
      return chrome.tabs.reload(tabId, { bypassCache: true });
    })
    .catch((e) => reply({ error: String((e && e.message) || e) }));
  return true;
});

// A tab opened from an impersonating tab works as the same user.
chrome.tabs.onCreated.addListener(async (tab) => {
  if (!tab.openerTabId) return;
  const imp = await impGet(tab.openerTabId);
  if (imp) await impSet(tab.id, imp);
});

chrome.tabs.onRemoved.addListener(async (tabId) => {
  if (await impGet(tabId)) await impSet(tabId, null);
});

/* Classic pages work again (the Automatic switch xslt-fix, in Settings).
 * Chrome and Edge took XSLT out (off by default from 159) and the classic
 * pages of Dynamics 365 - the dashboard and form editors, the legacy
 * Advanced Find, the report viewer - stop on an empty page. While the switch
 * is on (it is, out of the box), src/features/xslt-fix-hook.js is registered
 * for those pages: it runs in the page's own world before the page's
 * scripts, in every frame, and gives a page that has no XSLTProcessor one of
 * its own. A browser that still has XSLT is left as it is (the file says how).
 *
 * Registered, not listed in the manifest: a file this big goes only to the
 * classic pages, and only while the switch is on. Every page of the
 * environment (its Dataverse host) is a classic page here but what is known not to be one - the
 * apps (main.aspx?appid=...), their own files (uclient), web resources and
 * the Web API - so a classic page no list names (the legacy Advanced Find in
 * its AdvancedFind/ frame, the classic workflow editor's condition lists, an
 * older dialog) gets XSLT too. The registration is kept by
 * the browser across its restarts; it is looked at again when the extension
 * is installed or updated (the list of pages may have changed), when the
 * browser starts or the background wakes, and when the switch changes. */
const XSLT_FEATURE = 'xslt-fix';
const XSLT_SCRIPT = {
  id: 'dynaboost-xslt-fix',
  js: ['src/features/xslt-fix-hook.js'],
  // Dataverse's own hosts only - <org>.crm.dynamics.com, .crm2 ... - not the rest of dynamics.com (Finance and
  // Operations, Business Central, home.dynamics.com ...): no classic page of Dynamics 365 is there.
  matches: ['crm'].concat(Array.from({ length: 29 }, (_, i) => 'crm' + (i + 2))).map((h) => 'https://*.' + h + '.dynamics.com/*'),
  // What is not a classic page: the apps - the pages people work in all day, with no XSLT in them - their own
  // files, web resources (on every form), the Web API and the empty "loading" frame of the classic pages.
  excludeMatches: ['main.aspx*appid=*', 'Main.aspx*appid=*', 'uclient/*', '*WebResources/*', '*webresources/*', 'api/*', '*_static/loading.htm*'].map((p) => 'https://*.dynamics.com/' + p),
  allFrames: true,
  runAt: 'document_start',
  world: 'MAIN',
  persistAcrossSessions: true
};
let xsltQueue = Promise.resolve(); // one look at a time: two at once would register it twice
// renew: the registration that is there is written again (a new version may list other pages).
function xsltSync(renew) {
  xsltQueue = xsltQueue
    .then(async () => {
      const state = (await chrome.storage.local.get('dynaboost.features'))['dynaboost.features'] || {};
      const on = XSLT_FEATURE in state ? !!state[XSLT_FEATURE] : true;
      const there = (await chrome.scripting.getRegisteredContentScripts({ ids: [XSLT_SCRIPT.id] })).length > 0;
      if (on && !there) await chrome.scripting.registerContentScripts([XSLT_SCRIPT]);
      else if (on && renew) await chrome.scripting.updateContentScripts([XSLT_SCRIPT]);
      else if (!on && there) await chrome.scripting.unregisterContentScripts({ ids: [XSLT_SCRIPT.id] });
    })
    .catch((e) => console.warn('[DynaBoost] XSLT for the classic pages:', e));
  return xsltQueue;
}
chrome.runtime.onInstalled.addListener(() => xsltSync(true));
chrome.runtime.onStartup.addListener(() => xsltSync(false));
// And each time the background wakes: a registration lost (a copy loaded from a folder, reloaded) is put back.
xsltSync(false);
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local' || !changes['dynaboost.features']) return;
  const was = changes['dynaboost.features'].oldValue || {};
  const now = changes['dynaboost.features'].newValue || {};
  const on = (s) => (XSLT_FEATURE in s ? !!s[XSLT_FEATURE] : true);
  if (on(was) !== on(now)) xsltSync();
});
