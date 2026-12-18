// Export run: made-up runs in the shape the portal gives (apiId '.../runtimes/.../apis/<name>').
// Each case is a ctx as show() builds it; render draws the tab, data gives the copy.
window.harness = {
  cases: function () {
  const RT = 'subscriptions/00000000-0000-0000-0000-000000000000/providers/Microsoft.Web/locations/westeurope/runtimes/europe-002/apis/';
  const api = (n, op, ref) => ({ apiId: RT + n, connectionReferenceName: ref || 'shared_' + n, operationId: op });
  const site = 'https://contoso.sharepoint.com/sites/Sales';
  const ENV = 'Default-00000000-0000-0000-0000-000000000000';
  const b64 = (t) => btoa(unescape(encodeURIComponent(t)));
  const mk = (trigger, build, extra) => {
    let t = Date.parse('2026-10-30T09:00:00Z');
    const at = (ms) => { const a = new Date(t).toISOString(); t += ms; return [a, new Date(t).toISOString()]; };
    const step = (name, ms, inputs, outputs, x) => { const [a, b] = at(ms); return Object.assign({ name, kind: 'Action', status: 'Succeeded', startTime: a, endTime: b, inputs, outputs }, x || {}); };
    const steps = [Object.assign({ name: 'manual', kind: 'Trigger', status: 'Succeeded', startTime: new Date(t).toISOString(), endTime: new Date(t).toISOString() }, trigger)];
    const L = [];
    if (build) build(steps, step, L);
    const run = { id: '/providers/Microsoft.ProcessSimple/environments/' + ENV + '/flows/11111111-2222-3333-4444-555555555555/runs/08584000000000000000000000000CU00', name: '08584000000000000000000000000CU00',
      properties: Object.assign({ status: 'Succeeded', startTime: '2026-10-30T09:00:00Z', endTime: new Date(t).toISOString(), trigger: {}, flow: { properties: { displayName: 'Made-up flow' } } }, (extra && extra.props) || {}) };
    return { run, top: steps, loops: L.length ? { list: L, inner: [] } : null, L, state: L.map((l) => ({ filter: 'all', cur: l.iterations[0].key })), host: 'yourorg.crm4.dynamics.com', apps: {} };
  };

  const cases = {};

  // Power Apps, with the encoded headers (accents) - and everything the run did.
  cases.main = mk(
    { inputs: { schema: { type: 'object' } }, outputs: { headers: { 'x-ms-user-name': 'Zo? Example', 'x-ms-user-name-encoded': b64('Zoë Example'), 'x-ms-user-email-encoded': b64('zoe@example.com'), 'x-ms-client-app-id': '/providers/Microsoft.PowerApps/apps/aaaaaaaa-0000-0000-0000-000000000001', 'X-MS-APIM-Tokens': b64('{"$ConnectionKey":"Key eyJhbGciOi.secret"}'), 'X-Forwarded-For': '203.0.113.7' }, body: { text: 'Offer 1042' } } },
    (S, step, L) => {
      S.push(step('Initialize_items', 10, { variables: [{ name: 'items', type: 'Array', value: [] }] }));
      S.push(step('Initialize_log', 10, { variables: [{ name: 'log', type: 'String', value: 'start' }] }));
      S.push(step('Initialize_count', 10, { variables: [{ name: 'count', type: 'Integer', value: 0 }] }));
      S.push(step('Initialize_flag', 10, { variables: [{ name: 'flag', type: 'Boolean' }] }));
      S.push(step('Compose_request', 5, { method: 'GET', uri: 'https://not-a-call.example.com' }, { method: 'GET', uri: 'https://not-a-call.example.com' }));
      S.push(step('Compose_var', 5, { name: 'count', value: 99 }, { name: 'count', value: 99 }));
      S.push(step('Append_to_items', 5, { name: 'items', value: 'A-1' }));
      S.push(step('Append_to_items_2', 5, { name: 'ITEMS', value: { id: 2 } }));
      S.push(step('Append_to_log', 5, { name: 'log', value: { step: 2 } }));
      S.push(step('Increment_count', 5, { name: 'count' }, { body: { name: 'count', value: 1 } }));
      S.push(step('Set_flag_failed', 5, { name: 'flag', value: 'x' }, undefined, { status: 'Failed', error: { code: 'BadRequest', message: "The variable 'flag' of type 'Boolean' cannot be initialized or updated with value of type 'String'." } }));
      S.push(step('Get_file_content', 1400, { host: api('sharepointonline', 'GetFileContentByPath', 'cr0a1_sharedsharepointonline_5d8e1'), parameters: { dataset: site, path: '/Shared Documents/Offer template.docx' } },
        { statusCode: 200, body: { '$content-type': 'application/octet-stream', '$content': 'UEsDBBQABgAIAAAAIQ'.repeat(200) } }));
      S.push(step('Send_an_HTTP_request_to_SharePoint', 600, { host: api('sharepointonline', 'HttpRequest'), parameters: { dataset: site + '/', 'parameters/method': 'POST', 'parameters/uri': "_api/web/lists/getbytitle('Offers')/items" } }, { statusCode: 201, headers: {}, body: {} }));
      S.push(step('Send_a_Graph_request', 600, { host: api('office365users', 'HttpRequest'), parameters: { Uri: '/v1.0/me/manager', Method: 'GET' } }, { statusCode: 200, headers: {}, body: {} }));
      S.push(step('HTTP_probe', 300, { method: 'GET', uri: 'https://www.example.com/old' }, { statusCode: 302, headers: {}, body: '' }, { status: 'Failed', code: 'Found' }));
      S.push(step('Send_from_shared_mailbox', 800, { host: api('office365', 'SharedMailboxSendEmailV2'), parameters: { 'emailMessage/MailboxAddress': 'sales@example.com', 'emailMessage/To': 'buyer@fabrikam.example', 'emailMessage/Subject': 'Offer OF-1042', 'emailMessage/Attachments': [{ Name: 'Offer.pdf', ContentBytes: { '$content-type': 'application/pdf', '$content': 'JVBERi0xLjcK'.repeat(500) } }] } }, { statusCode: 200, headers: {} }));
      S.push(step('Send_email_with_options', 30000, { host: api('office365', 'SendMailWithOptions'), parameters: { 'optionsEmailSubscription/Message/To': 'ada@example.com', 'optionsEmailSubscription/Message/Subject': 'Pick a date', 'optionsEmailSubscription/Message/Options': 'Monday, Tuesday' } }, { headers: {}, body: { SelectedOption: 'Tuesday', UserEmailAddress: 'ada@example.com' } }));
      S.push(step('Send_an_email_notification_(V3)', 400, { host: api('sendmail', 'SendEmailV3'), parameters: { 'request/to': 'ops@example.com', 'request/subject': 'Build finished', 'request/text': 'ok', 'request/filenames': 'log.txt', 'request/files': 'SGVsbG8gd29ybGQ=' } }, { statusCode: 200, headers: {}, body: {} }));
      S.push(step('Send_me_an_email_notification', 300, { host: api('flowpush', 'SendEmailNotification'), parameters: { 'NotificationEmailDefinition/notificationSubject': 'Flow finished', 'NotificationEmailDefinition/notificationBody': '42 rows' } }, { statusCode: 200, headers: {} }));
      S.push(step('Send_me_a_mobile_notification', 300, { host: api('flowpush', 'SendNotification'), parameters: { 'NotificationDefinition/notificationText': 'Done' } }, { statusCode: 200, headers: {} }));
      S.push(step('Create_an_approval', 900, { host: api('approvals', 'CreateAnApproval'), parameters: { approvalType: 'Basic', 'ApprovalCreationInput/title': 'Laptop purchase', 'ApprovalCreationInput/assignedTo': 'grace@example.com;' } },
        { statusCode: 201, headers: {}, body: { name: 'appr-77', title: 'Laptop purchase', respondLink: 'https://make.powerautomate.com/environments/x/approvals/received/appr-77' } }));
      S.push(step('Wait_for_an_approval', 60000, { host: api('approvals', 'WaitForAnApproval'), parameters: { approvalName: 'appr-77' } },
        { headers: {}, body: { name: 'appr-77', outcome: 'Reject', responses: [{ responder: { displayName: 'Grace Example', email: 'grace@example.com' }, approverResponse: 'Reject', comments: 'Over budget', responseDate: '2026-10-30T09:05:00Z' }] } }));
      S.push(step('Start_and_wait_old', 1000, { host: api('approvals', 'approvalSubscribeV2'), parameters: { approvalType: 'Basic', 'ApprovalCreationInput/title': 'Holiday 3-5 Dec', 'ApprovalCreationInput/assignedTo': 'alan@example.com' } },
        { headers: {}, body: { name: 'appr-9', title: 'Holiday 3-5 Dec', responder: { displayName: 'Alan Example', email: 'alan@example.com' }, response: 'Approve', comments: '' } }));
      S.push(step('Start_and_wait_running', 1000, { host: api('approvals', 'StartAndWaitForAnApproval'), parameters: { approvalType: 'Basic', 'WebhookApprovalCreationInput/title': 'Sign the offer', 'WebhookApprovalCreationInput/assignedTo': 'ada@example.com;' } }, undefined, { status: 'Running', endTime: undefined }));
      S.push(step('Run_a_Child_Flow', 12000, { host: { workflowReferenceName: '99999999-aaaa-bbbb-cccc-000000000001' }, body: { text: 'OF-1042' } },
        { statusCode: 200, headers: { 'X-MS-Workflow-Run-Id': '08584000000000000000000000001CU22', 'X-MS-Workflow-Name': '6a7b8c9d-1111-2222-3333-444455556666' }, body: {} }));
      S.push(step('Run_another_child', 3000, { host: { workflowReferenceName: '99999999-aaaa-bbbb-cccc-000000000002' } }, { statusCode: 202, headers: {}, body: '' }));
      // A loop, read in part: count incremented in it.
      const loopStart = new Date(Date.parse(S[S.length - 1].endTime)).toISOString();
      S.push(step('Apply_to_each', 2000, undefined, undefined, { loop: 3 }));
      const it = (k) => ({ key: String(k), label: String(k + 1), path: [k], status: 'Succeeded', actions: [Object.assign(step('Increment_count', 100, { name: 'count', value: 1 }, { body: { name: 'count', value: 2 + k } }), { loaded: true })] });
      const its = [it(0), it(1)];
      S[S.length - 1].endTime = its[1].actions[0].endTime;
      L.push({ name: 'Apply_to_each', iterations: its, total: 3, partial: true });
      void loopStart;
    }
  );

  // A Dataverse trigger: a change to an account.
  cases.dataverse = mk({ name: 'When_a_row_is_added,_modified_or_deleted', inputs: { host: api('commondataserviceforapps', 'SubscribeWebhookTrigger'), parameters: { 'subscriptionRequest/message': 3, 'subscriptionRequest/entityname': 'account', 'subscriptionRequest/scope': 4 } },
    outputs: { headers: {}, body: { SdkMessage: 'Update', ItemInternalId: '0f8fad5b-d9cb-469f-a165-70867728950e', '_modifiedby_value': '33333333-aaaa-bbbb-cccc-000000000003' } } });

  // A child run, tested in the designer with an earlier run's data.
  cases.child = mk({ inputs: { schema: { type: 'object' } }, outputs: { headers: { 'User-Agent': 'azure-logic-apps/1.0,(workflow 0a1b; version 1),microsoft-flow/1.0', 'x-ms-workflow-name': '7a6b5c4d-3e2f-4a1b-8c9d-0e1f2a3b4c5d', 'x-ms-workflow-run-id': '08586111111111111111111111111CU09', 'x-ms-client-keywords': 'testFlow' }, body: {} } },
    null, { props: { correlation: { clientKeywords: ['testFlow,lc:POWERAUTOMATE,lcat:BASE,u:ABCDEF'] }, trigger: { sourceHistoryName: '08585999999999999999999999999CU11' } } });

  // A schedule.
  cases.schedule = mk({ name: 'Recurrence' }, null, { props: { trigger: { name: 'Recurrence', scheduledTime: '2026-10-30T09:00:00Z' } } });
  cases.scheduleRenamed = mk({ name: 'Every_morning' }, null, { props: { trigger: { name: 'Every_morning', scheduledTime: '2026-10-30T09:00:00Z' } } });

  // For a selected item, in SharePoint.
  cases.selected = mk({ name: 'For_a_selected_item', inputs: { host: api('sharepointonline', 'OnItemSelected'), parameters: { dataset: site, table: 'x' } }, outputs: { headers: { 'x-ms-user-name-encoded': b64('Ada Example'), 'x-ms-user-email-encoded': b64('ada@example.com') }, body: { entity: { ID: 3 } } } });

  // A new email in Outlook.
  cases.email = mk({ name: 'When_a_new_email_arrives_(V3)', inputs: { host: api('office365', 'OnNewEmailV3'), parameters: { folderPath: 'Inbox' } }, outputs: { headers: {}, body: { from: 'sender@example.com', subject: 'Order' } } });

  // A SharePoint item changed by someone.
  cases.spitem = mk({ name: 'When_an_item_is_created_or_modified', inputs: { host: api('sharepointonline', 'GetOnUpdatedItems'), parameters: { dataset: site, table: 'x' } }, outputs: { headers: {}, body: { ID: 12, Editor: { DisplayName: 'Grace Example', Email: 'grace@example.com' } } } });

  // An HTTP request from outside.
  cases.http = mk({ inputs: { schema: {} }, outputs: { headers: { 'User-Agent': 'ExampleClient/1.0' }, body: {}, queries: { sig: 'abc' } } });

  // The definition is in the run: types say what the steps are.
  cases.typed = mk({ inputs: { schema: {} }, outputs: { headers: {}, body: {} } },
    (S, step) => {
      S.push(step('Init', 5, { variables: [{ name: 'n', type: 'Integer', value: 10 }, { name: 'list', type: 'Array', value: [] }] }));
      S.push(step('Down', 5, { name: 'n', value: 3 }, { body: { name: 'n', value: 7 } }));
      S.push(step('Push', 5, { name: 'list', value: 'x' }, { body: { name: 'list', value: ['x'] } }));
      S.push(step('Call', 100, { method: 'GET', uri: 'https://api.example.com/a' }, { statusCode: 200, headers: {}, body: {} }));
    },
    { props: { flow: { properties: { displayName: 'Typed', definition: { triggers: { manual: { type: 'Request', kind: 'Button' } }, actions: { Init: { type: 'InitializeVariable' }, Scope: { type: 'Scope', actions: { Down: { type: 'DecrementVariable' }, Cond: { type: 'If', actions: {}, else: { actions: { Push: { type: 'AppendToArrayVariable' } } } } } }, Call: { type: 'Http' } } } } } } });

  // A document generator saves to SharePoint itself: the file's address is a
  // plain string in its answer, its content base64 under a name of its own -
  // and the address is written to a record after.
  const docUrl = site + '/account/Contoso Ltd_0F8FAD5BD9CB469FA16570867728950E/Offer OF-1042.docx';
  cases.generated = mk({ name: 'When_Make_offer_is_set', inputs: { host: api('commondataserviceforapps', 'SubscribeWebhookTrigger'), parameters: { 'subscriptionRequest/message': 3, 'subscriptionRequest/entityname': 'account', 'subscriptionRequest/scope': 4 } },
    outputs: { headers: {}, body: { SdkMessage: 'Update', ItemInternalId: '0f8fad5b-d9cb-469f-a165-70867728950e', name: 'Contoso Ltd' } } },
    (S, step) => {
      S.push(step('Create_offer_document', 9000, { host: api('documentgeneratorexample', 'CreateDocument'), parameters: { 'body/Template': 'aaaaaaaa-0000-0000-0000-000000000009', 'body/EntityId': '0f8fad5b-d9cb-469f-a165-70867728950e', 'body/SaveToSharepoint': true } },
        { statusCode: 200, headers: {}, body: { 'File name': 'Offer OF-1042.docx', 'File size': 81758, 'Document content': 'UEsDBBQAAAAIAAm7Yl3Qd/Q13wEAACcNAAATAAAAW0NvbnRlbnRf'.repeat(400) + '==', Success: true, 'Return value 2': docUrl } }));
      S.push(step('Add_a_document_log_row', 500, { host: api('commondataserviceforapps', 'CreateRecord'), parameters: { entityName: 'new_documentlogs', 'item/new_name': 'Offer OF-1042.docx', 'item/new_accountid@odata.bind': 'accounts(0f8fad5b-d9cb-469f-a165-70867728950e)', 'item/new_link': docUrl.replace(/ /g, '%20') + '?web=1' } },
        { statusCode: 201, headers: {}, body: { new_documentlogid: '44444444-aaaa-bbbb-cccc-000000000004', new_name: 'Offer OF-1042.docx' } }));
    });

  // Addresses: a file in a subsite made by SharePoint and linked to a record
  // after (one file), a OneDrive file - and what is not a file: a link in a
  // text, a sharing link, a page, a folder.
  cases.addresses = mk({ inputs: { schema: {} }, outputs: { headers: {}, body: {} } },
    (S, step) => {
      S.push(step('Create_price_list', 800, { host: api('sharepointonline', 'CreateFile'), parameters: { dataset: site + '/EU', folderPath: '/Shared Documents', name: 'Price list.xlsx', body: { '$content-type': 'application/octet-stream', '$content': 'UEsDBA==' } } },
        { statusCode: 200, headers: {}, body: { ItemId: 7, Id: '%252fShared%2bDocuments%252fPrice%2blist.xlsx', Name: 'Price list.xlsx', Path: '/Shared Documents/Price list.xlsx', IsFolder: false } }));
      S.push(step('Link_it_to_the_account', 400, { host: api('commondataserviceforapps', 'UpdateRecord'), parameters: { entityName: 'accounts', recordId: '0f8fad5b-d9cb-469f-a165-70867728950e', 'item/new_pricelist': site + '/EU/Shared%20Documents/Price%20list.xlsx' } },
        { statusCode: 200, headers: {}, body: { accountid: '0f8fad5b-d9cb-469f-a165-70867728950e', new_pricelist: site + '/EU/Shared%20Documents/Price%20list.xlsx' } }));
      S.push(step('Compose_links', 5, { notes: 'https://contoso-my.sharepoint.com/personal/ada_example_com/Documents/Notes.xlsx', shared: 'https://contoso.sharepoint.com/:w:/s/Sales/EabcXYZ?e=1', page: site + '/SitePages/Home.aspx', folder: site + '/Shared Documents/Offers', text: 'See ' + site + '/Shared Documents/a.docx' }));
    });

  // Apply to each over four modules: every iteration adds a row that points at the same school and
  // type and at its own module - one line for an action with its iterations, not one line an iteration.
  const loopRun = (rec) => {
    const DV = 'https://yourorg.crm4.dynamics.com/api/data/v9.2/';
    const FV = '@OData.Community.Display.V1.FormattedValue';
    const LN = '@Microsoft.Dynamics.CRM.lookuplogicalname';
    const gid = (p, n) => p + '000000-aaaa-bbbb-cccc-00000000000' + n;
    const mod = (n) => ({ '@odata.id': DV + 'new_modules(' + gid('5a', n) + ')', '@odata.type': '#Microsoft.Dynamics.CRM.new_module', new_moduleid: gid('5a', n), new_name: 'Module MEE70' + (30 + n) + ' - 2251' });
    const ctx = mk({ inputs: { schema: {} }, outputs: { headers: {}, body: {} } }, (S, step, L) => {
      S.push(step('List_Results', 400, { host: api('commondataserviceforapps', 'ListRecords'), parameters: { entityName: 'new_modules' } }, { statusCode: 200, headers: {}, body: { value: [1, 2, 3, 4].map(mod) } }));
      S.push(step('Get_Type', 200, { host: api('commondataserviceforapps', 'ListRecords'), parameters: { entityName: 'new_interactiontypes' } },
        { statusCode: 200, headers: {}, body: { value: [{ '@odata.id': DV + 'new_interactiontypes(' + gid('7c', 1) + ')', '@odata.type': '#Microsoft.Dynamics.CRM.new_interactiontype', new_interactiontypeid: gid('7c', 1), new_name: 'Board review' }] } }));
      S.push(step('Apply_to_each', 4000, undefined, undefined, { loop: 4 }));
      const row = (k) => {
        const o = { '@odata.id': DV + 'new_interactions(' + gid('8d', k + 1) + ')', '@odata.type': '#Microsoft.Dynamics.CRM.new_interaction', new_interactionid: gid('8d', k + 1), new_name: 'Interaction ' + (k + 1) };
        const look = (col, table, id, name) => Object.assign(o, { ['_' + col + '_value']: id, ['_' + col + '_value' + FV]: name, ['_' + col + '_value' + LN]: table });
        look('new_schoolid', 'new_school', gid('6b', 1), 'Mechanical Engineering');
        look('new_typeid', 'new_interactiontype', gid('7c', 1), 'Board review');
        look('new_moduleid', 'new_module', gid('5a', k + 1), 'Module MEE70' + (31 + k) + ' - 2251');
        return o;
      };
      const it = (k) => ({ key: String(k), label: String(k + 1), path: [k], status: 'Succeeded', actions: [
        Object.assign(step('Filter_Student_Rows', 50, { from: [], where: true }, { body: [mod(k + 1)] }), { loaded: true }),
        Object.assign(step('Add_Interaction', 200, { host: api('commondataserviceforapps', 'CreateRecord'), parameters: { entityName: 'new_interactions', 'item/new_name': 'Interaction ' + (k + 1) } }, { statusCode: 201, headers: {}, body: row(k) }), { loaded: true })
      ] });
      const its = [it(0), it(1), it(2), it(3)];
      S[S.length - 1].endTime = its[3].actions[1].endTime;
      L.push({ name: 'Apply_to_each', iterations: its, total: 4 });
    });
    if (rec) {
      // Records of one iteration: the third, as picked in the run's strip.
      ctx.state[0].cur = '2';
      ctx.rec = { on: true, li: 0 };
    }
    return ctx;
  };
  cases.loop = loopRun(false);
  cases.loopOne = loopRun(true);

  // Nothing beside the steps.
  cases.empty = mk({ inputs: { schema: {} }, outputs: { headers: {}, body: {} } }, (S, step) => S.push(step('Compose', 5, 'x', 'x')));
  return cases;
  },
  render: (t, ctx) => t.buildHtml(ctx),
  data: (t, ctx) => {
    const pay = t.payloadOf(ctx);
    return { payload: pay, anonymised: t.anonymised(JSON.parse(JSON.stringify(pay))) };
  }
};
