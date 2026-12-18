/* Impersonate, in the page's own world: the part a header cannot do.
 *
 * The background adds MSCRMCallerID to the tab's requests, and the Web API
 * answers as the user. The older SOAP endpoint
 * (/XRMServices/2011/Organization.svc) does not read that header - and the
 * charts of a dashboard, and older scripts, still ask it: they showed your
 * numbers next to the user's lists. It takes the user from the message
 * itself, so while this tab works as someone, a CallerId header is put into
 * each SOAP envelope the page sends to its own environment.
 *
 * Who the tab works as comes from impersonate.js, which asks the background:
 *   - data-dynaboost-imp on the top document: '' - you, a user id - them;
 *     not there - not known yet (the answer is on its way);
 *   - sessionStorage 'dynaboost.imp.caller': the same id, kept for the next
 *     load - a hint only: with it, this file is at work before the page's
 *     first request, and a SOAP request waits for the answer (a moment)
 *     rather than go out as the wrong one;
 *   - the event 'dynaboost-imp' on the top document: the answer is there.
 * With no hint and no answer nothing of the page is touched.
 */
(() => {
  const KEY = 'dynaboost.imp.caller';
  const ATTR = 'data-dynaboost-imp';
  const EVT = 'dynaboost-imp';
  const SOAP = /\/XRMServices\/2011\/Organization\.svc(?:[/?#]|$)/i;
  const GUID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
  const NS = 'http://schemas.microsoft.com/xrm/2011/Contracts';
  const WAIT = 4000; // ms a SOAP request waits for the answer before it goes by the hint

  let installed = false;

  // The top document of the tab - null in a frame of another site.
  function topDoc() {
    try {
      return window.top.document;
    } catch (e) {
      return null;
    }
  }

  function hint() {
    try {
      const v = sessionStorage.getItem(KEY);
      return v && GUID.test(v) ? v : '';
    } catch (e) {
      return '';
    }
  }

  // A user id - them; '' - you; undefined - not known yet.
  function caller() {
    const doc = topDoc();
    const root = doc && doc.documentElement;
    if (!root) return '';
    const v = root.getAttribute(ATTR);
    if (v === null) return undefined;
    return GUID.test(v) ? v : '';
  }

  // Who a request goes as, now: the answer, or the hint while there is none.
  const now = () => {
    const id = caller();
    return id === undefined ? hint() : id;
  };

  // fn once the answer is there - at once when it is, by the hint after WAIT.
  function whenKnown(fn) {
    if (caller() !== undefined) return fn();
    const doc = topDoc();
    let done = false;
    const go = () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      if (doc) doc.removeEventListener(EVT, go);
      fn();
    };
    const timer = setTimeout(go, WAIT);
    if (doc) doc.addEventListener(EVT, go);
  }

  /* The envelope with <CallerId> in its header: put first in the header
   * that is there, a header made when there is none, a CallerId already
   * there replaced. Anything that is not a SOAP envelope is left as it is. */
  function withCaller(xml, id) {
    if (typeof xml !== 'string' || !id) return xml;
    const env = /<((?:[\w.-]+:)?)Envelope\b[^>]*>/.exec(xml);
    if (!env) return xml;
    const p = env[1].replace(/[.]/g, '\\.');
    const el = '<CallerId xmlns="' + NS + '">' + id + '</CallerId>';
    const body = xml.search(new RegExp('<' + p + 'Body\\b'));
    const headEnd = body < 0 ? xml.length : body;
    let head = xml.slice(0, headEnd);
    const rest = xml.slice(headEnd);
    head = head.replace(/<((?:[\w.-]+:)?)CallerId\b[^>]*?(?:\/>|>[^<]*<\/\1CallerId\s*>)/g, '');
    const empty = new RegExp('<' + p + 'Header\\b([^>]*?)/>');
    const open = new RegExp('<' + p + 'Header\\b[^>]*>');
    const name = env[1] + 'Header';
    if (empty.test(head)) head = head.replace(empty, (m, attrs) => '<' + name + attrs + '>' + el + '</' + name + '>');
    else if (open.test(head)) head = head.replace(open, (m) => m + el);
    else head = head.slice(0, env.index + env[0].length) + '<' + name + '>' + el + '</' + name + '>' + head.slice(env.index + env[0].length);
    return head + rest;
  }

  // A POST to the SOAP endpoint of the page's own environment.
  function isSoap(method, url) {
    try {
      if (String(method || 'GET').toUpperCase() !== 'POST') return false;
      const u = new URL(String(url), location.href);
      return u.origin === location.origin && SOAP.test(u.pathname);
    } catch (e) {
      return false;
    }
  }

  function install() {
    if (installed) return;
    installed = true;

    const proto = XMLHttpRequest.prototype;
    const open = proto.open;
    const send = proto.send;
    const soap = new WeakMap(); // a request to the SOAP endpoint -> { sync }

    proto.open = function (method, url, async) {
      try {
        if (isSoap(method, url)) soap.set(this, { sync: async === false });
        else soap.delete(this);
      } catch (e) {
        /* the request goes as the page made it */
      }
      return open.apply(this, arguments);
    };

    proto.send = function (body) {
      const mine = soap.get(this);
      if (!mine) return send.apply(this, arguments);
      const patched = () => {
        const id = now();
        if (!id) return body;
        try {
          if (typeof body === 'string') return withCaller(body, id);
          if (body && body.nodeType === 9) return withCaller(new XMLSerializer().serializeToString(body), id);
          if (body && (ArrayBuffer.isView(body) || Object.prototype.toString.call(body) === '[object ArrayBuffer]')) {
            const text = new TextDecoder().decode(body);
            const out = withCaller(text, id);
            return out === text ? body : new TextEncoder().encode(out);
          }
        } catch (e) {
          /* as the page made it */
        }
        return body;
      };
      // A synchronous request cannot wait; one made before the answer goes by the hint.
      if (mine.sync || caller() !== undefined) return send.call(this, patched());
      whenKnown(() => {
        try {
          send.call(this, patched());
        } catch (e) {
          /* aborted meanwhile */
        }
      });
    };

    const fetch0 = window.fetch;
    if (typeof fetch0 !== 'function') return;
    window.fetch = function (input, init) {
      let mine = false;
      try {
        const req = typeof Request === 'function' && input instanceof Request ? input : null;
        mine = isSoap((init && init.method) || (req && req.method), req ? req.url : input);
      } catch (e) {
        /* not ours */
      }
      if (!mine) return fetch0.apply(this, arguments);
      return new Promise((resolve) => whenKnown(resolve)).then(async () => {
        const id = now();
        if (!id) return fetch0.call(this, input, init);
        if (init && typeof init.body === 'string') return fetch0.call(this, input, Object.assign({}, init, { body: withCaller(init.body, id) }));
        if (input instanceof Request && !(init && init.body != null)) {
          const text = await input.clone().text();
          return fetch0.call(this, new Request(input, { body: withCaller(text, id) }), init);
        }
        return fetch0.call(this, input, init);
      });
    };
  }

  if (hint() || caller()) install();
  // Started later, with the page kept (unsaved changes), or in a tab that came
  // without the hint: the top page hears it; its frames get it as they load.
  else if (window.top === window)
    document.addEventListener(EVT, () => {
      if (caller()) install();
    });
})();
