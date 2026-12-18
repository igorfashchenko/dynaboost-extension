// What a content script expects of the browser, enough to load one in a
// plain page: a chrome that answers with nothing and remembers nothing.
(function () {
  const noop = () => {};
  const get = (k, cb) => (cb ? cb({}) : Promise.resolve({}));
  const area = { get: get, set: (v, cb) => (cb ? cb() : Promise.resolve()), remove: (k, cb) => (cb ? cb() : Promise.resolve()) };
  window.chrome = {
    runtime: { id: 'harness', getURL: (p) => '/' + p, sendMessage: () => Promise.resolve({}), onMessage: { addListener: noop, removeListener: noop }, lastError: undefined },
    storage: { local: area, sync: area, session: area, onChanged: { addListener: noop, removeListener: noop } }
  };
})();
