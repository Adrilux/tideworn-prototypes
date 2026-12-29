/* comparateur.js — comparateur avant/après (atlas 128×128 / 512×512) et lightbox <dialog>
   de la page Armes et armures. Amélioration progressive : sans JavaScript, les images
   restent visibles et chaque capture est un lien direct vers l'image.
   Aucune URL externe, aucun eval, aucun innerHTML, aucun fetch, aucun stockage. */
(function () {
  'use strict';

  var doc = document;

  /* ---------- Comparateur avant/après ---------- */
  var blocs = doc.querySelectorAll('.comparateur[data-comparateur]');

  function borner(v) {
    var n = Number(v);
    if (!isFinite(n)) n = 50;
    if (n < 0) n = 0;
    if (n > 100) n = 100;
    return n;
  }

  function maj(scene, range) {
    scene.style.setProperty('--pos', borner(range.value) + '%');
  }

  function initComparateur(bloc) {
    var scene = bloc.querySelector('.comparateur-scene');
    var controle = bloc.querySelector('.comparateur-controle');
    var range = bloc.querySelector('input[type="range"]');
    if (!scene || !controle || !range) return;

    bloc.classList.add('comparateur-actif');
    controle.hidden = false;
    maj(scene, range);

    range.addEventListener('input', function () { maj(scene, range); });
    range.addEventListener('change', function () { maj(scene, range); });

    var actif = false;

    function positionner(ev) {
      var rect = scene.getBoundingClientRect();
      if (!rect.width) return;
      var pct = Math.round(((ev.clientX - rect.left) / rect.width) * 100);
      if (pct < 0) pct = 0;
      if (pct > 100) pct = 100;
      range.value = String(pct);
      maj(scene, range);
    }

    scene.addEventListener('pointerdown', function (ev) {
      actif = true;
      if (scene.setPointerCapture && ev.pointerId !== undefined) {
        try { scene.setPointerCapture(ev.pointerId); } catch (e) { actif = true; }
      }
      positionner(ev);
    });
    scene.addEventListener('pointermove', function (ev) {
      if (!actif) return;
      positionner(ev);
    });
    function fin() { actif = false; }
    scene.addEventListener('pointerup', fin);
    scene.addEventListener('pointercancel', fin);
    scene.addEventListener('pointerleave', fin);
  }

  for (var i = 0; i < blocs.length; i++) initComparateur(blocs[i]);

  /* ---------- Lightbox <dialog> accessible ---------- */
  var liens = Array.prototype.slice.call(doc.querySelectorAll('a.lightbox-lien'));
  var dialog = doc.getElementById('lightbox');
  if (!liens.length || !dialog || typeof dialog.showModal !== 'function') return;

  var img = dialog.querySelector('.lightbox-image');
  var legende = dialog.querySelector('[data-lightbox-legende]');
  var titre = doc.getElementById('lightbox-titre');
  var btnFermer = dialog.querySelector('[data-lightbox-fermer]');
  var btnPrec = dialog.querySelector('[data-lightbox-prec]');
  var btnSuiv = dialog.querySelector('[data-lightbox-suiv]');
  if (!img || !legende || !titre || !btnFermer || !btnPrec || !btnSuiv) return;

  var courant = -1;
  var declencheur = null;

  function afficher(i) {
    var n = liens.length;
    courant = ((i % n) + n) % n;
    var lien = liens[courant];
    var source = lien.querySelector('img');
    var src = lien.getAttribute('href');
    if (!src) return;
    img.setAttribute('src', src);
    img.setAttribute('alt', source ? (source.getAttribute('alt') || 'Capture agrandie') : 'Capture agrandie');
    if (source) {
      var w = source.getAttribute('width');
      var h = source.getAttribute('height');
      if (w) img.setAttribute('width', w);
      if (h) img.setAttribute('height', h);
    }
    var texte = lien.getAttribute('data-legende') || (source ? source.getAttribute('alt') : '') || '';
    legende.textContent = texte;
    titre.textContent = 'Capture ' + (courant + 1) + ' / ' + n;
  }

  function ouvrir(i, lien) {
    declencheur = lien || liens[i] || null;
    afficher(i);
    if (!dialog.open) dialog.showModal();
    btnFermer.focus();
  }

  function fermer() {
    if (dialog.open) dialog.close();
  }

  dialog.addEventListener('close', function () {
    if (declencheur && typeof declencheur.focus === 'function') declencheur.focus();
    declencheur = null;
  });

  for (var j = 0; j < liens.length; j++) {
    (function (lien, index) {
      lien.addEventListener('click', function (ev) {
        if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey || ev.button !== 0) return;
        ev.preventDefault();
        ouvrir(index, lien);
      });
    })(liens[j], j);
  }

  btnFermer.addEventListener('click', fermer);
  btnPrec.addEventListener('click', function () { afficher(courant - 1); });
  btnSuiv.addEventListener('click', function () { afficher(courant + 1); });

  dialog.addEventListener('click', function (ev) {
    if (ev.target === dialog) fermer();
  });

  dialog.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape') {
      ev.preventDefault();
      fermer();
      return;
    }
    if (ev.key === 'ArrowLeft') {
      ev.preventDefault();
      afficher(courant - 1);
      return;
    }
    if (ev.key === 'ArrowRight') {
      ev.preventDefault();
      afficher(courant + 1);
      return;
    }
    if (ev.key === 'Tab') {
      var focusables = [btnFermer, btnPrec, btnSuiv];
      var idx = focusables.indexOf(doc.activeElement);
      if (idx === -1) {
        ev.preventDefault();
        focusables[0].focus();
        return;
      }
      if (ev.shiftKey && idx === 0) {
        ev.preventDefault();
        focusables[focusables.length - 1].focus();
      } else if (!ev.shiftKey && idx === focusables.length - 1) {
        ev.preventDefault();
        focusables[0].focus();
      }
    }
  });
})();
