/* cartes.js — cartes filtrables et triables des 14 armes et 16 pièces d'armure
   (page Armes et armures). Amélioration progressive : sans JavaScript, les cartes et
   les tableaux restent visibles, les filtres restent masqués.
   Aucune URL externe, aucun eval, aucun innerHTML, aucun fetch. */
(function () {
  'use strict';

  var doc = document;

  function normaliser(texte) {
    var s = String(texte || '');
    if (s.normalize) s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    return s.toLowerCase();
  }

  function nombre(valeur) {
    var n = parseFloat(String(valeur || '').replace(',', '.'));
    return isFinite(n) ? n : 0;
  }

  function initBloc(bloc) {
    var filtres = bloc.querySelector('[data-filtres]');
    var grille = bloc.querySelector('[data-grille]');
    var compteur = bloc.querySelector('[data-compteur]');
    var vide = bloc.querySelector('[data-vide]');
    if (!filtres || !grille || !compteur || !vide) return;

    var cartes = Array.prototype.slice.call(grille.querySelectorAll('[data-carte]'));
    if (!cartes.length) return;

    var selects = Array.prototype.slice.call(filtres.querySelectorAll('select[data-filtre]'));
    var recherche = filtres.querySelector('input[data-filtre="recherche"]');
    var tri = filtres.querySelector('select[data-tri]');
    var resets = Array.prototype.slice.call(bloc.querySelectorAll('[data-reset]'));
    var libelle = compteur.getAttribute('data-libelle') || 'éléments affichés';
    var libelleSingulier = compteur.getAttribute('data-libelle-singulier') || libelle;
    var ordre = cartes.slice();
    var index = new Map();
    for (var i = 0; i < cartes.length; i++) index.set(cartes[i], i);

    filtres.hidden = false;

    function compter(n) {
      compteur.textContent = n + ' ' + (n > 1 ? libelle : libelleSingulier);
    }

    function appliquer() {
      var q = recherche ? normaliser(recherche.value.trim()) : '';
      var visibles = [];
      for (var i = 0; i < cartes.length; i++) {
        var c = cartes[i];
        var ok = true;
        for (var j = 0; j < selects.length; j++) {
          var sel = selects[j];
          var cle = sel.getAttribute('data-filtre');
          var val = sel.value;
          if (val && c.getAttribute('data-' + cle) !== val) { ok = false; break; }
        }
        if (ok && q) {
          var texte = normaliser(c.getAttribute('data-recherche') || c.textContent || '');
          if (texte.indexOf(q) === -1) ok = false;
        }
        if (ok) visibles.push(c);
        c.hidden = !ok;
      }
      if (tri && tri.value) {
        var cleTri = tri.value;
        var opt = tri.options[tri.selectedIndex];
        var sens = opt ? (opt.getAttribute('data-sens') || 'asc') : 'asc';
        visibles.sort(function (a, b) {
          var va = nombre(a.getAttribute('data-' + cleTri));
          var vb = nombre(b.getAttribute('data-' + cleTri));
          if (va === vb) return index.get(a) - index.get(b);
          return sens === 'desc' ? vb - va : va - vb;
        });
        for (var k = 0; k < visibles.length; k++) grille.appendChild(visibles[k]);
      } else {
        for (var m = 0; m < ordre.length; m++) grille.appendChild(ordre[m]);
      }
      compter(visibles.length);
      vide.hidden = visibles.length !== 0;
    }

    function reinitialiser() {
      for (var j = 0; j < selects.length; j++) selects[j].value = '';
      if (recherche) recherche.value = '';
      if (tri) tri.value = '';
      appliquer();
    }

    for (var s = 0; s < selects.length; s++) selects[s].addEventListener('change', appliquer);
    if (recherche) recherche.addEventListener('input', appliquer);
    if (tri) tri.addEventListener('change', appliquer);
    for (var r = 0; r < resets.length; r++) resets[r].addEventListener('click', reinitialiser);

    appliquer();
  }

  var blocs = doc.querySelectorAll('[data-bloc-cartes]');
  for (var b = 0; b < blocs.length; b++) initBloc(blocs[b]);
})();
