// Copy code: a made-up Edit web resource panel in the maker portal's shape (a
// Fluent text field: its label, then the box; Save and Cancel at the foot) -
// the button is set over the Code box, drawn at several widths and zooms.
(function () {
  const CODE = '"use strict";\n\nvar MyLib = MyLib || {};\nMyLib.Account = MyLib.Account || {};\n\n// ---- Constants ----\nMyLib.Account.FORM_ID = "form-main";\n';
  const page = (o) =>
    '<!doctype html><meta charset="utf-8"><title>Edit web resource</title><style>' +
    'body{margin:0;background:#faf9f8;font:14px "Segoe UI",system-ui,sans-serif;color:#201f1e;zoom:' + (o.zoom || 1) + '}' +
    '.ms-Panel{position:fixed;top:0;right:0;bottom:0;width:' + (o.width || 480) + 'px;box-sizing:border-box;padding:18px 24px 80px;background:#fff;box-shadow:0 0 18px rgba(0,0,0,.2);overflow:auto}' +
    'h2{margin:0 0 6px;font-size:20px;font-weight:600}p{margin:0 0 18px;color:#605e5c}' +
    '.fld{margin-bottom:14px}.ms-Label{display:block;padding:5px 0;font-weight:600}.ms-Label i{color:#a4262c;font-style:normal}' +
    '.grp{border:1px solid #605e5c;border-radius:2px}textarea,input{display:block;box-sizing:border-box;width:100%;border:0;padding:6px 8px;font:inherit;resize:none;background:transparent}' +
    'textarea{height:120px}.up{display:flex;align-items:center;gap:10px}' +
    '.ms-Button{box-sizing:border-box;height:32px;min-width:80px;padding:0 16px;border:1px solid #8a8886;border-radius:2px;background:#fff;color:#201f1e;font:600 14px "Segoe UI",system-ui,sans-serif;cursor:pointer}' +
    '.ms-Button--primary{border-color:#742774;background:#742774;color:#fff}.ms-Button--primary:hover{background:#5c1f5c}' +
    '.ms-Button--primary.is-disabled{border-color:#f3f2f1;background:#f3f2f1;color:#a19f9d}' +
    '.foot{position:absolute;left:24px;bottom:20px;display:flex;gap:8px}' +
    '</style><body><div class="ms-Panel" role="dialog" aria-label="Edit web resource"><div class="ms-Panel-scrollableContent"><div class="ms-Panel-content"><h2>Edit web resource</h2><p>To make changes to your web resource, either upload a new file or enter new code.</p>' +
    '<div class="fld"><label class="ms-Label">Upload a file</label><div class="up"><button class="ms-Button">Choose file</button><span>mylib_account.js</span></div></div>' +
    '<div class="fld"><div class="ms-TextField-wrapper"><label class="ms-Label" for="code">Code <i>*</i></label><div class="grp"><textarea id="code">' + CODE + '</textarea></div></div></div>' +
    '<div class="fld"><div class="ms-TextField-wrapper"><label class="ms-Label" for="dn">Display name</label><div class="grp"><input id="dn" value="My Account library"></div></div></div>' +
    '<div class="fld"><div class="ms-TextField-wrapper"><label class="ms-Label" for="ds">Description</label><div class="grp"><textarea id="ds" style="height:60px"></textarea></div></div></div>' +
    '</div></div>' +
    '<div class="ms-Panel-footer foot"><button class="ms-Button ms-Button--primary' + (o.greyed ? ' is-disabled" aria-disabled="true' : '') + '" id="save" data-automation-id="save">' + (o.icon ? '<i data-icon-name="Save" aria-hidden="true" class="ms-Icon" style="font-family:FabricMDL2Icons;margin-right:6px">\uE74E</i>' : '') + '<span class="lbl">Save</span></button><button class="ms-Button">Cancel</button></div></div>' +
    // The switch is on: the panel is looked at as the page draws it.
    '<script>window.__t.set("code",true);window.__t.set("choices",true);window.__t.scan();' +
    'var b=document.querySelector("[data-dynaboost-copy-code]");' +
    (o.over ? 'b.dispatchEvent(new MouseEvent("mouseenter"));' : '') +
    // Whose button it is: Save's copy carries Save's classes.
    'document.title=(b.className?"copy of Save":"made by hand")+" - "+getComputedStyle(b).backgroundColor+" / "+getComputedStyle(b).color;' +
    '</' + 'script>';

  // A made-up Edit choice panel: the word Choices with Sort at the far end, a row a choice - its label and its value.
  const choices = [['Pending review', '122,280,000'], ['Issued to student', '122,280,001'], ['Published | final', '122,280,002']];
  const choicePage = (o) =>
    page(o).replace(/<div class="fld"><label class="ms-Label">Upload a file[\s\S]*?<div class="ms-Panel-footer/, () =>
      '<div class="fld"><div class="ms-TextField-wrapper"><label class="ms-Label" for="dn">Display name <i>*</i></label><div class="grp"><input id="dn" value="Document status"></div></div></div>' +
      '<div class="fld"><div style="display:flex;justify-content:space-between;align-items:center"><label class="ms-Label">Choices</label><button type="button" aria-haspopup="true" style="border:0;background:none;color:#605e5c;font:inherit;padding:0 4px">Sort ˅</button></div>' +
      choices.map((c) => '<div style="display:flex;gap:8px;margin:6px 0"><span style="width:20px;height:20px;border:1px solid #a4262c"></span><div class="grp" style="flex:1"><input aria-label="Label" value="' + c[0] + '"></div><div class="grp" style="width:150px"><input aria-label="Value" value="' + c[1] + '"></div></div>').join('') +
      '</div></div></div><div class="ms-Panel-footer') +
    // What a click on Copy choices puts on the clipboard, written into the page's title.
    '<script>window.ClipboardItem=function(o){this.getType=function(t){return Promise.resolve(o[t]);};};' +
    'Object.defineProperty(navigator,"clipboard",{configurable:true,value:{write:async function(items){var t=await (await items[0].getType("text/plain")).text();var h=await (await items[0].getType("text/html")).text();document.title="CLIP "+JSON.stringify(t)+" HTML "+h;}}});' +
    (o.saving
      ? 'var sv=document.getElementById("save");sv.addEventListener("click",function(){sv.classList.add("is-disabled");sv.setAttribute("aria-disabled","true");});sv.click();document.title="saving";</' + 'script>'
      : 'var c=document.querySelectorAll("[data-dynaboost-copy-code]");c[c.length-1].click();</' + 'script>');

  window.harness = {
    cases: () => ({
      // The panel as the portal shows it: Copy code over the Code box, Save's own look.
      panel: {},
      // A narrower panel, and the page zoomed in: still at the right end of the box.
      narrow: { width: 360 },
      zoomed: { zoom: 1.5, width: 420 },
      // Save greyed (nothing changed yet): the button made to the portal's measures.
      // Save with an icon before its word: the copy has the word only.
      icon: { icon: true },
      greyed: { greyed: true },
      // That one under the pointer: darker, as Save is - the words still white.
      greyedOver: { greyed: true, over: true },
      // A choice: Copy choices on the word's line, at its right end before Sort - the table it copies.
      choices: { choices: true },
      choicesZoomed: { choices: true, zoom: 1.5, width: 420 },
      // Save clicked, the panel saving: Copy choices greyed with Save.
      saving: { choices: true, saving: true }
    }),
    render: (t, o) => (o.choices ? choicePage(o) : page(o))
  };
})();
