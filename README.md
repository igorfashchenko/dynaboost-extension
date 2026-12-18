# DynaBoost

A Chrome / Edge extension for people who build and maintain Power Platform
solutions: small tools for the Power Apps maker portal and Studio, Power
Automate, Dynamics 365 model-driven apps and Azure DevOps. The toolbar icon
opens a panel, and the same icon closes it (so do Alt+Shift+D, keys set in
Settings). Nothing else is added to the page, except Find field's slim
magnifier on a Dynamics 365 record form, once switched on in Settings. Most
tools are tiles; Find field and the two pointers start with their keys, and
what is set once and left - the Automatic switches, light or dark, the
keys - is in Settings, a tab the gear in the panel's header opens.

**For users:** every tool - where it works, what it does, its limits and
shortcuts - is described in the in-app help. The **(i)** in the panel's header
opens it (`src/help.html`), at the tools of the page you are on.

## Tools

| Tile | Type | Where | How it works |
| --- | --- | --- | --- |
| Export table | action | maker portal lists | Scrolls the biggest grid on the page (a list, a tree grid or one drawn in parts - its pinned and scrolled parts of a row put together; in the page or a frame of its own origin) to collect every row; Markdown or CSV in a dialog, a CSV or an .xlsx written by itself (a stored ZIP, one sheet, the header bold, frozen and filtered) |
| Open on All | in Settings, on by default | Tables and Apps pages | Clicks "All" once per visit (per path), only in a row of tabs holding a known neighbour ("Recommended"/"Custom", "My apps"/"Shared with me"); labels in 7 UI languages; elsewhere a DOM change costs one path test |
| Open on Objects | in Settings, off by default | a solution | `open-objects.js`: coming into a solution (`/environments/{env}/solutions/{id}` or `/overview`) clicks "Objects" in its pane (7 UI languages, only next to Overview / History / Pipelines), once per visit - Overview picked afterwards stays until another solution; a reload is a new visit, switched on (in Settings) while a tab is inside a solution leaves that one; up to three clicks while the address stays on the Overview; Time saved `open-objects` |
| Open advanced options | in Settings, on by default | New / Edit table and column panels | Clicks "Advanced options" in panels, drawers and dialogs (on table and solution pages anywhere); icon-font glyphs ignored; a toggle without `aria-expanded` is clicked once, one the user clicks is left alone; labels in 7 UI languages |
| Copy code button, Copy choices button | two, in Settings, off by default | the Edit web resource panel; a choice's or choice column's panel | `copy-code.js`, one MutationObserver for both - Copy choices: on the line of the word Choices (7 UI languages), its right end 12 px before what the portal has on that line (Sort) - else at the right end of the rows' boxes, else beside the word - in a pane whose rows hold two boxes, a label and a number - the rows read as they show (`choicesIn`), the value without its separators, copied as text with tabs and as an HTML table at once (`navigator.clipboard.write`, else the text). Copy code: a `textarea` in a pane whose label is Code (7 UI languages) gets a button in the field's own frame (`position:absolute`, right end, its foot 6 px over the box - placed from the two rects, so zoom and panel width do not move it): the Save button cloned with its classes (the same size, colour and hover), its ids and test attributes off, its words Copy code - Save looked for in the nearest pane around the box that holds one (the footer is outside the panel's inner panes); where Save is greyed or not found, one made to the portal's measures and colours (rest, hover, pressed - the words stay white), replaced by Save's copy once Save can be copied; a click copies the box's value (`DynaBoost.copyText`); a MutationObserver while on puts it back when the page redraws the field; a click on the pane's Save greys both buttons (inline, `pointer-events:none`) until Save can be clicked again or the pane is gone - 30 s at most |
| Lowercase schema names | in Settings, off by default | New table / New column / New choice panels | `lower-schema.js`: a Schema name input that can still be set (7 UI languages, found by its label; in a pane headed New choice also the one labelled Name) is kept in lower case - set through the input's own value setter and an input event, so React takes it; once changed, the portal no longer fills it from Display name, so it is made here: the portal's prefix part (learned from its first value) + the display name's letters and digits; typed by hand: lowered, no longer made from the display name; disabled / read-only inputs (Edit) left alone; Time saved `lower-schema` 2 s, once a pane (a table, column or choice created) |
| Ctrl+S saves | in Settings, off by default | make.powerapps.com | `ctrl-save.js`: a `keydown` listener on the window in the capture phase - before the page, as the portal's panels stop their keys: Ctrl/⌘+S always `preventDefault` (the browser's Save as never opens), then presses the Save (text or aria-label, 7 UI languages) of the last shown pane holding one (`[role=dialog]`, `aside`, `.ms-Panel`, `[class*=Panel]`, drawers - the panel on top) and stops the key there; a greyed Save: not pressed, quietly; no pane with a Save: nothing; Time saved `ctrl-save` |
| Keep panel position | in Settings, on by default | make.powerapps.com | `panel-scroll.js`: on the window's blur / `visibilitychange` hidden, the scrolled parts of the shown panes (the pane and its boxes with `overflow-y` auto / scroll and something to scroll) and the focused field in a pane are noted; on focus / visible, for 2 s each animation frame puts a moved one back and the focus back in the field (`preventScroll`) if the panel moved it within the same pane; a trusted wheel, touchmove or key (not a modifier alone) ends it; Time saved `panel-scroll`, once a return that put something back |
| Classic pages work again | in Settings, on by default | Dataverse hosts `*.crm*.dynamics.com` (their classic pages) | Chrome and Edge took XSLT out (off by default from Chrome 158, Edge 159) and the classic pages that still use it - the dashboard and form editors, legacy Advanced Find, classic workflows' conditions, Bulk Record Deletion, the report viewer - open empty (`ActiveXObject is not defined`). `background.js` registers `xslt-fix-hook.js` with `chrome.scripting.registerContentScripts` while the switch is on (`xsltSync`: on install / update, browser start, a change of the switch): the page's own world, `document_start`, every frame of every page of the environment's Dataverse host (`<org>.crm.dynamics.com`, `.crm2` ... `.crm30` - not Finance and Operations, Business Central or the rest of dynamics.com) but what is known not to be classic - the apps (`main.aspx?appid=`), their files (`uclient/`), web resources, the Web API (`api/`) and the empty `_static/loading.htm` frame - so a classic page in a folder no list names (the legacy Advanced Find's `AdvancedFind/` frame) gets it too. The hook gives a page without `XSLTProcessor` one: the engine is libxslt + libxml2 as WebAssembly inside the open-source `xslt-polyfill` (BSD-3-Clause, packed in the file - nothing is fetched; licences in `xslt-fix.LICENSE.txt`), compiled on the first transform; round it a class that does what the browser's own did where the polyfill differs (an XML fragment's elements in no namespace - the editors turn its text into HTML -, an HTML result parsed as the inside of a body, null for a failed transform, `xsl:sort` with an unknown language still sorting). A browser with XSLT of its own is left alone. The hook is generated: `python3 tools/xslt-vendor.py <xslt-polyfill tgz>` from `tools/xslt-fix.template.js`; `xslt-fix.js` only registers the switch. Checked with the extension loaded: `node tools/harness/xslt-fix.js` |
| Component names | in Settings, off by default | form designer (`/form/edit/`) | `component-names.js`: a Name field and the Label field of the same box (nearest common parent); a document-level `input` listener (capture) in the page and its same-origin frames; the kind from a short text of the pane that is a kind's word (Section, Tab, Read Only Grid…, stopping before an ancestor with a second Label field), else the designer's default name (`tab_3`, `tab_3_section_1`, `Subgrid_new_1`, `WebResource_new_1`, `IFRAME_new_1`, `QuickviewControl…`) or a prefix given before (`sec_`), else three letters from the line under the pane's title; on every trusted input in Label - new and existing components - the Name becomes `prefix_slug` (tab, sec, sub, qvw, wrs, ifr, tml, spc, cvs); typing in Name stops it for that field |
| Column defaults | in Settings, on by default | New column panel | Only in a pane headed "New column" (7 UI languages); unchecks "Allow form fill assistance" (English label) once per checkbox; a checkbox the user clicks is left alone; rules in `RULES` |
| Settings | panel header (the gear) → tab; also Options in the toolbar icon's menu (`options_ui`) | every site | `src/settings.html` + `src/settings.js`, an extension page laid out as the Power Platform admin center's Features page: sections General, Forms, Power Apps, Presenting in a sticky nav (scroll-spy, gold marker), two columns on a wide window; each setting a title, a line of what it does with Learn more (`help.html?theme=…#<id>`, one help tab - `target="dynaboost-help"`) and its control - Fluent toggles, checkboxes, key caps with Edit and Clear (`src/keys.js`), Light / Dark / Auto. Every change written to `chrome.storage.local` at once and taken from there by every page (`storage.onChanged`), and the page follows changes made elsewhere. One tab: `DB_OPEN_SETTINGS` in `background.js` finds an open one (`chrome.runtime.getContexts`) and brings it and its window to the front, at `#<setting>` if asked (a `hashchange` there rings it gold), else opens one next to the asking tab with `?theme=` for its first paint. The help's Open in Settings sends the same message |
| Open DynaBoost | keys, in Settings | every site | `dynaboost.panelKeys` (absent: Alt+Shift+D, `''`: none); `core.js` hears them on the top window's `keydown` in the capture phase - also in a page field - and toggles the panel; Esc closes it. A combination is written, shown and checked by `src/keys.js` (`DynaBoostKeys`: event codes, `"Alt+Shift+KeyD"`; refused: no modifier, Shift alone, Ctrl+Alt+letter, the browser's own, another tool's) |
| Open in classic | action | inside a solution | Classic solution explorer on that solution; the org host per environment in `chrome.storage.sync` (`DynaBoost.orgHost`, shared with Advanced Find) |
| Advanced Find | action | Dynamics apps; maker portal in an environment | `https://{org}/main.aspx?pagetype=advancedfind` |
| Open any table | action | a model-driven app | `src/features/any-table.js`: a dialog on Impersonate's (`db-imp db-anyt`): View / Form (from `pagetype`), the tables from `EntityDefinitions` once a tab (sessionStorage; no intersect or private ones) found by display, logical and schema name at once; opens `main.aspx?appid=|appname=…&pagetype=entitylist|entityrecord&etn=` in the same app (Ctrl: a new tab); favorites (5) and recent (5) per environment in `dynaboost.anyTableFavorites` / `dynaboost.anyTableRecent` |
| System jobs | action | Dynamics apps; maker portal in an environment | `asyncoperation`, view "All System Jobs" |
| Clear cache | action | every site | `clear-cache.js`: what the site keeps in the browser, by kind (IndexedDB, local storage, session storage, HTTP cache and Cache Storage, service workers) with what each holds now; cleared by `chrome.browsingData.remove` with `origins` = the page's own address (`background.js`, `DB_CLEAR_SITE`, only DynaBoost's sites - `CLEAR_SITES`; never cookies; the maker portals keep their MSAL sign-in in local / session storage, said in the window) and `sessionStorage.clear()`, then `tabs.reload` with `bypassCache`; the choice in `dynaboost.clearCache` (`what`, `ask`) - at once when set, never on a form with unsaved changes (`DynaBoost.formDump.context`); the window any time from the pencil on the tile (`settings` in `register`: a pencil in the tile's corner, shown on hover) |
| Time saved | panel header | every site | Gold capsule (`src/time-saved.js`): the number, then its unit in gold - S, M, H, D, MO (30 d), Y; below 10 one decimal, rounded down; a new value rolls in from below and the frame lights up; tooltip with the exact time, uses and top tools. A tool calls `DynaBoost.saved(id)` once it has done its work (`DynaBoost.saved(id, action)` for an action with a time of its own, `SAVED['id:action']` - Edit journey's copy and save, Open workflow's XAML save) (or `countClick: true` for a switch counted per click); `background.js` holds the seconds per tool (`SAVED`) and adds the uses up in `dynaboost.saved` (written once a second at most, one write at a time); `dynaboost.savedSeen` is what a panel showed last, so the next one rolls on from there. Also on the help page, last in its header, with "saved" |
| My shortcuts | panel section | every site | Up to 6 shortcuts (3, then 3 more) to solutions (gold) and apps (blue, `db-slot-app`); one per solution (environment + solution id) or app (app id); an app's address: a model-driven app `https://{org}/main.aspx?appid=`, a canvas app the player (`appOpenUri` when the portal's app list gave it, else `apps.powerapps.com/play/e/{env}/a/{id}`); pinned from an open model-driven app (names from `appmodules` and `RetrieveCurrentOrganization`), from a solution - its apps from `solution-apps-hook.js` (the portal's `msdyn_solutioncomponentsummaries`, types 80 and 300; the solution from the row or the query's filter) and, for model-driven apps, from the list on the page (`appsOnPage`: a row of type Model-Driven App, its unique name - opened as `main.aspx?appname=`, the host from the environment list) - with a ticked row pinned at once, else a small list (`.db-pick`) of what of the solution and its apps is not pinned yet (one left: pinned at once); one app is one shortcut however it was found (`sameApp`: id, address, or kind + environment + name); ✕ removes at once; or from a pasted link; a model-driven app's third tool, Open in App designer (`designer`): `DB_ENV_APP_SOLUTIONS` - `background.js` `appSolutionsHere` in a tab of its environment (`runInEnvironment`, as Compare's reads): the app by id or `uniquename`, `RetrieveCurrentOrganization`, `solutioncomponents` type 80 - a list (yours, Default, managed) whose row opens `make.powerapps.com/e/{env}/s/{solution}/app/edit/{app}` (`solution-pins:designer` in Time saved); `chrome.storage.sync` (`dynaboost.solutionPins`), fold state in `chrome.storage.local` |
| Edit screen code | action | Studio, with View code open | `canvas-code-hook.js` (Studio iframe, page world) reads View code and the path to it in the tree; the editor keeps that target and compares the code with what Studio has (as loaded / last applied) control by control (`parseTree`, `planOps`): ops of delete, replace (in its old place), add (beside its neighbour in the code; the side read from the variant, the tree or where Studio pasted), clear - each in one parent, reached by opening only the branches on its path (the tree's search or a budgeted look when the path is unknown); new code asks where it goes (`where`: the row chosen in the tree - its roving tabindex - and the screens); answers with `alive` every 3 s; checks tabs, indentation, duplicate names, a colon in a formula; Versions in the tab per code loaded (as loaded + 5 applied) |
| App checker report | action | Studio | `canvas-check.js` asks `canvas-check-hook.js` (Studio frame, page world; a frame keeps the copy it loaded with, so after an update the newest is put in from `background.js` - `DB_STUDIO_HOOK` - and takes over, the older standing down by `VERSION`; none answering: reload Studio): it opens the App checker pane (the stethoscope) if closed, goes into each category with a count, opens every group (`aria-expanded`), reads each issue's lines (rule, where - `Screen > Control.Property` - and what the pane says; severity from icon names and labels), and for Formulas / Runtime clicks each issue and reads the formula bar's Monaco (reached through the React tree): the formula, the property, and each problem from View Problem's widget (`editor.action.marker.next`, else the squiggles), with the range and code of its squiggle (`squiggly-error|warning|info` decorations) - the tab draws the formula with line numbers and a wavy line under each problem's code, numbered as the list, and the Markdown quotes that code; back to the list after. A tab: by category (chips), Copy (Markdown), Download JSON / CSV; read fewer than the pane counts, or no pane: a note and Copy layout - tags, roles, classes, text lengths, Studio's own words only |
| Expand tree | toggle | Studio, Tree view | Closes exactly what it opened |
| Edit flow | action | a flow: details, designer, run (also framed in make.powerapps.com) | Extension page `src/flow-editor.html`; calls go through `flow-edit-hook.js` with the portal's own sign-in; a flow made new in the designer keeps `.../flows/new/...` as its address after the save, so the hook passes on the id its save gives (a PATCH / PUT of `.../flows/{id}`, or the answer to the POST that created it - not a read, which may be another flow) and Edit flow shows for that address (`dynaboost-flow-saved`; `DynaBoost.refresh()` also tells the page's panel when in a frame); `checkFlowErrors` / `checkFlowWarnings`; re-read before PATCH; backups `dynaboost.flowBackups` (5 newest of all flows, 14 days, shown for this flow in this environment); Versions in the tab's `sessionStorage` (original + 5); solution flows with drafts: the Flow / Power Platform APIs see the published flow only (a never-published one is "Entity 'workflow' ... Does Not Exist", 0x80040217), so the hook also keeps the designer's Dataverse sign-in and reads the draft with `MSCRM.IncludeUnpublished` - a never-published flow opens as its draft, a pending draft is marked, without the page's Dataverse sign-in the draft is read in a tab of the flow's environment (`DB_DV_FLOW` in `background.js`: an open tab, or one opened in the background and closed; host from `dynaboost.environments`, else `dynaboost.orgHosts`; only `src/flow-editor.html` may ask), not found is not marked; Save to flow looks for a draft again at every save - started with the checks, not after them (status: Checking for an unpublished draft…, with the host when it is read in the environment's tab), not found saves as it is, with a draft asks, publishes it (in the page or that tab) with `PublishComponent?ActivateFlowOnPublish=<on as it was>`, then saves (connection references taken from the published flow unless edited); a save refused for a draft (`ActiveUnpublished` or 0x80040217) that it cannot publish asks once - OK copies the code, keeps it as a backup labelled "Your edit, before publishing", focuses the Power Automate tab and closes the editor without the unsaved-edit question; Cancel stays; a step still working shows `DynaBoost.status` busy in the status line, and from 3 s on how long it has taken; Connections (`src/flow-connections.js`): each `connectionReferences` key with what it runs with and the steps using it, Change / Add a connector from the environment's connection references (Dataverse `connectionreferences`, in the page or a tab of the environment - `DB_DV_FLOW` op `refs`) and connections (the Power Apps / Flow API reads the portal has shown, plus the lists the portal itself loaded, kept by the hook - op `connections`, read only), written into the JSON |
| Export run | action | a run | Data from the portal's own run response (`flow-run-hook.js`); large payload links fetched 6 at a time; a body behind its own link (`bodyContentLink` and other `*ContentLink`) fetched too, up to 20 a batch; loops (Apply to each, Do until): each repeated action's iterations from `.../runs/{run}/actions/{action}/repetitions` (`flow-edit-hook.js` op `repetitions`, the page's own sign-in, Flow API else Power Platform API, `nextLink` pages followed, up to 100 an action - a loop read only in part says "5000 of 8000 iterations", in Where it failed too, and `read` / `readNote` in the JSON), grouped by loop and iteration (`repetitionIndexes`; nested: the innermost loop, numbers `2 › 3`, its own section after the loop it is in); a loop that ran more than once gets a strip of iteration numbers (Failed / All, the failed first), ← →, Copy iteration and Copy failed iterations (`flow-run-export:iteration`, 900 s each in Time saved, as an export), a loop that ran once just its actions; payloads: 150 links before the tab opens (failed iterations first), up to 400 in the background, the rest when an iteration is opened; Copy everything / Download carry `loops` with every iteration (a note when some were left out); if the iterations cannot be read, the loop's actions show once, as before, with a note; Where it failed (`failureOf`): the failed steps that are not `ActionFailed` cascades - inside a loop the action once, with the iterations it failed in (links to them) - with code, HTTP status, operation, retries and the messages found in the response body (`detailsOf`), also in the JSON as `failure`; Records column (`findRecords`; each record opened counts `flow-run-export:record` in Time saved): rows by `@odata.id` / `@odata.type` / `@odata.context` and their key, lookups (`_x_value` + lookuplogicalname, system ones left out), an action's `entityName` + `recordId`, `@odata.bind` - each once with its steps, linked as `main.aspx?pagetype=entityrecord`, with the `appid` last seen in that environment (`dynaboost.lastApp`, kept by `core.js` on Dynamics pages); host from the rows, else `dynaboost.environments` |
| Expand all steps | toggle | designer and runs | Outermost toggle of a nested chain only; skips the Office shell (`o365sx`), menus, combo boxes, card menus and DynaBoost's own UI; a pass at most 250 ms after the page changes (not put off at every change - a moving mouse stalled it); off closes what it opened newest first, then - as the designer draws steps anew and leaves out those off screen - finds them again by `keyOf` (the step's `data-id` / `data-automation-id` / `data-testid` and the toggle's label without Expand / Collapse...) and closes them as they show up open, for 10 minutes on the same page |
| Form as JSON | action | record form | `form-dump.js`, Logic strip `form-logic.js`, Commands `form-commands.js` (`RetrieveEntityRibbon`, `appaction`); Xrm read by `form-dump-hook.js` (also the business process flow: `Xrm.Page.data.process` - stages, steps, the active stage, `getActivePath()`; its fields are not in formxml); the process's branches from its row (`workflows(id)` `xaml`, `form-bpf.js`: StageComposite / StepComposite, each stage in an EntityComposite with its steps (names from `StepLabels`) and then its ConditionSequence - ConditionBranches side by side, each `SetNextStage StageId`, the one on `True` = otherwise; conditions (EvaluateCondition / EvaluateLogicalCondition) in words; `NextStageId` for stages without a branch (`next`); parts not understood listed as `notUnderstood`) under the bar and in the JSON (`layout.process.branches`, `process.definition`); a stage off the active path dashed (`notOnPath`); Copy in a web resource's code window; Edit on a field (`form-field-edit.js`): its saved value in a window of its own - also a column not on the form - from the column's whole definition (`Attributes(LogicalName=...)`: type, MaxLength, Min/MaxValue, DateTimeBehavior, Targets), written with PATCH and `If-Match: *`, a lookup by `<nav>@odata.bind` (`ManyToOneRelationships`) and emptied with `DELETE .../<nav>/$ref`, its records listed at once (`statecode eq 0` where the table has it, by the primary name, 50, narrowed by `contains`), Status Reason as every reason under its status (`statecode` and `statuscode` in one PATCH when the status changes; Edit on Status opens it), read back and put in the rows and the JSON; read-only columns (calculated, rollup, formula, `IsValidForUpdate` false) say why; the process bar on top of the Form view (a stage opens in place; Edit in... and the table's other BPFs - not in Automations); the JSON: `about`, then `layout` (the form at a glance, `layoutOf`) before the full header / process / tabs / footer, `alsoInProcess` / `alsoOnForm` on a column in both, short objects on one line (`prettyJson`); On form / Not on form / All columns (with counts; Not on form adds the Not on this form section to the Form view and its nav entry, and is off when there is nothing more to show) and Filter (a window of chips with counts: type group (`typeGroup`), custom or system (`IsCustomAttribute`), required / hidden / read-only / has a value / empty; any within a group, all across; picked ones as chips) - one pass with the search box (`apply`, on its input event, so the process bar follows), sections, tabs and nav entries left empty hidden |
| Compare | action | a record form | `env-compare.js`: one dialog (From → Compare: form and table, or record → With) - the form and its table, or two records, here and in another environment, read by `DynaBoost.formDump.read` (the same code as Form as JSON); the other side in a tab of that environment (`background.js`: one opened in the background and closed as soon as the reads are done - `DB_ENV_DONE` - after DynaBoost's own question unless `dynaboost.askBackgroundTabs` is off); the environments from the maker portal's own answer (`env-list-hook.js` in the page, its cache as a fallback; `dynaboost.environments`, names and addresses), the read stoppable (`DB_ENV_CANCEL` closes its tab); table and form by name, else a list to pick; logic matched by its name; Form / Columns / Logic, only differences, system fields hidden; across environments a lookup matches by its name |
| Edit form | action | record | `/e/{env}/s/{solution}/entity/{table}/form/edit/{form}`; the tab opened on the click ("Opening the form designer…", status icons) and sent on with `location.replace`, so never a blocked pop-up; the solution: the first of `solutioncomponents` (type 60) - pinned in My solutions, else unmanaged, else the Default Solution - no list (`openDirect`); a problem is said in the tab |
| Edit view | action | list | `/e/{env}/s/{solution}/entity/{table}/view/{view}`; the view from `viewid` in the address (a subgrid's list, a picked view), else the table's default public view (`savedqueries`, `isdefault`, `querytype` 0); a personal view (`viewType` 4230) is refused; opened as Edit form (`openDirect`, type 26) - no list |
| Copy view columns | action | make.powerapps.com: a table (`/entities/{MetadataId}`) or a view's designer (`/e/{env}/s/{solution}/entity/{table}/view/{view}`) | `view-columns.js`: the table's system views as the designer has them (`RetrieveUnpublishedMultiple`; `querytype` 0, 1, 2, 4, 64 - other kinds shown, left alone); the source's `layoutxml` cells written to each target's, and the fetchxml's attributes with them - a related column's `link-entity` found or added as an outer one, links that filter and (unless asked) the sort left as they are; Copy filters: the source's filters and the links they need, each view keeping its own `statecode` / `statuscode` conditions (one with none takes the source's) and its `isquickfindfields` filter; each filter in words from the table's metadata and its choices' options; `PATCH` (not published) - Publish (`PublishXml`, the table), Designer links; Rename (`PATCH` name) and Duplicate (a public view: `POST savedqueries` with the source's `layoutxml` and `fetchxml`, named "... (1)" - the next number free); `AddSolutionComponent` (26) into the solution in the address unless the table is in it whole; Versions (as opened, the last 5 Applies) and backups `dynaboost.viewBackups` (5 newest, 14 days, this table in this environment); Undo. The calls go in batches to a tab of the environment (`background.js`, `DB_ENV_API`: only its calls, each with its method; a tab of its own opened in the background, closed once the tool says it is done - `DB_ENV_DONE` - or 12 s after the last batch); the environment in the address checked (`RetrieveCurrentOrganization`) |
| (classic designers) | page-world fix | Dynamics 365: `main.aspx?pagetype=dashboardeditor` / `formeditor`, `/tools/...` | `classic-designer-hook.js` (MAIN world, `document_start`): opened from make.powerapps.com, the designer's `window.opener` is another site; its save routine reads `opener.AppDesignerCallback` after a save, the browser throws (cross-origin) and the designer saves no more - the opener is swapped there for a same-site stand-in with that callback (a same-site opener is left); for a new dashboard - no `formId` yet - the callback gets the id its first save made and reopens the designer on it, or every save would make one more record |
| Copy data | action | make.powerapps.com: any page of an environment (`/environments/{env}/…`, `/e/{env}/…`); on a table, that table. A model-driven app: a list (its table and system view) or a row's form (that row, ticked - `DynaBoost.page()`) | `copy-data.js`: rows of a table from the environment you are in to another one, each with the same id (`PATCH {set}({id})`, `If-None-Match: *` for a new row, `If-Match: *` for one that is there - only the columns that differ); the rows of a public view (its fetchxml, the first 500) or all; both sides read by id, 25 a call; columns from `EntityDefinitions` of both environments (valid for create / update there too; no file, image, party list, calculated or rollup column, no created / modified); a lookup kept when its row is there (same id) or made in the same go; `systemuser`, `team`, `businessunit`, `transactioncurrency` found by key (Entra ID or `domainname`, name, ISO code); what a row points at listed under it (ticked or opened) with its state there, a missing one copied too when ticked - by row (`bring`: `table:id`), theirs under it in turn, or all of a row's at once; a row not there by its id but there by an alternate key (`Keys` of the other environment's table, plain columns) is "there under another id" (`alias`): never made, a lookup bound to that row; the columns as picked in Columns (`COLS_KEY` `dynaboost.copyDataCols`: table -> column -> `new` (written to new rows only, not compared) | `skip` (not compared, never written - the owner left out: yours); `@status` the rows' status; Always where not there; `modeOf` / `setModes`; the owner of a related table follows the copied one's) - search by label and schema name, filters (copied, new rows only, not copied, differ - counted from the rows there as if all were copied), Tick all / Untick all, Shift for a range; the Owner select (the same user by key, the same user for new rows only, me) and Copy status are its shortcuts, a write refused for the owner's rights (`OWNER_REFUSED`) made again without the owner; the list filtered by owner and by `modifiedon`; ordered so that a row goes after the rows it points at, a ring's lookups after; rows named inside a text (a journey's messages and segments in its definition): the GUIDs in String / Memo columns counted as the rows are read (no call) and, when a row is ticked, asked for in the source the quick way - the tables known from the start (`SEEDS`: a journey's emails, text messages, segments ...), the ones the text names or whose name is in the key before an id, and the ones found before (`dynaboost.copyDataNamed`: table -> `{ t: tables, d: searched everywhere once }`, names only) - 40 ids a call, up to 400 ids; the first time for a table (`d` not set) the other tables with its prefix are searched by itself, 20 calls at a time, with Stop searching; after that the rest is "not recognised" until Search every table; never intersect, virtual (`DataProviderId`) or shadow tables - analytics, logs; kept as links without a bind (ordering only); one settle at a time, the list stays usable; Copy status off for `msdynmkt_` tables at first; a row not active is made, then set to its status; Undo: rows made deleted, rows changed put back (in the tab only - nothing of the rows in storage); every call through `background.js` `DB_ENV_DATA` (GET of a table or its definition, PATCH / DELETE of one row by id) in a tab of that environment, as Copy view columns |
| Edit table | action | record, list | `/environments/{env}/solutions/{solution}/entities/{MetadataId}` (the short `/e/.../entity/{name}` form does not open a table); the table's `MetadataId` from `EntityDefinitions`, its solutions from `solutioncomponents` (type 1); the one unmanaged solution holding it, or the one pinned in My solutions, opens at once (a blocked pop-up falls back to the list); otherwise a dialog over the page lists them - yours, pinned on top, then the Default Solution, then the managed ones folded away; the tab it opened unfolds the solution's Objects tree down to the table - a note in `chrome.storage.local` (`dynaboost.tableReveal`: environment, MetadataId, display names), read once, ignored after two minutes or on another page; Tables found by its words (several UI languages) on something with `aria-expanded`, a tree first, opened as the keyboard opens a tree item (→), else by its chevron or toggle button - never by its name, which goes to the list of tables; the table by a link to its MetadataId, else its display name, logical name or plural, the first after Tables; scrolled into the middle of the pane (only the pane scrolls) and focused unless you are elsewhere; waits up to a minute for the tree and 20 s for the tables; a click or key of yours stops it (`src/features/form-editor.js`) |
| Find field | keys and magnifiers, in Settings | record forms (`DynaBoost.page()`: `entityrecord`) | `find-field.js`, no tile: its keys (`dynaboost.findField`: `{ on, keys, panel, formMag }` - the form's magnifier off unless `formMag` (the old `form` not read: off for everyone from 2.45) - Ctrl+Shift+F, a magnifier in the panel's Record bar through `DynaBoost.ctxActions`, a slim handle on the form's right edge) open a search box; the form's fields read once per open from `form-tools-hook.js` (op `fields`), matched by label or logical name (also without the publisher prefix) - exact, starts with, contains; Enter: op `goto` shows a hidden tab / section / field (that one only, `setVisible(true)`), opens the tab, focuses the control and rings it gold; a toast says where it is and what was shown |
| Logical names | toggle | record forms | Badges drawn by `form-tools-hook.js` (page world, Xrm) |
| Record history | action | saved record | `record-history.js`: audit rows (`audits`, who/when/attribute mask → columns by ColumnNumber) + `RetrieveAuditDetails` per change for old/new values, read as cards come into view; filter field/who/text; Copy Markdown, CSV |
| Last change | toggle | record forms | `record-history.js` reads the newest 500 audit rows, the last change per column; badges drawn by `form-tools-hook.js` (`changes` op): old → new value on the badge (who · when until the values are read), a card on hover with who, when, called by, the values whole and the count; click → Record history on that field; re-read after a save (addOnPostSave) |
| God mode | toggle, remembered | record forms | `form-tools-hook.js`; a MutationObserver keeps it unlocked; on until switched off (Clear cache switches it off - `DynaBoost.toggle` in `clear-cache.js`, said in a message before the reload and, from a mark in the tab's session storage, after it) - each new record opened up as it comes, a reload asks again - until the helper answers (a page loading with nothing cached keeps it waiting for seconds), and when the helper says it has just come in; gold 4 px frame + top tab (× = off); reasons from attribute metadata (SourceType, IsValidForUpdate, IsSecured) |
| Copy record | action | saved record | Values from the open form (the form's attributes, `getValue()`); creatable columns from `EntityDefinitions` (IsValidForCreate, no autonumber), cached per session; hand-off to the new tab via `chrome.storage.local` `dynaboost.copyRecord` (1 minute) |
| Impersonate | toggle, this tab | `*.crm*.dynamics.com` | A `declarativeNetRequest` session rule per tab (id = tab id): `MSCRMCallerID` on `xmlhttprequest`, `requestDomains` and `initiatorDomains` = the org; state in `chrome.storage.session`; tabs opened from it inherit it; `WhoAmI` with the header before anything changes (the privilege); after the reload and on every load while it is on, `asWhom()` - the user row "that I am" (`systemusers?fetchXml` with `eq-userid`), since `WhoAmI` names the caller in some environments: their row = confirmed, yours = it did not take, a refusal "has not been assigned any roles" = the user has no security role there - the label wears **No security role** and a message says it (once per user, tab and answer, `dynaboost.imp.seen`), `WhoAmI` as before when the data will not say; the SOAP endpoint (`/XRMServices/2011/Organization.svc` - a dashboard's charts ask it) does not read the header: `impersonate-hook.js` (the page's own world, every frame, `document_start`) puts `<CallerId>` into the header of each envelope the page sends there by XMLHttpRequest or fetch, told who by `tellPage` - `data-dynaboost-imp` on `<html>` ('' = you), sessionStorage `dynaboost.imp.caller` for the next load (a hint: the file is at work before the first request, which waits for the answer; without it nothing of the page is touched), the event `dynaboost-imp`; favorites `dynaboost.impFavorites` (3) and recent `dynaboost.impRecent` (5) per host; blue 3 px frame + bottom label |
| Plugin traces | action | Dynamics apps | `plugin-traces.js`: `plugintracelogs` by CorrelationId - the list without `messageblock` (100 a page, `odata.maxpagesize`), an execution's entries with it; filters as OData `$filter` (time, `primaryentity`, `typename`, `exceptiondetails ne null` or the error phrases in `messageblock`, `contains`), a solution as `pluginstepid` / `typename` `In` (its components 92 and the `plugintypes` of 91); By plugin as aggregate FetchXML; step names from `sdkmessageprocessingsteps`, jobs from `asyncoperations` by `correlationid`; `organizations.plugintracelogsetting` read and, after a question, PATCHed |
| Open workflow | action | classic workflow | Steps and XAML views; PATCH only a draft, unmanaged definition row; the original downloaded first; conflict check; Versions in the tab (original + 5); closing with an unsaved edit asks |
| Edit journey | action | real-time journey | Draft only (`EDITABLE_STATUS`); ETag; backups `dynaboost.journeyBackups` (5 newest of all journeys, 14 days, shown for this journey in this environment); Versions in the tab (original + 5); JSON that does not parse: the message names line and column and the reason in plain words (`whereBroken`: a line break inside a text, a curly quote, a look-alike space, cut short), a click on it goes there; pasted JSON that parses only once the non-breaking and zero-width characters between its values are cleaned goes in cleaned (`tidy` - nothing inside a text is touched); a whole journey pasted over everything goes in formatted - and one pasted with nothing marked where it cannot stand takes the place of everything; text the editor puts in itself is set straight into the box (`put`, with its own Ctrl+Z - `execCommand('insertText')` takes seconds for 100 KB); after it or Format the view is at the start of the text; text after a whole journey is named as that, the click marks it. In `code-view.js` the editor draws a line over 3000 characters plain, as the read-only views do |
| Copy work item | action | ADO work item | REST API; Markdown with content only; a test case's `Microsoft.VSTS.TCM.Steps` (XML: `step` with two `parameterizedString`, `compref` for shared steps - those items read too, three deep) as a table `# / Action / Expected result`, `LocalDataSource` as Parameter values; images as numbered placeholders; with images both buttons copy the text - "Copy without images", or "Copy with images", which also saves them (one ZIP for several); the tile pulses while it reads, the answer folds down under the list like Say thanks; with images nothing is copied before a button is clicked (6 s); only a failure goes to the bottom |
| Expand items | toggle | ADO taskboard and backlogs | Items you opened yourself remembered per sprint (30 sprints); backlogs through "Expand one level" |
| Expand wiki tree | toggle | ADO wiki | Paced (500 ms), rows keyed by `aria-labelledby`; closes only what it opened |
| Copy wiki tree | action | ADO wiki | `src/features/wiki-tree.js`: `{project}/_apis/wiki/wikis/{wiki}/pages?path=/&recursionLevel=full&includeContent=false` (7.1, else 6.0), the wiki from the address (none: the project wiki from `_apis/wiki/wikis`), `?version=GB<branch>` read at that branch; sorted by `order`; copied at once as a Markdown outline of titles (`panelResult` card: Copy paths, Download - a .md with `remoteUrl` links, Open tab - fold / open / find, Alt+click a whole branch, the page in the address marked); the card as Copy work item's: waits 6 s (longer under the pointer), a clicked button says ✓ Copied / Downloaded / Opened with the others off and the card goes 1.5 s later, a failure stays 9 s, a refused clipboard is "Clipboard blocked" with Copy again |
| Blur data | toggle | any page | One stylesheet (`html.db-blur`), there only while on - inputs, gridcells, comboboxes, lookup chips, field controls (quick views, header), the record title, whole timeline entries with what sits beside them (an opened record card); Alt + hover reveals one; remembered |
| Laser pointer, Spotlight | keys, in Settings | any page | `presenting.js`, no tile: set in Settings (section Presenting) - each a switch and its own keys, kept in `dynaboost.present` (`{ laser: { on, keys }, spot: { on, keys, r } }`, `r` 50-420); while on, its keys turn it on and off on any page (top window, capture phase), and a change in Settings is taken at once (`storage.onChanged`). Laser: a dot and a CSS-sized canvas trail, `cursor: none`. Spotlight: one element with a 200vmax box-shadow, centred by its margins so it closes in from the whole screen (0.55 s) and opens out when off (0.2 s); Alt + wheel sizes it (saved); Shift on its own frames the field or section (held 180 ms, never the Shift of its keys); Esc ends it |

Azure DevOps tools work on `dev.azure.com/{org}` and on the older
`{org}.visualstudio.com` (not code., marketplace. or app.vssps.).

Power Automate tools also work in make.powerapps.com when a flow is opened
from a solution (`/objects/cloudflows/…`): Power Apps shows it in a frame from
make.powerautomate.com (`…/widgets/manage/…/flows/{id}/…`). DynaBoost runs in
On SharePoint (`{tenant}.sharepoint.com`) DynaBoost loads only its panel (a
lighter list of its own in the manifest, the same in `background.js` for open
tabs): the record bar shows the list or document library the page is in -
its root from the address (`/Lists/<name>/…`, `<library>/Forms/….aspx`, or
`?List={id}` on a settings page) and its id and title from one
`_api/web/GetList` GET with the page's own sign-in, kept per root while the
page is open; a click copies the id.

that frame without a panel of its own, tells the page's panel which tiles work
there, and the panel passes clicks to it - through the extension's background,
never through the page. A frame that does not get DynaBoost from the manifest
gets it from the background (`chrome.scripting`) as soon as it appears.

## The panel

- Only the tiles that work on the current page are listed (`hosts`, then
  `when()`); "Show all" in the footer lists the rest, dashed and grey, under
  "On other pages". Grey means one thing only: not on this page. The
  Automatic switches (`group: 'Automatic'`) have no tile: they register and
  run as before, and are set in Settings, each acting only where its tool
  works.
- The gear in the header opens Settings (`openSettings` in `core.js` ->
  `DB_OPEN_SETTINGS`): one tab, brought to the front when it is open.
- The pencil in the footer arranges the panel: tiles move within their
  section, sections by their name, with their tiles (drag, or the arrow
  keys) - never a tile into another section, and never above My shortcuts.
  Each site keeps its own order (`dynaboost.layout`:
  `{ v: 2, sites: { dynamics | powerapps | powerautomate | devops | sharepoint: { groups, tiles } } }`,
  two full lists each; the single `{ groups, tiles }` of 2.39.48 is where
  every site starts). A move does what it shows on every page of the site:
  to the top - first, to the bottom - last, else right after the one shown
  above it. A section or tile not in the lists yet (new after an update)
  comes after the one it follows by default. Reset order resets this site.
- A section's name folds it, with My shortcuts' chevron (the fold of Say
  thanks: `grid-template-rows` 1fr / 0fr). Folded, it shows how many tiles
  it holds and how many of its switches are on. The folded names are kept
  for every site (`dynaboost.folded`); arranging opens them all, Done folds
  them back.
- Beside the pencil, in one capsule with it: the tools as tiles or as a
  compact list (`dynaboost.view` = `'list'`, one choice for every site and
  tab; `#dynaboost-root.db-list`). The list: two to a line, every row 42 px
  - icon, name on up to two lines (a smaller type first, `equalTiles`), the
  switch or settings pencil on the right; arranging works the same (arrow
  keys move by two).
- Action tiles run once and close the panel. Toggles show a small switch
  (grey off, blue on, with a gold underline) and survive a reload, unless
  they are `session` toggles.
- The context strip under the header shows the id of what the page is about
  (record, table, flow, run, solution, work item, pull request, build), read
  from the URL; click to copy. The line under it (a record's table, a run's
  flow) copies at a click too and turns green by itself; text marked with
  the pointer is left alone, so a part of either can still be copied.
- The Dynamics 365 page - record, list, table, view - is `DynaBoost.page()`
  (`{ type, etn, id, viewId, viewType }`), and every tool asks it, never the
  address: `src/page-hook.js` (page world) tells the app's own
  `Xrm.Utility.getPageContext()` with the address it was read at, and that
  wins for that address; else the URL. A multisession app (Customer Service
  workspace and the like) keeps one address for every session, so the record
  you see is known only from the app; the panel follows a session switch as
  it follows a new address. Labels are looked for on the form you see
  (`form-tools-hook.js`) - the other sessions' forms stay in the page, hidden.
- Light / dark: Appearance in Settings - Light, Dark (`dynaboost.theme`:
  `{ mode, fixed: true }`, always that mode) or Auto (no key: the browser's
  `prefers-color-scheme`, and a portal set to dark). A choice kept by the
  moon of earlier versions (`{ mode, browser }`) holds until the browser's
  mode changes. Dialogs over the page and every tab DynaBoost opens follow
  the panel.
- (i) opens the help page. The panel hands it the tiles' names, icons and
  sections (`dynaboost.helpTiles`), the ids of the tiles of the current page
  and the kind of page (`&page=Dynamics 365 · Record`, `pageKind()`).
- Report a bug / Suggest an idea: two Tally forms (`FORMS` in
  `src/code-view.js`, `DynaBoost.feedbackUrl(kind, { section, tool, page })`)
  with hidden fields `version`, `browser`, `section`, `tool`, `page` - the
  section preselects "Where in DynaBoost?". Pills in the help's header (the
  section when the page's tiles share one, the tool when there is one), small
  round icons beside Rate DynaBoost in every tab's header (`themeTab`), and
  Report this bug in a tab's error (`tabError`, with the tool and its
  section). The forms' section list follows the panel's sections: a new
  section goes into both forms too.
  After an update (`onInstalled`, also a reload of a copy from a folder)
  `background.js` sets `dynaboost.whatsNew` to the new version: the (i)
  wears the heart's gold dot and its tooltip says so, and its next click
  opens the help at What's new (`&news=1`) and clears the key - the dot goes
  in every tab until the next update. A new install has no dot.
  The same update sets `dynaboost.tour`: the next panel opened shows the
  tour of what is new (`TOUR` in `core.js` - a few of the release's tools,
  each `{ id, title, text, where }`): the panel dims, the tool's tile glows
  in gold beside a bubble (n of steps + 1, Skip / Back, Next); a tool of
  another page is listed for the tour (as Show all), its section opened,
  dashed, with "Not on this page" and where it works; the last one has an ×,
  has a gold card - how many more the release has and a few of them
  (`TOUR.more`: `n`, `chips`, `rest`), a click on it the help at What's new -
  and See what's new for Next. Skip, the ×, See what's new or closing the panel
  ends it and clears the key, in every tab. The tour's tiles wear a gold NEW
  (`dynaboost.tourNew`, `{ v, ids }`) until each is used once.
- The heart in the footer (**Say thanks**) holds the Stripe link (Once) and
  the monthly ones (Monthly - `THANKS.monthly`, an amount a month each with its
  own link and QR code; a switch above the pay button - which stays the same -
  points it and its QR code there, and puts in Crypto's place a row of the
  same size with the amounts to pick and "Cancel anytime"), the
  BTC / ETH / USDC addresses and, quietly at the bottom, Rate DynaBoost (its
  page in the store it was installed from - `DynaBoost.store` in
  `src/code-view.js`: the manifest's `update_url` (Google's or Microsoft's),
  for a copy from a folder the browser) and the author's LinkedIn - the `THANKS`
  constant at the top of `src/core.js`. The help page's header links to the
  store, the code on GitHub and LinkedIn (`ABOUT` in `src/help.js`); every
  other tab DynaBoost opens gets a quiet Rate DynaBoost in its header from
  `DynaBoost.themeTab` (`src/code-view.js`). The QR code of the Stripe link is made in advance
  with `python tools/qr-path.py <link>` (needs `pip install segno`) and pasted
  into `THANKS.stripeQr` (the monthly link's into `THANKS.monthlyQr`); each hides itself when its link changes.
- A rating is suggested by a glowing gold dot on the heart: after 15 tools run
  or switched over 3 days at least, and after every update (`background.js`
  sets `news` to the new version), until Say thanks is opened
  (`dynaboost.use`: `{ since, n, seen, news }`).

## Install (unpacked)

1. `chrome://extensions` → turn on **Developer mode**
2. **Load unpacked** → pick this repository's folder
3. Open make.powerapps.com or your `*.dynamics.com` environment
4. Click the DynaBoost icon in the toolbar

After a `git pull`, click ↻ on DynaBoost in `chrome://extensions`. Tabs that
were already open get the new scripts on the first click of the icon.

## Structure

```
manifest.json
background.js            toolbar icon, frame relay, Impersonate's header rules, help and Settings tabs
src/core.js              feature registry, toggle state, the panel, DynaBoost.page()
src/keys.js              keys a user sets (panel, Find field, the pointers): written, shown, checked
src/page-hook.js         the page the Dynamics app shows (page world), for DynaBoost.page()
src/code-view.js         code as in VS Code (every editor and preview), DynaBoost.tabCss / themeTab
src/theme-table.js       tab colours in light and dark (generated by tools/theme-vars.py)
src/flow-editor.html     Edit flow's editor (an extension page) + src/flow-editor.js
src/help.html            the help page (an extension page) + src/help.js
src/settings.html        the Settings page (an extension page) + src/settings.js
src/season.js            the Christmas look (on until a release turns it off, a switch in Settings): a layer over the panel and the tabs
src/panel.css            the panel, dialogs over the page, toasts, page frames
src/features/            one feature, one file
icons/
store/                   Chrome Web Store listing, privacy policy, promo tile
tools/                   qr-path.py, theme-vars.py + theme-dark.json
```

## Adding a feature

1. Create `src/features/my-feature.js`:

```js
(function () {
  DynaBoost.register({
    id: 'my-feature',          // storage key - never change it after a release
    name: 'My feature',        // tile label, two short words at most
    group: 'Navigation',       // section heading in the panel; 'Automatic' for a switch set once and left on - no tile, set in Settings
    hint: 'What it does',      // tooltip, a few words
    icon: '<svg viewBox="0 0 24 24">...</svg>',
    hosts: ['make.powerapps.com'],                     // which sites
    when: () => /\/canvas\//.test(location.pathname),  // which pages (optional)
    // a Dynamics 365 record: when: () => DynaBoost.page().type === 'entityrecord' - never the address
    type: 'toggle',            // 'toggle' or 'action'
    defaultOn: false,          // toggles only
    onEnable() { /* start */ },
    onDisable() { /* clean up */ }
    // an 'action' gives onRun() instead of onEnable / onDisable
    // settings() { ... } - a tool with settings: a pencil on its tile, shown on hover
    // hidden: true - no tile anywhere: a tool its own keys or buttons start (Find field), set in Settings
    // preview: true - a tool still being tried: Preview on its tile and in its tooltip
  });
  // A small button of the tool's own in the panel's Record bar, left of the copy button,
  // drawn while show() is true (asked at every render; DynaBoost.refresh() draws again):
  // DynaBoost.ctxActions.add({ id: 'my-feature', icon: '<svg ...>', title: 'Tooltip', show: () => true, run() {} });
  // The Settings tab, at one setting (its id): DynaBoost.openSettings('my-feature');
})();
```

2. Add the file to the first `content_scripts.js` list in `manifest.json`
   (after `core.js`). `background.js` reads that same list, so there is no
   second copy to update. A Power Automate feature that should also work in
   the flow frame of make.powerapps.com gets `inFrames: true` and goes into the
   short `…/widgets/*` entry as well.
3. Describe it for users in `src/help.js`: an entry in `SECTIONS` (where,
   what, one line per fact; a fact starting with `!` is a limit) and its name
   in `NAMES`. An Automatic switch, or a `hidden` tool, also gets its line in
   Settings (`AUTO` and `SECTIONS` in `src/settings.js`: a title, what it does
   in a few plain words, Learn more at its help entry) and the kind `set` /
   `set-on` / `set-keys` in the help (Open in Settings on its entry).
4. Reload the extension in `chrome://extensions`.

`onDisable` has to undo everything `onEnable` did - DOM, observers, timers.
It also runs when DynaBoost is updated while the page is open: the copy
running there is cut off from the extension and steps aside for the new one,
which the background puts into the open tabs. A `chrome.*` call a feature makes
outside `onRun` / `onEnable` (a timer, a click handler) checks
`DynaBoost.alive()` first, and a feature file that uses `chrome.*` at all
starts with `if (DynaBoost.off) return;` - a copy put in while DynaBoost was
being reloaded has no `chrome.*` and stays quiet. A message to the user goes through
`DynaBoost.toast()`, or into `DynaBoost.toastLayer()` for one with buttons -
both follow the light or dark mode. An action whose answer has buttons sets
`panelResult: true`: the panel stays open, `ui.busy(true)` makes its tile pulse
while it works, and `ui.card({ title, sub, actions })` folds the answer down
under the list the way Say thanks does (with Say thanks open too, it sits above
it) - it goes by itself (`dismissIn`, `done`) and the panel stays open. What
went wrong goes to the bottom with `DynaBoost.toast()`. Between the header and
the footer the panel scrolls as one area, so however much is open, both stay
in view.
Tabs a feature opens get the shared header from `DynaBoost.tabCss` (append it
to the tab's `<style>`) and call `DynaBoost.themeTab(tab)` once the document is
written.

Tile names say what happens, from the user's side - "Export table", "Open
advanced options" - not what the mechanism is called.

### Two colours

Everything ships in light and dark (details in `CONTRIBUTING.md`). In the panel,
colours go through the `--db-*` tokens with twins under
`#dynaboost-root.db-dark`. In tabs, write colours as usual (`#1e6bff`), then
`python3 tools/theme-vars.py` turns them into variables and regenerates
`src/theme-table.js`; a colour without a dark value is listed - add it to
`tools/theme-dark.json`. Light mode stays exactly as written.

### Icons

SVG 24×24, `fill="none"`, `stroke-width="1.6"`. Blue `#3D8BFF` for the main
shape, gold `#E3B04B` for the accent. Always drawn in colour.

## Publishing

Everything for the Chrome Web Store form is in `store/`: texts and permission
justifications (`LISTING.md`), the privacy policy (`PRIVACY.md`) and the
440×280 promo tile. GitHub builds the package whenever `version` in
`manifest.json` changes on `main` (`.github/workflows/package.yml`); the `.zip`
is under **Releases** as `v<version>`. With the store's API keys added (see the
workflow file), the same run uploads the new version to the store.

Before a release: a release with new features carries `version` as
major.minor (`2.39`), the same as its entry in What's new; a later fix-only
release of it is `2.39.1`, `2.39.2` ... A new permission or site needs its
reason in `store/LISTING.md`, and `store/PRIVACY.md` must stay true.
