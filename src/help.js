/* DynaBoost - the help page (src/help.html), opened by the (i) in the panel:
 * help.html?here=<ids>[&theme=dark][&top=1]. The tiles of that page are
 * marked and listed first, and it opens at their section - at the top with
 * &top, the first help after DynaBoost is installed or updated. The tiles'
 * names and icons come from chrome.storage.local (dynaboost.helpTiles). One
 * line per fact; a fact starting with "!" is a limit.
 * #<tool id> - Learn more in Settings - opens at that tool and rings it in
 * gold for a moment; a tool set in Settings has Open in Settings, back.
 */
(function () {
  const TILES_KEY = 'dynaboost.helpTiles';
  const params = new URLSearchParams(location.search);
  const here = new Set((params.get('here') || '').split(',').filter(Boolean));
  const dark = params.has('theme') ? params.get('theme') === 'dark' : !!(window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);

  const svg = (d) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
  const SITE_ICON = {
    start: svg('<circle cx="12" cy="12" r="8.5"/><path d="m14.8 9.2-1.9 4.7-4.7 1.9 1.9-4.7z"/>'),
    panel: svg('<rect x="4" y="4" width="16" height="16" rx="2.5"/><path d="M4 9h16M9 9v11"/>'),
    'power-apps': svg('<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>'),
    studio: svg('<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>'),
    'power-automate': svg('<circle cx="6" cy="6" r="2.2"/><circle cx="18" cy="12" r="2.2"/><circle cx="6" cy="18" r="2.2"/><path d="M8 7l8 4M8 17l8-4"/>'),
    dynamics: svg('<path d="M4 20V8l8-4 8 4v12"/><path d="M9 20v-6h6v6M8 10h.01M12 10h.01M16 10h.01"/>'),
    devops: svg('<rect x="4" y="5" width="4.5" height="14" rx="1"/><rect x="10" y="5" width="4.5" height="9" rx="1"/><rect x="16" y="5" width="4" height="11" rx="1"/>'),
    privacy: svg('<rect x="5" y="10.5" width="14" height="9.5" rx="2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>'),
    trouble: svg('<path d="M14.5 5.5a4 4 0 0 0-5 5L4 16l4 4 5.5-5.5a4 4 0 0 0 5-5l-2.4 2.4-2.6-.4-.4-2.6z"/>'),
    news: svg('<path d="m12 3.6 2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/>'),
    present: svg('<rect x="3.5" y="4" width="17" height="11.5" rx="1.8"/><path d="M12 15.5V20M8.5 20h7"/><circle cx="12" cy="9.8" r="2.2"/>')
  };
  const PIN_ICON =
    '<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="4" y="5" width="7" height="6" rx="1.5" stroke="#3D8BFF" stroke-width="1.6"/>' +
    '<rect x="13" y="5" width="7" height="6" rx="1.5" stroke="#3D8BFF" stroke-width="1.6"/><rect x="4" y="13" width="7" height="6" rx="1.5" stroke="#3D8BFF" stroke-width="1.6"/>' +
    '<path d="M16.5 13.5v5M14 16h5" stroke="#E3B04B" stroke-width="1.6" stroke-linecap="round"/></svg>';
  // Time saved: the capsule, a number and its gold unit.
  const SAVED_ICON =
    '<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="2.5" y="7" width="19" height="10" rx="5" stroke="#3D8BFF" stroke-width="1.6"/>' +
    '<path d="M7.5 10v4M10 10v4" stroke="#3D8BFF" stroke-width="1.6" stroke-linecap="round"/><path d="M14.5 10v4M17 10v4M14.5 12H17" stroke="#E3B04B" stroke-width="1.6" stroke-linecap="round"/></svg>';
  const LOOK = svg('<circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5 5"/>');
  // What has no tile in the panel: Settings (the gear), its keys, Find field
  // (as find-field.js draws it), the two pointers (the old Presenting tile).
  const GEAR_PATH =
    'M19.4 13.4a7.6 7.6 0 0 0 0-2.8l2-1.6-2-3.4-2.4.9a7.4 7.4 0 0 0-2.4-1.4L14.2 2.6h-4l-.4 2.5a7.4 7.4 0 0 0-2.4 1.4L5 5.6 3 9l2 1.6a7.6 7.6 0 0 0 0 2.8L3 15l2 3.4 2.4-.9a7.4 7.4 0 0 0 2.4 1.4l.4 2.5h4l.4-2.5a7.4 7.4 0 0 0 2.4-1.4l2.4.9 2-3.4-2-1.6Z';
  const SETTINGS_ICON =
    '<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="' + GEAR_PATH + '" stroke="#3D8BFF" stroke-width="1.6" stroke-linejoin="round"/>' +
    '<circle cx="12" cy="12" r="3" stroke="#E3B04B" stroke-width="1.7"/></svg>';
  const KEYS_ICON =
    '<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="2.5" y="6" width="19" height="12" rx="2.5" stroke="#3D8BFF" stroke-width="1.6"/>' +
    '<path d="M6.5 10h.01M9.5 10h.01M12.5 10h.01M15.5 10h.01" stroke="#3D8BFF" stroke-width="2" stroke-linecap="round"/><path d="M8 14h8" stroke="#E3B04B" stroke-width="1.8" stroke-linecap="round"/></svg>';
  const FIND_ICON =
    '<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">' +
    '<path d="M12.5 19H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v4.5" stroke="#3D8BFF" stroke-width="1.6" stroke-linecap="round"/>' +
    '<path d="M6.5 7.5h7M6.5 11h4.5" stroke="#3D8BFF" stroke-width="1.6" stroke-linecap="round"/>' +
    '<circle cx="16" cy="15.5" r="3.6" stroke="#E3B04B" stroke-width="1.8"/><path d="m18.7 18.2 2.6 2.6" stroke="#E3B04B" stroke-width="1.9" stroke-linecap="round"/></svg>';
  const PRESENT_ICON =
    '<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">' +
    '<rect x="3.5" y="4" width="17" height="11.5" rx="1.8" stroke="#3D8BFF" stroke-width="1.6"/>' +
    '<path d="M12 15.5V20M8.5 20h7" stroke="#3D8BFF" stroke-width="1.6" stroke-linecap="round"/><circle cx="12" cy="9.8" r="2.4" fill="#E3B04B"/></svg>';
  // Open in Settings: the gear, in the colour of its text.
  const GEAR = svg('<path d="' + GEAR_PATH + '"/><circle cx="12" cy="12" r="3"/>');

  /* What's new: one entry per version released on the Chrome Web Store (as
   * major.minor, like the releases of the public repo), newest first, and
   * only what changes for the user - tools and what they do, fixes they would
   * notice. Not looks, links, this help or the store. The last NEWS_SHOWN.
   * A long entry is items: a list under its version. */
  const NEWS = [
    {
      v: '2.45',
      items: [
        'New: <b>Classic pages work again</b> (Dynamics 365) – Chrome and Edge took XSLT out (Chrome 158, Edge 159), and the classic <b>dashboard editor</b>, form editor, legacy Advanced Find, classic workflows’ conditions, Bulk Record Deletion and report viewer opened empty. DynaBoost gives those pages XSLT back – no administrator rights, no browser policy. On out of the box, a switch in Settings; a page already open: reload it.',
        '<b>Copy data · Columns</b> – every column of the table with its tick: copied or not, and how – <b>Always</b>, or <b>New rows only</b> (a row that is there keeps its value). Search by label or schema name, Tick all / Untick all, Shift for a range, the columns that differ counted; kept for the table, so an owner that should differ between environments is simply left out. (From a user’s idea.)',
        '<b>Edit flow · Connections</b> – every connector of the flow with what it runs with (a connection or a connection reference, whose account, working or not) and the steps that use it; <b>Change</b> lists everything of that connector you can see – also what the designer will not let you pick – a click puts it in the JSON, Save to flow keeps it; <b>Add a connector</b> for actions you write.',
        '<b>Edit screen code</b>: the editor stays with what you loaded, and <b>Apply</b> sends only what you changed – a control replaced in its place, new ones next to their neighbour, removed ones deleted – so every next edit works as the first; new code asks where it goes. Works with Studio’s new tree.',
        '<b>Form as JSON</b>: a choice column shows its choice under its value – <b>Global choice</b> with the choice’s label and schema name, or <b>Local choice</b> – on Form, Fields and Choices, in the Edit window and in the JSON.',
        '<b>Impersonate</b>: a dashboard’s charts show the user’s numbers, as its lists do; a user with no security role in the environment is said – <b>No security role</b> – which is why their lists showed Dataverse’s error.',
        '<b>Ctrl+S</b> in every DynaBoost tab and window that saves or applies – Edit screen code, Edit journey, Copy data, Copy view columns, a column’s value in Form as JSON, Pins; never the browser’s Save as.',
        '<b>SharePoint</b>: on a list or a document library, the panel shows its id under the header – a click copies it. Chrome asks you to allow SharePoint with this update; only the panel runs there.',
        '<b>Find field</b>: the magnifier at the right edge of a form is off – tick <b>Magnifier on the form</b> in Settings if you want it; <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>F</kbd> and the panel’s magnifier as before.',
        'Fixes: <b>Edit flow</b> opened from an InPrivate window opens in a regular one, and a tab it cannot open is said, not a click that does nothing.'
      ]
    },
    {
      v: '2.44',
      items: [
        'New: <b>Copy data</b> (make.powerapps.com and model-driven apps) – rows of a table copied to another environment, each with the same id: product types, settings, templates. Every row compared first – <b>New</b>, <b>Different</b> (old → new, column by column), <b>Same</b>; tick and <b>Copy</b>: a new row made with its id, a different one given only the columns that differ, nothing deleted. The related rows they point at – by a lookup, or named inside a text as a journey names its messages and segments – listed under each row and copied too when ticked; the owner the same user or you; users, teams, business units and currencies found by their own key; <b>Undo</b>. From a table’s page, a list (its view) or a row’s form.',
        'New: <b>Settings</b> – the gear in the panel’s header, or Options in the menu of DynaBoost’s toolbar icon: one tab with everything set once – the keys that open DynaBoost, Light, Dark or Auto, the switches for the maker portal’s pages and designers (they leave the panel for it), Find field, the Laser pointer and the Spotlight – each in one plain line with Learn more, every change applied at once.',
        'New: <b>Alt+Shift+D</b> opens and closes the panel on any page, also while you type in a field; <kbd>Esc</kbd> closes it. Other keys, or none, in Settings.',
        'New: <b>Find field</b> (model-driven apps, a record) – <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>F</kbd> or the magnifier: type a field’s label or logical name, <kbd>Enter</kbd> – its tab opens, the form scrolls to it and rings it in gold; each result says where it is and whether it is hidden or locked; a hidden one turns God mode on.',
        '<b>Export table</b>: <b>Download Excel</b> – the list as an .xlsx, the header bold and frozen, with a filter; a table’s rows on its page come with each column’s schema name, the values without the cells’ icons and Read only marks.',
        '<b>Ctrl+S saves</b> in the classic dashboard and form designers too – the field you are in is taken before the save.',
        '<b>The table name under a record’s id</b> in the panel – a click copies it, as a click on the id does.',
        'Fixes: classic dashboard and form designers opened from make.powerapps.com save more than once (a new dashboard too); <b>Keep panel position</b> no longer breaks the view designer’s icons; <b>Ctrl+S saves</b> leaves a greyed Save alone.'
      ]
    },
    {
      v: '2.43',
      items: [
        'New: <b>Copy view columns</b> (make.powerapps.com – a table or a view’s designer) – a table’s views made alike in one go: one view’s columns – which, in which order, how wide – on the others, each keeping its own filter, or with <b>Copy filters</b> the source’s filter too, each keeping its Status. Every view’s filter in words and the change previewed; <b>Apply</b> saves without publishing; <b>Versions</b> and <b>Undo</b>; a view renamed or a public one duplicated in the same tab.',
        'New: <b>Tiles or a compact list</b> – beside the pencil in the panel’s footer: the tools as tiles or as a list, two to a line, so a long page of tools fits without scrolling; one choice for every site and tab.',
        'New (preview): <b>Plugin traces</b> (model-driven apps) – why a save failed: the plug-in trace log by execution, every step in order with its time, the error on top in plain words, the trace and the system jobs under it; filtered by time, table, plug-in, solution, errors or text; By plugin; Copy for a ticket.',
        'New switches for the maker portal: <b>Copy code button</b> – the whole code of a web resource you edit in one click; <b>Copy choices button</b> – a choice’s options (number, label, value) as a table that pastes into Excel.',
        '<b>Export run</b>: Files also lists a file named only by its address – one a document generator saved to SharePoint, a link written to a record; an action that touched a row in several iterations of a loop is one line with them, and <b>One iteration</b> shows what one iteration touched.',
        '<b>Copy work item</b>: a test case comes with its Steps – actions and expected results, shared steps and parameter values.',
        '<b>Edit journey</b>: JSON that does not parse says where and why, a click goes there; JSON pasted from a mail or a chat is cleaned, a whole journey pasted as one line is formatted.',
        '<b>Clear cache</b>: when a form’s unsaved changes stop clearing at once, the window names the changed columns.',
        'Fixes: <b>God mode</b> comes on after a slow reload; <b>Clear cache</b> switches it off and says so – switch it on again once the form is there; <b>Export run</b> leaves a file’s content out of the copies under any name a connector gives it; <b>Compare</b> and <b>Copy view columns</b> read another environment in a tab of their own, after asking, and close it as soon as they are done.'
      ]
    },
    {
      v: '2.42',
      items: [
        'New: <b>Films</b> – a short film of each release on DynaBoost’s YouTube channel: under its entry here, from the YouTube button at the top of this page, and as the first card of the tour after an update.',
        'New: <b>Record history</b> (model-driven apps) – every audited change of a record in one tab: who, when, each field’s old and new value; filtered by field, person or text; Copy or CSV.',
        'New: <b>Last change</b> – a switch: under every field label, its last change, the old value → the new; point at it for who and when, click it for the field’s history.',
        'New: <b>Clear cache</b> (every site – Dynamics 365, Power Apps, Power Automate, Azure DevOps) – what the site keeps in the browser cleared and the page reloaded, for a form, menu or list that still shows its old version; never cookies. Pick once what is cleared, then it is one click – the <b>pencil</b> on its tile changes your choice.',
        'New switches for the maker portal: <b>Component names</b> – in the form designer a tab, section or subgrid takes its name from its label (sec_report_parameters); <b>Open on Objects</b> – a solution opens on Objects, not Overview; <b>Ctrl+S saves</b> – Ctrl+S presses Save in the panel you have open; <b>Keep panel position</b> – a column or table panel no longer jumps to its top when you come back to the tab.',
        '<b>Form as JSON</b>: <b>Filter</b> – On form, Not on form or All columns, by type, custom or system, required, hidden, read-only, with a value or empty, each with how many; <b>Edit</b> on a field changes its saved value in a window of its own – a lookup lists its records as you type, Status Reason every reason under its status.',
        '<b>Form as JSON</b>: <b>Copy</b> takes what the view shows – the columns the filter leaves as a table, the choices with their options, the JSON; <b>Copy all</b> the whole form; the disk downloads it; <kbd>/</kbd> goes to the filter. The business process shows where it branches and on what; Copy in a script’s code window takes the whole web resource.',
        '<b>Export run</b>: <b>Files</b> – every SharePoint file the run created, changed, copied or read, a click from opening; and what else the run did – emails, approvals, child flows (a click opens their run), HTTP calls, variables, the slowest steps, who or what started it. <b>Copy without personal data</b> for a ticket.',
        '<b>God mode</b> stays on – after a reload, on the next record, in other tabs – until you switch it off.',
        '<b>Multisession apps</b> (Customer Service workspace and the like): the record tools work there too, on the session you are in.',
        '<b>Edit table</b> (was Open table): the Objects tree opens down to the table.',
        'Fixes: <b>Edit flow</b> waits for a save that takes Power Automate more than a minute; <b>Column defaults</b> keeps Allow form fill assistance cleared.'
      ]
    },
    {
      v: '2.41',
      items: [
        'New: <b>App checker report</b> (canvas apps) – every App checker issue of the whole app in one tab: where it is, what App checker says and, for a formula, the formula with each problem underlined as View Problem (Alt+F8) shows it. Copy, JSON or CSV.',
        'New: <b>Open any table</b> (model-driven apps) – any table of the environment, also one the app leaves out, as a view or a new form in the app you are in; found by display, logical or schema name, with five favorites and the last five opened.',
        'New: <b>Copy wiki tree</b> (Azure DevOps) – every page of the wiki, folded ones too, on the clipboard in one click; also the paths, a Markdown text file with every page a link, or the tree in a tab to search.',
        'New: <b>Lowercase schema names</b> – a switch that keeps the schema name of a new table, column or choice in lower case as you type: new_myfield, not new_MyField.',
        '<b>My shortcuts</b> (was My solutions): pin apps too – the app you have open, an app from a solution or a pasted link; six in all. A model-driven app opens in the <b>App designer</b>, in the solution you pick. <b>+ Add</b> shows everything at once when all is pinned; shortcuts are dragged like the panel’s tiles.',
        '<b>Every section of the panel folds</b> by its name and stays folded – a folded one shows how many tiles it holds and how many of its switches are on.',
        '<b>Export run</b>: every iteration of Apply to each and Do until – the failed ones first; Where it failed names the iteration; Copy iteration, Copy failed iterations.',
        '<b>Edit flow</b>: a flow just made in the designer can be edited as soon as it is saved; Save shows that it is working and is done sooner.',
        '<b>Edit form</b> and <b>Edit view</b> open the designer at once. <b>Form as JSON</b>: whole entity works in the Form view too.',
        '<b>Edit screen code</b>: Apply to Studio works for a canvas app on a model-driven form, and after an update without reloading Studio; when Studio refuses the code, its own error is shown and the controls deleted for it come back.',
        'Fixes: Expand all steps opens everything even while the mouse moves, and closes all it opened; the canvas tools work in Studio opened from a model-driven form; the portals’ own blocked requests no longer show up as DynaBoost’s errors.',
        '<b>Edit flow</b>: Save of a published flow goes at once – an unpublished draft is looked for only when the flow has one or Power Automate asks for it.',
        'After an update, a short tour in the panel shows the new tools – where each works – and leads to What’s new.'
      ]
    },
    {
      v: '2.40',
      items: [
        'New: <b>Compare</b> – this form and its table, or this record, against another environment, or two records here. Fields, columns and logic – only what differs.',
        'New: <b>Open table</b> and <b>Edit view</b> – from a record or a list (a subgrid’s too) straight into the maker portal, in your solution that holds it; a list asks which only when several of yours hold it, or none. <b>Edit form</b> works the same way.',
        '<b>Export run</b>: <b>Records</b> beside the steps – every Dataverse row the run read, created or changed, with its table and name, one click from opening. A failed run starts with <b>Where it failed</b> – the step the failure started in and the service’s own error message, even when Power Automate keeps it behind a link.',
        '<b>Form as JSON</b>: the form at a glance – header, tabs, sections and footer, each field with only what sets it apart – and the record’s <b>business process</b> as a bar, a stage’s fields opening in place. Faster, showing each step while it reads; a large form no longer holds the tab.',
        '<b>Versions</b> in every editor (Edit flow, Edit journey, Open workflow, Edit screen code) – the original and your last 5 saves, one click back; closing with unsaved changes asks first. Edit flow and Edit journey also keep a backup from before each save in the browser, 14 days.',
        '<b>Edit flow</b>: a solution flow’s unpublished draft is found and published before your save – asked first, no designer needed. When it cannot be published from here, one question takes you to the designer, your code kept.',
        'New: <b>Presenting</b> – Blur data, Laser pointer and Spotlight switched in one window, with your own keys.',
        'New: <b>Time saved</b> – the gold counter in the panel’s header adds up how much time the tools have saved you.',
        'New: <b>Arrange the panel</b> – the pencil in the footer: drag tiles and sections into your own order, kept per site.',
        'New: <b>Report a bug</b> and <b>Suggest an idea</b> – a short form from the help or any tab DynaBoost opens, no account needed; a tool that stopped with an error offers it at once.',
        'Copy work item: with images, both buttons copy the text – Copy with images also saves them. My solutions: a removed solution comes back with Undo.',
        'Fixes: Export table reads the whole list from the top; Export run never exports another flow’s run; Copy record fills only a new record in the same environment; the maker portal’s own errors no longer show up as DynaBoost’s; a tool that fails says why.'
      ]
    },
    {
      v: '2.39',
      text:
        'Light / dark: a mode you pick with the button stays, on every page, until the browser’s own mode changes. ' +
        'Edit flow opens from an incognito window too – in a regular window, as Chrome keeps extension pages out of incognito.'
    },
    {
      v: '2.38',
      text:
        'Open advanced options: also in the New / Edit table panel. New: Column defaults – a new column starts without form fill assistance. ' +
        'Copy work item: images stay numbered placeholders, never in the text; with images you choose – the text without them, or Download images (all of them, one ZIP). ' +
        'Markdown fields and comments stay Markdown; names written in the text are replaced too. Tabs left open keep working after DynaBoost updates.'
    },
    { v: '2.37', text: 'First release on the Chrome Web Store.' }
  ];
  const NEWS_SHOWN = 5;

  // Right of the title: rate it (in the store it came from - DynaBoost.store,
  // src/code-view.js), its code, its author.
  const ABOUT = {
    rate: (DynaBoost.store && DynaBoost.store.url) || 'https://chromewebstore.google.com/detail/odonlnpmplbipgojjodfpedjbbahfkmk',
    repo: 'https://github.com/igorfashchenko/dynaboost-extension',
    linkedin: 'https://www.linkedin.com/in/igor-fashchenko/',
    youtube: 'https://www.youtube.com/@DynaBoostMS'
  };
  // A film of a release on the YouTube channel: under its What's new entry, a
  // card with its picture (src/films/<v>.jpg - in the extension, so the help
  // asks YouTube for nothing until the click). Its own list, not in NEWS: an
  // entry says what changed, the film shows it.
  const FILMS = {
    '2.45': { id: 'LWhic0ts6rM', len: '3:48', title: 'What’s new in 2.45' },
    '2.43': { id: 'UfgqoU8N6EA', len: '2:35', title: 'What’s new in 2.43' },
    '2.44': { id: 'bYEYJRX7i_0', len: '4:09', title: 'What’s new in 2.44' },
    '2.42': { id: 'YfL8spDGdVI', len: '1:32', title: 'What’s new in 2.42' },
    '2.41': { id: 'KtrwCy1Ftyg', len: '0:58', title: 'What’s new in 2.41' },
    '2.40': { id: 'r074PFTNObU', len: '1:05', title: 'What’s new in 2.40' },
    '2.39': { id: 'Zxdpe7YZDsI', len: '4:41', title: 'DynaBoost in five minutes – every tool as of 2.39' }
  };
  const filmCard = (v) => {
    const f = FILMS[v];
    if (!f) return '';
    return (
      '<a class="film" href="https://youtu.be/' + f.id + '" target="_blank" rel="noopener noreferrer" title="Watch on YouTube">' +
      '<span class="film-th"><img src="' + chrome.runtime.getURL('src/films/' + v + '.jpg') + '" alt="">' + PLAY + '</span>' +
      '<span class="film-tx"><b>' + f.title + '</b><span>Film · ' + f.len + ' · YouTube</span></span></a>'
    );
  };
  // The page the help was opened from, for Report a bug (core.js, pageKind).
  const fromPage = params.get('page') || '';
  const STAR =
    '<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
    '<path d="m12 3.8 2.5 5.1 5.6.8-4 3.9.9 5.6-5-2.6-5 2.6.9-5.6-4-3.9 5.6-.8z" fill="currentColor" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/></svg>';
  const GITHUB =
    '<svg viewBox="0 0 16 16" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path fill="currentColor" d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0 0 16 8c0-4.42-3.58-8-8-8z"/></svg>';
  // The play mark - one drawing for the YouTube button and the films' pictures
  // (the panel's tour card keeps YouTube's red play, drawn in CSS): a rounded box, a triangle.
  const PLAY = '<svg class="play" viewBox="0 0 24 24" aria-hidden="true"><rect class="pl-bg" x="2.5" y="5.5" width="19" height="13" rx="4.2"/><path class="pl-tri" d="M10.3 9.1v5.8l5-2.9z"/></svg>';
  const LINKEDIN =
    '<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
    '<rect width="24" height="24" rx="4.5" fill="#0A66C2"/>' +
    '<path fill="#fff" d="M7.1 9.4h2.6v8.3H7.1zm1.3-4.1a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3zm2.9 4.1h2.5v1.1h.04c.35-.66 1.2-1.36 2.47-1.36 2.64 0 3.13 1.74 3.13 4v4.55h-2.6v-4.03c0-.96-.02-2.2-1.34-2.2-1.34 0-1.55 1.05-1.55 2.13v4.1h-2.6z"/></svg>';

  // The tiles' names, as the panel shows them.
  const NAMES = {
    'table-export': 'Export table', 'open-all': 'Open on All', 'open-objects': 'Open on Objects', 'auto-advanced': 'Open advanced options', 'column-defaults': 'Column defaults', 'lower-schema': 'Lowercase schema names', 'copy-code': 'Copy code button', 'copy-choices': 'Copy choices button', 'ctrl-save': 'Ctrl+S saves', 'panel-scroll': 'Keep panel position', 'component-names': 'Component names', 'classic-open': 'Open in classic', 'xslt-fix': 'Classic pages work again',
    'canvas-code': 'Edit screen code', 'canvas-check': 'App checker report', 'canvas-tree': 'Expand tree', 'flow-edit': 'Edit flow', 'flow-run-export': 'Export run',
    'expand-all': 'Expand all steps', 'form-dump': 'Form as JSON', 'form-editor': 'Edit form', 'table-open': 'Edit table', 'view-editor': 'Edit view', 'view-columns': 'Copy view columns', 'copy-data': 'Copy data', 'logical-names': 'Logical names',
    'record-history': 'Record history', 'last-change': 'Last change',
    'god-mode': 'God mode', 'copy-record': 'Copy record', impersonate: 'Impersonate', 'plugin-traces': 'Plugin traces', 'advanced-find': 'Advanced Find', 'any-table': 'Open any table',
    'system-jobs': 'System jobs', 'clear-cache': 'Clear cache', workflow: 'Open workflow', journey: 'Edit journey', 'ado-workitem': 'Copy work item',
    'ado-taskboard-expand': 'Expand items', 'wiki-expand': 'Expand wiki tree', 'wiki-tree': 'Copy wiki tree',
    'blur-data': 'Blur data', 'find-field': 'Find field', compare: 'Compare'
  };

  // kind: action | switch | switch-on (on by default) | page (this page only) | tab (this tab only) | panel
  // | opens-tab (Settings) | set, set-on, set-keys - set in Settings (no tile): off, on by default, keys
  const KIND = {
    action: ['Action', ''],
    switch: ['Switch · remembered', 'sw'],
    'switch-on': ['Switch · on by default', 'sw'],
    page: ['Switch · this page only', 'one'],
    tab: ['Switch · this tab only', 'one'],
    panel: ['In the panel', ''],
    'opens-tab': ['Opens a tab', ''],
    set: ['In Settings · off by default', 'sw'],
    'set-on': ['In Settings · on by default', 'sw'],
    'set-keys': ['In Settings · keys', 'sw']
  };

  const SECTIONS = [
    {
      id: 'start',
      name: 'Getting started',
      facts: [
        'The toolbar icon opens and closes the panel – and so do <kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>D</kbd>, keys you can change in Settings; <kbd>Esc</kbd> closes it too.',
        'Only the tiles for the current page are listed; <b>Show all</b> in the footer shows the rest.',
        'The <b>gear</b> in the panel’s header opens <b>Settings</b> in a tab: light or dark, your keys, Find field, the pointers for presenting, and the switches you set once and leave – Open on All, Ctrl+S saves and the like. A change applies at once, on every page and tab.',
        'A section’s name folds it, as the chevron of My shortcuts does, and it stays folded until you open it. Folded, it shows how many tiles it holds – and how many of its switches are on.',
        'The <b>✎</b> in the footer arranges the panel: drag tiles within their section, and sections by their name (or the arrow keys). My shortcuts stays on top. Each site – Dynamics 365, Power Apps, Power Automate, Azure DevOps – keeps its own order; moved to the top or the bottom, a section or tile stays there on every page of the site. <b>Reset order</b> puts the site back as it came.',
        'Beside the <b>✎</b>: the tools as <b>tiles</b> or as a <b>compact list</b> – two to a line, every row the same size, so a long page of tools fits without scrolling. One choice for every site and tab.',
        '<b>Action</b> tiles run once. <b>Switches</b> remember their state – except “this page only” and “this tab only”.',
        'The id under the header (record, table, flow, run, solution, work item, a SharePoint list or library…) copies on click.',
        '<kbd>Ctrl</kbd>+<kbd>S</kbd> in every DynaBoost tab, window or panel that saves or applies presses its button – Edit flow, Edit journey, Open workflow, Edit screen code (Apply to Studio), Copy data (Copy, then its question), Copy view columns (Apply), a column’s value from Form as JSON, Pins – never the browser’s “Save as”. A greyed button stays greyed.',
        'Light or dark: <b>Appearance</b> in Settings – Light, Dark, or Auto – as your browser, and dark on a dark site. Tabs DynaBoost opens follow the panel.',
        '<b>(i)</b> opens this page at the current page’s tools; <kbd>/</kbd> jumps to the search. After an update it has a gold dot: it opens What’s new.',
        '<b>Report a bug</b> and <b>Suggest an idea</b> – at the top of this page and of every DynaBoost tab – open a short form, no account needed. It comes filled with the version, the browser, the panel section and the kind of page; never an address, a name or an id. A tab that stopped with an error offers <b>Report this bug</b>.',
        'Sites: make.powerapps.com, make.powerautomate.com, *.dynamics.com, dev.azure.com, {org}.visualstudio.com – and {tenant}.sharepoint.com, where the panel shows the id of the list or library you are in.',
        'Power Automate tiles also work on a flow opened from a solution in make.powerapps.com, where it is shown in a frame.',
        'Tabs open before an install or update get DynaBoost on the first click of the icon – no reload.'
      ]
    },
    {
      id: 'panel',
      name: 'In the panel',
      tools: [
        {
          id: 'solution-pins',
          name: 'My shortcuts',
          kind: 'panel',
          icon: PIN_ICON,
          where: 'the top of the panel, on every site',
          what: 'One-click shortcuts to solutions and apps, each in its own environment – solutions marked gold, apps blue.',
          facts: [
            '!Up to <b>6</b> shortcuts in all – 3, then 3 more.',
            'In a solution <b>[+]</b> pins it; when the solution holds apps, a small list offers what of it is not pinned yet – the solution and its apps; one left, or an app ticked in the solution’s list, is pinned at once.',
            'In an open model-driven app <b>[+]</b> pins the app. Anywhere else [+] takes a pasted link – to a solution, a model-driven app or a canvas app.',
            'An app opens to use it: a model-driven app in Dynamics 365, a canvas app in the player.',
            'A model-driven app has a third tool beside ✎ and ✕: <b>Open in App designer</b> – it lists the solutions the app is in (yours first, then the Default Solution, then the managed ones) and opens the designer in the one you pick. It reads them in a tab of the app’s environment – the one you are in, or one opened in the background for a moment and closed again.',
            '!One shortcut per solution or app, matched by its address – a rename does not hide a duplicate.',
            '<kbd>Ctrl</kbd>+click or middle click: new tab. Drag to reorder; hover for ✎ and ✕. Renaming an environment renames all its shortcuts.',
            'From Azure DevOps a shortcut opens in a new tab.',
            'Synced with your Chrome profile.'
          ]
        },
        {
          id: 'settings',
          name: 'Settings',
          kind: 'opens-tab',
          icon: SETTINGS_ICON,
          where: 'the gear in the panel’s header, on every site – or <b>Options</b> in the menu of DynaBoost’s toolbar icon',
          what: 'Everything you set once, in one tab: light or dark, your keys, Find field, the pointers for presenting, and the switches that change how a site behaves for good.',
          facts: [
            '<b>General</b>: the keys that open DynaBoost, Appearance (Light, Dark or Auto), Keep panel position. <b>Forms</b>: Find field, Ctrl+S saves. <b>Power Apps</b>: the switches for the maker portal’s pages and designers. <b>Presenting</b>: the Laser pointer and the Spotlight.',
            'Each setting says in a line what it does; <b>Learn more</b> opens this help at it. A change applies at once – on every page and tab, no Save, no reload.',
            'One Settings tab: the gear brings an open one to the front. Here, <b>Open in Settings</b> on a tool goes straight to its setting.',
            'A switch set here still acts only where its tool works – Open on All on the Tables and Apps pages, and so on.',
            'Kept in this browser, for every site and tab.'
          ]
        },
        {
          id: 'panel-keys',
          name: 'Open DynaBoost',
          kind: 'set-keys',
          icon: KEYS_ICON,
          where: 'every page DynaBoost works on',
          what: 'Keys that open and close the panel, as the toolbar icon does: <kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>D</kbd> out of the box. <kbd>Esc</kbd> closes it too.',
          facts: [
            'They work while you type in a field of the page too – keys that type there (<kbd>Shift</kbd> + <kbd>D</kbd>) are left to the field.',
            'Other keys: <b>Edit</b> in Settings, then press two or three keys with <kbd>Ctrl</kbd>, <kbd>Alt</kbd> or <kbd>Shift</kbd> – <kbd>Shift</kbd> + <kbd>D</kbd> will do (in a field it still types a D). A browser key a page may take (<kbd>Ctrl</kbd> + <kbd>F</kbd>, <kbd>Alt</kbd> + <kbd>D</kbd>) becomes DynaBoost’s on its pages, and Settings says so; keys the browser never gives a page, keys for typing (copy, paste, undo) and another DynaBoost tool’s are refused – it says why.',
            '<b>×</b> clears them: then only the toolbar icon opens the panel.',
            '!Not while the cursor is inside a frame of the page – a web resource, Power Apps Studio, a report: click outside it first, or use the toolbar icon.'
          ]
        },
        {
          id: 'clear-cache',
          kind: 'action',
          where: 'every site DynaBoost works on – Dynamics 365, Power Apps, Power Automate, Azure DevOps',
          what: 'What the site you are on keeps in your browser – saved forms and data, page settings, downloaded files – cleared, and the page reloaded. For a form, menu or list that still shows the old version after a change, where Ctrl+F5 does not help.',
          facts: [
            'The first time a window shows each kind with what it holds now, and you pick. With <b>Next time clear at once</b> the tile then clears the same at a click – one choice for every site, kept as soon as you tick it, also when you close the window.',
            'The <b>pencil</b> in the tile’s corner – it shows when you point at the tile – opens the window again: tick other kinds, or untick <b>Next time clear at once</b> to see the window at every click.',
            'Only the site you are on, and never cookies. Other environments, other sites and DynaBoost’s own settings are not touched.',
            '!make.powerapps.com and Power Automate keep their sign-in in Page settings and This tab’s memory: clearing those may sign you in again – usually by itself. Dynamics 365 and Azure DevOps keep you signed in.',
            'With <b>God mode</b> on, clearing switches it off and says so – the page then loads its scripts late, and they would lock again what God mode opened. Switch it on again once the form is there.',
            '!A Dynamics 365 form with unsaved changes is never cleared at once: the window opens, says so and names the changed columns – a form script that sets a value on load makes them too; Cancel has the focus, so Enter loses nothing. Saved, the next click clears at once again.'
          ]
        },
        {
          id: 'time-saved',
          name: 'Time saved',
          kind: 'panel',
          icon: SAVED_ICON,
          where: 'the panel’s header, and the top of this page',
          what: 'The time DynaBoost’s tools have saved you, in a slim gold-framed capsule: the number, then its unit.',
          facts: [
            'Units: <b>S</b> seconds, <b>M</b> minutes, <b>H</b> hours, <b>D</b> days, <b>MO</b> months (30 days), <b>Y</b> years. Below 10 with one decimal, in your browser’s style – <b>1.5 MO</b> is 45 days.',
            'Hover it for the exact time, the uses since it started counting and the tools that saved the most.',
            'Each tool adds a set time per use, once it has done its work – a tab opened, a copy made, a flow saved. Blur data, the Laser pointer, the Spotlight and God mode add nothing.',
            'Kept in this browser – reloads and updates keep it; removing DynaBoost clears it.'
          ]
        }
      ]
    },
    {
      id: 'power-apps',
      name: 'Power Apps',
      sub: 'make.powerapps.com',
      tools: [
        {
          id: 'table-export',
          kind: 'action',
          where: 'any list in the maker portal – tables, columns, choices, solutions',
          what: 'The whole list – copy it as Markdown or CSV, or download it as CSV or Excel.',
          facts: ['Scrolls the list itself, so rows off screen are included.', '<b>Download Excel</b>: an .xlsx – the header row bold and frozen, with a filter; plain numbers as numbers, the rest as the list shows it.', 'A table’s rows on its page: each column with its <b>schema name</b> – beside its name, in Excel a second header row; the values as a person reads them, without the cell’s icons and Read only marks.', '!Takes the biggest grid on the page, with the columns it shows.']
        },
        {
          id: 'view-columns',
          kind: 'action',
          where: 'a table – its views, columns or forms – or a view’s designer',
          what: 'A table’s views made alike in one go: one view’s columns – which, in which order, how wide – on the others, each keeping its own filter: Active Projects’ columns on Inactive Projects, still the inactive ones. Its filter too, if you wish.',
          facts: [
            'Every system view of the table in one tab – public, Quick Find, Lookup, Associated, Advanced Find – each with its <b>filter in words</b> (“Status is Active and Owner is me”, the columns a Quick Find searches) and what the copy would change: <b>+</b> added, <b>−</b> taken away, order, widths, filter.',
            '<b>From</b>: the view in the designer at first, else the default public one – any other in one click. <b>Same columns</b> gives the views exactly these; <b>Add missing</b> only adds what a view lacks, at its end. <b>Copy widths</b>, <b>Copy sort order</b> as you wish.',
            '<b>Copy filters</b>: the source’s filter on each view, shown under <b>Filter after</b> – each keeps its own Status (Inactive stays inactive; one with none takes the source’s, marked <b>Status from the source</b>) and the columns its Quick Find searches.',
            'Tick the views and <b>Apply</b>: saved, not published – as the designer’s Save. <b>Publish</b> publishes the table (with whatever else in it waits to be published); <b>Designer ↗</b> on a view opens it to check it and publish it there. <b>Undo</b> puts back what Apply changed.',
            '<b>Versions</b>: the views as opened, after each of the last 5 Applies, and the backups kept in this browser before every save (the 5 newest, 14 days) – a click ticks the views it would put back; Apply writes them.',
            '<b>Rename</b> a view, or <b>Duplicate</b> a public one – a new public view with the same columns, filter and sort, named “… (1)” at first – from the same tab: saved, not published.',
            'In a solution of yours, the changed and new views are added to it (<b>Add to</b> …), unless the whole table is in it already.',
            'A related table’s column (Primary Contact › Email) comes with its link – one that never takes rows away. <b>All views</b>: every column against every view; <b>Copy from</b> on a view makes it the source.',
            '!Writes with your own rights – a customizer’s. A managed view that may not be changed, and a kind of view the designer does not offer, is shown and left alone. Read and written in a tab of the environment, with your sign-in: one opened in the background after asking (unless you chose Don’t ask again) and closed as soon as it is done.'
          ]
        },
        {
          id: 'copy-data',
          kind: 'action',
          where: 'make.powerapps.com: any page of an environment – on a table, that table. A model-driven app: a list or a row’s form',
          what: 'Rows of a table copied to another environment, each with the same id: the product types your products point at, a list of settings, a few templates – tens or hundreds of rows, compared first.',
          facts: [
            'Pick the environment the rows go <b>to</b> and the <b>table</b> (on a table’s page it is that one) – among all tables, or the tables of one of your solutions; opened inside a solution, that one is picked at first. <b>Rows of</b>: one of its public views, or all rows – the first 500.',
            'From a model-driven app the environment and the table are the ones you are in: on a list, the rows of its view; on a row’s form, <b>This row</b> – ticked, with what it points at.',
            'Every row is compared with the row of the same id there: <b>New</b>, <b>Different</b> – with the columns that differ; a click on the name shows old → new – or <b>Same</b>.',
            'Tick rows and <b>Copy</b> – it asks once, naming the environment. A new row is made with its id; a different one gets only the columns that differ. Nothing is deleted.',
            '<b>Related rows</b>, under each ticked row: what it points at, each where it stands – <b>in</b> the other environment already, or <b>not in</b> it. Tick one to copy it too, with the same id – what it points at comes up under it in turn – or <b>Copy all of them too</b>; unticked, the lookup stays empty.',
            'A row that is there under <b>another id</b> – made there by hand or by the system, with the same key (its unique name) – is not made again: a lookup is set to the row that is there.',
            '<b>Columns</b> in the bar: every column of the table, ticked or not, and how – <b>Always</b> (compared, copied to new rows and to rows that are there) or <b>New rows only</b> (a row that is there keeps its value). Not ticked: not compared, not copied. Search by label or schema name, Tick all / Untick all, Shift for a range, and the columns that differ in the rows there counted. Used at once and kept for the table – an owner that should differ between environments is left out here.',
            '<b>Owner</b>: the same user there (found by Entra ID or user name), the same user for new rows only, or <b>me</b> – the Owner column of Columns, also from the bar. Where that user may not read the table there, or is not there, the row is yours – and says so. The list shows each row’s status, owner and when it was last modified; each filters it, and the name filter takes the rows that contain the words or the ones that do not.',
            'Also the rows <b>named inside a text</b>: a journey names its messages and segments in its definition, not in lookups. A row says how many ids its texts hold; ticked, they are looked up at once in the tables such ids are known to lead to – a journey’s emails, text messages, segments – and the ones the text speaks of. The first time a table’s texts are looked into, the publisher’s other tables are searched too, by itself – it takes a while, the list stays usable, <b>Stop searching</b> ends it; the tables found are remembered, so later the quick look is enough. What is left then – a journey’s steps have ids too – is counted as not recognised, with <b>Search every table</b> for it.',
            'A click on a row’s name shows what a copy changes, column by column, and its related rows with the users and teams among them.',
            '<b>Copy status</b>: on, a row gets its status too. Off – as it starts for Customer Insights – Journeys tables – a new row begins in its first status, a draft to be published there.',
            'A lookup is kept when its row is there with the same id. Users, teams, business units and currencies are found by their own key – a user by Entra ID or user name, a team or business unit by name, a currency by its code.',
            '<b>Undo</b> takes the last copy back: the rows it made are deleted, the ones it changed put back.',
            '!Not copied: file and image columns, activity parties (To, From), calculated and rollup columns, who created or modified a row and when. A column the other environment lacks is left out and named.',
            '!Writes with your own rights; the other environment’s plug-ins and flows run as for any save. Each environment is read and written in a tab of it, with your sign-in: the one you are in, or one opened in the background and closed as soon as it is done. Nothing of the rows is kept in the browser – only the names of the tables a table’s texts were found to name.'
          ]
        },
        {
          id: 'open-all',
          kind: 'set-on',
          where: 'the Tables and Apps pages',
          what: 'Tables opens on <b>All</b> instead of “Recommended”, Apps on <b>All</b> instead of “My apps”.',
          facts: [
            'Every environment, every visit. A tab you pick yourself stays until you leave the page.',
            'Clicks only the “All” next to its known neighbours – any other “All” (a type filter) is left alone.',
            '!UI languages: EN, PL, DE, FR, ES, IT, NL – in others it does nothing.'
          ]
        },
        {
          id: 'open-objects',
          kind: 'set',
          where: 'a solution',
          what: 'A solution opens on <b>Objects</b> instead of its Overview.',
          facts: [
            'Once as you come into a solution: Overview picked afterwards stays, until you leave the solution and come into one again. A link straight to Objects or History is left as it is.',
            'Clicks only the “Objects” in the solution’s own pane, next to Overview and History.',
            '!UI languages: EN, PL, DE, FR, ES, IT, NL – in others it does nothing.'
          ]
        },
        {
          id: 'auto-advanced',
          kind: 'set-on',
          where: 'the New / Edit table and New / Edit column panels',
          what: 'Opens “Advanced options” in these panels, so what is behind it – the schema name among it – is in view straight away.',
          facts: ['Close it yourself and it stays closed.', '!UI languages: EN, PL, DE, FR, ES, IT, NL.']
        },
        {
          id: 'column-defaults',
          kind: 'set-on',
          where: 'the New column panel',
          what: 'A new column starts the way your project wants it: <b>Allow form fill assistance</b> cleared.',
          facts: ['Never in Edit column - a saved column stays as it is.', 'A checkbox you click yourself stays as you set it.', 'At Save the panel is made to take the box as it shows it – a cleared box is saved cleared, even if the panel took its default back meanwhile.', '!The checkbox is found by its English label.']
        },
        {
          id: 'copy-code',
          kind: 'set',
          where: 'the Edit web resource panel',
          what: 'While on, a button the maker portal lacks: <b>Copy code</b> just over the Code box of a web resource – the whole code on the clipboard in one click.',
          facts: [
            'It looks and answers the pointer as the panel’s own Save does – the same size and colours, greyed with Save while the panel saves – and stays with its field whatever the zoom or the width of the panel.',
            '!UI languages: EN, PL, DE, FR, ES, IT, NL.'
          ]
        },
        {
          id: 'copy-choices',
          kind: 'set',
          where: 'the panel of a choice or a choice column',
          what: 'While on, a button the maker portal lacks: <b>Copy choices</b> on the line of the word Choices, at its right end before Sort – the options as a table on the clipboard.',
          facts: [
            'The table is number, label, value (as it is: 122280000) – it pastes into Excel as three columns, and into a mail or a chat as a table.',
            'It looks and answers the pointer as the panel’s own Save does – greyed with it while the panel saves – and stays on its line whatever the zoom or the width of the panel.',
            '!UI languages: EN, PL, DE, FR, ES, IT, NL.'
          ]
        },
        {
          id: 'lower-schema',
          kind: 'set',
          where: 'the New table, New column and New choice panels',
          what: 'While on, the <b>Schema name</b> (in New choice: <b>Name</b>) stays in lower case as you type the display name: <code>new_myfield</code>, not <code>new_MyField</code>.',
          facts: [
            'A schema name you type in yourself is lowered too.',
            'Never on an existing table, column or choice – its name can no longer be changed.',
            '!UI languages: EN, PL, DE, FR, ES, IT, NL.'
          ]
        },
        {
          id: 'ctrl-save',
          kind: 'set',
          where: 'make.powerapps.com, and the classic dashboard and form designers',
          what: '<b>Ctrl+S</b> presses <b>Save</b> in the panel you have open – Edit column, New table, a choice – instead of the browser’s “Save as”.',
          facts: [
            'While on, Ctrl+S never opens the browser’s “Save as” in the maker portal. Several panels open: the one on top is saved. No panel with a Save: nothing happens.',
            'A Save still greyed (nothing changed yet) is not pressed – quietly, no message.',
            'In the <b>classic dashboard and form designers</b> (Dynamics 365): Ctrl+S from anywhere in the designer – a component’s properties too – presses Save in its ribbon. The field you are in is left first, so its new value is taken before the save: a Save that came too early saved the old value, or nothing.',
            'A classic designer opened from make.powerapps.com (Switch to classic) saved once and then no more – with the mouse too: after a save it asked the maker’s tab, another site, for a callback, the browser refused and its save stopped. DynaBoost answers that callback on this site instead, and every Save goes through – whether Ctrl+S saves is on or not. A new dashboard is opened in the designer on what its first Save made, so the next Save changes it rather than making another.',
            '!UI languages: EN, PL, DE, FR, ES, IT, NL.'
          ]
        },
        {
          id: 'panel-scroll',
          kind: 'set-on',
          where: 'make.powerapps.com',
          what: 'A panel – New or Edit column, table, choice – stays where you were when you come back to the tab from another tab, window or app, instead of jumping to its top.',
          facts: [
            'As you leave, how far the panel was scrolled and the field you were in are noted; as you come back, a jump is put back for two seconds and the cursor returns to your field.',
            'Clicking, scrolling or typing yourself ends it at once – a click in another field keeps the cursor there.'
          ]
        },
        {
          id: 'component-names',
          kind: 'set',
          where: 'the form designer',
          what: 'While on, the <b>Name</b> of a new tab, section, subgrid or other component follows its <b>Label</b> each time you type or paste it – new components and ones made before: three letters for what it is, then the label in lower case with <code>_</code> for spaces – <code>sec_report_parameters</code>, <code>tab_general</code>.',
          facts: [
            'Tab <code>tab</code>, section <code>sec</code>, subgrid <code>sub</code>, quick view <code>qvw</code>, web resource <code>wrs</code>, iframe <code>ifr</code>, timeline <code>tml</code>, spacer <code>spc</code>, canvas app <code>cvs</code>; a read-only or editable grid is a subgrid; any other component with a Name of its own gets three letters from the line under its pane’s title (Knowledge search: <code>kse</code>). A field keeps its column’s name.',
            'Typing in the Name field stops it for that component until the designer is opened again or the Name is emptied. Works in the designer’s frames too.',
            '!A component made before gets a new name too – a script that uses its old name (<code>tabs.get(…)</code>, <code>sections.get(…)</code>) must follow.'
          ]
        },
        {
          id: 'classic-open',
          kind: 'action',
          where: 'inside a solution',
          what: 'The classic solution explorer on that solution.',
          facts: [
            'The org address (e.g. yourorg.crm4.dynamics.com) comes from the portal, or is asked once per environment – synced.',
            '!Opens the solution root – the classic explorer cannot open on a single table.'
          ]
        },
        {
          id: 'xslt-fix',
          kind: 'set-on',
          where: 'the classic pages of Dynamics 365 – the dashboard and form editors, the legacy Advanced Find, classic workflows’ conditions, Bulk Record Deletion, the report viewer',
          what: 'Chrome and Edge took <b>XSLT</b> out of the browser (off from Chrome 158 and Edge 159), and the classic pages that still need it open <b>empty</b>. While this is on, those pages get it back from DynaBoost and work as before.',
          facts: [
            'Without it: a classic editor that stays blank, and in the console “ActiveXObject is not defined”. Microsoft does not change these pages – they are being retired – and the dashboard editor has nothing in its place yet.',
            'No administrator rights and no browser policy needed; and it goes on working when the browsers’ own way back (the XSLTEnabled policy) ends, planned for version 176.',
            'The engine is the one the browser itself used (libxslt), packed inside DynaBoost: nothing is downloaded and nothing leaves the page.',
            'Only where it is needed: a browser that still has XSLT is left exactly as it is, and the apps you work in all day are not touched at all.',
            '!A page already open keeps what it had – reload it after switching this on or off.',
            '!Made for the classic dashboard and form editors first. A classic page that still opens empty with this on: tell us which one (Report a bug, at the top of this page).'
          ]
        },
        {
          id: 'workflow',
          kind: 'action',
          where: 'a classic workflow – its classic editor or the solution explorer',
          what: 'The logic as readable steps, with field and choice labels – and the XAML in an editor.',
          facts: [
            'Pasted XAML is previewed as steps before saving.',
            '!Saves only a draft, unmanaged definition – deactivate first.',
            'Before the first save the original is downloaded; a save is refused when the workflow changed meanwhile; the class name is set right.',
            '<b>Versions</b>: the original + the last 5 saves of this tab, a click loads one; closing the tab with an unsaved edit asks first.',
            '<kbd>Ctrl</kbd>+<kbd>S</kbd> saves; refresh the classic designer to see it.'
          ]
        }
      ]
    },
    {
      id: 'studio',
      name: 'Power Apps Studio',
      sub: 'canvas apps and custom pages',
      tools: [
        {
          id: 'canvas-code',
          kind: 'action',
          where: 'Studio, with <b>View code</b> open on a screen or a control',
          what: 'View code’s read-only YAML in an editor – and back into Studio in one click.',
          facts: [
            'Reads the open View code; without it, the clipboard.',
            'The editor stays with what you loaded – the line under its title says which control or screen, and where it is in Studio.',
            '<b>Apply to Studio</b> sends only what you changed: a changed control is replaced in its place (with what is inside it), new ones are added to their container next to the control before them in the code, removed ones are deleted – nothing else is touched, so the next edit works the same. A list of the changes comes first.',
            'Code pasted in from elsewhere (new controls): Apply asks where it goes – the screen or container chosen in Studio’s tree first.',
            'Only the branches of the tree on the way are opened, and closed again.',
            '!A screen’s own name and properties (<code>Screens:</code> code) cannot travel through a paste – set them in Studio.',
            '!Pre-checks only tabs, indentation, duplicate names and a colon in a formula – Studio reports the rest.',
            'After Apply: reports controls Studio did not create (a control type or version the app lacks), restores the tree view, selects the new control.',
            '<b>Versions</b>: the code as loaded + the last 5 applied, for each screen or set of controls loaded in the tab; a click loads one.',
            '<kbd>Ctrl</kbd>+<kbd>S</kbd> applies to Studio, as the button does (and pastes new code where you chose).',
            '<kbd>Ctrl</kbd>+<kbd>Z</kbd> in Studio undoes it; nothing is saved until you Save in Studio.'
          ]
        },
        {
          id: 'canvas-check',
          kind: 'action',
          where: 'Studio',
          what: 'Every issue App checker finds in the whole app – whichever screen is open – in one tab: its rule, where it is and what App checker says.',
          facts: [
            'Formula issues also with the formula and each problem as <b>View Problem</b> (<kbd>Alt</kbd>+<kbd>F8</kbd>) shows it – Studio goes to each one on the way.',
            '<b>Copy</b> as Markdown, <b>Download JSON</b> (all of it) or <b>CSV</b>; the categories to pick from.',
            'Nothing in the app changes; App checker is left on its list.',
            '!It reads App checker as you would, so a change in Studio’s pane can break it: then <b>Copy layout</b> (no names, no texts) and send it with Report a bug.'
          ]
        },
        {
          id: 'canvas-tree',
          kind: 'switch',
          where: 'Studio, Tree view',
          what: 'Opens every branch of the tree.',
          facts: ['Off: closes exactly what it opened.']
        }
      ]
    },
    {
      id: 'power-automate',
      name: 'Power Automate',
      sub: 'make.powerautomate.com, and a flow opened from a solution in make.powerapps.com',
      tools: [
        {
          id: 'flow-edit',
          kind: 'action',
          where: 'a cloud flow – details, designer or a run',
          what: 'Definition and connection references as JSON – edit, format, save back.',
          facts: [
            '<b>Validate</b> / <b>Save</b> run the designer’s own checks: errors block, warnings are asked about (click one to jump to the action).',
            '!Checks unavailable – no save. Flow changed meanwhile (designer, another tab) – save refused.',
            'A solution flow with an unpublished <b>draft</b> (saved in the designer): one never published opens as its draft, marked <b>Draft – not published</b>; a published one is marked <b>Unpublished draft</b>.',
            '<b>Save to flow</b> looks for a draft every time – in the Power Automate page, else in a tab of the flow’s environment in Dynamics 365 (one you have open, or one opened in the background for a moment). Found: it asks, publishes it as Publish in the designer would (on or off as it was), then saves your code.',
            '!A draft DynaBoost cannot reach (not signed in to that environment, or its address not known yet) and Power Automate refuses the save: <b>OK</b> copies your code, keeps it under <b>Versions</b>, closes the editor and brings the flow’s tab forward – click <b>Publish</b> there, then open Edit flow again. <b>Cancel</b> stays.',
            '<b>Versions</b>: the original + the last 5 saves of this tab, a click loads one. Before each save a backup in the browser: this flow’s, from this environment, kept 14 days (5 newest of all flows).',
            '!Versions live in the editor tab; closing it with unsaved edits or more than 3 versions asks first.',
            'Keeps working when the Power Automate tab is reloaded or closed – any open Power Automate tab will do.',
            'A flow you have just made – also in a solution in make.powerapps.com – can be edited once it is saved the first time.',
            '<b>Connections</b>: every connector of the flow – what it runs with (a connection or a connection reference, whose account, working or not) and how many steps use it. <b>Change</b> lists all of that connector the environment has that you can see – connection references and connections, also the ones the designer will not let you pick – searchable by name, account, owner or schema name, filtered by type; a click puts it in the JSON. <b>Add a connector</b> adds a new key for actions you write.',
            '!Power Automate’s rule stays: a connection must be yours, shared with you, or reached through a connection reference – otherwise Save says so.',
            '<kbd>Ctrl</kbd>+<kbd>S</kbd> saves.',
            'Calls go through the page’s own sign-in – Power Automate’s, or Dynamics 365’s for a draft and the connection references; the token never reaches DynaBoost.'
          ]
        },
        {
          id: 'flow-run-export',
          kind: 'action',
          where: 'a flow run',
          what: 'The whole run in one tab: trigger and every action, nested ones too, every iteration of a loop, with status, timing, inputs, outputs, errors – copy or download.',
          facts: [
            'The header says how long the run took and who or what started it – a person (a button, Power Apps), a change to a row, a schedule, a parent flow (with a link to its run), an event in another service – and whether it was a test from the designer or a resubmitted run.',
            '<b>Records</b> beside the steps: every Dataverse row the run read, created, changed or pointed at – its table, its name, the steps that touched it, the columns a create or an update set – one click opens it in Dynamics 365, in the app you last worked in there.',
            'A loop does not repeat itself in Records: an action that touched a row in several iterations is one line with them – <b>×8 · #1–8</b>. <b>One iteration</b> over the list shows only what one iteration touched – step with ‹ › there, or pick the iteration in the run: Records follow it.',
            '<b>Files</b> under them: every SharePoint file the run created, changed, copied, read or deleted – its folder, its size, the steps that touched it; the name opens the file (Word, Excel and PowerPoint in the browser), the line under it its folder. A file only named by its address – a document generator that saves it to SharePoint itself and answers with where, a record’s column that holds the link – is there too: <b>Returned</b> by the step that gave its address, <b>Linked</b> where it was written to a record, <b>Given</b> where a step was given it; a link inside a longer text, a sharing link or a page is not a file. A file in a Dynamics 365 document folder puts its record in Records. OneDrive files from the OneDrive connector are listed without a link – the run does not carry their address; <b>Copy without personal data</b> hides the owner in a OneDrive address.',
            'Under them, each part only when the run has it: <b>Emails</b> it sent – subject, to, cc, attachments; <b>Approvals</b> – the outcome, who answered and what they wrote; <b>Child flows</b> – one click opens the run of the child; <b>HTTP calls</b> – method, address, status code; <b>Variables</b> – the value each ended with (“so far” when its loop is not read to the end); <b>Slowest steps</b> – where the time went. A click on a step goes to it.',
            'A file’s content – base64, under whatever name a connector gives it (a document generator’s too), or the bytes of a .docx or .pdf – is left out of the tab and the copies; its size stands in its place.',
            '<b>Copy without personal data</b>: Copy everything with people’s names, emails, phone numbers and addresses, keys, passwords and signatures replaced – each person and email by one number all through (&lt;person 1&gt;, &lt;email 2&gt;) – to paste into a ticket.',
            '!It replaces what it recognises – text a person typed into the flow can still hold a name; read it before you share it.',
            'A failed run opens with <b>Where it failed</b>: the step the failure started in – not the scopes that failed because of it – with its code, its message and the service’s own words from the response, even when Power Automate keeps them behind a link; a click goes to the step.',
            '<b>Apply to each / Do until</b>: a loop that ran more than once gets a strip of its iterations – the failed ones red and shown first (<b>Failed</b> / <b>All</b>) – and the one you pick under it; <kbd>←</kbd> <kbd>→</kbd> step through. <b>Copy iteration</b>, <b>Copy failed iterations</b>; Copy everything takes every iteration along. A loop that ran once just shows its actions.',
            'Where it failed names the iterations a step failed in – a click opens one.',
            'The iterations are read from Power Automate with the page’s own sign-in; large inputs, outputs and response bodies come from their own links.',
            '!Those links expire after a few hours – an older run may miss them.',
            '!A very large loop: the copies carry the inputs and outputs of the first few hundred, the failed ones first – any other iteration opens on its own. Of a loop of many thousands only the first part is read (100 pages of Power Automate’s answer per action) – the tab says how many of how many.'
          ]
        },
        {
          id: 'expand-all',
          kind: 'switch',
          where: 'a cloud flow – the designer and a run',
          what: 'Opens every Condition, branch, Scope and Apply to each as they appear.',
          facts: ['Leaves card menus, choice lists and DynaBoost’s own panel alone.']
        }
      ]
    },
    {
      id: 'dynamics',
      name: 'Dynamics 365',
      sub: 'model-driven apps on *.dynamics.com',
      tools: [
        {
          id: 'form-dump',
          kind: 'action',
          where: 'any record form',
          what: 'Every tab, section and control of the form – hidden ones too – with the saved values.',
          facts: [
            'Views: Form, Fields, Choices, JSON – and, once the logic is read, Scripts, Business rules, Automations, Commands. <b>Copy</b> takes what the view shows: the columns the filter leaves as a table (label, logical name, type, value, where), the choices with their options, the JSON – which follows On form, Not on form or All columns (the filter does not apply to it); <b>Copy all</b> the whole form as JSON; the disk downloads it as a .json file. <kbd>/</kbd> puts the cursor in the filter. Under the buttons, which columns: <b>On form</b>, <b>Not on form</b> (the table’s other columns) or <b>All columns</b>, each with how many.',
            '<b>Filter</b>: by type (Text, Number, Date, Yes/No, Choice, Lookup), <b>Custom</b> or System, and state (Required, Hidden, Read-only, Has a value, Empty) – each option with how many columns it leaves; what is picked stays in view as gold chips, × takes one off, <b>Clear all</b> every one. Pick several: any of them within a group, all groups together. With the search box too.',
            'A <b>choice</b> column (a choice, choices or Yes/No) shows its choice in one capsule under its value: <b>Global choice</b> – shared by every column that uses it – with the choice’s own label and schema name beside it, or <b>Local choice</b> – the column’s own options. On Form, Fields and Choices, in the window that edits its value, and in the JSON as <code>optionSet</code>; the filter finds a column by them too.',
            '<b>Edit</b> on a field (it shows when you point at the row): its saved value in a window of its own – also a column the form does not show. Text, a number, a date, Yes/No, a choice or several; a lookup lists its records at once – the active ones, A to Z – narrowed as you type (or paste an id or link); <b>Status Reason</b> shows every reason under its status, and one under another status changes the status too. <b>Save</b> writes it to the record and the row shows the new value.',
            '!Edit writes straight to the record, with your own rights; the open form shows it after a refresh. Columns nobody can write – calculated, rollup, Created On – say why.',
            'While it reads, the tab shows each step and what it found – first what the page said: the form and its business process.',
            '<b>Business process</b>: the record’s process flow as a bar at the top – a click on a stage opens its fields in place; the process icon on a field opens its stage; the filter finds them too.',
            'Under the bar, where the process branches and on what – “after 1. Qualify: if Budget is greater than 10000 → 3. Approval; otherwise → 4. Close” – read from the process’s own definition, the next stage in gold – a click opens it; a stage this record does not reach as its values are now is dashed. In the JSON too (<code>branches</code>, <code>definition</code>), with the steps that run a workflow.',
            '<b>The JSON</b> starts with <b>layout</b> – the form at a glance, in its order: header, business process and its stages, tabs and sections, footer, each field with only what sets it apart; the full details follow. A field both on the form and in the process is marked on both sides.',
            'On the bar: <b>Edit in…</b> for the process, and the table’s other process flows.',
            'A process the page has not loaded yet (a large table can take a while): the bar waits with the seconds counting, and the form fills in with it by itself once it is there – no Read again, no reload. After 90 s it offers Read again. On a table with process flows a record whose page named none is checked for 20 s before it says “none on this record”.',
            '<b>Logic</b>: scripts and handlers (<b>View code</b> jumps to the function, <b>Copy</b> there takes the whole code), business rules, plug-in steps, workflows, cloud flows, actions, Custom APIs, and the command bars with their rules in words.',
            '!Handlers attached in code are found only when written plainly.',
            'Icons on a field show what fires on it; click one to open it.',
            '<b>Edit in…</b> opens the editor in a solution you pick.',
            'Command bars: Dynamics builds them on request – a minute or more for a big table. The last ones read are kept in the browser and shown at once next time, while they are read again.',
            '!The Default Solution only after a warning; managed solutions greyed out.'
          ]
        },
        {
          id: 'compare',
          kind: 'action',
          where: 'any record form',
          what: 'This form and its table – or this record – against another environment; or two records here. Only what differs.',
          facts: [
            'In the dialog: <b>From</b> (where you are) → <b>Compare</b> (Form and table, or Record – this one filled in, paste the other one’s id or link) → <b>With</b> (an environment).',
            'Form and table: the fields (place, label, hidden, read-only, required, the logic icons), the columns and the logic – on or off – as in Form as JSON. Table and form matched by name; not there by name, you pick the form.',
            'Record: field by field; in another environment a lookup matches by the name it shows. A pasted link brings its environment.',
            '<b>show all</b> on a section opens all of it; <b>hide system fields</b> leaves out created / modified, owner and the like.',
            '!Reads the other environment in a tab of its own: DynaBoost opens it in the background for a moment, after asking (unless you chose Don’t ask again), and closes it as soon as it is done.',
            '!In the background only <b>make.powerapps.com</b> (the list of your environments – names and addresses, kept in the browser; an open make.powerapps.com tab keeps it fresh) and the other environment’s address (to read from it). It asks first; <b>Don’t ask again</b> turns that off, the switch in the dialog turns it back on.',
            '<b>Get the list</b> shows how long it is taking; <b>Stop</b>, <b>Cancel</b> or ✕ stop it and close its tab.',
            'Only reads, with your own sign-in. Not signed in there: it says so, with a button to sign in.'
          ]
        },
        {
          id: 'form-editor',
          kind: 'action',
          where: 'a record',
          what: 'This form in the make.powerapps.com form designer, at once.',
          facts: [
            'Opened in a solution that holds the form: the one pinned in My shortcuts, else one of yours, else the Default Solution – no list to pick from.',
            'A form is the same in every solution that holds it: a change made in the designer is the form’s.'
          ]
        },
        {
          id: 'table-open',
          kind: 'action',
          where: 'a record or a list',
          what: 'This table in make.powerapps.com, in your solution that holds it.',
          facts: [
            'Your one unmanaged solution that holds the table – or the one pinned in My shortcuts – opens at once; otherwise a list asks which: your solutions, then the Default Solution, then the managed ones folded away.',
            '!In the list the Default Solution is marked: a change made there is in none of your solutions, so it is not exported with them.',
            'In the tab, the Objects tree on the left opens down to the table – Tables unfolded, the table in view. A click of yours first leaves the tree as it is.'
          ]
        },
        {
          id: 'view-editor',
          kind: 'action',
          where: 'a list',
          what: 'This list’s view in the make.powerapps.com view designer, at once.',
          facts: [
            'The view in the address – a list opened from a subgrid, or a view you picked – else the table’s default public view.',
            'As Edit form: opened in a solution that holds the view, with no list to pick from.',
            '!A personal view is in no solution: it says so and opens nothing.'
          ]
        },
        {
          id: 'find-field',
          name: 'Find field',
          kind: 'set-on',
          icon: FIND_ICON,
          where: 'a record form',
          what: 'Type a field’s label or logical name and jump straight to it: its tab opens, the form scrolls to it and rings it in gold. The box stays open for the next field – the ring stays till you pick another or close the box (<kbd>Esc</kbd> or its <b>×</b>), and then the cursor goes into the field. A hidden field turns <b>God mode</b> on – its gold frame shows the form opened up, and the <b>×</b> on it puts the form back as it was before you searched.',
          facts: [
            'Open it with <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>F</kbd> or the magnifier in the panel’s record bar – and, switched on in Settings, a magnifier at the right edge of the form.',
            'It finds a field by its label or its logical name, with or without the publisher’s prefix: exact matches first, then those that start with what you typed, then the rest. Each shows where it is – Tab › Section, the header or the business process – and whether it is hidden or locked.',
            '<kbd>↑</kbd> <kbd>↓</kbd> move, <kbd>Enter</kbd> goes there, <kbd>Esc</kbd> closes.',
            'In Settings: switch it off, change or clear its keys, and choose which magnifiers show – the one on the form is off until you switch it on.',
            '!Only the fields on this form – a column the form does not have is not listed.',
            '!What it shows stays shown only until the form is loaded again; nothing is saved.'
          ]
        },
        {
          id: 'logical-names',
          kind: 'switch',
          where: 'record forms',
          what: 'Each field’s logical name in a badge under its label; click to copy.',
          facts: []
        },
        {
          id: 'record-history',
          kind: 'action',
          where: 'a saved record',
          what: 'Every audited change of the record in a tab – who, when, the action, and each field’s old and new value, newest first.',
          facts: [
            'Filter by field, by who made the change, or by any text; Copy as Markdown or Download CSV take what is shown.',
            'The values of a change are read as it comes into view – a long history opens at once.',
            '!Needs auditing on for the table and the environment, and a role that may read the audit history – it says which is missing.'
          ]
        },
        {
          id: 'last-change',
          kind: 'switch',
          where: 'record forms',
          what: 'Under each field’s label its last change – the old value → the new; hover for who and when, click for the field’s whole history.',
          facts: ['Who and when show on the badge for the moment its values are still being read.', 'Follows you to the next record and is read again after a save.', '!Only what the audit holds: a field changed before auditing was turned on has no badge.']
        },
        {
          id: 'god-mode',
          kind: 'switch',
          where: 'record forms',
          what: 'Shows hidden fields, sections and tabs, unlocks fields, makes required ones optional – and keeps it while the form’s scripts run.',
          facts: [
            'Stays on – a reload, another record, another tab – until you switch it off here or with the × on the gold frame; off puts the form back as it was.',
            '<b>Clear cache</b> switches it off: a page that loads with nothing kept in the browser runs its scripts late, after God mode – the message says so, and you switch it on again once the form is there.',
            'Saves nothing; a save still goes through the server’s rules.',
            '!Stays locked: calculated, rollup, formula and system columns, field security, read-only records – the message says which and why.'
          ]
        },
        {
          id: 'copy-record',
          kind: 'action',
          where: 'a saved record',
          what: 'A new, unsaved copy on the same form in a new tab; its name starts “[copy] ”.',
          facts: [
            'Values from the form as it is now – unsaved changes included.',
            '!Only the columns on the form.',
            '!Left out: columns a new row cannot take (formula, calculated, rollup, system), status, owner, autonumbers, process fields.',
            'OnChange does not run while it fills in.',
            '!The new tab has a minute to pick the copy up.'
          ]
        },
        {
          id: 'impersonate',
          kind: 'tab',
          where: 'any page of a model-driven app',
          what: 'This tab works as another user – their data, access and saves.',
          facts: [
            '!Needs <b>Act on Behalf of Another User</b> (Business Management → Miscellaneous; in the Delegate role) – checked before anything changes.',
            'This tab only; a tab opened from it follows it.',
            'Lists, forms and a dashboard’s <b>charts</b> show what the user sees.',
            '!A user with <b>no security role</b> in the environment: Dataverse refuses everything they read – lists, charts and forms show its error (“has not been assigned any roles”). The label then says <b>No security role</b>: give them a role there, or pick someone who has one.',
            'Search any words in any order – name, email, user name; a user id works.',
            '!Enabled people only – no application, support or partner accounts.',
            '★ up to <b>3</b> favorites, plus the last 5 users – per environment.',
            'Ends on ×, when the tab or the browser closes, or when DynaBoost updates.',
            'Saves are marked in Dataverse as made on your behalf.',
            '!The app’s start-up – some menus, scripts that read the roles – may still follow you.',
            'Unsaved changes may block the reload; the tab already runs as the user.'
          ]
        },
        {
          id: 'plugin-traces',
          kind: 'action',
          where: 'any page of a model-driven app',
          what: 'Why a save failed: the plug-in trace log of this environment in a tab, by execution – what ran, in order, how long each step took, and the error on top in plain words.',
          facts: [
            'An <b>execution</b> is one save or message: every plug-in step it ran shares its CorrelationId. A step run by another plug-in is indented (depth 2, 3…). Red is an exception – or an error the plug-in caught and wrote in its trace (“an error occurred”, “inner exception”); a step slower than 2 s is gold.',
            'The newest failed execution opens at once, its failing step with its exception and trace; a click on a step opens its own. Under them the system jobs with the same CorrelationId – an async plug-in’s retries and error.',
            'Filters, applied by Dataverse: the time (15 minutes to all that is kept), the table (the page’s own when opened on a record or a list) and the plug-in – every one with a trace in that time, with how many (counted by Dataverse, not only the entries read), then those with steps registered and nothing in that time, (0) – each list with a search (a table by display or logical name, a plug-in by its class or short name, a solution by display or unique name); ↻ reads them again – a <b>solution</b> (its plug-in steps and the types of its assemblies), <b>Only errors</b>, and text in the trace or the exception. A CorrelationId pasted there finds its execution, whatever the time.',
            '<b>By plugin</b>: runs, errors, average and slowest time per plug-in, message, table and mode – a click lists its executions. <b>JSON</b>: every listed execution with its steps and traces.',
            '<b>Copy</b> takes what the view shows (a table, or the JSON); <b>Copy all</b> and the disk the whole JSON; <b>Copy for ticket</b> one execution as Markdown – the error, every step, the traces. <kbd>/</kbd> goes to the text, <kbd>↑</kbd> <kbd>↓</kbd> walk the list.',
            'The list reads 100 entries at a time, without the trace text; the text is read for the execution you open. Nothing is read in the background.',
            '!The header says what the environment keeps – Off, Exceptions (only failed runs) or All – and changes it for the whole environment, after a question (a System Administrator can). Dataverse deletes traces after 24 hours by default.'
          ]
        },
        {
          id: 'advanced-find',
          kind: 'action',
          where: 'model-driven apps, and make.powerapps.com inside an environment',
          what: 'The environment’s classic Advanced Find, in a new tab.',
          facts: ['In the maker portal the org address comes from the portal, or is asked once.']
        },
        {
          id: 'any-table',
          kind: 'action',
          where: 'model-driven apps',
          what: 'Any table of the environment – also one the app’s navigation leaves out – opened in this app as a view or as a new record’s form, as you would by changing etn= in the address.',
          facts: [
            '<b>View</b> or <b>Form</b>: the kind of page you are on, unless you change it. A view opens at the table’s default view, a form is the default main form of a new record.',
            'Found by display name, logical name and schema name at once.',
            '★ keeps up to five favorites at the top; the last five opened come under them – for each environment.',
            '<kbd>Enter</kbd> opens it here; <kbd>Ctrl</kbd>+<kbd>Enter</kbd> or <kbd>Ctrl</kbd>+click in a new tab.'
          ]
        },
        {
          id: 'system-jobs',
          kind: 'action',
          where: 'model-driven apps, and make.powerapps.com inside an environment',
          what: 'All System Jobs – workflow runs, Dataverse steps of flows, bulk jobs – with status and error, in a new tab.',
          facts: []
        },
        {
          id: 'journey',
          kind: 'action',
          where: 'a Customer Insights – Journeys (real-time) journey',
          what: 'The journey’s definition as JSON – copy, download, format, edit.',
          facts: [
            '!Saves only a Draft journey, and not when it changed since you opened it.',
            'JSON that does not parse says where – line and column – and why in plain words (a line break inside a text, a curly quote, cut short); a click on the message goes there. JSON pasted from a mail or a chat with invisible characters between its values is cleaned as it is pasted – nothing inside a text is touched. A whole journey pasted as one line is formatted as it is pasted – and pasted with nothing marked it takes the place of the one that was there (Ctrl+Z brings that back), instead of standing beside it.',
            '<b>Versions</b>: the original + the last 5 saves of this tab, a click loads one; under them this journey’s backups from before each save, kept 14 days (5 newest of all journeys).',
            '!Publishing stays in the designer.'
          ]
        }
      ]
    },
    {
      id: 'devops',
      name: 'Azure DevOps',
      sub: 'dev.azure.com and {org}.visualstudio.com',
      tools: [
        {
          id: 'ado-workitem',
          kind: 'action',
          where: 'any work item – board, backlog, query, the form or the dialog over a board',
          what: 'The work item as Markdown on the clipboard: title and type, every rich-text field, all comments.',
          facts: [
            '!Content only – no state, assignee, dates, area, iteration, tags, priority, estimates or links.',
            'Read through the API, so long descriptions and all comments are complete.',
            'A <b>test case</b> comes with its <b>Steps</b> as a table – each action with its expected result; shared steps are one row with their title and their own steps under it (2.1, 2.2 …); the parameter values follow.',
            'Images become numbered placeholders (image-1.png …) – never base64 in the text. With images, both buttons copy the text: <b>Copy without images</b> only the text, <b>Copy with images</b> the text and the files saved under those names – one image as it is, several in one ZIP. They fold down in the panel for 6 s, like Say thanks. Without images, the text is copied at once.',
            'Fields and comments written with the Markdown editor stay Markdown; names written in the text are replaced too.'
          ]
        },
        {
          id: 'ado-taskboard-expand',
          kind: 'switch',
          where: 'Sprints → Taskboard; Boards → Backlogs; Sprints → Backlog',
          what: 'Taskboard: every item open, the ones loaded on scroll too, on every sprint. Backlogs: expanded to the last level.',
          facts: [
            'Off: closes all but the items you opened yourself – remembered per sprint, across reloads.',
            '!Remembers the last 30 sprints.',
            'An item you close while it is on stays closed.',
            'Backlogs: expanded once per visit.'
          ]
        },
        {
          id: 'wiki-expand',
          kind: 'switch',
          where: 'a wiki',
          what: 'Opens every page in the wiki’s tree.',
          facts: ['!Paced – every level loads from the server, so a big wiki takes a while.', 'Off: closes only what it opened.']
        },
        {
          id: 'wiki-tree',
          kind: 'action',
          where: 'a wiki',
          what: 'The whole tree of the wiki – every page, the folded ones too – on the clipboard as a Markdown list of titles: context for work on the documentation.',
          facts: [
            'Read at once through the wiki’s API – no page is opened or expanded.',
            '!Titles only – no page content.',
            'The card in the panel: <b>Copy paths</b> (one page a line), <b>Download</b> (a Markdown text file – the tree as a list, every page a link; it opens in any text editor), <b>Open tab</b> – the tree to fold, open and search, the page you are on marked.',
            'A code wiki shown at a branch is read at that branch.'
          ]
        }
      ]
    },
    {
      id: 'present',
      name: 'Presenting',
      sub: 'every site DynaBoost works on – for demos and screen sharing',
      tools: [
        {
          id: 'blur-data',
          kind: 'switch',
          where: 'any page',
          what: 'Values blurred – fields (quick views and the header too), lists and subgrids, lookups, the timeline, the record’s title; labels stay readable.',
          facts: [
            'Hold <kbd>Alt</kbd> to read the value under the pointer.',
            'Stays on across pages and reloads until you switch it off, so a reload does not show the data.',
            'Search boxes and DynaBoost itself are left clear.',
            '!A blur, not a mask: a tooltip can still show a value.'
          ]
        },
        {
          id: 'presenting',
          name: 'Laser pointer and Spotlight',
          kind: 'set',
          icon: PRESENT_ICON,
          where: 'any page',
          what: 'Two pointers for demos and screen sharing, switched on in Settings › Presenting – each with its own keys: while it is on, its keys show or hide the pointer on any page.',
          facts: [
            '<b>Laser pointer</b>: a red dot instead of the pointer, with a short trail and a ring on each click. Clicks and typing work as usual. Keys: <kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>L</kbd> out of the box.',
            '<b>Spotlight</b>: the page dims around a circle on the pointer, closing in on it like a lens. Its size: <kbd>Alt</kbd> + wheel, or the slider in Settings. Hold <kbd>Shift</kbd> on its own: a frame around the field or section under the pointer. <kbd>Esc</kbd> ends it. Keys: <kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>S</kbd> out of the box.',
            'Other keys: <b>Edit</b> in Settings, then two or three keys with <kbd>Ctrl</kbd>, <kbd>Alt</kbd> or <kbd>Shift</kbd> (<kbd>Shift</kbd> + <kbd>D</kbd> will do).',
            'Drawn in the page, so a shared screen shows them.',
            '!Not inside a frame from another site (a Power BI report, Power Apps Studio’s canvas): the pointer and the keys are not seen there.'
          ]
        }
      ]
    },
    {
      id: 'privacy',
      name: 'Privacy & permissions',
      facts: [
        'No server, analytics or tracking; requests go only to the Microsoft service you have open, with your sign-in.',
        'Writes only on your click – a flow, a draft workflow or journey, code applied in Studio, the views you change in Copy view columns, the plug-in trace log setting in Plugin traces, the rows you copy with Copy data (in the environment you copy to, with your rights). Impersonate adds one header to one tab.',
        'Report a bug and Suggest an idea open a form on Tally (tally.so) – only on your click, and only what you write is sent, with the version, browser, panel section, tool and kind of page.',
        'The films open on YouTube – only on your click; their pictures in What’s new and in the tour are part of DynaBoost, so nothing is asked of YouTube before.',
        'Stored in the browser: switch states, light / dark, the keys you set (the panel, Find field, the pointers) and Find field’s options, tiles or list, the panel’s order, org addresses, My shortcuts (Chrome sync), flow, journey and view backups, Impersonate favorites and recent users, and a count of tools used - for the rating hint on the heart.',
        'The clipboard is read only by the screen code editor.',
        'Permissions: storage, scripting, clipboard, offscreen, declarativeNetRequestWithHostAccess (Impersonate).'
      ]
    },
    {
      id: 'trouble',
      name: 'If something does not work',
      facts: ['The panel does not open: only on the sites in Getting started – otherwise reload the page.', 'A new tab did not open: allow pop-ups for the site.']
    },
    {
      id: 'news',
      name: 'What’s new',
      facts: NEWS.slice(0, NEWS_SHOWN).map((n) =>
        (n.items ? '<b>' + n.v + '</b><ul class="news">' + n.items.map((i) => '<li>' + i + '</li>').join('') + '</ul>' : '<b>' + n.v + '</b> – ' + n.text) + filmCard(n.v)
      )
    }
  ];

  const CSS =
    '*{box-sizing:border-box}' +
    'body{margin:0;font:14px/1.55 "Segoe UI",system-ui,sans-serif;color:var(--dbc-fg-10224e);background:var(--dbc-bg-f5f7fc)}' +
    'header{padding:18px 28px 16px}' +
    // Only here the header stays on top while the page scrolls (body>header
    // beats the shared header's position:relative); --hh is its height.
    'body>header{position:sticky;top:0;z-index:20;transition:box-shadow .2s}' +
    'body>header.scrolled{box-shadow:0 2px 10px rgba(16,34,78,.08)}' +
    'html.db-dark body>header.scrolled{box-shadow:0 2px 12px rgba(0,0,0,.45)}' +
    'header .top{display:flex;align-items:center;gap:14px}' +
    'header .mark{width:34px;height:34px;border-radius:7px;flex:none}' +
    // The help's own links, right of the title: Rate DynaBoost, the code on
    // GitHub, the author on LinkedIn. The other tabs get only the quiet rate link.
    '.about{margin-left:auto;display:flex;align-items:center;gap:8px}' +
    '.about a{display:inline-flex;align-items:center;justify-content:center;gap:7px;height:34px;border:1px solid var(--dbc-bd-dde3f0);border-radius:17px;background:var(--dbc-bg-fff);color:var(--dbc-fg-10224e);font-size:13px;text-decoration:none;white-space:nowrap;transition:border-color .15s,box-shadow .15s,transform .15s}' +
    '.about a:hover{border-color:var(--dbc-bd-1e6bff);box-shadow:0 2px 8px rgba(16,34,78,.08)}' +
    '.about .db-rate{padding:0 14px 0 12px;border-color:var(--dbc-bd-e8d5a8)}' +
    '.about .db-rate:hover{border-color:var(--dbc-bd-e3b04b);box-shadow:0 0 0 3px rgba(227,176,75,.2)}' +
    '.about .db-rate svg{width:16px;height:16px;color:var(--dbc-fg-e3b04b);transition:transform .2s cubic-bezier(.34,1.56,.64,1)}' +
    '.about .db-rate:hover svg{transform:scale(1.15) rotate(-8deg)}' +
    // Report a bug and Suggest an idea: the same pills, a quiet icon that
    // takes its colour under the pointer - the bug red, the bulb gold. On a
    // narrow window only the icons stay.
    '.about .fb{padding:0 14px 0 12px}' +
    '.about .fb svg{width:16px;height:16px;color:var(--dbc-fg-56637f);transition:transform .2s cubic-bezier(.34,1.56,.64,1),color .15s}' +
    '.about .fb-bug:hover{border-color:var(--dbc-bd-c42b1c);box-shadow:0 0 0 3px rgba(196,43,28,.12)}' +
    '.about .fb-bug:hover svg{color:var(--dbc-fg-c42b1c);transform:rotate(-12deg)}' +
    '.about .fb-idea:hover{border-color:var(--dbc-bd-e3b04b);box-shadow:0 0 0 3px rgba(227,176,75,.2)}' +
    '.about .fb-idea:hover svg{color:var(--dbc-fg-e3b04b);transform:scale(1.15)}' +
    'html.db-dark .about .fb-bug:hover{box-shadow:0 0 0 3px rgba(255,123,123,.18)}' +
    'html.db-dark .about .fb-idea:hover{box-shadow:0 0 0 3px rgba(227,176,75,.25)}' +
    '@media (max-width:1180px){.about .fb{width:34px;padding:0}.about .fb span{display:none}}' +
    '.about .ico{width:34px;padding:0}' +
    '.about .ico svg{width:16px;height:16px}' +
    // The play mark, one behaviour everywhere: its colours change, nothing
    // bounces - an even .18 s in and out. Here: grey like its neighbours; under
    // the pointer the button turns YouTube red, the box white, the triangle red,
    // and one ring goes out from it.
    '.play .pl-bg,.play .pl-tri{transition:fill .18s ease,stroke .18s ease}' +
    '.about a.yt{position:relative;color:var(--dbc-fg-56637f)}' +
    '.about a.yt .play{width:18px;height:18px}' +
    '.about a.yt .pl-bg{fill:none;stroke:currentColor;stroke-width:1.7}' +
    '.about a.yt .pl-tri{fill:currentColor}' +
    // filled by a shadow: the header's ground is drawn over a background here
    '.about a.yt:hover{border-color:rgb(255,0,0);color:rgb(255,0,0);box-shadow:inset 0 0 0 20px rgb(255,0,0),0 3px 10px rgba(255,0,0,.3)}' +
    '.about a.yt:hover .pl-bg{fill:rgb(255,255,255);stroke:rgb(255,255,255)}' +
    '.about a.yt::after{content:"";position:absolute;inset:-1px;border-radius:50%;border:2px solid rgb(255,0,0);opacity:0;pointer-events:none}' +
    '.about a.yt:hover::after{animation:db-yt-ring .6s ease-out 1}' +
    '@keyframes db-yt-ring{0%{opacity:.7;transform:scale(1)}100%{opacity:0;transform:scale(1.4)}}' +
    '@media (prefers-reduced-motion:reduce){.about a.yt:hover::after{animation:none}.play .pl-bg,.play .pl-tri{transition:none}}' +
    // Time saved: the panel's gold capsule, framed like Rate DynaBoost. The
    // links and the capsule share one scale: 34 px high, 13 px text, 16 px
    // icons, 14 px from the ends.
    '.about .db-saved{display:inline-flex;align-items:center;gap:5px;height:34px;padding:0 14px;border:1px solid var(--dbc-bd-e8d5a8);border-radius:17px;background:var(--dbc-bg-fff);cursor:default;white-space:nowrap;transition:border-color .6s,box-shadow .6s}' +
    '.about .db-saved.db-saved-glow{border-color:var(--dbc-bd-e3b04b);box-shadow:0 0 0 3px rgba(227,176,75,.22)}' +
    '.db-saved-n{position:relative;display:inline-block;height:32px;overflow:hidden;font-size:14px;font-weight:600;line-height:32px;color:var(--dbc-fg-10224e);font-variant-numeric:tabular-nums}' +
    '.db-saved-n>i{display:block;font-style:normal;transition:transform .45s cubic-bezier(.22,1,.36,1),opacity .35s}' +
    '.db-saved-n>i.db-saved-out{position:absolute;left:0;right:0;top:0;transform:translateY(-100%);opacity:0}' +
    '.db-saved-n>i.db-saved-in{transform:translateY(100%);opacity:0}' +
    '.db-saved-u{position:relative;top:1px;margin-left:-1px;font-size:10px;font-weight:700;letter-spacing:.3px;line-height:32px;color:var(--dbc-fg-e3b04b)}' +
    '.db-saved-l{margin-left:3px;font-size:13px;line-height:32px;color:var(--dbc-fg-56637f)}' +
    '@media (prefers-reduced-motion:reduce){.about .db-saved,.db-saved-n>i{transition-duration:.01s}}' +
    'header h1 .ver{margin-left:8px;font-size:12.5px;font-weight:400;color:var(--dbc-fg-56637f)}' +
    '.wrap{display:grid;grid-template-columns:300px minmax(0,1fr);align-items:start;max-width:1320px;margin:0 auto}' +
    'nav{position:sticky;top:var(--hh,0px);max-height:calc(100vh - var(--hh,0px));overflow:auto;padding:16px 14px 40px 18px;border-right:1px solid var(--dbc-bd-dde3f0)}' +
    '.find{position:relative;margin-bottom:6px}' +
    '.find svg{position:absolute;left:10px;top:50%;width:15px;height:15px;transform:translateY(-50%);color:var(--dbc-fg-56637f)}' +
    '.find input{width:100%;padding:8px 10px 8px 32px;border:1px solid var(--dbc-bd-c6d0e4);border-radius:7px;background:var(--dbc-bg-fff);color:var(--dbc-fg-10224e);font:inherit;font-size:13.5px}' +
    '.find input:focus{outline:none;border-color:var(--dbc-bd-1e6bff);box-shadow:0 0 0 1px var(--dbc-bd-1e6bff)}' +
    '.ng{margin:16px 4px 6px;font-size:11px;font-weight:700;letter-spacing:.07em;text-transform:uppercase;color:var(--dbc-fg-56637f)}' +
    // A block per group: a header on a tinted band, its tools under a guide line.
    '.grp{margin:0 0 8px;padding:4px;border:1px solid var(--dbc-bd-dde3f0);border-radius:10px;background:var(--dbc-bg-fff)}' +
    '.grp.here{border-left:3px solid var(--dbc-bd-1c9b4a)}' +
    'nav a{display:flex;align-items:center;gap:9px;padding:5px 8px;border-radius:6px;color:var(--dbc-fg-10224e);text-decoration:none;font-size:13.5px;line-height:1.3}' +
    'nav a:hover{background:var(--dbc-bg-eef2f9)}' +
    'nav a svg{flex:none;width:18px;height:18px}' +
    'nav a.ns{padding:7px 8px;background:var(--dbc-bg-f1f3f8);font-weight:700;font-size:13.5px}' +
    'nav a.ns svg{color:var(--dbc-fg-1e6bff)}' +
    'nav a.ns:hover{background:var(--dbc-bg-e9f1ff)}' +
    'nav a.ns.cur{background:var(--dbc-bg-e9f1ff);color:var(--dbc-fg-1e6bff)}' +
    'nav .grp.solo{padding:4px}' +
    'nav .cnt{margin-left:auto;min-width:22px;padding:0 6px;border:1px solid var(--dbc-bd-dde3f0);border-radius:9px;background:var(--dbc-bg-fff);color:var(--dbc-fg-56637f);font-size:11px;font-weight:600;line-height:17px;text-align:center}' +
    '.items{margin:4px 0 2px 17px;padding-left:7px;border-left:2px solid var(--dbc-bd-dde3f0)}' +
    '.grp.here .items,.items.flat{margin:0;padding:0;border-left:0}' +
    'nav a.nt{padding:5px 8px}' +
    'nav a.on{background:var(--dbc-bg-e9f1ff);color:var(--dbc-fg-1e6bff);font-weight:600;box-shadow:inset 3px 0 0 var(--dbc-bd-1e6bff)}' +
    'nav a .dot{flex:none;margin-left:auto;width:7px;height:7px;border-radius:50%;background:var(--dbc-bg-1c9b4a)}' +
    'nav .hide,main .hide{display:none}' +
    'main{min-width:0;padding:22px 34px 90px}' +
    '.legend{display:flex;flex-wrap:wrap;gap:6px 16px;margin:0 0 22px;font-size:12.5px;color:var(--dbc-fg-56637f)}' +
    '.legend span{display:inline-flex;align-items:center;gap:6px}' +
    '.legend i{display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--dbc-bg-e3b04b)}' +
    '.legend i.h{background:var(--dbc-bg-1c9b4a)}' +
    'section{margin:0 0 34px;scroll-margin-top:calc(var(--hh,0px) + 14px)}' +
    'section>h2{display:flex;align-items:center;gap:10px;margin:0;font-size:21px;line-height:1.3}' +
    'section>h2 svg{width:22px;height:22px;flex:none;color:var(--dbc-fg-1e6bff)}' +
    'section>.sub{margin:2px 0 0 32px;font-size:13px;color:var(--dbc-fg-56637f)}' +
    'section>ul.facts{margin:12px 0 0;padding:14px 18px 14px 34px;border:1px solid var(--dbc-bd-dde3f0);border-radius:10px;background:var(--dbc-bg-fff)}' +
    '.tool{margin:12px 0 0;padding:15px 18px 14px;border:1px solid var(--dbc-bd-dde3f0);border-radius:10px;background:var(--dbc-bg-fff);scroll-margin-top:calc(var(--hh,0px) + 14px)}' +
    '.tool.here{border-left:3px solid var(--dbc-bd-1c9b4a);padding-left:16px}' +
    '.th{display:flex;align-items:center;gap:10px;flex-wrap:wrap}' +
    '.th .ic{display:inline-flex;width:28px;height:28px}' +
    '.th .ic svg{width:100%;height:100%}' +
    '.th h3{margin:0;font-size:16.5px;line-height:1.3}' +
    '.kind{padding:1px 9px;border-radius:10px;font-size:11.5px;font-weight:600;background:var(--dbc-bg-f1f3f8);color:var(--dbc-fg-56637f)}' +
    '.kind.sw{background:var(--dbc-bg-e9f1ff);color:var(--dbc-fg-1e4fb8)}' +
    '.kind.one{background:var(--dbc-bg-fdf1d6);color:var(--dbc-fg-7a5410)}' +
    '.kind.here{background:var(--dbc-bg-e4f4e8);color:var(--dbc-fg-1c6b32)}' +
    // Preview, as Settings marks it: a quiet outline.
    '.kind.pv{padding:0 7px;border:1px solid var(--dbc-bd-97a5c6);border-radius:4px;background:none;font-weight:400;line-height:17px}' +
    // Open in Settings: a quiet pill at the right end of the title's line.
    '.toset{margin-left:auto;display:inline-flex;align-items:center;gap:6px;height:28px;padding:0 12px 0 10px;border:1px solid var(--dbc-bd-dde3f0);border-radius:14px;background:var(--dbc-bg-fff);color:var(--dbc-fg-1e4fb8);font:600 12.5px "Segoe UI",system-ui,sans-serif;cursor:pointer;white-space:nowrap;transition:border-color .15s,box-shadow .15s}' +
    '.toset svg{width:15px;height:15px;color:var(--dbc-fg-1e6bff);transition:transform .4s ease}' +
    '.toset:hover{border-color:var(--dbc-bd-1e6bff);box-shadow:0 2px 8px rgba(16,34,78,.08)}' +
    '.toset:hover svg{transform:rotate(60deg)}' +
    '.toset:focus-visible{outline:2px solid var(--dbc-bd-1e6bff);outline-offset:2px}' +
    'html.db-dark .toset:hover{box-shadow:0 2px 10px rgba(0,0,0,.4)}' +
    '@media (prefers-reduced-motion:reduce){.toset svg{transition:none}}' +
    // #<tool> in the address (Learn more in Settings): ringed in gold for a
    // moment, as Settings rings a setting.
    '.tool.lit,section.lit>ul.facts{animation:db-lit 2.6s ease-out}' +
    '@keyframes db-lit{0%,55%{border-color:var(--dbc-bd-e3b04b);box-shadow:0 0 0 2px var(--dbc-bd-e3b04b);background:var(--dbc-bg-fff8e8)}}' +
    '@media (prefers-reduced-motion:reduce){.tool.lit,section.lit>ul.facts{animation-timing-function:steps(1,end)}}' +
    '.where{margin:6px 0 0;font-size:13px;color:var(--dbc-fg-56637f)}' +
    '.where b{color:var(--dbc-fg-10224e);font-weight:600}' +
    '.what{margin:6px 0 0}' +
    'ul.facts{margin:8px 0 0;padding-left:20px}' +
    'ul.facts li{margin:4px 0}' +
    'ul.facts li::marker{color:var(--dbc-fg-97a5c6)}' +
    'ul.facts li.lim::marker{color:var(--dbc-fg-e3b04b)}' +
    'ul.news{margin:6px 0 12px;padding-left:18px}' +
    'ul.news li{margin:5px 0}' +
    // A release's film: its picture with a play badge, its name and length; red under the pointer.
    'a.film{display:flex;align-items:center;gap:14px;max-width:470px;margin:4px 0 14px;padding:7px 14px 7px 7px;border:1px solid var(--dbc-bd-dde3f0);border-radius:12px;background:var(--dbc-bg-fff);color:var(--dbc-fg-10224e);text-decoration:none;transition:border-color .18s ease,box-shadow .18s ease}' +
    'a.film:hover{border-color:rgb(255,0,0);box-shadow:0 4px 14px rgba(255,0,0,.12)}' +
    '.film-th{position:relative;flex:none;width:128px;height:72px;border-radius:8px;overflow:hidden;background:var(--dbc-bg-10224e)}' +
    '.film-th img{display:block;width:100%;height:100%}' +
    // the picture's play mark: dark at rest, YouTube red under the pointer
    '.film-th .play{position:absolute;left:50%;top:50%;width:46px;height:46px;margin:-23px 0 0 -23px}' +
    '.film-th .pl-bg{fill:rgba(15,15,15,.78)}' +
    '.film-th .pl-tri{fill:rgb(255,255,255)}' +
    'a.film:hover .film-th .pl-bg{fill:rgb(255,0,0)}' +
    '.film-tx b{display:block;font-size:14px}' +
    '.film-tx span{display:block;margin-top:3px;font-size:12.5px;color:var(--dbc-fg-56637f)}' +
    'html.db-dark a.film:hover{box-shadow:0 4px 14px rgba(255,60,60,.18)}' +
    'kbd{display:inline-block;min-width:20px;padding:0 5px;border:1px solid var(--dbc-bd-c6d0e4);border-bottom-width:2px;border-radius:4px;background:var(--dbc-bg-f1f3f8);font:600 11.5px/18px "Segoe UI",system-ui,sans-serif;text-align:center;color:var(--dbc-fg-10224e)}' +
    'code{font:12.5px ui-monospace,Consolas,monospace}' +
    '.empty{padding:26px 4px;color:var(--dbc-fg-56637f)}' +
    '@media (max-width:860px){.wrap{grid-template-columns:1fr}nav{position:static;max-height:none;border-right:0;border-bottom:1px solid var(--dbc-bd-dde3f0);padding:14px 16px}main{padding:18px 16px 60px}}';

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

  function factsHtml(list) {
    if (!list || !list.length) return '';
    return (
      '<ul class="facts">' +
      list.map((f) => (f[0] === '!' ? '<li class="lim">' + f.slice(1) + '</li>' : '<li>' + f + '</li>')).join('') +
      '</ul>'
    );
  }

  function build(tiles) {
    const nameOf = (t) => t.name || NAMES[t.id] || (tiles[t.id] && tiles[t.id].name) || t.id;
    const iconOf = (t) => t.icon || (tiles[t.id] && tiles[t.id].icon) || '';
    const all = [];
    SECTIONS.forEach((s) => (s.tools || []).forEach((t) => all.push(Object.assign({ section: s.id }, t))));
    const hereTools = all.filter((t) => here.has(t.id));
    // Report a bug knows the panel's section when the page's tiles are all in
    // one, and the tool when there is only one.
    const hereTiles = Array.from(here).map((id) => tiles[id]).filter((t) => t && t.group);
    const groups = Array.from(new Set(hereTiles.map((t) => t.group)));
    const about = { section: groups.length === 1 ? groups[0] : '', tool: hereTiles.length === 1 ? hereTiles[0].name : '', page: fromPage };
    const fb = (kind, cls, icon, label) =>
      '<a class="fb ' + cls + '" href="' + esc(DynaBoost.feedbackUrl(kind, about)) + '" target="_blank" rel="noopener noreferrer" title="' + label + ' - a short form, no account needed">' + icon + '<span>' + label + '</span></a>';

    const link = (cls, id, icon, name, extra) =>
      '<a class="' + cls + '" href="#' + id + '" data-for="' + id + '">' + icon + '<span>' + esc(name) + '</span>' + (extra || '') + '</a>';
    const toolLink = (t) => link('nt', t.id, iconOf(t), nameOf(t), here.has(t.id) ? '<i class="dot" title="On the page you came from"></i>' : '');

    let nav = '<div class="find">' + LOOK + '<input type="search" id="q" placeholder="Search tools and facts" autocomplete="off" spellcheck="false" aria-label="Search"></div>';
    // The page's own tools, in a block of their own.
    if (hereTools.length) {
      nav += '<div class="ng" id="here-ng">On this page</div>';
      nav += '<div class="grp here"><div class="items">' + hereTools.map((t) => link('nt', t.id, iconOf(t), nameOf(t))).join('') + '</div></div>';
    }
    // Everything: a block per site with its tools under it; the sections
    // without tools - the start first, the rest after the sites.
    nav += '<div class="ng">Everything</div>';
    const plain = SECTIONS.filter((s) => !s.tools);
    nav += '<div class="grp solo">' + link('ns', 'start', SITE_ICON.start, 'Getting started') + '</div>';
    for (const s of SECTIONS) {
      if (!s.tools) continue;
      nav +=
        '<div class="grp">' + link('ns', s.id, SITE_ICON[s.id], s.name, '<span class="cnt">' + s.tools.length + '</span>') +
        '<div class="items">' + s.tools.map(toolLink).join('') + '</div></div>';
    }
    nav +=
      '<div class="grp"><div class="items flat">' +
      plain.filter((s) => s.id !== 'start').map((s) => link('nt', s.id, SITE_ICON[s.id], s.name)).join('') + '</div></div>';

    let main =
      '<div class="legend"><span><i></i>a limit, or something the tool will not do</span>' +
      (hereTools.length ? '<span><i class="h"></i>works on the page you came from</span>' : '') + '</div>';
    for (const s of SECTIONS) {
      main += '<section id="' + s.id + '"><h2>' + SITE_ICON[s.id] + esc(s.name) + '</h2>' + (s.sub ? '<div class="sub">' + esc(s.sub) + '</div>' : '');
      main += factsHtml(s.facts);
      for (const t of s.tools || []) {
        const k = KIND[t.kind] || KIND.action;
        main +=
          '<article class="tool' + (here.has(t.id) ? ' here' : '') + '" id="' + t.id + '">' +
          '<div class="th"><span class="ic">' + iconOf(t) + '</span><h3>' + esc(nameOf(t)) + '</h3>' +
          '<span class="kind ' + k[1] + '">' + k[0] + '</span>' +
          (t.preview ? '<span class="kind pv" title="A new tool - tell us how it works for you">Preview</span>' : '') +
          (here.has(t.id) ? '<span class="kind here">On this page</span>' : '') +
          // Set in Settings: there in one click, at its setting.
          (/^set/.test(t.kind)
            ? '<button type="button" class="toset" data-set="' + t.id + '" title="DynaBoost settings, at ' + esc(nameOf(t)) + '">' + GEAR + 'Open in Settings</button>'
            : t.id === 'settings'
              ? '<button type="button" class="toset" data-set="" title="DynaBoost settings">' + GEAR + 'Open Settings</button>'
              : '') +
          '</div>' +
          '<div class="where"><b>Where:</b> ' + t.where + '</div>' +
          '<div class="what">' + t.what + '</div>' +
          factsHtml(t.facts) +
          '</article>';
      }
      main += '</section>';
    }
    main += '<div class="empty hide" id="none">Nothing matches.</div>';

    const version = chrome.runtime.getManifest().version;
    document.documentElement.innerHTML =
      '<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>DynaBoost help</title>' +
      '<style>' + CSS + DynaBoost.tabCss + '</style></head>' +
      '<body><header><div class="top"><img class="mark" src="' + chrome.runtime.getURL('icons/icon48.png') + '" alt="">' +
      '<div><h1>DynaBoost help<span class="ver">v' + esc(version) + '</span></h1>' +
      '<div class="crumbs">Every tool: where it works, what it does, and what it will not do.</div></div>' +
      '<div class="about">' +
      fb('bug', 'fb-bug', DynaBoost.icons.bug, 'Report a bug') +
      fb('idea', 'fb-idea', DynaBoost.icons.idea, 'Suggest an idea') +
      '<a class="db-rate" href="' + ABOUT.rate + '" target="_blank" rel="noopener noreferrer">' + STAR + '<span>Rate DynaBoost</span></a>' +
      '<a class="ico yt" href="' + ABOUT.youtube + '" target="_blank" rel="noopener noreferrer" title="DynaBoost on YouTube – the films" aria-label="DynaBoost on YouTube">' + PLAY + '</a>' +
      '<a class="ico" href="' + ABOUT.repo + '" target="_blank" rel="noopener noreferrer" title="DynaBoost on GitHub" aria-label="DynaBoost on GitHub">' + GITHUB + '</a>' +
      '<a class="ico" href="' + ABOUT.linkedin + '" target="_blank" rel="noopener noreferrer" title="The author on LinkedIn" aria-label="The author on LinkedIn">' + LINKEDIN + '</a>' +
      '<span id="saved"></span>' +
      '</div></div></header>' +
      '<div class="wrap"><nav>' + nav + '</nav><main>' + main + '</main></div></body>';
    DynaBoost.themeTab(window, dark);
    savedClock();
    wire(hereTools);
  }

  /* Time saved, last in the header: the panel's gold capsule, bigger, with
   * "saved". It catches up from what a panel showed last, and rolls on while
   * the page is open as tools are used in other tabs. */
  function savedClock() {
    const ts = DynaBoost.timeSaved;
    const spot = document.getElementById('saved');
    if (!ts || !spot) return;
    const SEEN = 'dynaboost.savedSeen';
    const clock = ts.counter(document, true);
    spot.replaceWith(clock.el);
    const name = (id) => NAMES[id] || (id === 'solution-pins' ? 'My shortcuts' : id);
    let saved = null;
    const show = (animate) => {
      const total = (saved && saved.total) || 0;
      clock.set(total, animate);
      clock.el.title = ts.tip(saved, name);
      chrome.storage.local.set({ [SEEN]: total });
    };
    chrome.storage.local.get([ts.KEY, SEEN], (d) => {
      saved = (d && d[ts.KEY]) || null;
      const total = (saved && saved.total) || 0;
      const seen = d && d[SEEN];
      clock.set(typeof seen === 'number' && seen <= total ? seen : total, false);
      clock.el.title = ts.tip(saved, name);
      setTimeout(() => show(true), 400);
    });
    chrome.storage.onChanged.addListener((ch, area) => {
      if (area !== 'local' || !ch[ts.KEY]) return;
      saved = ch[ts.KEY].newValue || null;
      show(true);
    });
  }


  function wire(hereTools) {
    const q = document.getElementById('q');
    const cards = [...document.querySelectorAll('main section, main .tool')];
    const links = [...document.querySelectorAll('nav a')];
    const navBox = document.querySelector('nav');
    const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

    // Search: whole words of the query, anywhere in a tool's text.
    q.addEventListener('input', () => {
      const words = norm(q.value).split(/\s+/).filter(Boolean);
      let shown = 0;
      document.querySelectorAll('main section').forEach((sec) => {
        const own = sec.querySelector(':scope > ul.facts');
        const tools = [...sec.querySelectorAll('.tool')];
        let any = false;
        for (const t of tools) {
          const ok = words.every((w) => norm(t.textContent).includes(w));
          t.classList.toggle('hide', !ok);
          if (ok) any = true;
        }
        const ownOk = !!own && words.every((w) => norm(sec.querySelector('h2').textContent + ' ' + own.textContent).includes(w));
        if (own) own.classList.toggle('hide', !ownOk && !!words.length);
        const show = !words.length || any || ownOk;
        sec.classList.toggle('hide', !show);
        if (show) shown++;
      });
      links.forEach((a) => {
        const el = document.getElementById(a.dataset.for);
        a.classList.toggle('hide', !!el && el.classList.contains('hide'));
      });
      document.querySelectorAll('nav .grp').forEach((g) => g.classList.toggle('hide', !g.querySelector('a:not(.hide)')));
      const hereGrp = document.querySelector('nav .grp.here');
      if (hereGrp) document.getElementById('here-ng').classList.toggle('hide', hereGrp.classList.contains('hide'));
      document.getElementById('none').classList.toggle('hide', shown > 0);
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === '/' && document.activeElement !== q) {
        e.preventDefault();
        q.focus();
        q.select();
      } else if (e.key === 'Escape' && document.activeElement === q && q.value) {
        q.value = '';
        q.dispatchEvent(new Event('input'));
      }
    });

    // The header stays on top: what goes under it is measured from its bottom.
    const head = document.querySelector('body > header');
    let hh = 0;
    const measure = () => {
      hh = head.offsetHeight;
      document.documentElement.style.setProperty('--hh', hh + 'px');
    };
    measure();
    if (window.ResizeObserver) new ResizeObserver(measure).observe(head);

    // The navigation follows the reading: the last card whose top has passed.
    let queued = false;
    const spy = () => {
      queued = false;
      head.classList.toggle('scrolled', scrollY > 0);
      let cur = null;
      for (const c of cards) {
        if (c.classList.contains('hide')) continue;
        if (c.getBoundingClientRect().top < hh + 90) cur = c.id;
        else break;
      }
      const sec = cur && document.getElementById(cur).closest('section');
      let shown = null;
      links.forEach((a) => {
        const on = a.dataset.for === cur;
        a.classList.toggle('on', on);
        a.classList.toggle('cur', !on && !!sec && a.dataset.for === sec.id);
        if (on && !a.closest('.here')) shown = a;
      });
      // Keep the marked link in the navigation's view; at the top, its top.
      if (scrollY < 10) navBox.scrollTop = 0;
      else if (shown) {
        const top = shown.offsetTop;
        const bottom = top + shown.offsetHeight;
        if (top < navBox.scrollTop + 70) navBox.scrollTop = top - 70;
        else if (bottom > navBox.scrollTop + navBox.clientHeight - 30) navBox.scrollTop = bottom - navBox.clientHeight + 30;
      }
    };
    document.addEventListener('scroll', () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(spy);
    });

    // Opened from the panel: at the section of the page it was on - My
    // solutions is on every page, so it does not decide. From the (i) with
    // its dot after an update (&news): at What's new. The first help after
    // DynaBoost is installed or updated (&top) stays at the top. Otherwise the
    // address's own #anchor, if any.
    const site = !params.has('top') && hereTools.find((t) => t.section !== 'panel');
    const hash = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)));
    const to = params.has('news') ? document.getElementById('news') : site ? document.getElementById(site.section) : hash;
    if (to) to.scrollIntoView();
    if (to && to === hash) ring(to);
    spy();

    // Learn more again, from Settings into this tab: there, ringed again.
    addEventListener('hashchange', () => {
      const el = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)));
      if (!el) return;
      if (el.classList.contains('hide')) {
        q.value = '';
        q.dispatchEvent(new Event('input'));
      }
      el.scrollIntoView();
      ring(el);
    });

    // Open in Settings: the Settings tab (one), at this tool's setting.
    document.addEventListener('click', (e) => {
      const b = e.target.closest && e.target.closest('.toset');
      if (!b) return;
      try {
        const msg = { type: 'DB_OPEN_SETTINGS', dark: document.documentElement.classList.contains('db-dark') };
        if (b.dataset.set) msg.at = b.dataset.set;
        chrome.runtime.sendMessage(msg).catch(() => {});
      } catch (err) {
        /* the extension was reloaded - this page with it */
      }
    });
  }

  // A tool or a section the address points at: a gold ring for a moment -
  // one at a time.
  function ring(el) {
    if (!el.matches('.tool, section')) return;
    document.querySelectorAll('.lit').forEach((x) => x.classList.remove('lit'));
    void el.offsetWidth;
    el.classList.add('lit');
    el.addEventListener('animationend', () => el.classList.remove('lit'), { once: true });
  }

  chrome.storage.local.get(TILES_KEY, (d) => {
    const tiles = {};
    for (const t of (d && d[TILES_KEY]) || []) if (t && t.id) tiles[t.id] = t;
    build(tiles);
  });
})();
