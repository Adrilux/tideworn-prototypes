/* Tideworn — Prototypes : comportements communs du portail et des galeries.
   Source versionnée : docs/publication/site/site.js → publiée à /site/site.js.
   Vanilla ES5 compatible, zéro dépendance, zéro URL externe, zéro eval. */
(function () {
  'use strict';

  var doc = document;
  var IMG_RE = /\.(png|jpe?g|webp|gif|avif)(\?.*)?$/i;

  function ready(fn) {
    if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', fn);
    else fn();
  }

  function collapse(s) {
    return String(s || '').replace(/\s+/g, ' ').replace(/^\s+|\s+$/g, '');
  }

  function each(list, fn) {
    for (var i = 0; i < list.length; i++) fn(list[i], i);
  }

  /* ------------------------------------------------------------------ */
  /* 1. Menu hamburger mobile                                            */
  /* ------------------------------------------------------------------ */
  function initNav() {
    var header = doc.querySelector('.site-header');
    var burger = doc.querySelector('.site-burger');
    if (!header || !burger) return;
    var nav = doc.getElementById('site-menu');

    function setOpen(open) {
      header.classList.toggle('menu-ouvert', open);
      burger.setAttribute('aria-expanded', open ? 'true' : 'false');
    }

    burger.addEventListener('click', function () {
      setOpen(burger.getAttribute('aria-expanded') !== 'true');
    });
    if (nav) {
      nav.addEventListener('click', function (e) {
        var t = e.target;
        if (t && t.closest && t.closest('a')) setOpen(false);
      });
    }
    doc.addEventListener('keydown', function (e) {
      if ((e.key === 'Escape' || e.key === 'Esc') && burger.getAttribute('aria-expanded') === 'true') {
        setOpen(false);
        burger.focus();
      }
    });
  }

  /* ------------------------------------------------------------------ */
  /* 2. Lightbox / carrousel unifié                                      */
  /* ------------------------------------------------------------------ */
  function initLightbox() {
    var items = [];
    var idx = 0;
    var lastFocus = null;
    var prevBodyOverflow = '';
    var prevHtmlOverflow = '';
    var overlay, imgEl, captionEl, counterEl, closeBtn, prevBtn, nextBtn, zoomBtn;

    function collect() {
      var links = doc.querySelectorAll('a[href]');
      var out = [];
      each(links, function (a) {
        var href = a.getAttribute('href') || '';
        if (!IMG_RE.test(href)) return;
        var img = a.querySelector('img');
        if (!img) return;
        var caption = '';
        var fig = a.closest ? a.closest('figure') : null;
        if (fig) {
          var fc = fig.querySelector('figcaption');
          if (fc) caption = collapse(fc.textContent);
        }
        out.push({ anchor: a, href: href, alt: img.getAttribute('alt') || '', caption: caption });
      });
      return out;
    }

    function makeBtn(cls, label, glyph) {
      var b = doc.createElement('button');
      b.type = 'button';
      b.className = 'site-lb-btn ' + cls;
      b.setAttribute('aria-label', label);
      if (glyph) {
        var s = doc.createElement('span');
        s.setAttribute('aria-hidden', 'true');
        s.textContent = glyph;
        b.appendChild(s);
      }
      return b;
    }

    function build() {
      overlay = doc.createElement('div');
      overlay.id = 'site-lightbox';
      overlay.setAttribute('role', 'dialog');
      overlay.setAttribute('aria-modal', 'true');
      overlay.setAttribute('aria-label', "Visionneuse d'images");
      overlay.hidden = true;

      closeBtn = makeBtn('site-lb-close', 'Fermer la visionneuse (Échap)', '\u00D7');
      prevBtn = makeBtn('site-lb-prev', 'Image précédente (flèche gauche)', '\u2039');
      nextBtn = makeBtn('site-lb-next', 'Image suivante (flèche droite)', '\u203A');
      zoomBtn = makeBtn('site-lb-zoom-btn', 'Zoom 1:1 (plein format)', '');
      zoomBtn.setAttribute('aria-pressed', 'false');
      zoomBtn.appendChild(doc.createTextNode('Zoom 1:1'));

      imgEl = doc.createElement('img');
      imgEl.className = 'site-lb-img';
      imgEl.alt = '';
      imgEl.decoding = 'async';
      imgEl.setAttribute('draggable', 'false');
      imgEl.title = 'Cliquer pour zoomer / revenir à l\u2019ajustement';

      var bar = doc.createElement('div');
      bar.className = 'site-lb-bar';
      captionEl = doc.createElement('p');
      captionEl.className = 'site-lb-caption';
      captionEl.id = 'site-lb-caption';
      counterEl = doc.createElement('p');
      counterEl.className = 'site-lb-counter';
      counterEl.setAttribute('aria-live', 'polite');
      bar.appendChild(captionEl);
      bar.appendChild(counterEl);

      overlay.appendChild(zoomBtn);
      overlay.appendChild(closeBtn);
      overlay.appendChild(prevBtn);
      overlay.appendChild(imgEl);
      overlay.appendChild(nextBtn);
      overlay.appendChild(bar);
      doc.body.appendChild(overlay);

      imgEl.addEventListener('click', toggleZoom);
      imgEl.addEventListener('dblclick', toggleZoom);
      closeBtn.addEventListener('click', close);
      prevBtn.addEventListener('click', function () { show(idx - 1); });
      nextBtn.addEventListener('click', function () { show(idx + 1); });
      zoomBtn.addEventListener('click', toggleZoom);
      overlay.addEventListener('click', function (e) {
        if (e.target === overlay && !overlay.classList.contains('site-lb-zoom')) close();
      });
      doc.addEventListener('keydown', onKey);
      bindSwipe();
      bindHashDeepLink();
    }

    function isZoomed() {
      return !!(overlay && overlay.classList.contains('site-lb-zoom'));
    }

    function toggleZoom() {
      if (!overlay || overlay.hidden) return;
      var z = !isZoomed();
      overlay.classList.toggle('site-lb-zoom', z);
      zoomBtn.setAttribute('aria-pressed', z ? 'true' : 'false');
      imgEl.setAttribute('aria-label', z ? 'Image affichée à l\u2019échelle 1:1' : imgEl.alt);
      if (!z) overlay.scrollTop = 0;
    }

    function preload(href) {
      if (!href) return;
      var im = new Image();
      im.src = href;
    }

    function show(i) {
      var n = items.length;
      if (!n) return;
      idx = ((i % n) + n) % n;
      var it = items[idx];
      overlay.classList.remove('site-lb-zoom');
      zoomBtn.setAttribute('aria-pressed', 'false');
      overlay.scrollTop = 0;
      imgEl.src = it.href;
      imgEl.alt = it.alt;
      captionEl.textContent = it.caption || it.alt;
      counterEl.textContent = (idx + 1) + ' / ' + n;
      if (n > 1) {
        preload(items[(idx + 1) % n].href);
        preload(items[(idx + n - 1) % n].href);
      }
    }

    function open(i, trigger) {
      if (!items.length || !overlay) return;
      lastFocus = trigger || null;
      show(i);
      prevBodyOverflow = doc.body.style.overflow;
      prevHtmlOverflow = doc.documentElement.style.overflow;
      doc.body.style.overflow = 'hidden';
      doc.documentElement.style.overflow = 'hidden';
      overlay.hidden = false;
      void overlay.offsetWidth;
      overlay.classList.add('site-lb-show');
      closeBtn.focus();
    }

    function close() {
      if (!overlay || overlay.hidden) return;
      overlay.classList.remove('site-lb-show');
      overlay.classList.remove('site-lb-zoom');
      zoomBtn.setAttribute('aria-pressed', 'false');
      overlay.hidden = true;
      doc.body.style.overflow = prevBodyOverflow;
      doc.documentElement.style.overflow = prevHtmlOverflow;
      var f = lastFocus;
      lastFocus = null;
      if (f && typeof f.focus === 'function') f.focus();
    }

    function onKey(e) {
      if (!overlay || overlay.hidden) return;
      var k = e.key;
      if (k === 'Escape' || k === 'Esc') {
        e.preventDefault();
        close();
      } else if (k === 'ArrowLeft') {
        e.preventDefault();
        show(idx - 1);
      } else if (k === 'ArrowRight') {
        e.preventDefault();
        show(idx + 1);
      } else if ((k === 'z' || k === 'Z' || k === '+' || k === '=') && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        toggleZoom();
      } else if (k === 'Tab') {
        var f = [];
        each([zoomBtn, closeBtn, prevBtn, nextBtn], function (b) { if (!b.hidden) f.push(b); });
        if (!f.length) return;
        var first = f[0];
        var last = f[f.length - 1];
        var active = doc.activeElement;
        if (!overlay.contains(active)) {
          e.preventDefault();
          first.focus();
        } else if (e.shiftKey && active === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && active === last) {
          e.preventDefault();
          first.focus();
        }
      }
    }

    function bindSwipe() {
      var sx = 0, sy = 0, tracking = false;
      overlay.addEventListener('touchstart', function (e) {
        if (e.touches.length !== 1 || isZoomed()) { tracking = false; return; }
        sx = e.touches[0].clientX;
        sy = e.touches[0].clientY;
        tracking = true;
      }, { passive: true });
      overlay.addEventListener('touchend', function (e) {
        if (!tracking || !e.changedTouches.length) { tracking = false; return; }
        tracking = false;
        var dx = e.changedTouches[0].clientX - sx;
        var dy = e.changedTouches[0].clientY - sy;
        if (Math.abs(dx) < 40 || Math.abs(dx) <= Math.abs(dy)) return;
        show(dx < 0 ? idx + 1 : idx - 1);
      }, { passive: true });
    }

    function bindHashDeepLink() {
      var openNow = false;
      try {
        var qs = new URLSearchParams(window.location.search);
        if (qs.get('carousel') === '1' || qs.get('carrousel') === '1') openNow = true;
      } catch (err) { openNow = false; }
      if (openNow && items.length) open(0, null);
    }

    function bind() {
      each(items, function (it, i) {
        it.anchor.addEventListener('click', function (e) {
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
          e.preventDefault();
          open(i, it.anchor);
        });
      });
      each(doc.querySelectorAll('[data-site-carousel-open]'), function (btn) {
        btn.addEventListener('click', function () { open(0, btn); });
      });
    }

    items = collect();
    if (items.length < 1) return;
    build();
    if (items.length < 2) { prevBtn.hidden = true; nextBtn.hidden = true; }
    bind();
  }

  /* ------------------------------------------------------------------ */
  /* 3. Hero carousel de l'accueil                                       */
  /* ------------------------------------------------------------------ */
  function initHero() {
    var hero = doc.querySelector('[data-site-hero]');
    if (!hero) return;
    var slides = hero.querySelectorAll('.site-hero-slide');
    if (slides.length < 2) return;
    var dots = hero.querySelectorAll('.site-hero-dot');
    var prev = hero.querySelector('.site-hero-prev');
    var next = hero.querySelector('.site-hero-next');
    var num = hero.querySelector('.site-hero-num');
    var cur = 0;
    var timer = null;
    var DELAY = 6000;
    var reduce = false;
    try { reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { reduce = false; }

    function show(i) {
      cur = ((i % slides.length) + slides.length) % slides.length;
      each(slides, function (s, k) { s.classList.toggle('actif', k === cur); });
      each(dots, function (d, k) {
        d.setAttribute('aria-current', k === cur ? 'true' : 'false');
      });
      if (num) num.textContent = (cur + 1) + ' / ' + slides.length;
    }

    function stop() {
      if (timer) { window.clearInterval(timer); timer = null; }
    }

    function start() {
      if (reduce || timer) return;
      timer = window.setInterval(function () { show(cur + 1); }, DELAY);
    }

    if (prev) prev.addEventListener('click', function () { show(cur - 1); start(); });
    if (next) next.addEventListener('click', function () { show(cur + 1); start(); });
    each(dots, function (d, k) {
      d.addEventListener('click', function () { show(k); start(); });
    });
    hero.addEventListener('mouseenter', stop);
    hero.addEventListener('mouseleave', start);
    hero.addEventListener('focusin', stop);
    hero.addEventListener('focusout', function (e) {
      if (!hero.contains(e.relatedTarget)) start();
    });
    hero.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') { e.preventDefault(); show(cur - 1); start(); }
      if (e.key === 'ArrowRight') { e.preventDefault(); show(cur + 1); start(); }
    });

    var sx = 0, sy = 0, tracking = false;
    hero.addEventListener('touchstart', function (e) {
      if (e.touches.length !== 1) { tracking = false; return; }
      sx = e.touches[0].clientX; sy = e.touches[0].clientY; tracking = true;
    }, { passive: true });
    hero.addEventListener('touchend', function (e) {
      if (!tracking || !e.changedTouches.length) { tracking = false; return; }
      tracking = false;
      var dx = e.changedTouches[0].clientX - sx;
      var dy = e.changedTouches[0].clientY - sy;
      if (Math.abs(dx) < 40 || Math.abs(dx) <= Math.abs(dy)) return;
      show(dx < 0 ? cur + 1 : cur - 1); start();
    }, { passive: true });

    show(0);
    start();
  }

  /* ------------------------------------------------------------------ */
  /* 4. Filtres et recherche du portail                                  */
  /* ------------------------------------------------------------------ */
  function initFiltres() {
    var grid = doc.querySelector('[data-site-grille]');
    if (!grid) return;
    var cards = grid.querySelectorAll('.site-carte');
    var qInput = doc.getElementById('site-q');
    var qNav = doc.getElementById('site-q-nav');
    var countEl = doc.getElementById('site-count');
    var videEl = doc.getElementById('site-vide');
    var resetBtn = doc.getElementById('site-reset');
    var catChips = doc.querySelectorAll('[data-filtre-cat]');
    var statutChips = doc.querySelectorAll('[data-filtre-statut]');
    var actives = doc.getElementById('groupe-actives');
    var anciennes = doc.getElementById('bloc-anciennes');
    var grilleAnciennes = doc.getElementById('grille-anciennes');
    var groupeAnciennesTitre = doc.getElementById('groupe-anciennes-titre');
    var form = doc.getElementById('site-form-recherche');

    var state = { cat: 'tous', statut: 'tous', q: '' };

    function readUrl() {
      try {
        var qs = new URLSearchParams(window.location.search);
        if (qs.get('q')) state.q = qs.get('q');
        if (qs.get('cat')) state.cat = qs.get('cat');
        if (qs.get('statut')) state.statut = qs.get('statut');
      } catch (e) { /* URLSearchParams absent : filtres par défaut */ }
    }

    function norm(s) {
      s = String(s || '').toLowerCase();
      try { s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, ''); } catch (e) { /* pas de normalize */ }
      return s;
    }

    function syncChips() {
      each(catChips, function (c) {
        c.setAttribute('aria-pressed', c.getAttribute('data-filtre-cat') === state.cat ? 'true' : 'false');
      });
      each(statutChips, function (c) {
        c.setAttribute('aria-pressed', c.getAttribute('data-filtre-statut') === state.statut ? 'true' : 'false');
      });
      if (qInput && qInput.value !== state.q) qInput.value = state.q;
      if (qNav && qNav.value !== state.q) qNav.value = state.q;
    }

    function apply() {
      var tokens = norm(state.q).split(/\s+/).filter(function (t) { return t.length > 0; });
      var visible = 0;
      var visActives = 0;
      var visAnciennes = 0;
      each(cards, function (card) {
        var ok = true;
        if (state.cat !== 'tous' && card.getAttribute('data-cat') !== state.cat) ok = false;
        if (ok && state.statut !== 'tous' && card.getAttribute('data-statut') !== state.statut) ok = false;
        if (ok && tokens.length) {
          var hay = card.getAttribute('data-recherche') || '';
          for (var i = 0; i < tokens.length; i++) {
            if (hay.indexOf(tokens[i]) === -1) { ok = false; break; }
          }
        }
        card.hidden = !ok;
        if (ok) {
          visible++;
          if (card.getAttribute('data-groupe') === 'actives') visActives++;
          else visAnciennes++;
        }
      });
      if (actives) actives.hidden = visActives === 0;
      if (anciennes) {
        anciennes.hidden = visAnciennes === 0;
        if (groupeAnciennesTitre) groupeAnciennesTitre.hidden = visAnciennes === 0;
        var forceOpen = (state.statut === 'perime' || state.statut === 'archive' || state.cat === 'archives');
        if (forceOpen && visAnciennes > 0) anciennes.open = true;
        if (visAnciennes > 0) {
          var nA = anciennes.querySelectorAll('.site-carte').length;
          var _c = anciennes.querySelector('.site-anciennes-compte');
          if (_c) _c.textContent = visAnciennes + ' / ' + nA;
        }
      }
      if (countEl) countEl.textContent = visible + ' galerie' + (visible > 1 ? 's' : '') + ' affichée' + (visible > 1 ? 's' : '');
      if (videEl) videEl.hidden = visible !== 0;
      syncChips();
    }

    function updateUrl() {
      try {
        var qs = new URLSearchParams();
        if (state.q) qs.set('q', state.q);
        if (state.cat !== 'tous') qs.set('cat', state.cat);
        if (state.statut !== 'tous') qs.set('statut', state.statut);
        var s = qs.toString();
        var url = window.location.pathname + (s ? '?' + s : '') + (window.location.hash || '');
        window.history.replaceState(null, '', url);
      } catch (e) { /* historique indisponible */ }
    }

    each(catChips, function (c) {
      c.addEventListener('click', function () {
        var v = c.getAttribute('data-filtre-cat');
        state.cat = (state.cat === v && v !== 'tous') ? 'tous' : v;
        apply(); updateUrl();
      });
    });
    each(statutChips, function (c) {
      c.addEventListener('click', function () {
        var v = c.getAttribute('data-filtre-statut');
        state.statut = (state.statut === v && v !== 'tous') ? 'tous' : v;
        apply(); updateUrl();
      });
    });
    function onSearchInput(src) {
      state.q = src.value;
      if (qInput && src !== qInput) qInput.value = src.value;
      if (qNav && src !== qNav) qNav.value = src.value;
      apply(); updateUrl();
    }
    if (qInput) {
      qInput.addEventListener('input', function () { onSearchInput(qInput); });
    }
    if (qNav) {
      qNav.addEventListener('input', function () { onSearchInput(qNav); });
    }
    if (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        if (qInput) state.q = qInput.value;
        apply(); updateUrl();
        var target = doc.getElementById('galeries');
        if (target && target.scrollIntoView) target.scrollIntoView();
      });
    }
    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        state.cat = 'tous'; state.statut = 'tous'; state.q = '';
        apply(); updateUrl();
        if (qInput) qInput.focus();
      });
    }

    function applyHash() {
      var h = window.location.hash || '';
      var m = /^#cat-([a-z0-9-]+)$/.exec(h);
      if (!m) return;
      var found = false;
      each(catChips, function (c) {
        if (c.getAttribute('data-filtre-cat') === m[1]) found = true;
      });
      if (!found) return;
      state.cat = m[1];
      apply();
      var target = doc.getElementById('galeries');
      if (target && target.scrollIntoView) target.scrollIntoView();
    }

    readUrl();
    apply();
    applyHash();
    window.addEventListener('hashchange', applyHash);
  }

  ready(function () {
    initNav();
    initHero();
    initFiltres();
    initLightbox();
  });
})();
