// Classic pages work again (the switch xslt-fix), checked with the extension
// itself loaded: a made-up classic dashboard editor - the shell page with the
// editor in a frame, the editor making its HTML the way the real one does
// (Mscrm.XslTemplate.createProcessor, transformToFragment into the XML
// document, XMLSerializer, innerHTML) - in a Chromium that has no XSLT of its
// own (Playwright's, 158 and later; Chrome and Edge from 159).
//
//   node tools/harness/xslt-fix.js
//
// What it holds the hook to: the editor draws, and what it draws is, to the
// character, what Chrome's own XSLTProcessor gave (the EXPECTED below were
// taken from Chrome 140, which still had it); the switch off leaves the page
// as the browser leaves it ("ActiveXObject is not defined"); the apps
// (main.aspx?appid=...), their files, web resources and the Web API get
// nothing; a classic page in a folder no list names (the legacy Advanced Find's
// AdvancedFind/ frame) gets it too.
//
// Exit 1 when a check fails. Needs Playwright with its Chromium (as run.js).
const fs = require('fs');
const os = require('os');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..', '..');
const ORG = 'https://yourorg.crm4.dynamics.com';

// A stylesheet in the manner of the classic editors' own: XML out (they turn
// it into HTML by its text), empty elements, parameters that are numbers and
// booleans, a sort whose language is not a language (lang="$languageName").
const SHEET =
  '<?xml version="1.0"?><xsl:stylesheet xmlns:xsl="http://www.w3.org/1999/XSL/Transform" version="1.0">' +
  '<xsl:output method="xml" indent="no" omit-xml-declaration="yes"/>' +
  '<xsl:param name="caption"/><xsl:param name="columns"/><xsl:param name="showGrip"/><xsl:param name="languageName"/>' +
  '<xsl:template match="/board"><table class="board" cols="{$columns}" controlFor="crmSection"><xsl:attribute name="summary"><xsl:value-of select="$caption"/></xsl:attribute>' +
  '<tr role="none"><td style="padding: 0px"/><td style="padding: 0px"/></tr>' +
  '<xsl:for-each select="tile"><xsl:sort select="@name" lang="$languageName"/>' +
  '<tr><td id="{@id}"><div class="tile"><xsl:if test="$showGrip=\'true\'"><span class="grip"/></xsl:if><b><xsl:value-of select="@name"/></b></div></td><td><div class="empty"/></td></tr>' +
  '</xsl:for-each></table><div id="after"/></xsl:template></xsl:stylesheet>';
// HTML out, as the editors' smaller sheets (the field list, the libraries).
const SHEET_HTML =
  '<?xml version="1.0"?><xsl:stylesheet xmlns:xsl="http://www.w3.org/1999/XSL/Transform" version="1.0"><xsl:output method="html"/>' +
  '<xsl:template match="/board"><table cellspacing="0"><xsl:for-each select="tile"><tr onclick="pick(this);" height="20px"><xsl:attribute name="id"><xsl:value-of select="@id"/></xsl:attribute>' +
  '<td class="cell"><a href="javascript:onclick();"><xsl:value-of select="@name"/></a></td></tr></xsl:for-each></table></xsl:template></xsl:stylesheet>';
// No output method at all: into an HTML document the browser took HTML.
const SHEET_PLAIN =
  '<?xml version="1.0"?><xsl:stylesheet xmlns:xsl="http://www.w3.org/1999/XSL/Transform" version="1.0">' +
  '<xsl:template match="/board"><p>one<br/>two</p><div class="none"/></xsl:template></xsl:stylesheet>';
// A sheet that stops half-way (an attribute after a child, as a classic sheet does on a page it was not made for): the browser gave null.
const SHEET_BAD =
  '<?xml version="1.0"?><xsl:stylesheet xmlns:xsl="http://www.w3.org/1999/XSL/Transform" version="1.0"><xsl:output method="xml" omit-xml-declaration="yes"/>' +
  '<xsl:template match="/board"><div><b/><xsl:attribute name="late">1</xsl:attribute></div></xsl:template></xsl:stylesheet>';
const BOARD = '<board><tile id="t2" name="Zebra &amp; co"/><tile id="t1" name="apple"/><tile id="t3" name="Mango"/></board>';

// The editor's page: the calls are the classic editor's own, name for name.
const EDITOR =
  '<!DOCTYPE html><html><head><script>' +
  'var Mscrm = {};' +
  'Mscrm.XslTemplate = function () {};' +
  'Mscrm.XslTemplate.prototype = { stylesheet: null, createProcessor: function () { if (window.XSLTProcessor) return new Mscrm.XslProcessor(this.stylesheet); else return new Mscrm.InternetExplorerXslProcessor(this.stylesheet); } };' +
  'Mscrm.XslProcessor = function (s) { this._parameters = {}; this._stylesheet = s; };' +
  'Mscrm.XslProcessor.prototype = { input: null, output: null, addParameter: function (n, v) { this._parameters[n] = v; },' +
  ' transform: function () { var p = new XSLTProcessor; p.importStylesheet(this._stylesheet); for (var k in this._parameters) p.setParameter(null, k, this._parameters[k]);' +
  '  var f = p.transformToFragment(this.input, this.input); this.output = new XMLSerializer().serializeToString(f); return this.output; } };' +
  'Mscrm.InternetExplorerXslProcessor = function (s) { this._stylesheet = new ActiveXObject("Msxml2.FreeThreadedDOMDocument"); };' +
  'function load(xml) { return new DOMParser().parseFromString(xml, "text/xml"); }' +
  'function draw(sheet, id) { var t = new Mscrm.XslTemplate(); t.stylesheet = load(sheet); var p = t.createProcessor(); p.input = load(' + JSON.stringify(BOARD) + ');' +
  ' p.addParameter("caption", "Made-up \\"board\\""); p.addParameter("columns", 2); p.addParameter("showGrip", true); p.addParameter("languageName", "en");' +
  ' p.transform(); document.getElementById(id).innerHTML = p.output; return p.output; }' +
  'window.result = {};' +
  'function OnLoad() {' +
  ' result.xml = draw(' + JSON.stringify(SHEET) + ', "formDesigner");' +
  ' result.html = draw(' + JSON.stringify(SHEET_HTML) + ', "fieldList");' +
  ' var p = new XSLTProcessor; p.importStylesheet(load(' + JSON.stringify(SHEET_PLAIN) + ')); var f = p.transformToFragment(load(' + JSON.stringify(BOARD) + '), document);' +
  ' result.plainKinds = [].map.call(f.childNodes, function (n) { return n.constructor.name; }).join(","); document.getElementById("plain").appendChild(f);' +
  ' p.importStylesheet(load(' + JSON.stringify(SHEET_BAD) + ')); var bad = p.transformToFragment(load(' + JSON.stringify(BOARD) + '), document); result.failed = bad === null ? "null" : "a fragment";' +
  ' result.designer = document.getElementById("formDesigner").innerHTML; result.fieldList = document.getElementById("fieldList").innerHTML; result.plain = document.getElementById("plain").innerHTML;' +
  ' result.done = true; }' +
  'window.addEventListener("load", function () { try { OnLoad(); } catch (e) { result.error = String(e && e.message || e); } });' +
  '</script></head><body><div id="formDesigner"></div><div id="fieldList"></div><div id="plain"></div></body></html>';
const FRAME = '/tools/dashboardEditor/dashboardEditor.aspx?dashboardType=1030&formId=%7b11111111-1111-1111-1111-111111111111%7d&pagemode=iframe';
const SHELL = '<!DOCTYPE html><html><body><iframe id="contentIFrame0" src="' + FRAME + '" style="width:900px;height:500px"></iframe></body></html>';
// The legacy Advanced Find: main.aspx?pagetype=advancedfind, its page in a frame of AdvancedFind/.
const AF_FRAME = '/AdvancedFind/AdvFind.aspx?EntityCode=1&QueryId=';
const AF_SHELL = '<!DOCTYPE html><html><body><iframe id="contentIFrame0" src="' + AF_FRAME + '" style="width:900px;height:500px"></iframe></body></html>';
const PLAIN_PAGE = '<!DOCTYPE html><html><body>A page</body></html>';

// What Chrome 140's own XSLTProcessor gave for the page above.
const EXPECTED = {
  xml: '<table class="board" cols="2" controlFor="crmSection" summary="Made-up &quot;board&quot;"><tr role="none"><td style="padding: 0px"/><td style="padding: 0px"/></tr><tr><td id="t1"><div class="tile"><span class="grip"/><b>apple</b></div></td><td><div class="empty"/></td></tr><tr><td id="t3"><div class="tile"><span class="grip"/><b>Mango</b></div></td><td><div class="empty"/></td></tr><tr><td id="t2"><div class="tile"><span class="grip"/><b>Zebra &amp; co</b></div></td><td><div class="empty"/></td></tr></table><div id="after"/>',
  designer: '<table class="board" cols="2" controlfor="crmSection" summary="Made-up &quot;board&quot;"><tbody><tr role="none"><td style="padding: 0px"></td><td style="padding: 0px"></td></tr><tr><td id="t1"><div class="tile"><span class="grip"><b>apple</b></span></div></td><td><div class="empty"></div></td></tr><tr><td id="t3"><div class="tile"><span class="grip"><b>Mango</b></span></div></td><td><div class="empty"></div></td></tr><tr><td id="t2"><div class="tile"><span class="grip"><b>Zebra &amp; co</b></span></div></td><td><div class="empty"></div></td></tr></tbody></table><div id="after"></div>',
  html: '<table xmlns="http://www.w3.org/1999/xhtml" cellspacing="0">\n<tbody><tr onclick="pick(this);" height="20px" id="t2"><td class="cell"><a href="javascript:onclick();">Zebra &amp; co</a></td></tr>\n<tr onclick="pick(this);" height="20px" id="t1"><td class="cell"><a href="javascript:onclick();">apple</a></td></tr>\n<tr onclick="pick(this);" height="20px" id="t3"><td class="cell"><a href="javascript:onclick();">Mango</a></td></tr>\n</tbody></table>',
  fieldList: '<table xmlns="http://www.w3.org/1999/xhtml" cellspacing="0">\n<tbody><tr onclick="pick(this);" height="20px" id="t2"><td class="cell"><a href="javascript:onclick();">Zebra &amp; co</a></td></tr>\n<tr onclick="pick(this);" height="20px" id="t1"><td class="cell"><a href="javascript:onclick();">apple</a></td></tr>\n<tr onclick="pick(this);" height="20px" id="t3"><td class="cell"><a href="javascript:onclick();">Mango</a></td></tr>\n</tbody></table>',
  plainKinds: 'HTMLParagraphElement,HTMLDivElement',
  plain: '<p>one<br>two</p><div class="none"></div>',
  failed: 'null'
};

function serve(route) {
  const u = new URL(route.request().url());
  if (u.pathname.startsWith('/tools/dashboardEditor/')) return route.fulfill({ contentType: 'text/html', body: EDITOR });
  if (u.pathname === '/main.aspx' && /pagetype=dashboardeditor/.test(u.search)) return route.fulfill({ contentType: 'text/html', body: SHELL });
  if (u.pathname.startsWith('/AdvancedFind/')) return route.fulfill({ contentType: 'text/html', body: EDITOR });
  if (u.pathname === '/main.aspx' && /pagetype=advancedfind/.test(u.search)) return route.fulfill({ contentType: 'text/html', body: AF_SHELL });
  return route.fulfill({ contentType: 'text/html', body: PLAIN_PAGE });
}

// The extension as Chrome loads it (as env-api.js).
function extensionCopy() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dynaboost-ext-'));
  fs.cpSync(ROOT, dir, {
    recursive: true,
    filter: (src) => {
      const rel = path.relative(ROOT, src);
      if (!rel) return true;
      const top = rel.split(path.sep)[0];
      return !['tools', 'node_modules'].includes(top) && !/^[._]/.test(path.basename(src));
    }
  });
  return dir;
}

async function run() {
  const ext = extensionCopy();
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'dynaboost-profile-'));
  const context = await chromium.launchPersistentContext(profile, {
    channel: 'chromium',
    headless: true,
    proxy: { server: 'http://127.0.0.1:9' },
    args: ['--disable-extensions-except=' + ext, '--load-extension=' + ext]
  });
  const failures = [];
  const check = (name, ok, detail) => {
    console.log((ok ? '  ok   ' : '  FAIL ') + name + (ok || detail === undefined ? '' : '\n         ' + String(detail).slice(0, 600)));
    if (!ok) failures.push(name);
  };
  try {
    await context.route('https://**/*', serve);
    const sw = context.serviceWorkers()[0] || (await context.waitForEvent('serviceworker'));
    const registered = () => sw.evaluate(() => chrome.scripting.getRegisteredContentScripts().then((a) => a.map((s) => s.id)));
    const setSwitch = (on) => sw.evaluate((v) => chrome.storage.local.set({ 'dynaboost.features': { 'xslt-fix': v } }), on);
    const until = async (fn, ms) => {
      const end = Date.now() + ms;
      for (;;) {
        const v = await fn();
        if (v || Date.now() > end) return v;
        await new Promise((r) => setTimeout(r, 100));
      }
    };
    const open = async (address) => {
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.goto(/^https:/.test(address) ? address : ORG + address);
      return { page, errors };
    };
    const editor = async (shell, inFrame) => {
      const { page, errors } = await open(shell || '/main.aspx?appSolutionId=%7b22222222-2222-2222-2222-222222222222%7d&extraqs=%26formId%3d%7b11111111-1111-1111-1111-111111111111%7d&pagetype=dashboardeditor');
      const frame = await until(() => page.frames().find((f) => (inFrame || /dashboardEditor\.aspx/).test(f.url())), 5000);
      await until(() => frame.evaluate(() => !!(window.result && (window.result.done || window.result.error))).catch(() => false), 8000);
      const result = await frame.evaluate(() => ({ r: window.result, has: typeof XSLTProcessor, own: typeof XSLTProcessor === 'function' && /\[native code\]/.test(Function.prototype.toString.call(XSLTProcessor)), mark: window.__dynaboostXslt, left: ['showError', 'parseAndReplaceCurrentXMLDoc', 'loadXmlWithXsltFromUrl', 'xsltPolyfillReady'].filter((k) => k in window) }));
      const top = await page.evaluate(() => ({ has: typeof XSLTProcessor, mark: window.__dynaboostXslt }));
      await page.close();
      return Object.assign(result, { top: top, errors: errors });
    };

    console.log('The switch as it comes (on):');
    check('the hook is registered', (await until(async () => (await registered()).includes('dynaboost-xslt-fix'), 5000)) === true, await registered());
    let e = await editor();
    if (e.own) {
      // A browser that still has XSLT: the hook must leave it alone.
      check('this Chromium has XSLT of its own, and the hook left it', !e.mark && e.r.done === true, JSON.stringify(e));
      console.log('  (nothing more to check here: run it in a Chromium without XSLT)');
    } else {
      check('the editor finds an XSLTProcessor and draws', e.r.done === true && !e.r.error && e.errors.length === 0, JSON.stringify([e.r.error, e.errors]));
      check('it is DynaBoost’s (' + e.mark + '), in the shell page too', !!e.mark && !!e.top.mark);
      check('nothing else of the polyfill is left on the page', e.left.length === 0, e.left);
      for (const k of Object.keys(EXPECTED)) check('as Chrome’s own gave it: ' + k, e.r[k] === EXPECTED[k], '\n   got      ' + JSON.stringify(e.r[k]) + '\n   expected ' + JSON.stringify(EXPECTED[k]));

      console.log('A classic page in a folder no list names - the legacy Advanced Find:');
      const af = await editor('/main.aspx?pagetype=advancedfind', /AdvancedFind\/AdvFind\.aspx/);
      check('its AdvancedFind/ frame finds an XSLTProcessor and draws', af.r.done === true && !af.r.error && af.r.xml === EXPECTED.xml && !!af.mark, JSON.stringify([af.r.error, af.errors]));

      console.log('An app, and pages that are not classic:');
      let p = await open('/main.aspx?appid=33333333-3333-3333-3333-333333333333&pagetype=entitylist&etn=account');
      check('an app (main.aspx?appid=...) gets nothing', (await p.page.evaluate(() => typeof XSLTProcessor + '|' + window.__dynaboostXslt)) === 'undefined|undefined');
      await p.page.close();
      p = await open('/WebResources/new_/page.html');
      check('a web resource gets nothing', (await p.page.evaluate(() => typeof XSLTProcessor + '|' + window.__dynaboostXslt)) === 'undefined|undefined');
      await p.page.close();
      p = await open('/%7b639012345678901234%7d/webresources/new_/page.html');
      check('a web resource under its version folder gets nothing', (await p.page.evaluate(() => typeof XSLTProcessor + '|' + window.__dynaboostXslt)) === 'undefined|undefined');
      await p.page.close();
      p = await open('/uclient/scripts/page.html');
      check('the apps’ own files get nothing', (await p.page.evaluate(() => typeof XSLTProcessor + '|' + window.__dynaboostXslt)) === 'undefined|undefined');
      await p.page.close();
      p = await open('/api/data/v9.2/WhoAmI');
      check('the Web API gets nothing', (await p.page.evaluate(() => typeof XSLTProcessor + '|' + window.__dynaboostXslt)) === 'undefined|undefined');
      await p.page.close();
      p = await open('/_static/loading.htm');
      check('the classic pages’ empty loading frame gets nothing', (await p.page.evaluate(() => typeof XSLTProcessor + '|' + window.__dynaboostXslt)) === 'undefined|undefined');
      await p.page.close();
      for (const host of ['https://yourorg.operations.dynamics.com/?cmp=usmf', 'https://businesscentral.dynamics.com/', 'https://home.dynamics.com/']) {
        p = await open(host);
        check('not Dataverse, nothing: ' + new URL(host).host, (await p.page.evaluate(() => typeof XSLTProcessor + '|' + window.__dynaboostXslt)) === 'undefined|undefined');
        await p.page.close();
      }

      console.log('Classic pages on other Dataverse hosts and folders:');
      for (const address of ['/WebWizard/WizardContainer.aspx', 'https://yourorg.crm.dynamics.com/tools/DataManagement/datamanagement.aspx', 'https://yourorg.crm11.dynamics.com/_root/homepage.aspx?etc=4424']) {
        p = await open(address);
        check('gets XSLT: ' + address.replace(/^https:\/\/[^/]+/, (h) => h.split('.')[1] + ':'), (await p.page.evaluate(() => typeof XSLTProcessor + '|' + !!window.__dynaboostXslt)) === 'function|true');
        await p.page.close();
      }

      console.log('The switch off:');
      await setSwitch(false);
      check('the hook is taken off', (await until(async () => !(await registered()).includes('dynaboost-xslt-fix'), 5000)) === true, await registered());
      e = await editor();
      check('the page is as the browser leaves it (ActiveXObject is not defined)', !e.mark && /ActiveXObject is not defined/.test(String(e.r.error)), JSON.stringify(e.r));

      console.log('And on again:');
      await setSwitch(true);
      check('the hook is back', (await until(async () => (await registered()).includes('dynaboost-xslt-fix'), 5000)) === true, await registered());
      e = await editor();
      check('the editor draws again', e.r.done === true && e.r.xml === EXPECTED.xml, JSON.stringify(e.r).slice(0, 300));
    }
  } finally {
    await context.close();
    fs.rmSync(ext, { recursive: true, force: true });
    fs.rmSync(profile, { recursive: true, force: true });
  }
  console.log();
  if (failures.length) {
    console.log(failures.length + ' check(s) failed');
    process.exit(1);
  }
  console.log('Classic pages work again: all checks passed');
}

module.exports = { EDITOR, EXPECTED, ORG, FRAME };
if (require.main === module) run().catch((e) => {
  console.error(e);
  process.exit(1);
});
