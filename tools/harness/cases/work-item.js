// Copy work item: a made-up test case - its Steps as Azure DevOps keeps them (XML,
// each text HTML), shared steps among them, and the values it runs with - and the
// Markdown the copy gives.
(function () {
  const enc = (h) => h.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const step = (id, action, expected) => '<step id="' + id + '" type="' + (expected ? 'ValidateStep' : 'ActionStep') + '"><parameterizedString isformatted="true">' + enc(action) + '</parameterizedString><parameterizedString isformatted="true">' + enc(expected) + '</parameterizedString><description/></step>';
  const testCase = {
    id: 4012,
    fields: {
      'System.WorkItemType': 'Test Case',
      'System.Title': 'A lead is made from an inbound call',
      'System.Description': '<div>Checks the lead made when a new contact calls in.</div>',
      'Microsoft.VSTS.TCM.Steps':
        '<steps id="0" last="6">' +
        step(2, '<P>In the service app, accept an inbound voice call and create a new Contact from the active conversation.</P>', '<P>Contact is saved and linked to the Conversation.</P>') +
        '<compref id="3" ref="3990">' +
        step(4, '<DIV>After about 2 min, open the Lead linked via <B>Parent Contact</B>.</DIV>', '<DIV>Status = Qualified, Lead Origin = @origin,<BR/>Lead Source = Phone Call.</DIV>') +
        step(5, '<P>Open the Phone Call of the conversation if it is there</P>', '<P>Regarding = Lead | Call From = Contact.</P>') +
        step(6, '<P>Check the Lead and Contact timelines.</P>', '') +
        '</compref></steps>',
      'Microsoft.VSTS.TCM.LocalDataSource': '<NewDataSet><xs:schema id="NewDataSet" xmlns:xs="http://www.w3.org/2001/XMLSchema"/><Table1><origin>Manual Creation</origin></Table1><Table1><origin>Web form</origin></Table1></NewDataSet>'
    }
  };
  const shared = { id: 3990, fields: { 'System.WorkItemType': 'Shared Steps', 'System.Title': 'Sign in as an agent', 'Microsoft.VSTS.TCM.Steps': '<steps id="0" last="3">' + step(2, '<P>Open the service app.</P>', '') + step(3, '<P>Set presence to Available.</P>', '<P>The presence dot is green.</P>') + '</steps>' } };

  const md = (t, item) => {
    if (t.anonReset) t.anonReset();
    const ctx = t.newContext();
    ctx.shared = new Map([[3990, shared]]);
    return t.build(item, [], ctx).markdown;
  };
  const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  window.harness = {
    cases: () => ({ testCase: testCase, sharedSteps: shared }),
    render: (t, item) => '<!doctype html><meta charset="utf-8"><title>Copy work item</title><body style="margin:20px;font:13px/1.5 ui-monospace,Consolas,monospace;white-space:pre-wrap">' + esc(md(t, item)),
    data: (t, item) => ({ markdown: md(t, item), steps: t.stepsOf(item.fields['Microsoft.VSTS.TCM.Steps']) })
  };
})();
