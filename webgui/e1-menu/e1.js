/*! E1 — Menu (Le Seuil) · page e1-menu · accent #6FD3FF
 * Lit window.TIDEWORN_DEMO_DATA et passe par window.tideworn (bridge v1.1).
 * Aucun innerHTML de données : tout est construit via createElement/textContent.
 */
(function () {
  'use strict';

  var doc = document;
  var tw = window.tideworn;
  var DATA = window.TIDEWORN_DEMO_DATA || { player: {}, quests: [], i18n: {} };
  var STATE = tw.getParam('state') || 'nominal';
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
    'marchand': '../marchand/',
    'quete-pnj': '../quete-pnj/',
    'dialogue-pnj': '../dialogue-pnj/',
    'coffres': '../coffres/'
  };
  var model = { player: DATA.player, quests: DATA.quests || [], offline: false };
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

  /* ---------- Toasts ---------- */
  function showToast(kind, message) {
    var node = byId('toast');
    if (!node || !message) return;
    node.className = 'toast est-visible ' + (kind === 'erreur' ? 'est-erreur' : kind === 'succes' ? 'est-succes' : 'est-info');
    clear(node);
    var ic = kind === 'erreur' ? 'alert' : kind === 'succes' ? 'check' : 'spark';
    node.appendChild(icon(ic));
    node.appendChild(el('span', null, message));
    if (toastTimer) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () {
      node.className = 'toast ' + (kind === 'erreur' ? 'est-erreur' : kind === 'succes' ? 'est-succes' : 'est-info');
    }, 3500);
    node.setAttribute('data-kind', kind || 'info');
  }
  window.addEventListener('tideworn:toast', function (evt) {
    var d = evt.detail || {};
    showToast(d.type || 'info', d.message || '');
  });
  doc.addEventListener('keydown', function (evt) {
    if (evt.key === 'Escape') {
      var node = byId('toast');
      if (node && node.classList.contains('est-visible')) node.className = 'toast';
    }
  });

  /* ---------- Chip joueur + session ---------- */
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
    var titre = byId('player-titre');
    if (titre) titre.textContent = p.titre || '';
    var gauge = byId('e1-xp-gauge');
    if (gauge) {
      gauge.setAttribute('aria-valuemin', '0');
      gauge.setAttribute('aria-valuemax', String(p.xpMax || 0));
      gauge.setAttribute('aria-valuenow', String(p.xp || 0));
    }
    var xpText = byId('player-xp-text');
    if (xpText) xpText.textContent = fmt(p.xp) + ' / ' + fmt(p.xpMax) + ' ' + t('ui.common.xp');
    var fill = byId('player-xp-fill');
    if (fill) {
      var ratio = p.xpMax > 0 ? Math.max(0, Math.min(1, p.xp / p.xpMax)) : 0;
      fill.style.setProperty('--v', String(Math.round(ratio * 1000) / 1000));
    }
  }

  /* ---------- Objectif ---------- */
  function buildObjective(o) {
    var x = Number(o.x) || 0;
    var y = Number(o.y) || 1;
    var done = x >= y;
    var wrap = el('div', 'objective' + (done ? ' est-termine' : ''));
    var head = el('div', 'objective-head');
    head.appendChild(el('span', 'objective-label', o.libelle || ''));
    var count = el('span', 'objective-count');
    if (done) {
      count.appendChild(icon('check'));
      count.appendChild(doc.createTextNode(t('ui.e1.quete_terminee')));
    } else {
      count.textContent = fmt(x) + ' / ' + fmt(y);
    }
    head.appendChild(count);
    wrap.appendChild(head);
    var track = el('div', 'objective-track');
    track.setAttribute('role', 'progressbar');
    track.setAttribute('aria-valuemin', '0');
    track.setAttribute('aria-valuemax', String(y));
    track.setAttribute('aria-valuenow', String(Math.min(x, y)));
    track.setAttribute('aria-label', o.libelle || '');
    var fill = el('span', 'objective-fill');
    fill.style.setProperty('--v', String(Math.max(0, Math.min(1, y > 0 ? x / y : 0))));
    track.appendChild(fill);
    wrap.appendChild(track);
    if (done) wrap.appendChild(el('span', 'objective-etat', t('ui.e1.quete_terminee')));
    return wrap;
  }

  function questTypeLabel(type) {
    var map = { PRINCIPALE: 'PRINCIPALE', SECONDAIRE: 'SECONDAIRE', SECRETE: 'SECRÈTE' };
    return map[type] || type || '';
  }

  function findQuest(id) {
    var qs = model.quests || [];
    for (var i = 0; i < qs.length; i++) if (qs[i].id === id) return qs[i];
    return null;
  }

  /* ---------- Carte quête suivie ---------- */
  function buildQuestCard(q) {
    var card = el('article', 'quest-card glass');
    if (q.suivi) card.classList.add('est-suivie');
    if (q.etat === 'terminee') card.classList.add('est-terminee');
    card.setAttribute('data-quest', q.id);

    var top = el('div', 'row-inline est-entre');
    top.appendChild(el('span', 'quest-type' + (q.type === 'SECRETE' ? ' type-secrete' : ''), questTypeLabel(q.type)));
    if (q.suivi) {
      var badge = el('span', 'quest-badge-suivie');
      badge.appendChild(icon('check'));
      badge.appendChild(el('span', null, t('ui.e1.quete_suivie')));
      top.appendChild(badge);
    }
    card.appendChild(top);

    var h3 = el('h3', 'quest-title');
    var link = el('a', null, q.nom || '');
    link.setAttribute('href', '../e5-quetes/?state=active');
    link.setAttribute('data-use', 'history');
    h3.appendChild(link);
    card.appendChild(h3);

    var giver = q.donneur ? q.donneur : '';
    var giverNom = '';
    var pnjs = DATA.pnjs || [];
    for (var i = 0; i < pnjs.length; i++) if (pnjs[i].id === giver) { giverNom = pnjs[i].nom; break; }
    var meta = el('p', 'quest-giver', t('ui.e1.donneur') + '\u00A0: ' + (giverNom || giver) + ' · ' + t('ui.e1.zone') + '\u00A0: ' + (q.zone || ''));
    card.appendChild(meta);

    if (q.description) card.appendChild(el('p', 'quest-desc', q.description));

    var objectifs = el('div', 'quest-objective');
    for (var j = 0; j < (q.objectifs || []).length; j++) objectifs.appendChild(buildObjective(q.objectifs[j]));
    card.appendChild(objectifs);

    var foot = el('div', 'quest-card-foot');
    var rewards = el('ul', 'quest-rewards');
    rewards.setAttribute('aria-label', 'Récompenses');
    var xpLi = el('li');
    xpLi.appendChild(icon('xp'));
    var xpSpan = el('span');
    xpSpan.appendChild(el('b', null, fmt(q.recompenses ? q.recompenses.xp : 0)));
    xpSpan.appendChild(doc.createTextNode(' ' + t('ui.e1.recompense_xp')));
    xpLi.appendChild(xpSpan);
    rewards.appendChild(xpLi);
    var coinLi = el('li');
    coinLi.appendChild(icon('coin'));
    var coinSpan = el('span');
    coinSpan.appendChild(el('b', null, fmt(q.recompenses ? q.recompenses.pieces : 0)));
    coinSpan.appendChild(doc.createTextNode(' ' + t('ui.e1.recompense_pieces')));
    coinLi.appendChild(coinSpan);
    rewards.appendChild(coinLi);
    foot.appendChild(rewards);

    var actions = el('div', 'row-inline');
    var btnTrack = el('button', 'btn', t('ui.action.suivre'));
    btnTrack.type = 'button';
    btnTrack.setAttribute('data-action', 'quest.track');
    btnTrack.setAttribute('data-quest', q.id);
    actions.appendChild(btnTrack);
    var btnAccept = el('button', 'btn btn-or', t('ui.action.accepter'));
    btnAccept.type = 'button';
    btnAccept.setAttribute('data-action', 'accept');
    btnAccept.setAttribute('data-quest', q.id);
    actions.appendChild(btnAccept);
    foot.appendChild(actions);
    card.appendChild(foot);
    return card;
  }

  function buildSuivieRow(q) {
    var row = el('div', 'list-row');
    var main = el('span', 'row-main');
    main.appendChild(el('span', 'row-titre', q.nom || ''));
    var o = (q.objectifs || [])[0] || {};
    main.appendChild(el('span', 'row-desc', (o.libelle || q.zone || '') + ' · ' + fmt(o.x || 0) + ' / ' + fmt(o.y || 0) + ' · ' + t('ui.e1.quete_etat_' + String(q.etat || '').replace('-', '_'))));
    row.appendChild(main);
    var actions = el('span', 'row-actions');
    var btn = el('button', 'btn btn-compact', t('ui.action.suivre'));
    btn.type = 'button';
    btn.setAttribute('data-action', 'quest.track');
    btn.setAttribute('data-quest', q.id);
    actions.appendChild(btn);
    row.appendChild(actions);
    return row;
  }

  function renderQuests() {
    var corps = byId('e1-quetes-corps');
    var compteur = byId('e1-quetes-compteur');
    if (!corps) return;
    clear(corps);
    var player = model.player || {};
    var suiviIds = Array.isArray(player.suivi) ? player.suivi.slice(0, 3) : [];
    var suivies = [];
    for (var i = 0; i < suiviIds.length; i++) {
      var q = findQuest(suiviIds[i]);
      if (q) suivies.push(q);
    }
    if (compteur) compteur.textContent = t('ui.e1.suivies_compteur').replace('%s', fmt(suivies.length));

    if (!suivies.length) {
      var vide = el('div', 'etat-vide');
      var ic = el('span', 'etat-vide-icone');
      ic.appendChild(icon('scroll'));
      vide.appendChild(ic);
      vide.appendChild(el('p', 'etat-vide-titre', t('ui.e1.aucune_suivie')));
      vide.appendChild(el('p', 'etat-vide-texte', t('ui.e1.suivies_max')));
      var link = el('a', 'btn btn-or btn-compact', t('ui.e1.voir_quetes'));
      link.setAttribute('href', '../e5-quetes/');
      vide.appendChild(link);
      corps.appendChild(vide);
      return;
    }

    corps.appendChild(buildQuestCard(suivies[0]));
    if (suivies.length > 1) {
      var list = el('div', 'e1-suivies list');
      for (var j = 1; j < suivies.length; j++) list.appendChild(buildSuivieRow(suivies[j]));
      corps.appendChild(list);
    }
  }

  /* ---------- États ---------- */
  function setDisabled(node, on) {
    if (!node) return;
    if (node.tagName === 'A') {
      if (on) {
        node.classList.add('is-locked', 'is-disabled');
        node.setAttribute('aria-disabled', 'true');
        node.setAttribute('tabindex', '-1');
      } else {
        node.classList.remove('is-locked', 'is-disabled');
        node.removeAttribute('aria-disabled');
        node.removeAttribute('tabindex');
      }
    } else {
      node.disabled = !!on;
      if (on) {
        node.classList.add('is-disabled');
        node.setAttribute('aria-disabled', 'true');
      } else {
        node.classList.remove('is-disabled');
        node.removeAttribute('aria-disabled');
      }
    }
  }

  function applyOffline(offline) {
    model.offline = !!offline;
    var banner = byId('banner-offline');
    var main = byId('contenu');
    if (banner) banner.hidden = !offline;
    if (main) main.classList.toggle('is-offline', !!offline);
    setDisabled(byId('btn-reprendre'), offline);
    setDisabled(byId('btn-quitter'), offline);
    var portals = doc.querySelectorAll('.portal-card');
    for (var i = 0; i < portals.length; i++) setDisabled(portals[i], offline);
    var questBtns = doc.querySelectorAll('#e1-quetes-corps button');
    for (var j = 0; j < questBtns.length; j++) setDisabled(questBtns[j], offline);
  }

  function renderAll() {
    if (STATE === 'indisponible') {
      var corps = byId('e1-corps');
      var indispo = byId('etat-indisponible');
      if (corps) corps.hidden = true;
      if (indispo) indispo.hidden = false;
      var banner = byId('banner-offline');
      if (banner) banner.hidden = true;
      renderPlayer(model.player);
      return;
    }
    var corps2 = byId('e1-corps');
    var indispo2 = byId('etat-indisponible');
    if (corps2) corps2.hidden = false;
    if (indispo2) indispo2.hidden = true;
    renderPlayer(model.player);
    renderQuests();
    applyOffline(STATE === 'offline');
  }

  /* ---------- Actions ---------- */
  function onActionClick(evt) {
    var btn = evt.target && evt.target.closest ? evt.target.closest('button[data-action]') : null;
    if (!btn) return;
    evt.preventDefault();
    if (model.offline) return;
    var action = btn.getAttribute('data-action');
    var questId = btn.getAttribute('data-quest');
    if (action === 'quest.track') tw.emitAction('quest.track', { questId: questId });
    else if (action === 'accept') tw.emitAction('accept', { questId: questId });
  }

  function onPortalClick(evt) {
    var card = evt.target && evt.target.closest ? evt.target.closest('.portal-card') : null;
    if (!card) return;
    evt.preventDefault();
    if (model.offline || STATE === 'indisponible') return;
    var screen = card.getAttribute('data-screen');
    tw.emitAction('nav', { screen: screen });
  }

  function bind() {
    var main = byId('contenu');
    if (main) main.addEventListener('click', onActionClick);
    var grid = doc.querySelector('.e1-grille');
    if (grid) grid.addEventListener('click', onPortalClick);
    var brand = doc.querySelector('.brand');
    if (brand) {
      brand.addEventListener('click', function (evt) {
        evt.preventDefault();
        if (model.offline || STATE === 'indisponible') return;
        tw.emitAction('nav', { screen: 'MAIN' });
      });
    }
    var reprendre = byId('btn-reprendre');
    if (reprendre) {
      reprendre.addEventListener('click', function () {
        if (model.offline) return;
        tw.emitAction('nav', { screen: 'MAIN' });
      });
    }
    var quitter = byId('btn-quitter');
    if (quitter) {
      quitter.addEventListener('click', function () {
        if (model.offline) return;
        tw.emitAction('close', {});
        showToast('info', t('ui.action.quitter'));
      });
    }
  }

  /* ---------- Démarrage ---------- */
  function init() {
    var d = tw.data ? tw.data() : DATA;
    if (STATE === 'vide' && d.player) {
      var copie = JSON.parse(JSON.stringify(d.player));
      copie.suivi = [];
      model.player = copie;
    } else if (d.player) {
      model.player = JSON.parse(JSON.stringify(d.player));
    }
    model.quests = d.quests ? JSON.parse(JSON.stringify(d.quests)) : [];
    if (STATE === 'vide') for (var i = 0; i < model.quests.length; i++) model.quests[i].suivi = false;

    tw.registerPage('e1-menu', {
      routes: ROUTES,
      onState: function (st) {
        if (!st) return;
        if (st.player) model.player = st.player;
        if (st.quests) model.quests = st.quests;
        renderAll();
      }
    });
    bind();
    renderAll();
    tw.applyHoverParam();
    if (STATE === 'offline') showToast('info', t('ui.e1.offline'));
  }

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', init);
  else init();
})();
