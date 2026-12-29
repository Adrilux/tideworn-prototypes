/* apercus.js — aperçus animés Canvas 2D des 6 effets 3D (page Sorts).
   Textures réelles locales (textures/*.png, copie de effets-3d-generalises/textures/)
   et paramètres identiques à params.json (copie locale sorts/params.json) pour la
   boule de feu et le météore ; palettes et stades des fiches de la page pour le
   rocher, l'onde de choc, l'éclair et le cristal.
   Une seule boucle requestAnimationFrame partagée, pause hors viewport
   (IntersectionObserver), DPR ≤ 2, prefers-reduced-motion → image fixe (poster),
   Canvas indisponible → poster. Badge : aperçu animé généré à partir des textures
   réelles — pas une capture en jeu.
   Aucune URL externe, aucun eval, aucun innerHTML, aucun fetch, aucun stockage. */
(function () {
  'use strict';

  var doc = document;
  var blocs = doc.querySelectorAll('.apercu[data-apercu]');
  if (!blocs.length) return;

  var W = 640;
  var H = 360;
  var TEXTURES = ['anneau_impact', 'braise', 'flamme_bord', 'flamme_coeur', 'halo', 'lueur_sol', 'roche_ardoise', 'roche_gres'];

  var PARAMS = {
    effet_boule_de_feu: {
      stades: {
        primaire: { dureeTicks: 30, boucleTicks: 12, fonduEntreeTicks: 3, fonduSortieTicks: 3, libelle: 'vol' },
        impact: { dureeTicks: 12, fonduEntreeTicks: 2, fonduSortieTicks: 4, libelle: 'impact' }
      },
      varianteDefaut: 'trident',
      variantes: {
        trident: { bord: '#E03612', bordClair: '#FF6A14', coeur: '#F5A623', coeurChaud: '#FFD24A', blanc: '#FFE28A', eclat: '#FFB020', lueur: '#F08A18', volume: '#FF9A1F' },
        focalisateur: { bord: '#0A5AA8', bordClair: '#1E86D8', coeur: '#1680D0', coeurChaud: '#9AD8FF', blanc: '#CFEFFF', eclat: '#4FB6F0', lueur: '#1880D0', volume: '#106FBE' }
      },
      quads: { primaire: 200, impact: 109, maxParInstance: 250 },
      braises: {
        primaire: { nombre: 14, graine: 4111, vieMinTicks: 8, vieMaxTicks: 15, tailleMin: 0.09, tailleMax: 0.18, alpha: 0.85, rayon: 0.34 },
        impact: { nombre: 22, graine: 4217, vieMinTicks: 5, vieMaxTicks: 11, tailleMin: 0.09, tailleMax: 0.22, alpha: 0.68, rayon: 0.18 }
      },
      lueurs: { impact: { alpha: 0.34, largeur: 3.2, hauteur: 3.2, debutTick: 0, dureeTicks: 12 } }
    },
    effet_meteore: {
      stades: {
        primaire: { dureeTicks: 28, chuteTicks: 22, debutImpactTick: 22, boucleTicks: 12, fonduEntreeTicks: 3, fonduSortieTicks: 4, hauteurChute: 2.25, libelle: 'chute' }
      },
      varianteDefaut: 'arcaniste',
      variantes: {
        arcaniste: { bord: '#5B3FE0', bordClair: '#7A5CFF', coeur: '#7E66FF', coeurChaud: '#C8B8FF', blanc: '#E8E0FF', eclat: '#8A70FF', lueur: '#6A4CE8', volume: '#5B3FE0' }
      },
      quads: { primaire: 248, maxParInstance: 250 },
      braises: {
        primaire: [
          { nombre: 12, graine: 4331, vieMinTicks: 6, vieMaxTicks: 13, tailleMin: 0.12, tailleMax: 0.22, alpha: 0.85, rayon: 0.6 },
          { nombre: 18, graine: 4441, vieMinTicks: 3, vieMaxTicks: 6, tailleMin: 0.12, tailleMax: 0.26, alpha: 0.68, rayon: 0.34 }
        ]
      },
      lueurs: { primaire: { alpha: 0.34, largeur: 3.4, hauteur: 3.4, debutTick: 22, dureeTicks: 6 } }
    }
  };

  var EFFETS = {
    'boule-de-feu': { duree: 42, pause: 12, dessiner: dessinerBouleDeFeu },
    'meteore': { duree: 28, pause: 14, dessiner: dessinerMeteore },
    'rocher': { duree: 120, pause: 0, dessiner: dessinerRocher },
    'onde-de-choc': { duree: 20, pause: 10, dessiner: dessinerOndeDeChoc },
    'eclair': { duree: 20, pause: 8, dessiner: dessinerEclair },
    'cristal': { duree: 24, pause: 10, dessiner: dessinerCristal }
  };

  var images = {};
  var teintes = {};
  var etats = [];
  var rafId = 0;
  var dernier = 0;
  var reduit = false;
  try {
    reduit = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  } catch (e) {
    reduit = false;
  }

  function graine(n) {
    var s = n >>> 0;
    return function () {
      s = (s + 0x6D2B79F5) >>> 0;
      var t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function fr(n, dec) {
    return Number(n).toFixed(dec).replace('.', ',');
  }

  function teinter(nom, couleur) {
    var cle = nom + '|' + couleur;
    if (teintes[cle]) return teintes[cle];
    var img = images[nom];
    if (!img) return null;
    var c = doc.createElement('canvas');
    c.width = img.naturalWidth || img.width || 256;
    c.height = img.naturalHeight || img.height || 256;
    var g = c.getContext('2d');
    if (!g) return null;
    g.drawImage(img, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = couleur;
    g.fillRect(0, 0, c.width, c.height);
    teintes[cle] = c;
    return c;
  }

  function sprite(g, nom, couleur, x, y, w, h, alpha, rotation) {
    var c = teinter(nom, couleur);
    if (!c) return;
    g.save();
    g.globalAlpha = Math.max(0, Math.min(1, alpha));
    g.globalCompositeOperation = 'lighter';
    g.translate(x, y);
    if (rotation) g.rotate(rotation);
    g.drawImage(c, -w / 2, -h / 2, w, h);
    g.restore();
  }

  function roche(g, nom, x, y, w, h, rotation, alpha, graineR) {
    var img = images[nom];
    if (!img) return;
    var rnd = graine(graineR);
    g.save();
    g.globalAlpha = Math.max(0, Math.min(1, alpha));
    g.translate(x, y);
    g.rotate(rotation);
    g.beginPath();
    var n = 7;
    for (var i = 0; i < n; i++) {
      var a = (i / n) * Math.PI * 2;
      var r = 0.78 + rnd() * 0.3;
      var px = Math.cos(a) * (w / 2) * r;
      var py = Math.sin(a) * (h / 2) * r;
      if (i === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.closePath();
    g.clip();
    g.drawImage(img, -w / 2, -h / 2, w, h);
    g.restore();
  }

  function fond(g) {
    g.save();
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
    var grad = g.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#07100e');
    grad.addColorStop(0.62, '#0b1714');
    grad.addColorStop(1, '#050a09');
    g.fillStyle = grad;
    g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(127, 214, 164, 0.12)';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(0, 268);
    g.lineTo(W, 268);
    g.stroke();
    g.restore();
  }

  function trainee(g, x, y, nombre, graineBase, t, couleur, alpha) {
    var rnd = graine(graineBase);
    for (var k = 0; k < nombre; k++) {
      var phase = ((t * 0.06 + k / nombre) % 1 + 1) % 1;
      var jx = (rnd() - 0.5) * 34;
      var jy = (rnd() - 0.5) * 34;
      var taille = 7 + rnd() * 8;
      sprite(g, 'braise', couleur, x - 24 - phase * 110 + jx, y + jy + phase * 14, taille, taille, alpha * (1 - phase), 0);
    }
  }

  function gerbe(g, x, y, nombre, graineBase, q, etalement, taille, couleur, alpha) {
    var rnd = graine(graineBase);
    for (var k = 0; k < nombre; k++) {
      var ang = (k / nombre) * Math.PI * 2 + rnd() * 0.6;
      var vit = 0.5 + rnd() * 0.8;
      var dist = etalement * vit * q;
      var px = x + Math.cos(ang) * dist;
      var py = y + Math.sin(ang) * dist * 0.62 + 26 * q * q;
      var tailleK = taille * (0.5 + rnd() * 0.8);
      sprite(g, 'braise', couleur, px, py, tailleK, tailleK, alpha * (1 - q), 0);
    }
  }

  function arc(g, x1, y1, x2, y2, graineArc, amplitude, alpha) {
    var rnd = graine(graineArc);
    var n = 8;
    var pts = [];
    var dx = x2 - x1;
    var dy = y2 - y1;
    var len = Math.sqrt(dx * dx + dy * dy) || 1;
    var nx = -dy / len;
    var ny = dx / len;
    for (var i = 0; i <= n; i++) {
      var p = i / n;
      var off = (i === 0 || i === n) ? 0 : (rnd() - 0.5) * 2 * amplitude;
      pts.push([x1 + dx * p + nx * off, y1 + dy * p + ny * off]);
    }
    var passes = [
      ['#1E86D8', 7, 0.45],
      ['#5CC8FF', 4, 0.75],
      ['#9AD8FF', 2.2, 0.95],
      ['#FFFFFF', 1, 0.9]
    ];
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (var k = 0; k < passes.length; k++) {
      g.strokeStyle = passes[k][0];
      g.lineWidth = passes[k][1];
      g.globalAlpha = Math.max(0, Math.min(1, alpha * passes[k][2]));
      g.beginPath();
      g.moveTo(pts[0][0], pts[0][1]);
      for (var j = 1; j < pts.length; j++) g.lineTo(pts[j][0], pts[j][1]);
      g.stroke();
    }
    g.restore();
  }

  function cristal(g, x, baseY, largeur, hauteur, couleurs, alpha) {
    var sommet = baseY - hauteur;
    var milieu = baseY - hauteur * 0.42;
    g.save();
    g.globalAlpha = Math.max(0, Math.min(1, alpha));
    var grad = g.createLinearGradient(0, baseY, 0, sommet);
    grad.addColorStop(0, couleurs.bord);
    grad.addColorStop(0.55, couleurs.coeur);
    grad.addColorStop(1, couleurs.blanc);
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(x, sommet);
    g.lineTo(x + largeur / 2, milieu);
    g.lineTo(x + largeur * 0.32, baseY);
    g.lineTo(x - largeur * 0.32, baseY);
    g.lineTo(x - largeur / 2, milieu);
    g.closePath();
    g.fill();
    g.strokeStyle = couleurs.bordClair;
    g.lineWidth = 1.5;
    g.stroke();
    g.strokeStyle = couleurs.blanc;
    g.globalAlpha = Math.max(0, Math.min(1, alpha * 0.7));
    g.beginPath();
    g.moveTo(x, sommet);
    g.lineTo(x, baseY);
    g.stroke();
    g.restore();
  }

  function dessinerBouleDeFeu(g, t) {
    fond(g);
    var v = PARAMS.effet_boule_de_feu.variantes.trident;
    var vol = PARAMS.effet_boule_de_feu.stades.primaire.dureeTicks;
    var impact = PARAMS.effet_boule_de_feu.stades.impact.dureeTicks;
    if (t < vol) {
      var p = t / vol;
      var x = 110 + 290 * p;
      var y = 200 - 42 * Math.sin(Math.PI * p);
      sprite(g, 'lueur_sol', v.lueur, x, 268, 150, 46, 0.32, 0);
      trainee(g, x, y, 14, 4111, t, v.eclat, 0.85);
      for (var k = 0; k < 12; k++) {
        var ang = (k / 12) * Math.PI * 2 + t * 0.12;
        var r = 16 + 5 * Math.sin(t * 0.5 + k);
        var fx = x + Math.cos(ang) * r;
        var fy = y + Math.sin(ang) * r;
        sprite(g, 'flamme_bord', v.bord, fx, fy, 26, 46, 0.55, ang + Math.PI / 2);
        sprite(g, 'flamme_coeur', v.coeur, fx, fy, 18, 34, 0.7, ang + Math.PI / 2);
      }
      sprite(g, 'halo', v.lueur, x, y, 120, 120, 0.55 + 0.08 * Math.sin(t * 0.8), 0);
      sprite(g, 'halo', v.coeurChaud, x, y, 52, 52, 0.9, 0);
      sprite(g, 'halo', v.blanc, x, y, 24, 24, 0.85, 0);
    } else if (t < vol + impact) {
      var q = (t - vol) / impact;
      var ix = 400;
      var iy = 200;
      sprite(g, 'lueur_sol', v.lueur, ix, 268, 260 * (0.6 + 0.6 * q), 84, 0.5 * (1 - q * 0.6), 0);
      sprite(g, 'anneau_impact', v.lueur, ix, 250, 70 + 280 * q, (70 + 280 * q) * 0.42, 0.9 * (1 - q), 0);
      for (var j = 0; j < 8; j++) {
        var a2 = (j / 8) * Math.PI * 2 + 0.3;
        var d2 = 22 + 76 * q;
        var tx = ix + Math.cos(a2) * d2;
        var ty = iy + Math.sin(a2) * d2 * 0.7;
        sprite(g, 'flamme_bord', v.bord, tx, ty, 30, 54, 0.6 * (1 - q * 0.7), a2 + Math.PI / 2);
        sprite(g, 'flamme_coeur', v.coeur, tx, ty, 20, 38, 0.75 * (1 - q * 0.7), a2 + Math.PI / 2);
      }
      gerbe(g, ix, iy, 22, 4217, q, 150, 14, v.eclat, 0.9);
      sprite(g, 'halo', v.blanc, ix, iy, 190 * (1 - q * 0.5), 190 * (1 - q * 0.5), 0.8 * (1 - q), 0);
    } else {
      var f = (t - vol - impact) / 12;
      sprite(g, 'lueur_sol', v.lueur, 400, 268, 180, 60, 0.22 * (1 - f), 0);
    }
  }

  function dessinerMeteore(g, t) {
    fond(g);
    var v = PARAMS.effet_meteore.variantes.arcaniste;
    var chute = PARAMS.effet_meteore.stades.primaire.chuteTicks;
    var impact = PARAMS.effet_meteore.stades.primaire.dureeTicks - chute;
    if (t < chute) {
      var p = t / chute;
      var x = 150 + 250 * p;
      var y = 40 + 200 * Math.pow(p, 1.5);
      sprite(g, 'lueur_sol', v.lueur, 400, 268, 150, 46, 0.2 + 0.25 * p, 0);
      for (var k = 0; k < 12; k++) {
        var b = k / 12;
        var tx = x - 8 - 34 * b;
        var ty = y - 16 - 58 * b;
        sprite(g, 'flamme_bord', v.bord, tx, ty, 30 - 12 * b, 52 - 20 * b, 0.5 * (1 - b), Math.PI * 0.75);
        sprite(g, 'flamme_coeur', v.coeurChaud, tx, ty, 20 - 8 * b, 36 - 14 * b, 0.65 * (1 - b), Math.PI * 0.75);
      }
      trainee(g, x, y, 12, 4331, t, v.eclat, 0.85);
      sprite(g, 'halo', v.lueur, x, y, 160, 160, 0.5, 0);
      roche(g, 'roche_ardoise', x, y, 76, 72, p * 2.4, 1, 4331);
      g.save();
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = 0.35;
      g.fillStyle = v.coeurChaud;
      g.beginPath();
      g.arc(x - 8, y - 8, 18, 0, Math.PI * 2);
      g.fill();
      g.restore();
    } else if (t < chute + impact) {
      var q = (t - chute) / impact;
      var ix = 400;
      var iy = 240;
      sprite(g, 'lueur_sol', v.lueur, ix, 268, 300, 92, 0.55 * (1 - q * 0.5), 0);
      sprite(g, 'anneau_impact', v.lueur, ix, 250, 90 + 300 * q, (90 + 300 * q) * 0.42, 0.9 * (1 - q * 0.8), 0);
      for (var j = 0; j < 4; j++) {
        var a2 = -Math.PI / 2 + (j - 1.5) * 0.42;
        var d2 = 26 + 64 * q;
        var tx2 = ix + Math.cos(a2) * d2;
        var ty2 = iy + Math.sin(a2) * d2;
        sprite(g, 'flamme_bord', v.bord, tx2, ty2, 30, 54, 0.6 * (1 - q * 0.7), a2 + Math.PI / 2);
        sprite(g, 'flamme_coeur', v.coeur, tx2, ty2, 20, 38, 0.75 * (1 - q * 0.7), a2 + Math.PI / 2);
      }
      gerbe(g, ix, iy, 18, 4441, q, 150, 15, v.eclat, 0.9);
      sprite(g, 'halo', v.blanc, ix, iy - 10, 230 * (1 - q * 0.4), 230 * (1 - q * 0.4), 0.85 * (1 - q), 0);
    } else {
      var f = (t - chute - impact) / 14;
      sprite(g, 'lueur_sol', v.lueur, 400, 268, 200, 64, 0.25 * (1 - f), 0);
    }
  }

  function dessinerRocher(g, t) {
    fond(g);
    var periode = 30;
    var total = 120;
    var local = t % total;
    var impulsion = Math.floor(local / periode);
    var lt = local - impulsion * periode;
    var phase = lt / periode;
    var nombre = 1 + (impulsion % 3);
    var rnd = graine(5100 + impulsion * 37);
    var positions = [];
    for (var k = 0; k < nombre; k++) {
      var ang = (k / nombre) * Math.PI * 2 + rnd() * 0.8;
      var dist = 40 + rnd() * 90;
      positions.push({
        x: 320 + Math.cos(ang) * dist,
        y: 250 + Math.sin(ang) * dist * 0.35,
        taille: 40 + rnd() * 18,
        rot: rnd() * Math.PI * 2,
        tex: rnd() < 0.5 ? 'roche_ardoise' : 'roche_gres'
      });
    }
    sprite(g, 'lueur_sol', '#6C82A0', 320, 262, 300, 96, 0.28 + 0.12 * Math.sin(phase * Math.PI), 0);
    for (var i = 0; i < positions.length; i++) {
      var p = positions[i];
      var montee = phase < 0.45 ? phase / 0.45 : (phase < 0.8 ? 1 - (phase - 0.45) / 0.35 : 0);
      var h = 96 * montee;
      var y = p.y - h;
      sprite(g, 'lueur_sol', '#6C82A0', p.x, p.y + 8, p.taille * 2.2, p.taille * 0.8, 0.3 * montee, 0);
      roche(g, p.tex, p.x, y, p.taille, p.taille * 0.92, p.rot + phase * 2.2, 1, 5100 + i);
      if (phase >= 0.8) {
        var q = (phase - 0.8) / 0.2;
        gerbe(g, p.x, p.y, 6, 5200 + i, q, 46, 10, '#C9A876', 0.8);
      }
    }
  }

  function dessinerOndeDeChoc(g, t) {
    fond(g);
    var duree = 20;
    var p = Math.min(1, t / duree);
    var e = 1 - Math.pow(1 - p, 2.2);
    var cx = 320;
    var cy = 244;
    var r = 26 + 240 * e;
    var alpha = 1 - p;
    sprite(g, 'lueur_sol', '#7AD8FF', cx, cy + 8, r * 2.3, r * 0.9, 0.32 * alpha, 0);
    sprite(g, 'anneau_impact', '#7AD8FF', cx, cy, r * 2, r * 0.78, 0.9 * alpha, 0);
    sprite(g, 'anneau_impact', '#1E86D8', cx, cy, r * 1.55, r * 0.6, 0.7 * alpha, 0);
    sprite(g, 'halo', '#E8F8FF', cx, cy - 10, 120 * (1 - p * 0.5), 120 * (1 - p * 0.5), 0.55 * alpha, 0);
    var rnd = graine(6100);
    for (var k = 0; k < 10; k++) {
      var ang = (k / 10) * Math.PI * 2 + rnd() * 0.5;
      var d = r * (0.85 + rnd() * 0.2);
      var px = cx + Math.cos(ang) * d;
      var py = cy + Math.sin(ang) * d * 0.38;
      var taille = 8 + rnd() * 8;
      sprite(g, 'braise', '#6C82A0', px, py, taille, taille, 0.7 * alpha, 0);
    }
  }

  function dessinerEclair(g, t) {
    fond(g);
    var frappe = 11;
    var duree = 20;
    var alpha = t < frappe ? 1 : Math.max(0, 1 - (t - frappe) / (duree - frappe));
    alpha *= 0.85 + 0.15 * Math.sin(t * 3.1);
    var noeuds = [[110, 96], [300, 140], [452, 208], [360, 300]];
    var graineBase = 2111 + Math.floor(t / 2) * 17;
    for (var i = 0; i < 3; i++) {
      arc(g, noeuds[i][0], noeuds[i][1], noeuds[i + 1][0], noeuds[i + 1][1], graineBase + i * 101, 26, alpha);
    }
    for (var j = 0; j < noeuds.length; j++) {
      var nx = noeuds[j][0];
      var ny = noeuds[j][1];
      sprite(g, 'halo', '#7AD8FF', nx, ny, 150, 150, 0.35 * alpha, 0);
      sprite(g, 'halo', '#CFEFFF', nx, ny, 84, 84, 0.6 * alpha, 0);
      sprite(g, 'halo', '#FFFFFF', nx, ny, 34, 34, 0.85 * alpha, 0);
    }
    var rnd = graine(4517);
    for (var k = 0; k < 10; k++) {
      var n = noeuds[k % noeuds.length];
      var ang = rnd() * Math.PI * 2;
      var d = 14 + rnd() * 46;
      var taille = 6 + rnd() * 8;
      sprite(g, 'braise', '#E8F8FF', n[0] + Math.cos(ang) * d, n[1] + Math.sin(ang) * d, taille, taille, 0.8 * alpha, 0);
    }
  }

  function dessinerCristal(g, t) {
    fond(g);
    var v = { bord: '#5B3FE0', bordClair: '#7E66FF', coeur: '#9A8CFF', coeurChaud: '#C8B8FF', blanc: '#F0ECFF', lueur: '#B8A8FF', eclat: '#E8E0FF' };
    var eruption = 18;
    var impulsion = 6;
    var p = Math.min(1, t / eruption);
    var e = 1 - Math.pow(1 - p, 2);
    var q = t > eruption ? Math.min(1, (t - eruption) / impulsion) : 0;
    var cx = 320;
    var cy = 262;
    sprite(g, 'lueur_sol', v.lueur, cx, cy, 240, 86, 0.35 + 0.1 * Math.sin(t * 0.5), 0);
    sprite(g, 'halo', v.lueur, cx, 200, 220, 220, 0.3 + 0.08 * Math.sin(t * 0.5), 0);
    g.save();
    g.strokeStyle = v.lueur;
    g.globalAlpha = 0.7 * (1 - q * 0.5);
    g.lineWidth = 2;
    g.beginPath();
    g.ellipse(cx, cy, 70 + 30 * e + 40 * q, (70 + 30 * e + 40 * q) * 0.36, 0, 0, Math.PI * 2);
    g.stroke();
    g.restore();
    var cristaux = [
      { x: 320, h: 112, l: 34 },
      { x: 262, h: 84, l: 28 },
      { x: 378, h: 88, l: 28 },
      { x: 292, h: 66, l: 24 },
      { x: 350, h: 70, l: 24 }
    ];
    var pulsation = 1 + 0.08 * Math.sin(q * Math.PI);
    for (var i = 0; i < cristaux.length; i++) {
      var c = cristaux[i];
      var h = c.h * e * pulsation;
      if (h < 2) continue;
      cristal(g, c.x, cy + (i > 0 ? 6 : 0), c.l, h, v, 0.95);
    }
    var rnd = graine(4621);
    for (var k = 0; k < 8; k++) {
      var ang = (k / 8) * Math.PI * 2 + rnd() * 0.6;
      var d = 40 + rnd() * 70 + 30 * q;
      var px = cx + Math.cos(ang) * d;
      var py = 210 + Math.sin(ang) * d * 0.5 - 30 * e;
      var taille = 7 + rnd() * 8;
      sprite(g, 'braise', v.eclat, px, py, taille, taille, 0.8 * (1 - q * 0.6), 0);
    }
    if (q > 0) {
      sprite(g, 'halo', v.coeurChaud, cx, 200, 280 * (0.8 + 0.4 * q), 280 * (0.8 + 0.4 * q), 0.7 * (1 - q), 0);
    }
  }

  function trouver(bloc) {
    for (var i = 0; i < etats.length; i++) if (etats[i].bloc === bloc) return etats[i];
    return null;
  }

  function dessiner(e) {
    var total = e.effet.duree + e.effet.pause;
    var tt = e.t % total;
    e.ctx.save();
    e.ctx.setTransform(e.dpr, 0, 0, e.dpr, 0, 0);
    e.effet.dessiner(e.ctx, tt);
    e.ctx.restore();
  }

  function majBoutons(e) {
    if (e.btnLec) e.btnLec.setAttribute('aria-pressed', e.lecture ? 'true' : 'false');
    if (e.btnPau) e.btnPau.setAttribute('aria-pressed', e.lecture ? 'false' : 'true');
  }

  function majEtat(e) {
    if (!e.etatEl) return;
    if (e.lecture) e.etatEl.textContent = 'Lecture en cours — aperçu animé (Canvas 2D à partir des textures réelles).';
    else if (e.t === 0) e.etatEl.textContent = 'Prêt — cliquez sur Lecture pour lancer l\'aperçu animé.';
    else e.etatEl.textContent = 'Pause — aperçu figé à t = ' + fr(e.t / 20, 1) + ' s.';
  }

  function boucle(ts) {
    rafId = 0;
    var actifs = false;
    if (!dernier) dernier = ts;
    var dt = (ts - dernier) / 1000;
    dernier = ts;
    if (dt > 0.1) dt = 0.1;
    if (dt < 0) dt = 0;
    for (var i = 0; i < etats.length; i++) {
      var e = etats[i];
      if (!e.lecture || !e.visible) continue;
      actifs = true;
      e.t += dt * 20;
      var total = e.effet.duree + e.effet.pause;
      if (e.t >= total) e.t = e.t % total;
      dessiner(e);
    }
    if (actifs) rafId = window.requestAnimationFrame(boucle);
  }

  function relancer() {
    if (rafId) return;
    var actifs = false;
    for (var i = 0; i < etats.length; i++) if (etats[i].lecture && etats[i].visible) actifs = true;
    if (actifs) {
      dernier = 0;
      rafId = window.requestAnimationFrame(boucle);
    }
  }

  function ajuster(e) {
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    e.dpr = dpr;
    e.canvas.width = Math.round(W * dpr);
    e.canvas.height = Math.round(H * dpr);
    e.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    dessiner(e);
  }

  function basculer(e) {
    e.lecture = !e.lecture;
    majBoutons(e);
    majEtat(e);
    if (e.lecture) relancer();
  }

  function reinitialiser(e) {
    e.t = 0;
    dessiner(e);
    majEtat(e);
    if (e.lecture) relancer();
  }

  function pas(e, delta) {
    e.lecture = false;
    var total = e.effet.duree + e.effet.pause;
    e.t = ((e.t + delta) % total + total) % total;
    majBoutons(e);
    dessiner(e);
    majEtat(e);
  }

  function repli(e, message) {
    e.bloc.classList.add('sans-canvas');
    if (e.btnLec) e.btnLec.disabled = true;
    if (e.btnPau) e.btnPau.disabled = true;
    if (e.btnRes) e.btnRes.disabled = true;
    if (e.etatEl) e.etatEl.textContent = message;
  }

  function init() {
    var candidats = [];
    for (var i = 0; i < blocs.length; i++) {
      var bloc = blocs[i];
      var id = bloc.getAttribute('data-apercu');
      var effet = EFFETS[id];
      var canvas = bloc.querySelector('[data-apercu-canvas]');
      var e = {
        bloc: bloc,
        id: id,
        effet: effet,
        canvas: canvas,
        ctx: null,
        dpr: 1,
        t: 0,
        lecture: false,
        visible: false,
        btnLec: bloc.querySelector('[data-apercu-lecture]'),
        btnPau: bloc.querySelector('[data-apercu-pause]'),
        btnRes: bloc.querySelector('[data-apercu-reset]'),
        etatEl: bloc.querySelector('[data-apercu-etat]')
      };
      if (!effet || !canvas) {
        repli(e, 'Canvas indisponible — image fixe affichée.');
        continue;
      }
      try { e.ctx = canvas.getContext('2d'); } catch (err) { e.ctx = null; }
      if (!e.ctx) {
        repli(e, 'Canvas indisponible — image fixe affichée.');
        continue;
      }
      candidats.push(e);
    }
    if (!candidats.length) return;

    if (reduit) {
      for (var r = 0; r < candidats.length; r++) repli(candidats[r], 'Animation désactivée (prefers-reduced-motion) — image fixe affichée.');
      return;
    }

    var restant = TEXTURES.length;
    var echec = false;
    function fini() {
      if (echec) {
        for (var k = 0; k < candidats.length; k++) repli(candidats[k], 'Textures indisponibles — image fixe affichée.');
        return;
      }
      for (var j = 0; j < candidats.length; j++) {
        var e = candidats[j];
        etats.push(e);
        ajuster(e);
        majBoutons(e);
        majEtat(e);
        e.btnLec.addEventListener('click', (function (cible) {
          return function () { basculer(cible); };
        })(e));
        e.btnPau.addEventListener('click', (function (cible) {
          return function () {
            cible.lecture = false;
            majBoutons(cible);
            majEtat(cible);
          };
        })(e));
        e.btnRes.addEventListener('click', (function (cible) {
          return function () { reinitialiser(cible); };
        })(e));
        e.canvas.addEventListener('keydown', (function (cible) {
          return function (ev) {
            var k = ev.key;
            if (k === ' ' || k === 'Spacebar' || k === 'Enter') {
              ev.preventDefault();
              basculer(cible);
            } else if (k === 'ArrowRight') {
              ev.preventDefault();
              pas(cible, 2);
            } else if (k === 'ArrowLeft') {
              ev.preventDefault();
              pas(cible, -2);
            } else if (k === 'Home') {
              ev.preventDefault();
              reinitialiser(cible);
            } else if (k === 'End') {
              ev.preventDefault();
              cible.lecture = false;
              cible.t = cible.effet.duree - 1;
              majBoutons(cible);
              dessiner(cible);
              majEtat(cible);
            }
          };
        })(e));
      }
      if (typeof window.IntersectionObserver === 'function') {
        var obs = new IntersectionObserver(function (entrees) {
          for (var n = 0; n < entrees.length; n++) {
            var cible = trouver(entrees[n].target);
            if (!cible) continue;
            cible.visible = entrees[n].isIntersecting;
            if (cible.visible) {
              dessiner(cible);
              if (cible.lecture) relancer();
            }
          }
        }, { threshold: 0.05 });
        for (var m = 0; m < etats.length; m++) obs.observe(etats[m].bloc);
      } else {
        for (var p = 0; p < etats.length; p++) {
          etats[p].visible = true;
          dessiner(etats[p]);
        }
        relancer();
      }
    }

    for (var t = 0; t < TEXTURES.length; t++) {
      (function (nom) {
        var img = new Image();
        img.onload = function () {
          images[nom] = img;
          restant--;
          if (restant === 0) fini();
        };
        img.onerror = function () {
          echec = true;
          restant--;
          if (restant === 0) fini();
        };
        img.src = 'textures/' + nom + '.png';
      })(TEXTURES[t]);
    }
  }

  window.addEventListener('resize', function () {
    for (var i = 0; i < etats.length; i++) ajuster(etats[i]);
  }, { passive: true });

  init();
})();
