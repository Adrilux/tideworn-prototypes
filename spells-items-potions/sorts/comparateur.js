/* comparateur.js — comparateurs avant/après jour/nuit de la page Sorts (4 paires).
   Amélioration progressive : sans JavaScript, les deux images restent côte à côte.
   Aucune URL externe, aucun eval, aucun innerHTML, aucun fetch, aucun stockage. */
(function () {
  'use strict';

  var doc = document;
  var blocs = doc.querySelectorAll('.comparateur[data-comparateur]');
  if (!blocs.length) return;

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

  function init(bloc) {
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

  for (var i = 0; i < blocs.length; i++) init(blocs[i]);
})();
