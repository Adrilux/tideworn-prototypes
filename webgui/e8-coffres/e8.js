/*! E8 — Coffres · page e8-coffres · accent #FF9E6B
 * Lit window.TIDEWORN_DEMO_DATA et passe par window.tideworn (bridge v1.1).
 * Tout le DOM est construit via createElement/textContent, jamais par balisage.
 * Aucun réseau, aucun stockage, aucune graine aléatoire : tirage via le bridge.
 */
(function () {
  'use strict';

  var doc = document;
  var win = window;
  var tw = win.tideworn;
  var DATA = win.TIDEWORN_DEMO_DATA || { player: {}, coffres: [], economie: {}, i18n: {} };
  var STATE = tw.getParam('state') || 'nominal';
  var VARIANT_PARAM = tw.getParam('variant');
  var RARETES = ['common', 'uncommon', 'rare', 'epic', 'legendary'];
  var SOLDE_INSUFFISANT = 25;
  var DATE_DEMO = '2026-12-26';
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
    player: {},
    coffres: [],
    selected: 'ecume',
    journal: [],
    coffresOuverts: 0,
    dateDefaut: DATE_DEMO,
    hostOpening: false
  };
  var toastTimer = null;

  /* ---------- Utilitaires ---------- */

  function byId(id) { return doc.getElementById(id); }

  function t(key) { return tw.i18n(key); }

  function fmt(n) { return tw.formatNumber(n); }

  function el(tag, cls, text) {
    var node = doc.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = String(text);
    return node;
  }

  function icon(name) {
    return win.tidewornIcons ? win.tidewornIcons.icon(name) : el('span', 'icon');
  }

  function clear(node) {
    while (node && node.firstChild) node.removeChild(node.firstChild);
  }

  function clone(v) {
    try { return JSON.parse(JSON.stringify(v)); } catch (e) { return v; }
  }

  function setText(id, text) {
    var node = byId(id);
    if (node) node.textContent = text == null ? '' : String(text);
  }

  /* Note de tirage honnête : tirage serveur avec hôte, simulation locale en démo. */
  var NOTE_DEMO = 'Tirage déterministe de démonstration';
  function noteTirage() {
    return tw && typeof tw.hasHost === 'function' && tw.hasHost()
      ? t('tideworn.lootbox.simulated_note')
      : NOTE_DEMO;
  }

  function raretesValides(r) {
    return RARETES.indexOf(r) !== -1 ? r : 'common';
  }

  function rarityLabel(r) {
    return t('tideworn.loot.rarity.' + raretesValides(r));
  }

  function chestByVariant(id) {
    var key = String(id == null ? '' : id);
    for (var i = 0; i < model.coffres.length; i++) {
      if (model.coffres[i] && model.coffres[i].id === key) return model.coffres[i];
    }
    return null;
  }

  function chestName(chest) {
    if (!chest) return '';
    if (chest.nom) return String(chest.nom);
    return t(chest.descKey ? String(chest.descKey).replace(/\.desc$/, '.name') : 'tideworn.lootbox.chest.' + chest.id + '.name');
  }

  function chestDesc(chest) {
    if (!chest) return '';
    if (chest.description) return String(chest.description);
    return t(chest.descKey || ('tideworn.lootbox.chest.' + chest.id + '.desc'));
  }

  function lotName(lot) {
    if (!lot) return '';
    if (lot.nom) return String(lot.nom);
    return lot.labelKey ? t(lot.labelKey) : '';
  }

  function lotDesc(lot) {
    if (!lot) return '';
    if (lot.description) return String(lot.description);
    return lot.descriptionKey ? t(lot.descriptionKey) : '';
  }

  function hexToRgb(hex) {
    var h = String(hex || '').replace('#', '');
    if (h.length === 3) h = h.charAt(0) + h.charAt(0) + h.charAt(1) + h.charAt(1) + h.charAt(2) + h.charAt(2);
    if (h.length !== 6) return '255, 158, 107';
    var n = parseInt(h, 16);
    if (isNaN(n)) return '255, 158, 107';
    return ((n >> 16) & 255) + ', ' + ((n >> 8) & 255) + ', ' + (n & 255);
  }

  function pctValue(p) {
    var r = Math.round((Number(p) || 0) * 10) / 10;
    if (Math.abs(r - Math.round(r)) < 0.0001) return fmt(Math.round(r));
    return String(r).replace('.', ',');
  }

  function pctText(p) {
    return t('tideworn.lootbox.chance.value').replace('%s', pctValue(p));
  }

  function statsFor(chest) {
    var lots = chest && Array.isArray(chest.lots) ? chest.lots : [];
    var total = 0;
    var by = {};
    for (var i = 0; i < lots.length; i++) {
      var w = Number(lots[i].poids) || 0;
      var r = raretesValides(lots[i].rarete);
      by[r] = (by[r] || 0) + w;
      total += w;
    }
    var list = [];
    for (var j = 0; j < RARETES.length; j++) {
      var rr = RARETES[j];
      if (by[rr] > 0) {
        list.push({ rarete: rr, poids: by[rr], pct: total > 0 ? (by[rr] / total) * 100 : 0 });
      }
    }
    return { total: total, list: list };
  }

  function lotPct(lot, total) {
    if (!total) return 0;
    return ((Number(lot && lot.poids) || 0) / total) * 100;
  }

  /* ---------- Toasts ---------- */

  function showToast(kind, message) {
    var node = byId('toast');
    if (!node || !message) return;
    node.className = 'toast est-visible ' + (kind === 'erreur' ? 'est-erreur' : kind === 'succes' ? 'est-succes' : 'est-info');
    clear(node);
    node.appendChild(icon(kind === 'erreur' ? 'alert' : kind === 'succes' ? 'check' : 'spark'));
    node.appendChild(el('span', null, message));
    if (toastTimer) win.clearTimeout(toastTimer);
    toastTimer = win.setTimeout(function () {
      node.className = 'toast ' + (kind === 'erreur' ? 'est-erreur' : kind === 'succes' ? 'est-succes' : 'est-info');
    }, 3500);
  }

  win.addEventListener('tideworn:toast', function (evt) {
    var d = evt.detail || {};
    showToast(d.type || 'info', d.message || '');
  });

  /* ---------- Barre de chances ---------- */

  function fillChanceBar(node, stats) {
    if (!node) return;
    clear(node);
    var parts = [];
    for (var i = 0; i < stats.list.length; i++) {
      var s = stats.list[i];
      var seg = el('span', 'chance-seg r-' + s.rarete);
      seg.style.flexGrow = String(s.poids > 0 ? s.poids : 1);
      seg.title = rarityLabel(s.rarete) + ' · ' + pctText(s.pct);
      node.appendChild(seg);
      parts.push(rarityLabel(s.rarete) + ' ' + pctText(s.pct));
    }
    node.setAttribute('aria-label', t('tideworn.lootbox.table.chance') + '\u00A0: ' + parts.join(', '));
  }

  function buildChanceBar(stats, extraClass) {
    var bar = el('div', 'chance-bar' + (extraClass ? ' ' + extraClass : ''));
    bar.setAttribute('role', 'img');
    fillChanceBar(bar, stats);
    return bar;
  }

  /* ---------- Chip joueur & soldes ---------- */

  function renderChip(p) {
    if (!p) return;
    var init = byId('chip-initial');
    if (init) init.textContent = String(p.nom || '?').charAt(0).toUpperCase();
    setText('chip-name', p.nom || '');
    setText('chip-level', t('ui.e1.niveau').replace('%s', fmt(p.niveau)));
    setText('chip-coins', fmt(p.pieces));
    setText('chip-wornium', fmt(p.wornium));
  }

  function renderTipWornium() {
    var node = byId('e8-tip-wornium');
    if (!node) return;
    var solde = Number(model.player.wornium) || 0;
    var gains = [];
    for (var i = 0; i < model.coffres.length; i++) {
      var c = model.coffres[i];
      var lots = Array.isArray(c.lots) ? c.lots : [];
      for (var j = 0; j < lots.length; j++) {
        var g = Number(lots[j].worniumGain) || 0;
        if (g > 0) {
          gains.push(chestName(c) + ' (+' + fmt(g) + '\u00A0' + t('ui.common.wornium') + ')');
          break;
        }
      }
    }
    var txt = 'En démonstration, le solde de Wornium est fixé à ' + fmt(solde) + '.';
    if (gains.length) {
      txt += ' En jeu, ce sont les lots «\u00A0' + t('tideworn.lootbox.item.wornium_bonus') + '\u00A0» — ' + gains.join(' et ') + ' — qui en rendent.';
    }
    node.textContent = txt;
  }

  function renderSoldes() {
    var p = model.player || {};
    setText('e8-solde-wornium', fmt(p.wornium));
    setText('e8-solde-unite', t('ui.common.wornium'));
    renderTipWornium();
  }

  /* ---------- Cartes variantes ---------- */

  function renderCard(chest, index) {
    var solde = Number(model.player.wornium) || 0;
    var prix = Number(chest.prix) || 0;
    var bloque = solde < prix;
    var hue = chest.hue || '#FF9E6B';
    var rarete = raretesValides(chest.rarete);
    var stats = statsFor(chest);

    var card = el('article', 'card e8-variante anim-rise');
    card.setAttribute('data-variant', chest.id);
    card.setAttribute('role', 'button');
    card.setAttribute('tabindex', '0');
    card.setAttribute('aria-pressed', chest.id === model.selected ? 'true' : 'false');
    var nom = chestName(chest);
    card.setAttribute('aria-label', nom + ', ' + rarityLabel(rarete) + ', ' + fmt(prix) + ' ' + t('ui.common.wornium'));
    card.style.setProperty('--variant-hue', hue);
    card.style.setProperty('--accent', hue);
    card.style.setProperty('--accent-rgb', hexToRgb(hue));
    card.style.setProperty('--i', String(index || 0));
    if (chest.id === model.selected) card.classList.add('is-active');

    var tete = el('div', 'e8-var-tete');
    var ic = el('span', 'card-icon');
    ic.appendChild(icon('coffre'));
    tete.appendChild(ic);
    var titres = el('div', 'e8-var-titres');
    titres.appendChild(el('h3', 'card-title', nom));
    titres.appendChild(el('span', 'badge r-' + rarete, rarityLabel(rarete)));
    tete.appendChild(titres);
    card.appendChild(tete);

    card.appendChild(el('p', 'card-desc', chestDesc(chest)));

    var ul = el('ul', 'e8-prev');
    ul.setAttribute('aria-label', t('tideworn.lootbox.table.item'));
    var lots = Array.isArray(chest.lots) ? chest.lots : [];
    for (var i = 0; i < lots.length; i++) {
      var lot = lots[i];
      var lr = raretesValides(lot.rarete);
      var li = el('li', 'e8-prev-row');
      li.appendChild(el('span', 'e8-lot-dot r-' + lr));
      li.appendChild(el('span', 'e8-lot-nom', lotName(lot)));
      li.appendChild(el('span', 'e8-lot-rare r-' + lr, rarityLabel(lr)));
      li.appendChild(el('span', 'e8-lot-chance', pctText(lotPct(lot, stats.total))));
      ul.appendChild(li);
    }
    card.appendChild(ul);

    card.appendChild(buildChanceBar(stats, 'e8-chance-mini'));

    var pied = el('div', 'e8-var-pied');
    var prixPill = el('span', 'pill-wornium e8-var-prix');
    prixPill.title = 'Wornium';
    prixPill.appendChild(icon('wornium'));
    prixPill.appendChild(el('b', null, fmt(prix)));
    prixPill.appendChild(el('span', 'e8-pill-unite', t('ui.common.wornium')));
    pied.appendChild(prixPill);

    if (bloque) {
      var lock = el('span', 'badge is-locked e8-var-lock');
      lock.appendChild(icon('lock'));
      lock.appendChild(el('span', null, t('tideworn.lootbox.insufficient')));
      pied.appendChild(lock);
    } else {
      var link = el('a', 'btn btn-or btn-compact e8-ouvrir-lien');
      link.setAttribute('href', '../coffres/index.html?variant=' + encodeURIComponent(chest.id));
      link.setAttribute('data-open-variant', chest.id);
      link.setAttribute('aria-label', nom + '\u00A0: ' + t('tideworn.lootbox.open'));
      link.appendChild(icon('coffre'));
      link.appendChild(el('span', null, t('tideworn.lootbox.open')));
      pied.appendChild(link);
    }
    card.appendChild(pied);
    return card;
  }

  function renderVariantes() {
    var host = byId('e8-variantes');
    var vide = byId('e8-variantes-vide');
    var detail = byId('e8-detail');
    if (!host) return;
    clear(host);
    var list = model.coffres || [];
    if (!list.length) {
      host.hidden = true;
      if (detail) detail.hidden = true;
      if (vide) {
        clear(vide);
        var ic = el('span', 'etat-vide-icone');
        ic.appendChild(icon('coffre'));
        vide.appendChild(ic);
        vide.appendChild(el('p', 'etat-vide-titre', t('tideworn.lootbox.empty.title')));
        vide.appendChild(el('p', 'etat-vide-texte', t('tideworn.lootbox.empty.text')));
        vide.hidden = false;
      }
      return;
    }
    host.hidden = false;
    if (vide) vide.hidden = true;
    if (detail) detail.hidden = false;
    for (var i = 0; i < list.length; i++) host.appendChild(renderCard(list[i], i));
  }

  function updateCardStates() {
    var host = byId('e8-variantes');
    if (!host) return;
    var cards = host.querySelectorAll('.e8-variante');
    for (var i = 0; i < cards.length; i++) {
      var id = cards[i].getAttribute('data-variant');
      var actif = id === model.selected;
      cards[i].classList.toggle('is-active', actif);
      cards[i].setAttribute('aria-pressed', actif ? 'true' : 'false');
    }
  }

  function focusCard(id) {
    var host = byId('e8-variantes');
    if (!host) return;
    var cards = host.querySelectorAll('.e8-variante');
    for (var i = 0; i < cards.length; i++) {
      if (cards[i].getAttribute('data-variant') === id) {
        try { cards[i].focus(); } catch (e) { /* tolérant */ }
        return;
      }
    }
  }

  /* ---------- Panneau détail ---------- */

  function renderDetail() {
    var chest = chestByVariant(model.selected) || (model.coffres.length ? model.coffres[0] : null);
    if (!chest) return;
    model.selected = chest.id;
    var hue = chest.hue || '#FF9E6B';
    var detail = byId('e8-detail');
    if (detail) detail.style.setProperty('--variant-hue', hue);

    var rarete = raretesValides(chest.rarete);
    var solde = Number(model.player.wornium) || 0;
    var prix = Number(chest.prix) || 0;
    var bloque = solde < prix;
    var stats = statsFor(chest);

    var nomChest = chestName(chest);
    setText('e8-detail-titre', t('tideworn.lootbox.detail.title'));
    setText('e8-detail-meta', nomChest);
    setText('e8-detail-nom', nomChest);
    setText('e8-detail-desc', chestDesc(chest));

    var badge = byId('e8-detail-rarete');
    if (badge) {
      badge.className = 'badge r-' + rarete;
      badge.textContent = rarityLabel(rarete);
    }
    setText('e8-detail-prix', fmt(prix));
    setText('e8-detail-prix-unite', t('ui.common.wornium'));

    fillChanceBar(byId('e8-chance-bar'), stats);

    var legende = byId('e8-chance-legende');
    if (legende) {
      clear(legende);
      for (var i = 0; i < stats.list.length; i++) {
        var s = stats.list[i];
        var item = el('li', 'e8-legende-item r-' + s.rarete);
        item.appendChild(el('span', 'e8-lot-dot'));
        item.appendChild(el('span', 'e8-legende-nom', rarityLabel(s.rarete)));
        item.appendChild(el('b', null, pctText(s.pct)));
        legende.appendChild(item);
      }
    }

    var body = byId('e8-loot-body');
    if (body) {
      clear(body);
      var lots = Array.isArray(chest.lots) ? chest.lots : [];
      for (var j = 0; j < lots.length; j++) {
        var lot = lots[j];
        var lr = raretesValides(lot.rarete);
        var tr = el('tr');

        var tdItem = el('td');
        tdItem.setAttribute('data-label', t('tideworn.lootbox.table.item'));
        var wrap = el('div', 'e8-loot-item');
        wrap.appendChild(el('span', 'e8-lot-dot r-' + lr));
        wrap.appendChild(el('span', 'e8-loot-nom', lotName(lot)));
        var q = Number(lot.quantite) || 0;
        if (q > 1) {
          wrap.appendChild(el('span', 'e8-loot-qte', t('tideworn.lootbox.qty.multi').replace('%s', fmt(q))));
        }
        if (Number(lot.worniumGain) > 0) {
          var bonus = el('span', 'e8-loot-bonus');
          bonus.appendChild(icon('wornium'));
          bonus.appendChild(el('span', null, t('tideworn.lootbox.gain.wornium').replace('%s', fmt(lot.worniumGain))));
          wrap.appendChild(bonus);
        }
        tdItem.appendChild(wrap);
        tr.appendChild(tdItem);

        var tdRare = el('td');
        tdRare.setAttribute('data-label', t('tideworn.lootbox.table.rarity'));
        tdRare.appendChild(el('span', 'badge r-' + lr, rarityLabel(lr)));
        tr.appendChild(tdRare);

        var tdChance = el('td', 'cell-num');
        tdChance.setAttribute('data-label', t('tideworn.lootbox.table.chance'));
        tdChance.appendChild(el('span', null, pctText(lotPct(lot, stats.total))));
        tr.appendChild(tdChance);

        var tdDesc = el('td');
        tdDesc.setAttribute('data-label', t('tideworn.lootbox.table.effect'));
        tdDesc.appendChild(el('span', 'e8-loot-desc', lotDesc(lot)));
        tr.appendChild(tdDesc);

        body.appendChild(tr);
      }
    }

    var soldeEl = byId('e8-detail-solde');
    if (soldeEl) {
      soldeEl.textContent = t('tideworn.book.character.balance') + '\u00A0: ' + fmt(solde) + '\u00A0' + t('ui.common.wornium');
    }
    setText('e8-detail-note', noteTirage());

    var lock = byId('e8-detail-lock');
    setText('e8-detail-lock-txt', t('tideworn.lootbox.insufficient'));
    if (lock) lock.hidden = !bloque;

    var ouvrir = byId('e8-ouvrir');
    if (ouvrir) {
      if (bloque) {
        ouvrir.hidden = true;
        ouvrir.setAttribute('aria-disabled', 'true');
      } else {
        ouvrir.hidden = false;
        ouvrir.removeAttribute('aria-disabled');
        ouvrir.setAttribute('href', '../coffres/index.html?variant=' + encodeURIComponent(chest.id));
        ouvrir.setAttribute('aria-label', nomChest + '\u00A0: ' + t('tideworn.lootbox.open'));
        ouvrir.classList.remove('is-disabled', 'is-locked');
        setText('e8-ouvrir-txt', t('tideworn.lootbox.open'));
      }
    }
  }

  /* ---------- Journal des ouvertures ---------- */

  function journalFromHistorique(hist) {
    var out = [];
    if (!Array.isArray(hist)) return out;
    for (var i = 0; i < hist.length; i++) {
      var h = hist[i];
      if (!h || h.devise !== 'wornium') continue;
      out.push({
        date: h.date || '',
        libelle: h.libelle || '',
        montant: Number(h.montant) || 0,
        lot: null,
        bonus: 0
      });
    }
    return out;
  }

  /* Complète le journal démo à 3 lignes avec les noms et prix réels des coffres. */
  function journalDemo(hist) {
    var list = journalFromHistorique(hist);
    var defs = [
      { id: 'abysses', date: '2026-12-25' },
      { id: 'ecume', date: '2026-12-24' }
    ];
    for (var i = 0; i < defs.length && list.length < 3; i++) {
      var ch = chestByVariant(defs[i].id);
      if (!ch) continue;
      var nom = chestName(ch);
      var montant = -(Number(ch.prix) || 0);
      var dup = false;
      for (var j = 0; j < list.length; j++) {
        if (list[j].libelle === nom && list[j].montant === montant) { dup = true; break; }
      }
      if (dup) continue;
      list.push({ date: defs[i].date, libelle: nom, montant: montant, lot: null, bonus: 0 });
    }
    return list.slice(0, 3);
  }

  function renderJournal() {
    var list = byId('e8-journal-liste');
    var vide = byId('e8-journal-vide');
    var meta = byId('e8-journal-meta');
    if (!list) return;
    clear(list);
    var items = (model.journal || []).slice(0, 3);
    if (meta) {
      var motif = items.length <= 1 ? t('tideworn.lootbox.journal.count.one') : t('tideworn.lootbox.journal.count');
      meta.textContent = motif.replace('%s', fmt(items.length));
    }
    if (!items.length) {
      list.hidden = true;
      if (vide) {
        clear(vide);
        var ic = el('span', 'etat-vide-icone');
        ic.appendChild(icon('coffre'));
        vide.appendChild(ic);
        vide.appendChild(el('p', 'etat-vide-titre', t('tideworn.lootbox.journal.empty')));
        vide.appendChild(el('p', 'etat-vide-texte', t('tideworn.lootbox.journal.empty.hint')));
        vide.hidden = false;
      }
      return;
    }
    list.hidden = false;
    if (vide) vide.hidden = true;
    for (var i = 0; i < items.length; i++) {
      var h = items[i];
      var row = el('div', 'list-row e8-journal-row');
      var icBox = el('span', 'row-icon');
      icBox.appendChild(icon('coffre'));
      row.appendChild(icBox);
      var main = el('span', 'row-main');
      main.appendChild(el('span', 'row-titre', h.libelle || ''));
      var descTxt = h.date || '';
      if (h.lot) {
        descTxt += ' · Butin\u00A0: ' + h.lot;
        if (Number(h.bonus) > 0) descTxt += ' (+' + fmt(h.bonus) + '\u00A0' + t('ui.common.wornium') + ')';
      }
      main.appendChild(el('span', 'row-desc e8-journal-date', descTxt));
      row.appendChild(main);
      var montant = Number(h.montant) || 0;
      var metaEl = el('span', 'e8-journal-montant' + (montant < 0 ? ' est-debit' : ''));
      metaEl.appendChild(icon('wornium'));
      metaEl.appendChild(el('span', null, (montant < 0 ? '− ' : '+ ') + fmt(Math.abs(montant))));
      metaEl.appendChild(el('span', 'e8-journal-unite', t('ui.common.wornium')));
      row.appendChild(metaEl);
      list.appendChild(row);
    }
  }

  /* ---------- Textes fixes ---------- */

  function renderStaticTexts() {
    setText('e8-sur-titre', t('tideworn.lootbox.eyebrow'));
    setText('e8-titre', t('tideworn.lootbox.title'));
    setText('e8-sous-titre', t('tideworn.lootbox.subtitle'));
    setText('e8-variantes-titre', t('tideworn.lootbox.variants.title'));
    setText('e8-variantes-aide', t('tideworn.lootbox.variants.hint'));
    setText('e8-detail-titre', t('tideworn.lootbox.detail.title'));
    setText('e8-detail-note', noteTirage());
    setText('e8-loot-caption', t('tideworn.lootbox.table.caption'));
    setText('e8-th-item', t('tideworn.lootbox.table.item'));
    setText('e8-th-rarete', t('tideworn.lootbox.table.rarity'));
    setText('e8-th-chance', t('tideworn.lootbox.table.chance'));
    setText('e8-th-desc', t('tideworn.lootbox.table.effect'));
    setText('e8-journal-titre', t('tideworn.lootbox.journal.title'));
    setText('e8-solde-unite', t('ui.common.wornium'));
    setText('e8-detail-prix-unite', t('ui.common.wornium'));
    setText('indispo-titre', t('ui.etat.indisponible'));
    setText('e8-indispo-retour', t('ui.etat.retour_menu'));
  }

  /* ---------- Rendu global ---------- */

  function renderAll() {
    renderStaticTexts();
    if (STATE === 'indisponible') {
      var corps = byId('e8-corps');
      var indispo = byId('etat-indisponible');
      if (corps) corps.hidden = true;
      if (indispo) indispo.hidden = false;
      renderChip(model.player);
      return;
    }
    var corps2 = byId('e8-corps');
    var indispo2 = byId('etat-indisponible');
    if (corps2) corps2.hidden = false;
    if (indispo2) indispo2.hidden = true;
    renderChip(model.player);
    renderSoldes();
    renderVariantes();
    renderDetail();
    renderJournal();
  }

  /* ---------- Sélection et ouverture ---------- */

  function selectVariant(id) {
    if (!chestByVariant(id)) return;
    var active = doc.activeElement;
    var focusWasOnCard = !!(active && active.closest && active.closest('.e8-variante'));
    model.selected = id;
    updateCardStates();
    renderDetail();
    tw.emitAction('chest.select', { variantId: id });
    if (focusWasOnCard) focusCard(id);
  }

  function openVariant(id, evt) {
    var chest = chestByVariant(id);
    if (!chest) return;
    var solde = Number(model.player.wornium) || 0;
    var prix = Number(chest.prix) || 0;
    if (solde < prix) {
      if (evt) { evt.preventDefault(); evt.stopPropagation(); }
      showToast('erreur', t('ui.erreur.wornium_insuffisant'));
      return;
    }
    if (model.selected !== id) {
      model.selected = id;
      updateCardStates();
      renderDetail();
    }
    tw.emitAction('chest.select', { variantId: id });
    var href = '../coffres/index.html?variant=' + encodeURIComponent(id);

    /* En démo, le lien relatif navigue directement vers la roulette locale. */
    if (!tw.hasHost()) {
      if (!evt) {
        try { win.location.assign(href); } catch (e) { win.location.href = href; }
      }
      return;
    }

    /* Avec hôte : émission de chest.open, tirage côté serveur, navigation sur ack valide. */
    if (evt) { evt.preventDefault(); evt.stopPropagation(); }
    if (model.hostOpening) return;
    model.hostOpening = true;
    var release = function () { model.hostOpening = false; };
    if (typeof tw.request === 'function') {
      tw.request('chest.open', { variantId: id }, { timeoutMs: tw.PENDING_TIMEOUT || 10000 }).then(function (ack) {
        release();
        if (ack && ack.ok) {
          try { win.location.assign(href); } catch (e) { win.location.href = href; }
        }
      }, function () { release(); });
    } else {
      tw.emitAction('chest.open', { variantId: id });
      release();
      try { win.location.assign(href); } catch (e) { win.location.href = href; }
    }
  }

  /* ---------- Réponses du bridge / hôte ---------- */

  function handleState(st) {
    if (!st || typeof st !== 'object') return;
    var soldeAvant = Number(model.player.wornium) || 0;
    var sigAvant = JSON.stringify(model.coffres || []);
    var coffresChange = false;

    if (st.player) {
      model.player = clone(st.player);
      if (STATE === 'insuffisant') model.player.wornium = SOLDE_INSUFFISANT;
    }
    if (st.player && typeof st.player.wornium !== 'number' && typeof st.wornium === 'number') {
      model.player.wornium = st.wornium;
    }
    if (typeof st.wornium === 'number' && !st.player) {
      model.player.wornium = st.wornium;
    }
    var coffresSrc = Array.isArray(st.coffres) ? st.coffres : (Array.isArray(st.variants) ? st.variants : null);
    if (coffresSrc) {
      var sig = JSON.stringify(coffresSrc);
      if (sig !== sigAvant) {
        model.coffres = clone(coffresSrc);
        coffresChange = true;
      }
    }
    if (Array.isArray(st.historique)) {
      model.journal = journalFromHistorique(st.historique).slice(0, 3);
    }
    if (st.variante && chestByVariant(String(st.variante))) {
      model.selected = String(st.variante);
    }
    if (typeof st.coffresOuverts === 'number') {
      model.coffresOuverts = st.coffresOuverts;
    }

    var soldeChange = (Number(model.player.wornium) || 0) !== soldeAvant;
    if (soldeChange || coffresChange) {
      renderAll();
      return;
    }
    renderChip(model.player);
    renderSoldes();
    updateCardStates();
    renderDetail();
    renderJournal();
  }

  function handleAck(ack) {
    if (!ack || ack.action !== 'chest.open' || !ack.ok) return;
    var variantId = ack.variantId || (ack.result && ack.result.variantId) || model.selected;
    var chest = chestByVariant(variantId);
    if (!chest) return;
    var lot = (ack.result && ack.result.lot) || ack.lot || null;
    model.journal.unshift({
      date: model.dateDefaut || DATE_DEMO,
      libelle: chestName(chest),
      montant: -(Number(chest.prix) || 0),
      lot: lot ? lotName(lot) : null,
      bonus: lot && Number(lot.worniumGain) ? Number(lot.worniumGain) : 0
    });
    if (model.journal.length > 12) model.journal.length = 12;
    model.coffresOuverts = Number(model.coffresOuverts || 0) + 1;
    renderJournal();
  }

  /* ---------- Interactions ---------- */

  function bind() {
    var host = byId('e8-variantes');
    if (host) {
      host.addEventListener('click', function (evt) {
        var target = evt.target;
        if (!target || !target.closest) return;
        var link = target.closest('a.e8-ouvrir-lien');
        if (link) {
          var lid = link.getAttribute('data-open-variant') || '';
          if (lid) openVariant(lid, evt);
          return;
        }
        var card = target.closest('.e8-variante');
        if (!card) return;
        var id = card.getAttribute('data-variant');
        if (id) selectVariant(id);
      });

      host.addEventListener('keydown', function (evt) {
        var target = evt.target;
        if (!target || !target.closest) return;
        if (target.closest('a.e8-ouvrir-lien')) return;
        var card = target.closest('.e8-variante');
        if (!card) return;
        var cards = host.querySelectorAll('.e8-variante');
        var idx = -1;
        for (var i = 0; i < cards.length; i++) {
          if (cards[i] === card) { idx = i; break; }
        }
        if (idx === -1) return;
        var id = card.getAttribute('data-variant') || '';

        if (evt.key === 'Enter' || evt.key === ' ' || evt.key === 'Spacebar') {
          evt.preventDefault();
          if (id) selectVariant(id);
          return;
        }
        if (evt.key === 'ArrowRight' || evt.key === 'ArrowDown' || evt.key === 'ArrowLeft' || evt.key === 'ArrowUp' || evt.key === 'Home' || evt.key === 'End') {
          evt.preventDefault();
          var next = idx;
          if (evt.key === 'ArrowRight' || evt.key === 'ArrowDown') next = (idx + 1) % cards.length;
          else if (evt.key === 'ArrowLeft' || evt.key === 'ArrowUp') next = (idx - 1 + cards.length) % cards.length;
          else if (evt.key === 'Home') next = 0;
          else if (evt.key === 'End') next = cards.length - 1;
          if (cards[next] && cards[next].focus) cards[next].focus();
        }
      });
    }

    var ouvrir = byId('e8-ouvrir');
    if (ouvrir) {
      ouvrir.addEventListener('click', function (evt) {
        if (model.selected) openVariant(model.selected, evt);
      });
    }

    var aideLien = byId('e8-aide-wornium');
    if (aideLien) {
      aideLien.addEventListener('click', function (evt) {
        evt.preventDefault();
        var anchor = aideLien.parentNode;
        if (!anchor) return;
        var ouvert = anchor.classList.toggle('is-hover');
        aideLien.setAttribute('aria-expanded', ouvert ? 'true' : 'false');
      });
    }

    doc.addEventListener('click', function (evt) {
      var anchor = doc.querySelector('.e8-aide.is-hover');
      if (!anchor) return;
      if (evt.target && anchor.contains && anchor.contains(evt.target)) return;
      anchor.classList.remove('is-hover');
      if (aideLien) aideLien.setAttribute('aria-expanded', 'false');
    });

    doc.addEventListener('keydown', function (evt) {
      if (evt.key !== 'Escape') return;
      var anchor = doc.querySelector('.e8-aide.is-hover');
      if (!anchor) return;
      anchor.classList.remove('is-hover');
      if (aideLien) {
        aideLien.setAttribute('aria-expanded', 'false');
        if (doc.activeElement === aideLien) aideLien.blur();
      }
    });
  }

  /* ---------- Démarrage ---------- */

  function init() {
    tw.applyCaptureParams();

    var d = tw.data ? tw.data() : DATA;
    if (!d) d = DATA;
    model.player = clone((d && d.player) || DATA.player || {});
    model.coffres = clone(Array.isArray(d && d.coffres) ? d.coffres : (DATA.coffres || []));
    var histSrc = (d && d.economie && d.economie.historique) || (DATA.economie && DATA.economie.historique) || [];
    model.journal = journalDemo(histSrc);
    if (model.journal.length && model.journal[0].date) model.dateDefaut = model.journal[0].date;
    model.coffresOuverts = Number(d && d.coffresOuverts) || 0;

    if (STATE === 'insuffisant') {
      model.player.wornium = SOLDE_INSUFFISANT;
    }

    var initial = null;
    if (VARIANT_PARAM && chestByVariant(VARIANT_PARAM)) initial = VARIANT_PARAM;
    else if (STATE === 'variante' && chestByVariant('noire')) initial = 'noire';
    else if (model.coffres.length) initial = model.coffres[0].id;

    if (STATE === 'insuffisant' && !VARIANT_PARAM) {
      var firstOk = null;
      for (var i = 0; i < model.coffres.length; i++) {
        if ((Number(model.coffres[i].prix) || 0) <= Number(model.player.wornium)) {
          firstOk = model.coffres[i].id;
          break;
        }
      }
      if (firstOk) initial = firstOk;
    }
    model.selected = initial || 'ecume';

    tw.registerPage('e8-coffres', {
      routes: ROUTES,
      onState: handleState,
      onAck: handleAck
    });

    bind();
    renderAll();
    tw.applyHoverParam();
  }

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', init);
  else init();
})();
