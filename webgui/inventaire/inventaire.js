/*! Écran E — Inventaire · page inventaire · accent #9BE4FF
 * Lit window.TIDEWORN_DEMO_DATA et passe par window.tideworn (bridge v1.1).
 * Aucun contenu injecté en HTML brut : tout est construit via createElement/textContent.
 * États : nominal · selection · vide · plein · indisponible (paramètre ?state=).
 */
(function () {
  'use strict';

  var doc = document;
  var tw = window.tideworn;
  var DATA = window.TIDEWORN_DEMO_DATA || { player: {}, items: [], coffres: [], i18n: {} };
  var STATE = tw.getParam('state') || 'nominal';
  var CAPACITE = 45;
  var HOTBAR_START = 36;
  var HOTBAR_SIZE = 9;

  var ROUTES = {
    'e1-menu': '../e1-menu/', 'e2-personnage': '../e2-personnage/',
    'e3-competences': '../e3-competences/', 'e4-argent': '../e4-argent/',
    'e5-quetes': '../e5-quetes/', 'e6-equipement': '../e6-equipement/',
    'e7-reglages': '../e7-reglages/', 'e8-coffres': '../e8-coffres/',
    'inventaire': '../inventaire/', 'marchand': '../marchand/',
    'quete-pnj': '../quete-pnj/', 'dialogue-pnj': '../dialogue-pnj/',
    'coffres': '../coffres/'
  };

  var FILTRES = [
    { id: 'tous', label: 'Tous' },
    { id: 'armes', label: 'Armes' },
    { id: 'armures', label: 'Armures' },
    { id: 'objets', label: 'Objets' },
    { id: 'quetes', label: 'Quêtes' }
  ];

  var TYPE_LABELS = {
    arme: 'Arme', armure: 'Armure', relique: 'Relique',
    butin: 'Objet', outil: 'Outil', quete: 'Objet de quête'
  };

  var SLOT_LABELS = {
    casque: 'Casque', plastron: 'Plastron', jambieres: 'Jambières', bottes: 'Bottes',
    arme: 'Arme', arme_specialite: 'Arme de spécialité', acces: 'Accessoire'
  };

  var ICONE_TYPES = {
    arme: 'spark', armure: 'shield', relique: 'gem',
    butin: 'coffre', outil: 'sliders', quete: 'quete'
  };

  var ICONE_ITEMS = {
    torche: 'lantern', lanterne: 'lantern', lanterne_phare: 'lantern', lampe_huile: 'lantern',
    carte_tresor: 'compass', carte_marees: 'compass'
  };

  /* Contenu de démonstration du sac (14 / 45) : objets réels de TIDEWORN_DEMO_DATA.items. */
  var NOMINAL = [
    [0, 'arc_des_brumes', 1], [1, 'baton_du_veilleur', 1], [2, 'harpon_des_epaves', 1],
    [3, 'masse_des_abysses', 1], [4, 'trident_du_roi_noye', 1],
    [5, 'casque_abysses', 1], [6, 'plastron_abysses', 1], [7, 'jambieres_abysses', 1], [8, 'bottes_abysses', 1],
    [9, 'orbe_des_marees', 1], [10, 'carte_tresor', 1],
    [36, 'epee_ecume', 1], [37, 'torche', 6], [38, 'pain', 2]
  ];
  var SELECTION_SLOT = 6;

  var model = {
    player: clone(DATA.player || {}),
    items: {},
    itemsList: [],
    coffres: {},
    slots: [],
    capacite: CAPACITE,
    selection: null,
    filtre: 'tous',
    recherche: '',
    focusSlot: 0,
    focusHotbar: 0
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
  function clone(v) { try { return JSON.parse(JSON.stringify(v)); } catch (e) { return v; } }

  function decimal(v) {
    var n = Number(v);
    if (!isFinite(n)) return String(v == null ? '' : v);
    return String(Math.round(n * 100) / 100).replace('.', ',');
  }

  function normalizeText(s) {
    var str = String(s == null ? '' : s).toLowerCase();
    if (typeof str.normalize === 'function') {
      try { str = str.normalize('NFD').replace(/[\u0300-\u036f]/g, ''); } catch (e) { /* tolérant */ }
    }
    return str;
  }

  function rarityLabel(r) {
    if (!r) return '';
    var key = 'tideworn.loot.rarity.' + r;
    var v = t(key);
    if (!v || v === key || v.indexOf('tideworn.') === 0) return String(r);
    return v;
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

  /* ---------- Chip joueur + soldes ---------- */
  function renderChip() {
    var p = model.player || {};
    var init = byId('chip-initial');
    if (init) init.textContent = String(p.nom || '?').charAt(0).toUpperCase();
    var name = byId('chip-name');
    if (name) name.textContent = p.nom || '';
    var lvl = byId('chip-level');
    if (lvl) lvl.textContent = t('ui.e1.niveau').replace('%s', fmt(p.niveau || 0));
    var coin = byId('chip-coins');
    if (coin) coin.textContent = fmt(p.pieces || 0);
    var wor = byId('chip-wornium');
    if (wor) wor.textContent = fmt(p.wornium || 0);
  }

  function renderPills() {
    var p = model.player || {};
    var pieces = byId('inv-pieces');
    if (pieces) pieces.textContent = fmt(p.pieces || 0);
    var wornium = byId('inv-wornium');
    if (wornium) wornium.textContent = fmt(p.wornium || 0);
    var sous = byId('inv-sous-titre');
    if (sous) {
      sous.textContent = 'Sac de ' + (p.nom || 'Player528') + ' — ' + fmt(model.capacite) +
        ' emplacements, filtres par type et recherche locale.';
    }
  }

  /* ---------- Données ---------- */
  function initData() {
    var d = tw && typeof tw.data === 'function' ? tw.data() : null;
    if (!d) d = DATA;
    var p = d.player || DATA.player || {};
    model.player = clone(p);

    var items = Array.isArray(d.items) ? d.items : (DATA.items || []);
    model.itemsList = clone(items);
    model.items = {};
    for (var i = 0; i < model.itemsList.length; i++) {
      var it = model.itemsList[i];
      if (it && it.id) model.items[it.id] = it;
    }

    var coffres = Array.isArray(d.coffres) ? d.coffres : (DATA.coffres || []);
    model.coffres = {};
    for (var c = 0; c < coffres.length; c++) {
      if (coffres[c] && coffres[c].id) model.coffres[coffres[c].id] = coffres[c].nom || coffres[c].id;
    }

    model.capacite = CAPACITE;
    model.slots = buildInitialSlots();
    if (STATE === 'selection' && model.slots[SELECTION_SLOT]) {
      model.selection = SELECTION_SLOT;
    }
  }

  function emptySlots() {
    var out = [];
    for (var i = 0; i < CAPACITE; i++) out.push(null);
    return out;
  }

  function buildInitialSlots() {
    var slots = emptySlots();
    if (STATE === 'vide') return slots;
    if (STATE === 'plein') {
      var pool = [];
      for (var i = 0; i < model.itemsList.length; i++) {
        var it = model.itemsList[i];
        if (it && it.id && it.type !== 'outil') pool.push(it);
      }
      if (!pool.length) return slots;
      for (var s = 0; s < CAPACITE; s++) {
        var def = pool[s % pool.length];
        var q = def.type === 'butin' ? 1 + (s % 5) : 1;
        slots[s] = { itemId: def.id, quantite: q };
      }
      return slots;
    }
    for (var n = 0; n < NOMINAL.length; n++) {
      var row = NOMINAL[n];
      if (row[0] >= 0 && row[0] < CAPACITE && model.items[row[1]]) {
        slots[row[0]] = { itemId: row[1], quantite: row[2] };
      }
    }
    return slots;
  }

  function normalizeSlots(arr) {
    var out = emptySlots();
    if (!Array.isArray(arr)) return out;
    for (var i = 0; i < CAPACITE && i < arr.length; i++) {
      var s = arr[i];
      if (!s) continue;
      if (typeof s === 'string') {
        if (model.items[s]) out[i] = { itemId: s, quantite: 1 };
        continue;
      }
      var defObj = s.item && typeof s.item === 'object' ? s.item : (s.def && typeof s.def === 'object' ? s.def : null);
      var id = s.itemId || s.id || (defObj && (defObj.id || defObj.itemId)) || null;
      var q = Number(s.quantite != null ? s.quantite : (s.quantity != null ? s.quantity : (defObj ? defObj.quantite : 1)));
      if (!id) continue;
      if (!model.items[id]) {
        var src = defObj || s;
        if (src && src.nom) {
          model.items[id] = {
            id: id, nom: src.nom, rarete: src.rarete || 'common', type: src.type || 'butin',
            lore: Array.isArray(src.lore) ? src.lore : [], stats: src.stats || {},
            attaque: src.attaque || null, source: src.source || 'demo'
          };
          model.itemsList.push(model.items[id]);
        } else {
          continue;
        }
      }
      out[i] = { itemId: id, quantite: q > 0 ? q : 1 };
    }
    return out;
  }

  /* ---------- Filtres & recherche ---------- */
  function findFiltre(id) {
    for (var i = 0; i < FILTRES.length; i++) if (FILTRES[i].id === id) return FILTRES[i];
    return null;
  }

  function matchesFiltre(def) {
    if (!def) return false;
    switch (model.filtre) {
      case 'armes': return def.type === 'arme';
      case 'armures': return def.type === 'armure';
      case 'objets': return def.type === 'butin' || def.type === 'relique' || def.type === 'outil';
      case 'quetes': return def.type === 'quete';
      default: return true;
    }
  }

  function matchesRecherche(def) {
    if (!def) return false;
    var q = normalizeText(String(model.recherche || '').trim());
    if (!q) return true;
    var parts = [
      def.nom, TYPE_LABELS[def.type], rarityLabel(def.rarete),
      def.attaque && def.attaque.nom ? def.attaque.nom : ''
    ];
    if (Array.isArray(def.lore)) parts = parts.concat(def.lore);
    return normalizeText(parts.join(' ')).indexOf(q) !== -1;
  }

  function visibleDef(stack) {
    var def = stack ? model.items[stack.itemId] : null;
    if (!def) return null;
    if (!matchesFiltre(def) || !matchesRecherche(def)) return null;
    return def;
  }

  function ensureSelectionVisible() {
    if (model.selection == null) return;
    var stack = model.slots[model.selection];
    if (!visibleDef(stack)) model.selection = null;
  }

  function countFilled() {
    var n = 0;
    for (var i = 0; i < model.slots.length; i++) if (model.slots[i]) n++;
    return n;
  }

  function countVisibleFilled() {
    var n = 0;
    for (var i = 0; i < model.slots.length; i++) if (visibleDef(model.slots[i])) n++;
    return n;
  }

  /* ---------- Boutons de cases ---------- */
  function buildButtons() {
    var grid = byId('inv-grid');
    if (grid) {
      clear(grid);
      for (var i = 0; i < CAPACITE; i++) {
        var b = el('button', 'inv-slot est-vide');
        b.type = 'button';
        b.setAttribute('data-slot', String(i));
        b.setAttribute('aria-label', 'Emplacement ' + (i + 1) + ' : vide');
        b.setAttribute('aria-pressed', 'false');
        b.tabIndex = -1;
        grid.appendChild(b);
      }
    }
    var hot = byId('inv-hotbar');
    if (hot) {
      clear(hot);
      for (var j = 0; j < HOTBAR_SIZE; j++) {
        var hb = el('button', 'inv-slot inv-hotbar-slot est-vide');
        hb.type = 'button';
        hb.setAttribute('data-slot', String(HOTBAR_START + j));
        hb.setAttribute('aria-label', 'Barre rapide ' + (j + 1) + ' : vide');
        hb.setAttribute('aria-pressed', 'false');
        hb.tabIndex = -1;
        hot.appendChild(hb);
      }
    }
  }

  function itemIcon(def) {
    if (!def) return 'inventaire';
    return ICONE_ITEMS[def.id] || ICONE_TYPES[def.type] || 'inventaire';
  }

  function slotPrefix(slot, isHotbar) {
    return isHotbar ? 'Barre rapide ' + (slot - HOTBAR_START + 1) : 'Emplacement ' + (slot + 1);
  }

  function fillSlotButton(btn, slot, isHotbar) {
    if (!btn) return;
    var stack = model.slots[slot] || null;
    var def = stack ? model.items[stack.itemId] : null;
    var shown = visibleDef(stack);
    var active = model.selection === slot;

    var cls = 'inv-slot' + (isHotbar ? ' inv-hotbar-slot' : '') + (shown ? ' est-rempli' : ' est-vide');
    if (shown && shown.rarete) cls += ' r-' + shown.rarete;
    if (active) cls += ' is-active';
    btn.className = cls;

    clear(btn);
    if (shown) {
      btn.appendChild(icon(itemIcon(shown)));
      var q = Number(stack.quantite) || 1;
      if (q > 1) btn.appendChild(el('span', 'inv-qte', '×' + fmt(q)));
      var rare = rarityLabel(shown.rarete);
      var typeLbl = TYPE_LABELS[shown.type] || '';
      var label = slotPrefix(slot, isHotbar) + ' : ' + (shown.nom || '') +
        (rare ? ', ' + rare : '') + (typeLbl ? ', ' + typeLbl : '') +
        (q > 1 ? ', quantité ' + fmt(q) : '');
      btn.setAttribute('aria-label', label);
      btn.setAttribute('title', label);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    } else {
      var lab = slotPrefix(slot, isHotbar) + (def ? ' : masqué par le filtre' : ' : vide');
      btn.setAttribute('aria-label', lab);
      btn.setAttribute('title', lab);
      btn.setAttribute('aria-pressed', 'false');
    }
  }

  function renderGrid() {
    var grid = byId('inv-grid');
    if (grid) {
      for (var i = 0; i < grid.children.length && i < CAPACITE; i++) {
        fillSlotButton(grid.children[i], i, false);
      }
    }
    var hot = byId('inv-hotbar');
    if (hot) {
      for (var j = 0; j < hot.children.length && j < HOTBAR_SIZE; j++) {
        fillSlotButton(hot.children[j], HOTBAR_START + j, true);
      }
    }
  }

  function gridCols(group) {
    try {
      var cs = window.getComputedStyle(group);
      var parts = String(cs.gridTemplateColumns || '').trim().split(/\s+/);
      if (parts.length > 0 && parts[0]) return parts.length;
    } catch (e) { /* tolérant */ }
    return 9;
  }

  function setRoving(group, active) {
    if (!group) return;
    for (var i = 0; i < group.children.length; i++) {
      group.children[i].tabIndex = i === active ? 0 : -1;
    }
  }

  function syncTabindex() {
    var grid = byId('inv-grid');
    if (grid) {
      var target = model.focusSlot;
      if (model.selection != null && model.selection < HOTBAR_START) target = model.selection;
      if (target < 0 || target >= CAPACITE) target = 0;
      setRoving(grid, target);
    }
    var hot = byId('inv-hotbar');
    if (hot) {
      var ht = model.focusHotbar;
      if (model.selection != null && model.selection >= HOTBAR_START) ht = model.selection - HOTBAR_START;
      if (ht < 0 || ht >= HOTBAR_SIZE) ht = 0;
      setRoving(hot, ht);
    }
  }

  function focusGridSlot(slot) {
    var grid = byId('inv-grid');
    if (!grid || slot < 0 || slot >= CAPACITE) return;
    var btn = grid.children[slot];
    if (!btn) return;
    model.focusSlot = slot;
    setRoving(grid, slot);
    try { btn.focus(); } catch (e) { /* tolérant */ }
  }

  function focusHotbarSlot(index) {
    var hot = byId('inv-hotbar');
    if (!hot || index < 0 || index >= HOTBAR_SIZE) return;
    var btn = hot.children[index];
    if (!btn) return;
    model.focusHotbar = index;
    setRoving(hot, index);
    try { btn.focus(); } catch (e) { /* tolérant */ }
  }

  /* ---------- Onglets de filtre ---------- */
  function renderTabs() {
    var tabs = byId('inv-tabs');
    if (!tabs) return;
    var activeId = null;
    for (var i = 0; i < tabs.children.length; i++) {
      var btn = tabs.children[i];
      var fid = btn.getAttribute('data-filtre') || '';
      var on = fid === model.filtre;
      btn.classList.toggle('est-actif', on);
      btn.setAttribute('aria-selected', on ? 'true' : 'false');
      btn.tabIndex = on ? 0 : -1;
      if (on) activeId = btn.id;
    }
    var panel = byId('inv-panel');
    if (panel && activeId) panel.setAttribute('aria-labelledby', activeId);
  }

  function setFiltre(id) {
    if (!findFiltre(id) || model.filtre === id) return;
    model.filtre = id;
    ensureSelectionVisible();
    renderAll();
  }

  /* ---------- Message liste filtrée vide ---------- */
  function renderFiltreVide(sacVide) {
    var node = byId('inv-filtre-vide');
    if (!node) return;
    clear(node);
    var recherche = String(model.recherche || '').trim();
    var visibleCount = countVisibleFilled();
    var actif = model.filtre !== 'tous' || recherche !== '';
    var show = !sacVide && visibleCount === 0 && actif;
    node.hidden = !show;
    if (!show) return;
    if (recherche !== '') {
      node.textContent = 'Aucun objet ne correspond à « ' + recherche + ' »' +
        (model.filtre !== 'tous' ? ' dans ce filtre.' : '.');
    } else if (model.filtre === 'quetes') {
      node.textContent = 'Aucun objet de quête dans le sac.';
    } else {
      node.textContent = 'Aucun objet dans cette catégorie.';
    }
  }

  /* ---------- Fiche objet ---------- */
  function addStat(dl, label, value, large) {
    var row = el('div', 'inv-stat' + (large ? ' est-large' : ''));
    row.appendChild(el('dt', 'inv-stat-label', label));
    row.appendChild(el('dd', 'inv-stat-val', value));
    dl.appendChild(row);
  }

  function buildDetail(def, stack, slotIndex) {
    var body = byId('inv-detail');
    var meta = byId('inv-detail-meta');
    if (!body) return;
    clear(body);
    if (meta) meta.textContent = 'Emplacement ' + (slotIndex + 1) +
      (slotIndex >= HOTBAR_START ? ' · barre rapide' : '');

    var head = el('div', 'inv-detail-head');
    var icWrap = el('span', 'inv-detail-icone r-' + (def.rarete || 'common'));
    icWrap.appendChild(icon(itemIcon(def)));
    head.appendChild(icWrap);

    var titles = el('div', 'inv-detail-titres');
    titles.appendChild(el('h3', 'inv-detail-nom', def.nom || ''));

    var badges = el('div', 'inv-detail-badges');
    var rb = el('span', 'badge r-' + (def.rarete || 'common'));
    rb.appendChild(el('span', 'badge-pastille'));
    rb.appendChild(el('span', null, rarityLabel(def.rarete)));
    badges.appendChild(rb);
    badges.appendChild(el('span', 'badge badge-role', TYPE_LABELS[def.type] || 'Objet'));
    var q = Number(stack.quantite) || 1;
    if (q > 1) badges.appendChild(el('span', 'badge badge-role', '×' + fmt(q)));
    titles.appendChild(badges);
    head.appendChild(titles);
    body.appendChild(head);

    if (def.attaque && typeof def.attaque === 'object') {
      var atk = el('div', 'inv-attaque');
      atk.appendChild(el('p', 'inv-attaque-kicker', 'Attaque spéciale'));
      if (def.attaque.nom) atk.appendChild(el('p', 'inv-attaque-nom', def.attaque.nom));
      if (def.attaque.description) atk.appendChild(el('p', 'inv-attaque-desc', def.attaque.description));
      if (def.attaque.declencheur) atk.appendChild(el('p', 'inv-attaque-meta', 'Déclencheur : ' + def.attaque.declencheur));
      body.appendChild(atk);
    }

    var stats = def.stats && typeof def.stats === 'object' ? def.stats : {};
    var dl = el('dl', 'inv-stats');

    if (stats.slot) addStat(dl, 'Emplacement', SLOT_LABELS[stats.slot] || String(stats.slot));
    if (stats.armure != null) addStat(dl, 'Armure', fmt(stats.armure));
    if (stats.robustesse != null) addStat(dl, 'Robustesse', fmt(stats.robustesse));
    if (stats.recul != null) addStat(dl, 'Recul', decimal(stats.recul));
    if (stats.pv != null) addStat(dl, 'PV', fmt(stats.pv));
    if (stats.primitive) addStat(dl, 'Primitive', String(stats.primitive), true);
    if (stats.mana != null) addStat(dl, t('ui.e3.mana'), fmt(stats.mana));
    if (stats.recharge != null) addStat(dl, t('ui.e3.recharge') + ' (s)', fmt(stats.recharge));
    if (stats.worniumGain != null) addStat(dl, 'Wornium', fmt(stats.worniumGain));
    if (stats.usage) addStat(dl, 'Usage', String(stats.usage), true);

    if (Array.isArray(stats.provenance) && stats.provenance.length) {
      var prov = el('div', 'inv-stat est-large');
      prov.appendChild(el('dt', 'inv-stat-label', 'Provenance'));
      var dd = el('dd', 'inv-stat-val inv-prov');
      for (var i = 0; i < stats.provenance.length; i++) {
        var pv = stats.provenance[i] || {};
        var coffreNom = model.coffres[pv.coffre] || pv.coffre || '';
        var ligne = coffreNom;
        if (pv.poids != null) ligne += ' · poids ' + fmt(pv.poids);
        if (Number(pv.quantite) > 1) ligne += ' · ×' + fmt(pv.quantite);
        dd.appendChild(el('span', null, ligne));
      }
      prov.appendChild(dd);
      dl.appendChild(prov);
    }
    if (dl.children.length) body.appendChild(dl);

    if (stats.durabilite != null && Number(stats.durabilite) > 0) {
      var durab = el('div', 'inv-durab');
      var tete = el('div', 'inv-durab-tete');
      tete.appendChild(el('span', 'inv-stat-label', 'Durabilité'));
      tete.appendChild(el('span', 'inv-durab-val', fmt(stats.durabilite)));
      durab.appendChild(tete);
      var track = el('div', 'inv-durab-track');
      track.setAttribute('aria-hidden', 'true');
      track.appendChild(el('span', 'inv-durab-fill'));
      durab.appendChild(track);
      body.appendChild(durab);
    }

    if (Array.isArray(def.lore) && def.lore.length) {
      var lore = el('div', 'inv-lore');
      for (var l = 0; l < def.lore.length; l++) {
        if (def.lore[l]) lore.appendChild(el('p', null, def.lore[l]));
      }
      if (lore.children.length) body.appendChild(lore);
    }

    body.appendChild(el('p', 'inv-detail-aide', 'Cliquez à nouveau sur l’objet pour le désélectionner.'));

    var actions = el('div', 'inv-detail-actions');
    var link = el('a', 'btn btn-ghost btn-compact');
    link.setAttribute('href', '../e6-equipement/');
    link.appendChild(icon('equip'));
    link.appendChild(el('span', null, 'Voir dans l’équipement'));
    actions.appendChild(link);
    body.appendChild(actions);
  }

  function buildDetailPlaceholder(filled) {
    var body = byId('inv-detail');
    var meta = byId('inv-detail-meta');
    if (!body) return;
    clear(body);
    var plein = filled >= model.capacite;
    if (meta) meta.textContent = plein ? 'Sac plein' : (filled === 0 ? 'Sac vide' : 'Aucune sélection');
    var wrap = el('div', 'inv-detail-vide');
    var ic = el('span', 'inv-detail-vide-icone');
    ic.appendChild(icon(plein ? 'inventaire' : (filled === 0 ? 'inventaire' : 'search')));
    wrap.appendChild(ic);
    if (plein) {
      wrap.appendChild(el('p', 'inv-detail-vide-titre', 'Sac plein'));
      wrap.appendChild(el('p', 'inv-detail-vide-texte',
        'Les ' + fmt(model.capacite) + ' emplacements du sac sont occupés. Sélectionnez un objet pour consulter sa fiche.'));
    } else if (filled === 0) {
      wrap.appendChild(el('p', 'inv-detail-vide-titre', 'Sac vide'));
      wrap.appendChild(el('p', 'inv-detail-vide-texte', 'Aucun objet à afficher pour l’instant.'));
    } else {
      wrap.appendChild(el('p', 'inv-detail-vide-titre', 'Aucun objet sélectionné'));
      wrap.appendChild(el('p', 'inv-detail-vide-texte',
        'Sélectionnez un emplacement du sac pour afficher son nom, sa rareté, ses statistiques et sa description.'));
    }
    body.appendChild(wrap);
  }

  function renderDetail(filled) {
    if (STATE === 'indisponible') return;
    var stack = model.selection != null ? model.slots[model.selection] : null;
    var def = stack ? model.items[stack.itemId] : null;
    if (!def) {
      buildDetailPlaceholder(filled);
      return;
    }
    buildDetail(def, stack, model.selection);
  }

  /* ---------- Rendu global ---------- */
  function renderAll() {
    var indispo = STATE === 'indisponible';
    var corps = byId('inv-corps');
    var sec = byId('etat-indisponible');
    if (corps) corps.hidden = indispo;
    if (sec) sec.hidden = !indispo;

    renderChip();
    if (indispo) return;

    renderPills();

    var filled = countFilled();
    if (filled === 0) model.selection = null;
    if (model.selection != null && !model.slots[model.selection]) model.selection = null;

    var isPlein = filled >= model.capacite;
    var badge = byId('inv-badge-plein');
    if (badge) badge.hidden = !isPlein;
    var cap = byId('inv-capacite');
    if (cap) cap.textContent = fmt(filled) + ' / ' + fmt(model.capacite) + ' emplacements';

    var sacVide = filled === 0;
    var vide = byId('inv-vide');
    if (vide) vide.hidden = !sacVide;
    var zone = byId('inv-panel');
    if (zone) zone.hidden = sacVide;
    var toolbar = byId('inv-toolbar');
    if (toolbar) toolbar.hidden = sacVide;

    renderTabs();
    renderGrid();
    renderFiltreVide(sacVide);
    renderDetail(filled);
    syncTabindex();
  }

  /* ---------- Sélection & bridge ---------- */
  function emitSelect(slot, itemId) {
    var payload = {
      slot: slot == null ? null : slot,
      itemId: itemId == null ? null : itemId
    };
    if (tw && typeof tw.emitAction === 'function') tw.emitAction('inventory.select', payload);
    if (tw && typeof tw.isDemo === 'function' && tw.isDemo()) {
      model.selection = (payload.slot == null || !model.slots[payload.slot]) ? null : payload.slot;
      if (model.selection != null) {
        if (model.selection < HOTBAR_START) model.focusSlot = model.selection;
        else model.focusHotbar = model.selection - HOTBAR_START;
      }
      renderAll();
    }
  }

  function activateSlot(slot) {
    if (STATE === 'indisponible') return;
    if (slot < 0 || slot >= CAPACITE) return;
    var stack = model.slots[slot];
    if (!visibleDef(stack)) return;
    if (model.selection === slot) {
      emitSelect(null, null);
    } else {
      emitSelect(slot, stack.itemId);
    }
  }

  function applyReceived(st) {
    if (!st || typeof st !== 'object') return;
    var changed = false;

    if (st.player && typeof st.player === 'object') {
      model.player = clone(st.player);
      changed = true;
    }
    if (Array.isArray(st.slots)) {
      model.slots = normalizeSlots(st.slots);
      changed = true;
    }
    if (st.capacite != null && isFinite(Number(st.capacite)) && Number(st.capacite) > 0) {
      model.capacite = Number(st.capacite);
      changed = true;
    }
    if (typeof st.filtre === 'string' && findFiltre(st.filtre) && st.filtre !== model.filtre) {
      model.filtre = st.filtre;
      changed = true;
    }
    if (typeof st.recherche === 'string' && st.recherche !== model.recherche) {
      model.recherche = st.recherche;
      var inp = byId('inv-recherche');
      if (inp && inp.value !== st.recherche) inp.value = st.recherche;
      changed = true;
    }
    if (st.selection && typeof st.selection === 'object') {
      var sslot = st.selection.slot;
      model.selection = (sslot == null || !model.slots[Number(sslot)]) ? null : Number(sslot);
      changed = true;
    } else if (Object.prototype.hasOwnProperty.call(st, 'slot')) {
      var s2 = st.slot;
      model.selection = (s2 == null || !model.slots[Number(s2)]) ? null : Number(s2);
      changed = true;
    }

    if (changed) renderAll();
  }

  /* ---------- Événements ---------- */
  function bind() {
    var tabs = byId('inv-tabs');
    if (tabs) {
      tabs.addEventListener('click', function (evt) {
        var tab = evt.target && evt.target.closest ? evt.target.closest('.tab[data-filtre]') : null;
        if (!tab) return;
        setFiltre(tab.getAttribute('data-filtre') || 'tous');
      });
      tabs.addEventListener('keydown', function (evt) {
        var tab = evt.target && evt.target.closest ? evt.target.closest('.tab[data-filtre]') : null;
        if (!tab) return;
        var idx = -1;
        for (var i = 0; i < FILTRES.length; i++) {
          if (FILTRES[i].id === tab.getAttribute('data-filtre')) { idx = i; break; }
        }
        if (idx < 0) return;
        var next = idx;
        if (evt.key === 'ArrowRight') next = (idx + 1) % FILTRES.length;
        else if (evt.key === 'ArrowLeft') next = (idx - 1 + FILTRES.length) % FILTRES.length;
        else if (evt.key === 'Home') next = 0;
        else if (evt.key === 'End') next = FILTRES.length - 1;
        else return;
        evt.preventDefault();
        var id = FILTRES[next].id;
        setFiltre(id);
        var nb = byId('inv-tab-' + id);
        if (nb) nb.focus();
      });
    }

    var input = byId('inv-recherche');
    if (input) {
      input.addEventListener('input', function () {
        model.recherche = input.value || '';
        ensureSelectionVisible();
        renderAll();
      });
      input.addEventListener('keydown', function (evt) {
        if (evt.key === 'Escape' && input.value) {
          evt.preventDefault();
          input.value = '';
          model.recherche = '';
          ensureSelectionVisible();
          renderAll();
        }
      });
    }

    var grid = byId('inv-grid');
    if (grid) {
      grid.addEventListener('click', function (evt) {
        var btn = evt.target && evt.target.closest ? evt.target.closest('.inv-slot') : null;
        if (!btn) return;
        var slot = parseInt(btn.getAttribute('data-slot'), 10);
        if (!isNaN(slot)) activateSlot(slot);
      });
      grid.addEventListener('focusin', function (evt) {
        var btn = evt.target && evt.target.closest ? evt.target.closest('.inv-slot') : null;
        if (!btn) return;
        var slot = parseInt(btn.getAttribute('data-slot'), 10);
        if (isNaN(slot)) return;
        model.focusSlot = slot;
        setRoving(grid, slot);
      });
      grid.addEventListener('keydown', function (evt) {
        var btn = evt.target && evt.target.closest ? evt.target.closest('.inv-slot') : null;
        if (!btn) return;
        var key = evt.key;
        if (key !== 'ArrowLeft' && key !== 'ArrowRight' && key !== 'ArrowUp' &&
            key !== 'ArrowDown' && key !== 'Home' && key !== 'End') return;
        var slot = parseInt(btn.getAttribute('data-slot'), 10);
        if (isNaN(slot)) return;
        var cols = gridCols(grid);
        var target = slot;
        if (key === 'ArrowLeft') target = Math.max(0, slot - 1);
        else if (key === 'ArrowRight') target = Math.min(CAPACITE - 1, slot + 1);
        else if (key === 'ArrowUp') {
          if (slot - cols >= 0) target = slot - cols;
          else return;
        } else if (key === 'ArrowDown') {
          if (slot + cols < CAPACITE) target = slot + cols;
          else { focusHotbarSlot(slot % 9); evt.preventDefault(); return; }
        } else if (key === 'Home') target = 0;
        else if (key === 'End') target = CAPACITE - 1;
        if (target === slot) return;
        evt.preventDefault();
        focusGridSlot(target);
      });
    }

    var hot = byId('inv-hotbar');
    if (hot) {
      hot.addEventListener('click', function (evt) {
        var btn = evt.target && evt.target.closest ? evt.target.closest('.inv-slot') : null;
        if (!btn) return;
        var slot = parseInt(btn.getAttribute('data-slot'), 10);
        if (!isNaN(slot)) activateSlot(slot);
      });
      hot.addEventListener('focusin', function (evt) {
        var btn = evt.target && evt.target.closest ? evt.target.closest('.inv-slot') : null;
        if (!btn) return;
        var slot = parseInt(btn.getAttribute('data-slot'), 10);
        if (isNaN(slot)) return;
        model.focusHotbar = slot - HOTBAR_START;
        setRoving(hot, slot - HOTBAR_START);
      });
      hot.addEventListener('keydown', function (evt) {
        var btn = evt.target && evt.target.closest ? evt.target.closest('.inv-slot') : null;
        if (!btn) return;
        var key = evt.key;
        if (key !== 'ArrowLeft' && key !== 'ArrowRight' && key !== 'ArrowUp' &&
            key !== 'ArrowDown' && key !== 'Home' && key !== 'End') return;
        var slot = parseInt(btn.getAttribute('data-slot'), 10);
        if (isNaN(slot)) return;
        var idx = slot - HOTBAR_START;
        if (idx < 0 || idx >= HOTBAR_SIZE) return;
        if (key === 'ArrowLeft') { focusHotbarSlot(Math.max(0, idx - 1)); evt.preventDefault(); }
        else if (key === 'ArrowRight') { focusHotbarSlot(Math.min(HOTBAR_SIZE - 1, idx + 1)); evt.preventDefault(); }
        else if (key === 'ArrowUp') { focusGridSlot(slot); evt.preventDefault(); }
        else if (key === 'Home') { focusHotbarSlot(0); evt.preventDefault(); }
        else if (key === 'End') { focusHotbarSlot(HOTBAR_SIZE - 1); evt.preventDefault(); }
      });
    }
  }

  /* ---------- Démarrage ---------- */
  function init() {
    initData();
    buildButtons();
    bind();

    tw.registerPage('inventaire', {
      routes: ROUTES,
      onState: function (st) { applyReceived(st); },
      onAck: function () { /* les erreurs arrivent aussi par tideworn:toast */ }
    });

    renderAll();
    tw.applyHoverParam();
  }

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', init);
  else init();
})();
