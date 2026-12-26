/*!
 * bridge.js — pont Tideworn WebGUI, contrat 1.1 (additif sur 1.0)
 * ---------------------------------------------------------------------------
 * API v1.0 conservée : receive, registerPage, emitAction, isDemo, hasHost,
 *                     onAction, version, currentPage, lastAction, événement
 *                     « tideworn:action », hôte window.tidewornHost.sendAction.
 * Ajouts v1.1 : send, onState, request, state, ack, alias de pages
 *               (hub ↔ e1-menu, chest ↔ coffres), démo locale déterministe
 *               sur une copie de window.TIDEWORN_DEMO_DATA.
 *
 * Aucun réseau, aucun fetch, aucun eval, aucun stockage persistant.
 * Sans hôte, toutes les actions s’appliquent localement sans jamais lever.
 * Avec hôte, l’action part vers tidewornHost.sendAction(json) et l’état
 * revient par receive(...) ; un timeout de 10 s produit un ack d’échec.
 */
(function (win, doc) {
  'use strict';

  var CONTRACT = '1.1';
  var PENDING_TIMEOUT = 10000;
  /* Actions locales à la démo : jamais transmises à un hôte (point ouvert §8.7). */
  var DEMO_ONLY_ACTIONS = { 'stat.spend': true, 'skill.learn': true, 'grade.buy': true };

  /* ---------- Alias de pages (contrat 1.1) ---------- */
  var PAGE_ALIAS = { hub: 'e1-menu', chest: 'coffres' };
  var SCREEN_PAGE = {
    MAIN: 'e1-menu', HUB: 'e1-menu', MENU: 'e1-menu',
    CHARACTER: 'e2-personnage', PERSONNAGE: 'e2-personnage',
    SKILLS: 'e3-competences', COMPETENCES: 'e3-competences',
    ECONOMY: 'e4-argent', ARGENT: 'e4-argent',
    QUESTS: 'e5-quetes', QUETES: 'e5-quetes',
    GEAR: 'e6-equipement', EQUIPEMENT: 'e6-equipement',
    OPTIONS: 'e7-reglages', REGLAGES: 'e7-reglages',
    LOOTBOXES: 'e8-coffres', COFFRES: 'e8-coffres',
    INVENTORY: 'inventaire', INVENTAIRE: 'inventaire',
    MARCHAND: 'marchand', MERCHANT: 'marchand',
    QUETE_PNJ: 'quete-pnj', QUESTS_PNJ: 'quete-pnj',
    DIALOGUE: 'dialogue-pnj', PNJ: 'dialogue-pnj',
    ROULETTE: 'coffres', CHEST: 'coffres'
  };

  function normalizePage(name) {
    var n = String(name == null ? '' : name);
    if (!n) return '';
    if (n === 'coffres') return 'coffres';
    return PAGE_ALIAS[n] || n;
  }

  /* ---------- État interne ---------- */
  var pageName = '';
  var pageHandlers = null;
  var routes = {};
  var lastActionMsg = null;
  var lastStateMsg = null;
  var subscribers = [];
  var actionListeners = [];
  var pending = {};
  var earlyState = null;
  var requestCounter = 0;
  var demo = null;
  var demoCounter = 0;
  var listenersBound = false;
  var readySent = false;

  function clone(v) {
    if (v == null) return v;
    try { return JSON.parse(JSON.stringify(v)); } catch (e) { return v; }
  }

  function hasHost() {
    return typeof win.tidewornHost === 'object' && win.tidewornHost !== null &&
      typeof win.tidewornHost.sendAction === 'function';
  }

  function isDemo() {
    return !hasHost();
  }

  function currentPage() {
    return pageName || normalizePage(doc.body ? doc.body.getAttribute('data-page') : '');
  }

  function dispatch(name, detail) {
    try {
      var evt;
      if (typeof win.CustomEvent === 'function') evt = new win.CustomEvent(name, { detail: detail });
      else { evt = doc.createEvent('CustomEvent'); evt.initCustomEvent(name, false, false, detail); }
      win.dispatchEvent(evt);
    } catch (e) { /* tolérant : ne jamais lever */ }
  }

  /* ---------- Modèle de démonstration (copie de TIDEWORN_DEMO_DATA) ---------- */
  function sourceData() {
    return win.TIDEWORN_DEMO_DATA && typeof win.TIDEWORN_DEMO_DATA === 'object' ? win.TIDEWORN_DEMO_DATA : null;
  }

  function ensureDemo() {
    if (demo) return demo;
    var src = sourceData();
    if (!src) {
      demo = {
        player: { id: 'Player528', nom: 'Player528', titre: 'Veilleur du Seuil', classe: 'guerrier_des_quais', niveau: 24, xp: 0, xpMax: 100, vie: 1, vieMax: 1, endurance: 1, enduranceMax: 1, pieces: 0, wornium: 0, pointsCompetences: 0, pointsAttributs: 0, suivi: [], attributs: {}, attributsBonus: {}, equipementResume: [], source: 'demo' },
        quests: [], pnjs: [], marchands: [], items: [], classes: [], coffres: [], i18n: {},
        economie: { grades: [], caisses: [], competences: [], historique: [] }
      };
      return demo;
    }
    demo = clone(src);
    if (demo.player && !Array.isArray(demo.player.suivi)) demo.player.suivi = [];
    if (!Array.isArray(demo.quests)) demo.quests = [];
    if (!Array.isArray(demo.economie.historique)) demo.economie.historique = [];
    if (!demo.economie.grades) demo.economie.grades = [];
    if (!demo.economie.caisses) demo.economie.caisses = [];
    demo.settings = { animationsReduites: false, confirmationAchat: true, conseils: true, echelleInterface: 100, tailleTexte: 100, musique: 70, effets: 80, ambiance: 60, mute: false };
    demo.selection = null;
    demo.dialogue = null;
    demo.variante = 'ecume';
    demo.coffresOuverts = 0;
    syncQuestSuivi();
    return demo;
  }

  function syncQuestSuivi() {
    var d = demo;
    if (!d) return;
    var suivi = d.player && Array.isArray(d.player.suivi) ? d.player.suivi : [];
    for (var i = 0; i < d.quests.length; i++) {
      d.quests[i].suivi = suivi.indexOf(d.quests[i].id) !== -1;
    }
  }

  function findQuest(d, questId) {
    var id = String(questId == null ? '' : questId);
    for (var i = 0; i < d.quests.length; i++) {
      if (d.quests[i].id === id || d.quests[i].id === 'tideworn:' + id) return d.quests[i];
    }
    return null;
  }

  function findClasse(d, classeId) {
    var id = String(classeId == null ? d.player.classe : classeId);
    for (var i = 0; i < d.classes.length; i++) {
      if (d.classes[i].id === id || d.classes[i].id === 'tideworn:' + id) return d.classes[i];
    }
    return d.classes.length ? d.classes[0] : null;
  }

  function questReady(q) {
    if (!q || !q.objectifs || !q.objectifs.length) return false;
    for (var i = 0; i < q.objectifs.length; i++) {
      var o = q.objectifs[i];
      if (Number(o.x) < Number(o.y)) return false;
    }
    return true;
  }

  function slug(v) { return String(v == null ? '' : v).replace(/^tideworn:/, ''); }

  function addHistorique(d, libelle, montant, devise) {
    d.economie.historique.unshift({ date: '2026-12-26', libelle: libelle, montant: montant, devise: devise, source: 'demo' });
    if (d.economie.historique.length > 12) d.economie.historique.length = 12;
  }

  /* PRNG déterministe FNV-1a (jamais Math.random) — utilisé pour la roulette. */
  function fnv1a(str) {
    var h = 2166136261;
    var s = String(str);
    for (var i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = (h + ((h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24))) >>> 0;
    }
    return h >>> 0;
  }

  /* ---------- Application locale des actions (mode démo) ---------- */
  function ackOf(action, result, feedback) {
    return {
      type: 'ack', contract: CONTRACT, requestId: result && result.requestId ? result.requestId : null,
      action: action, ok: !!(result && result.ok !== false),
      code: result && result.code ? result.code : (result && result.ok === false ? 'refus' : 'ok'),
      messageKey: feedback && feedback.key ? feedback.key : null,
      feedback: feedback || null,
      page: currentPage()
    };
  }

  function demoApply(msg) {
    var d = ensureDemo();
    var action = String(msg.action || '');
    var p = msg || {};
    var feedback = null;
    var result = { ok: true };

    if (action === 'nav') {
      var target = SCREEN_PAGE[String(p.screen || '').toUpperCase()] || normalizePage(p.page || '');
      result = { ok: true, page: target };
    } else if (action === 'close') {
      result = { ok: true, closed: true };
    } else if (action === 'accept') {
      action = 'quest.accept';
      if (!p.questId) p.questId = 'tideworn:la_veille_faiblit';
    }

    if (action === 'quest.accept') {
      var q = findQuest(d, p.questId);
      if (!q) { result = { ok: false }; feedback = { type: 'erreur', key: 'ui.erreur.prerequis_manquant' }; }
      else if (q.etat === 'en-cours' || q.etat === 'a-reclamer' || q.etat === 'terminee') {
        result = { ok: false, code: 'deja' }; feedback = { type: 'info', key: 'ui.feedback.quete_deja_acceptee' };
      } else if (q.etat === 'verrouillee') {
        result = { ok: false, code: 'verrouillee' }; feedback = { type: 'erreur', key: 'ui.erreur.prerequis_manquant' };
      } else {
        q.etat = 'en-cours';
        if (q.objectifs) for (var qi = 0; qi < q.objectifs.length; qi++) if (typeof q.objectifs[qi].x !== 'number') q.objectifs[qi].x = 0;
        feedback = { type: 'succes', key: 'ui.feedback.quete_acceptee' };
      }
    } else if (action === 'quest.abandon') {
      var qa = findQuest(d, p.questId);
      if (!qa) { result = { ok: false }; feedback = { type: 'erreur', key: 'ui.erreur.prerequis_manquant' }; }
      else {
        qa.etat = 'disponible';
        if (qa.objectifs) for (var ai = 0; ai < qa.objectifs.length; ai++) qa.objectifs[ai].x = 0;
        var idx = d.player.suivi.indexOf(qa.id);
        if (idx !== -1) d.player.suivi.splice(idx, 1);
        syncQuestSuivi();
        feedback = { type: 'info', key: 'ui.feedback.abandonnee' };
      }
    } else if (action === 'quest.claim') {
      var qc = findQuest(d, p.questId);
      if (!qc) { result = { ok: false }; feedback = { type: 'erreur', key: 'ui.erreur.prerequis_manquant' }; }
      else if (qc.etat !== 'a-reclamer' && !questReady(qc)) {
        result = { ok: false, code: 'objectif' }; feedback = { type: 'erreur', key: 'ui.e1.quete_en_cours' };
      } else {
        qc.etat = 'terminee';
        if (qc.recompenses) {
          d.player.xp = Number(d.player.xp || 0) + Number(qc.recompenses.xp || 0);
          d.player.pieces = Number(d.player.pieces || 0) + Number(qc.recompenses.pieces || 0);
          addHistorique(d, 'Quête : ' + (qc.nom || slug(qc.id)), Number(qc.recompenses.pieces || 0), 'coins');
        }
        var idxc = d.player.suivi.indexOf(qc.id);
        if (idxc !== -1) d.player.suivi.splice(idxc, 1);
        syncQuestSuivi();
        feedback = { type: 'succes', key: 'ui.feedback.recompenses_reclamees' };
      }
    } else if (action === 'quest.track') {
      var qt = findQuest(d, p.questId);
      if (!qt) { result = { ok: false }; feedback = { type: 'erreur', key: 'ui.erreur.prerequis_manquant' }; }
      else if (d.player.suivi.indexOf(qt.id) !== -1) {
        result = { ok: false, code: 'deja' }; feedback = { type: 'info', key: 'ui.feedback.deja_suivie' };
      } else if (d.player.suivi.length >= 3) {
        result = { ok: false, code: 'max' }; feedback = { type: 'erreur', key: 'ui.feedback.trois_max' };
      } else {
        d.player.suivi.push(qt.id);
        syncQuestSuivi();
        feedback = { type: 'succes', key: 'ui.feedback.quete_suivie' };
      }
    } else if (action === 'shop.buy') {
      var menuId = String(p.menuId || '');
      var entryId = String(p.entryId || '');
      var qty = Math.max(1, parseInt(p.quantity, 10) || 1);
      var shop = null;
      for (var mi = 0; mi < d.marchands.length; mi++) {
        if (slug(d.marchands[mi].menuId) === slug(menuId) || d.marchands[mi].id === menuId) { shop = d.marchands[mi]; break; }
      }
      var art = null;
      if (shop) for (var aj = 0; aj < shop.articles.length; aj++) if (shop.articles[aj].entryId === entryId) { art = shop.articles[aj]; break; }
      if (!shop || !art) { result = { ok: false, code: 'introuvable' }; feedback = { type: 'erreur', key: 'ui.erreur.achat_impossible' }; }
      else if (Number(art.stock) < qty) { result = { ok: false, code: 'stock' }; feedback = { type: 'erreur', key: 'ui.erreur.stock_epuise' }; }
      else if (Number(d.player.pieces) < Number(art.prix) * qty) { result = { ok: false, code: 'pieces' }; feedback = { type: 'erreur', key: 'ui.erreur.pieces_insuffisantes' }; }
      else {
        art.stock = Number(art.stock) - qty;
        var total = Number(art.prix) * qty;
        if (art.devise === 'wornium') d.player.wornium = Number(d.player.wornium) - total;
        else d.player.pieces = Number(d.player.pieces) - total;
        addHistorique(d, art.label + ' ×' + qty, -total, art.devise || 'coins');
        feedback = { type: 'succes', key: 'ui.feedback.achat_effectue' };
      }
    } else if (action === 'settings.set') {
      var key = String(p.key || '');
      if (key) d.settings[key] = p.value;
      feedback = { type: 'succes', key: 'ui.feedback.reglages_enregistres' };
    } else if (action === 'inventory.select') {
      d.selection = { slot: p.slot == null ? null : p.slot, itemId: p.itemId == null ? null : p.itemId };
    } else if (action === 'dialogue.next') {
      d.dialogue = { pnjId: p.pnjId || null, page: Math.max(0, parseInt(p.page, 10) || 0) };
    } else if (action === 'dialogue.close') {
      d.dialogue = null;
    } else if (action === 'dialogue.open.merchant') {
      d.dialogue = { pnjId: p.pnjId || null, menuId: p.menuId || null, target: 'marchand' };
      result = { ok: true, page: 'marchand' };
    } else if (action === 'dialogue.open.quests') {
      d.dialogue = { pnjId: p.pnjId || null, menuId: p.menuId || null, target: 'quete-pnj' };
      result = { ok: true, page: 'quete-pnj' };
    } else if (action === 'stat.spend') {
      var attr = String(p.attribut || p.attributs || '');
      if (Number(d.player.pointsAttributs) <= 0) { result = { ok: false, code: 'points' }; feedback = { type: 'erreur', key: 'ui.feedback.aucun_point_attribut' }; }
      else if (attr && Object.prototype.hasOwnProperty.call(d.player.attributs || {}, attr)) {
        d.player.attributs[attr] = Number(d.player.attributs[attr] || 0) + 1;
        d.player.pointsAttributs = Number(d.player.pointsAttributs) - 1;
        feedback = { type: 'succes', key: 'ui.feedback.attribut_ameliore' };
      } else { result = { ok: false, code: 'attribut' }; feedback = { type: 'erreur', key: 'ui.feedback.aucun_point_attribut' }; }
    } else if (action === 'skill.learn') {
      var cl = findClasse(d, p.classeId);
      var node = null;
      if (cl) for (var ni = 0; ni < cl.noeuds.length; ni++) if (cl.noeuds[ni].id === p.nodeId) { node = cl.noeuds[ni]; break; }
      if (!cl || !node) { result = { ok: false, code: 'introuvable' }; feedback = { type: 'erreur', key: 'ui.erreur.prerequis_manquant' }; }
      else if (node.appris) { result = { ok: false, code: 'deja' }; feedback = { type: 'info', key: 'ui.erreur.deja_appris' }; }
      else {
        var missing = [];
        for (var pi = 0; pi < node.prerequis.length; pi++) {
          var pre = node.prerequis[pi]; var found = false;
          for (var pj = 0; pj < cl.noeuds.length; pj++) if (cl.noeuds[pj].id === pre && cl.noeuds[pj].appris) { found = true; break; }
          if (!found) missing.push(pre);
        }
        if (missing.length) {
          var names = [];
          for (var mk = 0; mk < missing.length; mk++) for (var mj = 0; mj < cl.noeuds.length; mj++) if (cl.noeuds[mj].id === missing[mk]) names.push(cl.noeuds[mj].nom);
          result = { ok: false, code: 'prerequis', missing: missing, noms: names };
          feedback = { type: 'erreur', key: 'ui.erreur.apprenez_d_abord', params: [names.join(', ')] };
        } else if (Number(d.player.pointsCompetences) < Number(node.cost)) {
          result = { ok: false, code: 'points' }; feedback = { type: 'erreur', key: 'ui.erreur.points_insuffisants' };
        } else {
          node.appris = true;
          d.player.pointsCompetences = Number(d.player.pointsCompetences) - Number(node.cost);
          feedback = { type: 'succes', key: 'ui.feedback.pouvoir_appris' };
        }
      }
    } else if (action === 'grade.buy') {
      var g = null;
      for (var gi = 0; gi < d.economie.grades.length; gi++) if (d.economie.grades[gi].entryId === p.entryId) { g = d.economie.grades[gi]; break; }
      if (!g) { result = { ok: false, code: 'introuvable' }; feedback = { type: 'erreur', key: 'ui.erreur.achat_impossible' }; }
      else if (g.possede) { result = { ok: false, code: 'deja' }; feedback = { type: 'info', key: 'ui.feedback.grade_debloque' }; }
      else if (Number(d.player.pieces) < Number(g.prix)) { result = { ok: false, code: 'pieces' }; feedback = { type: 'erreur', key: 'ui.e4.solde_insuffisant' }; }
      else {
        d.player.pieces = Number(d.player.pieces) - Number(g.prix);
        g.possede = true;
        addHistorique(d, 'Grade : ' + g.label, -Number(g.prix), g.devise || 'coins');
        feedback = { type: 'succes', key: 'ui.feedback.grade_debloque' };
      }
    } else if (action === 'chest.select') {
      d.variante = String(p.variantId || p.variant || d.variante || 'ecume');
      result = { ok: true, variantId: d.variante };
    } else if (action === 'chest.open') {
      var vid = String(p.variantId || p.variant || d.variante || 'ecume');
      var chest = null;
      for (var ci = 0; ci < d.coffres.length; ci++) if (d.coffres[ci].id === vid) { chest = d.coffres[ci]; break; }
      if (!chest) { result = { ok: false, code: 'introuvable' }; feedback = { type: 'erreur', key: 'ui.erreur.achat_impossible' }; }
      else if (Number(d.player.wornium) < Number(chest.prix)) { result = { ok: false, code: 'wornium' }; feedback = { type: 'erreur', key: 'ui.erreur.wornium_insuffisant' }; }
      else {
        d.player.wornium = Number(d.player.wornium) - Number(chest.prix);
        d.coffresOuverts = Number(d.coffresOuverts || 0) + 1;
        demoCounter++;
        var totalP = 0;
        for (var li = 0; li < chest.lots.length; li++) totalP += Number(chest.lots[li].poids || 0);
        var roll = totalP > 0 ? fnv1a(vid + ':' + d.coffresOuverts + ':' + demoCounter) % totalP : 0;
        var acc = 0; var lot = chest.lots[0] || null;
        for (var lj = 0; lj < chest.lots.length; lj++) {
          acc += Number(chest.lots[lj].poids || 0);
          if (roll < acc) { lot = chest.lots[lj]; break; }
        }
        if (lot && typeof lot.worniumGain === 'number') d.player.wornium = Number(d.player.wornium) + Number(lot.worniumGain);
        addHistorique(d, chest.nom, -Number(chest.prix), 'wornium');
        result = { ok: true, variantId: vid, lot: lot ? { id: lot.id, nom: lot.nom, rarete: lot.rarete, quantite: lot.quantite, worniumGain: lot.worniumGain || 0 } : null };
        feedback = { type: 'succes', key: 'ui.feedback.achat_effectue' };
      }
    }

    result.requestId = p.requestId || null;
    return { result: result, feedback: feedback };
  }

  /* ---------- Achat immédiat (démo) : utilisé par les pages pour le retour ---------- */
  function feedbackText(fb) {
    if (!fb) return '';
    var key = fb.key || '';
    var txt = i18n(key);
    if (fb.params && fb.params.length) {
      for (var i = 0; i < fb.params.length; i++) txt = txt.replace('%s', fb.params[i]);
    }
    return txt;
  }

  function emitAck(ack) {
    var fb = ack.feedback;
    if (fb && fb.key) {
      var text = feedbackText(fb);
      dispatch('tideworn:toast', { type: fb.type || 'info', key: fb.key, message: text });
      var evt = ack; evt.message = text;
    }
    dispatch('tideworn:ack', ack);
    if (pageHandlers && typeof pageHandlers.onAck === 'function') {
      try { pageHandlers.onAck(ack); } catch (e) { /* tolérant */ }
    }
  }

  /* ---------- Notifications d’état ---------- */
  function buildPageState(page) {
    var d = ensureDemo();
    var p = normalizePage(page || currentPage());
    var base = {
      page: p, contract: CONTRACT,
      player: clone(d.player),
      quests: clone(d.quests),
      offline: false
    };
    if (p === 'e2-personnage') {
      var cl = findClasse(d);
      return {
        page: p, contract: CONTRACT,
        player: clone(d.player),
        classe: clone(cl),
        attributs: clone(d.player.attributs),
        attributsBonus: clone(d.player.attributsBonus),
        equipementResume: clone(d.player.equipementResume || [])
      };
    }
    if (p === 'e3-competences') {
      var cl3 = findClasse(d);
      var noeuds = cl3 ? clone(cl3.noeuds) : [];
      var pouvoirs = {};
      if (cl3) for (var i = 0; i < cl3.pouvoirs.length; i++) pouvoirs[cl3.pouvoirs[i].id] = clone(cl3.pouvoirs[i]);
      return {
        page: p, contract: CONTRACT,
        classe: cl3 ? clone({ id: cl3.id, nom: cl3.nom, role: cl3.role, description: cl3.description, accent: cl3.accent }) : null,
        points: Number(d.player.pointsCompetences || 0),
        rang: cl3 ? cl3.noeuds.reduce(function (m, n) { return n.appris && n.row > m ? n.row : m; }, 0) : 0,
        noeuds: noeuds, pouvoirs: pouvoirs
      };
    }
    if (p === 'e4-argent') {
      return {
        page: p, contract: CONTRACT,
        player: clone(d.player),
        grades: clone(d.economie.grades),
        caisses: clone(d.economie.caisses),
        historique: clone(d.economie.historique)
      };
    }
    if (p === 'e8-coffres' || p === 'coffres') {
      return {
        page: p, contract: CONTRACT,
        player: clone(d.player), coffres: clone(d.coffres),
        variante: d.variante || 'ecume', coffresOuverts: d.coffresOuverts
      };
    }
    if (p === 'marchand') {
      return {
        page: p, contract: CONTRACT,
        player: clone(d.player), marchands: clone(d.marchands),
        dialogue: clone(d.dialogue)
      };
    }
    if (p === 'dialogue-pnj' || p === 'quete-pnj') {
      return {
        page: p, contract: CONTRACT,
        player: clone(d.player), pnjs: clone(d.pnjs), quests: clone(d.quests),
        dialogue: clone(d.dialogue)
      };
    }
    return base;
  }

  function notifyState(msg) {
    lastStateMsg = msg;
    dispatch('tideworn:state', msg);
    var mp = normalizePage(msg && msg.page ? msg.page : '');
    var forMe = !mp || mp === currentPage();
    if (forMe && pageHandlers && typeof pageHandlers.onState === 'function') {
      try { pageHandlers.onState(msg); } catch (e) { /* tolérant */ }
    }
    for (var i = 0; i < subscribers.length; i++) {
      try { subscribers[i](msg); } catch (e) { /* tolérant */ }
    }
  }

  function pushDemoState() {
    notifyState(buildPageState(currentPage()));
  }

  /* ---------- API v1.0 conservée ---------- */
  function registerPage(name, handlers) {
    pageName = normalizePage(name);
    /* v1.0 : registerPage(page, onState) ; v1.1 : registerPage(page, { onState, onAck, onError, onNavigate, routes }) */
    if (typeof handlers === 'function') pageHandlers = { onState: handlers };
    else pageHandlers = handlers || {};
    if (pageHandlers && pageHandlers.routes && typeof pageHandlers.routes === 'object') {
      for (var k in pageHandlers.routes) if (Object.prototype.hasOwnProperty.call(pageHandlers.routes, k)) routes[normalizePage(k)] = pageHandlers.routes[k];
    }
    bindWindowEvents();
    /* v1.0 : signale le chargement de la page (hôte ou événement local en démo). */
    readySent = false;
    emitAction('ready', { bridge: CONTRACT, demo: isDemo() });
    /* v1.0 : livre un état reçu avant l'enregistrement de la page. */
    if (earlyState) {
      var buffered = earlyState;
      earlyState = null;
      notifyState(buffered);
    }
    return api;
  }

  function onAction(listener) {
    if (typeof listener !== 'function') return function () {};
    actionListeners.push(listener);
    bindWindowEvents();
    dispatch('tideworn:action-subscribed', { page: currentPage() });
    return function () {
      var i = actionListeners.indexOf(listener);
      if (i !== -1) actionListeners.splice(i, 1);
    };
  }

  function emitAction(action, payload) {
    var msg = {};
    if (payload && typeof payload === 'object') for (var k in payload) if (Object.prototype.hasOwnProperty.call(payload, k)) msg[k] = payload[k];
    msg.action = String(action || '');
    msg.page = currentPage();
    msg.contract = CONTRACT;
    var isReady = msg.action === 'ready';
    /* Un seul ready par chargement de page (certaines pages l'émettent aussi). */
    if (isReady) {
      if (readySent) return msg;
      readySent = true;
    }
    lastActionMsg = msg;
    dispatch('tideworn:action', msg);
    for (var i = 0; i < actionListeners.length; i++) {
      try { actionListeners[i](msg); } catch (e) { /* tolérant */ }
    }
    if (hasHost() && DEMO_ONLY_ACTIONS[msg.action]) {
      /* Refus local doux : une action démo n'est jamais inventée côté hôte. */
      var refus = ackOf(msg.action, { ok: false, code: 'demo-seulement' }, { type: 'info', key: 'ui.erreur.hote_seulement' });
      refus.page = currentPage();
      emitAck(refus);
      return msg;
    }
    if (hasHost()) {
      try {
        win.tidewornHost.sendAction(JSON.stringify(msg));
      } catch (e) {
        /* tolérant : un hôte défaillant ne fait jamais lever la page */
      }
      return msg;
    }
    /* Démo : ready est signalé localement mais ne réapplique pas d'état
       (préserve les forçages de capture ?state= et évite un double rendu). */
    if (isReady) return msg;
    var applied = demoApply(msg);
    var ack = ackOf(msg.action, applied.result, applied.feedback);
    ack.page = currentPage();
    emitAck(ack);
    if (msg.action === 'nav' || (applied.result && applied.result.page)) handleNavigation(msg, applied.result);
    pushDemoState();
    return msg;
  }

  function handleNavigation(msg, result) {
    if (!result) return;
    var target = normalizePage(result.page || '');
    if (msg.action === 'dialogue.open.merchant') target = 'marchand';
    if (msg.action === 'dialogue.open.quests') target = 'quete-pnj';
    var detail = { screen: msg.screen || null, page: target, variant: msg.variantId || msg.variant || null, pnj: msg.pnjId || null, menu: msg.menuId || null };
    dispatch('tideworn:navigate', detail);
    if (pageHandlers && typeof pageHandlers.onNavigate === 'function') {
      try { pageHandlers.onNavigate(detail); return; } catch (e) { /* tolérant */ }
    }
    var href = routes[target];
    if (typeof href === 'string' && href) {
      try { win.location.assign(href); } catch (e) { /* tolérant */ }
    }
  }

  /* ---------- receive (v1.0, tolérant) ---------- */
  function receive(raw) {
    var msg = raw;
    if (typeof raw === 'string') {
      try { msg = JSON.parse(raw); } catch (e) { return false; }
    }
    if (!msg || typeof msg !== 'object') return false;

    if (msg.requestId && pending[msg.requestId]) {
      var req = pending[msg.requestId];
      if (msg.type === 'ack' || msg.action || msg.ok != null) {
        delete pending[msg.requestId];
        if (req.timer) { try { win.clearTimeout(req.timer); } catch (e) {} }
        req.resolve(msg);
      }
    }

    var page = normalizePage(msg.page || '');
    if (msg.type === 'ack') {
      if (msg.feedback) {
        var ftxt = feedbackText(msg.feedback);
        dispatch('tideworn:toast', { type: msg.feedback.type || 'info', key: msg.feedback.key, message: ftxt });
      }
      if (msg.error) {
        var etxt = msg.error.messageKey ? i18n(msg.error.messageKey) : '';
        dispatch('tideworn:toast', { type: 'erreur', key: msg.error.messageKey || '', message: etxt });
      }
      dispatch('tideworn:ack', msg);
      if (pageHandlers && typeof pageHandlers.onAck === 'function') {
        try { pageHandlers.onAck(msg); } catch (e) {}
      }
      return true;
    }

    if (msg.error) {
      var errTxt = msg.error.messageKey ? i18n(msg.error.messageKey) : '';
      dispatch('tideworn:toast', { type: 'erreur', key: msg.error.messageKey || '', message: errTxt });
      if (pageHandlers && typeof pageHandlers.onError === 'function') {
        try { pageHandlers.onError(msg.error); } catch (e) {}
      }
    }

    /* Un message d'erreur seul laisse l'état de la page inchangé (spec §5.2). */
    if (msg.error) return true;
    if (!pageHandlers) {
      /* v1.0 : mis en attente puis livré à registerPage (filtré par page). */
      earlyState = msg;
      return true;
    }
    var isForPage = !page || page === normalizePage(currentPage()) || (page === currentPage());
    if (isForPage) notifyState(msg);
    return true;
  }

  /* ---------- API v1.1 ---------- */
  function send(action, payload) {
    return emitAction(action, payload);
  }

  function onState(listener) {
    if (typeof listener !== 'function') return function () {};
    subscribers.push(listener);
    return function () {
      var i = subscribers.indexOf(listener);
      if (i !== -1) subscribers.splice(i, 1);
    };
  }

  function request(action, payload, options) {
    var opts = options || {};
    var timeoutMs = typeof opts.timeoutMs === 'number' && opts.timeoutMs > 0 ? opts.timeoutMs : PENDING_TIMEOUT;
    requestCounter++;
    var rid = 'req-' + requestCounter;
    var full = {};
    if (payload && typeof payload === 'object') for (var k in payload) if (Object.prototype.hasOwnProperty.call(payload, k)) full[k] = payload[k];
    full.requestId = rid;

    if (isDemo()) {
      return new Promise(function (resolve) {
        try {
          var applied = demoApply(Object.assign({ action: action, page: currentPage() }, full));
          var ack = ackOf(action, applied.result, applied.feedback);
          ack.requestId = rid;
          ack.page = currentPage();
          emitAck(ack);
          if (action === 'nav' || (applied.result && applied.result.page)) handleNavigation({ action: action, screen: full.screen, pnjId: full.pnjId, menuId: full.menuId, variantId: full.variantId }, applied.result);
          pushDemoState();
          resolve(ack);
        } catch (e) {
          resolve({ type: 'ack', contract: CONTRACT, requestId: rid, action: action, ok: false, code: 'exception', messageKey: opts.timeoutKey || 'ui.erreur.achat_impossible' });
        }
      });
    }

    return new Promise(function (resolve) {
      var settled = false;
      var timer = win.setTimeout(function () {
        if (settled) return;
        settled = true;
        delete pending[rid];
        var ack = { type: 'ack', contract: CONTRACT, requestId: rid, action: action, ok: false, code: 'timeout', messageKey: opts.timeoutKey || 'ui.erreur.achat_impossible' };
        dispatch('tideworn:toast', { type: 'erreur', message: i18n(ack.messageKey) });
        dispatch('tideworn:ack', ack);
        resolve(ack);
      }, timeoutMs);
      pending[rid] = {
        action: action, timer: timer,
        resolve: function (msg) { if (settled) return; settled = true; resolve(msg); }
      };
      try {
        var msg = {};
        if (payload && typeof payload === 'object') for (var k in payload) if (Object.prototype.hasOwnProperty.call(payload, k)) msg[k] = payload[k];
        msg.action = action; msg.requestId = rid; msg.page = currentPage(); msg.contract = CONTRACT;
        win.tidewornHost.sendAction(JSON.stringify(msg));
      } catch (e) {
        try { win.clearTimeout(timer); } catch (e2) {}
        delete pending[rid];
        settled = true;
        resolve({ type: 'ack', contract: CONTRACT, requestId: rid, action: action, ok: false, code: 'host-error', messageKey: opts.timeoutKey || 'ui.erreur.achat_impossible' });
      }
    });
  }

  function ack(payload) {
    return emitAction('ack', payload);
  }

  /* ---------- Liaison des événements fenêtre (une seule fois) ---------- */
  function bindWindowEvents() {
    if (listenersBound) return;
    listenersBound = true;
    try {
      win.addEventListener('tideworn:action', function (evt) {
        var msg = evt && evt.detail;
        if (!msg || typeof msg !== 'object') return;
        for (var i = 0; i < actionListeners.length; i++) {
          try { actionListeners[i](msg); } catch (e) {}
        }
        if (msg.action === 'nav' && msg.page && routes[normalizePage(SCREEN_PAGE[String(msg.screen || '').toUpperCase()] || '')]) {
          /* la navigation démo est déjà gérée par emitAction */
        }
      });
    } catch (e) { /* tolérant */ }
  }

  /* ---------- Utilitaires i18n / format / URL (jamais de clé brute affichée) ---------- */
  var nf = null;
  function formatNumber(n) {
    try {
      if (!nf && typeof win.Intl === 'object' && win.Intl.NumberFormat) nf = new win.Intl.NumberFormat('fr-FR');
      return nf ? nf.format(Number(n) || 0) : String(Number(n) || 0);
    } catch (e) { return String(Number(n) || 0); }
  }

  function i18n(key) {
    var k = String(key == null ? '' : key);
    var src = sourceData();
    var table = src && src.i18n ? src.i18n : {};
    var v = table[k];
    if (v == null) v = demo && demo.i18n ? demo.i18n[k] : undefined;
    if (v == null && k.indexOf('ui.') === 0) v = k;
    if (v == null) {
      /* Repli lisible : jamais de clé « tideworn.… » brute à l'écran */
      if (k.indexOf('tideworn.') === 0) {
        var parts = k.split('.');
        var slugPart = parts[parts.length - 1] || '';
        return slugPart ? slugPart.replace(/_/g, ' ') : '';
      }
      return k;
    }
    return String(v);
  }

  function getParam(name) {
    try {
      var q = win.location.search || '';
      if (q.charAt(0) === '?') q = q.slice(1);
      var parts = q.split('&');
      for (var i = 0; i < parts.length; i++) {
        if (!parts[i]) continue;
        var kv = parts[i].split('=');
        if (decodeURIComponent(kv[0]) === name) return decodeURIComponent(kv.slice(1).join('=') || '');
      }
    } catch (e) { /* tolérant */ }
    return null;
  }

  function applyCaptureParams() {
    try {
      if (getParam('capture') === '1') doc.documentElement.classList.add('capture');
      if (getParam('scale') === '2') doc.documentElement.classList.add('scale-2');
    } catch (e) { /* tolérant */ }
  }

  function applyHoverParam() {
    try {
      var id = getParam('hover');
      if (!id) return null;
      var node = doc.getElementById(id);
      if (node) node.classList.add('is-hover');
      return node;
    } catch (e) { return null; }
  }

  /* ---------- Objet public window.tideworn ---------- */
  var api = {
    version: CONTRACT,
    contract: CONTRACT,
    PENDING_TIMEOUT: PENDING_TIMEOUT,
    PAGE_ALIAS: PAGE_ALIAS,
    SCREEN_PAGE: SCREEN_PAGE,
    receive: receive,
    registerPage: registerPage,
    emitAction: emitAction,
    send: send,
    request: request,
    ack: ack,
    onAction: onAction,
    onState: onState,
    isDemo: isDemo,
    hasHost: hasHost,
    currentPage: currentPage,
    normalizePage: normalizePage,
    formatNumber: formatNumber,
    i18n: i18n,
    getParam: getParam,
    applyCaptureParams: applyCaptureParams,
    applyHoverParam: applyHoverParam,
    fnv1a: fnv1a,
    demoState: function () { return clone(ensureDemo()); },
    data: function () { return sourceData(); }
  };

  try {
    Object.defineProperty(api, 'lastAction', { get: function () { return clone(lastActionMsg); }, enumerable: true });
    Object.defineProperty(api, 'state', { get: function () { return clone(isDemo() ? ensureDemo() : (lastStateMsg || {})); }, enumerable: true });
  } catch (e) {
    api.lastAction = null;
  }

  win.tideworn = api;

  if (doc.readyState === 'loading') {
    doc.addEventListener('DOMContentLoaded', function () { applyCaptureParams(); });
  } else {
    applyCaptureParams();
  }
})(window, document);
