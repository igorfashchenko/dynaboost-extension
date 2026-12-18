/* Feature: Ctrl+S saves. In make.powerapps.com Ctrl+S opens the browser's
 * Save As - a copy of the page, never what you meant. While on, Ctrl+S never
 * opens it there: it presses Save in the panel you have open (Edit column,
 * New table, a choice, an environment variable...) - the one on top when
 * there are several. A Save still greyed (nothing changed yet) is not
 * pressed, and a short message says so. No panel with a Save: nothing
 * happens - a designer that saves on Ctrl+S itself still does.
 *
 * It listens before the page: the portal's panels keep their keys to
 * themselves, so a listener after them never heard Ctrl+S. Labels in
 * several UI languages.
 *
 * In Dynamics 365, in the classic designers (a dashboard, a form - the
 * pages under /tools/formeditor, /tools/dashboardeditor): Ctrl+S presses
 * Save in the designer's ribbon - from any of its frames (a component's
 * properties too), where the key went to the browser's Save As. Not in the
 * app itself: its forms save on Ctrl+S by themselves.
 */
(function () {
  const ICON =
    '<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">' +
    '<path d="M5 4.5h11l3 3V18a1.5 1.5 0 0 1-1.5 1.5h-12A1.5 1.5 0 0 1 4 18V6a1.5 1.5 0 0 1 1-1.5Z" stroke="#3D8BFF" stroke-width="1.6" stroke-linejoin="round"/>' +
    '<path d="M8 4.5v4h7v-4" stroke="#3D8BFF" stroke-width="1.6" stroke-linejoin="round"/>' +
    '<path d="M8.5 13.5h7M8.5 16.5h4" stroke="#E3B04B" stroke-width="1.6" stroke-linecap="round"/>' +
    '</svg>';

  const SAVE = ['save', 'zapisz', 'speichern', 'enregistrer', 'guardar', 'salvar', 'salva', 'opslaan'];
  const PANES = '[role="dialog"], [role="complementary"], aside, .ms-Panel, [class*="Panel"], [class*="Drawer"], [class*="drawer"]';
  const BUTTONS = 'button, [role="button"], [role="menuitem"]';

  let on = false;

  const norm = (t) =>
    String(t || '')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  // Its text or its aria-label says Save.
  const isSave = (el) => SAVE.includes(norm(el.textContent)) || SAVE.includes(norm(el.getAttribute('aria-label')));
  const shown = (el) => !!el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden';
  const disabled = (el) => el.disabled || el.getAttribute('aria-disabled') === 'true';

  // The Save button in a box, if it shows one.
  function saveIn(box) {
    return Array.from(box.querySelectorAll(BUTTONS)).find((b) => isSave(b) && shown(b)) || null;
  }

  /* The panel on top: of the panes holding a Save, the last one drawn - the
   * portal adds a panel over another at the end. A pane inside another
   * counts as the inner one. */
  function findSave() {
    const panes = Array.from(document.querySelectorAll(PANES)).filter((p) => shown(p) && !p.closest('#dynaboost-root'));
    for (let i = panes.length - 1; i >= 0; i--) {
      const b = saveIn(panes[i]);
      if (b) return b;
    }
    return null;
  }

  // ---- Dynamics 365: the classic designers ----

  const CLASSIC = /\/tools\/(formeditor|dashboardeditor|visualizationdesigner)\//i;
  const maker = location.hostname === 'make.powerapps.com';
  const TOP_CLASSIC = /pagetype=(formeditor|dashboardeditor)|\/tools\/(formeditor|dashboardeditor|visualizationdesigner)\/|formtype(%3d|=)dashboard/i;
  // This page and the frames of it it may reach (the same site), deepest last.
  function docs() {
    const out = [];
    (function walk(d, depth) {
      if (!d || depth > 4) return;
      out.push(d);
      for (const f of d.querySelectorAll('iframe, frame')) {
        let inner = null;
        try {
          inner = f.contentDocument;
        } catch (e) {
          inner = null;
        }
        if (inner && shownIn(f)) walk(inner, depth + 1);
      }
    })(document, 0);
    return out;
  }
  const shownIn = (f) => !!f.getClientRects().length;
  const urlOf = (d) => {
    try {
      return d.location.pathname + d.location.search;
    } catch (e) {
      return '';
    }
  };
  const classicHere = () => !maker && docs().some((d) => CLASSIC.test(urlOf(d)) || /pagetype=(formeditor|dashboardeditor)/i.test(urlOf(d)));
  /* The ribbon's Save: a ribbon button (a.ms-cui-ctl-...) or a button saying
   * Save, or one whose id ends in .Save / Save-Large. "Save and Close" is not it. */
  function ribbonSave() {
    /* The classic command bar: <li id="Mscrm.DashboardEditorTab.SaveButtons.Save">
     * (a form: Mscrm.FormEditorTab...) with its label link inside - its text
     * carries its tooltip too, so it is known by its id. */
    for (const d of docs()) {
      const li = Array.from(d.querySelectorAll('li[id$=".Save"], [id$=".SaveButtons.Save"]')).find((x) => !!x.getClientRects().length);
      if (li) return li.querySelector('a.ms-crm-Menu-Label') || li.querySelector('a') || li;
    }
    for (const d of docs()) {
      const found = Array.from(d.querySelectorAll('a[class*="ms-cui-ctl"], button, [role="button"]')).find(
        (b) => (isSave(b) || /(^|\.)save(-large|-medium|-small)?$/i.test(b.id || '')) && !!b.getClientRects().length
      );
      if (found) return found;
    }
    return null;
  }
  const ribbonOff = (b) => {
    const li = b.closest && b.closest('li');
    return disabled(b) || /\bms-cui-disabled\b|disabled/i.test(String(b.className || '') + ' ' + String((li && li.className) || '')) || !!(li && li.getAttribute('aria-disabled') === 'true');
  };
  /* Save as a hand would, sure to take: the field you are in left first in
   * every frame - the classic designer takes a property's new value only
   * as its field loses the cursor, and a Save before that saved the old one
   * or nothing - then, a moment later, the ribbon's Save pressed down, let
   * go and clicked, as its ribbon listens for. */
  let saving = false;
  function classicSave() {
    if (saving) return;
    const b = ribbonSave();
    if (!b) return DynaBoost.toast('No Save found', 'The designer’s ribbon shows no Save here.');
    // A Save still greyed: nothing to save yet - quietly not pressed.
    if (ribbonOff(b)) return;
    saving = true;
    for (const d of docs()) {
      const a = d.activeElement;
      if (!a || a === d.body || a.tagName === 'IFRAME' || a.tagName === 'FRAME') continue;
      try {
        a.dispatchEvent(new Event('change', { bubbles: true }));
        a.blur();
      } catch (e) {
        /* gone meanwhile */
      }
    }
    setTimeout(() => {
      saving = false;
      const btn = b.isConnected ? b : ribbonSave();
      if (!btn || ribbonOff(btn)) return;
      const view = btn.ownerDocument.defaultView;
      const r = btn.getBoundingClientRect();
      const at = { bubbles: true, cancelable: true, view: view, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, button: 0 };
      for (const t of ['mouseover', 'mousedown', 'mouseup']) btn.dispatchEvent(new view.MouseEvent(t, at));
      btn.click();
      DynaBoost.saved('ctrl-save');
      DynaBoost.toast('Saving', 'Save pressed in the designer’s ribbon - after the field you were in took its value.');
    }, 250);
  }

  // The frames' keys too: Ctrl+S in a frame never reached this page.
  const heard = new WeakSet();
  function listenInFrames() {
    for (const d of docs()) {
      if (d === document || heard.has(d)) continue;
      heard.add(d);
      try {
        d.defaultView.addEventListener('keydown', onKey, true);
      } catch (e) {
        /* gone meanwhile */
      }
    }
  }

  // Before the page: Ctrl+S is ours here, the browser's Save As never opens.
  function onKey(e) {
    if (!on || e.repeat) return;
    if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || String(e.key).toLowerCase() !== 's') return;
    // In a DynaBoost panel or dialog the key is its own (DynaBoost.saveKey).
    const own = '#dynaboost-root, .db-overlay, .db-fp';
    const at = document.activeElement;
    if ((at && at.closest && at.closest(own)) || Array.from(document.querySelectorAll(own)).some((x) => x.matches(':hover'))) return;
    if (!maker) {
      if (!classicHere()) return;
      e.preventDefault();
      e.stopPropagation();
      classicSave();
      return;
    }
    e.preventDefault();
    const save = findSave();
    if (!save) return;
    // The panel's own keys are not pressed with it.
    e.stopPropagation();
    // A Save still greyed: nothing to save yet - quietly not pressed.
    if (disabled(save)) return;
    save.click();
    DynaBoost.saved('ctrl-save');
  }

  window.addEventListener('keydown', onKey, true);
  // In Dynamics 365: the classic designer's frames, as they come.
  let frames = 0;

  DynaBoost.register({
    id: 'ctrl-save',
    name: 'Ctrl+S saves',
    group: 'Automatic',
    hosts: ['make.powerapps.com', 'dynamics.com'],
    hint: 'Ctrl+S presses Save in the open panel, not the browser’s Save page - and in the classic dashboard and form designers, Save in their ribbon',
    icon: ICON,
    onEnable() {
      on = true;
      // Only a classic designer's window watches its frames - the app's pages do nothing more.
      if (!maker && window.top === window && !frames && TOP_CLASSIC.test(location.href)) {
        listenInFrames();
        frames = setInterval(() => classicHere() && listenInFrames(), 1500);
      }
    },
    onDisable() {
      on = false;
      clearInterval(frames);
      frames = 0;
    }
  });
})();
