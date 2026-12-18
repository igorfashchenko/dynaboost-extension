/* DynaBoost - XSLT for the classic pages of Dynamics 365, in a browser that
 * has none.
 *
 * Chrome and Edge took XSLT out (off by default from 159; a policy puts it
 * back until 176). The classic pages of Dynamics 365 still ask for it - the
 * dashboard editor, the form editor, the legacy Advanced Find, the report
 * viewer: they find no window.XSLTProcessor, fall back to Internet
 * Explorer's ActiveXObject and stop on "ActiveXObject is not defined", an
 * empty page. Microsoft will not change them (they are being retired), and
 * the dashboard editor has nothing in its place.
 *
 * This file gives such a page an XSLTProcessor again. The engine is the one
 * the browser had - libxslt and libxml2, compiled to WebAssembly - inside
 * the open-source XSLT polyfill (xslt-polyfill, BSD-3-Clause; licences in
 * src/features/xslt-fix.LICENSE.txt). Round it, a thin class that gives the
 * page what the browser's own XSLTProcessor gave it, where the polyfill
 * alone differs:
 *   - a fragment of an XML result holds elements of no namespace, so an
 *     empty one is written <div/> - the classic editors make their HTML from
 *     exactly that text;
 *   - an HTML result is parsed as the inside of a body;
 *   - a transform that fails gives null, not an exception;
 *   - xsl:sort with a language the browser does not know still sorts.
 *
 * It runs in the page's own world at document_start, in every frame of the
 * pages background.js registers it for, only while the switch in Settings
 * is on (Classic pages work again). A browser with XSLT of its own is left
 * exactly as it is: nothing below install() runs there. The engine is
 * compiled on the first transform, not before - a page that makes none pays
 * for reading this file, no more. Nothing is fetched: it is all in here.
 *
 * GENERATED - do not edit src/features/xslt-fix-hook.js by hand. It is made
 * by tools/xslt-vendor.py from this template and the polyfill named below.
 */
(() => {
  const own = () => {
    try {
      if (typeof XSLTProcessor !== 'function' || !/\[native code\]/.test(Function.prototype.toString.call(XSLTProcessor))) return false;
      new XSLTProcessor();
      return true;
    } catch (e) {
      return false;
    }
  };
  if (own() || window.__dynaboostXslt) return;

  function install() {
    // The polyfill reads its options from this name, in the scope round it.
    const xsltPolyfillOptions = { xsltUsePolyfillOnlyIfNeeded: true, xsltDontAutoloadXmlDocs: true, xsltPolyfillQuiet: true };
    // Where the page has a module loader the polyfill would offer itself to it: not here.
    const define = undefined;
    const exports = undefined;
    const module = undefined;
    // The polyfill's transform itself - (source, stylesheet, parameters, base
    // address) as text in, { content, mimeType } out: handed over as it
    // installs (a line tools/xslt-vendor.py adds to it).
    let raw = null;

    /* @@POLYFILL@@ */

    if (!raw || !window.xsltPolyfillInstalled || typeof window.XSLTProcessor !== 'function') return false;
    const Poly = window.XSLTProcessor;
    // The polyfill's helpers for whole XML documents are not used: off the page again.
    for (const k of ['parseAndReplaceCurrentXMLDoc', 'loadXmlWithXsltFromBytes', 'loadXmlWithXsltFromUrl', 'loadXmlUrlWithXsltWhenReady', 'showError', 'xsltPolyfillSpinner', 'xsltPolyfillReady']) {
      try {
        delete window[k];
      } catch (e) {
        /* kept */
      }
    }

    const XSL = 'http://www.w3.org/1999/XSL/Transform';
    const text = (node) => new XMLSerializer().serializeToString(node);
    const failed = (e) => console.error('[DynaBoost] XSLT:', e);
    // A document with nothing in it: nothing to transform.
    const hollow = (node) => !!node && node.nodeType === 9 && !node.documentElement;

    /* A stylesheet that names no output method, asked for a fragment of an
     * HTML document: the browser took method="html" for it. The same sheet
     * with that line, or null where it has a method (or imports, which may
     * have one). */
    function asHtml(sheet) {
      try {
        const root = sheet.nodeType === 9 ? sheet.documentElement : sheet;
        if (!root || root.namespaceURI !== XSL || !/^(stylesheet|transform)$/.test(root.localName)) return null;
        for (const c of root.children) {
          if (c.namespaceURI !== XSL) continue;
          if (c.localName === 'import' || (c.localName === 'output' && c.hasAttribute('method'))) return null;
        }
        const copy = root.cloneNode(true);
        const out = root.ownerDocument.createElementNS(XSL, (root.prefix ? root.prefix + ':' : '') + 'output');
        out.setAttribute('method', 'html');
        copy.insertBefore(out, copy.firstChild);
        return text(copy);
      } catch (e) {
        return null;
      }
    }

    class Processor {
      #poly = new Poly();
      #sheet = null; // the stylesheet, as text
      #html = null; // the same with method="html" (asHtml), or null
      #base = null;
      #params = new Map();

      importStylesheet(sheet) {
        this.#poly.importStylesheet(sheet);
        this.#sheet = text(sheet);
        this.#html = asHtml(sheet);
        this.#base = sheet.baseURI || location.href;
      }

      // The browser's own: a failed transform is null.
      transformToDocument(source) {
        if (!this.#sheet || !source) return null;
        try {
          return this.#poly.transformToDocument(source);
        } catch (e) {
          failed(e);
          return null;
        }
      }

      transformToFragment(source, output) {
        if (!this.#sheet || !source || !output || hollow(source)) return null;
        const intoHtml = output.contentType === 'text/html';
        let result;
        try {
          result = raw(text(source), (intoHtml && this.#html) || this.#sheet, this.#params, this.#base, false, false);
        } catch (e) {
          failed(e);
          return null;
        }
        try {
          const fragment = output.createDocumentFragment();
          if (result.mimeType === 'text/html') {
            // As the inside of a body, in a document of its own; the nodes then belong to the output's.
            const body = document.implementation.createHTMLDocument('').body;
            body.innerHTML = result.content;
            while (body.firstChild) fragment.appendChild(body.firstChild);
          } else if (result.mimeType === 'text/plain') {
            fragment.appendChild(output.createTextNode(result.content));
          } else {
            // XML: any number of elements and text, in no namespace but their own.
            const doc = new DOMParser().parseFromString('<r>' + result.content.replace(/^\s*<\?xml[^>]*\?>/, '') + '</r>', 'application/xml');
            const root = doc.documentElement;
            if (!root || root.localName !== 'r' || doc.getElementsByTagName('parsererror').length) return null;
            while (root.firstChild) fragment.appendChild(root.firstChild);
          }
          return fragment;
        } catch (e) {
          failed(e);
          return null;
        }
      }

      setParameter(namespace, name, value) {
        this.#poly.setParameter(namespace, name, value);
        this.#params.set(name, value);
      }

      getParameter(namespace, name) {
        return this.#params.has(name) ? String(this.#params.get(name)) : null;
      }

      removeParameter(namespace, name) {
        this.#poly.removeParameter(namespace, name);
        this.#params.delete(name);
      }

      clearParameters() {
        this.#poly.clearParameters();
        this.#params.clear();
      }

      reset() {
        this.#poly.reset();
        this.#sheet = null;
        this.#html = null;
        this.#base = null;
        this.#params.clear();
      }
    }

    Object.defineProperty(Processor, 'name', { value: 'XSLTProcessor' });
    Object.defineProperty(window, 'XSLTProcessor', { value: Processor, writable: true, configurable: true, enumerable: false });
    return true;
  }

  let done = false;
  try {
    done = install();
  } catch (e) {
    console.error('[DynaBoost] XSLT could not be put in:', e);
  }
  // Seen by a second copy of this file (a reload of the extension), and by a look in the console.
  if (done) Object.defineProperty(window, '__dynaboostXslt', { value: '@@VERSION@@', configurable: true });
})();
