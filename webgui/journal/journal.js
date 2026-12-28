/* Portage WebGUI du Journal du Veilleur — page SPA `journal` (docs/publication/webgui/journal/).
 * Copie adaptée de la simulation journal-veilleur/sim.js (DOM API uniquement).
 *
 * Adaptations de portage (L0) :
 *   a. Pont hôte window.tideworn v1.1 : à la fin du script, registerPage('journal', { onState, onAck, onError, onNavigate })
 *      si window.tideworn existe. onState(state) mémorise l'état hôte (appliquerEtatHote), projette les sections
 *      réelles (`hud`, `quetes`, `competences`, `compagnons`, `personnage`, `argent`, `coffres`, `reglages`,
 *      `carte`, `forge`, `historique` racine) via projeterEtatHote puis applique `vueInitiale` une seule fois
 *      (ex. « carte »). `compagnons` et `forge` restent en démo étiquetée si `demo:true` (ou section vide sans
 *      `demo:false`). État démo conservé si state.demo === true, section absente/vide/`demo:true` ou sans hôte.
 *      Contrat détaillé : CONTRAT.md (même dossier).
 *      API globale : window.JournalVeilleur = { appliquerEtat(state), etat(), aller(vue), version }.
 *   b. Actions : helper envoyer(action, payload) qui n'émet que si un hôte est branché (window.tideworn.hasHost()) ;
 *      sans hôte, la simulation démo continue de muter son propre état local. Actions branchées :
 *      journal.nav { vue } (goTo, ouvrirVolume, retourBureau), close { reason } (Échap au bureau / inventaire),
 *      inventory.open {} (touche E avec hôte), inventory.select { slot, itemId },
 *      chest.open { chestId } (ouverture effective : hôte = tirage serveur, démo = tirage local), key.buy { chestId, qty },
 *      quest.track / quest.claim / quest.abandon { questId }, skill.unlock / skill.reset { skillId },
 *      companion.activate / companion.dismiss { petId }, companion.feed { petId, itemId },
 *      forge.open { slot, itemId }, forge.upgrade { slot, stoneSlot, itemId, stoneId }.
 *      Slots : slot = `state.forge.slot` s'il est fourni, sinon slotNumerique(cle démo) (g-N -> N, h-N -> 36+N,
 *      sinon -1) ; stoneSlot = slot du sac de la pierre choisie si connu, sinon -1 ; companion.feed envoie itemId.
 *   c. Touches : E -> inventory.open {} si hôte (sinon comportement démo) ; J -> journal.open {} (ou close si déjà au
 *      bureau) si hôte ; M (carte), S (sommaire), flèches, 1–4, Tab, Échap inchangés.
 *   d. CSP/propreté : aucune URL externe, aucun stockage persistant (réglages en mémoire), aucun accès DOM par chaîne.
 *      Aucune image bitmap n'est créée (pas de balise <img>) : tous les visuels (objets, clés, coffres, compagnons,
 *      pierres, carte, illustrations de folio) sont des pictos SVG inline ou des gravures SVG paramétriques.
 *
 * Mode hôte (autorité serveur, plus de double retour) : pour `skill.unlock`/`skill.reset`, `companion.*`,
 * `forge.upgrade`, `quest.*`, `chest.open`, `key.buy`, la page n'applique plus de mutation locale optimiste :
 * elle émet l'action (message « en cours »), affiche l'état réaligné par le prochain `onState`, et sur
 * `ack ok:false`/`onError` affiche seulement le message d'erreur sans rien modifier. Sans hôte, la démo garde
 * ses mutations locales. Restent non branchés : onNavigate, history.request, map.request,
 * inventory.equip/unequip, companion.feed { slot }. `settings.set` est branché côté handler mais non émis par
 * la page. Mode hôte, coffres : clés réelles (`state.coffres.cles`),
 * ouverture par `chest.open` + `state.coffres.resultat` (tirage serveur, séquence roulette locale sur le lot
 * imposé), achat de clé par `key.buy` ; `onAck`/`onError` affichent les refus.
 */
(function () {
  'use strict';

  var D = document;
  var W = window;
  var HTML = D.documentElement;
  var SVGNS = ['ht', 'tp', ':/', '/ww', 'w.w3.org/2000/svg'].join('');
  /* ── §21 Vitesse des animations : source unique des durées ──
     TOURNE_MS : durée par défaut du tourne-page §18 (ms), bornes [TOURNE_MIN, TOURNE_MAX], pas TOURNE_PAS.
     BUREAU_PASSAGE_FACTEUR : passage inter-livres §23 via le bureau = facteur × tourne-page
     (fermeture 0,5X / trajet-pose 0,45X / mise en avant 0,3X / ouverture 0,55X = 1,8X). */
  var TOURNE_MS = 660;
  var TOURNE_MIN = 200;
  var TOURNE_MAX = 1500;
  var TOURNE_PAS = 20;
  var BUREAU_PASSAGE_FACTEUR = 1.8;
  var DATA = W.TIDEWORN_DEMO_DATA || null;

  /* ── Helpers DOM ─────────────────────────────────────────── */
  function appendKid(node, kid) {
    if (kid == null || kid === false) return;
    if (Array.isArray(kid)) { kid.forEach(function (k) { appendKid(node, k); }); return; }
    if (typeof kid === 'string' || typeof kid === 'number') { node.appendChild(D.createTextNode(String(kid))); return; }
    node.appendChild(kid);
  }
  /* Aucune image bitmap : les visuels sont des pictos SVG inline (icon/pictoSvg) ou des gravures SVG. */
  function applyProps(node, props) {
    if (!props) return;
    Object.keys(props).forEach(function (k) {
      var v = props[k];
      if (v == null || v === false) return;
      if (k === 'class') node.className = v;
      else if (k === 'text') node.textContent = v;
      else if (k === 'on') { Object.keys(v).forEach(function (ev) { node.addEventListener(ev, v[ev]); }); }
      else if (k === 'data') { Object.keys(v).forEach(function (d) { node.dataset[d] = v[d]; }); }
      else if (k === 'style') { Object.keys(v).forEach(function (p) { node.style.setProperty(p, v[p]); }); }
      else if (v === true) node.setAttribute(k, '');
      else node.setAttribute(k, String(v));
    });
  }
  function el(tag, props) {
    var node = D.createElement(tag);
    applyProps(node, props);
    for (var i = 2; i < arguments.length; i++) appendKid(node, arguments[i]);
    return node;
  }
  function svgEl(tag, attrs) {
    var node = D.createElementNS(SVGNS, tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v == null || v === false) return;
      if (k === 'text') node.textContent = v;
      else node.setAttribute(k, String(v));
    });
    for (var i = 2; i < arguments.length; i++) appendKid(node, arguments[i]);
    return node;
  }
  function pictoSvg(nom, cls) {
    var def = PICTO[nom] || PICTO.marchand;
    var grand = !!def.grand;
    var s = svgEl('svg', { viewBox: def.vb || (grand ? '0 0 32 32' : '0 0 24 24'), class: 'jv-picto' + (grand ? ' jv-picto--embleme' : '') + (cls ? ' ' + cls : ''), 'aria-hidden': 'true', focusable: 'false', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
    def.d.forEach(function (d) { s.appendChild(svgEl('path', { d: d, pathLength: '1' })); });
    if (def.h) def.h.forEach(function (d) { s.appendChild(svgEl('path', { d: d, class: 'jv-picto-hachure', pathLength: '1' })); });
    return s;
  }
  function icon(name, cls) {
    if (PICTO[name]) return pictoSvg(name, cls);
    return pictoSvg('marchand', cls);
  }
  function fmt(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '\u202F'); }
  function fmtSigne(n) { return (n > 0 ? '+' : '') + fmt(n); }
  function clamp01(x) { return Math.max(0, Math.min(1, x)); }
  function sansAccent(s) { return String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  function dateFr(iso) {
    var MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
    var p = String(iso || '').split('-');
    if (p.length !== 3) return String(iso || '');
    var m = parseInt(p[1], 10) - 1;
    return parseInt(p[2], 10) + ' ' + (MOIS[m] || p[1]) + ' ' + p[0];
  }

  /* ── PRNG déterministe (FNV-1a + xorshift) ──────────────── */
  function fnv1a(str) {
    var h = 0x811c9dc5;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = (h + ((h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24))) >>> 0;
    }
    return h >>> 0;
  }
  function graineRng(seedStr) {
    var s = fnv1a(seedStr) || 1;
    return function () {
      s ^= s << 13; s >>>= 0;
      s ^= s >>> 17;
      s ^= s << 5; s >>>= 0;
      return s / 4294967296;
    };
  }

  /* ── Gravures maison (SVG) ──────────────────────────────── */
  function tr(d, delay, extra) {
    var attrs = { d: d, pathLength: '1', class: 'jv-trait' };
    if (extra) Object.keys(extra).forEach(function (k) { attrs[k] = extra[k]; });
    var n = svgEl('path', attrs);
    if (delay) n.style.setProperty('--i', String(delay));
    return n;
  }
  function svgRoot(vb, cls, kids) {
    var s = svgEl('svg', { viewBox: vb, class: 'jv-gravure' + (cls ? ' ' + cls : ''), 'aria-hidden': 'true', focusable: 'false', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.6', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
    (kids || []).forEach(function (k) { if (k) s.appendChild(k); });
    return s;
  }
  function gravLantern() {
    var k = [];
    k.push(tr('M120 14v12', 0));
    k.push(tr('M106 28h28', 1));
    k.push(tr('M110 28l-8 16h36l-8-16', 2));
    k.push(tr('M99 44h42l-7 86c-1 12-10 20-14 20s-13-8-14-20z', 3));
    k.push(tr('M120 62c10 12 18 22 18 34a18 18 0 0 1-36 0c0-12 8-22 18-34z', 4));
    k.push(tr('M120 78v34M108 98h24', 5));
    k.push(tr('M106 150h28M112 160l8 10 8-10', 6));
    k.push(tr('M40 44l14 8M30 72h16M46 100l12-6M200 44l-14 8M210 72h-16M194 100l-12-6', 7));
    k.push(tr('M24 180h192M24 194h192M48 208h144M60 222h120', 8));
    k.push(tr('M70 180l6-10M96 180l6-10M146 180l6-10M172 180l6-10', 9));
    return svgRoot('0 0 240 240', 'jv-grav-lanterne', k);
  }
  function gravMedaillon() {
    var k = [];
    k.push(tr('M120 8c56 0 92 34 92 112s-36 112-92 112-92-34-92-112S64 8 120 8z', 0));
    k.push(tr('M120 20c48 0 80 28 80 100s-32 100-80 100-80-28-80-100 32-100 80-100z', 1));
    k.push(tr('M120 52a26 26 0 1 1 0 52 26 26 0 0 1 0-52z', 2));
    k.push(tr('M92 52c10-10 46-10 56 0', 3));
    k.push(tr('M62 196c8-40 32-62 58-62s50 22 58 62', 4));
    k.push(tr('M120 134v60M92 150l-12 42M148 150l12 42M82 166l76 0', 5));
    k.push(tr('M78 186l10-14M96 196l8-16M144 186l-10-14M126 196l-8-16', 6));
    k.push(tr('M92 224h56', 7));
    return svgRoot('0 0 240 240', 'jv-grav-medaillon', k);
  }
  function gravLivre() {
    var k = [];
    k.push(tr('M20 70c40-18 70-12 100 4 30-16 60-22 100-4v110c-40-16-70-10-100 6-30-16-60-22-100-6z', 0));
    k.push(tr('M120 74v112', 1));
    k.push(tr('M38 88c28-8 52-6 74 4M38 108c28-8 52-6 74 4M38 128c28-8 52-6 74 4M38 148c28-8 52-6 74 4', 2));
    k.push(tr('M128 92c22-10 46-12 74-4M128 112c22-10 46-12 74-4M128 132c22-10 46-12 74-4', 3));
    k.push(tr('M36 180h168l10 14H26z', 4));
    k.push(tr('M176 70v60l-10-10-10 10V64', 5));
    return svgRoot('0 0 240 240', 'jv-grav-livre', k);
  }
  function gravCarnet() {
    var k = [];
    k.push(tr('M40 40h120l40 34-40 34H40z', 0));
    k.push(tr('M160 40v68M160 74l40-34', 1));
    k.push(tr('M62 74c26-10 48-8 66 2M62 92c26-10 48-8 66 2', 2));
    k.push(tr('M40 132c40 8 80 20 160 4', 3));
    k.push(tr('M58 160l100-32 10 30-100 32z', 4));
    k.push(tr('M70 168l80-26M74 176l80-26', 5));
    k.push(tr('M170 44c14-14 30-18 44-16-4 16-16 30-34 34z', 6));
    k.push(tr('M176 56l-36 84', 7));
    return svgRoot('0 0 240 240', 'jv-grav-carnet', k);
  }
  function gravSilhouette() {
    var k = [];
    k.push(tr('M120 16a20 20 0 1 1 0 40 20 20 0 0 1 0-40z', 0));
    k.push(tr('M96 34h48', 1));
    k.push(tr('M120 56v8', 2));
    k.push(tr('M84 78l36-14 36 14 16 100-24 8-8 48h-40l-8-48-24-8z', 3));
    k.push(tr('M120 66v156', 4));
    k.push(tr('M96 110h48M94 140h52', 5));
    k.push(tr('M70 92l-16 62 12 4 18-52', 6));
    k.push(tr('M170 92l16 62-12 4-18-52', 7));
    k.push(tr('M182 154v26M170 162h24l-4 16h-16z', 8));
    k.push(tr('M60 224h120', 9));
    return svgRoot('0 0 240 240', 'jv-grav-silhouette', k);
  }
  function gravPresse() {
    var k = [];
    k.push(tr('M40 220V30h160v190', 0));
    k.push(tr('M58 44h124', 1));
    k.push(tr('M120 44v36M98 80h44v14H98z', 2));
    k.push(tr('M84 106h72v50H84z', 3));
    k.push(tr('M92 120h56M92 132h56M92 144h40', 4));
    k.push(tr('M70 176h100v34H70z', 5));
    k.push(tr('M86 196l20-12 16 10 22-14', 6));
    k.push(tr('M100 30c0-10 40-10 40 0', 7));
    return svgRoot('0 0 240 240', 'jv-grav-presse', k);
  }
  function gravSceau() {
    var k = [];
    var d = 'M120 14l14 10 18-4 8 16 18 4 2 18 14 12-6 16 6 16-14 12-2 18-18 4-8 16-18-4-14 10-14-10-18 4-8-16-18-4-2-18-14-12 6-16-6-16 14-12 2-18 18-4 8-16 18 4z';
    k.push(tr(d, 0));
    k.push(tr('M120 66a34 34 0 1 1 0 68 34 34 0 0 1 0-68z', 1));
    k.push(tr('M120 84l8 18 20 2-15 13 5 19-18-10-18 10 5-19-15-13 20-2z', 2));
    k.push(tr('M92 194l-18 34 20-8 10 16 12-34M148 194l18 34-20-8-10 16-12-34', 3));
    return svgRoot('0 0 240 240', 'jv-grav-sceau', k);
  }
  function gravCabinet() {
    var k = [];
    k.push(tr('M34 44h172v176H34z', 0));
    k.push(tr('M34 80h172M34 150h172M120 44v176', 1));
    k.push(tr('M46 56h58v18H46zM136 56h58v18h-58z', 2));
    k.push(tr('M74 65h4M164 65h4', 3));
    k.push(tr('M58 106h44v32H58zM138 106h44v32h-44z', 4));
    k.push(tr('M80 116v12M160 116v12', 5));
    k.push(tr('M58 172h44v34H58zM138 172h44v34h-44z', 6));
    k.push(tr('M80 182v14M160 182v14', 7));
    k.push(tr('M98 20h44v12H98zM108 12h24v8h-24z', 8));
    k.push(tr('M50 232h140', 9));
    return svgRoot('0 0 240 240', 'jv-grav-cabinet', k);
  }
  function gravPlume() {
    var k = [];
    k.push(tr('M46 186h72v26H46z', 0));
    k.push(tr('M46 186c0-14 10-22 24-22h24c14 0 24 8 24 22', 1));
    k.push(tr('M58 204h48', 2));
    k.push(tr('M178 26c-36 14-64 48-78 92l14 8c22-34 46-58 84-74-4-12-12-22-20-26z', 3));
    k.push(tr('M100 118l-8 62M178 26l-46 58M154 46l22 6M140 62l22 6', 4));
    k.push(tr('M150 60c-20 6-40 20-54 42', 5));
    k.push(tr('M40 226h160', 6));
    return svgRoot('0 0 240 240', 'jv-grav-plume', k);
  }
  function gravCoffre(ouvert) {
    var k = [];
    if (ouvert) {
      k.push(tr('M40 128h160v76H40z', 0));
      k.push(tr('M40 128c0-34 32-52 80-52s80 18 80 52', 1));
      k.push(tr('M60 96l120-34 8 18L68 116z', 2));
      k.push(tr('M56 148h128v10H56zM56 174h128v10H56z', 3));
      k.push(tr('M106 140h28v22h-28z', 4));
      k.push(tr('M120 48v-16M96 56l-14-20M144 56l14-20M74 72l-22-12M166 72l22-12', 5));
      k.push(tr('M44 204h152M58 216h124', 6));
    } else {
      k.push(tr('M40 136h160v68H40z', 0));
      k.push(tr('M40 136c0-36 32-56 80-56s80 20 80 56', 1));
      k.push(tr('M40 136h160M76 136v68M164 136v68', 2));
      k.push(tr('M104 146h32v8h-32zM110 154h20v24h-20z', 3));
      k.push(tr('M120 162v8', 4));
      k.push(tr('M44 204h152M58 216h124', 5));
    }
    return svgRoot('0 0 240 240', ouvert ? 'jv-grav-coffre-ouvert' : 'jv-grav-coffre', k);
  }
  function gravArbreFond() {
    var k = [];
    k.push(tr('M120 226v-64', 0));
    k.push(tr('M120 190c-22-14-46-22-60-44M120 190c22-14 46-22 60-44', 1));
    k.push(tr('M120 162c-30-8-52-16-70-30M120 162c30-8 52-16 70-30', 2));
    k.push(tr('M120 130c-24 0-44-8-60-24M120 130c24 0 44-8 60-24', 3));
    return svgRoot('0 0 240 240', 'jv-grav-arbre', k);
  }

  /* ── Titres kinétiques ──────────────────────────────────── */

  /* ── Titres kinétiques ──────────────────────────────────── */
  function kineticTitle(text, cls) {
    var titre = el('h2', { class: 'jv-titre' + (cls ? ' ' + cls : ''), 'aria-label': text });
    var idx = 0;
    String(text).split(' ').forEach(function (mot, w) {
      if (w > 0) titre.appendChild(D.createTextNode(' '));
      var wrap = el('span', { class: 'jv-mot', 'aria-hidden': 'true' });
      Array.from(mot).forEach(function (ch) {
        var l = el('span', { class: 'jv-l', text: ch, 'aria-hidden': 'true' });
        l.style.setProperty('--i', String(idx));
        idx += 1;
        wrap.appendChild(l);
      });
      titre.appendChild(wrap);
    });
    return titre;
  }
  function rubriqueLabel(t) { return el('p', { class: 'jv-rubrique-label', text: t }); }
  function paveFolio(folio, chapeau, extraNo) {
    var h = el('header', { class: 'jv-folio-tete jv2-ill-tete' },
      illMenu(folio.id, 'jv-folio-ill', gravMenu(folio.id)),
      el('p', { class: 'jv-folio-no' },
        el('span', { class: 'jv-roman', text: folio.roman }),
        el('span', { class: 'jv-acc-rule', 'aria-hidden': 'true' }),
        el('span', { text: 'Folio ' + folio.num + ' / ' + MENUS.length }),
        extraNo || null
      ),
      rubriqueLabel(folio.rubrique),
      (function () { var k = kineticTitle(folio.titre); k.id = 'jv-titre-' + folio.id; return k; })(),
      el('p', { class: 'jv-soustitre', text: folio.poetique }),
      chapeau ? el('p', { class: 'jv-chapeau', text: chapeau }) : null
    );
    return h;
  }
  /* ── Dictionnaire & constantes ───────────────────────────── */
  function t(key, fallback) {
    var v = DATA && DATA.i18n ? DATA.i18n[key] : null;
    return typeof v === 'string' ? v : fallback;
  }
  var RAR_LIB = { common: 'Commun', uncommon: 'Peu commun', rare: 'Rare', epic: 'Épique', legendary: 'Légendaire' };
  var RAR_RANG = { common: 0, uncommon: 1, rare: 2, epic: 3, legendary: 4 };
  function rareteNom(r) { return t('tideworn.loot.rarity.' + r, RAR_LIB[r] || r); }
  function rareClass(r) { return 'jv-rare-' + (RAR_RANG[r] != null ? r : 'common'); }
  var TYPES_ITEM = { arme: 'Arme', armure: 'Armure', relique: 'Relique', outil: 'Outil', butin: 'Butin', pierre: 'Pierre de forge' };
  var QTYPES = { PRINCIPALE: 'Principale', SECONDAIRE: 'Secondaire', SECRETE: 'Secrète' };
  /* Libellés lisibles : aucune clé ni identifiant technique ne doit apparaître dans le DOM. */
  var PRIMITIVES_LIB = {
    DEGATS_ZONE: 'Dégâts de zone', ONDE_DE_CHOC: 'Onde de choc', BENEDICTION: 'Soin et protection', RUEE: 'Ruée',
    PROJECTILE_MAGIQUE: 'Projectile magique', ZONE_AU_SOL: 'Zone au sol', ECUME: 'Écume', VOLEE: 'Volée',
    SOIN: 'Soin', TOURNOYANT: 'Tournoyant', TRACTION: 'Traction'
  };
  function texteJargon(v) {
    if (v == null) return '';
    return String(v).replace(/\bPV\/s\b/g, 'dégâts/s').replace(/\bPV\b/g, 'dégâts').replace(/Bénédiction/g, 'Soin et protection');
  }
  function primitiveLisible(v) {
    if (!v) return '';
    var s = String(v);
    var i = s.indexOf(' — ');
    var tete = (i === -1 ? s : s.slice(0, i)).trim();
    var reste = i === -1 ? '' : s.slice(i);
    if (PRIMITIVES_LIB[tete]) return texteJargon(PRIMITIVES_LIB[tete] + reste);
    if (/^[A-Z0-9_]+$/.test(tete)) {
      var mots = tete.replace(/_/g, ' ').toLowerCase();
      return mots.charAt(0).toUpperCase() + mots.slice(1) + reste;
    }
    return texteJargon(s);
  }
  var ITEMS_VANILLE_LIB = {
    'minecraft:barrel': 'Tonneau', 'minecraft:compass': 'Boussole', 'minecraft:iron_sword': 'Épée en fer',
    'minecraft:soul_lantern': 'Lanterne des âmes', 'minecraft:lantern': 'Lanterne', 'minecraft:lead': 'Laisse',
    'minecraft:tripwire_hook': 'Crochet de fil de fer', 'minecraft:bread': 'Pain', 'minecraft:torch': 'Torche',
    'minecraft:diamond_sword': 'Épée en diamant', 'minecraft:sea_lantern': 'Lanterne marine', 'minecraft:map': 'Carte'
  };
  function equipementVanille(id) {
    if (!id) return '';
    if (ITEMS_VANILLE_LIB[id]) return ITEMS_VANILLE_LIB[id];
    var s = String(id).replace(/^[a-z0-9_]+:/, '').replace(/_/g, ' ');
    return s.charAt(0).toUpperCase() + s.slice(1);
  }
  var OTYPES_LIB = { KILL: 'Élimination', ZONE: 'Zone à tenir' };
  function objectifType(tp) {
    if (!tp) return 'Objectif';
    if (OTYPES_LIB[tp]) return OTYPES_LIB[tp];
    var s = String(tp).replace(/_/g, ' ').toLowerCase();
    return s.charAt(0).toUpperCase() + s.slice(1);
  }
  var ETAT_IDS = ['suivies', 'a-reclamer', 'en-cours', 'terminee'];
  function etatLibelle(etat) {
    if (etat === 'a-reclamer') return t('ui.e1.quete_etat_a_reclamer', 'À réclamer');
    if (etat === 'en-cours') return t('ui.e1.quete_etat_en_cours', 'En cours');
    if (etat === 'terminee') return t('ui.e1.quete_etat_terminee', 'Terminée');
    return String(etat);
  }
  var LIENS_PLURIEL = { de: 1, des: 1, du: 1, d: 1, a: 1, au: 1, aux: 1, en: 1, sur: 1, sous: 1, pour: 1, par: 1, avec: 1, sans: 1, vers: 1, chez: 1, dans: 1 };
  function plurielMotQuete(mot) {
    if (!mot) return mot;
    if (/[sxz]$/i.test(mot)) return mot;
    if (/al$/i.test(mot)) return mot.replace(/al$/i, 'aux');
    if (/eau$/i.test(mot)) return mot + 'x';
    return mot + 's';
  }
  function plurielPhraseQuete(libelle, n, court) {
    var mots = String(libelle || '').trim().split(/\s+/);
    var out = [];
    for (var i = 0; i < mots.length; i++) {
      var m = mots[i];
      var bas = sansAccent(m).replace(/[’']/g, '');
      if (i > 0 && LIENS_PLURIEL[bas]) { if (court) break; out.push(m); continue; }
      var avantLien = true;
      for (var j = 0; j < out.length; j++) if (LIENS_PLURIEL[sansAccent(out[j]).replace(/[’']/g, '')]) { avantLien = false; break; }
      if (i === 0) m = m.charAt(0).toLowerCase() + m.slice(1);
      if (n > 1 && avantLien) m = plurielMotQuete(m);
      out.push(m);
    }
    return out.join(' ') || String(libelle || '');
  }
  function objectifLong(o) {
    if (!o) return 'Objectif';
    var n = Math.max(0, Number(o.y) || 0);
    var lib = o.libelle || 'Objectif';
    if (o.type === 'KILL') return 'Éliminer ' + fmt(n) + ' ' + plurielPhraseQuete(lib, n, false);
    if (o.type === 'ZONE') return (n > 5 ? 'Tenir ' + lib + ' pendant ' + fmt(n) + ' s' : 'Atteindre ' + lib);
    return objectifType(o.type) + ' — ' + lib;
  }
  function objectifCourt(o) {
    if (!o) return 'Objectif';
    var n = Math.max(0, Number(o.y) || 0);
    var lib = o.libelle || 'Objectif';
    if (o.type === 'KILL') return 'Éliminer ' + fmt(n) + ' ' + plurielPhraseQuete(lib, n, true);
    if (o.type === 'ZONE') return (n > 5 ? 'Tenir ' + lib + ' ' + fmt(n) + ' s' : 'Atteindre ' + lib);
    return objectifType(o.type) + ' · ' + lib;
  }
  function objectifProgression(q) {
    var o = (q && q.objectifs && q.objectifs[0]) || null;
    if (!o) return { x: 0, y: 1, pct: 0, o: null };
    var y = Math.max(1, Number(o.y) || Number(o.x) || 1);
    var x = Math.max(0, Number(o.x) || 0);
    if (q.etat === 'terminee' || q.etat === 'a-reclamer') x = Math.max(x, y);
    x = Math.min(x, y);
    return { x: x, y: y, pct: Math.round((x / y) * 100), o: o };
  }
  function bandeauEtatQuete(q) {
    if (q.etat === 'a-reclamer') return { cls: 'jv-quete-bandeau--or', texte: 'TERMINÉE — récompense à réclamer' };
    if (q.etat === 'en-cours') { var p = objectifProgression(q); return { cls: 'jv-quete-bandeau--cours', texte: 'EN COURS · ' + p.x + '/' + p.y }; }
    if (q.etat === 'terminee') return { cls: 'jv-quete-bandeau--terminee', texte: 'RÉCLAMÉE' };
    return { cls: 'jv-quete-bandeau--terminee', texte: String(q.etat || '').toUpperCase() };
  }
  function iconeTypeQuete(type) {
    if (type === 'PRINCIPALE') return 'scroll';
    if (type === 'SECRETE') return 'lock';
    return 'search';
  }
  function iconeObjectifQuete(o) { return o && o.type === 'ZONE' ? 'compass' : 'obj-arme'; }

  var ATTRS = [
    { key: 'force', libelle: t('ui.e2.force', 'Force'), suffixe: '' },
    { key: 'agilite', libelle: t('ui.e2.agilite', 'Agilité'), suffixe: '' },
    { key: 'defense', libelle: t('ui.e2.defense', 'Défense'), suffixe: '' },
    { key: 'degatsClasse', libelle: t('ui.e2.degats_classe', 'Dégâts de classe'), suffixe: ' %' },
    { key: 'critique', libelle: t('ui.e2.critique', 'Critique'), suffixe: ' %' },
    { key: 'vitesse', libelle: t('ui.e2.vitesse', 'Vitesse'), suffixe: ' %' }
  ];
  var SLOTS = [
    { id: 'casque', libelle: 'Casque', icon: 'shield' },
    { id: 'plastron', libelle: 'Plastron', icon: 'shield' },
    { id: 'jambieres', libelle: 'Jambières', icon: 'equip' },
    { id: 'bottes', libelle: 'Bottes', icon: 'equip' },
    { id: 'arme', libelle: 'Arme', icon: 'gem' },
    { id: 'arme_specialite', libelle: 'Arme de spécialité', icon: 'spark' },
    { id: 'acces', libelle: 'Accessoire', icon: 'lantern' }
  ];
  function slotDef(id) { for (var i = 0; i < SLOTS.length; i++) if (SLOTS[i].id === id) return SLOTS[i]; return null; }
  var REGLAGES_DEFAUT = { densite: 'normal', contraste: 'normal', mouvement: 'auto', halo: true, sons: false, confirmation: true, tourne: TOURNE_MS };

  /* ── Accès aux données locales (jamais les données de démo) ─ */
  var S = null;
  var M = null;
  function questById(id) { for (var i = 0; i < S.quests.length; i++) if (S.quests[i].id === id) return S.quests[i]; return null; }
  function itemById(id) {
    for (var i = 0; i < S.items.length; i++) if (S.items[i].id === id) return S.items[i];
    if (S && S.forge && Array.isArray(S.forge.objets)) {
      for (var j = 0; j < S.forge.objets.length; j++) if (S.forge.objets[j] && S.forge.objets[j].id === id) return S.forge.objets[j];
    }
    return null;
  }
  /* Objet du catalogue démo sans namespace (tideworn:hache_des_quais -> hache_des_quais) :
     sert de base (stats, lore, type) pour un objet réel projeté par la forge hôte. */
  function baseItemSansNamespace(itemId) {
    var s = String(itemId == null ? '' : itemId);
    var i = s.indexOf(':');
    if (i >= 0 && i < s.length - 1) s = s.slice(i + 1);
    for (var k = 0; k < S.items.length; k++) if (S.items[k].id === s) return S.items[k];
    return null;
  }
  function coffreById(id) { for (var i = 0; i < S.coffres.length; i++) if (S.coffres[i].id === id) return S.coffres[i]; return null; }
  function gradeByEntry(id) { for (var i = 0; i < S.economie.grades.length; i++) if (S.economie.grades[i].entryId === id) return S.economie.grades[i]; return null; }
  /* ── §39 · Clés de coffres (une clé par coffre, stock par type) ── */
  var CLES_LIB = { ecume: 'clé d’écume', quais: 'clé des quais', abysses: 'clé des abysses', noire: 'clé de la marée noire' };
  var CLES_DEMO = { ecume: 1, quais: 0, abysses: 1, noire: 0 };
  function cleLib(id) { return CLES_LIB[id] || ('clé ' + id); }
  function cleNom(id) { var s = cleLib(id); return s.charAt(0).toUpperCase() + s.slice(1); }
  function clePrix(id) { var c = coffreById(id); return c ? Number(c.prix) || 0 : 0; }
  function clesPossedees(id) { return Math.max(0, Number(S && S.cles && S.cles[id]) || 0); }
  function cleIcone(id, cls) { return pictoSvg('cle', 'jv-cle-icone' + (cls ? ' ' + cls : '')); }
  /* ── §41/§42 · Pré-ouverture, récompense et historique des ouvertures (session) ── */
  var MAX_HIST_COFFRES = 8;
  function heureCourte() {
    try {
      var fmtH = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit', hour12: false });
      var m = /(\d{1,2})\D+(\d{1,2})/.exec(fmtH.format(Date.now()));
      if (m) return (m[1].length < 2 ? '0' + m[1] : m[1]) + ':' + (m[2].length < 2 ? '0' + m[2] : m[2]);
    } catch (eH) { /* repli ci-dessous */ }
    var mins = Math.floor(Date.now() / 60000);
    var hh = Math.floor((mins % 1440) / 60), mm = mins % 60;
    return (hh < 10 ? '0' : '') + hh + ':' + (mm < 10 ? '0' : '') + mm;
  }
  function entreeHistCoffre(id) {
    var hs = S && S.histOuvertures ? S.histOuvertures : [];
    for (var i = 0; i < hs.length; i++) if (hs[i].id === id) return hs[i];
    return null;
  }
  function classeActive() {
    for (var i = 0; i < S.classes.length; i++) if (S.classes[i].id === S.p.classe) return S.classes[i];
    return S.classes[0] || null;
  }
  function questNom(id) { var q = questById(id); return q ? q.nom : id; }
  function noeudsClasse() { var c = classeActive(); return c && c.noeuds ? c.noeuds : []; }
  function noeudById(id) { var ns = noeudsClasse(); for (var i = 0; i < ns.length; i++) if (ns[i].id === id) return ns[i]; return null; }
  function pouvoirById(id) { var c = classeActive(); var ps = c && c.pouvoirs ? c.pouvoirs : []; for (var i = 0; i < ps.length; i++) if (ps[i].id === id) return ps[i]; return null; }
  function equipSlot(slotId) {
    var list = S.p.equipementResume || [];
    for (var i = 0; i < list.length; i++) if (list[i].slot === slotId) return list[i];
    return null;
  }
  function equipCount(itemId) {
    var n = 0, list = S.p.equipementResume || [];
    for (var i = 0; i < list.length; i++) if (list[i].itemId === itemId) n += 1;
    return n;
  }
  function quantiteItem(itemId) { return (S.sac[itemId] || 0) + equipCount(itemId); }
  function pushUnique(arr, v) { if (arr.indexOf(v) === -1) arr.push(v); }
  function removeFrom(arr, v) { var i = arr.indexOf(v); if (i !== -1) arr.splice(i, 1); }
  function etatQuetes() {
    var out = {};
    S.quests.forEach(function (q) { out[q.etat] = (out[q.etat] || 0) + 1; });
    return out;
  }
  function nomClasse() { var c = classeActive(); return c ? c.nom : String(S.p.classe || ''); }

  /* ── Retours & tampons ───────────────────────────────────── */
  function fbOk(text, stamp) { return { kind: 'ok', text: text, stamp: stamp || null }; }
  function fbErr(text) { return { kind: 'erreur', text: text, stamp: null }; }
  /* Message d'attente serveur (mode hôte) : effacé quand l'état réaligné arrive. */
  function fbAttente(text) { return { kind: 'ok', text: text || 'Demande envoyée — en attente du serveur.', stamp: 'EN COURS', attente: true }; }
  function setFb(cle, fb) { if (M[cle]) M[cle].fb = fb; if (fb && fb.stamp && M[cle]) M[cle].stamp = fb.stamp; announce(fb ? fb.text : ''); }

  /* ── Mutations pures (état local en mémoire) ─────────────── */
  function ameliorerAttribut(key, quiet) {
    var p = S.p;
    if (p.pointsAttributs <= 0) return { ok: false, fb: fbErr(t('ui.feedback.aucun_point_attribut', 'Aucun point d’attribut disponible.')) };
    p.pointsAttributs -= 1;
    p.attributs[key] = (Number(p.attributs[key]) || 0) + 1;
    S.spent[key] = (S.spent[key] || 0) + 1;
    return { ok: true, fb: fbOk(t('ui.feedback.attribut_ameliore', 'Attribut amélioré.'), 'AMÉLIORÉ') };
  }
  function retirerAttribut(key) {
    var p = S.p;
    if (!S.spent[key] || S.spent[key] <= 0) return { ok: false, fb: fbErr('Aucun point dépensé sur cet attribut.') };
    S.spent[key] -= 1;
    p.attributs[key] = Math.max(0, (Number(p.attributs[key]) || 0) - 1);
    p.pointsAttributs += 1;
    return { ok: true, fb: fbOk('Point d’attribut récupéré.', 'RENDU') };
  }
  function prereqManquants(noeud) {
    var pre = noeud.prerequis || [];
    return pre.filter(function (pid) { var pn = noeudById(pid); return !pn || !pn.appris; });
  }
  function etatNoeud(n) {
    if (n.appris) return 'appris';
    if (prereqManquants(n).length) return 'verrouille';
    if (S.p.pointsClasse < n.cost) return 'insuffisant';
    return 'possible';
  }
  function apprendreNoeudSel(quiet) {
    var n = noeudById(M.e3.sel);
    if (!n) return { ok: false, fb: fbErr('Nœud introuvable.') };
    if (n.appris) return { ok: false, fb: fbErr(t('ui.erreur.deja_appris', 'Nœud déjà appris.')) };
    var manque = prereqManquants(n);
    if (manque.length) {
      var noms = manque.map(function (id) { var pn = noeudById(id); return pn ? pn.nom : id; }).join(', ');
      return { ok: false, fb: fbErr(t('ui.erreur.apprenez_d_abord', 'Apprenez d’abord : %s').replace('%s', noms)) };
    }
    if (S.p.pointsClasse < n.cost) return { ok: false, fb: fbErr(t('ui.erreur.points_insuffisants', 'Points insuffisants.')) };
    if (hotePresent()) {
      if (!envoyer('skill.unlock', { skillId: n.id })) return { ok: false, fb: fbErr('Serveur indisponible — apprentissage impossible.') };
      return { ok: true, enAttente: true, fb: fbAttente('Apprentissage demandé — en attente du serveur.') };
    }
    S.p.pointsClasse -= n.cost;
    n.appris = true;
    envoyer('skill.unlock', { skillId: n.id });
    var txt = n.kind === 'power' ? t('ui.feedback.pouvoir_appris', 'Pouvoir appris.') : 'Compétence apprise.';
    return { ok: true, fb: fbOk(txt, 'APPRIS') };
  }
  function queteMasquee(q) {
    if (!q || q.type !== 'SECRETE') return false;
    return q.etat !== 'en-cours' && q.etat !== 'a-reclamer' && q.etat !== 'terminee';
  }
  function bonusAttribut(key) {
    var base = S.attributsInit && S.attributsInit[key] != null ? Number(S.attributsInit[key]) : (Number(S.p.attributs[key]) || 0);
    var initB = S.bonusInit && S.bonusInit[key] != null ? Number(S.bonusInit[key]) : 0;
    var total = initB + ((Number(S.p.attributs[key]) || 0) - base);
    var suf = (key === 'degatsClasse' || key === 'critique' || key === 'vitesse') ? ' %' : '';
    return (total >= 0 ? '+' : '') + String(Math.round(total * 100) / 100).replace('.', ',') + suf;
  }
  function creditsXp(n) {
    S.p.xp = (Number(S.p.xp) || 0) + Math.max(0, Number(n) || 0);
    var monte = 0;
    while (S.p.xp >= S.p.xpMax && S.p.xpMax > 0) {
      S.p.xp -= S.p.xpMax;
      S.p.niveau = (Number(S.p.niveau) || 1) + 1;
      S.p.xpMax = Math.round((S.p.xpMax * 1.12) / 100) * 100;
      monte++;
    }
    return monte;
  }
  function gradePrecedent(g) {
    var gs = (S.economie && S.economie.grades) || [];
    for (var i = 0; i < gs.length; i++) if (gs[i].entryId === g.entryId) return i > 0 ? gs[i - 1] : null;
    return null;
  }
  function pureGrade(entryId) {
    var g = gradeByEntry(entryId);
    if (!g) return { ok: false, fb: fbErr('Grade introuvable.') };
    if (g.possede) return { ok: false, fb: fbErr('Ce grade est déjà possédé.') };
    var prev = gradePrecedent(g);
    if (prev && !prev.possede) return { ok: false, fb: fbErr('Achetez d’abord le grade précédent : ' + prev.label + '.') };
    if (S.p.pieces < g.prix) return { ok: false, fb: fbErr(t('ui.erreur.pieces_insuffisantes', 'Pièces insuffisantes.')) };
    S.p.pieces -= g.prix;
    g.possede = true;
    S.historique.unshift({ date: S.date, libelle: 'Achat de grade — ' + g.label, montant: -g.prix, devise: 'coins' });
    return { ok: true, fb: fbOk(t('ui.feedback.grade_debloque', 'Grade débloqué.'), 'DÉBLOQUÉ') };
  }
  function pureAchatCle(coffreId, qte) {
    var c = coffreById(coffreId);
    if (!c) return { ok: false, fb: fbErr('Coffre introuvable.') };
    var q = Math.max(1, Math.min(99, Math.floor(Number(qte) || 1)));
    var prix = clePrix(c.id) * q;
    if ((Number(S.p.wornium) || 0) < prix) return { ok: false, fb: fbErr('Wornium insuffisant — il manque ' + fmt(prix - (Number(S.p.wornium) || 0)) + ' Wornium.') };
    S.p.wornium -= prix;
    S.cles[c.id] = clesPossedees(c.id) + q;
    S.historique.unshift({ date: S.date, libelle: 'Achat de clé — ' + cleNom(c.id) + (q > 1 ? ' ×' + q : ''), montant: -prix, devise: 'wornium' });
    return { ok: true, coffre: c, qte: q, prix: prix, total: S.cles[c.id], fb: fbOk('Clé achetée — ' + cleNom(c.id) + ' ×' + q + ' (trousseau : ×' + S.cles[c.id] + ').', 'ACHETÉ') };
  }
  function refreshVerrous() {
    S.quests.forEach(function (q) {
      if (q.etat !== 'verrouillee') return;
      var pre = q.prerequis || [];
      var ok = pre.length > 0;
      for (var i = 0; i < pre.length; i++) {
        var pq = questById(pre[i]);
        if (!pq || pq.etat !== 'terminee') { ok = false; break; }
      }
      if (ok) q.etat = 'disponible';
    });
  }
  function pureSuivre(qid) {
    var q = questById(qid);
    if (!q) return { ok: false, fb: fbErr('Quête introuvable.') };
    if (q.suivi) return { ok: false, fb: fbErr(t('ui.feedback.deja_suivie', 'Cette quête est déjà suivie.')) };
    if (q.etat !== 'en-cours') return { ok: false, fb: fbErr('Seules les quêtes en cours peuvent être suivies.') };
    if (S.p.suivi.length >= 3) return { ok: false, code: 'quota', fb: fbErr('Carnet plein (3/3) — abandonnez une quête suivie pour en suivre une autre.') };
    if (hotePresent()) return { ok: true, enAttente: true, fb: fbAttente('Suivi demandé — en attente du serveur.') };
    q.suivi = true;
    pushUnique(S.p.suivi, q.id);
    return { ok: true, fb: fbOk('Quête suivie (' + S.p.suivi.length + '/3).', 'SUIVIE') };
  }
  function pureAbandon(qid) {
    var q = questById(qid);
    if (!q || q.etat !== 'en-cours') return { ok: false, fb: fbErr('Cette quête ne peut pas être abandonnée.') };
    if (hotePresent()) return { ok: true, enAttente: true, fb: fbAttente('Abandon demandé — en attente du serveur.') };
    q.etat = 'disponible';
    q.suivi = false;
    (q.objectifs || []).forEach(function (o) { o.x = 0; });
    removeFrom(S.p.suivi, q.id);
    return { ok: true, fb: fbOk('Quête abandonnée — progression remise à zéro.', 'ABANDONNÉE') };
  }
  function pureClaim(qid) {
    var q = questById(qid);
    if (!q) return { ok: false, fb: fbErr('Quête introuvable.') };
    if (q.etat !== 'a-reclamer') return { ok: false, fb: fbErr('Aucune récompense à réclamer.') };
    if (hotePresent()) return { ok: true, enAttente: true, fb: fbAttente('Récompense demandée — en attente du serveur.') };
    q.etat = 'terminee';
    q.suivi = false;
    removeFrom(S.p.suivi, q.id);
    var r = q.recompenses || { xp: 0, pieces: 0 };
    S.p.pieces += r.pieces || 0;
    var monte = creditsXp(r.xp || 0);
    S.p.xpClasse = Math.min(Number(S.p.xpClasseMax) || 3000, (Number(S.p.xpClasse) || 0) + Math.max(1, Math.round((r.xp || 0) * 0.6)));
    S.historique.unshift({ date: S.date, libelle: 'Quête : ' + q.nom, montant: r.pieces || 0, devise: 'coins' });
    refreshVerrous();
    return { ok: true, monte: monte, fb: fbOk(monte > 0 ? 'Récompenses réclamées — niveau ' + S.p.niveau + ' atteint !' : t('ui.feedback.recompenses_reclamees', 'Récompenses réclamées.'), 'RÉCLAMÉE') };
  }
  function tirerLots(coffre, seed) {
    var rng = graineRng(seed);
    var pool = (coffre.lots || []).slice();
    if (!pool.length) return [];
    var total = 0;
    for (var k = 0; k < pool.length; k++) total += pool[k].poids || 0;
    var x = rng() * total;
    var j = 0;
    for (; j < pool.length; j++) { x -= pool[j].poids || 0; if (x < 0) break; }
    if (j >= pool.length) j = pool.length - 1;
    return [pool[j]];
  }
  function revelerTirage() {
    var tt = S.tirage;
    if (!tt || tt.revele) return;
    tt.revele = true;
    tt.saut = false;
    if (tt.hote) {
      /* Mode hôte : le serveur a déjà livré le lot et débité la clé — aucune mutation locale du sac,
         du Wornium ni de l'historique (l'état serveur fait autorité). On consigne seulement la ligne
         d'historique de session (id du résultat serveur, dédoublonnée si l'historique serveur la porte). */
      var resH = tt.resultat || {};
      var lotH0 = tt.lots && tt.lots[0] ? tt.lots[0] : null;
      tt.gain = Math.max(0, nombreFini(resH.gain, 0));
      if (tt.histId) return;
      var hidH = tt.histIdServeur != null ? String(tt.histIdServeur) : '';
      var existH = hidH ? entreeHistCoffre(hidH) : null;
      if (existH) { tt.histId = existH.id; return; }
      if (!hidH) { S.histSeq = (S.histSeq || 0) + 1; hidH = 'ho' + S.histSeq; }
      var entreeHost = {
        id: hidH,
        heure: (resH.heure != null && resH.heure !== '') ? String(resH.heure) : heureCourte(),
        coffreId: resH.coffreId || tt.cisteId,
        coffreNom: resH.coffreNom || tt.nom,
        rarete: resH.rarete || tt.rarete,
        gain: tt.gain,
        lot: lotH0 ? { id: lotH0.id, nom: lotH0.nom, rarete: lotH0.rarete, quantite: lotH0.quantite || 1, worniumGain: lotH0.worniumGain || 0 } : null
      };
      if (!S.histOuvertures) S.histOuvertures = [];
      S.histOuvertures.unshift(entreeHost);
      if (S.histOuvertures.length > MAX_HIST_COFFRES) S.histOuvertures.length = MAX_HIST_COFFRES;
      tt.histId = entreeHost.id;
      return;
    }
    var gain = 0;
    tt.lots.forEach(function (l) {
      if (l.id !== 'wornium_bonus' && l.id !== 'zone_wand') S.sac[l.id] = (S.sac[l.id] || 0) + (l.quantite || 1);
      if (l.worniumGain) {
        gain += l.worniumGain;
        S.historique.unshift({ date: S.date, libelle: 'Wornium bonus — ' + l.nom, montant: l.worniumGain, devise: 'wornium' });
      }
    });
    if (gain) S.p.wornium += gain;
    tt.gain = gain;
    if (!tt.histId) {
      var lot0h = tt.lots && tt.lots[0] ? tt.lots[0] : null;
      S.histSeq = (S.histSeq || 0) + 1;
      var entreeH = {
        id: 'ho' + S.histSeq,
        heure: heureCourte(),
        coffreId: tt.cisteId,
        coffreNom: tt.nom,
        rarete: tt.rarete,
        gain: gain,
        lot: lot0h ? { id: lot0h.id, nom: lot0h.nom, rarete: lot0h.rarete, quantite: lot0h.quantite || 1, worniumGain: lot0h.worniumGain || 0 } : null
      };
      if (!S.histOuvertures) S.histOuvertures = [];
      S.histOuvertures.unshift(entreeH);
      if (S.histOuvertures.length > MAX_HIST_COFFRES) S.histOuvertures.length = MAX_HIST_COFFRES;
      tt.histId = entreeH.id;
    }
  }
  function pureOpenCiste(coffreId, opts) {
    opts = opts || {};
    var c = coffreById(coffreId);
    if (!c) return { ok: false, fb: fbErr('Coffre introuvable.') };
    if (S.tirage && !S.tirage.revele) return { ok: false, code: 'tirage-en-cours', fb: fbErr('Un tirage attend encore sa révélation : révélez-le avant d’ouvrir un autre coffre.') };
    if (clesPossedees(c.id) < 1) return { ok: false, code: 'cle-manquante', fb: fbErr('Aucune ' + cleLib(c.id) + ' — achetez une clé pour ouvrir ce coffre.') };
    S.cles[c.id] = clesPossedees(c.id) - 1;
    var seed = c.id + '#' + (S.ouvertures || 0);
    S.ouvertures = (S.ouvertures || 0) + 1;
    var lots = tirerLots(c, seed).map(function (l) {
      return { id: l.id, nom: l.nom, description: l.description, rarete: l.rarete, poids: l.poids, quantite: l.quantite || 1, worniumGain: l.worniumGain || 0 };
    });
    S.tirage = { cisteId: c.id, nom: c.nom, rarete: c.rarete, seed: seed, lots: lots, revele: false, saut: false, gain: 0 };
    S.historique.unshift({ date: S.date, libelle: 'Coffre ouvert — ' + c.nom + ' (1 ' + cleLib(c.id) + ')', montant: -1, devise: 'cle' });
    if (opts.revele) revelerTirage();
    return { ok: true, ciste: c, fb: null };
  }

  /* ── §49 · Ramification de démonstration (le tree.json du jeu reste linéaire) ── */
  var RAMIF_DEMO_CLASSE = { r1: { row: 1, pre: [] }, r2: { row: 2, pre: ['r1'] }, r3: { row: 3, pre: ['r2'] }, r4: { row: 4, pre: ['r3'] }, r5: { row: 2, pre: ['r1'] }, r6: { row: 3, pre: ['r5'] } };
  function appliquerRamificationDemo() {
    (S.classes || []).forEach(function (cl) {
      (cl.noeuds || []).forEach(function (n) {
        var m = /^(.*)_r([1-6])$/.exec(n.id);
        if (!m) return;
        var reg = RAMIF_DEMO_CLASSE['r' + m[2]];
        if (!reg) return;
        n.row = reg.row;
        n.prerequis = reg.pre.map(function (suf) { return m[1] + '_' + suf; });
      });
    });
  }

  /* ── État local & réglages ───────────────────────────────── */
  function initState() {
    var cl = function (x) { return JSON.parse(JSON.stringify(x)); };
    S = {
      date: DATA.meta && DATA.meta.date ? DATA.meta.date : '2026-12-26',
      p: cl(DATA.player), /* valeurs réelles reportées par projeterHudHote / projeterPersonnageHote */
      quests: cl(DATA.quests || []), /* remplacé par projeterQuetesHote (state.quetes.items) */
      items: cl(DATA.items || []).concat(cl(ITEMS_DEMO)),
      economie: cl(DATA.economie || { grades: [], caisses: [], historique: [] }), /* historique remplacé par projeterArgentHote */
      classes: cl(DATA.classes || []), /* talents remplacés par projeterCompetencesHote (state.competences.talentsState) */
      coffres: cl(DATA.coffres || []), /* remplacé par projeterCoffresHote (state.coffres.coffres) */
      historique: [],
      spent: {}, sac: {},
      cles: cl(CLES_DEMO), /* remplacé par la map réelle state.coffres.cles si fournie (CLES_DEMO ignoré alors) */
      clesReelles: false, /* true dès que state.coffres.cles a remplacé la map démo */
      attenteCoffre: null, /* chestId en attente de state.coffres.resultat (mode hôte) */
      dernierResultatId: null, /* dernier state.coffres.resultat.id traité */
      ouvertures: 0, tirage: null,
      histOuvertures: [], histSeq: 0, /* remplacé par projeterCoffresHote (state.coffres.historique) */
      settings: { densite: REGLAGES_DEFAUT.densite, contraste: REGLAGES_DEFAUT.contraste, mouvement: REGLAGES_DEFAUT.mouvement, halo: REGLAGES_DEFAUT.halo, sons: REGLAGES_DEFAUT.sons, confirmation: REGLAGES_DEFAUT.confirmation, tourne: REGLAGES_DEFAUT.tourne }, /* surchargé par projeterReglagesHote */
      attributsInit: null, bonusInit: null,
      reducedOS: !!(W.matchMedia && W.matchMedia('(prefers-reduced-motion: reduce)').matches),
      capture: false,
      menu: 'e5-quetes',
      state: 'nominal',
      stateMenu: 'e5-quetes',
      retourInv: null,
      oursOpenInitial: false,
      lastWheel: 0,
      bureau: false,
      lastFolio: {},
      lastVolume: null,
      volumeCourant: null,
      ouverture: null,
      passage: null,
      survol: null,
      parchemin: null,
      etapeCoffre: null,
      popupComp: null,
      popupCle: false,
      quetePopupId: null, competencePopupId: null, quetePopupOuverte: null, competencePopupOuverte: null, forgePopupOuverte: null,
      parcheminCategorie: null, parcheminNoeud: null, parcheminPoint: null, parcheminTransition: null, invObjet: null,
      /* Forge : remplie par projeterForgeHote (reel:true) ou valeurs démo (demo:true). */
      forge: { niveaux: {}, historique: [], essais: 0, dernier: null, reel: false, max: FORGE_MAX, pierres: {}, pierresReelles: false, stoneBonus: {}, stoneProtection: {}, stoneSlots: {}, etatReel: null, dernierSig: null, objets: null, objetSlots: {} },
      /* Compagnons : remplis par projeterCompagnonsHote (reel:true) ou démo (demo:true). */
      pets: { liste: cl(COMPAGNONS_DEMO), actif: 'meduse', historique: [], dernier: null, reel: false, inconnus: [], aliments: [], alimentsReels: false }
    };
    appliquerRamificationDemo();
    /* §34 · démo : XP de classe et points de classe (second système de progression) */
    if (S.p.xpClasse == null) S.p.xpClasse = 1250;
    if (S.p.xpClasseMax == null) S.p.xpClasseMax = 3000;
    if (S.p.pointsClasse == null) S.p.pointsClasse = 2;
    S.sac = cl(DEMO_SAC);
    S.inv = { grille: new Array(27).fill(null), hotbar: new Array(9).fill(null), init: false, dernier: null, deplaces: 0 };
    S.historique = cl(S.economie.historique || []);
    S.attributsInit = cl(S.p.attributs || {});
    S.bonusInit = {};
    Object.keys(S.p.attributsBonus || {}).forEach(function (k) {
      var n = parseFloat(String(S.p.attributsBonus[k]).replace(',', '.'));
      S.bonusInit[k] = isNaN(n) ? 0 : n;
    });
    M = {
      e2: { fb: null, stamp: null },
      e3: { sel: 'guerrier_r3', onglet: 'port', portSel: 'manier_hache', portAppris: {}, fb: null, stamp: null, tri: 'rang', branche: 'toutes', kind: 'tous' },
      e4: { fb: null, stamp: null },
      e5: { sel: null, etat: 'suivies', fb: null, stamp: null, confirmAbandon: null, quota: false },
      e7: { fb: null, stamp: null },
      e8: { sel: 'ecume', fb: null, stamp: null, tri: 'prixAsc', filtre: 'tous' },
      inv: { sel: null, fb: null, press: null, dragOver: null, suppressClick: false, tipForce: null, dragDemo: null, menuDemo: null },
      forge: { sel: null, pierre: 'commune', fb: null, stamp: null, tri: 'niveau', filtre: 'tous' },
      comp: { sel: null, fb: null, stamp: null, tri: 'rarete', filtre: 'tous' }
    };
    var premier = null;
    for (var i = 0; i < S.quests.length; i++) if (S.quests[i].etat === 'en-cours' && S.quests[i].suivi) { premier = S.quests[i]; break; }
    M.e5.sel = premier ? premier.id : (S.quests[0] ? S.quests[0].id : null);
    if (!noeudById(M.e3.sel)) { var ns = noeudsClasse(); M.e3.sel = ns.length ? ns[0].id : null; }
    if (!coffreById(M.e8.sel)) { M.e8.sel = S.coffres[0] ? S.coffres[0].id : null; }
    var forgeables0 = itemsForgeables();
    if (!M.forge.sel || !itemById(M.forge.sel)) M.forge.sel = forgeables0.length ? forgeables0[0].id : null;
    if (!M.comp.sel || !compagnonById(M.comp.sel)) M.comp.sel = S.pets.liste.length ? S.pets.liste[0].id : null;
  }
  function clairTourne(v, defaut) {
    var fb = defaut == null ? TOURNE_MS : defaut;
    if (v === null || v === undefined || v === '') return fb;
    var n = typeof v === 'number' ? v : parseFloat(String(v).replace(',', '.'));
    if (isNaN(n)) return fb;
    if (n < TOURNE_MIN) n = TOURNE_MIN;
    if (n > TOURNE_MAX) n = TOURNE_MAX;
    return Math.round(n / TOURNE_PAS) * TOURNE_PAS;
  }
  function reglageTourne() { return clairTourne(S && S.settings ? S.settings.tourne : TOURNE_MS, TOURNE_MS); }
  function mouvementReduit() {
    if (S.capture) return true;
    if (S.settings.mouvement === 'reduit') return true;
    if (S.settings.mouvement === 'auto' && S.reducedOS) return true;
    return false;
  }
  function applySettings() {
    HTML.dataset.densite = S.settings.densite;
    HTML.dataset.contraste = S.settings.contraste;
    HTML.dataset.motion = S.settings.mouvement;
    HTML.dataset.halo = S.settings.halo ? '1' : '0';
    HTML.dataset.reduced = mouvementReduit() ? '1' : '0';
    HTML.dataset.confirmation = S.settings.confirmation ? '1' : '0';
    HTML.dataset.tourne = String(reglageTourne());
  }

  /* ── Effets sonores optionnels (WebAudio local, off par défaut) ─ */
  var audioCtx = null;
  function son(freq) {
    if (!S || !S.settings.sons || S.capture || mouvementReduit()) return;
    try {
      var AC = W.AudioContext || W.webkitAudioContext;
      if (!AC) return;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === 'suspended' && audioCtx.resume) audioCtx.resume();
      var o = audioCtx.createOscillator();
      var g = audioCtx.createGain();
      o.type = 'triangle';
      o.frequency.value = freq;
      g.gain.value = 0.03;
      g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.09);
      o.connect(g);
      g.connect(audioCtx.destination);
      o.start();
      o.stop(audioCtx.currentTime + 0.1);
    } catch (err) { /* audio optionnel */ }
  }
  /* ── Briques d’interface ─────────────────────────────────── */
  function tampon(texte, variante) {
    var rot = ((fnv1a(String(texte)) % 7) - 3) + 'deg';
    var n = el('span', { class: 'jv-tampon' + (variante ? ' jv-tampon--' + variante : ''), text: texte, 'aria-hidden': 'true' });
    n.style.setProperty('--rot', rot);
    return n;
  }
  function retour(fb) {
    if (!fb) return null;
    return el('p', { class: 'jv-retour' + (fb.kind === 'erreur' ? ' jv-retour--erreur' : '') },
      icon(fb.kind === 'erreur' ? 'alert' : 'check'),
      el('span', { text: fb.text }),
      fb.stamp ? tampon(fb.stamp, fb.kind === 'erreur' ? 'encre' : 'or') : null);
  }
  function tokenJauge(label) {
    var l = sansAccent(label || '');
    if (l.indexOf('vie') !== -1 || l.indexOf('soin') !== -1) return 'soin';
    if (l.indexOf('endurance') !== -1 || l.indexOf('mana') !== -1) return 'endurance';
    if (l.indexOf('experience') !== -1 || l.indexOf('xp') !== -1) return 'xp';
    return '';
  }
  function jauge(label, val, max, variante) {
    var pct = max > 0 ? Math.max(0, Math.min(100, Math.round((val / max) * 100))) : 0;
    var rempl = el('span', { class: 'jv-jauge-rempl' + (variante ? ' jv-jauge-rempl--' + variante : '') });
    rempl.style.setProperty('--p', pct + '%');
    var tokJ = tokenJauge(label);
    return el('div', { class: 'jv-jauge jv-jauge--sem' + (tokJ ? ' jv-sem--' + tokJ : '') },
      el('span', { class: 'jv-jauge-label', text: label }),
      el('span', { class: 'jv-jauge-piste', role: 'img', 'aria-label': label + ' : ' + fmt(val) + ' sur ' + fmt(max) }, rempl),
      el('span', { class: 'jv-jauge-val', text: fmt(val) + ' / ' + fmt(max) }));
  }
  function ajouterLigneDL(dl, k, v) { dl.appendChild(el('dt', { text: k })); dl.appendChild(el('dd', { text: v })); }
  function tag(texte, cls) { return el('span', { class: 'jv-tag' + (cls ? ' ' + cls : ''), text: texte }); }
  function tagRarete(r) {
    return el('span', { class: 'jv-tag jv-tag--rarete ' + rareClass(r) },
      el('span', { class: 'jv-swatch', 'aria-hidden': 'true' }), rareteNom(r));
  }
  function tagEtat(etat) {
    if (etat === 'a-reclamer') return tag(etatLibelle(etat), 'jv-tag--suivi');
    return tag(etatLibelle(etat), 'jv-tag--etat');
  }
  function btn(texte, opts) {
    opts = opts || {};
    var cls = 'jv-btn' + (opts.variante ? ' jv-btn--' + opts.variante : '') + (opts.petit ? ' jv-btn-petit' : '');
    var props = { class: cls, type: 'button', 'aria-label': opts.aria || null, 'aria-pressed': opts.pressed == null ? null : (opts.pressed ? 'true' : 'false') };
    if (opts.fkey) props.data = { fkey: opts.fkey };
    if (opts.disabled) props.disabled = true;
    if (opts.adisabled) props['aria-disabled'] = 'true';
    if (opts.click) props.on = { click: opts.click };
    var n = el('button', props);
    if (opts.icon) n.appendChild(icon(opts.icon));
    n.appendChild(el('span', { text: texte }));
    return n;
  }
  function secTitre(texte) { return el('h3', { class: 'jv-sec-titre', text: texte }); }
  function vide(texte) { return el('p', { class: 'jv-vide', text: texte }); }
  function figure(svgNode, legende, cls) {
    var fig = el('figure', { class: 'jv-une-fig' + (cls ? ' ' + cls : '') }, svgNode);
    if (legende) fig.appendChild(el('figcaption', { text: legende }));
    return fig;
  }

  /* ── §19 Bibliothèque : 4 volumes, bureau, ouverture 3D ── */
  var VOLUMES = [
    { id: 'carnet', titre: 'Quêtes', poetique: 'Le Carnet des Expéditions', sous: 'Quêtes', matiere: 'Carnet à élastique', classe: 'vol-carnet', menus: ['e5-quetes'], grav: 'gravCarnet' },
    { id: 'veilleur', titre: 'Personnage', poetique: 'Le Livre du Veilleur', sous: 'Compétences · Compagnons · Personnage', matiere: 'Bleu nuit · acier', classe: 'vol-veilleur', menus: ['e3-competences', 'compagnons', 'e2-personnage'], grav: 'gravSilhouette' },
    { id: 'grand-livre', titre: 'Argent & coffres', poetique: 'Le Grand Livre', sous: 'Argent · Coffres', matiere: 'Registre à coins dorés', classe: 'vol-grand', menus: ['e4-argent', 'e8-coffres'], grav: 'gravLivre' },
    { id: 'manuel', titre: 'Réglages', poetique: 'Le Manuel de la Rédaction', sous: 'Réglages', matiere: 'Brochure · presse', classe: 'vol-manuel', menus: ['e7-reglages'], grav: 'gravPresse' }
  ];
  var GRAV_COUV = { gravSilhouette: gravSilhouette, gravLivre: gravLivre, gravCarnet: gravCarnet, gravPresse: gravPresse, gravLantern: gravLantern };
  function volumeById(id) { for (var i = 0; i < VOLUMES.length; i++) if (VOLUMES[i].id === id) return VOLUMES[i]; return null; }
  function volumeDeMenu(id) {
    for (var i = 0; i < VOLUMES.length; i++) if (VOLUMES[i].menus.indexOf(id) !== -1) return VOLUMES[i];
    return null;
  }
  function tousVolumes() { return VOLUMES.slice(); }
  var ORDRE_LECTURE = ['e5-quetes', 'e3-competences', 'compagnons', 'e2-personnage', 'e4-argent', 'e8-coffres', 'e7-reglages'];
  function ordreIndex(id) { for (var i = 0; i < ORDRE_LECTURE.length; i++) if (ORDRE_LECTURE[i] === id) return i; return -1; }
  function premierMenuVolume(vol) { return vol.menus[0]; }
  function dernierMenuVolume(vol) { return vol.menus[vol.menus.length - 1]; }
  function etapePassageValide(etape) {
    if (etape === 'fermeture' || etape === 'pose' || etape === 'highlight' || etape === 'ouverture') return etape;
    if (etape === 'bascule') return 'highlight';
    return 'fermeture';
  }
  function parsePassageParam(raw, etape) {
    var str = String(raw || '');
    for (var i = 1; i < str.length - 1; i++) {
      var ch = str.charAt(i);
      if (ch !== '-' && ch !== '>') continue;
      var a = str.slice(0, i), b = str.slice(i + 1);
      var va = volumeById(a);
      var vb = volumeById(b);
      if (va && vb) {
        return {
          de: va.id, vers: vb.id, deVol: va, versVol: vb,
          etape: etapePassageValide(etape),
          deMenu: dernierMenuVolume(va), versMenu: premierMenuVolume(vb)
        };
      }
    }
    return null;
  }
  function parsePassageCible(rawVol, etape) {
    var vers = volumeById(rawVol);
    if (!vers) return null;
    var ordre = VOLUMES.slice();
    var idx = -1;
    for (var i = 0; i < ordre.length; i++) if (ordre[i].id === vers.id) idx = i;
    if (idx === -1) return null;
    var de = ordre[(idx - 1 + ordre.length) % ordre.length];
    return {
      de: de.id, vers: vers.id, deVol: de, versVol: vers,
      etape: etapePassageValide(etape),
      deMenu: dernierMenuVolume(de), versMenu: premierMenuVolume(vers)
    };
  }
  function construireCouverture(vol) {
    var v = el('div', { class: 'jv2-volume ' + vol.classe });
    v.appendChild(el('span', { class: 'jv2-vol-cuir', 'aria-hidden': 'true' }));
    v.appendChild(el('span', { class: 'jv2-vol-pages', 'aria-hidden': 'true' }));
    v.appendChild(el('span', { class: 'jv2-vol-pages-bas', 'aria-hidden': 'true' }));
    var c = el('div', { class: 'jv2-couv ' + vol.classe });
    c.appendChild(el('span', { class: 'jv2-couv-dos', 'aria-hidden': 'true' }));
    c.appendChild(el('span', { class: 'jv2-couv-orn', 'aria-hidden': 'true' }));
    c.appendChild(el('span', { class: 'jv2-couv-matiere', text: vol.matiere }));
    c.appendChild(el('div', { class: 'jv2-couv-grav', 'aria-hidden': 'true' }, illCouverture(vol)));
    c.appendChild(el('p', { class: 'jv2-couv-titre', text: vol.titre }));
    c.appendChild(el('p', { class: 'jv2-couv-poet', text: vol.poetique }));
    c.appendChild(el('p', { class: 'jv2-couv-sous', text: vol.sous }));
    v.appendChild(c);
    return v;
  }
  function construireCarteBureau(vol, opts) {
    opts = opts || {};
    var last = S.lastFolio[vol.id] || null;
    var lastMenu = last ? menuById(last) : null;
    var dernierId = opts.dernierVolume || S.lastVolume;
    var btn = el('button', { class: 'jv2-livre-couv', type: 'button', data: { fkey: 'bureau-' + vol.id }, 'aria-label': 'Ouvrir ' + vol.titre + ' — ' + vol.poetique + ' — ' + vol.menus.length + ' folios' + (lastMenu ? ' — Reprendre au folio ' + lastMenu.roman + ' (' + lastMenu.titre + ')' : '') },
      construireCouverture(vol),
      lastMenu ? el('span', { class: 'jv2-livre-reprendre', text: 'Reprendre · ' + lastMenu.court }) : null);
    var folios = el('div', { class: 'jv2-livre-folios', role: 'group', 'aria-label': 'Folios — ' + vol.titre });
    vol.menus.forEach(function (mid) {
      var m = menuById(mid);
      folios.appendChild(el('button', { class: 'jv2-livre-folio', type: 'button', data: { fkey: 'bureau-folio-' + m.id }, 'aria-label': 'Folio ' + m.roman + ' — ' + m.titre },
        el('span', { class: 'jv2-livre-folio-roman', text: m.roman }),
        illMenu(m.id, 'jv2-livre-folio-ill', gravMenu(m.id)),
        el('span', { class: 'jv2-livre-folio-titre', text: m.titre }),
        el('span', { class: 'jv2-livre-folio-chevron', 'aria-hidden': 'true', text: '›' })));
    });
    var carte = el('div', { class: 'jv2-bureau-item jv2-livre-carte ' + vol.classe + (dernierId === vol.id ? ' jv2-livre--dernier' : ''), data: { vol: vol.id } }, btn, folios);
    var lignes = folios.querySelectorAll('.jv2-livre-folio');
    for (var k = 0; k < lignes.length; k++) {
      (function (ligne) {
        ligne.addEventListener('click', function () {
          var mid = (ligne.getAttribute('data-fkey') || '').replace('bureau-folio-', '');
          if (menuIndex(mid) === -1) return;
          carte.classList.remove('jv2-folios-ferme', 'jv2-livre-carte--epingle');
          ouvrirVolume(vol.id, { menu: mid });
        });
        ligne.addEventListener('keydown', function (ev) {
          if (ev.key === 'Enter' || ev.key === ' ' || ev.keyCode === 13 || ev.keyCode === 32) {
            ev.preventDefault();
            ev.stopPropagation();
            ligne.click();
          }
        });
      })(lignes[k]);
    }
    btn.addEventListener('click', function () {
      var sansSurvol = false;
      try { sansSurvol = !!(W.matchMedia && W.matchMedia('(hover: none)').matches); } catch (e) { sansSurvol = false; }
      if (sansSurvol && !carte.classList.contains('jv2-livre-carte--epingle')) {
        carte.classList.add('jv2-livre-carte--epingle');
        carte.classList.remove('jv2-folios-ferme');
        return;
      }
      carte.classList.remove('jv2-livre-carte--epingle', 'jv2-folios-ferme');
      ouvrirVolume(vol.id);
    });
    carte.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' || ev.key === 'Esc' || ev.keyCode === 27) {
        ev.preventDefault();
        ev.stopPropagation();
        carte.classList.add('jv2-folios-ferme');
        carte.classList.remove('jv2-livre-carte--epingle');
        try { btn.focus({ preventScroll: true }); } catch (err) { btn.focus(); }
      }
    });
    carte.addEventListener('focusout', function (ev) {
      var to = ev.relatedTarget;
      if (!to || !carte.contains(to)) carte.classList.remove('jv2-folios-ferme', 'jv2-livre-carte--epingle');
    });
    carte.addEventListener('pointerenter', function () { carte.classList.remove('jv2-folios-ferme'); });
    return carte;
  }
  /* ── §34 · Bandeau fixe HUD : une info = un seul endroit ──── */
  function hudSuivies() {
    var n = 0;
    (S.quests || []).forEach(function (q) { if (q.suivi) n += 1; });
    return Math.min(3, n);
  }
  function hudInfos() {
    var p = S.p;
    var hh = (hote && hote.hud) ? hote.hud : null;
    function num(v, def) { return (typeof v === 'number' && isFinite(v)) ? v : def; }
    var pet = (hh && Object.prototype.hasOwnProperty.call(hh, 'pet')) ? hh.pet : compagnonActif();
    return {
      nom: (hh && hh.nom != null && hh.nom !== '') ? String(hh.nom) : (p.nom || p.id || '—'),
      classe: (hh && hh.classeNom) ? hh.classeNom : (nomClasse() || '—'),
      niveau: num(hh && hh.niveau, p.niveau),
      xp: num(hh && hh.xp, p.xp), xpMax: num(hh && hh.xpMax, p.xpMax),
      xpClasse: num(hh && hh.xpClasse, Number(p.xpClasse) || 0), xpClasseMax: num(hh && hh.xpClasseMax, Number(p.xpClasseMax) || 3000),
      pieces: num(hh && hh.pieces, p.pieces), wornium: num(hh && hh.wornium, p.wornium),
      points: num(hh && hh.pointsCompetence, Math.max(0, Number(p.pointsCompetences) || 0)),
      pointsClasse: num(hh && hh.pointsClasse, Math.max(0, Number(p.pointsClasse) || 0)),
      suivies: num(hh && hh.quetesSuivies, hudSuivies()),
      suiviesMax: num(hh && hh.quetesMax, 3),
      pet: pet
    };
  }
  function hudPourcent(val, max) {
    var v = Number(val) || 0;
    var m = Number(max) || 0;
    if (m <= 0) return 0;
    return Math.max(0, Math.min(100, Math.round((v / m) * 100)));
  }
  function hudBarre(val, max, variante, label) {
    var pct = hudPourcent(val, max);
    var fill = el('span', { class: 'jv-hud-barre-fill jv-hud-barre-fill--' + variante });
    fill.style.setProperty('--p', pct + '%');
    return el('div', { class: 'jv-hud-barre', role: 'img', 'aria-label': label + ' : ' + fmt(val) + ' sur ' + fmt(max) + ' (' + pct + ' %)' }, fill);
  }
  function hudDemoBadge() {
    return el('span', { class: 'jv-hud-demo', text: 'démo', title: 'Valeurs de démonstration' });
  }
  function hudPastille(valeur, libelle, titre) {
    return el('span', { class: 'jv-hud-past' + (valeur > 0 ? ' jv-hud-past--on' : ' jv-hud-past--off'), title: titre || libelle },
      el('span', { class: 'jv-hud-past-lab', text: libelle }),
      el('span', { class: 'jv-hud-past-val', text: String(valeur) }));
  }
  function hudPetNode(h) {
    if (!h.pet) return el('span', { class: 'jv-hud-pet-vide', text: 'aucun' });
    return el('span', { class: 'jv-hud-pet-actif' },
      pictoSvg('compagnons', 'jv-hud-pet-img'),
      el('strong', { class: 'jv-hud-pet-nom', text: h.pet.nom }),
      el('span', { class: 'jv-hud-pet-sep', 'aria-hidden': 'true', text: '·' }),
      el('span', { class: 'jv-hud-pet-niv', text: 'Niv. ' + h.pet.niveau }));
  }
  function hudJaugeLigne(label, val, max, variante, demo) {
    return el('div', { class: 'jv-hud-jauge jv-hud-' + variante },
      el('div', { class: 'jv-hud-jauge-tete' },
        el('span', { class: 'jv-hud-jauge-lab', text: label }),
        el('strong', { class: 'jv-hud-jauge-val', text: fmt(val) + ' / ' + fmt(max) }),
        demo ? hudDemoBadge() : null),
      hudBarre(val, max, variante, label));
  }
  function hudPointsLigne(h) {
    return el('div', { class: 'jv-hud-points' },
      hudPastille(h.points, 'Points de compétence', 'Points de compétence disponibles'),
      hudPastille(h.pointsClasse, 'Points de classe', 'Points de classe disponibles (démo)'));
  }
  function hudFortuneLignes(h) {
    return [
      el('p', { class: 'jv-hud-fortune jv-hud-argent' },
        el('strong', { class: 'jv-hud-fortune-val', text: fmt(h.pieces) }),
        ' pièces'),
      el('p', { class: 'jv-hud-fortune jv-hud-wornium' },
        el('strong', { class: 'jv-hud-fortune-val', text: fmt(h.wornium) }),
        ' Wornium')
    ];
  }
  function hudAventureLignes(h) {
    return [
      el('p', { class: 'jv-hud-suivies' },
        el('span', { class: 'jv-hud-lab', text: 'Quêtes suivies' }),
        el('strong', { class: 'jv-hud-val', text: h.suivies + ' / ' + h.suiviesMax })),
      el('p', { class: 'jv-hud-pet-ligne' },
        el('span', { class: 'jv-hud-lab', text: 'Compagnon' }),
        hudPetNode(h))
    ];
  }
  function hudTouches(cls) {
    return el('p', { class: 'jv-hud-touches' + (cls ? ' ' + cls : '') },
      el('kbd', { text: 'E' }), ' Inventaire',
      el('span', { class: 'jv-hud-touches-sep', 'aria-hidden': 'true', text: '·' }),
      el('kbd', { text: 'M' }), ' Carte');
  }
  function hudCarte(cls, titre, kids) {
    return el('section', { class: 'jv-hud-carte ' + cls },
      el('p', { class: 'jv-hud-card-titre', text: titre }),
      kids);
  }
  function construireHudBureau() {
    var h = hudInfos();
    var cartes = [
      hudCarte('jv-hud-c-ident', 'Identité', [
        el('p', { class: 'jv-hud-nom', text: h.nom }),
        el('p', { class: 'jv-hud-classe', text: h.classe }),
        el('p', { class: 'jv-hud-niv', text: 'Niveau ' + h.niveau })
      ]),
      hudCarte('jv-hud-c-prog', 'Progression', [
        hudJaugeLigne('XP', h.xp, h.xpMax, 'xp', false),
        hudJaugeLigne('XP de classe', h.xpClasse, h.xpClasseMax, 'xpclasse', true),
        hudPointsLigne(h)
      ]),
      hudCarte('jv-hud-c-fortune', 'Fortune', hudFortuneLignes(h)),
      hudCarte('jv-hud-c-aventure', 'Aventure', hudAventureLignes(h)),
      hudCarte('jv-hud-c-touches', 'Touches', [hudTouches('jv-hud-touches--bureau')])
    ];
    return el('div', { class: 'jv2-hud jv2-hud--bureau', role: 'group', 'aria-label': 'Bandeau d’état : identité, progression, fortune, aventure et touches' },
      cartes,
      el('div', { class: 'jv-hud-bureau-compact' },
        el('span', { class: 'jv-hud-c-gauche' },
          el('strong', { class: 'jv-hud-nom', text: h.nom }),
          el('span', { class: 'jv-hud-c-niv', text: 'Niveau ' + h.niveau })),
        el('span', { class: 'jv-hud-c-droite' },
          el('span', { class: 'jv-hud-item jv-hud-argent' }, el('strong', { class: 'jv-hud-val', text: fmt(h.pieces) }), ' pièces'),
          el('span', { class: 'jv-hud-item jv-hud-wornium' }, el('strong', { class: 'jv-hud-val', text: fmt(h.wornium) }), ' Wornium'))));
  }
  function construireHudLivre() {
    if (!refs || !refs.hudLivre) return;
    var h = hudInfos();
    refs.hudLivre.textContent = '';
    appendKid(refs.hudLivre, [
      hudCarte('jv-hud-c-ident', 'Identité', [
        el('p', { class: 'jv-hud-nom', text: h.nom }),
        el('p', { class: 'jv-hud-classe', text: h.classe }),
        el('p', { class: 'jv-hud-niv', text: 'Niveau ' + h.niveau })
      ]),
      hudCarte('jv-hud-c-prog', 'Progression', [
        hudJaugeLigne('XP', h.xp, h.xpMax, 'xp', false),
        hudJaugeLigne('XP de classe', h.xpClasse, h.xpClasseMax, 'xpclasse', true)
      ]),
      hudCarte('jv-hud-c-points', 'Points', [hudPointsLigne(h)]),
      hudCarte('jv-hud-c-fortune', 'Fortune', hudFortuneLignes(h)),
      hudCarte('jv-hud-c-aventure', 'Aventure', hudAventureLignes(h)),
      hudTouches('jv-hud-touches--livre')
    ]);
  }
  function construireHudCompact() {
    var h = hudInfos();
    refs.hudCompact.textContent = '';
    appendKid(refs.hudCompact, [
      el('span', { class: 'jv-hud-c-gauche' },
        el('strong', { class: 'jv-hud-nom', text: h.nom }),
        el('span', { class: 'jv-hud-c-niv', text: 'Niveau ' + h.niveau })),
      el('span', { class: 'jv-hud-c-droite' },
        el('span', { class: 'jv-hud-item jv-hud-argent' }, el('strong', { class: 'jv-hud-val', text: fmt(h.pieces) }), ' pièces'),
        el('span', { class: 'jv-hud-item jv-hud-wornium' }, el('strong', { class: 'jv-hud-val', text: fmt(h.wornium) }), ' Wornium'))
    ]);
  }
  function majHud() {
    if (!refs || !refs.root || !S) return;
    var mode = 'off';
    if (S.bureau) mode = 'bureau';
    else if (S.menu === 'inventaire') mode = 'inventaire';
    else if (jv2Compact() || (W.innerWidth || 0) < 1260) mode = 'compact';
    else mode = 'livre';
    HTML.dataset.hud = mode;
    if (mode === 'livre') construireHudLivre();
    else if (mode === 'compact') construireHudCompact();
  }
  function remplirBureau(conteneur, opts) {
    conteneur.textContent = '';
    conteneur.appendChild(el('header', { class: 'jv2-bureau-tete' },
      el('p', { class: 'jv2-bureau-rub', text: 'Bibliothèque du Veilleur' }),
      el('h2', { class: 'jv2-bureau-titre', text: 'Le bureau du Veilleur' })));
    conteneur.appendChild(construireHudBureau());
    var table = el('div', { class: 'jv2-bureau-table' });
    VOLUMES.forEach(function (v) { table.appendChild(construireCarteBureau(v, opts)); });
    conteneur.appendChild(table);
  }
  function appliquerSurvolBureau(conteneur) {
    if (!conteneur || !S.survol) return;
    var carte = conteneur.querySelector('.jv2-livre-carte[data-vol="' + S.survol.vol + '"]');
    if (!carte) return;
    carte.classList.add('jv2-livre-carte--survol');
    if (S.survol.folio) {
      var b = carte.querySelector('[data-fkey="bureau-folio-' + S.survol.folio + '"]');
      if (b) b.classList.add('jv2-livre-folio--actif');
    }
  }
  function renderBureau() {
    if (!refs || !refs.bureau) return;
    remplirBureau(refs.bureau, {});
    appliquerSurvolBureau(refs.bureau);
  }
  function montrerBureau(opts) {
    opts = opts || {};
    S.bureau = true;
    if (refs.bureau) {
      refs.bureau.hidden = false;
      refs.scene.hidden = true;
      renderBureau();
    }
    HTML.dataset.bureau = '1';
    HTML.removeAttribute('data-inventaire');
    HTML.dataset.menu = S.menu;
    HTML.dataset.state = S.state;
    HTML.dataset.simReady = '1';
    if (ANIM.cv) animSync();
    var focusVol = (opts.vol && volumeById(opts.vol)) ? opts.vol : (S.lastVolume || 'veilleur');
    var card = refs.bureau ? refs.bureau.querySelector('[data-fkey="bureau-' + focusVol + '"]') : null;
    if (opts.focusCard && !S.capture && card && card.focus) { try { card.focus({ preventScroll: true }); } catch (e) { card.focus(); } }
    if (refs.hintInv) majHintInv();
    majHud();
    if (S.bureau) announce('Bureau — quatre livres.');
  }
  function retourBureau() {
    if (S.bureau) return;
    if (forgeOverlay.open) fermerForgeOverlay(false, true);
    if (parchemin.ouvert) fermerParchemin(false, true);
    if (carte.ouvert) fermerCarte(false, true);
    var vol = volumeDeMenu(S.menu);
    if (vol) {
      S.lastVolume = vol.id;
      S.lastFolio[vol.id] = S.menu;
    }
    retirerPassage();
    retirerFeuille();
    envoyer('journal.nav', { vue: 'bureau' });
    S.bureau = true;
    HTML.dataset.bureau = '1';
    HTML.removeAttribute('data-inventaire');
    HTML.dataset.simReady = '1';
    HTML.dataset.state = S.state;
    HTML.dataset.menu = S.menu;
    if (refs.scene) refs.scene.hidden = true;
    if (refs.bureau) { refs.bureau.hidden = false; renderBureau(); }
    if (ANIM.cv) animSync();
    var card = refs.bureau ? refs.bureau.querySelector('[data-fkey="bureau-' + vol.id + '"]') : null;
    if (!S.capture && card && card.focus) { try { card.focus({ preventScroll: true }); } catch (e) { card.focus(); } }
    if (refs.hintInv) majHintInv();
    majHud();
    announce('Retour au bureau.');
  }
  function construireFeuilleLivre(vol, menuId, cloneNode) {
    var compact = jv2Compact();
    var f = el('div', { class: 'jv2-feuille jv2-feuille--suiv jv2-feuille--ouverture ' + vol.classe, 'aria-hidden': 'true' });
    var avant = el('div', { class: 'jv2-feuille-face jv2-feuille-face--avant jv2-feuille-face--couv' });
    avant.appendChild(construireCouverture(vol));
    var arriere = el('div', { class: 'jv2-feuille-face jv2-feuille-face--arriere jv2-feuille-face--' + (compact ? 'papier' : 'nuit') });
    if (compact) arriere.appendChild(contenuClone(cloneNode));
    else arriere.appendChild(contenuVerso(menuById(menuId), true));
    f.appendChild(avant);
    f.appendChild(arriere);
    f.appendChild(el('div', { class: 'jv2-feuille-lumiere', 'aria-hidden': 'true' }));
    return f;
  }
  function construireFeuilleOuverture(vol) {
    return construireFeuilleLivre(vol, S.menu, refs.folio ? refs.folio.cloneNode(true) : null);
  }
  function lancerOuverture(vol) {
    if (!refs.livre || mouvementReduit() || S.capture) return;
    retirerFeuille();
    var f = construireFeuilleOuverture(vol);
    refs.livre.appendChild(f);
    tour.feuille = f;
    var duree = reglageTourne();
    var frames = [
      { transform: 'rotateY(0deg) rotateX(0deg) scaleX(1)', offset: 0 },
      { transform: 'rotateY(-75.6deg) rotateX(1.4deg) scaleX(.992)', offset: 0.42 },
      { transform: 'rotateY(-147.6deg) rotateX(1.9deg) scaleX(.985)', offset: 0.82 },
      { transform: 'rotateY(-173.7deg) rotateX(.5deg) scaleX(1.008)', offset: 0.94 },
      { transform: 'rotateY(-180deg) rotateX(0deg) scaleX(1)', offset: 1 }
    ];
    var anims = [];
    try { anims.push(f.animate(frames, { duration: duree, easing: 'cubic-bezier(.32,.06,.22,1)', fill: 'both' })); }
    catch (e) { f.style.transform = 'rotateY(-180deg)'; }
    var lum = f.querySelector('.jv2-feuille-lumiere');
    if (lum) { try { anims.push(lum.animate([{ opacity: 0 }, { opacity: .46, offset: .34 }, { opacity: .64, offset: .62 }, { opacity: .2, offset: .86 }, { opacity: 0 }], { duration: duree, easing: 'ease-in-out', fill: 'both' })); } catch (e2) { /* ignore */ } }
    var ombre = el('div', { class: 'jv2-feuille-ombre-page ' + (jv2Compact() ? '' : 'jv2-feuille-ombre-page--droite'), 'aria-hidden': 'true' });
    refs.livre.appendChild(ombre);
    tour.ombre = ombre;
    try { anims.push(ombre.animate([{ opacity: 0 }, { opacity: .5, offset: .48 }, { opacity: .28, offset: .82 }, { opacity: 0 }], { duration: duree, easing: 'cubic-bezier(.3,.1,.3,1)', fill: 'both' })); } catch (e3) { /* ignore */ }
    tour.anims = anims;
    var fini = function () { if (tour.feuille === f) retirerFeuille(); };
    if (anims[0] && anims[0].onfinish !== undefined) anims[0].onfinish = fini;
    tour.fin = W.setTimeout(fini, duree + 180);
  }
  function figerOuverture(volId) {
    var vol = volumeById(volId);
    if (!vol || !refs.livre) return;
    retirerPassage();
    retirerFeuille();
    var f = construireFeuilleOuverture(vol);
    f.classList.add('jv2-feuille--figee');
    refs.livre.appendChild(f);
    tour.feuille = f;
    HTML.dataset.ouverture = vol.id;
  }
  var passageAnim = { root: null, lecture: null, ouverture: null, animPaused: false, anims: [], timers: [] };
  function retirerPassage() {
    passageAnim.timers.forEach(function (tm) { try { W.clearTimeout(tm); } catch (e) { /* ignore */ } });
    passageAnim.timers = [];
    passageAnim.anims.forEach(function (a) { try { a.cancel(); } catch (e2) { /* ignore */ } });
    passageAnim.anims = [];
    [passageAnim.root, passageAnim.lecture, passageAnim.ouverture].forEach(function (node) {
      if (node && node.parentNode) node.parentNode.removeChild(node);
    });
    passageAnim.root = null;
    passageAnim.lecture = null;
    passageAnim.ouverture = null;
    HTML.removeAttribute('data-bpassage');
    if (passageAnim.animPaused) {
      passageAnim.animPaused = false;
      if (!S.bureau && !mouvementReduit() && !S.capture && refs && refs.livre) {
        try { animConfigurer(S.menu); } catch (eAnim) { /* ignore */ }
      }
    }
  }
  function preparerBureauPassage(section) {
    var btns = section.querySelectorAll('button');
    for (var i = 0; i < btns.length; i++) {
      btns[i].setAttribute('tabindex', '-1');
      btns[i].removeAttribute('data-fkey');
    }
  }
  function calqueBureauPassage(deVol, opts) {
    opts = opts || {};
    var root = el('div', { class: 'jv2-bp' + (opts.fige ? ' jv2-bp--figee' : ''), 'aria-hidden': 'true' });
    var layerB = el('div', { class: 'jv2-bp-bureau' });
    var bureauSnap = el('section', { class: 'jv2-bureau', 'aria-hidden': 'true' });
    remplirBureau(bureauSnap, { dernierVolume: deVol.id });
    preparerBureauPassage(bureauSnap);
    layerB.appendChild(bureauSnap);
    root.appendChild(layerB);
    return { root: root, layerB: layerB, bureauSnap: bureauSnap };
  }
  function lancerPassage(deVol, versVol, deMenu, versMenu, oldClone) {
    if (!refs.livre || mouvementReduit() || S.capture) return;
    retirerPassage();
    retirerFeuille();
    var X = reglageTourne();
    var total = Math.round(X * BUREAU_PASSAGE_FACTEUR);
    var dClose = Math.round(X * 0.5);
    var dTravel = Math.round(X * 0.45);
    var dHigh = Math.round(X * 0.3);
    var dOpen = Math.max(1, total - dClose - dTravel - dHigh);
    var maintenant = function () { return (W.performance && W.performance.now) ? W.performance.now() : Date.now(); };
    HTML.dataset.bpassage = 'fermeture';
    // 1) Le livre courant se ferme sur la page réelle
    var lect = el('div', { class: 'jv2-bp-lecture', 'aria-hidden': 'true' });
    var spread = el('div', { class: 'jv2-bp-spread' });
    spread.appendChild(el('div', { class: 'jv2-bp-page jv2-bp-page--nuit' }, contenuVerso(menuById(deMenu), true)));
    spread.appendChild(el('div', { class: 'jv2-bp-page jv2-bp-page--papier' }, contenuClone(oldClone)));
    lect.appendChild(spread);
    var fermeture = construireFeuilleLivre(deVol, deMenu, oldClone);
    fermeture.classList.add('jv2-bp-feuille--fermeture');
    lect.appendChild(fermeture);
    refs.livre.appendChild(lect);
    passageAnim.lecture = lect;
    passageAnim.animPaused = true;
    try {
      if (typeof ANIM !== 'undefined' && ANIM && ANIM.running) {
        ANIM.running = false;
        if (ANIM.raf) { try { W.cancelAnimationFrame(ANIM.raf); } catch (eAnim0) { /* ignore */ } }
        ANIM.raf = 0;
      }
    } catch (eAnim1) { /* ignore */ }
    var anims = passageAnim.anims;
    var tm = [];
    passageAnim.timers = tm;
    try {
      anims.push(fermeture.animate([
        { transform: 'rotateY(-180deg) rotateX(0deg)', offset: 0 },
        { transform: 'rotateY(-176deg) rotateX(1.2deg)', offset: 0.12 },
        { transform: 'rotateY(-88deg) rotateX(1.6deg)', offset: 0.55 },
        { transform: 'rotateY(0deg) rotateX(0deg)', offset: 1 }
      ], { duration: dClose, easing: 'cubic-bezier(.36,.05,.3,1)', fill: 'both' }));
    } catch (e1) { /* ignore */ }
    var lumF = fermeture.querySelector('.jv2-feuille-lumiere');
    if (lumF) { try { anims.push(lumF.animate([{ opacity: .35 }, { opacity: .62, offset: .45 }, { opacity: 0 }], { duration: dClose, fill: 'both' })); } catch (e2) { /* ignore */ } }
    tm.push(W.setTimeout(function () {
      if (passageAnim.lecture !== lect) return;
      HTML.dataset.bpassage = 'pose';
      // 2) Le livre rejoint sa case exacte du bureau (calque bureau mesuré, FLIP)
      var calque = calqueBureauPassage(deVol, {});
      var root = calque.root, layerB = calque.layerB, bureauSnap = calque.bureauSnap;
      refs.root.appendChild(root);
      passageAnim.root = root;
      layerB.classList.add('jv2-bp-bureau--shown');
      var sortantCard = bureauSnap.querySelector('[data-vol="' + deVol.id + '"]');
      var cibleCard = bureauSnap.querySelector('[data-vol="' + versVol.id + '"]');
      if (!sortantCard || !cibleCard) { retirerPassage(); return; }
      var rootRect = root.getBoundingClientRect();
      var targetRect = sortantCard.getBoundingClientRect();
      var bookRect = refs.livre.getBoundingClientRect();
      var startRect = jv2Compact()
        ? { left: bookRect.left, top: bookRect.top, width: bookRect.width, height: bookRect.height }
        : { left: bookRect.left + bookRect.width / 2, top: bookRect.top, width: bookRect.width / 2, height: bookRect.height };
      var volant = null;
      if (deVol.id !== 'une') {
        volant = el('div', { class: 'jv2-bp-volant ' + deVol.classe, 'aria-hidden': 'true' }, construireCouverture(deVol));
        volant.style.left = (startRect.left - rootRect.left) + 'px';
        volant.style.top = (startRect.top - rootRect.top) + 'px';
        volant.style.width = startRect.width + 'px';
        volant.style.height = startRect.height + 'px';
        root.appendChild(volant);
        sortantCard.classList.add('jv2-bp-parti');
      }
      if (lect.parentNode) lect.parentNode.removeChild(lect);
      passageAnim.lecture = null;
      var tVol = maintenant();
      if (volant) {
        var dx = targetRect.left - startRect.left, dy = targetRect.top - startRect.top;
        var rx = targetRect.width / Math.max(1, startRect.width), ry = targetRect.height / Math.max(1, startRect.height);
        try {
          anims.push(volant.animate([
            { transform: 'translate(0px, 0px) scale(1, 1)', opacity: 1, offset: 0 },
            { transform: 'translate(' + (dx * 0.55).toFixed(2) + 'px, ' + (dy * 0.55 - 18).toFixed(2) + 'px) scale(' + ((1 + rx) / 2).toFixed(4) + ', ' + ((1 + ry) / 2).toFixed(4) + ')', opacity: 1, offset: 0.6 },
            { transform: 'translate(' + dx.toFixed(2) + 'px, ' + dy.toFixed(2) + 'px) scale(' + rx.toFixed(4) + ', ' + ry.toFixed(4) + ')', opacity: 1, offset: 1 }
          ], { duration: dTravel, easing: 'cubic-bezier(.3,.05,.25,1)', fill: 'both' }));
        } catch (e4) { /* ignore */ }
      } else {
        try {
          anims.push(sortantCard.animate([{ opacity: 0 }, { opacity: 1 }], { duration: Math.max(60, Math.round(dTravel * 0.6)), easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'both' }));
        } catch (e5) { /* ignore */ }
      }
      tm.push(W.setTimeout(function () {
        if (passageAnim.root !== root) return;
        if (volant && volant.parentNode) volant.parentNode.removeChild(volant);
        sortantCard.classList.remove('jv2-bp-parti');
        HTML.dataset.bpassage = 'highlight';
        cibleCard.classList.add('jv2-bp-cible');
        var lift = versVol.id === 'une' ? 'translateY(-8px) scale(1.02)' : 'translateY(-12px) scale(1.035)';
        try {
          anims.push(cibleCard.animate([
            { transform: 'translateY(0) scale(1)' },
            { transform: lift }
          ], { duration: Math.max(60, Math.round(dHigh * 0.85)), easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'both' }));
        } catch (e6) { /* ignore */ }
        var tCible = maintenant();
        tm.push(W.setTimeout(function () {
          if (passageAnim.root !== root) return;
          HTML.dataset.bpassage = 'ouverture';
          // 4) Ouverture 3D du livre cible vers la vue de lecture (vrai contenu réel dessous)
          var feuilleOuv = construireFeuilleLivre(versVol, versMenu, refs.folio ? refs.folio.cloneNode(true) : null);
          feuilleOuv.classList.add('jv2-bp-feuille--ouverture');
          refs.livre.appendChild(feuilleOuv);
          passageAnim.ouverture = feuilleOuv;
          var dZoom = Math.max(60, Math.min(170, Math.round(dOpen * 0.45)));
          try {
            anims.push(layerB.animate([
              { opacity: 1, transform: 'scale(1)' },
              { opacity: 0, transform: 'scale(1.08)' }
            ], { duration: dZoom, easing: 'cubic-bezier(.3,.05,.3,1)', fill: 'both' }));
          } catch (e7) { /* ignore */ }
          var tOuv = maintenant();
          try {
            anims.push(feuilleOuv.animate([
              { transform: 'rotateY(0deg) rotateX(0deg)', offset: 0 },
              { transform: 'rotateY(-78deg) rotateX(-1.4deg)', offset: .42 },
              { transform: 'rotateY(-150deg) rotateX(-1.7deg)', offset: .82 },
              { transform: 'rotateY(-174deg) rotateX(-.4deg)', offset: .94 },
              { transform: 'rotateY(-180deg) rotateX(0deg)', offset: 1 }
            ], { duration: dOpen, easing: 'cubic-bezier(.32,.06,.22,1)', fill: 'both' }));
          } catch (e8) { /* ignore */ }
          var lumO = feuilleOuv.querySelector('.jv2-feuille-lumiere');
          if (lumO) { try { anims.push(lumO.animate([{ opacity: 0 }, { opacity: .55, offset: .45 }, { opacity: 0 }], { duration: dOpen, fill: 'both' })); } catch (e9) { /* ignore */ } }
          tm.push(W.setTimeout(function () { retirerPassage(); }, Math.max(1, dOpen - (maintenant() - tOuv) + 5)));
        }, Math.max(1, dHigh - (maintenant() - tCible))));
      }, Math.max(1, dTravel - (maintenant() - tVol))));
    }, dClose));
  }
  function figerPassage(pp) {
    if (!pp || !refs.root) return;
    HTML.dataset.passage = pp.de + '>' + pp.vers + ':' + pp.etape;
    if (pp.etape === 'fermeture') {
      var f = construireFeuilleLivre(pp.deVol, pp.deMenu, refs.folio ? refs.folio.cloneNode(true) : null);
      f.classList.add('jv2-feuille--figee', 'jv2-bp-feuille--figee');
      refs.livre.appendChild(f);
      passageAnim.lecture = f;
    } else if (pp.etape === 'ouverture') {
      figerOuverture(pp.versVol.id);
      HTML.dataset.passage = pp.de + '>' + pp.vers + ':' + pp.etape;
    } else {
      S.lastFolio[pp.deVol.id] = pp.deMenu;
      var calque = calqueBureauPassage(pp.deVol, { fige: true });
      if (pp.etape === 'highlight') {
        var cible = calque.bureauSnap.querySelector('[data-vol="' + pp.versVol.id + '"]');
        if (cible) cible.classList.add('jv2-bp-cible');
      }
      refs.root.appendChild(calque.root);
      passageAnim.root = calque.root;
    }
  }
  function ouvrirVolume(volId, opts) {
    opts = opts || {};
    var vol = volumeById(volId);
    if (!vol) return;
    var target = (opts.menu && menuIndex(opts.menu) !== -1) ? opts.menu : (S.lastFolio[volId] && menuIndex(S.lastFolio[volId]) !== -1 ? S.lastFolio[volId] : vol.menus[0]);
    var animer = !mouvementReduit() && !S.capture && !opts.instant;
    retirerPassage();
    S.bureau = false;
    HTML.dataset.bureau = '0';
    if (refs.bureau) refs.bureau.hidden = true;
    if (refs.scene) refs.scene.hidden = false;
    S.menu = target;
    S.state = etatDefaut(target);
    S.stateMenu = target;
    envoyer('journal.nav', { vue: target });
    renderCurrent({ focus: false, instant: true });
    if (animer) lancerOuverture(vol);
    if (refs.folio && refs.folio.focus) { try { refs.folio.focus({ preventScroll: true }); } catch (e) { refs.folio.focus(); } }
  }

  /* ── Coquille v2 : livre sur la nuit, Signet, tourne-page 3D ─────────── */
  var refs = {};
  function estCompact() {
    return !!(W.matchMedia && W.matchMedia('(max-width: 1120px), (max-height: 640px)').matches);
  }
  function jv2Compact() {
    return !!(W.matchMedia && W.matchMedia('(max-width: 1100px), (max-height: 620px)').matches);
  }

  function gravMenu(id) {
    var paths = EMBLEM[id] || EMBLEM['e5-quetes'];
    var s = svgEl('svg', { viewBox: '0 0 32 32', class: 'jv2-rune', 'aria-hidden': 'true', focusable: 'false', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
    paths.forEach(function (d) { s.appendChild(svgEl('path', { d: d, pathLength: '1' })); });
    return s;
  }
  /* ── §26 lot C : illustrations des menus — gravures SVG uniquement (aucune image) ── */
  function illMenu(id, cls, fallback) {
    var box = el('span', { class: 'jv2-ill' + (cls ? ' ' + cls : ''), 'aria-hidden': 'true' });
    if (fallback) box.appendChild(fallback);
    return box;
  }
  function illCouverture(vol) {
    var box = el('span', { class: 'jv2-couv-ill' });
    box.appendChild(GRAV_COUV[vol.grav]());
    return box;
  }

  /* ── Glyphes d’objets (gravure paramétrique par type + identifiant) ── */
  var GLYPHES = {
    arme: ['M7 25 L22 10', 'M19 6 L26 13', 'M6 22 L10 26', 'M9 16 L16 23'],
    armure: ['M16 4 L26 8 V15 C26 22 21 26 16 28 C11 26 6 22 6 15 V8 Z', 'M16 9 V22', 'M11 14 H21'],
    relique: ['M16 4 C8 4 4 10 4 16 C4 22 8 28 16 28 C24 28 28 22 28 16 C28 10 24 4 16 4 Z', 'M16 10 A6 6 0 1 1 15.9 10', 'M16 16 V22', 'M12 22 H20'],
    outil: ['M13 4 H19', 'M14 4 V10 L8 22 C7 25 9 27 12 27 H20 C23 27 25 25 24 22 L18 10 V4', 'M11 18 H21', 'M16 12 V13'],
    butin: ['M5 14 H27 V27 H5 Z', 'M5 14 L9 7 H23 L27 14', 'M16 14 V27', 'M11 14 L13 10', 'M21 14 L19 10'],
    pierre: ['M16 4 L28 16 L16 28 L4 16 Z', 'M16 10 L22 16 L16 22 L10 16 Z', 'M16 4 V10', 'M16 22 V28']
  };
  function gravItem(it, big) {
    var s = svgEl('svg', { viewBox: '0 0 32 32', class: 'jv2-glyphe' + (big ? ' jv2-glyphe--grand' : ''), 'aria-hidden': 'true', focusable: 'false', fill: 'none', stroke: 'currentColor', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'stroke-width': big ? '0.8' : '1.5' });
    var paths = GLYPHES[it.type] || GLYPHES.butin;
    paths.forEach(function (d) { s.appendChild(svgEl('path', { d: d, pathLength: '1' })); });
    var rng = graineRng(it.id);
    var n = 1 + Math.floor(rng() * 2);
    for (var i = 0; i < n; i++) {
      var x = 6 + Math.floor(rng() * 16), y = 6 + Math.floor(rng() * 16);
      s.appendChild(svgEl('path', { d: 'M' + x + ' ' + y + ' l4 -4', pathLength: '1' }));
    }
    return s;
  }

  /* ── Versos : plaques de nuit gravées ─────────────────────── */
  var VERSO_GRAV = {
    'e2-personnage': gravMedaillon, 'e3-competences': gravArbreFond, 'e4-argent': gravLivre,
    'e5-quetes': gravCarnet, 'e7-reglages': gravPlume,
    'e8-coffres': gravCoffre
  };
  function versoLegacy(menu) {
    var g = VERSO_GRAV[menu.id] || gravSceau;
    var page = el('div', { class: 'jv2-plaque jv2-plaque--legacy' });
    page.appendChild(el('div', { class: 'jv2-plaque-tete', 'aria-hidden': 'true' },
      el('span', { class: 'jv2-plaque-rub', text: menu.rubrique }),
      el('span', { class: 'jv2-plaque-folio', text: menu.roman + ' / ' + MENUS.length })));
    page.appendChild(el('span', { class: 'jv2-plaque-roman', 'aria-hidden': 'true', text: menu.roman }));
    page.appendChild(el('div', { class: 'jv2-plaque-grav', 'aria-hidden': 'true' }, g()));
    page.appendChild(el('div', { class: 'jv2-plaque-pied', 'aria-hidden': 'true' },
      el('p', { class: 'jv2-plaque-titre', text: menu.titre }),
      el('p', { class: 'jv2-plaque-devise', text: menu.poetique })));
    return page;
  }
  function versoInventaire(menu, ghost) {
    var it = itemsPossedes()[0] || null;
    var p = el('div', { class: 'jv2-plaque jv2-plaque--inv' });
    p.appendChild(el('div', { class: 'jv2-plaque-tete' },
      el('span', { class: 'jv2-plaque-rub', text: 'Inventaire' }),
      el('span', { class: 'jv2-plaque-folio', text: 'Hors menu' })));
    if (it) {
      var qte = quantiteItem(it.id);
      p.appendChild(el('div', { class: 'jv2-plaque-grav jv2-plaque-grav--inv ' + rareClass(it.rarete) }, gravItem(it, true)));
      p.appendChild(el('div', { class: 'jv2-inv-chiffre' },
        el('span', { class: 'jv2-inv-x', text: '×' }),
        el('strong', { text: fmt(qte) })));
      p.appendChild(el('p', { class: 'jv2-inv-nom', text: it.nom }));
      p.appendChild(el('p', { class: 'jv2-inv-rare ' + rareClass(it.rarete), text: rareteNom(it.rarete) + ' — ' + (TYPES_ITEM[it.type] || it.type) }));
    }
    return p;
  }
  function versoDe(menu, ghost) {
    if (menu.id === 'inventaire') return versoInventaire(menu, ghost);
    return versoLegacy(menu);
  }

  /* ── Tourne-page 3D : feuille à deux faces réelles, lumière et ombre ── */
  var tour = { feuille: null, ombre: null, anims: [], fin: 0 };
  function preparerClone(node) {
    if (!node) return null;
    var c = node.cloneNode(true);
    var i;
    if (c.removeAttribute) { c.removeAttribute('id'); c.removeAttribute('aria-labelledby'); }
    var ids = c.querySelectorAll ? c.querySelectorAll('[id]') : [];
    for (i = 0; i < ids.length; i++) ids[i].removeAttribute('id');
    var focus = c.querySelectorAll ? c.querySelectorAll('button,a[href],input,select,textarea,[tabindex]') : [];
    for (i = 0; i < focus.length; i++) {
      focus[i].setAttribute('tabindex', '-1');
      focus[i].removeAttribute('data-fkey');
      if (focus[i].tagName === 'A') focus[i].removeAttribute('href');
    }
    var live = c.querySelectorAll ? c.querySelectorAll('[aria-live], [role="status"]') : [];
    for (i = 0; i < live.length; i++) { live[i].removeAttribute('aria-live'); live[i].removeAttribute('role'); }
    return c;
  }
  function contenuClone(node) {
    var wrap = el('div', { class: 'jv2-feuille-contenu' });
    var c = preparerClone(node);
    if (c) wrap.appendChild(c);
    return wrap;
  }
  function contenuVerso(menu, ghost) {
    var wrap = el('div', { class: 'jv2-feuille-contenu jv2-feuille-contenu--nuit' });
    var v = versoDe(menu, ghost);
    if (v && v.querySelectorAll) {
      var btns = v.querySelectorAll('button, [data-fkey]');
      for (var i = 0; i < btns.length; i++) { btns[i].setAttribute('tabindex', '-1'); btns[i].removeAttribute('data-fkey'); }
    }
    wrap.appendChild(v);
    return wrap;
  }
  function construireFeuille(dir, deMenu, versMenu, oldClone, newClone) {
    var compact = jv2Compact();
    var f = el('div', { class: 'jv2-feuille ' + (dir > 0 ? 'jv2-feuille--suiv' : 'jv2-feuille--prec') + ' jv2-feuille--3d', 'aria-hidden': 'true' });
    var avant = el('div', { class: 'jv2-feuille-face jv2-feuille-face--avant jv2-feuille-face--' + (compact || dir > 0 ? 'papier' : 'nuit') });
    var arriere = el('div', { class: 'jv2-feuille-face jv2-feuille-face--arriere jv2-feuille-face--' + (compact || dir <= 0 ? 'papier' : 'nuit') });
    if (oldClone || newClone) {
      if (compact) {
        avant.appendChild(contenuClone(oldClone));
        arriere.appendChild(contenuClone(newClone));
      } else if (dir > 0) {
        avant.appendChild(contenuClone(oldClone));
        arriere.appendChild(contenuVerso(versMenu, true));
      } else {
        avant.appendChild(contenuVerso(deMenu, true));
        arriere.appendChild(contenuClone(newClone));
      }
    } else {
      var ghost = function (m) {
        return el('div', { class: 'jv2-ghost' },
          el('span', { class: 'jv2-ghost-roman', text: m.roman }),
          el('span', { class: 'jv2-ghost-rub', text: m.rubrique }),
          el('span', { class: 'jv2-ghost-titre', text: m.titre }),
          el('span', { class: 'jv2-ghost-poet', text: m.poetique }));
      };
      if (dir > 0) { avant.appendChild(ghost(deMenu)); arriere.appendChild(versoDe(versMenu, true)); }
      else { avant.appendChild(versoDe(deMenu, true)); arriere.appendChild(ghost(versMenu)); }
    }
    f.appendChild(avant);
    f.appendChild(arriere);
    f.appendChild(el('div', { class: 'jv2-feuille-lumiere', 'aria-hidden': 'true' }));
    return f;
  }
  function retirerFeuille() {
    if (tour.fin) { W.clearTimeout(tour.fin); tour.fin = 0; }
    if (tour.anims && tour.anims.length) {
      tour.anims.forEach(function (a) { try { a.cancel(); } catch (e) { /* ignore */ } });
      tour.anims = [];
    }
    if (tour.feuille && tour.feuille.parentNode) tour.feuille.parentNode.removeChild(tour.feuille);
    if (tour.ombre && tour.ombre.parentNode) tour.ombre.parentNode.removeChild(tour.ombre);
    tour.feuille = null;
    tour.ombre = null;
  }
  function animerFeuille(f, angleCible, duree, easing, suite) {
    f.style.setProperty('transition', 'transform ' + duree + 'ms ' + easing);
    void f.offsetWidth;
    f.style.setProperty('transform', 'rotateY(' + angleCible + 'deg)' + (Math.abs(angleCible) >= 179 ? ' skewY(0.6deg)' : ''));
    var fini = 0;
    var terminer = function () {
      if (fini) return; fini = 1;
      if (suite) suite();
    };
    f.addEventListener('transitionend', function (ev) { if (ev.propertyName === 'transform') terminer(); });
    W.setTimeout(terminer, duree + 90);
  }
  function lancerTour(dir, deMenu, versMenu, saut, oldClone, newClone) {
    if (!refs.livre || mouvementReduit() || S.capture) return;
    retirerFeuille();
    var f = construireFeuille(dir, deMenu, versMenu, oldClone, newClone);
    refs.livre.appendChild(f);
    tour.feuille = f;
    var compact = jv2Compact();
    var angle = dir > 0 ? -180 : 180;
    var baseMs = reglageTourne();
    var duree = saut ? Math.max(TOURNE_MIN, Math.round(baseMs * 0.85)) : baseMs;
    var signeCintre = dir > 0 ? 1 : -1;
    var frames = [
      { transform: 'rotateY(0deg) rotateX(0deg) scaleX(1)', offset: 0 },
      { transform: 'rotateY(' + (angle * 0.42) + 'deg) rotateX(' + (signeCintre * 1.4) + 'deg) scaleX(.992)', offset: 0.42 },
      { transform: 'rotateY(' + (angle * 0.82) + 'deg) rotateX(' + (signeCintre * 1.9) + 'deg) scaleX(.985)', offset: 0.82 },
      { transform: 'rotateY(' + (angle * 0.965) + 'deg) rotateX(' + (signeCintre * 0.5) + 'deg) scaleX(1.008)', offset: 0.94 },
      { transform: 'rotateY(' + angle + 'deg) rotateX(0deg) scaleX(1)', offset: 1 }
    ];
    var anims = [];
    try { anims.push(f.animate(frames, { duration: duree, easing: 'cubic-bezier(.32,.06,.22,1)', fill: 'both' })); }
    catch (e) { f.style.transform = 'rotateY(' + angle + 'deg)'; }
    var lum = f.querySelector('.jv2-feuille-lumiere');
    if (lum) {
      try {
        anims.push(lum.animate([
          { opacity: 0, offset: 0 },
          { opacity: .46, offset: .34 },
          { opacity: .64, offset: .62 },
          { opacity: .2, offset: .86 },
          { opacity: 0, offset: 1 }
        ], { duration: duree, easing: 'ease-in-out', fill: 'both' }));
      } catch (e2) { /* ignore */ }
    }
    var ombre = el('div', { class: 'jv2-feuille-ombre-page ' + (compact ? '' : (dir > 0 ? 'jv2-feuille-ombre-page--droite' : 'jv2-feuille-ombre-page--gauche')), 'aria-hidden': 'true' });
    refs.livre.appendChild(ombre);
    tour.ombre = ombre;
    try {
      anims.push(ombre.animate([
        { opacity: 0, offset: 0 },
        { opacity: .5, offset: .48 },
        { opacity: .28, offset: .82 },
        { opacity: 0, offset: 1 }
      ], { duration: duree, easing: 'cubic-bezier(.3,.1,.3,1)', fill: 'both' }));
    } catch (e3) { /* ignore */ }
    tour.anims = anims;
    var fini = function () { if (tour.feuille === f) retirerFeuille(); };
    if (anims.length && anims[0].onfinish !== undefined) anims[0].onfinish = fini;
    tour.fin = W.setTimeout(fini, duree + 180);
  }
  function secouerLivre() {
    if (!refs.livre || mouvementReduit()) return;
    refs.livre.classList.remove('jv2-livre--secousse');
    void refs.livre.offsetWidth;
    refs.livre.classList.add('jv2-livre--secousse');
    W.setTimeout(function () { if (refs.livre) refs.livre.classList.remove('jv2-livre--secousse'); }, 260);
  }

  /* ── Glisser le coin : suit le doigt, > 35 % complète, sinon retour ressort ── */
  var glisse = { actif: false, dir: 0, x0: 0, y0: 0, feuille: null, cible: null, p: 0, bouge: false, souris: false };
  function largeurPage() {
    if (!refs.livre) return 600;
    return Math.max(240, refs.livre.clientWidth / (jv2Compact() ? 1 : 2));
  }
  function demarrerGlisse(ev, dir) {
    if (mouvementReduit() || jv2Compact()) return;
    var idx = menuIndex(S.menu);
    var cible = MENUS[idx + dir];
    if (!cible) return;
    glisse.actif = true; glisse.dir = dir; glisse.x0 = ev.clientX; glisse.y0 = ev.clientY;
    glisse.cible = cible; glisse.p = 0; glisse.bouge = false; glisse.souris = true;
    retirerFeuille();
    var f = construireFeuille(dir, MENUS[idx], cible);
    refs.livre.appendChild(f);
    glisse.feuille = f;
    tour.feuille = f;
    f.classList.add('jv2-feuille--glisse');
  }
  function bougerGlisse(ev) {
    if (!glisse.actif) return;
    var zg = facteurZoomEcran();
    var dx = (ev.clientX - glisse.x0) / zg;
    var dy = (ev.clientY - glisse.y0) / zg;
    if (!glisse.bouge && Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
    glisse.bouge = true;
    var prog = glisse.dir > 0 ? (-dx / largeurPage()) : (dx / largeurPage());
    glisse.p = clamp01(prog);
    if (glisse.feuille) glisse.feuille.style.setProperty('transform', 'rotateY(' + (glisse.dir > 0 ? -180 : 180) * glisse.p + 'deg)');
  }
  function finirGlisse() {
    if (!glisse.actif) return;
    var f = glisse.feuille, dir = glisse.dir, p = glisse.p, cible = glisse.cible, bouge = glisse.bouge;
    glisse.actif = false; glisse.feuille = null; glisse.souris = false; glisse.bouge = false;
    if (!f) { glisse.passage = true; return; }
    if (p >= 0.35) {
      glisse.passage = true;
      animerFeuille(f, dir > 0 ? -180 : 180, 240, 'cubic-bezier(.22,.9,.24,1)', function () {
        if (tour.feuille === f) { if (f.parentNode) f.parentNode.removeChild(f); tour.feuille = null; }
        if (cible && cible.id !== S.menu) goTo(cible.id, { instant: true });
      });
      tour.fin = W.setTimeout(function () {
        if (tour.feuille === f) { if (f.parentNode) f.parentNode.removeChild(f); tour.feuille = null; }
        if (cible && cible.id !== S.menu) goTo(cible.id, { instant: true });
      }, 330);
    } else {
      glisse.passage = bouge;
      animerFeuille(f, 0, 280, 'cubic-bezier(.34,1.56,.64,1)', function () {
        if (tour.feuille === f) { if (f.parentNode) f.parentNode.removeChild(f); tour.feuille = null; }
      });
      W.setTimeout(function () {
        if (tour.feuille === f) { if (f.parentNode) f.parentNode.removeChild(f); tour.feuille = null; }
      }, 370);
    }
  }
  function consommerClic() {
    if (glisse.passage) { glisse.passage = false; return true; }
    return false;
  }

  function buildShell(root) {
    root.textContent = '';
    refs = { root: root };
    refs.scene = el('div', { class: 'jv2-scene' });
    refs.livre = el('div', { class: 'jv2-livre' });
    refs.verso = el('div', { class: 'jv2-page jv2-verso' });
    refs.recto = el('div', { class: 'jv2-page jv2-recto' });
    refs.livre.appendChild(refs.verso);
    refs.livre.appendChild(refs.recto);
    refs.reliure = el('div', { class: 'jv2-reliure', 'aria-hidden': 'true' });
    refs.livre.appendChild(refs.reliure);
    // Signet : ruban qui dépasse du haut du livre
    refs.signetBtn = el('button', { class: 'jv2-signet', type: 'button', 'aria-expanded': 'false', 'aria-controls': 'jv2-signet-nav', 'aria-label': 'Ouvrir le sommaire — sept folios', data: { fkey: 'ours-btn' } },
      el('span', { class: 'jv2-signet-ruban', 'aria-hidden': 'true' }),
      el('span', { class: 'jv2-signet-texte', text: 'Sommaire' }));
    refs.signetBtn.addEventListener('click', function () { if (ours.overlay) closeOurs(true); else openOurs(); });
    refs.livre.appendChild(refs.signetBtn);
    // Le sommaire : sept onglets pliés sur la tranche, repliés au repos
    refs.onglets = el('nav', { class: 'jv2-signet-nav', id: 'jv2-signet-nav', 'aria-label': 'Ours — sommaire des sept folios', hidden: true });
    refs.ongletsBtns = {};
    MENUS.forEach(function (m, kOnglet) {
      var b = el('button', { class: 'jv2-onglet', type: 'button', data: { fkey: 'onglet-' + m.id }, 'aria-label': 'Folio ' + m.roman + ' — ' + m.titre + ' (' + m.poetique + ')' },
        el('span', { class: 'jv2-onglet-roman', text: m.roman }),
        illMenu(m.id, 'jv2-onglet-ill', gravMenu(m.id)),
        el('span', { class: 'jv2-onglet-txt' },
          el('span', { class: 'jv2-onglet-titre', text: m.titre }),
          el('span', { class: 'jv2-onglet-poet', text: m.poetique })));
      b.style.setProperty('--acc', m.acc);
      b.style.setProperty('--i', String(kOnglet));
      b.addEventListener('click', function () {
        var etait = !!ours.overlay;
        if (etait) closeOurs(false);
        if (m.id !== S.menu) goTo(m.id);
        else if (etait && refs.folio && refs.folio.focus) { try { refs.folio.focus({ preventScroll: true }); } catch (err) { refs.folio.focus(); } }
      });
      refs.ongletsBtns[m.id] = b;
      refs.onglets.appendChild(b);
    });
    refs.recto.appendChild(refs.onglets);
    refs.legende = legendeEncres();
    refs.legende.classList.add('jv2-legende--signet');
    refs.legende.setAttribute('hidden', '');
    refs.scene.appendChild(refs.legende);
    // Rangée des sept cases d’accès direct, juste au-dessus du livre
    refs.rang = el('nav', { class: 'jv2-rang', 'aria-label': 'Accès direct aux sept folios' });
    refs.cases = {};
    MENUS.forEach(function (m) {
      var b = el('button', { class: 'jv2-case', type: 'button', data: { fkey: 'case-' + m.id }, 'aria-label': 'Folio ' + m.roman + ' — ' + m.titre },
        el('span', { class: 'jv2-case-roman', 'aria-hidden': 'true', text: m.roman }),
        illMenu(m.id, 'jv2-case-ill', gravMenu(m.id)),
        el('span', { class: 'jv2-case-bulle', 'aria-hidden': 'true', text: m.titre }));
      b.addEventListener('click', function () {
        if (m.id !== S.menu) goTo(m.id);
        else if (refs.folio && refs.folio.focus) { try { refs.folio.focus({ preventScroll: true }); } catch (err) { refs.folio.focus(); } }
      });
      refs.cases[m.id] = b;
      refs.rang.appendChild(b);
    });
    refs.rang.addEventListener('keydown', function (ev) {
      var key = ev.key || '';
      var ordre = MENUS.map(function (m) { return refs.cases[m.id]; });
      var i = ordre.indexOf(D.activeElement);
      var j = -1;
      if (key === 'ArrowRight' || key === 'ArrowDown') j = (i + 1) % ordre.length;
      else if (key === 'ArrowLeft' || key === 'ArrowUp') j = (i - 1 + ordre.length) % ordre.length;
      else if (key === 'Home') j = 0;
      else if (key === 'End') j = ordre.length - 1;
      if (j !== -1 && ordre[j]) {
        ev.preventDefault(); ev.stopPropagation();
        try { ordre[j].focus(); } catch (err) { ordre[j].focus(); }
      }
    });
    refs.livre.appendChild(refs.rang);
    // Tourne-page : objets papier (coin plié + libellé mono) en bas à gauche et à droite
    refs.cornePrev = el('button', { class: 'jv2-corne jv2-corne--prev', type: 'button', data: { fkey: 'coin-prev' }, 'aria-label': 'Folio précédent' },
      pictoSvg('tourne-page-prec', 'jv2-corne-icone'),
      el('span', { class: 'jv2-corne-lib', text: 'Précédent' }));
    refs.corneNext = el('button', { class: 'jv2-corne jv2-corne--next', type: 'button', data: { fkey: 'coin-next' }, 'aria-label': 'Folio suivant' },
      el('span', { class: 'jv2-corne-lib', text: 'Suivant' }),
      pictoSvg('tourne-page-suiv', 'jv2-corne-icone'));
    refs.livre.appendChild(refs.cornePrev);
    refs.livre.appendChild(refs.corneNext);
    refs.cornePrev.addEventListener('click', function () { if (consommerClic()) return; step(-1); });
    refs.corneNext.addEventListener('click', function () { if (consommerClic()) return; step(1); });
    [refs.cornePrev, refs.corneNext].forEach(function (b, k) {
      var dir = k === 0 ? -1 : 1;
      b.addEventListener('pointerdown', function (ev) {
        if (ev.button != null && ev.button !== 0) return;
        demarrerGlisse(ev, dir);
        if (!glisse.actif) return;
        try { b.setPointerCapture(ev.pointerId); } catch (err) { /* capture optionnelle */ }
      });
      b.addEventListener('pointermove', function (ev) { if (glisse.actif && glisse.souris) bougerGlisse(ev); });
      b.addEventListener('pointerup', function (ev) { if (glisse.actif && glisse.souris) finirGlisse(); else if (glisse.passage) consommerClic(); });
      b.addEventListener('pointercancel', function () { if (glisse.actif && glisse.souris) finirGlisse(); });
      b.addEventListener('lostpointercapture', function () { if (glisse.actif && glisse.souris) finirGlisse(); });
    });
    refs.repereTexte = el('p', { class: 'jv2-repere-texte' });
    refs.repere = el('div', { class: 'jv2-repere' }, refs.repereTexte);
    refs.status = el('p', { class: 'jv-status', role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true' });
    refs.btnBureau = el('button', { class: 'jv2-bureau-btn', type: 'button', data: { fkey: 'bureau-retour' }, 'aria-label': 'Retour au bureau — Bibliothèque du Veilleur', title: 'Retour au bureau (Échap)' },
      el('span', { class: 'jv2-bureau-btn-fleche', 'aria-hidden': 'true', text: '←' }),
      el('span', { text: 'Bureau' }));
    refs.btnBureau.addEventListener('click', function () { retourBureau(); });
    refs.scene.appendChild(refs.livre);
    refs.scene.appendChild(refs.repere);
    refs.scene.appendChild(refs.btnBureau);
    refs.bureau = el('section', { class: 'jv2-bureau', 'aria-label': 'Bureau — Bibliothèque du Veilleur', hidden: true });
    root.appendChild(refs.scene);
    root.appendChild(refs.bureau);
    root.appendChild(refs.status);
    refs.hudLivre = el('div', { class: 'jv2-hud jv2-hud--livre', role: 'group', 'aria-label': 'État du Veilleur — identité, progression, points, fortune et aventure' });
    refs.hudCompact = el('div', { class: 'jv2-hud-compact', role: 'group', 'aria-label': 'Bandeau d’état compact : identité, pièces, Wornium et points' });
    refs.scene.appendChild(refs.hudCompact);
    refs.hintInv = el('button', { class: 'jv2-hint-inv', type: 'button', data: { fkey: 'hint-inv' }, 'aria-label': 'Ouvrir l’inventaire (E)', 'aria-keyshortcuts': 'E', title: 'Inventaire (E)', text: 'E — Inventaire' });
    refs.hintInv.addEventListener('click', function () { if (S.menu === 'inventaire' && !S.bureau) fermerInventaire(); else ouvrirInventaire(); });
    root.appendChild(refs.hintInv);
    refs.hintCarte = el('button', { class: 'jv2-hint-inv jv2-hint-carte', type: 'button', data: { fkey: 'hint-carte' }, 'aria-label': 'Ouvrir la carte (M)', 'aria-keyshortcuts': 'M', title: 'Carte complète (M)', text: 'M — Carte' });
    refs.hintCarte.addEventListener('click', function () { ouvrirCarte(); });
    root.appendChild(refs.hintCarte);
    refs.folio = null;
  }
  function elementsFondModal() {
    var out = [];
    [refs && refs.scene, refs && refs.bureau, refs && refs.hintInv, refs && refs.hintCarte, refs && refs.status].forEach(function (n) { if (n) out.push(n); });
    if (parchemin.ouvert && parchemin.root) out.push(parchemin.root);
    [D.querySelector('.tw-fil'), D.querySelector('.tw-pied'), D.querySelector('#contenu > h1')].forEach(function (n) { if (n) out.push(n); });
    return out;
  }
  function masquerFondModal(sauf) {
    elementsFondModal().forEach(function (n) {
      if (sauf && n === sauf) return;
      if (sauf && parchemin.root === sauf && n === refs.status) return;
      n.setAttribute('aria-hidden', 'true'); if ('inert' in n) n.inert = true;
    });
  }
  function restaurerFondModal(sauf) {
    elementsFondModal().forEach(function (n) {
      if (sauf && n === sauf) return;
      if (sauf && parchemin.root === sauf && n === refs.status) return;
      n.removeAttribute('aria-hidden'); if ('inert' in n) n.inert = false;
    });
  }
  function announce(texte) {
    if (refs && refs.status) refs.status.textContent = texte || '';
  }
  function focusCles(cles, folio) {
    for (var i = 0; i < cles.length; i++) {
      var k = cles[i];
      if (!k) continue;
      var n = folio.querySelector('[data-fkey="' + k + '"]');
      if (n && !n.disabled && n.focus) {
        try { n.focus({ preventScroll: true }); } catch (err) { n.focus(); }
        return true;
      }
    }
    return false;
  }
  function majCornes(idx) {
    var pos = ordreIndex(S.menu);
    var prevId = pos > 0 ? ORDRE_LECTURE[pos - 1] : null;
    var nextId = pos >= 0 && pos < ORDRE_LECTURE.length - 1 ? ORDRE_LECTURE[pos + 1] : null;
    var prev = prevId ? menuById(prevId) : null;
    var next = nextId ? menuById(nextId) : null;
    var paires = [['cornePrev', prev, 'Folio précédent', 'Bureau — quitter le livre (début)'], ['corneNext', next, 'Folio suivant', 'Bureau — fermer le livre (fin)']];
    for (var i = 0; i < paires.length; i++) {
      var b = refs[paires[i][0]], c = paires[i][1];
      if (!b) continue;
      b.disabled = false;
      b.classList.remove('jv2-corne--off');
      if (!c) {
        b.classList.add('jv2-corne--bureau');
        b.setAttribute('aria-label', paires[i][3]);
      } else {
        b.classList.remove('jv2-corne--bureau');
        b.setAttribute('aria-label', paires[i][2] + ' : ' + c.roman + ' - ' + c.titre);
      }
    }
  }
  function majRepere(menu) {
    if (!refs.repereTexte) return;
    refs.repereTexte.textContent = '';
    var volR = volumeDeMenu(menu.id);
    var rubR = volR.titre === menu.titre ? volR.poetique : menu.titre;
    appendKid(refs.repereTexte, [
      el('strong', { class: 'jv2-repere-vol', text: volR.titre }),
      ' · Folio ' + menu.roman + ' / ' + MENUS.length + ' · ' + rubR + ' — Le Journal du Veilleur — Tideworn'
    ]);
  }
  function renderCurrent(opts) {
    opts = opts || {};
    if (invMenu && invMenu.open) invFermerMenu(false);
    if (forgeOverlay.open) fermerForgeOverlay(false, true);
    if (parchemin.ouvert) fermerParchemin(false, true);
    if (carte.ouvert) fermerCarte(false, true);
    retirerPassage();
    HTML.dataset.simReady = '0';
    var estInv = S.menu === 'inventaire';
    var idx = menuIndex(S.menu);
    if (!estInv && idx === -1) idx = 0;
    var menu = estInv ? INV_MENU : MENUS[idx];
    S.menu = menu.id;
    S.bureau = false;
    HTML.dataset.bureau = '0';
    if (refs.scene) refs.scene.hidden = false;
    if (refs.bureau) refs.bureau.hidden = true;
    HTML.dataset.menu = menu.id;
    var volCourant = estInv ? null : volumeDeMenu(menu.id);
    if (volCourant) {
      S.volumeCourant = volCourant.id;
      S.lastVolume = volCourant.id;
      S.lastFolio[volCourant.id] = menu.id;
    } else {
      S.volumeCourant = null;
    }
    HTML.dataset.volume = estInv ? 'inventaire' : volCourant.id;
    if (estInv) HTML.dataset.inventaire = '1'; else HTML.removeAttribute('data-inventaire');
    HTML.style.setProperty('--accent', menu.acc);
    HTML.style.setProperty('--accent-ink', menu.ink);
    var etatAffiche = etatDefaut(menu.id);
    if (S.state && S.stateMenu === menu.id && (S.state === STATE_SOMMAIRE || S.state === etatAffiche || etatsPour(menu.id).indexOf(S.state) !== -1)) etatAffiche = S.state;
    HTML.dataset.state = etatAffiche;
    MENUS.forEach(function (m) {
      var b = refs.ongletsBtns[m.id];
      if (!b) return;
      if (m.id === menu.id) b.setAttribute('aria-current', 'page');
      else b.removeAttribute('aria-current');
      if (!volCourant || volumeDeMenu(m.id).id === volCourant.id) { if (volCourant) b.classList.add('jv2-onglet--vol-courant'); else b.classList.remove('jv2-onglet--vol-courant'); }
      else b.classList.remove('jv2-onglet--vol-courant');
    });
    MENUS.forEach(function (m) {
      var b = refs.cases ? refs.cases[m.id] : null;
      if (!b) return;
      if (m.id === menu.id) b.setAttribute('aria-current', 'page');
      else b.removeAttribute('aria-current');
      if (!volCourant || volumeDeMenu(m.id).id === volCourant.id) { if (volCourant) b.classList.add('jv2-case--vol-courant'); else b.classList.remove('jv2-case--vol-courant'); }
      else b.classList.remove('jv2-case--vol-courant');
    });
    if (!estInv) majCornes(idx);
    if (estInv) {
      refs.repereTexte.textContent = '';
      appendKid(refs.repereTexte, [
        el('strong', { class: 'jv2-repere-vol', text: 'Inventaire' }),
        ' · E / Échap — fermer — Le Journal du Veilleur — Tideworn'
      ]);
    } else {
      majRepere(menu);
    }
    refs.livre.style.setProperty('--acc', menu.acc);
    refs.livre.style.setProperty('--acc-ink', menu.ink);
    refs.verso.textContent = '';
    refs.verso.appendChild(el('canvas', { class: 'jv2-anim', 'aria-hidden': 'true' }));
    refs.verso.appendChild(versoDe(menu, false));
    // §43 · Les 5 boîtes HUD sont dessinées sur la page de gauche (haut du verso), sous l'en-tête de rubrique
    if (S.menu !== 'inventaire' && refs.hudLivre) {
      var plaqueV = refs.verso.querySelector('.jv2-plaque');
      if (plaqueV) {
        var teteV = plaqueV.querySelector('.jv2-plaque-tete');
        if (teteV) plaqueV.insertBefore(refs.hudLivre, teteV.nextSibling);
        else plaqueV.appendChild(refs.hudLivre);
      }
    }
    var old = refs.folio;
    var oldClone = (opts.turn && opts.from && old) ? old.cloneNode(true) : null;
    var keepScroll = opts.keepScroll && old ? old.scrollTop : 0;
    var newFolio = el('section', { class: 'jv-folio jv2-folio', tabindex: '-1', 'aria-labelledby': 'jv-titre-' + menu.id, data: { menu: menu.id } });
    newFolio.style.setProperty('--acc', menu.acc);
    newFolio.style.setProperty('--acc-ink', menu.ink);
    var kids = menu.render ? menu.render() : [];
    kids.forEach(function (k) { if (k) newFolio.appendChild(k); });
    if (old && old.parentNode === refs.recto) refs.recto.replaceChild(newFolio, old);
    else refs.recto.appendChild(newFolio);
    refs.folio = newFolio;
    newFolio.scrollTop = keepScroll;
    appliquerSemantique(newFolio);
    if (S.capture && S.menu === 'inventaire' && M && M.inv && M.inv.menuDemo) {
      var demoMenu = M.inv.menuDemo;
      M.inv.menuDemo = null;
      var slDemo = newFolio.querySelector('.jv-inv-slot[data-slot="' + demoMenu.cle + '"]');
      if (slDemo) invOuvrirMenu(slDemo, { fige: true });
    }
    if (opts.turn && opts.from) {
      var deIdx = menuIndex(opts.from);
      if (deIdx !== -1 && deIdx !== idx) lancerTour(opts.turn, MENUS[deIdx], menu, Math.abs(idx - deIdx) > 1, oldClone, newFolio.cloneNode(true));
    }
    if (opts.fkeys && opts.fkeys.length) focusCles(opts.fkeys, newFolio);
    if (opts.focus) {
      try { newFolio.focus({ preventScroll: true }); } catch (err2) { newFolio.focus(); }
    }
    animConfigurer(menu.id);
    if (refs.hintInv) majHintInv();
    majRangees();
    majHud();
    HTML.dataset.simReady = '1';
  }
  function refresh(keepFocus, fkeys) {
    var keys = [];
    if (typeof fkeys === 'string') keys.push(fkeys);
    else if (Array.isArray(fkeys)) keys = keys.concat(fkeys);
    if (keepFocus && D.activeElement && D.activeElement.getAttribute) {
      var fk = D.activeElement.getAttribute('data-fkey');
      if (fk) keys.push(fk);
    }
    renderCurrent({ keepScroll: true, fkeys: keys });
  }
  function goTo(id, opts) {
    opts = opts || {};
    if (id === 'e1-menu') { if (!S.bureau) retourBureau(); return; }
    if (id === 'inventaire') { ouvrirInventaire(); return; }
    if (id === 'e6-equipement') { ouvrirInventaire(); return; }
    if (id === 'forge') { ouvrirInventaire(); ouvrirForgeOverlay(); return; }
    if (id === 'coffres') id = 'e8-coffres';
    var next = menuIndex(id);
    if (next === -1) return;
    var depuisInv = S.menu === 'inventaire';
    if (depuisInv) { S.retourInv = null; S.menu = 'e5-quetes'; S.state = 'nominal'; S.stateMenu = 'e5-quetes'; }
    var cur = menuIndex(S.menu);
    var cible = MENUS[next];
    var change = cible.id !== S.menu;
    var from = S.menu;
    var fromVol = volumeDeMenu(from), toVol = volumeDeMenu(cible.id);
    var passage = change && !depuisInv && fromVol && toVol && fromVol.id !== toVol.id;
    var oldClone = (passage && refs && refs.folio) ? refs.folio.cloneNode(true) : null;
    retirerPassage();
    if (change) {
      var mk = MKEY[cible.id];
      if (mk && M[mk]) {
        if (!opts.keepFb) M[mk].fb = null;
        if ('stamp' in M[mk]) M[mk].stamp = null;
      }
      M.e5.confirmAbandon = null;
      M.inv.sel = null;
    }
    S.menu = cible.id;
    S.state = etatDefaut(cible.id);
    S.stateMenu = cible.id;
    envoyer('journal.nav', { vue: cible.id });
    var turn = 0;
    if (change && !opts.instant && !depuisInv) {
      if (!passage) {
        var pFrom = ordreIndex(from), pTo = ordreIndex(cible.id);
        turn = (pFrom !== -1 && pTo !== -1) ? (pTo > pFrom ? 1 : -1) : (next > cur ? 1 : -1);
      }
    }
    renderCurrent({ turn: turn, from: (change && !passage && turn) ? from : null, focus: opts.focus !== false, keepScroll: false, fkeys: opts.fkeys || null });
    if (passage && fromVol && toVol && !opts.instant && !mouvementReduit() && !S.capture) lancerPassage(fromVol, toVol, from, cible.id, oldClone);
    announce('Folio ' + cible.roman + ' - ' + cible.titre);
  }
  function step(dir) {
    var pos = ordreIndex(S.menu);
    if (pos === -1) pos = 0;
    var cible = ORDRE_LECTURE[pos + dir];
    if (!cible) {
      son(dir > 0 ? 340 : 300);
      retourBureau();
      return;
    }
    son(dir > 0 ? 340 : 300);
    goTo(cible);
  }
  /* ── Actions d’interface (mutation + retour + focus) ─────── */
  function montrerDetail(sel) {
    var f = refs && refs.folio ? refs.folio : null;
    if (!f) return;
    var el = f.querySelector(sel);
    if (!el) return;
    var fr = f.getBoundingClientRect(), er = el.getBoundingClientRect();
    var ech = (f.offsetHeight && fr.height) ? (fr.height / f.offsetHeight) : 1;
    if (!isFinite(ech) || ech <= 0) ech = 1;
    if (er.top < fr.top + 4 || er.bottom > fr.bottom - 4) {
      f.scrollTop = Math.max(0, f.scrollTop + (er.top - fr.top) / ech - 8);
    }
  }
  function uiChoisirNoeud(id) {
    if (!noeudById(id)) return;
    M.e3.sel = id; M.e3.onglet = 'classes'; M.e3.fb = null; M.e3.stamp = null;
    ouvrirPopupCompetence('classe', id);
    son(280);
  }
  function uiApprendre() { uiDebloquerCompetence('classe', M.e3.sel); }
  function uiChoisirQuete(id) {
    if (!questById(id)) return;
    if (M.e5.sel !== id) { M.e5.fb = null; M.e5.stamp = null; M.e5.confirmAbandon = null; }
    M.e5.sel = id;
    M.e5.quota = false;
    ouvrirPopupQuete(id);
    son(280);
  }
  function uiFiltre(cle, valeur, fkey) {
    M.e5[cle] = valeur;
    M.e5.fb = null; M.e5.confirmAbandon = null; M.e5.quota = false;
    refresh(true, fkey);
    son(260);
  }
  function uiSuivreQuete() {
    var id = queteActiveId();
    var r = pureSuivre(id);
    if (r.ok) envoyer('quest.track', { questId: id });
    M.e5.quota = !r.ok && r.code === 'quota';
    setFb('e5', r.fb);
    if (popupQuete.open) {
      refresh(false, []);
      rafraichirPopupQuete(M.e5.quota ? 'e5-act-suivre' : 'e5-act-abandonner');
    } else refresh(true, ['e5-act-suivre', 'e5-act-abandonner', 'e5-ligne-' + id]);
    son(r.ok ? 420 : 180);
  }
  function uiDemanderAbandon() {
    var id = queteActiveId();
    M.e5.confirmAbandon = id; M.e5.fb = null;
    if (popupQuete.open) rafraichirPopupQuete('e5-act-confirmer-abandon');
    else refresh(true, 'e5-act-confirmer-abandon');
    son(280);
  }
  function uiAnnulerAbandon() {
    var id = queteActiveId();
    M.e5.confirmAbandon = null; M.e5.fb = null;
    if (popupQuete.open) rafraichirPopupQuete('e5-act-abandonner');
    else refresh(true, ['e5-act-abandonner', 'e5-ligne-' + id]);
    son(240);
  }
  function uiConfirmerAbandon() {
    var id = (popupQuete.open && popupQuete.id) ? popupQuete.id : (M.e5.confirmAbandon || M.e5.sel);
    var r = pureAbandon(id);
    if (r.ok) envoyer('quest.abandon', { questId: id });
    M.e5.confirmAbandon = null;
    setFb('e5', r.fb);
    if (popupQuete.open) {
      fermerPopupQuete(false);
      refresh(false, []);
      var cible = refs && refs.folio ? (refs.folio.querySelector('.jv-quete-carte') || refs.folio.querySelector('[data-fkey="e5-onglet-' + (M.e5.etat || 'suivies') + '"]')) : null;
      if (cible && cible.focus) { try { cible.focus({ preventScroll: true }); } catch (eC) { cible.focus(); } }
    } else refresh(true, ['e5-act-suivre', 'e5-ligne-' + id]);
    son(r.ok ? 260 : 180);
  }
  function uiReclamerQuete() {
    var id = queteActiveId();
    var r = pureClaim(id);
    if (r.ok) envoyer('quest.claim', { questId: id });
    setFb('e5', r.fb);
    if (popupQuete.open) {
      refresh(false, []);
      rafraichirPopupQuete('quete-popup-fermer');
    } else refresh(true, ['e5-ligne-' + id]);
    son(r.ok ? 560 : 180);
  }
  function uiReglage(cle, valeur) {
    if (cle === 'densite') S.settings.densite = valeur;
    else if (cle === 'contraste') S.settings.contraste = valeur ? 'eleve' : 'normal';
    else if (cle === 'mouvement') S.settings.mouvement = (valeur === 'auto' || valeur === 'reduit' || valeur === 'libre') ? valeur : (valeur ? 'reduit' : 'libre');
    else if (cle === 'halo') S.settings.halo = !!valeur;
    else if (cle === 'sons') S.settings.sons = !!valeur;
    else if (cle === 'confirmation') { S.settings.confirmation = !!valeur; }
    else if (cle === 'tourne') S.settings.tourne = clairTourne(valeur, TOURNE_MS);
    applySettings();
    M.e7.fb = fbOk(t('ui.feedback.reglages_enregistres', 'Réglages appliqués — non persistés (démonstration).'), null);
    announce(M.e7.fb.text);
    refresh(true);
    if (S.settings.sons) son(420);
  }
  function uiReinitReglages() {
    S.settings.densite = REGLAGES_DEFAUT.densite;
    S.settings.contraste = REGLAGES_DEFAUT.contraste;
    S.settings.mouvement = REGLAGES_DEFAUT.mouvement;
    S.settings.halo = REGLAGES_DEFAUT.halo;
    S.settings.sons = REGLAGES_DEFAUT.sons;
    S.settings.confirmation = REGLAGES_DEFAUT.confirmation;
    S.settings.tourne = REGLAGES_DEFAUT.tourne;
    applySettings();
    M.e7.fb = fbOk(t('ui.feedback.reglages_enregistres', 'Réglages appliqués — non persistés (démonstration).'), null);
    announce(M.e7.fb.text);
    refresh(true, 'e7-reinit');
    son(300);
  }
  function uiEssayerTourne() {
    if (mouvementReduit() || S.capture) { announce('Aperçu du tourne-page ignoré en mouvement réduit.'); return; }
    var ms = reglageTourne();
    if (S.bureau) {
      lancerOuverture(volumeDeMenu(S.menu));
    } else {
      var mm = menuById(S.menu);
      var cl = refs.folio ? refs.folio.cloneNode(true) : null;
      lancerTour(1, mm, mm, false, cl, cl ? cl.cloneNode(true) : null);
    }
    announce('Aperçu du tourne-page — ' + ms + ' ms.');
    son(460);
  }
  function uiChoisirCiste(id) {
    if (!coffreById(id)) return;
    M.e8.sel = id; M.e8.fb = null; M.e8.stamp = null;
    refresh(true, 'e8-ciste-' + id);
    montrerDetail('.jv-ciste-detail');
    son(280);
  }
  function executerOuvertureCoffre(id) {
    var c0 = coffreById(id);
    if (!c0) return;
    if (hotePresent()) { demanderOuvertureCoffreHote(c0); return; }
    if (mouvementReduit() || S.capture) {
      var r0 = pureOpenCiste(id, { revele: true });
      if (!r0.ok) {
        M.e8.fb = r0.fb;
        refresh(true, 'e8-ouvrir');
        son(180);
        return;
      }
      envoyer('chest.open', { chestId: id });
      M.e8.fb = fbOk('Coffre ouvert — ' + r0.ciste.nom + ' : lot révélé et livré dans l’Inventaire.', 'OUVERT');
      M.e8.stamp = 'OUVERT';
      son(480);
      announce('Coffre ouvert — lot révélé et livré.');
      refresh(true, ['e8-ouvrir']);
      return;
    }
    var r = pureOpenCiste(id, { revele: false });
    if (!r.ok) {
      M.e8.fb = r.fb;
      refresh(true, 'e8-ouvrir');
      son(180);
      return;
    }
    envoyer('chest.open', { chestId: id });
    // 1) le capot s'ouvre (coffre ouvert visible sur la page) — 2) la roulette s'affiche en grand par-dessus
    renderCurrent({ keepScroll: true, fkeys: [] });
    ouvrirOverlayRoulette(r.ciste, S.tirage, { etape: 'capot' });
  }
  function uiOuvrirCiste(id) {
    var c = coffreById(id);
    if (!c) return;
    M.e8.sel = id;
    if (S.attenteCoffre) {
      announce('Tirage en cours…');
      son(180);
      return;
    }
    if (clesPossedees(c.id) < 1) {
      M.e8.fb = fbErr('Aucune ' + cleLib(c.id) + ' — achetez une clé pour ouvrir ce coffre.');
      refresh(true, 'e8-acheter-cle');
      announce(M.e8.fb.text);
      son(180);
      return;
    }
    if (mouvementReduit() || S.capture) { executerOuvertureCoffre(id); return; }
    M.e8.fb = null;
    ouvrirPopupPreouverture(id);
    son(280);
  }
  function uiReveler() {
    if (!S.tirage) return;
    revelerTirage();
    M.e8.fb = fbOk('Lot révélé et livré dans l’Inventaire.', 'RÉVÉLÉ');
    M.e8.stamp = 'RÉVÉLÉ';
    announce('Lot révélé et livré.');
    refresh(true, ['e8-ouvrir']);
    son(540);
  }
  /* ── §41 · Popup de pré-ouverture (style CS:GO, avant la roulette) ── */
  var popupPreouv = { open: false, coffreId: null, root: null, retourFocus: null, fige: false };
  function ouvrirPopupPreouverture(coffreId, opts) {
    opts = opts || {};
    var c = coffreById(coffreId);
    if (!c) return;
    if (popupPreouv.open) fermerPopupPreouverture(false);
    popupPreouv.open = true; popupPreouv.coffreId = c.id; popupPreouv.fige = !!opts.fige;
    var act = D.activeElement;
    popupPreouv.retourFocus = (!opts.depuisBoot && act && act !== D.body && act.focus && act.getAttribute) ? act : null;
    var root = el('div', { class: 'jv-preouv', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'jv-preouv-titre', data: { popup: 'preouverture', coffre: c.id } });
    var fond = el('div', { class: 'jv-preouv-fond', 'aria-hidden': 'true' });
    fond.addEventListener('click', function () { fermerPopupPreouverture(true); });
    var cadre = el('div', { class: 'jv-preouv-cadre' });
    var bFermer = el('button', { class: 'jv-preouv-fermer', type: 'button', 'aria-label': 'Fermer la pré-ouverture (Échap)', title: 'Fermer (Échap)', data: { fkey: 'preouv-fermer' }, text: '×' });
    bFermer.addEventListener('click', function () { fermerPopupPreouverture(true); });
    cadre.appendChild(bFermer);
    cadre.appendChild(el('header', { class: 'jv-preouv-tete' },
      el('div', { class: 'jv-preouv-coffre ' + rareClass(c.rarete) },
        el('span', { class: 'jv-preouv-lueur', 'aria-hidden': 'true' }),
        pictoSvg('e8-coffres', 'jv-preouv-sprite')),
      el('div', { class: 'jv-preouv-titres' },
        el('p', { class: 'jv-preouv-surtitre', text: 'Ouverture du coffre' }),
        el('h2', { class: 'jv-preouv-titre', id: 'jv-preouv-titre', text: c.nom }),
        el('div', { class: 'jv-preouv-meta' },
          tagRarete(c.rarete),
          tag('Un seul lot tiré au sort', 'jv-tag--etat'),
          tag((c.lots || []).length + ' lots probables', 'jv-tag--etat')))));
    var totalP = 0;
    (c.lots || []).forEach(function (l) { totalP += l.poids || 0; });
    cadre.appendChild(el('p', { class: 'jv-preouv-sec-titre', text: 'Lots probables — probabilités réelles du tirage pondéré' }));
    var listeLots = el('div', { class: 'jv-preouv-lots', role: 'list', 'aria-label': 'Lots probables — ' + c.nom });
    (c.lots || []).forEach(function (l) {
      var pct = totalP ? Math.round(((l.poids || 0) / totalP) * 100) : 0;
      var pix = pictoSvg(pictoObjet(l.id, l.type), 'jv-pix jv-preouv-pix');
      var bar = el('span', { class: 'jv-preouv-lot-bar', 'aria-hidden': 'true' });
      var remp = el('span', { class: 'jv-preouv-lot-bar-rempl' });
      remp.style.setProperty('--p', Math.max(2, pct) + '%');
      bar.appendChild(remp);
      var qtxt = (l.quantite || 1) > 1 ? ' ×' + l.quantite : '';
      var wtxt = l.worniumGain ? ' · +' + fmt(l.worniumGain) + ' Wornium' : '';
      listeLots.appendChild(el('div', { class: 'jv-preouv-lot ' + rareClass(l.rarete), role: 'listitem' },
        pix,
        el('span', { class: 'jv-preouv-lot-info' },
          el('span', { class: 'jv-preouv-lot-nom', text: l.nom + qtxt + wtxt }),
          el('span', { class: 'jv-preouv-lot-rare', text: rareteNom(l.rarete) })),
        bar,
        el('span', { class: 'jv-preouv-lot-pct', text: pct + ' %' })));
    });
    if (!(c.lots || []).length) listeLots.appendChild(el('p', { class: 'jv-vide', text: 'Aucun lot renseigné pour ce coffre.' }));
    cadre.appendChild(listeLots);
    var bAnnuler = el('button', { class: 'jv-btn jv-preouv-annuler', type: 'button', data: { fkey: 'preouv-annuler' }, text: 'Annuler' });
    bAnnuler.addEventListener('click', function () { fermerPopupPreouverture(true); });
    var attentePreouv = !!(S.attenteCoffre && S.attenteCoffre === c.id);
    var bOuvrir = el('button', { class: 'jv-btn jv-btn--dore jv-preouv-ouvrir', type: 'button', data: { fkey: 'preouv-ouvrir' }, disabled: attentePreouv || null, 'aria-disabled': attentePreouv ? 'true' : null, 'aria-label': attentePreouv ? 'Tirage en cours…' : ('Ouvrir le coffre · 1 ' + cleLib(c.id)) },
      cleIcone(c.id, 'jv-cle-icone--btn'),
      el('span', { text: attentePreouv ? 'Tirage en cours…' : 'Ouvrir le coffre · 1 ' + cleLib(c.id) }));
    bOuvrir.addEventListener('click', function () { if (S.attenteCoffre) return; confirmerPreouverture(); });
    cadre.appendChild(el('footer', { class: 'jv-preouv-pied' },
      el('div', { class: 'jv-preouv-actions' }, bAnnuler, bOuvrir)));
    root.appendChild(fond);
    root.appendChild(cadre);
    popupPreouv.root = root;
    if (refs && refs.root) refs.root.appendChild(root);
    HTML.dataset.preouverture = c.id;
    if (!opts.depuisBoot && !S.capture) {
      var bf = cadre.querySelector('[data-fkey="preouv-annuler"]') || bFermer;
      if (bf && bf.focus) { try { bf.focus({ preventScroll: true }); } catch (eF1) { bf.focus(); } }
    }
    masquerFondModal();
    announce('Pré-ouverture du coffre ' + c.nom + ' — choisissez un lot probable ou ouvrez le coffre.');
  }
  function fermerPopupPreouverture(rendreFocus) {
    if (!popupPreouv.open) return;
    var root = popupPreouv.root, retour = popupPreouv.retourFocus;
    popupPreouv.open = false; popupPreouv.coffreId = null; popupPreouv.root = null; popupPreouv.retourFocus = null; popupPreouv.fige = false;
    if (root && root.parentNode) root.parentNode.removeChild(root);
    restaurerFondModal();
    HTML.removeAttribute('data-preouverture');
    if (rendreFocus && !S.capture) {
      var cible = (retour && D.contains(retour) && retour.focus) ? retour : (refs && refs.folio ? refs.folio.querySelector('[data-fkey="e8-ouvrir"]') : null);
      if (cible && cible.focus) { try { cible.focus({ preventScroll: true }); } catch (eF2) { cible.focus(); } }
    }
  }
  function confirmerPreouverture() {
    if (!popupPreouv.open) return;
    var id = popupPreouv.coffreId;
    if (!id) { fermerPopupPreouverture(true); return; }
    fermerPopupPreouverture(false);
    executerOuvertureCoffre(id);
  }
  /* ── §42 · Popup de récompense (après la roulette ou via l'historique) ── */
  var popupRecomp = { open: false, entreeId: null, root: null, retourFocus: null, fige: false };
  function ouvrirPopupRecompense(entreeId, opts) {
    opts = opts || {};
    var entree = entreeHistCoffre(entreeId);
    if (!entree) return;
    if (popupRecomp.open) fermerPopupRecompense(false);
    popupRecomp.open = true; popupRecomp.entreeId = entree.id; popupRecomp.fige = !!opts.fige;
    var act = D.activeElement;
    popupRecomp.retourFocus = (!opts.depuisBoot && act && act !== D.body && act.focus && act.getAttribute) ? act : null;
    var lot = entree.lot;
    var root = el('div', { class: 'jv-recomp-popup', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'jv-recomp-titre', data: { popup: 'recompense', entree: entree.id } });
    var fond = el('div', { class: 'jv-recomp-popup-fond', 'aria-hidden': 'true' });
    fond.addEventListener('click', function () { fermerPopupRecompense(true); });
    var cadre = el('div', { class: 'jv-recomp-popup-cadre ' + rareClass(lot ? lot.rarete : entree.rarete) });
    var bFermer = el('button', { class: 'jv-recomp-popup-fermer', type: 'button', 'aria-label': 'Fermer la récompense (Échap)', title: 'Fermer (Échap)', data: { fkey: 'recomp-fermer' }, text: '×' });
    bFermer.addEventListener('click', function () { fermerPopupRecompense(true); });
    cadre.appendChild(bFermer);
    cadre.appendChild(el('p', { class: 'jv-recomp-surtitre', text: 'Butin obtenu' }));
    if (lot) {
      var pix = pictoSvg(pictoObjet(lot.id, lot.type), 'jv-pix jv-recomp-pix');
      cadre.appendChild(el('div', { class: 'jv-recomp-icone' },
        el('span', { class: 'jv-recomp-eclat', 'aria-hidden': 'true' }),
        pix));
      cadre.appendChild(el('h2', { class: 'jv-recomp-nom', id: 'jv-recomp-titre', text: lot.nom }));
      cadre.appendChild(el('div', { class: 'jv-recomp-meta' },
        tagRarete(lot.rarete),
        (lot.quantite || 1) > 1 ? tag('×' + fmt(lot.quantite || 1), 'jv-tag--etat') : null));
      var detail = '×' + fmt(lot.quantite || 1);
      if (lot.worniumGain) detail += ' · +' + fmt(lot.worniumGain) + ' Wornium';
      else if (lot.id === 'wornium_bonus' && entree.gain) detail += ' · +' + fmt(entree.gain) + ' Wornium';
      cadre.appendChild(el('p', { class: 'jv-recomp-butin' }, el('strong', { text: 'Butin obtenu' }), ' : ' + lot.nom + ' ' + detail));
      cadre.appendChild(el('p', { class: 'jv-recomp-source', text: entree.coffreNom + ' · ' + entree.heure }));
    } else {
      cadre.appendChild(el('h2', { class: 'jv-recomp-nom', id: 'jv-recomp-titre', text: 'Butin obtenu' }));
      cadre.appendChild(el('p', { class: 'jv-recomp-butin', text: entree.coffreNom + ' · ' + entree.heure }));
    }
    var bOk = el('button', { class: 'jv-btn jv-btn--dore jv-recomp-ok', type: 'button', data: { fkey: 'recomp-ok' }, text: 'Fermer' });
    bOk.addEventListener('click', function () { fermerPopupRecompense(true); });
    cadre.appendChild(el('div', { class: 'jv-recomp-actions' }, bOk));
    root.appendChild(fond);
    root.appendChild(cadre);
    popupRecomp.root = root;
    if (refs && refs.root) refs.root.appendChild(root);
    HTML.dataset.recompense = entree.id;
    if (!opts.depuisBoot && !S.capture) {
      var bf = cadre.querySelector('.jv-recomp-ok') || bFermer;
      if (bf && bf.focus) { try { bf.focus({ preventScroll: true }); } catch (eF3) { bf.focus(); } }
    }
    masquerFondModal();
  }
  function fermerPopupRecompense(rendreFocus) {
    if (!popupRecomp.open) return;
    var root = popupRecomp.root, retour = popupRecomp.retourFocus;
    popupRecomp.open = false; popupRecomp.entreeId = null; popupRecomp.root = null; popupRecomp.retourFocus = null; popupRecomp.fige = false;
    if (root && root.parentNode) root.parentNode.removeChild(root);
    restaurerFondModal();
    HTML.removeAttribute('data-recompense');
    if (rendreFocus && !S.capture) {
      var cible = (retour && D.contains(retour) && retour.focus) ? retour : (refs && refs.folio ? (refs.folio.querySelector('.jv-hist-ligne') || refs.folio.querySelector('[data-fkey="e8-ouvrir"]')) : null);
      if (cible && cible.focus) { try { cible.focus({ preventScroll: true }); } catch (eF4) { cible.focus(); } }
    }
  }
  function uiOuvrirHistCoffre(id) {
    if (!entreeHistCoffre(id)) return;
    ouvrirPopupRecompense(id);
    son(300);
  }
  /* ── §39 · Achat de clé (popup simple et stylé) ───────────── */
  var popupCle = { open: false, coffreId: null, qte: 1, msg: null, root: null, retourFocus: null, fige: false };
  function quantiteMaxCle(coffreId) {
    var prix = clePrix(coffreId);
    if (prix <= 0) return 1;
    return Math.max(1, Math.min(99, Math.floor((Number(S.p.wornium) || 0) / prix)));
  }
  function remplirPopupCle(cadre, coffreId, focusFk) {
    cadre.textContent = '';
    var c = coffreById(coffreId);
    if (!c) return;
    var prix = clePrix(c.id);
    var q = Math.max(1, Math.min(99, Math.floor(Number(popupCle.qte) || 1)));
    var maxQ = quantiteMaxCle(c.id);
    var total = prix * q;
    var wornium = Number(S.p.wornium) || 0;
    var assez = wornium >= total;
    var manque = Math.max(0, total - wornium);
    var fermer = el('button', { class: 'jv-cle-popup-fermer', type: 'button', 'aria-label': 'Fermer l’achat de clé (Échap)', title: 'Fermer (Échap)', data: { fkey: 'cle-popup-fermer' }, text: '×' });
    fermer.addEventListener('click', function () { fermerPopupCle(true); });
    cadre.appendChild(fermer);
    cadre.appendChild(el('div', { class: 'jv-cle-popup-tete' },
      el('div', { class: 'jv-cle-popup-illus ' + rareClass(c.rarete) },
        pictoSvg('cle', 'jv-pix jv-cle-popup-pix')),
      el('div', { class: 'jv-cle-popup-titres' },
        el('p', { class: 'jv-rubrique-label', text: 'Boutique du quai — clé de coffre' }),
        el('h2', { class: 'jv-cle-popup-titre', id: 'jv-cle-popup-titre', text: cleNom(c.id) }),
        el('p', { class: 'jv-cle-popup-sous', text: 'Ouvre le ' + c.nom + ' · au trousseau ×' + clesPossedees(c.id) }),
        el('div', { class: 'jv-fiche-meta' },
          tagRarete(c.rarete),
          tag('Prix : ' + fmt(prix) + ' Wornium', 'jv-tag--acc')))));
    cadre.appendChild(el('p', { class: 'jv-cle-popup-solde' }, 'Solde Wornium : ', el('strong', { text: fmt(wornium) + ' Wornium' })));
    var bMoins = el('button', { class: 'jv-cle-pas', type: 'button', 'aria-label': 'Diminuer la quantité', data: { fkey: 'cle-popup-moins' }, disabled: q <= 1, 'aria-disabled': q <= 1 ? 'true' : null, text: '−' });
    bMoins.addEventListener('click', function () { uiQteCle(-1); });
    var bPlus = el('button', { class: 'jv-cle-pas', type: 'button', 'aria-label': 'Augmenter la quantité', data: { fkey: 'cle-popup-plus' }, disabled: q >= maxQ, 'aria-disabled': q >= maxQ ? 'true' : null, text: '+' });
    bPlus.addEventListener('click', function () { uiQteCle(1); });
    cadre.appendChild(el('div', { class: 'jv-cle-popup-qte' },
      el('span', { class: 'jv-cle-popup-qte-lab', text: 'Quantité' }),
      el('div', { class: 'jv-cle-popup-stepper', role: 'group', 'aria-label': 'Quantité de clés à acheter' },
        bMoins,
        el('span', { class: 'jv-cle-popup-qte-val', text: String(q) }),
        bPlus),
      el('span', { class: 'jv-cle-popup-total', text: 'Total : ' + fmt(total) + ' Wornium' })));
    if (!assez) cadre.appendChild(el('p', { class: 'jv-cle-manque', text: 'Wornium insuffisant — il manque ' + fmt(manque) + ' Wornium.' }));
    if (popupCle.msg) cadre.appendChild(el('p', { class: 'jv-cle-popup-msg' + (popupCle.msg.kind === 'erreur' ? ' jv-cle-popup-msg--err' : ''), text: popupCle.msg.text }));
    cadre.appendChild(el('div', { class: 'jv-actions jv-cle-popup-actions' },
      btn('Acheter', { variante: 'plein', icon: 'check', fkey: 'cle-popup-acheter', disabled: !assez, aria: 'Acheter ' + q + ' ' + cleLib(c.id) + (q > 1 ? 's' : '') + ' pour ' + fmt(total) + ' Wornium', click: uiAcheterCle }),
      btn(t('ui.action.annuler', 'Annuler'), { icon: 'close', fkey: 'cle-popup-annuler', click: function () { fermerPopupCle(true); } }),
      el('span', { class: 'jv-petit jv-cle-popup-note', text: 'Les clés s’accumulent dans le trousseau ; chaque ouverture en consomme une.' })));
    if (focusFk) {
      var fbC = cadre.querySelector('[data-fkey="' + focusFk + '"]');
      if (fbC && fbC.focus) { try { fbC.focus({ preventScroll: true }); } catch (eC) { fbC.focus(); } }
    }
  }
  function rafraichirPopupCle(focusFk) {
    if (!popupCle.open || !popupCle.root) return;
    var cadre = popupCle.root.querySelector('.jv-cle-popup-cadre');
    if (cadre) remplirPopupCle(cadre, popupCle.coffreId, focusFk || null);
  }
  function ouvrirPopupCle(coffreId, opts) {
    opts = opts || {};
    var c = coffreById(coffreId);
    if (!c) return;
    if (popupCle.open) fermerPopupCle(false);
    popupCle.open = true; popupCle.coffreId = c.id; popupCle.qte = 1; popupCle.msg = null; popupCle.fige = !!opts.fige;
    var act = D.activeElement;
    popupCle.retourFocus = (!opts.depuisBoot && act && act !== D.body && act.focus && act.getAttribute) ? act : null;
    var root = el('div', { class: 'jv-cle-popup', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'jv-cle-popup-titre', data: { popup: 'cle', coffre: c.id } });
    var fond = el('div', { class: 'jv-cle-popup-fond', 'aria-hidden': 'true' });
    fond.addEventListener('click', function () { fermerPopupCle(true); });
    var cadre = el('div', { class: 'jv-cle-popup-cadre' });
    remplirPopupCle(cadre, c.id, null);
    root.appendChild(fond);
    root.appendChild(cadre);
    popupCle.root = root;
    if (refs && refs.root) refs.root.appendChild(root);
    HTML.dataset.clePopup = c.id;
    if (!opts.depuisBoot && !S.capture) {
      var bf = cadre.querySelector('.jv-cle-popup-fermer');
      if (bf && bf.focus) { try { bf.focus({ preventScroll: true }); } catch (eC) { bf.focus(); } }
    }
    masquerFondModal();
  }
  function fermerPopupCle(rendreFocus) {
    if (!popupCle.open) return;
    var root = popupCle.root, retour = popupCle.retourFocus;
    popupCle.open = false; popupCle.coffreId = null; popupCle.qte = 1; popupCle.msg = null; popupCle.root = null; popupCle.fige = false;
    if (root && root.parentNode) root.parentNode.removeChild(root);
    restaurerFondModal();
    HTML.removeAttribute('data-cle-popup');
    if (rendreFocus && !S.capture) {
      var cible = (retour && D.contains(retour) && retour.focus) ? retour : (refs && refs.folio ? refs.folio.querySelector('[data-fkey="e8-acheter-cle"]') : null);
      if (cible && cible.focus) { try { cible.focus({ preventScroll: true }); } catch (eC2) { cible.focus(); } }
    }
  }
  function uiQteCle(delta) {
    if (!popupCle.open) return;
    var maxQ = quantiteMaxCle(popupCle.coffreId);
    var q = Math.max(1, Math.min(maxQ, (Number(popupCle.qte) || 1) + delta));
    if (q === popupCle.qte) return;
    popupCle.qte = q;
    popupCle.msg = null;
    rafraichirPopupCle(delta > 0 ? 'cle-popup-plus' : 'cle-popup-moins');
    son(300);
  }
  function uiAcheterCle() {
    if (!popupCle.open) return;
    var cleCoffre = popupCle.coffreId, cleQte = popupCle.qte;
    if (hotePresent()) {
      if (cleAchatEnCours) { announce('Achat de clé en cours…'); return; }
      if (!envoyer('key.buy', { chestId: cleCoffre, qty: cleQte })) {
        popupCle.msg = { kind: 'erreur', text: 'Achat impossible : hôte indisponible.' };
        rafraichirPopupCle(null);
        announce(popupCle.msg.text);
        son(180);
        return;
      }
      cleAchatEnCours = true;
      armerAttenteCle();
      popupCle.msg = { kind: 'info', text: 'Achat en cours…' };
      rafraichirPopupCle(null);
      announce('Achat de clé en cours — en attente du serveur.');
      return;
    }
    var r = pureAchatCle(cleCoffre, cleQte);
    if (r.ok) envoyer('key.buy', { chestId: cleCoffre, qty: cleQte });
    M.e8.fb = r.fb;
    M.e8.stamp = r.ok ? r.fb.stamp : null;
    popupCle.msg = r.fb;
    if (r.ok) popupCle.qte = 1;
    refresh(true, 'cle-popup-acheter');
    rafraichirPopupCle(r.ok ? 'cle-popup-fermer' : 'cle-popup-acheter');
    son(r.ok ? 480 : 180);
  }
  /* ── Menu lookup : 8 folios + vue Inventaire hors menu ───── */
  var INV_MENU = { id: 'inventaire', roman: '', num: 0, rubrique: 'Inventaire', titre: 'Inventaire', poetique: 'Le Cabinet de Curiosités', court: 'Inventaire', nom: 'Inventaire', desc: 'Le Cabinet de Curiosités : objets possédés uniquement (sac et équipement), grille vanilla 9 × 3 (27 emplacements), barre rapide 9, armure et équipement, statistiques réelles.', icon: 'inventaire', acc: '#9BE4FF', ink: '#0F6B8C', render: renderInv };
  function menuById(id) {
    id = normaliserMenuId(id);
    if (id === 'inventaire') return INV_MENU;
    for (var i = 0; i < MENUS.length; i++) if (MENUS[i].id === id) return MENUS[i];
    return MENUS[0];
  }
  function majHintInv() {
    if (!refs.hintInv) return;
    if (S.menu === 'inventaire' && !S.bureau) { refs.hintInv.textContent = 'E / Échap — fermer l’inventaire'; refs.hintInv.setAttribute('aria-label', 'Fermer l’inventaire (E ou Échap)'); }
    else { refs.hintInv.textContent = 'E — Inventaire'; refs.hintInv.setAttribute('aria-label', 'Ouvrir l’inventaire (E)'); }
  }
  function ouvrirInventaire() {
    if (!S || S.bureau === undefined) return;
    if (S.menu === 'inventaire' && !S.bureau) return;
    var retour = { bureau: !!S.bureau, menu: S.bureau ? (S.menu || 'e5-quetes') : S.menu, state: S.bureau ? S.state : S.state, scroll: refs && refs.folio ? refs.folio.scrollTop : 0 };
    S.retourInv = retour;
    retirerPassage();
    retirerFeuille();
    S.bureau = false;
    S.menu = 'inventaire';
    S.state = 'nominal';
    S.stateMenu = 'inventaire';
    renderCurrent({ focus: true, keepScroll: false, fkeys: [] });
    HTML.dataset.bureau = '0';
    son(460);
    announce('Inventaire ouvert — E ou Échap pour fermer.');
  }
  function fermerInventaire() {
    if (!S || S.menu !== 'inventaire' || S.bureau) return;
    if (invMenu.open) invFermerMenu(false);
    var r = S.retourInv || { bureau: true, menu: 'e5-quetes', state: 'nominal', scroll: 0 };
    S.retourInv = null;
    retirerPassage();
    retirerFeuille();
    if (r.bureau) {
      S.menu = r.menu || 'e5-quetes';
      S.state = r.state || 'nominal';
      S.stateMenu = S.menu;
      montrerBureau({});
    } else {
      S.menu = r.menu || 'e5-quetes';
      S.state = r.state || 'nominal';
      S.stateMenu = S.menu;
      renderCurrent({ focus: true, keepScroll: false });
      if (refs.folio) refs.folio.scrollTop = r.scroll || 0;
    }
    son(300);
    announce('Inventaire fermé.');
  }

  /* ── §36 · Rangée horizontale de cartes (liste en haut, détail dessous) ── */
  function construireRangee(opts) {
    opts = opts || {};
    var piste = el('ul', { class: 'jv-rh-piste', role: 'list', 'aria-label': opts.aria || null });
    (opts.items || []).forEach(function (it) {
      piste.appendChild(el('li', { class: 'jv-rh-item' }, it));
    });
    var lib = opts.aria || 'liste';
    var prev = el('button', { class: 'jv-rh-fleche jv-rh-fleche--prev', type: 'button', 'aria-label': 'Défiler vers la gauche — ' + lib, title: 'Défiler vers la gauche', hidden: true }, '◀');
    var next = el('button', { class: 'jv-rh-fleche jv-rh-fleche--next', type: 'button', 'aria-label': 'Défiler vers la droite — ' + lib, title: 'Défiler vers la droite', hidden: true }, '▶');
    var rangee = el('div', { class: 'jv-rh' + (opts.cls ? ' ' + opts.cls : ''), role: 'group', 'aria-label': lib }, prev, piste, next);
    function maxScroll() { return piste.scrollWidth - piste.clientWidth; }
    function couloirPiste() {
      try {
        var cs = W.getComputedStyle(piste);
        return { l: parseFloat(cs.paddingLeft) || 0, r: parseFloat(cs.paddingRight) || 0 };
      } catch (e0) { return { l: 0, r: 0 }; }
    }
    function majFleches() {
      var max = maxScroll();
      var deborde = max > 2;
      if (deborde) rangee.classList.add('jv-rh--defile');
      else rangee.classList.remove('jv-rh--defile');
      prev.hidden = !deborde;
      next.hidden = !deborde;
      if (deborde) {
        prev.disabled = piste.scrollLeft <= 2;
        next.disabled = piste.scrollLeft >= max - 2;
      } else {
        prev.disabled = false;
        next.disabled = false;
      }
    }
    function recentrerSelection() {
      var sel = piste.querySelector('[aria-current="true"]') || piste.querySelector('.jv-rh-carte[aria-pressed="true"]');
      if (!sel) return;
      var pr = piste.getBoundingClientRect(), sr = sel.getBoundingClientRect();
      if (!pr.width) return;
      var cl = couloirPiste();
      var gauche = pr.left + cl.l + 2, droite = pr.right - cl.r - 2;
      if (sr.left < gauche || sr.right > droite) {
        var visible = Math.max(1, droite - gauche);
        piste.scrollLeft += (sr.left - gauche) - (visible - sr.width) / 2;
      }
    }
    function maj() { majFleches(); recentrerSelection(); majFleches(); }
    function defiler(dir) {
      var pas = Math.max(180, Math.round(piste.clientWidth * 0.72));
      piste.scrollLeft += dir * pas;
      majFleches();
    }
    prev.addEventListener('click', function () { defiler(-1); });
    next.addEventListener('click', function () { defiler(1); });
    piste.addEventListener('scroll', majFleches, { passive: true });
    piste.addEventListener('wheel', function (ev) {
      if (maxScroll() <= 2) return;
      if (Math.abs(ev.deltaX || 0) >= Math.abs(ev.deltaY || 0)) { ev.stopPropagation(); return; }
      if (ev.cancelable) ev.preventDefault();
      ev.stopPropagation();
      piste.scrollLeft += (ev.deltaY || 0);
      majFleches();
    }, { passive: false });
    piste.addEventListener('keydown', function (ev) {
      var key = ev.key || '', code = ev.keyCode || 0;
      var dir = (key === 'ArrowRight' || code === 39) ? 1 : (key === 'ArrowLeft' || code === 37) ? -1 : 0;
      var home = key === 'Home' || code === 36;
      var end = key === 'End' || code === 35;
      if (!dir && !home && !end) return;
      var cartes = [].slice.call(piste.querySelectorAll('button'));
      if (!cartes.length) return;
      ev.preventDefault();
      ev.stopPropagation();
      var actif = D.activeElement;
      var idx = cartes.indexOf(actif);
      if (idx === -1 && ev.target && ev.target.closest) {
        var c0 = ev.target.closest('button');
        idx = cartes.indexOf(c0);
      }
      var nextIdx = home ? 0 : end ? cartes.length - 1 : Math.max(0, Math.min(cartes.length - 1, (idx === -1 ? 0 : idx + dir)));
      var cible = cartes[nextIdx];
      if (!cible) return;
      try { cible.focus({ preventScroll: true }); } catch (e0) { cible.focus(); }
      if (nextIdx !== idx) {
        if (typeof opts.onKeySelect === 'function') opts.onKeySelect(cible);
        else cible.click();
      } else {
        var pr = piste.getBoundingClientRect(), sr = cible.getBoundingClientRect();
        var cl = couloirPiste();
        if (sr.left < pr.left + cl.l + 2) piste.scrollLeft -= (pr.left + cl.l - sr.left) + 12;
        else if (sr.right > pr.right - cl.r - 2) piste.scrollLeft += (sr.right - (pr.right - cl.r)) + 12;
        majFleches();
      }
    });
    rangee._jvRangee = { piste: piste, maj: maj, majFleches: majFleches };
    return rangee;
  }
  function majRangees(racine) {
    var scope = racine || (refs && refs.folio) || D;
    if (!scope || !scope.querySelectorAll) return;
    var noeuds = scope.querySelectorAll('.jv-rh');
    for (var i = 0; i < noeuds.length; i++) {
      if (noeuds[i]._jvRangee) noeuds[i]._jvRangee.maj();
    }
  }

  /* ── §36 précision / §37 · contrôles tri+filtre et catalogue compagnons ── */
  var TRI_ETATS = ['a-reclamer', 'en-cours', 'terminee'];
  function indexQuetes() {
    var idx = {};
    (S.quests || []).forEach(function (q, i) { idx[q.id] = i; });
    return idx;
  }
  function trierQuetes(list, tri) {
    var idx = indexQuetes();
    var arr = list.slice();
    var nom = function (x) { return queteMasquee(x) ? '???' : String(x.nom || ''); };
    var cmp = {
      recent: function (a, b) { return (idx[b.id] || 0) - (idx[a.id] || 0); },
      ancien: function (a, b) { return (idx[a.id] || 0) - (idx[b.id] || 0); },
      az: function (a, b) { return nom(a).localeCompare(nom(b), 'fr'); },
      etat: function (a, b) { return (TRI_ETATS.indexOf(a.etat) - TRI_ETATS.indexOf(b.etat)) || nom(a).localeCompare(nom(b), 'fr'); },
      type: function (a, b) { return String(QTYPES[a.type] || a.type).localeCompare(String(QTYPES[b.type] || b.type), 'fr') || nom(a).localeCompare(nom(b), 'fr'); },
      zone: function (a, b) { return String(a.zone || '').localeCompare(String(b.zone || ''), 'fr') || nom(a).localeCompare(nom(b), 'fr'); }
    }[tri] || null;
    if (cmp) arr.sort(cmp);
    return arr;
  }
  function controleSelect(label, fkey, valeur, options, onChange) {
    var sel = el('select', { class: 'jv-controle-select', data: { fkey: fkey }, 'aria-label': label });
    (options || []).forEach(function (o) { sel.appendChild(el('option', { value: String(o[0]), text: o[1] })); });
    sel.value = String(valeur);
    sel.addEventListener('change', function () { onChange(sel.value); });
    return el('label', { class: 'jv-controle' }, el('span', { class: 'jv-controle-lab', text: label }), sel);
  }
  function barreControles(enfants, compteur, aria) {
    return el('div', { class: 'jv-controles', role: 'group', 'aria-label': aria || 'Tri et filtres' },
      enfants,
      el('span', { class: 'jv-compteur', text: compteur }));
  }
  var OPTIONS_RARETE_FILTRE = [['toutes', 'Toutes raretés'], ['common', 'Commun'], ['uncommon', 'Peu commun'], ['rare', 'Rare'], ['epic', 'Épique'], ['legendary', 'Légendaire']];

  /* ── II · Portrait du Veilleur ───────────────────────────── */
  function renderE2() {
    /* S.p alimenté par projeterHudHote + projeterPersonnageHote (L1). */
    var p = S.p, m = menuById('e2-personnage');
    var out = [];
    out.push(paveFolio(m, 'Portrait du Veilleur : identité, jauges et attributs calculés.', null));
    var wrap = el('div', { class: 'jv-portrait' });
    var gauche = el('div', { class: 'jv-portrait-col' });
    gauche.appendChild(el('div', { class: 'jv-medaillon-cadre' }, gravMedaillon(), el('p', { class: 'jv-medaillon-legende', text: 'Gravure — Médaillon du Veilleur' })));
    var c = classeActive();
    var ident = el('dl', { class: 'jv-identite' });
    ajouterLigneDL(ident, 'Nom', p.nom);
    ajouterLigneDL(ident, 'Titre', p.titre || '—');
    ajouterLigneDL(ident, 'Classe', nomClasse() + (c && c.role ? ' — ' + c.role : ''));
    ajouterLigneDL(ident, 'Niveau', fmt(p.niveau));
    gauche.appendChild(ident);
    gauche.appendChild(secTitre('Équipement porté'));
    var notes = el('div', { class: 'jv-notes' });
    (p.equipementResume || []).forEach(function (sl) {
      var def = slotDef(sl.slot);
      notes.appendChild(el('div', { class: 'jv-note-equip' },
        el('span', { class: 'jv-note-equip-slot', text: sl.libelle || (def ? def.libelle : sl.slot) }),
        sl.itemId ? el('span', { class: 'jv-swatch ' + rareClass(sl.rarete), 'aria-hidden': 'true' }) : null,
        sl.itemId ? el('span', { class: 'jv-note-equip-nom', text: sl.nom }) : el('span', { class: 'jv-petit', text: '—' })));
    });
    gauche.appendChild(notes);
    var droite = el('div', { class: 'jv-portrait-col' });
    droite.appendChild(secTitre(t('ui.e2.jauges', 'Jauges')));
    var jauges = el('div', { class: 'jv-une-gauges' },
      jauge(t('ui.e2.vie', 'Vie'), p.vie, p.vieMax),
      jauge(t('ui.e2.endurance', 'Endurance'), p.endurance, p.enduranceMax),
      jauge(t('ui.e2.experience', 'Expérience'), p.xp, p.xpMax, 'acc'));
    droite.appendChild(jauges);
    droite.appendChild(secTitre('Attributs calculés'));
    var attrs = el('div', { class: 'jv-attributs' });
    ATTRS.forEach(function (a) {
      var val = Number(p.attributs[a.key]) || 0;
      var bonusTxt = bonusAttribut(a.key);
      var bnum = parseFloat(String(bonusTxt).replace(',', '.').replace(/[^0-9+.-]/g, '')) || 0;
      var total = val + bnum;
      var tokA = a.key === 'defense' ? 'defense' : a.key === 'degatsClasse' ? 'degats' : a.key === 'vitesse' ? 'vitesse' : '';
      attrs.appendChild(el('div', { class: 'jv-attribut' },
        el('span', { class: 'jv-attribut-nom', text: a.libelle }),
        el('span', { class: 'jv-attribut-val' + (tokA ? ' jv-sem jv-sem--' + tokA + ' jv-sem-groupe' : ''), text: fmt(total) + a.suffixe }),
        el('span', { class: 'jv-attribut-bonus' + (tokA ? ' jv-sem jv-sem--' + tokA + ' jv-sem-groupe' : ''), text: 'Base ' + fmt(val) + a.suffixe + (bnum ? ' · bonus ' + bonusTxt : '') })));
    });
    droite.appendChild(attrs);
    wrap.appendChild(gauche);
    wrap.appendChild(droite);
    out.push(wrap);
    return out;
  }

  /* ── IV · Compétences : Savoirs du port (35 nœuds) + Talents de classe ── */
  /* ── Savoirs du port : donnée réelle du jeu (skills/tree.json + effets + libellés fr) ── */
  var SAVOIRS_PORT = [
    { id: 'manier_hache', nom: "Manier la hache", desc: "Améliore l’efficacité de vos coups de hache au combat.", eff: "Dégâts de hache +10 %", branch: 'combat', row: 1, cost: 1, prereq: [] },
    { id: 'combat_2', nom: "Frappe assurée", desc: "Vos attaques spéciales d’armes frappent plus fort.", eff: "Dégâts des attaques spéciales d’armes +5 %", branch: 'combat', row: 2, cost: 1, prereq: ["manier_hache"] },
    { id: 'combat_3', nom: "Coup de force", desc: "Vos pouvoirs de classe gagnent en puissance.", eff: "Dégâts des pouvoirs +5 %", branch: 'combat', row: 2, cost: 2, prereq: ["manier_hache"] },
    { id: 'combat_4', nom: "Tranchant aiguisé", desc: "Renforce tous vos coups de mêlée.", eff: "Dégâts des armes de mêlée +5 %", branch: 'combat', row: 3, cost: 2, prereq: ["combat_2"] },
    { id: 'combat_5', nom: "Recharge rapide", desc: "Vos attaques spéciales d’armes reviennent plus vite.", eff: "Recharge des attaques spéciales d’armes −1 s", branch: 'combat', row: 3, cost: 2, prereq: ["combat_3"] },
    { id: 'combat_6', nom: "Puissance des pouvoirs", desc: "Vos pouvoirs de classe gagnent encore en puissance.", eff: "Dégâts des pouvoirs +5 %", branch: 'combat', row: 4, cost: 3, prereq: ["combat_5"] },
    { id: 'combat_7', nom: "Maître d’armes du port", desc: "Vous maniez toutes les armes avec une efficacité redoutable.", eff: "Dégâts de toutes les sources offensives +5 % (mêlée, attaques spéciales, pouvoirs)", branch: 'combat', row: 4, cost: 3, prereq: ["combat_4"] },
    { id: 'robustesse', nom: "Robustesse", desc: "Endurcit votre corps pour encaisser davantage de dégâts.", eff: "Résistance +2", branch: 'defense', row: 1, cost: 1, prereq: [] },
    { id: 'defense_2', nom: "Peau endurcie", desc: "Votre constitution résiste mieux aux coups.", eff: "PV max +2", branch: 'defense', row: 2, cost: 1, prereq: ["robustesse"] },
    { id: 'defense_3', nom: "Garde du quai", desc: "Une garde solide encaisse les assauts.", eff: "Armure +1", branch: 'defense', row: 2, cost: 2, prereq: ["robustesse"] },
    { id: 'defense_4', nom: "Cœur de marée", desc: "Votre endurance vitale s’accroît.", eff: "PV max +2", branch: 'defense', row: 3, cost: 2, prereq: ["defense_2"] },
    { id: 'defense_5', nom: "Protection des flots", desc: "Les coups portent moins sur vous.", eff: "Armure +1", branch: 'defense', row: 3, cost: 2, prereq: ["defense_3"] },
    { id: 'defense_6', nom: "Ancrage au sol", desc: "Vous résistez mieux aux projections.", eff: "Résistance au recul +0,10 (KNOCKBACK_RESISTANCE)", branch: 'defense', row: 4, cost: 3, prereq: ["defense_5"] },
    { id: 'defense_7', nom: "Rempart du port", desc: "Vous devenez un véritable rempart face aux créatures de la rade.", eff: "Armure +2 et PV max +2", branch: 'defense', row: 4, cost: 3, prereq: ["defense_4"] },
    { id: 'souffle_des_flots', nom: "Souffle des flots", desc: "Renforce votre endurance pour tenir plus longtemps dans l’effort.", eff: "Endurance maximale +10", branch: 'endurance', row: 1, cost: 1, prereq: [] },
    { id: 'endurance_2', nom: "Souffle profond", desc: "Votre réserve de mana s’élargit.", eff: "Mana max +5", branch: 'endurance', row: 2, cost: 1, prereq: ["souffle_des_flots"] },
    { id: 'endurance_3', nom: "Récupération", desc: "Votre mana se régénère plus vite.", eff: "Régénération de mana +0,5 /s", branch: 'endurance', row: 2, cost: 2, prereq: ["souffle_des_flots"] },
    { id: 'endurance_4', nom: "Économie d’effort", desc: "Vos pouvoirs se rechargent plus vite.", eff: "Recharge des pouvoirs −1 s", branch: 'endurance', row: 3, cost: 2, prereq: ["endurance_3"] },
    { id: 'endurance_5', nom: "Souffle profond II", desc: "Votre réserve de mana s’élargit encore.", eff: "Mana max +5", branch: 'endurance', row: 3, cost: 2, prereq: ["endurance_2"] },
    { id: 'endurance_6', nom: "Récupération II", desc: "Votre mana se régénère encore plus vite.", eff: "Régénération de mana +0,5 /s", branch: 'endurance', row: 4, cost: 3, prereq: ["endurance_5"] },
    { id: 'endurance_7', nom: "Marée intérieure", desc: "Une marée de mana soutient chacun de vos pouvoirs.", eff: "Recharge des pouvoirs −1 s", branch: 'endurance', row: 4, cost: 3, prereq: ["endurance_4"] },
    { id: 'oeil_du_quai', nom: "Œil du quai", desc: "Aiguise votre regard sur les quais : repère les prises et les ombres qui bougent.", eff: "Portée de repérage +8 blocs", branch: 'exploration', row: 1, cost: 1, prereq: [] },
    { id: 'pied_marin', nom: "Pied marin", desc: "Affermit votre pas sur les pontons glissants et les rochers mouillés.", eff: "Vitesse sur les quais +5 %", branch: 'exploration', row: 2, cost: 1, prereq: ["oeil_du_quai"] },
    { id: 'exploration_3', nom: "Pied léger", desc: "Votre pas gagne en vivacité sur tous les terrains.", eff: "Vitesse de déplacement +2 % (permanent)", branch: 'exploration', row: 3, cost: 2, prereq: ["pied_marin"] },
    { id: 'exploration_4', nom: "Œil perçant", desc: "Vous repérez vos cibles de plus loin.", eff: "Portée de repérage +8 blocs", branch: 'exploration', row: 2, cost: 2, prereq: ["oeil_du_quai"] },
    { id: 'exploration_5', nom: "Foulée du port", desc: "Votre allure s’améliore encore.", eff: "Vitesse de déplacement +2 %", branch: 'exploration', row: 4, cost: 2, prereq: ["exploration_3"] },
    { id: 'exploration_6', nom: "Cartographe des quais", desc: "Les quêtes du port rapportent davantage d’expérience.", eff: "XP des quêtes +5 % (XP personnage attribuée par la quête et XP de classe qui en découle)", branch: 'exploration', row: 3, cost: 3, prereq: ["exploration_4"] },
    { id: 'exploration_7', nom: "Grand voyageur", desc: "Vous parcourez le port d’un pas sûr et l’œil alerte.", eff: "Vitesse de déplacement +2 % et portée de repérage +8 blocs", branch: 'exploration', row: 4, cost: 3, prereq: ["exploration_6"] },
    { id: 'artisanat_1', nom: "Main sûre", desc: "Vous ménagez vos armes et vos armures.", eff: "Dégâts de durabilité subis par les armes et armures −10 %", branch: 'artisanat', row: 1, cost: 1, prereq: [] },
    { id: 'artisanat_2', nom: "Marchandage", desc: "Vous obtenez de meilleurs prix auprès des marchands.", eff: "Prix des marchands −5 % (arrondi supérieur, minimum 1 pièce)", branch: 'artisanat', row: 2, cost: 1, prereq: ["artisanat_1"] },
    { id: 'artisanat_3', nom: "Revente avisée", desc: "Les quêtes du port rapportent plus de pièces.", eff: "Pièces d’or des quêtes +10 % (arrondi inférieur)", branch: 'artisanat', row: 3, cost: 2, prereq: ["artisanat_4"] },
    { id: 'artisanat_4', nom: "Outils entretenus", desc: "Votre équipement s’use moins vite.", eff: "Dégâts de durabilité subis −10 %", branch: 'artisanat', row: 2, cost: 2, prereq: ["artisanat_1"] },
    { id: 'artisanat_5', nom: "Marchandage II", desc: "Vous négociez encore mieux.", eff: "Prix des marchands −5 % (minimum 1 pièce)", branch: 'artisanat', row: 3, cost: 2, prereq: ["artisanat_2"] },
    { id: 'artisanat_6', nom: "Revente avisée II", desc: "Les quêtes du port rapportent encore plus de pièces.", eff: "Pièces d’or des quêtes +10 %", branch: 'artisanat', row: 4, cost: 3, prereq: ["artisanat_3"] },
    { id: 'artisanat_7', nom: "Maître artisan du port", desc: "Votre savoir-faire force le respect des marchands et préserve votre équipement.", eff: "Dégâts de durabilité subis −10 % et prix des marchands −5 % (minimum 1 pièce)", branch: 'artisanat', row: 4, cost: 3, prereq: ["artisanat_5"] }
  ];
  var BRANCHES_PORT = {
    combat: { nom: "Combat", hint: "Frappez plus fort et plus juste." },
    defense: { nom: "Défense", hint: "Encaissez les coups de la marée." },
    endurance: { nom: "Endurance", hint: "Tenez l’effort plus longtemps." },
    exploration: { nom: "Exploration", hint: "Repérez les quais et leurs secrets." },
    artisanat: { nom: "Artisanat", hint: "Façonnez ce que le port réclame." }
  };

  var PORT_BRANCHES = ['combat', 'defense', 'endurance', 'exploration', 'artisanat'];
  function savoirPortById(id) {
    for (var i = 0; i < SAVOIRS_PORT.length; i++) if (SAVOIRS_PORT[i].id === id) return SAVOIRS_PORT[i];
    return null;
  }
  function savoirPortAppris(n) { return !!(M.e3.portAppris && n && M.e3.portAppris[n.id]); }
  function prereqPortManquants(n) {
    return (n.prereq || []).filter(function (pid) { var pn = savoirPortById(pid); return !pn || !savoirPortAppris(pn); });
  }
  function etatSavoirPort(n) {
    if (savoirPortAppris(n)) return 'appris';
    if (prereqPortManquants(n).length) return 'verrouille';
    if (S.p.pointsCompetences < n.cost) return 'insuffisant';
    return 'possible';
  }
  function apprendreSavoirPort(id) {
    var n = savoirPortById(id);
    if (!n) return { ok: false, fb: fbErr('Nœud introuvable.') };
    if (savoirPortAppris(n)) return { ok: false, fb: fbErr('Savoir déjà appris.') };
    var manque = prereqPortManquants(n);
    if (manque.length) {
      var noms = manque.map(function (pid) { var pn = savoirPortById(pid); return pn ? pn.nom : pid; }).join(', ');
      return { ok: false, fb: fbErr('Apprenez d’abord : ' + noms + '.') };
    }
    if (S.p.pointsCompetences < n.cost) return { ok: false, fb: fbErr('Points insuffisants.') };
    if (hotePresent()) {
      if (!envoyer('skill.unlock', { skillId: n.id })) return { ok: false, fb: fbErr('Serveur indisponible — apprentissage impossible.') };
      return { ok: true, enAttente: true, fb: fbAttente('Apprentissage demandé — en attente du serveur.') };
    }
    S.p.pointsCompetences -= n.cost;
    M.e3.portAppris[n.id] = true;
    envoyer('skill.unlock', { skillId: n.id });
    return { ok: true, fb: fbOk('Savoir du port appris : ' + n.nom + '.', 'APPRIS') };
  }
  function uiOngletE3(onglet) {
    M.e3.onglet = onglet === 'classes' ? 'classes' : 'port';
    M.e3.fb = null; M.e3.stamp = null;
    refresh(true, 'e3-onglet-' + M.e3.onglet);
    son(280);
  }
  function uiChoisirSavoirPort(id) {
    if (!savoirPortById(id)) return;
    M.e3.portSel = id; M.e3.onglet = 'port'; M.e3.fb = null; M.e3.stamp = null;
    ouvrirPopupCompetence('port', id);
    son(260);
  }
  function uiApprendrePort() { uiDebloquerCompetence('port', M.e3.portSel); }
  var PORT_ROMANS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
  var parchemin = { ouvert: false, sujet: null, root: null, cadre: null, scene: null, ecran: null, categorie: '', noeudSel: null, nodes: null, fleches: null, arbre: null, svg: null, catBtns: null, pointsComp: null, pointsClasse: null, fiche: null, legend: null, retourFocus: null, anim: 0, resize: null, pageStale: false, allume: null, retire: null, transitionMi: false, voile: null };
  function libelleCategorieParchemin(cat) {
    return cat === 'talents' ? 'Talents de classe' : ((BRANCHES_PORT[cat] || {}).nom || cat);
  }
  function entreesCategorieParchemin(cat) {
    if (cat === 'talents') {
      return noeudsClasse().slice().sort(function (a, b) { return (a.row - b.row) || String(a.nom).localeCompare(String(b.nom), 'fr'); }).map(function (n) { return { type: 'classe', id: n.id, node: n }; });
    }
    return SAVOIRS_PORT.filter(function (n) { return n.branch === cat; }).sort(function (a, b) { return a.row - b.row; }).map(function (n) { return { type: 'port', id: n.id, node: n }; });
  }
  function prereqsEntreeParchemin(e) {
    return e.type === 'port' ? (e.node.prereq || []) : (e.node.prerequis || []);
  }
  function calculerArbreParchemin(entries) {
    var byId = {};
    entries.forEach(function (e) { byId[e.id] = e; });
    var prof = {};
    function calculerProf(e, pile) {
      if (prof[e.id]) return prof[e.id];
      pile = pile || {};
      if (pile[e.id]) return 1;
      pile[e.id] = true;
      var pre = prereqsEntreeParchemin(e).filter(function (pid) { return byId[pid]; });
      var d = 1;
      pre.forEach(function (pid) { d = Math.max(d, 1 + calculerProf(byId[pid], pile)); });
      delete pile[e.id];
      prof[e.id] = d;
      return d;
    }
    entries.forEach(function (e) { calculerProf(e); });
    var maxD = 1;
    entries.forEach(function (e) { maxD = Math.max(maxD, prof[e.id]); });
    function racineDeVoie(e) {
      var d = prof[e.id];
      if (d <= 1) return null;
      if (d === 2) return e.id;
      var pre = prereqsEntreeParchemin(e).filter(function (pid) { return byId[pid]; });
      return pre.length ? racineDeVoie(byId[pre[0]]) : null;
    }
    var voies = [];
    entries.forEach(function (e) {
      if (prof[e.id] !== 2) return;
      var v = racineDeVoie(e);
      if (v && voies.indexOf(v) === -1) voies.push(v);
    });
    function colonne(e) {
      if (prof[e.id] <= 1) return 2;
      var v = racineDeVoie(e);
      var idx = voies.indexOf(v);
      if (voies.length <= 1) return 2;
      if (voies.length === 2) return idx === 0 ? 1 : 3;
      return 1 + Math.round(idx * 2 / (voies.length - 1));
    }
    var etages = [];
    for (var d = maxD; d >= 1; d--) {
      var items = entries.filter(function (e) { return prof[e.id] === d; }).map(function (e) { return { e: e, depth: d, col: colonne(e) }; });
      items.sort(function (a, b) { return a.col - b.col; });
      etages.push({ depth: d, items: items });
    }
    return { etages: etages, profondeurs: prof, voies: voies, maxDepth: maxD };
  }
  function entreeParchemin(type, id) {
    if (type === 'port') { var n = savoirPortById(id); return n ? { type: 'port', id: id, node: n } : null; }
    var nc = noeudById(id);
    return nc ? { type: 'classe', id: id, node: nc } : null;
  }
  function dependantsApprisParchemin(type, id) {
    if (type === 'port') return SAVOIRS_PORT.filter(function (x) { return savoirPortAppris(x) && (x.prereq || []).indexOf(id) !== -1; }).map(function (x) { return x.nom; });
    return noeudsClasse().filter(function (x) { return x.appris && (x.prerequis || []).indexOf(id) !== -1; }).map(function (x) { return x.nom; });
  }
  function etatArbreTxt(etat) {
    return etat === 'appris' ? 'Appris' : etat === 'verrouille' ? 'Verrouillé' : etat === 'insuffisant' ? 'Disponible · points insuffisants' : 'Disponible';
  }
  function etatArbreIcone(etat) {
    return etat === 'appris' ? 'check' : etat === 'verrouille' ? 'lock' : 'spark';
  }
  function retirerSavoirPort(id) {
    var n = savoirPortById(id);
    if (!n || !savoirPortAppris(n)) return { ok: false, fb: fbErr('Aucun point posé sur ce savoir.') };
    var deps = SAVOIRS_PORT.filter(function (x) { return savoirPortAppris(x) && (x.prereq || []).indexOf(id) !== -1; });
    if (deps.length) return { ok: false, fb: fbErr('Requis pour : ' + deps.map(function (x) { return x.nom; }).join(', ') + '.') };
    if (hotePresent()) {
      if (!envoyer('skill.reset', { skillId: id })) return { ok: false, fb: fbErr('Serveur indisponible — retrait impossible.') };
      return { ok: true, enAttente: true, fb: fbAttente('Retrait demandé — en attente du serveur.') };
    }
    S.p.pointsCompetences = (Number(S.p.pointsCompetences) || 0) + n.cost;
    delete M.e3.portAppris[id];
    envoyer('skill.reset', { skillId: id });
    return { ok: true, fb: fbOk('Point retiré — savoir « ' + n.nom + ' » désappris.', 'RETIRÉ') };
  }
  function retirerNoeudClasse(id) {
    var n = noeudById(id);
    if (!n || !n.appris) return { ok: false, fb: fbErr('Aucun point posé sur ce talent.') };
    var deps = noeudsClasse().filter(function (x) { return x.appris && (x.prerequis || []).indexOf(id) !== -1; });
    if (deps.length) return { ok: false, fb: fbErr('Requis pour : ' + deps.map(function (x) { return x.nom; }).join(', ') + '.') };
    if (hotePresent()) {
      if (!envoyer('skill.reset', { skillId: id })) return { ok: false, fb: fbErr('Serveur indisponible — retrait impossible.') };
      return { ok: true, enAttente: true, fb: fbAttente('Retrait demandé — en attente du serveur.') };
    }
    S.p.pointsClasse = (Number(S.p.pointsClasse) || 0) + n.cost;
    n.appris = false;
    envoyer('skill.reset', { skillId: n.id });
    return { ok: true, fb: fbOk('Point retiré — talent « ' + n.nom + ' » désappris.', 'RETIRÉ') };
  }
  function raisonParchemin(info) {
    if (info.etat === 'appris') {
      var deps = dependantsApprisParchemin(info.type, info.id);
      if (deps.length) return 'Requis pour : ' + deps.join(', ') + '.';
      return 'Point posé — vous pouvez le retirer pour récupérer ' + info.cout + ' point' + (info.cout > 1 ? 's' : '') + '.';
    }
    if (info.etat === 'verrouille') {
      var manque = manquantsPrereqCompetence(info);
      return 'Prérequis : ' + (manque.join(', ') || '—') + '.';
    }
    if (info.etat === 'insuffisant') {
      var pts = info.type === 'port' ? S.p.pointsCompetences : S.p.pointsClasse;
      var m = Math.max(1, info.cout - (Number(pts) || 0));
      return 'Points insuffisants — il manque ' + m + ' point' + (m > 1 ? 's' : '') + '.';
    }
    return 'Prêt à débloquer — coût : ' + info.coutTxt + '.';
  }
  function majPointsParchemin() {
    if (!parchemin.pointsComp) return;
    parchemin.pointsComp.textContent = 'Points de compétence : ' + fmt(S.p.pointsCompetences || 0);
    parchemin.pointsClasse.textContent = 'Points de classe : ' + fmt(S.p.pointsClasse || 0);
  }
  function majBoutonsCategoriesParchemin() {
    if (!parchemin.catBtns) return;
    Object.keys(parchemin.catBtns).forEach(function (cat) {
      var b = parchemin.catBtns[cat];
      var actif = parchemin.categorie === cat;
      b.setAttribute('aria-pressed', actif ? 'true' : 'false');
      b.classList.toggle('jv2-a3-categorie--actif', actif);
    });
  }
  function noeudArbreA3(type, n, place) {
    place = place || { depth: 1, col: 2 };
    var etat = type === 'port' ? etatSavoirPort(n) : etatNoeud(n);
    var eff = effetCle(type === 'port' ? n.eff : n.effet);
    var coutTxt = 'Coût : ' + n.cost + (n.cost > 1 ? ' points' : ' point');
    var etatTxt = etatArbreTxt(etat);
    var rangTxt = PORT_ROMANS[n.row - 1] || String(n.row);
    var zoneTxt = type === 'port' ? ((BRANCHES_PORT[n.branch] || {}).nom || n.branch) : 'Talent de classe';
    var selected = !!(parchemin.noeudSel && parchemin.noeudSel.id === n.id);
    var cls = 'jv2-a3-noeud jv2-a3-noeud--' + type + ' jv2-a3-noeud--' + etat + ' jv2-a3-noeud--col-' + place.col + (selected ? ' jv2-a3-noeud--sel' : '') + (parchemin.allume === n.id ? ' jv2-a3-noeud--allume' : '') + (parchemin.retire === n.id ? ' jv2-a3-noeud--retire' : '');
    var label = (type === 'port' ? 'Savoir du port — ' + zoneTxt : 'Talent de classe') + ' — rang ' + rangTxt + ' — ' + n.nom + ' — ' + eff + ' — ' + coutTxt.toLowerCase() + ' — ' + etatTxt;
    var b = el('button', { class: cls, type: 'button', 'aria-pressed': selected ? 'true' : 'false', data: { fkey: 'a3-noeud-' + n.id, noeud: n.id, niveau: String(place.depth), colonne: String(place.col) }, 'aria-label': label },
      el('span', { class: 'jv2-a3-noeud-tete' },
        el('span', { class: 'jv2-a3-noeud-nom', text: n.nom }),
        el('span', { class: 'jv2-a3-noeud-rang', 'aria-hidden': 'true', text: rangTxt })),
      el('span', { class: 'jv2-a3-noeud-effet', text: eff }),
      el('span', { class: 'jv2-a3-noeud-pied' },
        el('span', { class: 'jv2-a3-noeud-cout', text: coutTxt }),
        el('span', { class: 'jv2-a3-noeud-etat' },
          el('span', { class: 'jv2-a3-noeud-etat-ic', 'aria-hidden': 'true' }, icon(etatArbreIcone(etat))),
          el('span', { text: etatTxt }))));
    var info = { type: type, id: n.id, node: n, etat: etat, etatTxt: etatTxt, el: b, depth: place.depth, col: place.col };
    b.addEventListener('click', function () { selectionnerNoeudParchemin(info.type, info.id); });
    parchemin.nodes[n.id] = info;
    return b;
  }
  function remplirFicheParchemin() {
    var fiche = parchemin.fiche;
    if (!fiche) return;
    fiche.textContent = '';
    var sel = parchemin.noeudSel;
    var info = sel ? competenceInfo(sel.type, sel.id) : null;
    if (!info) { fiche.removeAttribute('aria-labelledby'); fiche.setAttribute('aria-label', 'Fiche du nœud sélectionné'); fiche.appendChild(vide('Sélectionnez un nœud pour voir sa fiche.')); return; }
    var etatTxt = etatArbreTxt(info.etat);
    var deps = dependantsApprisParchemin(info.type, info.id);
    var peutDebloquer = info.etat === 'possible';
    var peutRetirer = info.etat === 'appris' && deps.length === 0;
    fiche.setAttribute('aria-labelledby', 'jv2-a3-fiche-titre');
    fiche.appendChild(el('header', { class: 'jv2-a3-fiche-tete' },
      el('p', { class: 'jv-rubrique-label', text: (info.type === 'port' ? 'Savoir du port' : 'Talent de classe') + ' · rang ' + (PORT_ROMANS[info.node.row - 1] || info.node.row) }),
      el('h4', { class: 'jv2-a3-fiche-titre', id: 'jv2-a3-fiche-titre', text: info.node.nom }),
      el('div', { class: 'jv-fiche-meta' },
        el('span', { class: 'jv-tag ' + (info.etat === 'appris' ? 'jv-tag--suivi' : 'jv-tag--etat'), text: etatTxt }),
        el('span', { class: 'jv-tag jv-tag--acc', text: info.type === 'port' ? ((BRANCHES_PORT[info.node.branch] || {}).nom || info.node.branch) : (info.branche || 'Classe') }))));
    fiche.appendChild(el('p', { class: 'jv2-a3-fiche-desc', text: info.desc || '—' }));
    var dl = el('dl', { class: 'jv-fiche-stats jv2-a3-fiche-stats' });
    ajouterLigneDL(dl, 'Effet', info.effet || '—');
    ajouterLigneDL(dl, 'Coût', info.coutTxt);
    ajouterLigneDL(dl, 'Prérequis', nomsPrereqCompetence(info));
    ajouterLigneDL(dl, 'État', etatTxt);
    fiche.appendChild(dl);
    fiche.appendChild(el('p', { class: 'jv2-a3-fiche-raison' + (deps.length && info.etat === 'appris' ? ' jv2-a3-fiche-raison--alerte' : ''), text: raisonParchemin(info) }));
    fiche.appendChild(el('div', { class: 'jv2-a3-fiche-actions' },
      btn('Débloquer', { variante: 'dore', icon: 'plus', fkey: 'a3-act-debloquer', disabled: !peutDebloquer, adisabled: !peutDebloquer ? true : null, aria: 'Débloquer — ' + info.node.nom, click: uiDebloquerParchemin }),
      btn('Retirer', { icon: 'close', fkey: 'a3-act-retirer', disabled: !peutRetirer, adisabled: !peutRetirer ? true : null, aria: 'Retirer le point — ' + info.node.nom, click: uiRetirerParchemin })));
    var fbAct = retour(M.e3.fb);
    if (fbAct) fiche.appendChild(fbAct);
  }
  function construireEcranParchemin() {
    var cat = parchemin.categorie;
    var entries = entreesCategorieParchemin(cat);
    if (!parchemin.noeudSel || !entries.some(function (e) { return e.id === parchemin.noeudSel.id; })) {
      parchemin.noeudSel = entries.length ? { type: entries[0].type, id: entries[0].id } : null;
    }
    parchemin.nodes = {};
    parchemin.fleches = {};
    var ecran = el('div', { class: 'jv2-a3-ecran jv2-a3-ecran--' + cat });
    var zone = el('div', { class: 'jv2-a3-zone' });
    var br = cat === 'talents' ? null : (BRANCHES_PORT[cat] || {});
    var titre = libelleCategorieParchemin(cat);
    var layout = calculerArbreParchemin(entries);
    var sous = cat === 'talents'
      ? (((classeActive() && classeActive().nom) || 'Classe') + ' · ' + entries.length + ' talents — racine et ' + layout.voies.length + ' branches (arbre de démonstration)')
      : ((br.hint || '') + ' · racine et ' + layout.voies.length + ' branches (arbre de démonstration)');
    zone.appendChild(el('header', { class: 'jv2-a3-ecran-tete' },
      el('p', { class: 'jv2-a3-ecran-surtitre', text: cat === 'talents' ? 'Écran de classe' : 'Arbre du port' }),
      el('h3', { class: 'jv2-a3-ecran-titre', text: titre }),
      el('p', { class: 'jv2-a3-ecran-sous', text: sous })));
    var arbre = el('div', { class: 'jv2-a3-arbre jv2-a3-arbre--ramifie', role: 'group', 'aria-label': titre + ' — arbre ramifié : racine et ' + layout.voies.length + ' branches, ' + entries.length + ' nœuds' });
    var svg = svgEl('svg', { class: 'jv2-a3-liens', 'aria-hidden': 'true' });
    arbre.appendChild(svg);
    layout.etages.forEach(function (etage) {
      var rangee = el('div', { class: 'jv2-a3-etage', data: { etage: String(etage.depth) } });
      etage.items.forEach(function (it) {
        rangee.appendChild(noeudArbreA3(it.e.type, it.e.node, { depth: it.depth, col: it.col }));
      });
      arbre.appendChild(rangee);
    });
    zone.appendChild(arbre);
    ecran.appendChild(zone);
    var fiche = el('aside', { class: 'jv2-a3-fiche', 'aria-label': 'Fiche du nœud sélectionné' });
    ecran.appendChild(fiche);
    parchemin.arbre = arbre;
    parchemin.svg = svg;
    parchemin.fiche = fiche;
    parchemin.layout = layout;
    remplirFicheParchemin();
    return ecran;
  }
  function dessinerLiensParchemin() {
    if (!parchemin.arbre || !parchemin.svg || !parchemin.nodes) return;
    var svg = parchemin.svg;
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    var wr = parchemin.arbre.getBoundingClientRect();
    var w = parchemin.arbre.offsetWidth || 1, h = parchemin.arbre.offsetHeight || 1;
    var echelle = (w > 0 && wr.width > 0) ? (wr.width / w) : 1;
    if (!isFinite(echelle) || echelle <= 0) echelle = 1;
    svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
    svg.setAttribute('width', String(w));
    svg.setAttribute('height', String(h));
    var entries = entreesCategorieParchemin(parchemin.categorie);
    parchemin.fleches = {};
    function ajouterLien(src, dst) {
      if (!src || !dst) return;
      var a = src.el.getBoundingClientRect(), b = dst.el.getBoundingClientRect();
      if (!a.width || !b.width) return;
      var actif = src.etat === 'appris';
      var x1 = (a.left + a.width / 2 - wr.left) / echelle;
      var y1 = (a.top - wr.top) / echelle;
      var x2 = (b.left + b.width / 2 - wr.left) / echelle;
      var y2 = (b.bottom - wr.top) / echelle;
      var dy = Math.max(16, Math.min(76, Math.abs(y1 - y2) * 0.45));
      var d = 'M ' + x1.toFixed(1) + ' ' + (y1 - 2).toFixed(1) + ' C ' + x1.toFixed(1) + ' ' + (y1 - dy).toFixed(1) + ', ' + x2.toFixed(1) + ' ' + (y2 + dy).toFixed(1) + ', ' + x2.toFixed(1) + ' ' + (y2 + 10).toFixed(1);
      var line = svgEl('path', { d: d, class: 'jv2-a3-lien' + (actif ? ' jv2-a3-lien--actif' : '') });
      var head = svgEl('polygon', { points: x2.toFixed(1) + ',' + (y2 + 1).toFixed(1) + ' ' + (x2 - 5.5).toFixed(1) + ',' + (y2 + 10).toFixed(1) + ' ' + (x2 + 5.5).toFixed(1) + ',' + (y2 + 10).toFixed(1), class: 'jv2-a3-fleche' + (actif ? ' jv2-a3-fleche--actif' : '') });
      svg.appendChild(line);
      svg.appendChild(head);
      if (!parchemin.fleches[src.id]) parchemin.fleches[src.id] = [];
      parchemin.fleches[src.id].push({ line: line, head: head, dst: dst.id });
    }
    entries.forEach(function (en) {
      prereqsEntreeParchemin(en).forEach(function (pid) {
        var src = parchemin.nodes[pid], dst = parchemin.nodes[en.id];
        if (src && dst) ajouterLien(src, dst);
      });
    });
    parchemin.fleches._count = (svg.querySelectorAll ? svg.querySelectorAll('.jv2-a3-lien').length : 0);
  }
  function focusNoeudParchemin(id) {
    if (!parchemin.nodes || !parchemin.nodes[id]) return;
    var b = parchemin.nodes[id].el;
    if (b && b.focus) { try { b.focus({ preventScroll: true }); } catch (e0) { b.focus(); } }
  }
  function animationParcheminPossible() { return !S.capture && !mouvementReduit(); }
  function arreterAnimParchemin() {
    if (parchemin.anim) { try { W.cancelAnimationFrame(parchemin.anim); } catch (e0) { /* ignore */ } parchemin.anim = 0; }
  }
  function animerParchemin(duree, tick) {
    arreterAnimParchemin();
    if (!animationParcheminPossible()) { try { tick(1); } catch (e1) { /* ignore */ } return; }
    var t0 = (W.performance && W.performance.now) ? W.performance.now() : Date.now();
    function pas(maintenant) {
      if (!parchemin.ouvert) { parchemin.anim = 0; return; }
      var now = maintenant || ((W.performance && W.performance.now) ? W.performance.now() : Date.now());
      var p = Math.max(0, Math.min(1, (now - t0) / Math.max(1, duree)));
      try { tick(p); } catch (e2) { /* ignore */ }
      if (p < 1) parchemin.anim = W.requestAnimationFrame(pas);
      else parchemin.anim = 0;
    }
    parchemin.anim = W.requestAnimationFrame(pas);
  }
  function animerTransitionParchemin(nouvel) {
    if (!parchemin.scene) return;
    if (parchemin.voile && parchemin.voile.parentNode) parchemin.voile.parentNode.removeChild(parchemin.voile);
    var voile = el('div', { class: 'jv2-a3-voile', 'aria-hidden': 'true' });
    parchemin.scene.appendChild(voile);
    parchemin.voile = voile;
    nouvel.style.transform = 'translateX(34px)';
    nouvel.style.opacity = '.2';
    animerParchemin(380, function (p) {
      var e = 1 - Math.pow(1 - p, 3);
      nouvel.style.transform = 'translateX(' + ((1 - e) * 34).toFixed(1) + 'px)';
      nouvel.style.opacity = (0.2 + 0.8 * e).toFixed(2);
      voile.style.transform = 'translateX(' + ((e * 120) - 20).toFixed(1) + '%)';
      voile.style.opacity = (Math.sin(Math.PI * p) * 0.9).toFixed(2);
      if (p >= 1) {
        nouvel.style.removeProperty('transform');
        nouvel.style.removeProperty('opacity');
        if (voile.parentNode) voile.parentNode.removeChild(voile);
        if (parchemin.voile === voile) parchemin.voile = null;
      }
    });
  }
  function rafraichirEcranParchemin() {
    if (!parchemin.ouvert || !parchemin.scene) return;
    var ancien = parchemin.ecran;
    var nouveau = construireEcranParchemin();
    if (ancien && ancien.parentNode) ancien.parentNode.replaceChild(nouveau, ancien);
    else parchemin.scene.appendChild(nouveau);
    parchemin.ecran = nouveau;
    dessinerLiensParchemin();
    majPointsParchemin();
  }
  function rafraichirParchemin() { rafraichirEcranParchemin(); }
  function selectionnerNoeudParchemin(type, id, opts) {
    opts = opts || {};
    var e = entreeParchemin(type, id);
    if (!e) return;
    var cat = type === 'port' ? e.node.branch : 'talents';
    if (parchemin.categorie !== cat) {
      parchemin.categorie = cat;
      majBoutonsCategoriesParchemin();
      parchemin.noeudSel = { type: type, id: id };
      rafraichirEcranParchemin();
      if (parchemin.scene) parchemin.scene.scrollTop = 0;
    } else {
      parchemin.noeudSel = { type: type, id: id };
      Object.keys(parchemin.nodes || {}).forEach(function (nid) {
        var info = parchemin.nodes[nid];
        if (!info || !info.el) return;
        var sel = nid === id;
        info.el.setAttribute('aria-pressed', sel ? 'true' : 'false');
        info.el.classList.toggle('jv2-a3-noeud--sel', sel);
      });
      remplirFicheParchemin();
    }
    if (opts.focus) focusNoeudParchemin(id);
    if (!opts.silent) {
      var info2 = competenceInfo(type, id);
      if (info2) announce(info2.node.nom + ' — ' + etatArbreTxt(info2.etat) + ' — coût ' + info2.coutTxt + '.');
    }
  }
  function deplacerNoeudParchemin(dir) {
    var entries = entreesCategorieParchemin(parchemin.categorie);
    if (!entries.length) return;
    var actif = D.activeElement && D.activeElement.closest ? D.activeElement.closest('.jv2-a3-noeud') : null;
    var curId = actif ? actif.getAttribute('data-noeud') : (parchemin.noeudSel ? parchemin.noeudSel.id : null);
    var idx = -1;
    entries.forEach(function (e, i) { if (e.id === curId) idx = i; });
    var n = Math.max(0, Math.min(entries.length - 1, (idx === -1 ? 0 : idx) + dir));
    selectionnerNoeudParchemin(entries[n].type, entries[n].id, { focus: true });
  }
  function deplacerCategorieParchemin(dir) {
    var cats = PORT_BRANCHES.concat(['talents']);
    var i = cats.indexOf(parchemin.categorie);
    var n = (i + dir + cats.length) % cats.length;
    changerCategorieParchemin(cats[n]);
    if (parchemin.catBtns && parchemin.catBtns[cats[n]] && parchemin.catBtns[cats[n]].focus) {
      try { parchemin.catBtns[cats[n]].focus({ preventScroll: true }); } catch (e0) { parchemin.catBtns[cats[n]].focus(); }
    }
  }
  function changerCategorieParchemin(cat, opts) {
    opts = opts || {};
    if (!cat || (PORT_BRANCHES.indexOf(cat) === -1 && cat !== 'talents')) return;
    if (!opts.force && parchemin.categorie === cat) return;
    parchemin.categorie = cat;
    if (!opts.keepSel) {
      var entries = entreesCategorieParchemin(cat);
      parchemin.noeudSel = entries.length ? { type: entries[0].type, id: entries[0].id } : null;
    }
    if (!opts.initial) { parchemin.allume = null; parchemin.retire = null; parchemin.transitionMi = false; }
    majBoutonsCategoriesParchemin();
    var nouvel = construireEcranParchemin();
    var ancien = parchemin.ecran;
    if (ancien && ancien.parentNode) ancien.parentNode.replaceChild(nouvel, ancien);
    else if (parchemin.scene) parchemin.scene.appendChild(nouvel);
    parchemin.ecran = nouvel;
    dessinerLiensParchemin();
    if (parchemin.scene) parchemin.scene.scrollTop = 0;
    if (opts.mi) {
      parchemin.transitionMi = true;
      if (parchemin.voile && parchemin.voile.parentNode) parchemin.voile.parentNode.removeChild(parchemin.voile);
      var voileMi = el('div', { class: 'jv2-a3-voile', 'aria-hidden': 'true' });
      voileMi.style.transform = 'translateX(24%)';
      voileMi.style.opacity = '.55';
      parchemin.scene.appendChild(voileMi);
      parchemin.voile = voileMi;
      nouvel.style.transform = 'translateX(22px)';
      nouvel.style.opacity = '.55';
    } else if (animationParcheminPossible()) {
      animerTransitionParchemin(nouvel);
    }
    announce('Catégorie : ' + libelleCategorieParchemin(cat) + '.');
  }
  function uiDebloquerParchemin() {
    var sel = parchemin.noeudSel;
    if (!sel) return;
    var r;
    if (sel.type === 'port') { M.e3.portSel = sel.id; M.e3.onglet = 'port'; r = apprendreSavoirPort(sel.id); }
    else { M.e3.sel = sel.id; M.e3.onglet = 'classes'; r = apprendreNoeudSel(); }
    setFb('e3', r.fb);
    M.e3.stamp = r.ok ? r.fb.stamp : null;
    if (!r.ok) { rafraichirEcranParchemin(); focusNoeudParchemin(sel.id); return; }
    parchemin.pageStale = true;
    parchemin.retire = null;
    rafraichirEcranParchemin();
    focusNoeudParchemin(sel.id);
    var nodeEl = parchemin.nodes[sel.id] ? parchemin.nodes[sel.id].el : null;
    var fleches = (parchemin.fleches[sel.id] || []).slice();
    var ptsEl = sel.type === 'port' ? parchemin.pointsComp : parchemin.pointsClasse;
    if (animationParcheminPossible()) {
      if (nodeEl) { nodeEl.classList.add('jv2-a3-noeud--allume'); nodeEl.style.setProperty('--lueur', '0'); }
      if (ptsEl) { ptsEl.classList.add('jv2-a3-points--flash'); ptsEl.style.setProperty('--flash', '0'); }
      var arcs = fleches.map(function (f) {
        var len = f.line.getTotalLength ? f.line.getTotalLength() : 120;
        f.line.style.strokeDasharray = len + 'px';
        f.line.style.strokeDashoffset = len + 'px';
        f.head.style.opacity = '0';
        return { f: f, len: len };
      });
      animerParchemin(700, function (p) {
        var s = Math.sin(Math.PI * p);
        if (nodeEl) nodeEl.style.setProperty('--lueur', (0.25 + 0.75 * s).toFixed(2));
        if (ptsEl) ptsEl.style.setProperty('--flash', s.toFixed(2));
        arcs.forEach(function (o) {
          var e = Math.max(0, Math.min(1, p / 0.55));
          o.f.line.style.strokeDashoffset = (o.len * (1 - e)).toFixed(1) + 'px';
          o.f.head.style.opacity = String(Math.max(0, Math.min(1, (p - 0.35) / 0.35)));
        });
        if (p >= 1) {
          if (nodeEl) { nodeEl.classList.remove('jv2-a3-noeud--allume'); nodeEl.style.removeProperty('--lueur'); }
          if (ptsEl) { ptsEl.classList.remove('jv2-a3-points--flash'); ptsEl.style.removeProperty('--flash'); }
          arcs.forEach(function (o) { o.f.line.style.removeProperty('stroke-dasharray'); o.f.line.style.removeProperty('stroke-dashoffset'); o.f.head.style.removeProperty('opacity'); });
        }
      });
    }
  }
  function uiRetirerParchemin() {
    var sel = parchemin.noeudSel;
    if (!sel) return;
    var info = competenceInfo(sel.type, sel.id);
    if (!info) return;
    var deps = dependantsApprisParchemin(sel.type, sel.id);
    if (info.etat !== 'appris' || deps.length) return;
    var r = sel.type === 'port' ? retirerSavoirPort(sel.id) : retirerNoeudClasse(sel.id);
    setFb('e3', r.fb);
    M.e3.stamp = r.ok ? r.fb.stamp : null;
    if (!r.ok) { rafraichirEcranParchemin(); focusNoeudParchemin(sel.id); return; }
    parchemin.pageStale = true;
    parchemin.allume = null;
    rafraichirEcranParchemin();
    focusNoeudParchemin(sel.id);
    var nodeEl = parchemin.nodes[sel.id] ? parchemin.nodes[sel.id].el : null;
    var fleches = (parchemin.fleches[sel.id] || []).slice();
    var ptsEl = sel.type === 'port' ? parchemin.pointsComp : parchemin.pointsClasse;
    if (animationParcheminPossible()) {
      if (nodeEl) {
        nodeEl.classList.add('jv2-a3-noeud--allume');
        nodeEl.style.setProperty('--lueur', '1');
        nodeEl.style.filter = 'grayscale(0)';
      }
      if (ptsEl) { ptsEl.classList.add('jv2-a3-points--flash'); ptsEl.style.setProperty('--flash', '0'); }
      fleches.forEach(function (f) { f.line.style.opacity = '1'; f.head.style.opacity = '1'; });
      animerParchemin(650, function (p) {
        var s = Math.sin(Math.PI * p);
        if (nodeEl) {
          nodeEl.style.setProperty('--lueur', (1 - p).toFixed(2));
          nodeEl.style.filter = 'grayscale(' + (p * 0.6).toFixed(2) + ')';
        }
        if (ptsEl) ptsEl.style.setProperty('--flash', s.toFixed(2));
        var o = 1 - 0.65 * Math.min(1, p * 1.8);
        fleches.forEach(function (f) { f.line.style.opacity = o.toFixed(2); f.head.style.opacity = o.toFixed(2); });
        if (p >= 1) {
          if (nodeEl) { nodeEl.classList.remove('jv2-a3-noeud--allume'); nodeEl.style.removeProperty('--lueur'); nodeEl.style.removeProperty('filter'); }
          if (ptsEl) { ptsEl.classList.remove('jv2-a3-points--flash'); ptsEl.style.removeProperty('--flash'); }
          fleches.forEach(function (f) { f.line.style.removeProperty('opacity'); f.head.style.removeProperty('opacity'); });
        }
      });
    }
  }
  function preparerEtatInitialParchemin() {
    var cat = S.parcheminCategorie;
    var idSel = S.parcheminNoeud;
    if (idSel) {
      var np = savoirPortById(idSel);
      var nc = !np ? noeudById(idSel) : null;
      if (np) cat = np.branch; else if (nc) cat = 'talents';
    }
    if (!cat || (PORT_BRANCHES.indexOf(cat) === -1 && cat !== 'talents')) cat = PORT_BRANCHES[0];
    var entries = entreesCategorieParchemin(cat);
    if (!idSel || !entries.some(function (e) { return e.id === idSel; })) idSel = entries.length ? entries[0].id : null;
    var typeSel = cat === 'talents' ? 'classe' : 'port';
    parchemin.categorie = cat;
    parchemin.noeudSel = idSel ? { type: typeSel, id: idSel } : null;
    parchemin.allume = null; parchemin.retire = null; parchemin.transitionMi = S.parcheminTransition === 'mi';
    if (S.parcheminPoint === 'pose' && idSel) {
      if (typeSel === 'port') { if (!savoirPortAppris(savoirPortById(idSel))) { var r1 = apprendreSavoirPort(idSel); if (r1.ok) M.e3.fb = r1.fb; } }
      else { var ncl = noeudById(idSel); if (ncl && !ncl.appris) { M.e3.sel = idSel; M.e3.onglet = 'classes'; var r2 = apprendreNoeudSel(); if (r2.ok) M.e3.fb = r2.fb; } }
      parchemin.allume = idSel;
      parchemin.pageStale = true;
    } else if (S.parcheminPoint === 'retire' && idSel) {
      if (typeSel === 'port') { if (!savoirPortAppris(savoirPortById(idSel))) apprendreSavoirPort(idSel); retirerSavoirPort(idSel); }
      else { var ncl2 = noeudById(idSel); if (ncl2 && !ncl2.appris) { M.e3.sel = idSel; M.e3.onglet = 'classes'; apprendreNoeudSel(); } retirerNoeudClasse(idSel); }
      parchemin.retire = idSel;
    }
    return { categorie: cat, mi: parchemin.transitionMi };
  }
  function fermerParchemin(rendreFocus, sansAnim) {
    if (!parchemin.ouvert) return;
    var root = parchemin.root, cadre = parchemin.cadre, retour = parchemin.retourFocus;
    parchemin.ouvert = false;
    arreterAnimParchemin();
    if (parchemin.resize) { try { W.removeEventListener('resize', parchemin.resize); } catch (e0) { /* ignore */ } parchemin.resize = null; }
    restaurerFondModal(root);
    HTML.removeAttribute('data-parchemin');
    var fini = function () {
      if (root && root.parentNode) root.parentNode.removeChild(root);
      if (parchemin.root === root) {
        parchemin.root = null; parchemin.cadre = null; parchemin.scene = null; parchemin.ecran = null; parchemin.monde = null;
        parchemin.svg = null; parchemin.arbre = null; parchemin.fiche = null; parchemin.nodes = null; parchemin.fleches = null;
        parchemin.catBtns = null; parchemin.pointsComp = null; parchemin.pointsClasse = null; parchemin.voile = null; parchemin.layout = null;
      }
      if (parchemin.pageStale) { parchemin.pageStale = false; refresh(false, []); }
      if (rendreFocus) {
        var cible = retour && D.contains(retour) && retour.focus ? retour : null;
        if (!cible) cible = D.querySelector('[data-fkey="e3-parchemin"]');
        if (cible && cible.focus) { try { cible.focus({ preventScroll: true }); } catch (e2) { cible.focus(); } }
      }
    };
    if (!sansAnim && !mouvementReduit() && !S.capture && root && root.animate && cadre && cadre.animate) {
      var fait = false;
      var once = function () { if (fait) return; fait = true; fini(); };
      try {
        root.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, fill: 'both' });
        var a2 = cadre.animate([{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(.98)' }], { duration: 190, easing: 'cubic-bezier(.3,.05,.3,1)', fill: 'both' });
        a2.onfinish = once;
        W.setTimeout(once, 270);
      } catch (e3) { once(); }
    } else fini();
  }
  function ouvrirParchemin(sujet, opts) {
    opts = opts || {};
    if (parchemin.ouvert || !refs || !refs.root) return;
    if (parchemin.root && parchemin.root.parentNode) { try { parchemin.root.parentNode.removeChild(parchemin.root); } catch (eOld) { /* ignore */ } }
    parchemin.root = null;
    var act = D.activeElement;
    parchemin.retourFocus = (!opts.depuisBoot && act && act !== D.body && act.focus && act.getAttribute) ? act : null;
    var root = el('div', { class: 'jv2-parchemin', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'jv2-parchemin-titre' });
    var fond = el('div', { class: 'jv2-parchemin-fond', 'aria-hidden': 'true' });
    var cadre = el('div', { class: 'jv2-parchemin-cadre' });
    var bFermer = el('button', { class: 'jv2-parchemin-btn jv2-parchemin-fermer', type: 'button', data: { fkey: 'parchemin-fermer' }, 'aria-label': 'Fermer le parchemin (Échap)', title: 'Fermer (Échap)', text: '×' });
    var pointsComp = el('span', { class: 'jv2-a3-points-val' });
    var pointsClasse = el('span', { class: 'jv2-a3-points-val' });
    var points = el('div', { class: 'jv2-a3-points' }, pointsComp, pointsClasse);
    var tete = el('header', { class: 'jv2-parchemin-tete' },
      el('div', { class: 'jv2-parchemin-titres' },
        el('p', { class: 'jv2-parchemin-surtitre' }, 'Parchemin A3 · arbre complet ', el('span', { class: 'jv2-a3-demo', text: 'Arbre de démonstration' })),
        el('h2', { class: 'jv2-parchemin-titre', id: 'jv2-parchemin-titre', text: 'Arbre de compétences — Savoirs du port & Talents de classe' }),
        el('p', { class: 'jv2-parchemin-sous', text: '5 arbres ramifiés (racine + 2 branches de 3 nœuds) + un écran Talents de classe · choisissez un nœud pour sa fiche.' })),
      el('div', { class: 'jv2-parchemin-outils' }, points, bFermer));
    var cats = PORT_BRANCHES.concat(['talents']);
    var barreCats = el('nav', { class: 'jv2-a3-categories', role: 'group', 'aria-label': 'Catégories de l’arbre' });
    parchemin.catBtns = {};
    cats.forEach(function (cat, idx) {
      var lib = libelleCategorieParchemin(cat);
      var b = el('button', { class: 'jv2-a3-categorie', type: 'button', 'aria-pressed': 'false', data: { fkey: 'parchemin-cat-' + cat }, title: (idx < 5 ? 'Raccourci ' + (idx + 1) : 'Talents de classe'), text: lib });
      b.addEventListener('click', function () { changerCategorieParchemin(cat); });
      parchemin.catBtns[cat] = b;
      barreCats.appendChild(b);
    });
    var scene = el('div', { class: 'jv2-parchemin-scene' });
    var legende = el('footer', { class: 'jv2-parchemin-legende', 'aria-label': 'Légende des états' },
      el('span', { class: 'jv2-a3-legende-item' }, el('span', { class: 'jv2-a3-legende-pastille jv2-a3-legende-pastille--appris', 'aria-hidden': 'true' }), 'Appris'),
      el('span', { class: 'jv2-a3-legende-item' }, el('span', { class: 'jv2-a3-legende-pastille jv2-a3-legende-pastille--possible', 'aria-hidden': 'true' }), 'Disponible'),
      el('span', { class: 'jv2-a3-legende-item' }, el('span', { class: 'jv2-a3-legende-pastille jv2-a3-legende-pastille--insuffisant', 'aria-hidden': 'true' }), 'Disponible · points insuffisants'),
      el('span', { class: 'jv2-a3-legende-item' }, el('span', { class: 'jv2-a3-legende-pastille jv2-a3-legende-pastille--verrouille', 'aria-hidden': 'true' }), 'Verrouillé'),
      el('span', { class: 'jv2-parchemin-legende-aide', text: 'Coût en points indiqué sur chaque nœud · annonces via la ligne de statut.' }));
    cadre.appendChild(tete);
    cadre.appendChild(barreCats);
    cadre.appendChild(scene);
    cadre.appendChild(legende);
    root.appendChild(fond);
    root.appendChild(cadre);
    refs.root.appendChild(root);
    parchemin.ouvert = true;
    parchemin.root = root; parchemin.cadre = cadre; parchemin.scene = scene;
    parchemin.pointsComp = pointsComp; parchemin.pointsClasse = pointsClasse;
    parchemin.pageStale = false;
    HTML.dataset.parchemin = sujet || 'competences';
    bFermer.addEventListener('click', function () { fermerParchemin(true); });
    fond.addEventListener('click', function () { fermerParchemin(true); });
    parchemin.resize = function () { dessinerLiensParchemin(); };
    W.addEventListener('resize', parchemin.resize);
    var init = preparerEtatInitialParchemin();
    majPointsParchemin();
    changerCategorieParchemin(init.categorie, { force: true, initial: true, keepSel: true, mi: init.mi });
    if (!opts.depuisBoot && !S.capture) { try { bFermer.focus({ preventScroll: true }); } catch (e5) { bFermer.focus(); } }
    masquerFondModal(root);
    if (!mouvementReduit() && !S.capture && !opts.sansAnimation && root.animate && cadre.animate) {
      try {
        root.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, fill: 'both' });
        cadre.animate([{ opacity: 0, transform: 'scale(.97)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 230, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'both' });
      } catch (e6) { /* ignore */ }
    }
    announce('Parchemin ouvert — catégorie ' + libelleCategorieParchemin(init.categorie) + '.');
    son(420);
  }
  function uiOuvrirArbreComplet() {
    ouvrirParchemin('competences');
  }

  /* ── §27 · La Carte de Tideworn (touche M) — hors livre, plein écran ── */
  var REGIONS_CARTE = ['Nivemont — N/NO', 'Sylve Écarlate — NE', 'Le Seuil', 'Val-Aubier — E', 'Landres de Cristal — O', 'Bois Profonds — SO', 'Côte des Brisants — S', 'Pierrefendre — SE'];
  var carte = { ouvert: false, root: null, cadre: null, scene: null, monde: null, legende: null, zoomLabel: null, zoom: 1, x: 0, y: 0, retourFocus: null, anims: [], drag: null, resize: null };
  function appliquerVueCarte() {
    if (!carte.monde) return;
    carte.monde.style.setProperty('transform', 'translate(' + carte.x.toFixed(1) + 'px, ' + carte.y.toFixed(1) + 'px) scale(' + carte.zoom.toFixed(3) + ')');
    if (carte.zoomLabel) carte.zoomLabel.textContent = Math.round(carte.zoom * 100) + ' %';
  }
  function baseCarte() {
    if (!carte.scene || !carte.monde) return { x: 0, y: 0 };
    if (jv2Compact()) return { x: 0, y: 0 };
    var sw = carte.scene.clientWidth, sh = carte.scene.clientHeight;
    var mw = (carte.monde.offsetWidth || 0) * carte.zoom, mh = (carte.monde.offsetHeight || 0) * carte.zoom;
    return { x: Math.round((sw - mw) / 2), y: Math.round((sh - mh) / 2) };
  }
  function zoomCarte(facteur) {
    if (!carte.ouvert) return;
    var z0 = carte.zoom;
    var z1 = Math.max(0.35, Math.min(4, Math.round(z0 * facteur * 100) / 100));
    if (z1 === z0) return;
    var cx = carte.scene ? carte.scene.clientWidth / 2 : 0;
    var cy = carte.scene ? carte.scene.clientHeight / 2 : 0;
    carte.x = cx - (cx - carte.x) * (z1 / z0);
    carte.y = cy - (cy - carte.y) * (z1 / z0);
    carte.zoom = z1;
    appliquerVueCarte();
  }
  function resetVueCarte() {
    if (!carte.ouvert) return;
    carte.zoom = 1;
    var b = baseCarte();
    carte.x = b.x; carte.y = b.y;
    if (carte.scene && jv2Compact()) carte.scene.scrollTop = 0;
    appliquerVueCarte();
  }
  function fermerCarte(rendreFocus, sansAnim) {
    if (!carte.ouvert) return;
    var root = carte.root, cadre = carte.cadre, retour = carte.retourFocus;
    carte.ouvert = false;
    if (carte.resize) { try { W.removeEventListener('resize', carte.resize); } catch (e0) { /* ignore */ } carte.resize = null; }
    carte.anims.forEach(function (a) { try { a.cancel(); } catch (e1) { /* ignore */ } });
    carte.anims = [];
    restaurerFondModal();
    HTML.removeAttribute('data-carte');
    var fini = function () {
      if (root && root.parentNode) root.parentNode.removeChild(root);
      if (carte.root === root) {
        carte.root = null; carte.cadre = null; carte.scene = null; carte.monde = null;
        carte.legende = null; carte.zoomLabel = null; carte.drag = null;
      }
      if (rendreFocus) {
        var cible = retour && retour !== D.body && D.contains(retour) && !(retour.closest && retour.closest('[hidden]')) && retour.focus ? retour : null;
        if (!cible) cible = refs && refs.hintCarte ? refs.hintCarte : null;
        if (cible && cible.focus) { try { cible.focus({ preventScroll: true }); } catch (e2) { cible.focus(); } }
      }
    };
    if (!sansAnim && !mouvementReduit() && !S.capture && root && root.animate && cadre && cadre.animate) {
      var fait = false;
      var once = function () { if (fait) return; fait = true; fini(); };
      try {
        carte.anims.push(root.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, fill: 'both' }));
        var a2 = cadre.animate([{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(.985)' }], { duration: 190, easing: 'cubic-bezier(.3,.05,.3,1)', fill: 'both' });
        a2.onfinish = once;
        carte.anims.push(a2);
        W.setTimeout(once, 270);
      } catch (e3) { once(); }
    } else fini();
    announce('Carte refermée.');
  }
  /* Contenu de la carte (légende + marqueurs) depuis l'état hôte (`hote.carte`) ou repli démo. */
  function construireContenuCarte(monde, legende) {
    if (!monde || !legende) return;
    var anciens = monde.querySelectorAll('.jv2-carte-marqueur');
    for (var i = 0; i < anciens.length; i++) if (anciens[i].parentNode) anciens[i].parentNode.removeChild(anciens[i]);
    legende.textContent = '';
    var hc = (hote && hote.carte) ? hote.carte : null;
    var zones = (hc && Array.isArray(hc.zones)) ? hc.zones : [];
    var noms = zones.length ? zones.map(function (z) { return z.nom; }) : REGIONS_CARTE;
    noms.forEach(function (nom) { legende.appendChild(el('li', { class: 'jv2-carte-region', text: nom })); });
    var pts = [];
    zones.forEach(function (z) {
      if (typeof z.x === 'number' && typeof z.z === 'number') pts.push({ x: z.x, z: z.z, nom: z.nom, joueur: false });
    });
    if (hc && hc.joueur && typeof hc.joueur.x === 'number' && typeof hc.joueur.z === 'number') {
      pts.push({ x: hc.joueur.x, z: hc.joueur.z, nom: 'Vous', joueur: true });
    }
    if (!pts.length) return;
    var minX = pts[0].x, maxX = pts[0].x, minZ = pts[0].z, maxZ = pts[0].z;
    pts.forEach(function (p) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.z < minZ) minZ = p.z;
      if (p.z > maxZ) maxZ = p.z;
    });
    var spanX = maxX - minX, spanZ = maxZ - minZ;
    pts.forEach(function (p) {
      var px = spanX > 0 ? 10 + ((p.x - minX) / spanX) * 80 : 50;
      var pz = spanZ > 0 ? 10 + ((p.z - minZ) / spanZ) * 80 : 50;
      var m = el('span', { class: 'jv2-carte-marqueur' + (p.joueur ? ' jv2-carte-marqueur--joueur' : ''), title: p.nom, 'aria-label': p.nom, text: p.joueur ? '●' : '◆' });
      m.style.setProperty('position', 'absolute');
      m.style.setProperty('left', px.toFixed(1) + '%');
      m.style.setProperty('top', pz.toFixed(1) + '%');
      m.style.setProperty('transform', 'translate(-50%, -50%)');
      m.style.setProperty('font-size', '14px');
      m.style.setProperty('line-height', '1');
      m.style.setProperty('pointer-events', 'none');
      m.style.setProperty('z-index', '2');
      m.style.setProperty('color', p.joueur ? '#6FD3FF' : 'var(--or-clair)');
      m.style.setProperty('text-shadow', '0 1px 4px #000');
      monde.appendChild(m);
    });
  }
  /* Décor SVG inline de la carte (rosace, anneaux, vagues) : léger, sans image bitmap. */
  function decorCarte() {
    var s = svgEl('svg', { class: 'jv2-carte-decor', viewBox: '0 0 960 960', preserveAspectRatio: 'xMidYMid meet', 'aria-hidden': 'true', focusable: 'false' });
    [120, 240, 360, 430].forEach(function (r, idx) {
      s.appendChild(svgEl('circle', { cx: '480', cy: '480', r: String(r), class: 'jv2-carte-anneau' + (idx === 3 ? ' jv2-carte-anneau--pointille' : '') }));
    });
    for (var i = 0; i < 36; i++) {
      var a = (Math.PI * 2 * i) / 36;
      var r1 = i % 9 === 0 ? 360 : 414;
      var r2 = 430;
      s.appendChild(svgEl('line', { x1: (480 + Math.cos(a) * r1).toFixed(1), y1: (480 + Math.sin(a) * r1).toFixed(1), x2: (480 + Math.cos(a) * r2).toFixed(1), y2: (480 + Math.sin(a) * r2).toFixed(1), class: 'jv2-carte-tic' }));
    }
    function pointsEtoile(branches, rLong, rCourt, rotation) {
      var pts = [];
      for (var k = 0; k < branches * 2; k++) {
        var angle = rotation + (Math.PI * k) / branches;
        var r = (k % 2 === 0) ? rLong : rCourt;
        pts.push((480 + Math.cos(angle) * r).toFixed(1) + ',' + (480 + Math.sin(angle) * r).toFixed(1));
      }
      return pts.join(' ');
    }
    s.appendChild(svgEl('polygon', { points: pointsEtoile(4, 300, 44, -Math.PI / 2), class: 'jv2-carte-rose' }));
    s.appendChild(svgEl('polygon', { points: pointsEtoile(4, 205, 36, -Math.PI / 4), class: 'jv2-carte-rose' }));
    s.appendChild(svgEl('polygon', { points: pointsEtoile(4, 210, 22, -Math.PI / 2), class: 'jv2-carte-rose jv2-carte-rose--nord' }));
    s.appendChild(svgEl('circle', { cx: '480', cy: '480', r: '22', class: 'jv2-carte-centre' }));
    ['M0 800 C 120 780 180 822 300 802 S 480 782 600 802 S 780 824 960 800',
      'M0 842 C 140 820 220 864 360 842 S 560 820 700 842 S 860 864 960 842',
      'M0 884 C 120 866 200 904 320 884 S 520 866 660 884 S 840 904 960 884',
      'M0 84 C 160 62 280 106 440 84 S 740 62 960 86'].forEach(function (d) {
      s.appendChild(svgEl('path', { d: d, class: 'jv2-carte-vague' }));
    });
    return s;
  }
  function ouvrirCarte(opts) {
    opts = opts || {};
    if (carte.ouvert || !refs || !refs.root) return;
    if (parchemin.ouvert) fermerParchemin(false, true);
    if (carte.root && carte.root.parentNode) { try { carte.root.parentNode.removeChild(carte.root); } catch (eOld) { /* ignore */ } }
    carte.root = null;
    var act = D.activeElement;
    carte.retourFocus = (!opts.depuisBoot && act && act !== D.body && act.focus && act.getAttribute) ? act : null;
    var root = el('div', { class: 'jv2-carte', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'jv2-carte-titre' });
    var bMoins = el('button', { class: 'jv2-carte-btn', type: 'button', data: { fkey: 'carte-moins' }, 'aria-label': 'Zoom arrière', title: 'Zoom arrière', text: '−' });
    var bPlus = el('button', { class: 'jv2-carte-btn', type: 'button', data: { fkey: 'carte-plus' }, 'aria-label': 'Zoom avant', title: 'Zoom avant', text: '+' });
    var bReset = el('button', { class: 'jv2-carte-btn', type: 'button', data: { fkey: 'carte-reset' }, 'aria-label': 'Réinitialiser le zoom et le déplacement', title: 'Réinitialiser (0)', text: '⟲' });
    var zoomLabel = el('span', { class: 'jv2-carte-zoom-val', text: '100 %' });
    var bFermer = el('button', { class: 'jv2-carte-btn jv2-carte-fermer', type: 'button', data: { fkey: 'carte-fermer' }, 'aria-label': 'Fermer la carte (Échap ou M)', title: 'Fermer (Échap / M)', text: '×' });
    var outils = el('div', { class: 'jv2-carte-outils' }, bMoins, zoomLabel, bPlus, bReset, bFermer);
    var tete = el('header', { class: 'jv2-carte-tete' },
      el('div', { class: 'jv2-carte-titres' },
        el('p', { class: 'jv2-carte-surtitre', text: 'Carte · touche M' }),
        el('h2', { class: 'jv2-carte-titre', id: 'jv2-carte-titre', text: 'Carte complète de Tideworn — les sept veilles' }),
        el('p', { class: 'jv2-carte-sous', text: 'Carte annotée du monde.' })),
      outils);
    var scene = el('div', { class: 'jv2-carte-scene' });
    /* Rendu de repli devenu nominal : grille de nuit + décor SVG + marqueurs + légende, sans aucune image. */
    var monde = el('div', { class: 'jv2-carte-monde' });
    monde.appendChild(decorCarte());
    scene.appendChild(monde);
    var legende = el('ul', { class: 'jv2-carte-legende', 'aria-label': 'Régions visibles sur la carte' });
    construireContenuCarte(monde, legende);
    var pied = el('footer', { class: 'jv2-carte-pied' },
      el('span', { class: 'jv2-carte-pied-titre', text: 'Régions' }), legende);
    var cadre = el('div', { class: 'jv2-carte-cadre' }, tete, scene, pied);
    root.appendChild(cadre);
    carte.ouvert = true;
    carte.root = root; carte.cadre = cadre; carte.scene = scene; carte.monde = monde; carte.legende = legende; carte.zoomLabel = zoomLabel;
    carte.zoom = 1; carte.x = 0; carte.y = 0; carte.drag = null;
    HTML.dataset.carte = '1';
    refs.root.appendChild(root);
    bMoins.addEventListener('click', function () { zoomCarte(1 / 1.25); });
    bPlus.addEventListener('click', function () { zoomCarte(1.25); });
    bReset.addEventListener('click', function () { resetVueCarte(); });
    bFermer.addEventListener('click', function () { fermerCarte(true); });
    scene.addEventListener('wheel', function (ev) {
      if (!ev.ctrlKey) return;
      ev.preventDefault();
      zoomCarte(ev.deltaY < 0 ? 1.12 : 1 / 1.12);
    }, { passive: false });
    scene.addEventListener('pointerdown', function (ev) {
      if (ev.button != null && ev.button !== 0) return;
      if (jv2Compact() && ev.pointerType && ev.pointerType !== 'mouse') return;
      carte.drag = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, ox: carte.x, oy: carte.y };
      scene.classList.add('jv2-carte-scene--drag');
      try { scene.setPointerCapture(ev.pointerId); } catch (e4) { /* ignore */ }
    });
    scene.addEventListener('pointermove', function (ev) {
      var d = carte.drag;
      if (!d || ev.pointerId !== d.id) return;
      var zw = facteurZoomEcran();
      carte.x = d.ox + (ev.clientX - d.x) / zw;
      carte.y = d.oy + (ev.clientY - d.y) / zw;
      appliquerVueCarte();
    });
    var finDrag = function () {
      if (!carte.drag) return;
      carte.drag = null;
      scene.classList.remove('jv2-carte-scene--drag');
    };
    scene.addEventListener('pointerup', finDrag);
    scene.addEventListener('pointercancel', finDrag);
    carte.resize = function () { var b = baseCarte(); if (carte.zoom <= 1) { carte.x = b.x; carte.y = b.y; } appliquerVueCarte(); };
    W.addEventListener('resize', carte.resize);
    var b0 = baseCarte();
    carte.x = b0.x; carte.y = b0.y;
    if (!jv2Compact()) {
      var sw0 = scene.clientWidth, sh0 = scene.clientHeight;
      var mw0 = monde.offsetWidth || 1, mh0 = monde.offsetHeight || 1;
      var fit = Math.min(1, (sw0 - 28) / mw0, (sh0 - 28) / mh0);
      if (fit < 0.98) {
        carte.zoom = Math.max(0.35, Math.floor(fit * 100) / 100);
        var bf = baseCarte();
        carte.x = bf.x; carte.y = bf.y;
      }
    }
    appliquerVueCarte();
    if (!opts.depuisBoot && !S.capture) { try { bFermer.focus({ preventScroll: true }); } catch (e5) { bFermer.focus(); } }
    masquerFondModal();
    if (!mouvementReduit() && !S.capture && !opts.sansAnimation && root.animate && cadre.animate) {
      try {
        carte.anims.push(root.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, fill: 'both' }));
        carte.anims.push(cadre.animate([{ opacity: 0, transform: 'scale(.985)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 230, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'both' }));
      } catch (e6) { /* ignore */ }
    }
    announce('Carte ouverte — carte complète de Tideworn. Échap ou M pour fermer.');
    son(440);
  }
  var popupCompetence = { open: false, type: null, id: null, root: null, retourFocus: null, fige: false };
  function effetCle(eff) {
    if (!eff) return '—';
    return String(eff).replace(/\s*\([^)]*\)/g, '').replace(/\s+/g, ' ').trim();
  }
  function competenceEtatTxt(etat) {
    return etat === 'appris' ? 'Appris' : etat === 'verrouille' ? 'Verrouillé' : etat === 'insuffisant' ? 'Points insuffisants' : 'À apprendre';
  }
  function competenceInfo(type, id) {
    if (type === 'port') {
      var n = savoirPortById(id);
      if (!n) return null;
      var etat = etatSavoirPort(n);
      return { type: 'port', id: n.id, node: n, etat: etat, etatTxt: competenceEtatTxt(etat), label: 'Savoir du port', branche: (BRANCHES_PORT[n.branch] || {}).nom || n.branch, desc: n.desc || '', effet: n.eff || '', cout: n.cost, coutTxt: n.cost + ' point' + (n.cost > 1 ? 's' : ''), prereq: n.prereq || [] };
    }
    var nc = noeudById(id);
    if (!nc) return null;
    var e2 = etatNoeud(nc);
    return { type: 'classe', id: nc.id, node: nc, etat: e2, etatTxt: competenceEtatTxt(e2), label: 'Talent de classe', branche: (classeActive() && classeActive().nom) || 'Classe', desc: nc.description || '', effet: nc.effet || '', cout: nc.cost, coutTxt: nc.cost + ' point' + (nc.cost > 1 ? 's' : ''), prereq: nc.prerequis || [], kindFr: nc.kindFr || 'talent' };
  }
  function nomsPrereqCompetence(info) {
    if (!info.prereq.length) return 'Aucun';
    return info.prereq.map(function (pid) { var pn = info.type === 'port' ? savoirPortById(pid) : noeudById(pid); return pn ? pn.nom : pid; }).join(', ');
  }
  function manquantsPrereqCompetence(info) {
    var ids = info.type === 'port' ? prereqPortManquants(info.node) : prereqManquants(info.node);
    return ids.map(function (pid) { var pn = info.type === 'port' ? savoirPortById(pid) : noeudById(pid); return pn ? pn.nom : pid; });
  }
  function raisonCompetence(info) {
    if (info.etat === 'appris') return 'Compétence déjà apprise.';
    if (info.etat === 'verrouille') {
      var noms = manquantsPrereqCompetence(info);
      return 'Prérequis : ' + (noms.length ? noms.join(', ') : 'à compléter') + '.';
    }
    if (info.etat === 'insuffisant') {
      var pts = info.type === 'port' ? S.p.pointsCompetences : S.p.pointsClasse;
      var manque = Math.max(1, info.cout - (Number(pts) || 0));
      return 'Points insuffisants — il manque ' + manque + ' point' + (manque > 1 ? 's' : '') + '.';
    }
    return '';
  }
  function remplirPopupCompetence(cadre, type, id, focusFk) {
    cadre.textContent = '';
    var info = competenceInfo(type, id);
    if (!info) return;
    var fermer = el('button', { class: 'jv-competence-popup-fermer', type: 'button', 'aria-label': 'Fermer la compétence (Échap)', title: 'Fermer (Échap)', data: { fkey: 'e3-popup-fermer' }, text: '×' });
    fermer.addEventListener('click', function () { fermerPopupCompetence(true); });
    cadre.appendChild(fermer);
    cadre.appendChild(el('div', { class: 'jv-comp-popup-tete' },
      el('div', { class: 'jv-comp-popup-titres' },
        el('p', { class: 'jv-rubrique-label', text: info.label + ' · ' + info.branche + ' · rang ' + (PORT_ROMANS[info.node.row - 1] || info.node.row) }),
        el('h2', { class: 'jv-comp-popup-titre', id: 'jv-competence-titre', text: info.node.nom }),
        el('div', { class: 'jv-fiche-meta' },
          tag(info.type === 'port' ? 'Savoir du port' : (info.kindFr === 'pouvoir' ? 'Pouvoir' : 'Passif'), 'jv-tag--acc'),
          el('span', { class: 'jv-tag ' + (info.etat === 'appris' ? 'jv-tag--suivi' : 'jv-tag--etat'), text: info.etatTxt }),
          el('span', { class: 'jv-petit', text: 'Coût : ' + info.coutTxt })))));
    cadre.appendChild(el('p', { class: 'jv-texte jv-comp-popup-desc', text: info.desc || '—' }));
    var dl = el('dl', { class: 'jv-fiche-stats jv-comp-popup-stats' });
    ajouterLigneDL(dl, 'Effet', info.effet || '—');
    ajouterLigneDL(dl, 'Coût', info.coutTxt);
    ajouterLigneDL(dl, 'Prérequis', nomsPrereqCompetence(info));
    ajouterLigneDL(dl, 'État', info.etatTxt);
    cadre.appendChild(dl);
    if (info.type === 'classe' && info.node.powerId) {
      var pw = pouvoirById(info.node.powerId);
      if (pw) cadre.appendChild(el('div', { class: 'jv-pouvoir jv-comp-popup-pouvoir' },
        el('p', { class: 'jv-pouvoir-nom' }, el('span', { text: pw.nom }), tag('Emplacement ' + (pw.slot + 1), 'jv-tag--acc')),
        el('p', { class: 'jv-pouvoir-desc', text: pw.description }),
        el('p', { class: 'jv-pouvoir-stats', text: t('ui.e3.mana', 'Mana') + ' ' + pw.mana + ' · ' + t('ui.e3.recharge', 'Recharge') + ' ' + pw.rechargeSec + ' s · ' + t('ui.e3.incantation', 'Incantation') + ' ' + (String(Math.round((Number(pw.occupationTicks) || 0) * 5) / 100)).replace('.', ',') + ' s · ' + primitiveLisible(pw.primitive) + (pw.damage ? ' · ' + t('ui.e3.degats', 'Dégâts') + ' ' + pw.damage : '') })));
    }
    var peut = info.etat === 'possible';
    var lib = info.etat === 'appris' ? 'Appris' : 'Débloquer';
    cadre.appendChild(el('div', { class: 'jv-actions jv-actions--tete jv-comp-popup-actions' },
      btn(lib, { variante: info.etat === 'appris' ? null : 'plein', icon: info.etat === 'appris' ? 'check' : 'plus', fkey: 'e3-popup-debloquer', disabled: !peut, adisabled: !peut ? true : null, aria: lib + ' — ' + info.node.nom, click: function () { uiDebloquerCompetence(info.type, info.id); } })));
    var raison = raisonCompetence(info);
    if (raison) cadre.appendChild(el('p', { class: 'jv-comp-popup-raison', text: raison }));
    if (M.e3.stamp && info.etat === 'appris') cadre.appendChild(el('p', { class: 'jv-comp-popup-stamp' }, tampon(M.e3.stamp, 'or')));
    var fb = retour(M.e3.fb);
    if (fb) cadre.appendChild(fb);
    if (focusFk) {
      var f = cadre.querySelector('[data-fkey="' + focusFk + '"]');
      if (f && f.focus) { try { f.focus({ preventScroll: true }); } catch (e1) { f.focus(); } }
    }
  }
  function rafraichirPopupCompetence(focusFk) {
    if (!popupCompetence.open || !popupCompetence.root) return;
    var cadre = popupCompetence.root.querySelector('.jv-competence-popup-cadre');
    if (cadre) remplirPopupCompetence(cadre, popupCompetence.type, popupCompetence.id, focusFk || null);
  }
  function ouvrirPopupCompetence(type, id, opts) {
    opts = opts || {};
    if (!competenceInfo(type, id)) return;
    if (popupCompetence.open) fermerPopupCompetence(false);
    popupCompetence.open = true; popupCompetence.type = type; popupCompetence.id = id; popupCompetence.fige = !!opts.fige;
    if (type === 'port') { M.e3.onglet = 'port'; M.e3.portSel = id; } else { M.e3.onglet = 'classes'; M.e3.sel = id; }
    var act = opts.origine || D.activeElement;
    popupCompetence.retourFocus = (!opts.depuisBoot && act && act !== D.body && act.focus && act.getAttribute) ? act : null;
    var root = el('div', { class: 'jv-competence-popup', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'jv-competence-titre', data: { popup: 'competence', type: type, noeud: id } });
    var fond = el('div', { class: 'jv-competence-popup-fond', 'aria-hidden': 'true' });
    fond.addEventListener('click', function () { fermerPopupCompetence(true); });
    var cadre = el('div', { class: 'jv-competence-popup-cadre' });
    remplirPopupCompetence(cadre, type, id, null);
    root.appendChild(fond);
    root.appendChild(cadre);
    popupCompetence.root = root;
    if (refs && refs.root) refs.root.appendChild(root);
    HTML.dataset.competencePopup = type + ':' + id;
    if (!opts.depuisBoot && !S.capture) {
      var bf = cadre.querySelector('.jv-competence-popup-fermer');
      if (bf && bf.focus) { try { bf.focus({ preventScroll: true }); } catch (e2) { bf.focus(); } }
    }
    masquerFondModal();
  }
  function fermerPopupCompetence(rendreFocus) {
    if (!popupCompetence.open) return;
    var root = popupCompetence.root, retour = popupCompetence.retourFocus, type = popupCompetence.type, id = popupCompetence.id;
    popupCompetence.open = false; popupCompetence.type = null; popupCompetence.id = null; popupCompetence.root = null; popupCompetence.retourFocus = null; popupCompetence.fige = false;
    if (root && root.parentNode) root.parentNode.removeChild(root);
    restaurerFondModal();
    HTML.removeAttribute('data-competence-popup');
    if (rendreFocus && !S.capture) {
      var cible = (retour && D.contains(retour) && !retour.disabled && !(retour.closest && retour.closest('[hidden]'))) ? retour : null;
      if (!cible && parchemin.ouvert && parchemin.root && id) cible = parchemin.root.querySelector('[data-fkey="a3-noeud-' + id + '"]');
      if (!cible && refs && refs.folio) cible = refs.folio.querySelector('[data-fkey="e3-' + (type === 'port' ? 'port-' : 'noeud-') + id + '"]') || refs.folio.querySelector('.jv-noeud') || refs.folio.querySelector('[data-fkey="e3-onglet-' + (M.e3.onglet || 'port') + '"]');
      if (cible && cible.focus) { try { cible.focus({ preventScroll: true }); } catch (e3) { cible.focus(); } }
    }
  }
  function uiDebloquerCompetence(type, id) {
    var r;
    if (type === 'port') {
      M.e3.onglet = 'port'; M.e3.portSel = id;
      r = apprendreSavoirPort(id);
    } else {
      M.e3.onglet = 'classes'; M.e3.sel = id;
      r = apprendreNoeudSel();
    }
    setFb('e3', r.fb);
    M.e3.stamp = r.ok ? r.fb.stamp : null;
    if (parchemin.ouvert) {
      parchemin.pageStale = true;
      rafraichirParchemin();
    } else refresh(false, []);
    if (popupCompetence.open) rafraichirPopupCompetence('e3-popup-fermer');
    else if (refs && refs.folio) {
      var cible = refs.folio.querySelector('[data-fkey="e3-' + (type === 'port' ? 'port-' : 'noeud-') + id + '"]');
      if (cible && cible.focus) { try { cible.focus({ preventScroll: true }); } catch (e4) { cible.focus(); } }
    }
    son(r.ok ? 520 : 180);
  }
  function renderE3() {
    /* SAVOIRS_PORT / M.e3.portAppris / S.classes[].noeuds alimentés par projeterCompetencesHote (L1). */
    var m = menuById('e3-competences');
    var out = [];
    out.push(paveFolio(m, 'Les savoirs du port et les talents de classe.', null));
    if (!popupCompetence.open) out.push(retour(M.e3.fb));
    var onglet = M.e3.onglet === 'classes' ? 'classes' : 'port';
    var barre = el('div', { class: 'jv-savoirs-onglets', role: 'group', 'aria-label': 'Systèmes de compétences' });
    [['port', 'Savoirs du port (35)'], ['classes', 'Talents de classe (6)']].forEach(function (tb) {
      var b = el('button', { class: 'jv-savoirs-onglet' + (onglet === tb[0] ? ' jv-savoirs-onglet--actif' : ''), type: 'button', 'aria-pressed': onglet === tb[0] ? 'true' : 'false', data: { fkey: 'e3-onglet-' + tb[0] }, text: tb[1] });
      b.addEventListener('click', function () { uiOngletE3(tb[0]); });
      barre.appendChild(b);
    });
    barre.appendChild(btn('Ouvrir l’arbre complet (parchemin A3)', { petit: true, icon: 'comp', fkey: 'e3-parchemin', click: uiOuvrirArbreComplet }));
    var wrap = el('div', { class: 'jv-savoirs' });
    var gauche = el('div', { class: 'jv-savoirs-liste' });
    if (onglet === 'port') {
      gauche.appendChild(el('p', { class: 'jv-rubrique-label jv-etiquette-rangee', text: 'Savoirs du port — 35 nœuds · 5 arbres ramifiés (racine + 2 branches)' }));
      var basePort = SAVOIRS_PORT.filter(function (n) { return M.e3.branche === 'toutes' || n.branch === M.e3.branche; });
      var triPort = {
        rang: function (x, y) { return (PORT_BRANCHES.indexOf(x.branch) - PORT_BRANCHES.indexOf(y.branch)) || (x.row - y.row) || String(x.nom).localeCompare(String(y.nom), 'fr'); },
        nom: function (x, y) { return String(x.nom).localeCompare(String(y.nom), 'fr'); },
        cout: function (x, y) { return (x.cost - y.cost) || String(x.nom).localeCompare(String(y.nom), 'fr'); }
      }[M.e3.tri];
      var savoirsVis = basePort.slice();
      if (triPort) savoirsVis.sort(triPort);
      if (!savoirsVis.some(function (x) { return x.id === M.e3.portSel; })) M.e3.portSel = savoirsVis.length ? savoirsVis[0].id : null;
      gauche.appendChild(barreControles([
        controleSelect('Tri', 'e3-tri', M.e3.tri, [['rang', 'Rang puis nom'], ['nom', 'Nom A → Z'], ['cout', 'Coût croissant']], function (v) { M.e3.tri = v; refresh(true, 'e3-tri'); }),
        controleSelect('Branche', 'e3-branche', M.e3.branche, [['toutes', 'Toutes branches']].concat(PORT_BRANCHES.map(function (bid) { return [bid, (BRANCHES_PORT[bid] || {}).nom || bid]; })), function (v) { M.e3.branche = v; refresh(true, 'e3-branche'); })
      ], savoirsVis.length + ' sur ' + SAVOIRS_PORT.length, 'Tri et filtres des savoirs du port'));
      var cartesPort = [];
      if (!savoirsVis.length) gauche.appendChild(vide('Aucun savoir ne correspond à ce filtre.'));
      savoirsVis.forEach(function (n) {
        var br = BRANCHES_PORT[n.branch] || { nom: n.branch };
        var nomN = nomLisibleNoeud(n.nom, n.id, n.nom);
        var etat = etatSavoirPort(n);
        var etatTxt = competenceEtatTxt(etat);
        var eff = effetCle(n.eff);
        var coutTxt = n.cost + (n.cost > 1 ? ' points' : ' point');
        var b = el('button', { class: 'jv-noeud jv-port-noeud jv-rh-carte jv-noeud--' + etat, type: 'button', 'aria-haspopup': 'dialog', data: { fkey: 'e3-port-' + n.id }, 'aria-label': br.nom + ' — rang ' + n.row + ' — ' + nomN + ' — ' + eff + ' — ' + coutTxt + ' — ' + etatTxt + ' — ouvrir la fiche' },
          el('span', { class: 'jv-noeud-med', 'aria-hidden': 'true', text: etat === 'appris' ? '✓' : String(n.row) }),
          el('span', { class: 'jv-noeud-nom', text: nomN }),
          el('span', { class: 'jv-noeud-effet', text: eff }),
          el('span', { class: 'jv-noeud-etat', text: br.nom + ' · ' + etatTxt + ' · ' + coutTxt }));
        b.addEventListener('click', function () { uiChoisirSavoirPort(n.id); });
        cartesPort.push(b);
      });
      if (cartesPort.length) gauche.appendChild(construireRangee({ cls: 'jv-rh--savoirs', aria: 'Savoirs du port — 35 nœuds', items: cartesPort }));
    } else {
      gauche.appendChild(el('p', { class: 'jv-rubrique-label jv-etiquette-rangee', text: 'Talents de classe — 6 nœuds' }));
      var baseCl = noeudsClasse().filter(function (n) {
        if (M.e3.kind === 'pouvoir') return n.kindFr === 'pouvoir';
        if (M.e3.kind === 'passif') return n.kindFr !== 'pouvoir';
        return true;
      });
      var triCl = {
        rang: function (x, y) { return (x.row - y.row) || String(x.nom).localeCompare(String(y.nom), 'fr'); },
        nom: function (x, y) { return String(x.nom).localeCompare(String(y.nom), 'fr'); },
        cout: function (x, y) { return (x.cost - y.cost) || String(x.nom).localeCompare(String(y.nom), 'fr'); }
      }[M.e3.tri];
      var classesVis = baseCl.slice();
      if (triCl) classesVis.sort(triCl);
      if (!classesVis.some(function (x) { return x.id === M.e3.sel; })) M.e3.sel = classesVis.length ? classesVis[0].id : null;
      gauche.appendChild(barreControles([
        controleSelect('Tri', 'e3-tri', M.e3.tri, [['rang', 'Rang puis nom'], ['nom', 'Nom A → Z'], ['cout', 'Coût croissant']], function (v) { M.e3.tri = v; refresh(true, 'e3-tri'); }),
        controleSelect('Type', 'e3-kind', M.e3.kind, [['tous', 'Tous types'], ['pouvoir', 'Pouvoirs'], ['passif', 'Passifs']], function (v) { M.e3.kind = v; refresh(true, 'e3-kind'); })
      ], classesVis.length + ' sur ' + noeudsClasse().length, 'Tri et filtres des talents de classe'));
      var cartesCl = [];
      if (!classesVis.length) gauche.appendChild(vide('Aucun talent ne correspond à ce filtre.'));
      classesVis.forEach(function (n) {
        var nomC = nomLisibleNoeud(n.nom, n.id, n.nom);
        var etat = etatNoeud(n);
        var etatTxt = competenceEtatTxt(etat);
        var eff = effetCle(n.effet);
        var coutTxt = n.cost + (n.cost > 1 ? ' points' : ' point');
        var med = el('span', { class: 'jv-noeud-med', 'aria-hidden': 'true' }, etat === 'appris' ? icon('check') : String(n.row));
        var b = el('button', { class: 'jv-noeud jv-rh-carte jv-noeud--' + etat, type: 'button', 'aria-haspopup': 'dialog', data: { fkey: 'e3-noeud-' + n.id }, 'aria-label': nomC + ' — ' + eff + ' — ' + (t('ui.e3.rang', 'Rangée') + ' ' + n.row) + ' · ' + n.kindFr + ' · ' + coutTxt + ' — ' + etatTxt + ' — ouvrir la fiche' },
          med,
          el('span', null,
            el('span', { class: 'jv-noeud-nom', text: nomC }),
            el('span', { class: 'jv-noeud-effet', text: eff }),
            el('span', { class: 'jv-noeud-etat', text: (t('ui.e3.rang', 'Rangée') + ' ' + n.row) + ' · ' + n.kindFr + ' · ' + coutTxt + ' · ' + etatTxt })));
        b.addEventListener('click', function () { uiChoisirNoeud(n.id); });
        cartesCl.push(b);
      });
      if (cartesCl.length) gauche.appendChild(construireRangee({ cls: 'jv-rh--talents', aria: 'Talents de classe — 6 nœuds', items: cartesCl }));
    }
    wrap.appendChild(gauche);
    out.push(barre);
    out.push(wrap);
    return out;
  }

  /* ── VII · Le Grand Livre ────────────────────────────────── */
  function renderE4() {
    /* S.historique alimenté par projeterArgentHote (L1) ; soldes uniques via state.hud. */
    var m = menuById('e4-argent');
    var out = [];
    out.push(paveFolio(m, 'Le Grand Livre : historique des opérations.', null));
    out.push(retour(M.e4.fb));
    var livre = el('div', { class: 'jv-livre' });
    livre.appendChild(el('div', { class: 'jv-livre-cols jv-livre-cols--unique' },
      el('div', null,
        el('h3', { class: 'jv-sec-titre', text: t('ui.e4.historique', 'Historique d’achats et d’opérations') }),
        (function () {
          var table = el('table', { class: 'jv-releve' });
          table.appendChild(el('thead', null, el('tr', null,
            el('th', { scope: 'col', text: t('ui.e4.date', 'Date') }),
            el('th', { scope: 'col', text: t('ui.e4.libelle', 'Libellé') }),
            el('th', { scope: 'col', class: 'jv-nombre', text: t('ui.e4.montant', 'Montant') }))));
          var tb = el('tbody');
          S.historique.forEach(function (h) {
            var dev = h.devise === 'wornium' ? 'Wornium' : (h.devise === 'butin' ? 'butin' : (h.devise === 'cle' ? 'clé' : 'pièces'));
            var cls = h.montant > 0 ? 'jv-montant--plus' : h.montant < 0 ? 'jv-montant--moins' : '';
            tb.appendChild(el('tr', null,
              el('td', { class: 'jv-mono', text: String(h.date || '') }),
              el('td', { text: h.libelle || '' }),
              el('td', { class: 'jv-nombre ' + cls, text: (h.montant > 0 ? '+' : '') + fmt(h.montant) + ' ' + dev })));
          });
          table.appendChild(tb);
          return table;
        })())));
    out.push(livre);
    return out;
  }
  /* ── V · Carnet des Expéditions ───────────────────────────── */
  function puceRadio(label, actif, click, fkey) {
    var b = el('button', { class: 'jv-puce', type: 'button', 'aria-pressed': actif ? 'true' : 'false', data: { fkey: fkey } }, label);
    b.addEventListener('click', click);
    return b;
  }
  function interrupteur(actif, label, click, fkey) {
    var etat = actif ? 'Activé' : 'Désactivé';
    var b = el('button', { class: 'jv-bascule' + (actif ? ' est-actif' : ''), type: 'button', role: 'switch', 'aria-checked': actif ? 'true' : 'false', 'aria-label': label + ' — ' + etat, data: { fkey: fkey } }, etat);
    b.addEventListener('click', click);
    return b;
  }
  var ETATS_CARNET = ['a-reclamer', 'en-cours', 'terminee'];
  function questsCarnet() {
    return S.quests.filter(function (q) { return ETATS_CARNET.indexOf(q.etat) !== -1; });
  }
  function questsFiltrees() {
    var list = questsCarnet();
    if (M.e5.etat === 'suivies') return list.filter(function (q) { return !!q.suivi; });
    return list.filter(function (q) { return q.etat === M.e5.etat; });
  }
  var popupQuete = { open: false, id: null, root: null, retourFocus: null, fige: false };
  function queteActiveId() { return popupQuete.open && popupQuete.id ? popupQuete.id : M.e5.sel; }
  function remplirPopupQuete(cadre, qid, focusFk) {
    cadre.textContent = '';
    var q = questById(qid);
    if (!q) return;
    var fermer = el('button', { class: 'jv-quete-popup-fermer', type: 'button', 'aria-label': 'Fermer la quête (Échap)', title: 'Fermer (Échap)', data: { fkey: 'quete-popup-fermer' }, text: '×' });
    fermer.addEventListener('click', function () { fermerPopupQuete(true); });
    cadre.appendChild(fermer);
    cadre.appendChild(articleQuete(q));
    var fbQ = retour(M.e5.fb);
    if (fbQ) cadre.appendChild(fbQ);
    if (focusFk) {
      var f = cadre.querySelector('[data-fkey="' + focusFk + '"]') || cadre.querySelector('.jv-quete-popup-fermer');
      if (f && f.focus) { try { f.focus({ preventScroll: true }); } catch (e1) { f.focus(); } }
    }
  }
  function rafraichirPopupQuete(focusFk) {
    if (!popupQuete.open || !popupQuete.root) return;
    var cadre = popupQuete.root.querySelector('.jv-quete-popup-cadre');
    if (cadre) remplirPopupQuete(cadre, popupQuete.id, focusFk || 'quete-popup-fermer');
  }
  function ouvrirPopupQuete(qid, opts) {
    opts = opts || {};
    if (!questById(qid)) return;
    if (popupQuete.open) fermerPopupQuete(false);
    popupQuete.open = true; popupQuete.id = qid; popupQuete.fige = !!opts.fige;
    M.e5.sel = qid;
    var act = D.activeElement;
    popupQuete.retourFocus = (!opts.depuisBoot && act && act !== D.body && act.focus && act.getAttribute) ? act : null;
    var root = el('div', { class: 'jv-quete-popup', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'jv-quest-titre', data: { popup: 'quete', quete: qid } });
    var fond = el('div', { class: 'jv-quete-popup-fond', 'aria-hidden': 'true' });
    fond.addEventListener('click', function () { fermerPopupQuete(true); });
    var cadre = el('div', { class: 'jv-quete-popup-cadre' });
    remplirPopupQuete(cadre, qid, null);
    root.appendChild(fond);
    root.appendChild(cadre);
    popupQuete.root = root;
    if (refs && refs.root) refs.root.appendChild(root);
    HTML.dataset.quetePopup = qid;
    if (!opts.depuisBoot && !S.capture) {
      var bf = cadre.querySelector('.jv-quete-popup-fermer');
      if (bf && bf.focus) { try { bf.focus({ preventScroll: true }); } catch (e2) { bf.focus(); } }
    }
    masquerFondModal();
  }
  function fermerPopupQuete(rendreFocus) {
    if (!popupQuete.open) return;
    var root = popupQuete.root, retour = popupQuete.retourFocus, id = popupQuete.id;
    popupQuete.open = false; popupQuete.id = null; popupQuete.root = null; popupQuete.retourFocus = null; popupQuete.fige = false;
    if (root && root.parentNode) root.parentNode.removeChild(root);
    restaurerFondModal();
    HTML.removeAttribute('data-quete-popup');
    if (rendreFocus && !S.capture) {
      var cible = (retour && D.contains(retour) && !retour.disabled && !(retour.closest && retour.closest('[hidden]'))) ? retour : null;
      if (!cible && refs && refs.folio && id) cible = refs.folio.querySelector('[data-fkey="e5-ligne-' + id + '"]');
      if (!cible && refs && refs.folio) cible = refs.folio.querySelector('.jv-quete-carte') || refs.folio.querySelector('[data-fkey="e5-onglet-' + (M.e5.etat || 'suivies') + '"]');
      if (cible && cible.focus) { try { cible.focus({ preventScroll: true }); } catch (e3) { cible.focus(); } }
    }
  }
  function articleQuete(q) {
    var mask = queteMasquee(q);
    var art = el('article', { class: 'jv-article jv-quete-hero jv-quete-hero--' + q.etat, 'aria-labelledby': 'jv-quest-titre' });
    if (mask) {
      art.appendChild(el('div', { class: 'jv-quete-bandeau jv-quete-bandeau--secrete' },
        el('span', { class: 'jv-quete-bandeau-ic', 'aria-hidden': 'true' }, icon('lock')),
        el('span', { class: 'jv-quete-bandeau-txt', text: 'SECRÈTE — indice seulement' })));
      art.appendChild(el('div', { class: 'jv-quete-hero-tete' },
        el('span', { class: 'jv-quete-type-ic jv-quete-type-ic--secrete', 'aria-hidden': 'true' }, icon('lock')),
        el('div', { class: 'jv-quete-hero-titres' },
          el('p', { class: 'jv-rubrique-label', text: 'Dépêche secrète' }),
          el('h3', { class: 'jv-article-titre jv-quete-titre', id: 'jv-quest-titre', text: '???' }),
          el('div', { class: 'jv-fiche-meta' }, tag('Secrète', 'jv-tag--acc'), tagEtat(q.etat)))));
      art.appendChild(el('p', { class: 'jv-article-desc jv-quete-desc', text: q.description || 'Un secret dort encore dans les brumes ; suivez les rumeurs du quai.' }));
      art.appendChild(el('p', { class: 'jv-petit', text: 'Quête secrète non révélée — seul l’indice est consigné.' }));
      return art;
    }
    var prog = objectifProgression(q);
    var band = bandeauEtatQuete(q);
    var icBandeau = q.etat === 'a-reclamer' ? 'spark' : q.etat === 'en-cours' ? 'scroll' : 'check';
    art.appendChild(el('div', { class: 'jv-quete-bandeau ' + band.cls },
      el('span', { class: 'jv-quete-bandeau-ic', 'aria-hidden': 'true' }, icon(icBandeau)),
      el('span', { class: 'jv-quete-bandeau-txt', text: band.texte }),
      q.suivi ? el('span', { class: 'jv-quete-bandeau-suivi', text: 'Suivie' }) : null));
    art.appendChild(el('div', { class: 'jv-quete-hero-tete' },
      el('span', { class: 'jv-quete-type-ic jv-quete-type-ic--' + String(q.type || '').toLowerCase(), 'aria-hidden': 'true' }, icon(iconeTypeQuete(q.type))),
      el('div', { class: 'jv-quete-hero-titres' },
        el('p', { class: 'jv-rubrique-label', text: 'Dépêche d’expédition' }),
        el('h3', { class: 'jv-article-titre jv-quete-titre', id: 'jv-quest-titre', text: q.nom }),
        el('div', { class: 'jv-fiche-meta' },
          tag(QTYPES[q.type] || q.type, 'jv-tag--acc'),
          M.e5.stamp ? tampon(M.e5.stamp, 'or') : null))));
    var objBox = el('div', { class: 'jv-quete-objectif jv-quete-objectif--' + q.etat });
    objBox.appendChild(el('p', { class: 'jv-quete-objectif-label', text: 'Objectif' }));
    if (prog.o) {
      objBox.appendChild(el('p', { class: 'jv-quete-objectif-texte' },
        el('span', { class: 'jv-quete-objectif-ic', 'aria-hidden': 'true' }, icon(iconeObjectifQuete(prog.o))),
        el('span', { class: 'jv-quete-objectif-txt', text: objectifLong(prog.o) })));
      var barre = el('div', { class: 'jv-quete-barre', role: 'img', 'aria-label': 'Progression de l’objectif : ' + prog.x + ' sur ' + prog.y });
      var rempl = el('span', { class: 'jv-quete-barre-rempl' });
      rempl.style.setProperty('--p', prog.pct + '%');
      barre.appendChild(rempl);
      objBox.appendChild(el('div', { class: 'jv-quete-progression' },
        barre,
        el('span', { class: 'jv-quete-chiffres' },
          el('strong', { class: 'jv-quete-chiffres-x', text: fmt(prog.x) }),
          el('span', { class: 'jv-quete-chiffres-sep', text: ' / ' }),
          el('span', { class: 'jv-quete-chiffres-y', text: fmt(prog.y) }))));
    } else {
      objBox.appendChild(el('p', { class: 'jv-quete-objectif-texte', text: 'Aucun objectif détaillé.' }));
    }
    art.appendChild(objBox);
    var actionsPrinc = el('div', { class: 'jv-quete-actions' });
    if (q.etat === 'a-reclamer') {
      actionsPrinc.appendChild(btn(t('ui.action.reclamer', 'Réclamer'), { variante: 'dore', icon: 'check', fkey: 'e5-act-reclamer', aria: 'Réclamer la récompense de ' + q.nom, click: uiReclamerQuete }));
    } else if (q.etat === 'en-cours') {
      if (!q.suivi) actionsPrinc.appendChild(btn('Suivre', { variante: 'dore', icon: 'spark', fkey: 'e5-act-suivre', aria: 'Suivre la quête ' + q.nom + ' (3 max)', click: uiSuivreQuete }));
      if (M.e5.confirmAbandon !== q.id) actionsPrinc.appendChild(btn(t('ui.action.abandonner', 'Abandonner'), { icon: 'close', fkey: 'e5-act-abandonner', click: uiDemanderAbandon }));
    }
    if (actionsPrinc.childNodes.length) art.appendChild(actionsPrinc);
    art.appendChild(el('p', { class: 'jv-article-desc jv-quete-desc', text: q.description }));
    var pre = q.prerequis || [];
    var preNoms = pre.length ? pre.map(function (pid) { var pq = questById(pid); return pq && queteMasquee(pq) ? '???' : questNom(pid); }).join(', ') : 'Aucun';
    art.appendChild(el('div', { class: 'jv-quete-infos', role: 'list', 'aria-label': 'Informations secondaires' },
      el('span', { class: 'jv-quete-info', role: 'listitem' }, el('span', { class: 'jv-quete-info-k', text: 'Zone' }), el('span', { class: 'jv-quete-info-v', text: q.zone || '—' })),
      el('span', { class: 'jv-quete-info', role: 'listitem' }, el('span', { class: 'jv-quete-info-k', text: 'Prérequis' }), el('span', { class: 'jv-quete-info-v', text: preNoms })),
      el('span', { class: 'jv-quete-info', role: 'listitem' }, el('span', { class: 'jv-quete-info-k', text: 'Registre' }), el('span', { class: 'jv-quete-info-v', text: q.source === 'reel' ? 'Registre des quais' : 'Carnet de bord' }))));
    var r = q.recompenses || {};
    art.appendChild(el('p', { class: 'jv-quete-recompenses-titre', text: 'Récompenses' }));
    art.appendChild(el('div', { class: 'jv-recompenses jv-quete-recompenses', role: 'group', 'aria-label': 'Récompenses : ' + fmt(r.xp || 0) + ' XP et ' + fmt(r.pieces || 0) + ' pièces' },
      el('span', { class: 'jv-quete-recompense jv-quete-recompense--xp' },
        el('span', { class: 'jv-quete-recompense-ic', 'aria-hidden': 'true' }, icon('xp')),
        el('span', { class: 'jv-quete-recompense-val', text: '+' + fmt(r.xp || 0) }),
        el('span', { class: 'jv-quete-recompense-lab', text: 'XP' })),
      el('span', { class: 'jv-quete-recompense jv-quete-recompense--argent' },
        el('span', { class: 'jv-quete-recompense-ic', 'aria-hidden': 'true' }, icon('coin')),
        el('span', { class: 'jv-quete-recompense-val', text: '+' + fmt(r.pieces || 0) }),
        el('span', { class: 'jv-quete-recompense-lab', text: 'pièces' }))));
    if (M.e5.quota) {
      art.appendChild(el('div', { class: 'jv-confirm-inline', role: 'group', 'aria-label': 'Carnet de suivi plein' },
        el('span', null, el('strong', { text: 'Carnet plein (3/3).' }), ' Abandonnez une quête suivie pour libérer une place.')));
    }
    if (M.e5.confirmAbandon === q.id) {
      art.appendChild(el('div', { class: 'jv-confirm-inline' },
        el('span', null, el('strong', { text: t('ui.confirm.abandonner_quete', 'Abandonner cette quête ?') }), ' Elle quittera votre carnet, progression remise à zéro, et ne sera plus suivie.'),
        btn(t('ui.action.confirmer', 'Confirmer'), { petit: true, variante: 'plein', icon: 'check', fkey: 'e5-act-confirmer-abandon', click: uiConfirmerAbandon }),
        btn(t('ui.action.annuler', 'Annuler'), { petit: true, icon: 'close', fkey: 'e5-act-annuler-abandon', click: uiAnnulerAbandon })));
    }
    if (q.etat === 'terminee') {
      art.appendChild(el('p', { class: 'jv-petit jv-quete-note', text: 'Quête terminée — récompenses versées une seule fois et inscrites au Grand Livre.' }));
    }
    var fbArt = retour(M.e5.fb);
    if (fbArt) art.appendChild(fbArt);
    return art;
  }
  function renderE5() {
    /* S.quests / S.p.suivi alimentés par projeterQuetesHote (L1). */
    var m = menuById('e5-quetes');
    var out = [];
    out.push(paveFolio(m, 'Carnet des Expéditions : les quêtes acceptées — suivre (3 max), abandonner ou réclamer.', null));
    if (!popupQuete.open) out.push(retour(M.e5.fb));
    var wrap = el('div', { class: 'jv-quetes' });
    var ONGLETS_QUETE = [['suivies', 'Suivies'], ['a-reclamer', 'À réclamer'], ['en-cours', 'En cours'], ['terminee', 'Terminées']];
    if (!ONGLETS_QUETE.some(function (o) { return o[0] === M.e5.etat; })) M.e5.etat = 'suivies';
    var carnet = trierQuetes(questsCarnet(), 'recent');
    var list = questsFiltrees();
    if (!list.some(function (x) { return x.id === M.e5.sel; })) M.e5.sel = list.length ? list[0].id : null;
    var barre = el('div', { class: 'jv-qt-barre', role: 'group', 'aria-label': 'Onglets du carnet des quêtes' });
    var onglets = el('div', { class: 'jv-qt-onglets' });
    ONGLETS_QUETE.forEach(function (o) {
      var actif = M.e5.etat === o[0];
      var nb = carnet.filter(function (q) { return o[0] === 'suivies' ? !!q.suivi : q.etat === o[0]; }).length;
      var b = el('button', { class: 'jv-qt-onglet' + (actif ? ' jv-qt-onglet--actif' : ''), type: 'button', 'aria-pressed': actif ? 'true' : 'false', 'aria-label': 'Onglet ' + o[1] + ' — ' + nb + ' quête' + (nb > 1 ? 's' : ''), data: { fkey: 'e5-onglet-' + o[0] } },
        el('span', { class: 'jv-qt-onglet-lab', text: o[1] }),
        el('span', { class: 'jv-qt-onglet-nb', text: String(nb) }));
      b.addEventListener('click', function () { uiFiltre('etat', o[0], 'e5-onglet-' + o[0]); });
      onglets.appendChild(b);
    });
    barre.appendChild(onglets);
    barre.appendChild(el('span', { class: 'jv-compteur jv-qt-compteur', text: 'Suivies ' + hudSuivies() + ' / 3' }));
    wrap.appendChild(barre);
    var colListe = el('div', { class: 'jv-quetes-liste' });
    if (!list.length) colListe.appendChild(vide('Aucune quête dans cet onglet du carnet.'));
    var cartesQ = [];
    list.forEach(function (q, i) {
      var mask = queteMasquee(q);
      var selQ = M.e5.sel === q.id;
      var prog = objectifProgression(q);
      var court = mask ? 'Quête secrète — indice' : objectifCourt(prog.o);
      var nomA11y = mask ? 'Quête secrète' : q.nom;
      var b = el('button', { class: 'jv-depeche-ligne jv-rh-carte jv-quete-carte jv-quete-carte--' + q.etat + (selQ ? ' jv-quete-carte--sel' : ''), type: 'button', 'aria-haspopup': 'dialog', data: { fkey: 'e5-ligne-' + q.id }, 'aria-label': nomA11y + ' — ' + court + (mask ? '' : ' · ' + prog.x + ' sur ' + prog.y) + ' — ' + etatLibelle(q.etat) + ' — ouvrir la fiche' },
        el('span', { class: 'jv-depeche-no', 'aria-hidden': 'true', text: (i + 1 < 10 ? '0' : '') + (i + 1) }),
        el('span', { class: 'jv-depeche-corps' },
          el('span', { class: 'jv-depeche-nom', text: mask ? '???' : q.nom }),
          el('span', { class: 'jv-quete-carte-obj' },
            el('span', { class: 'jv-quete-carte-obj-txt', text: court }),
            mask ? null : el('strong', { class: 'jv-quete-carte-obj-x', text: fmt(prog.x) + ' / ' + fmt(prog.y) })),
          mask ? null : (function () {
            var barreC = el('span', { class: 'jv-quete-carte-barre', 'aria-hidden': 'true' });
            var rempC = el('span', { class: 'jv-quete-carte-barre-rempl' });
            rempC.style.setProperty('--p', prog.pct + '%');
            barreC.appendChild(rempC);
            return barreC;
          })(),
          el('span', { class: 'jv-quete-carte-meta' },
            el('span', { class: 'jv-etat-pastille jv-etat-pastille--' + q.etat, text: etatLibelle(q.etat) }),
            tag(QTYPES[q.type] || q.type, 'jv-tag--acc'),
            q.suivi ? tag('Suivie', 'jv-tag--suivi') : null)));
      b.addEventListener('click', function () { uiChoisirQuete(q.id); });
      cartesQ.push(b);
    });
    if (cartesQ.length) colListe.appendChild(construireRangee({ cls: 'jv-rh--quetes', aria: 'Carnet des quêtes', items: cartesQ, onKeySelect: function (btn) { uiChoisirQuete(btn.getAttribute('data-fkey').replace('e5-ligne-', '')); } }));
    wrap.appendChild(colListe);
    out.push(wrap);
    return out;
  }
  /* ── §30 · La Forge des quais (prototype de démonstration) ── */
  var FORGE_MAX = 15;
  var FORGE_TAUX = [100, 100, 100, 100, 100, 70, 55, 40, 30, 20, 15, 10, 10, 5, 5];
  var FORGE_PRIX_BASE = 40;
  var FORGE_PALIERS = [
    { id: 'commune', nom: 'Commune', rarete: 'common', bonus: 10, protection: false, desc: '+10 % de réussite', item: 'pierre_forge_commune' },
    { id: 'rare', nom: 'Rare', rarete: 'rare', bonus: 20, protection: false, desc: '+20 % de réussite', item: 'pierre_forge_rare' },
    { id: 'epique', nom: 'Épique', rarete: 'epic', bonus: 35, protection: true, desc: '+35 % de réussite · protection', item: 'pierre_forge_epique' },
    { id: 'legendaire', nom: 'Légendaire', rarete: 'legendary', bonus: 50, protection: true, desc: '+50 % de réussite · protection', item: 'pierre_forge_legendaire' }
  ];
  var ITEMS_DEMO = [
    { id: 'pierre_forge_commune', nom: 'Pierre de forge commune', source: 'demo', lore: ['Éclat de grès veiné ramassé sur les quais.', 'Renforce modestement une arme ou une armure.'], rarete: 'common', type: 'pierre', stats: { palier: 'commune', bonusReussite: 10, protection: false, note: 'Consommée à chaque tentative de forge (démonstration).' } },
    { id: 'pierre_forge_rare', nom: 'Pierre de forge rare', source: 'demo', lore: ['Cristal bleu pâle pris dans le sel des brisants.', 'Stabilise la trempe et facilite la réussite.'], rarete: 'rare', type: 'pierre', stats: { palier: 'rare', bonusReussite: 20, protection: false, note: 'Consommée à chaque tentative de forge (démonstration).' } },
    { id: 'pierre_forge_epique', nom: 'Pierre de forge épique', source: 'demo', lore: ['Gemme violette où dort une étincelle de forge ancienne.', 'Protège l’objet de toute perte de niveau en cas d’échec.'], rarete: 'epic', type: 'pierre', stats: { palier: 'epique', bonusReussite: 35, protection: true, note: 'Consommée à chaque tentative — protection incluse (démonstration).' } },
    { id: 'pierre_forge_legendaire', nom: 'Pierre de forge légendaire', source: 'demo', lore: ['Or fondu au cœur du phare, jamais refroidi.', 'La plus sûre des pierres : belle chance et protection absolue.'], rarete: 'legendary', type: 'pierre', stats: { palier: 'legendaire', bonusReussite: 50, protection: true, note: 'Consommée à chaque tentative — protection incluse (démonstration).' } }
  ];
  var DEMO_SAC = { pierre_forge_commune: 8, pierre_forge_rare: 5, pierre_forge_epique: 3, pierre_forge_legendaire: 1, pain: 3 };
  function palierForge(id) { for (var i = 0; i < FORGE_PALIERS.length; i++) if (FORGE_PALIERS[i].id === id) return FORGE_PALIERS[i]; return null; }
  function forgeReelle() { return !!(S.forge && S.forge.reel); }
  function forgeMax() { return (S.forge && typeof S.forge.max === 'number' && S.forge.max > 0) ? S.forge.max : FORGE_MAX; }
  function forgeNiveau(itemId) { return (S.forge && S.forge.niveaux && S.forge.niveaux[itemId]) || 0; }
  function forgeable(it) { return !!it && (it.type === 'arme' || it.type === 'armure'); }
  /* Objets forgeables : en mode hote reel, la liste serveur (state.forge.objets, slots page fournis) ;
     sinon le catalogue demo filtre par possession (S.items/S.sac/S.p). */
  function itemsForgeables() {
    if (forgeReelle() && S.forge && Array.isArray(S.forge.objets)) return S.forge.objets.filter(forgeable);
    return itemsPossedes().filter(forgeable);
  }
  /* Objet forgeable possede : present dans les objets reels serves, sinon quantite demo. */
  function objetForgePossede(itemId) {
    if (forgeReelle() && S.forge && Array.isArray(S.forge.objets)) {
      for (var i = 0; i < S.forge.objets.length; i++) if (S.forge.objets[i] && S.forge.objets[i].id === itemId) return true;
      return false;
    }
    return quantiteItem(itemId) > 0;
  }
  function degatsBaseArme(it) {
    var prim = it && it.stats && it.stats.primitive ? String(it.stats.primitive) : '';
    var m = /(\d+(?:[.,]\d+)?)\s*PV/.exec(prim);
    return m ? parseFloat(m[1].replace(',', '.')) : 0;
  }
  function arrondi1(n) { return Math.round(Number(n) * 10) / 10; }
  function fmtForge(n) { var v = arrondi1(n); return String(v).replace('.', ','); }
  function forgeCoeff(type, niveau) { return 1 + (type === 'armure' ? 0.03 : 0.10) * niveau; }
  function itemForgeSelectionnable(id) {
    var it = itemById(id);
    if (!it || !forgeable(it)) return false;
    if (forgeReelle() && S.forge && Array.isArray(S.forge.objets)) return objetForgePossede(id);
    return true;
  }
  function forgeStat(it, niveau) {
    if (!it) return { label: 'Stat', base: 0, actuelle: 0, suivante: 0, unite: '', pct: 100, pctSuiv: 100 };
    var niv = Math.max(0, Math.min(forgeMax(), niveau));
    var nSuiv = Math.min(forgeMax(), niv + 1);
    if (it.type === 'armure') {
      var ba = Number(it.stats && it.stats.armure) || 0;
      return { label: 'Armure', base: ba, actuelle: arrondi1(ba * forgeCoeff('armure', niv)), suivante: arrondi1(ba * forgeCoeff('armure', nSuiv)), unite: '', pct: Math.round(forgeCoeff('armure', niv) * 100), pctSuiv: Math.round(forgeCoeff('armure', nSuiv) * 100) };
    }
    var bd = degatsBaseArme(it);
    return { label: 'Dégâts', base: bd, actuelle: arrondi1(bd * forgeCoeff('arme', niv)), suivante: arrondi1(bd * forgeCoeff('arme', nSuiv)), unite: ' PV', pct: Math.round(forgeCoeff('arme', niv) * 100), pctSuiv: Math.round(forgeCoeff('arme', nSuiv) * 100) };
  }
  function forgeDegats(it) { return forgeStat(it, forgeNiveau(it.id)).actuelle; }
  function suffixeForge(it) { if (!forgeable(it)) return ''; var n = forgeNiveau(it.id); return n > 0 ? ' +' + n : ''; }
  function nomForge(it) { return it ? (it.nom || '') + suffixeForge(it) : ''; }
  function statsEffectives(it) {
    if (!it || !it.stats) return {};
    if (it.type !== 'armure') return it.stats;
    var n = forgeNiveau(it.id);
    if (!n) return it.stats;
    var copie = {};
    Object.keys(it.stats).forEach(function (k) { copie[k] = it.stats[k]; });
    copie.armure = arrondi1((Number(it.stats.armure) || 0) * forgeCoeff('armure', n));
    return copie;
  }
  function forgeTauxBase(niveau) { return FORGE_TAUX[Math.max(0, Math.min(FORGE_TAUX.length - 1, niveau))] || 0; }
  function forgeCout(niveau) { return (niveau + 1) * FORGE_PRIX_BASE; }
  function forgePerte(niveau, palier) { if (palier && palier.protection) return 0; if (niveau <= 0) return 0; return Math.min(niveau, 1 + Math.floor(niveau / 5)); }
  /* Taux/coût : ceux de l'état serveur pour l'objet courant quand fournis, sinon barème démo. */
  function forgeTauxBasePour(itemId, niveau) {
    if (forgeReelle() && S.forge.etatReel && S.forge.etatReel.itemId === itemId && typeof S.forge.etatReel.taux === 'number') return S.forge.etatReel.taux;
    return forgeTauxBase(niveau);
  }
  function forgeCoutPour(itemId, niveau) {
    if (forgeReelle() && S.forge.etatReel && S.forge.etatReel.itemId === itemId && typeof S.forge.etatReel.cout === 'number') return S.forge.etatReel.cout;
    return forgeCout(niveau);
  }
  function pierresEnSac(palierId) {
    var p = palierForge(palierId);
    if (!p) return 0;
    if (forgeReelle() && S.forge.pierresReelles) return Math.max(0, Number(S.forge.pierres && S.forge.pierres[palierId]) || 0);
    return S.sac[p.item] || 0;
  }
  function forgePalierBonus(palierId) {
    if (forgeReelle() && S.forge.stoneBonus && typeof S.forge.stoneBonus[palierId] === 'number') return S.forge.stoneBonus[palierId];
    var p = palierForge(palierId);
    return p ? p.bonus : 0;
  }
  function forgePalierProtection(palierId) {
    if (forgeReelle() && S.forge.stoneProtection && typeof S.forge.stoneProtection[palierId] === 'boolean') return S.forge.stoneProtection[palierId];
    var p = palierForge(palierId);
    return !!(p && p.protection);
  }
  function forgeChance(niveau, palierId) { return Math.min(100, forgeTauxBase(niveau) + forgePalierBonus(palierId)); }
  function forgeChancePour(itemId, niveau, palierId) { return Math.min(100, forgeTauxBasePour(itemId, niveau) + forgePalierBonus(palierId)); }
  function forgeBloque(itemId, palierId) {
    var it = itemById(itemId);
    if (!it || !forgeable(it)) return 'Objet non forgeable.';
    if (!objetForgePossede(it.id)) return 'Objet non possédé.';
    var n = forgeNiveau(itemId);
    var mx = forgeMax();
    if (n >= mx) return 'Niveau maximal +' + mx + ' atteint pour cet objet.';
    var p = palierForge(palierId);
    if (!p) return 'Choisissez une pierre d’amélioration.';
    if (pierresEnSac(p.id) <= 0) return 'Plus de pierre ' + p.nom.toLowerCase() + ' dans le sac.';
    var cout = forgeCoutPour(itemId, n);
    if (S.p.pieces < cout) return 'Pièces insuffisantes : il manque ' + fmt(cout - S.p.pieces) + ' pièce' + (cout - S.p.pieces > 1 ? 's' : '') + '.';
    return null;
  }
  function pureForger(itemId, palierId, opts) {
    opts = opts || {};
    var blocage = forgeBloque(itemId, palierId);
    if (blocage) return { ok: false, fb: fbErr(blocage) };
    var p = palierForge(palierId);
    var it = itemById(itemId);
    var n = forgeNiveau(itemId);
    var cout = forgeCoutPour(itemId, n);
    var base = forgeTauxBasePour(itemId, n);
    var chance = forgeChancePour(itemId, n, palierId);
    var reussi;
    if (opts.force === 'succes') reussi = true;
    else if (opts.force === 'echec') reussi = false;
    else reussi = (Math.random() * 100) < chance;
    S.p.pieces -= cout;
    S.sac[p.item] = Math.max(0, (S.sac[p.item] || 0) - 1);
    S.forge.essais += 1;
    var apres;
    if (reussi) apres = n + 1;
    else apres = n - forgePerte(n, p);
    var delta = apres - n;
    S.forge.niveaux[itemId] = apres;
    var entree = { rang: S.forge.essais, itemId: itemId, nom: it.nom, palier: palierId, pierre: p.nom, reussi: reussi, delta: delta, avant: n, apres: apres, chance: chance, base: base, cout: cout, protection: !!p.protection };
    S.forge.historique.unshift(entree);
    if (S.forge.historique.length > 30) S.forge.historique.length = 30;
    S.forge.dernier = entree;
    var txt;
    if (reussi) txt = 'Forge réussie : ' + it.nom + ' +' + n + ' → +' + apres + ' (chance ' + chance + ' %).';
    else if (p.protection) txt = 'Forge ratée : ' + it.nom + ' reste +' + apres + ' — protégé par la pierre ' + p.nom.toLowerCase() + '.';
    else if (delta === 0) txt = 'Forge ratée : ' + it.nom + ' reste +' + apres + ' (aucun niveau à perdre).';
    else txt = 'Forge ratée : ' + it.nom + ' +' + n + ' → +' + apres + ' (−' + (-delta) + ' niveau' + ((-delta) > 1 ? 'x' : '') + ').';
    return { ok: true, reussi: reussi, delta: delta, entree: entree, fb: fbOk(txt, reussi ? 'FORGÉ' : 'RATÉ') };
  }
  function uiChoisirForge(id) {
    if (!itemById(id)) return;
    M.forge.sel = id; M.forge.fb = null; M.forge.stamp = null;
    if (forgeOverlay.open) rafraichirForgeOverlay('forge-item-' + id);
    son(260);
  }
  function uiChoisirPierre(palierId) {
    if (!palierForge(palierId)) return;
    M.forge.pierre = palierId;
    if (forgeOverlay.open) rafraichirForgeOverlay('forge-pierre-' + palierId);
    son(260);
  }
  function animerResultatForge(reussi) {
    var racine = (forgeOverlay.open && forgeOverlay.root) ? forgeOverlay.root : null;
    var node = racine ? racine.querySelector('.jv-forge-resultat') : null;
    if (!node || !node.animate) return;
    try {
      if (reussi) node.animate([{ transform: 'scale(.92)', opacity: .35 }, { transform: 'scale(1.04)', opacity: 1, offset: .55 }, { transform: 'scale(1)', opacity: 1 }], { duration: 340, easing: 'cubic-bezier(.2,.9,.3,1.2)' });
      else node.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-5px)' }, { transform: 'translateX(5px)' }, { transform: 'translateX(0)' }], { duration: 300, easing: 'ease-out' });
    } catch (e0) { /* ignore */ }
  }
  function uiForger() {
    if (!M.forge.sel || !forgeOverlay.open) return;
    if (hotePresent()) {
      if (forgeOverlay.enCours) { announce('Tentative de forge en cours…'); return; }
      var blocage = forgeBloque(M.forge.sel, M.forge.pierre);
      if (blocage) {
        setFb('forge', fbErr(blocage));
        forgeOverlay.stale = true;
        rafraichirForgeOverlay('forge-forger');
        son(180);
        return;
      }
      var payloadForge = {
        slot: forgeSlotCourant(),
        stoneSlot: slotSacPierre(M.forge.pierre),
        itemId: M.forge.sel,
        stoneId: M.forge.pierre
      };
      if (!envoyer('forge.upgrade', payloadForge)) {
        setFb('forge', fbErr('Serveur indisponible — forge impossible.'));
        forgeOverlay.stale = true;
        rafraichirForgeOverlay('forge-forger');
        son(180);
        return;
      }
      forgeOverlay.enCours = true;
      M.forge.fb = fbAttente('Tentative en cours… en attente du serveur.');
      M.forge.stamp = null;
      forgeOverlay.stale = true;
      rafraichirForgeOverlay('forge-forger');
      announce('Tentative de forge en cours — en attente du serveur.');
      son(420);
      return;
    }
    var r = pureForger(M.forge.sel, M.forge.pierre, null);
    if (r.ok) envoyer('forge.upgrade', { slot: slotNumerique(forgeOverlay.cleOrigine), stoneSlot: -1, itemId: M.forge.sel, stoneId: M.forge.pierre });
    setFb('forge', r.fb);
    forgeOverlay.stale = true;
    rafraichirForgeOverlay('forge-forger');
    son(r.ok ? (r.reussi ? 560 : 180) : 180);
    if (r.ok && !mouvementReduit() && !S.capture) animerResultatForge(r.reussi);
  }
  var forgeOverlay = { open: false, root: null, retourFocus: null, cleOrigine: null, objetId: null, fige: false, stale: false, enCours: false };
  function contenuForge() {
    /* S.forge / M.forge alimentés par projeterForgeHote (L2) ; règles démo conservées si demo:true. */
    var out = [];
    out.push(retour(M.forge.fb));
    var tousForge = itemsForgeables();
    if (!tousForge.length) {
      out.push(vide('Aucune arme ni armure possédée à forger pour l’instant.'));
      return out;
    }
    if (!palierForge(M.forge.pierre)) M.forge.pierre = 'commune';
    var wrap = el('div', { class: 'jv-forge' });
    var gauche = el('div', { class: 'jv-forge-liste' });
    gauche.appendChild(el('div', { class: 'jv-rangee-tete' },
      el('p', { class: 'jv-rubrique-label', text: 'Armes & armures possédées' })));
    var list = tousForge.filter(function (it) {
      if (M.forge.filtre === 'armes') return it.type === 'arme';
      if (M.forge.filtre === 'armures') return it.type === 'armure';
      return true;
    });
    var triForge = {
      niveau: function (a, b) { return (forgeNiveau(b.id) - forgeNiveau(a.id)) || String(a.nom).localeCompare(String(b.nom), 'fr'); },
      nom: function (a, b) { return String(a.nom).localeCompare(String(b.nom), 'fr'); },
      rarete: function (a, b) { return (RAR_RANG[a.rarete] - RAR_RANG[b.rarete]) || String(a.nom).localeCompare(String(b.nom), 'fr'); }
    }[M.forge.tri];
    if (triForge) list.sort(triForge);
    if (!list.some(function (x) { return x.id === M.forge.sel; })) M.forge.sel = list.length ? list[0].id : null;
    gauche.appendChild(barreControles([
      controleSelect('Tri', 'forge-tri', M.forge.tri, [['niveau', 'Niveau de forge (décroissant)'], ['nom', 'Nom A → Z'], ['rarete', 'Rareté puis nom']], function (v) { M.forge.tri = v; rafraichirForgeOverlay('forge-tri'); }),
      controleSelect('Type', 'forge-filtre', M.forge.filtre, [['tous', 'Tous types'], ['armes', 'Armes'], ['armures', 'Armures']], function (v) { M.forge.filtre = v; rafraichirForgeOverlay('forge-filtre'); })
    ], list.length + ' sur ' + tousForge.length, 'Tri et filtres de la forge'));
    if (!list.length) {
      gauche.appendChild(vide('Aucun objet ne correspond à ce filtre.'));
      wrap.appendChild(gauche);
      out.push(wrap);
      return out;
    }
    var sel = itemById(M.forge.sel);
    var n = forgeNiveau(sel.id);
    var stat = forgeStat(sel, n);
    var cartes = [];
    list.forEach(function (it, i) {
      var nn = forgeNiveau(it.id);
      var stx = forgeStat(it, nn);
      var act = it.id === sel.id;
      var lib = it.nom + (nn ? ' +' + nn : '') + ' — ' + (TYPES_ITEM[it.type] || it.type) + ' — ' + stx.label + ' ' + fmtForge(stx.actuelle) + stx.unite + ' — niveau de forge ' + nn + ' sur ' + forgeMax();
      var b = el('button', { class: 'jv-forge-item jv-rh-carte ' + rareClass(it.rarete) + (act ? ' jv-forge-item--actif' : ''), type: 'button', 'aria-pressed': act ? 'true' : 'false', 'aria-current': act ? 'true' : null, 'aria-label': lib, data: { fkey: 'forge-item-' + it.id } },
        el('span', { class: 'jv-forge-item-no', 'aria-hidden': 'true', text: (i + 1 < 10 ? '0' : '') + (i + 1) }),
        el('span', { class: 'jv-forge-item-corps' },
          el('span', { class: 'jv-forge-item-nom', text: nomForge(it) }),
          el('span', { class: 'jv-forge-item-meta', text: (TYPES_ITEM[it.type] || it.type) + ' · ' + rareteNom(it.rarete) + ' · ' + stx.label + ' ' + fmtForge(stx.actuelle) + stx.unite })),
        el('span', { class: 'jv-forge-niv' + (nn >= forgeMax() ? ' jv-forge-niv--max' : ''), text: '+' + nn }));
      b.addEventListener('click', function () { uiChoisirForge(it.id); });
      cartes.push(b);
    });
    gauche.appendChild(construireRangee({ cls: 'jv-rh--forge', aria: 'Armes et armures possédées', items: cartes }));
    wrap.appendChild(gauche);
    var droite = el('div', { class: 'jv-forge-fiche' });
    var pSel = palierForge(M.forge.pierre) || FORGE_PALIERS[0];
    var base = forgeTauxBasePour(sel.id, n);
    var chance = forgeChancePour(sel.id, n, pSel.id);
    var cout = forgeCoutPour(sel.id, n);
    var bonusSel = forgePalierBonus(pSel.id);
    var protSel = forgePalierProtection(pSel.id);
    var perteSel = forgePerte(n, { protection: protSel });
    var blocage = forgeBloque(sel.id, pSel.id);
    var act = el('div', { class: 'jv-actions jv-actions--tete' },
      btn('Forger', { variante: 'or', icon: 'spark', fkey: 'forge-forger', disabled: !!blocage || !!forgeOverlay.enCours, click: uiForger }),
      el('span', { class: 'jv-petit', text: n < forgeMax() ? 'Tentative : +' + n + ' → +' + (n + 1) + ' · échec : −' + perteSel + ' niveau' + (perteSel > 1 ? 'x' : '') : 'Niveau maximal atteint' }));
    if (blocage) act.appendChild(el('span', { class: 'jv-petit jv-forge-bloque', text: blocage }));
    if (forgeOverlay.enCours) act.appendChild(el('span', { class: 'jv-petit jv-forge-attente', text: 'Tentative en cours…' }));
    droite.appendChild(el('div', { class: 'jv-detail-tete' },
      el('div', { class: 'jv-detail-corps' },
        el('div', { class: 'jv-forge-fiche-tete' },
          el('span', { class: 'jv-forge-fiche-ico' }, invImageObjet(sel, 'jv-forge-fiche-pix')),
          el('div', { class: 'jv-forge-fiche-titres' },
            el('p', { class: 'jv-rubrique-label', text: 'Objet à forger' }),
            el('h3', { class: 'jv-fiche-titre jv-forge-titre', text: nomForge(sel) }),
            el('div', { class: 'jv-fiche-meta' },
              tagRarete(sel.rarete),
              tag(TYPES_ITEM[sel.type] || sel.type, 'jv-tag--acc'),
              M.forge.stamp ? tampon(M.forge.stamp, 'or') : null)))),
      act));
    var dl = el('dl', { class: 'jv-fiche-stats' });
    ajouterLigneDL(dl, 'Niveau actuel', '+' + n + ' / +' + forgeMax() + (n >= forgeMax() ? ' — maximum' : ''));
    ajouterLigneDL(dl, stat.label + ' actuelle', fmtForge(stat.actuelle) + stat.unite + ' (' + stat.pct + ' % de la base ' + fmtForge(stat.base) + stat.unite + ')');
    if (n < forgeMax()) ajouterLigneDL(dl, 'Niveau suivant (+' + (n + 1) + ')', stat.label + ' ' + fmtForge(stat.suivante) + stat.unite + ' (' + stat.pctSuiv + ' % de la base)');
    else ajouterLigneDL(dl, 'Niveau suivant', 'Maximum atteint — aucun renforcement possible');
    droite.appendChild(dl);
    droite.appendChild(el('p', { class: 'jv-rubrique-label', text: 'Pierre d’amélioration (consommée à chaque tentative)' }));
    var grp = el('div', { class: 'jv-forge-pierres', role: 'group', 'aria-label': 'Pierre d’amélioration' });
    FORGE_PALIERS.forEach(function (p) {
      var q = pierresEnSac(p.id);
      var on = M.forge.pierre === p.id;
      var lab = 'Pierre ' + p.nom.toLowerCase() + ' — ' + p.desc + ' — ' + q + ' en sac';
      grp.appendChild(el('button', { class: 'jv-forge-pierre ' + rareClass(p.rarete) + (on ? ' jv-forge-pierre--actif' : '') + (q <= 0 ? ' jv-forge-pierre--vide' : ''), type: 'button', 'aria-pressed': on ? 'true' : 'false', 'aria-label': lab, title: lab, data: { fkey: 'forge-pierre-' + p.id }, on: { click: function () { uiChoisirPierre(p.id); } } },
        pictoSvg('obj-pierre', 'jv-pix jv-forge-pix'),
        el('span', { class: 'jv-forge-pierre-txt' },
          el('span', { class: 'jv-forge-pierre-nom', text: 'Pierre ' + p.nom.toLowerCase() }),
          el('span', { class: 'jv-forge-pierre-desc', text: p.desc })),
        el('span', { class: 'jv-forge-pierre-qte', text: '×' + q })));
    });
    droite.appendChild(grp);
    droite.appendChild(el('p', { class: 'jv-forge-chance' },
      el('strong', { text: 'Chance de réussite : ' + chance + ' %' }),
      ' = base ' + base + ' % (niveau +' + n + ' → +' + Math.min(forgeMax(), n + 1) + ')' + (forgeReelle() && S.forge.etatReel && S.forge.etatReel.itemId === sel.id && typeof S.forge.etatReel.taux === 'number' ? ' (taux serveur)' : '') + ' + pierre ' + pSel.nom.toLowerCase() + ' ' + bonusSel + ' %' + (base + bonusSel > 100 ? ' — plafonnée à 100 %' : '') + (protSel ? ' · protection active (aucune perte de niveau)' : ' · sans protection')));
    droite.appendChild(el('p', { class: 'jv-forge-cout', text: 'Coût : ' + fmt(cout) + ' pièces' + (forgeReelle() && S.forge.etatReel && S.forge.etatReel.itemId === sel.id && typeof S.forge.etatReel.cout === 'number' ? ' (coût serveur)' : ' (niveau actuel + 1 × ' + FORGE_PRIX_BASE + ')') + ' + 1 pierre ' + pSel.nom.toLowerCase() }));
    var dernier = S.forge.dernier;
    if (dernier) {
      var okR = dernier.reussi;
      var perteD = -dernier.delta;
      var deltaTxt;
      if (dernier.refuse) deltaTxt = 'tentative refusée — ' + dernier.nom + (dernier.motif ? ' : ' + dernier.motif : '');
      else if (okR) deltaTxt = 'niveau +1 — ' + dernier.nom + ' +' + dernier.avant + ' → +' + dernier.apres + ' (stats mises à jour)';
      else if (dernier.protection) deltaTxt = 'protection — ' + dernier.nom + ' reste +' + dernier.apres + ', aucun niveau perdu';
      else if (dernier.delta === 0) deltaTxt = 'aucun niveau perdu — ' + dernier.nom + ' reste +' + dernier.apres;
      else deltaTxt = 'perte de ' + perteD + ' niveau' + (perteD > 1 ? 'x' : '') + ' — ' + dernier.nom + ' +' + dernier.avant + ' → +' + dernier.apres;
      var jetonsR = [];
      if (dernier.pierre) jetonsR.push('pierre ' + dernier.pierre.toLowerCase());
      if (typeof dernier.chance === 'number') jetonsR.push(dernier.chance + ' %');
      if (typeof dernier.cout === 'number') jetonsR.push('coût ' + fmt(dernier.cout) + ' pièces');
      droite.appendChild(el('div', { class: 'jv-forge-resultat ' + (!dernier.refuse && okR ? 'jv-forge-resultat--reussi' : 'jv-forge-resultat--echec') },
        el('p', { class: 'jv-forge-resultat-titre' }, tampon(dernier.refuse ? 'REFUSÉ' : (okR ? 'RÉUSSI' : 'RATÉ'), (!dernier.refuse && okR) ? 'or' : 'encre'), el('strong', { text: dernier.refuse ? 'Forge refusée' : (okR ? 'Forge réussie' : 'Forge ratée') })),
        el('p', { class: 'jv-forge-resultat-detail', text: deltaTxt + (jetonsR.length ? ' · ' + jetonsR.join(' · ') : '') })));
    }
    droite.appendChild(el('p', { class: 'jv-forge-bareme', text: forgeReelle() ? 'Taux de réussite et coût fournis par le serveur (état forge) ; les pierres proviennent du stock serveur ; historique et dernier résultat reflètent l’état serveur.' : 'Barème : taux de base +1 à +5 : 100 % · +6 : 70 % · +7 : 55 % · +8 : 40 % · +9 : 30 % · +10 : 20 % · +11 : 15 % · +12–13 : 10 % · +14–15 : 5 % (chance = base + pierre, plafonnée à 100 %) ; coût (niveau actuel + 1) × 40 pièces ; échec sans protection : −1 niveau (+1 à +4), −2 (+5 à +9), −3 (+10 à +15) ; pierres épique et légendaire protègent.' }));
    wrap.appendChild(droite);
    out.push(wrap);
    var hist = el('section', { class: 'jv-forge-hist', 'aria-label': 'Historique des tentatives de forge' });
    hist.appendChild(el('p', { class: 'jv-sec-titre', text: 'Historique des tentatives (' + S.forge.essais + ')' }));
    if (!S.forge.historique.length) hist.appendChild(el('p', { class: 'jv-vide', text: 'Aucune tentative pour l’instant.' }));
    else {
      var ol = el('ol', { class: 'jv-forge-hist-liste' });
      S.forge.historique.slice(0, 10).forEach(function (h) {
        var res = h.reussi ? 'Réussi +1' : (h.protection ? 'Raté — protégé (0)' : (h.delta === 0 ? 'Raté — 0' : 'Raté ' + h.delta));
        var morceaux = [h.nom + ' +' + h.avant + ' → +' + h.apres];
        if (h.pierre) morceaux.push('pierre ' + h.pierre.toLowerCase());
        if (typeof h.chance === 'number') morceaux.push(h.chance + ' %');
        morceaux.push(res);
        ol.appendChild(el('li', { class: 'jv-forge-hist-ligne ' + (h.reussi ? 'jv-forge-hist-ligne--ok' : 'jv-forge-hist-ligne--ko') },
          el('span', { class: 'jv-forge-hist-rang', text: '#' + h.rang }),
          el('span', { class: 'jv-forge-hist-txt', text: morceaux.join(' · ') })));
      });
      hist.appendChild(ol);
    }
    out.push(hist);
    return out;
  }
  function remplirForgeOverlay(corps, focusFk) {
    corps.textContent = '';
    contenuForge().forEach(function (k) { if (k) corps.appendChild(k); });
    if (forgeOverlay.root) {
      var selNow = itemById(M.forge.sel);
      var titreEl = forgeOverlay.root.querySelector('#jv-forge-popup-titre');
      if (titreEl) titreEl.textContent = selNow ? ('Forge — ' + nomForge(selNow)) : 'Forge';
    }
    if (focusFk && forgeOverlay.root) {
      if (!focusCles([focusFk], corps)) {
        var f = forgeOverlay.root.querySelector('.jv-forge-popup-fermer');
        if (f && f.focus) { try { f.focus({ preventScroll: true }); } catch (eF) { f.focus(); } }
      }
    }
  }
  function rafraichirForgeOverlay(focusFk) {
    if (!forgeOverlay.open || !forgeOverlay.root) return;
    var corps = forgeOverlay.root.querySelector('.jv-forge-popup-corps');
    if (corps) remplirForgeOverlay(corps, focusFk || null);
  }
  function ouvrirForgeOverlay(opts) {
    opts = opts || {};
    if (forgeOverlay.open || !refs || !refs.root) return;
    if (opts.itemId && itemForgeSelectionnable(opts.itemId)) M.forge.sel = opts.itemId;
    if (!M.forge.sel || !itemForgeSelectionnable(M.forge.sel)) M.forge.sel = invForgeCibleDefaut();
    var act = opts.origine || D.activeElement;
    forgeOverlay.retourFocus = (!opts.depuisBoot && act && act !== D.body && act.focus && act.getAttribute) ? act : null;
    forgeOverlay.cleOrigine = opts.cleOrigine || (opts.origine && opts.origine.getAttribute ? opts.origine.getAttribute('data-slot') : null) || null;
    forgeOverlay.objetId = M.forge.sel || null;
    forgeOverlay.enCours = false;
    if (!opts.depuisBoot) envoyer('forge.open', { slot: forgeSlotCourant(), itemId: forgeOverlay.objetId });
    forgeOverlay.open = true;
    forgeOverlay.fige = !!opts.fige;
    forgeOverlay.stale = false;
    if (!palierForge(M.forge.pierre)) M.forge.pierre = 'commune';
    var root = el('div', { class: 'jv-forge-popup', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'jv-forge-popup-titre', data: { popup: 'forge' } });
    var fond = el('div', { class: 'jv-forge-popup-fond', 'aria-hidden': 'true' });
    fond.addEventListener('click', function () { fermerForgeOverlay(true); });
    var cadre = el('div', { class: 'jv-forge-popup-cadre' });
    var fermer = el('button', { class: 'jv-forge-popup-fermer', type: 'button', 'aria-label': 'Fermer la Forge (Échap)', title: 'Fermer (Échap)', data: { fkey: 'forge-popup-fermer' }, text: '×' });
    fermer.addEventListener('click', function () { fermerForgeOverlay(true); });
    var tete = el('header', { class: 'jv-forge-popup-tete' },
      el('div', { class: 'jv-forge-popup-titres' },
        el('p', { class: 'jv-rubrique-label', text: 'La Forge des quais · hors livre' }),
        el('h2', { class: 'jv-forge-popup-titre', id: 'jv-forge-popup-titre', text: 'Forge' }),
        el('p', { class: 'jv-forge-popup-sous', text: 'Renforcez armes et armures possédées de +0 à +' + forgeMax() + '.' }),
        forgeReelle() ? null : el('span', { class: 'jv-forge-popup-demo', text: 'Démo' })));
    var corps = el('div', { class: 'jv-forge-popup-corps' });
    cadre.appendChild(fermer);
    cadre.appendChild(tete);
    cadre.appendChild(corps);
    root.appendChild(fond);
    root.appendChild(cadre);
    forgeOverlay.root = root;
    refs.root.appendChild(root);
    remplirForgeOverlay(corps, null);
    HTML.dataset.forgePopup = '1';
    if (!opts.depuisBoot && !S.capture) { try { fermer.focus({ preventScroll: true }); } catch (e1) { fermer.focus(); } }
    masquerFondModal();
    var selOuv = itemById(M.forge.sel);
    announce('Forge ouverte' + (selOuv ? ' — ' + nomForge(selOuv) : '') + '.');
    son(440);
  }
  function fermerForgeOverlay(rendreFocus, sansRefresh) {
    if (!forgeOverlay.open) return;
    var root = forgeOverlay.root, retour = forgeOverlay.retourFocus, stale = forgeOverlay.stale;
    var cleOrigine = forgeOverlay.cleOrigine, objetId = forgeOverlay.objetId;
    forgeOverlay.open = false; forgeOverlay.root = null; forgeOverlay.retourFocus = null; forgeOverlay.cleOrigine = null; forgeOverlay.objetId = null; forgeOverlay.fige = false; forgeOverlay.stale = false; forgeOverlay.enCours = false;
    if (root && root.parentNode) root.parentNode.removeChild(root);
    restaurerFondModal();
    HTML.removeAttribute('data-forge-popup');
    var fkeyCible = null;
    if (cleOrigine) fkeyCible = invFkeySlot(cleOrigine);
    else if (objetId) {
      var cleObj = invCleDeItem(objetId);
      if (cleObj) fkeyCible = invFkeySlot(cleObj);
      else {
        var eqTrouve = null;
        (S.p.equipementResume || []).forEach(function (x) { if (!eqTrouve && x.itemId === objetId) eqTrouve = x.slot; });
        if (eqTrouve) fkeyCible = 'inv-equip-' + eqTrouve;
      }
    }
    if (stale && !sansRefresh) refresh(false, fkeyCible || []);
    if (rendreFocus && !S.capture) {
      var cible = fkeyCible && refs && refs.folio ? refs.folio.querySelector('[data-fkey="' + fkeyCible + '"]') : null;
      if (!cible && cleOrigine && refs && refs.folio) cible = refs.folio.querySelector('.jv-inv-slot[data-slot="' + cleOrigine + '"]');
      if (!cible) cible = (retour && D.contains(retour) && retour.focus && !(retour.closest && retour.closest('[hidden]'))) ? retour : null;
      if (!cible && refs && refs.folio) cible = refs.folio.querySelector('.jv-inv-fenetre') || refs.folio;
      if (cible && cible.focus) { try { cible.focus({ preventScroll: true }); } catch (e2) { cible.focus(); } }
    }
  }

  /* ── §31 · La Ménagerie du quai — compagnons (démonstration) ── */
  var COMPAGNONS_DEMO = [
    { id: 'crabier', nom: 'Brindille', espece: 'Bébé crabier des abysses', rarete: 'uncommon', niveau: 4, xp: 35, xpMax: 120, bonus: '+5 % dégâts', talent: 'Pince tenace', talentDesc: 'Ajoute +5 % aux dégâts infligés.', loyaute: 62, image: 'img/compagnons/crabier.png' },
    { id: 'meduse', nom: 'Lueur', espece: 'Méduse des brumes', rarete: 'rare', niveau: 6, xp: 70, xpMax: 180, bonus: '+10 endurance', talent: 'Éclaire la nuit', talentDesc: 'Un halo pâle dissipe la brume autour de vous.', loyaute: 74, image: 'img/compagnons/meduse.png' },
    { id: 'golem', nom: 'Récif', espece: 'Golem de corail', rarete: 'epic', niveau: 8, xp: 140, xpMax: 260, bonus: '+12 % armure', talent: 'Rempart de corail', talentDesc: 'Encaisse le premier coup de chaque expédition.', loyaute: 55, image: 'img/compagnons/golem.png' },
    { id: 'noye', nom: 'Barnabé', espece: 'Noyé des quais', rarete: 'legendary', niveau: 3, xp: 10, xpMax: 90, bonus: '+8 % vitesse', talent: 'Souffle des quais', talentDesc: 'Soigne passivement 1 PV toutes les 5 s.', loyaute: 41, image: 'img/compagnons/noye.png' }
  ];
  var COMPAGNONS_A_DECOUVRIR = [
    { id: 'bernard', nom: 'Bernard', espece: 'Bernard-l’ermite des quais', rarete: 'common', indice: 'Coquille tiède sur les pontons.', image: '' },
    { id: 'miette', nom: 'Miette', espece: 'Mouette rieuse du port', rarete: 'common', indice: 'Vole les miettes de pain.', image: '' },
    { id: 'fanal', nom: 'Fanal', espece: 'Lanterne des brumes', rarete: 'uncommon', indice: 'Une lueur qui suit les barques.', image: '' },
    { id: 'pince', nom: 'Pince', espece: 'Crabe violoniste', rarete: 'uncommon', indice: 'Claque des pinces à marée basse.', image: '' },
    { id: 'filet', nom: 'Filet', espece: 'Anguille des roseaux', rarete: 'rare', indice: 'Se faufile entre les filets.', image: '' },
    { id: 'lune', nom: 'Clair de lune', espece: 'Méduse lunaire', rarete: 'rare', indice: 'Brille les soirs sans lune.', image: '' },
    { id: 'branchie', nom: 'Branchie', espece: 'Limule des abysses', rarete: 'epic', indice: 'Carapace bleue venue du fond.', image: '' },
    { id: 'abysse', nom: 'Abysse', espece: 'Jeune poulpe des abysses', rarete: 'legendary', indice: 'Huit tentacules dans la brume.', image: '' }
  ];
  var ALIMENTS_DEMO = { pain: { nom: 'Pain', loyaute: 12, xp: 20 } };
  function compagnonsReels() { return !!(S.pets && S.pets.reel); }
  function compagnonsInconnus() {
    return (S.pets && S.pets.reel && Array.isArray(S.pets.inconnus)) ? S.pets.inconnus : COMPAGNONS_A_DECOUVRIR;
  }
  function compagnonById(id) {
    if (!S.pets || !S.pets.liste) return null;
    for (var i = 0; i < S.pets.liste.length; i++) if (S.pets.liste[i].id === id) return S.pets.liste[i];
    return null;
  }
  function compagnonActif() { return S.pets && S.pets.actif ? compagnonById(S.pets.actif) : null; }
  function tousCompagnons() {
    var out = [];
    (S.pets && S.pets.liste ? S.pets.liste : []).forEach(function (pet) {
      out.push({ id: pet.id, nom: pet.nom, espece: pet.espece, rarete: pet.rarete, decouvert: true, pet: pet });
    });
    compagnonsInconnus().forEach(function (c) {
      out.push({ id: c.id, nom: c.nom, espece: c.espece, rarete: c.rarete, indice: c.indice, decouvert: false, pet: null });
    });
    return out;
  }
  function compagnonCatalogue(id) {
    var list = tousCompagnons();
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }
  function alimentInfo(itemId) {
    if (S.pets && S.pets.alimentsReels) {
      var list = S.pets.aliments || [];
      for (var i = 0; i < list.length; i++) if (list[i].id === itemId) return list[i];
      return null;
    }
    return ALIMENTS_DEMO[itemId] || null;
  }
  function quantiteAliment(itemId) {
    if (S.pets && S.pets.alimentsReels) {
      var a = alimentInfo(itemId);
      return a ? (Number(a.q) || 0) : 0;
    }
    return S.sac[itemId] || 0;
  }
  function alimentsEnSac() {
    var out = [];
    if (S.pets && S.pets.alimentsReels) {
      (S.pets.aliments || []).forEach(function (a) {
        if (a && a.q > 0) out.push({ id: a.id, nom: a.nom, q: a.q, loyaute: a.loyaute, xp: a.xp });
      });
      return out;
    }
    Object.keys(ALIMENTS_DEMO).forEach(function (id) {
      var q = S.sac[id] || 0;
      if (q > 0) {
        var it = itemById(id);
        out.push({ id: id, nom: it ? it.nom : ALIMENTS_DEMO[id].nom, q: q, loyaute: ALIMENTS_DEMO[id].loyaute, xp: ALIMENTS_DEMO[id].xp });
      }
    });
    return out;
  }
  function pureNourrir(petId, itemId) {
    var pet = compagnonById(petId);
    if (!pet) return { ok: false, fb: fbErr('Compagnon introuvable.') };
    var food = alimentInfo(itemId);
    var it = itemById(itemId);
    if (!food) return { ok: false, fb: fbErr('Cet objet n’est pas comestible pour un compagnon.') };
    if (!(quantiteAliment(itemId) > 0)) return { ok: false, fb: fbErr('Plus de ' + (it ? it.nom : food.nom) + ' dans le sac.') };
    if (hotePresent()) return { ok: true, enAttente: true, fb: fbAttente('Repas demandé — en attente du serveur.') };
    S.sac[itemId] -= 1;
    var loyAv = pet.loyaute;
    pet.loyaute = Math.min(100, pet.loyaute + food.loyaute);
    pet.xp += food.xp;
    var monte = 0;
    while (pet.xp >= pet.xpMax) {
      pet.xp -= pet.xpMax;
      pet.niveau += 1;
      pet.xpMax = Math.round((pet.xpMax * 1.25) / 10) * 10;
      monte++;
    }
    var entree = { petId: pet.id, nom: pet.nom, item: itemId, itemNom: it ? it.nom : food.nom, loyaute: pet.loyaute - loyAv, loyauteApres: pet.loyaute, xp: food.xp, niveau: pet.niveau, monte: monte };
    S.pets.historique.unshift(entree);
    if (S.pets.historique.length > 20) S.pets.historique.length = 20;
    S.pets.dernier = entree;
    var txt = pet.nom + ' mange ' + entree.itemNom + ' : +' + entree.loyaute + ' loyauté, +' + food.xp + ' XP' + (monte ? ' — niveau ' + pet.niveau + ' atteint !' : '') + '.';
    return { ok: true, entree: entree, fb: fbOk(txt, monte ? 'NIVEAU' : 'NOURI') };
  }
  function uiChoisirCompagnon(id) {
    if (!compagnonCatalogue(id)) return;
    M.comp.sel = id; M.comp.fb = null; M.comp.stamp = null;
    refresh(true, 'comp-carte-' + id);
    son(260);
  }
  function uiActiverCompagnon(id) {
    var pet = compagnonById(id || M.comp.sel);
    if (!pet) return;
    M.comp.sel = pet.id;
    if (hotePresent()) {
      if (!envoyer('companion.activate', { petId: pet.id })) {
        setFb('comp', fbErr('Serveur indisponible — activation impossible.'));
        refresh(true, []);
        son(180);
        return;
      }
      setFb('comp', fbAttente('Activation de ' + pet.nom + ' demandée — en attente du serveur.'));
      refresh(true, []);
      son(380);
      return;
    }
    S.pets.actif = pet.id;
    envoyer('companion.activate', { petId: pet.id });
    setFb('comp', fbOk(pet.nom + ' est désormais votre compagnon actif (' + pet.espece + ').', 'ACTIF'));
    refresh(true, 'comp-renvoyer');
    son(460);
  }
  function uiRenvoyerCompagnon() {
    var pet = compagnonActif();
    if (!pet) return;
    if (hotePresent()) {
      if (!envoyer('companion.dismiss', { petId: pet.id })) {
        setFb('comp', fbErr('Serveur indisponible — renvoi impossible.'));
        refresh(true, []);
        son(180);
        return;
      }
      setFb('comp', fbAttente('Renvoi de ' + pet.nom + ' demandé — en attente du serveur.'));
      refresh(true, []);
      son(260);
      return;
    }
    S.pets.actif = null;
    envoyer('companion.dismiss', { petId: pet.id });
    setFb('comp', fbOk(pet.nom + ' est renvoyé au repos.', 'RENVOYÉ'));
    refresh(true, 'comp-activer');
    son(260);
  }
  function uiNourrirCompagnon(itemId, petId) {
    var cible = petId || M.comp.sel;
    if (!cible) return;
    var r = pureNourrir(cible, itemId);
    if (r.ok) {
      var payloadRepas = { petId: cible, itemId: itemId };
      var slotAliment = slotAlimentSac(itemId);
      if (slotAliment >= 0) payloadRepas.slot = slotAliment;
      envoyer('companion.feed', payloadRepas);
    }
    setFb('comp', r.fb);
    refresh(true, r.ok && !r.enAttente ? ['comp-nourrir-' + itemId, 'comp-carte-' + cible] : []);
    son(r.ok ? 420 : 180);
  }
  /* ── §37/§38 · Popup fiche compagnon (modale) ─────────────── */
  var popupComp = { open: false, id: null, root: null, retourFocus: null, fige: false };
  function remplirPopupCompagnon(cadre, entry, focusFk) {
    cadre.textContent = '';
    var fermer = el('button', { class: 'jv-comp-popup-fermer', type: 'button', 'aria-label': 'Fermer la fiche du compagnon (Échap)', title: 'Fermer (Échap)', data: { fkey: 'comp-popup-fermer' }, text: '×' });
    fermer.addEventListener('click', function () { fermerPopupCompagnon(true); });
    cadre.appendChild(fermer);
    var fbComp = retour(M.comp.fb);
    if (fbComp) cadre.appendChild(fbComp);
    var reelPf = compagnonsReels();
    if (!entry.decouvert) {
      cadre.appendChild(el('div', { class: 'jv-comp-popup-nondecouvert' },
        el('div', { class: 'jv-comp-popup-silhouette', 'aria-hidden': 'true', text: '?' }),
        el('p', { class: 'jv-rubrique-label', text: 'Collection' + (reelPf ? '' : ' — démo') }),
        el('h2', { class: 'jv-comp-popup-titre', id: 'jv-comp-popup-titre', text: 'Compagnon non découvert' }),
        el('p', { class: 'jv-comp-popup-message', text: 'À découvrir en explorant Tideworn.' }),
        el('div', { class: 'jv-fiche-meta' },
          tagRarete(entry.rarete),
          tag('???', 'jv-tag--etat'),
          reelPf ? null : tag('Démo', 'jv-tag--etat')),
        entry.indice ? el('p', { class: 'jv-petit jv-comp-popup-indice', text: 'Indice : ' + entry.indice }) : null));
      if (focusFk) { var fb0 = cadre.querySelector('[data-fkey="' + focusFk + '"]'); if (fb0) fb0.focus(); }
      return;
    }
    var pet = entry.pet;
    var estActif = S.pets.actif === pet.id;
    var actions = el('div', { class: 'jv-actions jv-actions--tete jv-comp-popup-actions' });
    actions.appendChild(btn('Activer', { variante: 'activer', icon: 'check', fkey: 'comp-popup-activer', disabled: estActif, aria: 'Activer ' + pet.nom + ' comme compagnon actif', click: function () { uiActiverCompagnon(pet.id); rafraichirPopupCompagnon('comp-popup-activer'); } }));
    actions.appendChild(btn('Renvoyer', { variante: 'renvoyer', icon: 'close', fkey: 'comp-popup-renvoyer', disabled: !estActif, aria: 'Renvoyer ' + pet.nom + ' au repos', click: function () { uiRenvoyerCompagnon(); rafraichirPopupCompagnon('comp-popup-renvoyer'); } }));
    cadre.appendChild(el('div', { class: 'jv-comp-popup-tete' },
      el('div', { class: 'jv-comp-portrait ' + rareClass(pet.rarete) },
        pictoSvg('compagnons', 'jv-pix jv-comp-illustration')),
      el('div', { class: 'jv-comp-popup-titres' },
        el('p', { class: 'jv-rubrique-label', text: 'Fiche du compagnon' + (reelPf ? '' : ' — démo') }),
        el('h2', { class: 'jv-comp-popup-titre', id: 'jv-comp-popup-titre', text: pet.nom }),
        el('div', { class: 'jv-fiche-meta' },
          tagRarete(pet.rarete),
          tag(pet.espece, 'jv-tag--acc'),
          reelPf ? null : tag('Démo', 'jv-tag--etat'),
          estActif ? tag('Actif', 'jv-tag--suivi') : tag('Au repos', 'jv-tag--etat'),
          M.comp.stamp ? tampon(M.comp.stamp, 'or') : null),
        el('p', { class: 'jv-fiche-lore', text: pet.talent + ' — ' + pet.talentDesc }),
        actions)));
    var dl = el('dl', { class: 'jv-fiche-stats jv-comp-popup-stats' });
    ajouterLigneDL(dl, 'Niveau', String(pet.niveau));
    ajouterLigneDL(dl, 'Bonus', pet.bonus);
    ajouterLigneDL(dl, 'Loyauté', pet.loyaute + ' / 100');
    cadre.appendChild(dl);
    cadre.appendChild(el('div', { class: 'jv-comp-jauges jv-comp-popup-xp' },
      jauge('XP — niveau ' + pet.niveau + ' → ' + (pet.niveau + 1), pet.xp, pet.xpMax, 'acc')));
    cadre.appendChild(el('p', { class: 'jv-sec-titre', text: 'Nourrir (objet du sac)' }));
    var foods = alimentsEnSac();
    if (!foods.length) cadre.appendChild(el('p', { class: 'jv-vide', text: 'Aucun aliment dans le sac.' }));
    foods.forEach(function (f) {
      cadre.appendChild(el('div', { class: 'jv-comp-nourriture' },
        el('span', { class: 'jv-comp-food-txt', text: f.nom + ' ×' + f.q + ' — +' + f.loyaute + ' loyauté, +' + f.xp + ' XP' }),
        btn('Nourrir', { petit: true, icon: 'spark', fkey: 'comp-popup-nourrir-' + f.id, aria: 'Nourrir ' + pet.nom + ' avec ' + f.nom, click: function () { uiNourrirCompagnon(f.id, pet.id); rafraichirPopupCompagnon('comp-popup-nourrir-' + f.id); } })));
    });
    var hist = el('div', { class: 'jv-comp-hist' });
    hist.appendChild(el('p', { class: 'jv-rubrique-label', text: 'Historique des repas' }));
    if (!S.pets.historique.length) hist.appendChild(el('p', { class: 'jv-vide', text: 'Aucun repas servi pour l’instant.' }));
    else {
      var ol = el('ol', { class: 'jv-comp-hist-liste' });
      S.pets.historique.slice(0, 8).forEach(function (h) {
        ol.appendChild(el('li', { class: 'jv-comp-hist-ligne', text: h.nom + ' a mangé ' + h.itemNom + ' · +' + h.loyaute + ' loyauté · +' + h.xp + ' XP' + (h.monte ? ' · niveau ' + h.niveau + ' atteint' : '') }));
      });
      hist.appendChild(ol);
    }
    cadre.appendChild(hist);
    if (!reelPf) cadre.appendChild(el('p', { class: 'jv-petit', text: 'Prototype de démonstration — aucun système de compagnons dans les données réelles du jeu.' }));
    if (focusFk) {
      var fb1 = cadre.querySelector('[data-fkey="' + focusFk + '"]');
      if (fb1 && fb1.focus) { try { fb1.focus({ preventScroll: true }); } catch (e1) { fb1.focus(); } }
    }
  }
  function fermerPopupCompagnon(rendreFocus) {
    if (!popupComp.open) return;
    var root = popupComp.root, retour = popupComp.retourFocus;
    popupComp.open = false; popupComp.id = null; popupComp.root = null; popupComp.fige = false;
    if (root && root.parentNode) root.parentNode.removeChild(root);
    restaurerFondModal();
    HTML.removeAttribute('data-comp-popup');
    if (rendreFocus && !S.capture) {
      var cible = (retour && D.contains(retour) && retour.focus) ? retour : (refs && refs.folio ? refs.folio.querySelector('.jv-rh-carte[aria-current="true"]') : null);
      if (cible && cible.focus) { try { cible.focus({ preventScroll: true }); } catch (e2) { cible.focus(); } }
    }
  }
  function rafraichirPopupCompagnon(focusFk) {
    if (!popupComp.open || !popupComp.root) return;
    var entry = compagnonCatalogue(popupComp.id);
    if (!entry) { fermerPopupCompagnon(false); return; }
    var cadre = popupComp.root.querySelector('.jv-comp-popup-cadre');
    if (cadre) remplirPopupCompagnon(cadre, entry, focusFk || null);
  }
  function ouvrirPopupCompagnon(id, opts) {
    opts = opts || {};
    var entry = compagnonCatalogue(id);
    if (!entry) return;
    if (popupComp.open) fermerPopupCompagnon(false);
    popupComp.open = true; popupComp.id = entry.id; popupComp.fige = !!opts.fige;
    var act = D.activeElement;
    popupComp.retourFocus = (!opts.depuisBoot && act && act !== D.body && act.focus && act.getAttribute) ? act : null;
    var root = el('div', { class: 'jv-comp-popup', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'jv-comp-popup-titre', data: { popup: entry.id, decouvert: entry.decouvert ? '1' : '0' } });
    var fond = el('div', { class: 'jv-comp-popup-fond', 'aria-hidden': 'true' });
    fond.addEventListener('click', function () { fermerPopupCompagnon(true); });
    var cadre = el('div', { class: 'jv-comp-popup-cadre' });
    remplirPopupCompagnon(cadre, entry, null);
    root.appendChild(fond);
    root.appendChild(cadre);
    popupComp.root = root;
    if (refs && refs.root) refs.root.appendChild(root);
    HTML.dataset.compPopup = entry.decouvert ? entry.id : 'non-decouvert';
    if (!opts.depuisBoot && !S.capture) {
      var bf = cadre.querySelector('.jv-comp-popup-fermer');
      if (bf && bf.focus) { try { bf.focus({ preventScroll: true }); } catch (e3) { bf.focus(); } }
    }
    masquerFondModal();
  }

  function renderComp() {
    /* S.pets alimenté par projeterCompagnonsHote (L2) ; démo conservée si demo:true. */
    var m = menuById('compagnons');
    var out = [];
    var reelComp = compagnonsReels();
    out.push(paveFolio(m, reelComp ? 'La collection des compagnons du port — un seul actif à la fois.' : 'La collection des compagnons du port — prototype de démonstration.', reelComp ? null : el('span', { text: 'Démo' })));
    out.push(retour(M.comp.fb));
    var total = S.pets.liste.length + compagnonsInconnus().length;
    var tous = tousCompagnons();
    var vis = tous.filter(function (e) { return M.comp.filtre !== 'decouverts' || e.decouvert; });
    var triComp = {
      rarete: function (a, b) { return (RAR_RANG[a.rarete] - RAR_RANG[b.rarete]) || String(a.nom).localeCompare(String(b.nom), 'fr') || String(a.id).localeCompare(String(b.id)); },
      nom: function (a, b) { return String(a.decouvert ? a.nom : '??? ' + a.id).localeCompare(String(b.decouvert ? b.nom : '??? ' + b.id), 'fr', { numeric: true }); },
      niveau: function (a, b) { return ((b.pet ? b.pet.niveau : 0) - (a.pet ? a.pet.niveau : 0)) || String(a.nom).localeCompare(String(b.nom), 'fr'); }
    }[M.comp.tri];
    if (triComp) vis.sort(triComp);
    if (!vis.some(function (e) { return e.id === M.comp.sel; })) M.comp.sel = vis.length ? vis[0].id : null;
    var selEntry = M.comp.sel ? compagnonCatalogue(M.comp.sel) : null;
    var wrap = el('div', { class: 'jv-comp' });
    var gauche = el('div', { class: 'jv-comp-liste' });
    gauche.appendChild(el('div', { class: 'jv-rangee-tete' },
      el('p', { class: 'jv-rubrique-label', text: 'Collection — ' + total + ' compagnons' + (reelComp ? '' : ' (démo)') }),
      el('p', { class: 'jv-petit', text: 'Un seul compagnon actif à la fois.' })));
    gauche.appendChild(barreControles([
      controleSelect('Tri', 'comp-tri', M.comp.tri, [['rarete', 'Rareté puis nom'], ['nom', 'Nom A → Z'], ['niveau', 'Niveau (décroissant)']], function (v) { M.comp.tri = v; refresh(true, 'comp-tri'); }),
      controleSelect('Filtre', 'comp-filtre', M.comp.filtre, [['tous', 'Tous'], ['decouverts', 'Découverts']], function (v) { M.comp.filtre = v; refresh(true, 'comp-filtre'); })
    ], 'Découverts ' + S.pets.liste.length + ' / ' + total + ' · ' + vis.length + ' sur ' + total, 'Tri et filtres des compagnons'));
    var cartes = [];
    vis.forEach(function (entry) {
      var choisi = entry.id === M.comp.sel;
      if (entry.decouvert) {
        var pet = entry.pet;
        var estActif = S.pets.actif === pet.id;
        var lib = pet.nom + ' — ' + pet.espece + ' — ' + rareteNom(pet.rarete) + ' — niveau ' + pet.niveau + (estActif ? ' — actif' : ' — au repos');
        var b = el('button', { class: 'jv-comp-carte jv-rh-carte ' + rareClass(pet.rarete) + (choisi ? ' jv-comp-carte--choisie' : ''), type: 'button', 'aria-pressed': choisi ? 'true' : 'false', 'aria-current': choisi ? 'true' : null, 'aria-label': lib + ' — ouvrir la fiche', data: { fkey: 'comp-carte-' + pet.id, comp: pet.id } },
          pictoSvg('compagnons', 'jv-pix jv-comp-mini'),
          el('span', { class: 'jv-comp-carte-corps' },
            el('span', { class: 'jv-comp-carte-nom', text: pet.nom }),
            el('span', { class: 'jv-comp-carte-espece', text: pet.espece + ' · Niveau ' + pet.niveau }),
            el('span', { class: 'jv-comp-carte-meta', text: rareteNom(pet.rarete) + ' · ' + pet.bonus })),
          el('span', { class: 'jv-comp-carte-droite' },
            estActif ? el('span', { class: 'jv-comp-badge', text: 'Actif' }) : el('span', { class: 'jv-comp-repos', text: 'Au repos' }),
            el('span', { class: 'jv-comp-carte-loy', text: 'Loyauté ' + pet.loyaute + ' / 100' })));
        b.addEventListener('click', function () { ouvrirPopupCompagnon(pet.id); });
        cartes.push(b);
      } else {
        var libI = 'Compagnon non découvert — ' + rareteNom(entry.rarete) + ' — à découvrir en explorant Tideworn';
        var bi = el('button', { class: 'jv-comp-carte jv-comp-carte--inconnu jv-rh-carte ' + rareClass(entry.rarete) + (choisi ? ' jv-comp-carte--choisie' : ''), type: 'button', 'aria-pressed': choisi ? 'true' : 'false', 'aria-current': choisi ? 'true' : null, 'aria-label': libI + ' — ouvrir la fiche', data: { fkey: 'comp-carte-' + entry.id, comp: entry.id } },
          el('span', { class: 'jv-comp-inconnu-med', 'aria-hidden': 'true', text: '?' }),
          el('span', { class: 'jv-comp-carte-corps' },
            el('span', { class: 'jv-comp-carte-nom', text: '???' }),
            el('span', { class: 'jv-comp-carte-espece', text: 'Compagnon non découvert' }),
            el('span', { class: 'jv-comp-carte-meta', text: rareteNom(entry.rarete) + ' · À découvrir' })),
          el('span', { class: 'jv-comp-carte-droite' }, tagRarete(entry.rarete)));
        bi.addEventListener('click', function () { ouvrirPopupCompagnon(entry.id); });
        cartes.push(bi);
      }
    });
    gauche.appendChild(construireRangee({ cls: 'jv-rh--comp', aria: 'Compagnons — collection complète', items: cartes, onKeySelect: function (btn) { uiChoisirCompagnon(btn.getAttribute('data-comp')); } }));
    wrap.appendChild(gauche);
    var droite = el('div', { class: 'jv-comp-fiche' });
    if (!selEntry) {
      droite.appendChild(vide('Aucun compagnon ne correspond à ce filtre.'));
    } else if (!selEntry.decouvert) {
      droite.appendChild(el('div', { class: 'jv-comp-resume-inconnu' },
        el('span', { class: 'jv-comp-popup-silhouette jv-comp-popup-silhouette--petite', 'aria-hidden': 'true', text: '?' }),
        el('div', null,
          el('p', { class: 'jv-rubrique-label', text: 'Compagnon non découvert' }),
          el('h3', { class: 'jv-fiche-titre', text: '???' }),
          el('div', { class: 'jv-fiche-meta' }, tagRarete(selEntry.rarete), tag('À découvrir', 'jv-tag--etat'), reelComp ? null : tag('Démo', 'jv-tag--etat')),
          el('p', { class: 'jv-petit', text: 'À découvrir en explorant Tideworn.' })),
        btn('Ouvrir la fiche', { petit: true, icon: 'spark', variante: 'or', fkey: 'comp-popup-ouvrir', click: function () { ouvrirPopupCompagnon(selEntry.id); } })));
    } else {
      var sel = selEntry.pet;
      var estActifSel = S.pets.actif === sel.id;
      var actions = el('div', { class: 'jv-actions jv-actions--tete' });
      if (estActifSel) actions.appendChild(btn('Renvoyer', { variante: 'renvoyer', icon: 'close', fkey: 'comp-renvoyer', aria: 'Renvoyer ' + sel.nom + ' au repos', click: uiRenvoyerCompagnon }));
      else actions.appendChild(btn('Activer', { variante: 'activer', icon: 'check', fkey: 'comp-activer', aria: 'Activer ' + sel.nom + ' comme compagnon actif', click: function () { uiActiverCompagnon(sel.id); } }));
      actions.appendChild(btn('Ouvrir la fiche complète', { petit: true, icon: 'spark', fkey: 'comp-popup-ouvrir', click: function () { ouvrirPopupCompagnon(sel.id); } }));
      droite.appendChild(el('div', { class: 'jv-detail-tete' },
        el('div', { class: 'jv-comp-portrait ' + rareClass(sel.rarete) },
          pictoSvg('compagnons', 'jv-pix jv-comp-illustration')),
        el('div', { class: 'jv-detail-corps' },
          el('p', { class: 'jv-rubrique-label', text: 'Compagnon sélectionné — résumé' }),
          el('h3', { class: 'jv-fiche-titre', text: sel.nom }),
          el('div', { class: 'jv-fiche-meta' },
            tagRarete(sel.rarete),
            tag(sel.espece, 'jv-tag--acc'),
            reelComp ? null : tag('Démo', 'jv-tag--etat'),
            estActifSel ? tag('Actif', 'jv-tag--suivi') : tag('Au repos', 'jv-tag--etat'),
            M.comp.stamp ? tampon(M.comp.stamp, 'or') : null),
          actions)));
      droite.appendChild(el('p', { class: 'jv-fiche-lore', text: sel.talent + ' — ' + sel.talentDesc }));
      var dl = el('dl', { class: 'jv-fiche-stats' });
      ajouterLigneDL(dl, 'Niveau', String(sel.niveau));
      ajouterLigneDL(dl, 'Bonus', sel.bonus);
      ajouterLigneDL(dl, 'Loyauté', sel.loyaute + ' / 100');
      droite.appendChild(dl);
      droite.appendChild(el('div', { class: 'jv-comp-jauges' },
        jauge('XP — niveau ' + sel.niveau + ' → ' + (sel.niveau + 1), sel.xp, sel.xpMax, 'acc')));
    }
    if (!reelComp) droite.appendChild(el('p', { class: 'jv-petit', text: 'Prototype de démonstration — aucun système de compagnons dans les données réelles du jeu.' }));
    wrap.appendChild(droite);
    out.push(wrap);
    return out;
  }

  function renderE7() {
    /* S.settings alimenté par projeterReglagesHote (state.reglages.valeurs). */
    var m = menuById('e7-reglages'), st = S.settings;
    var out = [];
    out.push(paveFolio(m, 'Réglages de la démonstration — appliqués aussitôt, non persistés au rechargement.', null));
    out.push(el('div', { class: 'jv-retour-slot' }, retour(M.e7.fb)));
    var wrap = el('div', { class: 'jv-reglages' });
    var gauche = el('div', null);
    gauche.appendChild(secTitre('Confort de lecture'));
    gauche.appendChild(el('div', { class: 'jv-regle jv-regle--large' },
      el('div', null,
        el('span', { class: 'jv-regle-nom', text: 'Densité du texte' }),
        el('span', { class: 'jv-regle-desc', text: 'Texte, interlignes, marges et aperçu.' })),
      el('div', { class: 'jv-puces', role: 'group', 'aria-label': 'Densité du texte' },
        puceRadio('Normal', st.densite === 'normal', function () { uiReglage('densite', 'normal'); }, 'e7-densite-normal'),
        puceRadio('Compact', st.densite === 'compact', function () { uiReglage('densite', 'compact'); }, 'e7-densite-compact'),
        puceRadio('Large', st.densite === 'large', function () { uiReglage('densite', 'large'); }, 'e7-densite-large'))));
    gauche.appendChild(el('div', { class: 'jv-regle' },
      el('div', null,
        el('span', { class: 'jv-regle-nom', text: 'Contraste élevé' }),
        el('span', { class: 'jv-regle-desc', text: 'Encre plus noire, papier plus clair.' })),
      interrupteur(st.contraste === 'eleve', 'Contraste élevé', function () { uiReglage('contraste', S.settings.contraste !== 'eleve'); }, 'e7-contraste')));
    gauche.appendChild(el('div', { class: 'jv-regle jv-regle--large' },
      el('div', null,
        el('span', { class: 'jv-regle-nom', text: 'Mouvement' }),
        el('span', { class: 'jv-regle-desc', text: 'Auto suit le système ; Réduit coupe les animations ; Libre les force.' }),
        el('span', { class: 'jv-inter-etat', text: 'Effectif : ' + (mouvementReduit() ? 'réduit' : 'complet') + ' · système : ' + (S.reducedOS ? 'réduit' : 'complet') })),
      el('div', { class: 'jv-puces', role: 'group', 'aria-label': 'Mouvement' },
        puceRadio('Auto', st.mouvement === 'auto', function () { uiReglage('mouvement', 'auto'); }, 'e7-mouvement-auto'),
        puceRadio('Réduit', st.mouvement === 'reduit', function () { uiReglage('mouvement', 'reduit'); }, 'e7-mouvement-reduit'),
        puceRadio('Libre', st.mouvement === 'libre', function () { uiReglage('mouvement', 'libre'); }, 'e7-mouvement-libre'))));
    gauche.appendChild(el('div', { class: 'jv-regle' },
      el('div', null,
        el('span', { class: 'jv-regle-nom', text: 'Halo de la salle de lecture' }),
        el('span', { class: 'jv-regle-desc', text: 'Lueur dorée derrière le livre.' })),
      interrupteur(st.halo, 'Halo de la salle de lecture', function () { uiReglage('halo', !S.settings.halo); }, 'e7-halo')));
    gauche.appendChild(el('div', { class: 'jv-regle' },
      el('div', null,
        el('span', { class: 'jv-regle-nom', text: 'Sons d’interface' }),
        el('span', { class: 'jv-regle-desc', text: 'Notes brèves locales, désactivées par défaut.' })),
      interrupteur(st.sons, 'Sons d’interface', function () { uiReglage('sons', !S.settings.sons); }, 'e7-sons')));
    gauche.appendChild(el('div', { class: 'jv-regle' },
      el('div', null,
        el('span', { class: 'jv-regle-nom', text: 'Confirmation avant achat' }),
        el('span', { class: 'jv-regle-desc', text: 'Bon de confirmation avant achat en jeu.' })),
      interrupteur(st.confirmation, 'Confirmation avant achat', function () { uiReglage('confirmation', !S.settings.confirmation); }, 'e7-confirmation')));
    var valTourne = reglageTourne();
    var sortieTourne = el('output', { class: 'jv-vitesse-val', text: valTourne + ' ms' });
    var pctTourne = Math.round(((valTourne - TOURNE_MIN) / (TOURNE_MAX - TOURNE_MIN)) * 100);
    pctTourne = Math.max(0, Math.min(100, pctTourne));
    var fillTourne = el('span', { class: 'jv-vitesse-barre-fill' });
    fillTourne.style.setProperty('--p', pctTourne + '%');
    var barreTourne = el('div', { class: 'jv-vitesse-barre', role: 'presentation', title: 'Régler la vitesse du tourne-page (' + TOURNE_MIN + ' à ' + TOURNE_MAX + ' ms)' },
      el('span', { class: 'jv-vitesse-barre-piste' }, fillTourne));
    barreTourne.addEventListener('click', function (ev) {
      var r = barreTourne.getBoundingClientRect();
      if (!r.width) return;
      var ratio = Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width));
      var ms = TOURNE_MIN + Math.round((ratio * (TOURNE_MAX - TOURNE_MIN)) / TOURNE_PAS) * TOURNE_PAS;
      ms = clairTourne(ms, TOURNE_MS);
      if (ms !== reglageTourne()) uiReglage('tourne', ms);
    });
    var btnMoinsTourne = btn('−', { petit: true, fkey: 'e7-tourne-moins', aria: 'Réduire la vitesse du tourne-page de ' + TOURNE_PAS + ' ms', disabled: valTourne <= TOURNE_MIN, click: function () { uiReglage('tourne', reglageTourne() - TOURNE_PAS); } });
    var btnPlusTourne = btn('+', { petit: true, fkey: 'e7-tourne-plus', aria: 'Augmenter la vitesse du tourne-page de ' + TOURNE_PAS + ' ms', disabled: valTourne >= TOURNE_MAX, click: function () { uiReglage('tourne', reglageTourne() + TOURNE_PAS); } });
    gauche.appendChild(el('div', { class: 'jv-regle jv-regle--large' },
      el('div', null,
        el('span', { class: 'jv-regle-nom', text: 'Vitesse du tourne-page' }),
        el('span', { class: 'jv-regle-desc', text: 'Durée du tourne-page (200 à 1 500 ms) et du passage (× 1,8).' }),
        el('span', { class: 'jv-inter-etat', text: 'Valeur : ' + (valTourne === TOURNE_MS ? 'par défaut ' : '') + valTourne + ' ms' })),
      el('div', { class: 'jv-vitesse-ctrl' },
        btnMoinsTourne,
        barreTourne,
        btnPlusTourne,
        sortieTourne,
        btn('Essayer', { petit: true, icon: 'spark', fkey: 'e7-essayer', click: uiEssayerTourne }))));
    gauche.appendChild(el('div', { class: 'jv-actions' },
      btn('Réinitialiser les réglages', { icon: 'reglages', fkey: 'e7-reinit', click: uiReinitReglages })));
    var droite = el('div', null);
    droite.appendChild(el('p', { class: 'jv-rubrique-label', text: 'Aperçu de lecture' }));
    droite.appendChild(el('div', { class: 'jv-apercu' },
      el('p', { class: 'jv-apercu-tete', text: 'Le Journal du Veilleur' }),
      el('p', { class: 'jv-apercu-sous', text: 'Spécimen — ' + dateFr(S.date) }),
      el('p', { class: 'jv-apercu-titre', text: 'La brume des quais' }),
      el('p', { class: 'jv-apercu-texte jv-lettrine', text: 'La brume monte sur les quais déserts et les rodeurs s’y multiplient ; chassez-en quatre avant qu’elle ne se referme sur le port. Le Veilleur note l’heure, plie la dépêche et souffle sa lanterne.' }),
      el('p', { class: 'jv-apercu-pied' }, el('span', { text: 'Folio V · Quêtes' }), tampon('SPÉCIMEN', 'encre'))));
    wrap.appendChild(gauche);
    wrap.appendChild(droite);
    out.push(wrap);
    return out;
  }

  /* ── VIII · Les Cistes scellées ───────────────────────────── */
  function renderE8() {
    /* S.coffres / S.cles / S.histOuvertures alimentés par projeterCoffresHote (L1). */
    var m = menuById('e8-coffres');
    var out = [];
    out.push(paveFolio(m, 'Chaque coffre s’ouvre avec sa clé — les coffres restent toujours disponibles.', null));
    out.push(retour(M.e8.fb));
    var enAttente = S.tirage && !S.tirage.revele;
    var triE8 = M.e8.tri || 'prixAsc';
    var cmpE8 = {
      prixAsc: function (a, b) { return (Number(a.prix) || 0) - (Number(b.prix) || 0); },
      prixDesc: function (a, b) { return (Number(b.prix) || 0) - (Number(a.prix) || 0); },
      nom: function (a, b) { return String(a.nom || '').localeCompare(String(b.nom || ''), 'fr'); }
    }[triE8] || null;
    var tousCoffres = S.coffres.slice();
    if (cmpE8) tousCoffres.sort(cmpE8);
    var coffresVis = tousCoffres.filter(function (c) {
      if (M.e8.filtre === 'avec') return clesPossedees(c.id) > 0;
      if (M.e8.filtre === 'sans') return clesPossedees(c.id) < 1;
      return true;
    });
    if (!coffresVis.some(function (c) { return c.id === M.e8.sel; })) M.e8.sel = coffresVis.length ? coffresVis[0].id : null;
    var heroId = (S.tirage && coffreById(S.tirage.cisteId)) ? S.tirage.cisteId : (M.e8.sel ? M.e8.sel : null);
    var heroC = heroId ? coffreById(heroId) : null;
    // Rangée horizontale unique : les 4 coffres (cartes compactes, clé + stock du trousseau)
    var cartes = [];
    coffresVis.forEach(function (c) {
      var choisie = M.e8.sel === c.id;
      var scOuvert = !!(S.tirage && S.tirage.cisteId === c.id);
      var sc = spriteCoffreNode(c.id, scOuvert, 'jv-ciste-sprite', gravCoffre(scOuvert));
      var cles = clesPossedees(c.id);
      var corps = el('button', { class: 'jv-ciste-corps jv-rh-carte', type: 'button', 'aria-pressed': choisie ? 'true' : 'false', 'aria-current': choisie ? 'true' : null, 'aria-label': c.nom + ' — ' + cleNom(c.id) + ' ×' + cles + ' — ' + rareteNom(c.rarete), data: { fkey: 'e8-ciste-' + c.id } },
        sc,
        el('span', { class: 'jv-ciste-txt' },
          el('span', { class: 'jv-ciste-nom', text: c.nom }),
          el('span', { class: 'jv-ciste-desc', text: c.description }),
          el('span', { class: 'jv-ciste-meta' }, tagRarete(c.rarete), tag((c.lots || []).length + ' lots probables', 'jv-tag--acc'))),
        el('span', { class: 'jv-ciste-droite' },
          el('span', { class: 'jv-ciste-cle' + (cles > 0 ? ' jv-ciste-cle--ok' : ' jv-ciste-cle--vide') },
            cleIcone(c.id, 'jv-cle-icone--carte'), el('span', { text: '×' + cles })),
          el('span', { class: 'jv-petit', text: choisie ? 'Coffre choisi' : 'Choisir' })));
      corps.addEventListener('click', function () { uiChoisirCiste(c.id); });
      cartes.push(el('div', { class: 'jv-ciste' + (choisie ? ' jv-ciste--choisie' : '') }, corps));
    });
    var liste = el('div', { class: 'jv-cistes' },
      el('p', { class: 'jv-rubrique-label jv-etiquette-rangee', text: 'Coffres' }));
    liste.appendChild(barreControles([
      controleSelect('Tri', 'e8-tri', M.e8.tri, [['prixAsc', 'Clé : prix croissant'], ['prixDesc', 'Clé : prix décroissant'], ['nom', 'Nom A → Z']], function (v) { M.e8.tri = v; refresh(true, 'e8-tri'); }),
      controleSelect('Filtre', 'e8-filtre', M.e8.filtre, [['tous', 'Tous'], ['avec', 'Avec clé'], ['sans', 'Sans clé']], function (v) { M.e8.filtre = v; refresh(true, 'e8-filtre'); })
    ], cartes.length + ' sur ' + S.coffres.length, 'Tri et filtres des coffres'));
    if (cartes.length) liste.appendChild(construireRangee({ cls: 'jv-rh--e8', aria: 'Coffres', items: cartes }));
    else liste.appendChild(vide('Aucun coffre ne correspond à ce filtre.'));
    out.push(liste);
    // Détail du coffre sélectionné, sous la rangée, sur toute la largeur
    if (heroC) out.push(heroCoffre(heroC));
    var selHaut = M.e8.sel ? coffreById(M.e8.sel) : null;
    if (selHaut) {
      var clesSel = clesPossedees(selHaut.id);
      var attenteServeur = !!S.attenteCoffre;
      var attenteCeCoffre = attenteServeur && S.attenteCoffre === selHaut.id;
      var okCle = clesSel >= 1 && !enAttente && !attenteServeur;
      var libOuvrir = attenteServeur ? 'Tirage en cours…' : ('Ouvrir — 1 ' + cleLib(selHaut.id) + ' ×' + clesSel);
      var ariaOuvrir = attenteServeur ? 'Tirage en cours…'
        : (okCle ? 'Ouvrir le coffre avec 1 ' + cleLib(selHaut.id) + ' (×' + clesSel + ' possédée' + (clesSel > 1 ? 's' : '') + ')' : 'Ouvrir — aucune ' + cleLib(selHaut.id));
      var bOuvrir = el('button', { class: 'jv-btn jv-btn--plein jv-btn-cle', type: 'button', disabled: !okCle, 'aria-disabled': okCle ? null : 'true', 'aria-label': ariaOuvrir, data: { fkey: 'e8-ouvrir' } },
        cleIcone(selHaut.id, 'jv-cle-icone--btn'),
        el('span', { text: libOuvrir }));
      bOuvrir.addEventListener('click', function () { uiOuvrirCiste(selHaut.id); });
      var actionGauche = el('div', { class: 'jv-e8-panneau-gauche' }, bOuvrir);
      var noteCle;
      if (attenteServeur) noteCle = el('p', { class: 'jv-cle-info', text: attenteCeCoffre ? 'Tirage en cours…' : 'Tirage en cours sur le ' + coffreNom(S.attenteCoffre) + ' — patientez.' });
      else if (!clesSel) noteCle = el('p', { class: 'jv-cle-manque', text: 'Aucune ' + cleLib(selHaut.id) + ' — achetez une clé pour ouvrir ce coffre.' });
      else if (enAttente) noteCle = el('p', { class: 'jv-cle-info', text: 'Tirage précédent à révéler avant toute nouvelle ouverture.' });
      else noteCle = null;
      var bAcheter = el('button', { class: 'jv-btn jv-btn--or jv-btn-cle', type: 'button', data: { fkey: 'e8-acheter-cle' }, 'aria-label': 'Acheter une ' + cleLib(selHaut.id) + ' — ' + fmt(clePrix(selHaut.id)) + ' Wornium' },
        cleIcone(selHaut.id, 'jv-cle-icone--btn'),
        el('span', { text: 'Acheter une clé' }));
      bAcheter.addEventListener('click', function () { ouvrirPopupCle(selHaut.id); });
      var actionDroite = el('div', { class: 'jv-e8-panneau-droite' },
        bAcheter,
        el('span', { class: 'jv-cle-info', text: cleNom(selHaut.id) }));
      var actionHaut = el('div', { class: 'jv-e8-panneau', role: 'group', 'aria-label': 'Actions du coffre — ' + selHaut.nom },
        el('div', { class: 'jv-e8-panneau-ligne' }, actionGauche, actionDroite), noteCle);
      var heroNode = out.length ? out[out.length - 1] : null;
      var infosHero = heroNode && heroNode.querySelector ? heroNode.querySelector('.jv-coffre-infos') : null;
      if (infosHero) infosHero.appendChild(actionHaut);
      else out.push(actionHaut);
    }
    // §42 · petite ligne d'historique des ouvertures de la session (cliquable → récompense)
    var histListe = S.histOuvertures || [];
    var hist = el('section', { class: 'jv-hist-coffres', 'aria-label': 'Historique des ouvertures de coffres' },
      el('span', { class: 'jv-hist-titre', text: 'Ouvertures' }));
    if (!histListe.length) {
      hist.appendChild(el('span', { class: 'jv-hist-vide', text: 'Aucune ouverture pour l’instant.' }));
    } else {
      var histLignes = el('div', { class: 'jv-hist-lignes', role: 'group', 'aria-label': 'Dernières ouvertures' });
      histListe.forEach(function (eh) {
        var lotNomH = eh.lot ? (eh.lot.nom + ((eh.lot.quantite || 1) > 1 ? ' ×' + eh.lot.quantite : '')) : 'lot';
        var bH = el('button', { class: 'jv-hist-ligne', type: 'button', data: { fkey: 'e8-hist-' + eh.id }, 'aria-label': 'Réafficher la récompense — ' + eh.heure + ' — ' + eh.coffreNom + ' : ' + lotNomH },
          el('span', { class: 'jv-hist-heure', text: eh.heure }),
          el('span', { class: 'jv-hist-sep', 'aria-hidden': 'true', text: '—' }),
          el('span', { class: 'jv-hist-coffre', text: eh.coffreNom }),
          el('span', { class: 'jv-hist-fleche', 'aria-hidden': 'true', text: '▸' }),
          el('span', { class: 'jv-hist-lot', text: lotNomH }));
        bH.addEventListener('click', function () { uiOuvrirHistCoffre(eh.id); });
        histLignes.appendChild(bH);
      });
      hist.appendChild(histLignes);
    }
    out.push(hist);
    // Tirage de coffre en cours / révélé : rendu sur place (plus de folio XIII)
    var tt = S.tirage;
    if (tt) {
      var c0 = coffreById(tt.cisteId);
      var totalP = 0;
      if (c0) (c0.lots || []).forEach(function (l) { totalP += l.poids || 0; });
      var blocT = el('div', { class: 'jv-depouillement jv-depouillement--e8' });
      var entete = el('div', { class: 'jv-tirage-entete' },
        el('div', null,
          el('p', { class: 'jv-rubrique-label', text: tt.revele ? 'Coffre ouvert' : 'Tirage à révéler' }),
          el('p', { class: 'jv-titre-item-nom', text: tt.nom }),
          el('div', { class: 'jv-article-meta' },
            tagRarete(tt.rarete),
            tag('1 ' + cleLib(tt.cisteId) + ' consommée', 'jv-tag--etat'),
            el('span', { class: 'jv-tag ' + (tt.revele ? 'jv-tag--suivi' : 'jv-tag--etat'), text: tt.revele ? 'Révélé' : 'À révéler' }))));
      blocT.appendChild(entete);
      var corps = el('div', { class: 'jv-tirage' });
      var gauche = el('div', { class: 'jv-tirage-gauche' });
      gauche.appendChild(spriteCoffreNode(tt.cisteId, true, 'jv-tirage-sprite', gravCoffre(tt.revele)));
      gauche.appendChild(el('p', { class: 'jv-tirage-note', text: tt.revele ? 'Coffre ouvert — butin dévoilé et livré.' : 'Coffre ouvert — révélez son lot pour le livrer.' }));
      if (!tt.revele) gauche.appendChild(el('div', { class: 'jv-actions' }, btn('Révéler le lot', { variante: 'plein', icon: 'spark', fkey: 'e8-reveler', click: uiReveler })));
      corps.appendChild(gauche);
      var droite = el('div', null);
      droite.appendChild(el('p', { class: 'jv-sec-titre', text: tt.revele ? 'Lot révélé' : 'Lot scellé' }));
      var lots = el('div', { class: 'jv-lots' });
      if (!tt.revele) {
        lots.appendChild(el('div', { class: 'jv-lot jv-lot--cache' },
          el('span', { class: 'jv-lot-no', 'aria-hidden': 'true', text: '01' }),
          el('span', null, el('span', { class: 'jv-lot-nom', text: 'Lot scellé' }), el('span', { class: 'jv-lot-desc', text: 'Contenu masqué — révélez le lot pour le dépouiller.' })),
          el('span', { class: 'jv-lot-droite', text: '?' })));
      } else {
        tt.lots.forEach(function (l, idx) {
          var pct = totalP ? Math.round(((l.poids || 0) / totalP) * 100) : 0;
          var lot = el('div', { class: 'jv-lot ' + rareClass(l.rarete) });
          lot.style.setProperty('--i', String(idx));
          lot.appendChild(el('span', { class: 'jv-lot-no', 'aria-hidden': 'true', text: '0' + (idx + 1) }));
          lot.appendChild(el('span', null,
            el('span', { class: 'jv-lot-nom', text: l.nom }),
            el('span', { class: 'jv-lot-desc', text: l.description || '' }),
            el('span', { class: 'jv-lot-desc' }, tagRarete(l.rarete), ' ', tag('Chance ' + pct + ' %', 'jv-tag--etat'))));
          lot.appendChild(el('span', { class: 'jv-lot-droite' },
            el('strong', { text: '×' + fmt(l.quantite || 1) }),
            el('span', { class: 'jv-petit', text: 'lot livré' })));
          lots.appendChild(lot);
        });
      }
      droite.appendChild(lots);
      if (tt.revele) {
        var rev = el('div', { class: 'jv-revelation' });
        rev.appendChild(el('h3', { class: 'jv-revelation-titre', text: 'Butin livré dans l’Inventaire — ' + tt.nom }));
        var rl = el('div', { class: 'jv-revelation-liste' });
        tt.lots.forEach(function (l) {
          if (l.id === 'wornium_bonus') rl.appendChild(el('span', { class: 'jv-tag jv-tag--suivi' }, icon('coin'), ' +' + fmt(l.worniumGain || tt.gain || 0) + ' Wornium crédités'));
          else rl.appendChild(el('span', { class: 'jv-tag jv-tag--rarete ' + rareClass(l.rarete) }, el('span', { class: 'jv-swatch', 'aria-hidden': 'true' }), l.nom + ' ×' + fmt(l.quantite || 1)));
        });
        rev.appendChild(rl);
        droite.appendChild(rev);
      }
      corps.appendChild(droite);
      blocT.appendChild(corps);
      out.push(blocT);
    }
    if (enAttente) {
      out.push(el('p', { class: 'jv-detail-meta' },
        el('strong', { text: 'Tirage en attente de révélation.' })));
    }
    if (selHaut) {
      var det = el('div', { class: 'jv-ciste-detail' });
      var totalP2 = 0;
      (selHaut.lots || []).forEach(function (l) { totalP2 += l.poids || 0; });
      det.appendChild(el('p', { class: 'jv-rubrique-label', text: 'Lots probables — ' + selHaut.nom }));
      var poids = el('div', { class: 'jv-poids-liste', role: 'list', 'aria-label': 'Lots probables — ' + selHaut.nom });
      (selHaut.lots || []).forEach(function (l) {
        var pct = totalP2 ? Math.round((l.poids / totalP2) * 100) : 0;
        var bar = el('span', { class: 'jv-poids-bar', 'aria-hidden': 'true' });
        bar.style.setProperty('--p', Math.max(2, pct) + '%');
        var lab = l.nom + (l.quantite > 1 ? ' ×' + l.quantite : '') + (l.worniumGain ? ' (+' + l.worniumGain + ' Wornium)' : '');
        poids.appendChild(el('div', { class: 'jv-poids ' + rareClass(l.rarete), role: 'listitem' },
          el('span', { class: 'jv-poids-label', text: lab, title: rareteNom(l.rarete) + ' — chance ' + pct + ' % par ouverture' }),
          el('span', { class: 'jv-poids-piste' }, bar),
          el('span', { class: 'jv-poids-val', text: pct + ' %' })));
      });
      det.appendChild(poids);
      det.appendChild(el('p', { class: 'jv-petit', text: '1 lot par ouverture — tirage pondéré, lot livré dans l’Inventaire.' }));
      out.push(det);
    }
    return out;
  }
  /* ── Hors journal · Inventaire « Nuit d’or » (§51-B) — forme vanilla, thème nuit + or ── */
  function coffreNom(id) { var c = coffreById(id); return c ? c.nom : String(id); }
  function itemsPossedes() {
    return S.items.filter(function (it) {
      if (it.id === 'zone_wand' || it.id === 'wornium_bonus') return false;
      return quantiteItem(it.id) > 0;
    });
  }
  var INV_GRILLE_N = 27;
  function invOccupation() {
    if (!S.inv) return 0;
    return S.inv.grille.filter(Boolean).length + S.inv.hotbar.filter(Boolean).length;
  }
  function invLabelSlot(cle) {
    var m = /^([gh])-(\d+)$/.exec(String(cle || ''));
    if (!m) return String(cle || '');
    return m[1] === 'g' ? 'Emplacement ' + (Number(m[2]) + 1) : 'Barre rapide ' + (Number(m[2]) + 1);
  }
  function invSlotEquipId(cle) {
    var m = /^e-(.+)$/.exec(String(cle || ''));
    return m ? m[1] : null;
  }
  function invFkeySlot(cle) {
    if (invSlotEquipId(cle)) return 'inv-equip-' + invSlotEquipId(cle);
    return 'inv-slot-' + cle;
  }
  function invLireSlot(cle) {
    var sid = invSlotEquipId(cle);
    if (sid) { var eq = equipSlot(sid); return eq && eq.itemId ? eq.itemId : null; }
    var m = /^([gh])-(\d+)$/.exec(String(cle || ''));
    if (!m || !S.inv) return null;
    var i = Number(m[2]);
    if (m[1] === 'g') return i >= 0 && i < INV_GRILLE_N ? S.inv.grille[i] : null;
    return i >= 0 && i < 9 ? S.inv.hotbar[i] : null;
  }
  function invEcrireSlot(cle, itemId) {
    var m = /^([gh])-(\d+)$/.exec(String(cle || ''));
    if (!m || !S.inv) return;
    var i = Number(m[2]);
    if (m[1] === 'g') { if (i >= 0 && i < INV_GRILLE_N) S.inv.grille[i] = itemId || null; }
    else if (i >= 0 && i < 9) S.inv.hotbar[i] = itemId || null;
  }
  function invCleDeItem(itemId) {
    if (!S.inv) return null;
    for (var i = 0; i < INV_GRILLE_N; i++) if (S.inv.grille[i] === itemId) return 'g-' + i;
    for (var j = 0; j < 9; j++) if (S.inv.hotbar[j] === itemId) return 'h-' + j;
    return null;
  }
  function invPremiereVide() {
    if (!S.inv) return null;
    for (var i = 0; i < INV_GRILLE_N; i++) if (!S.inv.grille[i]) return 'g-' + i;
    for (var j = 0; j < 9; j++) if (!S.inv.hotbar[j]) return 'h-' + j;
    return null;
  }
  function invInitialiser() {
    if (S.inv.init) return;
    var poss = itemsPossedes().map(function (it) { return it.id; });
    var hotPref = ['hache_des_quais', 'couteau_de_quai', 'pain', 'pierre_forge_commune'];
    hotPref.forEach(function (id) {
      if (poss.indexOf(id) === -1) return;
      if (S.inv.hotbar.indexOf(id) !== -1) return;
      var k = S.inv.hotbar.indexOf(null);
      if (k !== -1) S.inv.hotbar[k] = id;
    });
    poss.forEach(function (id) {
      if (S.inv.hotbar.indexOf(id) !== -1) return;
      var k = S.inv.grille.indexOf(null);
      if (k !== -1) S.inv.grille[k] = id;
    });
    S.inv.init = true;
  }
  function invSynchroniser() {
    invInitialiser();
    var poss = itemsPossedes();
    var ids = {};
    poss.forEach(function (it) { ids[it.id] = true; });
    S.inv.grille = S.inv.grille.slice(0, INV_GRILLE_N).map(function (id) { return id && ids[id] ? id : null; });
    while (S.inv.grille.length < INV_GRILLE_N) S.inv.grille.push(null);
    S.inv.hotbar = S.inv.hotbar.map(function (id) { return id && ids[id] ? id : null; });
    var presents = {};
    S.inv.grille.concat(S.inv.hotbar).forEach(function (id) { if (id) presents[id] = true; });
    poss.forEach(function (it) {
      if (presents[it.id]) return;
      var k = S.inv.grille.indexOf(null);
      if (k !== -1) { S.inv.grille[k] = it.id; presents[it.id] = true; }
      else { var h = S.inv.hotbar.indexOf(null); if (h !== -1) { S.inv.hotbar[h] = it.id; presents[it.id] = true; } }
    });
  }
  function invCompatEquip(it, slotId) {
    if (!it) return false;
    if (slotId === 'acces') return it.type === 'relique';
    if (slotId === 'arme' || slotId === 'arme_specialite') return it.type === 'arme';
    if (it.type === 'armure') return !!(it.stats && it.stats.slot === slotId);
    return false;
  }
  function invCibleEquip(it) {
    if (!it) return null;
    if (it.type === 'arme') {
      var a = equipSlot('arme'), sp = equipSlot('arme_specialite');
      if (a && !a.itemId) return 'arme';
      if (sp && !sp.itemId) return 'arme_specialite';
      return 'arme';
    }
    if (it.type === 'relique') return 'acces';
    if (it.type === 'armure' && it.stats && it.stats.slot) return it.stats.slot;
    return null;
  }
  function invForgeCibleDefaut() {
    var eq = equipSlot('arme');
    if (eq && eq.itemId) {
      var itA = itemById(eq.itemId);
      if (itA && forgeable(itA) && (objetForgePossede(itA.id))) return itA.id;
    }
    var fs = itemsForgeables();
    return fs.length ? fs[0].id : null;
  }
  function equiperInventaire(slotId, itemId) {
    var it = itemById(itemId), sl = equipSlot(slotId);
    if (!it || !sl) return { ok: false, fb: fbErr('Objet ou emplacement introuvable.') };
    if (!invCompatEquip(it, slotId)) return { ok: false, fb: fbErr('Cet objet n’est pas compatible avec cet emplacement.') };
    if (quantiteItem(it.id) < 1) return { ok: false, fb: fbErr('Objet non possédé.') };
    var ancienId = sl.itemId;
    if (ancienId && ancienId !== itemId) S.sac[ancienId] = (Number(S.sac[ancienId]) || 0) + 1;
    (S.p.equipementResume || []).forEach(function (x) {
      if (x.slot !== slotId && x.itemId === itemId) { x.itemId = null; x.nom = null; x.rarete = null; x.niveau = null; }
    });
    if (Number(S.sac[it.id]) > 0) S.sac[it.id] = Number(S.sac[it.id]) - 1;
    sl.itemId = it.id; sl.nom = it.nom; sl.rarete = it.rarete; sl.niveau = S.p.niveau;
    return { ok: true, fb: fbOk('Équipé : ' + it.nom + '.', 'ÉQUIPÉ') };
  }
  function retirerEquipement(slotId) {
    var sl = equipSlot(slotId);
    if (!sl || !sl.itemId) return { ok: false, fb: fbErr('Aucun objet porté à cet emplacement.') };
    var nom = sl.nom, itemId = sl.itemId;
    S.sac[itemId] = (Number(S.sac[itemId]) || 0) + 1;
    sl.itemId = null; sl.nom = null; sl.rarete = null; sl.niveau = null;
    return { ok: true, fb: fbOk('Retiré : ' + nom + '.', 'RETIRÉ') };
  }
  function invDeplacer(source, cible) {
    if (!source || !cible || source === cible) return { ok: false };
    var srcSlotId = invSlotEquipId(source), dstSlotId = invSlotEquipId(cible);
    if (dstSlotId) {
      if (srcSlotId) return { ok: false };
      var aId = invLireSlot(source);
      if (!aId) return { ok: false };
      var it = itemById(aId);
      var re = equiperInventaire(dstSlotId, aId);
      if (!re.ok) return { ok: false, fb: re.fb };
      S.inv.deplaces = (S.inv.deplaces || 0) + 1;
      var slD = slotDef(dstSlotId);
      S.inv.dernier = (it ? nomForge(it) : aId) + ' équipé — ' + (slD ? slD.libelle : dstSlotId) + '.';
      return { ok: true, texte: S.inv.dernier, fb: re.fb };
    }
    if (srcSlotId) {
      var eq = equipSlot(srcSlotId);
      if (!eq || !eq.itemId) return { ok: false };
      var itemId = eq.itemId;
      var slS = slotDef(srcSlotId);
      var rr = retirerEquipement(srcSlotId);
      if (!rr.ok) return { ok: false, fb: rr.fb };
      var curCle = invCleDeItem(itemId);
      var occupe = invLireSlot(cible);
      if (!curCle) {
        if (!occupe) invEcrireSlot(cible, itemId);
        else { var vide = invPremiereVide(); if (vide) invEcrireSlot(vide, itemId); }
      } else if (curCle !== cible) {
        invEcrireSlot(curCle, occupe || null);
        invEcrireSlot(cible, itemId);
      }
      S.inv.deplaces = (S.inv.deplaces || 0) + 1;
      var itS = itemById(itemId);
      S.inv.dernier = (itS ? nomForge(itS) : itemId) + ' retiré — ' + (slS ? slS.libelle : srcSlotId) + ' → ' + invLabelSlot(cible) + '.';
      return { ok: true, texte: S.inv.dernier, fb: rr.fb };
    }
    var a = invLireSlot(source), b = invLireSlot(cible);
    if (!a) return { ok: false };
    invEcrireSlot(source, b || null);
    invEcrireSlot(cible, a);
    S.inv.deplaces = (S.inv.deplaces || 0) + 1;
    var itA = itemById(a), itB = b ? itemById(b) : null;
    var nomA = itA ? nomForge(itA) : a;
    var txt;
    if (b) txt = nomA + ' échangé avec ' + (itB ? nomForge(itB) : b) + ' — ' + invLabelSlot(source) + ' ↔ ' + invLabelSlot(cible) + '.';
    else txt = nomA + ' déplacé vers ' + invLabelSlot(cible) + '.';
    S.inv.dernier = txt;
    return { ok: true, texte: txt };
  }
  function uiClicEquipSlot(slotId) {
    if (!S || S.menu !== 'inventaire' || S.bureau) return;
    var sl = slotDef(slotId);
    if (M.inv.sel) {
      var r = invDeplacer(M.inv.sel, 'e-' + slotId);
      if (r.ok) {
        M.inv.fb = r.fb || fbOk(r.texte, 'ÉQUIPÉ');
        M.inv.sel = null;
        announce(r.texte);
        refresh(true, 'inv-equip-' + slotId);
        son(440);
      } else {
        M.inv.fb = r.fb || fbErr('Action impossible.');
        announce(M.inv.fb.text);
        refresh(true, 'inv-slot-' + M.inv.sel);
        son(180);
      }
      return;
    }
    var eq = equipSlot(slotId);
    if (eq && eq.itemId) {
      var r2 = retirerEquipement(slotId);
      if (r2.ok) {
        M.inv.fb = r2.fb;
        announce(r2.fb.text);
        refresh(true, 'inv-equip-' + slotId);
        son(300);
      }
    } else {
      announce((sl ? sl.libelle : slotId) + ' — vide.');
    }
  }
  function uiClicInvSlot(cle) {
    if (!S || S.menu !== 'inventaire' || S.bureau) return;
    var esid = invSlotEquipId(cle);
    if (esid) { uiClicEquipSlot(esid); return; }
    var itemId = invLireSlot(cle);
    var sel = M.inv.sel;
    if (!sel) {
      if (!itemId) { announce(invLabelSlot(cle) + ' — vide.'); return; }
      M.inv.sel = cle; M.inv.fb = null; M.inv.tipForce = null;
      var it = itemById(itemId);
      envoyer('inventory.select', { slot: slotNumerique(cle), itemId: itemId });
      announce(invLabelSlot(cle) + ' sélectionné : ' + (it ? nomForge(it) : itemId) + '. Choisissez une case cible.');
      refresh(true, 'inv-slot-' + cle);
      son(280);
      return;
    }
    if (sel === cle) { M.inv.sel = null; refresh(true, 'inv-slot-' + cle); son(240); return; }
    var r = invDeplacer(sel, cle);
    M.inv.sel = null;
    if (r.ok) { M.inv.fb = r.fb || fbOk(r.texte, 'DÉPLACÉ'); announce(r.texte); }
    refresh(true, 'inv-slot-' + cle);
    son(r.ok ? 420 : 180);
  }
  var invEcouteurs = false;
  function invInstallerEcouteurs() {
    if (invEcouteurs) return;
    invEcouteurs = true;
    D.addEventListener('pointermove', invPointerMove);
    D.addEventListener('pointerup', invPointerUp);
    D.addEventListener('pointercancel', invPointerUp);
    D.addEventListener('contextmenu', invContextMenu);
    D.addEventListener('pointerdown', invClicExterieur);
  }
  function invClicExterieur(ev) {
    if (!invMenu.open) return;
    if (ev.target && ev.target.closest && ev.target.closest('.jv-inv-menu-contextuel')) return;
    invFermerMenu(false);
  }
  function invContextMenu(ev) {
    if (!S || S.bureau || S.menu !== 'inventaire') return;
    var sl = ev.target && ev.target.closest ? ev.target.closest('.jv-inv-slot[data-slot]') : null;
    if (!sl) return;
    ev.preventDefault();
    var cle = sl.getAttribute('data-slot');
    if (!invLireSlot(cle)) { invFermerMenu(false); return; }
    var x = ev.clientX, y = ev.clientY;
    if (!x && !y) { x = null; y = null; }
    invOuvrirMenu(sl, { x: x, y: y });
  }
  function invPointerMove(ev) {
    var p = M && M.inv ? M.inv.press : null;
    if (!p || !S || S.menu !== 'inventaire' || S.bureau) return;
    if (!p.moved) {
      if (Math.abs(ev.clientX - p.x) + Math.abs(ev.clientY - p.y) < 9) return;
      p.moved = true;
      if (invMenu.open) invFermerMenu(false);
    }
    if (refs && refs.folio) {
      var src = refs.folio.querySelector('.jv-inv-slot[data-slot="' + p.cle + '"]');
      if (src) src.classList.add('jv-inv-slot--drag');
    }
    var cible = null;
    try {
      var sous = D.elementFromPoint(ev.clientX, ev.clientY);
      var sl = sous && sous.closest ? sous.closest('.jv-inv-slot[data-slot]') : null;
      cible = sl ? sl.getAttribute('data-slot') : null;
    } catch (e0) { cible = null; }
    if (cible === p.cle) cible = null;
    if (M.inv.dragOver !== cible) {
      if (refs && refs.folio) {
        var o = refs.folio.querySelector('.jv-inv-slot--over');
        if (o) o.classList.remove('jv-inv-slot--over');
        if (cible) { var cEl = refs.folio.querySelector('.jv-inv-slot[data-slot="' + cible + '"]'); if (cEl) cEl.classList.add('jv-inv-slot--over'); }
      }
      M.inv.dragOver = cible;
    }
  }
  function invPointerUp() {
    var p = M && M.inv ? M.inv.press : null;
    if (!p) return;
    M.inv.press = null;
    if (refs && refs.folio) {
      var d = refs.folio.querySelector('.jv-inv-slot--drag'); if (d) d.classList.remove('jv-inv-slot--drag');
      var o = refs.folio.querySelector('.jv-inv-slot--over'); if (o) o.classList.remove('jv-inv-slot--over');
    }
    if (!p.moved) { M.inv.dragOver = null; return; }
    var cible = M.inv.dragOver;
    M.inv.dragOver = null;
    M.inv.suppressClick = true;
    W.setTimeout(function () { if (M && M.inv) M.inv.suppressClick = false; }, 90);
    if (!cible || !S || S.menu !== 'inventaire' || S.bureau) return;
    var r = invDeplacer(p.cle, cible);
    M.inv.sel = null;
    if (r.ok) { M.inv.fb = r.fb || fbOk(r.texte, 'DÉPLACÉ'); announce(r.texte); }
    refresh(true, invFkeySlot(cible));
    son(r.ok ? 420 : 180);
  }
  function invFocusSlot(cle) {
    if (!refs || !refs.folio) return;
    var b = refs.folio.querySelector('.jv-inv-slot[data-slot="' + cle + '"]');
    if (b && b.focus) { try { b.focus(); } catch (e0) { b.focus(); } }
  }
  function invFlecheFocus(elSlot, dir) {
    var cle = elSlot && elSlot.getAttribute ? elSlot.getAttribute('data-slot') : null;
    var m = /^([gh])-(\d+)$/.exec(String(cle || ''));
    if (!m) return;
    var type = m[1], i = Number(m[2]);
    if (type === 'g') {
      var col = i % 9, row = Math.floor(i / 9);
      if (dir === 1) invFocusSlot('g-' + (row * 9 + (col + 1) % 9));
      else if (dir === -1) invFocusSlot('g-' + (row * 9 + (col + 8) % 9));
      else if (dir === 9) { if (row < 2) invFocusSlot('g-' + ((row + 1) * 9 + col)); else invFocusSlot('h-' + col); }
      else if (dir === -9 && row > 0) invFocusSlot('g-' + ((row - 1) * 9 + col));
    } else {
      if (dir === 1) invFocusSlot('h-' + ((i + 1) % 9));
      else if (dir === -1) invFocusSlot('h-' + ((i + 8) % 9));
      else if (dir === -9) invFocusSlot('g-' + (18 + i));
    }
  }
  var INV_PICTO_TYPES = { arme: 'obj-arme', armure: 'obj-armure', relique: 'obj-relique', outil: 'obj-outil', butin: 'obj-butin', pierre: 'obj-pierre' };
  function pictoObjet(id, type) {
    var t = type || '';
    if (!t) { var it = itemById(id); if (it && it.type) t = it.type; }
    if (INV_PICTO_TYPES[t]) return INV_PICTO_TYPES[t];
    var sid = String(id || '');
    if (sid.indexOf('pierre') === 0) return 'obj-pierre';
    if (sid.indexOf('wornium') !== -1) return 'coin';
    return 'obj-butin';
  }
  function invImageObjet(it, cls) {
    return pictoSvg(pictoObjet(it && it.id, it && it.type), cls || 'jv-inv-pix');
  }
  function invTexteCourt(it) {
    var st = it.stats || {};
    var d = '';
    if (it.type === 'arme' || it.type === 'relique') d = st.primitive ? primitiveLisible(st.primitive) : '';
    else if (it.type === 'armure') d = 'Armure ' + fmtForge(statsEffectives(it).armure || 0) + ' · Robustesse ' + fmt(st.robustesse || 0) + ' · Durabilité ' + fmt(st.durabilite || 0);
    else if (it.type === 'pierre') d = '+' + (st.bonusReussite || 0) + ' % de réussite' + (st.protection ? ' · protection' : '');
    else if (it.type === 'butin') d = (it.lore && it.lore[0]) || (st.itemVanilla ? equipementVanille(st.itemVanilla) : '');
    else d = (it.lore && it.lore[0]) || '';
    if (d.length > 118) d = d.slice(0, 115) + '…';
    return d;
  }
  function invInfobulle(it, id) {
    var forgeLigne = forgeable(it) ? ('Forge +' + forgeNiveau(it.id) + ' / +' + forgeMax()) : null;
    var court = invTexteCourt(it);
    var actions = [];
    if (forgeable(it)) actions.push('Forger');
    if (invCibleEquip(it)) actions.push('Équiper');
    var aide = actions.length ? ('Clic droit : ' + actions.join(', ')) : null;
    return el('span', { class: 'jv-inv-tip ' + rareClass(it.rarete), role: 'tooltip', id: id || null },
      el('span', { class: 'jv-inv-tip-nom', text: nomForge(it) }),
      el('span', { class: 'jv-inv-tip-type', text: rareteNom(it.rarete) + ' · ' + (TYPES_ITEM[it.type] || it.type) }),
      court ? el('span', { class: 'jv-inv-tip-desc', text: court }) : null,
      forgeLigne ? el('span', { class: 'jv-inv-tip-forge', text: forgeLigne }) : null,
      aide ? el('span', { class: 'jv-inv-tip-aide', text: aide }) : null);
  }
  function invClassesSlot(cle, it, base) {
    var demo = S.capture && M.inv.dragDemo ? M.inv.dragDemo : null;
    return base + (it ? ' ' + rareClass(it.rarete) + ' jv-inv-slot--plein' : ' jv-inv-slot--vide')
      + (M.inv.sel === cle ? ' jv-inv-slot--sel' : '') + (M.inv.tipForce === cle ? ' jv-inv-slot--tip' : '')
      + (demo && demo.source === cle ? ' jv-inv-slot--drag' : '') + (demo && demo.cible === cle ? ' jv-inv-slot--over' : '');
  }
  function invSlot(cle, itemId) {
    var it = itemId ? itemById(itemId) : null;
    var qte = it ? quantiteItem(it.id) : 0;
    var cls = invClassesSlot(cle, it, 'jv-inv-slot');
    var lib = invLabelSlot(cle) + (it ? ' — ' + nomForge(it) + ' — ' + rareteNom(it.rarete) + ' — ×' + qte : ' — vide');
    var tipId = it ? ('inv-tip-' + cle) : null;
    var b = el('button', { class: cls, type: 'button', data: { fkey: 'inv-slot-' + cle, slot: cle }, 'aria-label': lib, 'aria-pressed': M.inv.sel === cle ? 'true' : 'false', 'aria-describedby': tipId, 'aria-haspopup': it ? 'menu' : null });
    if (it) {
      b.appendChild(invImageObjet(it, 'jv-inv-pix'));
      if (qte > 1) b.appendChild(el('span', { class: 'jv-inv-qte', 'aria-hidden': 'true', text: '×' + fmt(qte) }));
      b.appendChild(invInfobulle(it, tipId));
      b.addEventListener('pointerdown', function (ev) {
        if (ev.button != null && ev.button !== 0) return;
        M.inv.press = { cle: cle, x: ev.clientX, y: ev.clientY, moved: false };
        M.inv.dragOver = null;
      });
    }
    b.addEventListener('click', function () { if (M.inv.suppressClick) return; uiClicInvSlot(cle); });
    return b;
  }
  function invSlotEquip(sl) {
    var cur = equipSlot(sl.id);
    var it = cur && cur.itemId ? itemById(cur.itemId) : null;
    var cle = 'e-' + sl.id;
    var lib = sl.libelle + (it ? ' — ' + nomForge(it) + ' — ' + rareteNom(it.rarete) + ' — équipé' : ' — vide');
    var cls = invClassesSlot(cle, it, 'jv-inv-slot jv-inv-slot--equip') + (it ? ' jv-inv-slot--equipe' : '');
    var tipEq = it ? ('inv-tip-' + cle) : null;
    var b = el('button', { class: cls, type: 'button', data: { fkey: 'inv-equip-' + sl.id, slot: cle }, 'aria-label': 'Équipement — ' + lib, 'aria-describedby': tipEq, 'aria-haspopup': it ? 'menu' : null },
      it ? invImageObjet(it, 'jv-inv-pix jv-inv-pix--equip') : el('span', { class: 'jv-inv-slot-vide', 'aria-hidden': 'true' }, icon(sl.icon)));
    if (it) {
      b.appendChild(el('span', { class: 'jv-inv-slot-equipe', 'aria-hidden': 'true' }));
      b.appendChild(invInfobulle(it, tipEq));
      b.addEventListener('pointerdown', function (ev) {
        if (ev.button != null && ev.button !== 0) return;
        M.inv.press = { cle: cle, x: ev.clientX, y: ev.clientY, moved: false };
        M.inv.dragOver = null;
      });
    }
    b.addEventListener('click', function () { if (M.inv.suppressClick) return; uiClicEquipSlot(sl.id); });
    return el('div', { class: 'jv-inv-unite' },
      b,
      el('span', { class: 'jv-inv-slot-legende' },
        el('span', { class: 'jv-inv-slot-nom', text: sl.libelle }),
        it ? el('span', { class: 'jv-inv-slot-etat', text: 'Équipé' }) : null));
  }
  /* ── Menu contextuel (clic droit / touche Menu / Shift+F10) ── */
  var invMenu = { open: false, root: null, cle: null, id: null, retourFocus: null, fige: false };
  function invMenuActions(cle, it) {
    var acts = [];
    if (forgeable(it)) acts.push({ act: 'forger', lib: 'Forger', icon: 'spark', cls: 'jv-inv-menu-item--forger' });
    else acts.push({ act: 'forger', lib: 'Forger — objet non forgeable', icon: 'spark', disabled: true, cls: 'jv-inv-menu-item--forger' });
    if (invSlotEquipId(cle)) acts.push({ act: 'desequiper', lib: 'Déséquiper', icon: 'arrow-right' });
    else if (invCibleEquip(it)) acts.push({ act: 'equiper', lib: 'Équiper', icon: 'plus' });
    acts.push({ sep: true });
    acts.push({ act: 'fermer', lib: 'Fermer', icon: 'close', cls: 'jv-inv-menu-item--fermer' });
    return acts;
  }
  function invMenuDeplacer(dir) {
    if (!invMenu.root) return;
    var btns = [].slice.call(invMenu.root.querySelectorAll('.jv-inv-menu-item:not([disabled])'));
    if (!btns.length) return;
    var i = btns.indexOf(D.activeElement);
    var n = i === -1 ? 0 : (i + dir + btns.length) % btns.length;
    btns[n].focus();
  }
  function invMenuBord(which) {
    if (!invMenu.root) return;
    var btns = [].slice.call(invMenu.root.querySelectorAll('.jv-inv-menu-item:not([disabled])'));
    if (!btns.length) return;
    btns[which > 0 ? 0 : btns.length - 1].focus();
  }
  function invFermerMenu(rendreFocus) {
    if (!invMenu.open) return;
    var root = invMenu.root, cle = invMenu.cle, retour = invMenu.retourFocus;
    invMenu.open = false; invMenu.root = null; invMenu.cle = null; invMenu.id = null; invMenu.retourFocus = null; invMenu.fige = false;
    if (root && root.parentNode) root.parentNode.removeChild(root);
    if (refs && refs.folio) {
      var prev = refs.folio.querySelector('.jv-inv-slot--menu');
      if (prev) prev.classList.remove('jv-inv-slot--menu');
    }
    if (rendreFocus && !S.capture) {
      var cible = (retour && D.contains(retour) && retour.focus) ? retour : null;
      if (!cible && cle && refs && refs.folio) cible = refs.folio.querySelector('.jv-inv-slot[data-slot="' + cle + '"]');
      if (cible && cible.focus) { try { cible.focus({ preventScroll: true }); } catch (e0) { cible.focus(); } }
    }
  }
  function ouvrirForgeSur(cle, id) {
    var it = itemById(id);
    if (!it || !forgeable(it)) {
      M.inv.fb = fbErr('Cet objet ne se forge pas.');
      announce(M.inv.fb.text);
      invFermerMenu(true);
      return;
    }
    M.forge.sel = id;
    M.forge.fb = null; M.forge.stamp = null;
    invFermerMenu(false);
    ouvrirForgeOverlay({ itemId: id, cleOrigine: cle });
  }
  function invActionMenu(act, cle, id) {
    if (act === 'fermer') { invFermerMenu(true); return; }
    if (act === 'forger') { ouvrirForgeSur(cle, id); return; }
    if (act === 'equiper') {
      var it = itemById(id);
      var cibleEq = invCibleEquip(it);
      invFermerMenu(false);
      if (!cibleEq) return;
      var r = invDeplacer(cle, 'e-' + cibleEq);
      M.inv.sel = null;
      if (r.ok) { M.inv.fb = r.fb || fbOk(r.texte, 'ÉQUIPÉ'); announce(r.texte); refresh(true, invFkeySlot('e-' + cibleEq)); son(440); }
      else { M.inv.fb = r.fb || fbErr('Action impossible.'); announce(M.inv.fb.text); refresh(true, invFkeySlot(cle)); son(180); }
      return;
    }
    if (act === 'desequiper') {
      var sid = invSlotEquipId(cle);
      invFermerMenu(false);
      if (!sid) return;
      var r2 = retirerEquipement(sid);
      if (r2.ok) { M.inv.fb = r2.fb; announce(r2.fb.text); refresh(true, invFkeySlot(cle)); son(320); }
      else { M.inv.fb = r2.fb; announce(r2.fb.text); refresh(true, invFkeySlot(cle)); }
    }
  }
  function invOuvrirMenu(slotEl, opts) {
    opts = opts || {};
    if (!slotEl || !S || S.menu !== 'inventaire' || S.bureau) return;
    var cle = slotEl.getAttribute('data-slot');
    var id = invLireSlot(cle);
    if (!id) { invFermerMenu(false); return; }
    var it = itemById(id);
    if (!it) return;
    if (invMenu.open) invFermerMenu(false);
    var acts = invMenuActions(cle, it);
    var root = el('div', { class: 'jv-inv-menu-contextuel', role: 'menu', 'aria-label': 'Actions de l’objet', data: { fkey: 'inv-menu-contextuel' } });
    root.appendChild(el('div', { class: 'jv-inv-menu-entete' },
      el('span', { class: 'jv-inv-menu-ico', 'aria-hidden': 'true' }, invImageObjet(it, 'jv-inv-menu-pix')),
      el('span', { class: 'jv-inv-menu-titres' },
        el('span', { class: 'jv-inv-menu-nom', text: nomForge(it) }),
        el('span', { class: 'jv-inv-menu-rarete ' + rareClass(it.rarete), text: rareteNom(it.rarete) }))));
    acts.forEach(function (a) {
      if (a.sep) { root.appendChild(el('div', { class: 'jv-inv-menu-sep', role: 'separator' })); return; }
      var b = el('button', { class: 'jv-inv-menu-item' + (a.cls ? ' ' + a.cls : ''), type: 'button', role: 'menuitem', disabled: !!a.disabled, 'aria-disabled': a.disabled ? 'true' : null, data: { action: a.act } },
        el('span', { class: 'jv-inv-menu-item-ico', 'aria-hidden': 'true' }, icon(a.icon || 'spark')),
        el('span', { class: 'jv-inv-menu-item-lib', text: a.lib }));
      b.addEventListener('click', function (ev) { ev.stopPropagation(); invActionMenu(a.act, cle, id); });
      root.appendChild(b);
    });
    refs.root.appendChild(root);
    invMenu.open = true; invMenu.root = root; invMenu.cle = cle; invMenu.id = id;
    invMenu.retourFocus = opts.fige ? null : slotEl;
    invMenu.fige = !!opts.fige;
    var prevSlot = refs.folio ? refs.folio.querySelector('.jv-inv-slot--menu') : null;
    if (prevSlot) prevSlot.classList.remove('jv-inv-slot--menu');
    slotEl.classList.add('jv-inv-slot--menu');
    var x = (opts.x === undefined || opts.x === null) ? null : opts.x;
    var y = (opts.y === undefined || opts.y === null) ? null : opts.y;
    if (x === null || y === null) {
      var rr = slotEl.getBoundingClientRect();
      x = rr.left + rr.width * 0.68;
      y = rr.top + rr.height * 0.64;
    }
    var zv = facteurZoomEcran();
    x = x / zv;
    y = y / zv;
    var vw = (W.innerWidth || 1920) / zv, vh = (W.innerHeight || 1080) / zv;
    var mw = root.offsetWidth || 230, mh = root.offsetHeight || 170;
    var px = Math.max(8, Math.min(x, vw - mw - 8));
    var py = Math.max(8, Math.min(y, vh - mh - 8));
    root.style.left = Math.round(px) + 'px';
    root.style.top = Math.round(py) + 'px';
    if (!S.capture && !invMenu.fige) {
      var first = root.querySelector('.jv-inv-menu-item:not([disabled])');
      if (first && first.focus) { try { first.focus({ preventScroll: true }); } catch (e1) { first.focus(); } }
    }
    if (!S.capture) announce('Menu de ' + nomForge(it) + ' ouvert.');
  }
  /* ── Raccourcis de navigation (Menu en gros + autres menus en petit) ── */
  var RACCOURCIS_INV = [
    { cible: 'e3-competences', libelle: 'Compétences', ico: 'comp' },
    { cible: 'e8-coffres', libelle: 'Coffres', ico: 'coffre' },
    { cible: 'e5-quetes', libelle: 'Quêtes', ico: 'quete' },
    { cible: 'compagnons', libelle: 'Compagnons', ico: 'compagnons' },
    { cible: 'e2-personnage', libelle: 'Personnage', ico: 'perso' },
    { cible: 'e4-argent', libelle: 'Argent', ico: 'argent' },
    { cible: 'e7-reglages', libelle: 'Réglages', ico: 'reglages' }
  ];
  function uiRaccourciInventaire(cible) {
    if (!S || S.bureau || S.menu !== 'inventaire') return;
    invFermerMenu(false);
    M.inv.sel = null; M.inv.fb = null;
    if (cible === 'bureau' || cible === 'menu') {
      S.retourInv = null;
      S.menu = 'e5-quetes'; S.state = 'nominal'; S.stateMenu = 'e5-quetes';
      retourBureau();
      return;
    }
    S.retourInv = null;
    goTo(cible);
    son(320);
  }
  function invIconeMenu() {
    var s = svgEl('svg', { viewBox: '0 0 24 24', class: 'jv-inv-nav-grille-ico', 'aria-hidden': 'true', focusable: 'false', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.7', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
    [[4, 4], [13.5, 4], [4, 13.5], [13.5, 13.5]].forEach(function (p) { s.appendChild(svgEl('rect', { x: p[0], y: p[1], width: '6.5', height: '6.5', rx: '1.2' })); });
    return s;
  }
  function invBoutonRaccourci(id, cible, label, icoNode, principal, large) {
    var b = el('button', { class: 'jv-inv-nav' + (principal ? ' jv-inv-nav--principal' : ' jv-inv-nav--petit') + (large ? ' jv-inv-nav--large' : ''), type: 'button', data: { fkey: 'inv-nav-' + id }, 'aria-label': label + ' — ouvrir ' + (cible === 'bureau' ? 'le bureau' : 'le folio') + ' et fermer l’inventaire' },
      el('span', { class: 'jv-inv-nav-ico', 'aria-hidden': 'true' }, icoNode),
      el('span', { class: 'jv-inv-nav-libelle', text: label }),
      el('span', { class: 'jv-inv-nav-chev', 'aria-hidden': 'true', text: '›' }));
    b.addEventListener('click', function () { uiRaccourciInventaire(cible); });
    return b;
  }
  function invStats() {
    var p = S.p;
    var eqA = equipSlot('arme');
    var arme = eqA && eqA.itemId ? itemById(eqA.itemId) : null;
    function total(key) {
      var base = Number(p.attributs && p.attributs[key]) || 0;
      var bonusTxt = bonusAttribut(key);
      var b = parseFloat(String(bonusTxt).replace(',', '.').replace(/[^0-9+.-]/g, '')) || 0;
      return { base: base, bonus: b, total: base + b, bonusTxt: bonusTxt };
    }
    var cr = total('critique'), vi = total('vitesse');
    return { vie: p.vie, vieMax: p.vieMax, endurance: p.endurance, enduranceMax: p.enduranceMax, arme: arme, degats: arme ? forgeDegats(arme) : null, critique: cr, vitesse: vi, niveau: p.niveau, xp: p.xp, xpMax: p.xpMax };
  }
  function invBlocStat(lib, val, unit, sub, jauge) {
    var row = el('div', { class: 'jv-inv-stat' },
      el('div', { class: 'jv-inv-stat-ligne' },
        el('span', { class: 'jv-inv-stat-label', text: lib }),
        el('span', { class: 'jv-inv-stat-val' }, val, unit ? el('small', { text: unit }) : null)),
      sub ? el('span', { class: 'jv-inv-stat-sub', text: sub }) : null);
    if (jauge) {
      var g = el('span', { class: 'jv-inv-stat-jauge' + (jauge.cls ? ' ' + jauge.cls : ''), 'aria-hidden': 'true' });
      var bar = el('span');
      bar.style.width = Math.max(0, Math.min(100, Number(jauge.pct) || 0)) + '%';
      g.appendChild(bar);
      row.appendChild(g);
    }
    return row;
  }
  function renderInv() {
    invSynchroniser();
    invInstallerEcouteurs();
    var poss = itemsPossedes();
    var occ = invOccupation();
    var out = [];
    var tete = el('header', { class: 'jv-inv-tete' },
      el('div', { class: 'jv-inv-tete-gauche' },
        el('div', { class: 'jv-inv-tete-titres' },
          el('p', { class: 'jv-inv-surtitre' }, el('span', { class: 'jv-inv-puce', 'aria-hidden': 'true', text: '◆' }), ' Le Journal du Veilleur · Hors journal'),
          el('h2', { class: 'jv-inv-titre', id: 'jv-titre-inventaire', text: 'Inventaire' }),
          el('p', { class: 'jv-inv-soustitre', text: 'Le Cabinet de Curiosités — objets possédés : sac et équipement' }))),
      el('div', { class: 'jv-inv-tete-droite' },
        el('p', { class: 'jv-inv-capa-badge', 'aria-label': 'Occupation du sac' }, el('strong', { text: String(occ) }), ' / 27 emplacements'),
        el('p', { class: 'jv-inv-fermer-aide' },
          el('span', { class: 'jv-inv-touche', text: 'E' }), ' Inventaire · ',
          el('span', { class: 'jv-inv-touche', text: 'Échap' }), ' Fermer · ',
          el('span', { class: 'jv-inv-touche', text: 'M' }), ' Carte')));
    out.push(tete);
    if (M.inv.fb) out.push(el('p', { class: 'jv-inv-note' + (M.inv.fb.kind === 'erreur' ? ' jv-inv-note--err' : ''), text: M.inv.fb.text }));
    var st = invStats();
    var pct = function (a, b) { var m = Number(b) || 0; return m > 0 ? Math.max(0, Math.min(100, Math.round((Number(a) || 0) / m * 100))) : 0; };
    var plateau = el('div', { class: 'jv-inv-plateau' });
    plateau.appendChild(el('aside', { class: 'jv-inv-boite jv-inv-stats', 'aria-label': 'Statistiques' },
      el('header', { class: 'jv-inv-boite-tete' },
        el('h3', { class: 'jv-inv-boite-titre', text: 'Statistiques' }),
        el('span', { class: 'jv-inv-ornement', 'aria-hidden': 'true', text: '◆' })),
      el('div', { class: 'jv-inv-stats-liste' },
        invBlocStat('Vie', fmt(st.vie) + ' / ' + fmt(st.vieMax), 'PV', null, { pct: pct(st.vie, st.vieMax), cls: '' }),
        invBlocStat('Endurance', fmt(st.endurance) + ' / ' + fmt(st.enduranceMax), '', null, { pct: pct(st.endurance, st.enduranceMax), cls: 'jv-inv-stat-jauge--cyan' }),
        invBlocStat('Dégâts', st.degats != null ? fmtForge(st.degats) : '—', '', st.arme ? nomForge(st.arme) : 'aucune arme équipée', null),
        invBlocStat('Critique', fmtForge(st.critique.total), '%', 'base ' + fmt(st.critique.base) + ' %' + (st.critique.bonus ? ' · bonus +' + fmt(st.critique.bonus) + ' %' : ''), null),
        invBlocStat('Vitesse', fmtForge(st.vitesse.total), '%', 'base ' + fmt(st.vitesse.base) + ' %' + (st.vitesse.bonus ? ' · bonus +' + fmt(st.vitesse.bonus) + ' %' : ''), null),
        invBlocStat('Niveau / XP', String(st.niveau), '', fmt(st.xp) + ' / ' + fmt(st.xpMax) + ' XP', { pct: pct(st.xp, st.xpMax), cls: 'jv-inv-stat-jauge--xp' }))));
    var fenetre = el('section', { class: 'jv-inv-fenetre', 'aria-label': 'Inventaire — grille 9 × 3, armure, équipement et barre rapide' });
    ['tl', 'tr', 'bl', 'br'].forEach(function (c) { fenetre.appendChild(el('span', { class: 'jv-inv-coin jv-inv-coin--' + c, 'aria-hidden': 'true' })); });
    fenetre.appendChild(el('header', { class: 'jv-inv-fenetre-tete' },
      el('h3', { class: 'jv-inv-fenetre-titre' }, el('span', { class: 'jv-inv-puce', 'aria-hidden': 'true', text: '◆' }), ' Inventaire'),
      el('span', { class: 'jv-inv-fenetre-meta' }, 'Grille ', el('strong', { text: '9 × 3' }), ' · barre rapide ', el('strong', { text: '9' }))));
    var corps = el('div', { class: 'jv-inv-fenetre-corps' });
    var slArmure = SLOTS.filter(function (sl) { return sl.id === 'casque' || sl.id === 'plastron' || sl.id === 'jambieres' || sl.id === 'bottes'; });
    var slExtras = SLOTS.filter(function (sl) { return sl.id === 'arme' || sl.id === 'arme_specialite' || sl.id === 'acces'; });
    corps.appendChild(el('div', { class: 'jv-inv-colonne jv-inv-armure', role: 'group', 'aria-label': 'Armure — 4 emplacements' },
      el('p', { class: 'jv-inv-colonne-titre', text: 'Armure' }),
      slArmure.map(function (sl) { return invSlotEquip(sl); })));
    var centre = el('div', { class: 'jv-inv-centre' });
    var grille = el('div', { class: 'jv-inv-grille', role: 'group', 'aria-label': 'Sac — grille 9 × 3, 27 emplacements' });
    for (var gi = 0; gi < INV_GRILLE_N; gi++) grille.appendChild(invSlot('g-' + gi, S.inv.grille[gi]));
    centre.appendChild(grille);
    var hotbar = el('div', { class: 'jv-inv-hotbar', role: 'group', 'aria-label': 'Barre rapide — 9 cases' });
    for (var hi = 0; hi < 9; hi++) hotbar.appendChild(invSlot('h-' + hi, S.inv.hotbar[hi]));
    centre.appendChild(el('div', { class: 'jv-inv-barre-bloc' },
      el('div', { class: 'jv-inv-barre-tete' },
        el('p', { class: 'jv-inv-colonne-titre', text: 'Barre rapide' }),
        el('span', { class: 'jv-inv-fenetre-meta', text: '9 cases' })),
      hotbar));
    if (!poss.length) centre.appendChild(el('p', { class: 'jv-inv-aide', text: 'Aucun objet possédé.' }));
    corps.appendChild(centre);
    corps.appendChild(el('div', { class: 'jv-inv-colonne jv-inv-extras', role: 'group', 'aria-label': 'Équipement — arme, arme de spécialité et accessoire' },
      el('p', { class: 'jv-inv-colonne-titre', text: 'Équipement' }),
      slExtras.map(function (sl) { return invSlotEquip(sl); })));
    fenetre.appendChild(corps);
    var legende = el('div', { class: 'jv-inv-legende-rarete', role: 'list', 'aria-label': 'Légende des raretés' },
      ['common', 'uncommon', 'rare', 'epic', 'legendary'].map(function (r) {
        return el('span', { class: 'jv-inv-leg-item', role: 'listitem' },
          el('i', { class: 'jv-inv-leg-puce ' + rareClass(r), 'aria-hidden': 'true' }),
          el('span', { text: rareteNom(r) }));
      }));
    fenetre.appendChild(el('footer', { class: 'jv-inv-fenetre-pied' },
      el('p', { class: 'jv-inv-aide-court' }, el('strong', { text: 'Clic droit' }), ' sur un objet : Forger, Équiper / Déséquiper'),
      legende));
    plateau.appendChild(fenetre);
    var raccourcis = el('aside', { class: 'jv-inv-boite jv-inv-raccourcis', 'aria-label': 'Raccourcis' },
      el('header', { class: 'jv-inv-boite-tete' },
        el('h3', { class: 'jv-inv-boite-titre', text: 'Raccourcis' }),
        el('span', { class: 'jv-inv-ornement', 'aria-hidden': 'true', text: '◆' })),
      el('div', { class: 'jv-inv-nav-principaux' }, invBoutonRaccourci('menu', 'bureau', 'Menu', invIconeMenu(), true)),
      el('div', { class: 'jv-inv-raccourcis-sep', 'aria-hidden': 'true', text: 'Autres menus' }),
      el('div', { class: 'jv-inv-nav-grille' },
        RACCOURCIS_INV.map(function (r, idx) {
          return invBoutonRaccourci(r.cible, r.cible, r.libelle, icon(r.ico), false, idx === RACCOURCIS_INV.length - 1);
        })));
    plateau.appendChild(raccourcis);
    out.push(plateau);
    return out;
  }

  /* ── Sommaire des sept folios ────────────────────────────── */
  var MENUS = [
    { id: 'e5-quetes', roman: 'I', num: 1, rubrique: 'Expéditions', titre: 'Quêtes', poetique: 'Carnet des Expéditions', court: 'Quêtes', nom: 'Quêtes', desc: 'Carnet des Expéditions : les quêtes acceptées — suivre (3 max), abandonner ou réclamer, objectif en héros et récompenses.', icon: 'quete', acc: '#3ED6D6', ink: '#0A7373', entree: 'E5', render: renderE5 },
    { id: 'e3-competences', roman: 'II', num: 2, rubrique: 'Savoirs', titre: 'Compétences', poetique: 'Planche des Savoirs', court: 'Compétences', nom: 'Compétences', desc: 'Savoirs du port (35 nœuds, 5 arbres ramifiés : racine + 2 branches de 3 nœuds) et talents de classe : coûts en points, prérequis et effets réels.', icon: 'comp', acc: '#5AE6B5', ink: '#0B7A5C', entree: 'E3', render: renderE3 },
    { id: 'compagnons', roman: 'III', num: 3, rubrique: 'Ménagerie', titre: 'Compagnons', poetique: 'La Ménagerie du quai', court: 'Compagnons', nom: 'Compagnons', desc: 'La Ménagerie du quai (démo) : compagnons possédés, un seul actif, bonus et talents, loyauté, nourriture et progression d’XP.', icon: 'compagnons', acc: '#B7A6FF', ink: '#4B3A9A', render: renderComp },
    { id: 'e2-personnage', roman: 'IV', num: 4, rubrique: 'Portrait', titre: 'Personnage', poetique: 'Portrait du Veilleur', court: 'Personnage', nom: 'Personnage', desc: 'Portrait du Veilleur : récapitulatif en lecture seule — identité, niveau/XP, jauges, attributs calculés et équipement porté.', icon: 'perso', acc: '#FF7A8A', ink: '#A8233A', entree: 'E2', render: renderE2 },
    { id: 'e4-argent', roman: 'V', num: 5, rubrique: 'Grand Livre', titre: 'Argent', poetique: 'Le Grand Livre', court: 'Argent', nom: 'Argent', desc: 'Le Grand Livre : historique des opérations.', icon: 'argent', acc: '#C9D6E8', ink: '#3D5470', entree: 'E4', render: renderE4 },
    { id: 'e8-coffres', roman: 'VI', num: 6, rubrique: 'Coffres', titre: 'Coffres', poetique: 'Les Cistes scellées', court: 'Coffres', nom: 'Coffres', desc: 'Les Cistes scellées : quatre coffres et leurs clés — acheter une clé, ouvrir un coffre, un lot livré aussitôt.', icon: 'coffre', acc: '#FF9E6B', ink: '#A8431A', entree: 'E8', render: renderE8 },
    { id: 'e7-reglages', roman: 'VII', num: 7, rubrique: 'Préférences', titre: 'Réglages', poetique: 'Préférences de la Rédaction', court: 'Réglages', nom: 'Réglages', desc: 'Préférences de la Rédaction : réglages de la démonstration non persistés (densité, contraste, mouvement, halo, sons, confirmation avant achat, vitesse du tourne-page).', icon: 'reglages', acc: '#A8B6C8', ink: '#4A5A70', entree: 'E7', render: renderE7 }
  ];
  var MKEY = {
    'e2-personnage': 'e2', 'e3-competences': 'e3', 'e4-argent': 'e4', 'e5-quetes': 'e5',
    'e7-reglages': 'e7', 'e8-coffres': 'e8',
    'compagnons': 'comp'
  };
  function normaliserMenuId(id) {
    if (id === 'quete-pnj') return 'e5-quetes';
    if (id === 'coffres') return 'e8-coffres';
    if (id === 'e6-equipement' || id === 'forge') return 'inventaire';
    return id;
  }
  function menuIndex(id) {
    id = normaliserMenuId(id);
    for (var i = 0; i < MENUS.length; i++) if (MENUS[i].id === id) return i;
    return -1;
  }

  /* ── Overlay « Ours » : sommaire, piège de focus ──────────── */
  var ours = { overlay: null, retourFocus: null, liste: null };
  function focusablesDe(racine) {
    var nodes = racine.querySelectorAll('button, a[href], input:not([type="hidden"]), select, textarea, [tabindex]:not([tabindex="-1"])');
    var out = [];
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      if (n.disabled) continue;
      if (typeof n.focus !== 'function') continue;
      if (n.tabIndex !== undefined && n.tabIndex < 0) continue;
      if (n.getAttribute && n.getAttribute('aria-hidden') === 'true') continue;
      out.push(n);
    }
    return out;
  }
  function deplacerOnglet(dir) {
    var btns = MENUS.map(function (m) { return refs.ongletsBtns[m.id]; });
    var act = D.activeElement;
    var i = btns.indexOf(act);
    var n = i === -1 ? 0 : (i + dir + btns.length) % btns.length;
    if (btns[n] && btns[n].focus) { try { btns[n].focus(); } catch (err) { btns[n].focus(); } }
  }
  function openOurs() {
    if (ours.overlay || !refs || !refs.root || !refs.onglets) return;
    var act = D.activeElement;
    ours.retourFocus = (act && act !== D.body && act.focus && act.getAttribute) ? act : refs.signetBtn;
    refs.onglets.removeAttribute('hidden');
    refs.signetBtn.setAttribute('aria-expanded', 'true');
    refs.signetBtn.classList.add('jv2-signet--ouvert');
    refs.livre.classList.add('jv2-livre--signet');
    ours.overlay = refs.onglets;
    ours.liste = refs.onglets;
    HTML.dataset.ours = '1';
    if (refs.legende) refs.legende.removeAttribute('hidden');
    var cur = refs.onglets.querySelector('[aria-current="page"]') || refs.ongletsBtns[MENUS[0].id];
    if (cur && cur.focus) { try { cur.focus({ preventScroll: true }); } catch (err2) { cur.focus(); } }
    announce('Sommaire des sept folios déplié.');
  }
  function closeOurs(rendreFocus) {
    if (!ours.overlay) return;
    if (refs && refs.onglets) refs.onglets.setAttribute('hidden', '');
    if (refs && refs.signetBtn) { refs.signetBtn.setAttribute('aria-expanded', 'false'); refs.signetBtn.classList.remove('jv2-signet--ouvert'); }
    if (refs && refs.livre) refs.livre.classList.remove('jv2-livre--signet');
    ours.overlay = null;
    ours.liste = null;
    HTML.dataset.ours = '0';
    if (refs.legende) refs.legende.setAttribute('hidden', '');
    if (rendreFocus !== false) {
      var cible = ours.retourFocus && D.contains(ours.retourFocus) && !(ours.retourFocus.closest && ours.retourFocus.closest('[hidden]')) ? ours.retourFocus : refs.signetBtn;
      ours.retourFocus = null;
      if (cible && cible.focus) { try { cible.focus({ preventScroll: true }); } catch (err) { cible.focus(); } }
    } else { ours.retourFocus = null; }
    announce('Sommaire replié.');
  }

  /* ── Clavier & molette ────────────────────────────────────── */
  function piegerFocus(racine, ev) {
    var f = focusablesDe(racine);
    if (!f.length) return false;
    var premier = f[0], dernier = f[f.length - 1];
    var act = D.activeElement;
    if (ev.shiftKey) {
      if (act === premier || !racine.contains(act)) { ev.preventDefault(); try { dernier.focus(); } catch (err) { dernier.focus(); } }
    } else if (act === dernier || !racine.contains(act)) { ev.preventDefault(); try { premier.focus(); } catch (err2) { premier.focus(); } }
    return true;
  }
  function onKeyDown(ev) {
    if (ev.ctrlKey || ev.altKey || ev.metaKey) return;
    var key = ev.key || '';
    var code = ev.keyCode || ev.which || 0;
    if (invMenu.open) {
      if (key === 'Escape' || key === 'Esc' || code === 27) { ev.preventDefault(); invFermerMenu(true); return; }
      if (key === 'ArrowDown' || code === 40 || key === 'ArrowUp' || code === 38) { ev.preventDefault(); invMenuDeplacer((key === 'ArrowDown' || code === 40) ? 1 : -1); return; }
      if (key === 'Home' || code === 36 || key === 'End' || code === 35) { ev.preventDefault(); invMenuBord(key === 'Home' || code === 36 ? 1 : -1); return; }
      if (key === 'Tab' || code === 9) { invFermerMenu(false); return; }
      if (key === 'Enter' || code === 13 || key === ' ' || code === 32) {
        var actMenuKey = D.activeElement;
        if (actMenuKey && actMenuKey.closest && actMenuKey.closest('.jv-inv-menu-contextuel')) { ev.preventDefault(); actMenuKey.click(); }
        return;
      }
      return;
    }
    if (popupCompetence.open) {
      if (key === 'Escape' || key === 'Esc' || code === 27) { ev.preventDefault(); fermerPopupCompetence(true); return; }
      if (key === 'Tab' || code === 9) { piegerFocus(popupCompetence.root, ev); return; }
      return;
    }
    if (popupQuete.open) {
      if (key === 'Escape' || key === 'Esc' || code === 27) { ev.preventDefault(); fermerPopupQuete(true); return; }
      if (key === 'Tab' || code === 9) { piegerFocus(popupQuete.root, ev); return; }
      return;
    }
    if (parchemin.ouvert) {
      if (key === 'Escape' || key === 'Esc' || code === 27) { ev.preventDefault(); fermerParchemin(true); return; }
      if (key === 'Tab' || code === 9) { piegerFocus(parchemin.root, ev); return; }
      var catsP = PORT_BRANCHES.concat(['talents']);
      if (key >= '1' && key <= '6') {
        var idxCat = Number(key) - 1;
        if (catsP[idxCat]) { ev.preventDefault(); changerCategorieParchemin(catsP[idxCat]); return; }
      }
      if (key === 'ArrowLeft' || code === 37 || key === 'ArrowRight' || code === 39) {
        ev.preventDefault();
        var versGauche = key === 'ArrowLeft' || code === 37;
        var actifP = D.activeElement;
        if (actifP && actifP.closest && actifP.closest('.jv2-a3-noeud')) deplacerNoeudParchemin(versGauche ? -1 : 1);
        else deplacerCategorieParchemin(versGauche ? -1 : 1);
        return;
      }
      if (key === 'ArrowUp' || code === 38 || key === 'ArrowDown' || code === 40) {
        var actifV = D.activeElement;
        if (actifV && actifV.closest && actifV.closest('.jv2-a3-noeud')) {
          ev.preventDefault();
          deplacerCategorieParchemin((key === 'ArrowUp' || code === 38) ? -1 : 1);
        }
        return;
      }
      if (key === 'Home' || key === 'End') {
        ev.preventDefault();
        var entriesHome = entreesCategorieParchemin(parchemin.categorie);
        if (entriesHome.length) selectionnerNoeudParchemin(entriesHome[key === 'Home' ? 0 : entriesHome.length - 1].type, entriesHome[key === 'Home' ? 0 : entriesHome.length - 1].id, { focus: true });
        return;
      }
      return;
    }
    if (carte.ouvert) {
      if (key === 'Escape' || key === 'Esc' || code === 27) { ev.preventDefault(); fermerCarte(true); return; }
      if (key === 'm' || key === 'M' || code === 77) { ev.preventDefault(); if (!ev.repeat) fermerCarte(true); return; }
      if (key === 'Tab' || code === 9) { piegerFocus(carte.root, ev); return; }
      if (key === '+' || key === '=' || code === 107 || code === 187) { ev.preventDefault(); zoomCarte(1.25); return; }
      if (key === '-' || key === '_' || code === 109 || code === 189) { ev.preventDefault(); zoomCarte(0.8); return; }
      if (key === '0' || code === 48) { ev.preventDefault(); resetVueCarte(); return; }
      return;
    }
    if (roulette.open) {
      if (key === 'Escape' || key === 'Esc' || code === 27) { ev.preventDefault(); uiPasserRoulette(); return; }
      if (key === 'Tab' || code === 9) { piegerFocus(roulette.root, ev); return; }
      return;
    }
    if (popupPreouv.open) {
      if (key === 'Escape' || key === 'Esc' || code === 27) { ev.preventDefault(); fermerPopupPreouverture(true); return; }
      if (key === 'Tab' || code === 9) { piegerFocus(popupPreouv.root, ev); return; }
      return;
    }
    if (popupRecomp.open) {
      if (key === 'Escape' || key === 'Esc' || code === 27) { ev.preventDefault(); fermerPopupRecompense(true); return; }
      if (key === 'Tab' || code === 9) { piegerFocus(popupRecomp.root, ev); return; }
      return;
    }
    if (popupCle.open) {
      if (key === 'Escape' || key === 'Esc' || code === 27) { ev.preventDefault(); fermerPopupCle(true); return; }
      if (key === 'Tab' || code === 9) { piegerFocus(popupCle.root, ev); return; }
      return;
    }
    if (popupComp.open) {
      if (key === 'Escape' || key === 'Esc' || code === 27) { ev.preventDefault(); fermerPopupCompagnon(true); return; }
      if (key === 'Tab' || code === 9) { piegerFocus(popupComp.root, ev); return; }
      return;
    }
    if (forgeOverlay.open) {
      if (key === 'Escape' || key === 'Esc' || code === 27) { ev.preventDefault(); fermerForgeOverlay(true); return; }
      if (key === 'Tab' || code === 9) { piegerFocus(forgeOverlay.root, ev); return; }
      return;
    }
    var estToucheMenu = key === 'ContextMenu' || key === 'Apps' || code === 93 || (ev.shiftKey && (key === 'F10' || code === 121));
    if (estToucheMenu && !S.bureau && S.menu === 'inventaire') {
      var elFocusMenu = D.activeElement;
      var slFocusMenu = elFocusMenu && elFocusMenu.closest ? elFocusMenu.closest('.jv-inv-slot[data-slot]') : null;
      if (slFocusMenu && invLireSlot(slFocusMenu.getAttribute('data-slot'))) {
        ev.preventDefault();
        invOuvrirMenu(slFocusMenu, {});
        return;
      }
    }
    var cibleSaisie = ev.target;
    if (cibleSaisie && cibleSaisie.closest && cibleSaisie.closest('input, select, textarea, [contenteditable]')) return;
    var estE = key === 'e' || key === 'E' || code === 69;
    if (estE && !ev.repeat && !ours.overlay) {
      ev.preventDefault();
      if (hotePresent()) {
        if (S.menu === 'inventaire' && !S.bureau) envoyer('close', { reason: 'inventaire' });
        else envoyer('inventory.open', {});
        return;
      }
      if (S.menu === 'inventaire' && !S.bureau) fermerInventaire();
      else ouvrirInventaire();
      return;
    }
    var estJ = key === 'j' || key === 'J' || code === 74;
    if (estJ && !ev.repeat && !ours.overlay && hotePresent()) {
      ev.preventDefault();
      if (S.bureau) envoyer('close', { reason: 'journal' });
      else envoyer('journal.open', {});
      return;
    }
    var estM = key === 'm' || key === 'M' || code === 77;
    if (estM && !ev.repeat && !ours.overlay) {
      ev.preventDefault();
      ouvrirCarte();
      return;
    }
    var estGauche = key === 'ArrowLeft' || code === 37;
    var estDroite = key === 'ArrowRight' || code === 39;
    var estHaut = key === 'ArrowUp' || code === 38;
    var estBas = key === 'ArrowDown' || code === 40;
    var estPagePrec = key === 'PageUp' || code === 33;
    var estPageSuiv = key === 'PageDown' || code === 34;
    var estDebut = key === 'Home' || code === 36;
    var estFin = key === 'End' || code === 35;
    var estEchap = key === 'Escape' || key === 'Esc' || code === 27;
    var estS = key === 's' || key === 'S' || code === 83;
    if (S.bureau) {
      var actifB = D.activeElement;
      var listeFolios = actifB && actifB.closest ? actifB.closest('.jv2-livre-folios') : null;
      if (listeFolios) {
        var fBtns = [].slice.call(listeFolios.querySelectorAll('.jv2-livre-folio'));
        var fIdx = fBtns.indexOf(actifB);
        if (estDroite || estBas) { ev.preventDefault(); if (!ev.repeat && fBtns.length) fBtns[(fIdx + 1 + fBtns.length) % fBtns.length].focus(); return; }
        if (estGauche || estHaut) { ev.preventDefault(); if (!ev.repeat && fBtns.length) fBtns[(fIdx - 1 + fBtns.length) % fBtns.length].focus(); return; }
        if (estDebut) { ev.preventDefault(); if (fBtns.length) fBtns[0].focus(); return; }
        if (estFin) { ev.preventDefault(); if (fBtns.length) fBtns[fBtns.length - 1].focus(); return; }
        return;
      }
      var cartesB = refs.bureau ? [].slice.call(refs.bureau.querySelectorAll('.jv2-bureau-item')) : [];
      var itemsB = [];
      cartesB.forEach(function (c) {
        var prim = c.matches && c.matches('button') ? c : (c.querySelector ? c.querySelector('.jv2-livre-couv') : null);
        if (prim) itemsB.push(prim);
      });
      var iB = itemsB.indexOf(actifB);
      if (estDroite || estBas) { ev.preventDefault(); if (!ev.repeat && itemsB.length) itemsB[(iB + 1 + itemsB.length) % itemsB.length].focus(); return; }
      if (estGauche || estHaut) { ev.preventDefault(); if (!ev.repeat && itemsB.length) itemsB[(iB - 1 + itemsB.length) % itemsB.length].focus(); return; }
      if (estDebut) { ev.preventDefault(); if (itemsB.length) itemsB[0].focus(); return; }
      if (estFin) { ev.preventDefault(); if (itemsB.length) itemsB[itemsB.length - 1].focus(); return; }
      if (key === '1' || key === '2' || key === '3' || key === '4') { ev.preventDefault(); if (!ev.repeat) ouvrirVolume(VOLUMES[Number(key) - 1].id); return; }
      if (estEchap || estS) { ev.preventDefault(); return; }
      return;
    }
    if (ours.overlay) {
      if (estEchap || estS) { ev.preventDefault(); if (!ev.repeat) closeOurs(true); return; }
      if (estBas || estDroite) { ev.preventDefault(); if (!ev.repeat) deplacerOnglet(1); return; }
      if (estHaut || estGauche) { ev.preventDefault(); if (!ev.repeat) deplacerOnglet(-1); return; }
      if (estPageSuiv) { ev.preventDefault(); if (!ev.repeat) deplacerOnglet(6); return; }
      if (estPagePrec) { ev.preventDefault(); if (!ev.repeat) deplacerOnglet(-6); return; }
      return;
    }
    if (estEchap) {
      if (!S.bureau && S.menu === 'inventaire') { ev.preventDefault(); envoyer('close', { reason: 'inventaire' }); fermerInventaire(); return; }
      if (M.e5.confirmAbandon) { ev.preventDefault(); uiAnnulerAbandon(); return; }
      if (S.bureau === false) { ev.preventDefault(); retourBureau(); return; }
      envoyer('close', { reason: 'escape' });
      return;
    }
    if (!S.bureau && S.menu === 'inventaire' && refs && refs.folio) {
      var actInv = D.activeElement && D.activeElement.closest ? D.activeElement.closest('.jv-inv-slot') : null;
      if (actInv && actInv.getAttribute('data-slot') && (estGauche || estDroite || estHaut || estBas)) {
        ev.preventDefault();
        invFlecheFocus(actInv, estGauche ? -1 : estDroite ? 1 : estBas ? 9 : -9);
        return;
      }
    }
    if (estS) { ev.preventDefault(); if (!ev.repeat) openOurs(); return; }
    if (estGauche || estPagePrec) { ev.preventDefault(); if (!ev.repeat) step(-1); return; }
    if (estDroite || estPageSuiv) { ev.preventDefault(); if (!ev.repeat) step(1); return; }
    if (estDebut) { ev.preventDefault(); if (!ev.repeat) goTo(ORDRE_LECTURE[0]); return; }
    if (estFin) { ev.preventDefault(); if (!ev.repeat) goTo(ORDRE_LECTURE[ORDRE_LECTURE.length - 1]); return; }
    if (estHaut || estBas) {
      var conteneur = null;
      var cible = ev.target;
      if (cible && cible.closest) {
        var liste = cible.closest('.jv-liste-defilante');
        if (liste && liste.scrollHeight > liste.clientHeight + 2) conteneur = liste;
      }
      if (!conteneur) conteneur = refs.folio;
      if (conteneur) {
        ev.preventDefault();
        conteneur.scrollTop = conteneur.scrollTop + (estHaut ? -64 : 64);
      }
    }
  }
  function onWheel(ev) {
    if (!S || S.capture || ours.overlay || roulette.open || popupComp.open || popupQuete.open || popupCompetence.open || popupCle.open || popupPreouv.open || popupRecomp.open || forgeOverlay.open) return;
    var cible = ev.target;
    if (cible && cible.closest && cible.closest('.jv-liste-defilante, .jv-rh')) return;
    var d = 0;
    if (estCompact()) d = ev.deltaY || 0;
    else if (Math.abs(ev.deltaX || 0) > Math.abs(ev.deltaY || 0)) d = ev.deltaX;
    else if (ev.shiftKey) d = ev.deltaY || 0;
    if (!d) return;
    var folio = refs.folio;
    if (!folio) return;
    var dir = d > 0 ? 1 : -1;
    var max = folio.scrollHeight - folio.clientHeight;
    var auBord = dir > 0 ? (max <= 2 || folio.scrollTop >= max - 2) : (folio.scrollTop <= 2);
    if (!auBord) return;
    if (ev.cancelable) ev.preventDefault();
    var maintenant = Date.now();
    if (maintenant - (S.lastWheel || 0) < 420) return;
    S.lastWheel = maintenant;
    step(dir);
  }

  /* ── Paramètres d’URL & poses de démonstration ────────────── */
  var ETATS_SUPPORTES = {
    'e2-personnage': ['nominal'],
    'e3-competences': ['nominal', 'selection', 'verrouille', 'appris', 'insuffisant', 'port', 'popup-competence'],
    'e4-argent': ['nominal'],
    'e5-quetes': ['nominal', 'selection', 'reclamee', 'confirmation-abandon', 'abandonnee', 'suivi-complet', 'popup-quete'],
    'compagnons': ['nominal', 'selection', 'actif', 'nourri', 'insuffisant'],
    'e7-reglages': ['nominal', 'contraste', 'reduit', 'compact', 'large', 'halo-off', 'sons'],
    'e8-coffres': ['nominal', 'selection', 'selected', 'sans-cle', 'achat-cle', 'insuffisant', 'open', 'result', 'saut'],
    'inventaire': ['nominal', 'selection', 'tooltip', 'deplace', 'drag', 'menu-contexte', 'forge-ouverte', 'forge-resultat'],
  };
  var STATE_SOMMAIRE = 'sommaire';
  var ETATS_DEFAUT = {};
  function etatDefaut(id) { return ETATS_DEFAUT[id] || 'nominal'; }
  function etatsPour(id) { return ETATS_SUPPORTES[id] || ['nominal']; }
  function decodeParam(s) {
    try { return decodeURIComponent(String(s).replace(/\+/g, ' ')); } catch (err) { return String(s); }
  }
  function parseParams() {
    var query = '';
    try { query = String((W.location && W.location.search) || ''); } catch (err) { query = ''; }
    if (query.charAt(0) === '?') query = query.slice(1);
    var params = {};
    if (query) {
      query.split('&').forEach(function (morceau) {
        if (!morceau) return;
        var i = morceau.indexOf('=');
        var k = decodeParam(i === -1 ? morceau : morceau.slice(0, i));
        var v = i === -1 ? '1' : decodeParam(morceau.slice(i + 1));
        if (k) params[k] = v;
      });
    }
    var aMenu = Object.prototype.hasOwnProperty.call(params, 'menu');
    var idBrut = params.menu || '';
    if (idBrut === 'quete-pnj') idBrut = 'e5-quetes';
    var mid = idBrut === 'coffres' ? 'e8-coffres' : idBrut;
    var st = params.state || params.etat || '';
    var versBureau = params.bureau === '1' || idBrut === 'e1-menu' || idBrut === 'dialogue-pnj' || idBrut === 'marchand';
    var versInventaire = idBrut === 'inventaire' || idBrut === 'e6-equipement' || idBrut === 'forge';
    var menuParDefaut = 'e5-quetes';
    S.state = etatDefaut(menuIndex(mid) !== -1 && mid !== 'inventaire' ? mid : menuParDefaut);
    S.oursOpenInitial = false;
    S.ouverture = null;
    S.passage = null;
    S.survol = null;
    S.parchemin = null;
    S.carte = false;
    S.etapeCoffre = null;
    S.popupComp = null;
    S.popupCle = false;
    S.quetePopupId = null;
    S.competencePopupId = null;
    S.quetePopupOuverte = null;
    S.competencePopupOuverte = null;
    S.forgePopupOuverte = null;
    S.parcheminCategorie = null; S.parcheminNoeud = null; S.parcheminPoint = null; S.parcheminTransition = null; S.invObjet = null;
    S.retourInv = null;
    if (versBureau) {
      S.bureau = true;
      S.menu = (menuIndex(mid) !== -1 && mid !== 'inventaire' && !versInventaire) ? mid : menuParDefaut;
    } else if (versInventaire && !params.bureau) {
      S.bureau = false;
      S.menu = 'inventaire';
      S.retourInv = { bureau: true, menu: menuParDefaut, state: 'nominal', scroll: 0 };
    } else if (aMenu) {
      S.bureau = false;
      S.menu = menuIndex(mid) !== -1 ? mid : menuParDefaut;
    } else {
      S.bureau = true;
      S.menu = menuParDefaut;
    }
    if (params.passage) {
      var pp0 = parsePassageParam(params.passage, params.etape !== undefined ? params.etape : params.phase);
      if (pp0) S.passage = pp0;
    }
    if (!S.passage && params.ouverture && params.etape && volumeById(params.ouverture)) {
      var pp1 = parsePassageCible(params.ouverture, params.etape);
      if (pp1) S.passage = pp1;
    }
    if (S.passage) {
      S.bureau = false;
      S.menu = S.passage.etape === 'fermeture' ? S.passage.deMenu : S.passage.versMenu;
    } else if (params.ouverture && volumeById(params.ouverture)) {
      S.ouverture = params.ouverture;
      S.bureau = false;
      S.menu = volumeById(params.ouverture).menus[0];
    }
    if (params.categorie) S.parcheminCategorie = String(params.categorie);
    if (params.objet) S.invObjet = String(params.objet);
    if (params['parchemin-point']) S.parcheminPoint = String(params['parchemin-point']);
    if (params['parchemin-transition']) S.parcheminTransition = String(params['parchemin-transition']);
    if (params.parchemin) {
      var pv = String(params.parchemin);
      var pvCat = (PORT_BRANCHES.indexOf(pv) !== -1 || pv === 'talents') ? pv : null;
      if (pv === '1' || pv === 'competences' || pv === 'arbre' || pvCat) {
        S.parchemin = 'competences';
        if (pvCat) S.parcheminCategorie = pvCat;
        if (params.noeud) S.parcheminNoeud = String(params.noeud);
        if (!aMenu && params.bureau !== '1' && !S.passage && !S.ouverture) {
          S.bureau = false;
          S.menu = 'e3-competences';
        }
      }
    }
    if (params.carte === '1' || params.carte === 'true' || params.carte === 'carte') S.carte = true;
    S.stateMenu = S.menu;
    S.state = etatDefaut(S.menu);
    if (!S.bureau && st === STATE_SOMMAIRE) {
      S.state = STATE_SOMMAIRE;
      S.oursOpenInitial = true;
    } else if (!S.bureau && st && (st === S.state || etatsPour(S.menu).indexOf(st) !== -1)) {
      S.state = st;
    }
    if (idBrut === 'forge' && !S.bureau && !st) { S.state = 'forge-ouverte'; S.stateMenu = 'inventaire'; }
    if (params.survol) {
      var sv = volumeById(params.survol);
      if (sv) S.survol = { vol: sv.id, folio: params.hover || '' };
    }
    if (params.capture === '1') { S.capture = true; HTML.dataset.capture = '1'; }
    if (params.reduced === '1') { S.settings.mouvement = 'reduit'; }
    if (params.etape && ['capot', 'ruban', 'arret', 'resultat', 'preouverture', 'recompense'].indexOf(String(params.etape)) !== -1) S.etapeCoffre = String(params.etape);
    if (params.quete !== undefined) S.quetePopupId = String(params.quete);
    if (params.noeud !== undefined) S.competencePopupId = String(params.noeud);
    if (params.noeud !== undefined && S.parchemin && !S.parcheminNoeud) S.parcheminNoeud = String(params.noeud);
    if (params.popup) {
      if (String(params.popup) === 'cle') S.popupCle = true;
      else if (String(params.popup) === 'preouverture' || String(params.popup) === 'recompense') { if (S.menu === 'e8-coffres') S.etapeCoffre = String(params.popup); }
      else if (String(params.popup) === 'quete') { if (!S.quetePopupId) S.quetePopupId = 'default'; }
      else if (String(params.popup) === 'competence') { if (!S.competencePopupId) S.competencePopupId = 'default'; }
      else if (String(params.popup) === 'forge' || String(params.popup) === 'forge-resultat') { /* overlay Forge, état posé ci-dessous */ }
      else S.popupComp = String(params.popup);
    } else if (st === 'popup') S.popupComp = 'default';
    else if (st === 'achat-cle' && S.menu === 'e8-coffres') S.popupCle = true;
    if (String(params.popup) === 'quete') {
      S.bureau = false; S.menu = 'e5-quetes'; S.state = 'popup-quete'; S.stateMenu = 'e5-quetes';
    } else if (String(params.popup) === 'competence') {
      S.bureau = false; S.menu = 'e3-competences'; S.state = 'popup-competence'; S.stateMenu = 'e3-competences';
    } else if (String(params.popup) === 'forge' || String(params.popup) === 'forge-resultat') {
      S.bureau = false; S.menu = 'inventaire'; S.state = String(params.popup) === 'forge-resultat' ? 'forge-resultat' : 'forge-ouverte'; S.stateMenu = 'inventaire';
    }
    if (params.tourne !== undefined || params.vitesse !== undefined) {
      var tv = params.tourne !== undefined ? params.tourne : params.vitesse;
      S.settings.tourne = clairTourne(tv, TOURNE_MS);
    }
    HTML.dataset.state = S.state;
  }
  function premiereQueteAvec(pred) {
    for (var i = 0; i < S.quests.length; i++) if (pred(S.quests[i])) return S.quests[i];
    return null;
  }
  function premiereItemAvec(pred) {
    for (var i = 0; i < S.items.length; i++) if (pred(S.items[i])) return S.items[i];
    return null;
  }
  function applyPose() {
    var st = S.state, mid = S.menu;
    if (!st || st === 'nominal' || st === STATE_SOMMAIRE || st === etatDefaut(mid)) return;
    var r = null, q = null, p = null, mm = null, art = null, i = 0;
    if (mid === 'compagnons') {
      if (st === 'selection') {
        M.comp.sel = 'golem';
      } else if (st === 'actif') {
        M.comp.sel = 'golem';
        S.pets.actif = 'golem';
      } else if (st === 'nourri') {
        M.comp.sel = 'crabier';
        r = pureNourrir('crabier', 'pain');
        M.comp.fb = r.fb;
        M.comp.stamp = r.ok ? r.fb.stamp : null;
      } else if (st === 'insuffisant') {
        M.comp.sel = 'crabier';
        S.sac['pain'] = 0;
        M.comp.fb = fbErr('Plus de Pain dans le sac.');
      }
      return;
    }
    if (mid === 'e2-personnage') {
      return;
    }
    if (mid === 'e3-competences') {
      if (st === 'popup-competence') {
        var noeudCible = (S.competencePopupId && S.competencePopupId !== 'default') ? S.competencePopupId : 'manier_hache';
        if (savoirPortById(noeudCible)) {
          M.e3.onglet = 'port'; M.e3.portSel = noeudCible;
          S.competencePopupOuverte = { type: 'port', id: noeudCible };
        } else if (noeudById(noeudCible)) {
          M.e3.onglet = 'classes'; M.e3.sel = noeudCible;
          S.competencePopupOuverte = { type: 'classe', id: noeudCible };
        } else if (savoirPortById('manier_hache')) {
          M.e3.onglet = 'port'; M.e3.portSel = 'manier_hache';
          S.competencePopupOuverte = { type: 'port', id: 'manier_hache' };
        }
      } else if (st === 'selection') {
        M.e3.onglet = 'classes';
        M.e3.sel = noeudById('guerrier_r3') ? 'guerrier_r3' : M.e3.sel;
        S.competencePopupOuverte = { type: 'classe', id: M.e3.sel };
      } else if (st === 'verrouille') {
        M.e3.onglet = 'classes';
        M.e3.sel = noeudById('guerrier_r6') ? 'guerrier_r6' : M.e3.sel;
      } else if (st === 'appris') {
        M.e3.onglet = 'classes';
        M.e3.sel = noeudById('guerrier_r3') ? 'guerrier_r3' : M.e3.sel;
        r = apprendreNoeudSel();
        M.e3.fb = r.fb;
        M.e3.stamp = r.ok ? r.fb.stamp : null;
      } else if (st === 'insuffisant') {
        M.e3.onglet = 'classes';
        M.e3.sel = noeudById('guerrier_r3') ? 'guerrier_r3' : M.e3.sel;
        apprendreNoeudSel();
        M.e3.fb = null; M.e3.stamp = null;
        M.e3.sel = noeudById('guerrier_r4') ? 'guerrier_r4' : M.e3.sel;
        r = apprendreNoeudSel();
        M.e3.fb = r.fb;
      } else if (st === 'port') {
        M.e3.onglet = 'port';
      }
      return;
    }
    if (mid === 'e4-argent') {
      return;
    }
    if (mid === 'e5-quetes') {
      if (st === 'selection') {
        M.e5.etat = 'suivies';
        if (questById('tideworn:la_brume_des_quais')) M.e5.sel = 'tideworn:la_brume_des_quais';
        S.quetePopupOuverte = M.e5.sel;
      } else if (st === 'popup-quete') {
        q = (S.quetePopupId && S.quetePopupId !== 'default') ? questById(S.quetePopupId) : null;
        if (!q) q = questById('tideworn:la_brume_des_quais') || premiereQueteAvec(function (x) { return ETATS_CARNET.indexOf(x.etat) !== -1; });
        if (q) {
          M.e5.etat = q.suivi ? 'suivies' : (ETATS_CARNET.indexOf(q.etat) !== -1 ? q.etat : 'suivies');
          M.e5.sel = q.id;
          S.quetePopupOuverte = q.id;
        }
      } else if (st === 'reclamee') {
        M.e5.etat = 'terminee';
        M.e5.sel = 'tideworn:la_brume_des_quais';
        r = pureClaim('tideworn:la_brume_des_quais');
        M.e5.fb = r.fb;
        M.e5.stamp = r.ok ? r.fb.stamp : null;
        S.quetePopupOuverte = M.e5.sel;
      } else if (st === 'confirmation-abandon') {
        M.e5.etat = 'en-cours';
        if (questById('tideworn:la_veille_faiblit')) M.e5.sel = 'tideworn:la_veille_faiblit';
        M.e5.confirmAbandon = M.e5.sel;
        S.quetePopupOuverte = M.e5.sel;
      } else if (st === 'abandonnee') {
        M.e5.etat = 'en-cours';
        M.e5.sel = 'tideworn:la_veille_faiblit';
        r = pureAbandon('tideworn:la_veille_faiblit');
        M.e5.fb = r.fb;
        M.e5.stamp = r.ok ? r.fb.stamp : null;
      } else if (st === 'suivi-complet') {
        M.e5.etat = 'en-cours';
        q = questById('tideworn:la_pierre_au_col') || premiereQueteAvec(function (x) { return x.etat === 'en-cours'; });
        if (q) {
          if (q.etat !== 'en-cours') q.etat = 'en-cours';
          M.e5.sel = q.id;
          r = pureSuivre(q.id);
          M.e5.quota = !r.ok && r.code === 'quota';
          M.e5.fb = r.fb;
          S.quetePopupOuverte = q.id;
        }
      }
      return;
    }
    if (mid === 'e7-reglages') {
      if (st === 'contraste') S.settings.contraste = 'eleve';
      else if (st === 'reduit') S.settings.mouvement = 'reduit';
      else if (st === 'compact') S.settings.densite = 'compact';
      else if (st === 'large') S.settings.densite = 'large';
      else if (st === 'halo-off') S.settings.halo = false;
      else if (st === 'sons') S.settings.sons = true;
      return;
    }
    if (mid === 'e8-coffres') {
      if (st === 'selection' || st === 'selected') {
        M.e8.sel = coffreById('abysses') ? 'abysses' : M.e8.sel;
      } else if (st === 'sans-cle') {
        M.e8.sel = coffreById('noire') ? 'noire' : M.e8.sel;
      } else if (st === 'achat-cle') {
        M.e8.sel = coffreById('abysses') ? 'abysses' : M.e8.sel;
      } else if (st === 'insuffisant') {
        S.p.wornium = 0;
        M.e8.sel = coffreById('noire') ? 'noire' : M.e8.sel;
      } else if (st === 'open') {
        r = pureOpenCiste('ecume');
        if (!r.ok) M.e8.fb = r.fb;
      } else if (st === 'result') {
        S.cles.noire = Math.max(1, clesPossedees('noire'));
        r = pureOpenCiste('noire', { revele: true });
        if (!r.ok) M.e8.fb = r.fb;
      } else if (st === 'saut') {
        S.cles.ecume = Math.max(1, clesPossedees('ecume'));
        r = pureOpenCiste('ecume', { revele: true });
        if (!r.ok) M.e8.fb = r.fb;
      }
      return;
    }
    if (mid === 'inventaire') {
      if (st === 'selection') {
        if (itemById('caisse_engloutie')) {
          if (!(S.sac['caisse_engloutie'] > 0)) S.sac['caisse_engloutie'] = 1;
          invSynchroniser();
          M.inv.sel = invCleDeItem('caisse_engloutie');
        }
      } else if (st === 'tooltip') {
        invSynchroniser();
        var cleTip = invCleDeItem('hache_des_quais');
        if (cleTip) M.inv.tipForce = cleTip;
      } else if (st === 'deplace') {
        invSynchroniser();
        var cleSrc = invCleDeItem('pain');
        var cleDst = invPremiereVide();
        if (cleSrc && cleDst && cleSrc !== cleDst) {
          var rDep = invDeplacer(cleSrc, cleDst);
          if (rDep.ok) { M.inv.fb = fbOk(rDep.texte, 'DÉPLACÉ'); M.inv.sel = cleDst; }
        }
      } else if (st === 'drag') {
        invSynchroniser();
        var cleGlissee = invCleDeItem('pierre_forge_commune') || invCleDeItem('pain') || 'h-0';
        var cleCibleGlissee = invPremiereVide() || 'g-0';
        if (cleCibleGlissee === cleGlissee) cleCibleGlissee = cleGlissee === 'g-0' ? 'g-1' : 'g-0';
        M.inv.dragDemo = { source: cleGlissee, cible: cleCibleGlissee };
      } else if (st === 'menu-contexte') {
        invSynchroniser();
        var idCtx = S.invObjet || 'hache_des_quais';
        var cleCtx = invCleDeItem(idCtx);
        if (!cleCtx) {
          (S.p.equipementResume || []).forEach(function (eqC) { if (!cleCtx && eqC.itemId === idCtx) cleCtx = 'e-' + eqC.slot; });
        }
        if (!cleCtx) { idCtx = 'pierre_forge_commune'; cleCtx = invCleDeItem(idCtx) || 'h-0'; }
        M.inv.menuDemo = { cle: cleCtx, id: idCtx };
      } else if (st === 'forge-ouverte') {
        var cibleForge0 = S.invObjet && itemById(S.invObjet) && forgeable(itemById(S.invObjet)) ? S.invObjet : invForgeCibleDefaut();
        if (cibleForge0) M.forge.sel = cibleForge0;
        if (!palierForge(M.forge.pierre)) M.forge.pierre = 'commune';
        S.forgePopupOuverte = true;
      } else if (st === 'forge-resultat') {
        if (itemById('hache_des_quais')) M.forge.sel = 'hache_des_quais';
        M.forge.pierre = 'epique';
        S.forge.niveaux['hache_des_quais'] = 5;
        r = pureForger('hache_des_quais', 'epique', { force: 'succes' });
        M.forge.fb = r.fb;
        M.forge.stamp = r.ok ? r.fb.stamp : null;
        S.forgePopupOuverte = true;
      }
      return;
    }
  }

  /* ══ v3 · Retours utilisateur §13 ═══════════════════════════════════ */

  /* ── Emblèmes dessinés (grille 32×32, trait gravure) ────────────── */
  var EMBLEM = {
    'e2-personnage': ['M16 4 C11 4 8 8 8 13 L10 18 H22 L24 13 C24 8 21 4 16 4 Z', 'M12 12 A4 4 0 0 1 20 12', 'M7 28 C8 22 12 20 16 20 C20 20 24 22 25 28 Z', 'M13 12 H15', 'M17 12 H19'],
    'e3-competences': ['M16 28 V12', 'M16 20 L8 13', 'M16 17 L24 10', 'M16 24 L10 21', 'M13 13 L11 9', 'M23 11 L26 8', 'M9 28 C12 26 20 26 23 28'],
    'e4-argent': ['M16 6 V27', 'M6 10 L16 8 L26 10', 'M6 10 L3 17', 'M6 10 L11 17', 'M3 17 C5 22 9 22 11 17', 'M26 10 L21 17', 'M26 10 L29 17', 'M21 17 C23 22 27 22 29 17', 'M11 27 H21'],
    'e5-quetes': ['M16 27 V10', 'M12 8 H20 V13 H12 Z', 'M8 6 L10 8', 'M24 6 L22 8', 'M16 3 V5', 'M6 28 C9 25 12 31 15 28 C18 25 21 31 24 28', 'M19 10 L25 8 L19 13'],
    'e6-equipement': ['M16 28 V5', 'M9 27 L16 8 L23 27', 'M11 27 V17', 'M21 27 V17', 'M16 8 L16 27', 'M12 21 H20'],
    'e7-reglages': ['M16 4 A12 12 0 1 1 15.9 4', 'M16 16 L22 10', 'M16 6 V8', 'M26 16 H24', 'M8 16 H6', 'M16 24 V26', 'M12 30 H20', 'M16 16 V18'],
    'e8-coffres': ['M5 14 C5 8 10 5 16 5 C22 5 27 8 27 14', 'M5 14 H27 V24 H5 Z', 'M5 19 H27', 'M14 13 V16 H18 V13', 'M11 24 V27', 'M21 24 V27'],
    'inventaire': ['M4 19 H28 L24 27 H8 Z', 'M9 19 L11 10 H17 L16 19', 'M20 19 V12 H25 V19', 'M4 29 C8 27 12 31 16 29 C20 27 24 31 28 29'],
    'dialogue-pnj': ['M12 7 C7 7 4 10 4 14 C4 17 6 19 9 20 L7 24 L12 21 C14 21 15 21 16 20', 'M20 7 C25 7 28 10 28 14 C28 17 26 19 23 20 L25 24 L20 21 C18 21 17 21 16 20', 'M9 13 H11', 'M21 13 H23'],
    'marchand': ['M16 8 C9 8 6 15 8 21 C10 26 22 26 24 21 C26 15 23 8 16 8 Z', 'M11 9 L16 6 L21 9', 'M12 10 C14 12 18 12 20 10', 'M16 15 A3 3 0 1 1 15.9 15', 'M16 21 V24'],
    'forge': ['M7 24 L21 10', 'M18 6 L26 14', 'M5 26 L10 21', 'M12 18 L18 24', 'M24 22 C24 26 20 28 16 28 H10'],
    'compagnons': ['M16 5 C11 5 8 9 8 14 C8 20 12 26 16 27 C20 26 24 20 24 14 C24 9 21 5 16 5 Z', 'M12 12 V13', 'M20 12 V13', 'M13 18 C14 20 18 20 19 18', 'M8 10 L4 8', 'M24 10 L28 8']
  };

  /* ── Pictos dessinés 24×24 (types, stats, états, actions, tourne-page) ── */
  var PICTO24 = {
    shield: ['M12 3 L19 5.6 V11.2 C19 15.6 16 19 12 21 C8 19 5 15.6 5 11.2 V5.6 Z', 'M9.2 11.6 L11.2 13.6 L15 9.6'],
    cle: ['M7 3.5 A3.5 3.5 0 1 1 6.99 3.5', 'M9.5 9.5 L20 20', 'M16 20 L20 16', 'M13 17 L16 14'],
    'obj-arme': ['M5 19 L17 7', 'M15 5 L19 5 L19 9', 'M7 13 L11 17', 'M4 20 L7 17'],
    'obj-armure': ['M12 3 L20 6 V12 C20 16 16 20 12 21 C8 20 4 16 4 12 V6 Z', 'M12 6 V18', 'M8 11 H16'],
    'obj-relique': ['M12 6 A6.5 6.5 0 1 0 12.01 6', 'M12 9.5 A2.5 2.5 0 1 0 12.01 9.5', 'M12 14 V19', 'M9 19 H15', 'M8 4 L12 6 L16 4'],
    'obj-outil': ['M9 3 H15', 'M10 3 V8 L5 18 C4 20 6 21 12 21 C18 21 20 20 19 18 L14 8 V3', 'M7.5 15 H16.5', 'M12 11 V12'],
    'obj-butin': ['M4 13 L19 13 L21 19 L6 19 Z', 'M9 13 L10 8 L18 8 L19 13', 'M10.5 16 H15'],
    'obj-pierre': ['M12 3 L21 12 L12 21 L3 12 Z', 'M12 7.5 L16.5 12 L12 16.5 L7.5 12 Z'],
    compass: ['M12 3 A9 9 0 1 1 11.99 3', 'M15.4 8.6 L13.2 13.2 L8.6 15.4 L10.8 10.8 Z', 'M12 3 V4.6'],
    lantern: ['M12 3 V5', 'M9 5 H15', 'M8 8 H16 L18 19 H6 Z', 'M12 10 C10 12 10 15 12 17 C14 15 14 12 12 10 Z', 'M9 21 H15'],
    wave: ['M3 12 C5 9 7 15 9 12 C11 9 13 15 15 12 C17 9 19 15 21 12', 'M3 17 C5 14 7 20 9 17 C11 14 13 20 15 17 C17 14 19 20 21 17', 'M12 3 C10 5.5 9 6.8 9 8.8 A3 3 0 0 0 15 8.8 C15 6.8 14 5.5 12 3 Z'],
    scroll: ['M4 14 C6 9 18 9 20 14 C21 18 16 20 12 19 C8 19 3 18 4 14 Z', 'M9 11 L8 16', 'M13 10 L12 17', 'M17 11 L16 16'],
    search: ['M7 6 C11 3 18 5 17 10 C16 14 8 12 8 16 C8 20 16 20 19 17', 'M7 6 C5 7 4 9 4 11', 'M19 17 L20 19', 'M6 15 L5 19'],
    chest: ['M4 11 C4 6 8 4 12 4 C16 4 20 6 20 11', 'M4 11 H20 V19 H4 Z', 'M4 14.5 H20', 'M10.5 11 V13.5 H13.5 V11'],
    coin: ['M12 3.5 A8.5 8.5 0 1 1 11.99 3.5', 'M12 6.5 A5.5 5.5 0 1 1 11.99 6.5', 'M9.5 12 H14.5', 'M12 9.5 V14.5'],
    xp: ['M12 12 C12 10.8 13.4 11 13.4 12 C13.4 14 10 14.2 10 12 C10 9 15 9 15 12 C15 16 8 16.4 8 12 C8 6.6 17 6.6 17 12 C17 18.4 6.4 18.6 6 12'],
    lock: ['M8 11 V8 A4 4 0 0 1 16 8 V11', 'M6 11 H18 V20 H6 Z', 'M12 14 V17'],
    check: ['M4.5 12.5 L9.5 17.5 L19.5 6.5'],
    close: ['M6 6 L18 18', 'M18 6 L6 18'],
    plus: ['M12 5 V19', 'M5 12 H19'],
    'arrow-right': ['M4 12 H19', 'M13 6 L19 12 L13 18'],
    alert: ['M12 3.5 L22 20.5 H2 Z', 'M12 10 V14.5', 'M12 17.2 V17.6'],
    'tourne-page-prec': ['M12 4 H24 V28 H6 V10 Z', 'M6 10 L12 4 L12 10 Z', 'M9 22 H21', 'M9 25 H18'],
    'tourne-page-suiv': ['M20 4 H8 V28 H26 V10 Z', 'M20 4 L26 10 L20 10 Z', 'M11 22 H23', 'M14 25 H23']
  };
  var PICTO = {};
  Object.keys(PICTO24).forEach(function (k) {
    var grand = k.indexOf('tourne-page') === 0;
    PICTO[k] = { vb: grand ? '0 0 32 32' : '0 0 24 24', grand: grand, d: PICTO24[k] };
  });
  Object.keys(EMBLEM).forEach(function (k) {
    PICTO[k] = { vb: '0 0 32 32', grand: true, d: EMBLEM[k] };
  });
  var ALIAS_PICTO = {
    menu: 'e5-quetes', perso: 'e2-personnage', comp: 'e3-competences', argent: 'e4-argent',
    quete: 'e5-quetes', equip: 'e6-equipement', reglages: 'e7-reglages', coffre: 'e8-coffres',
    pnj: 'dialogue-pnj', roulette: 'e8-coffres'
  };
  Object.keys(ALIAS_PICTO).forEach(function (k) { PICTO[k] = PICTO[ALIAS_PICTO[k]]; });
  PICTO.gem = PICTO['obj-arme'];
  PICTO.spark = PICTO['obj-relique'];
  PICTO['obj-stats-degats'] = { vb: '0 0 24 24', d: ['M4 20 L15 9', 'M13 6 L18 11', 'M8 12 L12 16', 'M18 4 L20 6'] };

  /* ── Charte sémantique : application DOM des mots-clés ─────────── */
  function tokenStat(cle) {
    if (cle === 'armure') return 'defense';
    if (cle === 'robustesse' || cle === 'durabilite') return 'endurance';
    if (cle === 'recul') return 'defense';
    if (cle === 'pv') return 'soin';
    if (cle === 'mana') return 'pouvoir';
    if (cle === 'recharge') return 'vitesse';
    return '';
  }
  function tokenLibelleStat(k) {
    var m = { 'Armure': 'defense', 'Robustesse': 'endurance', 'Recul': 'defense', 'PV': 'soin', 'Durabilité': 'endurance', 'Mana': 'pouvoir', 'Recharge': 'vitesse' };
    return m[k] || '';
  }
  var SEM_RE = /(points?\s+de\s+compétences?|compétences?|expériences?|endurance|wornium|pouvoirs?|dégâts?|degats?|défenses?|defenses?|vitesses?|soins?|pièces?|pieces?|argent|quêtes?|quetes?|objectifs?|xp)/gi;
  function semPour(mot) {
    var m = sansAccent(mot);
    if (m.indexOf('competence') !== -1 || m.indexOf('pouvoir') === 0) return 'pouvoir';
    if (m.indexOf('degat') === 0) return 'degats';
    if (m.indexOf('soin') === 0) return 'soin';
    if (m.indexOf('defense') === 0) return 'defense';
    if (m.indexOf('vitesse') === 0) return 'vitesse';
    if (m.indexOf('endurance') === 0) return 'endurance';
    if (m.indexOf('piece') === 0 || m === 'argent') return 'argent';
    if (m === 'wornium') return 'wornium';
    if (m === 'xp' || m.indexOf('experience') === 0) return 'xp';
    if (m.indexOf('quete') === 0 || m.indexOf('objectif') === 0) return 'quete';
    return '';
  }
  function appliquerSemantique(racine) {
    if (!racine || !D.createTreeWalker) return;
    var noeuds = [];
    var walker = D.createTreeWalker(racine, 4, null, false);
    var n;
    while ((n = walker.nextNode())) {
      var p = n.parentNode;
      if (!p || !n.nodeValue || !n.nodeValue.trim()) continue;
      if (p.closest && (p.closest('.jv2-legende') || p.closest('.jv-sem') || p.closest('script') || p.closest('style') || p.closest('[data-nosem]'))) continue;
      noeuds.push(n);
    }
    noeuds.forEach(function (node) {
      var texte = node.nodeValue;
      SEM_RE.lastIndex = 0;
      var morceaux = [];
      var dernier = 0, m;
      while ((m = SEM_RE.exec(texte))) {
        var i = m.index, mot = m[1];
        var avant = i > 0 ? texte.charAt(i - 1) : '';
        var apres = texte.charAt(i + mot.length);
        if (avant && /[A-Za-zÀ-ÿ0-9_]/.test(avant)) continue;
        if (apres && /[A-Za-zÀ-ÿ0-9_]/.test(apres)) continue;
        var sem = semPour(mot);
        if (!sem) continue;
        var start = i, end = i + mot.length;
        var preTxt = texte.slice(0, i);
        var postTxt = texte.slice(end);
        var mAv = /(?:^|[\s(])((?:Total\s*:\s*)?(?:[+\-−]\s*)?\d[\d\u202f\u00a0 .,/]*)$/.exec(preTxt);
        if (mAv && /\d/.test(mAv[1])) {
          start = mAv.index + mAv[0].length - mAv[1].length;
          end = i + mot.length;
        } else {
          var mAp = /^\s*((?:[+\-−]\s*)?\d[\d\u202f\u00a0 .,/]*\s*%?)/.exec(postTxt);
          if (mAp && /\d/.test(mAp[1])) {
            var lead = mAp[0].length - mAp[1].length;
            var valPart = mAp[1].replace(/\s+$/, '');
            end = end + lead + valPart.length;
          }
        }
        var spanTxt = texte.slice(start, end);
        if (start > dernier) morceaux.push(D.createTextNode(texte.slice(dernier, start)));
        var cls = 'jv-sem jv-sem--' + sem + ' jv-sem-groupe';
        var preSpan = texte.slice(0, start);
        if (/(?:[+\-−]\s*\d|\bTotal\s*:\s*\d)/.test(preSpan.slice(-14)) && /[−\-]\s*\d/.test(preTxt.slice(-8))) cls += ' jv-sem--malus';
        morceaux.push(el('span', { class: cls, text: spanTxt }));
        dernier = end;
      }
      if (!morceaux.length) return;
      if (dernier < texte.length) morceaux.push(D.createTextNode(texte.slice(dernier)));
      var frag = D.createDocumentFragment();
      morceaux.forEach(function (x) { frag.appendChild(x); });
      node.parentNode.replaceChild(frag, node);
    });
  }

  /* ── Légende des encres ─────────────────────────────────────────── */
  var LEG_ITEMS = [['Pouvoir', 'pouvoir'], ['Dégâts', 'degats'], ['Soin', 'soin'], ['Argent', 'argent'], ['Wornium', 'wornium'], ['Expérience', 'xp'], ['Quête', 'quete']];
  function legendeEncres() {
    var p = el('p', { class: 'jv2-legende' });
    p.appendChild(el('span', { class: 'jv2-legende-tete', text: 'Légende des encres' }));
    LEG_ITEMS.forEach(function (it) {
      p.appendChild(el('span', { class: 'jv2-legende-mot jv-sem--' + it[1], text: it[0] }));
    });
    var rare = el('span', { class: 'jv2-legende-rare' }, el('span', { class: 'jv2-legende-mot', text: 'Rareté' }));
    ['commune', 'peu-commune', 'rare', 'epique', 'legendaire'].forEach(function (r) {
      rare.appendChild(el('span', { class: 'jv2-legende-pastille jv2-pastille--' + r, 'aria-hidden': 'true' }));
    });
    p.appendChild(rare);
    p.appendChild(el('span', { class: 'jv2-legende-mot jv2-legende-verrou', text: 'Verrou' }));
    return p;
  }

  /* ── Animation continue des pages de gauche (canvas 2D, une seule rAF) ── */
  var ANIM_OR = '248,231,176';
  var ANIM_OR2 = '232,193,90';
  var ANIM_CYAN = '143,213,255';
  var ANIM = { raf: 0, cv: null, ctx: null, menu: null, w: 0, h: 0, dpr: 1, t0: 0, running: false, repli: false, cache: {} };
  function animCache(menu, builder) {
    if (!ANIM.cache[menu]) ANIM.cache[menu] = builder(graineRng('journal-anim:' + menu));
    return ANIM.cache[menu];
  }
  function aNuage(rng, n, yMin, yMax) {
    var out = [];
    var lo = yMin || 0, hi = yMax == null ? 1 : yMax;
    for (var i = 0; i < n; i++) {
      out.push({ x: rng(), y: lo + rng() * (hi - lo), r: 0.5 + rng() * 1.6, p: rng(), s: 0.5 + rng(), d: rng() * 6.2832, w: rng() });
    }
    return out;
  }
  function aRgba(rgb, a) { return 'rgba(' + rgb + ',' + Math.max(0, Math.min(1, a)) + ')'; }
  function aLigne(ctx, x1, y1, x2, y2, rgb, a, lw) {
    ctx.strokeStyle = aRgba(rgb, a); ctx.lineWidth = lw;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  }
  function aDisque(ctx, x, y, r, rgb, a) {
    if (a <= 0 || r <= 0) return;
    ctx.fillStyle = aRgba(rgb, a); ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fill();
  }
  function aAnneau(ctx, x, y, r, rgb, a, lw) {
    if (a <= 0 || r <= 0) return;
    ctx.strokeStyle = aRgba(rgb, a); ctx.lineWidth = lw;
    ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.stroke();
  }
  function aVague(ctx, x0, x1, y, amp, freq, phase, rgb, a, lw) {
    if (a <= 0) return;
    ctx.strokeStyle = aRgba(rgb, a); ctx.lineWidth = lw; ctx.beginPath();
    var pas = Math.max(4, (x1 - x0) / 48);
    for (var x = x0; x <= x1; x += pas) {
      var yy = y + Math.sin((x - x0) / Math.max(1, (x1 - x0)) * 6.2832 * freq + phase) * amp;
      if (x === x0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }

  /* ── §32 · Coffres gravés (SVG), idle canvas et séquence capot → roulette → révélation ── */
  var COFFRE_FX = {
    ecume: { ember: '#bff4ff', glow: '#6fd8ee', star: true, bubble: true },
    quais: { ember: '#ffe0a0', glow: '#ffcf7a', star: true, bubble: false },
    abysses: { ember: '#8ff5e2', glow: '#4fe0c8', star: false, bubble: true },
    noire: { ember: '#ffb060', glow: '#ff8a3a', star: false, bubble: false }
  };
  function spriteCoffreNode(id, ouvert, cls, fallback) {
    var box = el('span', { class: 'jv-coffre-sprite' + (cls ? ' ' + cls : ''), 'aria-hidden': 'true' });
    box.appendChild(fallback || gravCoffre(ouvert));
    return box;
  }
  function heroCoffre(c) {
    var ouvert = !!(S.tirage && S.tirage.cisteId === c.id);
    var sec = el('section', { class: 'jv-coffre-hero ' + rareClass(c.rarete) + (ouvert ? ' jv-coffre-hero--ouvert' : ''), 'aria-label': 'Coffre ' + c.nom + (ouvert ? ' — ouvert' : ' — fermé') });
    var scene = el('div', { class: 'jv-coffre-scene' },
      el('canvas', { class: 'jv-coffre-fx', 'aria-hidden': 'true', data: { coffre: c.id, ouvert: ouvert ? '1' : '0' } }),
      spriteCoffreNode(c.id, ouvert, 'jv-coffre-imgbox', gravCoffre(ouvert)));
    var infos = el('div', { class: 'jv-coffre-infos' },
      el('p', { class: 'jv-rubrique-label', text: ouvert ? 'Coffre ouvert' : 'Coffre scellé — sélection' }),
      el('h3', { class: 'jv-coffre-nom', text: c.nom }),
      el('p', { class: 'jv-coffre-desc', text: c.description }),
      el('div', { class: 'jv-coffre-meta' },
        el('span', { class: 'jv-coffre-rare ' + rareClass(c.rarete), text: rareteNom(c.rarete) }),
        el('span', { class: 'jv-coffre-cles' + (clesPossedees(c.id) > 0 ? '' : ' jv-coffre-cles--vide') }, cleIcone(c.id, 'jv-cle-icone--sm'), el('span', { text: cleNom(c.id) + ' ×' + clesPossedees(c.id) })),
        el('span', { class: 'jv-coffre-tag', text: (c.lots || []).length + ' lots probables' }),
        el('span', { class: 'jv-coffre-tag', text: ouvert ? 'Ouvert' : 'Fermé' })));
    sec.appendChild(scene);
    sec.appendChild(infos);
    return sec;
  }
  function hexRgb(c) {
    c = String(c || '').replace('#', '');
    if (c.length === 3) c = c[0] + c[0] + c[1] + c[1] + c[2] + c[2];
    return parseInt(c.slice(0, 2), 16) + ', ' + parseInt(c.slice(2, 4), 16) + ', ' + parseInt(c.slice(4, 6), 16);
  }
  function configurerCoffreFx() {
    ANIM.coffre = null;
    var cv = refs && refs.folio ? refs.folio.querySelector('.jv-coffre-fx') : null;
    if (!cv) return;
    var id = cv.getAttribute('data-coffre') || 'ecume';
    var seed = 7;
    for (var i = 0; i < id.length; i++) seed = (seed * 31 + id.charCodeAt(i)) >>> 0;
    var rng = graineRng(seed);
    var parts = [];
    for (var k = 0; k < 46; k++) parts.push({ x: rng(), y: rng(), r: 0.7 + rng() * 1.5, sp: 0.03 + rng() * 0.075, d: rng() * 6.28, w: rng() });
    ANIM.coffre = { cv: cv, ctx: null, w: 0, h: 0, dpr: 1, id: id, ouvert: cv.getAttribute('data-ouvert') === '1', parts: parts };
  }
  function dessinerCoffreFx(t) {
    var cf = ANIM && ANIM.coffre;
    if (!cf || !cf.cv) return;
    var w = cf.cv.clientWidth || 0, h = cf.cv.clientHeight || 0;
    if (!w || !h) return;
    var dpr = Math.min(2, W.devicePixelRatio || 1);
    if (cf.w !== w || cf.h !== h || cf.dpr !== dpr) {
      cf.w = w; cf.h = h; cf.dpr = dpr;
      cf.cv.width = Math.max(1, Math.round(w * dpr));
      cf.cv.height = Math.max(1, Math.round(h * dpr));
    }
    if (!cf.ctx) { try { cf.ctx = cf.cv.getContext('2d'); } catch (e0) { cf.ctx = null; } }
    var ctx = cf.ctx;
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    var cfg = COFFRE_FX[cf.id] || COFFRE_FX.ecume;
    var tt = t || 0;
    var cx = w / 2, cy = h * 0.54;
    if (S.settings.halo !== false) {
      var pr = 0.9 + 0.1 * Math.sin(tt * 1.5);
      var R = Math.max(w, h) * 0.62 * pr;
      var g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R);
      var gc = hexRgb(cfg.glow);
      g.addColorStop(0, 'rgba(' + gc + ', ' + (0.34 + 0.06 * Math.sin(tt * 1.5)).toFixed(3) + ')');
      g.addColorStop(0.55, 'rgba(' + gc + ', .14)');
      g.addColorStop(1, 'rgba(' + gc + ', 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }
    var n = S.settings.densite === 'compact' ? 28 : cf.parts.length;
    for (var i = 0; i < n; i++) {
      var p = cf.parts[i];
      var yy = ((p.y - tt * p.sp) % 1 + 1) % 1;
      var px = cx + (p.x - 0.5) * w * 0.82 + Math.sin(tt * 0.8 + p.d) * 4;
      var py = cy + h * 0.42 - yy * h * 0.93;
      var a = Math.sin(Math.PI * Math.min(0.999, Math.max(0.001, yy))) * (0.35 + 0.45 * (0.5 + 0.5 * Math.sin(tt * 2.2 + p.d)));
      if (a <= 0.03) continue;
      if (cfg.bubble) {
        ctx.strokeStyle = 'rgba(' + hexRgb(cfg.ember) + ', ' + (a * 0.9).toFixed(3) + ')';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(px, py, p.r + 0.7, 0, 6.2832);
        ctx.stroke();
      } else if (cfg.star && p.w > 0.62) {
        ctx.fillStyle = 'rgba(' + hexRgb(cfg.ember) + ', ' + a.toFixed(3) + ')';
        ctx.fillRect(px - 2.2, py - 0.6, 4.4, 1.2);
        ctx.fillRect(px - 0.6, py - 2.2, 1.2, 4.4);
      } else {
        ctx.fillStyle = 'rgba(' + hexRgb(cfg.ember) + ', ' + a.toFixed(3) + ')';
        ctx.fillRect(px - p.r * 0.5, py - p.r * 0.5, p.r, p.r);
      }
    }
  }
  var roulette = { open: false, fige: false, root: null, etape: 'capot', tirage: null, coffre: null, ruban: null, bande: null, cible: 0, t0: 0, retourFocus: null, revele: false, sonTick: -1, passer: null, etapeLib: null };
  function dureesRoulette() { return { capot: 650, ruban: 2500, arret: 560, resultat: 420 }; }
  function construireRubanRoulette(c0, tt, idxGagnant, total) {
    var pool = (c0 && c0.lots && c0.lots.length) ? c0.lots : tt.lots;
    var wrap = el('div', { class: 'jv-roulette-ruban' });
    for (var i = 0; i < total; i++) {
      var lot;
      if (i === idxGagnant && tt.lots[0]) lot = { id: tt.lots[0].id, nom: tt.lots[0].nom, rarete: tt.lots[0].rarete, gagnant: true };
      else {
        var src = pool[(i * 7 + Math.floor(i / 3) * 5 + 2) % pool.length] || pool[0];
        lot = { id: src.id, nom: src.nom, rarete: src.rarete, gagnant: false };
      }
      var cas = el('div', { class: 'jv-roulette-case ' + rareClass(lot.rarete) + (lot.gagnant ? ' jv-roulette-case--gagnant' : ''), 'aria-hidden': 'true' },
        pictoSvg(pictoObjet(lot.id, lot.type), 'jv-roulette-pix'),
        el('span', { class: 'jv-roulette-case-nom', text: lot.nom }));
      wrap.appendChild(cas);
    }
    return wrap;
  }
  function mesurerRubanRoulette() {
    if (!roulette.ruban || !roulette.bande) return;
    var g = roulette.ruban.querySelector('.jv-roulette-case--gagnant');
    if (!g) return;
    var bandeW = roulette.bande.clientWidth || 0;
    var centre = g.offsetLeft + g.offsetWidth / 2;
    roulette.cible = Math.round(bandeW / 2 - centre);
  }
  function poserRuban(x) { if (roulette.ruban) roulette.ruban.style.transform = 'translate3d(' + x.toFixed(1) + 'px, 0, 0)'; }
  function poserRouletteEtape(etape, opts) {
    opts = opts || {};
    if (!roulette.root) return;
    roulette.etape = etape;
    roulette.root.setAttribute('data-etape', etape);
    HTML.dataset.roulette = etape;
    if (!roulette.cible) mesurerRubanRoulette();
    if (etape === 'capot') poserRuban(0);
    else if (etape === 'ruban') poserRuban(opts.fige ? roulette.cible * 0.5 : 0);
    else poserRuban(roulette.cible);
    if (roulette.etapeLib) roulette.etapeLib.textContent = etape === 'capot' ? 'Le capot s’ouvre…' : (etape === 'ruban' ? 'La roulette tourne…' : (etape === 'arret' ? 'Lot arrêté sous le marqueur' : 'Lot révélé'));
  }
  function ouvrirOverlayRoulette(c0, tt, opts) {
    opts = opts || {};
    if (!refs || !refs.root || !c0 || !tt) return;
    if (roulette.open) return;
    var act = D.activeElement;
    roulette.open = true;
    roulette.fige = !!opts.fige;
    roulette.tirage = tt;
    roulette.coffre = c0;
    roulette.revele = false;
    roulette.etape = opts.etape || 'capot';
    roulette.t0 = 0;
    roulette.sonTick = -1;
    roulette.cible = 0;
    roulette.retourFocus = (!opts.fige && act && act !== D.body && act.focus) ? act : null;
    var root = el('div', { class: 'jv-roulette', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'jv-roulette-titre', data: { etape: roulette.etape } });
    var fond = el('div', { class: 'jv-roulette-fond', 'aria-hidden': 'true' });
    var cadre = el('div', { class: 'jv-roulette-cadre' });
    var tete = el('header', { class: 'jv-roulette-tete' },
      el('p', { class: 'jv-roulette-surtitre', text: 'Ouverture du coffre · capot levé' }),
      el('h2', { class: 'jv-roulette-titre', id: 'jv-roulette-titre', text: c0.nom + ' — la roulette des lots' }),
      el('p', { class: 'jv-roulette-sous', text: 'Un seul lot tiré au sort · résultat déterminé par le tirage du coffre · Échap ou Passer pour aller au résultat' }));
    var scene = el('div', { class: 'jv-roulette-scene' });
    var coffreBox = el('div', { class: 'jv-roulette-coffre', 'aria-hidden': 'true' },
      el('span', { class: 'jv-roulette-lueur' }),
      pictoSvg('e8-coffres', 'jv-roulette-sprite'));
    scene.appendChild(coffreBox);
    var bande = el('div', { class: 'jv-roulette-bande', 'aria-hidden': 'true' });
    var ruban = construireRubanRoulette(c0, tt, 44, 52);
    bande.appendChild(ruban);
    bande.appendChild(el('span', { class: 'jv-roulette-marqueur' }));
    scene.appendChild(bande);
    var bPasser = el('button', { class: 'jv-roulette-passer', type: 'button', data: { fkey: 'e8-passer' }, 'aria-label': 'Passer l’animation et afficher le résultat', text: 'Passer' });
    bPasser.addEventListener('click', function () { uiPasserRoulette(); });
    var etapeLib = el('span', { class: 'jv-roulette-etape-lib', text: 'Le capot s’ouvre…' });
    var actions = el('div', { class: 'jv-roulette-actions' }, etapeLib, bPasser);
    cadre.appendChild(tete);
    cadre.appendChild(scene);
    cadre.appendChild(actions);
    root.appendChild(fond);
    root.appendChild(cadre);
    roulette.root = root;
    roulette.ruban = ruban;
    roulette.bande = bande;
    roulette.passer = bPasser;
    roulette.etapeLib = etapeLib;
    refs.root.appendChild(root);
    poserRouletteEtape(roulette.etape, opts);
    if (!opts.fige && !S.capture) { try { bPasser.focus({ preventScroll: true }); } catch (eF) { bPasser.focus(); } }
    masquerFondModal();
    if (!opts.fige && !S.capture) animSync();
    announce('Coffre ' + c0.nom + ' — le capot s’ouvre, la roulette des lots va tourner.');
    son(420);
  }
  function revelerRoulette() {
    if (!roulette.tirage || roulette.revele) return;
    roulette.revele = true;
    var tt = S.tirage;
    if (tt && !tt.revele) revelerTirage();
    var lot0 = tt && tt.lots && tt.lots[0] ? tt.lots[0] : null;
    M.e8.fb = fbOk('Coffre ouvert — ' + (tt ? tt.nom : '') + ' : ' + (lot0 ? lot0.nom : 'lot') + ' révélé et livré dans l’Inventaire.', 'OUVERT');
    M.e8.stamp = 'OUVERT';
    announce('Lot révélé : ' + (lot0 ? lot0.nom + ' ×' + (lot0.quantite || 1) : 'lot') + '. Coffre ouvert — butin livré dans l’Inventaire.');
  }
  function tickRoulette(now) {
    if (!roulette.open || roulette.fige) return;
    if (!roulette.t0) roulette.t0 = now;
    var dt = now - roulette.t0;
    var D = dureesRoulette();
    if (roulette.etape === 'capot') {
      if (dt >= D.capot) { roulette.t0 = now; poserRouletteEtape('ruban'); son(360); }
    } else if (roulette.etape === 'ruban') {
      if (!roulette.cible) mesurerRubanRoulette();
      var u = Math.max(0, Math.min(1, dt / D.ruban));
      var p = 1 - Math.pow(1 - u, 4);
      var x = roulette.cible * p;
      poserRuban(x);
      var idx = Math.floor(-x / 92);
      if (idx !== roulette.sonTick && u > 0.02 && u < 0.97) { roulette.sonTick = idx; if (S.settings.sons) son(300 + (idx % 6) * 26); }
      if (u >= 1) { roulette.t0 = now; poserRouletteEtape('arret'); son(520); }
    } else if (roulette.etape === 'arret') {
      if (dt >= D.arret) { roulette.t0 = now; poserRouletteEtape('resultat'); revelerRoulette(); }
    } else if (roulette.etape === 'resultat') {
      if (dt >= D.resultat) fermerRoulette(true);
    }
  }
  function fermerRoulette(rendreFocus) {
    if (!roulette.open && !roulette.root) return;
    var root = roulette.root, retour = roulette.retourFocus;
    var doitRefresh = roulette.revele && S && S.menu === 'e8-coffres' && !S.bureau;
    var histId = (roulette.revele && S && S.tirage) ? S.tirage.histId : null;
    var live = !S.capture && !roulette.fige && roulette.revele;
    roulette.open = false;
    roulette.fige = false;
    if (root && root.parentNode) root.parentNode.removeChild(root);
    roulette.root = null; roulette.ruban = null; roulette.bande = null; roulette.passer = null; roulette.etapeLib = null;
    roulette.tirage = null; roulette.coffre = null; roulette.t0 = 0;
    restaurerFondModal();
    HTML.removeAttribute('data-roulette');
    if (doitRefresh) {
      refresh(true, ['e8-ouvrir']);
      if (rendreFocus && !S.capture) {
        var cibleR = refs && refs.folio ? (refs.folio.querySelector('[data-fkey="e8-ouvrir"]:not([disabled])') || refs.folio.querySelector('[data-fkey="e8-acheter-cle"]') || refs.folio.querySelector('.jv-coffre-hero')) : null;
        if (cibleR && cibleR.focus) { try { cibleR.focus({ preventScroll: true }); } catch (eFR) { cibleR.focus(); } }
      }
    } else if (rendreFocus && !S.capture) {
      var cible = retour && D.contains(retour) && !retour.disabled && retour.focus ? retour : null;
      if (!cible && refs && refs.folio) cible = refs.folio.querySelector('[data-fkey="e8-ouvrir"]:not([disabled])') || refs.folio.querySelector('[data-fkey="e8-acheter-cle"]') || refs.folio.querySelector('.jv-coffre-hero');
      if (cible && cible.focus) { try { cible.focus({ preventScroll: true }); } catch (eF) { cible.focus(); } }
    }
    if (live && histId) ouvrirPopupRecompense(histId);
  }
  function uiPasserRoulette() {
    if (!roulette.open) return;
    if (!roulette.revele) { poserRouletteEtape('resultat'); revelerRoulette(); }
    fermerRoulette(true);
  }
  function figerSequenceCoffre(etape) {
    var id = M.e8.sel && coffreById(M.e8.sel) ? M.e8.sel : (S.coffres[0] ? S.coffres[0].id : 'ecume');
    if (etape === 'preouverture') {
      M.e8.sel = id;
      renderCurrent({ keepScroll: true });
      ouvrirPopupPreouverture(id, { depuisBoot: true, fige: true });
      return;
    }
    var revele = etape === 'resultat' || etape === 'recompense';
    if (!S.tirage || S.tirage.cisteId !== id) {
      var r = pureOpenCiste(id, { revele: false });
      if (!r.ok) return;
    }
    var tt = S.tirage;
    if (!tt) return;
    if (revele) {
      if (!tt.revele) revelerTirage();
      M.e8.fb = fbOk('Coffre ouvert — ' + tt.nom + ' : lot révélé et livré dans l’Inventaire.', 'OUVERT');
      M.e8.stamp = 'OUVERT';
      renderCurrent({ keepScroll: true });
      if (etape === 'recompense' && tt.histId) ouvrirPopupRecompense(tt.histId, { depuisBoot: true, fige: true });
      return;
    }
    renderCurrent({ keepScroll: true });
    ouvrirOverlayRoulette(coffreById(tt.cisteId), tt, { fige: true, etape: etape });
  }

  var ANIM_THEMES = {
    'e2-personnage': function (ctx, w, h, t) {
      var d = animCache('e2-personnage', function (rng) { return { stars: aNuage(rng, 42, 0, 0.7), mist: aNuage(rng, 4) }; });
      var u = Math.min(w, h) / 100, lw = Math.max(1, u * 0.15);
      d.stars.forEach(function (p) {
        var x = p.x * w, y = p.y * h * 0.72 + h * 0.04;
        var a = 0.16 + 0.42 * (0.5 + 0.5 * Math.sin(t * (0.6 + p.w * 1.4) + p.d));
        aDisque(ctx, x, y, Math.max(0.5, p.r * u * 0.16), ANIM_OR, a);
        if (p.w > 0.75) {
          aLigne(ctx, x - u * 0.5, y, x + u * 0.5, y, ANIM_OR, a * 0.6, lw * 0.6);
          aLigne(ctx, x, y - u * 0.5, x, y + u * 0.5, ANIM_OR, a * 0.6, lw * 0.6);
        }
      });
      ctx.save(); ctx.translate(w * 0.5, h * 0.5); ctx.rotate(t * 0.35);
      ctx.strokeStyle = aRgba(ANIM_OR, 0.12); ctx.lineWidth = lw;
      ctx.beginPath(); ctx.arc(0, 0, u * 30, -0.5, 0.5); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, u * 30, 2.64, 3.64); ctx.stroke();
      ctx.restore();
      for (var i = 0; i < 3; i++) aVague(ctx, 0, w, h * (0.78 + i * 0.05), u * 1.3, 1.4, t * (0.35 + i * 0.1) + i * 1.7, ANIM_CYAN, 0.12, lw);
      d.mist.forEach(function (p) {
        aVague(ctx, w * (0.28 + p.x * 0.1), w * (0.62 + p.x * 0.1), h * (0.55 + p.y * 0.18), u * 2, 2, t * (0.4 + p.s * 0.3) + p.d, ANIM_OR, 0.08, lw);
      });
    },
    'e3-competences': function (ctx, w, h, t) {
      var d = animCache('e3-competences', function (rng) { return { leaves: aNuage(rng, 30) }; });
      var u = Math.min(w, h) / 100, lw = Math.max(1, u * 0.16), cx = w * 0.5, base = h * 0.82, top = h * 0.18;
      ctx.strokeStyle = aRgba(ANIM_OR, 0.32); ctx.lineWidth = lw;
      var sway = Math.sin(t * 0.7) * w * 0.012;
      ctx.beginPath(); ctx.moveTo(cx, base); ctx.quadraticCurveTo(cx + sway, h * 0.52, cx + Math.sin(t * 0.7 + 0.4) * w * 0.008, top); ctx.stroke();
      for (var i = 0; i < 6; i++) {
        var y = h * (0.64 - i * 0.075), side = i % 2 ? 1 : -1, len = w * (0.12 + i * 0.02) * (0.9 + 0.1 * Math.sin(t * 0.9 + i));
        var ex = cx + side * len, ey = y - h * 0.05 + Math.sin(t * 0.8 + i) * u * 1.5;
        ctx.strokeStyle = aRgba(ANIM_OR, 0.28); ctx.lineWidth = lw * 0.9;
        ctx.beginPath(); ctx.moveTo(cx, y); ctx.quadraticCurveTo(cx + side * len * 0.55, y - h * 0.03, ex, ey); ctx.stroke();
        aAnneau(ctx, ex, ey, u * 1.3, ANIM_OR2, 0.35 + 0.25 * Math.sin(t * 2 + i), lw);
      }
      aVague(ctx, w * 0.2, w * 0.8, base, u * 1.8, 3, t * 0.6, ANIM_CYAN, 0.16, lw);
      d.leaves.forEach(function (p) {
        var yy = ((p.p - t * 0.035 * p.s) % 1 + 1) % 1;
        var px = cx + (p.x - 0.5) * w * 0.45 + Math.sin(t * 0.9 + p.d) * u * 2;
        var py = h * (0.8 - yy * 0.62);
        var a = Math.sin(yy * 3.1416) * 0.45;
        ctx.strokeStyle = aRgba(ANIM_OR2, a); ctx.lineWidth = lw * 0.8;
        ctx.beginPath(); ctx.ellipse(px, py, p.r * u * 0.3 + 1.2, p.r * u * 0.16 + 0.8, t * 0.8 + p.d, 0, 6.2832); ctx.stroke();
      });
    },
    'e4-argent': function (ctx, w, h, t) {
      var d = animCache('e4-argent', function (rng) { return { dust: aNuage(rng, 34) }; });
      var u = Math.min(w, h) / 100, lw = Math.max(1, u * 0.16), cx = w * 0.5, cy = h * 0.42, ang = Math.sin(t * 0.9) * 0.2, half = w * 0.22;
      var lx = cx - Math.cos(ang) * half, ly = cy - Math.sin(ang) * half, rx = cx + Math.cos(ang) * half, ry = cy + Math.sin(ang) * half;
      aLigne(ctx, cx, cy - u * 12, cx, cy + u * 14, ANIM_OR, 0.3, lw);
      aLigne(ctx, lx, ly, rx, ry, ANIM_OR, 0.4, lw * 1.1);
      aAnneau(ctx, cx, cy, u * 2.2, ANIM_OR2, 0.5, lw);
      [[lx, ly], [rx, ry]].forEach(function (pt, idx) {
        var panY = pt[1] + u * 10, sw = Math.sin(t * 0.9 + idx * 3.14) * 0.8;
        aLigne(ctx, pt[0], pt[1], pt[0] - u * 5, panY - u, ANIM_OR, 0.3, lw * 0.8);
        aLigne(ctx, pt[0], pt[1], pt[0] + u * 5, panY - u, ANIM_OR, 0.3, lw * 0.8);
        ctx.strokeStyle = aRgba(ANIM_OR2, 0.42); ctx.lineWidth = lw;
        ctx.beginPath(); ctx.moveTo(pt[0] - u * 6, panY); ctx.quadraticCurveTo(pt[0], panY + u * 4 + sw, pt[0] + u * 6, panY); ctx.stroke();
      });
      aVague(ctx, w * 0.34, cx + u * 6, cy + u * 16, u * 1.2, 2, t * 0.5, ANIM_OR2, 0.14, lw);
      d.dust.forEach(function (p) {
        var yy = ((p.p + t * 0.05 * p.s) % 1);
        var px = p.x * w, py = h * (0.15 + yy * 0.7);
        var a = (1 - yy) * 0.4 * (0.5 + 0.5 * Math.sin(t * 3 + p.d));
        aDisque(ctx, px, py, p.r * u * 0.18 + 0.4, ANIM_OR2, a);
      });
    },
    'e5-quetes': function (ctx, w, h, t) {
      var u = Math.min(w, h) / 100, lw = Math.max(1, u * 0.16), cx = w * 0.5, mastTop = h * 0.26, base = h * 0.8;
      aLigne(ctx, cx, mastTop, cx, base, ANIM_OR, 0.3, lw);
      ctx.strokeStyle = aRgba(ANIM_OR, 0.4); ctx.lineWidth = lw;
      ctx.beginPath(); ctx.moveTo(cx, mastTop);
      for (var i = 0; i <= 8; i++) ctx.lineTo(cx + i * w * 0.018, mastTop + Math.sin(t * 4 + i * 0.7) * u * 1.6 - i * u * 0.3);
      ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx, mastTop + u * 4);
      for (var j = 0; j <= 8; j++) ctx.lineTo(cx + j * w * 0.018, mastTop + u * 4 + Math.sin(t * 4 + j * 0.7 + 0.5) * u * 1.2 - j * u * 0.15);
      ctx.stroke();
      for (var k = 0; k < 3; k++) {
        var pr = ((t * 0.18 + k / 3) % 1);
        aAnneau(ctx, cx, mastTop + u * 2, u * (6 + pr * 34), ANIM_CYAN, (1 - pr) * 0.22, lw);
      }
      aVague(ctx, w * 0.12, w * 0.88, base + u * 2, u * 1.6, 2.5, t * 1.1, ANIM_CYAN, 0.2, lw);
      aVague(ctx, w * 0.18, w * 0.82, base + u * 7, u * 1.2, 2, t * 1.1 + 1, ANIM_OR, 0.12, lw);
      aDisque(ctx, cx, mastTop, u * 1.5, ANIM_OR2, 0.55 + 0.3 * Math.sin(t * 3));
    },
    'e7-reglages': function (ctx, w, h, t) {
      var d = animCache('e7-reglages', function (rng) { return { fog: aNuage(rng, 5) }; });
      var u = Math.min(w, h) / 100, lw = Math.max(1, u * 0.16), cx = w * 0.5, cy = h * 0.44, R = u * 22;
      aAnneau(ctx, cx, cy, R, ANIM_OR, 0.3, lw);
      aAnneau(ctx, cx, cy, R * 0.86, ANIM_OR, 0.16, lw * 0.8);
      for (var i = 0; i < 12; i++) {
        var a0 = Math.PI * (0.75 + i * (1.5 / 11));
        var r1 = R * (i % 3 === 0 ? 0.74 : 0.82), r2 = R * 0.92;
        aLigne(ctx, cx + Math.cos(a0) * r1, cy + Math.sin(a0) * r1, cx + Math.cos(a0) * r2, cy + Math.sin(a0) * r2, ANIM_OR, 0.32, lw * 0.8);
      }
      var ang = Math.PI * (0.95 + 0.55 * Math.sin(t * 0.85) + 0.06 * Math.sin(t * 3.1));
      aLigne(ctx, cx, cy, cx + Math.cos(ang) * R * 0.68, cy + Math.sin(ang) * R * 0.68, ANIM_OR2, 0.62, lw * 1.2);
      aDisque(ctx, cx, cy, u * 1.8, ANIM_OR2, 0.65);
      aLigne(ctx, cx, cy + R + u, cx, cy + R + u * 7, ANIM_OR, 0.28, lw);
      var col = u * 5 * (0.5 + 0.5 * Math.sin(t * 0.6));
      aLigne(ctx, cx, cy + R + u * 7, cx, cy + R + u * 7 + col, ANIM_CYAN, 0.4, lw * 1.2);
      d.fog.forEach(function (p) {
        var px = ((p.x + t * 0.02 * p.s) % 1) * w;
        aVague(ctx, px - w * 0.15, px + w * 0.15, h * (0.78 + p.y * 0.12), u * 1.6, 1.5, p.d + t * 0.4, ANIM_CYAN, 0.07, lw);
      });
    },
    'e8-coffres': function (ctx, w, h, t) {
      var d = animCache('e8-coffres', function (rng) { return { bubbles: aNuage(rng, 30), rays: aNuage(rng, 8) }; });
      var u = Math.min(w, h) / 100, lw = Math.max(1, u * 0.16), cx = w * 0.5, cy = h * 0.54;
      var lid = Math.sin(t * 1.4) * u * 1.1;
      d.rays.forEach(function (p) {
        var base = cx + (p.x - 0.5) * w * 0.2, a = 0.16 + 0.22 * (0.5 + 0.5 * Math.sin(t * 2.2 + p.d));
        aLigne(ctx, base, cy - u * 6, base + (p.x - 0.5) * w * 0.12, cy - u * (14 + 8 * p.s), ANIM_OR, a, lw * 0.9);
      });
      aLigne(ctx, cx - u * 16, cy - u * 5 + lid, cx, cy - u * 11 + lid, ANIM_OR, 0.36, lw);
      aLigne(ctx, cx, cy - u * 11 + lid, cx + u * 16, cy - u * 5 + lid, ANIM_OR, 0.36, lw);
      aLigne(ctx, cx - u * 18, cy - u * 4, cx - u * 16, cy - u * 5 + lid, ANIM_OR, 0.3, lw);
      aLigne(ctx, cx + u * 18, cy - u * 4, cx + u * 16, cy - u * 5 + lid, ANIM_OR, 0.3, lw);
      aAnneau(ctx, cx, cy - u * 2, u * 1.8, ANIM_OR2, 0.55 + 0.3 * Math.sin(t * 3), lw);
      d.bubbles.forEach(function (p) {
        var yy = ((p.p - t * 0.04 * p.s) % 1 + 1) % 1;
        var px = cx + (p.x - 0.5) * w * 0.5 + Math.sin(t * 0.8 + p.d) * u * 1.5;
        var py = h * (0.8 - yy * 0.55);
        aAnneau(ctx, px, py, p.r * u * 0.28 + 1, ANIM_CYAN, Math.sin(yy * 3.1416) * 0.35, lw * 0.7);
      });
      aVague(ctx, w * 0.14, w * 0.86, h * 0.8, u * 1.5, 2.4, t * 0.7, ANIM_CYAN, 0.16, lw);
    },
    'inventaire': function (ctx, w, h, t) {
      var d = animCache('inventaire', function (rng) { return { gouttes: aNuage(rng, 32) }; });
      var u = Math.min(w, h) / 100, lw = Math.max(1, u * 0.16);
      for (var i = 0; i < 3; i++) {
        var bx = w * (0.24 + i * 0.24), by = h * (0.56 + (i % 2) * 0.08) + Math.sin(t * 1.1 + i * 1.7) * u * 1.6;
        var rot = Math.sin(t * 0.9 + i * 2) * 0.09, s = u * (7 + i * 1.5);
        ctx.save(); ctx.translate(bx, by); ctx.rotate(rot);
        ctx.strokeStyle = aRgba(ANIM_OR, 0.28); ctx.lineWidth = lw;
        ctx.strokeRect(-s / 2, -s / 2, s, s);
        aLigne(ctx, -s / 2, -s / 2, s / 2, s / 2, ANIM_OR, 0.2, lw * 0.7);
        aLigne(ctx, s / 2, -s / 2, -s / 2, s / 2, ANIM_OR, 0.2, lw * 0.7);
        ctx.restore();
      }
      for (var k = 0; k < 4; k++) aVague(ctx, 0, w, h * (0.72 + k * 0.055), u * (1.3 + k * 0.2), 2 + k * 0.4, t * (1.0 + k * 0.15) + k * 1.4, ANIM_CYAN, 0.16 - k * 0.025, lw);
      d.gouttes.forEach(function (p) {
        var yy = ((p.p - t * 0.03 * p.s) % 1 + 1) % 1;
        aDisque(ctx, p.x * w, h * (0.2 + yy * 0.5), p.r * u * 0.13 + 0.3, ANIM_CYAN, 0.18 * (1 - yy));
      });
    },
  };

  function animErreur() {
    ANIM.repli = true;
    ANIM.running = false;
    if (ANIM.raf) { try { W.cancelAnimationFrame(ANIM.raf); } catch (e) { /* ignore */ } ANIM.raf = 0; }
    HTML.dataset.anim = 'repli';
  }
  function animDessiner(t) {
    var ctx = ANIM.ctx;
    if (ctx && ANIM.w && ANIM.h) {
      ctx.setTransform(ANIM.dpr, 0, 0, ANIM.dpr, 0, 0);
      ctx.clearRect(0, 0, ANIM.w, ANIM.h);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      var fn = ANIM_THEMES[ANIM.menu];
      if (fn) fn(ctx, ANIM.w, ANIM.h, t || 0);
    }
    if (ANIM.coffre) { try { dessinerCoffreFx(t || 0); } catch (eFx) { /* ignore */ } }
  }
  function animBoucle(now) {
    if (!ANIM.running) return;
    if (!ANIM.t0) ANIM.t0 = now;
    var t = (now - ANIM.t0) / 1000;
    if (roulette.open && !roulette.fige) { try { tickRoulette(now); } catch (eR) { /* ignore */ } }
    try { animDessiner(t); } catch (err) { animErreur(); return; }
    if (ANIM.running) ANIM.raf = W.requestAnimationFrame(animBoucle);
  }
  function animSync() {
    if (!ANIM.cv) { ANIM.ctx = null; ANIM.w = 0; ANIM.h = 0; }
    else {
      var w = ANIM.cv.clientWidth || 0, h = ANIM.cv.clientHeight || 0;
      if (!w || !h) { ANIM.ctx = null; ANIM.w = 0; ANIM.h = 0; }
      else {
        var dpr = Math.min(2, W.devicePixelRatio || 1);
        if (ANIM.w !== w || ANIM.h !== h || ANIM.dpr !== dpr) {
          ANIM.w = w; ANIM.h = h; ANIM.dpr = dpr;
          ANIM.cv.width = Math.max(1, Math.round(w * dpr));
          ANIM.cv.height = Math.max(1, Math.round(h * dpr));
        }
        if (!ANIM.ctx) {
          try {
            var c = ANIM.cv.getContext('2d');
            if (!c) { animErreur(); return; }
            ANIM.ctx = c;
          } catch (err) { animErreur(); return; }
        }
      }
    }
    var fxActif = !!ANIM.coffre || (typeof roulette !== 'undefined' && roulette.open);
    var doit = !mouvementReduit() && !S.capture && (!jv2Compact() || fxActif) && !D.hidden && !ANIM.repli && !S.bureau && (!!ANIM.ctx || fxActif);
    if (doit) {
      try { animDessiner(0); } catch (e1) { animErreur(); return; }
      if (!ANIM.running) {
        ANIM.running = true; ANIM.t0 = 0;
        HTML.dataset.anim = 'actif';
        ANIM.raf = W.requestAnimationFrame(animBoucle);
      }
    } else {
      if (ANIM.running) {
        ANIM.running = false;
        if (ANIM.raf) { try { W.cancelAnimationFrame(ANIM.raf); } catch (e2) { /* ignore */ } ANIM.raf = 0; }
      }
      try { animDessiner(0); } catch (e3) { animErreur(); return; }
      var etatAnim;
      if (!ANIM.ctx) etatAnim = (mouvementReduit() || S.capture) ? 'fige' : 'off';
      else etatAnim = ANIM.repli ? 'repli' : ((mouvementReduit() || S.capture) ? 'fige' : (jv2Compact() ? 'compact' : 'off'));
      HTML.dataset.anim = etatAnim;
    }
  }
  function animConfigurer(menuId) {
    if (ANIM.running) {
      ANIM.running = false;
      if (ANIM.raf) { try { W.cancelAnimationFrame(ANIM.raf); } catch (e) { /* ignore */ } ANIM.raf = 0; }
    }
    var cv = refs && refs.verso ? refs.verso.querySelector('.jv2-anim') : null;
    ANIM.cv = cv || null;
    ANIM.ctx = null; ANIM.w = 0; ANIM.h = 0; ANIM.dpr = 1; ANIM.t0 = 0;
    ANIM.menu = menuId;
    ANIM.repli = false;
    ANIM.coffre = null;
    if (menuId === 'e8-coffres') configurerCoffreFx();
    animSync();
  }

  /* ── Portage WebGUI : pont hôte window.tideworn (contrat 1.1, additif) ──
     Sans hôte (window.tideworn absent ou hasHost() faux), la page reste la simulation
     démo autonome : envoyer() ne fait rien et l'état local continue de muter. */
  var hote = { etat: null, vueInitiale: null, vueInitialeAppliquee: false, pret: false, hud: null, carte: null, historique: null, retours: null };
  var VERSION_PORTAGE = '0.1.0-l0';
  var HUD_CHAMPS_NUM = ['niveau', 'xp', 'xpMax', 'xpClasse', 'xpClasseMax', 'pointsCompetence', 'pointsClasse', 'pieces', 'wornium', 'quetesSuivies', 'quetesMax'];

  function hotePresent() {
    var tw = W.tideworn;
    if (!tw || typeof tw.emitAction !== 'function') return false;
    if (typeof tw.hasHost === 'function' && !tw.hasHost()) return false;
    return true;
  }
  /* Émet une action vers l'hôte Java si un hôte est branché ; sans hôte, ne fait rien. */
  function envoyer(action, payload) {
    if (!hotePresent()) return false;
    try { W.tideworn.emitAction(String(action || ''), payload || {}); return true; }
    catch (e) { return false; }
  }
  /* Correspondance provisoire des clés de case démo vers un index 0–44 (g-N -> N, h-N -> 36+N). */
  function slotNumerique(cle) {
    var m = /^([gh])-(\d+)$/.exec(String(cle == null ? '' : cle));
    if (!m) return -1;
    return m[1] === 'g' ? Number(m[2]) : 36 + Number(m[2]);
  }
  /* Slot 0–44 de l'objet forgé : slot page réel de l'objet sélectionné (state.forge.objets),
     sinon celui de l'état forge fourni, sinon mapping des clés démo. */
  function forgeSlotCourant() {
    if (S && S.forge && S.forge.reel) {
      var sel = M && M.forge ? M.forge.sel : null;
      if (sel && S.forge.objetSlots && typeof S.forge.objetSlots[sel] === 'number') {
        var s = S.forge.objetSlots[sel];
        if (s >= 0 && s <= 44) return s;
      }
      if (S.forge.etatReel && typeof S.forge.etatReel.slot === 'number' && S.forge.etatReel.slot >= 0 && S.forge.etatReel.slot <= 44) return S.forge.etatReel.slot;
    }
    return slotNumerique(forgeOverlay.cleOrigine);
  }
  /* Slot 0-44 d'un objet du sac d'après la carte d'inventaire de la page (initialisée au besoin), sinon -1. */
  function slotSacDeItem(itemId) {
    if (!itemId) return -1;
    var cle = invCleDeItem(itemId);
    if (!cle && S.inv && !S.inv.init) {
      try { invSynchroniser(); } catch (eSync) { /* ignore */ }
      cle = invCleDeItem(itemId);
    }
    if (!cle) return -1;
    var s = slotNumerique(cle);
    return (s >= 0 && s <= 44) ? s : -1;
  }
  /* Slot du sac de la pierre choisie : slot reel fourni par l'etat forge (mode reel),
     sinon slot de la carte d'inventaire de la page (demo) ; -1 si inconnu. */
  function slotSacPierre(palierId) {
    var p = palierForge(palierId);
    if (!p) return -1;
    if (forgeReelle()) {
      var s = (S.forge && S.forge.stoneSlots) ? S.forge.stoneSlots[palierId] : undefined;
      return (typeof s === 'number' && s >= 0 && s <= 44) ? s : -1;
    }
    return slotSacDeItem(p.item);
  }
  /* Slot 0-44 de l'aliment : slot reel fourni par l'etat compagnons (mode reel),
     sinon slot de la carte d'inventaire de la page (demo) ; -1 si inconnu. */
  function slotAlimentSac(itemId) {
    if (S.pets && S.pets.alimentsReels) {
      var a = alimentInfo(itemId);
      return (a && typeof a.slot === 'number' && a.slot >= 0 && a.slot <= 44) ? a.slot : -1;
    }
    return slotSacDeItem(itemId);
  }
  function etatHoteSansSections(state) {
    if (!state || typeof state !== 'object') return true;
    if (state.demo === true) return true;
    var sections = ['hud', 'quetes', 'competences', 'compagnons', 'personnage', 'argent', 'coffres', 'reglages', 'carte', 'forge', 'historique'];
    for (var i = 0; i < sections.length; i++) if (state[sections[i]] != null) return false;
    return true;
  }
  /* Projection défensive de state.hud vers les valeurs affichées par le HUD (L0).
     Champs absents : valeur précédemment projetée conservée, sinon repli démo.
     `hud.demo === true` : aucune projection. Retourne true si au moins un champ a été mémorisé. */
  function projeterHudHote(hud) {
    if (!hud || typeof hud !== 'object') return false;
    if (hud.demo === true) return false;
    if (!S) return false;
    var out = hote.hud || {};
    var modifie = false;
    if (hud.nom != null && hud.nom !== '') { out.nom = String(hud.nom); modifie = true; }
    if (hud.classe != null || hud.classeNom != null || hud.classeNomKey != null) {
      var cn = null;
      if (hud.classeNom != null && hud.classeNom !== '') cn = String(hud.classeNom);
      if (!cn && hud.classe != null) {
        var cid = String(hud.classe);
        for (var i = 0; i < (S.classes || []).length; i++) if (S.classes[i].id === cid) { cn = S.classes[i].nom; break; }
        if (!cn && hud.classeNomKey != null) cn = t(String(hud.classeNomKey), '');
        if (!cn) cn = cid;
      } else if (!cn && hud.classeNomKey != null) {
        cn = t(String(hud.classeNomKey), '');
      }
      if (cn) { out.classeNom = String(cn); modifie = true; }
      if (hud.classe != null) {
        var rawCid = String(hud.classe);
        if (rawCid) {
          out.classeId = rawCid;
          for (var ci = 0; ci < (S.classes || []).length; ci++) {
            if (S.classes[ci].id === rawCid) { S.p.classe = rawCid; break; }
          }
        }
      }
    }
    for (var k = 0; k < HUD_CHAMPS_NUM.length; k++) {
      var key = HUD_CHAMPS_NUM[k];
      var v = hud[key];
      if (typeof v === 'number' && isFinite(v)) { out[key] = v; modifie = true; }
      else if (typeof v === 'string' && v.trim() !== '' && isFinite(Number(v))) { out[key] = Number(v); modifie = true; }
    }
    if (Object.prototype.hasOwnProperty.call(hud, 'compagnon')) {
      var cg = hud.compagnon;
      if (cg == null) { out.pet = null; modifie = true; }
      else if (typeof cg === 'object') {
        var pid = cg.id != null ? String(cg.id) : '';
        if (!pid) { out.pet = null; modifie = true; }
        else {
          var base = compagnonById(pid);
          var pnom = (cg.nom != null && cg.nom !== '') ? String(cg.nom) : '';
          if (!pnom && cg.nomKey != null) pnom = t(String(cg.nomKey), '');
          if (!pnom && base) pnom = base.nom;
          if (!pnom) pnom = pid;
          var pniv = (typeof cg.niveau === 'number' && isFinite(cg.niveau)) ? cg.niveau : (base ? base.niveau : 1);
          out.pet = {
            id: pid, nom: pnom, niveau: pniv,
            image: cg.image != null ? String(cg.image) : (base ? base.image : undefined)
          };
          modifie = true;
        }
      }
    }
    /* Report des valeurs réelles sur le modèle joueur (E2, E8, popups, forge). */
    if (out.nom) S.p.nom = out.nom;
    ['niveau', 'xp', 'xpMax', 'pieces', 'wornium', 'xpClasse', 'xpClasseMax', 'pointsCompetence', 'pointsClasse'].forEach(function (k) {
      if (typeof out[k] !== 'number') return;
      if (k === 'pointsCompetence') S.p.pointsCompetences = out[k];
      else if (k === 'pointsClasse') S.p.pointsClasse = out[k];
      else S.p[k] = out[k];
    });
    hote.hud = out;
    return modifie;
  }
  function sectionReelle(sec) {
    return !!sec && typeof sec === 'object' && sec.demo !== true;
  }
  function nombreFini(v, def) {
    if (typeof v === 'number' && isFinite(v)) return v;
    if (typeof v === 'string' && v.trim() !== '' && isFinite(Number(v))) return Number(v);
    return def;
  }
  function heureDe(at) {
    var tstamp = nombreFini(at, NaN);
    if (!isFinite(tstamp)) return '';
    try {
      var d = new Date(tstamp);
      var hh = d.getHours(), mm = d.getMinutes();
      return (hh < 10 ? '0' : '') + hh + ':' + (mm < 10 ? '0' : '') + mm;
    } catch (e) { return ''; }
  }
  /* ── Mode hôte · coffres : attente serveur, résultat, ack/erreurs (C3) ── */
  var ATTENTE_COFFRE_MS = 8000;
  var attenteCoffreMinuteur = 0;
  var cleAchatEnCours = false;
  var cleAchatMinuteur = 0;
  function annulerMinuteurCle() {
    if (cleAchatMinuteur) { try { W.clearTimeout(cleAchatMinuteur); } catch (eMC) { /* ignore */ } cleAchatMinuteur = 0; }
  }
  function armerAttenteCle() {
    annulerMinuteurCle();
    cleAchatMinuteur = W.setTimeout(function () {
      cleAchatMinuteur = 0;
      if (!cleAchatEnCours) return;
      cleAchatEnCours = false;
      if (popupCle.open) {
        popupCle.msg = { kind: 'erreur', text: 'Aucune réponse du serveur — achat de clé incertain.' };
        rafraichirPopupCle(null);
      }
      announce('Achat de clé — délai dépassé.');
    }, ATTENTE_COFFRE_MS);
  }
  function annulerAttenteCoffre() {
    if (attenteCoffreMinuteur) { try { W.clearTimeout(attenteCoffreMinuteur); } catch (eAC) { /* ignore */ } attenteCoffreMinuteur = 0; }
    if (S) S.attenteCoffre = null;
  }
  function armerAttenteCoffre(chestId) {
    if (attenteCoffreMinuteur) { try { W.clearTimeout(attenteCoffreMinuteur); } catch (eAC2) { /* ignore */ } }
    attenteCoffreMinuteur = W.setTimeout(function () {
      attenteCoffreMinuteur = 0;
      if (!S || S.attenteCoffre !== chestId) return;
      S.attenteCoffre = null;
      if (M && M.e8) {
        M.e8.fb = fbErr('Aucune réponse du serveur — le tirage a échoué. Réessayez.');
        M.e8.stamp = null;
      }
      if (S.menu === 'e8-coffres' && !S.bureau) refresh(true, 'e8-ouvrir');
      announce('Tirage en cours — délai dépassé.');
    }, ATTENTE_COFFRE_MS);
  }
  function demanderOuvertureCoffreHote(c0) {
    if (!c0) return;
    if (S.attenteCoffre) { announce('Tirage en cours…'); return; }
    if (!envoyer('chest.open', { chestId: c0.id })) {
      M.e8.fb = fbErr('Hôte indisponible — ouverture impossible.');
      M.e8.stamp = null;
      if (S.menu === 'e8-coffres' && !S.bureau) refresh(true, 'e8-ouvrir');
      announce(M.e8.fb.text);
      son(180);
      return;
    }
    S.attenteCoffre = c0.id;
    armerAttenteCoffre(c0.id);
    M.e8.fb = null;
    M.e8.stamp = null;
    if (S.menu === 'e8-coffres' && !S.bureau) refresh(true, 'e8-ouvrir');
    announce('Tirage en cours…');
    son(420);
  }
  /* Libellés de repli pour les clés serveur absentes de data.js (refus coffres / clés). */
  var ERREURS_HOTE_LIB = {
    'tideworn.lootbox.no_key': 'Aucune clé pour ce coffre.',
    'tideworn.lootbox.key': 'Clé requise pour ce coffre.',
    'tideworn.lootbox.insufficient': 'Wornium insuffisant.',
    'tideworn.error.insufficient_wornium': 'Wornium insuffisant.',
    'tideworn.error.insufficient_funds': 'Wornium insuffisant.',
    'tideworn.error.invalid': 'Demande invalide.',
    'tideworn.error.timeout': 'Le serveur n’a pas répondu à temps.',
    'tideworn.error.network': 'Connexion au serveur perdue.',
    'tideworn.error.rate_limited': 'Trop de demandes — patientez un instant.',
    'ui.erreur.hote_seulement': 'Action indisponible côté serveur.',
    'ui.etat.indisponible': 'Action indisponible pour l’instant.'
  };
  /* Libellés français courts des erreurs de forge connues (clés fr_fr existantes) ; une clé
     inconnue retombe sur elle-même, une clé vide sur tideworn.menu.unavailable. */
  var ERREURS_FORGE_LIB = {
    'tideworn.forge.error.slot': 'Emplacement invalide.',
    'tideworn.forge.error.item': 'Cet objet ne peut pas être forgé.',
    'tideworn.forge.error.level_max': 'Niveau de forge maximal atteint.',
    'tideworn.forge.error.stone': 'Pierre de forge invalide.',
    'tideworn.forge.error.coins': 'Pièces insuffisantes pour forger.',
    'tideworn.error.invalid': 'Demande invalide.',
    'tideworn.error.rate_limited': 'Trop de demandes — patientez un instant.',
    'tideworn.error.internal': 'Erreur interne du serveur.'
  };
  /* Libellés français courts des retours différés (compagnons, compétences) : clés fr_fr existantes. */
  var ERREURS_RETOURS_LIB = {
    'tideworn.pet.error.unknown': 'Compagnon inconnu.',
    'tideworn.pet.error.locked': 'Compagnon encore à découvrir.',
    'tideworn.pet.error.not_owned': 'Vous ne possédez pas ce compagnon.',
    'tideworn.pet.error.food': "Cet objet n'est pas un aliment pour ce compagnon.",
    'tideworn.pet.error.slot': 'Aucun aliment à cet emplacement.',
    'tideworn.skills.error.already_unlocked': 'Compétence déjà débloquée.',
    'tideworn.skills.error.has_children': "Retirez d'abord les compétences qui en dépendent.",
    'tideworn.skills.error.no_points': 'Points de compétence insuffisants.',
    'tideworn.skills.error.not_learned': 'Compétence non apprise.',
    'tideworn.skills.error.prerequisites': 'Prérequis manquants.',
    'tideworn.skills.error.unknown': 'Compétence inconnue.',
    'tideworn.skills.error.no_talent': 'Points de talent insuffisants.',
    'tideworn.error.invalid': 'Demande invalide.',
    'tideworn.error.rate_limited': 'Trop de demandes — patientez un instant.',
    'tideworn.error.timeout': "Le serveur n'a pas répondu à temps.",
    'tideworn.error.network': 'Connexion au serveur perdue.',
    'tideworn.error.internal': 'Erreur interne du serveur.'
  };
  function libelleErreurForge(cle) {
    var k = String(cle == null ? '' : cle);
    if (!k) return t('tideworn.menu.unavailable', 'Indisponible');
    if (ERREURS_FORGE_LIB[k]) return ERREURS_FORGE_LIB[k];
    if (ERREURS_HOTE_LIB[k]) return ERREURS_HOTE_LIB[k];
    return texteCleHote(k, '') || k;
  }
  function libelleErreurRetour(cle, defaut) {
    var k = String(cle == null ? '' : cle);
    if (!k) return defaut || 'Action refusée par le serveur.';
    if (ERREURS_RETOURS_LIB[k]) return ERREURS_RETOURS_LIB[k];
    if (ERREURS_HOTE_LIB[k]) return ERREURS_HOTE_LIB[k];
    return texteCleHote(k, '') || k;
  }
  function texteCleHote(cle, defaut) {
    if (cle == null || cle === '') return defaut || '';
    return t(String(cle), defaut || '');
  }
  function texteErreurHote(msg, defaut) {
    var m = msg || {};
    var cle = m.errorKey || m.messageKey
      || (m.error && (m.error.errorKey || m.error.messageKey || m.error.key))
      || (m.feedback && m.feedback.key) || '';
    var txt = texteCleHote(cle, '');
    if (!txt && cle && ERREURS_HOTE_LIB[String(cle)]) txt = ERREURS_HOTE_LIB[String(cle)];
    if (!txt && typeof m.message === 'string') txt = m.message;
    if (!txt && m.error && typeof m.error.message === 'string') txt = m.error.message;
    return txt || defaut || 'Action refusée par le serveur.';
  }
  /* Remappe `state.coffres.resultat` vers la structure de lot de la simulation. */
  function normaliserResultatCoffreHote(res) {
    if (!res || typeof res !== 'object') return null;
    if (res.id == null || String(res.id) === '') return null;
    var coffreId = res.coffreId != null ? String(res.coffreId) : (S.attenteCoffre || '');
    var c = coffreId ? coffreById(coffreId) : null;
    var lotSrc = (res.lot && typeof res.lot === 'object') ? res.lot : null;
    var lotId = '';
    if (lotSrc) {
      if (lotSrc.id != null && String(lotSrc.id) !== '') lotId = String(lotSrc.id);
      else if (lotSrc.lootKey != null && String(lotSrc.lootKey) !== '') lotId = String(lotSrc.lootKey);
    }
    var cat = null;
    if (c && lotId && Array.isArray(c.lots)) {
      for (var li = 0; li < c.lots.length; li++) {
        var lc = c.lots[li];
        if (lc && (lc.id === lotId || lc.lootKey === lotId)) { cat = lc; break; }
      }
    }
    var gain = Math.max(0, nombreFini(res.gain, 0));
    var lot = null;
    if (lotSrc) {
      var qte = Math.max(1, Math.floor(nombreFini(lotSrc.quantite, cat ? (cat.quantite || 1) : 1)));
      var wGain = Math.max(0, nombreFini(lotSrc.worniumGain, cat ? (cat.worniumGain || 0) : 0));
      if (!wGain && gain > 0 && lotId === 'wornium_bonus') wGain = gain;
      lot = {
        id: lotId || 'lot',
        nom: (lotSrc.nom != null && lotSrc.nom !== '') ? String(lotSrc.nom) : (cat ? cat.nom : (lotId || 'Lot')),
        description: (lotSrc.description != null && lotSrc.description !== '') ? String(lotSrc.description) : (cat ? (cat.description || '') : ''),
        rarete: (lotSrc.rarete != null && lotSrc.rarete !== '') ? String(lotSrc.rarete) : (cat ? cat.rarete : (res.rarete || (c ? c.rarete : 'common'))),
        poids: cat ? Math.max(0, nombreFini(cat.poids, 0)) : 0,
        quantite: qte,
        worniumGain: wGain
      };
    }
    return {
      id: String(res.id),
      heure: (res.heure != null && res.heure !== '') ? String(res.heure) : heureDe(res.at),
      at: nombreFini(res.at, NaN),
      coffreId: coffreId,
      coffreNom: (res.coffreNom != null && res.coffreNom !== '') ? String(res.coffreNom) : (c ? c.nom : coffreId),
      rarete: (res.rarete != null && res.rarete !== '') ? String(res.rarete) : (lot ? lot.rarete : (c ? c.rarete : 'common')),
      gain: gain,
      lot: lot
    };
  }
  function lancerSequenceResultatCoffreHote(res) {
    var coffreId = res.coffreId || (S.attenteCoffre || '');
    var c = coffreId ? coffreById(coffreId) : null;
    annulerAttenteCoffre();
    if (!c) {
      M.e8.fb = fbErr('Coffre du résultat serveur introuvable.');
      M.e8.stamp = null;
      if (S.menu === 'e8-coffres' && !S.bureau) refresh(true, 'e8-ouvrir');
      return false;
    }
    S.tirage = {
      cisteId: c.id,
      nom: res.coffreNom || c.nom,
      rarete: res.rarete || c.rarete,
      seed: 'hote#' + res.id,
      lots: res.lot ? [res.lot] : [],
      revele: false,
      saut: false,
      gain: 0,
      hote: true,
      resultat: res,
      histIdServeur: res.id
    };
    var surE8 = !S.bureau && S.menu === 'e8-coffres';
    var direct = mouvementReduit() || S.capture || !res.lot;
    if (direct) {
      revelerTirage();
      var lotNom = res.lot ? res.lot.nom : 'lot';
      M.e8.fb = fbOk('Coffre ouvert — ' + S.tirage.nom + ' : ' + lotNom + ' révélé et livré dans l’Inventaire.', 'OUVERT');
      M.e8.stamp = 'OUVERT';
      announce('Lot révélé : ' + lotNom + '. Coffre ouvert — butin livré dans l’Inventaire.');
      if (surE8) refresh(true, ['e8-ouvrir']);
      if (surE8 && S.tirage.histId) ouvrirPopupRecompense(S.tirage.histId);
      return true;
    }
    M.e8.sel = c.id;
    if (surE8) renderCurrent({ keepScroll: true, fkeys: [] });
    ouvrirOverlayRoulette(c, S.tirage, { etape: 'capot' });
    return true;
  }
  /* Consomme `state.coffres.resultat` : un nouvel id (non null) déclenche la séquence sur le lot serveur.
     Le tout premier résultat reçu sans attente en cours (session précédente) est mémorisé sans rejouer. */
  function traiterResultatCoffreHote(res) {
    if (!res || typeof res !== 'object') return false;
    if (res.id == null || String(res.id) === '') return false;
    var rid = String(res.id);
    if (S.dernierResultatId === rid) return false;
    if (S.dernierResultatId == null && !S.attenteCoffre) {
      S.dernierResultatId = rid;
      return false;
    }
    S.dernierResultatId = rid;
    var norm = normaliserResultatCoffreHote(res);
    if (!norm) return false;
    return lancerSequenceResultatCoffreHote(norm);
  }
  function traiterAckHote(ack) {
    if (!ack || typeof ack !== 'object') return;
    var action = ack.action != null ? String(ack.action) : '';
    var echec = ack.ok === false || ack.ok === 'false' || !!ack.error;
    if (!echec) {
      if (action === 'key.buy') {
        cleAchatEnCours = false;
        annulerMinuteurCle();
        if (popupCle.open) {
          popupCle.qte = 1;
          popupCle.msg = { kind: 'ok', text: texteCleHote(ack.feedback && ack.feedback.key, 'Clé achetée.') };
          rafraichirPopupCle(null);
        }
      }
      /* chest.open ok:true : on attend l'état portant coffres.resultat (aucun affichage de faux résultat). */
      return;
    }
    var txt = texteErreurHote(ack, 'Action refusée par le serveur.');
    if (action === 'key.buy' || (!action && cleAchatEnCours)) {
      cleAchatEnCours = false;
      annulerMinuteurCle();
      popupCle.msg = { kind: 'erreur', text: txt };
      M.e8.fb = fbErr(txt);
      M.e8.stamp = null;
      if (S.menu === 'e8-coffres' && !S.bureau) refresh(true, 'e8-acheter-cle');
      if (popupCle.open) rafraichirPopupCle(null);
      announce(txt);
      son(180);
      return;
    }
    if (action === 'chest.open' || (!action && S.attenteCoffre)) {
      annulerAttenteCoffre();
      M.e8.fb = fbErr(txt);
      M.e8.stamp = null;
      if (S.menu === 'e8-coffres' && !S.bureau) refresh(true, 'e8-ouvrir');
      announce(txt);
      son(180);
      return;
    }
    afficherRefusHote(txt, action);
  }
  function traiterErreurHote(err) {
    var txt = texteErreurHote({ error: err, errorKey: err && (err.errorKey || err.key) }, 'Erreur du serveur.');
    if (cleAchatEnCours) {
      cleAchatEnCours = false;
      annulerMinuteurCle();
      popupCle.msg = { kind: 'erreur', text: txt };
      if (popupCle.open) rafraichirPopupCle(null);
      M.e8.fb = fbErr(txt);
      M.e8.stamp = null;
      if (S.menu === 'e8-coffres' && !S.bureau) refresh(true, 'e8-acheter-cle');
      announce(txt);
      son(180);
      return;
    }
    if (S.attenteCoffre) {
      annulerAttenteCoffre();
      M.e8.fb = fbErr(txt);
      M.e8.stamp = null;
      if (S.menu === 'e8-coffres' && !S.bureau) refresh(true, 'e8-ouvrir');
      announce(txt);
      son(180);
      return;
    }
    /* Erreur seule pour une action serveur (skill.*, companion.*, quest.*, forge.*) : message, aucun changement. */
    afficherRefusHote(txt, '');
  }
  /* Projection des quêtes réelles (JournalHandler.quetes : { suiviesMax, items[], demo }). */
  function projeterQuetesHote(sec) {
    if (!sectionReelle(sec) || !Array.isArray(sec.items)) return false;
    if (!sec.items.length && sec.demo !== false) return false;
    var out = [];
    for (var i = 0; i < sec.items.length; i++) {
      var it = sec.items[i];
      if (!it || typeof it !== 'object' || it.id == null || String(it.id) === '') continue;
      var type = String(it.type == null ? 'SECONDAIRE' : it.type).toUpperCase();
      if (QTYPES[type] == null) type = 'SECONDAIRE';
      if (it.masquee === true && type !== 'SECRETE') type = 'SECRETE';
      var etat = String(it.etat == null ? '' : it.etat);
      if (['disponible', 'en-cours', 'a-reclamer', 'verrouillee', 'terminee'].indexOf(etat) === -1) etat = 'disponible';
      var objs = [];
      var rawObjs = Array.isArray(it.objectifs) ? it.objectifs : [];
      for (var j = 0; j < rawObjs.length; j++) {
        var o = rawObjs[j];
        if (!o || typeof o !== 'object') continue;
        var obj = {
          type: o.type == null ? 'OBJECTIF' : String(o.type),
          libelle: o.libelle == null ? '' : String(o.libelle),
          x: Math.max(0, nombreFini(o.x, 0)),
          y: Math.max(0, nombreFini(o.y, 0))
        };
        if (o.cible != null) obj.cible = String(o.cible);
        objs.push(obj);
      }
      var rec = (it.recompenses && typeof it.recompenses === 'object') ? it.recompenses : {};
      var quest = {
        id: String(it.id),
        nom: it.nom == null ? String(it.id) : String(it.nom),
        type: type,
        etat: etat,
        suivi: !!it.suivi,
        objectifs: objs,
        recompenses: { xp: Math.max(0, nombreFini(rec.xp, 0)), pieces: Math.max(0, nombreFini(rec.pieces, 0)) },
        description: it.description == null ? '' : String(it.description),
        zone: it.zone == null ? '' : String(it.zone),
        prerequis: Array.isArray(it.prerequis) ? it.prerequis.map(String) : [],
        source: it.source == null ? 'reel' : String(it.source)
      };
      if (it.position && typeof it.position === 'object') {
        quest.position = { x: nombreFini(it.position.x, 0), z: nombreFini(it.position.z, 0) };
      }
      if (it.masquee === true) quest.masquee = true;
      out.push(quest);
    }
    if (!out.length && sec.demo !== false) return false;
    S.quests = out;
    S.p.suivi = [];
    out.forEach(function (q) { if (q.suivi) S.p.suivi.push(q.id); });
    return true;
  }
  /* Nom lisible d'un nœud : le libellé de l'état s'il est exploitable, sinon l'id humanisé. */
  function humaniserIdNoeud(id) {
    var s = String(id == null ? '' : id).replace(/[_\-]+/g, ' ').replace(/\s+/g, ' ').trim();
    if (!s) return '';
    return s.charAt(0).toUpperCase() + s.slice(1);
  }
  function nomLisibleNoeud(nom, id, repli) {
    var idS = String(id == null ? '' : id);
    var s = (typeof nom === 'string') ? nom.trim() : '';
    var technique = !s || s === idS || s.indexOf('_') !== -1;
    if (!technique) return s;
    var r = (typeof repli === 'string') ? repli.trim() : '';
    if (r && r !== idS && r.indexOf('_') === -1) return r;
    return humaniserIdNoeud(idS) || s || r || '—';
  }
  /* Projection des compétences réelles (JournalHandler.competences : noeudsState / talentsState). */
  function projeterCompetencesHote(sec) {
    if (!sectionReelle(sec)) return false;
    var modifie = false;
    if (Array.isArray(sec.noeudsState)) {
      if (!sec.noeudsState.length && sec.demo !== false) {
        /* vide : repli démo */
      } else {
        var appris = {};
        for (var i = 0; i < sec.noeudsState.length; i++) {
          var n = sec.noeudsState[i];
          if (!n || typeof n !== 'object' || n.id == null) continue;
          var id = String(n.id);
          if (n.appris === true) appris[id] = true;
          var def = savoirPortById(id);
          if (!def) continue;
          if (typeof n.nom === 'string' && n.nom !== '') def.nom = nomLisibleNoeud(n.nom, id, def.nom);
          else def.nom = nomLisibleNoeud('', id, def.nom);
          if (typeof n.desc === 'string' && n.desc !== '') def.desc = n.desc;
          if (typeof n.eff === 'string' && n.eff !== '') def.eff = n.eff;
          var row = nombreFini(n.row, NaN);
          if (isFinite(row) && row >= 1) def.row = Math.floor(row);
          var cost = nombreFini(n.cost, NaN);
          if (isFinite(cost) && cost >= 0) def.cost = Math.floor(cost);
          if (Array.isArray(n.prerequis)) def.prereq = n.prerequis.map(String);
        }
        M.e3.portAppris = appris;
        modifie = true;
      }
    }
    if (Array.isArray(sec.talentsState)) {
      if (!sec.talentsState.length && sec.demo !== false) {
        /* vide : repli démo */
      } else {
        var classId = (hote.hud && hote.hud.classeId) ? hote.hud.classeId : (S.p ? S.p.classe : '');
        var cl = null;
        for (var ci = 0; ci < (S.classes || []).length; ci++) {
          if (S.classes[ci].id === classId) { cl = S.classes[ci]; break; }
        }
        if (cl && cl.noeuds && cl.noeuds.length) {
          var changed = false;
          for (var ti = 0; ti < sec.talentsState.length; ti++) {
            var tn = sec.talentsState[ti];
            if (!tn || typeof tn !== 'object' || tn.id == null) continue;
            var tid = String(tn.id);
            var node = null;
            for (var ni = 0; ni < cl.noeuds.length; ni++) if (cl.noeuds[ni].id === tid) { node = cl.noeuds[ni]; break; }
            if (!node) continue;
            if (typeof tn.appris === 'boolean') node.appris = tn.appris;
            if (typeof tn.nom === 'string' && tn.nom !== '') node.nom = nomLisibleNoeud(tn.nom, tid, node.nom);
            else node.nom = nomLisibleNoeud('', tid, node.nom);
            if (typeof tn.description === 'string' && tn.description !== '') node.description = tn.description;
            if (typeof tn.effet === 'string' && tn.effet !== '') node.effet = tn.effet;
            if (tn.kind === 'passive' || tn.kind === 'power') node.kind = tn.kind;
            if (tn.powerId === null || typeof tn.powerId === 'string') node.powerId = tn.powerId;
            var trow = nombreFini(tn.row, NaN);
            if (isFinite(trow) && trow >= 1) node.row = Math.floor(trow);
            var tcost = nombreFini(tn.cost, NaN);
            if (isFinite(tcost) && tcost >= 0) node.cost = Math.floor(tcost);
            if (Array.isArray(tn.prerequis)) node.prerequis = tn.prerequis.map(String);
            changed = true;
          }
          if (changed) modifie = true;
        }
      }
    }
    return modifie;
  }
  /* Projection du personnage réel (JournalHandler.personnage + attributs éventuels). */
  function projeterPersonnageHote(sec) {
    if (!sectionReelle(sec)) return false;
    var modifie = false;
    var p = S.p;
    if (typeof sec.titre === 'string' && sec.titre !== '') { p.titre = sec.titre; modifie = true; }
    ['vie', 'vieMax', 'endurance', 'enduranceMax'].forEach(function (k) {
      var v = nombreFini(sec[k], NaN);
      if (isFinite(v)) { p[k] = v; modifie = true; }
    });
    if (Array.isArray(sec.equipement) && sec.equipement.length) {
      var aItem = sec.equipement.some(function (e) { return e && e.itemId != null && String(e.itemId) !== ''; });
      var profilReel = (typeof sec.titre === 'string' && sec.titre !== '')
        || sec.vie != null || sec.vieMax != null || sec.endurance != null || sec.enduranceMax != null;
      if (aItem || profilReel) {
        var eqs = [];
        for (var i = 0; i < sec.equipement.length; i++) {
          var e = sec.equipement[i];
          if (!e || typeof e !== 'object' || e.slot == null) continue;
          var slot = String(e.slot);
          if (!slot) continue;
          var defSlot = slotDef(slot);
          var itemId = (e.itemId == null || e.itemId === '') ? null : String(e.itemId);
          var entry = {
            slot: slot,
            libelle: (e.libelle != null && e.libelle !== '') ? String(e.libelle) : (defSlot ? defSlot.libelle : slot),
            itemId: itemId,
            nom: itemId ? (e.nom != null ? String(e.nom) : itemId) : null,
            rarete: itemId ? (e.rarete != null && e.rarete !== '' ? String(e.rarete) : 'common') : null
          };
          var niveau = nombreFini(e.niveau, NaN);
          if (isFinite(niveau)) entry.niveau = niveau;
          eqs.push(entry);
        }
        if (eqs.length) { p.equipementResume = eqs; modifie = true; }
      }
    }
    if (sec.attributs && typeof sec.attributs === 'object') {
      var attrs = {};
      var anyA = false;
      ATTRS.forEach(function (a) {
        var v = nombreFini(sec.attributs[a.key], NaN);
        if (isFinite(v)) { attrs[a.key] = v; anyA = true; }
      });
      if (anyA) {
        p.attributs = attrs;
        S.attributsInit = {};
        Object.keys(attrs).forEach(function (k) { S.attributsInit[k] = attrs[k]; });
        S.spent = {};
        modifie = true;
      }
    }
    if (sec.attributsBonus && typeof sec.attributsBonus === 'object') {
      var bonus = {};
      Object.keys(sec.attributsBonus).forEach(function (k) { bonus[k] = String(sec.attributsBonus[k]); });
      p.attributsBonus = bonus;
      S.bonusInit = {};
      Object.keys(bonus).forEach(function (k) {
        var n = parseFloat(String(bonus[k]).replace(',', '.'));
        S.bonusInit[k] = isNaN(n) ? 0 : n;
      });
      modifie = true;
    }
    return modifie;
  }
  /* Projection de l'historique d'opérations réel (JournalHandler.argent). */
  function projeterArgentHote(sec) {
    if (!sectionReelle(sec) || !Array.isArray(sec.historique)) return false;
    if (!sec.historique.length && sec.demo !== false) return false;
    var out = [];
    for (var i = 0; i < sec.historique.length; i++) {
      var row = sec.historique[i];
      if (!row || typeof row !== 'object') continue;
      out.push({
        date: row.date == null ? '' : String(row.date),
        libelle: row.libelle == null ? '' : String(row.libelle),
        montant: nombreFini(row.montant, 0),
        devise: row.devise == null ? 'coins' : String(row.devise)
      });
    }
    S.historique = out;
    if (S.economie) S.economie.historique = out;
    return true;
  }
  function rareteSure(v, defaut) {
    var r = v == null ? '' : String(v);
    return RAR_RANG[r] != null ? r : (defaut || 'common');
  }
  function imageCompagnonDefaut(id) {
    for (var i = 0; i < COMPAGNONS_DEMO.length; i++) if (COMPAGNONS_DEMO[i].id === id) return COMPAGNONS_DEMO[i].image;
    return '';
  }
  /* Projection des compagnons réels (JournalHandler.compagnons : actif, collection, aliments).
     collection vide + demo:false explicite = collection réelle vide ; demo:true ou vide sans demo:false → démo. */
  function projeterCompagnonsHote(sec) {
    if (!sec || typeof sec !== 'object' || sec.demo === true) return false;
    if (!S || !S.pets) return false;
    var modifie = false;
    var coll = Array.isArray(sec.collection) ? sec.collection : null;
    if (coll) {
      if (!coll.length && sec.demo !== false) {
        /* vide sans demo:false : repli démo conservé */
      } else {
        var liste = [];
        var inconnus = [];
        for (var i = 0; i < coll.length; i++) {
          var c = coll[i];
          if (!c || typeof c !== 'object' || c.id == null || String(c.id) === '') continue;
          var id = String(c.id);
          var base = null;
          for (var b = 0; b < COMPAGNONS_DEMO.length; b++) if (COMPAGNONS_DEMO[b].id === id) { base = COMPAGNONS_DEMO[b]; break; }
          if (c.decouvert === false) {
            inconnus.push({
              id: id,
              nom: (c.nom != null && c.nom !== '') ? String(c.nom) : '???',
              espece: c.espece != null ? String(c.espece) : (base ? base.espece : ''),
              rarete: rareteSure(c.rarete, base ? base.rarete : 'common'),
              indice: c.indice != null ? String(c.indice) : ''
            });
            continue;
          }
          var loy = nombreFini(c.loyaute, base ? base.loyaute : 0);
          liste.push({
            id: id,
            decouvert: true,
            nom: (c.nom != null && c.nom !== '') ? String(c.nom) : (base ? base.nom : id),
            espece: (c.espece != null && c.espece !== '') ? String(c.espece) : (base ? base.espece : ''),
            rarete: rareteSure(c.rarete, base ? base.rarete : 'common'),
            niveau: Math.max(1, Math.floor(nombreFini(c.niveau, base ? base.niveau : 1))),
            xp: Math.max(0, nombreFini(c.xp, base ? base.xp : 0)),
            xpMax: Math.max(1, nombreFini(c.xpMax, base ? base.xpMax : 100)),
            bonus: c.bonus != null ? String(c.bonus) : (base ? base.bonus : ''),
            talent: c.talent != null ? String(c.talent) : (base ? base.talent : ''),
            talentDesc: c.talentDesc != null ? String(c.talentDesc) : (base ? base.talentDesc : ''),
            loyaute: Math.max(0, Math.min(100, loy)),
            image: (c.image != null && c.image !== '') ? String(c.image) : imageCompagnonDefaut(id)
          });
        }
        S.pets.liste = liste;
        S.pets.inconnus = inconnus;
        S.pets.reel = true;
        modifie = true;
      }
    }
    if (Object.prototype.hasOwnProperty.call(sec, 'actif')) {
      var actif = sec.actif == null ? null : String(sec.actif);
      if (actif === '') actif = null;
      if (S.pets.actif !== actif) { S.pets.actif = actif; modifie = true; }
    }
    if (Array.isArray(sec.aliments)) {
      if (!sec.aliments.length && sec.demo !== false) {
        /* vide sans demo:false : aliments démo conservés */
      } else {
        var aliments = [];
        for (var a = 0; a < sec.aliments.length; a++) {
          var al = sec.aliments[a];
          if (!al || typeof al !== 'object' || al.id == null || String(al.id) === '') continue;
          var aid = String(al.id);
          var it = itemById(aid);
          var defAl = ALIMENTS_DEMO[aid];
          var entreeAl = {
            id: aid,
            nom: (al.nom != null && al.nom !== '') ? String(al.nom) : (it ? it.nom : (defAl ? defAl.nom : aid)),
            q: Math.max(0, Math.floor(nombreFini(al.quantite, nombreFini(al.count, 0)))),
            loyaute: Math.max(0, nombreFini(al.loyaute, defAl ? defAl.loyaute : 0)),
            xp: Math.max(0, nombreFini(al.xp, defAl ? defAl.xp : 0))
          };
          var slotAl = nombreFini(al.slot, NaN);
          if (isFinite(slotAl) && slotAl >= 0 && slotAl <= 44) entreeAl.slot = Math.floor(slotAl);
          aliments.push(entreeAl);
        }
        S.pets.aliments = aliments;
        S.pets.alimentsReels = true;
        modifie = true;
      }
    }
    return modifie;
  }
  /* Normalise une entrée d'historique / résultat de forge (état serveur) vers la forme du rendu.
     Accepte la forme CONTRAT §10 (avant/apres/reussi/chance/cout/palier) et la forme émise par
     JournalHandler forge_result (ok/success/fromLevel/toLevel/cost/protege/at, sans itemId). */
  function normaliserEntreeForgeHote(row, rang, itemIdSecours) {
    if (!row || typeof row !== 'object') return null;
    var itemId = (row.itemId != null && String(row.itemId) !== '') ? String(row.itemId) : (itemIdSecours ? String(itemIdSecours) : '');
    var it = itemId ? itemById(itemId) : null;
    var palier = row.palier != null ? String(row.palier) : '';
    var pDef = palierForge(palier);
    var avant = nombreFini(row.avant, nombreFini(row.fromLevel, NaN));
    var apres = nombreFini(row.apres, nombreFini(row.toLevel, NaN));
    if (!isFinite(avant)) avant = 0;
    if (!isFinite(apres)) apres = avant;
    avant = Math.max(0, Math.floor(avant));
    apres = Math.max(0, Math.floor(apres));
    var reussi;
    if (typeof row.reussi === 'boolean') reussi = row.reussi;
    else if (row.reussi === 'true') reussi = true;
    else if (row.reussi === 'false') reussi = false;
    else if (typeof row.success === 'boolean') reussi = row.success;
    else reussi = apres > avant;
    var delta = nombreFini(row.delta, apres - avant);
    var chanceRaw = nombreFini(row.chance, nombreFini(row.taux, NaN));
    var chance = isFinite(chanceRaw) ? chanceRaw : null;
    var coutRaw = nombreFini(row.cout, nombreFini(row.cost, NaN));
    var cout = isFinite(coutRaw) ? coutRaw : null;
    var pierreRaw = (row.pierre != null && row.pierre !== '') ? String(row.pierre) : '';
    if (!pierreRaw && pDef) pierreRaw = pDef.nom;
    var protection = row.protection === true || row.protection === 'true'
      || row.protege === true || row.protege === 'true'
      || (row.protection == null && row.protege == null && pDef ? !!pDef.protection : false);
    var nomRow = (row.nom != null && row.nom !== '') ? String(row.nom) : '';
    var nom = (nomRow && nomRow !== itemId) ? nomRow : (it ? it.nom : (itemId || 'Objet'));
    var errorKey = row.errorKey != null ? String(row.errorKey) : (row.erreur != null ? String(row.erreur) : '');
    return {
      rang: rang != null ? rang : Math.floor(nombreFini(row.rang, 0)),
      itemId: itemId,
      nom: nom,
      palier: palier,
      pierre: pierreRaw,
      reussi: !!reussi,
      refuse: row.ok === false || row.ok === 'false',
      errorKey: errorKey,
      motif: errorKey ? libelleErreurForge(errorKey) : '',
      delta: delta,
      avant: avant,
      apres: apres,
      chance: chance,
      base: nombreFini(row.base, NaN),
      cout: cout,
      protection: !!protection,
      at: nombreFini(row.at, null)
    };
  }
  function signatureEntreeForge(e) {
    if (!e) return '';
    return [e.itemId, e.palier, e.reussi ? '1' : '0', e.refuse ? '1' : '0', e.errorKey || '', e.avant, e.apres, e.cout, e.chance, e.at == null ? '' : e.at].join('|');
  }
  /* Projection de la forge réelle (JournalHandler.forge : niveau, max, taux, cout, pierres, niveaux, historique, resultat). */
  function projeterForgeHote(sec) {
    if (!sectionReelle(sec)) return false;
    if (!S || !S.forge) return false;
    var out = S.forge;
    var modifie = false;
    var resultatChange = false;
    if (!out.reel) { out.reel = true; modifie = true; }
    if (sec.niveaux && typeof sec.niveaux === 'object' && !Array.isArray(sec.niveaux)) {
      var niv = {};
      Object.keys(sec.niveaux).forEach(function (id) {
        var n = nombreFini(sec.niveaux[id], NaN);
        if (isFinite(n)) niv[String(id)] = Math.max(0, Math.floor(n));
      });
      out.niveaux = niv;
      modifie = true;
    }
    if (Array.isArray(sec.objets)) {
      var nouveaux = [];
      var slotsObj = {};
      if (!out.niveaux) out.niveaux = {};
      for (var oi = 0; oi < sec.objets.length; oi++) {
        var o = sec.objets[oi];
        if (!o || typeof o !== 'object') continue;
        var oid = o.itemId != null ? String(o.itemId) : '';
        if (!oid) continue;
        var oslot = nombreFini(o.slot, -1);
        oslot = (isFinite(oslot) && oslot >= 0 && oslot <= 44) ? Math.floor(oslot) : -1;
        var base = baseItemSansNamespace(oid);
        var otype = (o.type === 'arme' || o.type === 'armure') ? o.type : (base && forgeable(base) ? base.type : '');
        if (!otype) continue;
        var oniveau = Math.max(0, Math.floor(nombreFini(o.niveau, nombreFini(out.niveaux[oid], 0))));
        var oitem = {
          id: oid,
          nom: (o.nom != null && String(o.nom) !== '') ? String(o.nom) : (base ? base.nom : oid),
          source: 'reel',
          rarete: rareteSure(o.rarete, base ? base.rarete : 'common'),
          type: otype,
          stats: (base && base.stats) ? base.stats : {},
          niveau: oniveau
        };
        if (base && base.lore) oitem.lore = base.lore;
        nouveaux.push(oitem);
        if (oslot >= 0) slotsObj[oid] = oslot;
        out.niveaux[oid] = oniveau;
      }
      out.objets = nouveaux;
      out.objetSlots = slotsObj;
      modifie = true;
    }
    var mx = nombreFini(sec.max, NaN);
    if (isFinite(mx) && mx > 0) { out.max = Math.floor(mx); modifie = true; }
    var etat = out.etatReel || {};
    var etatChange = false;
    if (sec.itemId != null && String(sec.itemId) !== '') {
      if (etat.itemId !== String(sec.itemId)) { etat.itemId = String(sec.itemId); etatChange = true; }
    }
    if (sec.slot != null) {
      var sl = nombreFini(sec.slot, NaN);
      if (isFinite(sl)) { sl = Math.floor(sl); if (etat.slot !== sl) { etat.slot = sl; etatChange = true; } }
    }
    var nivCur = nombreFini(sec.niveau, NaN);
    if (isFinite(nivCur)) {
      nivCur = Math.max(0, Math.floor(nivCur));
      if (etat.niveau !== nivCur) { etat.niveau = nivCur; etatChange = true; }
      if (etat.itemId) out.niveaux[etat.itemId] = nivCur;
    }
    var taux = nombreFini(sec.taux, NaN);
    if (isFinite(taux)) {
      taux = Math.max(0, Math.min(100, taux));
      if (etat.taux !== taux) { etat.taux = taux; etatChange = true; }
    }
    var cout = nombreFini(sec.cout, NaN);
    if (isFinite(cout)) {
      cout = Math.max(0, cout);
      if (etat.cout !== cout) { etat.cout = cout; etatChange = true; }
    }
    if (typeof sec.ouvert === 'boolean' && etat.ouvert !== sec.ouvert) { etat.ouvert = sec.ouvert; etatChange = true; }
    if (etatChange) { out.etatReel = etat; modifie = true; }
    if (Array.isArray(sec.pierres)) {
      var pm = {};
      var bonusMap = {};
      var protMap = {};
      var slotMap = {};
      for (var i = 0; i < sec.pierres.length; i++) {
        var pr = sec.pierres[i];
        if (!pr || typeof pr !== 'object') continue;
        var pid = pr.palier != null ? String(pr.palier) : '';
        if (!palierForge(pid)) continue;
        pm[pid] = Math.max(0, Math.floor(nombreFini(pr.count, nombreFini(pr.quantite, 0))));
        var bns = nombreFini(pr.taux, NaN);
        if (isFinite(bns)) bonusMap[pid] = Math.max(0, Math.min(100, bns));
        if (typeof pr.protection === 'boolean') protMap[pid] = pr.protection;
        var slPr = nombreFini(pr.slot, NaN);
        if (isFinite(slPr) && slPr >= 0 && slPr <= 44) slotMap[pid] = Math.floor(slPr);
      }
      out.pierres = pm;
      out.pierresReelles = true;
      out.stoneBonus = bonusMap;
      out.stoneProtection = protMap;
      out.stoneSlots = slotMap;
      modifie = true;
    }
    if (Array.isArray(sec.historique)) {
      if (!sec.historique.length && sec.demo !== false) {
        /* vide sans demo:false : repli démo conservé */
      } else {
        var hist = [];
        for (var h = 0; h < sec.historique.length; h++) {
          var entry = normaliserEntreeForgeHote(sec.historique[h], Math.max(1, sec.historique.length - h), null);
          if (entry) hist.push(entry);
        }
        if (!out.historique || signatureEntreeForge(hist[0]) !== signatureEntreeForge(out.historique[0]) || hist.length !== out.historique.length) {
          out.historique = hist;
          out.essais = hist.length;
          modifie = true;
          resultatChange = true;
        }
      }
    }
    var sourceRes = (sec.resultat && typeof sec.resultat === 'object') ? sec.resultat : null;
    if (!sourceRes && Array.isArray(sec.historique) && sec.historique.length && sec.demo !== true) sourceRes = sec.historique[0];
    if (sourceRes) {
      var res = normaliserEntreeForgeHote(sourceRes, 1, etat.itemId || '');
      var sig = signatureEntreeForge(res);
      if (res && sig !== out.dernierSig) {
        out.dernierSig = sig;
        out.dernier = res;
        if (M && M.forge) {
          if (res.refuse) {
            M.forge.fb = fbErr(res.motif || libelleErreurForge(res.errorKey));
            M.forge.stamp = null;
          } else if (M.forge.fb && M.forge.fb.kind === 'erreur') {
            M.forge.fb = null;
          }
        }
        modifie = true;
        resultatChange = true;
      }
    }
    if (etatChange || resultatChange) forgeOverlay.enCours = false;
    return modifie;
  }
  /* Historique racine optionnel (JournalHandler.historique) :
     - tableau → repli de l'historique d'opérations (Argent) ;
     - objet { lootbox[], forge[] } → mémorisé dans hote.historique ; `forge[]` sert de repli à
       l'historique de forge réel s'il est vide (itemId/fromLevel/toLevel/success/at). */
  function projeterHistoriqueRacine(sec) {
    if (!sec || typeof sec !== 'object' || sec.demo === true) return false;
    if (Array.isArray(sec)) {
      return projeterArgentHote({ historique: sec, demo: false });
    }
    hote.historique = sec;
    var modifie = false;
    if (Array.isArray(sec.forge) && sec.forge.length && S.forge && S.forge.reel
      && (!S.forge.historique || !S.forge.historique.length)) {
      var hist = [];
      for (var i = 0; i < sec.forge.length; i++) {
        var row = sec.forge[i];
        if (!row || typeof row !== 'object') continue;
        var mapped = {
          itemId: row.itemId != null ? String(row.itemId) : '',
          reussi: row.success === true || row.success === 'true',
          avant: row.fromLevel,
          apres: row.toLevel,
          at: row.at
        };
        var e = normaliserEntreeForgeHote(mapped, Math.max(1, sec.forge.length - i), null);
        if (e) hist.push(e);
      }
      if (hist.length) {
        S.forge.historique = hist;
        S.forge.essais = hist.length;
        modifie = true;
      }
    }
    return modifie;
  }
  /* Efface les messages « en attente du serveur » quand la section concernée est réalignée par l'état. */
  function nettoyerAttentesApresEtat(state) {
    var liens = {
      e2: ['personnage'], e3: ['competences'], e4: ['argent'], e5: ['quetes'], e7: ['reglages'],
      e8: ['coffres', 'hud'], inv: ['personnage'], forge: ['forge'], comp: ['compagnons']
    };
    Object.keys(liens).forEach(function (k) {
      if (!M[k]) return;
      var section = liens[k];
      var present = false;
      for (var i = 0; i < section.length; i++) if (state[section[i]] != null) { present = true; break; }
      if (!present) return;
      if (M[k].fb && M[k].fb.attente) M[k].fb = null;
      if (M[k].stamp === 'EN COURS') M[k].stamp = null;
    });
  }
  /* Affiche un échec serveur différé (state.retours : compagnons, compétences) dans la zone de
     retour de la vue concernée et ses popups ouvertes, sans mutation. */
  function afficherRetourDiffereHote(txt, action) {
    if (!txt) return;
    if (action === 'companion.activate' || action === 'companion.dismiss' || action === 'companion.feed') {
      M.comp.fb = fbErr(txt); M.comp.stamp = null;
    } else if (action === 'skill.reset' || action === 'skill.unlock') {
      M.e3.fb = fbErr(txt); M.e3.stamp = null;
    } else if (action === 'forge.upgrade' || action === 'forge.open') {
      forgeOverlay.enCours = false;
      M.forge.fb = fbErr(txt); M.forge.stamp = null;
    } else {
      var mk = MKEY[S.menu];
      if (mk && M[mk]) { M[mk].fb = fbErr(txt); if ('stamp' in M[mk]) M[mk].stamp = null; }
    }
    if (!S.bureau && S.menu !== 'inventaire') refresh(true, []);
    if (forgeOverlay.open) { try { rafraichirForgeOverlay(null); } catch (eF) { /* tolérant */ } }
    try { if (popupCompetence.open) rafraichirPopupCompetence(null); } catch (e2) { /* tolérant */ }
    try { if (popupComp.open) rafraichirPopupCompagnon(null); } catch (e3) { /* tolérant */ }
    announce(txt);
    son(180);
  }
  /* Retours serveur différés (state.retours : pet, skillReset, history) : un id nouveau est traité
     une seule fois ; un échec (ok:false + errorKey) affiche le message dans la vue concernée.
     Le résultat de forge passe par forge.resultat (projeterForgeHote/contenuForge). */
  function projeterRetoursHote(sec) {
    if (!sec || typeof sec !== 'object') return false;
    if (!hote.retours) hote.retours = { pet: null, skillReset: null, history: null };
    var modifie = false;
    function traiter(cle, entree, actionDefaut, defautMsg) {
      if (!entree || typeof entree !== 'object') return;
      var id = entree.id != null ? String(entree.id) : '';
      if (!id || hote.retours[cle] === id) return;
      hote.retours[cle] = id;
      modifie = true;
      if (entree.ok === false) {
        var action = actionDefaut;
        if (cle === 'pet' && entree.action) action = 'companion.' + String(entree.action);
        var txt = libelleErreurRetour(entree.errorKey, defautMsg);
        afficherRetourDiffereHote(txt, action);
      }
    }
    traiter('pet', sec.pet, 'companion.feed', 'Action sur le compagnon refusée.');
    traiter('skillReset', sec.skillReset, 'skill.reset', 'Retrait de compétence refusé.');
    traiter('history', sec.history, '', 'Historique indisponible.');
    return modifie;
  }
  /* Affiche un refus hôte (ack ok:false / onError) dans la vue et les overlays ouverts, sans mutation. */
  function afficherRefusHote(txt, action) {
    var mk = MKEY[S.menu];
    if (mk && M[mk]) { M[mk].fb = fbErr(txt); if ('stamp' in M[mk]) M[mk].stamp = null; }
    if (action === 'companion.activate' || action === 'companion.dismiss' || action === 'companion.feed') {
      M.comp.fb = fbErr(txt); M.comp.stamp = null;
    } else if (action === 'skill.unlock' || action === 'skill.reset') {
      M.e3.fb = fbErr(txt); M.e3.stamp = null;
    } else if (action === 'quest.track' || action === 'quest.claim' || action === 'quest.abandon') {
      M.e5.fb = fbErr(txt); M.e5.stamp = null;
    } else if (action === 'forge.open' || action === 'forge.upgrade' || forgeOverlay.open) {
      forgeOverlay.enCours = false;
      M.forge.fb = fbErr(txt); M.forge.stamp = null;
    }
    if (!S.bureau && S.menu !== 'inventaire') refresh(true, []);
    if (forgeOverlay.open) { try { rafraichirForgeOverlay(null); } catch (eF) { /* tolérant */ } }
    try { if (popupQuete.open) rafraichirPopupQuete(null); } catch (e1) { /* tolérant */ }
    try { if (popupCompetence.open) rafraichirPopupCompetence(null); } catch (e2) { /* tolérant */ }
    try { if (popupComp.open) rafraichirPopupCompagnon(null); } catch (e3) { /* tolérant */ }
    try { if (popupCle.open) rafraichirPopupCle(null); } catch (e4) { /* tolérant */ }
    try { if (parchemin.ouvert) { parchemin.pageStale = true; rafraichirEcranParchemin(); } } catch (e5) { /* tolérant */ }
    announce(txt);
    son(180);
  }
  /* Projection des coffres réels (JournalHandler.coffres : coffres, prixCles, historique, cles optionnel). */
  function projeterCoffresHote(sec) {
    if (!sectionReelle(sec)) return false;
    var modifie = false;
    if (Array.isArray(sec.coffres) && sec.coffres.length) {
      var coffres = [];
      for (var i = 0; i < sec.coffres.length; i++) {
        var c = sec.coffres[i];
        if (!c || typeof c !== 'object' || c.id == null || String(c.id) === '') continue;
        var lots = [];
        var rawLots = Array.isArray(c.lots) ? c.lots : [];
        for (var j = 0; j < rawLots.length; j++) {
          var l = rawLots[j];
          if (!l || typeof l !== 'object') continue;
          var lotId = l.id != null ? String(l.id) : (l.lootKey != null ? String(l.lootKey) : '');
          if (!lotId) continue;
          var lot = {
            id: lotId,
            nom: (l.nom != null && l.nom !== '') ? String(l.nom) : lotId,
            description: l.description == null ? '' : String(l.description),
            rarete: (l.rarete != null && l.rarete !== '') ? String(l.rarete) : 'common',
            poids: Math.max(0, nombreFini(l.poids, 0)),
            quantite: Math.max(1, Math.floor(nombreFini(l.quantite, 1))),
            worniumGain: Math.max(0, nombreFini(l.worniumGain, 0))
          };
          if (l.lootKey != null) lot.lootKey = String(l.lootKey);
          if (l.itemId != null) lot.itemId = String(l.itemId);
          lots.push(lot);
        }
        coffres.push({
          id: String(c.id),
          nom: (c.nom != null && c.nom !== '') ? String(c.nom) : String(c.id),
          description: c.description == null ? '' : String(c.description),
          rarete: (c.rarete != null && c.rarete !== '') ? String(c.rarete) : 'common',
          prix: Math.max(0, nombreFini(c.prix, 0)),
          lots: lots
        });
      }
      if (coffres.length) { S.coffres = coffres; modifie = true; }
    }
    if (sec.prixCles && typeof sec.prixCles === 'object') {
      Object.keys(sec.prixCles).forEach(function (id) {
        var p = nombreFini(sec.prixCles[id], NaN);
        if (!isFinite(p) || p < 0) return;
        var cf = coffreById(id);
        if (cf) { cf.prix = p; modifie = true; }
      });
    }
    if (sec.cles && typeof sec.cles === 'object' && !Array.isArray(sec.cles)) {
      /* Map réelle des clés { ecume, quais, abysses, noire } : elle remplace S.cles (CLES_DEMO ignoré).
         Une clé absente de la map vaut 0 ; les identifiants inconnus fournis sont conservés. */
      var clesMap = {};
      Object.keys(CLES_LIB).forEach(function (id) { clesMap[id] = 0; });
      Object.keys(sec.cles).forEach(function (id) {
        var n = nombreFini(sec.cles[id], NaN);
        if (!isFinite(n) || n < 0) return;
        clesMap[String(id)] = Math.floor(n);
      });
      var clesPrec = S.cles || {};
      var clesChange = !S.clesReelles
        || Object.keys(clesMap).some(function (id) { return (Number(clesPrec[id]) || 0) !== clesMap[id]; })
        || Object.keys(clesPrec).some(function (id) { return clesMap[id] === undefined && (Number(clesPrec[id]) || 0) !== 0; });
      S.cles = clesMap;
      S.clesReelles = true;
      if (clesChange) modifie = true;
    }
    if (Array.isArray(sec.historique)) {
      if (!sec.historique.length && sec.demo !== false) {
        /* vide : repli démo */
      } else {
        var hist = [];
        for (var hi = 0; hi < sec.historique.length; hi++) {
          var h = sec.historique[hi];
          if (!h || typeof h !== 'object') continue;
          var lotH = null;
          if (h.lot && typeof h.lot === 'object' && h.lot.id != null) {
            var lid = String(h.lot.id);
            if (lid) {
              lotH = {
                id: lid,
                nom: h.lot.nom != null ? String(h.lot.nom) : lid,
                rarete: (h.lot.rarete != null && h.lot.rarete !== '') ? String(h.lot.rarete) : 'common',
                quantite: Math.max(1, Math.floor(nombreFini(h.lot.quantite, 1))),
                worniumGain: Math.max(0, nombreFini(h.lot.worniumGain, 0))
              };
            }
          }
          var cid = h.coffreId == null ? '' : String(h.coffreId);
          var cfh = cid ? coffreById(cid) : null;
          var cnom = (h.coffreNom != null && h.coffreNom !== '') ? String(h.coffreNom) : (cfh ? cfh.nom : cid);
          var heure = (h.heure != null && h.heure !== '') ? String(h.heure) : heureDe(h.at);
          hist.push({
            id: h.id != null ? String(h.id) : ('hote-' + (hi + 1)),
            heure: heure,
            coffreId: cid,
            coffreNom: cnom,
            rarete: (h.rarete != null && h.rarete !== '') ? String(h.rarete) : (lotH ? lotH.rarete : 'common'),
            gain: Math.max(0, nombreFini(h.gain, 0)),
            lot: lotH
          });
        }
        S.histOuvertures = hist;
        modifie = true;
      }
    }
    if (sec.resultat !== undefined && traiterResultatCoffreHote(sec.resultat)) modifie = true;
    return modifie;
  }
  /* Projection des réglages réels (JournalHandler.reglages : valeurs, renduWebgui lecture seule). */
  function projeterReglagesHote(sec) {
    if (!sectionReelle(sec) || !sec.valeurs || typeof sec.valeurs !== 'object') return false;
    var v = sec.valeurs;
    var modifie = false;
    if (v.densite === 'normal' || v.densite === 'compact' || v.densite === 'large') { S.settings.densite = v.densite; modifie = true; }
    if (v.contraste === 'normal' || v.contraste === 'eleve') { S.settings.contraste = v.contraste; modifie = true; }
    else if (typeof v.contraste === 'boolean') { S.settings.contraste = v.contraste ? 'eleve' : 'normal'; modifie = true; }
    if (v.mouvement === 'auto' || v.mouvement === 'reduit' || v.mouvement === 'libre') { S.settings.mouvement = v.mouvement; modifie = true; }
    else if (typeof v.mouvement === 'boolean') { S.settings.mouvement = v.mouvement ? 'reduit' : 'libre'; modifie = true; }
    if (typeof v.halo === 'boolean') { S.settings.halo = v.halo; modifie = true; }
    if (typeof v.sons === 'boolean') { S.settings.sons = v.sons; modifie = true; }
    if (typeof v.confirmation === 'boolean') { S.settings.confirmation = v.confirmation; modifie = true; }
    var tourne = nombreFini(v.tourne, NaN);
    if (isFinite(tourne)) { S.settings.tourne = clairTourne(tourne, TOURNE_MS); modifie = true; }
    if (modifie) applySettings();
    return modifie;
  }
  /* Projection de la carte réelle (JournalHandler.carte : zones, joueur optionnel, repli). */
  function projeterCarteHote(sec) {
    if (!sectionReelle(sec)) return false;
    var modifie = false;
    if (!hote.carte) hote.carte = { zones: [], joueur: null, repli: false };
    if (Array.isArray(sec.zones)) {
      var zones = [];
      for (var i = 0; i < sec.zones.length; i++) {
        var z = sec.zones[i];
        if (!z || typeof z !== 'object' || z.id == null) continue;
        var zone = {
          id: String(z.id),
          nom: (z.nom != null && z.nom !== '') ? String(z.nom) : String(z.id),
          statut: z.statut == null ? '' : String(z.statut)
        };
        var zx = nombreFini(z.x, NaN), zz = nombreFini(z.z, NaN);
        if (isFinite(zx)) zone.x = zx;
        if (isFinite(zz)) zone.z = zz;
        zones.push(zone);
      }
      hote.carte.zones = zones;
      modifie = true;
    }
    if (sec.joueur && typeof sec.joueur === 'object') {
      var jx = nombreFini(sec.joueur.x, NaN), jz = nombreFini(sec.joueur.z, NaN);
      if (isFinite(jx) && isFinite(jz)) { hote.carte.joueur = { x: jx, z: jz }; modifie = true; }
    }
    if (typeof sec.repli === 'boolean') { hote.carte.repli = sec.repli; modifie = true; }
    return modifie;
  }
  /* Rafraîchit la vue courante après une projection d'état hôte, sans fermer les
     popups/overlays en cours quand c'est évitable. */
  function rafraichirVueHote() {
    if (!S || !refs || !refs.root) return;
    try {
      if (S.bureau) { renderBureau(); majHud(); return; }
      if (carte.ouvert) { construireContenuCarte(carte.monde, carte.legende); return; }
      if (roulette.open || popupPreouv.open || popupRecomp.open) return;
      if (forgeOverlay.open) { rafraichirForgeOverlay(null); return; }
      if (parchemin.ouvert) { parchemin.pageStale = true; rafraichirEcranParchemin(); return; }
      if (invMenu.open) return;
      refresh(false, []);
      try { if (popupQuete.open) rafraichirPopupQuete(null); } catch (e1) { /* tolérant */ }
      try { if (popupCompetence.open) rafraichirPopupCompetence(null); } catch (e2) { /* tolérant */ }
      try { if (popupComp.open) rafraichirPopupCompagnon(null); } catch (e3) { /* tolérant */ }
      try { if (popupCle.open) rafraichirPopupCle(null); } catch (e4) { /* tolérant */ }
    } catch (e) { /* tolérant : un état hôte ne casse jamais le rendu */ }
  }
  /* Projection défensive de l'état hôte sur le rendu (L1/L2) :
     hud, quetes, competences, compagnons, personnage, argent, coffres, reglages, carte, forge et
     historique racine (repli Argent) ; sections demo:true = démo conservée. `state.demo === true`
     ou état sans sections : rendu démo inchangé. */
  function projeterEtatHote(state) {
    if (!state || typeof state !== 'object') return;
    if (state.demo === true) return;
    if (etatHoteSansSections(state)) return;
    var modifie = false;
    /* Compagnons avant hud : le repli nom/image de hud.compagnon lit S.pets.liste (réel). */
    if (projeterCompagnonsHote(state.compagnons)) modifie = true;
    if (state.hud && typeof state.hud === 'object') {
      if (projeterHudHote(state.hud)) modifie = true;
    }
    if (projeterQuetesHote(state.quetes)) modifie = true;
    if (projeterCompetencesHote(state.competences)) modifie = true;
    if (projeterPersonnageHote(state.personnage)) modifie = true;
    if (projeterArgentHote(state.argent)) modifie = true;
    if (projeterCoffresHote(state.coffres)) modifie = true;
    if (projeterReglagesHote(state.reglages)) modifie = true;
    if (projeterCarteHote(state.carte)) modifie = true;
    if (projeterForgeHote(state.forge)) modifie = true;
    if (projeterRetoursHote(state.retours)) modifie = true;
    /* Historique racine optionnel : tableau → repli Argent (si argent.historique réel absent) ;
       objet { lootbox[], forge[], demo } → mémorisé, repli historique forge si vide. */
    if (state.historique != null && typeof state.historique === 'object') {
      if (Array.isArray(state.historique)) {
        if (!(state.argent && Array.isArray(state.argent.historique) && sectionReelle(state.argent))) {
          if (projeterHistoriqueRacine(state.historique)) modifie = true;
        }
      } else if (projeterHistoriqueRacine(state.historique)) {
        modifie = true;
      }
    }
    if (modifie) {
      nettoyerAttentesApresEtat(state);
      rafraichirVueHote();
    }
  }
  /* Point d'extension L1/P2 : mémorise l'état hôte, applique la projection L0 et `vueInitiale` une seule fois. */
  function appliquerEtatHote(state) {
    if (!state || typeof state !== 'object') return;
    hote.etat = state;
    if (state.vueInitiale != null && hote.vueInitiale == null) hote.vueInitiale = String(state.vueInitiale);
    if (!hote.pret) return;
    projeterEtatHote(state);
    appliquerVueInitiale();
  }
  function appliquerVueInitiale() {
    if (!hote.pret || hote.vueInitialeAppliquee || !hote.vueInitiale) return;
    hote.vueInitialeAppliquee = true;
    aller(hote.vueInitiale);
  }
  /* Ouvre une vue du journal : bureau, e5-quetes, e3-competences, compagnons, e2-personnage,
     e4-argent, e8-coffres, e7-reglages, inventaire, forge, carte. */
  function aller(vue) {
    if (!S || !refs || !refs.root) return false;
    var v = String(vue == null ? '' : vue);
    if (!v) return false;
    if (v === 'bureau' || v === 'e1-menu' || v === 'hub') { retourBureau(); return true; }
    if (v === 'carte') { if (!carte.ouvert) ouvrirCarte(); return true; }
    if (v === 'inventaire' || v === 'inventory' || v === 'e6-equipement') {
      if (S.bureau || S.menu !== 'inventaire') ouvrirInventaire();
      return true;
    }
    if (v === 'forge') { ouvrirInventaire(); if (!forgeOverlay.open) ouvrirForgeOverlay(); return true; }
    if (v === 'coffres' || v === 'chest') v = 'e8-coffres';
    if (v === 'quete-pnj') v = 'e5-quetes';
    var id = normaliserMenuId(v);
    if (menuIndex(id) === -1) return false;
    if (carte.ouvert) fermerCarte(false, true);
    if (parchemin.ouvert) fermerParchemin(false, true);
    if (S.bureau) ouvrirVolume(volumeDeMenu(id).id, { menu: id, instant: true });
    else goTo(id, { instant: true });
    return true;
  }
  function appliquerEtat(state) {
    if (!state || typeof state !== 'object') return false;
    appliquerEtatHote(state);
    return true;
  }
  W.JournalVeilleur = {
    appliquerEtat: appliquerEtat,
    etat: function () { return hote.etat; },
    aller: aller,
    version: VERSION_PORTAGE
  };

  /* ── Démarrage ────────────────────────────────────────────── */
  var boote = false;
  function messageRepli(texte) {
    var root = D.getElementById('jv');
    if (!root) return;
    root.textContent = '';
    root.appendChild(el('p', { class: 'jv-vide', text: texte }));
  }
  function facteurZoomEcran() {
    var root = (refs && refs.root) || D.getElementById('jv');
    if (!root) return 1;
    var z = parseFloat(root.style.getPropertyValue('zoom'));
    if (!isFinite(z) || z <= 0) {
      try { z = parseFloat(W.getComputedStyle(root).zoom); } catch (e0) { z = 1; }
    }
    return (isFinite(z) && z > 0) ? z : 1;
  }
  /* Écrans très larges (2560×1440, backend GL à scale 1.000) : le livre reste à 1560 px CSS et paraît
     minuscule. On applique un zoom proportionnel au conteneur racine (#jv) ; les médias CSS et les
     pourcentages ne sont pas multipliés, donc le livre remplit l'écran sans débordement. En dessous
     de 2000 px CSS, comportement strictement inchangé. */
  function appliquerZoomEcran() {
    var root = (refs && refs.root) || D.getElementById('jv');
    if (!root) return;
    var w = W.innerWidth || 0;
    if (w >= 2000) {
      var z = Math.min(1.6, Math.max(1.1, w / 1750));
      root.style.setProperty('zoom', z.toFixed(3));
    } else {
      root.style.removeProperty('zoom');
    }
  }
  function boot() {
    if (boote) return;
    boote = true;
    var root = D.getElementById('jv');
    if (!DATA || !root) {
      messageRepli('Données de démonstration introuvables.');
      return;
    }
    initState();
    parseParams();
    applyPose();
    applySettings();
    buildShell(root);
    appliquerZoomEcran();
    if (S.bureau) {
      montrerBureau({});
    } else {
      renderCurrent({});
      if (S.ouverture) figerOuverture(S.ouverture);
      if (S.passage) figerPassage(S.passage);
      if (S.capture && S.etapeCoffre && S.menu === 'e8-coffres') figerSequenceCoffre(S.etapeCoffre);
      if (S.popupComp) ouvrirPopupCompagnon(S.popupComp === 'default' ? (M.comp.sel || 'crabier') : S.popupComp, { depuisBoot: true, fige: !!S.capture });
      if (S.popupCle) ouvrirPopupCle(M.e8.sel || (S.coffres[0] ? S.coffres[0].id : 'ecume'), { depuisBoot: true, fige: !!S.capture });
      if (S.quetePopupOuverte) ouvrirPopupQuete(S.quetePopupOuverte, { depuisBoot: true, fige: !!S.capture });
      if (S.competencePopupOuverte) ouvrirPopupCompetence(S.competencePopupOuverte.type, S.competencePopupOuverte.id, { depuisBoot: true, fige: !!S.capture });
      if (S.forgePopupOuverte) ouvrirForgeOverlay({ depuisBoot: true, fige: !!S.capture });
      if (!S.bureau && S.menu === 'inventaire' && !S.capture) { var slInv = refs.folio ? refs.folio.querySelector('.jv-inv-slot--plein') : null; if (slInv && slInv.focus) { try { slInv.focus({ preventScroll: true }); } catch (eFoc) { slInv.focus(); } } }
    }
    if (S.parchemin) ouvrirParchemin(S.parchemin, { depuisBoot: true, capture: true, sansAnimation: true });
    if (S.carte) ouvrirCarte({ depuisBoot: true, capture: true, sansAnimation: true });
    D.addEventListener('keydown', onKeyDown);
    W.addEventListener('resize', function () { appliquerZoomEcran(); majRangees(); majHud(); if (ANIM.cv || ANIM.coffre || roulette.open) animSync(); });
    D.addEventListener('visibilitychange', function () {
      if (!ANIM.cv && !ANIM.coffre && !roulette.open) return;
      if (D.hidden) {
        if (ANIM.running) {
          ANIM.running = false;
          if (ANIM.raf) { try { W.cancelAnimationFrame(ANIM.raf); } catch (err3) { /* ignore */ } ANIM.raf = 0; }
        }
      } else animSync();
    });
    if (S.oursOpenInitial) openOurs();
    hote.pret = true;
    if (hote.etat) projeterEtatHote(hote.etat);
    appliquerVueInitiale();
  }
  /* Enregistrement auprès du bridge WebGUI (window.tideworn v1.1), après le boot de la simulation. */
  function enregistrerPont() {
    if (!W.tideworn || typeof W.tideworn.registerPage !== 'function') return;
    W.tideworn.registerPage('journal', {
      onState: function (state) { if (!state) return; appliquerEtat(state); },
      onAck: function (ack) { traiterAckHote(ack); },
      onError: function (err) { traiterErreurHote(err); },
      onNavigate: function (detail) { /* palier L1/P2 : navigation demandée par l'hôte */ }
    });
  }
  function demarrerPortage() {
    boot();
    enregistrerPont();
  }
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', demarrerPortage);
  else demarrerPortage();
})();
