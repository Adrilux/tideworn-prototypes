/*! Menu de quête PNJ — page quete-pnj · accent #3ED6D6
 * Lit window.TIDEWORN_DEMO_DATA et passe par window.tideworn (bridge v1.1).
 * Aucune donnée injectée en HTML brut : tout est construit via createElement/textContent.
 */
(function () {
  'use strict';

  var win = window;
  var doc = document;
  var tw = win.tideworn;
  var DATA = win.TIDEWORN_DEMO_DATA || { player: {}, quests: [], pnjs: [], i18n: {} };

  var ROUTES = {
    'e1-menu': '../e1-menu/', 'e2-personnage': '../e2-personnage/',
    'e3-competences': '../e3-competences/', 'e4-argent': '../e4-argent/',
    'e5-quetes': '../e5-quetes/', 'e6-equipement': '../e6-equipement/',
    'e7-reglages': '../e7-reglages/', 'e8-coffres': '../e8-coffres/',
    'inventaire': '../inventaire/', 'marchand': '../marchand/',
    'quete-pnj': '../quete-pnj/', 'dialogue-pnj': '../dialogue-pnj/',
    'coffres': '../coffres/'
  };

  var STATE_ALIASES = {
    'disponible': 'disponible',
    'acceptee': 'acceptee',
    'accept\u00e9e': 'acceptee',
    'en-cours': 'en-cours',
    'en_cours': 'en-cours',
    'terminee': 'terminee',
    'termin\u00e9e': 'terminee',
    'abandon': 'abandon',
    'confirmation': 'abandon',
    'indisponible': 'indisponible',
    'a-reclamer': 'a-reclamer',
    'prete': 'a-reclamer',
    'pr\u00eate': 'a-reclamer'
  };

  var rawState = String(tw.getParam('state') || '').toLowerCase();
  var requestedState = STATE_ALIASES[rawState] || '';

  var model = {
    pnjId: '',
    donneur: null,
    pnjs: [],
    donors: [],
    allQuests: [],
    quests: [],
    player: {},
    selectedId: null,
    viewState: 'disponible',
    banner: null,
    pending: null,
    modalQuestId: null,
    lastFocus: null,
    claimedIds: {}
  };

  var toastTimer = null;

  /* ---------- Utilitaires DOM ---------- */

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
    if (win.tidewornIcons && typeof win.tidewornIcons.icon === 'function') return win.tidewornIcons.icon(name);
    return el('span', 'icon');
  }

  function clear(node) {
    while (node && node.firstChild) node.removeChild(node.firstChild);
  }

  function clone(v) {
    if (v == null) return v;
    try { return JSON.parse(JSON.stringify(v)); } catch (e) { return v; }
  }

  function findQuestIn(list, id) {
    if (!list || id == null) return null;
    for (var i = 0; i < list.length; i++) if (list[i] && list[i].id === id) return list[i];
    return null;
  }

  function findPnj(id) {
    for (var i = 0; i < model.pnjs.length; i++) if (model.pnjs[i] && model.pnjs[i].id === id) return model.pnjs[i];
    return null;
  }

  function mergeDonor(base, incoming) {
    var out = base && typeof base === 'object' ? clone(base) : {};
    if (incoming && typeof incoming === 'object') {
      for (var k in incoming) if (Object.prototype.hasOwnProperty.call(incoming, k)) out[k] = clone(incoming[k]);
    }
    return out;
  }

  function mergeQuest(all, quest) {
    if (!quest || !quest.id) return;
    for (var i = 0; i < all.length; i++) {
      if (all[i] && all[i].id === quest.id) { all[i] = clone(quest); return; }
    }
    all.push(clone(quest));
  }

  /* ---------- Toasts ---------- */

  function showToast(kind, message) {
    var node = byId('toast');
    if (!node || !message) return;
    var cls = kind === 'erreur' ? 'est-erreur' : kind === 'succes' ? 'est-succes' : 'est-info';
    node.className = 'toast est-visible ' + cls;
    clear(node);
    node.appendChild(icon(kind === 'erreur' ? 'alert' : kind === 'succes' ? 'check' : 'spark'));
    node.appendChild(el('span', null, message));
    if (toastTimer) win.clearTimeout(toastTimer);
    toastTimer = win.setTimeout(function () {
      node.className = 'toast ' + cls;
    }, 3500);
  }

  win.addEventListener('tideworn:toast', function (evt) {
    var d = evt && evt.detail ? evt.detail : {};
    showToast(d.type || 'info', d.message || '');
  });

  /* ---------- Chip joueur ---------- */

  function renderChip(p) {
    p = p || model.player || {};
    var init = byId('chip-initial');
    if (init) init.textContent = String(p.nom || 'Player528').charAt(0).toUpperCase();
    var name = byId('chip-name');
    if (name) name.textContent = p.nom || 'Player528';
    var lvl = byId('chip-level');
    if (lvl) lvl.textContent = t('ui.e1.niveau').replace('%s', fmt(p.niveau || 0));
    var coin = byId('chip-coins');
    if (coin) coin.textContent = fmt(p.pieces || 0);
    var wor = byId('chip-wornium');
    if (wor) wor.textContent = fmt(p.wornium || 0);
  }

  /* ---------- Donneurs & quêtes ---------- */

  function buildDonors(pnjs, quests) {
    var counts = {};
    var i;
    for (i = 0; i < quests.length; i++) {
      var d = quests[i] && quests[i].donneur;
      if (d) counts[d] = (counts[d] || 0) + 1;
    }
    var out = [];
    var seen = {};
    for (i = 0; i < pnjs.length; i++) {
      var p = pnjs[i];
      if (p && counts[p.id]) {
        out.push({ id: p.id, nom: p.nom || p.id });
        seen[p.id] = true;
      }
    }
    for (var id in counts) {
      if (!Object.prototype.hasOwnProperty.call(counts, id) || seen[id]) continue;
      var pnj = null;
      for (i = 0; i < pnjs.length; i++) if (pnjs[i] && pnjs[i].id === id) { pnj = pnjs[i]; break; }
      out.push({ id: id, nom: pnj && pnj.nom ? pnj.nom : id });
    }
    return out;
  }

  function resolvePnjId(raw) {
    var i;
    var want = String(raw || '');
    if (want) for (i = 0; i < model.donors.length; i++) if (model.donors[i].id === want) return want;
    for (i = 0; i < model.donors.length; i++) if (model.donors[i].id === 'pnj-10') return 'pnj-10';
    return model.donors.length ? model.donors[0].id : '';
  }

  function donorQuests(all) {
    var out = [];
    for (var i = 0; i < all.length; i++) if (all[i] && all[i].donneur === model.pnjId) out.push(all[i]);
    return out;
  }

  function prereqList(q) {
    var out = [];
    var list = q && Array.isArray(q.prerequis) ? q.prerequis : [];
    for (var i = 0; i < list.length; i++) {
      var pre = findQuestIn(model.allQuests, list[i]);
      out.push({
        id: list[i],
        nom: pre ? (pre.nom || list[i]) : String(list[i]).replace(/^tideworn:/, '').replace(/_/g, ' '),
        known: !!pre,
        done: !!(pre && pre.etat === 'terminee'),
        etat: pre ? pre.etat : null
      });
    }
    return out;
  }

  function prereqsOk(q) {
    if (!q) return false;
    if (q.etat === 'verrouillee') return false;
    var list = prereqList(q);
    for (var i = 0; i < list.length; i++) if (list[i].known && !list[i].done) return false;
    return true;
  }

  function ready(q) {
    if (!q || !Array.isArray(q.objectifs) || !q.objectifs.length) return false;
    for (var i = 0; i < q.objectifs.length; i++) {
      var o = q.objectifs[i];
      if (Number(o.x) < Number(o.y)) return false;
    }
    return true;
  }

  function viewForQuest(q) {
    if (!q) return 'disponible';
    if (q.etat === 'verrouillee') return 'verrouillee';
    if (q.etat === 'disponible') return prereqsOk(q) ? 'disponible' : 'verrouillee';
    if (q.etat === 'en-cours') return 'en-cours';
    if (q.etat === 'a-reclamer') return 'a-reclamer';
    if (q.etat === 'terminee') return 'terminee';
    return 'disponible';
  }

  function pickQuest(list, state) {
    var i;
    if (!list || !list.length) return null;
    if (state === 'disponible') {
      for (i = 0; i < list.length; i++) if (list[i].etat === 'disponible' && prereqsOk(list[i])) return list[i];
      for (i = 0; i < list.length; i++) if (list[i].etat === 'disponible') return list[i];
      return list[0];
    }
    if (state === 'acceptee' || state === 'en-cours') {
      for (i = 0; i < list.length; i++) if (list[i].etat === 'en-cours') return list[i];
      for (i = 0; i < list.length; i++) if (list[i].etat === 'disponible') return list[i];
      return list[0];
    }
    if (state === 'terminee') {
      for (i = 0; i < list.length; i++) if (list[i].etat === 'terminee') return list[i];
      for (i = 0; i < list.length; i++) if (list[i].etat === 'a-reclamer') return list[i];
      for (i = 0; i < list.length; i++) if (ready(list[i]) && list[i].etat !== 'verrouillee') return list[i];
      return list[0];
    }
    if (state === 'a-reclamer') {
      for (i = 0; i < list.length; i++) if (list[i].etat === 'a-reclamer') return list[i];
      for (i = 0; i < list.length; i++) if (ready(list[i]) && list[i].etat !== 'verrouillee') return list[i];
      return list[0];
    }
    return list[0];
  }

  function effectiveMode(q) {
    if (!q) return 'disponible';
    var vs = model.viewState;
    if (vs === 'disponible') return prereqsOk(q) ? 'disponible' : 'verrouillee';
    if (vs === 'acceptee') {
      if (q.etat === 'verrouillee') return 'verrouillee';
      if (q.etat === 'terminee') return 'terminee';
      if (q.etat === 'a-reclamer') return 'a-reclamer';
      return prereqsOk(q) ? 'acceptee' : 'verrouillee';
    }
    if (vs === 'en-cours') {
      if (q.etat === 'verrouillee') return 'verrouillee';
      if (q.etat === 'terminee') return 'terminee';
      if (q.etat === 'a-reclamer') return 'a-reclamer';
      if (ready(q)) return 'a-reclamer';
      return 'en-cours';
    }
    if (vs === 'a-reclamer') {
      if (q.etat === 'verrouillee') return 'verrouillee';
      if (q.etat === 'terminee') return 'terminee';
      if (q.etat === 'a-reclamer' || ready(q)) return 'a-reclamer';
      return viewForQuest(q);
    }
    if (vs === 'terminee') {
      if (model.claimedIds[q.id] || q.etat === 'terminee') return 'terminee';
      if (q.etat === 'a-reclamer' || (ready(q) && q.etat !== 'verrouillee')) return 'a-reclamer';
      return 'terminee';
    }
    if (vs === 'verrouillee') return 'verrouillee';
    return viewForQuest(q);
  }

  function initSelection() {
    if (requestedState === 'indisponible') {
      model.selectedId = null;
      model.viewState = 'disponible';
      return;
    }
    if (!model.quests.length) {
      model.selectedId = null;
      model.viewState = 'disponible';
      return;
    }
    var state = requestedState === 'abandon' ? 'en-cours' : (requestedState || 'disponible');
    var q = pickQuest(model.quests, state) || model.quests[0];
    model.selectedId = q.id;
    if (requestedState === 'abandon') model.viewState = 'en-cours';
    else if (requestedState === 'a-reclamer') model.viewState = 'a-reclamer';
    else if (requestedState) model.viewState = requestedState;
    else model.viewState = viewForQuest(q);
  }

  function selectQuest(id, focusAfter) {
    var q = findQuestIn(model.quests, id);
    if (!q) return;
    model.selectedId = id;
    model.viewState = viewForQuest(q);
    model.banner = null;
    renderAll();
    if (focusAfter) focusActiveTab();
  }

  function indexOfSelected() {
    for (var i = 0; i < model.quests.length; i++) if (model.quests[i].id === model.selectedId) return i;
    return -1;
  }

  /* ---------- Libellés ---------- */

  function typeLabel(type) {
    var map = { PRINCIPALE: 'PRINCIPALE', SECONDAIRE: 'SECONDAIRE', SECRETE: 'SECR\u00c8TE' };
    return map[type] || type || '';
  }

  function etatLabel(q) {
    var etat = q && q.etat ? q.etat : 'disponible';
    if (etat === 'verrouillee') return t('ui.e1.quete_etat_verrouillee');
    if (etat === 'terminee') return t('ui.e1.quete_etat_terminee');
    if (etat === 'en-cours') return t('ui.e1.quete_etat_en_cours');
    if (etat === 'a-reclamer') return t('ui.e1.quete_etat_a_reclamer');
    return t('ui.e1.quete_etat_disponible');
  }

  function tabGlyph(q) {
    var etat = q && q.etat ? q.etat : 'disponible';
    if (etat === 'verrouillee') return 'lock';
    if (etat === 'terminee' || etat === 'a-reclamer') return 'check';
    if (etat === 'en-cours') return 'quete';
    return 'spark';
  }

  /* ---------- Rendu : donneur ---------- */

  function renderDonor() {
    var p = model.donneur || {};
    var sur = byId('qp-sur-titre');
    if (sur) sur.textContent = 'Qu\u00eates du donneur \u00b7 ' + (p.nom || '');
    var nom = byId('qp-donneur-nom');
    if (nom) nom.textContent = p.nom || '';
    var role = byId('qp-donneur-role');
    if (role) role.textContent = p.role || '';
    var kicker = byId('qp-donneur-kicker');
    if (kicker) kicker.textContent = t('tideworn.merchant.donneur_de_quetes');

    var port = byId('qp-donneur-portrait');
    if (port) {
      clear(port);
      var med = el('span', 'medaillon');
      med.style.setProperty('--accent', '#3ED6D6');
      med.style.setProperty('--accent-rgb', '62,214,214');
      var initial = String(p.nom || '?').trim().charAt(0).toUpperCase() || '?';
      med.textContent = initial;
      var portraitPath = typeof p.portrait === 'string' ? p.portrait : '';
      if (/^\.\.\/shared\/portraits\/portrait_\d{2}\.png$/.test(portraitPath)) {
        var img = doc.createElement('img');
        img.className = 'qp-portrait-img';
        img.alt = '';
        img.setAttribute('aria-hidden', 'true');
        img.src = portraitPath;
        img.addEventListener('error', function () {
          clear(med);
          med.textContent = initial;
        });
        clear(med);
        med.appendChild(img);
      }
      port.appendChild(med);
    }

    var badges = byId('qp-donneur-badges');
    if (badges) {
      clear(badges);
      if (p.faction) {
        var bf = el('span', 'badge badge-faction');
        bf.appendChild(icon('shield'));
        bf.appendChild(el('span', null, String(p.faction)));
        badges.appendChild(bf);
      }
      var bq = el('span', 'badge');
      bq.appendChild(icon('quete-pnj'));
      bq.appendChild(el('span', null, typeof p.badge === 'string' && p.badge ? p.badge : 'Qu\u00eates'));
      badges.appendChild(bq);
    }

    var rep = byId('qp-donneur-replique');
    if (rep) {
      rep.textContent = p.replique || '';
      rep.hidden = !p.replique;
    }

    var suivi = model.player && Array.isArray(model.player.suivi) ? model.player.suivi.length : 0;
    var meta = byId('qp-suivi-meta');
    if (meta) meta.textContent = t('ui.e1.suivies_compteur').replace('%s', fmt(suivi));

    var lm = byId('qp-liste-meta');
    if (lm) lm.textContent = fmt(model.quests.length) + ' ' + (model.quests.length > 1 ? 'qu\u00eates' : 'qu\u00eate');
  }

  function populateDonorSelect() {
    var sel = byId('qp-donneur-select');
    if (!sel) return;
    clear(sel);
    for (var i = 0; i < model.donors.length; i++) {
      var opt = el('option', null, model.donors[i].nom);
      opt.value = model.donors[i].id;
      sel.appendChild(opt);
    }
    if (model.pnjId) sel.value = model.pnjId;
  }

  function navigateDonor(id) {
    if (!id || id === model.pnjId) return;
    /* Avec hôte, le serveur n'expose pas de filtre par donneur : pas de navigation file://. */
    if (tw.hasHost && tw.hasHost()) return;
    var raw = win.location.search || '';
    if (raw.charAt(0) === '?') raw = raw.slice(1);
    var out = [];
    if (raw) {
      var parts = raw.split('&');
      for (var i = 0; i < parts.length; i++) {
        if (!parts[i]) continue;
        var eq = parts[i].indexOf('=');
        var key = eq === -1 ? parts[i] : parts[i].slice(0, eq);
        if (key === 'pnj') continue;
        out.push(parts[i]);
      }
    }
    out.unshift('pnj=' + encodeURIComponent(id));
    try { win.location.href = '?' + out.join('&'); } catch (e) { /* tolérant */ }
  }

  /* ---------- Rendu : onglets des quêtes ---------- */

  function focusActiveTab() {
    var wrap = byId('qp-tabs');
    if (!wrap) return;
    var sel = wrap.querySelector('.qp-tab[aria-selected="true"]');
    if (sel && sel.focus) { try { sel.focus(); } catch (e) { /* tolérant */ } }
  }

  function renderTabs() {
    var wrap = byId('qp-tabs');
    if (!wrap) return;
    var hadFocus = wrap.contains(doc.activeElement);
    clear(wrap);
    for (var i = 0; i < model.quests.length; i++) {
      var q = model.quests[i];
      var active = q.id === model.selectedId;
      var btn = el('button', 'tab qp-tab');
      btn.type = 'button';
      btn.id = 'qp-tab-' + i;
      btn.setAttribute('role', 'tab');
      btn.setAttribute('data-quest-id', q.id || '');
      btn.setAttribute('aria-controls', 'qp-detail');
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
      btn.setAttribute('tabindex', active ? '0' : '-1');
      btn.setAttribute('aria-label', (q.nom || '') + ' \u2014 ' + etatLabel(q));
      if (active) btn.classList.add('est-actif');
      btn.appendChild(el('span', 'qp-tab-nom', q.nom || ''));
      var glyph = el('span', 'qp-tab-glyph');
      glyph.setAttribute('aria-hidden', 'true');
      glyph.appendChild(icon(tabGlyph(q)));
      btn.appendChild(glyph);
      wrap.appendChild(btn);
    }
    if (hadFocus) focusActiveTab();
  }

  function onTabsKey(evt) {
    var key = evt.key;
    if (key !== 'ArrowLeft' && key !== 'ArrowRight' && key !== 'ArrowUp' && key !== 'ArrowDown' && key !== 'Home' && key !== 'End') return;
    var list = model.quests;
    if (!list.length) return;
    var idx = indexOfSelected();
    if (idx < 0) idx = 0;
    var next = idx;
    if (key === 'ArrowLeft' || key === 'ArrowUp') next = (idx - 1 + list.length) % list.length;
    else if (key === 'ArrowRight' || key === 'ArrowDown') next = (idx + 1) % list.length;
    else if (key === 'Home') next = 0;
    else if (key === 'End') next = list.length - 1;
    evt.preventDefault();
    selectQuest(list[next].id, true);
  }

  /* ---------- Rendu : détail de la quête ---------- */

  function statusBadge(mode) {
    var b = el('span', 'badge');
    var ic = 'spark';
    var txt = '';
    if (mode === 'verrouillee') {
      b.className = 'badge badge-statut est-verrouillee';
      ic = 'lock';
      txt = t('ui.e1.quete_etat_verrouillee');
    } else if (mode === 'acceptee' || mode === 'en-cours') {
      b.className = 'badge qp-badge-cours';
      ic = 'quete';
      txt = t('ui.e1.quete_en_cours');
    } else if (mode === 'a-reclamer') {
      b.className = 'badge badge-statut est-prete';
      ic = 'check';
      txt = t('ui.e1.quete_a_reclamer');
    } else if (mode === 'terminee') {
      b.className = 'badge badge-statut est-terminee';
      ic = 'check';
      txt = t('ui.e1.quete_etat_terminee');
    } else {
      b.className = 'badge';
      ic = 'spark';
      txt = t('ui.e1.quete_disponible');
    }
    b.appendChild(icon(ic));
    b.appendChild(el('span', null, txt));
    return b;
  }

  function buildPrereq(q) {
    var list = prereqList(q);
    if (!list.length) return null;
    var wrap = el('div', 'qp-prereq');
    wrap.appendChild(el('p', 'qp-section-label', t('ui.e1.prerequis')));
    var ul = el('ul', 'qp-prereq-liste');
    for (var i = 0; i < list.length; i++) {
      var item = list[i];
      var li = el('li', 'qp-prereq-item ' + (item.done ? 'est-rempli' : 'est-manquant'));
      li.appendChild(icon(item.done ? 'check' : 'lock'));
      li.appendChild(el('span', 'qp-prereq-nom', item.nom));
      var txt = item.done ? t('ui.e1.quete_etat_terminee') : (item.known ? etatLabel({ etat: item.etat }) : t('ui.erreur.prerequis_manquant'));
      li.appendChild(el('span', 'qp-prereq-etat', txt));
      ul.appendChild(li);
    }
    wrap.appendChild(ul);
    return wrap;
  }

  function buildObjectives(q, mode) {
    var objectifs = Array.isArray(q.objectifs) ? q.objectifs : [];
    if (!objectifs.length) return null;
    var doneAll = mode === 'terminee' || mode === 'a-reclamer';
    var wrap = el('div', 'qp-objectifs');
    wrap.appendChild(el('p', 'qp-section-label', 'Objectifs'));
    for (var i = 0; i < objectifs.length; i++) {
      var o = objectifs[i];
      var x = Number(o.x) || 0;
      var y = Number(o.y) || 0;
      var done = doneAll || (y > 0 && x >= y);
      var ratio = done ? 1 : (y > 0 ? Math.max(0, Math.min(1, x / y)) : 0);
      var node = el('div', 'objective' + (done ? ' est-termine' : ''));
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
      node.appendChild(head);
      var track = el('div', 'objective-track');
      track.setAttribute('role', 'progressbar');
      track.setAttribute('aria-valuemin', '0');
      track.setAttribute('aria-valuemax', String(y));
      track.setAttribute('aria-valuenow', String(done ? y : Math.min(x, y)));
      track.setAttribute('aria-label', o.libelle || 'Objectif');
      var fill = el('span', 'objective-fill');
      fill.style.setProperty('--v', String(Math.round(ratio * 1000) / 1000));
      track.appendChild(fill);
      node.appendChild(track);
      wrap.appendChild(node);
    }
    return wrap;
  }

  function rewardItem(ul, obj, received) {
    var label = '';
    if (typeof obj === 'string') label = obj;
    else if (obj && typeof obj === 'object') label = obj.nom || obj.label || '';
    if (!label) return;
    var li = el('li', received ? 'est-recu' : '');
    li.appendChild(icon('gem'));
    var span = el('span');
    span.appendChild(el('b', null, label));
    span.appendChild(doc.createTextNode(' ' + 'objet'));
    li.appendChild(span);
    if (received) {
      var ck = icon('check');
      ck.classList.add('qp-recu-check');
      li.appendChild(ck);
    }
    ul.appendChild(li);
  }

  function buildRewards(q, mode) {
    var r = q.recompenses || {};
    var received = mode === 'terminee';
    var wrap = el('div', 'qp-recompenses' + (received ? ' est-recu' : ''));
    var head = el('div', 'qp-recompenses-head');
    head.appendChild(el('p', 'qp-section-label', 'R\u00e9compenses'));
    if (received) {
      var rb = el('span', 'qp-recu-badge');
      rb.appendChild(icon('check'));
      rb.appendChild(el('span', null, 'Re\u00e7ues'));
      head.appendChild(rb);
    }
    wrap.appendChild(head);
    var ul = el('ul', 'quest-rewards');
    ul.setAttribute('aria-label', 'R\u00e9compenses');

    var liXp = el('li', received ? 'est-recu' : '');
    liXp.appendChild(icon('xp'));
    var spXp = el('span');
    spXp.appendChild(el('b', null, fmt(r.xp || 0)));
    spXp.appendChild(doc.createTextNode(' ' + t('ui.e1.recompense_xp')));
    liXp.appendChild(spXp);
    if (received) { var ck1 = icon('check'); ck1.classList.add('qp-recu-check'); liXp.appendChild(ck1); }
    ul.appendChild(liXp);

    var liCoin = el('li', received ? 'est-recu' : '');
    liCoin.appendChild(icon('coin'));
    var spCoin = el('span');
    spCoin.appendChild(el('b', null, fmt(r.pieces || 0)));
    spCoin.appendChild(doc.createTextNode(' ' + t('ui.e1.recompense_pieces')));
    liCoin.appendChild(spCoin);
    if (received) { var ck2 = icon('check'); ck2.classList.add('qp-recu-check'); liCoin.appendChild(ck2); }
    ul.appendChild(liCoin);

    if (r.objet != null) rewardItem(ul, r.objet, received);
    if (r.item != null) rewardItem(ul, r.item, received);
    if (Array.isArray(r.objets)) for (var i = 0; i < r.objets.length; i++) rewardItem(ul, r.objets[i], received);

    wrap.appendChild(ul);
    return wrap;
  }

  function bannerFor(mode) {
    if (model.banner && model.banner.text) return model.banner;
    if (mode === 'acceptee') return { type: 'succes', text: t('ui.feedback.quete_acceptee') };
    if (mode === 'en-cours') return { type: 'info', text: t('ui.e1.quete_en_cours') };
    if (mode === 'a-reclamer') return { type: 'succes', text: t('ui.e1.quete_terminee') };
    if (mode === 'terminee') return { type: 'succes', text: t('ui.feedback.recompenses_reclamees') };
    if (mode === 'verrouillee') return { type: 'erreur', text: t('ui.erreur.prerequis_manquant') };
    return null;
  }

  function buildBanner(mode) {
    var b = bannerFor(mode);
    if (!b) return null;
    var node = el('div', 'qp-encart ' + (b.type === 'succes' ? 'est-succes' : b.type === 'erreur' ? 'est-erreur' : 'est-info'));
    node.setAttribute('role', 'status');
    node.appendChild(icon(b.type === 'succes' ? 'check' : b.type === 'erreur' ? 'alert' : 'quete'));
    node.appendChild(el('span', null, b.text));
    return node;
  }

  function buildActions(q, mode) {
    var foot = el('div', 'quest-card-foot qp-actions');
    function add(label, cls, action, ic, disabled) {
      var btn = el('button', cls);
      btn.type = 'button';
      btn.setAttribute('data-action', action);
      if (ic) btn.appendChild(icon(ic));
      btn.appendChild(el('span', null, label));
      if (disabled) {
        btn.disabled = true;
        btn.classList.add('is-disabled');
        btn.setAttribute('aria-disabled', 'true');
        btn.setAttribute('title', t('ui.erreur.prerequis_manquant'));
      }
      foot.appendChild(btn);
      return btn;
    }
    if (mode === 'disponible') {
      add('Plus tard', 'btn btn-ghost btn-compact', 'later', 'arrow');
      add(t('ui.action.accepter'), 'btn btn-or btn-compact', 'accept', 'check');
    } else if (mode === 'verrouillee') {
      add(t('ui.action.fermer'), 'btn btn-ghost btn-compact', 'close', 'close');
      add(t('ui.action.accepter'), 'btn btn-or btn-compact', 'accept', 'lock', true);
    } else if (mode === 'acceptee') {
      add(t('ui.action.fermer'), 'btn btn-ghost btn-compact', 'close', 'close');
      add(t('ui.action.abandonner'), 'btn btn-danger btn-compact', 'abandon', 'close');
      add(t('ui.action.suivre'), 'btn btn-or btn-compact', 'track', 'quete');
    } else if (mode === 'en-cours') {
      add(t('ui.action.abandonner'), 'btn btn-danger btn-compact', 'abandon', 'close');
      add(t('ui.action.suivre'), 'btn btn-or btn-compact', 'track', 'quete');
    } else if (mode === 'a-reclamer') {
      add(t('ui.action.fermer'), 'btn btn-ghost btn-compact', 'close', 'close');
      add(t('ui.action.reclamer'), 'btn btn-or btn-compact', 'claim', 'spark');
    } else if (mode === 'terminee') {
      add(t('ui.action.fermer'), 'btn btn-ghost btn-compact', 'close', 'close');
    }
    return foot;
  }

  function buildEmpty() {
    var wrap = el('div', 'etat-vide');
    var ic = el('span', 'etat-vide-icone');
    ic.appendChild(icon('scroll'));
    wrap.appendChild(ic);
    wrap.appendChild(el('p', 'etat-vide-titre', t('ui.etat.vide.quetes')));
    wrap.appendChild(el('p', 'etat-vide-texte', 'Choisissez un autre donneur pour consulter ses qu\u00eates.'));
    var link = el('a', 'btn btn-or btn-compact', t('ui.etat.retour_menu'));
    link.setAttribute('href', '../e1-menu/');
    wrap.appendChild(link);
    return wrap;
  }

  function renderDetail() {
    var box = byId('qp-detail');
    if (!box) return;
    var scrollTop = box.scrollTop || 0;
    clear(box);
    box.className = 'quest-card glass qp-detail';
    box.removeAttribute('aria-labelledby');
    box.removeAttribute('data-quest');
    box.removeAttribute('data-mode');
    box.removeAttribute('data-etat');
    var q = findQuestIn(model.quests, model.selectedId);
    if (!q) {
      box.classList.add('qp-vide-detail');
      box.appendChild(buildEmpty());
      return;
    }
    var idx = indexOfSelected();
    if (idx >= 0) box.setAttribute('aria-labelledby', 'qp-tab-' + idx);
    var mode = effectiveMode(q);
    box.setAttribute('data-quest', q.id || '');
    box.setAttribute('data-mode', mode);
    box.setAttribute('data-etat', q.etat || '');
    if (q.suivi) box.classList.add('est-suivie');
    if (mode === 'a-reclamer') box.classList.add('est-prete');
    if (mode === 'terminee') box.classList.add('est-terminee');
    if (mode === 'verrouillee') box.classList.add('is-locked');

    var top = el('div', 'qp-detail-top');
    top.appendChild(el('span', 'quest-type' + (q.type === 'SECRETE' ? ' type-secrete' : ''), typeLabel(q.type)));
    var badges = el('div', 'qp-badges');
    badges.appendChild(statusBadge(mode));
    if (q.suivi) {
      var bs = el('span', 'quest-badge-suivie');
      bs.appendChild(icon('check'));
      bs.appendChild(el('span', null, t('ui.e1.quete_suivie')));
      badges.appendChild(bs);
    }
    top.appendChild(badges);
    box.appendChild(top);

    box.appendChild(el('h3', 'quest-title', q.nom || ''));

    var donorNom = model.donneur && model.donneur.nom ? model.donneur.nom : '';
    box.appendChild(el('p', 'quest-giver',
      t('ui.e1.donneur') + '\u00a0: ' + donorNom + ' \u00b7 ' + t('ui.e1.zone') + '\u00a0: ' + (q.zone || '')));

    if (q.description) box.appendChild(el('p', 'quest-desc', q.description));

    var prereq = buildPrereq(q);
    if (prereq) box.appendChild(prereq);

    var objectifs = buildObjectives(q, mode);
    if (objectifs) box.appendChild(objectifs);

    box.appendChild(buildRewards(q, mode));

    var banner = buildBanner(mode);
    if (banner) box.appendChild(banner);

    box.appendChild(buildActions(q, mode));

    if (scrollTop > 0) { try { box.scrollTop = scrollTop; } catch (e) { /* tolérant */ } }
  }

  function restoreDetailFocus() {
    var active = doc.activeElement;
    if (active && active !== doc.body && active !== doc.documentElement) return;
    var box = byId('qp-detail');
    if (box && box.focus) {
      try { box.focus({ preventScroll: true }); } catch (e) { try { box.focus(); } catch (e2) { /* tolérant */ } }
    }
  }

  /* ---------- Rendu global ---------- */

  function renderAll() {
    if (requestedState === 'indisponible') {
      var corpsOff = byId('qp-corps');
      var indispoOn = byId('etat-indisponible');
      if (corpsOff) corpsOff.hidden = true;
      if (indispoOn) indispoOn.hidden = false;
      renderChip(model.player);
      return;
    }
    var corps = byId('qp-corps');
    var indispo = byId('etat-indisponible');
    if (corps) corps.hidden = false;
    if (indispo) indispo.hidden = true;
    doc.title = 'Menu de qu\u00eate PNJ' + (model.donneur && model.donneur.nom ? ' \u00b7 ' + model.donneur.nom : '') + ' \u00b7 Tideworn';
    renderChip(model.player);
    renderDonor();
    renderTabs();
    renderDetail();
  }

  /* ---------- Modale d’abandon ---------- */

  function focusables(root) {
    var sel = 'button:not([disabled]), a[href], select, input, textarea, [tabindex]:not([tabindex="-1"])';
    var all = root.querySelectorAll(sel);
    var out = [];
    for (var i = 0; i < all.length; i++) {
      var n = all[i];
      if (n.hidden || n.getAttribute('aria-hidden') === 'true') continue;
      out.push(n);
    }
    return out;
  }

  function openAbandonModal(questId, trigger) {
    var q = findQuestIn(model.quests, questId);
    if (!q) return;
    model.modalQuestId = questId;
    model.lastFocus = trigger || doc.activeElement || null;
    var modal = byId('modal-abandon');
    if (!modal) return;
    var titre = byId('modal-titre');
    if (titre) titre.textContent = t('ui.confirm.abandonner_quete');
    var mq = byId('modal-quest');
    if (mq) mq.textContent = q.nom || '';
    var mt = byId('modal-texte');
    if (mt) mt.textContent = t('ui.confirm.definitif');
    var ann = byId('modal-annuler');
    if (ann) ann.textContent = t('ui.action.annuler');
    var ctxt = byId('modal-confirmer-txt');
    if (ctxt) ctxt.textContent = t('ui.action.confirmer');
    modal.hidden = false;
    if (ann && ann.focus) { try { ann.focus(); } catch (e) { /* tolérant */ } }
  }

  function closeAbandonModal(restore) {
    var modal = byId('modal-abandon');
    if (modal) modal.hidden = true;
    model.modalQuestId = null;
    if (restore) {
      var lf = model.lastFocus;
      if (lf && doc.contains(lf) && lf.focus) {
        try { lf.focus(); } catch (e) { /* tolérant */ }
      } else {
        focusActiveTab();
      }
    }
    model.lastFocus = null;
  }

  function confirmAbandon() {
    var qid = model.modalQuestId;
    if (!qid) { closeAbandonModal(true); return; }
    var q = findQuestIn(model.quests, qid);
    closeAbandonModal(false);
    if (!q) return;
    model.pending = { action: 'quest.abandon', questId: q.id };
    tw.emitAction('quest.abandon', { questId: q.id });
  }

  function onDocKey(evt) {
    var modal = byId('modal-abandon');
    if (!modal || modal.hidden) return;
    if (evt.key === 'Escape') {
      evt.preventDefault();
      closeAbandonModal(true);
      return;
    }
    if (evt.key === 'Tab') {
      var card = modal.querySelector('.modal-card');
      if (!card) return;
      var list = focusables(card);
      if (!list.length) return;
      var first = list[0];
      var last = list[list.length - 1];
      if (evt.shiftKey && (doc.activeElement === first || !card.contains(doc.activeElement))) {
        evt.preventDefault();
        last.focus();
      } else if (!evt.shiftKey && (doc.activeElement === last || !card.contains(doc.activeElement))) {
        evt.preventDefault();
        first.focus();
      }
    }
  }

  /* ---------- Actions ---------- */

  function handleAction(action, trigger) {
    var q = findQuestIn(model.quests, model.selectedId);
    if (!q) return;
    if (action === 'accept') {
      if (effectiveMode(q) !== 'disponible') return;
      model.pending = { action: 'quest.accept', questId: q.id };
      tw.emitAction('quest.accept', { questId: q.id, donneur: model.pnjId });
    } else if (action === 'track') {
      model.pending = { action: 'quest.track', questId: q.id };
      tw.emitAction('quest.track', { questId: q.id });
    } else if (action === 'claim') {
      if (effectiveMode(q) !== 'a-reclamer') return;
      model.pending = { action: 'quest.claim', questId: q.id };
      tw.emitAction('quest.claim', { questId: q.id });
    } else if (action === 'abandon') {
      openAbandonModal(q.id, trigger);
    } else if (action === 'later' || action === 'close') {
      model.pending = null;
      tw.emitAction('close', { reason: 'button' });
      if (tw.isDemo()) {
        try { win.location.assign('../e5-quetes/'); } catch (e) { /* tolérant */ }
      }
    }
  }

  function bind() {
    var tabs = byId('qp-tabs');
    if (tabs) {
      tabs.addEventListener('click', function (evt) {
        var tab = evt.target && evt.target.closest ? evt.target.closest('.qp-tab') : null;
        if (!tab) return;
        selectQuest(tab.getAttribute('data-quest-id'), true);
      });
      tabs.addEventListener('keydown', onTabsKey);
    }

    var detail = byId('qp-detail');
    if (detail) {
      detail.addEventListener('click', function (evt) {
        var btn = evt.target && evt.target.closest ? evt.target.closest('button[data-action]') : null;
        if (!btn || btn.disabled) return;
        handleAction(btn.getAttribute('data-action'), btn);
      });
    }

    var sel = byId('qp-donneur-select');
    if (sel) {
      sel.addEventListener('change', function () {
        navigateDonor(sel.value);
      });
    }

    var close = byId('modal-close');
    if (close) close.addEventListener('click', function () { closeAbandonModal(true); });
    var backdrop = byId('modal-backdrop');
    if (backdrop) backdrop.addEventListener('click', function () { closeAbandonModal(true); });
    var annuler = byId('modal-annuler');
    if (annuler) annuler.addEventListener('click', function () { closeAbandonModal(true); });
    var confirmer = byId('modal-confirmer');
    if (confirmer) confirmer.addEventListener('click', confirmAbandon);
    doc.addEventListener('keydown', onDocKey);
  }

  /* ---------- Réception des états (hôte / démo) ---------- */

  function onState(st) {
    if (!st || typeof st !== 'object') return;
    if (st.player) model.player = clone(st.player);
    var prev = findQuestIn(model.quests, model.selectedId);
    var prevEtat = prev ? prev.etat : null;

    if (Array.isArray(st.quests)) {
      model.allQuests = clone(st.quests);
      model.quests = donorQuests(model.allQuests);
    } else if (Array.isArray(st.quetes)) {
      model.quests = clone(st.quetes);
      for (var i = 0; i < model.quests.length; i++) {
        if (!model.quests[i].donneur) model.quests[i].donneur = model.pnjId;
        mergeQuest(model.allQuests, model.quests[i]);
      }
    }

    if (Array.isArray(st.pnjs)) {
      model.pnjs = clone(st.pnjs);
      var found = findPnj(model.pnjId);
      if (found) model.donneur = mergeDonor(model.donneur, found);
    }
    if (st.pnj && typeof st.pnj === 'object' && (!st.pnj.id || st.pnj.id === model.pnjId)) {
      model.donneur = mergeDonor(model.donneur, st.pnj);
    }

    var sel = findQuestIn(model.quests, model.selectedId);
    if (!sel) {
      if (model.quests.length) {
        model.selectedId = model.quests[0].id;
        model.viewState = viewForQuest(model.quests[0]);
        model.banner = null;
        sel = model.quests[0];
      } else {
        model.selectedId = null;
      }
    }

    if (sel && prevEtat && prevEtat !== sel.etat) {
      var ne = sel.etat;
      if (ne === 'disponible') {
        model.viewState = 'disponible';
        model.banner = { type: 'info', text: t('ui.feedback.abandonnee') };
      } else if (ne === 'en-cours') {
        model.viewState = 'acceptee';
        model.banner = { type: 'succes', text: t('ui.feedback.quete_acceptee') };
      } else if (ne === 'terminee') {
        model.viewState = 'terminee';
        delete model.claimedIds[sel.id];
        model.banner = { type: 'succes', text: t('ui.feedback.recompenses_reclamees') };
      } else if (ne === 'a-reclamer') {
        model.viewState = 'a-reclamer';
        model.banner = null;
      } else if (ne === 'verrouillee') {
        model.viewState = 'verrouillee';
        model.banner = null;
      }
    }
    if (sel && sel.etat === 'terminee') delete model.claimedIds[sel.id];

    if (requestedState === 'indisponible') {
      renderChip(model.player);
      return;
    }
    renderAll();
  }

  function onAck(ack) {
    if (!ack || typeof ack !== 'object' || !model.pending) return;
    if (ack.action !== model.pending.action) return;
    var p = model.pending;
    if (ack.ok === false) {
      model.pending = null;
      return;
    }
    model.pending = null;
    if (ack.action === 'quest.accept') {
      model.viewState = 'acceptee';
      model.banner = { type: 'succes', text: t('ui.feedback.quete_acceptee') };
      renderAll();
      restoreDetailFocus();
    } else if (ack.action === 'quest.abandon') {
      model.viewState = 'disponible';
      model.banner = { type: 'info', text: t('ui.feedback.abandonnee') };
      renderAll();
      restoreDetailFocus();
    } else if (ack.action === 'quest.claim') {
      model.viewState = 'terminee';
      model.claimedIds[p.questId] = true;
      model.banner = { type: 'succes', text: t('ui.feedback.recompenses_reclamees') };
      renderAll();
      restoreDetailFocus();
    } else if (ack.action === 'quest.track') {
      var q = findQuestIn(model.quests, p.questId);
      if (q) q.suivi = true;
      if (model.player && q && Array.isArray(model.player.suivi) &&
          model.player.suivi.indexOf(q.id) === -1 && model.player.suivi.length < 3) {
        model.player.suivi.push(q.id);
      }
      renderAll();
      restoreDetailFocus();
    }
  }

  function onError() {
    /* Le bridge a déjà diffusé le toast d’erreur ; l’état reste inchangé. */
  }

  /* ---------- Démarrage ---------- */

  function init() {
    var d = tw.data ? tw.data() : DATA;
    var data = d || DATA;
    model.player = clone(data.player || DATA.player || {});
    model.pnjs = clone(data.pnjs || DATA.pnjs || []);
    model.allQuests = clone(data.quests || DATA.quests || []);
    model.donors = buildDonors(model.pnjs, model.allQuests);
    model.pnjId = resolvePnjId(tw.getParam('pnj') || '');
    model.donneur = mergeDonor({ id: model.pnjId, nom: model.pnjId, role: '', faction: null }, findPnj(model.pnjId) || {});
    model.quests = donorQuests(model.allQuests);
    initSelection();
    populateDonorSelect();

    tw.registerPage('quete-pnj', {
      routes: ROUTES,
      onState: onState,
      onAck: onAck,
      onError: onError
    });

    bind();
    tw.applyCaptureParams();
    renderAll();
    try { tw.emitAction('ready', {}); } catch (e) { /* tolérant */ }
    tw.applyHoverParam();
    if (requestedState === 'abandon' && model.selectedId) openAbandonModal(model.selectedId, null);
  }

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', init);
  else init();
})();
