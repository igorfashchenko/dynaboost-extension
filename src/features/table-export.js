/* Feature: Table export.
 *
 * An action tile: clicking it scrapes the biggest grid on the page and opens a
 * window with the result as Markdown or CSV, or as a CSV or Excel file. Works on the Columns view in
 * make.powerapps.com and on any other Fluent grid, falling back to the header
 * text printed on the page.
 */
(function () {
  const ICON =
    '<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">' +
    '<rect x="3" y="4" width="18" height="16" rx="2" stroke="#3D8BFF" stroke-width="1.6"/>' +
    '<path d="M3 9h18M9 9v11" stroke="#3D8BFF" stroke-width="1.6"/>' +
    '<path d="M14 13.5h5m0 0-2-2m2 2-2 2" stroke="#E3B04B" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>' +
    '</svg>';

  // Known labels for the "Columns" view in make.powerapps.com. Other grids
  // (Tables, Choices, Solutions...) use the header text read off the page.
  const LABELS = {
    displayName: 'Display name',
    uniqueName: 'Name',
    'dataType.text': 'Data type',
    formattedIsManaged: 'Managed',
    isCustomized: 'Customized',
    formattedIsCustomizable: 'Customizable',
    formattedIsRequired: 'Required',
    formattedIsSearchable: 'Searchable'
  };
  // Technical columns (checkbox, "..." context menu) that we skip.
  const SKIP_KEYS = new Set(['col0', 'contextualMenu']);
  // Badges appended to the name (e.g. "ProjectCustom").
  const BADGES = ['Primary name column', 'Custom', 'Managed'];
  // Screen-reader-only text explaining a badge, e.g. "This is a custom column."
  const TOOLTIP_RE = /This is (a|the) [a-z\s]+ column\.?/gi;

  function cleanText(el) {
    return el ? el.textContent.replace(/\s+/g, ' ').trim() : '';
  }

  // Like cleanText, but skips visually hidden text (screen-reader descriptions
  // appended to "Custom" / "Managed" / "Primary name column" badges). Such text
  // renders at ~1x1px regardless of its content, so this holds no matter how
  // long or different a given badge's text is.
  function visibleText(el) {
    if (!el) return '';
    let text = '';
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (!node.nodeValue || !node.nodeValue.trim()) return NodeFilter.FILTER_SKIP;
        const parent = node.parentElement;
        if (!parent) return NodeFilter.FILTER_REJECT;
        const style = getComputedStyle(parent);
        if (style.display === 'none' || style.visibility === 'hidden') return NodeFilter.FILTER_REJECT;
        const rect = parent.getBoundingClientRect();
        if (rect.width <= 1 || rect.height <= 1) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    let n;
    while ((n = walker.nextNode())) text += n.nodeValue;
    return text.replace(/\s+/g, ' ').trim();
  }

  function cleanDisplayName(raw) {
    let s = raw.replace(TOOLTIP_RE, '');
    let changed = true;
    while (changed) {
      changed = false;
      for (const b of BADGES) {
        if (s.endsWith(b)) {
          s = s.slice(0, s.length - b.length);
          changed = true;
        }
      }
    }
    return s.trim();
  }

  /* The documents a grid may be in: the page and the frames of its own
   * origin (a frame of another site cannot be read from here). */
  function docsOf(root, out) {
    out.push(root);
    for (const f of root.querySelectorAll('iframe, frame')) {
      try {
        if (f.contentDocument && f.contentDocument.body) docsOf(f.contentDocument, out);
      } catch (e) {
        /* another site's frame */
      }
    }
    return out;
  }

  /* The grid with the most cells: a Fluent list (role grid), or a grid of
   * another make - a tree grid, or one drawn in parts (its rows split
   * between a pinned and a scrolled part, as a data grid with frozen
   * columns does). */
  function findGrid() {
    let best = null;
    let bestCount = 0;
    for (const d of docsOf(document, [])) {
      for (const g of d.querySelectorAll('[role="grid"], [role="treegrid"]')) {
        const count = g.querySelectorAll('[role="gridcell"]').length;
        if (count > bestCount) {
          best = g;
          bestCount = count;
        }
      }
    }
    return best;
  }

  const scrolls = (node) => {
    const style = getComputedStyle(node);
    return /(auto|scroll)/.test(style.overflowY) && node.scrollHeight > node.clientHeight + 5;
  };

  /* What scrolls the rows: a box between a row and the grid (a grid that
   * scrolls inside itself), else one around the grid. */
  function findScrollParent(grid) {
    const row = getRows(grid)[0];
    for (let node = row && row.parentElement; node && node !== grid; node = node.parentElement) {
      if (scrolls(node)) return node;
    }
    const doc = grid.ownerDocument;
    for (let node = grid; node && node !== doc.body; node = node.parentElement) {
      if (scrolls(node)) return node;
    }
    return doc.scrollingElement || doc.documentElement;
  }

  // A column's key: the list's own name for it, else its place.
  function keyOf(c, i) {
    const k = c.getAttribute('data-automation-key') || c.getAttribute('data-item-key') || c.getAttribute('col-id');
    if (k) return k;
    const at = c.getAttribute('aria-colindex');
    return at ? 'c' + at : 'col' + i;
  }

  /* What a cell shows, as a person reads it: the icon font's glyphs (a
   * column type's or a lock's icon) left out, the copy a cell keeps for a
   * screen reader or a tooltip left out ("Contoso Contoso"), and its
   * Read only mark. */
  const GLYPHS = /[\ue000-\uf8ff]/g;
  function shown(el) {
    let t = cleanText(el);
    if (!t) return '';
    const plain = t.replace(GLYPHS, '').replace(/\s+/g, ' ').trim();
    if (plain !== t || undouble(plain) !== plain) t = visibleText(el).replace(GLYPHS, '').replace(/\s+/g, ' ').trim();
    else t = plain;
    t = undouble(t.replace(/\s*\bRead only$/i, '').replace(/\s*\bPlaceholder Icon Tooltip\b/i, '').trim());
    return t;
  }

  /* A column of the row's checkbox or menu, not of the data: a checkbox
   * that shows - a data grid keeps a hidden Select all in every header. */
  const isPicker = (c) =>
    Array.from(c.querySelectorAll('input[type="checkbox"], [role="checkbox"]')).some(
      (e) => !e.closest('[hidden], [aria-hidden="true"], .ag-hidden') && e.getClientRects().length > 0
    );

  // A name like an attribute's logical name: the column's schema name.
  const SCHEMA = /^[a-z][a-z0-9]*_?[a-z0-9_]*$/;

  function getHeaders(grid) {
    const seen = new Set();
    const out = [];
    Array.from(grid.querySelectorAll('[role="columnheader"]')).forEach((c, i) => {
      const key = keyOf(c, i);
      if (SKIP_KEYS.has(key) || seen.has(key) || isPicker(c)) return;
      const text = c.querySelector('[class*="header-cell-text"], [class*="headerText"]');
      // The name as shown (not the column type a screen reader is told by
      // the icon beside it), else as told to a screen reader or a tooltip.
      const named = [visibleText(c), text && visibleText(text), c.getAttribute('aria-label'), ...Array.from(c.querySelectorAll('[title], [aria-label]'), (e) => e.getAttribute('title') || e.getAttribute('aria-label'))];
      let label = '';
      for (const n of named) {
        const v = String(n || '').replace(GLYPHS, '').replace(/^Sort by\s*/i, '').replace(/[▲▼↑↓]/g, '').replace(/\s+/g, ' ').trim();
        if (v) {
          label = v;
          break;
        }
      }
      if (!label) label = shown(c).replace(/^Sort by\s*/i, '').replace(/[▲▼↑↓]/g, '').trim();
      // A column with no name is the row's checkbox or its menu.
      if (!label && !LABELS[key]) return;
      seen.add(key);
      // A data grid names its columns by their logical names (col-id); a list
      // of the portal by names of its own, not shown as schema names.
      const id = c.getAttribute('col-id') || '';
      out.push({ key: key, label: label, schema: id === key && SCHEMA.test(id) ? id : '' });
    });
    return out;
  }

  function getRows(grid) {
    return Array.from(grid.querySelectorAll('[role="row"]')).filter((r) => r.querySelector('[role="gridcell"]'));
  }

  // The row a part belongs to, where a row is drawn in parts.
  const rowIndex = (row) => row.getAttribute('aria-rowindex') || row.getAttribute('row-index') || '';

  function extractRow(row, obj) {
    const out = obj || {};
    Array.from(row.querySelectorAll('[role="gridcell"]')).forEach((cell, i) => {
      const key = keyOf(cell, i);
      if (SKIP_KEYS.has(key)) return;
      let val = key === 'displayName' ? visibleText(cell) : shown(cell);
      if (key === 'displayName') val = cleanDisplayName(val);
      out[key] = val;
    });
    return out;
  }

  async function scrapeAll(onProgress) {
    const grid = findGrid();
    if (!grid) throw new Error('No grid on this page. Open a list view and try again.');
    const headers = getHeaders(grid);
    const scrollParent = findScrollParent(grid);
    const captured = new Map();
    let stagnant = 0;
    let lastScrollTop = -1;
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));

    // The grid keeps only the rows in view: start from its top, whatever
    // was scrolled to, and put the view back where it was when done.
    const startedAt = scrollParent.scrollTop;
    if (startedAt > 0) {
      scrollParent.scrollTop = 0;
      await wait(300);
    }
    try {
      for (let i = 0; i < 1000; i++) {
        // The parts of one row (a pinned and a scrolled part) put together.
        const parts = new Map();
        getRows(grid).forEach((row, i) => {
          const at = rowIndex(row) || 'n' + i;
          parts.set(at, extractRow(row, parts.get(at)));
        });
        for (const data of parts.values()) {
          // Only the columns with a header, and a row with something in it.
          const kept = {};
          for (const h of headers) if (data[h.key] != null) kept[h.key] = data[h.key];
          if (!Object.values(kept).some((v) => v)) continue;
          // A row is its whole content where there is no logical name - two
          // flows or tables may share a display name.
          captured.set(kept.uniqueName || JSON.stringify(kept), kept);
        }
        if (onProgress) onProgress(captured.size);

        if (scrollParent.scrollTop === lastScrollTop) {
          stagnant++;
          if (stagnant > 3) break;
        } else {
          stagnant = 0;
        }
        lastScrollTop = scrollParent.scrollTop;
        scrollParent.scrollTop += Math.max(200, scrollParent.clientHeight * 0.8);
        await wait(150);
        if (scrollParent.scrollTop + scrollParent.clientHeight >= scrollParent.scrollHeight - 2 && stagnant > 0) break;
      }
    } finally {
      scrollParent.scrollTop = startedAt;
    }

    return { headers, rows: Array.from(captured.values()) };
  }

  // ---------- file name ----------

  /* The URL carries only GUIDs (.../entities/{id}/fields), so the name
   * has to come from the breadcrumb printed above the grid, e.g.
   *   "My Solution > Tables > Account"
   *   "My Solution > Cloud flows"
   * That covers pages with no entity behind them (Cloud flows) as well. */
  /* A breadcrumb item usually carries its label twice - the visible button
   * plus a hidden copy for screen readers or the overflow tooltip. That is how
   * "Cloud flows" comes out as "Cloud flowsCloud flows". */
  function undouble(s) {
    const t = s.trim();
    if (t.length > 1 && t.length % 2 === 0) {
      const half = t.length / 2;
      if (t.slice(0, half) === t.slice(half)) return t.slice(0, half).trim();
    }
    // Same thing with a separator between the copies: "Tables Tables".
    const m = t.match(/^(.+?)[\s_-]+\1$/);
    return m ? m[1].trim() : t;
  }

  function getBreadcrumbParts() {
    const containers = document.querySelectorAll(
      '.ms-Breadcrumb, [class*="readcrumb"], nav[aria-label], [role="navigation"]'
    );
    for (const box of containers) {
      let items = Array.from(box.querySelectorAll('li'));
      if (!items.length) items = Array.from(box.children);

      const parts = [];
      for (const it of items) {
        // visibleText drops the screen-reader copy; undouble catches the case
        // where both copies are actually rendered.
        const t = undouble(
          visibleText(it).replace(/[>›»\/\\]+/g, ' ').replace(/\s+/g, ' ').trim()
        );
        if (!t || t.length > 60) continue;
        // Nested markup (li > button > span) yields the same text repeatedly.
        if (parts.some((p) => p === t || p.includes(t) || t.includes(p))) continue;
        parts.push(t);
      }
      if (parts.length) return parts;
    }
    return [];
  }

  function buildFileName() {
    let parts = getBreadcrumbParts();

    if (!parts.length) {
      for (const el of document.querySelectorAll('[role="heading"][aria-level="1"], h1, h2')) {
        const t = cleanText(el);
        if (t && t.length < 80) {
          parts = [t];
          break;
        }
      }
    }
    if (!parts.length) {
      const t = document.title.split('|')[0].trim();
      if (t && !/^power apps$/i.test(t)) parts = [t];
    }
    if (!parts.length) parts = ['table'];

    // The first crumb is the solution / environment name. It repeats in every
    // file and eats the length budget, so drop it - unless it is all we have.
    if (parts.length > 1) parts = parts.slice(1);

    const name =
      parts
        .join('_')
        .replace(/[^\p{L}\p{N}\s_-]/gu, '')
        .replace(/[\s_]+/g, '_')
        .replace(/^_|_$/g, '')
        .slice(0, 120) || 'table';

    const d = new Date();
    const p = (n) => String(n).padStart(2, '0');
    const stamp =
      d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) +
      '_' + p(d.getHours()) + '-' + p(d.getMinutes());

    return name + '_' + stamp + '.csv';
  }

  // ---------- output ----------

  // A column's name, with its schema name where the grid gives one.
  const named = (h) => {
    const label = LABELS[h.key] || h.label || h.key;
    return h.schema && h.schema !== label ? label + ' (' + h.schema + ')' : label;
  };

  function toMarkdown(headers, rows) {
    const cols = headers.map(named);
    const lines = [];
    lines.push('| ' + cols.join(' | ') + ' |');
    lines.push('| ' + cols.map(() => '---').join(' | ') + ' |');
    for (const row of rows) {
      lines.push('| ' + headers.map((h) => (row[h.key] || '').replace(/\|/g, '\\|')).join(' | ') + ' |');
    }
    return lines.join('\n');
  }

  function toCSV(headers, rows) {
    const cols = headers.map(named);
    const esc = (v) => {
      const s = (v || '').toString();
      return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    };
    const lines = [cols.map(esc).join(',')];
    for (const row of rows) lines.push(headers.map((h) => esc(row[h.key])).join(','));
    return lines.join('\n');
  }

  async function copyToClipboard(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (e) {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(ta);
        return ok;
      } catch (e2) {
        return false;
      }
    }
  }

  function downloadCSV(text, filename) {
    const blob = new Blob(['\ufeff' + text], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  // ---------- Excel ----------

  /* An .xlsx of its own: one sheet, the header row bold and frozen with a
   * filter, the columns as wide as their text (up to 60), numbers as
   * numbers and everything else as text, exactly as the list shows it. */
  const CRC = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      t[n] = c >>> 0;
    }
    return t;
  })();

  function crc32(bytes) {
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) c = CRC[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }

  // A ZIP with its files stored as they are - an .xlsx is one.
  function zip(files) {
    const enc = new TextEncoder();
    const d = new Date();
    const time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
    const day = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    const body = [];
    const dir = [];
    let offset = 0;
    for (const f of files) {
      const name = enc.encode(f.name);
      const data = enc.encode(f.text);
      const crc = crc32(data);
      const local = new DataView(new ArrayBuffer(30));
      local.setUint32(0, 0x04034b50, true);
      local.setUint16(4, 20, true);
      local.setUint16(6, 0x0800, true);
      local.setUint16(10, time, true);
      local.setUint16(12, day, true);
      local.setUint32(14, crc, true);
      local.setUint32(18, data.length, true);
      local.setUint32(22, data.length, true);
      local.setUint16(26, name.length, true);
      body.push(local, name, data);
      const entry = new DataView(new ArrayBuffer(46));
      entry.setUint32(0, 0x02014b50, true);
      entry.setUint16(4, 20, true);
      entry.setUint16(6, 20, true);
      entry.setUint16(8, 0x0800, true);
      entry.setUint16(12, time, true);
      entry.setUint16(14, day, true);
      entry.setUint32(16, crc, true);
      entry.setUint32(20, data.length, true);
      entry.setUint32(24, data.length, true);
      entry.setUint16(28, name.length, true);
      entry.setUint32(42, offset, true);
      dir.push(entry, name);
      offset += 30 + name.length + data.length;
    }
    const size = dir.reduce((n, part) => n + part.byteLength, 0);
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true);
    end.setUint16(8, files.length, true);
    end.setUint16(10, files.length, true);
    end.setUint32(12, size, true);
    end.setUint32(16, offset, true);
    return new Blob(body.concat(dir, [end]), { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }

  const xml = (v) =>
    String(v == null ? '' : v)
      // Characters XML cannot hold at all.
      .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  // A1, B1 ... Z1, AA1 ...
  function colName(i) {
    let s = '';
    for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
    return s;
  }

  // A plain number only (no leading zero, no thousands separator): an id
  // like 00123 or a phone number stays text.
  const NUMBER = /^-?(0|[1-9]\d{0,14})(\.\d+)?$/;

  function toXlsx(headers, rows, sheet) {
    const cols = headers.map((h) => LABELS[h.key] || h.label || h.key);
    const width = cols.map((c) => c.length);
    const cell = (v, r, c, style) => {
      const s = String(v == null ? '' : v);
      if (s.length > width[c]) width[c] = s.length;
      const ref = colName(c) + r;
      if (!style && NUMBER.test(s)) return '<c r="' + ref + '"><v>' + s + '</v></c>';
      return '<c r="' + ref + '" t="inlineStr"' + (style ? ' s="' + style + '"' : '') + '><is><t xml:space="preserve">' + xml(s.slice(0, 32767)) + '</t></is></c>';
    };
    // The schema names in a second header row, where the grid gives them.
    const schema = headers.some((h) => h.schema);
    const top = schema ? 2 : 1;
    const lines = ['<row r="1">' + cols.map((c, i) => cell(c, 1, i, 1)).join('') + '</row>'];
    if (schema) lines.push('<row r="2">' + headers.map((h, i) => cell(h.schema, 2, i, 2)).join('') + '</row>');
    rows.forEach((row, n) => {
      lines.push('<row r="' + (n + top + 1) + '">' + headers.map((h, i) => cell(row[h.key], n + top + 1, i, 0)).join('') + '</row>');
    });
    const last = colName(Math.max(cols.length, 1) - 1) + (rows.length + top);
    const first = 'A' + top;
    const head = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
    const sheetXml =
      head +
      '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      '<sheetViews><sheetView workbookViewId="0"><pane ySplit="' + top + '" topLeftCell="A' + (top + 1) + '" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' +
      '<cols>' + width.map((w, i) => '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + Math.min(60, Math.max(8, w + 2)) + '" customWidth="1"/>').join('') + '</cols>' +
      '<sheetData>' + lines.join('') + '</sheetData>' +
      (cols.length ? '<autoFilter ref="' + first + ':' + last + '"/>' : '') +
      '</worksheet>';
    const name = xml(String(sheet || 'Export').replace(/[\[\]:*?/\\]/g, ' ').trim().slice(0, 31) || 'Export');
    return zip([
      {
        name: '[Content_Types].xml',
        text: head + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
          '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
          '<Default Extension="xml" ContentType="application/xml"/>' +
          '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
          '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
          '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
          '</Types>'
      },
      {
        name: '_rels/.rels',
        text: head + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
          '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
          '</Relationships>'
      },
      {
        name: 'xl/workbook.xml',
        text: head + '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
          '<sheets><sheet name="' + name + '" sheetId="1" r:id="rId1"/></sheets>' +
          (cols.length ? '<definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">\'' + name.replace(/'/g, "''") + '\'!$A$' + top + ':$' + last.replace(/(\d+)$/, '$$$1') + '</definedName></definedNames>' : '') +
          '</workbook>'
      },
      {
        name: 'xl/_rels/workbook.xml.rels',
        text: head + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
          '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>' +
          '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
          '</Relationships>'
      },
      {
        name: 'xl/styles.xml',
        text: head + '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
          '<fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font><font><i/><sz val="10"/><color rgb="FF6B7590"/><name val="Calibri"/></font></fonts>' +
          '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>' +
          '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
          '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
          '<cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs>' +
          '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>' +
          '</styleSheet>'
      },
      { name: 'xl/worksheets/sheet1.xml', text: sheetXml }
    ]);
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  const CHECK =
    '<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" style="width:14px;height:14px;vertical-align:-2px;margin-right:5px">' +
    '<path d="m5 13 4 4L19 7" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  function buildDialog() {
    const overlay = document.createElement('div');
    overlay.className = 'db-overlay' + (DynaBoost.isDark && DynaBoost.isDark() ? ' db-dark' : '');
    overlay.innerHTML =
      '<div class="db-dialog">' +
      '  <div class="db-dialog-head"><span>Table export</span>' +
      '    <button type="button" data-db="close" aria-label="Close">\u2715</button></div>' +
      '  <div class="db-status" data-db="status"></div>' +
      '  <textarea class="db-output" data-db="output" spellcheck="false"></textarea>' +
      '  <div class="db-dialog-actions">' +
      '    <button type="button" data-db="md">Copy as Markdown</button>' +
      '    <button type="button" data-db="csv">Copy as CSV</button>' +
      '    <button type="button" data-db="download">Download CSV</button>' +
      '    <button type="button" data-db="xlsx">Download Excel</button>' +
      '  </div>' +
      '</div>';
    document.body.appendChild(overlay);
    overlay.querySelector('[data-db="close"]').addEventListener('click', () => overlay.remove());
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) overlay.remove();
    });
    return overlay;
  }

  async function run() {
    // Read the breadcrumb before the dialog goes up and before scraping
    // scrolls the page around.
    const fileName = buildFileName();

    const overlay = buildDialog();
    const statusEl = overlay.querySelector('[data-db="status"]');
    const outputEl = overlay.querySelector('[data-db="output"]');
    statusEl.textContent = 'Scanning...';
    try {
      const { headers, rows } = await scrapeAll((count) => {
        statusEl.textContent = 'Scanning... ' + count + ' rows so far';
      });
      const md = toMarkdown(headers, rows);
      const csv = toCSV(headers, rows);
      statusEl.textContent = rows.length + ' rows, ' + headers.length + ' columns.';
      outputEl.value = md;

      const failed = 'Copy did not go through. Select the text and press Ctrl+C.';
      // The clicked button shows it worked: a tick and green for a moment,
      // red when the copy did not go through.
      const flash = (btn, text, ok) => {
        if (btn.__dbTimer) clearTimeout(btn.__dbTimer);
        if (btn.__dbLabel == null) btn.__dbLabel = btn.textContent;
        // Keep its width, so the buttons next to it do not move.
        if (!btn.style.minWidth) btn.style.minWidth = btn.offsetWidth + 'px';
        btn.innerHTML = (ok ? CHECK : '') + text;
        btn.classList.remove('db-ok', 'db-bad');
        btn.classList.add(ok ? 'db-ok' : 'db-bad');
        btn.__dbTimer = setTimeout(() => {
          btn.textContent = btn.__dbLabel;
          btn.classList.remove('db-ok', 'db-bad');
          btn.style.minWidth = '';
        }, 2200);
      };
      // One export, however many times it is copied or downloaded.
      let used = false;
      const use = (ok) => {
        if (ok && !used) {
          used = true;
          DynaBoost.saved('table-export');
        }
        return ok;
      };
      overlay.querySelector('[data-db="md"]').addEventListener('click', async (e) => {
        const btn = e.currentTarget;
        outputEl.value = md;
        const ok = use(await copyToClipboard(md));
        statusEl.textContent = ok ? 'Copied as Markdown.' : failed;
        flash(btn, ok ? 'Copied' : 'Copy failed', ok);
      });
      overlay.querySelector('[data-db="csv"]').addEventListener('click', async (e) => {
        const btn = e.currentTarget;
        outputEl.value = csv;
        const ok = use(await copyToClipboard(csv));
        statusEl.textContent = ok ? 'Copied as CSV.' : failed;
        flash(btn, ok ? 'Copied' : 'Copy failed', ok);
      });
      overlay.querySelector('[data-db="download"]').addEventListener('click', (e) => {
        downloadCSV(csv, fileName);
        use(true);
        statusEl.textContent = 'Downloaded ' + fileName + '.';
        flash(e.currentTarget, 'Downloaded', true);
      });
      overlay.querySelector('[data-db="xlsx"]').addEventListener('click', (e) => {
        const name = fileName.replace(/\.csv$/i, '') + '.xlsx';
        downloadBlob(toXlsx(headers, rows, fileName.replace(/_\d{4}-\d{2}-\d{2}_\d{2}-\d{2}\.csv$/i, '').replace(/\.csv$/i, '')), name);
        use(true);
        statusEl.textContent = 'Downloaded ' + name + '.';
        flash(e.currentTarget, 'Downloaded', true);
      });
    } catch (e) {
      statusEl.textContent = e.message;
    }
  }

  DynaBoost.register({
    id: 'table-export',
    name: 'Export table',
    group: 'Lists and grids',
    hosts: ['make.powerapps.com'],
    // A list page of the maker portal (tables, columns, solutions...), not
    // the canvas Studio or a flow.
    when: () => !/\/canvas(\/|$)/i.test(location.pathname),
    type: 'action',
    hint: 'Copy this list as Markdown or CSV, or download it as CSV or Excel',
    icon: ICON,
    onRun: run
  });
})();
