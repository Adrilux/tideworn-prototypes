/*! E4 — Argent · page e4-argent · accent #C9D6E8
 * Lit window.TIDEWORN_DEMO_DATA et passe par window.tideworn (bridge v1.1).
 * Aucun innerHTML de données : tout est construit via createElement/textContent.
 */
(function () {
  'use strict';

  var doc = document;
  var tw = window.tideworn;
  var DATA = window.TIDEWORN_DEMO_DATA || { player: {}, economie: {}, i18n: {} };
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
  var GRADE_CONFIRM = 'ecuyer_des_dunes';
  var SOLDE_INSUFFISANT = 320;

  var model = {
    player: null,
    grades: [],
    caisses: [],
    historique: [],
    onglet: 'grades',
    message: null,
    pendingGrade: null,
    lastFocus: null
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
  function deviseLabel(d) {
    return d === 'wornium' ? t('tideworn.currency.wornium') : t('ui.e4.pieces');
  }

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

  /* ---------- Soldes ---------- */
  function renderSoldes() {
    var p = model.player || {};
    var pieces = byId('e4-solde-pieces');
    if (pieces) pieces.textContent = fmt(p.pieces);
    var wornium = byId('e4-solde-wornium');
    if (wornium) wornium.textContent = fmt(p.wornium);
    var rw = byId('e4-raccourci-wornium');
    if (rw) rw.textContent = fmt(p.wornium);
    var l1 = byId('e4-solde-pieces-label');
    if (l1) l1.textContent = t('ui.e4.solde_pieces');
    var l2 = byId('e4-solde-wornium-label');
    if (l2) l2.textContent = t('ui.e4.solde_wornium');
    var n1 = byId('e4-solde-pieces-note');
    if (n1) n1.textContent = t('ui.e4.pieces');
    var n2 = byId('e4-solde-wornium-note');
    if (n2) n2.textContent = t('ui.e4.explication_wornium');
    var rc = byId('e4-raccourci-texte');
    if (rc) rc.textContent = t('ui.e4.raccourci_coffres');
    var st = byId('e4-sous-titre');
    if (st) st.textContent = t('ui.e4.solde_pieces') + ' · ' + t('ui.e4.solde_wornium') + ' · ' + t('tideworn.menu.title.ranks') + ' · ' + t('tideworn.menu.title.crates');
    var h1 = byId('e4-titre');
    if (h1) h1.textContent = t('ui.action.argent');
    var lnk = byId('e4-lien-coffres');
    if (lnk) {
      var sp = lnk.querySelector('span');
      if (sp) sp.textContent = t('ui.action.ouvrir_coffre');
    }
  }

  /* ---------- Message inline ---------- */
  function renderMessage() {
    var box = byId('e4-message');
    if (!box) return;
    clear(box);
    if (!model.message || !model.message.text) {
      box.hidden = true;
      box.className = 'e4-message';
      return;
    }
    box.hidden = false;
    box.className = 'e4-message ' + (model.message.type === 'succes' ? 'est-succes' : 'est-erreur');
    box.appendChild(icon(model.message.type === 'succes' ? 'check' : 'alert'));
    box.appendChild(el('span', null, model.message.text));
  }

  /* ---------- Onglets ---------- */
  function renderTabs() {
    var tabG = byId('e4-tab-grades');
    var tabC = byId('e4-tab-caisses');
    var panG = byId('e4-panel-grades');
    var panC = byId('e4-panel-caisses');
    var txtG = byId('e4-tab-grades-txt');
    var txtC = byId('e4-tab-caisses-txt');
    if (txtG) txtG.textContent = t('tideworn.menu.title.ranks');
    if (txtC) txtC.textContent = t('tideworn.menu.title.crates');
    var g = model.onglet === 'grades';
    if (tabG) { tabG.classList.toggle('est-actif', g); tabG.setAttribute('aria-selected', g ? 'true' : 'false'); }
    if (tabC) { tabC.classList.toggle('est-actif', !g); tabC.setAttribute('aria-selected', g ? 'false' : 'true'); }
    if (panG) panG.hidden = !g;
    if (panC) panC.hidden = g;
  }

  /* ---------- Grades ---------- */
  function buildGradeRow(g, index) {
    var p = model.player || {};
    var pieces = Number(p.pieces) || 0;
    var prix = Number(g.prix) || 0;
    var abordable = pieces >= prix;

    var tr = el('tr');
    tr.setAttribute('data-grade', g.entryId || '');
    if (g.possede) tr.classList.add('est-possede');

    var tdPalier = el('td');
    tdPalier.setAttribute('data-label', t('ui.e4.palier'));
    var wrap = el('div', 'e4-grade-palier');
    var kicker = el('span', 'e2-equip-slot', t('ui.e4.palier') + ' ' + (index + 1));
    wrap.appendChild(kicker);
    wrap.appendChild(el('span', 'e4-grade-nom', g.label || ''));
    tdPalier.appendChild(wrap);
    tr.appendChild(tdPalier);

    var tdAvan = el('td');
    tdAvan.setAttribute('data-label', t('ui.e4.avantages'));
    tdAvan.appendChild(el('span', 'e4-grade-desc', g.description || ''));
    tr.appendChild(tdAvan);

    var tdPrix = el('td');
    tdPrix.setAttribute('data-label', t('ui.e4.prix'));
    tdPrix.className = 'cell-num';
    var prixWrap = el('span', 'e4-prix-cell');
    prixWrap.appendChild(icon('coin'));
    var pill = el('span', 'pill-coin');
    pill.appendChild(el('b', null, fmt(prix)));
    prixWrap.appendChild(pill);
    tdPrix.appendChild(prixWrap);
    tr.appendChild(tdPrix);

    var tdEtat = el('td');
    tdEtat.setAttribute('data-label', t('ui.e4.etat'));
    var etat = el('span', 'e4-etat-cell');
    if (g.possede) {
      var bp = el('span', 'badge badge-statut est-terminee');
      bp.appendChild(icon('check'));
      bp.appendChild(el('span', null, t('ui.e4.possede')));
      etat.appendChild(bp);
    } else {
      var bv = el('span', 'badge badge-statut est-verrouillee');
      bv.appendChild(icon('lock'));
      bv.appendChild(el('span', null, t('ui.e4.verrouille')));
      etat.appendChild(bv);
    }
    tdEtat.appendChild(etat);
    if (g.possede) {
      var deb = el('div', 'e4-grade-debloque');
      deb.appendChild(el('span', null, t('ui.e4.grade_debloque')));
      tdEtat.appendChild(deb);
    }
    tr.appendChild(tdEtat);

    var tdAction = el('td');
    tdAction.setAttribute('data-label', 'Action');
    tdAction.className = 'cell-actions';
    if (g.possede) {
      tdAction.appendChild(el('span', 'row-desc', '—'));
    } else if (tw.hasHost()) {
      tdAction.appendChild(el('span', 'row-desc', t('ui.erreur.hote_seulement')));
    } else {
      var btn = el('button', 'btn btn-or btn-compact');
      btn.type = 'button';
      btn.setAttribute('data-action', 'grade.buy');
      btn.setAttribute('data-entry', g.entryId || '');
      btn.appendChild(icon('shield'));
      btn.appendChild(el('span', null, t('ui.action.debloquer')));
      if (!abordable) {
        btn.disabled = true;
        btn.classList.add('is-disabled');
        btn.setAttribute('aria-disabled', 'true');
        btn.setAttribute('title', t('ui.e4.solde_insuffisant'));
      }
      tdAction.appendChild(btn);
    }
    tr.appendChild(tdAction);
    return tr;
  }

  function renderGrades() {
    var body = byId('e4-grades-body');
    if (!body) return;
    clear(body);
    var list = model.grades || [];
    if (!list.length) {
      var tr = el('tr');
      var td = el('td');
      td.setAttribute('colspan', '5');
      td.appendChild(el('div', 'etat-vide', t('ui.e4.caisses_note')));
      tr.appendChild(td);
      body.appendChild(tr);
      return;
    }
    for (var i = 0; i < list.length; i++) body.appendChild(buildGradeRow(list[i], i));
  }

  /* ---------- Caisses ---------- */
  function renderCaisses() {
    var list = byId('e4-caisses-liste');
    if (!list) return;
    clear(list);
    var note = byId('e4-caisses-note');
    if (note) note.textContent = t('ui.e4.caisses_note');
    var items = model.caisses || [];
    for (var i = 0; i < items.length; i++) {
      var c = items[i];
      var row = el('div', 'list-row e4-caisse-row');
      row.setAttribute('data-caisse', c.entryId || '');
      var ic = el('span', 'row-icon');
      ic.appendChild(icon('coffre'));
      row.appendChild(ic);
      var main = el('span', 'row-main');
      main.appendChild(el('span', 'row-titre', c.label || ''));
      main.appendChild(el('span', 'row-desc', c.description || ''));
      row.appendChild(main);
      var meta = el('span', 'row-meta e4-caisse-prix');
      meta.appendChild(icon('coin'));
      meta.appendChild(el('b', null, fmt(c.prix || 0)));
      meta.appendChild(el('span', null, t('ui.e4.pieces')));
      row.appendChild(meta);
      var actions = el('span', 'row-actions');
      var link = el('a', 'btn btn-ghost btn-compact');
      link.setAttribute('href', '../e8-coffres/');
      link.appendChild(icon('coffre'));
      link.appendChild(el('span', null, t('ui.action.ouvrir')));
      actions.appendChild(link);
      row.appendChild(actions);
      list.appendChild(row);
    }
  }

  /* ---------- Historique ---------- */
  function renderHistorique() {
    var list = byId('e4-historique-liste');
    if (!list) return;
    clear(list);
    var items = (model.historique || []).slice(0, 3);
    var meta = byId('e4-historique-meta');
    if (meta) meta.textContent = fmt(items.length) + ' ' + t('ui.e4.historique').toLowerCase();
    if (!items.length) {
      list.appendChild(el('div', 'etat-vide', t('ui.etat.vide.objets')));
      return;
    }
    for (var i = 0; i < items.length; i++) {
      var h = items[i];
      var montant = Number(h.montant) || 0;
      var row = el('div', 'list-row e4-hist-row');
      row.appendChild(el('span', 'e4-hist-date', h.date || ''));
      var main = el('span', 'row-main');
      main.appendChild(el('span', 'row-titre', h.libelle || ''));
      main.appendChild(el('span', 'row-desc', deviseLabel(h.devise)));
      row.appendChild(main);
      var m = el('span', 'e4-hist-montant ' + (montant >= 0 ? 'est-credit' : 'est-debit') + (h.devise === 'wornium' ? ' est-wornium' : ''));
      m.appendChild(icon(h.devise === 'wornium' ? 'wornium' : 'coin'));
      m.appendChild(el('span', null, (montant >= 0 ? '+ ' : '− ') + fmt(Math.abs(montant))));
      row.appendChild(m);
      list.appendChild(row);
    }
  }

  /* ---------- Modale ---------- */
  function focusables(root) {
    var sel = 'button:not([disabled]), a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])';
    var all = root.querySelectorAll(sel);
    var out = [];
    for (var i = 0; i < all.length; i++) {
      var n = all[i];
      if (n.hidden || n.getAttribute('aria-hidden') === 'true') continue;
      if (n.offsetParent === null && n.tagName !== 'AREA') { /* en jsdom offsetParent peut être null : ne pas exclure */ }
      out.push(n);
    }
    return out;
  }

  function gradeByEntry(entryId) {
    for (var i = 0; i < model.grades.length; i++) if (model.grades[i].entryId === entryId) return model.grades[i];
    return null;
  }

  function openModal(entryId, trigger) {
    var g = gradeByEntry(entryId) || model.grades[1] || model.grades[0];
    if (!g) return;
    model.pendingGrade = g.entryId;
    model.lastFocus = trigger || doc.activeElement || null;
    var modal = byId('modal-confirm');
    var titre = byId('modal-titre');
    var grade = byId('modal-grade');
    var desc = byId('modal-desc');
    var prix = byId('modal-prix');
    var prixLabel = byId('modal-prix-label');
    var texte = byId('modal-texte');
    var annuler = byId('modal-annuler');
    var confirmer = byId('modal-confirmer');
    if (titre) titre.textContent = t('ui.confirm.debloquer_grade');
    if (grade) grade.textContent = g.label || '';
    if (desc) desc.textContent = g.description || '';
    if (prix) prix.textContent = fmt(g.prix || 0);
    if (prixLabel) prixLabel.textContent = t('ui.e4.prix');
    if (texte) texte.textContent = t('ui.e4.confirm_texte').replace('%s', fmt(g.prix || 0));
    if (annuler) annuler.textContent = t('ui.action.annuler');
    if (confirmer) {
      var sp = confirmer.querySelector('span');
      if (sp) sp.textContent = t('ui.action.confirmer');
      confirmer.disabled = false;
    }
    if (modal) modal.hidden = false;
    if (confirmer) confirmer.focus();
  }

  function closeModal(restoreFocus) {
    var modal = byId('modal-confirm');
    if (modal) modal.hidden = true;
    model.pendingGrade = null;
    if (restoreFocus !== false && model.lastFocus && model.lastFocus.focus) {
      try { model.lastFocus.focus(); } catch (e) { /* tolérant */ }
    }
    model.lastFocus = null;
  }

  function confirmerAchat() {
    var entryId = model.pendingGrade;
    if (!entryId) { closeModal(); return; }
    if (tw.hasHost()) {
      showToast('info', t('ui.erreur.hote_seulement'));
      closeModal();
      return;
    }
    var g = gradeByEntry(entryId);
    if (!g) { closeModal(); return; }
    if ((Number(model.player.pieces) || 0) < Number(g.prix || 0)) {
      model.message = { type: 'erreur', text: t('ui.e4.solde_insuffisant') };
      closeModal();
      renderAll();
      showToast('erreur', t('ui.e4.solde_insuffisant'));
      return;
    }
    tw.emitAction('grade.buy', { entryId: entryId });
    closeModal(false);
  }

  /* ---------- Rendu global ---------- */
  function renderAll() {
    if (STATE === 'indisponible') {
      var corps = byId('e4-corps');
      var indispo = byId('etat-indisponible');
      if (corps) corps.hidden = true;
      if (indispo) indispo.hidden = false;
      renderChip(model.player);
      closeModal(false);
      return;
    }
    var corps2 = byId('e4-corps');
    var indispo2 = byId('etat-indisponible');
    if (corps2) corps2.hidden = false;
    if (indispo2) indispo2.hidden = true;
    renderChip(model.player);
    renderSoldes();
    renderTabs();
    renderMessage();
    renderGrades();
    renderCaisses();
    renderHistorique();
  }

  /* ---------- Interactions ---------- */
  function bind() {
    var tabs = byId('e4-tabs');
    if (tabs) {
      tabs.addEventListener('click', function (evt) {
        var tab = evt.target && evt.target.closest ? evt.target.closest('.tab[data-onglet]') : null;
        if (!tab) return;
        model.onglet = tab.getAttribute('data-onglet') || 'grades';
        renderTabs();
      });
      tabs.addEventListener('keydown', function (evt) {
        if (evt.key !== 'ArrowLeft' && evt.key !== 'ArrowRight') return;
        evt.preventDefault();
        model.onglet = model.onglet === 'grades' ? 'caisses' : 'grades';
        renderTabs();
        var focusId = model.onglet === 'grades' ? 'e4-tab-grades' : 'e4-tab-caisses';
        var node = byId(focusId);
        if (node) node.focus();
      });
    }

    var body = byId('e4-grades-body');
    if (body) {
      body.addEventListener('click', function (evt) {
        var btn = evt.target && evt.target.closest ? evt.target.closest('button[data-action="grade.buy"]') : null;
        if (!btn || btn.disabled) return;
        openModal(btn.getAttribute('data-entry'), btn);
      });
    }

    var close = byId('modal-close');
    if (close) close.addEventListener('click', function () { closeModal(); });
    var backdrop = byId('modal-backdrop');
    if (backdrop) backdrop.addEventListener('click', function () { closeModal(); });
    var annuler = byId('modal-annuler');
    if (annuler) annuler.addEventListener('click', function () { closeModal(); });
    var confirmer = byId('modal-confirmer');
    if (confirmer) confirmer.addEventListener('click', confirmerAchat);

    doc.addEventListener('keydown', function (evt) {
      var modal = byId('modal-confirm');
      if (!modal || modal.hidden) return;
      if (evt.key === 'Escape') {
        evt.preventDefault();
        closeModal();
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

  /* ---------- Démarrage ---------- */
  function init() {
    var d = tw.data ? tw.data() : DATA;
    model.player = clone((d && d.player) || DATA.player || {});
    var eco = (d && d.economie) || DATA.economie || {};
    model.grades = clone(eco.grades || []);
    model.caisses = clone(eco.caisses || []);
    model.historique = clone(eco.historique || []);

    if (STATE === 'insuffisant') {
      model.player.pieces = SOLDE_INSUFFISANT;
      model.message = { type: 'erreur', text: t('ui.e4.solde_insuffisant') };
    }
    if (STATE === 'succes') {
      model.message = { type: 'succes', text: t('ui.e4.succes_texte') };
    }

    tw.registerPage('e4-argent', {
      routes: ROUTES,
      onState: function (st) {
        if (!st) return;
        if (st.player) model.player = st.player;
        if (Array.isArray(st.grades)) model.grades = st.grades;
        if (Array.isArray(st.caisses)) model.caisses = st.caisses;
        if (Array.isArray(st.historique)) model.historique = st.historique;
        renderAll();
      },
      onAck: function (ack) {
        if (ack && ack.action === 'grade.buy' && ack.ok) {
          model.message = { type: 'succes', text: t('ui.e4.succes_texte') };
          model.onglet = 'grades';
          renderAll();
        }
      }
    });
    bind();
    renderAll();
    tw.applyHoverParam();

    if (STATE === 'confirmation') {
      openModal(GRADE_CONFIRM, byId('e4-tab-grades'));
    } else if (STATE === 'succes') {
      tw.emitAction('grade.buy', { entryId: GRADE_CONFIRM });
    }
  }

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', init);
  else init();
})();
