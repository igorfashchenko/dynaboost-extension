// Copy view columns: a made-up table "Project" (new_project) and its views, answered
// by a fake environment behind chrome.runtime.sendMessage (DB_ENV_API) - the tab is
// built in a frame, clicked through as a person would, and its HTML shown.
(function () {
  const HOST = 'yourorg.crm4.dynamics.com';
  const ENV = '00000000-0000-0000-0000-0000000000e1';
  const SOL = '00000000-0000-0000-0000-0000000000a1';
  const META_ID = '00000000-0000-0000-0000-0000000000b1';
  const id = (n) => '10000000-0000-0000-0000-0000000000' + (n < 10 ? '0' : '') + n;

  const layout = (cells) =>
    '<grid name="resultset" object="10010" jump="new_name" select="1" icon="1" preview="1"><row name="result" id="new_projectid">' +
    cells.map((c) => '<cell name="' + c[0] + '" width="' + c[1] + '" />').join('') + '</row></grid>';
  const fetch = (attrs, inner) =>
    '<fetch version="1.0" output-format="xml-platform" mapping="logical" distinct="false"><entity name="new_project">' +
    attrs.concat(['new_projectid']).map((a) => '<attribute name="' + a + '" />').join('') + '<order attribute="new_name" descending="false" />' + (inner || '') + '</entity></fetch>';
  const ACTIVE = '<filter type="and"><condition attribute="statecode" operator="eq" value="0" /></filter>';
  const CONTACT = '<link-entity name="contact" from="contactid" to="new_primarycontactid" visible="false" link-type="outer" alias="pc"><attribute name="emailaddress1" /></link-entity>';

  function views() {
    const v = (n, name, querytype, cells, fx, extra) =>
      Object.assign({ savedqueryid: id(n), name: name, querytype: querytype, isdefault: false, iscustomizable: { Value: true }, ismanaged: false, layoutxml: layout(cells), fetchxml: fx }, extra || {});
    return [
      v(1, 'Active Projects', 0, [['new_name', 220], ['new_code', 110], ['new_stage', 110], ['pc.emailaddress1', 180], ['ownerid', 140], ['createdon', 120]],
        fetch(['new_name', 'new_code', 'new_stage', 'ownerid', 'createdon'], '<filter type="and"><condition attribute="statecode" operator="eq" value="0" /><condition attribute="new_stage" operator="ne" value="3" /></filter>' + CONTACT), { isdefault: true }),
      v(2, 'Inactive Projects', 0, [['new_name', 300], ['createdon', 150]], fetch(['new_name', 'createdon'], '<filter type="and"><condition attribute="statecode" operator="eq" value="1" /></filter>')),
      v(3, 'My Active Projects', 0, [['new_name', 200], ['ownerid', 150]], fetch(['new_name', 'ownerid'], '<filter type="and"><condition attribute="statecode" operator="eq" value="0" /><condition attribute="ownerid" operator="eq-userid" /></filter>')),
      v(4, 'Quick Find Active Projects', 4, [['new_name', 300], ['new_code', 100]],
        fetch(['new_name', 'new_code'], ACTIVE + '<filter type="or" isquickfindfields="1"><condition attribute="new_name" operator="like" value="{0}" /><condition attribute="new_code" operator="like" value="{0}" /></filter>'), { isdefault: true }),
      v(5, 'Project Lookup View', 64, [['new_name', 300]], fetch(['new_name'], ACTIVE), { isdefault: true }),
      v(6, 'Project Associated View', 2, [['new_name', 300], ['createdon', 120]], fetch(['new_name', 'createdon'], ACTIVE), { isdefault: true }),
      v(7, 'Project Advanced Find View', 1, [['new_name', 300], ['new_code', 100]], fetch(['new_name', 'new_code']), { isdefault: true }),
      v(8, 'Projects of the partner', 0, [['new_name', 300]], fetch(['new_name'], ACTIVE), { iscustomizable: { Value: false }, ismanaged: true }),
      v(9, 'Project Offline Filter', 16, [['new_name', 300]], fetch(['new_name'], ACTIVE)),
      // No Status of its own: with Copy filters it takes the source's.
      v(10, 'Projects to invoice', 0, [['new_name', 300], ['new_stage', 120]], fetch(['new_name', 'new_stage'], '<filter type="and"><condition attribute="new_stage" operator="eq" value="2" /></filter>'))
    ];
  }

  const L = (t) => ({ UserLocalizedLabel: { Label: t } });
  const METAS = {
    new_project: {
      LogicalName: 'new_project', MetadataId: META_ID, DisplayName: L('Project'), PrimaryIdAttribute: 'new_projectid', PrimaryNameAttribute: 'new_name',
      Attributes: [['new_projectid', 'Project'], ['new_name', 'Name'], ['new_code', 'Code'], ['new_stage', 'Stage'], ['new_primarycontactid', 'Primary Contact'], ['ownerid', 'Owner'], ['createdon', 'Created On'], ['statecode', 'Status'], ['statuscode', 'Status Reason']]
        .map((a) => ({ LogicalName: a[0], DisplayName: L(a[1]), AttributeType: 'String' }))
    },
    contact: { LogicalName: 'contact', MetadataId: '00000000-0000-0000-0000-0000000000b2', DisplayName: L('Contact'), PrimaryIdAttribute: 'contactid', PrimaryNameAttribute: 'fullname', Attributes: [['contactid', 'Contact'], ['fullname', 'Full Name'], ['emailaddress1', 'Email']].map((a) => ({ LogicalName: a[0], DisplayName: L(a[1]), AttributeType: 'String' })) }
  };
  const OPTIONS = {
    Picklist: [{ LogicalName: 'new_stage', OptionSet: { Options: [{ Value: 1, Label: L('Idea') }, { Value: 2, Label: L('Running') }, { Value: 3, Label: L('Closed') }] } }],
    State: [{ LogicalName: 'statecode', OptionSet: { Options: [{ Value: 0, Label: L('Active') }, { Value: 1, Label: L('Inactive') }] } }],
    Status: [{ LogicalName: 'statuscode', OptionSet: { Options: [{ Value: 1, Label: L('Active') }, { Value: 2, Label: L('Inactive') }] } }]
  };

  // The fake environment: what DB_ENV_API would bring back from a tab of it.
  function environment() {
    const store = views();
    const calls = [];
    function answer(c) {
      calls.push(c.method + ' ' + c.path.split('?')[0]);
      const p = c.path;
      let m;
      if (p.startsWith('savedqueries/Microsoft.Dynamics.CRM.RetrieveUnpublishedMultiple()')) {
        m = /savedqueryid eq ([0-9a-f-]{36})/.exec(p);
        return { status: 200, data: { value: (m ? store.filter((v) => v.savedqueryid === m[1]) : store).map((v) => Object.assign({}, v)) } };
      }
      if ((m = /^savedqueries\(([0-9a-f-]{36})\)$/.exec(p)) && c.method === 'PATCH') {
        Object.assign(store.find((v) => v.savedqueryid === m[1]), c.body);
        return { status: 204, data: null };
      }
      if (p.startsWith('savedqueries?') && c.method === 'POST') {
        const made = Object.assign({ savedqueryid: id(20 + store.length), iscustomizable: { Value: true }, ismanaged: false }, c.body);
        delete made.returnedtypecode;
        store.push(made);
        return { status: 201, data: Object.assign({}, made) };
      }
      if ((m = /^EntityDefinitions\(LogicalName='([a-z_]+)'\)(\/Attributes\/Microsoft\.Dynamics\.CRM\.([A-Za-z]+)AttributeMetadata)?/.exec(p))) {
        if (!METAS[m[1]]) return { status: 404, error: 'No such table.' };
        if (m[2]) return { status: 200, data: { value: m[1] === 'new_project' ? OPTIONS[m[3]] || [] : [] } };
        return { status: 200, data: METAS[m[1]] };
      }
      if (p.startsWith('solutions(')) return { status: 200, data: { solutionid: SOL, uniquename: 'MyProjects', friendlyname: 'My Projects', ismanaged: false } };
      if (p.startsWith('solutioncomponents?')) return { status: 200, data: { value: [{ objectid: META_ID, componenttype: 1, rootcomponentbehavior: 1 }, { objectid: id(1), componenttype: 26 }] } };
      if (p === 'AddSolutionComponent' || p === 'PublishXml') return { status: 200, data: {} };
      if (p.startsWith('RetrieveCurrentOrganization(')) return { status: 200, data: { Detail: { EnvironmentId: ENV } } };
      return { status: 400, error: 'Not in the harness: ' + p };
    }
    return { store: store, calls: calls, answer: answer };
  }

  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const rowOf = (d, name) => Array.from(d.querySelectorAll('label.v')).find((l) => l.querySelector('.nm').firstChild.textContent === name);
  const tick = (name) => (d) => {
    const cb = rowOf(d, name).querySelector('input[data-pick]');
    cb.checked = true;
    cb.dispatchEvent(new Event('change', { bubbles: true }));
  };
  const check = (sel) => (d) => {
    const cb = d.querySelector(sel);
    cb.checked = true;
    cb.dispatchEvent(new Event('change', { bubbles: true }));
  };
  const click = (sel) => (d) => d.querySelector(sel).click();
  const pause = (ms) => () => wait(ms);

  async function tab(t, steps) {
    const env = environment();
    chrome.runtime.sendMessage = (msg) => Promise.resolve(msg && msg.type === 'DB_ENV_API' ? { result: msg.calls.map(env.answer) } : {});
    const fr = document.createElement('iframe');
    fr.style.cssText = 'position:absolute;left:-9999px;width:1300px;height:1500px';
    document.body.appendChild(fr);
    const w = fr.contentWindow;
    const d = w.document;
    d.open();
    d.write(t.shell(HOST));
    d.close();
    await t.run(w, t.connect(HOST), { env: ENV, sol: SOL, table: 'new_project', view: id(1), host: HOST });
    for (const s of steps) {
      await s(d);
      await wait(60);
    }
    // A tick sets the box's checked property only (its row is not redrawn): written down for the snapshot.
    d.querySelectorAll('input[type=checkbox]').forEach((i) => i.toggleAttribute('checked', i.checked));
    const html = '<!doctype html>' + d.documentElement.outerHTML;
    fr.remove();
    return html;
  }

  window.harness = {
    cases: () => ({
      // From the designer of Active Projects: three views ticked, columns only.
      copy: [tick('Inactive Projects'), tick('My Active Projects'), tick('Project Lookup View')],
      // Copy filters: each keeps its Status and Quick Find columns.
      filters: Object.assign([check('#filters'), tick('Inactive Projects'), tick('Projects to invoice'), tick('Quick Find Active Projects')], { json: true }),
      // Applied: saved, not published - Publish, the Designer links, Versions open.
      applied: [tick('Inactive Projects'), tick('Project Associated View'), click('#apply'), pause(400), click('#versions'), pause(100)],
      // A version put back: the views as opened.
      restore: [tick('Inactive Projects'), click('#apply'), pause(400), click('#versions'), pause(100), click('[data-ver="o"]')],
      // Duplicate: the name asked, "(1)" after it at first.
      duplicate: [click('.src [data-dup]')],
      // Created, and Inactive Projects renamed: new, not published.
      duplicated: [click('.src [data-dup]'), click('.dlg button.primary'), pause(300), click('[data-rename="' + id(2) + '"]'), (d) => (d.querySelector('#dlg-name').value = 'Closed Projects'), click('.dlg button.primary'), pause(300)],
      // Every column against every view.
      all: [click('[data-tab="all"]')]
    }),
    render: (t, steps) => tab(t, steps),
    // What Copy filters writes: the source's filter, each view's Status and Quick Find kept.
    data: (t, steps) => {
      if (!steps.json) return null;
      const all = views().map((v) => ({ name: v.name, layoutxml: v.layoutxml, fetchxml: v.fetchxml }));
      const src = all[0];
      const out = {};
      for (const name of ['Inactive Projects', 'My Active Projects', 'Projects to invoice', 'Quick Find Active Projects', 'Project Advanced Find View']) {
        const r = t.copyColumns(src, all.find((v) => v.name === name), { mode: 'same', widths: true, sort: false, filters: true }, 'new_projectid', (n) => (METAS[n] || {}).PrimaryIdAttribute);
        // Copied once more onto what it became: nothing left to change.
        const again = t.copyColumns(src, { layoutxml: r.layoutxml, fetchxml: r.fetchxml }, { mode: 'same', widths: true, sort: false, filters: true }, 'new_projectid', (n) => (METAS[n] || {}).PrimaryIdAttribute);
        out[name] = { fetchxml: r.fetchxml, layoutxml: r.layoutxml, added: r.added, removed: r.removed, filtered: r.filtered, statusFromSource: r.statusFromSource, againSame: again.same && !again.other };
      }
      out['Add missing, no filters: Inactive Projects'] = t.copyColumns(src, all[1], { mode: 'add', widths: true, sort: false, filters: false }, 'new_projectid', (n) => (METAS[n] || {}).PrimaryIdAttribute);
      return out;
    }
  };
})();
