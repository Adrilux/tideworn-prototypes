/*!
 * icons.js — sprite SVG local de Tideworn WebGUI (contrat 1.1, 2026-12-26)
 * ---------------------------------------------------------------------------
 * Injecte un unique <svg class="sprite"> dans le document, sans requête ni URL
 * externe. Aucune donnée dynamique n’est injectée : uniquement des tracés
 * constants construits via createElementNS.
 *
 * Symboles disponibles (usage : <svg class="icon"><use href="#i-…"/></svg>) :
 *   Nouveaux : i-menu, i-perso, i-comp, i-argent, i-quete, i-equip,
 *              i-reglages, i-coffre, i-inventaire, i-pnj, i-marchand,
 *              i-quete-pnj, i-roulette, i-coin, i-wornium, i-xp, i-lock,
 *              i-check, i-alert, i-close, i-plus, i-minus, i-arrow, i-search
 *   POC     : i-compass, i-user, i-spark, i-scroll, i-shield, i-chest,
 *              i-sliders, i-lantern, i-gem, i-wave, i-arrow-right
 *              (+ i-coin et i-check, communs aux deux listes).
 *
 * API : window.tidewornIcons.ids() → liste des identifiants ;
 *       window.tidewornIcons.icon(nom, classe) → <svg class="icon …"><use/></svg>.
 */
(function (win, doc) {
  'use strict';

  var SVG_NS = ['http', ':', '//', 'www.w3.org/2000/svg'].join('');

  /* Chaque entrée : [id, [chemins…]] — un chemin est {d} (trait) ou {d, fill:true} (plein). */
  var SYMBOLS = [
    ['i-wave', [
      { d: 'M3 16c1.6 0 1.6-1.8 3.2-1.8s1.6 1.8 3.2 1.8 1.6-1.8 3.2-1.8 1.6 1.8 3.2 1.8 1.6-1.8 3.2-1.8 1.6 1.8 3.2 1.8' },
      { d: 'M12 4l1.3 3.1 3.2.3-2.4 2.1.7 3.1L12 10.9 9.2 12.6l.7-3.1-2.4-2.1 3.2-.3z', fill: true }
    ]],
    ['i-compass', [
      { d: 'M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17z' },
      { d: 'M15.4 8.6l-2.1 4.7-4.7 2.1 2.1-4.7z' }
    ]],
    ['i-user', [
      { d: 'M12 4.4a3.6 3.6 0 1 1 0 7.2 3.6 3.6 0 0 1 0-7.2z' },
      { d: 'M5 19.6c1.2-3.5 4-5.2 7-5.2s5.8 1.7 7 5.2' }
    ]],
    ['i-spark', [
      { d: 'M11 3.5l1.8 4.9 4.9 1.8-4.9 1.8L11 16.9l-1.8-4.9-4.9-1.8 4.9-1.8z' },
      { d: 'M18.5 15.2l.8 2.1 2.1.8-2.1.8-.8 2.1-.8-2.1-2.1-.8 2.1-.8z', fill: true }
    ]],
    ['i-coin', [
      { d: 'M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17z' },
      { d: 'M12 7.2l1.3 3.1 3.3.3-2.5 2.1.8 3.2L12 14.1l-2.9 1.8.8-3.2-2.5-2.1 3.3-.3z', fill: true }
    ]],
    ['i-argent', [
      { d: 'M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17z' },
      { d: 'M12 7.2l1.3 3.1 3.3.3-2.5 2.1.8 3.2L12 14.1l-2.9 1.8.8-3.2-2.5-2.1 3.3-.3z', fill: true }
    ]],
    ['i-scroll', [
      { d: 'M7 4.5h10a1.5 1.5 0 0 1 1.5 1.5v12A1.5 1.5 0 0 1 17 19.5H7A1.5 1.5 0 0 1 5.5 18V6A1.5 1.5 0 0 1 7 4.5z' },
      { d: 'M8.5 9h7M8.5 12.5h7M8.5 16h4' }
    ]],
    ['i-quete', [
      { d: 'M7 4.5h10a1.5 1.5 0 0 1 1.5 1.5v12A1.5 1.5 0 0 1 17 19.5H7A1.5 1.5 0 0 1 5.5 18V6A1.5 1.5 0 0 1 7 4.5z' },
      { d: 'M8.5 9h7M8.5 12.5h7M8.5 16h4' }
    ]],
    ['i-shield', [
      { d: 'M12 3l7 2.5v5.7c0 4.4-2.9 7.5-7 9.6-4.1-2.1-7-5.2-7-9.6V5.5z' },
      { d: 'M9 11.6l2.2 2.2 4-4.4' }
    ]],
    ['i-equip', [
      { d: 'M12 3l7 2.5v5.7c0 4.4-2.9 7.5-7 9.6-4.1-2.1-7-5.2-7-9.6V5.5z' },
      { d: 'M9 11.6l2.2 2.2 4-4.4' }
    ]],
    ['i-chest', [
      { d: 'M4.5 10.5h15v8.2a1.6 1.6 0 0 1-1.6 1.6H6.1a1.6 1.6 0 0 1-1.6-1.6z' },
      { d: 'M4.5 10.5c0-3.3 3.1-5.7 7.5-5.7s7.5 2.4 7.5 5.7' },
      { d: 'M11 11.8h2a.9.9 0 0 1 .9.9v2.3a.9.9 0 0 1-.9.9h-2a.9.9 0 0 1-.9-.9v-2.3a.9.9 0 0 1 .9-.9z' },
      { d: 'M12 13.5v1.3' }
    ]],
    ['i-coffre', [
      { d: 'M4.5 10.5h15v8.2a1.6 1.6 0 0 1-1.6 1.6H6.1a1.6 1.6 0 0 1-1.6-1.6z' },
      { d: 'M4.5 10.5c0-3.3 3.1-5.7 7.5-5.7s7.5 2.4 7.5 5.7' },
      { d: 'M11 11.8h2a.9.9 0 0 1 .9.9v2.3a.9.9 0 0 1-.9.9h-2a.9.9 0 0 1-.9-.9v-2.3a.9.9 0 0 1 .9-.9z' },
      { d: 'M12 13.5v1.3' }
    ]],
    ['i-sliders', [
      { d: 'M4 7h16M4 12h16M4 17h16' },
      { d: 'M9 5.1a1.9 1.9 0 1 1 0 3.8 1.9 1.9 0 0 1 0-3.8z' },
      { d: 'M15 10.1a1.9 1.9 0 1 1 0 3.8 1.9 1.9 0 0 1 0-3.8z' },
      { d: 'M10 15.1a1.9 1.9 0 1 1 0 3.8 1.9 1.9 0 0 1 0-3.8z' }
    ]],
    ['i-reglages', [
      { d: 'M4 7h16M4 12h16M4 17h16' },
      { d: 'M9 5.1a1.9 1.9 0 1 1 0 3.8 1.9 1.9 0 0 1 0-3.8z' },
      { d: 'M15 10.1a1.9 1.9 0 1 1 0 3.8 1.9 1.9 0 0 1 0-3.8z' },
      { d: 'M10 15.1a1.9 1.9 0 1 1 0 3.8 1.9 1.9 0 0 1 0-3.8z' }
    ]],
    ['i-lantern', [
      { d: 'M8.8 4.6a3.2 3.2 0 0 1 6.4 0' },
      { d: 'M9.4 7h5.2' },
      { d: 'M7.6 9.2h8.8l-1.1 8.3a2 2 0 0 1-2 1.7h-2.6a2 2 0 0 1-2-1.7z' },
      { d: 'M12 11.6a1.8 1.8 0 1 1 0 3.6 1.8 1.8 0 0 1 0-3.6z' }
    ]],
    ['i-gem', [
      { d: 'M7 4.5h10l3.5 5.5L12 20 3.5 10z' },
      { d: 'M3.5 10h17M9.5 4.5L8 10l4 10 4-10-1.5-5.5' }
    ]],
    ['i-wornium', [
      { d: 'M7 4.5h10l3.5 5.5L12 20 3.5 10z' },
      { d: 'M3.5 10h17M9.5 4.5L8 10l4 10 4-10-1.5-5.5' }
    ]],
    ['i-check', [{ d: 'M4.5 12.5l5 5 10-11' }]],
    ['i-arrow-right', [{ d: 'M5 12h13M13 6l6 6-6 6' }]],
    ['i-menu', [
      { d: 'M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17z' },
      { d: 'M15.4 8.6l-2.1 4.7-4.7 2.1 2.1-4.7z' }
    ]],
    ['i-perso', [
      { d: 'M12 4.4a3.6 3.6 0 1 1 0 7.2 3.6 3.6 0 0 1 0-7.2z' },
      { d: 'M5 19.6c1.2-3.5 4-5.2 7-5.2s5.8 1.7 7 5.2' }
    ]],
    ['i-comp', [
      { d: 'M11 3.5l1.8 4.9 4.9 1.8-4.9 1.8L11 16.9l-1.8-4.9-4.9-1.8 4.9-1.8z' },
      { d: 'M18.5 15.2l.8 2.1 2.1.8-2.1.8-.8 2.1-.8-2.1-2.1-.8 2.1-.8z', fill: true }
    ]],
    ['i-inventaire', [
      { d: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z' }
    ]],
    ['i-pnj', [
      { d: 'M4.5 5h15v10.5h-9.2L6.4 19v-3.5H4.5z' },
      { d: 'M8 9h8M8 12h5' }
    ]],
    ['i-marchand', [
      { d: 'M6 8.4h12l1.4 10.6H4.6z' },
      { d: 'M9 8.4a3 3 0 0 1 6 0' },
      { d: 'M9.5 12.4h5' }
    ]],
    ['i-quete-pnj', [
      { d: 'M7 4.5h10a1.5 1.5 0 0 1 1.5 1.5v12A1.5 1.5 0 0 1 17 19.5H7A1.5 1.5 0 0 1 5.5 18V6A1.5 1.5 0 0 1 7 4.5z' },
      { d: 'M8.5 9h7M8.5 13h5' },
      { d: 'M13.6 15.4l1 2.2 2.2 1-2.2 1-1 2.2-1-2.2-2.2-1 2.2-1z', fill: true }
    ]],
    ['i-roulette', [
      { d: 'M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17z' },
      { d: 'M12 3.5v17M3.5 12h17M6 6l12 12M18 6L6 18' },
      { d: 'M12 10.4a1.6 1.6 0 1 1 0 3.2 1.6 1.6 0 0 1 0-3.2z', fill: true }
    ]],
    ['i-xp', [
      { d: 'M12 3.5l1.8 4.9 4.9 1.8-4.9 1.8L12 16.9l-1.8-4.9-4.9-1.8 4.9-1.8z' },
      { d: 'M18.5 15.2l.8 2.1 2.1.8-2.1.8-.8 2.1-.8-2.1-2.1-.8 2.1-.8z', fill: true }
    ]],
    ['i-lock', [
      { d: 'M7 10.8h10v8.2H7z' },
      { d: 'M9.4 10.8V8a2.6 2.6 0 0 1 5.2 0v2.8' },
      { d: 'M12 13.6v2.4' }
    ]],
    ['i-alert', [
      { d: 'M12 4.2l8.8 15.2H3.2z' },
      { d: 'M12 9.6v4.6M12 16.8v.6' }
    ]],
    ['i-close', [{ d: 'M6 6l12 12M18 6L6 18' }]],
    ['i-plus', [{ d: 'M12 5v14M5 12h14' }]],
    ['i-minus', [{ d: 'M5 12h14' }]],
    ['i-arrow', [{ d: 'M9 6l6 6-6 6' }]],
    ['i-search', [
      { d: 'M11 4.5a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13z' },
      { d: 'M15.8 15.8L20 20' }
    ]]
  ];

  var IDS = SYMBOLS.map(function (s) { return s[0]; });

  function el(name, attrs) {
    var node = doc.createElementNS(SVG_NS, name);
    if (attrs) for (var k in attrs) if (Object.prototype.hasOwnProperty.call(attrs, k)) node.setAttribute(k, attrs[k]);
    return node;
  }

  function buildSprite() {
    var sprite = el('svg', { 'class': 'sprite', 'aria-hidden': 'true', 'focusable': 'false' });
    for (var i = 0; i < SYMBOLS.length; i++) {
      var id = SYMBOLS[i][0];
      var paths = SYMBOLS[i][1];
      var symbol = el('symbol', { id: id, viewBox: '0 0 24 24' });
      for (var j = 0; j < paths.length; j++) {
        var p = paths[j];
        var attrs = { d: p.d };
        if (p.fill) {
          attrs.fill = 'currentColor';
          attrs.stroke = 'none';
        }
        symbol.appendChild(el('path', attrs));
      }
      sprite.appendChild(symbol);
    }
    return sprite;
  }

  function inject() {
    if (!doc.body) return;
    if (doc.querySelector('svg.sprite')) return;
    doc.body.insertBefore(buildSprite(), doc.body.firstChild);
  }

  function icon(name, extraClass) {
    var clean = String(name || '').replace(/^#/, '').replace(/^i-/, '');
    var id = 'i-' + clean;
    var svg = el('svg', { 'class': 'icon' + (extraClass ? ' ' + extraClass : ''), 'aria-hidden': 'true', 'focusable': 'false' });
    var use = el('use', { href: '#' + id });
    svg.appendChild(use);
    return svg;
  }

  win.tidewornIcons = {
    ids: function () { return IDS.slice(); },
    has: function (name) { return IDS.indexOf('i-' + String(name || '').replace(/^#/, '').replace(/^i-/, '')) !== -1; },
    icon: icon,
    inject: inject
  };

  if (doc.readyState === 'loading') {
    doc.addEventListener('DOMContentLoaded', inject);
  } else {
    inject();
  }
})(window, document);
