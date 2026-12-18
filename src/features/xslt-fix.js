/* Feature: Classic pages work again. A switch in Settings (Automatic), on
 * out of the box.
 *
 * Chrome and Edge took XSLT out - off by default from version 159 - and the
 * classic pages of Dynamics 365 that still use it open empty: the dashboard
 * and form editors, the legacy Advanced Find, the report viewer ("ActiveXObject
 * is not defined" in the console). While this switch is on, those pages get
 * XSLT back from DynaBoost itself, as the browser had it.
 *
 * Nothing of it runs here: background.js registers
 * src/features/xslt-fix-hook.js for the classic pages while the switch is on
 * (it reads the switch from the features' storage), and that file does the
 * work in the page's own world. This file only makes the switch known - to
 * the panel's core, to Settings and to the help. A page already open keeps
 * what it had: the change is there from its next load.
 */
(function () {
  if (DynaBoost.off) return;
  const ICON =
    '<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">' +
    '<rect x="3.5" y="4.5" width="17" height="15" rx="2" stroke="#3D8BFF" stroke-width="1.6"/>' +
    '<path d="M3.5 8.5h17" stroke="#3D8BFF" stroke-width="1.6"/>' +
    '<path d="m8.5 14 2.4 2.4 4.6-4.9" stroke="#E3B04B" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>' +
    '</svg>';

  DynaBoost.register({
    id: 'xslt-fix',
    name: 'Classic pages work again',
    group: 'Automatic',
    hosts: ['dynamics.com'],
    hint: 'The classic dashboard and form editors, legacy Advanced Find and the report viewer open again in Chrome and Edge 159 and later',
    icon: ICON,
    defaultOn: true,
    onEnable() {},
    onDisable() {}
  });
})();
