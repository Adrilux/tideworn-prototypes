/*! E3 — Compétences · page e3-competences · accent #5AE6B5
 * Lit window.TIDEWORN_DEMO_DATA et passe par window.tideworn (bridge v1.1).
 * Aucune injection HTML de données : tout est construit via createElement/textContent.
 */
(function () {
  'use strict';

  var doc = document;
  var tw = window.tideworn;
  var DATA = window.TIDEWORN_DEMO_DATA || { player: {}, classes: [], i18n: {} };
  var STATE = tw.getParam('state') || 'nominal';
  var ROUTES = {
    'e1-menu': '../e1-menu/', 'e2-personnage': '../e2-personnage/',
    'e3-competences': '../e3-competences/', 'e4-argent': '../e4-argent/',
    'e5-quetes': '../e5-quetes/', 'e6-equipement': '../e6-equipement/',
    'e7-reglages': '../e7-reglages/', 'e8-coffres': '../e8-coffres/',
    'inventaire': '../inventaire/', 'marchand': '../marchand/',
    'quete-pnj': '../quete-pnj/', 'dialogue-pnj': '../dialogue-pnj/',
    'coffres': '../coffres/'
  };

  var model = {
    player: null,
    classe: null,
    noeuds: [],
    pouvoirs: [],
    points: 0,
    selectedId: null,
    activeRow: 1
  };
  var toastTimer = null;

  function byId(id) { return doc.getElementById(id); }
  function t(key) { return tw.i18n(key); }
  function fmt(n) { return tw.formatNumber(n); }
  function el(tag, cls, text) {
    var n = doc.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = String(text);
    return n;
  }
  function icon(name) {
    return window.tidewornIcons ? window.tidewornIcons.icon(name) : el('span', 'icon');
  }
  function clear(node) { while (node && node.firstChild) node.removeChild(node.firstChild); }
  function clone(v) { return JSON.parse(JSON.stringify(v)); }
  function frac(x) { return String(Math.round(x * 100) / 100).replace('.', ','); }

  /* ---------- Toasts ---------- */
  function showToast(kind, message) {
    var node = byId('toast');
    if (!node || !message) return;
    node.className = 'toast est-visible ' + (kind === 'erreur' ? 'est-erreur' : kind === 'succes' ? 'est-succes' : 'est-info');
    clear(node);
    node.appendChild(icon(kind === 'erreur' ? 'alert' : kind === 'succes' ? 'check' : 'spark'));
    node.appendChild(el('span', null, message));
    if (toastTimer) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () {
      node.className = 'toast ' + (kind === 'erreur' ? 'est-erreur' : kind === 'succes' ? 'est-succes' : 'est-info');
    }, 3500);
  }
  window.addEventListener('tideworn:toast', function (evt) {
    var d = evt.detail || {};
    showToast(d.type || 'info', d.message || '');
  });

  /* ---------- Chip joueur ---------- */
  function renderChip(p) {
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

  /* ---------- Données dérivées ---------- */
  function nodeById(id) {
    for (var i = 0; i < model.noeuds.length; i++) if (model.noeuds[i].id === id) return model.noeuds[i];
    return null;
  }
  function powerById(id) {
    for (var i = 0; i < model.pouvoirs.length; i++) if (model.pouvoirs[i].id === id) return model.pouvoirs[i];
    return null;
  }
  function prereqManquants(n) {
    var out = [];
    if (!n || !n.prerequis) return out;
    for (var i = 0; i < n.prerequis.length; i++) {
      var p = nodeById(n.prerequis[i]);
      if (!p || !p.appris) out.push(p ? p.nom : n.prerequis[i]);
    }
    return out;
  }
  function nbAppris() {
    var c = 0;
    for (var i = 0; i < model.noeuds.length; i++) if (model.noeuds[i].appris) c++;
    return c;
  }
  function maxRow() {
    var m = 1;
    for (var i = 0; i < model.noeuds.length; i++) if (model.noeuds[i].row > m) m = model.noeuds[i].row;
    return m;
  }
  function rowNodes(row) {
    var out = [];
    for (var i = 0; i < model.noeuds.length; i++) if (model.noeuds[i].row === row) out.push(model.noeuds[i]);
    return out;
  }
  /* L'onglet actif et l'arbre suivent toujours la rangée du nœud sélectionné. */
  function syncActiveRowToSelection() {
    var n = nodeById(model.selectedId);
    if (n) model.activeRow = n.row;
  }
  function hexRgb(hex) {
    var h = String(hex || '').replace('#', '');
    if (h.length === 3) h = h.charAt(0) + h.charAt(0) + h.charAt(1) + h.charAt(1) + h.charAt(2) + h.charAt(2);
    var n = parseInt(h, 16);
    if (isNaN(n)) return '216,154,94';
    return ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255);
  }

  /* ---------- En-tête classe ---------- */
  function renderClasse() {
    var cl = model.classe || {};
    var accent = cl.accent || '#D89A5E';
    var med = byId('e3-classe-medaillon');
    if (med) {
      med.style.setProperty('--accent', accent);
      med.style.setProperty('--accent-rgb', hexRgb(accent));
    }
    var nom = byId('e3-classe-nom');
    if (nom) nom.textContent = cl.nom || '';
    var role = byId('e3-classe-role');
    if (role) role.textContent = cl.role || '';
    var kicker = byId('e3-classe-kicker');
    if (kicker) kicker.textContent = t('ui.e3.classe_actuelle');
    var st = byId('e3-sous-titre');
    if (st) st.textContent = t('ui.e3.arbre') + ' · ' + (cl.nom || '');
    var h1 = byId('e3-titre');
    if (h1) h1.textContent = t('ui.action.competences');

    var pts = byId('e3-points');
    if (pts) pts.classList.toggle('est-vide', model.points <= 0);
    var ptsTxt = byId('e3-points-texte');
    if (ptsTxt) ptsTxt.textContent = t('ui.e3.points_dispo').replace('%s', fmt(model.points));

    var reset = byId('btn-reinitialiser');
    if (reset) {
      var ok = !tw.hasHost();
      reset.disabled = !ok;
      reset.classList.toggle('is-disabled', !ok);
      if (!ok) reset.setAttribute('title', t('ui.erreur.hote_seulement'));
      else reset.removeAttribute('title');
    }

    var meta = byId('e3-arbre-meta');
    if (meta) meta.textContent = fmt(model.noeuds.length) + ' nœuds · ' + fmt(nbAppris()) + ' ' + t('ui.e3.appris').toLowerCase();
  }

  /* ---------- Onglets par rangée ---------- */
  function renderTabs() {
    var tabs = byId('e3-tabs');
    if (!tabs) return;
    clear(tabs);
    var max = maxRow();
    for (var r = 1; r <= max; r++) {
      var tab = el('button', 'tab' + (r === model.activeRow ? ' est-actif' : ''));
      tab.type = 'button';
      tab.setAttribute('role', 'tab');
      tab.id = 'e3-tab-r' + r;
      tab.setAttribute('aria-selected', r === model.activeRow ? 'true' : 'false');
      tab.setAttribute('aria-controls', 'e3-tree');
      tab.setAttribute('data-row', String(r));
      tab.appendChild(el('span', null, t('ui.e3.rang') + ' ' + r));
      tabs.appendChild(tab);
    }
    var panel = byId('e3-tree');
    if (panel) panel.setAttribute('aria-labelledby', 'e3-tab-r' + model.activeRow);
  }

  /* ---------- Arbre ---------- */
  function buildNodeCard(n) {
    var manquants = prereqManquants(n);
    var locked = !n.appris && manquants.length > 0;
    var insuffisant = !n.appris && !locked && model.points < Number(n.cost || 0);
    var picked = model.selectedId === n.id;

    var card = el('button', 'skill-node');
    card.type = 'button';
    card.id = 'node-' + n.id;
    card.setAttribute('data-node', n.id);
    card.setAttribute('data-skill', n.id);
    card.setAttribute('data-row', String(n.row));
    card.setAttribute('data-kind', n.kindFr || (n.kind === 'power' ? 'pouvoir' : 'passif'));
    card.setAttribute('aria-pressed', picked ? 'true' : 'false');
    if (n.appris) card.classList.add('est-appris');
    if (locked) card.classList.add('is-locked');
    if (insuffisant) card.classList.add('is-disabled');
    if (picked) card.classList.add('is-active');

    var rail = el('span', 'skill-rail');
    rail.appendChild(el('span', 'skill-rang', 'R' + n.row));
    var glyphe = el('span', 'skill-glyphe');
    glyphe.appendChild(icon(n.kind === 'power' ? 'spark' : 'shield'));
    rail.appendChild(glyphe);
    card.appendChild(rail);

    var corps = el('span', 'skill-node-corps');
    var titre = el('span', 'skill-node-titre');
    titre.appendChild(el('span', 'skill-node-nom', n.nom || ''));
    titre.appendChild(el('span', 'badge' + (n.kind === 'power' ? ' badge-pouvoir' : ' badge-passif'), n.kind === 'power' ? t('ui.e3.pouvoir') : t('ui.e3.passif')));
    corps.appendChild(titre);
    corps.appendChild(el('span', 'skill-node-desc', n.effet || n.description || ''));
    card.appendChild(corps);

    var meta = el('span', 'skill-node-meta');
    var cout = el('span', 'skill-node-cout', t('ui.e3.cout').replace('%s', fmt(n.cost || 0)));
    meta.appendChild(cout);
    var etat = el('span', 'skill-etat');
    if (n.appris) {
      etat.classList.add('est-appris');
      etat.appendChild(icon('check'));
      etat.appendChild(el('span', null, t('ui.e3.appris')));
    } else if (locked) {
      etat.appendChild(icon('lock'));
      etat.appendChild(el('span', null, t('ui.e4.verrouille')));
    } else if (insuffisant) {
      etat.appendChild(icon('alert'));
      etat.appendChild(el('span', null, t('ui.e3.a_apprendre')));
    } else {
      etat.classList.add('est-pret');
      etat.appendChild(icon('plus'));
      etat.appendChild(el('span', null, t('ui.e3.a_apprendre')));
    }
    meta.appendChild(etat);
    card.appendChild(meta);
    return card;
  }

  function renderTree() {
    var panel = byId('e3-tree');
    if (!panel) return;
    clear(panel);
    var max = Math.min(model.activeRow, maxRow());
    var count = 0;
    for (var r = 1; r <= max; r++) {
      var nodes = rowNodes(r);
      for (var i = 0; i < nodes.length; i++) {
        panel.appendChild(buildNodeCard(nodes[i]));
        count++;
      }
    }
    if (!count) panel.appendChild(el('div', 'etat-vide', t('ui.e3.tous_bloques')));
  }

  /* ---------- Détail ---------- */
  function statBox(label, valeur) {
    var box = el('div', 'e3-stat');
    box.appendChild(el('span', 'e3-stat-label', label));
    box.appendChild(el('span', 'e3-stat-valeur', valeur));
    return box;
  }

  function renderCompactEtat(n, locked, insuffisant, manquants) {
    var box = byId('e3-compact-etat');
    if (!box) return;
    clear(box);
    if (!n) return;
    var etat = el('span', 'skill-etat');
    var info = '';
    if (n.appris) {
      etat.classList.add('est-appris');
      etat.appendChild(icon('check'));
      etat.appendChild(el('span', null, t('ui.e3.appris')));
      info = t('ui.e3.rang') + ' ' + n.row;
    } else if (locked) {
      etat.appendChild(icon('lock'));
      etat.appendChild(el('span', null, t('ui.e4.verrouille')));
      info = t('ui.e3.verrouille_texte').replace('%s', manquants.join(', '));
    } else if (insuffisant) {
      etat.classList.add('est-insuffisant');
      etat.appendChild(icon('alert'));
      etat.appendChild(el('span', null, t('ui.e3.a_apprendre')));
      info = t('ui.erreur.points_insuffisants');
    } else {
      etat.classList.add('est-pret');
      etat.appendChild(icon('plus'));
      etat.appendChild(el('span', null, t('ui.e3.a_apprendre')));
      info = t('ui.e3.cout').replace('%s', fmt(n.cost || 0)) + ' · ' + t('ui.e3.points_dispo').replace('%s', fmt(model.points));
    }
    box.appendChild(etat);
    box.appendChild(el('span', 'e3-compact-nom', n.nom || ''));
    box.appendChild(el('span', 'e3-compact-info', info));
  }

  function renderDetail() {
    var detail = byId('e3-detail');
    var meta = byId('e3-detail-meta');
    if (!detail) return;
    clear(detail);
    var panel = byId('e3-detail-panel');

    var n = nodeById(model.selectedId);
    if (!n) {
      if (panel) panel.classList.add('est-vide');
      renderCompactEtat(null, false, false, []);
      detail.appendChild(el('p', 'row-desc', t('ui.e3.tous_bloques')));
      return;
    }
    if (panel) panel.classList.remove('est-vide');
    if (meta) meta.textContent = t('ui.e3.rang') + ' ' + n.row;

    var manquants = prereqManquants(n);
    var locked = !n.appris && manquants.length > 0;
    var insuffisant = !n.appris && !locked && model.points < Number(n.cost || 0);

    renderCompactEtat(n, locked, insuffisant, manquants);
    detail.classList.toggle('est-locked', locked);

    var entete = el('div', 'e3-detail-entete');
    var glyphe = el('span', 'e3-detail-glyphe');
    glyphe.setAttribute('data-kind', n.kind === 'power' ? 'pouvoir' : 'passif');
    glyphe.appendChild(icon(n.kind === 'power' ? 'spark' : 'shield'));
    entete.appendChild(glyphe);
    var titres = el('div', 'e3-detail-titres');
    var nom = el('h3', 'e3-detail-nom', n.nom || '');
    titres.appendChild(nom);
    var badges = el('p', 'e3-detail-badges');
    badges.appendChild(el('span', 'badge' + (n.kind === 'power' ? ' badge-pouvoir' : ' badge-passif'), n.kind === 'power' ? t('ui.e3.pouvoir') : t('ui.e3.passif')));
    if (n.appris) {
      var bApp = el('span', 'badge badge-statut est-suivie');
      bApp.appendChild(icon('check'));
      bApp.appendChild(el('span', null, t('ui.e3.appris')));
      badges.appendChild(bApp);
    }
    titres.appendChild(badges);
    entete.appendChild(titres);
    detail.appendChild(entete);

    detail.appendChild(el('p', 'e3-detail-desc', n.description || ''));

    var blocEffets = el('div', 'e3-detail-bloc');
    blocEffets.appendChild(el('p', 'e3-detail-sous-titre', t('ui.e3.effets')));
    var ul = el('ul', 'e3-effets');
    var effets = (n.effets && n.effets.length) ? n.effets : (n.effet ? [n.effet] : []);
    for (var i = 0; i < effets.length; i++) {
      var li = el('li');
      li.appendChild(icon('arrow'));
      li.appendChild(el('span', null, effets[i]));
      ul.appendChild(li);
    }
    blocEffets.appendChild(ul);
    detail.appendChild(blocEffets);

    var pw = n.kind === 'power' && n.powerId ? powerById(n.powerId) : null;
    if (pw) {
      var stats = el('div', 'e3-stats');
      stats.appendChild(statBox(t('ui.e3.mana'), fmt(pw.mana) + ' ' + t('ui.e3.mana').toLowerCase()));
      stats.appendChild(statBox(t('ui.e3.recharge'), fmt(pw.rechargeSec) + ' s'));
      if (pw.occupationTicks != null) stats.appendChild(statBox(t('ui.e3.incantation'), frac(Number(pw.occupationTicks) / 20) + ' s'));
      if (Number(pw.damage) > 0) stats.appendChild(statBox(t('ui.e3.degats'), fmt(pw.damage)));
      detail.appendChild(stats);
    }

    var blocPre = el('div', 'e3-detail-bloc');
    blocPre.appendChild(el('p', 'e3-detail-sous-titre', t('ui.e3.prerequis')));
    var pre = el('div', 'e3-prereq');
    if (!n.prerequis || !n.prerequis.length) {
      pre.appendChild(el('span', 'e3-prereq-item est-appris', t('ui.e3.aucun_prerequis')));
    } else {
      var liste = el('div', 'e3-prereq-liste');
      for (var j = 0; j < n.prerequis.length; j++) {
        var pn = nodeById(n.prerequis[j]);
        var item = el('span', 'e3-prereq-item' + (pn && pn.appris ? ' est-appris' : ''));
        item.appendChild(icon(pn && pn.appris ? 'check' : 'lock'));
        item.appendChild(el('span', null, pn ? pn.nom : n.prerequis[j]));
        liste.appendChild(item);
      }
      pre.appendChild(liste);
    }
    blocPre.appendChild(pre);
    detail.appendChild(blocPre);

    var cout = el('div', 'e3-detail-cout');
    cout.appendChild(el('span', null, t('ui.e3.cout').replace('%s', fmt(n.cost || 0))));
    var bPoints = el('b', null, t('ui.e3.points_dispo').replace('%s', fmt(model.points)));
    cout.appendChild(bPoints);
    detail.appendChild(cout);

    if (n.appris) {
      var mApp = el('p', 'e3-message est-appris');
      mApp.appendChild(icon('check'));
      mApp.appendChild(el('span', null, t('ui.e3.appris')));
      detail.appendChild(mApp);
    } else if (locked) {
      var mLock = el('p', 'e3-message est-verrouille');
      mLock.appendChild(icon('lock'));
      var sp = el('span');
      var txt = t('ui.e3.verrouille_texte');
      var parts = txt.split('%s');
      sp.appendChild(doc.createTextNode(parts[0] || ''));
      sp.appendChild(el('b', null, manquants.join(', ')));
      sp.appendChild(doc.createTextNode(parts[1] || ''));
      mLock.appendChild(sp);
      detail.appendChild(mLock);
    } else if (insuffisant) {
      var mIns = el('p', 'e3-message est-insuffisant');
      mIns.appendChild(icon('alert'));
      mIns.appendChild(el('span', null, t('ui.erreur.points_insuffisants')));
      detail.appendChild(mIns);
    }

    var actions = el('div', 'e3-detail-actions');
    var btn = el('button', 'btn btn-or');
    btn.type = 'button';
    btn.id = 'btn-apprendre';
    var icBtn = icon(n.appris ? 'check' : 'spark');
    btn.appendChild(icBtn);
    btn.appendChild(el('span', null, n.appris ? t('ui.e3.appris') : t('ui.action.apprendre')));
    var enabled = !n.appris && !locked && !insuffisant && !tw.hasHost();
    if (!enabled) {
      btn.disabled = true;
      btn.classList.add('is-disabled');
      btn.setAttribute('aria-disabled', 'true');
      if (tw.hasHost() && !n.appris && !locked && !insuffisant) btn.setAttribute('title', t('ui.erreur.hote_seulement'));
    }
    btn.addEventListener('click', function () { demanderApprentissage(n.id); });
    actions.appendChild(btn);
    detail.appendChild(actions);
  }

  /* ---------- Rendu global ---------- */
  function renderAll() {
    if (STATE === 'indisponible') {
      var corps = byId('e3-corps');
      var indispo = byId('etat-indisponible');
      if (corps) corps.hidden = true;
      if (indispo) indispo.hidden = false;
      renderChip(model.player);
      return;
    }
    var corps2 = byId('e3-corps');
    var indispo2 = byId('etat-indisponible');
    if (corps2) corps2.hidden = false;
    if (indispo2) indispo2.hidden = true;
    renderChip(model.player);
    renderClasse();
    renderTabs();
    renderTree();
    renderDetail();
  }

  /* ---------- Actions ---------- */
  function demanderApprentissage(nodeId) {
    var n = nodeById(nodeId);
    if (!n || n.appris) return;
    if (tw.hasHost()) { showToast('info', t('ui.erreur.hote_seulement')); return; }
    var manquants = prereqManquants(n);
    if (manquants.length) {
      showToast('erreur', t('ui.erreur.apprenez_d_abord').replace('%s', manquants.join(', ')));
      return;
    }
    if (model.points < Number(n.cost || 0)) {
      showToast('erreur', t('ui.erreur.points_insuffisants'));
      return;
    }
    tw.emitAction('skill.learn', { classeId: model.classe ? model.classe.id : null, nodeId: nodeId });
  }

  function reinitialiser() {
    if (tw.hasHost()) { showToast('info', t('ui.erreur.hote_seulement')); return; }
    var d = DATA;
    var cl = null;
    for (var i = 0; i < (d.classes || []).length; i++) if (model.classe && d.classes[i].id === model.classe.id) cl = d.classes[i];
    if (!cl && d.classes && d.classes.length) cl = d.classes[0];
    if (!cl) return;
    model.noeuds = clone(cl.noeuds || []);
    model.pouvoirs = clone(cl.pouvoirs || []);
    model.points = Number(d.player && d.player.pointsCompetences) || 0;
    if (STATE === 'insuffisant') model.points = 1;
    model.selectedId = STATE === 'verrouille' ? 'guerrier_r4' : 'guerrier_r2';
    if (!nodeById(model.selectedId) && model.noeuds.length) model.selectedId = model.noeuds[0].id;
    syncActiveRowToSelection();
    showToast('info', t('ui.action.reinitialiser'));
    renderAll();
  }

  function selectTab(row) {
    model.activeRow = row;
    var nodes = rowNodes(row);
    if (nodes.length) model.selectedId = nodes[0].id;
    renderTabs();
    renderTree();
    renderDetail();
    var activeCard = byId('node-' + model.selectedId);
    if (activeCard && typeof activeCard.scrollIntoView === 'function') {
      activeCard.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
    var tab = byId('e3-tab-r' + row);
    if (tab) tab.focus();
  }

  function bind() {
    var tabs = byId('e3-tabs');
    if (tabs) {
      tabs.addEventListener('click', function (evt) {
        var tab = evt.target && evt.target.closest ? evt.target.closest('.tab[data-row]') : null;
        if (!tab) return;
        selectTab(parseInt(tab.getAttribute('data-row'), 10) || 1);
      });
      tabs.addEventListener('keydown', function (evt) {
        if (evt.key !== 'ArrowLeft' && evt.key !== 'ArrowRight' && evt.key !== 'Home' && evt.key !== 'End') return;
        var max = maxRow();
        var next = model.activeRow;
        if (evt.key === 'ArrowLeft') next = Math.max(1, model.activeRow - 1);
        else if (evt.key === 'ArrowRight') next = Math.min(max, model.activeRow + 1);
        else if (evt.key === 'Home') next = 1;
        else if (evt.key === 'End') next = max;
        evt.preventDefault();
        if (next !== model.activeRow) selectTab(next);
      });
    }
    var tree = byId('e3-tree');
    if (tree) {
      tree.addEventListener('click', function (evt) {
        var card = evt.target && evt.target.closest ? evt.target.closest('.skill-node') : null;
        if (!card) return;
        var id = card.getAttribute('data-node');
        if (id) {
          model.selectedId = id;
          var picked = nodeById(id);
          if (picked) model.activeRow = picked.row;
          renderTabs();
          renderTree();
          renderDetail();
          var again = byId('node-' + id);
          if (again) again.focus();
        }
      });
    }
    var reset = byId('btn-reinitialiser');
    if (reset) reset.addEventListener('click', reinitialiser);
  }

  /* ---------- Démarrage ---------- */
  function init() {
    var d = tw.data ? tw.data() : DATA;
    var player = clone((d && d.player) || DATA.player || {});
    model.player = player;
    var classes = (d && d.classes) || DATA.classes || [];
    var cl = classes.length ? clone(classes[0]) : null;
    for (var i = 0; i < classes.length; i++) if (classes[i].id === player.classe) cl = clone(classes[i]);
    model.classe = cl;
    model.noeuds = cl ? clone(cl.noeuds || []) : [];
    model.pouvoirs = cl ? clone(cl.pouvoirs || []) : [];
    model.points = Number(player.pointsCompetences) || 0;

    if (STATE === 'selection') model.selectedId = 'guerrier_r3';
    else if (STATE === 'insuffisant') { model.points = 1; model.selectedId = 'guerrier_r3'; }
    else if (STATE === 'verrouille') model.selectedId = 'guerrier_r4';
    else model.selectedId = 'guerrier_r2';
    if (!nodeById(model.selectedId) && model.noeuds.length) model.selectedId = model.noeuds[0].id;
    syncActiveRowToSelection();

    tw.registerPage('e3-competences', {
      routes: ROUTES,
      onState: function (st) {
        if (!st) return;
        if (st.classe && model.classe) {
          if (st.classe.nom) model.classe.nom = st.classe.nom;
          if (st.classe.accent) model.classe.accent = st.classe.accent;
          if (st.classe.role) model.classe.role = st.classe.role;
        }
        if (Array.isArray(st.noeuds)) model.noeuds = st.noeuds;
        if (st.pouvoirs) {
          if (Array.isArray(st.pouvoirs)) model.pouvoirs = st.pouvoirs;
          else {
            var arr = [];
            for (var k in st.pouvoirs) if (Object.prototype.hasOwnProperty.call(st.pouvoirs, k) && st.pouvoirs[k]) arr.push(st.pouvoirs[k]);
            if (arr.length) model.pouvoirs = arr;
          }
        }
        if (typeof st.points === 'number') model.points = st.points;
        if (st.player) model.player = st.player;
        if (!nodeById(model.selectedId) && model.noeuds.length) model.selectedId = model.noeuds[0].id;
        syncActiveRowToSelection();
        renderAll();
      }
    });
    bind();
    renderAll();
    tw.applyHoverParam();
  }

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', init);
  else init();
})();
