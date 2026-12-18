/* DynaBoost - page-world helper for Edit screen code, in the canvas Studio
 * frame (authoring.*.gateway.prod.island.powerapps.com).
 *
 * Reads the YAML of the open View code dialog. Studio bundles Monaco without
 * a global, so the editor is reached through the React tree, which only the
 * page world can see.
 *
 * Apply to Studio does what a person would do in the tree view, one change
 * at a time as the editor sends them (only what changed in the code): deletes
 * a control (the row's context menu), pastes new YAML into its parent (a
 * paste event on the row) and puts it in place (Reorder). It is Studio's own
 * paste and delete - Ctrl+Z undoes it, and nothing is saved until you Save.
 * Only the branches on the way to the parent are opened, and closed again.
 * Every step goes into a log the editor shows.
 *
 * Messages are accepted from, and replies sent to, make.powerapps.com only.
 *
 * Versioned, as canvas-check-hook.js: after an update the frame still runs
 * the copy it was given at load, so canvas-code.js asks for the version and
 * has background.js add this one; a newer copy takes over and an older one
 * steps aside. The first copies spoke as 'dynaboost-canvas-code' and cannot
 * step aside, so this one speaks under another name.
 */
(function () {
  const VERSION = 6;
  if ((window.__dynaboostCodeHookV || 0) >= VERSION) return;
  window.__dynaboostCodeHookV = VERSION;
  const current = () => window.__dynaboostCodeHookV === VERSION;

  const SRC = 'dynaboost-canvas-code-v';
  const PARENT = 'https://make.powerapps.com';

  function isEditor(v) {
    return !!v && typeof v === 'object' && typeof v.getModel === 'function' && typeof v.updateOptions === 'function';
  }

  function fiberOf(el) {
    const k = Object.keys(el).find((x) => x.startsWith('__reactInternalInstance') || x.startsWith('__reactFiber'));
    return k ? el[k] : null;
  }

  // Walk up from the Monaco DOM to the component holding the instance in a ref.
  function editorFor(node) {
    let el = node.parentElement;
    while (el && !fiberOf(el)) el = el.parentElement;
    let f = el && fiberOf(el);
    for (let n = 0; f && n < 60; n++, f = f.return) {
      const cands = [f.memoizedProps, f.stateNode];
      let s = f.memoizedState;
      for (let i = 0; s && i < 30; i++, s = s.next) cands.push(s.memoizedState, s.memoizedState && s.memoizedState.current);
      for (const v of cands) {
        if (isEditor(v)) return v;
        if (v && typeof v === 'object') {
          for (const k of Object.keys(v).slice(0, 60)) {
            try {
              const x = v[k];
              if (isEditor(x)) return x;
              if (x && isEditor(x.current)) return x.current;
            } catch (e) {
              // getters that throw - skip
            }
          }
        }
      }
    }
    return null;
  }

  // The View code dialog is a Fluent dialog; the formula bar also runs on
  // Monaco but never inside one. With several open, the longest text wins.
  function readCode() {
    let best = null;
    for (const node of document.querySelectorAll('.ms-Dialog-main .monaco-editor, [role="dialog"] .monaco-editor')) {
      const ed = editorFor(node);
      const model = ed && ed.getModel();
      if (!model) continue;
      const text = model.getValue();
      if (!best || text.length > best.text.length) {
        const dialog = node.closest('.ms-Dialog-main, [role="dialog"]');
        const title = dialog && dialog.querySelector('.ms-Dialog-title, [id$="-title"]');
        best = { text: text, title: title ? title.textContent.trim() : '', screen: screenFor(text), first: firstName(text) };
      }
    }
    return best;
  }

  // ---------- apply ----------

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  function rowOf(name) {
    for (const r of document.querySelectorAll('.pa-tree-row[aria-label]')) {
      if (r.getAttribute('aria-label') === name) return r;
    }
    return null;
  }

  function levelOf(row) {
    return parseInt(row.getAttribute('aria-level') || '0', 10);
  }

  // The screen a control row sits under: an enclosing level-1 tree item
  // (nested tree), or the nearest level-1 row before it (flat tree).
  function screenOf(row) {
    let p = row.parentElement && row.parentElement.closest('.pa-tree-row');
    while (p) {
      if (levelOf(p) === 1) return p;
      p = p.parentElement && p.parentElement.closest('.pa-tree-row');
    }
    const rows = Array.from(document.querySelectorAll('.pa-tree-row'));
    for (let i = rows.indexOf(row) - 1; i >= 0; i--) if (levelOf(rows[i]) === 1) return rows[i];
    return null;
  }

  // The screen of the first top-level control in the code, while it is still
  // in the tree - remembered by the editor so a paste of new controls later
  // knows where to go.
  // The first control at the top of control code ("- Name:" at column 0).
  function firstName(text) {
    const m = String(text).match(/^-\s+([^\s:#'"][^:#]*?):\s*$/m);
    return m ? m[1].trim() : '';
  }

  function screenFor(text) {
    const m = String(text).match(/^-\s+([^\s:#'"][^:#]*?):\s*$/m);
    const row = m && rowOf(m[1].trim());
    const scr = row && screenOf(row);
    return scr ? scr.getAttribute('aria-label') : '';
  }

  function select(row) {
    const r = row.getBoundingClientRect();
    const at = { bubbles: true, cancelable: true, clientX: r.left + 24, clientY: r.top + r.height / 2, button: 0 };
    row.dispatchEvent(new MouseEvent('mousedown', at));
    row.dispatchEvent(new MouseEvent('mouseup', at));
    row.dispatchEvent(new MouseEvent('click', at));
    if (row.focus) row.focus();
  }

  async function waitItem(re, tries) {
    for (let i = 0; i < (tries || 20); i++) {
      await sleep(100);
      const item = Array.from(document.querySelectorAll('[role="menuitem"]')).find((m) => re.test(m.textContent.trim()));
      if (item) return item;
    }
    return null;
  }

  function closeMenus() {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  }

  async function menuItem(row, re) {
    const r = row.getBoundingClientRect();
    row.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: r.left + 24, clientY: r.top + r.height / 2, button: 2 }));
    const item = await waitItem(re);
    if (!item) closeMenus();
    return item;
  }

  // An item straight in the context menu, or under a submenu (Reorder).
  async function menuPath(row, sub, re) {
    const direct = await menuItem(row, new RegExp('(' + re.source + ')|(' + sub.source + ')', 'i'));
    if (!direct) return null;
    if (re.test(direct.textContent.trim())) return direct;
    direct.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
    direct.dispatchEvent(new MouseEvent('mouseenter'));
    direct.click();
    const item = await waitItem(re, 10);
    if (!item) closeMenus();
    return item;
  }

  function closeViewCode() {
    for (const dlg of document.querySelectorAll('.ms-Dialog-main')) {
      if (!dlg.querySelector('.monaco-editor')) continue;
      const btn = dlg.querySelector('button[aria-label="Close"], button[aria-label="Zamknij"], .ms-Dialog-button--close');
      if (btn) btn.click();
    }
  }

  // The row one level up: the enclosing tree item (nested tree) or the
  // nearest shallower row before it (flat tree).
  function parentOf(row) {
    const up = row.parentElement && row.parentElement.closest('.pa-tree-row');
    if (up) return up;
    const lvl = levelOf(row);
    const rows = Array.from(document.querySelectorAll('.pa-tree-row'));
    for (let i = rows.indexOf(row) - 1; i >= 0; i--) if (levelOf(rows[i]) === lvl - 1) return rows[i];
    return null;
  }

  function childrenOf(row) {
    const lvl = levelOf(row);
    const nested = Array.from(row.querySelectorAll('.pa-tree-row')).filter((r) => levelOf(r) === lvl + 1);
    if (nested.length) return nested;
    const rows = Array.from(document.querySelectorAll('.pa-tree-row'));
    const out = [];
    for (let i = rows.indexOf(row) + 1; i < rows.length && levelOf(rows[i]) > lvl; i++) if (levelOf(rows[i]) === lvl + 1) out.push(rows[i]);
    return out;
  }

  // The screens: the top level of the tree, without App and the host
  // objects an embedded app has beside its screens (a canvas app in a
  // model-driven form has ModelDrivenFormIntegration there).
  const NOT_SCREENS = /^(App|Host|ModelDrivenFormIntegration|SharePointIntegration|TeamsIntegration)$/;
  function screens() {
    return Array.from(document.querySelectorAll('.pa-tree-row')).filter((r) => levelOf(r) === 1 && !NOT_SCREENS.test(r.getAttribute('aria-label') || ''));
  }

  const screenNames = () => screens().map((r) => r.getAttribute('aria-label')).filter(Boolean);

  // Collapsed branches have no rows in the DOM. Studio's own "Expand all"
  // on each screen puts them there.
  async function expandAll(log) {
    for (const scr of screens()) {
      const name = scr.getAttribute('aria-label');
      const row = rowOf(name) || scr;
      const item = await menuItem(row, /^(Expand all|Rozwiń wszystko)$/i);
      if (item) {
        item.click();
        log.push('expand all: ' + name);
        await sleep(300);
      }
    }
    // A Studio whose menu has no Expand all (or one that left branches
    // closed): each closed branch by its own chevron, level by level, as a
    // click does - the rows under it are put in the tree as it opens.
    let opened = 0;
    for (let round = 0; round < 12; round++) {
      const closed = Array.from(document.querySelectorAll('.pa-tree-row[aria-expanded="false"]')).filter((r) => !NOT_SCREENS.test(labelOf(r) || ''));
      if (!closed.length) break;
      let moved = 0;
      for (const r of closed) {
        const name = labelOf(r);
        if (name && (await setOpen(name, true, []))) moved++;
      }
      opened += moved;
      if (!moved) break;
      await sleep(150);
    }
    if (opened) log.push('opened ' + opened + ' branch(es) by their chevrons');
  }

  // ---------- tree state ----------

  function labelOf(row) {
    return row.getAttribute('aria-label');
  }

  function openNames() {
    return new Set(Array.from(document.querySelectorAll('.pa-tree-row[aria-expanded="true"]')).map(labelOf));
  }

  // The row's own expand chevron - not one of its children's.
  function chevronOf(row) {
    for (const c of row.querySelectorAll('[class*="expandIcon"], [class*="ExpandIcon"], [class*="chevron"], [class*="Chevron"]')) {
      if (c.closest('.pa-tree-row') === row) return c;
    }
    return null;
  }

  function isOpen(name) {
    const r = rowOf(name);
    return !!r && r.getAttribute('aria-expanded') === 'true';
  }

  /* Open or close one branch: its chevron first (one level, exactly what a
   * click does), Studio's own Expand all / Collapse all from the row's menu
   * when the chevron does not take. */
  async function setOpen(name, open, log) {
    const row = rowOf(name);
    if (!row || !row.hasAttribute('aria-expanded') || isOpen(name) === open) return true;
    const chev = chevronOf(row);
    if (chev) {
      const r = chev.getBoundingClientRect();
      const at = { bubbles: true, cancelable: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, button: 0 };
      chev.dispatchEvent(new MouseEvent('mousedown', at));
      chev.dispatchEvent(new MouseEvent('mouseup', at));
      chev.dispatchEvent(new MouseEvent('click', at));
      for (let i = 0; i < 10 && isOpen(name) !== open; i++) await sleep(50);
      if (isOpen(name) === open) return true;
    }
    const item = await menuItem(rowOf(name), open ? /^(Expand all|Rozwiń wszystko)$/i : /^(Collapse all|Zwiń wszystko)$/i);
    if (item) {
      item.click();
      for (let i = 0; i < 10 && isOpen(name) !== open; i++) await sleep(50);
    }
    if (isOpen(name) !== open) log.push('could not ' + (open ? 'expand ' : 'collapse ') + name);
    return isOpen(name) === open;
  }

  /* Put the tree back the way it was: every branch open now that was closed
   * before gets closed, deepest first so nothing is hidden before its turn.
   * `renamed` maps a new name to the one it replaced, so the new control
   * takes over the old one's open/closed state. */
  async function restoreTree(before, renamed, log) {
    const was = (n) => before.has(n) || (renamed[n] != null && before.has(renamed[n]));
    const extra = Array.from(document.querySelectorAll('.pa-tree-row[aria-expanded="true"]'))
      .filter((r) => !was(labelOf(r)))
      .sort((a, b) => levelOf(b) - levelOf(a))
      .map(labelOf);
    for (const n of extra) await setOpen(n, false, log);
    for (const n of Object.keys(renamed)) if (was(n)) await setOpen(n, true, log);
    if (extra.length) log.push('tree put back: closed ' + extra.length + ' branch(es) opened on the way');
  }

  // A control among its parent's own children - never one of the same name elsewhere.
  function childIn(parentName, name) {
    const p = rowOf(parentName);
    return p ? childrenOf(p).find((r) => labelOf(r) === name) || null : null;
  }

  async function removeIn(parentName, name, log) {
    const find = () => childIn(parentName, name);
    if (!find()) return 'gone';
    select(find());
    await sleep(150);
    const row = find();
    if (!row) return 'gone';
    const del = await menuItem(row, /^(Delete|Usuń)\b/i);
    if (!del) return 'no-delete';
    del.click();
    for (let i = 0; i < 20 && find(); i++) await sleep(100);
    if (find()) return 'delete-failed';
    log.push('deleted ' + name + ' from ' + parentName);
    return 'ok';
  }

  async function pasteInto(name, yaml, log) {
    const target = rowOf(name);
    if (!target) return false;
    select(target);
    await sleep(200);
    // Choosing a row can draw the tree anew: the row as it is now, never the
    // one from before the click (a paste sent to a row no longer in the page
    // reaches nobody).
    const row = rowOf(name) || target;
    if (!row.isConnected) {
      log.push('the row of ' + name + ' left the tree while it was chosen');
      return false;
    }
    if (!row.contains(document.activeElement) && row.focus) row.focus();
    const dt = new DataTransfer();
    dt.setData('text/plain', yaml);
    const ev = new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true });
    const into = row.contains(document.activeElement) ? document.activeElement : row;
    into.dispatchEvent(ev);
    log.push('pasted into ' + name + (ev.defaultPrevented ? '' : ' (Studio did not take the paste event)'));
    return ev.defaultPrevented;
  }

  /* Studio's answer to code it cannot take: an Error dialog ("There's
   * something wrong with the pasted code") with the parser's details behind
   * Show more. Read and closed; '' once the pasted control is in the tree, or
   * when no such dialog comes. */
  const DIALOGS = '[role="dialog"], [role="alertdialog"], .ms-Dialog-main';
  const REFUSED = /pasted code|wklejon|\bPA\d{4}\b|Source Code schema/i;
  const dialogs = () => new Set(document.querySelectorAll(DIALOGS));

  async function refusal(before, names, log) {
    for (let i = 0; i < 20; i++) {
      await sleep(100);
      const dlg = Array.from(document.querySelectorAll(DIALOGS)).find((d) => !before.has(d) && REFUSED.test(d.textContent || ''));
      if (!dlg) {
        if (names.length && rowOf(names[0])) return '';
        continue;
      }
      const more = Array.from(dlg.querySelectorAll('button, [role="button"]')).find((b) => /^(Show more|Pokaż więcej)$/i.test(b.textContent.trim()));
      if (more) {
        more.click();
        await sleep(250);
      }
      const text = Array.from(dlg.querySelectorAll('textarea')).map((t) => t.value).join('\n') || dlg.innerText || dlg.textContent || '';
      const m = text.match(/Details:\s*([\s\S]*?)(?:\n\s*Note:|\n\s*Session ID|$)/i);
      const details = (m ? m[1] : text).trim().split(/\s*\n\s*/).filter(Boolean).join(' · ').slice(0, 600) || 'no details';
      const close =
        Array.from(dlg.querySelectorAll('button')).find((b) => /^(Close|Zamknij|OK)$/i.test(b.textContent.trim())) ||
        dlg.querySelector('button[aria-label="Close"], button[aria-label="Zamknij"]');
      if (close) close.click();
      else closeMenus();
      log.push('Studio refused the paste: ' + details);
      await sleep(200);
      return details;
    }
    return '';
  }

  /* The paste refused: what was deleted for it comes back with Studio's own
   * Undo - once per control deleted, until each is in the tree again. */
  async function undoDeletes(names, log) {
    const back = () => names.filter((n) => rowOf(n));
    for (let i = 0; i < names.length && back().length < names.length; i++) {
      const had = back().length;
      const btn = Array.from(document.querySelectorAll('button[aria-label], [role="menuitem"][aria-label]')).find(
        (b) => /^(Undo|Cofnij)\b/i.test(b.getAttribute('aria-label')) && !b.disabled && b.getAttribute('aria-disabled') !== 'true'
      );
      if (btn) btn.click();
      else (document.activeElement || document.body).dispatchEvent(new KeyboardEvent('keydown', { key: 'z', code: 'KeyZ', ctrlKey: true, bubbles: true, cancelable: true }));
      log.push('undo ' + (i + 1) + (btn ? '' : ' (Ctrl+Z)'));
      for (let k = 0; k < 10 && back().length === had; k++) await sleep(100);
    }
    const now = back();
    log.push(now.length === names.length ? 'deleted controls are back: ' + now.join(', ') : 'back: ' + (now.join(', ') || 'none') + ' of ' + names.join(', '));
    return now;
  }

  /* What came in with a paste: the controls named at its top must show
   * under the parent, and the ones inside them once their branches are
   * opened - only the branches of what was just pasted. Studio drops what it
   * cannot create (an unknown control or version) without a word, and names
   * a copy Name_1 when Name is taken elsewhere in the app; this is the one
   * place that says so. */
  async function verifyPaste(parent, top, all, containers, log) {
    await openOne(parent);
    const kid = (n) => !!childIn(parent, n);
    for (let i = 0; i < 30 && !top.every((n) => kid(n) || kid(n + '_1')); i++) await sleep(100);
    for (const c of containers) if (rowOf(c)) await openOne(c);
    await sleep(150);
    const dup = top.filter((n) => !kid(n) && kid(n + '_1')).map((n) => n + '_1');
    if (dup.length) log.push('Studio named the pasted copy ' + dup.join(', ') + ' - a control of that name is somewhere else in the app');
    const inner = new Set(top);
    const missing = (all.length ? all : top).filter((n) => (inner.has(n) ? !kid(n) && !kid(n + '_1') : !rowOf(n) && !rowOf(n + '_1')));
    log.push(missing.length ? 'not created by Studio: ' + missing.join(', ') : 'in the tree: ' + (all.length || top.length) + ' control(s)');
    return { missing: missing, dup: dup };
  }

  function indexIn(parentName, name) {
    const p = rowOf(parentName);
    return p ? childrenOf(p).map(labelOf).indexOf(name) : -1;
  }

  /* Put a pasted control at a position among its siblings - its old one, or
   * next to the control beside it in the code (order is layout in an
   * auto-layout container, and z-order on a screen). Studio's Reorder menu moves one step
   * per click; which item goes which way is read from the tree. Best effort: a
   * failure is logged. */
  const UP = /^(Bring forward|Move up|Przesuń do przodu|Przenieś w górę)$/i;
  const DOWN = /^(Send backward|Move down|Przesuń do tyłu|Przenieś w dół)$/i;
  const REORDER = /^(Reorder|Zmień kolejność)$/i;

  async function reorder(name, parentName, want, log) {
    let now = indexIn(parentName, name);
    if (want < 0 || now < 0 || now === want) return true;
    let toward = now > want ? UP : DOWN;
    let away = now > want ? DOWN : UP;
    let swapped = false;
    for (let step = 0; step < 40 && now !== want; step++) {
      const row = childIn(parentName, name);
      if (!row) break;
      select(row);
      await sleep(120);
      const item = await menuPath(row, REORDER, toward);
      if (!item) {
        log.push('reorder: no "' + toward.source + '" in the menu');
        break;
      }
      item.click();
      await sleep(250);
      const next = indexIn(parentName, name);
      if (Math.abs(next - want) >= Math.abs(now - want)) {
        if (swapped) break;
        swapped = true; // that item moves the other way in this tree
        const t = toward;
        toward = away;
        away = t;
      }
      now = next;
    }
    log.push(now === want ? 'moved ' + name + ' to position ' + (want + 1) + ' in ' + parentName : 'could not move ' + name + ' to position ' + (want + 1) + ' in ' + parentName + ' (now ' + (now + 1) + ')');
    return now === want;
  }

  // A control next to another in the parent: right after it or right before it.
  async function placeBeside(name, ref, where, parentName, log) {
    const kids = childrenOf(rowOf(parentName) || document.body).map(labelOf);
    const i = kids.indexOf(name);
    const r = kids.indexOf(ref);
    if (i < 0 || r < 0) return false;
    const want = where === 'after' ? (i > r ? r + 1 : r) : i > r ? r : r - 1;
    return reorder(name, parentName, want, log);
  }

  // ---------- apply: the changes, one object at a time ----------
  //
  // The editor compares the code with what Studio has (as loaded, or as last
  // applied) and sends only the changes, each on one named object in one
  // parent: delete a control, replace one (delete, paste the new code in its
  // parent, put it back in its place), add new ones (one paste into the
  // parent), or clear a screen. Each op names its parent and the path to it
  // from the screen; only the branches on that path are opened, and the tree
  // is left as it was found.

  const list = (v) => (Array.isArray(v) ? v.map(String) : []);

  // The rows above a row, from its screen down to its parent.
  function ancestorsOf(row) {
    const out = [];
    for (let p = parentOf(row), n = 0; p && n < 40; p = parentOf(p), n++) out.unshift(labelOf(p));
    return out;
  }

  // Open one branch - its arrow, else the right arrow key on the row (as the
  // keyboard does in Studio's tree). Never Studio's Expand all: that opens
  // everything under it.
  async function openOne(name) {
    const isOpenNow = () => {
      const r = rowOf(name);
      return !r || !r.hasAttribute('aria-expanded') || r.getAttribute('aria-expanded') === 'true';
    };
    if (isOpenNow()) return true;
    const chev = chevronOf(rowOf(name));
    if (chev) {
      const r = chev.getBoundingClientRect();
      const at = { bubbles: true, cancelable: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, button: 0 };
      chev.dispatchEvent(new MouseEvent('mousedown', at));
      chev.dispatchEvent(new MouseEvent('mouseup', at));
      chev.dispatchEvent(new MouseEvent('click', at));
      for (let i = 0; i < 10 && !isOpenNow(); i++) await sleep(50);
      if (isOpenNow()) return true;
    }
    const row = rowOf(name);
    if (row) {
      if (row.focus) row.focus();
      row.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', code: 'ArrowRight', bubbles: true, cancelable: true }));
      for (let i = 0; i < 10 && !isOpenNow(); i++) await sleep(50);
    }
    return isOpenNow();
  }

  // Down a path - the screen, then each branch to the parent, the parent
  // itself opened too so its children show.
  async function revealPath(path, log) {
    for (const name of path) {
      let row = rowOf(name);
      for (let i = 0; i < 12 && !row; i++) {
        await sleep(60);
        row = rowOf(name);
      }
      if (!row) return false;
      if (!(await openOne(name))) {
        log.push('could not open ' + name + ' in the tree');
        return false;
      }
    }
    return true;
  }

  // The search box of Studio's tree view, when it has one.
  function treeSearchBox() {
    const first = document.querySelector('.pa-tree-row');
    const tree = first && first.closest('[role="tree"]');
    let el = tree;
    for (let i = 0; el && i < 8; i++, el = el.parentElement) {
      const box = Array.from(el.querySelectorAll('input')).find(
        (x) => !tree.contains(x) && (x.type === 'search' || /search|szukaj|wyszukaj/i.test((x.placeholder || '') + ' ' + (x.getAttribute('aria-label') || '')))
      );
      if (box) return box;
    }
    return null;
  }

  function setInput(input, value) {
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    set.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }

  // A control in a closed branch, found with the tree's own search: the path
  // to it is read while the search shows it, then the search is put back.
  async function searchTree(name, log) {
    const box = treeSearchBox();
    if (!box) return null;
    const was = box.value;
    setInput(box, name);
    let row = null;
    for (let i = 0; i < 25 && !(row = rowOf(name)); i++) await sleep(80);
    const path = row ? ancestorsOf(row) : null;
    setInput(box, was);
    await sleep(250);
    if (!row || (!path.length && levelOf(row) > 1)) {
      log.push('the tree search did not show ' + name);
      return null;
    }
    log.push('found ' + name + ' with the tree search: ' + path.concat(name).join(' > '));
    return path;
  }

  /* Where a control is: its row when it shows; the tree's search; else the
   * closed branches opened level by level until it shows, within a time
   * budget (what is opened here is closed again at the end). Its ancestors,
   * screen first, or null. */
  async function locate(name, log, budget) {
    const row = rowOf(name);
    if (row) return ancestorsOf(row);
    const found = await searchTree(name, log);
    if (found) return found;
    const t0 = Date.now();
    for (let round = 0; round < 15 && Date.now() - t0 < budget; round++) {
      const closed = Array.from(document.querySelectorAll('.pa-tree-row[aria-expanded="false"]')).filter((r) => !NOT_SCREENS.test(labelOf(r) || ''));
      if (!closed.length) break;
      const lvl = Math.min.apply(null, closed.map(levelOf));
      for (const r of closed.filter((x) => levelOf(x) === lvl)) {
        if (Date.now() - t0 > budget) break;
        await openOne(labelOf(r));
        const hit = rowOf(name);
        if (hit) {
          log.push('found ' + name + ' under ' + ancestorsOf(hit).join(' > '));
          return ancestorsOf(hit);
        }
      }
    }
    log.push('could not find ' + name + ' in the tree');
    return null;
  }

  // The parent of an op, opened: down its path; a path no longer true (moved
  // in Studio since) is found again.
  async function reach(op, log) {
    const parent = String(op.parent || '');
    const path = list(op.path);
    if (path.length && path[path.length - 1] === parent && (await revealPath(path, log))) return true;
    const above = await locate(parent, log, 20000);
    return !!above && revealPath(above.concat(parent), log);
  }

  async function runOp(op, log) {
    const parent = String(op.parent || '');
    if (!parent || !(await reach(op, log))) return { ok: false, error: 'no-parent', name: parent };

    if (op.kind === 'delete') {
      const r = await removeIn(parent, String(op.name), log);
      return r === 'ok' || r === 'gone' ? { ok: true, kind: 'delete', parent: parent, removed: [String(op.name)] } : { ok: false, error: r, name: String(op.name) };
    }

    if (op.kind === 'clear') {
      const kids = childrenOf(rowOf(parent)).map(labelOf);
      const removed = [];
      for (const n of kids) {
        const r = await removeIn(parent, n, log);
        if (r === 'gone') continue;
        if (r !== 'ok') return { ok: false, error: r, name: n, deleted: removed };
        removed.push(n);
      }
      return { ok: true, kind: 'clear', parent: parent, removed: removed };
    }

    // replace / add: what goes first - the control replaced (its place kept)
    // and, from an apply that stopped half-way, the new ones already in this
    // parent (replaced, not doubled).
    const top = list(op.top);
    const old = op.kind === 'replace' ? String(op.name) : '';
    const at = old ? indexIn(parent, old) : -1;
    const here = childrenOf(rowOf(parent)).map(labelOf);
    const clear = (old ? [old] : []).concat(top.filter((n) => n !== old && here.indexOf(n) >= 0));
    const deleted = [];
    for (const n of clear) {
      const r = await removeIn(parent, n, log);
      if (r === 'gone') continue;
      if (r !== 'ok') return { ok: false, error: r, name: n, deleted: deleted };
      deleted.push(n);
    }
    const before = dialogs();
    const took = await pasteInto(parent, String(op.yaml || ''), log);
    const refused = await refusal(before, top, log);
    if (refused || (!took && !top.some((n) => childIn(parent, n)))) {
      const back = deleted.length ? await undoDeletes(deleted, log) : [];
      return {
        ok: false,
        error: refused ? 'paste-refused' : 'paste-lost',
        message: refused || '',
        name: refused ? top[0] : parent,
        restored: back,
        deleted: deleted.filter((n) => back.indexOf(n) < 0)
      };
    }
    const v = await verifyPaste(parent, top, list(op.all), list(op.containers), log);
    // Its place: where the control it replaces was; new ones beside the
    // control next to them in the code.
    let placed = true;
    if (at >= 0 && top.length && childIn(parent, top[0])) placed = await reorder(top[0], parent, at, log);
    else if (op.anchor && op.anchor.ref && childIn(parent, String(op.anchor.ref))) {
      // Which way this parent lists its children against the code: as the
      // code says (an auto-layout container as written; a screen or a manual
      // one in z-order, the last in the code on top); else as its other
      // children in the code stand in the tree; else as Studio placed the
      // paste - on top: z-order, at the end: as written.
      const kids = childrenOf(rowOf(parent)).map(labelOf);
      let side = op.side === 'same' || op.side === 'reverse' ? op.side : '';
      if (!side) {
        const at2 = list(op.order).filter((n) => top.indexOf(n) < 0).map((n) => kids.indexOf(n)).filter((i) => i >= 0);
        if (at2.length > 1) side = at2.every((v, i) => !i || v > at2[i - 1]) ? 'same' : at2.every((v, i) => !i || v < at2[i - 1]) ? 'reverse' : '';
      }
      if (!side) {
        const pos = top.map((n) => kids.indexOf(n)).filter((i) => i >= 0);
        if (pos.length && Math.max.apply(null, pos) < top.length) side = 'reverse';
        else if (pos.length && Math.min.apply(null, pos) >= kids.length - top.length) side = 'same';
      }
      if (side) {
        const prev = !!op.anchor.prev;
        const where = prev === (side === 'same') ? 'after' : 'before';
        let ref = String(op.anchor.ref);
        for (const n of prev ? top : top.slice().reverse()) {
          if (!childIn(parent, n)) continue;
          placed = (await placeBeside(n, ref, where, parent, log)) && placed;
          ref = n;
        }
      } else log.push('left where Studio pasted it: cannot tell how ' + parent + ' orders its controls');
    }
    return { ok: true, kind: op.kind, parent: parent, removed: deleted, added: top, missing: v.missing, renamed: v.dup, placed: placed, focus: top[0] || '' };
  }

  async function runOps(d) {
    if (!document.querySelector('.pa-tree-row')) return { error: 'no-tree' };
    closeViewCode();
    await sleep(300);
    const log = [];
    const before = openNames();
    const done = [];
    let fail = null;
    for (const op of Array.isArray(d.ops) ? d.ops : []) {
      log.push('- ' + op.kind + ' ' + (op.kind === 'delete' || op.kind === 'replace' ? op.name : list(op.top).join(', ') || '') + ' in ' + op.parent);
      const r = await runOp(op, log);
      if (!r.ok) {
        fail = Object.assign({ op: op.kind }, r);
        break;
      }
      done.push(r);
    }
    // The tree as it was found, the first control changed chosen.
    try {
      const focus = (done.find((r) => r.focus) || {}).focus;
      if (focus && rowOf(focus)) {
        select(rowOf(focus));
        await sleep(150);
      }
      await restoreTree(before, {}, log);
    } catch (e) {
      log.push('could not put the tree back: ' + e.message);
    }
    return fail ? Object.assign({ done: done, log: log }, fail, { ok: false }) : { ok: true, done: done, log: log };
  }

  // Where a control is, for the editor (what it loaded but cannot see).
  async function find(d) {
    if (!document.querySelector('.pa-tree-row')) return { error: 'no-tree' };
    const log = [];
    const before = openNames();
    const path = await locate(String(d.name || ''), log, 25000);
    await restoreTree(before, {}, log);
    return path ? { ok: true, path: path, log: log } : { error: 'not-found', log: log };
  }

  /* The row chosen in Studio's tree. Its Fluent tree keeps aria-selected
   * false and marks the chosen row by the one tabindex="0" (roving focus);
   * older trees by aria-selected / aria-current. */
  function chosenRow() {
    return document.querySelector('.pa-tree-row[aria-selected="true"], .pa-tree-row[aria-current="true"]') || document.querySelector('.pa-tree-row[tabindex="0"]');
  }

  // Where new code could go: the screens, and what is chosen in the tree (a
  // screen or a container itself, a control's parent).
  function where() {
    if (!document.querySelector('.pa-tree-row')) return { error: 'no-tree' };
    const r = chosenRow();
    let chosen = null;
    if (r && !NOT_SCREENS.test(labelOf(r) || '')) {
      const t = levelOf(r) === 1 || r.hasAttribute('aria-expanded') ? r : parentOf(r);
      if (t && !NOT_SCREENS.test(labelOf(t) || '')) chosen = { name: labelOf(t), path: ancestorsOf(t).concat(labelOf(t)), picked: labelOf(r) };
    }
    return { ok: true, screens: screenNames(), chosen: chosen };
  }

  // ---------- the Expand tree toggle ----------

  let treeBefore = null;

  async function tree(op) {
    if (!document.querySelector('.pa-tree-row')) return { error: 'no-tree' };
    const log = [];
    if (op === 'expand') {
      if (!treeBefore) treeBefore = openNames();
      await expandAll(log);
    } else if (treeBefore) {
      await restoreTree(treeBefore, {}, log);
      treeBefore = null;
    } else {
      // Nothing remembered (Studio was reloaded since): fold each screen.
      for (const scr of screens()) {
        const item = await menuItem(scr, /^(Collapse all|Zwiń wszystko)$/i);
        if (item) {
          item.click();
          log.push('collapse all: ' + labelOf(scr));
          await sleep(250);
        }
      }
    }
    return { ok: true, log: log };
  }

  window.addEventListener('message', async (e) => {
    if (e.origin !== PARENT) return;
    const d = e.data;
    if (!d || d.source !== SRC || !current()) return;
    if (d.type === 'hello') {
      e.source.postMessage({ source: SRC, type: 'hello', nonce: d.nonce, version: VERSION }, PARENT);
      return;
    }
    if (d.type === 'tree') {
      let result;
      try {
        result = await tree(d.op === 'expand' ? 'expand' : 'restore');
      } catch (err) {
        result = { error: 'exception', message: String(err && err.message) };
      }
      e.source.postMessage(Object.assign({ source: SRC, type: 'tree-done', nonce: d.nonce }, result), PARENT);
      return;
    }
    // The editor's work: answered with 'alive' every 3 s while it goes on,
    // so a long apply is waited for - only silence is a failure.
    const answer = async (type, work) => {
      const beat = setInterval(() => e.source.postMessage({ source: SRC, type: 'alive', nonce: d.nonce }, PARENT), 3000);
      let result;
      try {
        result = await work();
      } catch (err) {
        result = { error: 'exception', message: String(err && err.message) };
      }
      clearInterval(beat);
      e.source.postMessage(Object.assign({ source: SRC, type: type, nonce: d.nonce, version: VERSION }, result), PARENT);
    };
    if (d.type === 'ops') return answer('ops-done', () => runOps(d));
    if (d.type === 'find') return answer('found', () => find(d));
    if (d.type === 'where') return answer('where-done', async () => where());
    // An editor tab from before an update speaks the old way.
    if (d.type === 'apply') {
      e.source.postMessage({ source: SRC, type: 'applied', nonce: d.nonce, version: VERSION, error: 'exception', message: 'this editor tab is from before an update - close it and open Edit screen code again.' }, PARENT);
      return;
    }
    if (d.type !== 'request') return;
    let found = null;
    let path = [];
    try {
      found = readCode();
      // Where the code came from: the path to the parent of its first
      // control - its row when it shows, else the tree's own search.
      if (found && found.first) {
        const row = rowOf(found.first);
        path = row ? ancestorsOf(row) : (await searchTree(found.first, [])) || [];
      }
    } catch (err) {
      // Studio changed shape - answer "nothing" rather than stay silent.
    }
    e.source.postMessage(
      { source: SRC, type: 'code', nonce: d.nonce, version: VERSION, text: found ? found.text : null, title: found ? found.title : '', screen: found ? found.screen : '', path: path },
      PARENT
    );
  });
})();
