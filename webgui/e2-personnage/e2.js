/*! E2 — Personnage · page e2-personnage · accent #FF7A8A
 * Lit window.TIDEWORN_DEMO_DATA et passe par window.tideworn (bridge v1.1).
 * Aucun innerHTML de données : tout est construit via createElement/textContent.
 */
(function () {
  'use strict';

  var doc = document;
  var tw = window.tideworn;
  var DATA = window.TIDEWORN_DEMO_DATA || { player: {}, classes: [], i18n: {} };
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
  var ATTRS = ['force', 'agilite', 'defense', 'degatsClasse', 'critique', 'vitesse'];
  var ATTR_LABEL = {
    force: 'ui.e2.force', agilite: 'ui.e2.agilite', defense: 'ui.e2.defense',
    degatsClasse: 'ui.e2.degats_classe', critique: 'ui.e2.critique', vitesse: 'ui.e2.vitesse'
  };
  var ATTR_UNIT = { degatsClasse: ' %', critique: ' %', vitesse: ' %' };
  var RARITY_FR = { common: 'Commun', uncommon: 'Peu commun', rare: 'Rare', epic: 'Épique', legendary: 'Légendaire' };
  var SLOT_ICON = {
    casque: 'shield', plastron: 'shield', jambieres: 'shield', bottes: 'shield',
    arme: 'comp', arme_specialite: 'comp', acces: 'gem'
  };

  var model = {
    player: DATA.player || {},
    classe: (DATA.classes || [])[0] || null,
    attributs: (DATA.player && DATA.player.attributs) ? DATA.player.attributs : {},
    attributsBonus: (DATA.player && DATA.player.attributsBonus) ? DATA.player.attributsBonus : {},
    equipement: (DATA.player && DATA.player.equipementResume) || []
  };
  var baseline = JSON.parse(JSON.stringify({ attributs: model.attributs, points: model.player.pointsAttributs || 0 }));
  var selectedAttr = 'force';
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
  function rarityLabel(r) {
    if (!r) return '';
    var v = t('tideworn.loot.rarity.' + r);
    if (!v || v.indexOf('tideworn.') === 0) v = RARITY_FR[r] || r;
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

  /* ---------- Identité, classe, jauges ---------- */
  function setGauge(id, valId, valText, fillId, cur, max) {
    var g = byId(id);
    if (g) {
      g.setAttribute('aria-valuemin', '0');
      g.setAttribute('aria-valuemax', String(max || 0));
      g.setAttribute('aria-valuenow', String(cur || 0));
    }
    var v = byId(valId);
    if (v) v.textContent = valText;
    var f = byId(fillId);
    if (f) f.style.setProperty('--v', String(max > 0 ? Math.round(Math.max(0, Math.min(1, cur / max)) * 1000) / 1000 : 0));
  }

  function renderIdentite() {
    var p = model.player || {};
    var cl = model.classe || {};
    var accent = cl.accent || '#D89A5E';
    var rgb = '216,154,94';
    if (accent !== '#D89A5E') rgb = hexRgb(accent);

    var init = byId('e2-medaillon');
    if (init) {
      init.textContent = String(p.nom || '?').charAt(0).toUpperCase();
      init.style.setProperty('--accent', accent);
      init.style.setProperty('--accent-rgb', rgb);
    }
    var nom = byId('e2-nom');
    if (nom) nom.textContent = p.nom || '';
    var h1 = byId('e2-titre');
    if (h1) h1.textContent = p.nom || '';
    var tj = byId('e2-titre-joueur');
    if (tj) tj.textContent = p.titre || '';
    var st = byId('e2-sous-titre');
    if (st) st.textContent = (p.titre || '') + ' · ' + (cl.nom || '');
    var meta = byId('e2-niveau-meta');
    if (meta) meta.textContent = t('ui.e2.niveau') + ' ' + fmt(p.niveau);

    var badge = byId('e2-classe-badge');
    if (badge) {
      badge.textContent = cl.nom || '';
      badge.style.color = accent;
      badge.style.borderColor = 'rgba(' + rgb + ',.55)';
      badge.classList.toggle('is-locked', STATE === 'verrouille');
      if (STATE === 'verrouille') {
        badge.setAttribute('title', t('ui.erreur.niveau_requis'));
      } else {
        badge.removeAttribute('title');
      }
    }
    var role = byId('e2-role-badge');
    if (role) role.textContent = cl.role || '';

    var palier = byId('e2-palier-verrouille');
    var palierTxt = byId('e2-palier-texte');
    if (palier && palierTxt) {
      palier.hidden = STATE !== 'verrouille';
      if (STATE === 'verrouille') {
        clear(palierTxt);
        palierTxt.appendChild(el('b', null, t('ui.erreur.niveau_requis')));
        palierTxt.appendChild(el('span', null, t('ui.e2.palier_verrouille_texte')));
      }
    }

    setGauge('g2-vie', 'g2-vie-val', fmt(p.vie) + ' / ' + fmt(p.vieMax), 'g2-vie-fill', Number(p.vie) || 0, Number(p.vieMax) || 0);
    setGauge('g2-endu', 'g2-endu-val', fmt(p.endurance) + ' / ' + fmt(p.enduranceMax), 'g2-endu-fill', Number(p.endurance) || 0, Number(p.enduranceMax) || 0);
    setGauge('g2-xp', 'g2-xp-val', fmt(p.xp) + ' / ' + fmt(p.xpMax) + ' ' + t('ui.common.xp'), 'g2-xp-fill', Number(p.xp) || 0, Number(p.xpMax) || 0);
  }

  function hexRgb(hex) {
    var h = String(hex || '').replace('#', '');
    if (h.length === 3) h = h.charAt(0) + h.charAt(0) + h.charAt(1) + h.charAt(1) + h.charAt(2) + h.charAt(2);
    var n = parseInt(h, 16);
    if (isNaN(n)) return '216,154,94';
    return ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255);
  }

  /* ---------- Attributs ---------- */
  function renderAttributs() {
    var grid = byId('e2-attributs-grille');
    if (!grid) return;
    clear(grid);
    var p = model.player || {};
    var canPick = STATE === 'amelioration' && (Number(p.pointsAttributs) || 0) > 0 && !tw.hasHost();
    for (var i = 0; i < ATTRS.length; i++) {
      var key = ATTRS[i];
      var isPicked = STATE === 'amelioration' && key === selectedAttr;
      var tag = canPick ? 'button' : 'div';
      var tile = el(tag, 'e2-attr' + (isPicked ? ' is-active' : ''));
      if (canPick) {
        tile.type = 'button';
        tile.setAttribute('aria-pressed', isPicked ? 'true' : 'false');
      }
      tile.setAttribute('data-attribut', key);

      tile.appendChild(el('span', 'e2-attr-label', t(ATTR_LABEL[key])));
      var raw = model.attributs ? model.attributs[key] : 0;
      tile.appendChild(el('span', 'e2-attr-valeur', fmt(raw == null ? 0 : raw) + (ATTR_UNIT[key] || '')));
      var bonus = model.attributsBonus ? model.attributsBonus[key] : '';
      if (bonus) tile.appendChild(el('span', 'e2-attr-bonus', t('ui.e2.bonus') + ' ' + bonus));
      if (isPicked) tile.appendChild(el('span', 'e2-attr-gain', '+1'));
      grid.appendChild(tile);
    }

    var meta = byId('e2-points-meta');
    if (meta) {
      var pts = Number(p.pointsAttributs) || 0;
      meta.textContent = pts === 1 ? (t('ui.e2.point_attribut') + ' : 1') : (t('ui.e2.points_attribut') + ' : ' + fmt(pts));
    }

    var cout = byId('e2-cout');
    if (cout) {
      clear(cout);
      cout.classList.toggle('est-actif', STATE === 'amelioration');
      cout.appendChild(icon('spark'));
      cout.appendChild(el('span', null, t('ui.e2.cout_amelioration')));
    }

    var btn = byId('btn-ameliorer');
    if (btn) {
      var dispo = (Number(p.pointsAttributs) || 0) > 0 && STATE !== 'verrouille' && !tw.hasHost();
      btn.disabled = !dispo;
      btn.classList.toggle('is-disabled', !dispo);
      btn.classList.toggle('est-mis-en-avant', STATE === 'amelioration' && dispo);
      if (!dispo) {
        btn.setAttribute('aria-disabled', 'true');
        btn.setAttribute('title', tw.hasHost()
          ? t('ui.erreur.hote_seulement')
          : (STATE === 'verrouille' ? t('ui.erreur.niveau_requis') : t('ui.feedback.aucun_point_attribut')));
      } else {
        btn.removeAttribute('aria-disabled');
        btn.removeAttribute('title');
      }
    }

    var reset = byId('btn-reset');
    if (reset) {
      var resetOk = !tw.hasHost() && STATE !== 'verrouille';
      reset.disabled = !resetOk;
      reset.classList.toggle('is-disabled', !resetOk);
      if (!resetOk) reset.setAttribute('title', tw.hasHost() ? t('ui.erreur.hote_seulement') : t('ui.erreur.niveau_requis'));
      else reset.removeAttribute('title');
    }
  }

  /* ---------- Classe ---------- */
  function renderClasse() {
    var cl = model.classe || {};
    var nom = byId('e2-classe-nom');
    if (nom) nom.textContent = cl.nom || '';
    var desc = byId('e2-classe-desc');
    if (desc) desc.textContent = cl.description || '';
    var role = byId('e2-classe-role');
    if (role) role.textContent = cl.role || '';
  }

  /* ---------- Équipement porté ---------- */
  function renderEquipement() {
    var list = byId('e2-equip-liste');
    if (!list) return;
    clear(list);
    var eq = model.equipement || [];
    var filled = 0;
    for (var i = 0; i < eq.length; i++) {
      var s = eq[i];
      var vide = !s.itemId;
      if (!vide) filled++;
      var row = el('div', 'list-row e2-equip-row' + (vide ? ' est-vide' : ''));
      row.setAttribute('data-slot', s.slot || '');

      var ic = el('span', 'row-icon');
      ic.appendChild(icon(SLOT_ICON[s.slot] || 'equip'));
      row.appendChild(ic);

      var main = el('span', 'row-main');
      main.appendChild(el('span', 'e2-equip-slot', s.libelle || s.slot || ''));
      main.appendChild(el('span', 'row-titre', vide ? '—' : (s.nom || '')));
      row.appendChild(main);

      var meta = el('span', 'e2-equip-meta');
      if (vide) {
        meta.appendChild(el('span', 'badge is-locked', t('ui.e2.aucun_equipement')));
      } else {
        var b = el('span', 'badge r-' + (s.rarete || 'common'), rarityLabel(s.rarete));
        meta.appendChild(b);
        if (s.niveau != null) meta.appendChild(el('span', 'e2-equip-niv', t('ui.e2.niveau') + ' ' + fmt(s.niveau)));
      }
      row.appendChild(meta);
      list.appendChild(row);
    }
    var em = byId('e2-equip-meta');
    if (em) em.textContent = fmt(filled) + ' / ' + fmt(eq.length) + ' ' + t('ui.e2.emplacement') + 's';
  }

  /* ---------- Rendu global ---------- */
  function renderAll() {
    if (STATE === 'indisponible') {
      var corps = byId('e2-corps');
      var indispo = byId('etat-indisponible');
      if (corps) corps.hidden = true;
      if (indispo) indispo.hidden = false;
      renderChip(model.player);
      return;
    }
    var corps2 = byId('e2-corps');
    var indispo2 = byId('etat-indisponible');
    if (corps2) {
      corps2.hidden = false;
      corps2.classList.toggle('est-verrouille', STATE === 'verrouille');
    }
    if (indispo2) indispo2.hidden = true;
    renderChip(model.player);
    renderIdentite();
    renderAttributs();
    renderClasse();
    renderEquipement();
  }

  /* ---------- Interactions ---------- */
  function spendPoint() {
    if (tw.hasHost()) { showToast('info', t('ui.erreur.hote_seulement')); return; }
    if ((Number(model.player.pointsAttributs) || 0) <= 0) {
      showToast('info', t('ui.feedback.aucun_point_attribut'));
      return;
    }
    if (STATE === 'verrouille') { showToast('erreur', t('ui.erreur.niveau_requis')); return; }
    tw.emitAction('stat.spend', { attribut: selectedAttr });
  }

  function resetAttributs() {
    if (tw.hasHost()) { showToast('info', t('ui.erreur.hote_seulement')); return; }
    var d = tw.data ? tw.data() : DATA;
    if (d && d.player) {
      model.attributs = JSON.parse(JSON.stringify(d.player.attributs || {}));
      model.attributsBonus = JSON.parse(JSON.stringify(d.player.attributsBonus || {}));
      model.player = JSON.parse(JSON.stringify(d.player));
    } else {
      model.attributs = JSON.parse(JSON.stringify(baseline.attributs));
      model.player.pointsAttributs = baseline.points;
    }
    selectedAttr = 'force';
    showToast('info', t('ui.action.reinitialiser'));
    renderAll();
  }

  function bind() {
    var grid = byId('e2-attributs-grille');
    if (grid) {
      grid.addEventListener('click', function (evt) {
        var tile = evt.target && evt.target.closest ? evt.target.closest('.e2-attr') : null;
        if (!tile) return;
        if (tile.tagName !== 'BUTTON') return;
        selectedAttr = tile.getAttribute('data-attribut') || 'force';
        renderAttributs();
      });
    }
    var btn = byId('btn-ameliorer');
    if (btn) btn.addEventListener('click', spendPoint);
    var reset = byId('btn-reset');
    if (reset) reset.addEventListener('click', resetAttributs);
    var links = doc.querySelectorAll('a[data-screen]');
    for (var i = 0; i < links.length; i++) {
      links[i].addEventListener('click', function (evt) {
        var a = evt.currentTarget;
        if (a.classList.contains('is-locked') || a.classList.contains('is-disabled')) { evt.preventDefault(); return; }
      });
    }
  }

  /* ---------- Démarrage ---------- */
  function init() {
    var d = tw.data ? tw.data() : DATA;
    if (d && d.player) {
      model.player = JSON.parse(JSON.stringify(d.player));
      model.attributs = JSON.parse(JSON.stringify(d.player.attributs || {}));
      model.attributsBonus = JSON.parse(JSON.stringify(d.player.attributsBonus || {}));
      model.equipement = JSON.parse(JSON.stringify(d.player.equipementResume || []));
    }
    if (d && d.classes) {
      var found = null;
      for (var i = 0; i < d.classes.length; i++) if (d.classes[i].id === dataClasseId()) found = d.classes[i];
      model.classe = JSON.parse(JSON.stringify(found || d.classes[0]));
    }
    baseline = { attributs: JSON.parse(JSON.stringify(model.attributs)), points: model.player.pointsAttributs || 0 };
    selectedAttr = 'force';

    /* état de capture « amelioration » : au moins 1 point disponible pour montrer le coût */
    if (STATE === 'amelioration' && (Number(model.player.pointsAttributs) || 0) <= 0) {
      model.player.pointsAttributs = 1;
    }

    tw.registerPage('e2-personnage', {
      routes: ROUTES,
      onState: function (st) {
        if (!st) return;
        if (st.player) model.player = st.player;
        if (st.classe) model.classe = st.classe;
        if (st.attributs) model.attributs = st.attributs;
        if (st.attributsBonus) model.attributsBonus = st.attributsBonus;
        if (st.equipementResume) model.equipement = st.equipementResume;
        renderAll();
      }
    });
    bind();
    renderAll();
    tw.applyHoverParam();
  }

  function dataClasseId() {
    var d = tw.data ? tw.data() : DATA;
    return (d && d.player && d.player.classe) || (DATA && DATA.player && DATA.player.classe) || 'guerrier_des_quais';
  }

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', init);
  else init();
})();
