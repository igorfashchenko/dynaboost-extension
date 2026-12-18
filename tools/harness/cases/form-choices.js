// Form as JSON: a made-up "Product Type" form with choice columns - a global
// choice with the column's own label and name, a local one (the column's own),
// a Yes/No, a choice of several and a global choice with a long name - shown
// on the Form view, on Fields and on Choices in their capsule (Global choice
// with its label and schema name, Local choice alone); "open": the options
// of a row shown, under the capsule.
(function () {
  const opts = (list) => list.map(([v, l]) => ({ value: v, label: l }));
  const set = (global, name, label) => ({ global: global, name: name, label: label });
  const field = (f, label, type, value, formatted, choice) => ({ kind: 'field', field: f, label: label, displayName: label, type: type, value: value, formatted: formatted, choice: choice });
  const status = { kind: 'choice', options: opts([[100000000, 'Draft'], [100000001, 'Approved'], [100000002, 'Retired']]), set: set(true, 'new_approvalstatus', 'Approval status') };
  status.selected = status.options[1];
  const tier = { kind: 'choice', options: opts([[1, 'Basic'], [2, 'Plus'], [3, 'Premium']]), set: set(false, 'new_producttype_new_tier', 'Tier') };
  tier.selected = tier.options[2];
  const active = { kind: 'boolean', options: opts([[0, 'No'], [1, 'Yes']]), set: set(false, 'new_producttype_new_active', 'Active') };
  active.selected = active.options[1];
  const regions = { kind: 'multichoice', options: opts([[1, 'North'], [2, 'South'], [3, 'East']]), set: set(true, 'new_salesregion', 'Sales region') };
  regions.selected = [regions.options[0], regions.options[2]];
  const contact = { kind: 'choice', options: opts([[1, 'E-mail'], [2, 'Phone'], [3, 'Letter'], [4, 'None']]), set: set(true, 'new_preferredcontactmethod', 'Preferred contact method') };
  contact.selected = contact.options[0];
  const controls = [
    field('new_name', 'Name', 'StringType', 'Software licence', 'Software licence'),
    field('new_approvalstatus', 'Approval status', 'PicklistType', 100000001, 'Approved', status),
    field('new_tier', 'Tier', 'PicklistType', 3, 'Premium', tier),
    field('new_active', 'Active', 'BooleanType', true, 'Yes', active),
    field('new_regions', 'Regions', 'MultiSelectPicklistType', '1,3', 'North; East', regions),
    field('new_contactmethod', 'Contact method', 'PicklistType', 1, 'E-mail', contact)
  ];
  const choices = {};
  controls.filter((c) => c.choice).forEach((c) => {
    choices[c.field] = { displayName: c.label, kind: c.choice.kind, optionSet: { scope: c.choice.set.global ? 'global' : 'local', name: c.choice.set.name, displayName: c.choice.set.label }, selected: c.choice.selected, onForm: [{ tab: 'General' }], options: c.choice.options };
  });
  const dump = {
    entity: { logicalName: 'new_producttype', displayName: 'Product Type' },
    record: { name: 'Software licence', url: 'https://yourorg.crm4.dynamics.com/main.aspx', apiUrl: 'https://yourorg.crm4.dynamics.com/api/data/v9.2/' },
    form: { id: 'f1', name: 'Information' },
    header: [], footer: [], process: null, columnsNotOnForm: [],
    tabs: [{ label: 'General', name: 'tab_general', sections: [{ label: 'Product', name: 'sec_product', controls: controls }] }],
    choices: choices
  };
  const page = (t, view) =>
    t.pageHtml(dump)
      .replace('<body class="view-form">', '<body class="view-' + view + '">')
      .replace('<nav id="nav"></nav>', '<nav id="nav">' + t.navHtml(dump) + '</nav>')
      .replace('<div id="v-form"></div>', '<div id="v-form">' + t.formViewHtml(dump) + '</div>')
      .replace('<div id="v-fields"></div>', '<div id="v-fields">' + t.fieldsViewHtml(dump) + '</div>')
      .replace('<div id="v-choices"></div>', '<div id="v-choices">' + t.choicesViewHtml(dump) + '</div>');
  window.harness = {
    cases: () => ({ form: 'form', fields: 'fields', choices: 'choices', open: 'open' }),
    // open: the options of the first choice row shown, found as the tab's click finds them.
    render: (t, view) =>
      view === 'open'
        ? page(t, 'form') +
          '<script>(function(){var b=document.querySelector(".row [data-opts]");var x=b.closest(".val").querySelector("table.opts");while(x&&!x.matches("table.opts"))x=x.nextElementSibling;x.hidden=false;})()</' + 'script>'
        : page(t, view),
    data: (t, view) => (view === 'choices' ? { choices: dump.choices } : null)
  };
})();
