/* Tideworn — Galerie v3 « Assets 2026 » : module unique.
   Lit manifest.json (fetch relatif), rend les sections, les filtres, les icônes
   pouvoirs/classes et une visionneuse accessible au clavier.
   Rendu par createElement/textContent uniquement, aucune URL externe, aucun code dynamique. */
(function () {
  'use strict';

  var doc = document;
  var state = {
    manifest: null,
    items: [],
    sections: [],
    lb: null,
    lbIndex: 0,
    lastFocus: null
  };

  function el(tag, cls, text) {
    var node = doc.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function humanize(nom) {
    var s = String(nom || '').replace(/_/g, ' ').replace(/\s+/g, ' ').trim();
    if (!s) return '';
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  function safeSrc(src) {
    var v = String(src || '').trim();
    if (!v) return null;
    if (/^[a-z][a-z0-9+.-]*:/i.test(v)) return null;
    if (v.charAt(0) === '/' || v.charAt(0) === '\\') return null;
    if (v.indexOf('..') === 0 && v.indexOf('../') !== 0) return null;
    return v;
  }

  function addItem(src, alt, caption) {
    var safe = safeSrc(src);
    if (!safe) return -1;
    state.items.push({ src: safe, alt: alt || caption || '', caption: caption || alt || '' });
    return state.items.length - 1;
  }

  /* ---------------- Visionneuse ---------------- */

  function makeBtn(cls, label, glyph) {
    var b = el('button', 'a26-lb-btn ' + cls);
    b.type = 'button';
    b.setAttribute('aria-label', label);
    if (glyph) {
      var s = el('span', null, glyph);
      s.setAttribute('aria-hidden', 'true');
      b.appendChild(s);
    }
    return b;
  }

  function buildLightbox() {
    var overlay = el('div', 'a26-lb');
    overlay.id = 'a26-lightbox';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', "Visionneuse d'images");
    overlay.hidden = true;

    var closeBtn = makeBtn('a26-lb-close', 'Fermer la visionneuse (Échap)', '\u00D7');
    var prevBtn = makeBtn('a26-lb-prev', 'Image précédente (flèche gauche)', '\u2039');
    var nextBtn = makeBtn('a26-lb-next', 'Image suivante (flèche droite)', '\u203A');

    var img = el('img', 'a26-lb-img');
    img.alt = '';
    img.decoding = 'async';
    img.setAttribute('draggable', 'false');

    var bar = el('div', 'a26-lb-bar');
    var caption = el('p', 'a26-lb-caption');
    caption.id = 'a26-lb-caption';
    var counter = el('p', 'a26-lb-counter');
    counter.setAttribute('aria-live', 'polite');
    bar.appendChild(caption);
    bar.appendChild(counter);

    overlay.appendChild(closeBtn);
    overlay.appendChild(prevBtn);
    overlay.appendChild(img);
    overlay.appendChild(nextBtn);
    overlay.appendChild(bar);
    doc.body.appendChild(overlay);

    state.lb = { overlay: overlay, img: img, caption: caption, counter: counter, closeBtn: closeBtn, prevBtn: prevBtn, nextBtn: nextBtn };

    closeBtn.addEventListener('click', closeLightbox);
    prevBtn.addEventListener('click', function () { showItem(state.lbIndex - 1); });
    nextBtn.addEventListener('click', function () { showItem(state.lbIndex + 1); });
    overlay.addEventListener('click', function (e) {
      if (e.target === overlay) closeLightbox();
    });
    doc.addEventListener('keydown', onKey);
  }

  function showItem(i) {
    var lb = state.lb;
    var n = state.items.length;
    if (!lb || !n) return;
    state.lbIndex = ((i % n) + n) % n;
    var it = state.items[state.lbIndex];
    lb.img.src = it.src;
    lb.img.alt = it.alt;
    lb.caption.textContent = it.caption;
    lb.counter.textContent = (state.lbIndex + 1) + ' / ' + n;
    lb.prevBtn.hidden = n < 2;
    lb.nextBtn.hidden = n < 2;
  }

  function openLightbox(i, trigger) {
    if (!state.items.length) return;
    if (!state.lb) buildLightbox();
    state.lastFocus = trigger || null;
    showItem(i);
    doc.body.style.overflow = 'hidden';
    doc.documentElement.style.overflow = 'hidden';
    state.lb.overlay.hidden = false;
    state.lb.closeBtn.focus();
  }

  function closeLightbox() {
    var lb = state.lb;
    if (!lb || lb.overlay.hidden) return;
    lb.overlay.hidden = true;
    lb.img.removeAttribute('src');
    doc.body.style.overflow = '';
    doc.documentElement.style.overflow = '';
    var f = state.lastFocus;
    state.lastFocus = null;
    if (f && typeof f.focus === 'function') f.focus();
  }

  function onKey(e) {
    var lb = state.lb;
    if (!lb || lb.overlay.hidden) return;
    var k = e.key;
    if (k === 'Escape' || k === 'Esc') {
      e.preventDefault();
      closeLightbox();
    } else if (k === 'ArrowLeft') {
      e.preventDefault();
      showItem(state.lbIndex - 1);
    } else if (k === 'ArrowRight') {
      e.preventDefault();
      showItem(state.lbIndex + 1);
    } else if (k === 'Tab') {
      var f = [lb.closeBtn, lb.prevBtn, lb.nextBtn].filter(function (b) { return !b.hidden; });
      if (!f.length) return;
      var first = f[0];
      var last = f[f.length - 1];
      var active = doc.activeElement;
      if (!lb.overlay.contains(active)) {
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

  /* ---------------- Rendu ---------------- */

  function renderMeta(m) {
    var meta = doc.getElementById('a26-meta');
    if (!meta) return;
    meta.textContent = '';
    meta.appendChild(doc.createTextNode('Version '));
    meta.appendChild(el('strong', null, m.version || 'v3'));
    meta.appendChild(doc.createTextNode(' · build '));
    meta.appendChild(el('strong', null, m.build != null ? m.build : '—'));
    meta.appendChild(doc.createTextNode(' · statut : '));
    meta.appendChild(el('strong', null, m.statut || '—'));
    meta.appendChild(doc.createTextNode(' · mise à jour : '));
    meta.appendChild(el('strong', null, m.miseAJour || '—'));
    var totalCaptures = 0;
    var secs = Array.isArray(m.sections) ? m.sections : [];
    secs.forEach(function (s) { totalCaptures += Array.isArray(s.captures) ? s.captures.length : 0; });
    meta.appendChild(doc.createTextNode(' · captures : '));
    meta.appendChild(el('strong', null, totalCaptures));
  }

  function renderFilters(sections) {
    var nav = doc.getElementById('a26-filtres');
    if (!nav) return;
    nav.textContent = '';
    var defs = [{ id: 'toutes', titre: 'Toutes' }].concat(sections.map(function (s) {
      return { id: s.id, titre: s.titre || s.id };
    }));
    defs.forEach(function (d, idx) {
      var b = el('button', 'a26-filtre', d.titre);
      b.type = 'button';
      b.setAttribute('data-filtre', d.id);
      b.setAttribute('aria-pressed', idx === 0 ? 'true' : 'false');
      b.addEventListener('click', function () {
        applyFilter(d.id);
        var all = nav.querySelectorAll('.a26-filtre');
        for (var i = 0; i < all.length; i++) {
          all[i].setAttribute('aria-pressed', all[i] === b ? 'true' : 'false');
        }
      });
      nav.appendChild(b);
    });
    nav.hidden = false;
  }

  function applyFilter(id) {
    state.sections.forEach(function (sec) {
      var show = id === 'toutes' || sec.id === id;
      sec.node.hidden = !show;
    });
  }

  function renderSections(m) {
    var root = doc.getElementById('a26-sections');
    if (!root) return;
    root.textContent = '';
    state.sections = [];
    var sections = Array.isArray(m.sections) ? m.sections : [];
    sections.forEach(function (s) {
      var id = String(s.id || '');
      var node = el('section', 'a26-section');
      node.id = 'section-' + id;
      node.setAttribute('aria-labelledby', 'titre-' + id);

      var entete = el('div', 'a26-section-entete');
      var h2 = el('h2', null, s.titre || id);
      h2.id = 'titre-' + id;
      entete.appendChild(h2);
      var lotTxt = s.lot != null ? String(s.lot) : '?';
      var badge = el('span', 'a26-badge ' + (s.statut === 'integre' ? 'a26-badge-ok' : 'a26-badge-attente'),
        s.statut === 'integre' ? ('Lot ' + lotTxt + ' intégré') : ('En attente — lot ' + lotTxt));
      entete.appendChild(badge);
      node.appendChild(entete);

      if (s.description) node.appendChild(el('p', 'a26-lead', s.description));

      var captures = Array.isArray(s.captures) ? s.captures : [];
      var src = el('p', 'a26-section-source');
      src.appendChild(doc.createTextNode('Source : '));
      src.appendChild(el('code', null, s.source || '—'));
      if (s.lot != null) src.appendChild(doc.createTextNode(' · lot ' + s.lot));
      src.appendChild(doc.createTextNode(' · ' + captures.length + (captures.length > 1 ? ' captures' : ' capture')));
      node.appendChild(src);

      if (!captures.length) {
        var att = el('p', 'a26-attente');
        att.appendChild(el('strong', null, 'Captures en attente'));
        att.appendChild(doc.createTextNode(' — lot ' + (s.lot != null ? s.lot : '?') + ' (captures définitives à intégrer en phase B).'));
        node.appendChild(att);
      } else {
        var ul = el('ul', 'a26-grille');
        captures.forEach(function (c) {
          var fichier = c && c.fichier ? String(c.fichier) : '';
          var legende = c && c.legende ? String(c.legende) : fichier;
          var alt = c && c.alt ? String(c.alt) : legende;
          var idx = addItem(fichier, alt, legende);
          if (idx < 0) return;
          var li = el('li');
          var btn = el('button', 'a26-carte');
          btn.type = 'button';
          btn.setAttribute('aria-label', 'Agrandir : ' + legende);
          var img = el('img');
          img.src = state.items[idx].src;
          img.alt = alt;
          img.loading = 'lazy';
          img.decoding = 'async';
          var corps = el('div', 'a26-carte-corps');
          corps.appendChild(el('h3', null, legende));
          btn.appendChild(img);
          btn.appendChild(corps);
          btn.addEventListener('click', function () { openLightbox(idx, btn); });
          li.appendChild(btn);
          ul.appendChild(li);
        });
        node.appendChild(ul);
      }

      root.appendChild(node);
      state.sections.push({ id: id, node: node });
    });
    renderFilters(sections);
  }

  function renderIconGroup(container, titre, list) {
    var items = Array.isArray(list) ? list : [];
    if (!items.length) return;
    container.appendChild(el('h3', 'a26-sous-titre', titre + ' (' + items.length + ')'));
    var ul = el('ul', 'a26-grille-icones');
    items.forEach(function (p) {
      var nom = p && p.nom ? String(p.nom) : '';
      var libelle = p && p.libelle ? String(p.libelle) : humanize(nom);
      var idx = addItem(p && p.image, libelle, libelle + ' (' + nom + ')');
      if (idx < 0) return;
      var li = el('li');
      var btn = el('button', 'a26-icone');
      btn.type = 'button';
      btn.setAttribute('aria-label', 'Agrandir : ' + libelle);
      var img = el('img');
      img.src = state.items[idx].src;
      img.alt = libelle;
      img.width = 96;
      img.height = 96;
      img.loading = 'lazy';
      img.decoding = 'async';
      btn.appendChild(img);
      btn.appendChild(el('span', null, libelle));
      btn.addEventListener('click', function () { openLightbox(idx, btn); });
      li.appendChild(btn);
      ul.appendChild(li);
    });
    container.appendChild(ul);
  }

  function renderIcons(m) {
    var container = doc.getElementById('a26-pouvoirs-grille');
    if (!container) return;
    container.textContent = '';
    renderIconGroup(container, 'Pouvoirs', m.pouvoirs);
    renderIconGroup(container, 'Classes', m.classes);
  }

  function renderError(err) {
    var root = doc.getElementById('a26-sections');
    if (!root) return;
    root.textContent = '';
    var box = el('p', 'a26-encadre');
    box.appendChild(el('strong', null, 'Manifeste illisible'));
    box.appendChild(doc.createTextNode(' : impossible de charger manifest.json (' + (err && err.message ? err.message : 'erreur inconnue') + ').'));
    root.appendChild(box);
  }

  function render(m) {
    renderMeta(m);
    renderSections(m);
    renderIcons(m);
  }

  function init() {
    if (!doc.getElementById('a26-sections')) return;
    if (typeof fetch !== 'function') {
      renderError(new Error('fetch indisponible'));
      return;
    }
    fetch('manifest.json', { cache: 'no-cache' })
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })
      .then(function (m) {
        state.manifest = m;
        render(m);
      })
      .catch(renderError);
  }

  if (doc.readyState === 'loading') {
    doc.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
