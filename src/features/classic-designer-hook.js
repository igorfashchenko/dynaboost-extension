/* DynaBoost - page-world fix for the classic dashboard and form designers in
 * Dynamics 365 (main.aspx?pagetype=dashboardeditor | formeditor, and the
 * /tools/... pages themselves).
 *
 * Opened from make.powerapps.com ("Switch to classic"), the designer's
 * window has that page as its opener - another site. After each save the
 * dashboard designer hands the saved one to its opener's
 * AppDesignerCallback; the browser refuses (a cross-origin frame), the save
 * routine stops on that error with its "saving" flag still up, and from then
 * on Save does nothing until the page is reloaded - with a mouse too.
 *
 * The opener is swapped here for a stand-in of this site with that callback:
 * every Save goes through. A new dashboard, not saved yet, is created by its
 * first Save and the designer goes on as if still new - each Save made one
 * more record - so the stand-in opens the designer on the new one, as the
 * form designer does by itself. An opener of the same site (the App
 * Designer) is left as it is - its callback works.
 */
(function () {
  if (window.top !== window) return;
  const at = location.pathname + location.search;
  if (!/pagetype=(dashboardeditor|formeditor)|\/tools\/(dashboardeditor|formeditor)\//i.test(at)) return;
  let other = false;
  try {
    // Reading anything of another site's window throws.
    other = !!window.opener && !window.opener.document;
  } catch (e) {
    other = true;
  }
  if (!other) return;

  let plain = at;
  try {
    plain = decodeURIComponent(decodeURIComponent(at));
  } catch (e) {
    /* as it is */
  }
  const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  // New: no formId in the address, or the empty one (00000000-...) a new dashboard may carry.
  const given = /formid=\{?([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i.exec(plain);
  const fresh = !given || /^[0-]+$/.test(given[1]);
  let moved = false;

  // The designer on the dashboard its first Save made: its id in the address, where an opened one has it.
  function openSaved(id) {
    const u = new URL(location.href);
    if (/\/tools\//i.test(u.pathname)) {
      for (const k of Array.from(u.searchParams.keys())) if (k.toLowerCase() === 'formid') u.searchParams.delete(k);
      u.searchParams.set('formId', '{' + id + '}');
    } else {
      const parts = (u.searchParams.get('extraqs') || '').split('&').filter((p) => p && !/^formid=/i.test(p));
      parts.unshift('formId={' + id + '}');
      u.searchParams.set('extraqs', '&' + parts.join('&'));
    }
    location.replace(u.href);
  }

  const stand = {
    closed: false,
    name: '',
    focus() {},
    blur() {},
    postMessage() {},
    auto() {},
    AppDesignerCallback(result, kind) {
      const id = String((result && result.id) || '').replace(/[{}]/g, '');
      if (!fresh || moved || kind !== 'Dashboard' || !GUID.test(id) || /^[0-]+$/.test(id)) return;
      moved = true;
      // After the designer's save routine has finished.
      setTimeout(() => openSaved(id.toLowerCase()), 0);
    }
  };
  try {
    window.opener = stand;
  } catch (e) {
    /* kept as it was */
  }
})();
