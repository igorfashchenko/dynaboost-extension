/* DynaBoost - the Christmas look, a layer over the panel and the tabs: from
 * on until a release turns it off (SEASON below) - no dates - unless switched off in Settings
 * (dynaboost.season: false).
 *
 *   panel: a Santa hat on the D (the mark in the header), snow falling in
 *          the header, a string of lights twinkling under its gold line,
 *          snow on the footer's three buttons;
 *   tabs:  Santa's sleigh and two reindeer in gold line-art left of the
 *          header's links, and the same lights under the header.
 *
 * Nothing of the panel or a tab is changed: the decorations are elements of
 * their own (class db-xm), pointer-events none, put in by
 * DynaBoost.season.panel(root) at the end of core.js's ensureShell and
 * DynaBoost.season.tab(doc) at the end of code-view.js's themeTab, and
 * taken out again when the switch goes off. The panel's styles are the
 * [season] block of panel.css, a tab's are TAB_CSS below. Only opacity and
 * transform are animated (the compositor's work, no layout); a closed panel
 * is display: none, so nothing runs; prefers-reduced-motion stops it all.
 *
 * To take the layer out for good: this file, its lines in manifest.json and
 * in the three extension pages, the two hooks, the [season] block of
 * panel.css and the Christmas look line in settings.js.
 */
(function () {
  const DB = (window.DynaBoost = window.DynaBoost || {});
  if (DB.season) return;
  const KEY = 'dynaboost.season';

  // On until the owner says the season is over: a release sets this to false (the owner's word, not the calendar).
  const SEASON = true;
  let off = false; // switched off in Settings
  const on = () => SEASON && !off;

  const COLS = ['#e0445f', '#e3b04b', '#2e9d5b', '#4d8dff'];
  const SVG = 'http://www.w3.org/2000/svg';

  // A flat one, clear at its small size: its brim on the D's top edge, tilted as the D curves, the pompom over its round side.
  const HAT =
    '<svg viewBox="0 0 48 40" width="26" height="22" aria-hidden="true"><g transform="rotate(12 25 33)">' +
    '<path d="M11 31 C13 19 18.5 9.5 26.5 7.6 C30.5 6.7 33.8 8.6 34.6 12 C35.2 14.6 33.6 16.6 32.4 18 C34.8 21.6 36.8 26 38 31 Z" fill="#e53944"/>' +
    '<path d="M26.5 7.6 C21 12 18.6 21 18.4 31 L11 31 C13 19 18.5 9.5 26.5 7.6 Z" fill="#c42532"/>' +
    '<rect x="7.5" y="27.5" width="34" height="8.6" rx="4.3" fill="#ffffff"/>' +
    '<circle cx="34.4" cy="11.6" r="4.6" fill="#ffffff"/></g></svg>';

  // Santa's sleigh and two reindeer, in gold line-art as the header's golden arcs.
  const SLEIGH =
    '<svg viewBox="0 0 150 46" width="186" height="57" aria-hidden="true" fill="none" stroke="#e3b04b" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' +
    '<g id="db-xm-deer"><path d="M4 22 C6 18 12 17 18 18 C21 18.5 23 17 24 14"/>' +
    '<path d="M24 14 L27 12.5 L29 14 L26 15.5 Z" fill="#e3b04b"/>' +
    '<path d="M25 12.5 L24 8 M24 8 L21.5 6 M24 8 L26.5 5.5 M26.5 12 L28 8.5 M28 8.5 L30.5 7"/>' +
    '<path d="M4 22 C3 25 6 27 10 26 L16 25.5 C19 25 20 22 18 18"/>' +
    '<path d="M7 26 L4 32 M10 26 L12 32 M15 25.5 L19 30 M17 24 L22 27"/><path d="M4 22 L1 20"/></g>' +
    '<use href="#db-xm-deer" x="34" y="-3"/>' +
    '<path d="M28 18 C40 19 52 22 70 25" stroke-width="1"/>' +
    '<path d="M68 33 H112 C118 33 120 29 118 26"/>' +
    '<path d="M74 30 C71 22 76 17 84 17 H104 C108 17 110 20 109 24 L107 30 Z" fill="#e3b04b" fill-opacity=".18"/>' +
    '<path d="M78 30 L76 33 M102 30 L104 33"/>' +
    '<circle cx="92" cy="11" r="3.6"/><path d="M89 8.5 L95 6 L99 2.5"/><circle cx="99.5" cy="2.5" r="1.2" fill="#e3b04b"/>' +
    '<path d="M88 16 C88 13 96 13 96 16"/><path d="M99 17 C98 11 108 9 108 16"/>' +
    '<path d="M124 8 l1.2 2.6 2.6 1.2 -2.6 1.2 -1.2 2.6 -1.2 -2.6 -2.6 -1.2 2.6 -1.2 z" fill="#e3b04b" stroke="none"/>' +
    '<path d="M138 20 l.8 1.8 1.8 .8 -1.8 .8 -.8 1.8 -.8 -1.8 -1.8 -.8 1.8 -.8 z" fill="#e3b04b" stroke="none" opacity=".7"/>' +
    '<path d="M131 30 l.6 1.3 1.3 .6 -1.3 .6 -.6 1.3 -.6 -1.3 -1.3 -.6 1.3 -.6 z" fill="#e3b04b" stroke="none" opacity=".5"/></svg>';

  /* A string of lights `w` px long: a wire in scallops, a bulb under each,
   * one every `step` px, the colours in turn. */
  function lights(w, step) {
    const n = Math.max(1, Math.round(w / step));
    const s = w / n;
    let wire = 'M0 2';
    let bulbs = '';
    for (let i = 0; i < n; i++) {
      const mx = i * s + s / 2;
      wire += ' Q' + mx.toFixed(1) + ' 7 ' + ((i + 1) * s).toFixed(1) + ' 2';
      const c = COLS[i % COLS.length];
      bulbs +=
        '<g class="db-xm-b"><rect x="' + (mx - 1.3).toFixed(1) + '" y="3.6" width="2.6" height="2" rx=".5" fill="#7d8aa8"/>' +
        '<ellipse cx="' + mx.toFixed(1) + '" cy="8.4" rx="2.4" ry="3.2" fill="' + c + '"/>' +
        '<circle cx="' + mx.toFixed(1) + '" cy="8.4" r="5.5" fill="' + c + '" opacity=".2"/>' +
        '<ellipse cx="' + (mx - 0.8).toFixed(1) + '" cy="7.4" rx=".7" ry="1.1" fill="#fff" opacity=".6"/></g>';
    }
    return '<svg width="' + w + '" height="16" viewBox="0 0 ' + w + ' 16" aria-hidden="true"><path class="db-xm-wire" d="' + wire + '" fill="none" stroke-width="1.1"/>' + bulbs + '</svg>';
  }

  // A cap of snow `w` px wide: bumps along its top, a soft edge under it.
  function cap(w) {
    let d = 'M0 6';
    for (let x = 0; x < w; x += 12) d += ' Q' + (x + 3) + ' ' + (0.5 + (x % 2)) + ' ' + (x + 6) + ' 1.6 Q' + (x + 9) + ' 2.8 ' + Math.min(x + 12, w) + ' 1.4';
    d += ' L' + w + ' 3.5 Q' + (w + 1) + ' 9 ' + (w - 5) + ' 8 Q' + (w * 0.72).toFixed(1) + ' 10.5 ' + (w * 0.5).toFixed(1) + ' 8.4 Q' + (w * 0.25).toFixed(1) + ' 10.8 5 8.2 Q-1 9 0 4 Z';
    return '<svg width="' + w + '" height="11" viewBox="0 -.5 ' + w + ' 11" aria-hidden="true"><path class="db-xm-snowcap" d="' + d + '" stroke-width=".5"/></svg>';
  }

  const el = (doc, cls, html) => {
    const d = doc.createElement('div');
    d.className = 'db-xm ' + cls;
    if (html) d.innerHTML = html;
    return d;
  };

  // ---------- the panel ----------

  let P = null; // { root, panel, head, foot, mark, layer, hat, snow, lights, caps, ro, w }
  const FOOT = ['.db-thanks-btn', '.db-view', '.db-scope'];
  // The snowflakes in the header: where (%), how long a fall takes (s), when it starts.
  const FLAKES = [[8, 6, 0], [22, 9, -3], [35, 7, -5], [48, 11, -1], [60, 8, -6], [71, 10, -2], [83, 7, -4], [93, 12, -7], [15, 13, -8], [77, 9, -9]];

  function panelOn(root) {
    const panel = root.querySelector('.db-panel');
    const head = panel && panel.querySelector('.db-head');
    const foot = panel && panel.querySelector('.db-foot');
    const mark = head && head.querySelector('.db-head-mark');
    if (!head || !foot || !mark) return;
    const hat = el(document, 'db-xm-hat', HAT);
    const snow = el(document, 'db-xm-snow');
    for (const [x, dur, del] of FLAKES) {
      const i = document.createElement('i');
      i.style.left = x + '%';
      i.style.animationDuration = dur + 's';
      i.style.animationDelay = del + 's';
      i.style.setProperty('--db-xm-s', String(0.6 + (x % 5) / 10));
      snow.appendChild(i);
    }
    head.append(snow, hat);
    // The rest over the whole panel, from the root (the panel clips what leaves it, and is not moved).
    const layer = el(document, 'db-xm-layer');
    const string = el(document, 'db-xm-lights');
    layer.appendChild(string);
    const caps = FOOT.map(() => layer.appendChild(el(document, 'db-xm-cap')));
    root.appendChild(layer);
    P = { root, panel, head, foot, mark, layer, hat, snow, lights: string, caps, w: 0, raf: 0 };
    const again = () => {
      if (P && !P.raf) P.raf = requestAnimationFrame(place);
    };
    P.ro = new ResizeObserver(again);
    for (const n of [panel, head, foot].concat(FOOT.map((s) => foot.querySelector(s)).filter(Boolean))) P.ro.observe(n);
    again();
  }

  // Everything where it belongs - after the panel opens, and after a size changes.
  function place() {
    if (!P) return;
    P.raf = 0;
    const pr = P.panel.getBoundingClientRect();
    if (!pr.width) return;
    const rr = P.root.getBoundingClientRect();
    Object.assign(P.layer.style, { left: pr.left - rr.left + 'px', top: pr.top - rr.top + 'px', width: pr.width + 'px', height: pr.height + 'px' });
    // The brim on the D's top edge: 6 px into the 30 px mark, 8 px down.
    P.hat.style.left = P.mark.offsetLeft + 2 + 'px';
    P.hat.style.top = P.mark.offsetTop - 11.5 + 'px';
    const w = Math.round(pr.width);
    if (w !== P.w) {
      P.w = w;
      P.lights.innerHTML = lights(w, 37);
    }
    P.lights.style.top = P.head.getBoundingClientRect().bottom - pr.top - 4 + 'px';
    FOOT.forEach((sel, k) => {
      const b = P.foot.querySelector(sel);
      const c = P.caps[k];
      const r = b ? b.getBoundingClientRect() : null;
      // A button kept in its place but not shown (visibility: hidden - Show all where the panel has no tools) gets no cap.
      if (!r || !r.width || getComputedStyle(b).visibility === 'hidden') return (c.hidden = true);
      c.hidden = false;
      const cw = Math.round(r.width - 14);
      if (c.dataset.w !== String(cw)) {
        c.dataset.w = String(cw);
        c.innerHTML = cap(cw);
      }
      c.style.left = r.left - pr.left + 7 + 'px';
      c.style.top = r.top - pr.top - 4.5 + 'px';
    });
  }

  function panelOff() {
    if (!P) return;
    P.ro.disconnect();
    if (P.raf) cancelAnimationFrame(P.raf);
    for (const n of [P.hat, P.snow, P.layer]) n.remove();
    P = null;
  }

  let panelRoot = null;
  function panel(root) {
    panelRoot = root || panelRoot;
    if (!panelRoot) return;
    if (on() && !P) panelOn(panelRoot);
    else if (!on() && P) panelOff();
  }

  // ---------- the tabs ----------

  const TAB_CSS =
    '.db-xm{pointer-events:none}' +
    '.db-links>.db-xm-sleigh{position:absolute;right:100%;margin-right:26px;top:-12px;width:186px;height:57px;animation:db-xm-fly 9s ease-in-out infinite}' +
    '@keyframes db-xm-fly{0%,100%{transform:translate(0,0)}50%{transform:translate(-14px,-4px)}}' +
    '@media (max-width:1100px){.db-links>.db-xm-sleigh{display:none}}' +
    '.db-xm-tlights{left:0;right:0;height:16px;overflow:hidden}' +
    '.db-xm-wire{stroke:#97a5c6}html.db-dark .db-xm-wire{stroke:#5d6b8c}' +
    '.db-xm-b{animation:db-xm-tw 2.4s ease-in-out infinite}.db-xm-b:nth-of-type(3n){animation-delay:.8s}.db-xm-b:nth-of-type(3n+1){animation-delay:1.6s}' +
    '@keyframes db-xm-tw{0%,100%{opacity:1}50%{opacity:.4}}' +
    '@media (prefers-reduced-motion:reduce){.db-xm,.db-xm *{animation:none!important}}';

  const docs = new Set(); // the tabs given the look, to take it back when it is switched off

  function tabOn(doc) {
    const header = doc.querySelector('body > header');
    if (!header || !doc.head) return;
    if (!doc.getElementById('db-xm-css')) {
      const st = doc.createElement('style');
      st.id = 'db-xm-css';
      st.textContent = TAB_CSS;
      doc.head.appendChild(st);
    }
    docs.add(doc);
    // A tab that writes its body again gets them again.
    const links = header.querySelector('.db-links');
    if (links && !links.querySelector('.db-xm-sleigh')) links.insertBefore(el(doc, 'db-xm-sleigh', SLEIGH), links.firstChild);
    if (doc.body.querySelector(':scope > .db-xm-tlights')) return;
    // The lights under the header, out of the page's flow: with a header
    // that stays on top they stay with it, else they scroll with the page.
    const string = el(doc, 'db-xm-tlights', lights(3000, 40));
    doc.body.appendChild(string);
    const win = doc.defaultView;
    const put = () => {
      if (!string.isConnected) return;
      if (!header.isConnected) return string.remove();
      const cs = win.getComputedStyle(header);
      const stuck = cs.position === 'sticky' || cs.position === 'fixed';
      const b = header.getBoundingClientRect().bottom;
      string.style.position = stuck ? 'fixed' : 'absolute';
      string.style.top = (stuck ? b : b + win.scrollY) - 3 + 'px';
      string.style.zIndex = String((parseInt(cs.zIndex, 10) || 5) + 1);
    };
    put();
    // Moved a frame later, not inside the observer's own call: a change made
    // there is what Chrome reports as "ResizeObserver loop completed".
    let frame = 0;
    const later = () => {
      if (!frame)
        frame = win.requestAnimationFrame(() => {
          frame = 0;
          put();
        });
    };
    try {
      new win.ResizeObserver(later).observe(header);
    } catch (e) {
      /* no observer there - the place it was given stays */
    }
  }

  function tabOff(doc) {
    for (const n of doc.querySelectorAll('.db-xm, #db-xm-css')) n.remove();
    docs.delete(doc);
  }

  function tab(doc) {
    if (!doc || !doc.documentElement) return;
    try {
      if (on()) tabOn(doc);
      else tabOff(doc);
    } catch (e) {
      /* a tab that is closing - nothing to decorate */
    }
  }

  // ---------- the switch ----------

  function apply() {
    panel();
    for (const doc of Array.from(docs)) {
      if (!doc.defaultView) docs.delete(doc);
      else tab(doc);
    }
    // An extension page (Settings, the help, Edit flow) is a tab of its own.
    if (location.protocol === 'chrome-extension:') tab(document);
  }

  try {
    chrome.storage.local.get(KEY, (data) => {
      off = !!data && data[KEY] === false;
      apply();
    });
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== 'local' || !(KEY in changes)) return;
      off = changes[KEY].newValue === false;
      apply();
    });
  } catch (e) {
    /* the extension was reloaded - this page keeps what it has */
  }

  DB.season = { panel: panel, tab: tab, on: on };
})();
