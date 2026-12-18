/* DynaBoost - the Settings page (src/settings.html), opened by the gear in
 * the panel's header: settings.html?theme=dark|light[#<setting>]. There is
 * one Settings tab - the gear brings an open one to the front
 * (background.js, DB_OPEN_SETTINGS).
 *
 * Laid out as the Power Platform admin center's Features page: the sections
 * on the left, the settings in two columns (one on a narrow window), each a
 * title, a plain line of what it does with Learn more (the help at that
 * tool) and the control under it. The header is every DynaBoost tab's.
 *
 * Every change is saved at once in chrome.storage.local, and every page and
 * tab takes it from there at once:
 *   dynaboost.features   the Automatic switches - { id: on }; absent = the
 *                        tool's default (AUTO below)
 *   dynaboost.theme      { mode: 'light' | 'dark', fixed: true } = always
 *                        that mode; no key = Auto (as the browser, or the page)
 *   dynaboost.panelKeys  the keys that open and close the panel; absent =
 *                        Alt + Shift + D, '' = none
 *   dynaboost.findField  { on, keys, panel, formMag } - Find field
 *   dynaboost.present    { laser: { on, keys }, spot: { on, keys, r } } -
 *                        presenting.js
 *   dynaboost.season     false = the Christmas look off (season.js); absent = on
 * A change made elsewhere - the panel, another window - shows here at once
 * too. The page is light or dark as Appearance says; in Auto as the panel it
 * was opened from (?theme=: as the browser, or dark on a dark site), then as
 * the browser when that changes. #<setting> in the address (the help's Open
 * in Settings, Find field's magnifier) takes the page there - only when it
 * is out of view - and rings it in gold for a moment; the address then
 * drops it, so the same setting asked for again is a change background.js
 * can make (a hashchange). No element has such an id, so the browser does
 * not jump there by itself first.
 */
(function () {
  const K = window.DynaBoostKeys;
  const params = new URLSearchParams(location.search);
  const browserDark = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : null;
  const browserMode = () => (browserDark && browserDark.matches ? 'dark' : 'light');

  const FEATURES = 'dynaboost.features';
  const THEME = 'dynaboost.theme';
  const PANEL_KEYS = 'dynaboost.panelKeys';
  const FIND = 'dynaboost.findField';
  const PRESENT = 'dynaboost.present';
  const SEASON = 'dynaboost.season'; // false: the Christmas look off (season.js)

  // The Automatic switches and their defaults - as each tool registers it.
  const AUTO = {
    'open-all': true,
    'open-objects': false,
    'auto-advanced': true,
    'column-defaults': true,
    'lower-schema': false,
    'component-names': false,
    'ctrl-save': false,
    'copy-code': false,
    'copy-choices': false,
    'panel-scroll': true,
    'xslt-fix': true
  };
  // Spotlight's size, as presenting.js keeps it (its radius, px).
  const R_MIN = 50;
  const R_MAX = 420;
  const R_DEFAULT = 150;
  // The four tools with keys, by the names a refused combination gives.
  const TOOLS = ['panel', 'find', 'laser', 'spot'];
  // What a tool's keys do, for the line under keys the browser or a field has too.
  const DOES = { panel: 'opens DynaBoost', find: 'opens Find field', laser: 'turns the laser pointer on and off', spot: 'turns the spotlight on and off' };
  const NAMES = { panel: 'Open DynaBoost', find: 'Find field', laser: 'Laser pointer', spot: 'Spotlight' };
  // Keys that can be cleared: '' means "no keys" there. The pointers have
  // their switch for that.
  const CLEARABLE = { panel: true, find: true };

  // What is in storage, by key - kept in step by storage.onChanged.
  const S = {};

  // ---------- reading the settings ----------

  const isOn = (id) => (S[FEATURES] && id in S[FEATURES] ? !!S[FEATURES][id] : AUTO[id]);

  // Auto's mode for this page: the panel's that opened it (it knows the
  // site), until the browser changes its own. A page opened while Light or
  // Dark was set has only the browser to go by.
  let autoMode = /^(dark|light)$/.test(params.get('theme')) ? params.get('theme') : browserMode();
  // ?tour=2.44 - opened from the panel's tour of what is new: a bar on top and
  // marks on the settings that are new, or came here from the panel.
  const TOUR = /^\d+\.\d+$/.test(params.get('tour') || '') ? params.get('tour') : '';
  const NEW_IN = {
    '2.45': {
      fresh: ['xslt-fix'],
      moved: [],
      steps: [
        ['xslt-fix', 'Classic pages work again · New', 'Old dashboards work again: Chrome and Edge took XSLT out, and the classic dashboard and form editors, the legacy Advanced Find, classic workflows’ conditions, Bulk Record Deletion and the report viewer opened empty. This gives it back to those pages – on out of the box. A page already open: reload it.'],
        ['find-field', 'Find field · The form’s magnifier', 'The magnifier at the right edge of a form is off now. Tick Magnifier on the form if you want it back; Ctrl + Shift + F and the panel’s magnifier work as before.']
      ],
      bar: '<b>New in 2.45</b> <b>Classic pages work again</b> – the classic dashboard and form editors open again in Chrome and Edge. <b>Find field</b>: the magnifier on the form is off – switch it on here if you want it.'
    },
    '2.44': {
      fresh: ['panel-keys', 'find-field', 'season'],
      moved: ['appearance', 'panel-scroll', 'ctrl-save', 'power-apps', 'presenting'],
      steps: [
        ['panel-keys', 'Open DynaBoost · New', 'Alt + Shift + D opens and closes the panel on any page – even while you type in a field. Edit sets keys of your own; × clears them.'],
        ['appearance', 'Appearance · From the panel', 'Light, Dark or Auto – this was the moon in the panel’s header. Every page and tab follows at once.'],
        ['season', 'Christmas look · New', 'A Santa hat on the D, lights and snow in the panel, a sleigh in every tab. Switch it off here if you like.'],
        ['panel-scroll', 'Keep panel position · From the panel', 'One of the panel’s Automatic switches: come back to the tab, and a table or column panel is where you left it.'],
        ['find-field', 'Find field · New', 'On a record, Ctrl + Shift + F finds a field by its label or name and takes you there. Switch it off, change its keys, choose its magnifiers.'],
        ['ctrl-save', 'Ctrl+S saves · From the panel', 'Ctrl+S presses Save in the maker portal’s panel you have open – and now in the classic dashboard and form designers too.'],
        ['power-apps', 'Power Apps · From the panel', 'The switches for the maker portal’s pages and designers – Open on All, Open advanced options, Column defaults and the rest – each in one plain line; Learn more opens its help.'],
        ['presenting', 'Presenting · From the panel', 'The Laser pointer and the Spotlight, with their keys – they were a window in the panel.']
      ],
      bar: '<b>New in 2.44</b> Everything you set once is here now. <b>New:</b> the keys that open DynaBoost – Alt + Shift + D out of the box – Find field and the Christmas look. <b>From the panel:</b> Light, Dark or Auto (the moon), Keep panel position, Ctrl+S saves, the switches for the maker portal, the Laser pointer and the Spotlight.'
    }
  };
  const MARKS = NEW_IN[TOUR] || null;
  const mark = (id) => (!MARKS ? null : MARKS.fresh.includes(id) ? el('span', 'nw', 'New') : MARKS.moved.includes(id) ? el('span', 'mv', 'From the panel') : null);

  // What Appearance shows: 'light', 'dark' or 'auto'. The panel's old moon
  // ({ mode, browser }) still holds while the browser is in the mode it was
  // clicked in.
  function theme() {
    const t = S[THEME];
    const ok = (m) => m === 'light' || m === 'dark';
    if (t && ok(t.mode) && t.fixed) return t.mode;
    if (t && ok(t.mode) && ok(t.browser) && t.browser === browserMode()) return t.mode;
    return 'auto';
  }
  const pageDark = () => (theme() === 'auto' ? autoMode === 'dark' : theme() === 'dark');

  function find() {
    const v = S[FIND] && typeof S[FIND] === 'object' ? S[FIND] : {};
    const flag = (x, d) => (typeof x === 'boolean' ? x : d);
    return {
      on: flag(v.on, true),
      keys: typeof v.keys === 'string' ? v.keys : K.DEFAULTS.find,
      panel: flag(v.panel, true),
      // The form's magnifier: off unless switched on here (formMag - the old "form" is not read: off for everyone from 2.45).
      formMag: flag(v.formMag, false)
    };
  }

  // As presenting.js reads it: keys never empty, the size in its range.
  function present() {
    const v = S[PRESENT] && typeof S[PRESENT] === 'object' ? S[PRESENT] : {};
    const c = { laser: { on: false, keys: K.DEFAULTS.laser }, spot: { on: false, keys: K.DEFAULTS.spot, r: R_DEFAULT } };
    for (const t of ['laser', 'spot']) {
      const x = v[t] || {};
      c[t].on = !!x.on;
      if (typeof x.keys === 'string' && x.keys) c[t].keys = x.keys;
    }
    const r = Number(v.spot && v.spot.r);
    if (r >= R_MIN && r <= R_MAX) c.spot.r = r;
    return c;
  }

  function keysOf(tool) {
    if (tool === 'panel') return typeof S[PANEL_KEYS] === 'string' ? S[PANEL_KEYS] : K.DEFAULTS.panel;
    if (tool === 'find') return find().keys;
    return present()[tool].keys;
  }

  // ---------- saving them ----------

  function store(key, value) {
    if (value === undefined) delete S[key];
    else S[key] = value;
    try {
      if (value === undefined) chrome.storage.local.remove(key);
      else chrome.storage.local.set({ [key]: value });
    } catch (e) {
      /* the extension was reloaded - this page goes with it */
    }
    refresh();
  }

  const setFeature = (id, on) => store(FEATURES, Object.assign({}, S[FEATURES], { [id]: on }));
  const setTheme = (mode) => store(THEME, mode === 'auto' ? undefined : { mode: mode, fixed: true });
  const setFind = (field, value) => store(FIND, Object.assign(find(), { [field]: value }));
  function setPresent(tool, field, value) {
    const p = present();
    p[tool][field] = value;
    store(PRESENT, p);
  }
  function setKeys(tool, combo) {
    if (tool === 'panel') store(PANEL_KEYS, combo);
    else if (tool === 'find') setFind('keys', combo);
    else setPresent(tool, 'keys', combo);
  }

  // ---------- the look ----------

  const svg = (d, vb, w) =>
    '<svg viewBox="0 0 ' + (vb || 24) + ' ' + (vb || 24) + '" fill="none" stroke="currentColor" stroke-width="' + (w || 1.7) +
    '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
  // The sections' icons, drawn as the help's.
  const ICON = {
    general: svg('<circle cx="10" cy="10" r="2.5"/><path d="M16.2 11.9c.1-.6.1-1.2 0-1.8l1.6-1.3-1.6-2.8-2 .7a6 6 0 0 0-1.6-.9L12.3 3H9.1l-.3 2a6 6 0 0 0-1.6.9l-2-.7-1.6 2.8 1.6 1.3c-.1.6-.1 1.2 0 1.8l-1.6 1.3 1.6 2.8 2-.7c.5.4 1 .7 1.6.9l.3 2h3.2l.3-2c.6-.2 1.1-.5 1.6-.9l2 .7 1.6-2.8-1.6-1.3Z"/>', 20, 1.4),
    forms: svg('<rect x="5" y="3.5" width="14" height="17" rx="2"/><path d="M8.5 8.5h7M8.5 12h7M8.5 15.5h4"/>'),
    'power-apps': svg('<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>'),
    presenting: svg('<rect x="3.5" y="4" width="17" height="11.5" rx="1.8"/><path d="M12 15.5V20M8.5 20h7"/><circle cx="12" cy="9.8" r="2.2"/>')
  };
  const I = {
    ext: svg('<path d="M9.5 2.5h4v4M13.5 2.5 8 8M12 9.5v3a1 1 0 0 1-1 1H3.5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h3"/>', 16, 1.4),
    pen: svg('<path d="M10.8 2.8a1.4 1.4 0 0 1 2 2L5.5 12.1l-2.8.7.7-2.8 7.4-7.2Z"/><path d="m9.6 4 2.4 2.4"/>', 16, 1.4),
    x: svg('<path d="m4.5 4.5 7 7M11.5 4.5l-7 7"/>', 16, 1.5),
    reset: svg('<path d="M3.3 8.4a4.8 4.8 0 1 0 1.5-3.9L3 6.2"/><path d="M3 2.9v3.3h3.3"/>', 16, 1.4),
    sun: svg('<circle cx="8" cy="8" r="2.8"/><path d="M8 1.6v1.3M8 13.1v1.3M1.6 8h1.3M13.1 8h1.3M3.5 3.5l.9.9M11.6 11.6l.9.9M3.5 12.5l.9-.9M11.6 4.4l.9-.9"/>', 16, 1.4),
    moon: svg('<path d="M13.2 10.1A5.6 5.6 0 0 1 5.9 2.8a5.6 5.6 0 1 0 7.3 7.3Z"/>', 16, 1.4),
    auto: svg('<circle cx="8" cy="8" r="5.6"/><path d="M8 2.4v11.2a5.6 5.6 0 0 0 0-11.2Z" fill="currentColor"/>', 16, 1.4),
    flask: svg('<path d="M6 2.2h4M6.6 2.2v4.1L3.1 12.4a.9.9 0 0 0 .8 1.4h8.2a.9.9 0 0 0 .8-1.4L9.4 6.3V2.2M4.6 10h6.8"/>', 16, 1.3)
  };
  // The checkbox's tick: white on the blue box, in both modes.
  const TICK = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 12' fill='none' stroke='%23fff' stroke-width='1.6' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m2.6 6.2 2.2 2.2 4.6-4.8'/%3E%3C/svg%3E\")";

  const CSS =
    '*{box-sizing:border-box}' +
    'body{margin:0;font:14px/1.55 "Segoe UI",system-ui,sans-serif;color:var(--dbc-fg-10224e);background:var(--dbc-bg-fff)}' +
    // The header as the help's: the mark, the title with the version, a line
    // under it; it stays on top while the page scrolls (--hh: its height).
    'header{padding:18px 28px 16px}' +
    'body>header{position:sticky;top:0;z-index:20;transition:box-shadow .2s}' +
    'body>header.scrolled{box-shadow:0 2px 10px rgba(16,34,78,.08)}' +
    'html.db-dark body>header.scrolled{box-shadow:0 2px 12px rgba(0,0,0,.45)}' +
    'header .top{display:flex;align-items:center;gap:14px}' +
    'header .mark{width:34px;height:34px;border-radius:7px;flex:none}' +
    'header h1 .ver{margin-left:8px;font-size:12.5px;font-weight:400;color:var(--dbc-fg-56637f)}' +
    // The navigation's ground runs the page's whole length.
    '.wrap{display:grid;grid-template-columns:232px minmax(0,1fr);align-items:start;background:linear-gradient(to right,var(--dbc-bg-f5f7fc) 231px,var(--dbc-bg-dde3f0) 231px 232px,transparent 232px)}' +
    // The sections, on the left: a gold marker on the one you are reading.
    'nav{position:sticky;top:var(--hh,0px);height:calc(100vh - var(--hh,0px));overflow:auto;padding:18px 12px}' +
    'nav a{position:relative;display:flex;align-items:center;gap:12px;height:40px;margin:0 0 2px;padding:0 12px;border-radius:6px;color:var(--dbc-fg-10224e);text-decoration:none;font-size:14px}' +
    'nav a svg{width:20px;height:20px;flex:none;color:var(--dbc-fg-56637f)}' +
    'nav a:hover{background:var(--dbc-bg-eef2f9)}' +
    'nav a.sub{height:32px;padding-left:44px;font-size:13.5px;color:var(--dbc-fg-56637f)}' +
    'nav a.cur{font-weight:600}' +
    'nav a.on{background:var(--dbc-bg-e6ebf5);color:var(--dbc-fg-10224e);font-weight:600}' +
    'nav a.on svg,nav a.cur svg{color:var(--dbc-fg-1e6bff)}' +
    'nav a.on::before{content:"";position:absolute;left:0;top:10px;bottom:10px;width:3px;border-radius:2px;background:var(--dbc-bg-e3b04b)}' +
    'nav a.sub.on::before{top:8px;bottom:8px}' +
    'main{min-width:0;padding:24px 44px 96px}' +
    '.cols{display:flex;gap:64px;align-items:flex-start;max-width:1180px}' +
    '.col{flex:1;min-width:0}' +
    // A section's header as the help's: a blue line icon and the name.
    'section{margin:0 0 40px;scroll-margin-top:calc(var(--hh,0px) + 18px)}' +
    'section>h2{display:flex;align-items:center;gap:10px;margin:0;font-size:21px;line-height:1.3}' +
    'section>h2 svg{width:22px;height:22px;flex:none;color:var(--dbc-fg-1e6bff)}' +
    'section>h3{margin:24px 0 0;font-size:14px;line-height:20px;font-weight:600;color:var(--dbc-fg-56637f);scroll-margin-top:calc(var(--hh,0px) + 18px)}' +
    // A setting: its title (a quiet site after it), what it does, the control
    // under it. The padding leaves room for the gold ring.
    '.it{margin:12px -12px 0;padding:8px 12px 10px;border-radius:8px;scroll-margin-top:calc(var(--hh,0px) + 24px)}' +
    'h2+.it{margin-top:10px}' +
    'h3+.it{margin-top:4px}' +
    // The first setting of a section or a group is shown with its heading.
    'h2+.it{scroll-margin-top:calc(var(--hh,0px) + 64px)}' +
    'h3+.it{scroll-margin-top:calc(var(--hh,0px) + 62px)}' +
    '.it.ring{animation:db-ring 2.6s ease-out}' +
    '@keyframes db-ring{0%,55%{box-shadow:0 0 0 2px var(--dbc-bd-e3b04b);background:var(--dbc-bg-fff8e8)}100%{box-shadow:0 0 0 2px transparent;background:transparent}}' +
    '@media (prefers-reduced-motion:reduce){.it.ring{animation-timing-function:steps(1,end)}}' +
    '.t{display:flex;align-items:center;flex-wrap:wrap;min-height:22px;font-size:14px;line-height:20px;font-weight:600}' +
    '.site{margin-left:10px;padding-left:10px;border-left:1px solid var(--dbc-bd-c6d0e4);font-size:12.5px;line-height:14px;font-weight:400;color:var(--dbc-fg-56637f)}' +
    '.pv{display:inline-flex;align-items:center;gap:4px;height:20px;margin-left:10px;padding:0 6px;border:1px solid var(--dbc-bd-97a5c6);border-radius:3px;font-size:12px;line-height:18px;font-weight:400;color:var(--dbc-fg-56637f)}' +
    '.pv svg{width:12px;height:12px}' +
    // What is new, from the tour: gold
    '.nw,.mv{display:inline-flex;align-items:center;height:19px;margin-left:10px;padding:0 7px;border-radius:10px;font-size:10.5px;line-height:19px;font-weight:700;letter-spacing:.06em;text-transform:uppercase}' +
    '.nw{background:var(--dbc-bg-e3b04b);color:var(--dbc-fg-10224e)}.mv{border:1px solid var(--dbc-bd-e3b04b);color:var(--dbc-fg-9a6a12);line-height:17px}' +
    'h2 .nw,h2 .mv{vertical-align:3px}' +
    '.tourbar{position:relative;margin:0 0 22px;padding:12px 44px 12px 16px;border:1px solid var(--dbc-bd-e3b04b);border-left-width:4px;border-radius:8px;background:var(--dbc-bg-fff8e8);color:var(--dbc-fg-10224e);font-size:14px;line-height:21px}' +
    '.tourbar b{color:var(--dbc-fg-9a6a12)}.tourbar>b:first-child{display:block;margin-bottom:2px;color:var(--dbc-fg-9a6a12);font-size:12px;letter-spacing:.1em;text-transform:uppercase}' +
    // the tour through Settings: the setting ringed, a card beside it
    '.tspot{position:relative;z-index:1;border-radius:8px;box-shadow:0 0 0 2px var(--dbc-bd-e3b04b),0 0 0 7px rgba(227,176,75,.28);background:var(--dbc-bg-fff8e8)}' +
    'h2.tspot{padding:2px 8px;margin-left:-8px;margin-right:-8px}' +
    '.tt{position:fixed;z-index:50;box-sizing:border-box;padding:14px 16px 12px;border:1px solid var(--dbc-bd-dde3f0);border-top:3px solid var(--dbc-bd-e3b04b);border-radius:10px;background:var(--dbc-bg-fff);color:var(--dbc-fg-10224e);box-shadow:0 14px 40px rgba(16,34,78,.22);font-size:13.5px;line-height:20px}' +
    'html.db-dark .tt{box-shadow:0 14px 40px rgba(0,0,0,.55)}' +
    '.tk{color:var(--dbc-fg-9a6a12);font-size:11px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;margin-bottom:4px;padding-right:28px}' +
    '.th{display:block;font-size:15px;margin-bottom:4px}.tp{margin:0 0 12px;color:var(--dbc-fg-3d4a66)}' +
    '.tx{position:absolute;top:8px;right:8px;width:26px;height:26px;border:0;border-radius:6px;background:transparent;color:var(--dbc-fg-56637f);font-size:18px;line-height:24px;cursor:pointer}.tx:hover{background:var(--dbc-bg-eef2f9)}' +
    '.tr{display:flex;align-items:center;gap:8px}.tr button{height:30px;padding:0 12px;border:1px solid var(--dbc-bd-c6d0e4);border-radius:7px;background:var(--dbc-bg-fff);color:var(--dbc-fg-10224e);font:inherit;font-weight:600;cursor:pointer}' +
    '.tr button.go{border-color:var(--dbc-bd-e3b04b);background:var(--dbc-bg-e3b04b);color:var(--dbc-fg-10224e)}.tr button:hover{box-shadow:0 0 0 3px rgba(227,176,75,.25)}' +
    '.tdots{display:flex;gap:4px;margin-right:auto}.tdots i{width:6px;height:6px;border-radius:50%;background:var(--dbc-bg-c6d0e4)}.tdots i.on{background:var(--dbc-bg-e3b04b)}' +
    '.tbx{position:absolute;top:8px;right:8px;width:26px;height:26px;border:0;border-radius:6px;background:transparent;color:var(--dbc-fg-9a6a12);font-size:18px;line-height:24px;cursor:pointer}.tbx:hover{background:var(--dbc-bg-fdf1d6)}' +
    '.d{margin-top:2px;font-size:14px;line-height:20px;color:var(--dbc-fg-3d4a66);text-wrap:pretty}' +
    // Learn more never stands alone on a line: the last word goes with it.
    '.lmw{white-space:nowrap}' +
    '.lm{color:var(--dbc-fg-1e6bff);text-decoration:underline;text-underline-offset:2px;border-radius:2px}' +
    '.lm:hover{color:var(--dbc-fg-1e4fb8);text-decoration-thickness:2px}' +
    '.lm svg{width:12px;height:12px;margin-left:4px;vertical-align:-1px}' +
    '.c{margin-top:8px;display:flex;flex-direction:column;align-items:flex-start;gap:4px}' +
    '.it.off .dim{opacity:.5}' +
    // Focus rings for the keyboard.
    'a:focus-visible,button:focus-visible,input:focus-visible{outline:2px solid var(--dbc-bd-1e6bff);outline-offset:2px}' +
    // A switch: Fluent's, with On or Off after it.
    '.sw{display:inline-flex;align-items:center;gap:8px;min-height:28px;padding:0;border:0;border-radius:4px;background:none;color:var(--dbc-fg-10224e);font:inherit;font-size:14px;line-height:20px;cursor:pointer}' +
    '.sw .tr{position:relative;flex:none;width:40px;height:20px;border:1px solid var(--dbc-bd-56637f);border-radius:10px;transition:background-color .15s,border-color .15s}' +
    '.sw .tr i{position:absolute;top:2px;left:2px;width:14px;height:14px;border-radius:50%;background:var(--dbc-bg-56637f);transition:left .15s}' +
    '.sw:hover .tr{border-color:var(--dbc-bd-3d4a66)}' +
    '.sw:hover .tr i{background:var(--dbc-bg-3d4a66)}' +
    '.sw[aria-checked="true"] .tr{background:var(--dbc-bg-1e6bff);border-color:transparent}' +
    '.sw[aria-checked="true"] .tr i{left:22px;color:var(--dbc-fg-fff);background:currentColor}' +
    '.sw[aria-checked="true"]:hover .tr{background:var(--dbc-bg-155ee0)}' +
    // A checkbox: a real one, drawn as Fluent's.
    '.cb{display:inline-flex;align-items:center;gap:8px;min-height:28px;font-size:14px;line-height:20px;cursor:pointer}' +
    '.cb input{-webkit-appearance:none;appearance:none;flex:none;width:16px;height:16px;margin:0;border:1px solid var(--dbc-bd-56637f);border-radius:3px;background:var(--dbc-bg-fff) center/12px 12px no-repeat;cursor:pointer}' +
    '.cb:hover input{border-color:var(--dbc-bd-3d4a66)}' +
    '.cb input:checked{background-color:var(--dbc-bg-1e6bff);border-color:transparent;background-image:' + TICK + '}' +
    '.cb input:checked:hover{background-color:var(--dbc-bg-155ee0)}' +
    // A row under a switch: a short label, then the control.
    '.row{display:flex;align-items:center;flex-wrap:wrap;gap:8px;min-height:32px;font-size:14px}' +
    '.lab{flex:none;width:40px;color:var(--dbc-fg-56637f);font-size:13.5px}' +
    // Keys: key caps, Edit and Clear.
    '.combo{display:inline-flex;align-items:center;gap:4px}' +
    '.combo i{font-style:normal;font-size:12px;color:var(--dbc-fg-56637f)}' +
    'kbd{display:inline-block;min-width:24px;height:24px;padding:0 7px;border:1px solid var(--dbc-bd-c6d0e4);border-bottom-width:2px;border-radius:4px;background:var(--dbc-bg-f5f7fc);color:var(--dbc-fg-10224e);font:600 12px/21px "Segoe UI",system-ui,sans-serif;text-align:center}' +
    '.none{color:var(--dbc-fg-56637f)}' +
    '.acts{display:inline-flex;align-items:center;gap:2px;margin-left:10px}' +
    '.sb{display:inline-flex;align-items:center;gap:5px;height:26px;padding:0 8px 0 6px;border:0;border-radius:4px;background:none;color:var(--dbc-fg-10224e);font:inherit;font-size:13px;cursor:pointer}' +
    '.sb:hover{background:var(--dbc-bg-eef2f9)}' +
    '.sb svg{width:15px;height:15px;flex:none}' +
    '.sb.ico{width:26px;padding:0;justify-content:center;color:var(--dbc-fg-56637f)}' +
    '.sb.ico:hover{color:var(--dbc-fg-10224e)}' +
    '.sb.ico svg{width:14px;height:14px}' +
    '.sb.reset{color:var(--dbc-fg-56637f)}' +
    '.sb.reset:hover{color:var(--dbc-fg-10224e)}' +
    '.rec{display:inline-flex;align-items:center;gap:4px;min-width:176px;height:30px;padding:0 10px;border:1px dashed var(--dbc-bd-1e6bff);border-radius:6px;background:var(--dbc-bg-f5f8ff);color:var(--dbc-fg-56637f);font-size:13px;cursor:default}' +
    '.rec:focus{outline:none;border-style:solid;box-shadow:0 0 0 1px var(--dbc-bd-1e6bff)}' +
    '.hint{font-size:12.5px;color:var(--dbc-fg-56637f)}' +
    '.why{margin:0 0 2px 48px;font-size:13px;line-height:18px;color:var(--dbc-fg-a11a1a)}' +
    '.why:empty{display:none}' +
    '.note{margin:0 0 2px 48px;font-size:12.5px;line-height:18px;color:var(--dbc-fg-56637f)}' +
    '.note:empty{display:none}' +
    '.done{display:inline-flex;margin-left:6px;transition:opacity .4s}' +
    '.done.out{opacity:0}' +
    // Appearance: three buttons as one.
    '.seg{display:inline-flex}' +
    '.seg button{position:relative;display:inline-flex;align-items:center;gap:7px;height:32px;margin:0 0 0 -1px;padding:0 14px;border:1px solid var(--dbc-bd-c6d0e4);background:var(--dbc-bg-fff);color:var(--dbc-fg-10224e);font:inherit;font-size:14px;cursor:pointer}' +
    '.seg button:first-child{margin-left:0;border-radius:4px 0 0 4px}' +
    '.seg button:last-child{border-radius:0 4px 4px 0}' +
    '.seg button svg{width:15px;height:15px;flex:none;color:var(--dbc-fg-56637f)}' +
    '.seg button:hover{z-index:1;background:var(--dbc-bg-eef2f9)}' +
    '.seg button[aria-checked="true"]{z-index:2;border-color:var(--dbc-bd-1e6bff);background:var(--dbc-bg-e9f1ff);color:var(--dbc-fg-1e6bff)}' +
    '.seg button[aria-checked="true"] svg{color:var(--dbc-fg-1e6bff)}' +
    '.seg button:focus-visible{z-index:3}' +
    // Spotlight's size: Fluent's slider.
    '.sl{-webkit-appearance:none;appearance:none;width:180px;height:20px;margin:0;padding:0;border:0;background:transparent;cursor:pointer}' +
    '.sl::-webkit-slider-runnable-track{height:4px;border-radius:2px;background:linear-gradient(to right,var(--dbc-bg-1e6bff) var(--p,30%),var(--dbc-bg-c6d0e4) var(--p,30%))}' +
    '.sl::-webkit-slider-thumb{-webkit-appearance:none;appearance:none;width:18px;height:18px;margin-top:-7px;border:5px solid var(--dbc-bd-1e6bff);border-radius:50%;background:var(--dbc-bg-fff)}' +
    '.sl:hover::-webkit-slider-thumb{border-color:var(--dbc-bd-155ee0)}' +
    '.sl:focus-visible{outline-offset:4px;border-radius:4px}' +
    '.val{min-width:52px;margin-left:4px;color:var(--dbc-fg-56637f);font-size:13.5px}' +
    // One column below 1100 px - the sections in the navigation's order;
    // below 760 px the navigation goes above them, in one line.
    '@media (max-width:1100px){.cols{flex-direction:column;gap:0;max-width:760px}.col{display:contents}' +
    '[data-at=general]{order:1}[data-at=forms]{order:2}[data-at=power-apps]{order:3}[data-at=presenting]{order:4}}' +
    '@media (max-width:760px){header{padding:14px 16px 12px}header h1{padding-right:0}' +
    '.wrap{grid-template-columns:minmax(0,1fr);background:none}' +
    'nav{position:static;height:auto;display:flex;flex-wrap:wrap;gap:4px;padding:8px 12px;background:var(--dbc-bg-f5f7fc);border-bottom:1px solid var(--dbc-bd-dde3f0)}' +
    'nav a{height:34px;margin:0;padding:0 10px}nav a.sub{display:none}' +
    'nav a.on::before{left:10px;right:10px;top:auto;bottom:0;width:auto;height:3px}' +
    'main{padding:18px 16px 72px}}';

  // After the shared header's rules: its links (Report a bug, Suggest an
  // idea, Rate DynaBoost) in the middle of this taller header; on a narrow
  // window under the title.
  const AFTER =
    'body>header>.db-links{top:50%;right:28px;transform:translateY(-50%)}' +
    '@media (max-width:760px){body>header>.db-links{position:static;margin-top:10px;transform:none}}';

  // ---------- the settings ----------

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  function el(tag, cls, html) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  }
  function button(cls, html, label) {
    const b = el('button', cls, html);
    b.type = 'button';
    if (label) b.setAttribute('aria-label', label);
    return b;
  }

  // Each control's update(), run after every change - here or elsewhere.
  const updates = [];
  function refresh() {
    applyTheme();
    for (const u of updates) u();
  }

  function toggle(label, get, set) {
    const b = button('sw', '<span class="tr"><i></i></span><span class="tx"></span>', label);
    b.setAttribute('role', 'switch');
    b.addEventListener('click', () => set(!get()));
    updates.push(() => {
      const on = !!get();
      b.setAttribute('aria-checked', String(on));
      b.lastChild.textContent = on ? 'On' : 'Off';
    });
    return b;
  }
  const feature = (id, label) => toggle(label, () => isOn(id), (on) => setFeature(id, on));

  function check(text, get, set) {
    const row = el('div', 'row dim');
    row.appendChild(el('span', 'lab'));
    const label = el('label', 'cb');
    const box = el('input');
    box.type = 'checkbox';
    label.append(box, text);
    row.appendChild(label);
    box.addEventListener('change', () => set(box.checked));
    updates.push(() => (box.checked = !!get()));
    return row;
  }

  function appearance() {
    const seg = el('div', 'seg');
    seg.setAttribute('role', 'radiogroup');
    seg.setAttribute('aria-label', 'Appearance');
    const modes = [['light', I.sun, 'Light'], ['dark', I.moon, 'Dark'], ['auto', I.auto, 'Auto']];
    const buttons = modes.map(([mode, icon, name]) => {
      const b = button('', icon + '<span>' + name + '</span>');
      b.setAttribute('role', 'radio');
      b.dataset.mode = mode;
      b.addEventListener('click', () => setTheme(mode));
      seg.appendChild(b);
      return b;
    });
    // The arrows move the choice, as in any group of radio buttons.
    seg.addEventListener('keydown', (e) => {
      const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!step) return;
      e.preventDefault();
      const at = modes.findIndex((m) => m[0] === theme());
      const next = buttons[(at + step + modes.length) % modes.length];
      setTheme(next.dataset.mode);
      next.focus();
    });
    updates.push(() => {
      const mode = theme();
      for (const b of buttons) {
        const on = b.dataset.mode === mode;
        b.setAttribute('aria-checked', String(on));
        b.tabIndex = on ? 0 : -1;
      }
    });
    return seg;
  }

  /* Keys: the caps, Edit, Clear (where no keys is a choice: Open DynaBoost,
   * Find field - the pointers have their switch) and, once they are not the
   * tool's own, Reset. Edit waits for the keys in a box of its own - Esc
   * cancels, Tab and Shift + Tab leave; a combination that cannot be used
   * says why under it and the box waits on. Saved at once. */
  function recorder(tool) {
    const wrap = el('div', 'dim');
    const row = el('div', 'row');
    const why = el('div', 'why');
    why.setAttribute('aria-live', 'polite');
    // The browser's own keys taken on DynaBoost's pages: said, not refused.
    const note = el('div', 'note');
    wrap.append(row, why, note);
    let recording = false;
    let shown = null; // the keys the row shows
    let doneTimer = 0;

    function show(force) {
      if (recording) return;
      const combo = keysOf(tool);
      if (combo === shown && !force) return;
      shown = combo;
      note.textContent = K.note ? K.note(combo, tool === 'find' ? 'on a record form' : '', DOES[tool]) : '';
      row.innerHTML =
        '<span class="lab">Keys</span>' +
        (combo ? '<span class="combo" role="img" aria-label="' + esc(K.text(combo)) + '">' + K.html(combo) + '</span>' : '<span class="none">Not set</span>') +
        '<span class="acts"></span>';
      const acts = row.lastChild;
      const edit = button('sb edit', I.pen + (combo ? 'Edit' : 'Set keys'), (combo ? 'Change the keys of ' : 'Set keys for ') + NAMES[tool]);
      edit.addEventListener('click', start);
      acts.appendChild(edit);
      if (combo && CLEARABLE[tool]) {
        const clear = button('sb ico', I.x, 'Clear the keys of ' + NAMES[tool]);
        clear.title = 'Clear keys';
        clear.addEventListener('click', () => {
          why.textContent = '';
          setKeys(tool, '');
          row.querySelector('.edit').focus();
        });
        acts.appendChild(clear);
      }
      const def = K.DEFAULTS[tool];
      if (combo !== def) {
        const reset = button('sb reset', I.reset + 'Reset', 'Back to the keys ' + NAMES[tool] + ' comes with: ' + K.text(def));
        reset.title = 'Back to ' + K.text(def);
        reset.addEventListener('click', () => {
          const no = K.whyNot(def, def.split('+').slice(0, -1), others());
          why.textContent = no;
          if (no) return;
          setKeys(tool, def);
          tick();
          row.querySelector('.edit').focus();
        });
        acts.appendChild(reset);
      }
    }

    // The other three tools' keys - two tools never share one combination.
    const others = () => TOOLS.filter((t) => t !== tool).map((t) => ({ name: NAMES[t], combo: keysOf(t) }));

    // Saved: the gold ring closes on a green tick, then goes.
    function tick() {
      clearTimeout(doneTimer);
      const done = el('span', 'done', DynaBoost.status.html('ok'));
      row.lastChild.appendChild(done);
      doneTimer = setTimeout(() => {
        done.classList.add('out');
        setTimeout(() => done.remove(), 400);
      }, 2200);
    }

    // The modifiers held so far, while the keys are pressed.
    function held(box, mods) {
      box.innerHTML = mods.length ? '<span class="combo">' + mods.map((m) => '<kbd>' + esc(K.text(m)) + '</kbd>').join('<i>+</i>') + '<i>+ …</i></span>' : 'Press the keys…';
    }

    function start() {
      recording = true;
      why.textContent = '';
      note.textContent = '';
      row.innerHTML = '<span class="lab">Keys</span>';
      const box = el('span', 'rec', 'Press the keys…');
      box.tabIndex = 0;
      box.setAttribute('role', 'textbox');
      box.setAttribute('aria-label', 'Press the keys for ' + NAMES[tool]);
      row.append(box, el('span', 'hint', 'Esc cancels'));
      box.addEventListener('keydown', (e) => {
        const c = K.comboOf(e);
        // Tab and Shift + Tab: the focus moves on, as from any field.
        if (e.key === 'Tab' && !e.ctrlKey && !e.altKey && !e.metaKey) return stop(false);
        e.preventDefault();
        e.stopPropagation();
        if (!c.mods.length && e.key === 'Escape') return stop(false);
        if (e.repeat) return;
        if (!c.combo) return held(box, c.mods);
        const no = K.whyNot(c.combo, c.mods, others());
        if (no) {
          why.textContent = no;
          return held(box, []);
        }
        setKeys(tool, c.combo);
        stop(true);
      });
      box.addEventListener('keyup', (e) => held(box, K.comboOf(e).mods));
      box.addEventListener('blur', () => stop(false));
      box.focus();
    }

    function stop(saved) {
      if (!recording) return;
      recording = false;
      why.textContent = '';
      show(true);
      if (saved) tick();
      const edit = row.querySelector('.edit');
      if (edit) edit.focus();
    }

    // A change anywhere: what a refused Reset said is over.
    updates.push(() => {
      if (!recording) why.textContent = '';
      show(false);
    });
    return wrap;
  }

  function slider() {
    const row = el('div', 'row dim');
    row.appendChild(el('span', 'lab', 'Size'));
    const range = el('input', 'sl');
    range.type = 'range';
    range.min = R_MIN;
    range.max = R_MAX;
    range.step = 10;
    range.setAttribute('aria-label', 'Spotlight size');
    const val = el('span', 'val');
    row.append(range, val);
    let timer = 0;
    let moving = false; // the slider is being moved: what storage says waits
    const paint = () => {
      range.style.setProperty('--p', ((range.value - R_MIN) / (R_MAX - R_MIN)) * 100 + '%');
      val.textContent = range.value + ' px';
    };
    const save = () => {
      clearTimeout(timer);
      setPresent('spot', 'r', Number(range.value));
      moving = false;
    };
    range.addEventListener('input', () => {
      moving = true;
      paint();
      clearTimeout(timer);
      timer = setTimeout(save, 200);
    });
    range.addEventListener('change', save);
    updates.push(() => {
      if (moving) return;
      range.value = present().spot.r;
      paint();
    });
    return row;
  }

  /* What the page holds, in the navigation's order. Each setting: its id (the
   * address's #, the help's where there is one), title, site, what it does,
   * its help, its controls; off() dims the controls under its switch. */
  const SECTIONS = [
    {
      id: 'general',
      name: 'General',
      items: [
        {
          id: 'panel-keys',
          title: 'Open DynaBoost',
          desc: 'Keys that open and close the panel on any page DynaBoost works on. Esc closes it too.',
          help: 'panel-keys',
          controls: () => [recorder('panel')]
        },
        { id: 'appearance', title: 'Appearance', desc: 'Light, dark, or Auto – as your browser, and dark on a dark site.', controls: () => [appearance()] },
        {
          id: 'season',
          title: 'Christmas look',
          desc: 'A Santa hat on the D, lights and snow in the panel, a sleigh in the tabs.',
          controls: () => [toggle('Christmas look', () => S[SEASON] !== false, (on) => store(SEASON, on ? undefined : false))]
        },
        {
          id: 'panel-scroll',
          title: 'Keep panel position',
          site: 'Power Apps',
          desc: 'Come back to the tab and a table or column panel is where you left it.',
          help: 'panel-scroll',
          controls: () => [feature('panel-scroll', 'Keep panel position')]
        }
      ]
    },
    {
      id: 'forms',
      name: 'Forms',
      items: [
        {
          id: 'find-field',
          title: 'Find field',
          site: 'Dynamics 365',
          desc: 'On a record, type a field’s name or label and jump straight to it. Its tab opens, and a hidden field is shown.',
          help: 'find-field',
          off: () => !find().on,
          controls: () => [
            toggle('Find field', () => find().on, (on) => setFind('on', on)),
            recorder('find'),
            check('Magnifier in the DynaBoost panel', () => find().panel, (on) => setFind('panel', on)),
            check('Magnifier on the form', () => find().formMag, (on) => setFind('formMag', on))
          ]
        },
        {
          id: 'ctrl-save',
          title: 'Ctrl+S saves',
          site: 'Power Apps, Dynamics 365',
          desc: 'Ctrl+S presses Save in the panel or designer you have open, instead of the browser’s Save as.',
          help: 'ctrl-save',
          controls: () => [feature('ctrl-save', 'Ctrl+S saves')]
        },
        {
          id: 'xslt-fix',
          title: 'Classic pages work again',
          site: 'Dynamics 365',
          desc: 'Chrome and Edge dropped XSLT, and the classic dashboard editor, form editor, legacy Advanced Find, classic workflows’ conditions, Bulk Record Deletion and report viewer open empty. This gives it back to those pages.',
          help: 'xslt-fix',
          controls: () => [feature('xslt-fix', 'Classic pages work again')]
        }
      ]
    },
    {
      id: 'power-apps',
      name: 'Power Apps',
      groups: [
        {
          id: 'navigation',
          name: 'Navigation',
          items: [
            { id: 'open-all', title: 'Open on All', desc: 'Tables and Apps open on the All tab.', help: 'open-all' },
            { id: 'open-objects', title: 'Open on Objects', desc: 'A solution opens on Objects, not Overview.', help: 'open-objects' },
            { id: 'auto-advanced', title: 'Open advanced options', desc: 'Advanced options are already open in table and column panels.', help: 'auto-advanced' }
          ]
        },
        {
          id: 'designers',
          name: 'Designers',
          items: [
            { id: 'column-defaults', title: 'Column defaults', desc: 'New columns start without form fill assistance.', help: 'column-defaults' },
            { id: 'lower-schema', title: 'Lowercase schema names', desc: 'Schema names of new tables and columns stay in lower case.', help: 'lower-schema' },
            { id: 'component-names', title: 'Component names', desc: 'In the form designer, a tab, section or subgrid gets its name from its label.', help: 'component-names' },
            { id: 'copy-code', title: 'Copy code button', desc: 'A Copy code button on a web resource you edit.', help: 'copy-code' },
            { id: 'copy-choices', title: 'Copy choices button', desc: 'A Copy choices button on a choice – number, label and value, ready for Excel.', help: 'copy-choices' }
          ]
        }
      ]
    },
    {
      id: 'presenting',
      name: 'Presenting',
      items: [
        {
          id: 'laser-pointer',
          title: 'Laser pointer',
          desc: 'A red dot instead of the pointer, for demos and screen sharing. While on, its keys show and hide it on any page.',
          help: 'presenting',
          off: () => !present().laser.on,
          controls: () => [toggle('Laser pointer', () => present().laser.on, (on) => setPresent('laser', 'on', on)), recorder('laser')]
        },
        {
          id: 'spotlight',
          title: 'Spotlight',
          desc: 'Dims the page around the pointer. While on, its keys show and hide it on any page; Alt\u00a0+\u00a0wheel sets its size, Esc ends it.',
          help: 'presenting',
          off: () => !present().spot.on,
          controls: () => [toggle('Spotlight', () => present().spot.on, (on) => setPresent('spot', 'on', on)), recorder('spot'), slider()]
        }
      ]
    }
  ];

  // Each setting, section and group is known by data-at - the address's
  // #<id> - not by an id, so only goTo() below moves the page.
  function item(o, nav) {
    const box = el('div', 'it');
    box.dataset.at = o.id;
    box.dataset.nav = nav;
    const t = el('div', 't');
    t.appendChild(document.createTextNode(o.title));
    if (o.preview) t.appendChild(el('span', 'pv', I.flask + 'Preview')).title = 'A new tool - tell us how it works for you';
    const m = mark(o.id);
    if (m) t.appendChild(m);
    if (o.site) t.appendChild(el('span', 'site', esc(o.site)));
    const d = el('div', 'd');
    if (o.help) {
      // The last word travels with Learn more.
      const k = o.desc.lastIndexOf(' ');
      d.appendChild(document.createTextNode(o.desc.slice(0, k + 1)));
      const w = el('span', 'lmw');
      w.appendChild(document.createTextNode(o.desc.slice(k + 1) + ' '));
      const a = el('a', 'lm', 'Learn more' + I.ext);
      a.dataset.help = o.help;
      a.target = 'dynaboost-help';
      a.title = 'DynaBoost help: ' + o.title;
      w.appendChild(a);
      d.appendChild(w);
    } else d.textContent = o.desc;
    const c = el('div', 'c');
    c.append(...(o.controls ? o.controls() : [feature(o.id, o.title)]));
    // Its switch off: what is under the switch is dimmed (and can still be set).
    if (o.off) updates.push(() => box.classList.toggle('off', !!o.off()));
    box.append(t, d, c);
    return box;
  }

  function section(s) {
    const sec = el('section');
    sec.dataset.at = s.id;
    const h2 = sec.appendChild(el('h2', null, ICON[s.id] + esc(s.name)));
    const m = mark(s.id);
    if (m) h2.appendChild(m);
    for (const o of s.items || []) sec.appendChild(item(o, s.id));
    for (const g of s.groups || []) {
      const h = el('h3', null, esc(g.name));
      h.dataset.at = g.id;
      sec.appendChild(h);
      for (const o of g.items) sec.appendChild(item(o, g.id));
    }
    return sec;
  }

  // ---------- the tour through Settings (from the panel's tour of what is new) ----------

  /* Each new or moved setting in turn - ringed in gold, a card beside it with
   * what it is; the last card closes the tab (the panel's tour goes on where
   * it was) or leaves it open to look around. Esc or × ends it. */
  function tourThrough(M) {
    const steps = M.steps.map(([id, title, text]) => ({ id, title, text })).filter((st) => document.querySelector('main [data-at="' + st.id + '"]'));
    steps.push({ end: true, title: 'That’s what is new in Settings', text: 'Everything you set once lives here – the gear in the panel’s header brings you back. Close this tab and the tour goes on in the panel, or keep it open and look around.' });
    const tip = el('div', 'tt');
    tip.setAttribute('role', 'dialog');
    tip.setAttribute('aria-label', 'What is new in Settings');
    document.body.appendChild(tip);
    let at = 0, spot = null;
    const done = () => {
      tip.remove();
      if (spot) spot.classList.remove('tspot');
      removeEventListener('resize', place);
      removeEventListener('scroll', place, true);
      removeEventListener('keydown', keys, true);
    };
    const closeTab = () => {
      done();
      try {
        chrome.tabs.getCurrent((t) => (t ? chrome.tabs.remove(t.id) : window.close()));
      } catch (e) {
        window.close();
      }
    };
    function place() {
      const W = 360, r = spot ? spot.getBoundingClientRect() : null;
      tip.style.width = W + 'px';
      if (!r) {
        tip.style.left = Math.max(16, (innerWidth - W) / 2) + 'px';
        tip.style.top = Math.max(110, innerHeight / 2 - tip.offsetHeight / 2) + 'px';
        return;
      }
      let x = r.right + 18;
      if (x + W > innerWidth - 16) x = r.left - W - 18;
      let y = r.top;
      if (x < 16) {
        x = Math.min(Math.max(16, r.left), innerWidth - W - 16);
        y = r.bottom + 12;
      }
      tip.style.left = x + 'px';
      tip.style.top = Math.max(96, Math.min(y, innerHeight - tip.offsetHeight - 16)) + 'px';
    }
    function show(i) {
      at = i;
      const st = steps[i];
      if (spot) spot.classList.remove('tspot');
      const box = st.end ? null : document.querySelector('main [data-at="' + st.id + '"]');
      // A whole section is taller than the window: its heading is ringed, at the top, under the page's header.
      spot = box && box.tagName === 'SECTION' ? box.querySelector('h2') : box;
      if (spot) {
        spot.classList.add('tspot');
        if (spot.tagName === 'H2') {
          const head = document.querySelector('body > header');
          scrollTo({ top: scrollY + spot.getBoundingClientRect().top - (head ? head.offsetHeight : 0) - 28 });
        } else spot.scrollIntoView({ block: 'center' });
      }
      const n = steps.length - 1;
      const dots = '<span class="tdots">' + steps.map((x, k) => '<i' + (k <= i ? ' class="on"' : '') + '></i>').join('') + '</span>';
      tip.innerHTML =
        '<div class="tk">' + (st.end ? 'New in ' + esc(TOUR) : 'New in ' + esc(TOUR) + ' · ' + (i + 1) + ' of ' + n) + '</div>' +
        '<button type="button" class="tx" data-t="x" title="Close" aria-label="Close">×</button>' +
        '<b class="th">' + esc(st.title) + '</b><p class="tp">' + esc(st.text) + '</p>' +
        '<div class="tr">' + dots +
        (st.end
          ? '<button type="button" data-t="keep">Keep it open</button><button type="button" class="go" data-t="close">Close Settings</button>'
          : (i ? '<button type="button" data-t="back">Back</button>' : '<button type="button" data-t="x">Skip</button>') + '<button type="button" class="go" data-t="next">Next</button>') +
        '</div>';
      place();
      const go = tip.querySelector('.go');
      if (go) go.focus({ preventScroll: true });
    }
    tip.addEventListener('click', (e) => {
      const b = e.target.closest('[data-t]');
      if (!b) return;
      const t = b.dataset.t;
      if (t === 'next') show(Math.min(at + 1, steps.length - 1));
      else if (t === 'back') show(Math.max(0, at - 1));
      else if (t === 'close') closeTab();
      else done();
    });
    function keys(e) {
      if (e.key === 'Escape') {
        e.preventDefault();
        done();
      } else if (e.key === 'ArrowRight' && !steps[at].end) show(at + 1);
      else if (e.key === 'ArrowLeft' && at) show(at - 1);
    }
    addEventListener('resize', place);
    addEventListener('scroll', place, true);
    addEventListener('keydown', keys, true);
    show(0);
  }

  // ---------- light and dark ----------

  let dark = null;
  function applyTheme() {
    const now = pageDark();
    if (now === dark) return;
    dark = now;
    DynaBoost.themeTab(window, dark);
    // Learn more opens the help in the same mode, in one tab of its own.
    document.querySelectorAll('a.lm').forEach((a) => (a.href = 'help.html?theme=' + (dark ? 'dark' : 'light') + '#' + a.dataset.help));
  }
  if (browserDark)
    browserDark.addEventListener('change', () => {
      autoMode = browserMode();
      refresh();
    });

  // ---------- the page ----------

  function build() {
    let version = '';
    try {
      version = chrome.runtime.getManifest().version;
    } catch (e) {
      /* the extension was reloaded */
    }
    document.documentElement.innerHTML =
      '<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>DynaBoost settings</title>' +
      '<style>' + CSS + DynaBoost.status.css + DynaBoost.tabCss + AFTER + '</style></head>' +
      '<body><header><div class="top"><img class="mark" src="' + chrome.runtime.getURL('icons/icon48.png') + '" alt="">' +
      '<div><h1>DynaBoost settings' + (version ? '<span class="ver">v' + esc(version) + '</span>' : '') + '</h1>' +
      '<div class="crumbs">Changes apply at once – on every page and tab.</div></div></div></header>' +
      '<div class="wrap"><nav aria-label="Sections"></nav><main><div class="cols"><div class="col"></div><div class="col"></div></div></main></div></body>';

    const nav = document.querySelector('nav');
    for (const s of SECTIONS) {
      nav.appendChild(el('a', null, ICON[s.id] + '<span>' + esc(s.name) + '</span>')).href = '#' + s.id;
      for (const g of s.groups || []) nav.appendChild(el('a', 'sub', esc(g.name))).href = '#' + g.id;
    }
    // Two columns as the admin center: General and Power Apps, Forms and Presenting.
    if (MARKS) setTimeout(() => tourThrough(MARKS), 350);
    if (MARKS) {
      const bar = el('div', 'tourbar', MARKS.bar + '<button type="button" class="tbx" title="Close" aria-label="Close">×</button>');
      bar.querySelector('.tbx').addEventListener('click', () => bar.remove());
      document.querySelector('main').prepend(bar);
      // Shown once: a reload is the page as usual.
      history.replaceState(history.state, '', location.pathname + location.search.replace(/[?&]tour=[^&#]*/, '').replace(/^&/, '?') + location.hash);
    }
    const cols = document.querySelectorAll('.col');
    const by = (id) => section(SECTIONS.find((s) => s.id === id));
    cols[0].append(by('general'), by('power-apps'));
    cols[1].append(by('forms'), by('presenting'));
    refresh();
    wire();
  }

  function wire() {
    const head = document.querySelector('body > header');
    const links = [...document.querySelectorAll('nav a')];
    const at = (id) => [...document.querySelectorAll('main [data-at]')].find((n) => n.dataset.at === id) || null;
    const targets = links.map((a) => at(a.hash.slice(1)));
    let hh = 0;
    const measure = () => {
      hh = head.offsetHeight;
      document.documentElement.style.setProperty('--hh', hh + 'px');
    };
    measure();
    if (window.ResizeObserver) new ResizeObserver(measure).observe(head);

    // The navigation follows the reading: of the sections whose top has
    // passed, the lowest - in two columns too. One picked - in the
    // navigation, or by the address - stays marked until you scroll
    // yourself (the wheel, a finger, the scroll bar, the keys).
    let picked = null;
    let queued = false;
    const spy = () => {
      queued = false;
      head.classList.toggle('scrolled', scrollY > 0);
      let cur = 0;
      let best = -Infinity;
      targets.forEach((t, i) => {
        const top = t.getBoundingClientRect().top;
        if (top < hh + 120 && top > best + 1) {
          best = top;
          cur = i;
        }
      });
      if (picked !== null) cur = picked;
      const sec = targets[cur].closest('section');
      links.forEach((a, i) => {
        a.classList.toggle('on', i === cur);
        a.classList.toggle('cur', i !== cur && targets[i] === sec);
      });
    };
    const queue = () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(spy);
    };
    document.addEventListener('scroll', queue);
    addEventListener('resize', queue);
    const letGo = () => {
      if (picked === null) return;
      picked = null;
      queue();
    };
    addEventListener('wheel', letGo, { passive: true });
    addEventListener('touchstart', letGo, { passive: true });
    addEventListener('mousedown', (e) => e.target === document.documentElement && letGo()); // the scroll bar
    addEventListener('keydown', (e) => {
      const control = e.target.closest && e.target.closest('button, input, .rec');
      if (!e.defaultPrevented && !control && /^(PageUp|PageDown|Home|End|ArrowUp|ArrowDown| )$/.test(e.key)) letGo();
    });
    links.forEach((a, i) =>
      a.addEventListener('click', (e) => {
        e.preventDefault();
        targets[i].scrollIntoView({ behavior: 'smooth', block: 'start' });
        picked = i;
        queue();
      })
    );

    // #<setting> in the address: there, ringed in gold for a moment, its
    // section marked in the navigation. The address drops it at once.
    const goTo = () => {
      const id = location.hash.slice(1);
      if (location.hash) history.replaceState(history.state, '', location.pathname + location.search);
      const t = id && at(id);
      if (!t) return;
      const i = links.findIndex((a) => a.hash.slice(1) === (t.dataset.nav || id));
      picked = i >= 0 ? i : null;
      queue();
      if (!t.classList.contains('it')) return t.scrollIntoView({ block: 'start' });
      // Already in view: the page stays where it is, its headers with it.
      const r = t.getBoundingClientRect();
      if (r.top < hh || r.bottom > innerHeight) t.scrollIntoView({ block: 'center' });
      t.classList.remove('ring');
      void t.offsetWidth;
      t.classList.add('ring');
      t.addEventListener('animationend', () => t.classList.remove('ring'), { once: true });
    };
    addEventListener('hashchange', goTo);
    goTo();
    spy();
  }

  // The first paint as the panel was (?theme=); then as Appearance says.
  document.documentElement.classList.toggle('db-dark', autoMode === 'dark');

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    let any = false;
    for (const key of [FEATURES, THEME, PANEL_KEYS, FIND, PRESENT, SEASON]) {
      if (!(key in changes)) continue;
      const v = changes[key].newValue;
      if (v === undefined) delete S[key];
      else S[key] = v;
      any = true;
    }
    if (any && document.querySelector('main')) refresh();
  });

  chrome.storage.local.get([FEATURES, THEME, PANEL_KEYS, FIND, PRESENT, SEASON], (data) => {
    Object.assign(S, data || {});
    if (theme() !== 'auto') autoMode = browserMode();
    build();
  });
})();
