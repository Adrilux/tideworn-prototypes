/*! Inventaire — modèle B « Nuit d’or » (Le Journal du Veilleur · hors livre)
 * Page inventaire · contrat window.tideworn v1.1 (hôte ou démo autonome).
 * Tout le DOM est construit par createElement / textContent (CSP-safe).
 * Hôte : état poussé par InventaireHandler (slots 0..44, equipement, stats réelles).
 * Démo : état local (données shared/data.js + objets de la maquette B).
 * Mapping des cases vers l’index de page 0..44 du handler :
 *   grille  g-0..g-26  -> 0..26      (rangement)
 *   barre   h-0..h-8   -> 36..44     (barre rapide)
 *   équip.  e-arme 27, e-arme_specialite 28, e-acces 29,
 *           e-casque 30, e-plastron 31, e-jambieres 32, e-bottes 33
 * Actions émises : inventory.select { slot, itemId }, inventory.forge.open { slot },
 *   inventory.equip { slot }, inventory.unequip { slot }, journal.open { vue }, close.
 */
(function () {
  'use strict';

  var doc = document;
  var tw = window.tideworn || null;
  var DATA = window.TIDEWORN_DEMO_DATA || { player: {}, items: [], classes: [], i18n: {} };
  var SVG_NS = ['http', ':', '//', 'www.w3.org/2000/svg'].join('');

  var CAPACITE = 45;
  var GRILLE_SIZE = 27;
  var HOTBAR_START = 36;
  var HOTBAR_SIZE = 9;
  var FORGE_MAX = 15;

  var RAR_LIB = { common: 'Commun', uncommon: 'Peu commun', rare: 'Rare', epic: 'Épique', legendary: 'Légendaire' };
  var RAR_COL = { common: '#B6C2D1', uncommon: '#56D68A', rare: '#4E9FFF', epic: '#B07CFF', legendary: '#FF9A3D' };
  var TYPE_LIB = { arme: 'Arme', armure: 'Armure', relique: 'Relique', pierre: 'Pierre de forge', butin: 'Butin', outil: 'Outil' };
  /* Pictos SVG inline par type d’objet (aucune image bitmap). */
  var PICTO_PATHS = {
    arme: ['M5 19 L17 7', 'M15 5 L19 5 L19 9', 'M7 13 L11 17', 'M4 20 L7 17'],
    armure: ['M12 3 L20 6 V12 C20 16 16 20 12 21 C8 20 4 16 4 12 V6 Z', 'M12 6 V18', 'M8 11 H16'],
    relique: ['M12 6 A6.5 6.5 0 1 0 12.01 6', 'M12 9.5 A2.5 2.5 0 1 0 12.01 9.5', 'M12 14 V19', 'M9 19 H15', 'M8 4 L12 6 L16 4'],
    pierre: ['M12 3 L21 12 L12 21 L3 12 Z', 'M12 7.5 L16.5 12 L12 16.5 L7.5 12 Z'],
    butin: ['M4 13 L19 13 L21 19 L6 19 Z', 'M9 13 L10 8 L18 8 L19 13', 'M10.5 16 H15'],
    outil: ['M9 3 H15', 'M10 3 V8 L5 18 C4 20 6 21 12 21 C18 21 20 20 19 18 L14 8 V3', 'M7.5 15 H16.5', 'M12 11 V12']
  };

  var SLOTS_ARMURE = [
    { cle: 'casque', lib: 'Casque' },
    { cle: 'plastron', lib: 'Plastron' },
    { cle: 'jambieres', lib: 'Jambières' },
    { cle: 'bottes', lib: 'Bottes' }
  ];
  var SLOTS_EQUIP = [
    { cle: 'arme', lib: 'Arme', picto: 'arme' },
    { cle: 'arme_specialite', lib: 'Arme de spécialité', picto: 'arme' },
    { cle: 'acces', lib: 'Accessoire', picto: 'relique' }
  ];
  var LIB_SLOT = {
    casque: 'Casque', plastron: 'Plastron', jambieres: 'Jambières', bottes: 'Bottes',
    arme: 'Arme', arme_specialite: 'Arme de spécialité', acces: 'Accessoire'
  };
  var EQUIP_INDEX = { arme: 27, arme_specialite: 28, acces: 29, casque: 30, plastron: 31, jambieres: 32, bottes: 33 };
  var INDEX_EQUIP = { 27: 'arme', 28: 'arme_specialite', 29: 'acces', 30: 'casque', 31: 'plastron', 32: 'jambieres', 33: 'bottes' };

  var GRID_KEYS = [];
  var HOTBAR_KEYS = [];
  var ARMURE_KEYS = [];
  var EQUIP_KEYS = [];
  var i;
  for (i = 0; i < GRILLE_SIZE; i++) GRID_KEYS.push('g-' + i);
  for (i = 0; i < HOTBAR_SIZE; i++) HOTBAR_KEYS.push('h-' + i);
  for (i = 0; i < SLOTS_ARMURE.length; i++) ARMURE_KEYS.push('e-' + SLOTS_ARMURE[i].cle);
  for (i = 0; i < SLOTS_EQUIP.length; i++) EQUIP_KEYS.push('e-' + SLOTS_EQUIP[i].cle);

  var IS_DEMO = !tw || typeof tw.isDemo !== 'function' || tw.isDemo();

  var CATALOG = {};
  var forgeNiveaux = {};

  var model = {
    mode: IS_DEMO ? 'demo' : 'host',
    player: null,
    stats: null,
    slots: [],
    equipement: {},
    selection: null,
    demo: null,
    roving: { grille: 'g-0', barre: 'h-0', armure: 'e-casque', equip: 'e-arme' },
    menuKey: null,
    menuTarget: null,
    pendingAck: null,
    modeForce: '',
    toastTimer: null
  };

  /* ---------- Utilitaires ---------- */
  function byId(id) { return doc.getElementById(id); }
  function clear(node) { if (!node) return; while (node.firstChild) node.removeChild(node.firstChild); }
  function el(tag, cls, text) {
    var n = doc.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = String(text);
    return n;
  }
  function clone(v) { try { return JSON.parse(JSON.stringify(v)); } catch (e) { return v; } }
  function fmtNb(n) {
    var v = Math.round(Number(n) || 0);
    return String(v).replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f');
  }
  function fmtDegats(v) {
    var r = Math.round(Number(v) * 10) / 10;
    if (!isFinite(r)) return '';
    if (Math.abs(r - Math.round(r)) < 0.0001) return String(Math.round(r));
    return String(r).replace('.', ',');
  }
  function numOrNull(v) {
    if (v == null || v === '') return null;
    var n = Number(v);
    return isFinite(n) ? n : null;
  }
  function pctBonus(v) {
    if (v == null) return 0;
    if (typeof v === 'number') return isFinite(v) ? v : 0;
    var m = /([+-]?\s*[0-9]+(?:[.,][0-9]+)?)/.exec(String(v));
    if (!m) return 0;
    var n = parseFloat(m[1].replace(/\s+/g, '').replace(',', '.'));
    return isFinite(n) ? n : 0;
  }
  function joinParts(parts) {
    var out = [];
    for (var k = 0; k < parts.length; k++) if (parts[k]) out.push(String(parts[k]));
    return out.join(' · ');
  }
  function baseId(id) {
    var s = String(id == null ? '' : id);
    var c = s.indexOf(':');
    if (c >= 0) s = s.slice(c + 1);
    return s.toLowerCase().replace(/[^a-z0-9_]/g, '_');
  }
  function normalizeRarete(r) {
    var s = String(r == null ? '' : r).trim().toLowerCase();
    if (!s) return 'common';
    if (s === 'commune') return 'common';
    if (s === 'peu_commune' || s === 'peu-commune' || s === 'peucommune') return 'uncommon';
    if (s === 'epique' || s === 'épique') return 'epic';
    if (s === 'legendaire' || s === 'légendaire') return 'legendary';
    return s;
  }
  function rarityLabel(r) { return RAR_LIB[r] || r || ''; }
  function rarityColor(r) { return RAR_COL[r] || '#EAF0F8'; }
  function typeLabel(t) { return TYPE_LIB[t] || t || ''; }
  function capitalizeLabel(s) {
    var t = String(s || '').trim().replace(/_/g, ' ');
    if (t && t === t.toUpperCase()) t = t.toLowerCase();
    if (!t) return '';
    return t.charAt(0).toUpperCase() + t.slice(1);
  }
  function resolveKey(key) {
    if (!key) return '';
    if (tw && typeof tw.i18n === 'function') {
      try {
        var txt = tw.i18n(key);
        if (txt) return String(txt);
      } catch (e) { /* tolérant */ }
    }
    return String(key);
  }

  /* ---------- Mise à l’échelle grand écran (2560+ en scale=1.000) ----------
   * Sous ~1750 px CSS utiles, la page paraissait minuscule sur un écran
   * 2560×1440 (marges latérales et vide vertical). On applique un zoom CSS
   * proportionnel au body (WebKit/UJR le gère), borné en largeur et en
   * hauteur pour ne pas créer de défilement vertical inutile. */
  var ZOOM_SEUIL = 2000;
  var ZOOM_LARGEUR_BASE = 1750;
  var ZOOM_MIN = 1.1;
  var ZOOM_MAX = 1.6;
  var ZOOM_HAUTEUR_MIN = 840;
  var zoomEtat = { facteur: 1, echelleRect: 1 };

  function mesurerEchelleRect() {
    if (zoomEtat.facteur <= 1) return 1;
    var sonde = byId('inv-sonde-zoom');
    if (!sonde) {
      sonde = doc.createElement('div');
      sonde.id = 'inv-sonde-zoom';
      sonde.setAttribute('aria-hidden', 'true');
      sonde.style.position = 'absolute';
      sonde.style.left = '0';
      sonde.style.top = '0';
      sonde.style.width = '100px';
      sonde.style.height = '100px';
      sonde.style.visibility = 'hidden';
      sonde.style.pointerEvents = 'none';
      if (doc.body) doc.body.appendChild(sonde);
    }
    var largeur = 0;
    try { largeur = sonde.getBoundingClientRect().width; } catch (e) { largeur = 0; }
    var echelle = largeur / 100;
    if (isFinite(echelle) && echelle > 0.5 && echelle < 3) return echelle;
    return zoomEtat.facteur;
  }

  function appliquerZoom() {
    var w = window.innerWidth || (doc.documentElement ? doc.documentElement.clientWidth : 0) || 0;
    var h = window.innerHeight || (doc.documentElement ? doc.documentElement.clientHeight : 0) || 0;
    var z = 1;
    if (w >= ZOOM_SEUIL && doc.body) {
      z = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, w / ZOOM_LARGEUR_BASE));
      if (h > 0) {
        var zHauteur = h / ZOOM_HAUTEUR_MIN;
        if (zHauteur < z) z = zHauteur;
      }
      if (z < 1.02) z = 1;
      z = Math.round(z * 1000) / 1000;
    }
    zoomEtat.facteur = z;
    var root = doc.documentElement;
    var body = doc.body;
    if (z > 1) {
      if (root && root.classList) root.classList.add('inv-zoom');
      if (body && body.style && typeof body.style.setProperty === 'function') {
        body.style.setProperty('zoom', z.toFixed(3));
      }
      zoomEtat.echelleRect = mesurerEchelleRect();
    } else {
      if (root && root.classList) root.classList.remove('inv-zoom');
      if (body && body.style && typeof body.style.removeProperty === 'function') {
        body.style.removeProperty('zoom');
      }
      var sonde = byId('inv-sonde-zoom');
      if (sonde && sonde.parentNode) sonde.parentNode.removeChild(sonde);
      zoomEtat.echelleRect = 1;
    }
  }

  function vueLocale() {
    var z = zoomEtat.facteur > 1 ? zoomEtat.facteur : 1;
    var w = window.innerWidth || (doc.documentElement ? doc.documentElement.clientWidth : 0) || 0;
    var h = window.innerHeight || (doc.documentElement ? doc.documentElement.clientHeight : 0) || 0;
    return { largeur: w / z, hauteur: h / z };
  }

  /* Convertit un DOMRect (repère viewport, éventuellement multiplié par le
     zoom) vers les pixels locaux utilisés par style.left/top des calques fixes. */
  function rectVersLocal(r) {
    var s = zoomEtat.echelleRect > 0 ? zoomEtat.echelleRect : 1;
    var w = r.width != null ? r.width : (r.right - r.left);
    var h = r.height != null ? r.height : (r.bottom - r.top);
    return {
      left: r.left / s,
      top: r.top / s,
      width: w / s,
      height: h / s,
      right: (r.left + w) / s,
      bottom: (r.top + h) / s
    };
  }

  /* ---------- Catalogue des objets (définitions statiques d’affichage) ---------- */
  var DEGATS_FIXES = { epee_ecume: 8, hache_des_quais: 11, couteau_de_quai: 5 };

  function splitPrimitive(prim) {
    var text = String(prim == null ? '' : prim).trim();
    var m = /^(.+?)\s+[—–-]\s+(.+)$/.exec(text);
    if (!m) return { head: '', rest: text };
    return { head: m[1].trim(), rest: m[2].trim() };
  }
  function degatsOf(id, primitive) {
    if (DEGATS_FIXES[id] != null) return DEGATS_FIXES[id];
    var prim = String(primitive || '');
    if (/aucun dégât/i.test(prim)) return null;
    var m = /([0-9]+(?:[.,][0-9]+)?)\s*PV/.exec(prim);
    if (!m) return null;
    var v = parseFloat(m[1].replace(',', '.'));
    return isFinite(v) ? v : null;
  }
  function ligneArme(primitive) {
    var p = splitPrimitive(primitive);
    if (!p.rest) return '';
    var rest = p.rest.replace(/\bPV\b/g, 'dégâts');
    var head = capitalizeLabel(p.head);
    return head ? head + ' — ' + rest : rest;
  }
  function ligneRelique(primitive) {
    var p = splitPrimitive(primitive);
    if (!p.rest) return '';
    var rest = p.rest;
    return rest.charAt(0).toUpperCase() + rest.slice(1);
  }
  function deriveDef(it) {
    var stats = it.stats && typeof it.stats === 'object' ? it.stats : {};
    var attaque = it.attaque && typeof it.attaque === 'object' ? it.attaque : null;
    var type = it.type || 'butin';
    var def = {
      id: it.id,
      baseId: baseId(it.id),
      nom: it.nom || it.id,
      rarete: normalizeRarete(it.rarete),
      type: type,
      lore: Array.isArray(it.lore) && it.lore.length ? String(it.lore[0]) : '',
      degats: null,
      armure: null,
      robustesse: null,
      durabilite: null,
      slotArmure: null,
      resume: '',
      ligne: ''
    };
    if (type === 'arme') {
      def.degats = degatsOf(it.id, stats.primitive);
      def.resume = def.degats != null ? 'Dégâts ' + fmtDegats(def.degats) : '';
      def.ligne = ligneArme(stats.primitive);
    } else if (type === 'armure') {
      var parts = [];
      if (stats.armure != null) parts.push('Armure ' + fmtNb(stats.armure));
      if (stats.robustesse != null) parts.push('Robustesse ' + fmtNb(stats.robustesse));
      if (stats.durabilite != null) parts.push('Durabilité ' + fmtNb(stats.durabilite));
      def.resume = parts.join(' · ');
      def.slotArmure = stats.slot || null;
      def.armure = stats.armure != null ? Number(stats.armure) : null;
      def.robustesse = stats.robustesse != null ? Number(stats.robustesse) : null;
      def.durabilite = stats.durabilite != null ? Number(stats.durabilite) : null;
      if (stats.slot && LIB_SLOT[stats.slot]) def.slotArmure = stats.slot;
    } else if (type === 'relique') {
      def.resume = attaque && attaque.nom ? String(attaque.nom) : '';
      def.ligne = ligneRelique(stats.primitive);
    }
    return def;
  }
  function addPierreDef(id, nom, rarete, resume, lore) {
    CATALOG[id] = {
      id: id, baseId: id, nom: nom, rarete: rarete, type: 'pierre',
      lore: lore, degats: null, armure: null, robustesse: null, durabilite: null,
      slotArmure: null, resume: resume, ligne: ''
    };
  }
  function buildCatalog() {
    var items = Array.isArray(DATA.items) ? DATA.items : [];
    for (var n = 0; n < items.length; n++) {
      var it = items[n];
      if (!it || !it.id) continue;
      if (/^pierre_forge_/.test(it.id)) continue;
      CATALOG[it.id] = deriveDef(it);
    }
    addPierreDef('pierre_forge_commune', 'Pierre de forge commune', 'common', '+10 % de réussite', 'Éclat de grès veiné ramassé sur les quais.');
    addPierreDef('pierre_forge_rare', 'Pierre de forge rare', 'rare', '+20 % de réussite', 'Cristal bleu pâle pris dans le sel des brisants.');
    addPierreDef('pierre_forge_epique', 'Pierre de forge épique', 'epic', '+35 % de réussite · protection', 'Gemme violette où dort une étincelle de forge ancienne.');
    addPierreDef('pierre_forge_legendaire', 'Pierre de forge légendaire', 'legendary', '+50 % de réussite · protection', 'Or fondu au cœur du phare, jamais refroidi.');
    // Compléments maquette B (objets de démonstration absents ou partiels dans data.js).
    var completes = {
      epee_ecume: { degats: 8 },
      hache_des_quais: { degats: 11 },
      couteau_de_quai: { degats: 5 }
    };
    for (var id in completes) {
      if (!Object.prototype.hasOwnProperty.call(completes, id) || !CATALOG[id]) continue;
      var c = completes[id];
      if (c.degats != null) {
        CATALOG[id].degats = c.degats;
        CATALOG[id].resume = 'Dégâts ' + fmtDegats(c.degats);
      }
    }
    // Garde-fous : les 22 objets de la maquette B restent affichables même si data.js évolue.
    var secours = [
      ['epee_ecume', 'Épée d’écume', 'common', 'arme'],
      ['hache_des_quais', 'Hache des quais', 'uncommon', 'arme'],
      ['couteau_de_quai', 'Couteau de quai', 'common', 'arme'],
      ['casque_ecume', 'Casque d’écume', 'common', 'armure'],
      ['plastron_ecume', 'Plastron d’écume', 'uncommon', 'armure'],
      ['jambieres_ecume', 'Jambières d’écume', 'uncommon', 'armure'],
      ['bottes_ecume', 'Bottes d’écume', 'common', 'armure'],
      ['casque_abysses', 'Casque des abysses', 'rare', 'armure'],
      ['bottes_abysses', 'Bottes des abysses', 'rare', 'armure'],
      ['orbe_des_marees', 'Orbe des marées', 'rare', 'relique'],
      ['caisse_engloutie', 'Caisse engloutie', 'epic', 'butin'],
      ['lanterne', 'Lanterne', 'uncommon', 'butin'],
      ['corde_chanvre', 'Corde de chanvre', 'common', 'butin'],
      ['carte_marees', 'Carte des marées', 'rare', 'butin'],
      ['torche', 'Torche', 'common', 'butin'],
      ['pain', 'Pain', 'common', 'butin'],
      ['crochet_quai', 'Crochet de quai', 'common', 'butin'],
      ['lampe_huile', 'Lampe à huile', 'common', 'butin']
    ];
    for (var s = 0; s < secours.length; s++) {
      var row = secours[s];
      if (!CATALOG[row[0]]) {
        CATALOG[row[0]] = {
          id: row[0], baseId: row[0], nom: row[1], rarete: row[2], type: row[3],
          lore: '', degats: null, armure: null, robustesse: null, durabilite: null,
          slotArmure: null, resume: '', ligne: ''
        };
      }
    }
  }

  function defOf(item) {
    if (!item) return null;
    var rawId = String(item.itemId || item.id || '');
    var base = baseId(rawId);
    var cat = CATALOG[rawId] || CATALOG[base] || null;
    var type = item.type || (cat ? cat.type : 'butin');
    if (cat && cat.type && (!item.type || item.type === 'butin')) type = cat.type;
    var rarete = normalizeRarete(item.rarete || (cat ? cat.rarete : 'common'));
    var def = {
      id: rawId,
      baseId: base,
      nom: item.nom || (cat ? cat.nom : rawId),
      rarete: rarete,
      type: type,
      lore: item.lore || (cat ? cat.lore : ''),
      resume: item.resume || (cat ? cat.resume : ''),
      ligne: item.ligne || (cat ? cat.ligne : ''),
      degats: item.degats != null ? Number(item.degats) : (cat ? cat.degats : null),
      armure: cat ? cat.armure : null,
      robustesse: cat ? cat.robustesse : null,
      durabilite: cat ? cat.durabilite : null,
      slotArmure: item.slotArmure || (cat ? cat.slotArmure : null)
    };
    if (type === 'arme' && item.degats != null && !item.resume) def.resume = 'Dégâts ' + fmtDegats(item.degats);
    return def;
  }
  function forgeable(def) { return !!def && (def.type === 'arme' || def.type === 'armure'); }
  function equipTarget(def) {
    if (!def) return null;
    if (def.type === 'armure') return def.slotArmure || null;
    if (def.type === 'arme') return 'arme';
    if (def.type === 'relique') return 'acces';
    return null;
  }
  function pictoObjet(type, cls) {
    var paths = PICTO_PATHS[type] || PICTO_PATHS.butin;
    var svg = doc.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('class', cls || 'objet-img');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.7');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    for (var n = 0; n < paths.length; n++) {
      var p = doc.createElementNS(SVG_NS, 'path');
      p.setAttribute('d', paths[n]);
      svg.appendChild(p);
    }
    return svg;
  }

  /* ---------- Mapping clé <-> index de page ---------- */
  function slotIndexFromKey(key) {
    if (!key) return -1;
    if (key.indexOf('g-') === 0) {
      var gi = parseInt(key.slice(2), 10);
      return isNaN(gi) ? -1 : gi;
    }
    if (key.indexOf('h-') === 0) {
      var hi = parseInt(key.slice(2), 10);
      return isNaN(hi) ? -1 : HOTBAR_START + hi;
    }
    if (key.indexOf('e-') === 0) {
      var cle = key.slice(2);
      return EQUIP_INDEX[cle] != null ? EQUIP_INDEX[cle] : -1;
    }
    return -1;
  }
  function keyFromIndex(index) {
    if (index == null) return null;
    var n = Number(index);
    if (!isFinite(n)) return null;
    if (n >= 0 && n < GRILLE_SIZE) return 'g-' + n;
    if (n >= HOTBAR_START && n < HOTBAR_START + HOTBAR_SIZE) return 'h-' + (n - HOTBAR_START);
    if (INDEX_EQUIP[n]) return 'e-' + INDEX_EQUIP[n];
    return null;
  }
  function isEquipKey(key) { return !!key && key.indexOf('e-') === 0; }
  function groupOf(key) {
    if (key.indexOf('g-') === 0) return 'grille';
    if (key.indexOf('h-') === 0) return 'barre';
    if (key === 'e-arme' || key === 'e-arme_specialite' || key === 'e-acces') return 'equip';
    return 'armure';
  }
  function groupKeys(group) {
    if (group === 'grille') return GRID_KEYS;
    if (group === 'barre') return HOTBAR_KEYS;
    if (group === 'equip') return EQUIP_KEYS;
    return ARMURE_KEYS;
  }
  function slotAriaBase(key) {
    if (key.indexOf('g-') === 0) return 'Emplacement ' + (parseInt(key.slice(2), 10) + 1);
    if (key.indexOf('h-') === 0) return 'Barre rapide ' + (parseInt(key.slice(2), 10) + 1);
    return 'Équipement — ' + (LIB_SLOT[key.slice(2)] || key.slice(2));
  }

  /* ---------- État de démonstration (maquette B) ---------- */
  function demoInitial() {
    var grille = [];
    var hotbar = [];
    var g, h;
    for (g = 0; g < GRILLE_SIZE; g++) grille.push(null);
    for (h = 0; h < HOTBAR_SIZE; h++) hotbar.push(null);
    grille[0] = { id: 'epee_ecume', q: 1 };
    grille[1] = { id: 'casque_abysses', q: 1 };
    grille[2] = { id: 'bottes_abysses', q: 1 };
    grille[3] = { id: 'pierre_forge_rare', q: 5 };
    grille[4] = { id: 'pierre_forge_epique', q: 3 };
    grille[5] = { id: 'pierre_forge_legendaire', q: 1 };
    grille[6] = { id: 'orbe_des_marees', q: 1 };
    grille[9] = { id: 'caisse_engloutie', q: 1 };
    grille[10] = { id: 'lanterne', q: 1 };
    grille[11] = { id: 'corde_chanvre', q: 2 };
    grille[12] = { id: 'carte_marees', q: 1 };
    grille[18] = { id: 'torche', q: 12 };
    hotbar[0] = { id: 'pain', q: 3 };
    hotbar[1] = { id: 'pierre_forge_commune', q: 8 };
    hotbar[2] = { id: 'crochet_quai', q: 1 };
    hotbar[3] = { id: 'lampe_huile', q: 1 };
    return {
      grille: grille,
      hotbar: hotbar,
      equip: {
        casque: 'casque_ecume',
        plastron: 'plastron_ecume',
        jambieres: 'jambieres_ecume',
        bottes: 'bottes_ecume',
        arme: 'hache_des_quais',
        arme_specialite: 'couteau_de_quai',
        acces: null
      }
    };
  }
  function clearDemo() {
    if (!model.demo) return;
    var g, h, k;
    for (g = 0; g < GRILLE_SIZE; g++) model.demo.grille[g] = null;
    for (h = 0; h < HOTBAR_SIZE; h++) model.demo.hotbar[h] = null;
    for (k in model.demo.equip) {
      if (Object.prototype.hasOwnProperty.call(model.demo.equip, k)) model.demo.equip[k] = null;
    }
  }

  /* ---------- Accès unifié aux cases ---------- */
  function emptyHostSlots() {
    var out = [];
    for (var n = 0; n < CAPACITE; n++) out.push(null);
    return out;
  }
  function getItem(key) {
    if (!key) return null;
    if (model.mode === 'demo') {
      var d = model.demo;
      if (!d) return null;
      if (key.indexOf('g-') === 0) {
        var g = d.grille[parseInt(key.slice(2), 10)];
        return g ? { itemId: g.id, quantite: g.q || 1 } : null;
      }
      if (key.indexOf('h-') === 0) {
        var h = d.hotbar[parseInt(key.slice(2), 10)];
        return h ? { itemId: h.id, quantite: h.q || 1 } : null;
      }
      var eid = d.equip[key.slice(2)];
      return eid ? { itemId: eid, quantite: 1 } : null;
    }
    if (isEquipKey(key)) {
      var e = model.equipement[key.slice(2)];
      return e || null;
    }
    var index = slotIndexFromKey(key);
    if (index < 0 || index >= CAPACITE) return null;
    return model.slots[index] || null;
  }
  function setDemoBag(key, id, q) {
    var d = model.demo;
    if (!d || !key) return;
    var n = parseInt(key.slice(2), 10);
    var cell = (id && q > 0) ? { id: id, q: q } : null;
    if (key.indexOf('g-') === 0) d.grille[n] = cell;
    else if (key.indexOf('h-') === 0) d.hotbar[n] = cell;
  }
  function findEmptyBagSlot() {
    if (!model.demo) return null;
    var n;
    for (n = 0; n < GRILLE_SIZE; n++) if (!model.demo.grille[n]) return { key: 'g-' + n };
    for (n = 0; n < HOTBAR_SIZE; n++) if (!model.demo.hotbar[n]) return { key: 'h-' + n };
    return null;
  }
  function itemCount() {
    var count = 0;
    var n;
    if (model.mode === 'demo') {
      if (!model.demo) return 0;
      for (n = 0; n < GRILLE_SIZE; n++) if (model.demo.grille[n]) count++;
      for (n = 0; n < HOTBAR_SIZE; n++) if (model.demo.hotbar[n]) count++;
      return count;
    }
    for (n = 0; n < GRILLE_SIZE; n++) if (model.slots[n]) count++;
    for (n = HOTBAR_START; n < HOTBAR_START + HOTBAR_SIZE; n++) if (model.slots[n]) count++;
    return count;
  }
  function isSelected(key) {
    if (model.selection == null) return false;
    var index = slotIndexFromKey(key);
    return index === model.selection;
  }
  function normalizeSelection() {
    if (model.selection == null) return;
    var key = keyFromIndex(model.selection);
    if (!key || !getItem(key)) model.selection = null;
  }

  /* ---------- Rendu : statistiques ---------- */
  function classNameOf(id) {
    if (!id) return '';
    var classes = Array.isArray(DATA.classes) ? DATA.classes : [];
    for (var c = 0; c < classes.length; c++) {
      var cl = classes[c];
      if (cl && (cl.id === id || cl.id === 'tideworn:' + id)) return cl.nom || cl.label || String(id);
    }
    return String(id);
  }
  function setStatVal(id, value, unit) {
    var node = byId(id);
    if (!node) return;
    clear(node);
    node.appendChild(doc.createTextNode(value == null || value === '' ? '—' : String(value)));
    if (unit) {
      node.appendChild(doc.createTextNode(' '));
      var small = el('small', null, unit);
      node.appendChild(small);
    }
  }
  function setGauge(id, cur, max) {
    var node = byId(id);
    if (!node) return;
    var pct = 0;
    var c = numOrNull(cur);
    var m = numOrNull(max);
    if (c != null && m != null && m > 0) pct = Math.max(0, Math.min(100, (c / m) * 100));
    node.style.width = pct.toFixed(1) + '%';
  }
  function setSub(id, text) {
    var node = byId(id);
    if (node) node.textContent = text == null ? '' : String(text);
  }
  function setIdentity(nom, titre) {
    var a = byId('identite-nom');
    var b = byId('identite-titre');
    if (a) a.textContent = nom || '—';
    if (b) b.textContent = titre || '—';
  }
  function renderStatsDemo() {
    var p = model.player || {};
    var classeNom = classNameOf(p.classe);
    setIdentity(p.nom || '—', joinParts([p.titre, classeNom]) || '—');

    var vie = numOrNull(p.vie);
    var vieMax = numOrNull(p.vieMax);
    if (vie != null && vieMax != null) {
      setStatVal('stat-vie', fmtNb(vie) + ' / ' + fmtNb(vieMax), 'PV');
      setGauge('jauge-vie', vie, vieMax);
    } else {
      setStatVal('stat-vie', '—');
      setGauge('jauge-vie', 0, 0);
    }
    var endu = numOrNull(p.endurance);
    var enduMax = numOrNull(p.enduranceMax);
    if (endu != null && enduMax != null) {
      setStatVal('stat-endurance', fmtNb(endu) + ' / ' + fmtNb(enduMax));
      setGauge('jauge-endurance', endu, enduMax);
    } else {
      setStatVal('stat-endurance', '—');
      setGauge('jauge-endurance', 0, 0);
    }

    var armeId = model.demo && model.demo.equip ? model.demo.equip.arme : null;
    var armeDef = armeId ? CATALOG[armeId] : null;
    if (armeDef && armeDef.degats != null) {
      setStatVal('stat-degats', fmtDegats(armeDef.degats));
      setSub('stat-degats-sub', armeDef.nom);
    } else if (armeDef) {
      setStatVal('stat-degats', '—');
      setSub('stat-degats-sub', armeDef.nom);
    } else {
      setStatVal('stat-degats', '—');
      setSub('stat-degats-sub', 'aucune arme équipée');
    }

    var att = p.attributs && typeof p.attributs === 'object' ? p.attributs : {};
    var bonus = p.attributsBonus && typeof p.attributsBonus === 'object' ? p.attributsBonus : {};
    var critBase = numOrNull(att.critique);
    if (critBase != null) {
      var critBon = pctBonus(bonus.critique);
      setStatVal('stat-critique', fmtNb(critBase + critBon), '%');
      setSub('stat-critique-sub', 'base ' + fmtNb(critBase) + ' % · bonus +' + fmtNb(critBon) + ' %');
    } else {
      setStatVal('stat-critique', '—');
      setSub('stat-critique-sub', '');
    }
    var vitBase = numOrNull(att.vitesse);
    if (vitBase != null) {
      var vitBon = pctBonus(bonus.vitesse);
      setStatVal('stat-vitesse', fmtNb(vitBase + vitBon), '%');
      setSub('stat-vitesse-sub', 'base ' + fmtNb(vitBase) + ' %' + (vitBon ? ' · bonus +' + fmtNb(vitBon) + ' %' : ''));
    } else {
      setStatVal('stat-vitesse', '—');
      setSub('stat-vitesse-sub', '');
    }

    var niveau = numOrNull(p.niveau);
    var xp = numOrNull(p.xp);
    var xpMax = numOrNull(p.xpMax);
    setStatVal('stat-niveau', niveau != null ? fmtNb(niveau) : '—');
    if (xp != null && xpMax != null) {
      setSub('stat-niveau-sub', fmtNb(xp) + ' / ' + fmtNb(xpMax) + ' XP');
      setGauge('jauge-xp', xp, xpMax);
    } else {
      setSub('stat-niveau-sub', '');
      setGauge('jauge-xp', 0, 0);
    }
  }
  function renderStatsHost() {
    var st = model.stats || null;
    var p = model.player || null;
    setIdentity(p && p.nom ? String(p.nom) : '—',
      joinParts([p && p.titre ? String(p.titre) : '', st && st.classe && st.classe.nom ? String(st.classe.nom) : '']) || '—');

    var vie = st ? numOrNull(st.vie) : null;
    var vieMax = st ? numOrNull(st.vieMax) : null;
    if (vie != null && vieMax != null) {
      setStatVal('stat-vie', fmtNb(vie) + ' / ' + fmtNb(vieMax), 'PV');
      setGauge('jauge-vie', vie, vieMax);
    } else {
      setStatVal('stat-vie', '—');
      setGauge('jauge-vie', 0, 0);
    }
    var endu = st ? numOrNull(st.endurance) : null;
    var enduMax = st ? numOrNull(st.enduranceMax) : null;
    if (endu != null && enduMax != null) {
      setStatVal('stat-endurance', fmtNb(endu) + ' / ' + fmtNb(enduMax));
      setGauge('jauge-endurance', endu, enduMax);
    } else {
      setStatVal('stat-endurance', '—');
      setGauge('jauge-endurance', 0, 0);
    }
    if (st) {
      var deg = numOrNull(st.degats);
      if (deg != null) setStatVal('stat-degats', fmtDegats(deg));
      else setStatVal('stat-degats', '—');
      setSub('stat-degats-sub', st.arme ? String(st.arme) : 'aucune arme équipée');
    } else {
      setStatVal('stat-degats', '—');
      setSub('stat-degats-sub', '');
    }
    var crit = st ? numOrNull(st.critique) : null;
    if (crit != null) {
      setStatVal('stat-critique', fmtNb(crit), '%');
      setSub('stat-critique-sub', st.critiqueSub ? String(st.critiqueSub) : '');
    } else {
      setStatVal('stat-critique', '—');
      setSub('stat-critique-sub', '');
    }
    var vit = st ? numOrNull(st.vitesse) : null;
    if (vit != null) {
      setStatVal('stat-vitesse', fmtNb(vit), '%');
      setSub('stat-vitesse-sub', st.vitesseSub ? String(st.vitesseSub) : '');
    } else {
      setStatVal('stat-vitesse', '—');
      setSub('stat-vitesse-sub', '');
    }
    var niveau = st && st.niveau != null ? numOrNull(st.niveau) : (p ? numOrNull(p.niveau) : null);
    var xp = st && st.xp != null ? numOrNull(st.xp) : (p ? numOrNull(p.xp) : null);
    var xpMax = st && st.xpMax != null ? numOrNull(st.xpMax) : (p ? numOrNull(p.xpMax) : null);
    setStatVal('stat-niveau', niveau != null ? fmtNb(niveau) : '—');
    if (xp != null && xpMax != null) {
      setSub('stat-niveau-sub', fmtNb(xp) + ' / ' + fmtNb(xpMax) + ' XP');
      setGauge('jauge-xp', xp, xpMax);
    } else {
      setSub('stat-niveau-sub', '');
      setGauge('jauge-xp', 0, 0);
    }
  }
  function renderStats() {
    if (model.mode === 'demo') renderStatsDemo();
    else renderStatsHost();
  }
  function renderCompteur() {
    var node = byId('compteur-nb');
    if (node) node.textContent = String(itemCount());
  }

  /* ---------- Rendu : cases ---------- */
  function buildSlot(key, opts) {
    opts = opts || {};
    var item = getItem(key);
    var def = item ? defOf(item) : null;
    var equip = isEquipKey(key);
    var btn = doc.createElement('button');
    btn.type = 'button';
    btn.className = 'slot' + (item ? '' : ' vide') + (equip ? ' slot--equip' : '');
    if (isSelected(key) || model.menuKey === key) btn.classList.add('actif');
    btn.setAttribute('data-slot', key);
    btn.setAttribute('data-index', String(slotIndexFromKey(key)));
    btn.id = 'slot-' + key;
    btn.tabIndex = -1;
    var ariaBase = slotAriaBase(key);
    if (item && def) {
      var q = Number(item.quantite != null ? item.quantite : (item.q != null ? item.q : 1));
      if (!isFinite(q) || q < 1) q = 1;
      btn.setAttribute('data-id', String(item.itemId || def.id));
      btn.setAttribute('data-rarete', def.rarete);
      var label = ariaBase + ' — ' + def.nom + ' — ' + rarityLabel(def.rarete) + ' — ' + typeLabel(def.type);
      if (q > 1) label += ' — ×' + fmtNb(q);
      if (equip) label += ' — équipé';
      btn.setAttribute('aria-label', label);

      btn.appendChild(pictoObjet(def.type, 'objet-img'));

      if (q > 1) {
        var qte = el('span', 'qte', '×' + fmtNb(q));
        qte.setAttribute('aria-hidden', 'true');
        btn.appendChild(qte);
      }
      if (equip) {
        var marque = el('span', 'marque-equipe');
        marque.setAttribute('aria-hidden', 'true');
        btn.appendChild(marque);
      }
    } else {
      btn.setAttribute('aria-label', ariaBase + ' — vide');
      if (opts.picto) btn.appendChild(pictoObjet(opts.picto, 'picto-vide'));
    }
    return btn;
  }
  function renderColumn(containerId, slots, pictoDefaut) {
    var box = byId(containerId);
    if (!box) return;
    clear(box);
    for (var s = 0; s < slots.length; s++) {
      var slot = slots[s];
      var key = 'e-' + slot.cle;
      var unit = el('div', 'slot-unite');
      unit.appendChild(buildSlot(key, { picto: slot.picto || pictoDefaut }));
      var leg = el('span', 'slot-legende');
      leg.appendChild(el('span', 'slot-nom', slot.lib));
      var occupied = !!getItem(key);
      leg.appendChild(el('span', 'slot-etat' + (occupied ? '' : ' vide'), occupied ? 'Équipé' : 'Vide'));
      unit.appendChild(leg);
      box.appendChild(unit);
    }
  }
  function renderSlots() {
    var grille = byId('grille');
    if (grille) {
      clear(grille);
      for (var g = 0; g < GRILLE_SIZE; g++) grille.appendChild(buildSlot('g-' + g));
    }
    var hotbar = byId('barre-rapide');
    if (hotbar) {
      clear(hotbar);
      for (var h = 0; h < HOTBAR_SIZE; h++) hotbar.appendChild(buildSlot('h-' + h));
    }
    renderColumn('colonne-armure', SLOTS_ARMURE, 'armure');
    renderColumn('colonne-equip', SLOTS_EQUIP, 'arme');
  }
  function applyRoving() {
    var groups = ['grille', 'barre', 'armure', 'equip'];
    for (var g = 0; g < groups.length; g++) {
      var group = groups[g];
      var keys = groupKeys(group);
      var stored = model.roving[group];
      var tabbable = null;
      if (stored && keys.indexOf(stored) !== -1 && getItem(stored)) tabbable = stored;
      if (!tabbable) {
        for (var k = 0; k < keys.length; k++) {
          if (getItem(keys[k])) { tabbable = keys[k]; break; }
        }
      }
      if (tabbable) model.roving[group] = tabbable;
      for (var n = 0; n < keys.length; n++) {
        var btn = byId('slot-' + keys[n]);
        if (btn) btn.tabIndex = (keys[n] === tabbable) ? 0 : -1;
      }
    }
  }
  function applyRovingForKey(key) {
    var group = groupOf(key);
    model.roving[group] = key;
    var keys = groupKeys(group);
    for (var n = 0; n < keys.length; n++) {
      var btn = byId('slot-' + keys[n]);
      if (btn) btn.tabIndex = (keys[n] === key) ? 0 : -1;
    }
  }
  function syncActiveClasses() {
    var nodes = doc.querySelectorAll ? doc.querySelectorAll('.slot') : [];
    for (var n = 0; n < nodes.length; n++) {
      var k = nodes[n].getAttribute('data-slot');
      var on = isSelected(k) || model.menuKey === k;
      if (on) nodes[n].classList.add('actif');
      else nodes[n].classList.remove('actif');
    }
  }

  /* ---------- Rendu global ---------- */
  function renderAll() {
    normalizeSelection();
    if (model.menuKey) closeMenu(false, true);
    hideTooltip();
    var active = doc.activeElement;
    var activeKey = active && active.getAttribute ? active.getAttribute('data-slot') : null;
    renderStats();
    renderCompteur();
    renderSlots();
    applyRoving();
    if (activeKey) {
      var back = byId('slot-' + activeKey);
      if (back) {
        try { back.focus(); } catch (e) { /* tolérant */ }
      }
    }
  }

  /* ---------- Retour / toast ---------- */
  function setRetour(text) {
    var node = byId('retour');
    if (node) node.textContent = text == null ? '' : String(text);
  }
  function toast(text) {
    var node = byId('toast');
    if (!node || !text) return;
    node.textContent = String(text);
    node.hidden = false;
    if (model.toastTimer) window.clearTimeout(model.toastTimer);
    model.toastTimer = window.setTimeout(function () {
      node.hidden = true;
    }, 1900);
  }

  /* ---------- Actions (clic gauche / droit) ---------- */
  function emit(action, payload) {
    if (tw && typeof tw.emitAction === 'function') {
      try { tw.emitAction(action, payload || {}); } catch (e) { /* tolérant */ }
    }
  }
  function selectSlot(key) {
    var item = getItem(key);
    if (!item) return;
    var index = slotIndexFromKey(key);
    if (index < 0) return;
    var next = (model.selection === index) ? null : index;
    model.selection = next;
    emit('inventory.select', { slot: next, itemId: next == null ? null : (item.itemId || null) });
    renderAll();
  }
  function openJournal(vue) {
    var v = String(vue || '').trim();
    if (!v) return;
    if (model.mode === 'demo') {
      // Démo autonome : aucune page vues n'existe localement, on reste sur l'inventaire.
      var txt = resolveKey('ui.etat.indisponible') || 'Menu indisponible pour l’instant.';
      setRetour(txt);
      toast(txt);
      return;
    }
    emit('journal.open', { vue: v });
  }
  function actionForge(ctx) {
    var item = getItem(ctx.key);
    var def = item ? defOf(item) : null;
    if (!def || !forgeable(def)) {
      setRetour('Objet non forgeable.');
      toast('Objet non forgeable.');
      return;
    }
    // Hôte : le retour n'est affiché qu'à la réception de l'acquittement.
    if (model.mode === 'demo') {
      emit('inventory.forge.open', { slot: ctx.index, itemId: item.itemId || null });
      setRetour('Forge — ' + def.nom + ' : ouverture prévue à la prochaine version (démo).');
      toast('Forge : ' + def.nom + ' (démo)');
      return;
    }
    model.pendingAck = { action: 'inventory.forge.open', nom: def.nom };
    emit('inventory.forge.open', { slot: ctx.index, itemId: item.itemId || null });
  }
  function demoEquiper(key, cible) {
    var d = model.demo;
    if (!d) return;
    var item = getItem(key);
    var def = defOf(item);
    if (!item || !def) return;
    var oldId = d.equip[cible] || null;
    d.equip[cible] = item.itemId;
    var q = Number(item.quantite || 1);
    if (q > 1) {
      setDemoBag(key, item.itemId, q - 1);
      if (oldId) {
        var place = findEmptyBagSlot();
        if (place) setDemoBag(place.key, oldId, 1);
      }
    } else if (oldId) {
      setDemoBag(key, oldId, 1);
    } else {
      setDemoBag(key, null, 0);
    }
    renderAll();
    setRetour('Équipé : ' + def.nom + '.');
    toast('Équipé : ' + def.nom);
  }
  function actionEquiper(ctx) {
    var item = getItem(ctx.key);
    if (!item) {
      setRetour('Objet non possédé.');
      return;
    }
    var def = defOf(item);
    var cible = equipTarget(def);
    if (!cible) {
      setRetour('Objet non équipable.');
      return;
    }
    if (model.mode === 'demo') {
      emit('inventory.equip', { slot: ctx.index, itemId: item.itemId || null });
      demoEquiper(ctx.key, cible);
      return;
    }
    model.pendingAck = { action: 'inventory.equip', nom: def.nom };
    emit('inventory.equip', { slot: ctx.index, itemId: item.itemId || null });
  }
  function demoDesequiper(cle) {
    var d = model.demo;
    if (!d) return;
    var id = d.equip[cle];
    if (!id) return;
    var def = CATALOG[baseId(id)] || null;
    var nom = def ? def.nom : baseId(id);
    var place = findEmptyBagSlot();
    if (!place) {
      setRetour('Sac plein — impossible de déséquiper.');
      toast('Sac plein — impossible de déséquiper.');
      return;
    }
    d.equip[cle] = null;
    setDemoBag(place.key, id, 1);
    renderAll();
    setRetour('Déséquipé : ' + nom + ' — rangé dans le sac.');
    toast('Déséquipé : ' + nom);
  }
  function actionDesequiper(ctx) {
    var item = getItem(ctx.key);
    if (!item) {
      setRetour('Objet non possédé.');
      return;
    }
    var def = defOf(item);
    var nom = def ? def.nom : baseId(item.itemId);
    if (model.mode === 'demo') {
      emit('inventory.unequip', { slot: ctx.index, itemId: item.itemId || null });
      demoDesequiper(ctx.cle);
      return;
    }
    model.pendingAck = { action: 'inventory.unequip', nom: nom };
    emit('inventory.unequip', { slot: ctx.index, itemId: item.itemId || null });
  }

  /* ---------- Infobulle ---------- */
  function forgeLevelOf(item, def) {
    if (item && item.forge != null && isFinite(Number(item.forge))) return Math.max(0, Math.min(FORGE_MAX, Number(item.forge)));
    var base = baseId(def && def.id ? def.id : item && item.itemId);
    return forgeNiveaux[base] != null ? forgeNiveaux[base] : 0;
  }
  function showTooltip(slotEl) {
    if (!slotEl) return;
    var key = slotEl.getAttribute('data-slot');
    var item = getItem(key);
    if (!item) return;
    var def = defOf(item);
    if (!def) return;
    var tip = byId('infobulle');
    if (!tip) return;
    clear(tip);
    var nom = el('p', 'tip-nom', def.nom);
    nom.style.color = rarityColor(def.rarete);
    tip.appendChild(nom);
    tip.appendChild(el('p', 'tip-type', rarityLabel(def.rarete) + ' · ' + typeLabel(def.type)));
    tip.appendChild(el('div', 'tip-filet'));
    if (def.resume) tip.appendChild(el('p', 'tip-resume', def.resume));
    if (def.ligne) tip.appendChild(el('p', 'tip-ligne', def.ligne));
    if (def.lore) tip.appendChild(el('p', 'tip-lore', def.lore));
    if (forgeable(def)) {
      tip.appendChild(el('p', 'tip-forge', 'Forge +' + forgeLevelOf(item, def) + ' / +' + FORGE_MAX));
    }
    var equip = isEquipKey(key);
    var aide = '';
    if (forgeable(def)) aide = 'Clic droit — Forger, ' + (equip ? 'Déséquiper' : 'Équiper');
    else if (equip) aide = 'Clic droit — Déséquiper';
    else if (equipTarget(def)) aide = 'Clic droit — Équiper';
    if (aide) tip.appendChild(el('p', 'tip-aide', aide));
    tip.hidden = false;
    var vp = vueLocale();
    var lr = rectVersLocal(slotEl.getBoundingClientRect());
    var lt = rectVersLocal(tip.getBoundingClientRect());
    var tw2 = lt.width, th = lt.height;
    var vw = vp.largeur, vh = vp.hauteur;
    var x, y;
    if (lr.left > vw * 0.55) { x = lr.left - tw2 - 10; y = lr.top - 6; }
    else { x = lr.left; y = lr.bottom + 8; }
    x = Math.max(10, Math.min(x, vw - tw2 - 10));
    y = Math.max(10, Math.min(y, vh - th - 10));
    tip.style.left = Math.round(x) + 'px';
    tip.style.top = Math.round(y) + 'px';
  }
  function hideTooltip() {
    var tip = byId('infobulle');
    if (tip) tip.hidden = true;
    var old = doc.querySelector ? doc.querySelector('.slot.survol') : null;
    if (old) old.classList.remove('survol');
  }

  /* ---------- Menu contextuel ---------- */
  function menuIcon(kind) {
    var paths;
    if (kind === 'forger') paths = [{ d: 'M12 2.4l2 6.2 6.2 2-6.2 2-2 6.2-2-6.2-6.2-2 6.2-2z', fill: true }];
    else if (kind === 'equiper') paths = [{ d: 'M12 19V5.5M6.2 11.3L12 5.5l5.8 5.8' }];
    else if (kind === 'desequiper') paths = [{ d: 'M12 5v13.5M6.2 12.7L12 18.5l5.8-5.8' }];
    else paths = [{ d: 'M6 6l12 12M18 6L6 18' }];
    var svg = doc.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', '16');
    svg.setAttribute('height', '16');
    svg.setAttribute('fill', kind === 'forger' ? 'currentColor' : 'none');
    if (kind !== 'forger') {
      svg.setAttribute('stroke', 'currentColor');
      svg.setAttribute('stroke-width', '1.8');
      svg.setAttribute('stroke-linecap', 'round');
      svg.setAttribute('stroke-linejoin', 'round');
    }
    svg.setAttribute('aria-hidden', 'true');
    for (var n = 0; n < paths.length; n++) {
      var p = doc.createElementNS(SVG_NS, 'path');
      p.setAttribute('d', paths[n].d);
      if (paths[n].fill) {
        p.setAttribute('fill', 'currentColor');
        p.setAttribute('stroke', 'none');
      }
      svg.appendChild(p);
    }
    return svg;
  }
  function openContextMenu(key, x, y) {
    var item = getItem(key);
    if (!item) return;
    var def = defOf(item);
    if (!def) return;
    if (model.menuKey) closeMenu(false, true);
    hideTooltip();
    var equip = isEquipKey(key);
    var entries = [];
    if (forgeable(def)) entries.push({ act: 'forger', lib: 'Forger', cls: 'menu-item--forger', ico: 'forger' });
    if (equip) entries.push({ act: 'desequiper', lib: 'Déséquiper', cls: '', ico: 'desequiper' });
    else if (equipTarget(def)) entries.push({ act: 'equiper', lib: 'Équiper', cls: '', ico: 'equiper' });
    entries.push({ sep: true });
    entries.push({ act: 'fermer', lib: 'Fermer', cls: 'menu-item--fermer', ico: 'fermer' });

    var m = byId('menu-contextuel');
    if (!m) return;
    clear(m);
    var head = el('div', 'menu-entete');
    head.appendChild(el('span', 'menu-entete-nom', def.nom));
    var rar = el('span', 'menu-entete-rarete', rarityLabel(def.rarete));
    rar.style.color = rarityColor(def.rarete);
    head.appendChild(rar);
    m.appendChild(head);
    for (var n = 0; n < entries.length; n++) {
      var e = entries[n];
      if (e.sep) {
        var sep = el('div', 'menu-sep');
        sep.setAttribute('role', 'separator');
        m.appendChild(sep);
        continue;
      }
      var b = el('button', 'menu-item' + (e.cls ? ' ' + e.cls : ''));
      b.type = 'button';
      b.setAttribute('role', 'menuitem');
      b.setAttribute('data-action', e.act);
      var ic = el('span', 'ico');
      ic.setAttribute('aria-hidden', 'true');
      ic.appendChild(menuIcon(e.ico));
      b.appendChild(ic);
      b.appendChild(el('span', null, e.lib));
      m.appendChild(b);
    }
    m.hidden = false;
    model.menuKey = key;
    model.menuTarget = {
      key: key,
      index: slotIndexFromKey(key),
      cle: equip ? key.slice(2) : null,
      equip: equip,
      itemId: item.itemId || null
    };
    syncActiveClasses();
    var vp = vueLocale();
    var mr = rectVersLocal(m.getBoundingClientRect());
    var mw = mr.width, mh = mr.height;
    var vw = vp.largeur, vh = vp.hauteur;
    var px = Math.min(Math.max(8, x == null ? 8 : x), Math.max(8, vw - mw - 8));
    var py = Math.min(Math.max(8, y == null ? 8 : y), Math.max(8, vh - mh - 8));
    m.style.left = Math.round(px) + 'px';
    m.style.top = Math.round(py) + 'px';
    if (model.modeForce !== 'menu') {
      var first = m.querySelector ? m.querySelector('.menu-item') : null;
      if (first) { try { first.focus(); } catch (e2) { /* tolérant */ } }
    }
  }
  function closeMenu(restoreFocus, silent) {
    var m = byId('menu-contextuel');
    var key = model.menuKey;
    var wasOpen = !!(m && !m.hidden);
    model.menuKey = null;
    model.menuTarget = null;
    if (m) m.hidden = true;
    if (!silent) syncActiveClasses();
    if (restoreFocus && key) {
      var s = byId('slot-' + key);
      if (s) { try { s.focus(); } catch (e) { /* tolérant */ } }
    }
    return wasOpen;
  }
  function openMenuAtSlot(key) {
    var s = byId('slot-' + key);
    if (!s) return;
    var r = rectVersLocal(s.getBoundingClientRect());
    openContextMenu(key, r.left + r.width * 0.68, r.top + r.height * 0.64);
  }

  /* ---------- Navigation clavier dans les cases ---------- */
  function nextSlotKey(key, keyName) {
    if (key.indexOf('g-') === 0) {
      var gi = parseInt(key.slice(2), 10);
      if (keyName === 'Home') return 'g-0';
      if (keyName === 'End') return 'g-26';
      var col = gi % 9;
      var row = Math.floor(gi / 9);
      if (keyName === 'ArrowLeft') return col > 0 ? 'g-' + (gi - 1) : (row < SLOTS_ARMURE.length ? 'e-' + SLOTS_ARMURE[row].cle : null);
      if (keyName === 'ArrowRight') return col < 8 ? 'g-' + (gi + 1) : (row < SLOTS_EQUIP.length ? 'e-' + SLOTS_EQUIP[row].cle : null);
      if (keyName === 'ArrowUp') return row > 0 ? 'g-' + (gi - 9) : null;
      if (keyName === 'ArrowDown') return row < 2 ? 'g-' + (gi + 9) : 'h-' + col;
      return null;
    }
    if (key.indexOf('h-') === 0) {
      var hi = parseInt(key.slice(2), 10);
      if (keyName === 'Home') return 'h-0';
      if (keyName === 'End') return 'h-8';
      if (keyName === 'ArrowLeft') return hi > 0 ? 'h-' + (hi - 1) : null;
      if (keyName === 'ArrowRight') return hi < 8 ? 'h-' + (hi + 1) : null;
      if (keyName === 'ArrowUp') return 'g-' + (18 + hi);
      return null;
    }
    if (key.indexOf('e-') === 0) {
      var cle = key.slice(2);
      var a, q;
      for (a = 0; a < SLOTS_ARMURE.length; a++) {
        if (SLOTS_ARMURE[a].cle === cle) {
          if (keyName === 'ArrowUp') return a > 0 ? 'e-' + SLOTS_ARMURE[a - 1].cle : null;
          if (keyName === 'ArrowDown') return a < SLOTS_ARMURE.length - 1 ? 'e-' + SLOTS_ARMURE[a + 1].cle : null;
          if (keyName === 'ArrowRight') return 'g-' + (a * 9);
          return null;
        }
      }
      for (q = 0; q < SLOTS_EQUIP.length; q++) {
        if (SLOTS_EQUIP[q].cle === cle) {
          if (keyName === 'ArrowUp') return q > 0 ? 'e-' + SLOTS_EQUIP[q - 1].cle : null;
          if (keyName === 'ArrowDown') return q < SLOTS_EQUIP.length - 1 ? 'e-' + SLOTS_EQUIP[q + 1].cle : null;
          if (keyName === 'ArrowLeft') return 'g-' + (q * 9 + 8);
          return null;
        }
      }
    }
    return null;
  }

  /* ---------- Réception d’état / acquittements ---------- */
  function normalizeHostSlots(arr) {
    var out = emptyHostSlots();
    if (!Array.isArray(arr)) return out;
    for (var n = 0; n < CAPACITE && n < arr.length; n++) {
      var s = arr[n];
      if (!s) continue;
      if (typeof s === 'string') {
        out[n] = { itemId: s, quantite: 1, nom: '', rarete: '', type: '' };
        continue;
      }
      var id = s.itemId || s.id || '';
      if (!id) continue;
      var q = Number(s.quantite != null ? s.quantite : (s.quantity != null ? s.quantity : 1));
      out[n] = {
        itemId: String(id),
        quantite: isFinite(q) && q >= 1 ? q : 1,
        nom: s.nom || '',
        rarete: s.rarete || '',
        type: s.type || ''
      };
    }
    return out;
  }
  function normalizeHostEquip(map) {
    var out = {};
    if (!map || typeof map !== 'object') return out;
    for (var cle in map) {
      if (!Object.prototype.hasOwnProperty.call(map, cle)) continue;
      if (!LIB_SLOT[cle]) continue;
      var s = map[cle];
      if (!s) continue;
      if (typeof s === 'string') {
        out[cle] = { itemId: s, quantite: 1, nom: '', rarete: '', type: '' };
        continue;
      }
      var id = s.itemId || s.id || '';
      if (!id) continue;
      var q = Number(s.quantite != null ? s.quantite : 1);
      out[cle] = {
        itemId: String(id),
        quantite: isFinite(q) && q >= 1 ? q : 1,
        nom: s.nom || '',
        rarete: s.rarete || '',
        type: s.type || ''
      };
    }
    return out;
  }
  function applyReceived(st) {
    if (!st || typeof st !== 'object') return;
    if (model.mode === 'demo') {
      // En démo, l’état local des cases fait foi ; seul le profil peut être rafraîchi.
      if (st.player && typeof st.player === 'object') {
        model.player = clone(st.player);
        renderStats();
      }
      return;
    }
    var changed = false;
    if (Object.prototype.hasOwnProperty.call(st, 'player')) {
      model.player = st.player && typeof st.player === 'object' ? clone(st.player) : null;
      changed = true;
    }
    if (Object.prototype.hasOwnProperty.call(st, 'stats')) {
      model.stats = st.stats && typeof st.stats === 'object' ? clone(st.stats) : null;
      changed = true;
    }
    if (Array.isArray(st.slots)) {
      model.slots = normalizeHostSlots(st.slots);
      changed = true;
    }
    if (Object.prototype.hasOwnProperty.call(st, 'equipement')) {
      model.equipement = normalizeHostEquip(st.equipement);
      changed = true;
    }
    if (Object.prototype.hasOwnProperty.call(st, 'capacite')) {
      var cap = Number(st.capacite);
      if (isFinite(cap) && cap > 0) changed = true;
    }
    if (st.selection && typeof st.selection === 'object') {
      var sslot = st.selection.slot;
      model.selection = sslot == null ? null : Number(sslot);
      changed = true;
    }
    if (changed) renderAll();
  }
  function ackErrorKey(ack) {
    if (!ack) return '';
    if (ack.messageKey) return String(ack.messageKey);
    if (ack.errorKey) return String(ack.errorKey);
    if (ack.error && ack.error.messageKey) return String(ack.error.messageKey);
    if (ack.error && ack.error.errorKey) return String(ack.error.errorKey);
    return '';
  }
  function isInventoryAction(action) {
    return action === 'inventory.equip' || action === 'inventory.unequip'
      || action === 'inventory.forge.open';
  }
  function onAck(ack) {
    if (!ack || typeof ack !== 'object') return;
    var action = ack.action ? String(ack.action) : '';
    if (ack.ok === false) {
      var msg = resolveKey(ackErrorKey(ack));
      if (model.mode !== 'demo' && isInventoryAction(action)) {
        var line = 'Action pas encore disponible en jeu' + (msg ? ' : ' + msg : '.');
        setRetour(line);
        toast(line);
      } else if (msg) {
        setRetour(msg);
      }
      if (action === 'inventory.select') {
        model.selection = null;
        renderAll();
      }
      return;
    }
    // Démo : le retour local des actions est déjà géré par les fonctions démo.
    if (model.mode === 'demo') return;
    var pending = model.pendingAck;
    if (!pending || pending.action !== action) return;
    model.pendingAck = null;
    var nom = pending.nom || '';
    if (action === 'inventory.equip') {
      setRetour(nom ? 'Équipé : ' + nom + '.' : 'Équipé.');
      toast(nom ? 'Équipé : ' + nom : 'Équipé');
    } else if (action === 'inventory.unequip') {
      setRetour(nom ? 'Déséquipé : ' + nom + '.' : 'Déséquipé.');
      toast(nom ? 'Déséquipé : ' + nom : 'Déséquipé');
    } else if (action === 'inventory.forge.open') {
      setRetour(nom ? 'Forge — ' + nom + ' : ouverte.' : 'Forge ouverte.');
      toast(nom ? 'Forge : ' + nom : 'Forge');
    }
  }

  /* ---------- Événements ---------- */
  function bindEvents() {
    doc.addEventListener('pointerover', function (ev) {
      if (model.modeForce === 'infobulle') return;
      var s = ev.target && ev.target.closest ? ev.target.closest('.slot') : null;
      if (!s || !getItem(s.getAttribute('data-slot'))) return;
      if (ev.relatedTarget && s.contains(ev.relatedTarget)) return;
      showTooltip(s);
    });
    doc.addEventListener('pointerout', function (ev) {
      if (model.modeForce === 'infobulle') return;
      var s = ev.target && ev.target.closest ? ev.target.closest('.slot') : null;
      if (!s) return;
      if (ev.relatedTarget && s.contains(ev.relatedTarget)) return;
      hideTooltip();
    });
    doc.addEventListener('focusin', function (ev) {
      var s = ev.target && ev.target.closest ? ev.target.closest('.slot') : null;
      if (!s) return;
      var key = s.getAttribute('data-slot');
      if (!key || !getItem(key)) return;
      applyRovingForKey(key);
      if (model.modeForce === 'infobulle') return;
      showTooltip(s);
    });
    doc.addEventListener('focusout', function (ev) {
      if (model.modeForce === 'infobulle') return;
      var s = ev.target && ev.target.closest ? ev.target.closest('.slot') : null;
      if (!s) return;
      hideTooltip();
    });
    doc.addEventListener('contextmenu', function (ev) {
      var s = ev.target && ev.target.closest ? ev.target.closest('.slot') : null;
      if (!s) {
        if (model.menuKey) closeMenu(false);
        return;
      }
      ev.preventDefault();
      if (model.menuKey) closeMenu(false, true);
      var key = s.getAttribute('data-slot');
      if (!getItem(key)) return;
      var x = ev.clientX, y = ev.clientY;
      if (!x && !y) {
        var r = s.getBoundingClientRect();
        x = r.left + r.width * 0.68;
        y = r.top + r.height * 0.64;
      }
      var rs = zoomEtat.echelleRect > 0 ? zoomEtat.echelleRect : 1;
      openContextMenu(key, x / rs, y / rs);
    });
    var menu = byId('menu-contextuel');
    if (menu) {
      menu.addEventListener('click', function (ev) {
        var b = ev.target && ev.target.closest ? ev.target.closest('button[data-action]') : null;
        if (!b) return;
        var act = b.getAttribute('data-action');
        var ctx = model.menuTarget;
        closeMenu(true);
        if (!ctx) return;
        if (act === 'forger') actionForge(ctx);
        else if (act === 'equiper') actionEquiper(ctx);
        else if (act === 'desequiper') actionDesequiper(ctx);
      });
    }
    doc.addEventListener('pointerdown', function (ev) {
      var m = byId('menu-contextuel');
      var insideMenu = ev.target && ev.target.closest && ev.target.closest('#menu-contextuel');
      if (m && !m.hidden && !insideMenu) {
        if (model.modeForce === 'menu') return;
        closeMenu(false);
      }
      if (model.modeForce !== 'infobulle') {
        var s = ev.target && ev.target.closest ? ev.target.closest('.slot') : null;
        if (!s) hideTooltip();
      }
    }, true);
    doc.addEventListener('click', function (ev) {
      if (ev.target && ev.target.closest && ev.target.closest('#menu-contextuel')) return;
      var a = ev.target && ev.target.closest ? ev.target.closest('.btn-nav[data-vue]') : null;
      if (a) {
        ev.preventDefault();
        openJournal(a.getAttribute('data-vue'));
        return;
      }
      var s = ev.target && ev.target.closest ? ev.target.closest('.slot') : null;
      if (!s) return;
      if (ev.button != null && ev.button !== 0) return;
      var key = s.getAttribute('data-slot');
      if (!getItem(key)) return;
      if (model.menuKey) closeMenu(false, true);
      selectSlot(key);
    });
    doc.addEventListener('keydown', function (ev) {
      var key = ev.key;
      var m = byId('menu-contextuel');
      var menuOpen = !!(m && !m.hidden);
      if (key === 'Escape') {
        if (menuOpen) {
          ev.preventDefault();
          closeMenu(true);
          return;
        }
        var tip = byId('infobulle');
        if (tip && !tip.hidden) {
          ev.preventDefault();
          hideTooltip();
          return;
        }
        emit('close', {});
        return;
      }
      if (key === 'e' || key === 'E') {
        if (ev.ctrlKey || ev.altKey || ev.metaKey) return;
        if (menuOpen) {
          ev.preventDefault();
          closeMenu(true);
          return;
        }
        emit('close', {});
        return;
      }
      if (menuOpen) {
        if (key === 'Tab') {
          ev.preventDefault();
          closeMenu(true);
          return;
        }
        if (key === 'ArrowDown' || key === 'ArrowUp' || key === 'Home' || key === 'End') {
          var items = m.querySelectorAll ? Array.prototype.slice.call(m.querySelectorAll('.menu-item')) : [];
          if (!items.length) return;
          var idx = items.indexOf(doc.activeElement);
          var next = idx;
          if (key === 'ArrowDown') next = (idx + 1 + items.length) % items.length;
          else if (key === 'ArrowUp') next = (idx - 1 + items.length) % items.length;
          else if (key === 'Home') next = 0;
          else next = items.length - 1;
          try { items[next].focus(); } catch (e) { /* tolérant */ }
          ev.preventDefault();
          return;
        }
        return;
      }
      if (key === 'F10' || key === 'ContextMenu') {
        var active = doc.activeElement;
        var as = active && active.closest ? active.closest('.slot') : null;
        if (!as || !getItem(as.getAttribute('data-slot'))) return;
        ev.preventDefault();
        openMenuAtSlot(as.getAttribute('data-slot'));
        return;
      }
      if (key !== 'ArrowLeft' && key !== 'ArrowRight' && key !== 'ArrowUp' && key !== 'ArrowDown' && key !== 'Home' && key !== 'End') return;
      var target = ev.target && ev.target.closest ? ev.target.closest('.slot') : null;
      if (!target) return;
      var nextKey = nextSlotKey(target.getAttribute('data-slot'), key);
      if (!nextKey) return;
      ev.preventDefault();
      var nb = byId('slot-' + nextKey);
      if (nb) { try { nb.focus(); } catch (e2) { /* tolérant */ } }
    });
    window.addEventListener('tideworn:toast', function (ev) {
      var d = ev && ev.detail ? ev.detail : null;
      if (d && d.message) toast(d.message);
    });
    window.addEventListener('resize', function () {
      appliquerZoom();
      if (model.modeForce === 'infobulle') {
        var survole = doc.querySelector ? doc.querySelector('.slot.survol') : null;
        if (survole) showTooltip(survole);
        return;
      }
      hideTooltip();
      if (model.modeForce === 'menu') {
        if (model.menuKey) openMenuAtSlot(model.menuKey);
        return;
      }
      if (model.menuKey) closeMenu(false, true);
    });
  }

  /* ---------- États de capture (?etat= / ?state=, ?hover=, ?capture=1) ---------- */
  function captureParam() {
    if (!tw || typeof tw.getParam !== 'function') return '';
    return tw.getParam('etat') || tw.getParam('state') || '';
  }
  function applyCaptureState() {
    var et = captureParam();
    if (!et) return;
    if (et === 'menu' || et === 'menu-contextuel' || et === 'contextuel') {
      model.modeForce = 'menu';
      var targetKey = null;
      var n;
      for (n = 0; n < GRILLE_SIZE; n++) if (getItem('g-' + n)) { targetKey = 'g-' + n; break; }
      if (!targetKey) for (n = 0; n < HOTBAR_SIZE; n++) if (getItem('h-' + n)) { targetKey = 'h-' + n; break; }
      if (!targetKey) {
        for (n = 0; n < EQUIP_KEYS.length; n++) if (getItem(EQUIP_KEYS[n])) { targetKey = EQUIP_KEYS[n]; break; }
      }
      if (targetKey) openMenuAtSlot(targetKey);
    } else if (et === 'infobulle' || et === 'tooltip') {
      model.modeForce = 'infobulle';
      var tipKey = getItem('e-arme') ? 'e-arme' : null;
      if (!tipKey) {
        var k;
        for (k = 0; k < GRILLE_SIZE; k++) if (getItem('g-' + k)) { tipKey = 'g-' + k; break; }
      }
      if (tipKey) {
        var se = byId('slot-' + tipKey);
        if (se) {
          se.classList.add('survol');
          showTooltip(se);
        }
      }
    }
  }

  /* ---------- Démarrage ---------- */
  function init() {
    buildCatalog();
    appliquerZoom();
    if (model.mode === 'demo') {
      model.demo = demoInitial();
      var et = captureParam();
      if (et === 'vide') clearDemo();
      if (et === 'selection') model.selection = 6;
      var d = tw && typeof tw.data === 'function' ? tw.data() : null;
      model.player = clone((d && d.player) || DATA.player || {});
    } else {
      model.slots = emptyHostSlots();
      model.equipement = {};
      model.player = null;
      model.stats = null;
    }
    bindEvents();
    renderAll();
    if (tw && typeof tw.registerPage === 'function') {
      tw.registerPage('inventaire', {
        onState: applyReceived,
        onAck: onAck
      });
    }
    applyCaptureState();
    if (tw && typeof tw.applyHoverParam === 'function') tw.applyHoverParam();
  }

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', init);
  else init();
})();
