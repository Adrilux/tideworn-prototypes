/*! coffres.js — Roulette + révélation (base POC chest/chest.js, contrat 1.1)
 * ---------------------------------------------------------------------------
 * - Page data-page="coffres" (alias v1.0 « chest »). Paramètres :
 *     ?variant=ecume|quais|abysses|noire (défaut quais)
 *     ?state=pret|spinning|reveal|reveal-<variante>|erreur|indisponible
 *     ?capture=1 → html.capture, états figés immédiatement
 * - Actions émises via window.tideworn : chest.select {variantId},
 *   chest.open {variantId, cost, requestId}, chest.skip {variantId, requestId},
 *   chest.continue {variantId, requestId, lootKey}. L'état hôte arrive par
 *   receive/onState (result { status, loot, stopIndex, worniumBalance }).
 * - Avec hôte : tirage serveur uniquement (result.status === 'ok').
 *   Sans hôte : tirage démo déterministe FNV-1a (aucun aléa non déterministe,
 *   aucune horloge murale) sur (variantId, compteur d'ouverture, liste des lots).
 * - Bande visuelle : 5 cellules visibles, lead=3, tail=6, 2720 ms,
 *   aiguille centrale, arrêt exact sur loot[0] à stopIndex (0-based).
 * - Modale #reveal à bouton unique « Continuer » (Entrée/Espace/Échap/clic
 *   hors carte = même fermeture = même action chest.continue).
 * - Aucun réseau, aucun stockage, aucune injection HTML de texte dynamique
 *   (textContent / createElement uniquement).
 */
(function () {
  'use strict';

  var T = window.tideworn;
  if (!T || typeof T.registerPage !== 'function') {
    return;
  }

  var doc = document;

  /* Espace de noms SVG récupéré depuis un <svg> déjà présent (sprite local ou
     icône de la page) : aucune URL littérale dans les sources. */
  var SVG_NS = (function () {
    var probe = doc.querySelector('svg');
    return (probe && probe.namespaceURI) ? probe.namespaceURI : null;
  })();

  var captureMode = T.getParam('capture') === '1';
  if (captureMode) {
    doc.documentElement.classList.add('capture');
  }

  /* ------------------------------------------------------------------ */
  /* Constantes                                                          */
  /* ------------------------------------------------------------------ */

  var DEFAULT_VARIANT = 'quais';
  var RARITY_ORDER = ['common', 'uncommon', 'rare', 'epic', 'legendary'];
  var RARITY = {
    common: { label: 'Commun', hex: '#B6C2D1' },
    uncommon: { label: 'Peu commun', hex: '#56D68A' },
    rare: { label: 'Rare', hex: '#4E9FFF' },
    epic: { label: 'Épique', hex: '#B07CFF' },
    legendary: { label: 'Légendaire', hex: '#FF9A3D' }
  };

  /* Géométrie temporelle de la roulette (POC condensé 2,72 s) */
  var T_LAUNCH = 300;
  var T_CRUISE = 900;
  var T_STOP = 2600;
  var T_TOTAL = 2720;

  var PENDING_TIMEOUT = (typeof T.PENDING_TIMEOUT === 'number' && T.PENDING_TIMEOUT > 0) ? T.PENDING_TIMEOUT : 10000;

  var FILLER = {
    common: [
      { name: 'Éclat de coque', icon: 'i-gem' },
      { name: 'Sable de quai', icon: 'i-gem' },
      { name: 'Fil de filet', icon: 'i-corde' },
      { name: 'Coquille usée', icon: 'i-perle' }
    ],
    uncommon: [
      { name: 'Perle brute', icon: 'i-perle' },
      { name: 'Lanterne de veille', icon: 'i-lantern' },
      { name: 'Fiole d’embrun', icon: 'i-fiole' },
      { name: 'Bouée de liège', icon: 'i-gem' }
    ],
    rare: [
      { name: 'Lanterne du Vieux Quai', icon: 'i-lantern' },
      { name: 'Perle des Écumes', icon: 'i-perle' },
      { name: 'Clé des quais', icon: 'i-cle' },
      { name: 'Fiole lunaire', icon: 'i-fiole' }
    ],
    epic: [
      { name: 'Lame abyssale', icon: 'i-lame' },
      { name: 'Œil de l’abîme', icon: 'i-perle' },
      { name: 'Reliquaire des marées', icon: 'i-coffre' },
      { name: 'Couronne brisée', icon: 'i-couronne' }
    ],
    legendary: [
      { name: 'Couronne des Marées', icon: 'i-couronne' },
      { name: 'Cœur de l’océan', icon: 'i-gem' },
      { name: 'Lanterne étoilée', icon: 'i-lantern' }
    ]
  };

  var EXTRA_HUES = [
    { hue: '#5AD9D0', rgb: '90,217,208' },
    { hue: '#E8C15A', rgb: '232,193,90' },
    { hue: '#7BA7FF', rgb: '123,167,255' },
    { hue: '#FF7A90', rgb: '255,122,144' }
  ];

  /* Repli minimal si data.js est absent (la page reste fonctionnelle). */
  var FALLBACK_CHESTS = [
    { id: 'ecume', nom: 'Coffre d’Écume', description: 'Les petites prises du ressac.', rarete: 'common', prix: 10, hue: '#5AD9D0',
      lots: [{ id: 'lampe_huile', nom: 'Lampe à huile', rarete: 'common', poids: 30, quantite: 1 }, { id: 'pain', nom: 'Pain', rarete: 'common', poids: 40, quantite: 2 }, { id: 'torche', nom: 'Torche', rarete: 'common', poids: 30, quantite: 3 }] },
    { id: 'quais', nom: 'Coffre des quais', description: 'Le matériel des quais.', rarete: 'uncommon', prix: 20, hue: '#E8C15A',
      lots: [{ id: 'carte_tresor', nom: 'Carte au trésor', rarete: 'rare', poids: 12, quantite: 1 }, { id: 'lanterne', nom: 'Lanterne', rarete: 'uncommon', poids: 28, quantite: 1 }, { id: 'epee_fer', nom: 'Épée en fer', rarete: 'uncommon', poids: 25, quantite: 1 }, { id: 'torche', nom: 'Torche', rarete: 'common', poids: 35, quantite: 6 }] },
    { id: 'abysses', nom: 'Coffre des abysses', description: 'Des trésors rares des profondeurs.', rarete: 'epic', prix: 40, hue: '#7BA7FF',
      lots: [{ id: 'caisse_engloutie', nom: 'Caisse engloutie', rarete: 'epic', poids: 8, quantite: 1 }, { id: 'carte_marees', nom: 'Carte des marées', rarete: 'rare', poids: 22, quantite: 1 }, { id: 'wornium_bonus', nom: 'Wornium bonus', rarete: 'rare', poids: 20, quantite: 1, worniumGain: 5 }, { id: 'epee_fer', nom: 'Épée en fer', rarete: 'uncommon', poids: 25, quantite: 1 }, { id: 'lanterne', nom: 'Lanterne', rarete: 'uncommon', poids: 25, quantite: 1 }] },
    { id: 'noire', nom: 'Coffre de la marée noire', description: 'Le coffre légendaire du port.', rarete: 'legendary', prix: 60, hue: '#FF7A90',
      lots: [{ id: 'epee_marees', nom: 'Épée des marées', rarete: 'legendary', poids: 10, quantite: 1 }, { id: 'lanterne_phare', nom: 'Lanterne du phare', rarete: 'legendary', poids: 15, quantite: 1 }, { id: 'carte_tresor', nom: 'Carte au trésor', rarete: 'rare', poids: 20, quantite: 1 }, { id: 'caisse_engloutie', nom: 'Caisse engloutie', rarete: 'epic', poids: 30, quantite: 1 }, { id: 'wornium_bonus', nom: 'Wornium bonus', rarete: 'epic', poids: 25, quantite: 1, worniumGain: 10 }] }
  ];

  var ERROR_MESSAGES = {
    'tideworn.lootbox.insufficient': 'Wornium insuffisant',
    'tideworn.error.insufficient_funds': 'Wornium insuffisant',
    'tideworn.error.insufficient_wornium': 'Wornium insuffisant',
    'tideworn.error.invalid': 'Requête invalide',
    'tideworn.error.internal': 'Erreur du serveur',
    'tideworn.error.network': 'Connexion au serveur perdue',
    'tideworn.error.timeout': 'Le serveur n’a pas répondu à temps',
    'tideworn.error.unauthorized': 'Action non autorisée',
    'tideworn.error.rate_limited': 'Trop de demandes : patientez un instant'
  };

  /* ------------------------------------------------------------------ */
  /* Modèle                                                              */
  /* ------------------------------------------------------------------ */

  var model = {
    player: { nom: 'Player528', niveau: 24, coins: 0, wornium: 0 },
    selected: DEFAULT_VARIANT,
    variants: []
  };

  /* ------------------------------------------------------------------ */
  /* Utilitaires                                                         */
  /* ------------------------------------------------------------------ */

  function $(id) {
    return doc.getElementById(id);
  }

  function setText(id, text) {
    var el = $(id);
    if (el) {
      el.textContent = text == null ? '' : String(text);
    }
  }

  function fmt(n) {
    if (typeof T.formatNumber === 'function') {
      try { return T.formatNumber(Number(n) || 0); } catch (err) { /* repli */ }
    }
    return String(Number(n) || 0);
  }

  /* Traduction tolérante : jamais de clé brute « tideworn.xxx » à l'écran. */
  function tr(key, fallback) {
    var v = '';
    try { v = T.i18n(key); } catch (err) { v = ''; }
    if (!v || v === key) {
      return fallback || '';
    }
    if (key.indexOf('tideworn.') === 0) {
      var seg = String(key).split('.').pop();
      if (v === seg) {
        return fallback || v;
      }
    }
    return v;
  }

  function errorText(key) {
    if (!key) {
      return tr('ui.erreur.achat_impossible', 'Ouverture impossible pour le moment.');
    }
    var k = String(key);
    if (k === 'insufficient' || k === 'wornium' || k === 'insufficient_wornium') {
      k = 'tideworn.lootbox.insufficient';
    } else if (k === 'timeout') {
      k = 'tideworn.error.timeout';
    } else if (k === 'network') {
      k = 'tideworn.error.network';
    }
    key = k;
    var fallback = ERROR_MESSAGES[key];
    var v = tr(key, '');
    if (fallback) {
      var seg = String(key).split('.').pop();
      if (!v || v === key || v === seg) {
        return fallback;
      }
      return v;
    }
    if (v && v !== key) {
      return v;
    }
    return tr('ui.erreur.achat_impossible', 'Ouverture impossible pour le moment.');
  }

  function canonicalRarity(r) {
    var v = typeof r === 'string' ? r.trim().toLowerCase() : '';
    return Object.prototype.hasOwnProperty.call(RARITY, v) ? v : 'common';
  }

  function hashStr(s) {
    if (typeof T.fnv1a === 'function') {
      try { return T.fnv1a(s); } catch (err) { /* repli */ }
    }
    var h = 2166136261;
    var str = String(s);
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function rngFrom(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hexToRgb(hex) {
    var h = String(hex || '').replace('#', '');
    if (h.length === 3) {
      h = h.charAt(0) + h.charAt(0) + h.charAt(1) + h.charAt(1) + h.charAt(2) + h.charAt(2);
    }
    if (h.length !== 6) {
      return '232,193,90';
    }
    var r = parseInt(h.slice(0, 2), 16);
    var g = parseInt(h.slice(2, 4), 16);
    var b = parseInt(h.slice(4, 6), 16);
    if (!isFinite(r) || !isFinite(g) || !isFinite(b)) {
      return '232,193,90';
    }
    return r + ',' + g + ',' + b;
  }

  function guessIconSym(raw) {
    var id = String((raw && (raw.id || raw.itemId || raw.lootKey)) || '').toLowerCase();
    var text = (id + ' ' + String((raw && (raw.nom || raw.name)) || '')).toLowerCase();
    if (/wornium/.test(text)) { return 'i-wornium'; }
    if (/epee|lame|sword|sabre/.test(text)) { return 'i-lame'; }
    if (/lanterne|lantern|phare|lampe/.test(text)) { return 'i-lantern'; }
    if (/perle|pearl/.test(text)) { return 'i-perle'; }
    if (/couronne|crown/.test(text)) { return 'i-couronne'; }
    if (/fiole|flask|potion|elixir/.test(text)) { return 'i-fiole'; }
    if (/cle|clé|key/.test(text)) { return 'i-cle'; }
    if (/carte|map|boussole/.test(text)) { return 'i-compass'; }
    if (/caisse|caisse_|coffre|chest|barrel|reliquaire/.test(text)) { return 'i-coffre'; }
    if (/pain|bread|miche/.test(text)) { return 'i-pain'; }
    if (/torche|torch/.test(text)) { return 'i-spark'; }
    if (/corde|crochet|filet/.test(text)) { return 'i-corde'; }
    return 'i-gem';
  }

  function normalizeLootEntry(raw) {
    if (!raw || typeof raw !== 'object') {
      return null;
    }
    var labelKey = typeof raw.labelKey === 'string' ? raw.labelKey : '';
    var descKey = typeof raw.descriptionKey === 'string' ? raw.descriptionKey : '';
    var rawName = typeof raw.nom === 'string' && raw.nom ? raw.nom : (typeof raw.name === 'string' ? raw.name : '');
    var name = labelKey ? tr(labelKey, rawName) : rawName;
    if (!name) {
      name = 'Butin';
    }
    var rawDesc = typeof raw.description === 'string' ? raw.description : '';
    var desc = descKey ? tr(descKey, rawDesc) : rawDesc;
    var countRaw = raw.quantite != null ? raw.quantite : raw.count;
    var count = (typeof countRaw === 'number' && isFinite(countRaw)) ? Math.max(1, Math.round(countRaw)) : 1;
    var gainRaw = raw.worniumGain;
    var gain = (typeof gainRaw === 'number' && isFinite(gainRaw)) ? Math.max(0, gainRaw) : 0;
    var poidsRaw = raw.poids != null ? raw.poids : raw.weight;
    var poids = (typeof poidsRaw === 'number' && isFinite(poidsRaw)) ? Math.max(0, poidsRaw) : 1;
    var entry = {
      id: typeof raw.id === 'string' && raw.id ? raw.id : (typeof raw.lootKey === 'string' ? raw.lootKey : ''),
      lootKey: typeof raw.lootKey === 'string' ? raw.lootKey : (typeof raw.id === 'string' ? raw.id : ''),
      itemId: typeof raw.itemId === 'string' ? raw.itemId : '',
      name: name,
      count: count,
      rarity: canonicalRarity(raw.rarete != null ? raw.rarete : raw.rarity),
      description: desc,
      worniumGain: gain,
      poids: poids,
      iconSym: 'i-gem'
    };
    entry.iconSym = guessIconSym(entry);
    return entry;
  }

  function cloneLoot(l) {
    return {
      id: l.id || '',
      lootKey: l.lootKey || '',
      itemId: l.itemId || '',
      name: l.name || '',
      count: l.count || 1,
      rarity: l.rarity || 'common',
      description: l.description || '',
      worniumGain: typeof l.worniumGain === 'number' ? l.worniumGain : 0,
      poids: typeof l.poids === 'number' ? l.poids : 1,
      iconSym: l.iconSym || 'i-gem'
    };
  }

  function normalizeOdds(raw) {
    var out = {};
    var i;
    for (i = 0; i < RARITY_ORDER.length; i++) {
      out[RARITY_ORDER[i]] = 0;
    }
    if (Array.isArray(raw)) {
      for (i = 0; i < raw.length; i++) {
        var item = raw[i];
        if (item && typeof item === 'object') {
          var r = canonicalRarity(item.rarity);
          var c = typeof item.chance === 'number' && isFinite(item.chance) ? Math.max(0, item.chance) : 0;
          out[r] += c;
        }
      }
    }
    var total = 0;
    for (i = 0; i < RARITY_ORDER.length; i++) {
      total += out[RARITY_ORDER[i]];
    }
    var list = [];
    for (i = 0; i < RARITY_ORDER.length; i++) {
      var chance = total > 0 ? (out[RARITY_ORDER[i]] / total) * 100 : 0;
      list.push({ rarity: RARITY_ORDER[i], chance: chance });
    }
    return list;
  }

  function oddsFromLots(lots) {
    var raw = [];
    if (Array.isArray(lots)) {
      for (var i = 0; i < lots.length; i++) {
        var l = lots[i];
        if (!l) { continue; }
        var r = canonicalRarity(l.rarete != null ? l.rarete : l.rarity);
        var p = (typeof l.poids === 'number' && isFinite(l.poids)) ? Number(l.poids) : 0;
        raw.push({ rarity: r, chance: p });
      }
    }
    return normalizeOdds(raw);
  }

  function buildVariant(raw) {
    var hue = typeof raw.hue === 'string' && raw.hue ? raw.hue : '#E8C15A';
    var lots = [];
    var rawLots = Array.isArray(raw.lots) ? raw.lots : [];
    for (var i = 0; i < rawLots.length; i++) {
      var entry = normalizeLootEntry(rawLots[i]);
      if (entry) {
        lots.push(entry);
      }
    }
    if (!lots.length && raw.loot && typeof raw.loot === 'object') {
      var single = normalizeLootEntry(raw.loot);
      if (single) {
        lots.push(single);
      }
    }
    var rawName = typeof raw.nom === 'string' && raw.nom ? raw.nom : (typeof raw.name === 'string' ? raw.name : '');
    var name = raw.labelKey ? tr(raw.labelKey, rawName) : rawName;
    if (!name) {
      name = raw.id || 'Coffre';
    }
    var rawDesc = typeof raw.description === 'string' ? raw.description : (typeof raw.summary === 'string' ? raw.summary : '');
    var desc = raw.descKey ? tr(raw.descKey, rawDesc) : rawDesc;
    var costRaw = raw.prix != null ? raw.prix : raw.cost;
    var cost = (typeof costRaw === 'number' && isFinite(costRaw)) ? Math.max(0, Math.round(costRaw)) : 10;
    var odds = raw.odds ? normalizeOdds(raw.odds) : oddsFromLots(lots);
    var total = 0;
    for (var j = 0; j < odds.length; j++) {
      total += odds[j].chance;
    }
    if (!(total > 0)) {
      odds = oddsFromLots(lots);
    }
    return {
      id: String(raw.id || ''),
      name: name,
      summary: desc,
      tagline: desc,
      cost: cost,
      hue: hue,
      rgb: hexToRgb(hue),
      rarity: canonicalRarity(raw.rarete != null ? raw.rarete : raw.rarity),
      odds: odds,
      lots: lots
    };
  }

  function buildModelFromData() {
    var src = null;
    try {
      src = (typeof T.data === 'function') ? T.data() : null;
    } catch (err) {
      src = null;
    }
    if (!src) {
      src = window.TIDEWORN_DEMO_DATA && typeof window.TIDEWORN_DEMO_DATA === 'object' ? window.TIDEWORN_DEMO_DATA : null;
    }
    if (src && src.player && typeof src.player === 'object') {
      var p = src.player;
      model.player.nom = p.nom || p.name || model.player.nom;
      model.player.niveau = (typeof p.niveau === 'number') ? p.niveau : (typeof p.level === 'number' ? p.level : model.player.niveau);
      model.player.coins = (typeof p.pieces === 'number') ? p.pieces : (typeof p.coins === 'number' ? p.coins : model.player.coins);
      model.player.wornium = (typeof p.wornium === 'number') ? p.wornium : model.player.wornium;
    }
    var list = (src && Array.isArray(src.coffres) && src.coffres.length) ? src.coffres : FALLBACK_CHESTS;
    model.variants = [];
    for (var i = 0; i < list.length; i++) {
      var v = buildVariant(list[i]);
      if (v.id) {
        model.variants.push(v);
      }
    }
  }

  function variantById(id) {
    for (var i = 0; i < model.variants.length; i++) {
      if (model.variants[i].id === id) {
        return model.variants[i];
      }
    }
    return null;
  }

  function currentVariant() {
    return variantById(model.selected) || model.variants[0] || null;
  }

  function totalPoids(v) {
    var total = 0;
    if (v && Array.isArray(v.lots)) {
      for (var i = 0; i < v.lots.length; i++) {
        total += Math.max(0, Number(v.lots[i].poids) || 0);
      }
    }
    return total;
  }

  function pickLotByRoll(v, roll) {
    if (!v || !Array.isArray(v.lots) || !v.lots.length) {
      return null;
    }
    var acc = 0;
    for (var i = 0; i < v.lots.length; i++) {
      acc += Math.max(0, Number(v.lots[i].poids) || 0);
      if (roll < acc) {
        return v.lots[i];
      }
    }
    return v.lots[v.lots.length - 1];
  }

  function pickWeightedRarity(odds, r) {
    var total = 0;
    var i;
    for (i = 0; i < odds.length; i++) {
      total += Math.max(0, odds[i].chance);
    }
    if (total <= 0) {
      return 'common';
    }
    var x = r * total;
    var acc = 0;
    for (i = 0; i < odds.length; i++) {
      acc += Math.max(0, odds[i].chance);
      if (x < acc) {
        return odds[i].rarity;
      }
    }
    return odds[odds.length - 1].rarity;
  }

  function normalizeResult(raw, state) {
    var lootRaw = raw.loot;
    var loot = [];
    var i;
    if (Array.isArray(lootRaw)) {
      for (i = 0; i < lootRaw.length; i++) {
        var e = normalizeLootEntry(lootRaw[i]);
        if (e) {
          loot.push(e);
        }
      }
    } else if (lootRaw && typeof lootRaw === 'object') {
      var single = normalizeLootEntry(lootRaw);
      if (single) {
        loot.push(single);
      }
    } else if (raw.lootKey || raw.itemId || raw.name || raw.nom) {
      var flat = normalizeLootEntry(raw);
      if (flat) {
        loot.push(flat);
      }
    }
    var statusRaw = typeof raw.status === 'string' ? raw.status.trim().toLowerCase() : 'ok';
    var status = (statusRaw === 'ok' || statusRaw === 'success' || statusRaw === '') ? 'ok' : statusRaw;
    var variantId = typeof raw.variantId === 'string' ? raw.variantId : '';
    if (!variantById(variantId)) {
      variantId = variantById(model.selected) ? model.selected : (model.variants[0] ? model.variants[0].id : '');
    }
    var stopIndex = null;
    if (typeof raw.stopIndex === 'number' && isFinite(raw.stopIndex) && raw.stopIndex >= 0) {
      stopIndex = Math.min(400, Math.round(raw.stopIndex));
    }
    var balance = null;
    if (typeof raw.worniumBalance === 'number' && isFinite(raw.worniumBalance)) {
      balance = raw.worniumBalance;
    } else if (typeof raw.balance === 'number' && isFinite(raw.balance)) {
      balance = raw.balance;
    } else if (state && state.player && typeof state.player.wornium === 'number' && isFinite(state.player.wornium)) {
      balance = state.player.wornium;
    } else if (state && typeof state.wornium === 'number' && isFinite(state.wornium)) {
      balance = state.wornium;
    }
    var requestId = typeof raw.requestId === 'string' && raw.requestId ? raw.requestId : '';
    if (!requestId) {
      var key = variantId + '|' + (loot[0] ? loot[0].id || loot[0].name : '') + '|' + (stopIndex === null ? '' : stopIndex);
      requestId = 'srv-' + hashStr(key).toString(16);
    }
    return {
      status: status,
      requestId: requestId,
      variantId: variantId,
      stopIndex: stopIndex,
      loot: loot,
      worniumBalance: balance,
      message: typeof raw.message === 'string' ? raw.message : (typeof raw.messageKey === 'string' ? raw.messageKey : '')
    };
  }

  function defaultStopIndex(variantId, requestId, lootKey) {
    return 28 + (hashStr(variantId + '|' + requestId + '|' + lootKey) % 16);
  }

  /* ------------------------------------------------------------------ */
  /* Rendu : bandeau joueur, variantes, solde, chances, en-tête          */
  /* ------------------------------------------------------------------ */

  function makeIcon(sym) {
    var svg = SVG_NS ? doc.createElementNS(SVG_NS, 'svg') : doc.createElement('svg');
    svg.setAttribute('class', 'icon');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    var use = SVG_NS ? doc.createElementNS(SVG_NS, 'use') : doc.createElement('use');
    use.setAttribute('href', '#' + sym);
    svg.appendChild(use);
    return svg;
  }

  function renderPlayerChip() {
    var name = model.player.nom || 'Player528';
    setText('chip-name', name);
    setText('chip-initial', name.charAt(0).toUpperCase());
    setText('chip-level', 'Niveau ' + fmt(model.player.niveau));
    setText('chip-coins', fmt(model.player.coins));
    setText('chip-wornium', fmt(model.player.wornium));
  }

  function renderBalance() {
    setText('cat-balance', fmt(model.player.wornium));
    setText('balance-value', fmt(model.player.wornium));
    setText('chip-wornium', fmt(model.player.wornium));
  }

  function renderVariants() {
    var host = $('variants');
    if (!host) {
      return;
    }
    while (host.firstChild) {
      host.removeChild(host.firstChild);
    }
    var i;
    for (i = 0; i < model.variants.length; i++) {
      var v = model.variants[i];
      var selected = v.id === model.selected;
      var locked = model.player.wornium < v.cost;
      var btn = doc.createElement('button');
      btn.type = 'button';
      btn.className = 'variant glass' + (selected ? ' est-selectionne' : '') + (locked ? ' est-verrouillee' : '');
      btn.setAttribute('role', 'radio');
      btn.setAttribute('aria-checked', selected ? 'true' : 'false');
      btn.setAttribute('data-variant', v.id);
      btn.style.setProperty('--variante', v.hue);
      btn.style.setProperty('--variante-rgb', v.rgb);

      var emblem = doc.createElement('span');
      emblem.className = 'variant-emblem';
      emblem.setAttribute('aria-hidden', 'true');
      emblem.appendChild(makeIcon('i-coffre'));
      btn.appendChild(emblem);

      var body = doc.createElement('span');
      body.className = 'variant-body';
      var nameEl = doc.createElement('span');
      nameEl.className = 'variant-name';
      nameEl.textContent = v.name;
      body.appendChild(nameEl);
      var descEl = doc.createElement('span');
      descEl.className = 'variant-desc';
      descEl.textContent = v.summary || '';
      body.appendChild(descEl);
      var bar = doc.createElement('span');
      bar.className = 'variant-bar';
      bar.setAttribute('aria-hidden', 'true');
      for (var j = 0; j < v.odds.length; j++) {
        if (v.odds[j].chance <= 0) {
          continue;
        }
        var seg = doc.createElement('i');
        seg.style.width = v.odds[j].chance.toFixed(2) + '%';
        seg.style.background = RARITY[v.odds[j].rarity].hex;
        bar.appendChild(seg);
      }
      body.appendChild(bar);
      btn.appendChild(body);

      var cost = doc.createElement('span');
      cost.className = 'variant-cost';
      cost.appendChild(makeIcon('i-wornium'));
      var costNum = doc.createElement('b');
      costNum.textContent = fmt(v.cost);
      cost.appendChild(costNum);
      var costUnit = doc.createElement('small');
      costUnit.textContent = 'Wornium';
      cost.appendChild(costUnit);
      btn.appendChild(cost);

      host.appendChild(btn);
    }
  }

  function renderStageHeader() {
    var v = currentVariant();
    if (!v) {
      return;
    }
    setText('stage-title', v.name);
    setText('stage-tagline', v.tagline || v.summary || '');
    var stageEl = $('stage');
    if (stageEl) {
      stageEl.style.setProperty('--variant-hue', v.hue);
      stageEl.style.setProperty('--variant-rgb', v.rgb);
    }
    var appEl = doc.querySelector('.coffres-app');
    if (appEl) {
      appEl.style.setProperty('--variant-hue', v.hue);
      appEl.style.setProperty('--variant-rgb', v.rgb);
    }
  }

  function renderOdds() {
    var host = $('odds');
    if (!host) {
      return;
    }
    while (host.firstChild) {
      host.removeChild(host.firstChild);
    }
    var v = currentVariant();
    if (!v) {
      return;
    }
    for (var i = 0; i < v.odds.length; i++) {
      var o = v.odds[i];
      if (o.chance <= 0) {
        continue;
      }
      var item = doc.createElement('span');
      item.className = 'odds-item r-' + o.rarity;
      var dot = doc.createElement('i');
      dot.className = 'odds-dot';
      dot.setAttribute('aria-hidden', 'true');
      item.appendChild(dot);
      var label = doc.createElement('span');
      label.textContent = RARITY[o.rarity].label;
      item.appendChild(label);
      var val = doc.createElement('b');
      val.textContent = fmt(Math.round(o.chance * 10) / 10) + ' %';
      item.appendChild(val);
      host.appendChild(item);
    }
  }

  /* ------------------------------------------------------------------ */
  /* Bande de la roulette                                                */
  /* ------------------------------------------------------------------ */

  var strip = $('band-strip');
  var viewport = $('band-viewport');
  var band = {
    cells: [],
    lead: 3,
    tail: 6,
    stopIndex: 0,
    progress: 0,
    spinning: false,
    rafId: 0,
    startTime: 0,
    result: null
  };

  function makeCell(item, index) {
    var cell = doc.createElement('div');
    cell.className = 'chest-cell r-' + canonicalRarity(item.rarity);
    cell.setAttribute('data-index', String(index));
    cell.appendChild(makeIcon(item.iconSym || 'i-gem'));
    var name = doc.createElement('span');
    name.className = 'chest-cell-name';
    name.textContent = item.name;
    cell.appendChild(name);
    var rar = doc.createElement('span');
    rar.className = 'chest-cell-rarity';
    rar.textContent = RARITY[canonicalRarity(item.rarity)].label;
    cell.appendChild(rar);
    return cell;
  }

  function effectiveStop(result) {
    if (result && typeof result.stopIndex === 'number' && isFinite(result.stopIndex)) {
      return Math.max(0, Math.min(400, Math.round(result.stopIndex)));
    }
    var primary = result && result.loot && result.loot[0] ? result.loot[0] : { id: '' };
    return defaultStopIndex(result ? result.variantId : '', result ? result.requestId : '', primary.id || primary.name || '');
  }

  function buildBand(result, previewOnly) {
    if (!strip) {
      return;
    }
    var v = variantById(result.variantId) || currentVariant();
    var primary = result.loot && result.loot[0] ? result.loot[0] : (v && v.lots && v.lots[0] ? cloneLoot(v.lots[0]) : {
      name: 'Butin',
      rarity: 'rare',
      iconSym: 'i-gem',
      id: 'butin'
    });
    var stop = effectiveStop(result);
    var lead = 3;
    var tail = 6;
    var count = lead + stop + 1 + tail;
    var seed = hashStr((v ? v.id : '') + '|' + result.requestId + '|' + (primary.id || primary.name));
    var rng = rngFrom(seed);
    var odds = v ? v.odds : normalizeOdds([]);

    band.cells = [];
    band.lead = lead;
    band.tail = tail;
    band.stopIndex = stop;
    band.progress = 0;

    while (strip.firstChild) {
      strip.removeChild(strip.firstChild);
    }

    for (var i = 0; i < count; i++) {
      var item;
      var index = i - lead;
      if (index === stop) {
        item = { name: primary.name, rarity: primary.rarity, iconSym: primary.iconSym };
      } else {
        var rarity = pickWeightedRarity(odds, rng());
        var pool = FILLER[rarity] || FILLER.common;
        var pick = pool[Math.floor(rng() * pool.length) % pool.length];
        item = { name: pick.name, rarity: rarity, iconSym: pick.icon };
      }
      band.cells.push(item);
      strip.appendChild(makeCell(item, i));
    }
    void previewOnly;
    setBandProgress(0);
  }

  function measureStep() {
    if (!strip || !viewport) {
      return null;
    }
    var first = strip.children[0];
    if (!first) {
      return null;
    }
    /* Mesures en px de mise en page (getComputedStyle) pour que l'arrêt exact
       coïncide avec l'aiguille quel que soit le zoom ou l'échelle. */
    var cs = window.getComputedStyle(first);
    var vpCs = window.getComputedStyle(viewport);
    var cellW = parseFloat(cs.width);
    var step = NaN;
    if (cellW > 0) {
      var stripCs = window.getComputedStyle(strip);
      var gap = parseFloat(stripCs.columnGap || stripCs.gap || '0');
      if (!isFinite(gap) || gap < 0) {
        gap = 0;
      }
      step = cellW + gap;
    }
    if (!(cellW > 0) || !(step > 0)) {
      var rect = first.getBoundingClientRect();
      cellW = rect.width;
      var second = strip.children[1];
      step = second ? (second.getBoundingClientRect().left - rect.left) : cellW;
    }
    var vpW = parseFloat(vpCs.width);
    var bl = parseFloat(vpCs.borderLeftWidth) || 0;
    var br = parseFloat(vpCs.borderRightWidth) || 0;
    var viewW = (vpW > 0) ? (vpW - bl - br) : viewport.clientWidth;
    return { cellW: cellW, step: step, viewW: viewW };
  }

  function setBandProgress(p) {
    if (!strip || !strip.children.length) {
      return;
    }
    var m = measureStep();
    if (!m || !m.step) {
      return;
    }
    var clamped = Math.max(0, Math.min(1, p));
    band.progress = clamped;
    var x = m.viewW / 2 - m.cellW / 2 - (band.lead + clamped * band.stopIndex) * m.step;
    strip.style.transform = 'translate3d(' + x.toFixed(2) + 'px, 0, 0)';
  }

  function setBandExact(p) {
    if (!strip || !strip.children.length) {
      return;
    }
    var m = measureStep();
    if (!m || !m.step) {
      return;
    }
    var x = m.viewW / 2 - m.cellW / 2 - (band.lead + p * band.stopIndex) * m.step;
    strip.style.transform = 'translate3d(' + x.toFixed(2) + 'px, 0, 0)';
    band.progress = p;
  }

  function clearWinner() {
    if (!strip) {
      return;
    }
    for (var i = 0; i < strip.children.length; i++) {
      strip.children[i].classList.remove('est-gagnante');
    }
  }

  function markWinner() {
    if (!strip) {
      return;
    }
    clearWinner();
    var idx = band.lead + band.stopIndex;
    var cell = strip.children[idx];
    if (cell) {
      cell.classList.add('est-gagnante');
    }
  }

  /* Courbe : lancement (0–300 ms) → défilé constant (300–900 ms) →
     freinage cubique (900–2600 ms) → maintien (2600–2720 ms). */
  function easeProgress(t) {
    var tb = T_STOP - T_CRUISE;
    var unit = 0.5 * T_LAUNCH + (T_CRUISE - T_LAUNCH) + tb / 3;
    var vel = 1 / unit;
    if (t <= 0) {
      return 0;
    }
    if (t < T_LAUNCH) {
      return 0.5 * vel * t * t / T_LAUNCH;
    }
    if (t < T_CRUISE) {
      return 0.5 * vel * T_LAUNCH + vel * (t - T_LAUNCH);
    }
    if (t < T_STOP) {
      var u = (t - T_CRUISE) / tb;
      var p0 = 0.5 * vel * T_LAUNCH + vel * (T_CRUISE - T_LAUNCH);
      var remaining = vel * tb / 3;
      return p0 + remaining * (1 - Math.pow(1 - u, 3));
    }
    return 1;
  }

  /* ------------------------------------------------------------------ */
  /* États de l'interface                                                */
  /* ------------------------------------------------------------------ */

  var stage = $('stage');
  var btnOpen = $('btn-open');
  var btnSkip = $('btn-skip');
  var veil = $('reveal');
  var revealCard = $('reveal-card');
  var btnContinue = $('reveal-continue');

  var revealOpen = false;
  var currentResult = null;
  var completedRequestId = '';
  var pendingTimer = 0;
  var toastTimer = 0;
  var reqSeq = 0;
  var errorMode = false;
  var frozenState = false;
  var disabledState = false;

  function reduceMotion() {
    try {
      if (doc.documentElement.classList.contains('animations-reduites')) {
        return true;
      }
    } catch (err) { /* tolérant */ }
    try {
      return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch (err2) {
      return false;
    }
  }

  function showToast(kind, message) {
    var el = $('toast');
    if (!el) {
      return;
    }
    var text = String(message == null ? '' : message);
    if (!text) {
      return;
    }
    var cls = (kind === 'erreur') ? 'est-erreur' : (kind === 'succes' ? 'est-succes' : 'est-info');
    el.className = 'toast est-visible ' + cls;
    el.textContent = text;
    if (toastTimer) {
      window.clearTimeout(toastTimer);
    }
    toastTimer = window.setTimeout(function () {
      el.className = 'toast ' + cls;
    }, 2400);
  }

  function hideToast() {
    var el = $('toast');
    if (el) {
      el.className = 'toast';
    }
  }

  function showMessage(text) {
    var box = $('coffres-message');
    if (!box) {
      return;
    }
    while (box.firstChild) {
      box.removeChild(box.firstChild);
    }
    box.appendChild(makeIcon('i-alert'));
    var span = doc.createElement('span');
    span.className = 'coffres-message-texte';
    span.textContent = text;
    box.appendChild(span);
    box.hidden = false;
  }

  function hideMessage() {
    var box = $('coffres-message');
    if (!box) {
      return;
    }
    box.hidden = true;
    while (box.firstChild) {
      box.removeChild(box.firstChild);
    }
  }

  function idleText() {
    var v = currentVariant();
    return 'Prêt à ouvrir · ' + fmt(v ? v.cost : 0) + ' Wornium';
  }

  function lockedText() {
    var v = currentVariant();
    var cost = v ? v.cost : 0;
    var missing = Math.max(0, cost - model.player.wornium);
    return tr('tideworn.lootbox.insufficient', 'Wornium insuffisant') + ' · Il manque ' + fmt(missing) + ' Wornium';
  }

  function isLocked() {
    var v = currentVariant();
    return !!v && model.player.wornium < v.cost;
  }

  function clearPending() {
    if (pendingTimer) {
      window.clearTimeout(pendingTimer);
      pendingTimer = 0;
    }
  }

  function updateOpenLabel() {
    var v = currentVariant();
    var label;
    if (errorMode) {
      label = 'Réessayer';
    } else {
      label = tr('ui.action.ouvrir', 'Ouvrir') + ' · ' + fmt(v ? v.cost : 0) + ' Wornium';
    }
    setText('btn-open-label', label);
    if (btnOpen) {
      if (errorMode) {
        btnOpen.classList.remove('is-locked');
        btnOpen.setAttribute('aria-disabled', 'false');
      } else if (isLocked() && !band.spinning && !revealOpen) {
        btnOpen.classList.add('is-locked');
        btnOpen.setAttribute('aria-disabled', 'true');
      } else {
        btnOpen.classList.remove('is-locked');
        btnOpen.removeAttribute('aria-disabled');
      }
    }
  }

  function setIdle(message) {
    clearPending();
    band.spinning = false;
    if (stage) {
      stage.classList.remove('est-en-cours', 'est-erreur', 'est-locked');
    }
    if (btnSkip) {
      btnSkip.hidden = true;
    }
    if (message) {
      errorMode = true;
      if (stage) {
        stage.classList.add('est-erreur');
      }
      if (btnOpen) {
        btnOpen.disabled = false;
        btnOpen.classList.remove('is-locked');
        btnOpen.removeAttribute('aria-disabled');
      }
      setText('status-text', message);
      updateOpenLabel();
      return;
    }
    errorMode = false;
    hideMessage();
    hideToast();
    if (isLocked()) {
      if (stage) {
        stage.classList.add('est-locked');
      }
      if (btnOpen) {
        btnOpen.disabled = true;
        btnOpen.classList.add('is-locked');
        btnOpen.setAttribute('aria-disabled', 'true');
      }
      setText('status-text', lockedText());
    } else {
      if (btnOpen) {
        btnOpen.disabled = false;
        btnOpen.classList.remove('is-locked');
        btnOpen.removeAttribute('aria-disabled');
      }
      setText('status-text', idleText());
    }
    updateOpenLabel();
  }

  function setPending() {
    clearPending();
    if (stage) {
      stage.classList.remove('est-erreur', 'est-en-cours', 'est-locked');
    }
    setText('status-text', 'En attente du serveur…');
    if (btnOpen) {
      btnOpen.disabled = true;
    }
    if (btnSkip) {
      btnSkip.hidden = true;
    }
    pendingTimer = window.setTimeout(function () {
      pendingTimer = 0;
      if (!band.spinning && !revealOpen) {
        showError(errorText('tideworn.error.timeout'));
      }
    }, PENDING_TIMEOUT);
  }

  function showError(message) {
    var msg = message || errorText('');
    errorMode = true;
    frozenState = false;
    setIdle(msg);
    showMessage(msg);
    showToast('erreur', msg);
  }

  /* ------------------------------------------------------------------ */
  /* Révélation                                                          */
  /* ------------------------------------------------------------------ */

  function populateReveal(result) {
    var primary = result.loot[0];
    var rarity = canonicalRarity(primary.rarity);
    if (revealCard) {
      revealCard.classList.remove('r-common', 'r-uncommon', 'r-rare', 'r-epic', 'r-legendary');
      revealCard.classList.add('r-' + rarity);
    }

    var use = $('reveal-icon-use');
    if (use) {
      use.setAttribute('href', '#' + (primary.iconSym || guessIconSym(primary)));
    }

    var badge = $('reveal-rarity-badge');
    if (badge) {
      badge.className = 'badge r-' + rarity;
      badge.textContent = RARITY[rarity].label;
    }

    setText('reveal-item-name', primary.name);
    setText('reveal-qty', '×' + fmt(primary.count));
    setText('reveal-desc', primary.description || 'Un butin remonté des profondeurs du port.');

    var bonus = $('reveal-bonus');
    if (bonus) {
      if (primary.worniumGain > 0) {
        var gainKey = tr('tideworn.lootbox.gain.wornium', 'Bonus : +%s Wornium');
        bonus.textContent = gainKey.indexOf('%s') !== -1 ? gainKey.replace('%s', fmt(primary.worniumGain)) : 'Bonus : +' + fmt(primary.worniumGain) + ' Wornium';
        bonus.hidden = false;
      } else {
        bonus.hidden = true;
        bonus.textContent = '';
      }
    }

    var list = $('reveal-loot');
    if (list) {
      while (list.firstChild) {
        list.removeChild(list.firstChild);
      }
      for (var i = 0; i < result.loot.length; i++) {
        var l = result.loot[i];
        var lr = canonicalRarity(l.rarity);
        var li = doc.createElement('li');
        li.className = 'reveal-loot-item badge r-' + lr;
        var nm = doc.createElement('span');
        nm.className = 'reveal-loot-name';
        nm.textContent = l.name;
        li.appendChild(nm);
        var qty = doc.createElement('span');
        qty.className = 'reveal-loot-qty';
        qty.textContent = '×' + fmt(l.count);
        li.appendChild(qty);
        if (l.worniumGain > 0) {
          var gn = doc.createElement('span');
          gn.className = 'reveal-loot-gain';
          gn.textContent = '+' + fmt(l.worniumGain) + ' Wornium';
          li.appendChild(gn);
        }
        list.appendChild(li);
      }
      list.hidden = result.loot.length <= 1;
    }

    var bal = result.worniumBalance;
    if (bal === null || typeof bal !== 'number' || !isFinite(bal)) {
      bal = model.player.wornium;
    }
    setText('reveal-balance-value', fmt(bal));
  }

  function focusContinue() {
    try {
      if (btnContinue && btnContinue.focus) {
        btnContinue.focus({ preventScroll: true });
      }
    } catch (err) {
      try { if (btnContinue) { btnContinue.focus(); } } catch (ignore) { /* sans conséquence */ }
    }
  }

  function showReveal(result, instant) {
    if (!result || !result.loot || !result.loot.length) {
      return;
    }
    currentResult = result;
    populateReveal(result);
    clearPending();
    if (stage) {
      stage.classList.remove('est-en-cours', 'est-erreur', 'est-locked');
    }
    band.spinning = false;
    if (btnSkip) {
      btnSkip.hidden = true;
    }
    if (btnOpen) {
      btnOpen.disabled = true;
    }
    setText('status-text', tr('tideworn.lootbox.reveal.title', 'Butin obtenu'));
    revealOpen = true;
    if (!veil) {
      return;
    }
    veil.hidden = false;
    veil.setAttribute('aria-hidden', 'false');
    if (instant || captureMode) {
      veil.classList.add('est-ouverte');
    } else {
      void veil.offsetWidth;
      veil.classList.add('est-ouverte');
    }
    focusContinue();
  }

  function closeReveal(fromUser) {
    if (!revealOpen && (!veil || veil.hidden)) {
      completedRequestId = '';
      return;
    }
    revealOpen = false;
    frozenState = false;
    if (veil) {
      veil.classList.remove('est-ouverte');
      veil.hidden = true;
      veil.setAttribute('aria-hidden', 'true');
    }
    if (currentResult) {
      completedRequestId = currentResult.requestId || '';
      if (fromUser) {
        var primary = currentResult.loot[0];
        T.emitAction('chest.continue', {
          variantId: currentResult.variantId,
          requestId: currentResult.requestId,
          lootKey: primary ? primary.id : ''
        });
      }
    }
    currentResult = null;
    if (btnOpen) {
      btnOpen.disabled = false;
    }
    errorMode = false;
    hideMessage();
    setIdle('');
    try {
      if (btnOpen && btnOpen.focus) {
        btnOpen.focus({ preventScroll: true });
      }
    } catch (ignore) { /* sans conséquence */ }
  }

  /* ------------------------------------------------------------------ */
  /* Déroulement de la roulette                                          */
  /* ------------------------------------------------------------------ */

  function stopRaf() {
    if (band.rafId) {
      window.cancelAnimationFrame(band.rafId);
      band.rafId = 0;
    }
  }

  function finishRoulette(openModal) {
    band.spinning = false;
    stopRaf();
    setBandExact(1);
    markWinner();
    if (openModal && currentResult) {
      showReveal(currentResult, false);
    }
  }

  function tick(now) {
    if (!band.spinning) {
      return;
    }
    var t = now - band.startTime;
    if (t >= T_TOTAL) {
      finishRoulette(true);
      return;
    }
    var p = easeProgress(t);
    setBandExact(p);
    band.rafId = window.requestAnimationFrame(tick);
  }

  function startRoulette(result) {
    if (!result || !result.loot || !result.loot.length) {
      showError('Butin illisible reçu du serveur.');
      return;
    }
    clearPending();
    stopRaf();
    frozenState = false;
    errorMode = false;
    hideMessage();
    currentResult = result;
    if (result.worniumBalance !== null && typeof result.worniumBalance === 'number' && isFinite(result.worniumBalance)) {
      model.player.wornium = result.worniumBalance;
      renderBalance();
    }
    if (result.variantId && variantById(result.variantId) && result.variantId !== model.selected) {
      model.selected = result.variantId;
      renderVariants();
      renderStageHeader();
      renderOdds();
    }

    buildBand(result, false);
    clearWinner();
    setBandExact(0);

    if (reduceMotion()) {
      finishRoulette(true);
      return;
    }

    band.spinning = true;
    if (stage) {
      stage.classList.add('est-en-cours');
      stage.classList.remove('est-erreur', 'est-locked');
    }
    setText('status-text', tr('tideworn.lootbox.roulette.rolling', 'Ouverture du coffre.'));
    if (btnOpen) {
      btnOpen.disabled = true;
      btnOpen.classList.remove('is-locked');
      btnOpen.removeAttribute('aria-disabled');
    }
    updateOpenLabel();
    if (btnSkip) {
      btnSkip.hidden = false;
    }
    band.startTime = (window.performance && typeof window.performance.now === 'function') ? window.performance.now() : 0;
    band.rafId = window.requestAnimationFrame(tick);
  }

  function skipRoulette() {
    if (!band.spinning) {
      return;
    }
    T.emitAction('chest.skip', {
      variantId: currentResult ? currentResult.variantId : model.selected,
      requestId: currentResult ? currentResult.requestId : ''
    });
    finishRoulette(false);
    if (currentResult) {
      showReveal(currentResult, false);
    }
  }

  /* ------------------------------------------------------------------ */
  /* Démo autonome (PRNG FNV-1a déterministe)                            */
  /* ------------------------------------------------------------------ */

  function demoPickLot(v, kind) {
    if (!v || !Array.isArray(v.lots) || !v.lots.length) {
      return null;
    }
    var fp = [];
    for (var i = 0; i < v.lots.length; i++) {
      fp.push(v.lots[i].id + ':' + v.lots[i].poids);
    }
    var total = totalPoids(v);
    var seed = v.id + ':' + kind + ':' + fp.join(',');
    var roll = total > 0 ? hashStr(seed) % total : 0;
    return pickLotByRoll(v, roll);
  }

  function buildResult(v, lot, requestId, stopIndex, balance) {
    return {
      status: 'ok',
      requestId: requestId,
      variantId: v.id,
      stopIndex: stopIndex,
      loot: lot ? [cloneLoot(lot)] : [],
      worniumBalance: balance,
      message: ''
    };
  }

  function demoRevealResult(v) {
    var lot = demoPickLot(v, 'reveal');
    var gain = lot ? (lot.worniumGain || 0) : 0;
    var balance = Math.max(0, model.player.wornium - v.cost + gain);
    return buildResult(v, lot, 'reveal-' + v.id, 28 + (hashStr(v.id + '|reveal') % 16), balance);
  }

  function demoSpinResult(v) {
    var lot = demoPickLot(v, 'spin');
    return buildResult(v, lot, 'spin-' + v.id, 28 + (hashStr(v.id + '|spin') % 16), model.player.wornium);
  }

  function buildPreviewBand(v) {
    var lot = demoPickLot(v, 'preview') || (v && v.lots ? v.lots[0] : null);
    var preview = buildResult(v, lot, 'preview-' + v.id, 28 + (hashStr(v.id + '|preview') % 16), model.player.wornium);
    buildBand(preview, true);
    clearWinner();
    setBandExact(0);
    return preview;
  }

  function demoOpen(v) {
    if (model.player.wornium < v.cost) {
      showError(tr('tideworn.lootbox.insufficient', 'Wornium insuffisant'));
      return;
    }
    var rid = 'req-' + (++reqSeq);
    var before = T.state || {};
    var prevCount = Number(before.coffresOuverts || 0);
    /* Action émise via le bridge : en démo, demoApply débite le Wornium,
       incrémente le compteur d'ouverture et pousse l'état de façon synchrone. */
    T.emitAction('chest.open', { variantId: v.id, cost: v.cost, requestId: rid });
    var st = T.state || {};
    var count = Number(st.coffresOuverts || 0);
    if (count <= prevCount) {
      showError(errorText('tideworn.lootbox.insufficient'));
      return;
    }
    var total = totalPoids(v);
    /* Même graine que demoApply du bridge : (variantId, ouverture, compteur). */
    var roll = total > 0 ? hashStr(v.id + ':' + count + ':' + count) % total : 0;
    var lot = pickLotByRoll(v, roll);
    if (!lot) {
      showError(errorText('tideworn.error.internal'));
      return;
    }
    var stPlayer = st.player || {};
    var balance = (typeof stPlayer.wornium === 'number' && isFinite(stPlayer.wornium))
      ? stPlayer.wornium
      : Math.max(0, model.player.wornium - v.cost + (lot.worniumGain || 0));
    model.player.wornium = balance;
    if (typeof stPlayer.pieces === 'number' && isFinite(stPlayer.pieces)) {
      model.player.coins = stPlayer.pieces;
    }
    renderBalance();
    renderPlayerChip();
    renderVariants();
    updateOpenLabel();
    var res = buildResult(v, lot, rid, defaultStopIndex(v.id, rid, lot.id), balance);
    startRoulette(res);
  }

  /* ------------------------------------------------------------------ */
  /* Actions utilisateur                                                 */
  /* ------------------------------------------------------------------ */

  function handleAckError(ack) {
    clearPending();
    var key = '';
    if (ack && typeof ack === 'object') {
      key = ack.messageKey || '';
      if (ack.code === 'wornium' || /wornium|insufficient/.test(String(key))) {
        key = 'tideworn.lootbox.insufficient';
      } else if (ack.code === 'timeout') {
        key = 'tideworn.error.timeout';
      } else if (ack.code === 'host-error') {
        key = 'tideworn.error.network';
      } else if (ack.code === 'introuvable') {
        key = 'tideworn.error.invalid';
      }
    }
    showError(errorText(key));
  }

  function onOpen() {
    if (band.spinning || revealOpen || disabledState) {
      return;
    }
    var v = currentVariant();
    if (!v) {
      return;
    }
    if (isLocked() && !errorMode) {
      showError(tr('tideworn.lootbox.insufficient', 'Wornium insuffisant'));
      return;
    }
    errorMode = false;
    frozenState = false;
    hideMessage();
    hideToast();
    updateOpenLabel();

    if (T.isDemo()) {
      demoOpen(v);
      return;
    }

    /* Hôte branché : tirage serveur uniquement, le résultat arrive par
       receive/onState (status === 'ok'). */
    setPending();
    T.request('chest.open', { variantId: v.id, cost: v.cost }, { timeoutMs: PENDING_TIMEOUT }).then(function (ack) {
      if (!ack || ack.ok === false) {
        handleAckError(ack);
        return;
      }
      clearPending();
      pendingTimer = window.setTimeout(function () {
        pendingTimer = 0;
        if (!band.spinning && !revealOpen) {
          showError(errorText('tideworn.error.timeout'));
        }
      }, PENDING_TIMEOUT);
    });
  }

  function onSelectVariant(id) {
    if (band.spinning || revealOpen || disabledState) {
      return;
    }
    var v = variantById(id);
    if (!v || id === model.selected) {
      return;
    }
    model.selected = id;
    errorMode = false;
    frozenState = false;
    hideMessage();
    renderVariants();
    renderStageHeader();
    renderOdds();
    updateOpenLabel();
    buildPreviewBand(v);
    setIdle('');
    T.emitAction('chest.select', { variantId: id });
  }

  /* ------------------------------------------------------------------ */
  /* Réception d'état (bridge)                                           */
  /* ------------------------------------------------------------------ */

  function handleErrorResult(result) {
    var key = (result && result.message) ? result.message : 'tideworn.error.internal';
    showError(errorText(key));
  }

  function mergeVariants(list) {
    for (var i = 0; i < list.length; i++) {
      var raw = list[i];
      if (!raw || typeof raw !== 'object' || typeof raw.id !== 'string' || !raw.id) {
        continue;
      }
      var existing = variantById(raw.id);
      var built = buildVariant(raw);
      if (!existing) {
        if (model.variants.length >= 8) {
          continue;
        }
        if (!raw.hue) {
          var hueIdx = model.variants.length % EXTRA_HUES.length;
          built.hue = EXTRA_HUES[hueIdx].hue;
          built.rgb = EXTRA_HUES[hueIdx].rgb;
        }
        model.variants.push(built);
        continue;
      }
      if (built.name) {
        existing.name = built.name;
      }
      if (built.summary) {
        existing.summary = built.summary;
        existing.tagline = built.tagline;
      }
      if (raw.prix != null || raw.cost != null) {
        existing.cost = built.cost;
      }
      if (raw.hue) {
        existing.hue = built.hue;
        existing.rgb = built.rgb;
      }
      if (built.lots.length) {
        existing.lots = built.lots;
        existing.odds = built.odds;
      }
    }
  }

  function applyNonResultState(state) {
    if (state.player && typeof state.player === 'object') {
      var p = state.player;
      if (typeof p.nom === 'string' && p.nom.trim()) {
        model.player.nom = p.nom.trim();
      } else if (typeof p.name === 'string' && p.name.trim()) {
        model.player.nom = p.name.trim();
      }
      if (typeof p.niveau === 'number' && isFinite(p.niveau)) {
        model.player.niveau = p.niveau;
      } else if (typeof p.level === 'number' && isFinite(p.level)) {
        model.player.niveau = p.level;
      }
      if (typeof p.pieces === 'number' && isFinite(p.pieces)) {
        model.player.coins = p.pieces;
      } else if (typeof p.coins === 'number' && isFinite(p.coins)) {
        model.player.coins = p.coins;
      }
      if (typeof p.wornium === 'number' && isFinite(p.wornium)) {
        model.player.wornium = p.wornium;
      }
    }
    if (typeof state.coins === 'number' && isFinite(state.coins)) {
      model.player.coins = state.coins;
    }
    if (typeof state.wornium === 'number' && isFinite(state.wornium)) {
      model.player.wornium = state.wornium;
    }
    if (Array.isArray(state.coffres)) {
      mergeVariants(state.coffres);
    } else if (Array.isArray(state.variants)) {
      mergeVariants(state.variants);
    }
    /* En démo, la sélection locale est autoritaire ; avec hôte, l'état fait foi. */
    if (T.hasHost() && typeof state.variante === 'string' && variantById(state.variante)) {
      model.selected = state.variante;
    }
  }

  function handleState(state) {
    if (!state || typeof state !== 'object') {
      return;
    }
    if (state.page) {
      var page = (typeof T.normalizePage === 'function') ? T.normalizePage(state.page) : state.page;
      if (page !== 'coffres' && page !== 'chest') {
        return;
      }
    }
    if (frozenState || disabledState) {
      return;
    }

    var rawResult = null;
    if (state.result && typeof state.result === 'object') {
      rawResult = state.result;
    } else if (state.loot || state.lootKey !== undefined || state.itemId !== undefined || state.stopIndex !== undefined) {
      rawResult = state;
    }

    applyNonResultState(state);
    renderPlayerChip();
    renderVariants();
    renderBalance();
    renderStageHeader();
    renderOdds();
    updateOpenLabel();

    if (rawResult) {
      var res = normalizeResult(rawResult, state);
      if (res.status !== 'ok') {
        handleErrorResult(res);
        return;
      }
      if (!res.loot.length) {
        return;
      }
      if (currentResult && res.requestId === currentResult.requestId && (band.spinning || revealOpen)) {
        return;
      }
      if (res.requestId && res.requestId === completedRequestId && !band.spinning && !revealOpen) {
        return;
      }
      startRoulette(res);
      return;
    }

    if (!band.spinning && !revealOpen) {
      if (errorMode) {
        return;
      }
      setIdle('');
      buildPreviewBand(currentVariant());
    }
  }

  /* ------------------------------------------------------------------ */
  /* Écouteurs                                                           */
  /* ------------------------------------------------------------------ */

  function onVariantKeydown(ev) {
    var key = ev && ev.key;
    if (key !== 'ArrowDown' && key !== 'ArrowRight' && key !== 'ArrowUp' && key !== 'ArrowLeft') {
      return;
    }
    var cur = currentVariant();
    if (!cur) {
      return;
    }
    var idx = model.variants.indexOf(cur);
    var next = (key === 'ArrowDown' || key === 'ArrowRight') ? idx + 1 : idx - 1;
    if (next < 0) {
      next = model.variants.length - 1;
    }
    if (next >= model.variants.length) {
      next = 0;
    }
    var nv = model.variants[next];
    if (!nv) {
      return;
    }
    ev.preventDefault();
    onSelectVariant(nv.id);
    var host = $('variants');
    if (host) {
      var btns = host.querySelectorAll('[data-variant]');
      for (var i = 0; i < btns.length; i++) {
        if (btns[i].getAttribute('data-variant') === nv.id) {
          try { btns[i].focus(); } catch (err) { /* tolérant */ }
        }
      }
    }
  }

  function wire() {
    if (btnOpen) {
      btnOpen.addEventListener('click', onOpen);
    }
    if (btnSkip) {
      btnSkip.addEventListener('click', function () {
        skipRoulette();
      });
    }
    if (btnContinue) {
      btnContinue.addEventListener('click', function () {
        closeReveal(true);
      });
    }
    if (veil) {
      veil.addEventListener('click', function (ev) {
        if (ev && ev.target === veil) {
          closeReveal(true);
        }
      });
    }
    var backdrop = $('reveal-backdrop');
    if (backdrop) {
      backdrop.addEventListener('click', function () {
        closeReveal(true);
      });
    }

    var variantsHost = $('variants');
    if (variantsHost) {
      variantsHost.addEventListener('click', function (ev) {
        var target = ev && ev.target;
        while (target && target !== variantsHost && (!target.getAttribute || !target.getAttribute('data-variant'))) {
          target = target.parentNode;
        }
        if (target && target !== variantsHost && target.getAttribute) {
          onSelectVariant(target.getAttribute('data-variant'));
        }
      });
      variantsHost.addEventListener('keydown', onVariantKeydown);
    }

    doc.addEventListener('keydown', function (ev) {
      if (!ev || ev.repeat) {
        return;
      }
      var key = ev.key;
      var activate = (key === 'Enter' || key === ' ' || key === 'Spacebar');
      if (revealOpen) {
        if (key === 'Tab') {
          ev.preventDefault();
          focusContinue();
          return;
        }
        if (activate || key === 'Escape') {
          ev.preventDefault();
          closeReveal(true);
        }
        return;
      }
      if (band.spinning) {
        if (activate || key === 'Escape') {
          ev.preventDefault();
          skipRoulette();
        }
        return;
      }
      if (key === 'Escape' && T.hasHost()) {
        T.emitAction('close', {});
      }
    });

    window.addEventListener('resize', function () {
      if (!band.spinning && band.cells.length) {
        setBandExact(band.progress);
      }
    });

    window.addEventListener('tideworn:toast', function (evt) {
      var d = evt && evt.detail;
      if (d && d.message) {
        showToast(d.type || 'info', d.message);
      }
    });
  }

  /* ------------------------------------------------------------------ */
  /* Initialisation + états d'URL                                        */
  /* ------------------------------------------------------------------ */

  function updateNotes() {
    var demo = T.isDemo();
    setText('wallet-note', demo ? 'Tirage déterministe (démo)' : tr('tideworn.lootbox.simulated_note', 'Tirage réalisé par le serveur'));
    setText('stage-note', demo
      ? 'Tirage déterministe de démonstration · Bande visuelle sans effet sur le butin'
      : tr('tideworn.lootbox.simulated_note', 'Tirage réalisé par le serveur') + ' · Bande visuelle sans effet sur le butin');
    setText('reveal-note', demo ? 'Tirage déterministe de démonstration' : tr('tideworn.lootbox.simulated_note', 'Tirage réalisé par le serveur'));
    if (btnSkip) {
      var spans = btnSkip.querySelectorAll('span');
      for (var i = 0; i < spans.length; i++) {
        spans[i].textContent = tr('ui.action.passer', 'Passer');
      }
    }
    if (btnContinue) {
      btnContinue.textContent = tr('ui.action.continuer', 'Continuer');
    }
  }

  function showUnavailable() {
    disabledState = true;
    var corps = $('coffres-corps');
    if (corps) {
      corps.hidden = true;
    }
    var box = $('etat-indisponible');
    if (box) {
      box.hidden = false;
    }
    setText('indispo-titre', tr('ui.etat.indisponible', 'Menu indisponible pour l’instant.'));
    setText('indispo-retour-label', tr('ui.etat.retour_menu', 'Retour au menu'));
  }

  function init() {
    buildModelFromData();
    var urlVariant = T.getParam('variant');
    if (urlVariant && variantById(urlVariant)) {
      model.selected = urlVariant;
    } else {
      model.selected = variantById(DEFAULT_VARIANT) ? DEFAULT_VARIANT : (model.variants[0] ? model.variants[0].id : '');
    }

    renderPlayerChip();
    renderVariants();
    renderBalance();
    renderStageHeader();
    renderOdds();
    updateOpenLabel();
    updateNotes();
    wire();

    var stateParam = String(T.getParam('state') || '').trim().toLowerCase();

    if (stateParam === 'indisponible') {
      showUnavailable();
      T.registerPage('coffres', handleState);
      return;
    }
    if (stateParam === 'reveal' || stateParam.indexOf('reveal-') === 0) {
      if (stateParam.indexOf('reveal-') === 0) {
        var revealVariant = stateParam.slice('reveal-'.length);
        if (variantById(revealVariant)) {
          model.selected = revealVariant;
          renderVariants();
          renderStageHeader();
          renderOdds();
          updateOpenLabel();
        }
      }
      stateParam = 'reveal';
    }

    var v = currentVariant();
    if (!v) {
      showUnavailable();
      T.registerPage('coffres', handleState);
      return;
    }

    if (stateParam === 'spinning') {
      /* Capture/aperçu figé : bande au milieu de course, « Passer » révèle. */
      frozenState = true;
      var spinRes = demoSpinResult(v);
      currentResult = spinRes;
      setText('stage-eyebrow', 'Ouverture en cours');
      buildBand(spinRes, false);
      clearWinner();
      setBandProgress(0.57);
      if (stage) {
        stage.classList.add('est-en-cours');
        stage.classList.remove('est-erreur', 'est-locked');
      }
      setText('status-text', tr('tideworn.lootbox.roulette.rolling', 'Ouverture du coffre.'));
      if (btnOpen) {
        btnOpen.disabled = true;
        btnOpen.classList.remove('is-locked');
        btnOpen.removeAttribute('aria-disabled');
      }
      if (btnSkip) {
        btnSkip.hidden = false;
      }
      updateOpenLabel();
      band.spinning = true;
    } else if (stateParam === 'reveal') {
      /* Révélation figée : lot déterministe par variante, solde débité. */
      frozenState = true;
      var revRes = demoRevealResult(v);
      model.player.wornium = revRes.worniumBalance;
      renderBalance();
      renderPlayerChip();
      renderVariants();
      updateOpenLabel();
      buildBand(revRes, false);
      setBandExact(1);
      markWinner();
      setText('stage-eyebrow', tr('tideworn.lootbox.reveal.eyebrow', 'Coffre ouvert'));
      showReveal(revRes, true);
    } else if (stateParam === 'erreur') {
      buildPreviewBand(v);
      showError(errorText('tideworn.error.internal'));
    } else {
      setIdle('');
      buildPreviewBand(v);
    }

    T.registerPage('coffres', handleState);
  }

  init();
})();
