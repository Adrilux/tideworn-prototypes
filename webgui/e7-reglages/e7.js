/*! E7 — Réglages · page e7-reglages · accent #A8B6C8
 * Lit window.TIDEWORN_DEMO_DATA et passe par window.tideworn (bridge v1.1).
 * Aucune injection de balisage, aucun stockage persistant, aucun tirage aléatoire :
 * tout le DOM dynamique est construit via createElement/textContent.
 */
(function () {
  'use strict';

  var doc = document;
  var tw = window.tideworn;
  var DATA = window.TIDEWORN_DEMO_DATA || { player: {}, i18n: {} };
  var STATE = tw.getParam('state') || 'nominal';
  var KNOWN_STATES = ['nominal', 'modifie', 'reduites', 'defauts', 'indisponible'];
  if (KNOWN_STATES.indexOf(STATE) === -1) STATE = 'nominal';
  var ROUTES = {
    'e1-menu': '../e1-menu/', 'e2-personnage': '../e2-personnage/',
    'e3-competences': '../e3-competences/', 'e4-argent': '../e4-argent/',
    'e5-quetes': '../e5-quetes/', 'e6-equipement': '../e6-equipement/',
    'e7-reglages': '../e7-reglages/', 'e8-coffres': '../e8-coffres/',
    'inventaire': '../inventaire/', 'marchand': '../marchand/',
    'quete-pnj': '../quete-pnj/', 'dialogue-pnj': '../dialogue-pnj/',
    'coffres': '../coffres/'
  };

  /* Valeurs par défaut : contrat v1.1 + réglages locaux (graphismes, HUD, contrôles, langue, accessibilité). */
  var DEFAULTS = {
    animationsReduites: false,
    echelleInterface: 100,
    masquerConseils: false,
    volumeMusique: 70,
    volumeEffets: 80,
    volumeAmbiance: 60,
    volumeMaitre: 100,
    mute: false,
    confirmationAchat: true,
    tailleTexte: 100,
    contrasteEleve: false,
    qualiteGraphismes: 'eleve',
    qualiteWebgui: '0.85',
    distanceRendu: 8,
    limiteurFps: true,
    particules: 100,
    sensibilite: 100,
    afficherHud: true,
    suiviQuetesEcran: true,
    notifications: true,
    langue: 'fr'
  };

  var BOUNDS = {
    echelleInterface: [75, 125],
    volumeMusique: [0, 100],
    volumeEffets: [0, 100],
    volumeAmbiance: [0, 100],
    volumeMaitre: [0, 100],
    tailleTexte: [90, 120],
    distanceRendu: [4, 16],
    particules: [0, 100],
    sensibilite: [10, 200]
  };

  var ENUMS = {
    qualiteGraphismes: ['faible', 'moyen', 'eleve'],
    qualiteWebgui: ['0.667', '0.85', '1.0'],
    langue: ['fr']
  };

  var TABS = ['audio', 'graphismes', 'controles', 'hud', 'langue', 'accessibilite'];

  var QUALITE_LABELS = { faible: 'Faible', moyen: 'Moyen', eleve: 'Élevé' };
  var WEBGUI_LABELS = { '0.667': 'Économique (0,667×)', '0.85': 'Équilibré (0,85×)', '1.0': 'Net (1,0×)' };
  var LANGUE_LABELS = { fr: 'Français' };
  /* Champ lecture seule renduWebgui (hors DEFAULTS : jamais émis par settings.set). */
  var RENDU_LABELS = { gl: 'GPU (OpenGL)', cpu: 'CPU (bitmap)' };

  var PREVIEW = [
    { key: 'animationsReduites', label: 'Animations réduites', fmt: 'onoff' },
    { key: 'tailleTexte', label: 'Taille du texte', fmt: 'percent' },
    { key: 'echelleInterface', label: 'Échelle de l’interface', fmt: 'percent' },
    { key: 'contrasteEleve', label: 'Contraste élevé', fmt: 'onoff' },
    { key: 'volumeMusique', label: 'Musique', fmt: 'percent' },
    { key: 'volumeEffets', label: 'Effets sonores', fmt: 'percent' },
    { key: 'volumeAmbiance', label: 'Ambiance', fmt: 'percent' },
    { key: 'qualiteGraphismes', label: 'Qualité graphique', fmt: 'quality' },
    { key: 'qualiteWebgui', label: 'Qualité d’affichage WebGUI', fmt: 'webgui' },
    { key: 'confirmationAchat', label: 'Confirmation avant achat', fmt: 'onoff' },
    { key: 'langue', label: 'Langue', fmt: 'langue' }
  ];

  var model = {
    player: null,
    draft: {},
    applied: {},
    renduWebgui: 'cpu',
    tab: 'audio',
    state: STATE,
    lastFocus: null
  };
  var toastTimer = null;
  var captureMode = false;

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
  function keysOf(obj) { return Object.keys(obj); }

  /* ---------- Toasts ---------- */
  function showToast(kind, message) {
    var node = byId('toast');
    if (!node || !message) return;
    var cls = kind === 'erreur' ? 'est-erreur' : kind === 'succes' ? 'est-succes' : 'est-info';
    node.className = 'toast est-visible ' + cls;
    clear(node);
    node.appendChild(icon(kind === 'erreur' ? 'alert' : kind === 'succes' ? 'check' : 'spark'));
    node.appendChild(el('span', null, message));
    if (toastTimer) window.clearTimeout(toastTimer);
    if (!captureMode) {
      toastTimer = window.setTimeout(function () {
        node.className = 'toast ' + cls;
      }, 3500);
    }
  }
  function hideToast() {
    var node = byId('toast');
    if (node) node.className = 'toast';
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

  /* ---------- Normalisation des réglages reçus ---------- */
  /* Le réglage qualiteWebgui arrive en nombre côté hôte (0.667 / 0.85 / 1.0) et la page le
   * manipule en chaîne canonique pour les options du select ; on rapproche la valeur du niveau
   * le plus proche sans jamais l'arrondir. */
  function coerceQualiteWebgui(val) {
    if (val == null) return DEFAULTS.qualiteWebgui;
    var raw = String(val).replace(',', '.');
    if (raw === '') return DEFAULTS.qualiteWebgui;
    var n = Number(raw);
    if (!isFinite(n)) return DEFAULTS.qualiteWebgui;
    var levels = ENUMS.qualiteWebgui;
    var best = levels[0];
    var bestDist = Math.abs(n - Number(best));
    for (var i = 1; i < levels.length; i++) {
      var d = Math.abs(n - Number(levels[i]));
      if (d < bestDist) { best = levels[i]; bestDist = d; }
    }
    return best;
  }

  /* L'hôte attend un nombre pour les clés numériques : la page convertit la chaîne du select. */
  function wireValue(key, val) {
    if (key === 'qualiteWebgui') return Number(val);
    return val;
  }

  function coerce(key, val) {
    var def = DEFAULTS[key];
    if (key === 'qualiteWebgui') return coerceQualiteWebgui(val);
    if (typeof def === 'boolean') {
      if (typeof val === 'boolean') return val;
      if (val === 'true' || val === 1 || val === '1') return true;
      if (val === 'false' || val === 0 || val === '0') return false;
      return def;
    }
    if (typeof def === 'number') {
      var n = Number(val);
      if (!isFinite(n)) return def;
      var b = BOUNDS[key];
      if (b) {
        if (n < b[0]) n = b[0];
        if (n > b[1]) n = b[1];
      }
      return Math.round(n);
    }
    if (typeof def === 'string') {
      var s = String(val == null ? '' : val);
      var allowed = ENUMS[key];
      if (allowed && allowed.indexOf(s) === -1) return def;
      return s || def;
    }
    return val == null ? def : val;
  }

  function normalizeSettings(raw) {
    var out = clone(DEFAULTS);
    if (!raw || typeof raw !== 'object') return out;
    var keys = keysOf(DEFAULTS);
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      var v = raw[k];
      /* Compatibilité avec les clés du modèle de démo de bridge.js */
      if (v == null && k === 'masquerConseils' && raw.conseils != null) v = !raw.conseils;
      if (v == null && k === 'volumeMusique' && raw.musique != null) v = raw.musique;
      if (v == null && k === 'volumeEffets' && raw.effets != null) v = raw.effets;
      if (v == null && k === 'volumeAmbiance' && raw.ambiance != null) v = raw.ambiance;
      if (v != null) out[k] = coerce(k, v);
    }
    return out;
  }

  function isDirty() {
    var keys = keysOf(DEFAULTS);
    for (var i = 0; i < keys.length; i++) {
      if (model.draft[keys[i]] !== model.applied[keys[i]]) return true;
    }
    return false;
  }

  /* ---------- Onglets ---------- */
  function renderTabs() {
    for (var i = 0; i < TABS.length; i++) {
      var id = TABS[i];
      var tab = byId('e7-tab-' + id);
      var panel = byId('e7-panel-' + id);
      var actif = model.tab === id;
      if (tab) {
        tab.classList.toggle('est-actif', actif);
        tab.setAttribute('aria-selected', actif ? 'true' : 'false');
        tab.setAttribute('tabindex', actif ? '0' : '-1');
      }
      if (panel) panel.hidden = !actif;
    }
  }

  function selectTab(id, focus) {
    if (TABS.indexOf(id) === -1) return;
    model.tab = id;
    renderTabs();
    if (focus) {
      var btn = byId('e7-tab-' + id);
      if (btn) btn.focus();
    }
  }

  /* ---------- Contrôles ---------- */
  function formatOutput(ctrl, val) {
    var unit = ctrl.getAttribute('data-unit') || '';
    var num = Number(val);
    if (!isFinite(num)) num = 0;
    var txt = String(Math.round(num));
    if (unit === '%') return txt + '\u00a0%';
    if (unit) return txt + '\u00a0' + unit;
    return txt;
  }

  function renderControls() {
    var controls = doc.querySelectorAll('[data-setting]');
    for (var i = 0; i < controls.length; i++) {
      var ctrl = controls[i];
      var key = ctrl.getAttribute('data-setting');
      if (!key || !Object.prototype.hasOwnProperty.call(DEFAULTS, key)) continue;
      var val = model.draft[key];
      if (ctrl.tagName === 'SELECT') {
        ctrl.value = String(val);
      } else if (ctrl.type === 'checkbox') {
        var on = !!val;
        ctrl.checked = on;
        ctrl.setAttribute('aria-checked', on ? 'true' : 'false');
        var etat = byId('e7-etat-' + key);
        if (etat) etat.textContent = on ? 'Activé' : 'Désactivé';
      } else {
        ctrl.value = String(val);
        var out = byId('e7-out-' + key);
        if (out) out.textContent = formatOutput(ctrl, val);
      }
    }
  }

  function setControlValue(ctrl, val) {
    var key = ctrl.getAttribute('data-setting');
    if (!key || !Object.prototype.hasOwnProperty.call(DEFAULTS, key)) return;
    model.draft[key] = coerce(key, val);
    renderAll();
  }

  /* ---------- Badges et récapitulatif ---------- */
  function renderBadges() {
    var anim = byId('e7-badge-anim');
    if (anim) anim.hidden = !model.draft.animationsReduites;
    var modif = byId('e7-badge-modifie');
    if (modif) modif.hidden = !isDirty();
    var meta = byId('e7-preview-meta');
    if (meta) meta.textContent = isDirty() ? 'Modifié — non appliqué' : 'Valeurs actuelles';
  }

  function previewValue(item) {
    var val = model.draft[item.key];
    if (item.fmt === 'onoff') return { text: val ? 'Activé' : 'Désactivé', etat: val ? 'est-actif' : 'est-inactif' };
    if (item.fmt === 'percent') return { text: String(Math.round(Number(val) || 0)) + '\u00a0%', etat: '' };
    if (item.fmt === 'quality') return { text: QUALITE_LABELS[val] || String(val), etat: '' };
    if (item.fmt === 'webgui') return { text: WEBGUI_LABELS[val] || String(val), etat: '' };
    if (item.fmt === 'langue') return { text: LANGUE_LABELS[val] || String(val), etat: '' };
    return { text: String(val), etat: '' };
  }

  function renderPreview() {
    var list = byId('e7-preview-list');
    if (!list) return;
    clear(list);
    for (var i = 0; i < PREVIEW.length; i++) {
      var item = PREVIEW[i];
      var pv = previewValue(item);
      var row = el('div', 'list-row e7-pv-row');
      row.setAttribute('data-key', item.key);
      row.appendChild(el('span', 'e7-pv-label', item.label));
      var v = el('span', 'e7-pv-val' + (pv.etat ? ' ' + pv.etat : ''), pv.text);
      row.appendChild(v);
      list.appendChild(row);
    }
  }

  /* ---------- Effets visuels réels (animations réduites, contraste, taille) ---------- */
  function renderVisuals() {
    var root = doc.documentElement;
    /* La bascule « Réduire les animations » pose immédiatement html.animations-reduites. */
    root.classList.toggle('animations-reduites', !!model.draft.animationsReduites);
    root.classList.toggle('e7-contraste', !!model.applied.contrasteEleve);
    root.style.setProperty('--e7-taille', String((Number(model.applied.tailleTexte) || 100) / 100));
    root.style.setProperty('--e7-echelle', String((Number(model.applied.echelleInterface) || 100) / 100));
  }

  function renderRendu() {
    var node = byId('e7-renduWebgui');
    if (node) node.textContent = RENDU_LABELS[model.renduWebgui] || RENDU_LABELS.cpu;
  }

  function renderAll() {
    renderChip(model.player);
    renderRendu();
    var indispo = model.state === 'indisponible';
    var corps = byId('e7-corps');
    var etat = byId('etat-indisponible');
    if (corps) corps.hidden = indispo;
    if (etat) etat.hidden = !indispo;
    if (indispo) {
      closeModal(false);
      return;
    }
    renderTabs();
    renderControls();
    renderBadges();
    renderPreview();
    renderVisuals();
  }

  /* ---------- Modale « Rétablir les réglages par défaut ? » ---------- */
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

  function openModal(trigger) {
    if (model.state === 'indisponible') return;
    model.lastFocus = trigger || doc.activeElement || null;
    var modal = byId('modal-defauts');
    if (modal) modal.hidden = false;
    var confirmer = byId('modal-confirmer');
    if (confirmer) confirmer.focus();
  }

  function closeModal(restoreFocus) {
    var modal = byId('modal-defauts');
    if (modal) modal.hidden = true;
    if (restoreFocus !== false && model.lastFocus && model.lastFocus.focus) {
      try { model.lastFocus.focus(); } catch (e) { /* tolérant */ }
    }
    model.lastFocus = null;
  }

  function confirmDefaults() {
    if (model.state === 'indisponible') { closeModal(false); return; }
    var oldApplied = clone(model.applied);
    var defaults = clone(DEFAULTS);
    closeModal(true);
    model.draft = clone(defaults);
    model.applied = clone(defaults);
    var keys = keysOf(DEFAULTS);
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      if (oldApplied[k] !== defaults[k]) {
        tw.emitAction('settings.set', { key: k, value: wireValue(k, defaults[k]) });
      }
    }
    renderAll();
    showToast('succes', 'Paramètres par défaut rétablis.');
  }

  /* ---------- Appliquer : émet settings.set pour chaque valeur modifiée ---------- */
  function applyChanges() {
    if (model.state === 'indisponible') return;
    var keys = keysOf(DEFAULTS);
    var changed = [];
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      if (model.applied[k] !== model.draft[k]) changed.push(k);
    }
    model.applied = clone(model.draft);
    for (var j = 0; j < changed.length; j++) {
      tw.emitAction('settings.set', { key: changed[j], value: wireValue(changed[j], model.draft[changed[j]]) });
    }
    renderAll();
    showToast('succes', t('ui.feedback.reglages_enregistres'));
  }

  /* ---------- Interactions ---------- */
  function bind() {
    var tabs = byId('e7-tabs');
    if (tabs) {
      tabs.addEventListener('click', function (evt) {
        var tab = evt.target && evt.target.closest ? evt.target.closest('.tab[data-tab]') : null;
        if (!tab) return;
        selectTab(tab.getAttribute('data-tab'), false);
      });
      tabs.addEventListener('keydown', function (evt) {
        var key = evt.key;
        if (key !== 'ArrowLeft' && key !== 'ArrowRight' && key !== 'Home' && key !== 'End') return;
        evt.preventDefault();
        var idx = TABS.indexOf(model.tab);
        if (idx === -1) idx = 0;
        if (key === 'ArrowRight') idx = (idx + 1) % TABS.length;
        else if (key === 'ArrowLeft') idx = (idx - 1 + TABS.length) % TABS.length;
        else if (key === 'Home') idx = 0;
        else if (key === 'End') idx = TABS.length - 1;
        selectTab(TABS[idx], true);
      });
    }

    var controls = doc.querySelectorAll('[data-setting]');
    for (var i = 0; i < controls.length; i++) {
      (function (ctrl) {
        var evtName = (ctrl.tagName === 'SELECT') ? 'change' : (ctrl.type === 'checkbox' ? 'change' : 'input');
        ctrl.addEventListener(evtName, function () {
          if (model.state === 'indisponible') return;
          var val;
          if (ctrl.type === 'checkbox') val = !!ctrl.checked;
          else if (ctrl.tagName === 'SELECT') val = String(ctrl.value);
          else val = Number(ctrl.value);
          setControlValue(ctrl, val);
        });
      })(controls[i]);
    }

    var appliquer = byId('e7-appliquer');
    if (appliquer) appliquer.addEventListener('click', applyChanges);
    var defauts = byId('e7-defauts');
    if (defauts) defauts.addEventListener('click', function () { openModal(defauts); });

    var close = byId('modal-close');
    if (close) close.addEventListener('click', function () { closeModal(true); });
    var backdrop = byId('modal-backdrop');
    if (backdrop) backdrop.addEventListener('click', function () { closeModal(true); });
    var annuler = byId('modal-annuler');
    if (annuler) annuler.addEventListener('click', function () { closeModal(true); });
    var confirmer = byId('modal-confirmer');
    if (confirmer) confirmer.addEventListener('click', confirmDefaults);

    doc.addEventListener('keydown', function (evt) {
      var modal = byId('modal-defauts');
      if (!modal || modal.hidden) return;
      if (evt.key === 'Escape') {
        evt.preventDefault();
        closeModal(true);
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

  /* ---------- État initial et états URL (?state=) ---------- */
  function initialSettings() {
    var base = clone(DEFAULTS);
    if (STATE === 'modifie') {
      base.volumeMusique = 45;
      base.volumeEffets = 65;
      base.volumeAmbiance = 40;
      base.echelleInterface = 115;
      base.tailleTexte = 110;
      base.particules = 60;
      base.masquerConseils = true;
      base.confirmationAchat = false;
      model.draft = base;
      model.applied = clone(DEFAULTS);
    } else if (STATE === 'reduites') {
      base.animationsReduites = true;
      base.tailleTexte = 110;
      model.draft = clone(base);
      model.applied = clone(base);
    } else {
      model.draft = clone(base);
      model.applied = clone(base);
    }
    if (STATE === 'reduites') model.tab = 'accessibilite';
  }

  function applyStatePresentation() {
    if (STATE === 'indisponible') return;
    if (STATE === 'modifie') showToast('info', 'Modifié — réglages non appliqués.');
    else if (STATE === 'defauts') {
      /* L'état contractuel montre la modale de confirmation « Rétablir les réglages par défaut ? ». */
      openModal(byId('e7-defauts'));
      showToast('succes', 'Paramètres par défaut rétablis.');
    }
  }

  function init() {
    if (tw && typeof tw.applyCaptureParams === 'function') tw.applyCaptureParams();
    captureMode = (tw.getParam('capture') === '1') || doc.documentElement.classList.contains('capture');

    var d = tw.data ? tw.data() : DATA;
    model.player = clone((d && d.player) || DATA.player || {});
    initialSettings();

    tw.registerPage('e7-reglages', {
      routes: ROUTES,
      onState: function (st) {
        if (!st || typeof st !== 'object') return;
        if (st.player) model.player = st.player;
        if (st.error) {
          var msg = st.error.messageKey ? t(st.error.messageKey) : t('ui.erreur.achat_impossible');
          showToast('erreur', msg);
          return;
        }
        if (st.settings && typeof st.settings === 'object') {
          if (st.settings.renduWebgui != null) {
            var rendu = String(st.settings.renduWebgui);
            model.renduWebgui = (rendu === 'gl' || rendu === 'cpu') ? rendu : 'cpu';
          }
          var norm = normalizeSettings(st.settings);
          model.draft = norm;
          model.applied = clone(norm);
        }
        renderAll();
      },
      onError: function (err) {
        if (!err) return;
        var msg2 = err.messageKey ? t(err.messageKey) : t('ui.erreur.achat_impossible');
        showToast('erreur', msg2);
      },
      onAck: function (ack) {
        if (ack && ack.action === 'settings.set' && ack.ok === false) {
          showToast('erreur', ack.messageKey ? t(ack.messageKey) : t('ui.erreur.achat_impossible'));
        }
      }
    });

    bind();
    renderAll();
    if (typeof tw.applyHoverParam === 'function') tw.applyHoverParam();
    applyStatePresentation();
  }

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', init);
  else init();
})();
