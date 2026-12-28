/*! Dialogue PNJ — page dialogue-pnj — accent #6FD3FF
 * Lit window.TIDEWORN_DEMO_DATA et passe par window.tideworn (bridge v1.1).
 * Tout le contenu dynamique est construit via createElement/textContent.
 */
(function () {
  'use strict';

  var doc = document;
  var tw = window.tideworn;
  var DATA = window.TIDEWORN_DEMO_DATA || { player: {}, pnjs: [], i18n: {} };
  var SVG_NS = ['ht', 'tp:', '/', '/www.w3.org/2000/svg'].join('');

  var KNOWN_STATES = ['nominal', 'derniere', 'sans-faction', 'indisponible'];
  var STATE = normalizeState(tw.getParam('state'));

  var ROUTES = {
    'e1-menu': '../e1-menu/',
    'e2-personnage': '../e2-personnage/',
    'e3-competences': '../e3-competences/',
    'e4-argent': '../e4-argent/',
    'e5-quetes': '../e5-quetes/',
    'e6-equipement': '../e6-equipement/',
    'e7-reglages': '../e7-reglages/',
    'e8-coffres': '../e8-coffres/',
    'inventaire': '../inventaire/',
    'marchand': '../marchand/index.html',
    'quete-pnj': '../quete-pnj/index.html',
    'dialogue-pnj': '../dialogue-pnj/'
  };

  var FACTIONS = {
    'Ordre de la Vigie': { icon: 'i-shield', color: '#6FD3FF', rgb: '111, 211, 255' },
    'Moissonneurs / Ordre': { icon: 'dp-epi', color: '#E8C15A', rgb: '232, 193, 90' },
    'Moissonneurs d’Aubier': { icon: 'dp-epi', color: '#F2C96B', rgb: '242, 201, 107' },
    'Clan du Givre': { icon: 'dp-flocon', color: '#9BE4FF', rgb: '155, 228, 255' },
    'Veilleurs de l’Arbre': { icon: 'dp-feuille', color: '#7BE0A8', rgb: '123, 224, 168' },
    'Indépendant': { icon: 'i-compass', color: '#C9D6E8', rgb: '201, 214, 232' },
    'Oubliés de Pierrefendre': { icon: 'dp-pierre', color: '#B8A6D9', rgb: '184, 166, 217' },
    'Confrérie du Fanal': { icon: 'i-lantern', color: '#FFB86B', rgb: '255, 184, 107' },
    'Bûcherons du Silence': { icon: 'dp-hache', color: '#C9B08A', rgb: '201, 176, 138' },
    'Tailleurs de Lumière': { icon: 'dp-anneau', color: '#FFE08A', rgb: '255, 224, 138' }
  };
  var NEUTRAL = { icon: 'i-user', color: '#C9D6E8', rgb: '201, 214, 232' };

  var model = {
    player: null,
    pnj: null,
    pages: [''],
    page: 0,
    state: STATE
  };
  var toastTimer = null;

  function normalizeState(value) {
    var s = String(value || '').toLowerCase();
    return KNOWN_STATES.indexOf(s) !== -1 ? s : 'nominal';
  }

  function byId(id) { return doc.getElementById(id); }
  function t(key) { return tw.i18n ? tw.i18n(key) : key; }
  function fmt(n) { return tw.formatNumber ? tw.formatNumber(n) : String(n); }

  function el(tag, cls, text) {
    var node = doc.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = String(text);
    return node;
  }

  function clear(node) {
    while (node && node.firstChild) node.removeChild(node.firstChild);
  }

  function svgUse(ref, extraClass) {
    var svg = doc.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('class', 'icon' + (extraClass ? ' ' + extraClass : ''));
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    var use = doc.createElementNS(SVG_NS, 'use');
    use.setAttribute('href', '#' + ref);
    svg.appendChild(use);
    return svg;
  }

  function icon(name) {
    if (window.tidewornIcons && typeof window.tidewornIcons.icon === 'function') {
      return window.tidewornIcons.icon(name);
    }
    return svgUse('i-' + name);
  }

  function emblem(ref) {
    if (ref.indexOf('i-') === 0) return icon(ref.slice(2));
    return svgUse(ref);
  }

  /* ---------- Toasts ---------- */

  function showToast(kind, message) {
    var node = byId('toast');
    if (!node || !message) return;
    var k = kind === 'erreur' ? 'erreur' : (kind === 'succes' ? 'succes' : 'info');
    node.className = 'toast est-visible est-' + k;
    clear(node);
    node.appendChild(icon(k === 'erreur' ? 'alert' : (k === 'succes' ? 'check' : 'spark')));
    node.appendChild(el('span', null, message));
    node.setAttribute('data-kind', k);
    if (toastTimer) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () {
      node.className = 'toast est-' + k;
    }, 3500);
  }

  window.addEventListener('tideworn:toast', function (evt) {
    var d = evt && evt.detail ? evt.detail : {};
    showToast(d.type || 'info', d.message || '');
  });

  /* ---------- Chip joueur ---------- */

  function renderPlayer(p) {
    if (!p) return;
    var init = byId('chip-initial');
    if (init) init.textContent = String(p.nom || '?').charAt(0).toUpperCase();
    var name = byId('chip-name');
    if (name) name.textContent = p.nom || '';
    var lvl = byId('chip-level');
    if (lvl) lvl.textContent = t('ui.e1.niveau').replace('%s', fmt(p.niveau));
    var coin = byId('chip-coins');
    if (coin) coin.textContent = fmt(p.pieces);
    var wor = byId('chip-wornium');
    if (wor) wor.textContent = fmt(p.wornium);
  }

  /* ---------- Données PNJ ---------- */

  function dataPnjList() {
    var d = tw.data ? tw.data() : DATA;
    if (d && Array.isArray(d.pnjs)) return d.pnjs;
    return Array.isArray(DATA.pnjs) ? DATA.pnjs : [];
  }

  function findPnj(id, list) {
    var arr = list || dataPnjList();
    for (var i = 0; i < arr.length; i++) {
      if (arr[i] && arr[i].id === id) return arr[i];
    }
    return null;
  }

  function pagesOf(p) {
    var out = [];
    if (p && Array.isArray(p.lignes)) {
      for (var i = 0; i < p.lignes.length; i++) {
        var line = String(p.lignes[i] == null ? '' : p.lignes[i]);
        if (line.length) out.push(line);
      }
    }
    if (!out.length && p && p.replique) out.push(String(p.replique));
    if (!out.length) out.push('');
    return out;
  }

  function quoteLine(text) {
    var s = String(text == null ? '' : text).trim();
    if (!s) return '';
    if (s.charAt(0) === '«' && s.charAt(s.length - 1) === '»') return s;
    return '« ' + s + ' »';
  }

  function resolvePnj() {
    var list = dataPnjList();
    var idParam = tw.getParam('pnj');
    var pnj = idParam ? findPnj(idParam, list) : null;
    if (!pnj && STATE === 'sans-faction') {
      pnj = findPnj('pnj-09', list) || findPnj('pnj-37', list);
    }
    if (!pnj) pnj = findPnj('pnj-01', list);
    if (!pnj && list.length) pnj = list[0];
    return pnj;
  }

  function initialPage(total) {
    if (STATE === 'derniere') return total - 1;
    var raw = tw.getParam('page');
    if (raw != null && raw !== '') {
      var n = parseInt(raw, 10);
      if (isFinite(n)) return Math.max(0, Math.min(total - 1, n));
    }
    return 0;
  }

  function factionMeta(name) {
    if (!name) return NEUTRAL;
    if (FACTIONS[name]) return FACTIONS[name];
    for (var key in FACTIONS) {
      if (Object.prototype.hasOwnProperty.call(FACTIONS, key) && name.indexOf(key) !== -1) {
        return FACTIONS[key];
      }
    }
    return NEUTRAL;
  }

  function menuInfo(p) {
    if (!p || !p.menu) return null;
    if (p.menu.type === 'MERCHANT') {
      return { kind: 'marchand', label: 'Marchand', icon: 'marchand', action: 'dialogue.open.merchant' };
    }
    if (p.menu.type === 'QUEST_GIVER') {
      return { kind: 'quetes', label: 'Quêtes', icon: 'quete-pnj', action: 'dialogue.open.quests' };
    }
    return null;
  }

  /* ---------- Rendu ---------- */

  function buildMedallion(p, fac) {
    var med = el('span', 'medaillon dp-medaillon');
    med.style.setProperty('--accent', fac.color);
    med.style.setProperty('--accent-rgb', fac.rgb);
    if (p && p.faction) {
      med.appendChild(emblem(fac.icon));
    } else {
      med.textContent = String((p && p.nom) || '?').charAt(0).toUpperCase();
    }
    return med;
  }

  function renderPortrait(p, fac) {
    var host = byId('dp-portrait');
    if (!host) return;
    clear(host);
    if (p && typeof p.portrait === 'string' && p.portrait && !p.repliMedaillon) {
      var img = doc.createElement('img');
      img.className = 'dp-portrait-img';
      img.alt = 'Portrait de ' + String(p.nom || '');
      img.src = p.portrait;
      img.addEventListener('error', function () {
        clear(host);
        host.appendChild(buildMedallion(p, fac));
      });
      host.appendChild(img);
      return;
    }
    host.appendChild(buildMedallion(p, fac));
  }

  function renderIdentity(p, fac) {
    var card = byId('dp-card');
    if (card) {
      card.style.setProperty('--faction', fac.color);
      card.style.setProperty('--faction-rgb', fac.rgb);
    }
    var nom = byId('dp-nom');
    if (nom) nom.textContent = p.nom || '';
    var role = byId('dp-role');
    if (role) role.textContent = p.role || '';

    var factionEl = byId('dp-faction');
    var factionEmbl = byId('dp-faction-embleme');
    var factionNom = byId('dp-faction-nom');
    if (factionEmbl) clear(factionEmbl);
    if (p.faction) {
      if (factionEl) factionEl.hidden = false;
      if (factionEmbl) factionEmbl.appendChild(emblem(fac.icon));
      if (factionNom) factionNom.textContent = p.faction;
    } else {
      if (factionEl) factionEl.hidden = true;
      if (factionNom) factionNom.textContent = '';
    }

    var badgeEl = byId('dp-badge');
    var badgeIco = byId('dp-badge-icone');
    var badgeNom = byId('dp-badge-nom');
    if (badgeIco) clear(badgeIco);
    if (p.badge) {
      if (badgeEl) badgeEl.hidden = false;
      var badgeIcon = p.menu && p.menu.type === 'QUEST_GIVER' ? 'quete-pnj' : (p.menu && p.menu.type === 'MERCHANT' ? 'marchand' : 'pnj');
      if (badgeIco) badgeIco.appendChild(icon(badgeIcon));
      if (badgeNom) badgeNom.textContent = p.badge;
    } else {
      if (badgeEl) badgeEl.hidden = true;
      if (badgeNom) badgeNom.textContent = '';
    }
  }

  function renderPhrase() {
    var node = byId('dp-phrase');
    if (!node) return;
    node.textContent = quoteLine(model.pages[model.page]);
  }

  function renderPager() {
    var total = model.pages.length;
    var page = model.page;
    var dotsEl = byId('dp-dots');
    if (dotsEl) {
      clear(dotsEl);
      for (var i = 0; i < total; i++) {
        dotsEl.appendChild(el('span', 'dots-dot' + (i === page ? ' est-actif' : '')));
      }
    }
    var pageEl = byId('dp-page');
    if (pageEl) pageEl.textContent = 'Page ' + (page + 1) + '/' + total;
    var prec = byId('dp-prec');
    var suiv = byId('dp-suiv');
    var single = total <= 1;
    if (prec) {
      prec.hidden = single;
      prec.disabled = page <= 0;
    }
    if (suiv) {
      suiv.hidden = single;
      suiv.disabled = page >= total - 1;
    }
  }

  function setBtn(btn, iconName, label) {
    if (!btn) return;
    clear(btn);
    btn.appendChild(icon(iconName));
    btn.appendChild(el('span', null, label));
  }

  function renderFooter() {
    var p = model.pnj;
    var total = model.pages.length;
    var last = model.page >= total - 1;
    var menu = menuInfo(p);
    var primary = byId('dp-btn-primaire');
    var menuBtn = byId('dp-btn-menu');
    var fermer = byId('dp-btn-fermer');

    if (fermer) setBtn(fermer, 'close', t('ui.action.fermer'));

    if (primary) {
      if (last && menu) {
        setBtn(primary, menu.icon, menu.label);
        primary.setAttribute('data-action', 'menu');
      } else {
        setBtn(primary, 'arrow-right', t('ui.action.continuer'));
        primary.setAttribute('data-action', last ? 'close' : 'next');
      }
      primary.className = 'btn btn-or dp-btn-primaire';
      primary.hidden = false;
    }

    if (menuBtn) {
      if (menu && !last) {
        setBtn(menuBtn, menu.icon, menu.label);
        menuBtn.hidden = false;
      } else {
        menuBtn.hidden = true;
      }
    }
  }

  function renderAll() {
    var indispo = model.state === 'indisponible';
    var corps = byId('dp-corps');
    var bloque = byId('etat-indisponible');
    if (corps) corps.hidden = indispo;
    if (bloque) bloque.hidden = !indispo;
    renderPlayer(model.player);
    if (indispo) return;

    var p = model.pnj;
    if (!p) {
      if (corps) corps.hidden = true;
      if (bloque) bloque.hidden = false;
      return;
    }
    var fac = factionMeta(p.faction);
    renderIdentity(p, fac);
    renderPortrait(p, fac);
    renderPhrase();
    renderPager();
    renderFooter();
    var card = byId('dp-card');
    if (card) {
      card.setAttribute('data-pnj', p.id);
      card.setAttribute('data-page', String(model.page));
    }
  }

  /* ---------- Actions ---------- */

  function relativeHref(base, key, value) {
    if (!value) return base;
    var sep = base.indexOf('?') === -1 ? '?' : '&';
    return base + sep + key + '=' + encodeURIComponent(String(value));
  }

  function closeDialogue() {
    if (model.state === 'indisponible') return;
    var p = model.pnj;
    tw.emitAction('dialogue.close', { pnjId: p ? p.id : null });
    if (tw.isDemo && tw.isDemo()) showToast('info', 'Dialogue fermé.');
  }

  function requestPage(target) {
    if (model.state === 'indisponible') return;
    var total = model.pages.length;
    var next = Math.max(0, Math.min(total - 1, target));
    var p = model.pnj;
    /* Le bridge réserve le champ « page » (page courante) : la cible de pagination voyage dans
       « targetPage » (0-based) pour ne pas être écrasée. */
    tw.emitAction('dialogue.next', { pnjId: p ? p.id : null, targetPage: next });
    if (tw.isDemo && tw.isDemo()) {
      model.page = next;
      renderAll();
    }
  }

  function advance() {
    if (model.state === 'indisponible') return;
    var total = model.pages.length;
    if (model.page >= total - 1) {
      closeDialogue();
      return;
    }
    requestPage(model.page + 1);
  }

  function openMenu() {
    if (model.state === 'indisponible') return;
    var p = model.pnj;
    var menu = menuInfo(p);
    if (!menu || !p || !p.menu) return;
    tw.emitAction(menu.action, { pnjId: p.id, menuId: p.menu.id });
    /* Avec hôte, la navigation est pilotée par le serveur (menu_open → écran WebGUI) :
       aucune navigation file:// locale (pages inlinées, chemin absent). */
    if (!(tw.hasHost && tw.hasHost())) {
      if (menu.kind === 'marchand') {
        window.location.assign(relativeHref('../marchand/index.html', 'menu', p.menu.id));
      } else {
        window.location.assign(relativeHref('../quete-pnj/index.html', 'pnj', p.id));
      }
    }
  }

  function navigateFromBridge(detail) {
    if (!detail || !detail.page) return;
    if (tw.hasHost && tw.hasHost()) return;
    var p = model.pnj;
    if (detail.page === 'marchand') {
      var menuId = detail.menu || (p && p.menu ? p.menu.id : '');
      window.location.assign(relativeHref('../marchand/index.html', 'menu', menuId));
    } else if (detail.page === 'quete-pnj') {
      var pnjId = detail.pnj || (p ? p.id : '');
      window.location.assign(relativeHref('../quete-pnj/index.html', 'pnj', pnjId));
    }
  }

  function applyState(st) {
    if (!st || typeof st !== 'object') return;
    if (st.player && typeof st.player === 'object') {
      model.player = JSON.parse(JSON.stringify(st.player));
    }
    var list = Array.isArray(st.pnjs) && st.pnjs.length ? st.pnjs : null;
    if (list && model.pnj) {
      var found = findPnj(model.pnj.id, list);
      if (found) {
        model.pnj = found;
        model.pages = pagesOf(found);
      }
    }
    if (st.dialogue && typeof st.dialogue === 'object') {
      if (st.dialogue.pnjId && (!model.pnj || st.dialogue.pnjId !== model.pnj.id)) {
        var nextPnj = findPnj(st.dialogue.pnjId, list || dataPnjList());
        if (nextPnj) {
          model.pnj = nextPnj;
          model.pages = pagesOf(nextPnj);
        }
      }
      var pg = st.dialogue.page;
      var n = typeof pg === 'number' ? pg : parseInt(pg, 10);
      if (isFinite(n)) {
        model.page = Math.max(0, Math.min(model.pages.length - 1, Math.floor(n)));
      }
    }
    renderAll();
  }

  function onPrimaryClick(evt) {
    if (evt) evt.preventDefault();
    var primary = byId('dp-btn-primaire');
    if (!primary) return;
    var action = primary.getAttribute('data-action');
    if (action === 'menu') openMenu();
    else if (action === 'next') advance();
    else closeDialogue();
  }

  function onMenuClick(evt) {
    if (evt) evt.preventDefault();
    openMenu();
  }

  function onKeydown(evt) {
    if (!evt || model.state === 'indisponible') return;
    var key = evt.key;
    if (key === 'Escape' || key === 'Esc') {
      evt.preventDefault();
      closeDialogue();
      return;
    }
    if (evt.repeat || evt.altKey || evt.ctrlKey || evt.metaKey) return;
    if (key !== 'Enter' && key !== ' ' && key !== 'Spacebar') return;
    var target = evt.target;
    if (target && target.closest && target.closest('button, a, input, select, textarea, [contenteditable="true"]')) return;
    evt.preventDefault();
    advance();
  }

  function bind() {
    var primary = byId('dp-btn-primaire');
    if (primary) primary.addEventListener('click', onPrimaryClick);
    var menuBtn = byId('dp-btn-menu');
    if (menuBtn) menuBtn.addEventListener('click', onMenuClick);
    var fermer = byId('dp-btn-fermer');
    if (fermer) {
      fermer.addEventListener('click', function (evt) {
        evt.preventDefault();
        closeDialogue();
      });
    }
    var prec = byId('dp-prec');
    if (prec) {
      prec.addEventListener('click', function () {
        requestPage(model.page - 1);
      });
    }
    var suiv = byId('dp-suiv');
    if (suiv) {
      suiv.addEventListener('click', function () {
        requestPage(model.page + 1);
      });
    }
    doc.addEventListener('keydown', onKeydown);
  }

  /* ---------- Démarrage ---------- */

  function init() {
    var d = (tw.data && tw.data()) || DATA;
    model.player = d && d.player ? JSON.parse(JSON.stringify(d.player)) : null;
    model.state = STATE;

    if (STATE !== 'indisponible') {
      var p = resolvePnj();
      model.pnj = p ? JSON.parse(JSON.stringify(p)) : null;
      model.pages = pagesOf(model.pnj);
      model.page = p ? initialPage(model.pages.length) : 0;
    }

    tw.registerPage('dialogue-pnj', {
      routes: ROUTES,
      onState: applyState,
      onNavigate: navigateFromBridge
    });
    bind();
    renderAll();
    if (tw.applyHoverParam) tw.applyHoverParam();
    if (tw.applyCaptureParams) tw.applyCaptureParams();
  }

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', init);
  else init();
})();
