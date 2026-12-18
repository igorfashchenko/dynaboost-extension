# Chrome Web Store and Edge Add-ons — listing and review answers

Everything below is copy-paste material for the Chrome Web Store Developer
Dashboard. Keep it in sync when features or permissions change.

## Before you submit

1. **Package** – the `.zip` of the Release `v<version>` (built from `main`).
2. **Store listing** – the description below, the five screenshots in
   `store/screenshots/` and the promo tile.
3. **Privacy practices** – single purpose, a justification for every
   permission (table below), remote code: No, the data-usage ticks below.
4. **Privacy policy URL** – `store/PRIVACY.md` of the public repository (link
   below). Keep it true whenever features change: reviewers compare it with
   what the extension does.
5. A new permission can make the review take longer; users are asked nothing
   for `declarativeNetRequestWithHostAccess`.

## Package

`manifest.json`, `background.js`, `src/` and `icons/icon{16,32,48,128}.png`.
GitHub builds it on every version bump (`.github/workflows/package.yml`,
attached to a Release `v<version>`). To build it by hand in PowerShell, from
the repo folder:

```powershell
$v = (Get-Content manifest.json | ConvertFrom-Json).version
Compress-Archive -Force -Path manifest.json, background.js, src, icons\icon16.png, icons\icon32.png, icons\icon48.png, icons\icon128.png -DestinationPath "dynaboost-$v.zip"
```

## Store listing tab

**Name:** DynaBoost

**Summary:** taken from the package - `description` in `manifest.json`.

**Category:** Developer Tools  **Language:** English

**Description** (plain text — paste as is; the store keeps line breaks and
bullets):

```text
DynaBoost – the Power Platform toolbelt for makers, consultants and developers.

Stop clicking through five screens to find out why a field is locked, what runs on save or which flow touches a table. DynaBoost adds one panel to the sites you already work in – Power Apps, Power Automate, Dynamics 365 and Azure DevOps – with tools that answer those questions in one click.

HIGHLIGHTS
• Form as JSON – everything behind a model-driven form in one tab: every tab, section and field (hidden ones too) with its values; the JavaScript libraries and handlers with their code; business rules; plug-in steps, classic workflows, cloud flows and Custom APIs that run on the table; the record's business process flow with each stage's fields; the command bar buttons with their display and enable rules. "Edit in…" opens the right editor in the right solution. Edit on a field changes its saved value in a small window – also a column the form does not show.
• Edit flow – the whole cloud flow definition as JSON in a real code editor. Save runs Power Automate's own error and warning checks, refuses to overwrite a newer version, keeps a backup of every save and your last versions one click back. Connections: what every connector of the flow runs with – a connection or a connection reference, whose, working or not – changed in a click, also to ones the designer will not offer.
• Edit screen code – canvas app YAML with syntax colours and checks, applied back to Studio in one click (Ctrl+Z undoes it) – only what you changed, in its place, so every next edit works as the first.
• App checker report – every App checker issue of the whole app in one tab, with the formula and its problems, to copy or download.
• Impersonate – work as any user of your environment in one tab, side by side with your own – lists, forms and a dashboard's charts as they see them; a user with no security role is said. Favorites and recent users one click away.
• Plugin traces – why a save failed: the plug-in trace log by execution, every step in order with its time, the error on top in plain words, the trace and the system jobs under it. Filter by time, table, plug-in, solution, only errors or text; By plugin counts runs, errors and the slowest; Copy for a ticket or as JSON.
• God mode – every hidden field shown, every locked field unlocked, every required field optional – on until you switch it off.

POWER APPS
• Export table – any grid of the maker portal copied as Markdown or CSV, or downloaded as CSV or Excel.
• Copy data – rows of a table copied to another environment, each with the same id: compared first (new, different, same – column by column), the related rows they point at offered too – by a lookup or named inside a text, as a journey names its messages and segments –, users and currencies found by their own key, and Undo. For the lists a solution does not carry – types, settings, templates. From the maker portal, or from a list or a record in a model-driven app. Columns: tick the columns that go, each Always or for new rows only (a row that is there keeps its value) – kept for the table.
• Copy view columns – in a table or a view's designer: one view's columns on the table's other views in one go, each keeping its own filter – or its filter too, each keeping its Status; every view's filter in words, the changes previewed, saved for you to publish, versions and Undo; views renamed or duplicated in the same tab.
• Open on All – the Tables and Apps pages open on "All" instead of "Recommended" / "My apps".
• Open on Objects – when switched on, a solution opens on its Objects instead of the Overview.
• Open advanced options – the advanced options of a new or edited table or column always open.
• Column defaults – a new column starts without form fill assistance.
• Ctrl+S saves – when switched on, Ctrl+S presses Save in the open panel of the maker portal instead of the browser's "Save as".
• Keep panel position – a column or table panel of the maker portal no longer jumps to its top when you come back to the tab.
• Copy code button, Copy choices button – two switches: a Copy code button over the code of a web resource you edit – the whole code on the clipboard in one click – and a Copy choices button on the Choices line of a choice: number, label and value as a table that pastes into Excel as columns.
• Lowercase schema names – when switched on, the schema name of a new table, column or choice stays in lower case as you type.
• Component names – when switched on, a tab, section or subgrid in the form designer takes its name from its label each time you type or paste it: sec_report_parameters, tab_general.
• Open in classic, Advanced Find, System jobs – one click from where you are.
• Clear cache – on every site DynaBoost works on: what the site you are on keeps in the browser (saved forms and data, page settings, downloaded files), cleared and the page reloaded, when a form or list still shows its old version after a change. Only that site, never cookies. You pick once what is cleared; then it is one click – the pencil on the tile changes your choice.
• Open any table – any table of the environment as a view or a new form in the app you are in, even one the app's navigation leaves out.
• My shortcuts – up to six shortcuts to the solutions and apps you work in, in any environment: pin a solution, an app from it, or the app you have open; a model-driven app opens in the App designer in the solution you pick.
• Expand tree – every branch of the Studio tree view open, folded back when you are done.

POWER AUTOMATE
• Edit flow – see above.
• Export run – a whole run in one readable tab: the trigger and every action with inputs, outputs, timing and errors; every iteration of a loop, the failed ones first, to copy one by one or all at once; a failed run opens with where it failed – the iteration too – and the service's own error; beside the steps, every Dataverse record the run touched, one click to open.
• Expand all steps – every condition, scope and loop open, in the designer and in run history.

DYNAMICS 365
• Classic pages work again – Chrome and Edge took XSLT out (Chrome 158, Edge 159), and the classic dashboard editor, form editor, legacy Advanced Find, classic workflows' conditions, Bulk Record Deletion and report viewer opened empty. DynaBoost gives those pages XSLT back – no administrator rights, no browser policy; on out of the box, a switch in Settings.
• Form as JSON, Impersonate, God mode – see above.
• Edit form – the form designer, one click away.
• Edit table – the record's table in the maker portal, in your solution that holds it; in several, you pick.
• Edit view – the list's view in the view designer, one click away.
• Find field – on a record, type a field's label or logical name and jump straight to it: its tab opens, a hidden field is shown, the cursor goes into it. Ctrl+Shift+F, or the magnifier in the panel – one on the form too, if you switch it on in Settings.
• Logical names – the logical name under every field label, one click to copy.
• Record history – every audited change of a record in one tab: who, when, old and new values; filter by field or person, copy or download.
• Last change – under every field label, its last change from the old value to the new; hover for who and when, one click for the field's whole history.
• Copy record – a new record filled with this one's values; nothing is saved until you save.
• Open workflow – a classic workflow written out in words, and its XAML editable in drafts.
• Edit journey – the definition of a real-time journey (Customer Insights – Journeys) as JSON, saved back in drafts.

AZURE DEVOPS
• Copy work item – the item and its whole comment thread as clean Markdown, with people's names replaced by "User 1", "User 2".
• Expand items – taskboards and backlogs fully expanded; rows you opened yourself are remembered.
• Expand wiki tree – the whole wiki tree open at once.
• Copy wiki tree – every page of the wiki, folded ones too, as a list of titles on the clipboard: context for your documentation work.

SHAREPOINT
• The id of the list or document library you are in, under the panel's header – one click to copy. Only the panel runs there.

PRESENTING
• Blur data – values blurred on screen for demos and screen sharing; hold Alt to read one.
• Laser pointer – a red laser dot instead of the mouse pointer.
• Spotlight – the page dims around the pointer, or around one field or section.
Switch the laser and the spotlight on in Settings and pick your own keys for each.

MADE FOR EVERY DAY
• One click on the toolbar icon – or Alt+Shift+D, keys you can change – opens the panel; it lists only the tools that work on the page you are on.
• Settings in one tab: light, dark or as your browser, your keys, and the switches you set once – each in one plain line, with Learn more.
• Your own order: drag tiles and sections where you want them, per site – and tiles or a compact list that fits every tool of the page.
• Time saved – a small gold capsule in the panel shows how much time the tools have saved you.
• Built-in help: every tool, where it works, its limits and shortcuts – and Report a bug or Suggest an idea in a short form, no account needed.
• The id of the record, table, flow or solution you are on, ready to copy – and a record's table name under it: a click copies either.
• A short film of each release on DynaBoost's YouTube channel – from the help, and as the first card of the tour after an update.

PRIVATE BY DESIGN
• No account, no tracking, no analytics, no ads.
• Everything runs in your browser with your own sign-in. Nothing is sent to DynaBoost or any third party.
• Nothing is written without your click – and saves come with conflict checks and backups.
• Impersonate needs the Act on Behalf of Another User privilege; Dataverse enforces the user's own access.

DynaBoost is free. If it saves you time, the heart in the panel ("Say thanks") lets you rate it or leave a tip, once or monthly – it never asks for a tip; after you have used it for a while, and after an update, a small dot on the heart suggests a rating.

DynaBoost is an independent tool and is not affiliated with or endorsed by Microsoft. Microsoft, Power Apps, Power Automate, Dynamics 365 and Azure DevOps are trademarks of the Microsoft group of companies.
```

**Graphics:**
- Store icon 128×128: `icons/icon128.png`
- Small promo tile 440×280: `store/promo-440x280.png`
- Screenshots 1280×800, 24-bit PNG, in this order (`store/screenshots/`):
  1. `1-form-as-json.png` – Form as JSON, the Form view with the Logic strip
  2. `2-javascript.png` – a form script opened at its handler (dark)
  3. `3-automations.png` – everything that runs on the table
  4. `4-edit-flow.png` – Edit flow with its versions (dark)
  5. `5-panel.png` – the panel, light and dark
  They show a made-up demo environment. A screenshot of a real one must not
  show any customer, person or record.

**Additional fields:** homepage and support URL left empty; mature content:
No.

## Privacy practices tab

**Single purpose:**

> Productivity tools for people who build and maintain Microsoft Power Platform, Dynamics 365 and Azure DevOps solutions, shown as tiles in one panel on those sites.

**Permission justifications:**

| Permission | Justification |
| --- | --- |
| `scripting` | When the toolbar icon is clicked on a supported tab that was open before the extension was installed or updated, the panel's scripts are injected into that tab so it works without a page reload. On make.powerapps.com, when the Power Automate frame showing a cloud flow (make.powerautomate.com) did not get DynaBoost's scripts from the manifest, the same scripts are injected into that frame only. "Compare" runs the same read-only script in a tab of the user's other Dynamics 365 environment - one opened in the background for a moment and closed again, after asking - and in a make.powerapps.com tab to read the list of the user's environments. "Edit flow" runs a small script in a tab of the flow's own environment the same way - an open one, or one opened in the background for a moment and closed again - to read the solution flow's unpublished draft and, when the user agrees, publish it before saving, and the environment's connection references for its Connections list (read only). "Copy view columns", started from make.powerapps.com, runs its reads and the saves the user clicks in a tab of that environment the same way - one opened in the background and closed as soon as it is done. "Copy data" reads the rows the user picked in a tab of the environment they are in and writes the ones the user ticked in a tab of the environment the user chose, the same way. "Classic pages work again" (a setting, on by default) registers one packaged script for the pages of the user's Dynamics 365 environments other than the apps, their web resources and the Web API - that is, the classic pages: the classic dashboard and form editors, legacy Advanced Find, the report viewer and the like: Chrome and Edge removed XSLT and those pages stopped loading; the script gives them an XSLTProcessor again, from an XSLT engine packed in the extension (WebAssembly, nothing downloaded). It reads and sends nothing. |
| `storage` | Remembers which tools are switched on and the other settings of its Settings page (light, dark or as the browser; the Christmas look on or off; the keys the user set to open the panel, for "Find field" and for the laser pointer and the spotlight; where "Find field" shows its magnifiers; the spotlight's size), the "show all tiles" setting, whether the panel shows tiles or a compact list, for "Copy data" the names of the tables in which the rows a table names inside its texts were found (table names only, so that they are looked at first next time), the order the user arranged the panel's sections and tiles in, the host name of each Dynamics environment the user entered for "Open in classic" and "Advanced Find", backups of journey definitions saved with "Edit journey", of flow definitions saved with "Edit flow" and of the views changed with "Copy view columns" (each as it was before the save; the five newest of each, removed after 14 days), the user's "My shortcuts" (solutions and apps pinned in the panel), the names and addresses of the user's environments as make.powerapps.com lists them and whether to ask before opening a tab in the background (Compare), the last five users picked in "Impersonate" and up to three the user starred, the environments last compared in "User access" for each environment (their addresses), for each environment (name, email, business unit - to pick them again in one click), up to five tables starred in "Open any table" and the last five opened there, for each environment (their logical names), the tiles' names, icons and panel sections for the built-in help page and the version it was last opened in (so it opens at the top once after an update) and the version DynaBoost was last updated to until "What's new" is opened (for the dot on the help button), the id of the app the user last worked in for each Dynamics 365 environment (so the record links in "Export run" open in that app), what "Clear cache" clears and whether it asks first, the command bar definitions of the last five tables read by "Form as JSON" (to show them at once the next time; removed after 14 days), and - for up to two minutes - which web resource or command the user chose with "Edit in…", so the maker portal tab it opens can open that item. Everything stays in the browser. |
| `browsingData` | "Clear cache": removes, when the user clicks it, what the site the user is on – a Dynamics 365 environment, make.powerapps.com, Power Automate or Azure DevOps – keeps in the browser – its saved data (IndexedDB), local storage, cached files and service workers – for that site's own address only, never cookies and never another site. |
| `clipboardWrite` | The Copy buttons DynaBoost adds to a page or its panel (Copy code, Copy choices, a record's id) and those of the export and editor tabs put the result on the clipboard; the copy button under "Say thanks" copies a wallet address. |
| `clipboardRead` | The screen code editor loads canvas YAML the user copied from Power Apps Studio, when the user opens the editor or clicks Load. |
| `offscreen` | Reading the clipboard in Manifest V3 needs an offscreen document; the page's own clipboard API is blocked by the site's permissions policy. |
| `declarativeNetRequestWithHostAccess` | "Impersonate": while the user chooses to work as another user of their own Dynamics 365 environment in one tab, the requests that environment's pages in that tab send to it get the `MSCRMCallerID` header (Dataverse's own impersonation header, honoured only for a caller with the Act on Behalf of Another User privilege). It is one session rule for that tab and that environment only – nothing is blocked or redirected, other tabs and sites are untouched – removed when the user stops it, when the tab closes, or when the browser closes. The environment's older SOAP endpoint (a dashboard's charts ask it) does not read that header, so in that tab the same user id is also written into the SOAP messages the page sends to its own environment. |

**Host permission justification** (one field):

> DynaBoost runs only on the Microsoft sites its tools are made for: make.powerapps.com (table export, table and column advanced options, classic explorer link, canvas screen code editor), make.powerautomate.com (edit flow, export run, expand all steps), *.dynamics.com (the user's own Dynamics 365 environments: form, workflow and journey tools, Impersonate), dev.azure.com and *.visualstudio.com (Azure DevOps: copy a work item, expand taskboards and the wiki tree; the Visual Studio Code, Marketplace and sign-in sites under visualstudio.com are excluded), *.gateway.prod.island.powerapps.com, where Power Apps Studio runs in a frame and the screen code editor reads the open "View code" dialog, and *.sharepoint.com, where the panel shows the id of the list or document library the user is in (read with one request to that SharePoint site, with the user's own sign-in). The tools act only when the user uses them; nothing is sent to any other site.

**Are you using remote code?** No. All JavaScript is in the package. That includes the XSLT engine of "Classic pages work again": libxslt and libxml2 compiled to WebAssembly, inside the open-source xslt-polyfill (BSD-3-Clause), as one file of the package (`src/features/xslt-fix-hook.js`, its licences in `src/features/xslt-fix.LICENSE.txt`) - nothing is fetched at run time.

**Data usage:** DynaBoost does not transmit user data off the device. Tick
"Website content" (the tools read the page you are on) and "Personally
identifiable information" (Impersonate shows the names and emails of the
environment's users and keeps up to eight of them in the browser - favorites
and recent picks), then the three certifications: not sold to third parties,
not used for unrelated purposes, not used for creditworthiness or lending.

**Privacy policy URL:**
https://raw.githubusercontent.com/igorfashchenko/dynaboost-extension/main/store/PRIVACY.md

(The github.com page of the same file timed out in the dashboard's check; the
raw link did not.)

**Contact e-mail** (Account tab, shown on the listing): igorf.job@gmail.com

## Distribution tab

**Visibility:** Unlisted – installable only with the link; not searchable.

## Microsoft Edge Add-ons

The same package (`DynaBoost <version>` from the public repository) goes to
Partner Center → Microsoft Edge: [DynaBoost on Edge Add-ons](https://microsoftedge.microsoft.com/addons/detail/dynaboost/lcjglafhmpkbhpoejkbpdgbnfepdcecl).
"Rate DynaBoost" points to the store DynaBoost was installed from
(`DynaBoost.store`, `src/code-view.js`).

- **Properties:** category Developer tools; mature content: No.
- **Privacy:** the single purpose, the permission justifications, remote code
  (No), the data usage ticks and the privacy policy URL - the same texts as
  in the Privacy practices tab above, and the three certifications ticked.
- **Store listing (English):** the description above; logo 300×300 from
  `icons/dynaboost-source.png`; small tile 440×280 `store/promo-440x280.png`;
  large tile 1400×560 (same design); the five screenshots; search terms:
  Dynamics 365, Power Automate, Power Apps, Power Platform, Dataverse,
  Azure DevOps, Dynamics CRM.
- **Testers need an account:** Yes - certification notes:

```text
No DynaBoost account is needed - the extension has no sign-in and no server. It adds tools to Microsoft sites, so testing needs a Microsoft account with access to a Power Platform / Dynamics 365 environment. We cannot share ours (they belong to real organisations); a free one works:
- Power Apps Developer Plan (free): https://aka.ms/PowerAppsDevPlan - gives a Dataverse environment with model-driven apps, cloud flows and canvas apps.
- Azure DevOps (free organisation): https://dev.azure.com

How to test:
1. Sign in to make.powerapps.com, make.powerautomate.com, a Dynamics 365 / model-driven app (*.dynamics.com) or dev.azure.com.
2. Click the DynaBoost toolbar icon - a panel opens with the tools that work on the current page (others are hidden; "Show all" lists them). The (i) button opens the built-in help: every tool, where it works and its limits.
3. Examples: open a record form in a model-driven app and click "Form as JSON" or "Logical names"; open a cloud flow and click "Edit flow" or "Export run"; on the Tables page of make.powerapps.com click "Export table"; open a work item in Azure DevOps and click "Copy work item".

Notes:
- "Impersonate" needs the Dataverse privilege "Act on Behalf of Another User" (System Administrator has it).
- Nothing is changed without the user's click; saves (Edit flow, Edit journey, Open workflow) only write when Save is clicked.
- No data leaves the browser except the Microsoft service's own API calls with the user's existing sign-in. No remote code.
```
