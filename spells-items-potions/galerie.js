/* galerie.js — point d'entrée léger de la galerie spells-items-potions (v2, build 43).
   Progressive enhancement uniquement : sans ce script, tout le contenu reste visible.
   Aucune URL externe, aucun eval, aucun innerHTML, aucun fetch, aucun stockage. */
(function () {
  'use strict';

  var doc = document;
  var root = doc.documentElement;
  if (root) root.classList.add('js');

  var body = doc.body;
  var page = body && body.dataset ? body.dataset.page : '';
  if (!page) return;

  /* Sommaire d'ancres : aria-current="true" sur le lien de la section active.
     Mise à jour au scroll (requestAnimationFrame, écouteur passif), au clic et au hash. */
  var nav = doc.querySelector('nav[aria-label="Sommaire"]');
  if (!nav) return;
  var links = Array.prototype.slice.call(nav.querySelectorAll('a[href^="#"]'));
  if (!links.length) return;

  var entries = [];
  for (var i = 0; i < links.length; i++) {
    var id = links[i].getAttribute('href').slice(1);
    var target = id ? doc.getElementById(id) : null;
    if (target) entries.push({ link: links[i], target: target });
  }
  if (!entries.length) return;

  function setCurrent(activeLink) {
    for (var j = 0; j < entries.length; j++) {
      if (entries[j].link === activeLink) entries[j].link.setAttribute('aria-current', 'true');
      else entries[j].link.removeAttribute('aria-current');
    }
  }

  function currentFromHash() {
    var hash = window.location.hash ? window.location.hash.slice(1) : '';
    if (!hash) return false;
    for (var k = 0; k < entries.length; k++) {
      if (entries[k].target.id === hash) { setCurrent(entries[k].link); return true; }
    }
    return false;
  }

  function currentFromScroll() {
    var vh = window.innerHeight || doc.documentElement.clientHeight || 0;
    var docEl = doc.documentElement;
    var atBottom = window.scrollY + vh >= docEl.scrollHeight - 2;
    if (atBottom) { setCurrent(entries[entries.length - 1].link); return; }
    var best = 0;
    for (var k = 0; k < entries.length; k++) {
      if (entries[k].target.getBoundingClientRect().top <= vh * 0.35) best = k;
    }
    setCurrent(entries[best].link);
  }

  var ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(function () {
      ticking = false;
      currentFromScroll();
    });
  }

  for (var c = 0; c < entries.length; c++) {
    entries[c].link.addEventListener('click', function (ev) {
      var href = ev.currentTarget.getAttribute('href');
      for (var k = 0; k < entries.length; k++) {
        if ('#' + entries[k].target.id === href) { setCurrent(entries[k].link); break; }
      }
    });
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
  window.addEventListener('hashchange', function () { if (!currentFromHash()) currentFromScroll(); });
  if (!currentFromHash()) currentFromScroll();
})();
