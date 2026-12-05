/* DynaBoost - keys a user sets for a tool: the panel's own keys, Find field,
 * the laser pointer and the spotlight. Shared by the content scripts (core.js,
 * find-field.js) and the Settings page (settings.js), so a combination is
 * written, shown and checked the same way everywhere.
 *
 * A combination is a string of the modifiers held and the key's code:
 * "Alt+Shift+KeyD". "" means no keys. Two keys (Alt+Q, Ctrl+F) or three.
 *   DynaBoostKeys.comboOf(event) -> { mods: ['Alt', 'Shift'], combo: 'Alt+Shift+KeyD' | null }
 *   DynaBoostKeys.text(combo)    -> 'Alt + Shift + D'
 *   DynaBoostKeys.html(combo)    -> '<kbd>Alt</kbd><i>+</i>...'
 *   DynaBoostKeys.whyNot(combo, mods, others) -> '' or why it cannot be used;
 *     others: [{ name, combo }] - the other tools' keys, so two never share one.
 *   DynaBoostKeys.note(combo, where, does) -> '' or what the browser does with it (allowed)
 *   DynaBoostKeys.leaveTo(event, combo) -> true when Shift + a letter is typed in a field (the field's)
 *   DynaBoostKeys.DEFAULTS       -> each tool's keys out of the box
 */
(function () {
  if (window.DynaBoostKeys) return;

  function comboOf(e) {
    const mods = [];
    if (e.ctrlKey) mods.push('Ctrl');
    if (e.altKey) mods.push('Alt');
    if (e.shiftKey) mods.push('Shift');
    if (e.metaKey) mods.push('Meta');
    if (/^(Control|Alt|AltGraph|Shift|Meta|OS)$/.test(e.key) || !e.code) return { mods: mods, combo: null };
    return { mods: mods, combo: mods.concat(e.code).join('+') };
  }

  const keyName = (k) =>
    k.replace(/^Key/, '').replace(/^Digit/, '').replace(/^Numpad/, 'Num ').replace(/^Arrow/, '').replace('Backquote', '`').replace('Minus', '-').replace('Equal', '=').replace('Meta', 'Win');
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const text = (combo) => (combo ? combo.split('+').map(keyName).join(' + ') : '');
  const html = (combo) => (combo ? combo.split('+').map((k) => '<kbd>' + esc(keyName(k)) + '</kbd>').join('<i>+</i>') : '');

  // What a page never gets (the browser keeps it: tabs, windows, DevTools) or
  // what typing and the browser's everyday work need (copy, paste, undo, save,
  // reload, print).
  const TAKEN = ['Ctrl+KeyA', 'Ctrl+KeyC', 'Ctrl+KeyN', 'Ctrl+KeyP', 'Ctrl+KeyR', 'Ctrl+KeyS', 'Ctrl+KeyT', 'Ctrl+KeyV', 'Ctrl+KeyW', 'Ctrl+KeyX', 'Ctrl+KeyY', 'Ctrl+KeyZ',
    'Ctrl+Shift+KeyN', 'Ctrl+Shift+KeyT', 'Ctrl+Shift+KeyW', 'Ctrl+Shift+KeyI', 'Ctrl+Shift+KeyJ', 'Ctrl+Shift+KeyC', 'Ctrl+Shift+KeyQ', 'Ctrl+Shift+KeyZ',
    'Ctrl+Tab', 'Ctrl+Shift+Tab', 'Alt+F4', 'Ctrl+F4', 'Alt+Tab'];

  // The browser's own keys a page may take: allowed - DynaBoost takes them on
  // the pages it works on, and says so under the keys.
  const BROWSER = {
    'Ctrl+KeyF': 'Find on the page',
    'Ctrl+KeyL': 'the address bar',
    'Ctrl+KeyD': 'Bookmark this tab',
    'Ctrl+KeyH': 'History',
    'Ctrl+KeyJ': 'Downloads',
    'Ctrl+KeyK': 'search in the address bar',
    'Ctrl+KeyE': 'search in the address bar',
    'Ctrl+KeyG': 'Find next',
    'Ctrl+KeyO': 'Open file',
    'Ctrl+KeyU': 'View source',
    'Alt+KeyD': 'the address bar',
    'Alt+KeyE': 'the browser menu',
    'Alt+KeyF': 'the browser menu',
    'Alt+Home': 'the home page',
    'Alt+ArrowLeft': 'Back',
    'Alt+ArrowRight': 'Forward',
    'Ctrl+Shift+KeyB': 'the bookmarks bar',
    'Ctrl+Shift+KeyO': 'Bookmarks',
    'Ctrl+Shift+KeyDelete': 'Clear browsing data',
    'Alt+Shift+KeyB': 'the bookmarks bar',
    'Alt+Shift+KeyI': 'Send feedback',
    'Alt+Shift+KeyT': 'the toolbar'
  };
  // where: 'on a record form' (default: the pages DynaBoost works on); does: 'opens Find field'.
  function note(combo, where, does) {
    if (!combo) return '';
    does = does || 'is DynaBoost\u2019s';
    if (types(combo)) return 'In a field ' + text(combo) + ' still types ' + (/Key\w$/.test(combo) ? 'a capital ' + combo.slice(-1) : 'as usual') + '; elsewhere ' + (where || 'on the page') + ' it ' + does + '.';
    if (BROWSER[combo]) return 'In the browser ' + text(combo) + ' is ' + BROWSER[combo] + '; ' + (where || 'on the pages DynaBoost works on') + ' it ' + does + ' instead.';
    return '';
  }


  // Shift and a letter, digit or sign types it: in a field such keys are the
  // field's, anywhere else the tool's.
  const types = (combo) => /^(Shift\+)?(Key\w|Digit\d|Backquote|Minus|Equal|BracketLeft|BracketRight|Backslash|Semicolon|Quote|Comma|Period|Slash|Space|IntlBackslash)$/.test(combo || '');
  function inField(e) {
    let t = (e.composedPath && e.composedPath()[0]) || e.target;
    if (!t || t.nodeType !== 1) return false;
    if (t.isContentEditable) return true;
    if (t.tagName === 'TEXTAREA' || t.tagName === 'SELECT') return true;
    return t.tagName === 'INPUT' && !/^(button|checkbox|radio|submit|reset|range|color|file|image)$/i.test(t.type || '');
  }
  // True when the keys pressed should be left to the page: they type and a field has the focus.
  const leaveTo = (e, combo) => types(combo) && inField(e);

  function whyNot(combo, mods, others) {
    if (!mods.length) return 'Add Ctrl, Alt or Shift to the key.';
    if (combo.split('+').length > 3) return 'Three keys at most.';
    if (/^Ctrl\+Alt\+Key/.test(combo)) return 'Ctrl + Alt types letters on some keyboards (AltGr) – pick another.';
    if (TAKEN.indexOf(combo) >= 0) return text(combo) + ' is taken by the browser.';
    const other = (others || []).find((o) => o && o.combo === combo);
    if (other) return text(combo) + ' is already used by ' + other.name + '.';
    return '';
  }

  window.DynaBoostKeys = {
    comboOf: comboOf,
    text: text,
    html: html,
    whyNot: whyNot,
    note: note,
    types: types,
    leaveTo: leaveTo,
    TAKEN: TAKEN,
    DEFAULTS: { panel: 'Alt+Shift+KeyD', find: 'Ctrl+Shift+KeyF', laser: 'Alt+Shift+KeyL', spot: 'Alt+Shift+KeyS' }
  };
})();
