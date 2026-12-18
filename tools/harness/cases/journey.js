// Edit journey: a made-up Draft journey in the editor tab - as opened, with
// JSON that broke on its way through a mail or a chat pasted over it (the
// message says where and why, a click goes there), with JSON whose indent
// came back as non-breaking spaces (cleaned as it is pasted), and with the
// whole journey pasted as one line (formatted as it is pasted).
(function () {
  const ID = '00000000-0000-0000-0000-00000000a001';
  const definition = {
    type: 1,
    typeName: 'scheduled',
    name: 'Welcome programme',
    trigger: { type: 'Ongoing', audience: '00000000-0000-0000-0000-00000000b001', parameters: { startTime: '2030-01-07T09:00:00.000Z' } },
    actions: {
      'a-1': { id: 'a-1', type: 'Email', displayName: 'Welcome e-mail', parameters: { contentId: '00000000-0000-0000-0000-00000000c001', contentReadyToSend: true, links: [{ name: 'unsubscribe', urls: ['{{PreferenceCenter}}'] }] }, runAfter: {} },
      'a-2': { id: 'a-2', type: 'Delay', displayName: '', parameters: { type: 'Wait', count: 7, unit: 3 }, runAfter: { 'a-1': { result: 'Success' } } },
      'a-3': { id: 'a-3', type: 'Sms', displayName: 'Reminder – book a visit', parameters: { smsId: '00000000-0000-0000-0000-00000000d001', smsReadyToSend: true }, runAfter: { 'a-2': { result: 'Success' } } }
    },
    timeZoneWindowsName: 'Romance Standard Time'
  };
  const one = JSON.stringify(definition);
  const pretty = JSON.stringify(definition, null, 2);
  const row = {
    msdynmkt_journeyid: ID,
    msdynmkt_name: 'Welcome programme',
    statecode: 0,
    statuscode: 1,
    'statuscode@OData.Community.Display.V1.FormattedValue': 'Draft',
    'statecode@OData.Community.Display.V1.FormattedValue': 'Active',
    'modifiedon@OData.Community.Display.V1.FormattedValue': '07/01/2030 09:12',
    '_modifiedby_value@OData.Community.Display.V1.FormattedValue': 'Alex Maker',
    '@odata.etag': 'W/"1"',
    msdynmkt_workflowdefinition: one
  };
  // The same JSON as a mail hands it back: its indent in non-breaking spaces, a byte order mark first.
  const nbsp = '﻿' + pretty.replace(/^ +/gm, (s) => ' '.repeat(s.length));
  // Wrapped at 90 characters: line ends inside the texts.
  const wrapped = one.replace(/(.{90})/g, '$1\n');
  const curly = one.replace('"type"', '“type”');
  const cut = one.slice(0, 400);

  const tab = (t, o) => {
    window.__journey = { id: ID, journey: t.describe(row, 'msdynmkt_workflowdefinition') };
    window.__paste = o.paste || '';
    return (
      t.buildHtml(window.__journey.journey) +
      '<script>window.__t.wire(window, window.__journey);var ed=document.getElementById("ed");' +
      (o.set ? 'ed.focus();ed.select();document.execCommand("insertText",false,' + JSON.stringify(o.set) + ');' : '') +
      (o.paste ? 'ed.focus();' + (o.caret ? 'ed.setSelectionRange(' + o.caret + ',' + o.caret + ');' : 'ed.select();') + 'var d=new DataTransfer();d.setData("text/plain",window.__paste);ed.dispatchEvent(new ClipboardEvent("paste",{clipboardData:d,bubbles:true,cancelable:true}));' : '') +
      // Format looks at the text at once (typing waits a moment) - then the click on the message.
      (o.set ? 'document.getElementById("fmt").click();' : '') +
      (o.go ? 'document.getElementById("status").click();' : '') +
      '</' + 'script>'
    );
  };

  window.harness = {
    cases: () => ({
      opened: {},
      // Wrapped JSON pasted: line and column, the reason in plain words - and the click on it.
      wrapped: { set: wrapped, go: true },
      curly: { set: curly, go: true },
      cut: { set: cut },
      // Non-breaking indent and a byte order mark: cleaned as pasted, said in the message.
      nbsp: { paste: nbsp },
      // The whole journey on one line, pasted over everything: formatted, seen from its start.
      oneLine: { paste: one.replace('Welcome e-mail', 'Welcome e-mail, new') },
      // The same with nothing marked, the caret in the middle of the journey that is there: it takes the place of everything.
      beside: { paste: one.replace('Welcome e-mail', 'Welcome e-mail, new'), caret: 40 },
      // Two journeys one after the other, as a paste beside the old one left them: the message, and its click marking the second.
      doubled: { set: one + one, go: true }
    }),
    render: (t, o) => tab(t, o),
    data: (t) => {
      const where = (text) => {
        try {
          JSON.parse(text);
          return 'parses';
        } catch (e) {
          const w = t.whereBroken(text, e);
          return 'line ' + w.line + ', column ' + w.col + ': ' + w.why;
        }
      };
      const cleaned = t.tidy(nbsp);
      // Inside a text nothing is touched: a non-breaking space in a name stays.
      const inside = t.tidy('{ "name": "A B​" }');
      return {
        wrapped: where(wrapped),
        curly: where(curly),
        cut: where(cut),
        nbsp: where(nbsp),
        nbspCleaned: { changed: cleaned.changed, same: JSON.stringify(JSON.parse(cleaned.text)) === one },
        insideText: { changed: inside.changed, kept: JSON.parse(inside.text).name === 'A B​' }
      };
    }
  };
})();
