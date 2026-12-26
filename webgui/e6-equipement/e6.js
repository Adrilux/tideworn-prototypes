/*! E6 — Équipement · page e6-equipement · accent #8FB3FF
 * Lit window.TIDEWORN_DEMO_DATA et passe par window.tideworn (bridge v1.1).
 * Tout est construit via createElement/textContent (aucune injection HTML).
 * Démo : échange local emplacement/sac après émission de inventory.select.
 * Hôte : émet inventory.select et applique l’état reçu via receive/onState.
 */
(function () {
  'use strict';

  var doc = document;
  var tw = window.tideworn;
  var DATA = window.TIDEWORN_DEMO_DATA || { player: {}, items: [], i18n: {} };
  var STATE = tw.getParam('state') || 'nominal';
  var SVG_NS = ['http', ':', '//', 'www.w3.org/2000/svg'].join('');
  var ROUTES = {
    'e1-menu': '../e1-menu/', 'e2-personnage': '../e2-personnage/',
    'e3-competences': '../e3-competences/', 'e4-argent': '../e4-argent/',
    'e5-quetes': '../e5-quetes/', 'e6-equipement': '../e6-equipement/',
    'e7-reglages': '../e7-reglages/', 'e8-coffres': '../e8-coffres/',
    'inventaire': '../inventaire/', 'marchand': '../marchand/',
    'quete-pnj': '../quete-pnj/', 'dialogue-pnj': '../dialogue-pnj/',
    'coffres': '../coffres/'
  };
  var SLOT_ORDER = ['casque', 'plastron', 'jambieres', 'bottes', 'arme', 'arme_specialite', 'acces'];
  var SLOT_ICON = {
    casque: 'e6-casque', plastron: 'e6-plastron', jambieres: 'e6-jambieres',
    bottes: 'e6-bottes', arme: 'e6-arme', arme_specialite: 'e6-arme-specialite',
    acces: 'e6-acces'
  };
  var SLOT_LABEL = {
    casque: 'Casque', plastron: 'Plastron', jambieres: 'Jambières', bottes: 'Bottes',
    arme: 'Arme', arme_specialite: 'Arme de spécialité', acces: 'Accessoire'
  };
  var RARITY_FR = { common: 'Commun', uncommon: 'Peu commun', rare: 'Rare', epic: 'Épique', legendary: 'Légendaire' };
  /* Sac de démonstration : objets réels de TIDEWORN_DEMO_DATA.items (hors objets portés). */
  var SAC_IDS = [
    'epee_ecume', 'baton_du_veilleur', 'arc_des_brumes', 'harpon_des_epaves',
    'masse_des_abysses', 'trident_du_roi_noye', 'baton_maree_noire', 'lame_port_englouti',
    'casque_abysses', 'plastron_abysses', 'jambieres_abysses', 'bottes_abysses',
    'casque_roi_noye', 'plastron_roi_noye', 'jambieres_roi_noye', 'bottes_roi_noye',
    'focalisateur_du_phare', 'orbe_des_marees', 'relique_du_roi_noye',
    'torche', 'pain', 'lampe_huile', 'corde_chanvre', 'crochet_quai'
  ];
  var INITIAL_SELECTED = 'epee_ecume';
  var COMPARE_SELECTED = 'plastron_abysses';
  var LOCKED_SELECTED = 'lame_port_englouti';
  var LOCKED_SLOT = 'acces';
  var LEVEL_REQUIS = 30;

  var model = {
    player: null,
    catalog: {},
    coffres: [],
    slots: [],
    sac: [],
    slotLocks: {},
    selection: null,
    hoverId: null,
    hoverPin: null
  };
  var toastTimer = null;

  function byId(id) { return doc.getElementById(id); }
  function t(key) { return tw.i18n(key); }
  function fmt(n) { return tw.formatNumber(n); }
  function clone(v) { return JSON.parse(JSON.stringify(v)); }
  function el(tag, cls, text) {
    var n = doc.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = String(text);
    return n;
  }
  function clear(node) { while (node && node.firstChild) node.removeChild(node.firstChild); }
  function icon(name) {
    return window.tidewornIcons ? window.tidewornIcons.icon(name) : el('span', 'icon');
  }
  function svgUse(id) {
    var svg = doc.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('class', 'icon');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    var use = doc.createElementNS(SVG_NS, 'use');
    use.setAttribute('href', '#' + id);
    svg.appendChild(use);
    return svg;
  }
  function rarityLabel(r) {
    if (!r) return '';
    var v = t('tideworn.loot.rarity.' + r);
    if (!v || v.indexOf('tideworn.') === 0) v = RARITY_FR[r] || r;
    return v;
  }
  function hasNum(v) {
    return v !== null && v !== undefined && v !== '' && isFinite(Number(v));
  }
  function shortDec(v) {
    var n = Math.round((Number(v) || 0) * 100) / 100;
    return String(n).replace('.', ',');
  }
  function statValTxt(key, v) {
    if (key === 'recul') return shortDec(v);
    var n = Number(v);
    if (!isFinite(n)) return String(v);
    if (Math.round(n) === n) return fmt(n);
    return shortDec(n);
  }
  function slotIconId(slot) { return SLOT_ICON[slot] || 'e6-arme'; }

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

  /* ---------- Catalogue et objets ---------- */
  function quantiteFor(item) {
    if (!item) return 1;
    if (item.quantite != null && isFinite(Number(item.quantite))) return Math.max(1, Number(item.quantite));
    var st = item.stats || {};
    if (Array.isArray(st.provenance)) {
      var max = 1;
      for (var i = 0; i < st.provenance.length; i++) {
        var q = Number(st.provenance[i] && st.provenance[i].quantite);
        if (isFinite(q) && q > max) max = q;
      }
      return max;
    }
    return 1;
  }

  function targetSlot(item) {
    if (!item) return null;
    if (item.type === 'arme') return item.id === 'couteau_de_quai' ? 'arme_specialite' : 'arme';
    if (item.type === 'armure') return (item.stats && item.stats.slot) || null;
    if (item.type === 'relique') return 'acces';
    return null;
  }
  function isEquippable(item) {
    if (!item) return false;
    if (item.type === 'butin' || item.type === 'outil' || item.type === 'objet') return false;
    return !!targetSlot(item);
  }
  function isLocked(item) {
    return !!item && (item.rarete === 'legendary' || Number(item.niveauRequis || 0) > 0);
  }
  function lockedReason(item) {
    if (!item) return '';
    if (item.rarete === 'legendary') return t('ui.erreur.niveau_requis');
    return t('ui.erreur.niveau_requis');
  }

  function sacItem(id) {
    if (id == null) return null;
    for (var i = 0; i < model.sac.length; i++) if (model.sac[i].id === id) return model.sac[i];
    return null;
  }
  function getSlot(name) {
    for (var i = 0; i < model.slots.length; i++) if (model.slots[i].slot === name) return model.slots[i];
    return null;
  }
  function slotLibelle(name) {
    var s = getSlot(name);
    if (s && s.libelle) return s.libelle;
    return SLOT_LABEL[name] || name || '';
  }
  function coffreNom(id) {
    for (var i = 0; i < model.coffres.length; i++) if (model.coffres[i].id === id) return model.coffres[i].nom || id;
    return id || '';
  }

  function equippedItem(s) {
    if (!s || !s.itemId) return null;
    var base = model.catalog[s.itemId] || null;
    if (base) {
      var copy = clone(base);
      copy.id = base.id || s.itemId;
      copy.nom = s.nom || base.nom;
      copy.rarete = s.rarete || base.rarete || 'common';
      copy.type = s.type || base.type;
      copy.stats = (s.stats && typeof s.stats === 'object') ? clone(s.stats) : clone(base.stats || {});
      copy.attaque = (s.attaque && typeof s.attaque === 'object') ? clone(s.attaque) : (base.attaque || null);
      copy.lore = base.lore || [];
      copy.niveau = s.niveau != null ? s.niveau : null;
      copy.quantite = 1;
      return copy;
    }
    return {
      id: s.itemId,
      nom: s.nom || s.itemId,
      rarete: s.rarete || 'common',
      type: s.type || 'arme',
      stats: (s.stats && typeof s.stats === 'object') ? clone(s.stats) : {},
      attaque: s.attaque || null,
      lore: s.lore || [],
      niveau: s.niveau != null ? s.niveau : null,
      quantite: 1,
      source: s.source || 'reel'
    };
  }

  function slotStatsShort(item) {
    var st = (item && item.stats) || {};
    if (st.armure != null) return 'Armure ' + fmt(st.armure) + ' · Dur. ' + fmt(st.durabilite);
    if (st.mana != null) return 'Mana ' + fmt(st.mana) + ' · Rech. ' + fmt(st.recharge) + ' s';
    if (st.usage) return String(st.usage);
    return '';
  }

  function tileSubText(item, locked, equippable) {
    if (locked) return lockedReason(item);
    if (!equippable) return 'Non équipable';
    var st = (item && item.stats) || {};
    if (st.armure != null) return 'Armure ' + fmt(st.armure) + ' · Dur. ' + fmt(st.durabilite);
    if (st.mana != null) return 'Mana ' + fmt(st.mana) + ' · ' + fmt(st.recharge) + ' s';
    return '';
  }

  function iconForItem(item) {
    if (!item) return icon('equip');
    if (item.type === 'butin') return icon('chest');
    if (item.type === 'outil') return icon('spark');
    var slot = targetSlot(item);
    if (slot) return svgUse(slotIconId(slot));
    return icon('equip');
  }

  /* ---------- Construction du modèle initial ---------- */
  function buildInitialSlots(player) {
    var resume = (player && Array.isArray(player.equipementResume)) ? player.equipementResume : [];
    var bySlot = {};
    for (var i = 0; i < resume.length; i++) if (resume[i] && resume[i].slot) bySlot[resume[i].slot] = resume[i];
    var out = [];
    for (var j = 0; j < SLOT_ORDER.length; j++) {
      var name = SLOT_ORDER[j];
      var r = bySlot[name] || null;
      if (r && r.itemId) {
        out.push({
          slot: name,
          libelle: r.libelle || SLOT_LABEL[name],
          itemId: r.itemId,
          nom: r.nom || null,
          rarete: r.rarete || null,
          niveau: r.niveau != null ? r.niveau : null,
          stats: r.stats || null,
          type: r.type || null,
          source: r.source || 'demo'
        });
      } else {
        out.push({
          slot: name,
          libelle: (r && r.libelle) || SLOT_LABEL[name],
          itemId: null, nom: null, rarete: null, niveau: null,
          source: 'demo'
        });
      }
    }
    return out;
  }

  function buildSac(ids) {
    var out = [];
    for (var i = 0; i < ids.length; i++) {
      var it = model.catalog[ids[i]];
      if (!it) continue;
      var entry = clone(it);
      entry.quantite = quantiteFor(entry);
      out.push(entry);
    }
    return out;
  }

  function syncResume() {
    if (!model.player) return;
    var out = [];
    for (var i = 0; i < model.slots.length; i++) {
      var s = model.slots[i];
      out.push({
        slot: s.slot, libelle: s.libelle,
        itemId: s.itemId || null, nom: s.nom || null,
        rarete: s.rarete || null, niveau: s.niveau != null ? s.niveau : null
      });
    }
    model.player.equipementResume = out;
  }

  function defaultSelection() {
    if (!model.sac.length) return null;
    var pref = sacItem(INITIAL_SELECTED);
    if (pref) return { source: 'sac', id: pref.id, slot: targetSlot(pref) };
    for (var i = 0; i < model.sac.length; i++) {
      if (isEquippable(model.sac[i])) return { source: 'sac', id: model.sac[i].id, slot: targetSlot(model.sac[i]) };
    }
    var first = model.sac[0];
    return { source: 'sac', id: first.id, slot: targetSlot(first) };
  }

  /* ---------- Rendu : emplacements ---------- */
  function renderSlots() {
    var wrap = byId('e6-slots');
    if (!wrap) return;
    clear(wrap);
    var equippedCount = 0;
    for (var i = 0; i < model.slots.length; i++) {
      var s = model.slots[i];
      var locked = !!model.slotLocks[s.slot];
      var has = !!s.itemId;
      if (has) equippedCount++;
      var item = has ? equippedItem(s) : null;
      var rarete = item ? (item.rarete || 'common') : 'common';
      var isSel = !!(model.selection && model.selection.source === 'slot' && model.selection.slot === s.slot);

      var btn = el('button', 'equip-slot e6-slot r-' + rarete);
      btn.type = 'button';
      btn.setAttribute('data-slot', s.slot);
      btn.setAttribute('data-action', 'slot.select');
      btn.setAttribute('aria-pressed', isSel ? 'true' : 'false');
      if (isSel) { btn.classList.add('est-selectionnee'); btn.classList.add('is-active'); }
      if (locked) btn.classList.add('is-locked');
      else if (!has) btn.classList.add('est-vide');

      var ic = el('span', 'e6-slot-icone');
      ic.appendChild(svgUse(slotIconId(s.slot)));
      btn.appendChild(ic);

      var main = el('span', 'e6-slot-main');
      main.appendChild(el('span', 'e6-slot-libelle', s.libelle || SLOT_LABEL[s.slot] || s.slot));

      if (locked && !has) {
        main.appendChild(el('span', 'e6-slot-nom e6-slot-nom-vide', 'Accès verrouillé'));
        var lmeta = el('span', 'e6-slot-meta');
        var lbadge = el('span', 'badge is-locked');
        lbadge.appendChild(icon('lock'));
        lbadge.appendChild(el('span', null, lockedReason(null)));
        lmeta.appendChild(lbadge);
        main.appendChild(lmeta);
      } else if (!has) {
        main.appendChild(el('span', 'e6-slot-nom e6-slot-nom-vide', 'Aucun objet équipé'));
      } else {
        main.appendChild(el('span', 'e6-slot-nom', item.nom || s.itemId));
        var meta = el('span', 'e6-slot-meta');
        meta.appendChild(el('span', 'badge r-' + rarete, rarityLabel(rarete)));
        if (s.niveau != null) meta.appendChild(el('span', 'e6-slot-niv', t('ui.e2.niveau') + ' ' + fmt(s.niveau)));
        main.appendChild(meta);
        var stTxt = slotStatsShort(item);
        if (stTxt) main.appendChild(el('span', 'e6-slot-stats', stTxt));
      }
      btn.appendChild(main);

      if (locked) {
        var lock = el('span', 'e6-slot-lock');
        lock.appendChild(icon('lock'));
        btn.appendChild(lock);
      }
      wrap.appendChild(btn);
    }
    var metaEl = byId('e6-emplacements-meta');
    if (metaEl) metaEl.textContent = equippedCount + ' / ' + SLOT_ORDER.length + ' équipés';
  }

  /* ---------- Rendu : sac ---------- */
  function renderSac() {
    var grid = byId('e6-sac-grid');
    var scrollWrap = byId('e6-sac-scroll');
    var vide = byId('e6-sac-vide');
    var meta = byId('e6-sac-meta');
    if (!grid) return;
    clear(grid);
    var total = model.sac.length;
    if (meta) meta.textContent = fmt(total) + ' objet' + (total > 1 ? 's' : '');
    if (!total) {
      grid.hidden = true;
      if (scrollWrap) scrollWrap.hidden = true;
      if (vide) vide.hidden = false;
      return;
    }
    grid.hidden = false;
    if (scrollWrap) scrollWrap.hidden = false;
    if (vide) vide.hidden = true;

    for (var i = 0; i < model.sac.length; i++) {
      var item = model.sac[i];
      var rarete = item.rarete || 'common';
      var locked = isLocked(item);
      var equippable = isEquippable(item);
      var target = targetSlot(item);
      var selected = !!(model.selection && model.selection.source === 'sac' && model.selection.id === item.id);
      var hovered = model.hoverId === item.id;

      var btn = el('button', 'e6-item r-' + rarete);
      btn.type = 'button';
      btn.id = 'e6-item-' + item.id;
      btn.setAttribute('data-item', item.id);
      btn.setAttribute('data-slot-cible', target || '');
      btn.setAttribute('aria-pressed', selected ? 'true' : 'false');
      btn.setAttribute('aria-describedby', 'e6-compare');
      if (selected) { btn.classList.add('est-selectionnee'); btn.classList.add('is-active'); }
      if (hovered) btn.classList.add('is-hover');
      if (locked) btn.classList.add('is-locked');
      if (!equippable) btn.classList.add('est-non-equipable');

      var top = el('span', 'e6-item-top');
      var ic = el('span', 'e6-item-icone');
      ic.appendChild(iconForItem(item));
      top.appendChild(ic);
      top.appendChild(el('span', 'e6-item-qte', '×' + fmt(quantiteFor(item))));
      btn.appendChild(top);

      btn.appendChild(el('span', 'e6-item-nom', item.nom || item.id));
      btn.appendChild(el('span', 'badge r-' + rarete + ' e6-item-badge', rarityLabel(rarete)));

      var sub = el('span', 'e6-item-sub' + (locked ? ' e6-item-lock' : ''));
      if (locked) sub.appendChild(icon('lock'));
      sub.appendChild(el('span', null, tileSubText(item, locked, equippable)));
      btn.appendChild(sub);

      grid.appendChild(btn);
    }
  }

  /* ---------- Comparaison ---------- */
  function pushCompareRow(info, key, label, cur, nxt, higherBetter, unit) {
    if (!hasNum(nxt)) return;
    var n = Number(nxt);
    var row = {
      key: key, label: label,
      curTxt: hasNum(cur) ? statValTxt(key, cur) + unit : '—',
      newTxt: statValTxt(key, nxt) + unit,
      deltaTxt: '', cls: 'est-neutre', arrow: ''
    };
    if (!hasNum(cur)) {
      row.deltaTxt = 'Nouveau';
      row.cls = 'est-neutre';
    } else {
      var diff = n - Number(cur);
      var rounded = Math.round(diff * 100) / 100;
      if (rounded === 0) {
        row.deltaTxt = '=';
        row.cls = 'est-neutre';
      } else {
        var positive = rounded > 0;
        var better = higherBetter ? positive : !positive;
        row.cls = better ? 'est-positif' : 'est-negatif';
        row.arrow = positive ? '▲' : '▼';
        row.deltaTxt = (positive ? '+' : '−') + statValTxt(key, Math.abs(rounded)) + unit;
      }
    }
    info.rows.push(row);
  }

  function compareData(item, cur, slot) {
    var info = { equippable: isEquippable(item), rows: [], effetCur: null, effetNew: null, slot: slot || targetSlot(item) };
    if (!info.equippable) return info;
    var stN = (item && item.stats) || {};
    var stC = (cur && cur.stats) || null;
    if (stN.armure != null) {
      pushCompareRow(info, 'armure', 'Armure', stC ? stC.armure : null, stN.armure, true, '');
      pushCompareRow(info, 'robustesse', 'Robustesse', stC ? stC.robustesse : null, stN.robustesse, true, '');
      pushCompareRow(info, 'recul', 'Recul', stC ? stC.recul : null, stN.recul, true, '');
      pushCompareRow(info, 'pv', 'PV', stC ? stC.pv : null, stN.pv, true, ' PV');
      pushCompareRow(info, 'durabilite', 'Durabilité', stC ? stC.durabilite : null, stN.durabilite, true, '');
    } else if (stN.mana != null || stN.recharge != null) {
      pushCompareRow(info, 'mana', 'Mana', stC ? stC.mana : null, stN.mana, false, '');
      pushCompareRow(info, 'recharge', 'Recharge', stC ? stC.recharge : null, stN.recharge, false, ' s');
      info.effetCur = (cur && stC) ? (stC.primitive || null) : null;
      info.effetNew = stN.primitive || null;
    }
    return info;
  }

  function buildCompareList(info) {
    var wrap = el('div', 'e6-compare-rows');
    if (info.effetNew) {
      var eff = el('div', 'e6-compare-effet');
      eff.appendChild(el('span', 'e6-compare-label', 'Effet'));
      var effTxt = el('span', 'e6-compare-effet-texte');
      if (info.effetCur && info.effetCur !== info.effetNew) {
        effTxt.appendChild(el('span', 'e6-ancien', info.effetCur));
        effTxt.appendChild(el('span', null, ' → '));
      }
      effTxt.appendChild(el('span', 'e6-nouveau', info.effetNew));
      eff.appendChild(effTxt);
      wrap.appendChild(eff);
    }
    for (var i = 0; i < info.rows.length; i++) {
      var row = info.rows[i];
      var line = el('div', 'e6-delta-ligne ' + row.cls);
      line.appendChild(el('span', 'e6-delta-label', row.label));
      var vals = el('span', 'e6-delta-valeurs');
      vals.appendChild(el('span', 'e6-delta-ancien', row.curTxt));
      vals.appendChild(el('span', 'e6-delta-fleche', '→'));
      vals.appendChild(el('span', 'e6-delta-nouveau', row.newTxt));
      line.appendChild(vals);
      var delta = el('span', 'e6-delta ' + row.cls);
      if (row.arrow) delta.appendChild(el('span', 'e6-delta-arrow', row.arrow));
      delta.appendChild(el('span', null, row.deltaTxt));
      delta.setAttribute('aria-label', row.label + ' : ' + row.deltaTxt);
      line.appendChild(delta);
      wrap.appendChild(line);
    }
    if (!wrap.childNodes.length) wrap.appendChild(el('p', 'row-desc', 'Aucune statistique à comparer.'));
    return wrap;
  }

  function buildDuel(cur, next) {
    var duel = el('div', 'e6-duel');
    var c1 = el('div', 'e6-duel-cote');
    c1.appendChild(el('span', 'e6-duel-kicker', 'Actuel'));
    if (cur) {
      c1.appendChild(el('span', 'e6-duel-nom', cur.nom || cur.id));
      c1.appendChild(el('span', 'badge r-' + (cur.rarete || 'common'), rarityLabel(cur.rarete || 'common')));
    } else {
      c1.appendChild(el('span', 'e6-duel-nom', 'Emplacement vide'));
      c1.appendChild(el('span', 'badge is-locked', 'Aucun objet équipé'));
    }
    duel.appendChild(c1);
    duel.appendChild(el('span', 'e6-duel-fleche', '→'));
    var c2 = el('div', 'e6-duel-cote est-nouveau');
    c2.appendChild(el('span', 'e6-duel-kicker', 'Nouveau'));
    c2.appendChild(el('span', 'e6-duel-nom', next.nom || next.id));
    c2.appendChild(el('span', 'badge r-' + (next.rarete || 'common'), rarityLabel(next.rarete || 'common')));
    duel.appendChild(c2);
    return duel;
  }

  /* ---------- Panneau de comparaison au survol ---------- */
  function renderHover() {
    var panel = byId('e6-compare');
    if (!panel) return;
    clear(panel);
    if (STATE === 'indisponible' || !model.hoverId) {
      panel.hidden = true;
      return;
    }
    var item = sacItem(model.hoverId);
    if (!item) {
      panel.hidden = true;
      return;
    }
    panel.hidden = false;

    var head = el('div', 'e6-compare-head');
    head.appendChild(el('span', 'e6-compare-titre', 'Comparaison au survol'));
    head.appendChild(el('span', 'badge r-' + (item.rarete || 'common'), rarityLabel(item.rarete || 'common')));
    panel.appendChild(head);

    var duel = el('div', 'e6-compare-duel');
    duel.appendChild(el('span', 'e6-duel-nom', item.nom || item.id));
    duel.appendChild(el('span', 'e6-duel-vs', 'vs'));
    if (isEquippable(item)) {
      var slot = targetSlot(item);
      var curSlot = getSlot(slot);
      var cur = curSlot && curSlot.itemId ? equippedItem(curSlot) : null;
      duel.appendChild(el('span', 'e6-duel-nom', cur ? (cur.nom || cur.id) : 'Emplacement vide'));
      if (cur) duel.appendChild(el('span', 'badge r-' + (cur.rarete || 'common'), rarityLabel(cur.rarete || 'common')));
      panel.appendChild(duel);
      panel.appendChild(buildCompareList(compareData(item, cur, slot)));
    } else {
      duel.appendChild(el('span', 'e6-duel-nom', 'Non équipable'));
      panel.appendChild(duel);
      panel.appendChild(el('p', 'row-desc', 'Objet non équipable : conservé dans le sac.'));
    }
  }

  /* ---------- Fiche objet ---------- */
  function buildEmptyState(iconName, titre, texte) {
    var box = el('div', 'etat-vide');
    var ico = el('span', 'etat-vide-icone');
    ico.appendChild(icon(iconName));
    box.appendChild(ico);
    box.appendChild(el('p', 'etat-vide-titre', titre));
    box.appendChild(el('p', 'etat-vide-texte', texte));
    return box;
  }

  function typeLabel(item, slot) {
    if (!item) return 'Objet';
    if (item.type === 'arme') return slot === 'arme_specialite' ? 'Arme de spécialité' : 'Arme';
    if (item.type === 'armure') return SLOT_LABEL[slot || (item.stats && item.stats.slot)] || 'Armure';
    if (item.type === 'relique') return 'Relique';
    if (item.type === 'butin') return 'Butin';
    if (item.type === 'outil') return 'Outil';
    return 'Objet';
  }

  function buildStatsBlock(item) {
    var st = (item && item.stats) || {};
    var rows = [];
    if (st.armure != null) {
      rows.push(['Armure', fmt(st.armure)]);
      rows.push(['Robustesse', fmt(st.robustesse)]);
      rows.push(['Recul', shortDec(st.recul)]);
      rows.push(['PV', fmt(st.pv)]);
      rows.push(['Durabilité', fmt(st.durabilite)]);
    } else if (st.mana != null) {
      rows.push(['Mana', fmt(st.mana)]);
      rows.push(['Recharge', fmt(st.recharge) + ' s']);
    } else if (item.type === 'butin') {
      var prov = Array.isArray(st.provenance) ? st.provenance : [];
      for (var i = 0; i < prov.length; i++) {
        var p = prov[i] || {};
        rows.push(['Coffre · ' + coffreNom(p.coffre), 'poids ' + fmt(p.poids) + ' · ×' + fmt(p.quantite)]);
      }
      if (st.worniumGain != null) rows.push(['Gain Wornium', '+ ' + fmt(st.worniumGain)]);
    } else if (st.usage) {
      rows.push(['Usage', String(st.usage)]);
    }
    if (!rows.length) return null;
    var block = el('div', 'e6-stats');
    for (var j = 0; j < rows.length; j++) {
      var line = el('div', 'e6-stat-row');
      line.appendChild(el('span', 'e6-stat-label', rows[j][0]));
      line.appendChild(el('span', 'e6-stat-val', rows[j][1]));
      block.appendChild(line);
    }
    return block;
  }

  function kv(label, val) {
    var s = el('span', 'e6-pouvoir-kv');
    s.appendChild(el('span', null, label + ' '));
    s.appendChild(el('b', null, val));
    return s;
  }

  function buildPouvoir(item) {
    var atk = item && item.attaque ? item.attaque : null;
    var st = (item && item.stats) || {};
    if (!atk && st.mana == null && !st.primitive) return null;
    var box = el('div', 'e6-pouvoir');
    box.appendChild(el('p', 'e6-bloc-titre', 'Attaque spéciale'));
    if (atk && atk.nom) box.appendChild(el('p', 'e6-pouvoir-nom', atk.nom));
    if (atk && atk.description) box.appendChild(el('p', 'e6-pouvoir-desc', atk.description));
    if (st.primitive) box.appendChild(el('p', 'e6-pouvoir-effet', st.primitive));
    var meta = el('p', 'e6-pouvoir-meta');
    if (st.mana != null) meta.appendChild(kv('Mana', fmt(st.mana)));
    if (st.recharge != null) meta.appendChild(kv('Recharge', fmt(st.recharge) + ' s'));
    if (atk && atk.declencheur) meta.appendChild(kv('Déclencheur', atk.declencheur));
    if (meta.childNodes.length) box.appendChild(meta);
    return box;
  }

  function buildFicheCompare(item) {
    var box = el('div', 'e6-fiche-compare');
    box.appendChild(el('p', 'e6-bloc-titre', 'Comparaison avant/après'));
    if (!isEquippable(item)) {
      box.appendChild(el('p', 'e6-non-equipable-note', 'Objet non équipable : conservé dans le sac.'));
      return box;
    }
    var slot = targetSlot(item);
    var curSlot = getSlot(slot);
    var cur = curSlot && curSlot.itemId ? equippedItem(curSlot) : null;
    box.appendChild(buildDuel(cur, item));
    box.appendChild(buildCompareList(compareData(item, cur, slot)));
    return box;
  }

  function buildActions(item, sel, locked, equippable) {
    var act = el('div', 'e6-fiche-actions');
    if (sel.source === 'sac') {
      if (!equippable) {
        act.appendChild(el('p', 'e6-non-equipable-note', 'Objet non équipable.'));
        return act;
      }
      var btn = el('button', 'btn btn-or');
      btn.type = 'button';
      btn.setAttribute('data-action', 'equip');
      btn.appendChild(icon('check'));
      btn.appendChild(el('span', null, t('ui.action.equiper')));
      if (locked) {
        btn.disabled = true;
        btn.classList.add('is-disabled');
        btn.setAttribute('aria-disabled', 'true');
        btn.setAttribute('title', lockedReason(item));
      } else if (tw.hasHost()) {
        btn.disabled = true;
        btn.classList.add('is-disabled');
        btn.setAttribute('aria-disabled', 'true');
        btn.setAttribute('title', t('ui.erreur.hote_seulement'));
      }
      act.appendChild(btn);
      if (locked) {
        var n1 = el('p', 'e6-action-note');
        n1.appendChild(icon('lock'));
        n1.appendChild(el('span', null, lockedReason(item)));
        act.appendChild(n1);
      } else if (tw.hasHost()) {
        act.appendChild(el('p', 'e6-action-note', t('ui.erreur.hote_seulement')));
      }
      return act;
    }
    if (sel.source === 'slot' && sel.item) {
      var btnR = el('button', 'btn btn-ghost');
      btnR.type = 'button';
      btnR.setAttribute('data-action', 'retirer');
      btnR.appendChild(icon('minus'));
      btnR.appendChild(el('span', null, t('ui.action.retirer')));
      if (tw.hasHost()) {
        btnR.disabled = true;
        btnR.classList.add('is-disabled');
        btnR.setAttribute('aria-disabled', 'true');
        btnR.setAttribute('title', t('ui.erreur.hote_seulement'));
        act.appendChild(btnR);
        act.appendChild(el('p', 'e6-action-note', t('ui.erreur.hote_seulement')));
      } else {
        act.appendChild(btnR);
      }
    }
    return act;
  }

  function currentSelection() {
    var sel = model.selection;
    if (!sel) return null;
    if (sel.source === 'sac') {
      var item = sacItem(sel.id);
      if (!item) return null;
      var slot = targetSlot(item);
      return { source: 'sac', item: item, slot: slot, slotLibelle: slot ? slotLibelle(slot) : 'Non équipable', lockedSlot: false };
    }
    if (sel.source === 'slot') {
      var s = getSlot(sel.slot);
      if (!s) return null;
      var lockedSlot = !!model.slotLocks[s.slot];
      var it = s.itemId ? equippedItem(s) : null;
      return { source: 'slot', item: it, slot: s.slot, slotLibelle: s.libelle || SLOT_LABEL[s.slot] || s.slot, lockedSlot: lockedSlot };
    }
    return null;
  }

  function renderFiche() {
    var body = byId('e6-fiche-body');
    var meta = byId('e6-fiche-meta');
    if (!body) return;
    clear(body);
    var sel = currentSelection();
    if (!sel) {
      if (meta) meta.textContent = 'Sélection';
      body.appendChild(buildEmptyState('inventaire', 'Aucun objet sélectionné', t('ui.etat.vide.objets')));
      return;
    }
    if (sel.source === 'slot' && !sel.item) {
      if (sel.lockedSlot) {
        if (meta) meta.textContent = 'Verrouillé';
        var lockBox = el('div', 'etat-vide');
        var lico = el('span', 'etat-vide-icone');
        lico.appendChild(icon('lock'));
        lockBox.appendChild(lico);
        lockBox.appendChild(el('p', 'etat-vide-titre', 'Accès verrouillé'));
        lockBox.appendChild(el('p', 'etat-vide-texte', 'Emplacement « ' + sel.slotLibelle + ' » — ' + t('ui.erreur.niveau_requis') + '.'));
        body.appendChild(lockBox);
      } else {
        if (meta) meta.textContent = 'Emplacement';
        body.appendChild(buildEmptyState('equip', 'Emplacement vide', 'Emplacement « ' + sel.slotLibelle + ' » — aucun objet équipé. Sélectionnez un objet du sac pour comparer.'));
      }
      return;
    }

    var item = sel.item;
    var rarete = item.rarete || 'common';
    var locked = sel.source === 'sac' && isLocked(item);
    var equippable = sel.source === 'sac' ? isEquippable(item) : true;
    var slotTarget = sel.source === 'sac' ? targetSlot(item) : sel.slot;
    var slotLib = sel.source === 'sac' ? (slotTarget ? slotLibelle(slotTarget) : 'Non équipable') : sel.slotLibelle;
    if (meta) meta.textContent = sel.source === 'sac' ? 'Objet du sac' : 'Emplacement';

    var wrap = el('div', 'e6-fiche-contenu r-' + rarete);

    var tete = el('div', 'e6-fiche-tete');
    var icoWrap = el('span', 'e6-fiche-icone');
    icoWrap.appendChild(iconForItem(item));
    tete.appendChild(icoWrap);
    var teteTxt = el('div', 'e6-fiche-tete-texte');
    teteTxt.appendChild(el('p', 'e6-fiche-kicker', sel.source === 'sac' ? ('Objet du sac · ' + slotLib) : ('Emplacement · ' + slotLib)));
    teteTxt.appendChild(el('h3', 'e6-fiche-nom', item.nom || item.id));
    var badges = el('p', 'row-inline e6-fiche-badges');
    badges.appendChild(el('span', 'badge r-' + rarete, rarityLabel(rarete)));
    badges.appendChild(el('span', 'badge', typeLabel(item, slotTarget)));
    if (locked) {
      var lb = el('span', 'badge is-locked');
      lb.appendChild(icon('lock'));
      lb.appendChild(el('span', null, lockedReason(item)));
      badges.appendChild(lb);
    }
    var qte = sel.source === 'sac' ? quantiteFor(item) : 1;
    if (qte > 1) badges.appendChild(el('span', 'badge', '×' + fmt(qte)));
    if (sel.source === 'slot' && item.niveau != null) badges.appendChild(el('span', 'badge', t('ui.e2.niveau') + ' ' + fmt(item.niveau)));
    teteTxt.appendChild(badges);
    tete.appendChild(teteTxt);
    wrap.appendChild(tete);

    var lore = item.lore && item.lore.length ? String(item.lore[0]) : '';
    if (lore) wrap.appendChild(el('p', 'e6-fiche-lore', lore));

    var statsBlock = buildStatsBlock(item);
    if (statsBlock) wrap.appendChild(statsBlock);

    var pouvoir = buildPouvoir(item);
    if (pouvoir) wrap.appendChild(pouvoir);

    if (sel.source === 'sac' && model.hoverId !== item.id) wrap.appendChild(buildFicheCompare(item));

    var actions = buildActions(item, sel, locked, equippable);
    if (actions.childNodes.length) wrap.appendChild(actions);

    body.appendChild(wrap);
  }

  /* ---------- Rendu global ---------- */
  function renderAll() {
    var corps = byId('e6-corps');
    var indispo = byId('etat-indisponible');
    if (STATE === 'indisponible') {
      if (corps) corps.hidden = true;
      if (indispo) indispo.hidden = false;
      renderChip(model.player);
      var cmp = byId('e6-compare');
      if (cmp) cmp.hidden = true;
      return;
    }
    if (corps) corps.hidden = false;
    if (indispo) indispo.hidden = true;
    renderChip(model.player);
    renderSlots();
    renderSac();
    renderHover();
    renderFiche();
  }

  /* ---------- Actions bridge ---------- */
  function emitSelect(itemId, slot) {
    if (!tw || typeof tw.emitAction !== 'function') return;
    tw.emitAction('inventory.select', {
      slot: slot == null ? null : slot,
      itemId: itemId == null ? null : itemId
    });
  }

  function selectSacItem(id) {
    if (STATE === 'indisponible') return;
    var item = sacItem(id);
    if (!item) return;
    model.selection = { source: 'sac', id: item.id, slot: targetSlot(item) };
    model.hoverId = item.id;
    emitSelect(item.id, targetSlot(item));
    renderSlots();
    renderSac();
    renderHover();
    renderFiche();
  }

  function selectSlot(slotName) {
    if (STATE === 'indisponible') return;
    var s = getSlot(slotName);
    if (!s) return;
    model.selection = { source: 'slot', slot: slotName, id: s.itemId || null };
    emitSelect(s.itemId || null, slotName);
    renderSlots();
    renderSac();
    renderFiche();
  }

  function setHover(id) {
    var next = id || null;
    if (model.hoverId === next) return;
    var sel = model.selection;
    var etaitSelection = !!(sel && sel.source === 'sac' && model.hoverId === sel.id);
    var devientSelection = !!(sel && sel.source === 'sac' && next === sel.id);
    model.hoverId = next;
    var grid = byId('e6-sac-grid');
    if (grid) {
      var tiles = grid.querySelectorAll('.e6-item');
      for (var i = 0; i < tiles.length; i++) {
        var tile = tiles[i];
        if (tile.getAttribute('data-item') === model.hoverId) tile.classList.add('is-hover');
        else tile.classList.remove('is-hover');
      }
    }
    renderHover();
    /* La fiche masque sa comparaison quand le panneau de survol montre déjà le même objet. */
    if (etaitSelection !== devientSelection) renderFiche();
  }

  function sacEntryFromItem(item) {
    var copy = clone(item);
    copy.quantite = quantiteFor(item);
    return copy;
  }

  function equipSelected() {
    if (STATE === 'indisponible') return;
    var sel = model.selection;
    if (!sel || sel.source !== 'sac') return;
    var item = sacItem(sel.id);
    if (!item) return;
    if (!isEquippable(item)) {
      showToast('info', 'Objet non équipable.');
      return;
    }
    if (isLocked(item)) {
      showToast('erreur', lockedReason(item));
      return;
    }
    if (tw.hasHost()) {
      emitSelect(item.id, targetSlot(item));
      showToast('info', t('ui.erreur.hote_seulement'));
      return;
    }
    var target = targetSlot(item);
    var slot = getSlot(target);
    if (!slot) return;
    emitSelect(item.id, target);

    var previous = (slot.itemId && model.catalog[slot.itemId]) ? equippedItem(slot) : (slot.itemId ? equippedItem(slot) : null);
    var idx = -1;
    for (var i = 0; i < model.sac.length; i++) if (model.sac[i].id === item.id) { idx = i; break; }
    if (idx !== -1) model.sac.splice(idx, 1);

    slot.itemId = item.id;
    slot.nom = item.nom;
    slot.rarete = item.rarete;
    slot.niveau = model.player && model.player.niveau != null ? model.player.niveau : null;
    slot.type = item.type || null;
    slot.stats = item.stats ? clone(item.stats) : null;
    slot.source = 'demo';

    if (previous) {
      var back = sacEntryFromItem(previous);
      if (!sacItem(back.id)) model.sac.unshift(back);
    }
    syncResume();

    model.selection = { source: 'slot', slot: target, id: item.id };
    model.hoverId = null;
    if (model.hoverPin === item.id) model.hoverPin = null;
    renderAll();
    showToast('succes', 'Objet équipé.');
  }

  function retirerSelected() {
    if (STATE === 'indisponible') return;
    var sel = model.selection;
    if (!sel || sel.source !== 'slot') return;
    var slot = getSlot(sel.slot);
    if (!slot || !slot.itemId) return;
    if (tw.hasHost()) {
      emitSelect(null, slot.slot);
      showToast('info', t('ui.erreur.hote_seulement'));
      return;
    }
    var item = equippedItem(slot);
    emitSelect(null, slot.slot);

    var back = sacEntryFromItem(item);
    if (!sacItem(back.id)) model.sac.unshift(back);
    slot.itemId = null;
    slot.nom = null;
    slot.rarete = null;
    slot.niveau = null;
    slot.type = null;
    slot.stats = null;
    syncResume();

    model.selection = { source: 'sac', id: back.id, slot: targetSlot(back) };
    model.hoverId = null;
    renderAll();
    showToast('succes', 'Objet retiré.');
  }

  /* ---------- État reçu (hôte) ---------- */
  function syncHeaderPlayer(p) {
    if (!p) return;
    if (p.nom != null) model.player.nom = p.nom;
    if (p.niveau != null) model.player.niveau = p.niveau;
    if (p.pieces != null) model.player.pieces = p.pieces;
    if (p.wornium != null) model.player.wornium = p.wornium;
    renderChip(model.player);
  }

  function slotFromHostVal(slotName, val, existing) {
    var prev = existing || null;
    var out = {
      slot: slotName,
      libelle: (prev && prev.libelle) || SLOT_LABEL[slotName] || slotName,
      itemId: null, nom: null, rarete: null, niveau: null,
      source: 'hote'
    };
    var v = val;
    if (typeof v === 'string') v = { itemId: v };
    if (!v || typeof v !== 'object') return out;
    var id = v.itemId != null ? v.itemId : (v.id != null ? v.id : null);
    if (!id) return out;
    var cat = model.catalog[id] || null;
    out.itemId = id;
    out.nom = v.nom || (cat && cat.nom) || null;
    out.rarete = v.rarete || (cat && cat.rarete) || 'common';
    out.niveau = v.niveau != null ? v.niveau : null;
    if (v.stats && typeof v.stats === 'object') out.stats = clone(v.stats);
    if (v.type) out.type = v.type;
    if (v.attaque && typeof v.attaque === 'object') out.attaque = clone(v.attaque);
    if (v.lore && v.lore.length) out.lore = clone(v.lore);
    return out;
  }

  function slotsFromHost(emp) {
    var out = [];
    if (Array.isArray(emp)) {
      var bySlot = {};
      for (var i = 0; i < emp.length; i++) if (emp[i] && emp[i].slot) bySlot[emp[i].slot] = emp[i];
      for (var j = 0; j < SLOT_ORDER.length; j++) {
        var n1 = SLOT_ORDER[j];
        out.push(slotFromHostVal(n1, bySlot[n1] || null, getSlot(n1) || null));
      }
      return out;
    }
    for (var k = 0; k < SLOT_ORDER.length; k++) {
      var n2 = SLOT_ORDER[k];
      var val = Object.prototype.hasOwnProperty.call(emp, n2) ? emp[n2] : null;
      out.push(slotFromHostVal(n2, val, getSlot(n2) || null));
    }
    return out;
  }

  function sacFromHost(list) {
    var out = [];
    for (var i = 0; i < list.length; i++) {
      var raw = list[i];
      if (!raw) continue;
      var id = typeof raw === 'string' ? raw : (raw.id || raw.itemId || null);
      var cat = id ? model.catalog[id] : null;
      if (raw && typeof raw === 'object') {
        var item = cat ? clone(cat) : {};
        for (var k in raw) if (Object.prototype.hasOwnProperty.call(raw, k)) item[k] = clone(raw[k]);
        if (!item.id) item.id = id;
        if (!item.nom) item.nom = (cat && cat.nom) || id || '';
        if (!item.rarete) item.rarete = (cat && cat.rarete) || 'common';
        if (!item.type) item.type = (cat && cat.type) || 'objet';
        if (!item.stats) item.stats = (cat && cat.stats) || null;
        if (!item.attaque) item.attaque = (cat && cat.attaque) || null;
        if (item.quantite == null) item.quantite = quantiteFor(item);
        out.push(item);
      } else if (id) {
        var base = cat ? clone(cat) : { id: id, nom: id, rarete: 'common', type: 'objet', stats: null };
        base.quantite = quantiteFor(base);
        out.push(base);
      }
    }
    return out;
  }

  function applyHostState(st) {
    if (st.player && typeof st.player === 'object') {
      var prevResume = model.player && Array.isArray(model.player.equipementResume) ? model.player.equipementResume : [];
      model.player = clone(st.player);
      if (!Array.isArray(model.player.equipementResume)) model.player.equipementResume = prevResume;
    }
    if (st.emplacements && typeof st.emplacements === 'object') model.slots = slotsFromHost(st.emplacements);
    if (Array.isArray(st.sac)) {
      model.sac = sacFromHost(st.sac);
      if (model.hoverPin && !sacItem(model.hoverPin)) model.hoverPin = null;
      if (model.hoverId && !sacItem(model.hoverId)) model.hoverId = null;
    }
    if (model.selection) {
      if (model.selection.source === 'sac' && !sacItem(model.selection.id)) model.selection = defaultSelection();
      else if (model.selection.source === 'slot') {
        var s = getSlot(model.selection.slot);
        if (!s) model.selection = defaultSelection();
        else model.selection.id = s.itemId || null;
      }
    }
  }

  function handleState(st) {
    if (!st || st.error) return;
    if (STATE === 'indisponible') {
      if (st.player) syncHeaderPlayer(st.player);
      return;
    }
    if (tw.hasHost()) {
      applyHostState(st);
      renderAll();
    } else if (st.player) {
      syncHeaderPlayer(st.player);
    }
  }

  /* ---------- Liaisons ---------- */
  function bind() {
    var grid = byId('e6-sac-grid');
    if (grid) {
      grid.addEventListener('click', function (evt) {
        if (STATE === 'indisponible') return;
        var tile = evt.target && evt.target.closest ? evt.target.closest('.e6-item') : null;
        if (!tile) return;
        selectSacItem(tile.getAttribute('data-item'));
      });
      grid.addEventListener('mouseover', function (evt) {
        if (STATE === 'indisponible') return;
        var tile = evt.target && evt.target.closest ? evt.target.closest('.e6-item') : null;
        if (tile) setHover(tile.getAttribute('data-item'));
      });
      grid.addEventListener('mouseleave', function () {
        if (STATE === 'indisponible') return;
        setHover(model.hoverPin || null);
      });
      grid.addEventListener('focusin', function (evt) {
        if (STATE === 'indisponible') return;
        var tile = evt.target && evt.target.closest ? evt.target.closest('.e6-item') : null;
        if (tile) setHover(tile.getAttribute('data-item'));
      });
      grid.addEventListener('focusout', function (evt) {
        if (STATE === 'indisponible') return;
        var next = evt.relatedTarget;
        if (next && grid.contains(next)) return;
        setHover(model.hoverPin || null);
      });
    }

    var slots = byId('e6-slots');
    if (slots) {
      slots.addEventListener('click', function (evt) {
        if (STATE === 'indisponible') return;
        var btn = evt.target && evt.target.closest ? evt.target.closest('.e6-slot') : null;
        if (!btn) return;
        selectSlot(btn.getAttribute('data-slot'));
      });
    }

    var fiche = byId('e6-fiche-body');
    if (fiche) {
      fiche.addEventListener('click', function (evt) {
        if (STATE === 'indisponible') return;
        var btn = evt.target && evt.target.closest ? evt.target.closest('[data-action]') : null;
        if (!btn || btn.disabled) return;
        var act = btn.getAttribute('data-action');
        if (act === 'equip') equipSelected();
        else if (act === 'retirer') retirerSelected();
      });
    }
  }

  /* ---------- Démarrage ---------- */
  function init() {
    var d = tw.data ? tw.data() : DATA;
    d = d || DATA;
    model.player = clone((d && d.player) || DATA.player || {});
    model.coffres = clone((d && d.coffres) || DATA.coffres || []);
    var items = (d && Array.isArray(d.items)) ? d.items : (DATA.items || []);
    model.catalog = {};
    for (var i = 0; i < items.length; i++) if (items[i] && items[i].id) model.catalog[items[i].id] = clone(items[i]);
    model.slots = buildInitialSlots(model.player);
    model.sac = buildSac(SAC_IDS);
    model.slotLocks = {};
    model.selection = null;
    model.hoverId = null;
    model.hoverPin = null;

    var titre = byId('e6-titre');
    if (titre) titre.textContent = t('ui.action.equipement');
    var videTxt = byId('e6-sac-vide-texte');
    if (videTxt) videTxt.textContent = t('ui.etat.vide.objets');
    var indispoTxt = byId('indispo-titre');
    if (indispoTxt) indispoTxt.textContent = t('ui.etat.indisponible');

    if (STATE === 'vide') {
      model.sac = [];
      model.selection = null;
    } else if (STATE === 'verrouille') {
      var lockMap = {};
      lockMap[LOCKED_SLOT] = true;
      model.slotLocks = lockMap;
      var lockedItem = sacItem(LOCKED_SELECTED);
      if (!lockedItem) {
        for (var li = 0; li < model.sac.length; li++) if (isLocked(model.sac[li])) { lockedItem = model.sac[li]; break; }
      }
      model.selection = lockedItem ? { source: 'sac', id: lockedItem.id, slot: targetSlot(lockedItem) } : defaultSelection();
    } else if (STATE === 'comparaison') {
      var cmp = sacItem(COMPARE_SELECTED);
      if (!cmp) {
        for (var ci = 0; ci < model.sac.length; ci++) if (isEquippable(model.sac[ci])) { cmp = model.sac[ci]; break; }
      }
      if (cmp) {
        model.selection = { source: 'sac', id: cmp.id, slot: targetSlot(cmp) };
        model.hoverPin = cmp.id;
        model.hoverId = cmp.id;
      }
    } else {
      model.selection = defaultSelection();
    }

    var hv = tw.getParam('hover');
    if (hv && sacItem(hv)) {
      model.hoverPin = hv;
      model.hoverId = hv;
    }

    tw.registerPage('e6-equipement', {
      routes: ROUTES,
      onState: function (st) { handleState(st); },
      onAck: function () { /* inventory.select n’a pas de feedback */ }
    });

    bind();
    renderAll();
    tw.applyHoverParam();
  }

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', init);
  else init();
})();
