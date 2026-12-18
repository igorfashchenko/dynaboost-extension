// Form as JSON - Edit on a choice column: the window of its own, with the made-up
// Web API of a "Product Type" answering - a global choice (its schema shown) and a
// local one (the chip alone).
(function () {
  const L = (t) => ({ UserLocalizedLabel: { Label: t } });
  const ATTR = {
    new_approvalstatus: { LogicalName: 'new_approvalstatus', AttributeType: 'Picklist', AttributeTypeName: { Value: 'PicklistType' }, IsValidForUpdate: true, DisplayName: L('Approval status') },
    new_tier: { LogicalName: 'new_tier', AttributeType: 'Picklist', AttributeTypeName: { Value: 'PicklistType' }, IsValidForUpdate: true, DisplayName: L('Tier') }
  };
  const REC = { new_approvalstatus: 100000001, 'new_approvalstatus@OData.Community.Display.V1.FormattedValue': 'Approved', new_tier: 3, 'new_tier@OData.Community.Display.V1.FormattedValue': 'Premium' };
  const opts = (list) => list.map(([v, l]) => ({ value: v, label: l }));
  const items = {
    global: { field: 'new_approvalstatus', displayName: 'Approval status', choice: { kind: 'choice', options: opts([[100000000, 'Draft'], [100000001, 'Approved'], [100000002, 'Retired']]), set: { global: true, name: 'new_approvalstatus', label: 'Approval status' } } },
    local: { field: 'new_tier', displayName: 'Tier', choice: { kind: 'choice', options: opts([[1, 'Basic'], [2, 'Plus'], [3, 'Premium']]), set: { global: false, name: 'new_producttype_new_tier', label: 'Tier' } } }
  };
  window.fetch = async (url) => {
    const u = String(url);
    const m = /Attributes\(LogicalName='(\w+)'\)/.exec(u);
    const body = m ? ATTR[m[1]] : REC;
    return new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });
  };
  window.harness = {
    cases: () => ({ global: 'global', local: 'local' }),
    render: async (t, k) => {
      const fr = document.createElement('iframe');
      fr.style.cssText = 'position:absolute;left:-9999px;width:640px;height:560px';
      document.body.appendChild(fr);
      const tab = { open: () => fr.contentWindow, screenX: 0, screenY: 0, outerWidth: 700, alert: () => {} };
      DynaBoost.fieldEdit.open(tab, Object.assign({ entity: 'new_producttype', setName: 'new_producttypes', id: '10000000-0000-0000-0000-000000000002', recordName: 'Software licence', onForm: true }, items[k]));
      await new Promise((r) => setTimeout(r, 700));
      const html = '<!doctype html>' + fr.contentDocument.documentElement.outerHTML;
      fr.remove();
      return html;
    }
  };
})();
