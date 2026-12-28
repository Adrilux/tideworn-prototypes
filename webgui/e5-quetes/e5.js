/*! E5 — Quêtes · page e5-quetes · accent #3ED6D6
 * Lit window.TIDEWORN_DEMO_DATA et passe par window.tideworn (bridge v1.1).
 * Aucun HTML injecté : tout est construit via createElement/textContent.
 */
(function () {
  'use strict';

  var doc = document;
  var tw = window.tideworn;
  var DATA = window.TIDEWORN_DEMO_DATA || { player: {}, quests: [], pnjs: [], i18n: {} };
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
  var TABS = ['en-cours', 'disponibles', 'terminees'];
  var TAB_IDS = {
    'en-cours': 'e5-tab-en-cours',
    'disponibles': 'e5-tab-disponibles',
    'terminees': 'e5-tab-terminees'
  };
  var CPT_IDS = {
    'en-cours': 'e5-cpt-en-cours',
    'disponibles': 'e5-cpt-disponibles',
    'terminees': 'e5-cpt-terminees'
  };
  var VIEW_TAB = {
    'quest.accept': 'en-cours',
    'quest.track': 'en-cours',
    'quest.abandon': 'disponibles',
    'quest.claim': 'terminees'
  };
  var TYPE_KEY = {
    PRINCIPALE: 'tideworn.quest.type.main',
    SECONDAIRE: 'tideworn.quest.type.side',
    SECRETE: 'tideworn.quest.type.secret'
  };
  var TYPE_FR = {
    PRINCIPALE: 'Principale',
    SECONDAIRE: 'Secondaire',
    SECRETE: 'Secrète'
  };

  var model = {
    player: null,
    quests: [],
    pnjs: [],
    i18n: {},
    onglet: 'en-cours',
    selectedId: null,
    pendingView: null,
    pendingAction: null,
    pendingAbandon: null,
    lastFocus: null,
    stickyToast: false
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
  function closest(node, sel) {
    return node && node.closest ? node.closest(sel) : null;
  }
  function hasI18n(key) {
    return Object.prototype.hasOwnProperty.call(model.i18n || {}, key) && model.i18n[key] != null;
  }

  /* ---------- Toasts ---------- */
  function showToast(kind, message, sticky) {
    var node = byId('toast');
    if (!node || !message) return;
    var type = kind === 'erreur' ? 'erreur' : (kind === 'succes' ? 'succes' : 'info');
    node.className = 'toast est-visible est-' + type;
    clear(node);
    node.appendChild(icon(type === 'erreur' ? 'alert' : (type === 'succes' ? 'check' : 'spark')));
    node.appendChild(el('span', null, message));
    if (toastTimer) { window.clearTimeout(toastTimer); toastTimer = null; }
    if (!sticky) {
      toastTimer = window.setTimeout(function () {
        node.className = 'toast est-' + type;
      }, 3500);
    }
  }
  window.addEventListener('tideworn:toast', function (evt) {
    var d = evt.detail || {};
    showToast(d.type || 'info', d.message || '', model.stickyToast);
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

  /* ---------- Données de quête ---------- */
  function findQuest(id) {
    var qs = model.quests || [];
    for (var i = 0; i < qs.length; i++) if (qs[i].id === id) return qs[i];
    return null;
  }
  function questSlug(q) {
    return String(q && q.id ? q.id : '').replace(/^tideworn:/, '');
  }
  function questTitle(q) {
    if (!q) return '';
    /* Quête secrète masquée : ne jamais révéler le titre via la table i18n de démo. */
    if (q.masquee || q.masked) return q.nom || t('tideworn.quest.secret.unknown');
    var key = 'tideworn.quest.' + questSlug(q) + '.title';
    if (hasI18n(key)) return t(key);
    return q.nom || questSlug(q);
  }
  function questDesc(q) {
    if (!q) return '';
    if (q.masquee || q.masked) return q.description || t('tideworn.quest.secret.hint');
    var key = 'tideworn.quest.' + questSlug(q) + '.description';
    if (hasI18n(key)) return t(key);
    return q.description || '';
  }
  function pnjById(id) {
    var ps = model.pnjs || [];
    for (var i = 0; i < ps.length; i++) if (ps[i].id === id) return ps[i];
    return null;
  }
  function pnjName(q) {
    if (!q) return '';
    var p = pnjById(q.donneur);
    return p ? (p.nom || q.donneur) : (q.donneur || '');
  }
  function typeLabel(q) {
    var type = q && q.type ? String(q.type) : '';
    var key = TYPE_KEY[type];
    if (key && hasI18n(key)) return t(key);
    return TYPE_FR[type] || type;
  }
  function isReady(q) {
    if (!q) return false;
    if (q.etat === 'a-reclamer') return true;
    if (q.etat !== 'en-cours') return false;
    var ol = q.objectifs || [];
    if (!ol.length) return false;
    for (var i = 0; i < ol.length; i++) {
      if (Number(ol[i].x) < Number(ol[i].y)) return false;
    }
    return true;
  }
  function isSuivie(q) {
    if (!q) return false;
    var suivi = model.player && Array.isArray(model.player.suivi) ? model.player.suivi : null;
    if (suivi) return suivi.indexOf(q.id) !== -1;
    return !!q.suivi;
  }
  function followedQuests() {
    var out = [];
    var qs = model.quests || [];
    for (var i = 0; i < qs.length; i++) if (isSuivie(qs[i])) out.push(qs[i]);
    var suivi = model.player && Array.isArray(model.player.suivi) ? model.player.suivi : null;
    if (suivi) {
      out.sort(function (a, b) { return suivi.indexOf(a.id) - suivi.indexOf(b.id); });
    }
    return out;
  }
  function questProgress(q) {
    var list = (q && q.objectifs) || [];
    var tx = 0;
    var ty = 0;
    for (var i = 0; i < list.length; i++) {
      var x = Math.max(0, Number(list[i].x) || 0);
      var y = Math.max(0, Number(list[i].y) || 0);
      tx += Math.min(x, y);
      ty += y;
    }
    var ratio = ty > 0 ? Math.max(0, Math.min(1, tx / ty)) : (isReady(q) ? 1 : 0);
    if (q && q.etat === 'terminee') {
      /* Quête terminée : l'objectif est accompli même si la donnée de démo ne porte pas x = y. */
      return { x: ty, y: ty, ratio: 1 };
    }
    return { x: tx, y: ty, ratio: ratio };
  }
  function etatLabel(q) {
    if (!q) return '';
    if (q.etat === 'verrouillee') return t('ui.e1.quete_etat_verrouillee');
    if (q.etat === 'terminee') return t('ui.e1.quete_etat_terminee');
    if (isReady(q)) return t('ui.e1.quete_etat_a_reclamer');
    if (q.etat === 'en-cours') return t('ui.e1.quete_etat_en_cours');
    return t('ui.e1.quete_etat_disponible');
  }
  function categoryOf(q) {
    if (!q) return 'disponibles';
    if (q.etat === 'en-cours' || q.etat === 'a-reclamer') return 'en-cours';
    if (q.etat === 'terminee') return 'terminees';
    return 'disponibles';
  }
  function questsForTab(tab) {
    var out = [];
    var qs = model.quests || [];
    var i;
    if (tab === 'en-cours') {
      for (i = 0; i < qs.length; i++) if (qs[i].etat === 'en-cours' || qs[i].etat === 'a-reclamer') out.push(qs[i]);
    } else if (tab === 'terminees') {
      for (i = 0; i < qs.length; i++) if (qs[i].etat === 'terminee') out.push(qs[i]);
    } else {
      for (i = 0; i < qs.length; i++) if (qs[i].etat === 'disponible') out.push(qs[i]);
      for (i = 0; i < qs.length; i++) if (qs[i].etat === 'verrouillee') out.push(qs[i]);
    }
    return out;
  }
  function ensureSelection() {
    var list = questsForTab(model.onglet);
    var found = false;
    var i;
    if (model.pendingView && model.pendingView.onglet === model.onglet) {
      for (i = 0; i < list.length; i++) {
        if (list[i].id === model.pendingView.questId) {
          model.selectedId = model.pendingView.questId;
          model.pendingView = null;
          found = true;
          break;
        }
      }
    }
    if (!found) {
      for (i = 0; i < list.length; i++) if (list[i].id === model.selectedId) { found = true; break; }
    }
    if (!found) model.selectedId = list.length ? list[0].id : null;
    if (!list.length) model.selectedId = null;
  }

  /* ---------- Bandeau des suivies ---------- */
  function renderBandeau() {
    var maxTxt = byId('e5-max-texte');
    if (maxTxt) maxTxt.textContent = t('ui.e1.suivies_max');
    var suivies = followedQuests();
    var cpt = byId('e5-suivies-compteur');
    if (cpt) {
      var fullTxt = t('ui.e1.suivies_compteur').replace('%s', fmt(suivies.length));
      cpt.textContent = fmt(suivies.length) + ' / 3';
      cpt.setAttribute('title', fullTxt);
      cpt.setAttribute('aria-label', fullTxt);
    }
    var box = byId('e5-suivies-chips');
    if (!box) return;
    clear(box);
    if (!suivies.length) {
      box.appendChild(el('span', 'e5-suivies-vide', t('ui.etat.vide.quetes_suivies')));
      return;
    }
    for (var i = 0; i < suivies.length; i++) {
      var q = suivies[i];
      var prog = questProgress(q);
      var chip = el('button', 'e5-chip-suivie');
      chip.type = 'button';
      chip.setAttribute('data-quest', q.id);
      if (isReady(q)) chip.classList.add('est-prete');
      if (q.etat === 'terminee') chip.classList.add('est-terminee');
      chip.setAttribute('aria-label', t('ui.e1.quete_suivie') + ' · ' + questTitle(q) + ' · ' + fmt(prog.x) + ' / ' + fmt(prog.y));
      chip.appendChild(icon(isReady(q) || q.etat === 'terminee' ? 'spark' : 'check'));
      chip.appendChild(el('span', null, questTitle(q)));
      chip.appendChild(el('span', 'e5-chip-progress', fmt(prog.x) + ' / ' + fmt(prog.y)));
      box.appendChild(chip);
    }
  }

  /* ---------- Onglets ---------- */
  function renderTabs() {
    var counts = { 'en-cours': 0, 'disponibles': 0, 'terminees': 0 };
    var qs = model.quests || [];
    for (var i = 0; i < qs.length; i++) {
      var cat = categoryOf(qs[i]);
      if (Object.prototype.hasOwnProperty.call(counts, cat)) counts[cat]++;
    }
    for (var j = 0; j < TABS.length; j++) {
      var tab = TABS[j];
      var btn = byId(TAB_IDS[tab]);
      var active = tab === model.onglet;
      if (btn) {
        btn.classList.toggle('est-actif', active);
        btn.setAttribute('aria-selected', active ? 'true' : 'false');
        btn.setAttribute('tabindex', active ? '0' : '-1');
      }
      var cpt = byId(CPT_IDS[tab]);
      if (cpt) cpt.textContent = fmt(counts[tab]);
    }
    var panel = byId('e5-panel-liste');
    if (panel) panel.setAttribute('aria-labelledby', TAB_IDS[model.onglet] || TAB_IDS['en-cours']);
    var meta = byId('e5-liste-meta');
    if (meta) {
      var n = counts[model.onglet] || 0;
      meta.textContent = fmt(n) + ' ' + (n > 1 ? 'quêtes' : 'quête');
    }
  }

  /* ---------- Briques d’interface ---------- */
  function buildSuivieBadge() {
    var b = el('span', 'quest-badge-suivie est-suivie');
    b.appendChild(icon('check'));
    b.appendChild(el('span', null, t('ui.e1.quete_suivie')));
    return b;
  }
  function buildEtatBadge(q) {
    var b = el('span', 'badge badge-statut');
    if (q.etat === 'verrouillee') {
      b.classList.add('est-verrouillee');
      b.appendChild(icon('lock'));
      b.appendChild(el('span', null, t('ui.e1.quete_etat_verrouillee')));
    } else if (q.etat === 'terminee') {
      b.classList.add('est-terminee');
      b.appendChild(icon('check'));
      b.appendChild(el('span', null, t('ui.e1.quete_etat_terminee')));
    } else if (isReady(q)) {
      b.classList.add('est-prete');
      b.appendChild(icon('spark'));
      b.appendChild(el('span', null, t('ui.e1.quete_a_reclamer')));
    } else if (q.etat === 'en-cours') {
      b.appendChild(icon('quete'));
      b.appendChild(el('span', null, t('ui.e1.quete_etat_en_cours')));
    } else {
      b.appendChild(el('span', null, t('ui.e1.quete_etat_disponible')));
    }
    return b;
  }
  function buildObjective(o, full, terminee) {
    var x = Number(o && o.x) || 0;
    var y = Number(o && o.y) || 0;
    if (terminee && y > 0) x = y;
    var done = y > 0 && x >= y;
    var denom = y > 0 ? y : 1;
    var ratio = Math.max(0, Math.min(1, x / denom));
    var wrap = el('div', 'objective' + (done ? ' est-termine' : ''));
    var head = el('div', 'objective-head');
    head.appendChild(el('span', 'objective-label', (o && o.libelle) || ''));
    var count = el('span', 'objective-count');
    if (done) count.appendChild(icon('check'));
    count.appendChild(doc.createTextNode(fmt(x) + ' / ' + fmt(y)));
    head.appendChild(count);
    wrap.appendChild(head);
    var track = el('div', 'objective-track');
    track.setAttribute('role', 'progressbar');
    track.setAttribute('aria-valuemin', '0');
    track.setAttribute('aria-valuemax', String(y));
    track.setAttribute('aria-valuenow', String(Math.min(x, y)));
    track.setAttribute('aria-label', (o && o.libelle) || '');
    var fill = el('span', 'objective-fill');
    fill.style.setProperty('--v', String(Math.round(ratio * 1000) / 1000));
    track.appendChild(fill);
    wrap.appendChild(track);
    if (full && done) {
      var et = el('span', 'objective-etat');
      et.appendChild(icon('check'));
      et.appendChild(el('span', null, t('ui.e1.quete_terminee')));
      wrap.appendChild(et);
    }
    return wrap;
  }
  function buildRewards(q) {
    var ul = el('ul', 'quest-rewards');
    ul.setAttribute('aria-label', 'Récompenses');
    var r = (q && q.recompenses) || {};
    var liXp = el('li');
    liXp.appendChild(icon('xp'));
    var sXp = el('span');
    sXp.appendChild(el('b', null, fmt(r.xp || 0)));
    sXp.appendChild(doc.createTextNode(' ' + t('ui.e1.recompense_xp')));
    liXp.appendChild(sXp);
    ul.appendChild(liXp);
    var liCoin = el('li');
    liCoin.appendChild(icon('coin'));
    var sCoin = el('span');
    sCoin.appendChild(el('b', null, fmt(r.pieces || 0)));
    sCoin.appendChild(doc.createTextNode(' ' + t('ui.e1.recompense_pieces')));
    liCoin.appendChild(sCoin);
    ul.appendChild(liCoin);
    var obj = r.objet || r.item;
    if (obj) {
      var objNom = typeof obj === 'string' ? obj : (obj.nom || obj.label || '');
      if (objNom) {
        var liObj = el('li');
        liObj.appendChild(icon('gem'));
        liObj.appendChild(el('span', null, objNom));
        ul.appendChild(liObj);
      }
    }
    return ul;
  }
  function buildMetaItem(ic, label, value, note) {
    var item = el('div', 'e5-meta-item');
    var lab = el('span', 'e5-meta-label');
    lab.appendChild(icon(ic));
    lab.appendChild(el('span', null, label));
    item.appendChild(lab);
    item.appendChild(el('span', 'e5-meta-val', value != null ? value : ''));
    if (note) item.appendChild(el('span', 'e5-meta-note', note));
    return item;
  }
  function actionButton(action, q, trackedState) {
    var btn = el('button', 'btn');
    btn.type = 'button';
    btn.setAttribute('data-action', action);
    btn.setAttribute('data-quest', q.id);
    if (action === 'accept') {
      btn.classList.add('btn-or');
      btn.appendChild(icon('quete'));
      btn.appendChild(el('span', null, t('ui.action.accepter')));
    } else if (action === 'track') {
      if (trackedState) {
        btn.classList.add('btn-ghost', 'is-disabled');
        btn.disabled = true;
        btn.setAttribute('aria-disabled', 'true');
        btn.title = t('ui.feedback.deja_suivie');
        btn.appendChild(icon('check'));
        btn.appendChild(el('span', null, t('ui.e1.quete_suivie')));
      } else {
        btn.classList.add('btn-ghost');
        btn.appendChild(icon('spark'));
        btn.appendChild(el('span', null, t('ui.action.suivre')));
      }
    } else if (action === 'abandon') {
      btn.classList.add('btn-danger');
      btn.appendChild(icon('alert'));
      btn.appendChild(el('span', null, t('ui.action.abandonner')));
    } else if (action === 'claim') {
      btn.classList.add('btn-or');
      btn.appendChild(icon('gem'));
      btn.appendChild(el('span', null, t('ui.action.reclamer')));
    }
    return btn;
  }

  /* ---------- Liste ---------- */
  function buildQuestCard(q) {
    var selected = q.id === model.selectedId;
    var card = el('article', 'quest-card glass');
    if (isSuivie(q)) card.classList.add('est-suivie');
    if (q.etat === 'verrouillee') card.classList.add('is-locked');
    else if (q.etat === 'terminee') card.classList.add('est-terminee');
    else if (isReady(q)) card.classList.add('est-prete');
    if (selected) card.classList.add('est-selectionnee');
    card.setAttribute('data-quest', q.id);

    var top = el('div', 'e5-card-top');
    top.appendChild(el('span', 'quest-type' + (q.type === 'SECRETE' ? ' type-secrete' : ''), typeLabel(q)));
    var badges = el('div', 'e5-card-badges');
    if (isSuivie(q)) badges.appendChild(buildSuivieBadge());
    badges.appendChild(buildEtatBadge(q));
    top.appendChild(badges);
    card.appendChild(top);

    var h3 = el('h3', 'quest-title');
    var btn = el('button', 'e5-quest-open', questTitle(q));
    btn.type = 'button';
    btn.setAttribute('data-quest', q.id);
    if (selected) btn.setAttribute('aria-current', 'true');
    h3.appendChild(btn);
    card.appendChild(h3);

    card.appendChild(el('p', 'quest-giver', t('ui.e1.donneur') + '\u00A0: ' + pnjName(q) + ' · ' + t('ui.e1.zone') + '\u00A0: ' + (q.zone || '—')));

    var objs = el('div', 'quest-objective');
    var ol = q.objectifs || [];
    for (var i = 0; i < ol.length; i++) objs.appendChild(buildObjective(ol[i], false, q.etat === 'terminee'));
    if (!ol.length) objs.appendChild(el('span', 'row-desc', '—'));
    card.appendChild(objs);

    var foot = el('div', 'quest-card-foot');
    foot.appendChild(buildRewards(q));
    card.appendChild(foot);
    return card;
  }
  function renderListe() {
    var scrollEl = byId('e5-liste-scroll');
    var videEl = byId('e5-vide');
    if (!scrollEl || !videEl) return;
    var keepTop = scrollEl.scrollTop || 0;
    var list = questsForTab(model.onglet);
    clear(scrollEl);
    if (!list.length) {
      scrollEl.hidden = true;
      videEl.hidden = false;
      var vt = byId('e5-vide-titre');
      if (vt) vt.textContent = t('ui.etat.vide.quetes');
      var vx = byId('e5-vide-texte');
      if (vx) vx.textContent = (model.quests || []).length ? 'Aucune quête dans cet onglet.' : 'Aucune quête ne figure dans votre journal pour le moment.';
      return;
    }
    scrollEl.hidden = false;
    videEl.hidden = true;
    for (var i = 0; i < list.length; i++) scrollEl.appendChild(buildQuestCard(list[i]));
    scrollEl.scrollTop = keepTop;
  }

  /* ---------- Détail ---------- */
  function renderFoot(q, foot) {
    clear(foot);
    var etat = q.etat;
    if (etat === 'terminee') {
      var nt = el('span', 'e5-foot-note');
      nt.appendChild(icon('check'));
      nt.appendChild(el('span', null, t('ui.e1.quete_etat_terminee')));
      foot.appendChild(nt);
      foot.hidden = false;
      return;
    }
    if (etat === 'verrouillee') {
      var note = el('span', 'e5-foot-note');
      note.appendChild(icon('lock'));
      note.appendChild(el('span', null, t('ui.erreur.prerequis_manquant')));
      foot.appendChild(note);
      var bLock = actionButton('accept', q, false);
      bLock.disabled = true;
      bLock.classList.add('btn-or', 'is-disabled');
      bLock.setAttribute('aria-disabled', 'true');
      bLock.title = t('ui.erreur.prerequis_manquant');
      foot.appendChild(bLock);
      foot.hidden = false;
      return;
    }
    if (etat === 'en-cours' || etat === 'a-reclamer') {
      foot.appendChild(actionButton('track', q, isSuivie(q)));
      foot.appendChild(actionButton('abandon', q, false));
      if (isReady(q)) foot.appendChild(actionButton('claim', q, false));
    } else {
      foot.appendChild(actionButton('accept', q, false));
    }
    foot.hidden = false;
  }
  function renderDetail() {
    var panel = byId('e5-detail-panel');
    var body = byId('e5-detail-body');
    var foot = byId('e5-detail-foot');
    var meta = byId('e5-detail-meta');
    var grid = byId('e5-grid');
    if (!panel || !body || !foot) return;
    var q = findQuest(model.selectedId);
    var list = questsForTab(model.onglet);
    if (!q || !list.length) {
      panel.hidden = true;
      if (grid) grid.classList.add('est-sans-detail');
      clear(body);
      clear(foot);
      foot.hidden = true;
      if (meta) meta.textContent = '';
      return;
    }
    panel.hidden = false;
    if (grid) grid.classList.remove('est-sans-detail');
    if (meta) meta.textContent = etatLabel(q);
    clear(body);

    var top = el('div', 'e5-detail-top');
    top.appendChild(el('span', 'quest-type' + (q.type === 'SECRETE' ? ' type-secrete' : ''), typeLabel(q)));
    if (isSuivie(q)) top.appendChild(buildSuivieBadge());
    top.appendChild(buildEtatBadge(q));
    body.appendChild(top);

    body.appendChild(el('h3', 'e5-detail-titre', questTitle(q)));
    body.appendChild(el('p', 'e5-detail-desc', questDesc(q)));

    var gridMeta = el('div', 'e5-meta');
    var pnj = pnjById(q.donneur);
    gridMeta.appendChild(buildMetaItem('pnj', t('ui.e1.donneur'), pnj ? (pnj.nom || q.donneur) : (q.donneur || '—'), pnj && pnj.role ? pnj.role : ''));
    gridMeta.appendChild(buildMetaItem('compass', t('ui.e1.zone'), q.zone || '—', ''));
    gridMeta.appendChild(buildMetaItem('quete', 'Type', typeLabel(q), ''));
    var pos = q.position || {};
    var posTxt = (pos.x != null && pos.z != null) ? ('X ' + fmt(pos.x) + ' · Z ' + fmt(pos.z)) : '—';
    gridMeta.appendChild(buildMetaItem('scroll', 'Position', posTxt, ''));
    body.appendChild(gridMeta);

    var secObj = el('section', 'e5-section');
    var hObj = el('h4', 'e5-section-titre');
    hObj.appendChild(icon('quete'));
    hObj.appendChild(el('span', null, 'Objectifs'));
    secObj.appendChild(hObj);
    var objsWrap = el('div', 'e5-objectifs');
    var ol = q.objectifs || [];
    for (var i = 0; i < ol.length; i++) objsWrap.appendChild(buildObjective(ol[i], true, q.etat === 'terminee'));
    if (!ol.length) objsWrap.appendChild(el('p', 'e5-prereq-vide', '—'));
    secObj.appendChild(objsWrap);
    body.appendChild(secObj);

    var prog = questProgress(q);
    var secProg = el('section', 'e5-section');
    var hProg = el('h4', 'e5-section-titre');
    hProg.appendChild(icon('spark'));
    hProg.appendChild(el('span', null, 'Progression'));
    secProg.appendChild(hProg);
    var g = el('div', 'gauge e5-gauge' + (prog.ratio >= 1 ? ' est-termine' : ''));
    var gTop = el('div', 'gauge-top');
    gTop.appendChild(el('span', 'gauge-label', prog.ratio >= 1 ? t('ui.e1.quete_terminee') : t('ui.e1.quete_en_cours')));
    gTop.appendChild(el('span', 'gauge-value', fmt(prog.x) + ' / ' + fmt(prog.y)));
    g.appendChild(gTop);
    var gTrack = el('div', 'gauge-track');
    gTrack.setAttribute('role', 'progressbar');
    gTrack.setAttribute('aria-valuemin', '0');
    gTrack.setAttribute('aria-valuemax', String(prog.y));
    gTrack.setAttribute('aria-valuenow', String(Math.min(prog.x, prog.y)));
    gTrack.setAttribute('aria-label', 'Progression');
    var gFill = el('span', 'gauge-fill');
    gFill.style.setProperty('--v', String(Math.round(prog.ratio * 1000) / 1000));
    gTrack.appendChild(gFill);
    g.appendChild(gTrack);
    secProg.appendChild(g);
    body.appendChild(secProg);

    var secPre = el('section', 'e5-section');
    var hPre = el('h4', 'e5-section-titre');
    hPre.appendChild(icon('lock'));
    hPre.appendChild(el('span', null, t('ui.e3.prerequis')));
    secPre.appendChild(hPre);
    var prereq = q.prerequis || [];
    var manquants = 0;
    if (!prereq.length) {
      secPre.appendChild(el('p', 'e5-prereq-vide', t('ui.e3.aucun_prerequis')));
    } else {
      var ul = el('ul', 'e5-prereq-liste');
      for (var j = 0; j < prereq.length; j++) {
        var pid = prereq[j];
        var pq = findQuest(pid);
        var pnom = pq ? questTitle(pq) : String(pid).replace(/^tideworn:/, '');
        var ok = !!(pq && pq.etat === 'terminee');
        if (!ok) manquants++;
        var li = el('li', 'e5-prereq-item ' + (ok ? 'est-rempli' : 'est-manquant'));
        li.appendChild(icon(ok ? 'check' : 'lock'));
        li.appendChild(el('span', 'e5-prereq-nom', pnom));
        li.appendChild(el('span', 'e5-prereq-etat', pq ? etatLabel(pq) : t('ui.erreur.prerequis_manquant')));
        ul.appendChild(li);
      }
      secPre.appendChild(ul);
    }
    if (q.etat === 'verrouillee' && manquants > 0) {
      var al = el('p', 'e5-detail-alerte');
      al.appendChild(icon('alert'));
      al.appendChild(el('span', null, t('ui.erreur.prerequis_manquant')));
      secPre.appendChild(al);
    }
    body.appendChild(secPre);

    var secRec = el('section', 'e5-section');
    var hRec = el('h4', 'e5-section-titre');
    hRec.appendChild(icon('gem'));
    hRec.appendChild(el('span', null, 'Récompenses'));
    secRec.appendChild(hRec);
    secRec.appendChild(buildRewards(q));
    if (q.etat === 'terminee') {
      var claimed = el('p', 'e5-section-note est-ok');
      claimed.appendChild(icon('check'));
      claimed.appendChild(el('span', null, t('ui.feedback.recompenses_reclamees')));
      secRec.appendChild(claimed);
    }
    if (model.player) {
      var pnote = t('ui.common.xp') + '\u00A0: ' + fmt(model.player.xp) + ' / ' + fmt(model.player.xpMax) +
        ' · ' + t('ui.e1.recompense_pieces') + '\u00A0: ' + fmt(model.player.pieces);
      secRec.appendChild(el('p', 'e5-section-note', pnote));
    }
    body.appendChild(secRec);

    renderFoot(q, foot);
  }

  /* ---------- Modale d’abandon ---------- */
  function focusables(root) {
    var sel = 'button:not([disabled]), a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])';
    var all = root.querySelectorAll(sel);
    var out = [];
    for (var i = 0; i < all.length; i++) {
      var n = all[i];
      if (n.hidden || n.getAttribute('aria-hidden') === 'true') continue;
      out.push(n);
    }
    return out;
  }
  function openAbandonModal(q, trigger) {
    if (!q) return;
    model.pendingAbandon = q.id;
    model.lastFocus = trigger || doc.activeElement || null;
    var modal = byId('modal-abandon');
    var titre = byId('modal-titre');
    var nom = byId('modal-quete');
    var objs = byId('modal-objs');
    var def = byId('modal-def');
    var texte = byId('modal-texte');
    var annuler = byId('modal-annuler');
    var confirmer = byId('modal-confirmer');
    var confTxt = byId('modal-confirmer-txt');
    var closeBtn = byId('modal-close');
    if (titre) titre.textContent = t('ui.confirm.abandonner_quete');
    if (nom) nom.textContent = questTitle(q);
    if (objs) {
      var parts = [];
      var ol = q.objectifs || [];
      for (var i = 0; i < ol.length; i++) {
        var o = ol[i];
        parts.push((o.libelle || o.cible || 'Objectif') + ' ' + fmt(Number(o.x) || 0) + ' / ' + fmt(Number(o.y) || 0));
      }
      objs.textContent = 'Objectifs\u00A0: ' + (parts.length ? parts.join(' · ') : '—');
    }
    if (def) def.textContent = t('ui.confirm.definitif');
    if (texte) texte.textContent = 'La progression de cette quête sera remise à zéro et elle retournera dans les quêtes disponibles.';
    if (annuler) annuler.textContent = t('ui.action.annuler');
    if (confTxt) confTxt.textContent = t('ui.action.abandonner');
    if (closeBtn) closeBtn.setAttribute('aria-label', t('ui.common.fermer'));
    if (modal) modal.hidden = false;
    if (confirmer) { confirmer.disabled = false; confirmer.focus(); }
  }
  function closeAbandonModal(restoreFocus) {
    var modal = byId('modal-abandon');
    if (modal) modal.hidden = true;
    model.pendingAbandon = null;
    if (restoreFocus !== false && model.lastFocus && model.lastFocus.focus) {
      try { model.lastFocus.focus(); } catch (e) { /* tolérant */ }
    }
    model.lastFocus = null;
  }

  /* ---------- Actions ---------- */
  function fireAction(action, q) {
    if (!q || !action) return;
    model.stickyToast = false;
    model.pendingAction = { action: action, questId: q.id };
    if (Object.prototype.hasOwnProperty.call(VIEW_TAB, action)) {
      model.pendingView = { onglet: VIEW_TAB[action], questId: q.id };
    }
    tw.emitAction(action, { questId: q.id });
  }
  function confirmAbandon() {
    var id = model.pendingAbandon;
    var q = findQuest(id);
    closeAbandonModal(false);
    if (!q) { renderAll(); return; }
    fireAction('quest.abandon', q);
  }
  function selectQuest(id) {
    var q = findQuest(id);
    if (!q) return;
    model.onglet = categoryOf(q);
    model.selectedId = q.id;
    model.pendingView = null;
    renderAll();
  }
  function switchTab(tab, focusTab) {
    if (TABS.indexOf(tab) === -1) return;
    model.onglet = tab;
    model.pendingView = null;
    var list = questsForTab(tab);
    model.selectedId = list.length ? list[0].id : null;
    renderAll();
    var sc = byId('e5-liste-scroll');
    if (sc) sc.scrollTop = 0;
    if (focusTab) {
      var btn = byId(TAB_IDS[tab]);
      if (btn) btn.focus();
    }
  }

  /* ---------- Rendu global ---------- */
  function renderStaticLabels() {
    var h1 = byId('e5-titre');
    if (h1) h1.textContent = t('tideworn.menu.title.quests');
    var ind = byId('indispo-titre');
    if (ind) ind.textContent = t('ui.etat.indisponible');
    var ret = byId('indispo-retour');
    if (ret) ret.textContent = t('ui.etat.retour_menu');
    var vt = byId('e5-vide-titre');
    if (vt) vt.textContent = t('ui.etat.vide.quetes');
  }
  function renderAll() {
    renderStaticLabels();
    var corps = byId('e5-corps');
    var indispo = byId('etat-indisponible');
    if (STATE === 'indisponible') {
      if (corps) corps.hidden = true;
      if (indispo) indispo.hidden = false;
      renderChip(model.player);
      closeAbandonModal(false);
      return;
    }
    if (corps) corps.hidden = false;
    if (indispo) indispo.hidden = true;
    renderChip(model.player);
    ensureSelection();
    renderBandeau();
    renderTabs();
    renderListe();
    renderDetail();
  }

  /* ---------- Interactions ---------- */
  function bind() {
    var tabs = byId('e5-tabs');
    if (tabs) {
      tabs.addEventListener('click', function (evt) {
        var tab = closest(evt.target, '.tab[data-onglet]');
        if (!tab) return;
        var name = tab.getAttribute('data-onglet');
        if (name && name !== model.onglet) switchTab(name, false);
      });
      tabs.addEventListener('keydown', function (evt) {
        var key = evt.key;
        if (key !== 'ArrowLeft' && key !== 'ArrowRight' && key !== 'Home' && key !== 'End') return;
        evt.preventDefault();
        var idx = TABS.indexOf(model.onglet);
        if (key === 'Home') idx = 0;
        else if (key === 'End') idx = TABS.length - 1;
        else if (key === 'ArrowLeft') idx = (idx - 1 + TABS.length) % TABS.length;
        else idx = (idx + 1) % TABS.length;
        switchTab(TABS[idx], true);
      });
    }

    var panelListe = byId('e5-panel-liste');
    if (panelListe) {
      panelListe.addEventListener('click', function (evt) {
        var card = closest(evt.target, '.quest-card');
        if (!card) return;
        var id = card.getAttribute('data-quest');
        if (id && id !== model.selectedId) selectQuest(id);
      });
    }

    var chips = byId('e5-suivies-chips');
    if (chips) {
      chips.addEventListener('click', function (evt) {
        var chip = closest(evt.target, 'button[data-quest]');
        if (!chip) return;
        selectQuest(chip.getAttribute('data-quest'));
      });
    }

    var foot = byId('e5-detail-foot');
    if (foot) {
      foot.addEventListener('click', function (evt) {
        var btn = closest(evt.target, 'button[data-action]');
        if (!btn || btn.disabled || btn.getAttribute('aria-disabled') === 'true') return;
        var action = btn.getAttribute('data-action');
        var q = findQuest(btn.getAttribute('data-quest')) || findQuest(model.selectedId);
        if (!q) return;
        if (action === 'accept') fireAction('quest.accept', q);
        else if (action === 'track') fireAction('quest.track', q);
        else if (action === 'claim') fireAction('quest.claim', q);
        else if (action === 'abandon') openAbandonModal(q, btn);
      });
    }

    var close = byId('modal-close');
    if (close) close.addEventListener('click', function () { closeAbandonModal(); });
    var backdrop = byId('modal-abandon-backdrop');
    if (backdrop) backdrop.addEventListener('click', function () { closeAbandonModal(); });
    var annuler = byId('modal-annuler');
    if (annuler) annuler.addEventListener('click', function () { closeAbandonModal(); });
    var confirmer = byId('modal-confirmer');
    if (confirmer) confirmer.addEventListener('click', confirmAbandon);

    doc.addEventListener('keydown', function (evt) {
      var modal = byId('modal-abandon');
      if (!modal || modal.hidden) return;
      if (evt.key === 'Escape') {
        evt.preventDefault();
        closeAbandonModal();
        return;
      }
      if (evt.key === 'Tab') {
        var list = focusables(modal);
        if (!list.length) return;
        var first = list[0];
        var last = list[list.length - 1];
        if (evt.shiftKey && (doc.activeElement === first || !modal.contains(doc.activeElement))) {
          evt.preventDefault();
          last.focus();
        } else if (!evt.shiftKey && (doc.activeElement === last || !modal.contains(doc.activeElement))) {
          evt.preventDefault();
          first.focus();
        }
      }
    });
  }

  /* ---------- États de démonstration (?state=) ---------- */
  function fireInitial(action, questId) {
    model.stickyToast = true;
    model.pendingAction = { action: action, questId: questId };
    tw.emitAction(action, { questId: questId });
  }
  function applyState() {
    var QUEST_ACCEPTED = 'tideworn:la_dette_de_sel';
    var QUEST_CLAIMED = 'tideworn:la_brume_des_quais';
    if (STATE === 'indisponible') return;
    if (STATE === 'accepted') {
      model.onglet = 'en-cours';
      model.selectedId = QUEST_ACCEPTED;
      model.pendingView = { onglet: 'en-cours', questId: QUEST_ACCEPTED };
      fireInitial('quest.accept', QUEST_ACCEPTED);
    } else if (STATE === 'active') {
      model.onglet = 'en-cours';
      model.selectedId = 'tideworn:le_guet_des_quais';
    } else if (STATE === 'abandon') {
      model.onglet = 'en-cours';
      model.selectedId = 'tideworn:la_veille_faiblit';
    } else if (STATE === 'terminee') {
      model.onglet = 'terminees';
      model.selectedId = QUEST_CLAIMED;
      model.pendingView = { onglet: 'terminees', questId: QUEST_CLAIMED };
      fireInitial('quest.claim', QUEST_CLAIMED);
    } else if (STATE === 'vide') {
      model.quests = [];
      if (model.player) model.player.suivi = [];
      model.onglet = 'en-cours';
      model.selectedId = null;
    } else {
      model.onglet = 'en-cours';
      model.selectedId = 'tideworn:la_veille_faiblit';
    }
  }

  /* ---------- Démarrage ---------- */
  function init() {
    var d = tw.data ? tw.data() : DATA;
    model.player = clone((d && d.player) || DATA.player || {});
    model.quests = clone((d && d.quests) || DATA.quests || []);
    model.pnjs = clone((d && d.pnjs) || DATA.pnjs || []);
    model.i18n = (d && d.i18n) || DATA.i18n || {};
    if (!Array.isArray(model.player.suivi)) model.player.suivi = [];
    if (!Array.isArray(model.quests)) model.quests = [];
    model.onglet = 'en-cours';
    model.selectedId = null;

    tw.registerPage('e5-quetes', {
      routes: ROUTES,
      onState: function (st) {
        if (!st) return;
        if (st.player) model.player = st.player;
        if (Array.isArray(st.quests)) model.quests = st.quests;
        renderAll();
      },
      onAck: function (ack) {
        if (!ack || typeof ack.action !== 'string') return;
        if (ack.action.indexOf('quest.') !== 0) return;
        var pa = model.pendingAction;
        model.pendingAction = null;
        model.stickyToast = false;
        var qid = pa ? pa.questId : null;
        if (ack.ok) {
          var tab = VIEW_TAB[ack.action];
          if (tab) {
            model.onglet = tab;
            if (qid) model.pendingView = { onglet: tab, questId: qid };
          } else if (qid) {
            model.selectedId = qid;
            model.pendingView = null;
          }
        } else {
          model.pendingView = null;
        }
        renderAll();
      }
    });

    bind();
    applyState();
    renderAll();
    tw.applyHoverParam();

    if (STATE === 'abandon') {
      var q = findQuest(model.selectedId);
      if (q) openAbandonModal(q, byId('e5-tab-en-cours'));
    }
  }

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', init);
  else init();
})();
