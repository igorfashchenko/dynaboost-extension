# Harness - a tab of the extension in a plain page

Loads the real `core.js`, the theme table and one feature into Chromium
with a stub `chrome`, feeds it made-up data and leaves screenshots in both
modes and the data it produced. For a tab's look and the JSON it copies,
without an environment.

    node tools/harness/run.js export-run

Output: `tools/harness/out/export-run/<case>-light.png`, `-dark.png`,
`<case>.json` (not tracked).

A case is two files in `cases/`: `<name>.json` says which feature, which of
its inner names to reach (`expose`, put on `window.__t`) and which files go
in first; `<name>.js` sets `window.harness` with `cases()` (made-up input
per key), `render(t, ctx)` (the HTML of the tab - or a promise of it, for a
tab built in a frame and clicked through first) and `data(t, ctx)` (what to
write as JSON). Made-up names and addresses only - `example.com`,
`contoso.sharepoint.com`, `yourorg.crm4.dynamics.com`.

Needs Node with Playwright and its Chromium. The harness is not part of the
extension and not in the package.

## The background's calls into an environment - `env-api.js`

    node tools/harness/env-api.js

The cases above stub `chrome.runtime.sendMessage`, so `background.js` never
runs in them. This loads the extension itself in Chromium, routes the Web
API of two made-up environments (`contoso-dev.crm4.dynamics.com`,
`contoso-test.crm4.dynamics.com` - nothing leaves the machine), sends
`DB_ENV_DATA` (Copy data) and `DB_ENV_API` (Copy view columns) from the
content script of a page as the tools do, and checks what reaches the
environment: each call's method, address, headers and body as sent (a
column set to null, a DELETE with no body), in the page's own tab and in a
tab of our own, and the calls refused before anything goes out. Exit 1 on a
failed check. Run it after a change to `apiHere`, `apiInEnvironment`,
`dataCallOk`, `apiCallOk` or the messages that reach them.

## Impersonate on the wire - `impersonate.js`

    node tools/harness/impersonate.js

The extension itself loaded, a made-up environment
(`yourorg.crm4.dynamics.com`) routed, a user picked in the real picker. It
reads back what the page then sends to the SOAP endpoint
(`/XRMServices/2011/Organization.svc/web` - a dashboard's charts ask it):
the user's `CallerId` in each envelope (with a header, with none, an empty
one, a CallerId of its own, another prefix), from the page and a frame, by
XMLHttpRequest (also synchronous, a document, bytes) and fetch, from the
first request of a load; a tab opened from it; nothing of the page touched
while nobody is impersonated; you again after Stop; a hint left in
sessionStorage with no impersonation behind it not believed. Exit 1 on a
failed check. Run it after a change to `src/features/impersonate-hook.js`,
`tellPage` in `impersonate.js` or the Impersonate block of `background.js`.

## Classic pages work again - `xslt-fix.js`

    node tools/harness/xslt-fix.js

The extension itself loaded in a Chromium that has no XSLT of its own
(Playwright's, 158 and later), and a made-up classic dashboard editor: the
shell page with the editor in a frame, the editor making its HTML the way
the real one does. It checks that the hook is registered while the switch is
on, that the editor draws, and that what it draws is to the character what
Chrome's own XSLTProcessor gave (the expected texts in the file were taken
from Chrome 140); that an app (`main.aspx?appid=`) and a page that is not
classic get nothing; that the switch off leaves the page as the browser
leaves it, and on again brings it back. Exit 1 on a failed check. Run it
after a change to `tools/xslt-fix.template.js`, a new polyfill
(`tools/xslt-vendor.py`) or `xsltSync` in `background.js`.
