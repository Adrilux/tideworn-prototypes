/*! Menu marchand — page marchand · accent #E8C15A
 * Lit window.TIDEWORN_DEMO_DATA et passe par window.tideworn (bridge v1.1).
 * Aucune donnée dynamique n’est injectée en balisage : tout est construit via
 * createElement / textContent. Aucun réseau, aucun stockage, aucun aléatoire.
 */
(function () {
  'use strict';

  var doc = document;
  var tw = window.tideworn;
  var DATA = window.TIDEWORN_DEMO_DATA || { player: {}, marchands: [], i18n: {} };
  var STATE = String(tw.getParam('state') || 'nominal').toLowerCase();
  var MENU_PARAM = tw.getParam('menu') || 'marche_du_quai';
  var CAPTURE = tw.getParam('capture') === '1';
  var ROUTES = {
    'e1-menu': '../e1-menu/', 'e2-personnage': '../e2-personnage/',
    'e3-competences': '../e3-competences/', 'e4-argent': '../e4-argent/',
    'e5-quetes': '../e5-quetes/', 'e6-equipement': '../e6-equipement/',
    'e7-reglages': '../e7-reglages/', 'e8-coffres': '../e8-coffres/',
    'inventaire': '../inventaire/', 'marchand': '../marchand/',
    'quete-pnj': '../quete-pnj/', 'dialogue-pnj': '../dialogue-pnj/',
    'coffres': '../coffres/'
  };
  var SOLDE_INSUFFISANT = 320;
  /* Article préféré pour l’état `confirmation`, s’il appartient au menu courant
   * (menus `marche_du_quai`, `forge_du_seuil`, etc.) ; sinon premier article
   * réel du menu courant. */
  var ARTICLE_CONFIRMATION = 'fer_du_seuil';
  var PENDING_TIMEOUT = 10000;

  var model = {
    player: null,
    marchand: null,
    menu: null,
    articles: [],
    quantites: {},
    selection: null,
    message: null,
    rows: {},
    pending: null,
    dernierAchat: null,
    indisponible: false,
    confirmationAchat: true,
    cleMenu: '',
    cleMarchand: '',
    lastFocus: null
  };
  var toastTimer = null;

  /* ---------- Utilitaires ---------- */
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
  function setText(id, text) { var n = byId(id); if (n) n.textContent = String(text == null ? '' : text); }
  function norm(v) { return String(v == null ? '' : v).trim().toLowerCase().replace(/^tideworn:/, ''); }
  function has(obj, key) { return Object.prototype.hasOwnProperty.call(obj, key); }

  function resolveKey(key, fallback) {
    var k = key ? String(key) : '';
    var fb = fallback == null ? '' : String(fallback);
    if (!k) return fb;
    var v = t(k);
    if (v == null) return fb;
    var s = String(v);
    if (!s || s === k) return fb;
    if (/^tideworn\./.test(s) || /^ui\./.test(s)) return fb;
    var parts = k.split('.');
    var last = parts[parts.length - 1] || '';
    if (/^tideworn\./.test(k) && s === last.replace(/_/g, ' ')) return fb;
    return s;
  }

  function texteOuCle(value) {
    var s = value == null ? '' : String(value);
    if (!s) return '';
    if (/^(tideworn|ui)\./.test(s)) return resolveKey(s, '');
    return s;
  }

  function labelOf(a) {
    if (!a) return '';
    var fromKey = resolveKey(a.labelKey, '');
    if (fromKey) return fromKey;
    var label = texteOuCle(a.label);
    if (label) return label;
    return String(a.entryId || '').replace(/_/g, ' ');
  }

  function descOf(a) {
    if (!a) return '';
    var fromKey = resolveKey(a.descriptionKey, '');
    if (fromKey) return fromKey;
    return texteOuCle(a.description);
  }

  function stockOf(a) {
    var s = Number(a && a.stock);
    return isFinite(s) ? Math.max(0, Math.floor(s)) : 0;
  }
  function prixOf(a) {
    var p = Number(a && a.prix);
    return isFinite(p) ? Math.max(0, p) : 0;
  }
  /* Source réelle : price 0 = gratuit (MenuEntryDefinition « ≥ 0 ; 0 si gratuit »,
   * le serveur ne débite rien quand price <= 0). */
  function estGratuit(a) {
    return prixOf(a) <= 0;
  }
  function motGratuit() {
    var v = t('tideworn.menu.free');
    var s = v == null ? '' : String(v);
    if (!s || s === 'tideworn.menu.free' || s === 'free') return 'Gratuit';
    return s;
  }
  function lotOf(a) {
    var l = Number(a && a.lot);
    return isFinite(l) && l >= 1 ? Math.floor(l) : 1;
  }
  function piecesJoueur() {
    var p = Number(model.player && model.player.pieces);
    return isFinite(p) ? p : 0;
  }
  function unite() { return t('ui.e1.recompense_pieces'); }

  function msgPieces() { return { type: 'erreur', text: t('ui.erreur.pieces_insuffisantes') }; }
  function msgStock() { return { type: 'erreur', text: t('ui.erreur.stock_epuise') }; }
  function msgImpossible() { return { type: 'erreur', text: t('ui.erreur.achat_impossible') }; }
  function msgSucces() { return { type: 'succes', text: t('ui.feedback.achat_effectue') }; }

  function iconeArticle(a) {
    var src = String((a && (a.icone || a.item)) || '').toLowerCase();
    if (src.indexOf('lantern') !== -1) return 'lantern';
    if (src.indexOf('shield') !== -1) return 'shield';
    if (src.indexOf('map') !== -1 || src.indexOf('fishing_rod') !== -1) return 'compass';
    if (src.indexOf('lead') !== -1) return 'scroll';
    if (src.indexOf('sword') !== -1 || src.indexOf('ingot') !== -1 || src.indexOf('charcoal') !== -1) return 'gem';
    return 'marchand';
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
    if (CAPTURE) return;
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
    setText('chip-name', p.nom || '');
    setText('chip-level', t('ui.e1.niveau').replace('%s', fmt(p.niveau)));
    setText('chip-coins', fmt(p.pieces));
    setText('chip-wornium', fmt(p.wornium));
  }

  /* ---------- Marchand & données ---------- */
  function trouverMarchand(list, param) {
    var arr = Array.isArray(list) ? list : [];
    var key = norm(param) || 'marche_du_quai';
    var i; var m;
    for (i = 0; i < arr.length; i++) {
      m = arr[i] || {};
      if (norm(m.menuId) === key || norm(m.id) === key) return m;
    }
    for (i = 0; i < arr.length; i++) {
      m = arr[i] || {};
      if (m.titreKey && norm(String(m.titreKey).replace(/^tideworn\.menu\.title\./, '')) === key) return m;
    }
    if (key !== 'marche_du_quai') {
      for (i = 0; i < arr.length; i++) {
        m = arr[i] || {};
        if (norm(m.menuId) === 'marche_du_quai' || norm(m.id) === 'marchand_du_quai') return m;
      }
    }
    return arr.length ? arr[0] : null;
  }

  function articleParEntry(entryId) {
    var id = String(entryId == null ? '' : entryId);
    for (var i = 0; i < model.articles.length; i++) {
      if (String(model.articles[i].entryId || '') === id) return model.articles[i];
    }
    return null;
  }

  function articleCourant() {
    return articleParEntry(model.selection) || model.articles[0] || null;
  }

  function qtyFor(a) {
    if (!a) return 0;
    var stock = stockOf(a);
    if (stock <= 0) return 0;
    var q = parseInt(model.quantites[a.entryId], 10);
    if (!isFinite(q) || q < 1) q = 1;
    if (q > stock) q = stock;
    model.quantites[a.entryId] = q;
    return q;
  }

  function normaliserSelection() {
    var ids = {};
    var i;
    for (i = 0; i < model.articles.length; i++) ids[String(model.articles[i].entryId || '')] = true;
    for (var k in model.quantites) {
      if (has(model.quantites, k) && !ids[k]) delete model.quantites[k];
    }
    if (!model.selection || !ids[String(model.selection)]) {
      model.selection = model.articles.length ? String(model.articles[0].entryId || '') : null;
    }
    for (i = 0; i < model.articles.length; i++) {
      var a = model.articles[i];
      var stock = stockOf(a);
      var q = parseInt(model.quantites[a.entryId], 10);
      if (stock <= 0) q = 0;
      else if (!isFinite(q) || q < 1) q = 1;
      else if (q > stock) q = stock;
      model.quantites[a.entryId] = q;
    }
  }

  function appliquerMarchand(m) {
    if (!m) {
      model.marchand = null;
      model.menu = null;
      model.articles = [];
      model.selection = null;
      return;
    }
    model.marchand = { id: m.id || '', nom: m.nom || '' };
    model.menu = { id: m.menuId || '', titreKey: m.titreKey || '', titre: m.titre || '' };
    model.articles = clone(Array.isArray(m.articles) ? m.articles : []);
    model.cleMenu = norm(m.menuId || m.id);
    model.cleMarchand = norm(m.id || m.menuId);
    normaliserSelection();
  }

  function nomMarchand() {
    var m = model.marchand || {};
    var nom = m.nom || '';
    if (!nom && m.id) nom = resolveKey('tideworn.merchant.' + norm(m.id), '');
    if (!nom) nom = resolveKey('tideworn.merchant.marchand_du_quai', 'Marchand du quai');
    return nom;
  }

  function menuTitre() {
    var m = model.menu || {};
    var v = resolveKey(m.titreKey, '');
    if (v) return v;
    v = texteOuCle(m.titre);
    if (v) return v;
    var id = norm(m.id || model.cleMenu);
    if (id) {
      v = resolveKey('tideworn.menu.title.' + id, '');
      if (v) return v;
    }
    return resolveKey('tideworn.menu.title.shop', 'Boutique');
  }

  function menuIdComplet() {
    var id = model.menu && model.menu.id ? String(model.menu.id) : '';
    if (!id && model.cleMenu) id = model.cleMenu;
    if (!id) id = 'marche_du_quai';
    if (/^tideworn:/.test(id)) return id;
    return 'tideworn:' + norm(id);
  }

  /* ---------- Rendu en-tête ---------- */
  function renderEntete() {
    var nom = nomMarchand();
    var p = model.player || {};
    setText('m-sur-titre', 'Marchand · ' + nom);
    setText('m-nom', nom);
    setText('m-menu-titre', menuTitre());
    setText('m-menu-note', '· Paiement en pièces');
    setText('m-solde-label', t('ui.e4.solde_pieces'));
    setText('m-solde', fmt(p.pieces));
    setText('m-solde-unite', unite());
    setText('m-panel-titre', 'Articles en vente');
    var n = model.articles.length;
    setText('m-panel-meta', fmt(n) + (n > 1 ? ' articles' : ' article') + ' · ' + (tw.hasHost() ? 'stock serveur' : 'stock de démonstration'));
  }

  /* ---------- Message inline ---------- */
  function renderMessageBox(msg) {
    var box = byId('m-message');
    if (!box) return;
    clear(box);
    if (!msg || !msg.text) {
      box.hidden = true;
      box.className = 'marchand-message';
      return;
    }
    box.hidden = false;
    box.className = 'marchand-message ' + (msg.type === 'succes' ? 'est-succes' : 'est-erreur');
    box.appendChild(icon(msg.type === 'succes' ? 'check' : 'alert'));
    box.appendChild(el('span', null, msg.text));
  }

  /* ---------- Lignes d’articles ---------- */
  function setDisable(node, dis) {
    if (!node) return;
    node.disabled = !!dis;
    node.classList.toggle('is-disabled', !!dis);
    if (dis) node.setAttribute('aria-disabled', 'true');
    else node.removeAttribute('aria-disabled');
  }

  function syncRow(a) {
    if (!a) return;
    var r = model.rows[a.entryId];
    if (!r) return;
    var stock = stockOf(a);
    var q = qtyFor(a);
    var total = q * prixOf(a);
    var pieces = piecesJoueur();
    if (r.val) r.val.textContent = String(q);
    setDisable(r.minus, stock <= 0 || q <= 1);
    setDisable(r.plus, stock <= 0 || q >= stock);
    var buyDis = stock <= 0 || total > pieces;
    setDisable(r.buy, buyDis);
    if (buyDis) r.buy.setAttribute('title', stock <= 0 ? t('ui.erreur.stock_epuise') : t('ui.erreur.pieces_insuffisantes'));
    else r.buy.removeAttribute('title');
    r.row.classList.toggle('is-disabled', stock <= 0);
  }

  function buildRow(a) {
    var entry = String(a.entryId || '');
    var stock = stockOf(a);
    var row = el('div', 'list-row marchand-row');
    row.setAttribute('data-entry', entry);
    if (entry === model.selection) row.classList.add('est-selectionnee');

    var ic = el('span', 'row-icon marchand-row-icon');
    ic.appendChild(icon(iconeArticle(a)));
    row.appendChild(ic);

    var main = el('span', 'row-main');
    main.appendChild(el('span', 'row-titre', labelOf(a)));
    var desc = descOf(a);
    if (desc) main.appendChild(el('span', 'row-desc', desc));
    row.appendChild(main);

    var meta = el('span', 'row-meta marchand-row-meta');
    var prixPill = el('span', 'pill-coin marchand-prix');
    if (estGratuit(a)) {
      prixPill.classList.add('est-gratuit');
      prixPill.setAttribute('title', t('ui.e4.prix') + ' · ' + motGratuit() + ' (0 ' + unite() + ')');
      prixPill.appendChild(el('b', null, motGratuit()));
    } else {
      prixPill.setAttribute('title', t('ui.e4.prix'));
      prixPill.appendChild(icon('coin'));
      prixPill.appendChild(el('b', null, fmt(prixOf(a))));
    }
    meta.appendChild(prixPill);

    var infos = el('span', 'marchand-row-infos');
    var lotEl = el('span', 'row-lot', '×' + fmt(lotOf(a)));
    lotEl.setAttribute('title', 'Lot de ' + fmt(lotOf(a)));
    infos.appendChild(lotEl);
    var stockEl = el('span', 'row-stock', 'Stock : ' + fmt(stock));
    if (stock <= 0) stockEl.classList.add('est-epuise');
    infos.appendChild(stockEl);
    meta.appendChild(infos);
    row.appendChild(meta);

    var actions = el('span', 'row-actions marchand-row-actions');
    var stepper = el('span', 'stepper marchand-stepper');
    stepper.setAttribute('role', 'group');
    stepper.setAttribute('aria-label', t('tideworn.menu.quantity') + ' — ' + labelOf(a));

    var moins = el('button', 'stepper-moins', '−');
    moins.type = 'button';
    moins.setAttribute('data-action', 'qty');
    moins.setAttribute('data-delta', '-1');
    moins.setAttribute('data-entry', entry);
    moins.setAttribute('aria-label', 'Diminuer la quantité');

    var val = el('span', 'stepper-val marchand-stepper-val', '1');
    val.setAttribute('aria-live', 'polite');

    var plus = el('button', 'stepper-plus', '+');
    plus.type = 'button';
    plus.setAttribute('data-action', 'qty');
    plus.setAttribute('data-delta', '1');
    plus.setAttribute('data-entry', entry);
    plus.setAttribute('aria-label', 'Augmenter la quantité');

    stepper.appendChild(moins);
    stepper.appendChild(val);
    stepper.appendChild(plus);
    actions.appendChild(stepper);

    var buy = el('button', 'btn btn-or btn-compact marchand-row-buy');
    buy.type = 'button';
    buy.setAttribute('data-action', 'shop.buy');
    buy.setAttribute('data-entry', entry);
    buy.appendChild(icon('coin'));
    buy.appendChild(el('span', null, t('tideworn.menu.action.buy')));
    actions.appendChild(buy);

    row.appendChild(actions);

    model.rows[entry] = { row: row, val: val, minus: moins, plus: plus, buy: buy, stock: stockEl };
    syncRow(a);
    return row;
  }

  function renderListe() {
    var list = byId('m-liste');
    var vide = byId('m-vide');
    model.rows = {};
    if (!list) return;
    clear(list);
    var articles = model.articles || [];
    if (!articles.length) {
      list.hidden = true;
      if (vide) vide.hidden = false;
      return;
    }
    list.hidden = false;
    if (vide) vide.hidden = true;
    for (var i = 0; i < articles.length; i++) list.appendChild(buildRow(articles[i]));
  }

  function applySelectionDom() {
    for (var k in model.rows) {
      if (has(model.rows, k)) model.rows[k].row.classList.toggle('est-selectionnee', k === model.selection);
    }
  }

  /* ---------- Récapitulatif ---------- */
  function renderSummary() {
    var totalEl = byId('m-total');
    var detailEl = byId('m-detail');
    var soldeEl = byId('m-solde-achat');
    var buy = byId('m-buy');
    var lbl = byId('m-buy-label');
    var unit = unite();
    var pieces = piecesJoueur();
    if (soldeEl) soldeEl.textContent = 'Solde : ' + fmt(pieces) + ' ' + unit;
    if (lbl) lbl.textContent = t('tideworn.menu.action.buy');
    var a = articleCourant();
    if (!a) {
      if (totalEl) totalEl.textContent = '—';
      if (detailEl) detailEl.textContent = '';
      setDisable(buy, true);
      renderMessageBox(model.message);
      return;
    }
    var stock = stockOf(a);
    var prix = prixOf(a);
    var q = qtyFor(a);
    var total = q * prix;
    if (totalEl) {
      if (estGratuit(a)) totalEl.textContent = q + ' × ' + motGratuit() + ' = ' + fmt(total) + ' ' + unit;
      else totalEl.textContent = q + ' × ' + fmt(prix) + ' = ' + fmt(total) + ' ' + unit;
    }
    if (detailEl) detailEl.textContent = labelOf(a) + ' · stock : ' + fmt(stock);
    var msg = model.message;
    if (stock <= 0) msg = msgStock();
    else if (total > pieces) msg = msgPieces();
    renderMessageBox(msg);
    var dis = stock <= 0 || total > pieces;
    setDisable(buy, dis);
    if (buy) {
      if (dis) buy.setAttribute('title', stock <= 0 ? t('ui.erreur.stock_epuise') : t('ui.erreur.pieces_insuffisantes'));
      else buy.removeAttribute('title');
    }
  }

  function renderAll() {
    if (model.indisponible) {
      var corps = byId('m-corps');
      var indispo = byId('etat-indisponible');
      if (corps) corps.hidden = true;
      if (indispo) indispo.hidden = false;
      setText('indispo-titre', t('ui.etat.indisponible'));
      if (indispo) {
        var lnkSpan = indispo.querySelector('a span');
        if (lnkSpan) lnkSpan.textContent = t('ui.etat.retour_menu');
      }
      renderChip(model.player);
      closeModal(false);
      return;
    }
    var corps2 = byId('m-corps');
    var indispo2 = byId('etat-indisponible');
    if (corps2) corps2.hidden = false;
    if (indispo2) indispo2.hidden = true;
    renderChip(model.player);
    renderEntete();
    renderListe();
    var summary = byId('purchase-summary');
    if (summary) summary.hidden = !(model.articles && model.articles.length);
    renderSummary();
  }

  /* ---------- Modale de confirmation ---------- */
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

  function ouvrirModal(entryId, qty, trigger) {
    var a = articleParEntry(entryId);
    if (!a) return;
    var q = parseInt(qty, 10);
    var stock = stockOf(a);
    if (!isFinite(q) || q < 1) q = qtyFor(a);
    if (q < 1) q = 1;
    if (stock > 0 && q > stock) q = stock;
    var total = q * prixOf(a);
    var gratuit = estGratuit(a);
    var free = motGratuit();
    var pieces = piecesJoueur();
    var unit = unite();
    var label = labelOf(a);
    model.pending = { entryId: a.entryId, qty: q };
    model.lastFocus = trigger || doc.activeElement || null;

    setText('modal-titre', gratuit
      ? 'Acheter ' + q + ' × ' + label + ' (' + free.toLowerCase() + ') ?'
      : 'Acheter ' + q + ' × ' + label + ' pour ' + fmt(total) + ' ' + unit + ' ?');
    setText('modal-desc', descOf(a));
    setText('modal-total-label', t('ui.e4.total'));
    setText('modal-total', gratuit ? free : fmt(total));
    setText('modal-total-unite', gratuit ? '' : unit);
    var totalNode = byId('modal-total');
    var totalPill = totalNode ? totalNode.parentNode : null;
    if (totalPill && totalPill.classList) {
      totalPill.classList.toggle('est-gratuit', gratuit);
      totalPill.setAttribute('title', gratuit ? free : 'Pièces');
    }
    setText('modal-note', 'Solde après achat : ' + fmt(Math.max(0, pieces - total)) + ' ' + unit + '.');
    setText('modal-annuler', t('ui.action.annuler'));

    var close = byId('modal-close');
    if (close) close.setAttribute('aria-label', t('ui.common.fermer'));
    var confirmer = byId('modal-confirmer');
    if (confirmer) {
      var sp = confirmer.querySelector('span');
      if (sp) sp.textContent = t('tideworn.menu.result.confirm');
      var can = stock > 0 && q <= stock && total <= pieces;
      setDisable(confirmer, !can);
      if (!can) confirmer.setAttribute('title', total > pieces ? t('ui.erreur.pieces_insuffisantes') : t('ui.erreur.stock_epuise'));
      else confirmer.removeAttribute('title');
    }
    var modal = byId('modal-confirm');
    if (modal) modal.hidden = false;
    if (confirmer) confirmer.focus();
  }

  function closeModal(restoreFocus) {
    var modal = byId('modal-confirm');
    if (modal) modal.hidden = true;
    model.pending = null;
    if (restoreFocus !== false && model.lastFocus && model.lastFocus.focus) {
      try { model.lastFocus.focus(); } catch (e) { /* tolérant */ }
    }
    model.lastFocus = null;
  }

  /* ---------- Achat ---------- */
  function ackTxtErreur(ack) {
    if (!ack) return t('ui.erreur.achat_impossible');
    if (ack.messageKey) {
      var v = resolveKey(ack.messageKey, '');
      if (v) return v;
    }
    if (ack.feedback && ack.feedback.key) {
      var v2 = resolveKey(ack.feedback.key, '');
      if (v2) return v2;
    }
    if (ack.code === 'pieces') return t('ui.erreur.pieces_insuffisantes');
    if (ack.code === 'stock') return t('ui.erreur.stock_epuise');
    return t('ui.erreur.achat_impossible');
  }

  function ackTxtSucces(ack) {
    if (ack && ack.feedback && ack.feedback.key) {
      var v = resolveKey(ack.feedback.key, '');
      if (v) return v;
    }
    if (ack && ack.messageKey) {
      var m = resolveKey(ack.messageKey, '');
      if (m) return m;
    }
    return t('ui.feedback.achat_effectue');
  }

  function ackEstEchec(ack) {
    if (!ack) return true;
    if (ack.ok === false) return true;
    if (ack.error) return true;
    if (ack.code && ack.ok !== true && ack.code !== 'ok') return true;
    return false;
  }

  function acheter(entryId, qty) {
    var a = articleParEntry(entryId);
    if (!a) {
      model.message = msgImpossible();
      renderAll();
      showToast('erreur', t('ui.erreur.achat_impossible'));
      return;
    }
    var q = parseInt(qty, 10);
    if (!isFinite(q) || q < 1) q = qtyFor(a);
    var stock = stockOf(a);
    var total = q * prixOf(a);
    var pieces = piecesJoueur();
    if (stock < q) {
      model.message = msgStock();
      renderAll();
      showToast('erreur', t('ui.erreur.stock_epuise'));
      return;
    }
    if (total > pieces) {
      model.message = msgPieces();
      renderAll();
      showToast('erreur', t('ui.erreur.pieces_insuffisantes'));
      return;
    }
    var payload = { menuId: menuIdComplet(), entryId: String(entryId), quantity: q };
    model.dernierAchat = { entryId: String(entryId), qty: q };

    if (tw.hasHost()) {
      tw.request('shop.buy', payload, { timeoutMs: PENDING_TIMEOUT, timeoutKey: 'ui.erreur.achat_impossible' }).then(function (ack) {
        if (ack && ackEstEchec(ack)) {
          if (ack.code === 'host-error') showToast('erreur', t('ui.erreur.achat_impossible'));
          model.message = { type: 'erreur', text: ackTxtErreur(ack) };
          model.dernierAchat = null;
          renderAll();
        } else if (ack) {
          if (!model.message || model.message.type !== 'succes') {
            model.message = { type: 'succes', text: ackTxtSucces(ack) };
          }
          renderAll();
        }
      });
      return;
    }
    /* Démo : le bridge contrôle stock/solde, applique l’achat, émet le toast,
     * l’ack et le nouvel état (reçus par onAck / onState). */
    tw.emitAction('shop.buy', payload);
  }

  function demanderAchat(entryId, trigger) {
    var a = articleParEntry(entryId);
    if (!a) {
      model.message = msgImpossible();
      renderAll();
      showToast('erreur', t('ui.erreur.achat_impossible'));
      return;
    }
    var stock = stockOf(a);
    var q = qtyFor(a);
    var total = q * prixOf(a);
    var pieces = piecesJoueur();
    if (stock <= 0 || q <= 0) {
      model.message = msgStock();
      renderAll();
      showToast('erreur', t('ui.erreur.stock_epuise'));
      return;
    }
    if (total > pieces) {
      model.message = msgPieces();
      renderAll();
      showToast('erreur', t('ui.erreur.pieces_insuffisantes'));
      return;
    }
    if (model.selection !== a.entryId) {
      model.selection = a.entryId;
      applySelectionDom();
    }
    model.message = null;
    renderSummary();
    if (model.confirmationAchat) {
      ouvrirModal(a.entryId, q, trigger);
      return;
    }
    acheter(a.entryId, q);
  }

  function confirmerAchat() {
    var p = model.pending;
    if (!p) { closeModal(false); return; }
    var entryId = p.entryId;
    var qty = p.qty;
    closeModal(false);
    var a = articleParEntry(entryId);
    if (!a) {
      model.message = msgImpossible();
      renderAll();
      return;
    }
    var stock = stockOf(a);
    var total = qty * prixOf(a);
    var pieces = piecesJoueur();
    if (stock < qty) {
      model.message = msgStock();
      renderAll();
      showToast('erreur', t('ui.erreur.stock_epuise'));
      return;
    }
    if (total > pieces) {
      model.message = msgPieces();
      renderAll();
      showToast('erreur', t('ui.erreur.pieces_insuffisantes'));
      return;
    }
    acheter(entryId, qty);
  }

  /* ---------- Sélection & quantité (locales, sans reconstruire les lignes) ---------- */
  function selectionner(entryId) {
    if (model.pending) return;
    var a = articleParEntry(entryId);
    if (!a) return;
    if (model.selection !== a.entryId) {
      model.selection = a.entryId;
      model.message = null;
      applySelectionDom();
    }
    renderSummary();
  }

  function changerQuantite(entryId, delta) {
    var a = articleParEntry(entryId);
    if (!a) return;
    var stock = stockOf(a);
    if (stock <= 0) return;
    var q = qtyFor(a);
    var nq = q + delta;
    if (nq < 1) nq = 1;
    if (nq > stock) nq = stock;
    if (nq === q) return;
    model.quantites[a.entryId] = nq;
    model.selection = a.entryId;
    model.message = null;
    applySelectionDom();
    syncRow(a);
    renderSummary();
  }

  /* ---------- Événements bridge ---------- */
  function onAck(ack) {
    if (!ack || typeof ack !== 'object') return;
    if (ack.action && ack.action !== 'shop.buy' && ack.action !== 'ack') return;
    if (ackEstEchec(ack)) {
      model.message = { type: 'erreur', text: ackTxtErreur(ack) };
    } else {
      model.message = { type: 'succes', text: ackTxtSucces(ack) };
      if (model.dernierAchat && model.dernierAchat.entryId) model.quantites[model.dernierAchat.entryId] = 1;
    }
    model.dernierAchat = null;
    renderAll();
  }

  function onError(err) {
    if (!err) return;
    var txt = err.messageKey ? resolveKey(err.messageKey, '') : '';
    if (!txt) txt = t('ui.erreur.achat_impossible');
    model.message = { type: 'erreur', text: txt };
    renderAll();
  }

  function onState(st) {
    if (!st || typeof st !== 'object') return;
    if (st.player && typeof st.player === 'object') model.player = clone(st.player);
    if (st.available === false || st.disponible === false || (st.menu && st.menu.available === false)) {
      model.indisponible = true;
    } else if (st.available === true || st.disponible === true || (st.menu && st.menu.available === true)) {
      model.indisponible = false;
    }
    if (st.settings && typeof st.settings === 'object' && typeof st.settings.confirmationAchat === 'boolean') {
      model.confirmationAchat = st.settings.confirmationAchat;
    }

    if (Array.isArray(st.marchands)) {
      var m = trouverMarchand(st.marchands, model.cleMenu || model.cleMarchand);
      if (m) {
        if (!model.marchand) model.marchand = { id: '', nom: '' };
        if (m.id) model.marchand.id = m.id;
        if (m.nom) model.marchand.nom = m.nom;
        model.menu = { id: m.menuId || (model.menu && model.menu.id) || '', titreKey: m.titreKey || '', titre: m.titre || (model.menu && model.menu.titre) || '' };
        model.articles = clone(Array.isArray(m.articles) ? m.articles : []);
      }
    } else {
      if (st.marchand && typeof st.marchand === 'object') {
        if (!model.marchand) model.marchand = { id: '', nom: '' };
        if (st.marchand.id) model.marchand.id = st.marchand.id;
        if (st.marchand.nom) model.marchand.nom = st.marchand.nom;
      }
      if (st.menu && typeof st.menu === 'object') {
        if (!model.menu) model.menu = { id: '', titreKey: '', titre: '' };
        if (st.menu.id) model.menu.id = st.menu.id;
        if (st.menu.titreKey) model.menu.titreKey = st.menu.titreKey;
        if (st.menu.titre) model.menu.titre = st.menu.titre;
        if (!model.cleMenu && st.menu.id) model.cleMenu = norm(st.menu.id);
      }
      if (Array.isArray(st.articles)) model.articles = clone(st.articles);
    }
    normaliserSelection();
    renderAll();
  }

  /* ---------- Liaison DOM ---------- */
  function bind() {
    var list = byId('m-liste');
    if (list) {
      list.addEventListener('click', function (evt) {
        var target = evt.target;
        if (!target || !target.closest) return;
        var qbtn = target.closest('button[data-action="qty"]');
        if (qbtn) {
          if (qbtn.disabled) return;
          var entryQ = qbtn.getAttribute('data-entry') || '';
          var delta = parseInt(qbtn.getAttribute('data-delta'), 10) || 0;
          changerQuantite(entryQ, delta);
          return;
        }
        var buyBtn = target.closest('button[data-action="shop.buy"]');
        if (buyBtn) {
          if (buyBtn.disabled) return;
          demanderAchat(buyBtn.getAttribute('data-entry') || '', buyBtn);
          return;
        }
        var row = target.closest('.marchand-row[data-entry]');
        if (row) selectionner(row.getAttribute('data-entry') || '');
      });
    }

    var buy = byId('m-buy');
    if (buy) {
      buy.addEventListener('click', function () {
        if (buy.disabled) return;
        var a = articleCourant();
        if (a) demanderAchat(a.entryId, buy);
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
        var listF = focusables(modal);
        if (!listF.length) return;
        var first = listF[0];
        var last = listF[listF.length - 1];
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

  /* ---------- États de capture ---------- */
  function preparerInsuffisant() {
    model.player.pieces = SOLDE_INSUFFISANT;
    var cible = null;
    var q = 1;
    var i; var a; var stock; var prix; var nq;
    for (i = 0; i < model.articles.length; i++) {
      a = model.articles[i];
      stock = stockOf(a);
      prix = prixOf(a);
      if (stock <= 0 || prix <= 0) continue;
      nq = Math.min(stock, Math.max(1, Math.floor(SOLDE_INSUFFISANT / prix) + 1));
      if (nq * prix > SOLDE_INSUFFISANT) { cible = a; q = nq; break; }
    }
    if (cible) {
      model.selection = String(cible.entryId || '');
      model.quantites[cible.entryId] = q;
    } else {
      var premier = null;
      for (i = 0; i < model.articles.length; i++) {
        if (stockOf(model.articles[i]) > 0 && prixOf(model.articles[i]) > 0) { premier = model.articles[i]; break; }
      }
      if (premier) {
        model.selection = String(premier.entryId || '');
        model.quantites[premier.entryId] = 1;
        model.player.pieces = Math.max(0, prixOf(premier) - 1);
      }
    }
    model.message = null;
  }

  function cibleConfirmation() {
    var i; var a;
    for (i = 0; i < model.articles.length; i++) {
      a = model.articles[i];
      if (String(a.entryId) === ARTICLE_CONFIRMATION && stockOf(a) >= 1) return a;
    }
    for (i = 0; i < model.articles.length; i++) {
      a = model.articles[i];
      if (stockOf(a) >= 2 && !estGratuit(a)) return a;
    }
    for (i = 0; i < model.articles.length; i++) {
      a = model.articles[i];
      if (stockOf(a) >= 1 && !estGratuit(a)) return a;
    }
    for (i = 0; i < model.articles.length; i++) {
      a = model.articles[i];
      if (stockOf(a) >= 1) return a;
    }
    return model.articles.length ? model.articles[0] : null;
  }

  function cibleSucces() {
    var i; var a;
    var pieces = piecesJoueur();
    for (i = 0; i < model.articles.length; i++) {
      a = model.articles[i];
      if (String(a.entryId) === 'lampe_huile' && stockOf(a) >= 1 && prixOf(a) <= pieces) return a;
    }
    for (i = 0; i < model.articles.length; i++) {
      a = model.articles[i];
      if (stockOf(a) >= 1 && prixOf(a) <= pieces) return a;
    }
    for (i = 0; i < model.articles.length; i++) {
      a = model.articles[i];
      if (stockOf(a) >= 1) return a;
    }
    return null;
  }

  /* ---------- Démarrage ---------- */
  function init() {
    var source = tw.isDemo() ? tw.demoState() : (tw.data() || DATA);
    if (!source || !source.player) source = DATA;
    model.player = clone(source.player || DATA.player || {});
    if (source.settings && typeof source.settings.confirmationAchat === 'boolean') {
      model.confirmationAchat = source.settings.confirmationAchat;
    }
    model.indisponible = (STATE === 'indisponible');
    var liste = Array.isArray(source.marchands) ? source.marchands : (DATA.marchands || []);
    appliquerMarchand(trouverMarchand(liste, MENU_PARAM));

    if (STATE === 'confirmation') {
      model.confirmationAchat = true;
      var cibleC = cibleConfirmation();
      if (cibleC) {
        model.selection = String(cibleC.entryId || '');
        model.quantites[cibleC.entryId] = Math.min(2, Math.max(1, stockOf(cibleC)));
      }
      normaliserSelection();
    } else if (STATE === 'quantite') {
      var cibleQ = model.articles.length ? model.articles[0] : null;
      for (var i = 0; i < model.articles.length; i++) {
        if (stockOf(model.articles[i]) >= 2) { cibleQ = model.articles[i]; break; }
      }
      if (cibleQ) {
        model.selection = String(cibleQ.entryId || '');
        model.quantites[cibleQ.entryId] = Math.min(2, Math.max(1, stockOf(cibleQ)));
      }
      normaliserSelection();
    } else if (STATE === 'insuffisant') {
      preparerInsuffisant();
      normaliserSelection();
    }

    tw.registerPage('marchand', {
      routes: ROUTES,
      onState: onState,
      onAck: onAck,
      onError: onError
    });
    bind();
    renderAll();
    tw.applyHoverParam();

    if (model.indisponible) return;
    if (STATE === 'confirmation') {
      var entryC = model.selection || (model.articles.length ? String(model.articles[0].entryId || '') : '');
      if (entryC) ouvrirModal(entryC, qtyFor(articleParEntry(entryC)), byId('m-buy'));
    } else if (STATE === 'succes') {
      var cibleS = cibleSucces();
      if (cibleS) {
        model.selection = String(cibleS.entryId || '');
        tw.emitAction('shop.buy', { menuId: menuIdComplet(), entryId: String(cibleS.entryId || ''), quantity: 1 });
      }
    }
  }

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', init);
  else init();
})();
