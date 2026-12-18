/* Feature: Find field. On a record form of Dynamics 365: a search
 * box for the form's fields - type a field's label or logical name (with
 * its publisher prefix or without), Enter, and the form goes to it: its tab
 * opened, the field ringed in gold till the box closes (Esc, its \u00d7) or
 * goes to another - the box stays open; closed, the cursor goes into the
 * field. A hidden field turns God mode
 * on (its gold frame; its \u00d7 puts the form back as it was before the
 * search); with God mode not usable here, only what hides it is shown.
 *
 * No tile: it opens with its keys (Ctrl + Shift + F out of the box), the
 * magnifier in the panel's Record bar or the one on the form's right edge -
 * each set in Settings (dynaboost.findField: { on, keys, panel, formMag }).
 * The form is read and moved by form-tools-hook.js through Xrm, in the page
 * itself - the field list once each time the box opens. Nothing is fetched.
 */
(function () {
  if (DynaBoost.off) return;
  const DB = DynaBoost;
  const K = window.DynaBoostKeys || null;
  const STORE = 'dynaboost.findField';
  const DEFAULT_KEYS = K ? K.DEFAULTS.find : 'Ctrl+Shift+KeyF';
  // v2: helpers from before it (no stop()) do not hear this channel.
  const SRC = 'dynaboost-form-tools-v2';

  // The tile's icon - for the help page; Find field has no tile in the panel.
  const ICON =
    '<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">' +
    '<path d="M12.5 19H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v4.5" stroke="#3D8BFF" stroke-width="1.6" stroke-linecap="round"/>' +
    '<path d="M6.5 7.5h7M6.5 11h4.5" stroke="#3D8BFF" stroke-width="1.6" stroke-linecap="round"/>' +
    '<circle cx="16" cy="15.5" r="3.6" stroke="#E3B04B" stroke-width="1.8"/>' +
    '<path d="m18.7 18.2 2.6 2.6" stroke="#E3B04B" stroke-width="1.9" stroke-linecap="round"/>' +
    '</svg>';
  // The magnifier - in the panel's Record bar, the box and the form's handle.
  const MAG =
    '<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
    '<circle cx="10.5" cy="10.5" r="6.2" stroke="currentColor" stroke-width="1.9"/>' +
    '<path d="m15.2 15.2 5 5" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/></svg>';

  const onForm = () => {
    try {
      return DB.page().type === 'entityrecord';
    } catch (e) {
      return false;
    }
  };
  const live = () => {
    try {
      return DB.alive();
    } catch (e) {
      return false;
    }
  };
  // Ours: the box and the handle - never taken for a part of the page.
  const ours = (el) => !!(el && ((box && box.contains(el)) || (handleEl && handleEl.contains(el))));
  // The first one of the page that is drawn.
  const seen = (sel) => Array.from(document.querySelectorAll(sel)).find((el) => el.getClientRects().length && !ours(el)) || null;
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const keysText = () => (opts.keys && K ? K.text(opts.keys) : '');

  // ---------- its settings ----------

  /* Absent or missing: on, its keys, the panel's magnifier. The one on the
   * form's right edge only when switched on in Settings (formMag) - off for
   * everyone from 2.45, also for whom it was on before (that was "form", not
   * read any more): each turns it on for themselves. */
  const readOpts = (v) => {
    const o = v && typeof v === 'object' ? v : {};
    return { on: o.on !== false, keys: typeof o.keys === 'string' ? o.keys : DEFAULT_KEYS, panel: o.panel !== false, form: o.formMag === true };
  };
  let opts = readOpts(null);

  function applyOpts(v) {
    opts = readOpts(v);
    if (!opts.on) close(false);
    addCtxAction();
    handle();
  }

  // ---------- the page helper ----------

  function injectHook() {
    if (window.__dbFormToolsInjected) return;
    window.__dbFormToolsInjected = true;
    const s = document.createElement('script');
    s.src = chrome.runtime.getURL('src/features/form-tools-hook.js');
    s.onload = () => s.remove();
    (document.head || document.documentElement).appendChild(s);
  }

  /* A question to the helper. The field list is asked again while the helper
   * is not in yet, or not hearing yet - after Dynamics writes its page anew
   * it is back within a second (it answers one id once); a jump is asked
   * once. */
  function ask(op, extra, wait) {
    return new Promise((resolve) => {
      const id = 'dbff' + Date.now() + Math.random().toString(36).slice(2);
      let done = false;
      const onMsg = (e) => {
        if (e.source !== window || !e.data || e.data.source !== SRC + '-reply' || e.data.id !== id) return;
        done = true;
        window.removeEventListener('message', onMsg);
        resolve(e.data.result);
      };
      window.addEventListener('message', onMsg);
      injectHook();
      const send = () => !done && window.postMessage(Object.assign({ source: SRC, op: op, id: id }, extra || {}), location.origin);
      send();
      if (op === 'fields') [300, 900, 1600, 2400].forEach((ms) => setTimeout(send, ms));
      setTimeout(() => {
        if (done) return;
        window.removeEventListener('message', onMsg);
        resolve({ error: 'The page did not answer \u2013 reload it and try again.' });
      }, wait || 3000);
    });
  }

  /* The fields - asked again and again while the box is open, till the form
   * gives them: right after a page opens Dynamics is still drawing the form
   * (no Xrm yet, no controls yet, the helper not in yet). It never shows a
   * failure for that - it says it is reading, after a few seconds that the
   * form is still loading, and the list comes as soon as the form is there.
   * A helper silent for a while is put in again. The list of the last record
   * shows at once when the box opens on it again, and is read anew. */
  let loading = 0; // the load going on: a newer one (the box opened again) ends it
  let slow = false; // still nothing after a few seconds
  let lastRead = null; // { record, fields }
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  async function loadFields() {
    const me = ++loading;
    const started = Date.now();
    slow = false;
    for (let n = 1; isOpen() && me === loading; n++) {
      if (n % 3 === 0) window.__dbFormToolsInjected = false;
      const r = await ask('fields', null, 2500);
      if (!isOpen() || me !== loading) return;
      // An empty form is believed only once it has had time to draw its fields.
      if (Array.isArray(r) && (r.length || Date.now() - started > 8000)) {
        fields = r;
        slow = false;
        lastRead = { record: record, fields: r };
        render();
        return;
      }
      if (!slow && Date.now() - started > 4000) {
        slow = true;
        if (!Array.isArray(fields)) render();
      }
      await sleep(Math.min(600 + n * 150, 1500));
    }
  }

  // ---------- matching ----------

  const norm = (s) => String(s || '').toLowerCase().trim();
  // new_city -> city: a name without its publisher prefix.
  const bare = (n) => n.replace(/^[a-z0-9]+_/, '');

  /* 0 the same, 1 starts with it, 2 a word of the label starts with it, 3
   * holds it, 4 holds each word of it; -1 not at all. */
  function rank(f, q, words) {
    const label = norm(f.label);
    const name = f.name.toLowerCase();
    const b = bare(name);
    if (label === q || name === q || b === q) return 0;
    if (label.startsWith(q) || name.startsWith(q) || b.startsWith(q)) return 1;
    if (label.split(/[\s:/()\-\u2013,.]+/).some((w) => w && w.startsWith(q))) return 2;
    if (label.includes(q) || name.includes(q)) return 3;
    if (words.length > 1 && words.every((w) => label.includes(w) || name.includes(w))) return 4;
    return -1;
  }

  // The text with what was typed marked in it.
  function marked(text, terms) {
    const low = text.toLowerCase();
    const spans = [];
    for (const t of terms) {
      const at = low.indexOf(t);
      if (t && at >= 0) spans.push([at, at + t.length]);
    }
    spans.sort((a, b) => a[0] - b[0]);
    let out = '';
    let i = 0;
    for (const [a, b] of spans) {
      if (a < i) continue;
      out += esc(text.slice(i, a)) + '<mark>' + esc(text.slice(a, b)) + '</mark>';
      i = b;
    }
    return out + esc(text.slice(i));
  }

  function placeText(f) {
    if (f.where === 'header') return 'Header';
    if (f.where === 'process') return 'Business process';
    return [f.tabLabel, f.sectionLabel].filter(Boolean).join(' \u203a ');
  }

  // ---------- the look ----------

  const STYLE_ID = 'dynaboost-find-style';
  const SPIRAL =
    "url(\"data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%22-1%20-1%20235%20146%22%20fill%3D%22none%22%20stroke%3D%22%23e3b04b%22%3E%3Cg%20stroke-width%3D%220.9%22%20opacity%3D%220.55%22%3E%3Crect%20x%3D%220%22%20y%3D%220%22%20width%3D%22233%22%20height%3D%22144%22%2F%3E%3Cpath%20d%3D%22M144%200V144M144%2089H233M178%2089V144M144%20110H178M165%2089V110M165%20102H178M170%20102V110%22%2F%3E%3C%2Fg%3E%3Cpath%20stroke-width%3D%221.6%22%20stroke-linecap%3D%22round%22%20d%3D%22M0%20144A144%20144%200%200%201%20144%200A89%2089%200%200%201%20233%2089A55%2055%200%200%201%20178%20144A34%2034%200%200%201%20144%20110A21%2021%200%200%201%20165%2089A13%2013%200%200%201%20178%20102A8%208%200%200%201%20170%20110%22%2F%3E%3C%2Fsvg%3E\")";

  /* Its colours as tokens on the box and the handle, light first, each with
   * its dark twin under .db-dark (DynaBoost.isDark(), as the panel). */
  const CSS =
    '#dynaboost-find,#dynaboost-find-handle{' +
    '--dbff-bg:#ffffff;--dbff-sunk:#f5f7fc;--dbff-ink:#10224e;--dbff-soft:#56637f;--dbff-hair:#dde3f0;--dbff-line:#d3dbea;' +
    '--dbff-sel:#e9f1ff;--dbff-blue:#1e6bff;--dbff-hover:#f3f6fc;--dbff-mark:rgba(227,176,75,.55);--dbff-mark-ink:#7a5410;' +
    '--dbff-hid-bg:#fff3d6;--dbff-hid:#8a5a00;--dbff-hid-line:#efd49a;--dbff-lock-bg:#f5f7fc;--dbff-lock:#56637f;--dbff-lock-line:#c6d0e4;' +
    '--dbff-kbd-bg:#ffffff;--dbff-kbd-line:#c6d0e4;--dbff-shadow:0 14px 36px rgba(16,34,78,.2),0 2px 6px rgba(16,34,78,.08);' +
    '--dbff-handle-a:#10224e;--dbff-handle-b:#0a1738;--dbff-handle-line:#0a1738;--dbff-handle-shadow:-2px 3px 12px rgba(6,14,34,.28);' +
    '--dbc-fg-e3b04b:#e3b04b;--dbc-fg-1c9b4a:#1c9b4a;--dbc-fg-c42b1c:#c42b1c;--dbc-fg-fde8e8:#fde8e8;--dbc-fg-c6d0e4:#c6d0e4}' +
    '#dynaboost-find.db-dark,#dynaboost-find-handle.db-dark{' +
    '--dbff-bg:#121a2f;--dbff-sunk:#0c1325;--dbff-ink:#e3e9f7;--dbff-soft:#9aa8c7;--dbff-hair:#26324f;--dbff-line:#2c3a5e;' +
    '--dbff-sel:#172a55;--dbff-blue:#4d8dff;--dbff-hover:#18223d;--dbff-mark:rgba(227,176,75,.2);--dbff-mark-ink:#f0c774;' +
    '--dbff-hid-bg:rgba(227,176,75,.14);--dbff-hid:#f0c774;--dbff-hid-line:rgba(227,176,75,.45);--dbff-lock-bg:#18223d;--dbff-lock:#9aa8c7;--dbff-lock-line:#34436a;' +
    '--dbff-kbd-bg:#18223d;--dbff-kbd-line:#34436a;--dbff-shadow:0 14px 36px rgba(0,0,0,.5),0 2px 6px rgba(0,0,0,.3);' +
    '--dbff-handle-a:#1a2c5c;--dbff-handle-b:#10224e;--dbff-handle-line:#35477a;--dbff-handle-shadow:-2px 3px 12px rgba(0,0,0,.5);' +
    '--dbc-fg-1c9b4a:#4cc27a;--dbc-fg-c42b1c:#ff7b7b;--dbc-fg-fde8e8:#3a1616;--dbc-fg-c6d0e4:#34436a}' +
    // The box
    '#dynaboost-find{position:fixed;z-index:2147482990;width:420px;max-width:calc(100vw - 24px);display:flex;flex-direction:column;overflow:hidden;' +
    'border:1px solid var(--dbff-line);border-radius:10px;background:var(--dbff-bg);color:var(--dbff-ink);box-shadow:var(--dbff-shadow);' +
    'font:14px/1.4 "Segoe UI",system-ui,sans-serif;letter-spacing:normal;text-transform:none;text-align:left;animation:dbff-in .2s cubic-bezier(.22,1,.36,1)}' +
    '#dynaboost-find[hidden]{display:none}' +
    '#dynaboost-find *{box-sizing:border-box;margin:0;padding:0;font:inherit;color:inherit;letter-spacing:inherit}' +
    '@keyframes dbff-in{from{opacity:0;transform:translateY(-6px)}}' +
    // Its head: the panel's own
    '#dynaboost-find .dbff-head{position:relative;flex:none;display:flex;align-items:center;gap:9px;padding:9px 8px 9px 12px;overflow:hidden;' +
    'background:linear-gradient(180deg,#10224e,#0a1738);color:#eef3ff;border-bottom:2px solid #e3b04b}' +
    '#dynaboost-find .dbff-head::after{content:"";position:absolute;right:-16px;top:-12px;width:120px;height:74px;background:' + SPIRAL + ' no-repeat right top/contain;opacity:.45;pointer-events:none}' +
    '#dynaboost-find .dbff-head>*{position:relative;z-index:1}' +
    '#dynaboost-find .dbff-logo{flex:none;width:22px;height:22px;border-radius:5px}' +
    '#dynaboost-find .dbff-title{font-size:14.5px;font-weight:600;color:#ffffff}' +
    '#dynaboost-find .dbff-grow{flex:1}' +
    '#dynaboost-find .dbff-x{flex:none;display:flex;align-items:center;justify-content:center;width:28px;height:28px;border:0;border-radius:6px;background:transparent;color:#c8d2ea;cursor:pointer}' +
    '#dynaboost-find .dbff-x:hover{background:rgba(255,255,255,.12);color:#ffffff}' +
    '#dynaboost-find .dbff-x:focus-visible{outline:2px solid #e3b04b;outline-offset:-2px}' +
    '#dynaboost-find .dbff-x svg{width:14px;height:14px}' +
    // The search line
    '#dynaboost-find .dbff-search{flex:none;display:flex;align-items:center;gap:10px;padding:0 14px;border-bottom:1px solid var(--dbff-hair);box-shadow:inset 0 -2px 0 transparent;transition:box-shadow .12s ease}' +
    '#dynaboost-find .dbff-search:focus-within{box-shadow:inset 0 -2px 0 var(--dbff-blue)}' +
    '#dynaboost-find .dbff-search svg{flex:none;width:18px;height:18px;color:var(--dbff-soft)}' +
    '#dynaboost-find input{flex:1;min-width:0;height:46px;border:0;outline:0;background:transparent;color:var(--dbff-ink);font-size:15px;caret-color:var(--dbff-blue);-webkit-appearance:none;appearance:none}' +
    '#dynaboost-find input::placeholder{color:var(--dbff-soft);opacity:1}' +
    '#dynaboost-find input::-webkit-search-cancel-button{display:none}' +
    // The fields
    '#dynaboost-find .dbff-list{list-style:none;overflow-y:auto;overscroll-behavior:contain;padding:4px 0;scrollbar-width:thin;scrollbar-color:var(--dbff-line) transparent}' +
    '#dynaboost-find .dbff-list:empty{display:none}' +
    '#dynaboost-find .dbff-row{display:block;padding:7px 14px 7px 14px;cursor:pointer;border-left:3px solid transparent}' +
    '#dynaboost-find .dbff-row:hover{background:var(--dbff-hover)}' +
    '#dynaboost-find .dbff-row[aria-selected="true"]{background:var(--dbff-sel);border-left-color:var(--dbff-blue)}' +
    '#dynaboost-find .dbff-l1,#dynaboost-find .dbff-l2{display:flex;align-items:baseline;gap:10px;min-width:0}' +
    '#dynaboost-find .dbff-label{flex:1;min-width:0;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
    '#dynaboost-find .dbff-name{flex:none;max-width:52%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dbff-soft);font:12.5px/1.4 ui-monospace,Consolas,monospace}' +
    '#dynaboost-find .dbff-l2{margin-top:1px;font-size:12.5px;color:var(--dbff-soft)}' +
    '#dynaboost-find .dbff-where{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
    '#dynaboost-find .dbff-tag{flex:none;padding:0 7px;border:1px solid var(--dbff-lock-line);border-radius:9px;font-size:11px;font-weight:600;line-height:16px;background:var(--dbff-lock-bg);color:var(--dbff-lock)}' +
    '#dynaboost-find .dbff-tag.dbff-hid{border-color:var(--dbff-hid-line);background:var(--dbff-hid-bg);color:var(--dbff-hid)}' +
    '#dynaboost-find mark{background:transparent;color:var(--dbff-mark-ink);box-shadow:inset 0 -.42em 0 var(--dbff-mark);border-radius:2px}' +
    // What it says when there is no list
    '#dynaboost-find .dbff-msg{display:flex;align-items:flex-start;gap:10px;padding:16px 16px 18px}' +
    '#dynaboost-find .dbff-msg[hidden]{display:none}' +
    '#dynaboost-find .dbff-msg>svg:not(.db-st){flex:none;width:20px;height:20px;color:var(--dbff-soft)}' +
    '#dynaboost-find .dbff-msg b{display:block;font-weight:600}' +
    '#dynaboost-find .dbff-msg span{display:block;margin-top:2px;font-size:13px;color:var(--dbff-soft)}' +
    // Its foot
    '#dynaboost-find .dbff-foot{flex:none;display:flex;align-items:center;gap:12px;padding:7px 14px;border-top:1px solid var(--dbff-hair);background:var(--dbff-sunk);color:var(--dbff-soft);font-size:12px}' +
    '#dynaboost-find .dbff-foot .dbff-grow{flex:1}' +
    '#dynaboost-find kbd,#dynaboost-find-handle kbd{display:inline-block;min-width:18px;margin-right:3px;padding:0 5px;border:1px solid var(--dbff-kbd-line);border-bottom-width:2px;border-radius:4px;' +
    'background:var(--dbff-kbd-bg);color:var(--dbff-ink);font:600 11px/16px "Segoe UI",system-ui,sans-serif;text-align:center}' +
    // The handle on the form's right edge
    '#dynaboost-find-handle{position:fixed;right:0;top:40%;z-index:2147482980;display:flex;align-items:center;gap:10px;height:38px;max-width:31px;margin:0;padding:0 0 0 7px;overflow:hidden;' +
    'border:1px solid var(--dbff-handle-line);border-right:0;border-left:2px solid #e3b04b;border-radius:9px 0 0 9px;background:linear-gradient(180deg,var(--dbff-handle-a),var(--dbff-handle-b));' +
    'color:#eef3ff;box-shadow:var(--dbff-handle-shadow);font:600 13px/1 "Segoe UI",system-ui,sans-serif;letter-spacing:normal;text-transform:none;white-space:nowrap;cursor:pointer;' +
    'transition:max-width .22s cubic-bezier(.22,1,.36,1),padding .22s ease}' +
    // Under an open panel it would only peek out at its edge.
    '#dynaboost-find-handle[hidden],html:has(#dynaboost-root.db-open) #dynaboost-find-handle{display:none}' +
    '#dynaboost-find-handle:hover,#dynaboost-find-handle:focus-visible{max-width:280px;padding-right:12px}' +
    '#dynaboost-find-handle:focus-visible{outline:2px solid #e3b04b;outline-offset:2px}' +
    '#dynaboost-find-handle svg{flex:none;width:18px;height:18px;color:#e3b04b}' +
    '#dynaboost-find-handle .dbff-keys{display:flex;align-items:center;gap:1px;font-weight:400}' +
    '#dynaboost-find-handle kbd{--dbff-kbd-bg:rgba(255,255,255,.08);--dbff-kbd-line:rgba(255,255,255,.28);--dbff-ink:#eef3ff;margin:0}' +
    '#dynaboost-find-handle i{font-style:normal;color:#97a5c6;margin:0 2px}' +
    '@media (prefers-reduced-motion:reduce){#dynaboost-find{animation:none}#dynaboost-find-handle{transition:none}}';

  function style() {
    let st = document.getElementById(STYLE_ID);
    if (!st) {
      st = document.createElement('style');
      st.id = STYLE_ID;
      (document.head || document.documentElement).appendChild(st);
    }
    if (st.textContent !== CSS) st.textContent = CSS;
    if (DB.status && DB.status.inPage) DB.status.inPage();
  }

  // ---------- the handle on the form ----------

  let handleEl = null;

  // A dialog of the app (or one of DynaBoost's) over the form: the handle
  // steps aside until it closes.
  const dialogOpen = () => !!seen('[role="dialog"][aria-modal="true"],[role="alertdialog"][aria-modal="true"],.db-overlay');

  /* Its place on the right: at the form's right edge, left of the form's
   * own scrollbar there and of anything right of the form (a side pane's
   * icons) - so it covers none of them. No form found: the window's edge. */
  function handleRight() {
    const form = seen('[data-id="editFormRoot"]') || seen('#mainContent');
    if (!form) return 0;
    let edge = Math.min(innerWidth, form.getBoundingClientRect().right);
    const y = Math.round(innerHeight * 0.4) + 19; // the handle's middle
    const at = document.elementsFromPoint(Math.max(0, edge - 3), y).find((el) => !ours(el));
    for (let el = at; el && el !== document.documentElement; el = el.parentElement) {
      if (el.offsetWidth - el.clientWidth <= el.clientLeft) continue; // no scrollbar of its own
      const cs = getComputedStyle(el);
      const bR = parseFloat(cs.borderRightWidth) || 0;
      const sb = el.offsetWidth - el.clientWidth - (parseFloat(cs.borderLeftWidth) || 0) - bR;
      const r = el.getBoundingClientRect();
      const left = r.right - bR - sb; // where its scrollbar starts
      if (sb > 0 && left < edge && r.right - bR > edge - 31) edge = left;
    }
    return Math.max(0, Math.round(innerWidth - edge));
  }

  function handle() {
    const want = opts.on && opts.form && live() && onForm() && !isOpen() && !dialogOpen();
    if (!want) {
      if (handleEl) handleEl.hidden = true;
      return;
    }
    if (!handleEl || !handleEl.isConnected) {
      const old = document.getElementById('dynaboost-find-handle');
      if (old) old.remove();
      if (!document.body) return;
      style();
      handleEl = document.createElement('button');
      handleEl.type = 'button';
      handleEl.id = 'dynaboost-find-handle';
      handleEl.tabIndex = -1; // out of the form's Tab order - its keys are the keyboard's way
      handleEl.addEventListener('click', () => open());
      document.body.appendChild(handleEl);
    } else if (!document.getElementById(STYLE_ID)) style();
    const keys = keysText();
    const html = MAG + '<span>Find field</span>' + (opts.keys && K ? '<span class="dbff-keys">' + K.html(opts.keys) + '</span>' : '');
    if (handleEl.__html !== html) {
      handleEl.innerHTML = html;
      handleEl.__html = html;
    }
    const tip = 'Find field' + (keys ? ' (' + keys + ')' : '') + ' \u2013 DynaBoost';
    handleEl.title = tip;
    handleEl.setAttribute('aria-label', tip);
    handleEl.classList.toggle('db-dark', DB.isDark());
    handleEl.hidden = false;
    const right = handleRight() + 'px';
    if (handleEl.style.right !== right) handleEl.style.right = right;
  }

  // ---------- the panel's magnifier ----------

  function addCtxAction() {
    if (!DB.ctxActions || typeof DB.ctxActions.add !== 'function') return;
    const keys = keysText();
    DB.ctxActions.add({
      id: 'find-field',
      icon: MAG,
      title: 'Find field' + (keys ? ' (' + keys + ')' : ''),
      show: () => opts.on && opts.panel && onForm(),
      run: () => open()
    });
  }

  // ---------- the box ----------

  let box = null;
  let input = null;
  let listEl = null;
  let msgEl = null;
  let countEl = null;
  let fields = null; // the form's, read as the box opened (null while it is read)
  let shownFields = [];
  let sel = 0;
  let record = '';
  let back = null; // where the focus was before the box took it
  let going = false;

  const isOpen = () => !!(box && box.isConnected && !box.hidden);

  function build() {
    const old = document.getElementById('dynaboost-find');
    if (old && old !== box) old.remove();
    style();
    if (box && box.isConnected) return;
    box = document.createElement('div');
    box.id = 'dynaboost-find';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', 'Find field');
    box.innerHTML =
      '<div class="dbff-head"><img class="dbff-logo" alt="">' +
      '<span class="dbff-title">Find field</span>' +
      '<span class="dbff-grow"></span>' +
      '<button type="button" class="dbff-x" title="Close (Esc)" aria-label="Close">' +
      '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button></div>' +
      '<label class="dbff-search">' + MAG +
      '<input type="search" role="combobox" aria-expanded="true" aria-controls="dynaboost-find-list" aria-autocomplete="list" autocomplete="off" spellcheck="false" placeholder="A field\u2019s label or logical name"></label>' +
      '<ul class="dbff-list" id="dynaboost-find-list" role="listbox" aria-label="Fields"></ul>' +
      '<div class="dbff-msg" role="status"></div>' +
      '<div class="dbff-foot"><span><kbd>\u2191</kbd><kbd>\u2193</kbd> move</span><span><kbd>Enter</kbd> go</span><span><kbd>Esc</kbd> close</span>' +
      '<span class="dbff-grow"></span><span class="dbff-count"></span></div>';
    box.querySelector('.dbff-logo').src = chrome.runtime.getURL('icons/icon32.png');
    input = box.querySelector('input');
    listEl = box.querySelector('.dbff-list');
    msgEl = box.querySelector('.dbff-msg');
    countEl = box.querySelector('.dbff-count');
    box.querySelector('.dbff-x').addEventListener('click', () => close(true));
    input.addEventListener('input', () => {
      sel = 0;
      render();
    });
    // The keys typed here are the box's - the page's own shortcuts do not hear them.
    box.addEventListener('keydown', onBoxKey);
    ['keyup', 'keypress'].forEach((t) => box.addEventListener(t, (e) => e.stopPropagation()));
    listEl.addEventListener('mousedown', (e) => e.preventDefault()); // the focus stays in the box
    listEl.addEventListener('click', (e) => {
      const row = e.target.closest && e.target.closest('.dbff-row');
      if (row) go(shownFields[Number(row.dataset.i)]);
    });
    (document.body || document.documentElement).appendChild(box);
  }

  /* Under the app's command bar, at the top right of the form; the list as
   * tall as the window allows. */
  function place() {
    const form = seen('[data-id="editFormRoot"]') || seen('#mainContent') || seen('[role="main"]');
    const bar = seen('[data-id="CommandBar"]') || seen('[data-lp-id^="commandbar-Form" i]');
    let top = 108;
    let right = 16;
    if (form) {
      const r = form.getBoundingClientRect();
      top = r.top + 10;
      right = Math.max(12, innerWidth - r.right + 16);
    } else if (bar) top = bar.getBoundingClientRect().bottom + 10;
    top = Math.max(8, Math.min(top, innerHeight - 260));
    box.style.top = top + 'px';
    box.style.right = right + 'px';
    listEl.style.maxHeight = Math.max(150, Math.min(380, innerHeight - top - 160)) + 'px';
  }

  async function open() {
    if (!onForm() || !live()) return;
    // The panel over the same corner gives way.
    const root = document.getElementById('dynaboost-root');
    if (root && root.classList.contains('db-open')) DB.closePanel();
    if (isOpen()) {
      input.focus();
      input.select();
      return;
    }
    const active = document.activeElement;
    back = active && active !== document.body ? active : null;
    build();
    box.classList.toggle('db-dark', DB.isDark());
    box.hidden = false;
    place();
    input.value = '';
    sel = 0;
    record = DB.page().etn + ':' + DB.page().id;
    fields = lastRead && lastRead.record === record ? lastRead.fields : null;
    slow = false;
    render();
    handle();
    watchRoot();
    input.focus();
    loadFields();
  }

  // The field it went to last: ringed till the box closes, then given the cursor.
  let found = null;

  function close(restore) {
    if (!isOpen()) return;
    box.hidden = true;
    unwatchRoot();
    window.postMessage({ source: SRC, op: 'unring' }, location.origin);
    const went = found;
    found = null;
    if (restore && went) {
      ask('focus', { name: went.name, control: went.control }, 2000);
      back = null;
    }
    const to = back;
    back = null;
    if (restore && to && to.isConnected) {
      try {
        to.focus({ preventScroll: true });
      } catch (e) {
        /* it takes no focus any more */
      }
    }
    handle();
  }

  /* What the box says instead of a list: working (busy) or failed (bad)
   * with DynaBoost's status icons; nothing to show (none) with the box's
   * own magnifier - nothing is working or waiting there. */
  function message(kind, title, sub) {
    listEl.textContent = '';
    msgEl.hidden = false;
    const icon = kind === 'none' ? MAG : DB.status && DB.status.html ? DB.status.html(kind) : '';
    msgEl.innerHTML = icon + '<div><b>' + esc(title) + '</b>' + (sub ? '<span>' + esc(sub) + '</span>' : '') + '</div>';
  }

  function render() {
    if (!box) return;
    if (!Array.isArray(fields)) {
      countEl.textContent = '';
      if (slow) message('busy', 'The form is still loading\u2026', 'Its fields show here as soon as it is ready.');
      else message('busy', 'Reading the form\u2026', '');
      return;
    }
    if (!fields.length) {
      countEl.textContent = '';
      message('none', 'This form has no fields', 'Nothing to go to here.');
      return;
    }
    const q = norm(input.value);
    const words = q.split(/\s+/).filter(Boolean);
    if (!q) shownFields = fields.slice();
    else {
      shownFields = fields
        .map((f, i) => ({ f: f, i: i, r: rank(f, q, words) }))
        .filter((x) => x.r >= 0)
        .sort((a, b) => a.r - b.r || a.i - b.i)
        .map((x) => x.f);
    }
    const total = fields.length + ' field' + (fields.length === 1 ? '' : 's');
    countEl.textContent = q ? shownFields.length + ' of ' + total : total;
    if (!shownFields.length) {
      input.removeAttribute('aria-activedescendant');
      message('none', 'No field matches \u201c' + input.value.trim() + '\u201d', 'Try its label or logical name \u2013 a part of it is enough.');
      return;
    }
    msgEl.hidden = true;
    msgEl.textContent = '';
    sel = Math.max(0, Math.min(sel, shownFields.length - 1));
    const terms = words.length > 1 ? [q].concat(words) : [q];
    listEl.innerHTML = shownFields
      .map((f, i) => {
        const where = placeText(f);
        return (
          '<li class="dbff-row" role="option" id="dynaboost-find-o' + i + '" data-i="' + i + '" aria-selected="' + (i === sel) + '">' +
          '<div class="dbff-l1"><span class="dbff-label">' + marked(f.label || f.name, terms) + '</span><code class="dbff-name">' + marked(f.name, terms) + '</code></div>' +
          '<div class="dbff-l2"><span class="dbff-where">' + esc(where) + '</span>' +
          (f.hidden ? '<span class="dbff-tag dbff-hid" title="Hidden on the form \u2013 God mode shows it when you go to it">Hidden</span>' : '') +
          (f.locked ? '<span class="dbff-tag" title="Read-only on the form">Locked</span>' : '') +
          '</div></li>'
        );
      })
      .join('');
    select(sel);
  }

  function select(i) {
    if (!shownFields.length) return;
    sel = Math.max(0, Math.min(i, shownFields.length - 1));
    listEl.querySelectorAll('.dbff-row[aria-selected="true"]').forEach((r) => r.setAttribute('aria-selected', 'false'));
    const row = listEl.querySelector('[data-i="' + sel + '"]');
    if (!row) return;
    row.setAttribute('aria-selected', 'true');
    input.setAttribute('aria-activedescendant', row.id);
    const top = row.offsetTop;
    const bottom = top + row.offsetHeight;
    if (top < listEl.scrollTop + 4) listEl.scrollTop = top - 4;
    else if (bottom > listEl.scrollTop + listEl.clientHeight - 4) listEl.scrollTop = bottom - listEl.clientHeight + 4;
  }

  function onBoxKey(e) {
    e.stopPropagation();
    if (e.key === 'Escape') {
      e.preventDefault();
      close(true);
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      select(sel + (e.key === 'ArrowDown' ? 1 : -1));
    } else if (e.key === 'PageDown' || e.key === 'PageUp') {
      e.preventDefault();
      select(sel + (e.key === 'PageDown' ? 8 : -8));
    } else if (e.key === 'Enter' && e.target === input) {
      e.preventDefault();
      if (shownFields.length && Array.isArray(fields)) go(shownFields[sel]);
    }
  }

  /* To the field: the box closes, the form goes there, a message says where
   * it is - and that it was hidden, if it was. */
  async function go(f) {
    if (!f || going) return;
    going = true;
    try {
      // A hidden field: God mode on - its gold frame shows the form is opened
      // up, and its \u00d7 puts the form back as it was before the search.
      let god = false;
      if (f.hidden && DB.isOn && !DB.isOn('god-mode')) {
        DB.toggle('god-mode');
        god = DB.isOn('god-mode');
        // God mode's first pass (its frame shows it) and the form's redraw,
        // before the form is asked to go there.
        if (god) {
          for (let n = 0; n < 25 && !document.getElementById('dynaboost-god-frame'); n++) await new Promise((r) => setTimeout(r, 120));
          await new Promise((r) => setTimeout(r, 400));
        }
      }
      const r = (await ask('goto', { name: f.name, control: f.control }, 7000)) || {};
      if (!r.ok) {
        DB.toast('Find field', r.error || 'The form did not go to ' + (f.label || f.name) + '.', true);
        return;
      }
      const where = placeText(f);
      const shown = god || DB.isOn('god-mode')
        ? f.hidden
          ? 'Hidden \u2013 God mode is on to show it. The \u00d7 on its gold frame puts the form back.'
          : ''
        : r.shown && r.shown.length
          ? 'It was hidden \u2013 shown for you.'
          : '';
      DB.toast(f.label || f.name, [where, shown].filter(Boolean).join('\n'));
      // Where it is on one line, that it was hidden on the next.
      const sub = DB.toastLayer().querySelector('.db-toast:last-child .db-toast-sub');
      if (sub && shown) sub.style.whiteSpace = 'pre-line';
      DynaBoost.saved('find-field');
      // The box stays: another field is one search away. The cursor back in it.
      if (isOpen()) {
        found = f;
        input.focus({ preventScroll: true });
      }
    } finally {
      going = false;
    }
  }

  /* While the box is open: the panel opening over it (its keys, the
   * toolbar icon) closes it - as opening the box closes the panel - and a
   * change of Appearance recolours it at once. The panel's root is made on
   * its first open: till then the body is watched for it. */
  let rootObs = null;
  let watched = null;
  function watchRoot() {
    const root = document.getElementById('dynaboost-root');
    const target = root || document.body;
    if (!target || target === watched) return;
    if (!rootObs) rootObs = new MutationObserver(rootChanged);
    rootObs.disconnect();
    watched = target;
    rootObs.observe(target, root ? { attributes: true, attributeFilter: ['class'] } : { childList: true });
  }
  function rootChanged() {
    if (!isOpen()) return;
    watchRoot();
    const root = document.getElementById('dynaboost-root');
    if (!root) return;
    if (root.classList.contains('db-open')) close(false);
    else box.classList.toggle('db-dark', DB.isDark());
  }
  function unwatchRoot() {
    if (rootObs) rootObs.disconnect();
    watched = null;
  }

  // ---------- keys, clicks and the page moving on ----------

  function onKey(e) {
    // Esc in the form while the box is open: the box closes (the box's own keys say so in it).
    if (e.key === 'Escape' && isOpen() && !box.contains(e.target) && !e.repeat) {
      close(true);
      return;
    }
    if (e.repeat || !opts.on || !opts.keys || !K) return;
    if (K.comboOf(e).combo !== opts.keys || !onForm() || !live()) return;
    if (K.leaveTo && K.leaveTo(e, opts.keys)) return;
    e.preventDefault();
    e.stopPropagation();
    if (isOpen()) close(true);
    else open();
  }

  // A click elsewhere leaves the box open - Esc or its \u00d7 closes it.
  function onDown() {}

  const onResize = () => (isOpen() ? place() : handle());
  // The app says another page: the handle follows at once.
  const onPage = (e) => {
    if (e.source === window && e.data && e.data.source === 'dynaboost-page') setTimeout(beat, 0);
  };

  // Put on again and again: the same one twice is still one.
  function listen() {
    window.addEventListener('keydown', onKey, true);
    document.addEventListener('mousedown', onDown, true);
    window.addEventListener('resize', onResize);
    window.addEventListener('message', onPage);
  }

  let tick = 0;
  function stop() {
    clearInterval(tick);
    tick = 0;
    unwatchRoot();
    window.removeEventListener('keydown', onKey, true);
    document.removeEventListener('mousedown', onDown, true);
    window.removeEventListener('resize', onResize);
    window.removeEventListener('message', onPage);
    if (box) box.remove();
    if (handleEl) handleEl.remove();
  }

  /* Each second: still alive, still a record form, the listeners still on
   * (Dynamics writes its page anew as it starts, which takes them off).
   * Off a record form it only puts the box and the handle away. */
  function beat() {
    if (!live()) {
      stop();
      return;
    }
    if (!onForm()) {
      if (isOpen()) close(false);
      if (handleEl && !handleEl.hidden) handleEl.hidden = true;
      return;
    }
    listen();
    if (isOpen()) {
      const root = document.getElementById('dynaboost-root');
      if (DB.page().etn + ':' + DB.page().id !== record || (root && root.classList.contains('db-open'))) close(false);
      else {
        watchRoot(); // a panel's root made anew
        box.classList.toggle('db-dark', DB.isDark());
      }
    }
    handle();
  }

  DB.register({
    id: 'find-field',
    name: 'Find field',
    group: 'Records',
    hosts: ['dynamics.com'],
    when: onForm,
    type: 'action',
    hidden: true,
    hint: 'Type a field\u2019s label or logical name and go straight to it',
    icon: ICON,
    onRun: open
  });

  DB.findField = { open: open };

  // Only on Dynamics 365, in the page itself.
  if (window.top !== window || !/\.dynamics\.com$/i.test(location.hostname)) return;

  addCtxAction();
  try {
    chrome.storage.local.get(STORE, (d) => applyOpts(d && d[STORE]));
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === 'local' && changes[STORE]) applyOpts(changes[STORE].newValue);
    });
  } catch (e) {
    /* DynaBoost reloaded meanwhile - the new copy takes over */
  }
  listen();
  tick = setInterval(beat, 1000);
})();
