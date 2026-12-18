/* Feature: Edit flow. Opens the flow's definition and connection references
 * as JSON in src/flow-editor.html, an extension page, so reloading this tab
 * leaves the editor working. This script puts the page helper
 * (flow-edit-hook.js) into the portal and relays the editor's requests to it.
 */
(function () {
  if (DynaBoost.off) return;
  const ICON =
    '<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">' +
    '<path d="M8 4H6.5A1.5 1.5 0 0 0 5 5.5v4L3.5 12 5 14.5v4A1.5 1.5 0 0 0 6.5 20H8M16 4h1.5A1.5 1.5 0 0 1 19 5.5v4l1.5 2.5-1.5 2.5v4a1.5 1.5 0 0 1-1.5 1.5H16" stroke="#3D8BFF" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>' +
    '<path d="m9.5 12.5 2 2 3.5-4.5" stroke="#E3B04B" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>' +
    '</svg>';

  // How long the page helper may stay silent. While it works it says so every
  // 10 s, and a long save is waited for as long as it takes.
  const ASK_TIMEOUT = 60000;

  // ---------- where are we ----------

  // .../environments/{env}/flows/{id}/details, .../solutions/{s}/flows/{id},
  // the designer, a run - the flow id comes after /flows/, perhaps after shared/.
  // A flow made new in the designer: .../flows/new/... even after its first
  // save - the id comes from the save (flow-edit-hook.js), for this address.
  let savedNew = null; // { path, flow }

  function flowFromUrl() {
    const m = location.pathname.match(/\/environments\/([^/?#]+)\/(?:.*\/)?flows\/(?:shared\/)?([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i);
    if (m) return { env: decodeURIComponent(m[1]), flow: m[2].toLowerCase() };
    const n = location.pathname.match(/\/environments\/([^/?#]+)\/(?:.*\/)?flows\/new(?:\/|$)/i);
    return n && savedNew && savedNew.path === location.pathname ? { env: decodeURIComponent(n[1]), flow: savedNew.flow } : null;
  }

  window.addEventListener('message', (e) => {
    if (e.source !== window) return;
    const d = e.data;
    if (!d || d.source !== 'dynaboost-flow-saved' || !/\/flows\/new(?:\/|$)/i.test(location.pathname)) return;
    savedNew = { path: location.pathname, flow: d.flow };
    // The tile shows now - here, and in the panel of the page this is a frame of.
    DynaBoost.refresh();
  });

  // ---------- the page helper ----------

  function injectHook() {
    const s = document.createElement('script');
    s.src = chrome.runtime.getURL('src/features/flow-edit-hook.js');
    s.onload = () => s.remove();
    (document.head || document.documentElement).appendChild(s);
  }

  const waiting = new Map();
  let seq = 0;

  window.addEventListener('message', (e) => {
    if (e.source !== window) return;
    const d = e.data;
    if (!d || !waiting.has(d.id)) return;
    if (d.source === 'dynaboost-flow-edit-alive') return waiting.get(d.id).alive();
    if (d.source !== 'dynaboost-flow-edit-reply') return;
    const w = waiting.get(d.id);
    waiting.delete(d.id);
    clearTimeout(w.timer);
    if (d.ok) w.resolve(d.data);
    else w.reject(Object.assign(new Error(d.error), { code: d.code, status: d.status }));
  });

  function ask(op, where, extra) {
    return new Promise((resolve, reject) => {
      const id = 'dbfe' + ++seq + '-' + Date.now();
      let heard = false;
      const silent = () =>
        setTimeout(() => {
          waiting.delete(id);
          reject(new Error(heard ? 'Power Automate stopped answering for ' + ASK_TIMEOUT / 1000 + ' seconds. Reload the flow\u2019s page and check whether the save went through before trying again.' : 'Power Automate did not answer within ' + ASK_TIMEOUT / 1000 + ' seconds.'));
        }, ASK_TIMEOUT);
      const w = { resolve, reject, timer: silent() };
      // The helper is still working: the wait starts again.
      w.alive = () => {
        heard = true;
        clearTimeout(w.timer);
        w.timer = silent();
      };
      waiting.set(id, w);
      window.postMessage(Object.assign({ source: 'dynaboost-flow-edit', id: id, op: op, env: where.env, flow: where.flow }, extra || {}), location.origin);
    });
  }

  // The editor (src/flow-editor.js) asks through here: a message to this
  // tab, passed on to the page helper, answered with the result.
  chrome.runtime.onMessage.addListener((msg, sender, reply) => {
    if (!msg || msg.type !== 'DB_FLOW_ASK' || !/make\.powerautomate\.com$/i.test(location.hostname)) return;
    // In make.powerapps.com the flow is a frame of the page, and every frame
    // of the tab hears this: the one showing that flow answers.
    if (window.top !== window) {
      const here = flowFromUrl();
      if (!here || here.flow !== String(msg.flow || '').toLowerCase()) return;
    }
    const extra = {};
    if (msg.body !== undefined) extra.body = msg.body;
    if (msg.via !== undefined) extra.via = msg.via;
    ask(msg.op, { env: msg.env, flow: msg.flow }, extra).then(
      (data) => reply({ ok: true, data: data }),
      (err) => reply({ ok: false, error: err.message, code: err.code, status: err.status })
    );
    return true;
  });

  // ---------- run ----------

  // The editor is a page of the extension, opened by the background next to
  // this tab - it outlives a reload of this one.
  function run() {
    const where = flowFromUrl();
    if (!where) {
      window.alert('Open a cloud flow first - its details page, the designer or a run. This tile edits the flow you are looking at.');
      return;
    }
    const sent = DynaBoost.send
      ? DynaBoost.send({ type: 'DB_OPEN_FLOW_EDITOR', env: where.env, flow: where.flow, dark: DynaBoost.isDark ? DynaBoost.isDark() : false })
      : Promise.resolve(null);
    // A tab that could not be opened is said, never a click that does nothing.
    sent.then(
      (r) => {
        if (r && r.ok === false)
          window.alert(
            'Edit flow could not open its tab: ' + (r.error || 'the browser refused it') + '.' +
              (r.incognito ? '\n\nIn an InPrivate / incognito window the editor opens in a regular window of the browser.' : '')
          );
      },
      () => window.alert('DynaBoost was updated or reloaded - reload this page (F5) and try again.')
    );
  }

  // The manifest runs the helper before the portal's own scripts; a tab open
  // before an install or reload gets it from here. It runs once either way.
  if (/make\.powerautomate\.com$/i.test(location.hostname)) injectHook();

  DynaBoost.register({
    id: 'flow-edit',
    name: 'Edit flow',
    group: 'Power Automate flows',
    hosts: ['make.powerautomate.com'],
    when: () => !!flowFromUrl(),
    inFrames: true,
    type: 'action',
    hint: 'Edit the flow’s JSON and save it back',
    icon: ICON,
    onRun: run
  });
})();
