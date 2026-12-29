/* simulateur.js — simulateur de cooldowns des potions (page Potions custom).
   Timeline Canvas 2D sur 60 s : cooldown global 3 s (bloque toutes les potions),
   recharge propre de chaque potion (15–60 s), scénario « enchaînement vie + majeure
   + bouclier bloqué par le cooldown global 3 s » et scénario « 3 potions de mana
   pour reconstituer 100 » (t = 3, 23, 43 s, après le cooldown global).
   Une seule boucle requestAnimationFrame, pause hors viewport (IntersectionObserver),
   DPR ≤ 2, prefers-reduced-motion → mode pas à pas sans animation automatique.
   Sans Canvas : frise statique et tableau ci-dessus restent visibles.
   Aucune URL externe, aucun eval, aucun innerHTML, aucun fetch, aucun stockage. */
(function () {
  'use strict';

  var doc = document;
  var racine = doc.querySelector('[data-simulateur]');
  if (!racine) return;

  var canvas = racine.querySelector('[data-sim-canvas]');
  var btnLancer = racine.querySelector('[data-sim-lancer]');
  var btnPause = racine.querySelector('[data-sim-pause]');
  var btnReset = racine.querySelector('[data-sim-reset]');
  var etat = racine.querySelector('[data-sim-etat]');
  var journal = racine.querySelector('[data-sim-journal]');
  var etapesMana = doc.querySelectorAll('.scenario-mana .etape');
  if (!canvas || !btnLancer || !btnPause || !btnReset || !etat) return;

  var ctx = null;
  try { ctx = canvas.getContext('2d'); } catch (e) { ctx = null; }
  if (!ctx) {
    racine.classList.add('sans-canvas');
    btnLancer.disabled = true;
    btnPause.disabled = true;
    btnReset.disabled = true;
    etat.textContent = 'Canvas indisponible : la frise statique et le tableau ci-dessus restent visibles.';
    return;
  }

  var DUREE = 60;
  var REEL_TOTAL = 15;
  var REEL_LENT = 6;
  var FACTEUR = 6;
  var L = 78;
  var R = 628;
  var TOP = 8;
  var ROW0 = 34;
  var ROWH = 24;
  var AXIS = 256;
  var W = 640;
  var H = 280;

  var POTIONS = [
    { id: 'vie', nom: 'Vie', couleur: '#e05a4a' },
    { id: 'majeure', nom: 'Majeure', couleur: '#f0bc48' },
    { id: 'mana', nom: 'Mana', couleur: '#4f8fe0' },
    { id: 'bouclier', nom: 'Bouclier', couleur: '#7ad8ff' },
    { id: 'regeneration', nom: 'Régén.', couleur: '#5fbf7a' },
    { id: 'resistance', nom: 'Résist.', couleur: '#b08a5a' },
    { id: 'vitesse', nom: 'Vitesse', couleur: '#9ad8ff' },
    { id: 'force', nom: 'Force', couleur: '#d06a4a' },
    { id: 'antifeu', nom: 'Anti-feu', couleur: '#e0a04a' }
  ];

  var CONSOMMATIONS = {
    vie: [[0, 15]],
    majeure: [[3, 48]],
    mana: [[3, 23], [23, 43], [43, 60]],
    bouclier: [],
    regeneration: [],
    resistance: [],
    vitesse: [],
    force: [],
    antifeu: []
  };
  var GLOBAUX = [[0, 3], [3, 6]];
  var REFUS = [
    { potion: 'majeure', t: 0 },
    { potion: 'bouclier', t: 0 },
    { potion: 'majeure', t: 2.999 },
    { potion: 'bouclier', t: 3 },
    { potion: 'vie', t: 3 }
  ];
  var EVENEMENTS = [0, 0, 0, 2.999, 3, 3, 3];
  var MANA_ETAPES = [0, 3, 23, 43];
  var PAS = [0, 3, 6, 15, 23, 43, 48, 60];

  var t = 0;
  var reel = 0;
  var lecture = false;
  var visible = true;
  var rafId = 0;
  var dernier = 0;
  var reduit = false;
  try {
    reduit = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  } catch (e) {
    reduit = false;
  }

  function fr(n, dec) {
    return Number(n).toFixed(dec).replace('.', ',');
  }

  function px(v) {
    var c = Math.max(0, Math.min(DUREE, v));
    return L + (c / DUREE) * (R - L);
  }

  function simVersReel(v) {
    if (v <= REEL_LENT) return v;
    return REEL_LENT + (v - REEL_LENT) / FACTEUR;
  }

  function reelVersSim(r) {
    if (r <= REEL_LENT) return r;
    return REEL_LENT + (r - REEL_LENT) * FACTEUR;
  }

  function etatTexte() {
    var s = 'Cooldown global 3 s · Recharge 15–60 s — t = ' + fr(t, 1) + ' s — ';
    if (t < 3) s += 'cooldown global 3 s actif : potion de vie acceptée (recharge 15 s), majeure et bouclier bloqués.';
    else if (t < 6) s += 'cooldown global relancé par la majeure (3 s) : bouclier bloqué, potion de vie en recharge (12 s restantes).';
    else if (t < 15) s += 'cooldown global terminé ; potion de vie en recharge (15 s).';
    else if (t < 23) s += 'potion de vie de nouveau disponible ; potion de mana bue à t = 3 s (recharge 20 s).';
    else if (t < 43) s += 'potion de mana bue à t = 23 s (recharge 20 s) ; majeure en recharge (45 s).';
    else if (t < 48) s += 'potion de mana bue à t = 43 s (recharge 20 s) ; majeure en recharge (45 s).';
    else if (t < 60) s += 'potion de vie majeure de nouveau disponible (recharge 45 s).';
    else s += 'fin de la timeline (60 s) — réinitialiser pour rejouer.';
    if (reduit) s = 'Mode pas à pas (prefers-reduced-motion) — ' + s;
    return s;
  }

  function majEtat() {
    etat.textContent = etatTexte();
  }

  function majBoutons() {
    btnLancer.setAttribute('aria-pressed', lecture ? 'true' : 'false');
    btnPause.setAttribute('aria-pressed', lecture ? 'false' : 'true');
  }

  function majJournal() {
    if (!journal) return;
    var lis = journal.querySelectorAll('li[data-sim-evenement]');
    for (var i = 0; i < lis.length; i++) {
      var idx = parseInt(lis[i].getAttribute('data-sim-evenement'), 10);
      var seuil = EVENEMENTS[idx];
      if (typeof seuil === 'number' && t >= seuil - 0.0005) lis[i].classList.add('actif');
      else lis[i].classList.remove('actif');
    }
  }

  function majMana() {
    for (var i = 0; i < etapesMana.length; i++) {
      var debut = MANA_ETAPES[i];
      var fin = i + 1 < MANA_ETAPES.length ? MANA_ETAPES[i + 1] : DUREE + 1;
      if (t >= debut - 0.0005 && t < fin - 0.0005) etapesMana[i].classList.add('actif');
      else etapesMana[i].classList.remove('actif');
    }
  }

  function dessiner() {
    ctx.fillStyle = '#050a09';
    ctx.fillRect(0, 0, W, H);

    ctx.font = '10px system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#e8a06a';
    ctx.fillText('Global 3 s', 4, TOP + 6);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ff6b5a';
    ctx.fillText('× refusé', R, TOP + 6);

    ctx.fillStyle = '#0f1a16';
    ctx.fillRect(L, TOP, R - L, 12);
    ctx.strokeStyle = '#2a3a34';
    ctx.lineWidth = 1;
    ctx.strokeRect(L + 0.5, TOP + 0.5, R - L - 1, 11);
    for (var g = 0; g < GLOBAUX.length; g++) {
      var gd = GLOBAUX[g][0];
      var gf = GLOBAUX[g][1];
      if (t > gd) {
        var finG = Math.min(gf, t);
        ctx.fillStyle = 'rgba(232, 160, 106, 0.85)';
        ctx.fillRect(px(gd), TOP + 1, Math.max(1, px(finG) - px(gd)), 10);
      }
    }

    for (var i = 0; i < POTIONS.length; i++) {
      var p = POTIONS[i];
      var y = ROW0 + i * ROWH;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#c3d0ca';
      ctx.fillText(p.nom, 4, y + 11);
      ctx.fillStyle = '#0f1a16';
      ctx.fillRect(L, y + 4, R - L, 14);
      ctx.strokeStyle = '#1f3a32';
      ctx.strokeRect(L + 0.5, y + 4.5, R - L - 1, 13);
      var cons = CONSOMMATIONS[p.id] || [];
      for (var c = 0; c < cons.length; c++) {
        var d = cons[c][0];
        var f = cons[c][1];
        if (t > d) {
          var fin = Math.min(f, t);
          ctx.globalAlpha = 0.8;
          ctx.fillStyle = p.couleur;
          ctx.fillRect(px(d), y + 6, Math.max(1, px(fin) - px(d)), 10);
          ctx.globalAlpha = 1;
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(px(d) - 1, y + 4, 2, 14);
        }
      }
      for (var r = 0; r < REFUS.length; r++) {
        if (REFUS[r].potion === p.id && t >= REFUS[r].t) {
          var rx = px(REFUS[r].t);
          var ry = y + 11;
          ctx.strokeStyle = '#ff6b5a';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(rx - 3, ry - 3);
          ctx.lineTo(rx + 3, ry + 3);
          ctx.moveTo(rx + 3, ry - 3);
          ctx.lineTo(rx - 3, ry + 3);
          ctx.stroke();
          ctx.lineWidth = 1;
        }
      }
    }

    var xp = px(t);
    ctx.strokeStyle = '#e8ce80';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(xp, 4);
    ctx.lineTo(xp, AXIS - 2);
    ctx.stroke();
    ctx.lineWidth = 1;

    ctx.strokeStyle = '#2a3a34';
    ctx.beginPath();
    ctx.moveTo(L, AXIS);
    ctx.lineTo(R, AXIS);
    ctx.stroke();
    ctx.fillStyle = '#9fb5ad';
    ctx.font = '9px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (var s = 0; s <= DUREE; s += 5) {
      var xs = px(s);
      ctx.fillRect(xs - 0.5, AXIS, 1, 4);
      ctx.fillText(String(s), xs, AXIS + 6);
    }
  }

  function ajuster() {
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    dessiner();
  }

  function fixerT(v) {
    t = Math.max(0, Math.min(DUREE, v));
    reel = simVersReel(t);
    dernier = 0;
    majJournal();
    majMana();
    dessiner();
    majEtat();
  }

  function boucle(ts) {
    rafId = 0;
    if (!lecture || !visible) return;
    if (!dernier) dernier = ts;
    var dt = (ts - dernier) / 1000;
    dernier = ts;
    if (dt > 0.25) dt = 0.25;
    if (dt < 0) dt = 0;
    reel += dt;
    if (reel >= REEL_TOTAL) {
      reel = REEL_TOTAL;
      t = DUREE;
      lecture = false;
      majJournal();
      majMana();
      dessiner();
      majBoutons();
      majEtat();
      return;
    }
    t = reelVersSim(reel);
    majJournal();
    majMana();
    dessiner();
    majEtat();
    rafId = window.requestAnimationFrame(boucle);
  }

  function pasSuivant() {
    var suivant = 0;
    for (var i = 0; i < PAS.length; i++) {
      if (PAS[i] > t + 0.0001) { suivant = PAS[i]; break; }
    }
    if (t >= DUREE - 0.0001) suivant = 0;
    fixerT(suivant);
  }

  function lancer() {
    if (reduit) { pasSuivant(); return; }
    if (lecture) return;
    if (t >= DUREE) { t = 0; reel = 0; }
    lecture = true;
    dernier = 0;
    majBoutons();
    majEtat();
    if (visible && rafId === 0) rafId = window.requestAnimationFrame(boucle);
  }

  function pause() {
    if (!lecture) return;
    lecture = false;
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
    majBoutons();
    majEtat();
  }

  function reset() {
    lecture = false;
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
    fixerT(0);
    majBoutons();
  }

  btnLancer.addEventListener('click', lancer);
  btnPause.addEventListener('click', pause);
  btnReset.addEventListener('click', reset);

  canvas.addEventListener('keydown', function (ev) {
    var k = ev.key;
    if (k === ' ' || k === 'Spacebar' || k === 'Enter') {
      ev.preventDefault();
      if (reduit) pasSuivant();
      else if (lecture) pause();
      else lancer();
    } else if (k === 'ArrowRight') {
      ev.preventDefault();
      if (lecture) pause();
      fixerT(t + 1);
    } else if (k === 'ArrowLeft') {
      ev.preventDefault();
      if (lecture) pause();
      fixerT(t - 1);
    } else if (k === 'Home') {
      ev.preventDefault();
      reset();
    } else if (k === 'End') {
      ev.preventDefault();
      if (lecture) pause();
      fixerT(DUREE);
    }
  });

  if (reduit) {
    btnPause.disabled = true;
    btnPause.setAttribute('aria-pressed', 'true');
    btnLancer.setAttribute('aria-pressed', 'false');
  }

  if (typeof window.IntersectionObserver === 'function') {
    visible = false;
    var obs = new IntersectionObserver(function (entrees) {
      for (var i = 0; i < entrees.length; i++) {
        visible = entrees[i].isIntersecting;
        if (visible) {
          if (lecture && rafId === 0) {
            dernier = 0;
            rafId = window.requestAnimationFrame(boucle);
          }
        } else if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
      }
    }, { threshold: 0.05 });
    obs.observe(racine);
  }

  window.addEventListener('resize', ajuster, { passive: true });

  ajuster();
  majBoutons();
  majJournal();
  majMana();
  majEtat();
})();
