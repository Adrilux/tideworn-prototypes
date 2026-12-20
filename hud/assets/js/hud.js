/* ==========================================================================
   hud.js — interactions du prototype HUD refondu (Tideworn, lot 1 Chrome)
   --------------------------------------------------------------------------
   Script classique (IIFE, 'use strict'), état en mémoire uniquement :
     - échelle du canvas 1120 × 630 (--hud-echelle = largeur cadre / 1120) ;
     - boussole 360° continue (glisser, molette, flèches, R/T, Origine) ;
     - bascule de démo Cible : Mob / Zone (panneau, mini-carte, boussole) ;
     - six états de démo (normal, combat, quete, identite, masque, compact) ;
     - bouton Réclamer (état Quête prête).
   Aucune ressource externe, aucun stockage, aucune trace console.
   ========================================================================== */
(function () {
  'use strict';

  var CADRE_LARGEUR = 1120;
  var PXDEG = 3.2;
  var CAP_DEFAUT = 62;
  var CAP_IDENTITE = 128;
  var BORD_REPERE = 168;
  var VITESSE_MAINTIEN = 12; // degrés par seconde

  var CARDINAUX = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'];
  var CARDINAUX_LONGS = [
    'nord',
    'nord-est',
    'est',
    'sud-est',
    'sud',
    'sud-ouest',
    'ouest',
    'nord-ouest'
  ];

  var CIBLES = {
    mob: {
      id: 'la_brume_des_quais',
      typeDemo: 'Mob',
      nom: 'Rodeur des quais',
      direction: 'N\u00A043°',
      distance: '144\u00A0m',
      bearing: 43,
      titre: 'La brume des quais',
      typeLabel: 'Principale',
      typeCle: 'tideworn.quest.type.main',
      secondaire: false,
      max: 4,
      now: 2,
      pct: 50,
      compte: '2 / 4',
      xp: '100\u00A0XP',
      pieces: '60\u00A0pièces d\u2019or',
      resume: 'Cible Rodeur des quais, direction nord 43 degrés, 144 mètres.'
    },
    zone: {
      id: 'les_filets_du_quai',
      typeDemo: 'Zone',
      nom: 'Rade brumeuse',
      direction: 'N\u00A0306°',
      distance: '112\u00A0m',
      bearing: 306,
      titre: 'Les filets du quai',
      typeLabel: 'Secondaire',
      typeCle: 'tideworn.quest.type.side',
      secondaire: true,
      max: 5,
      now: 2,
      pct: 40,
      compte: '2 / 5',
      xp: '40\u00A0XP',
      pieces: '30\u00A0pièces d\u2019or',
      resume: 'Cible Rade brumeuse, direction nord 306 degrés, 112 mètres.'
    }
  };

  var ETATS = ['normal', 'combat', 'quete', 'identite', 'masque', 'compact'];
  var ETATS_LIBELLES = {
    normal: 'Normal',
    combat: 'Combat',
    quete: 'Quête prête',
    identite: 'Identité alternative',
    masque: 'HUD masqué',
    compact: 'Compact 960 × 540'
  };

  var mouvementReduit = false;
  var mqMouvement = null;

  /* ---------------------------------------------------------------------
     Échelle du canvas
     --------------------------------------------------------------------- */
  var cadre = null;

  function majEchelle() {
    if (!cadre) {
      return;
    }
    var largeur = cadre.clientWidth;
    if (!largeur) {
      return;
    }
    var echelle = Math.round((largeur / CADRE_LARGEUR) * 10000) / 10000;
    cadre.style.setProperty('--hud-echelle', String(echelle));
  }

  /* ---------------------------------------------------------------------
     Annonces polies (deux zones : changement d’état, action de démo)
     --------------------------------------------------------------------- */
  function annoncer(zone, texte) {
    if (!zone) {
      return;
    }
    zone.textContent = '';
    window.setTimeout(function () {
      zone.textContent = texte;
    }, 40);
  }

  /* ---------------------------------------------------------------------
     Initialisation générale
     --------------------------------------------------------------------- */
  function init() {
    cadre = document.querySelector('.hud-cadre');
    if (!cadre) {
      return;
    }

    mqMouvement = window.matchMedia('(prefers-reduced-motion: reduce)');
    mouvementReduit = mqMouvement.matches;
    if (mqMouvement.addEventListener) {
      mqMouvement.addEventListener('change', function (ev) {
        mouvementReduit = ev.matches;
      });
    }

    initEchelle();
    initBoussole();
    initCible();
    initEtats();
    initReclamer();

    setCible('mob', false);
    setEtat('normal', false);
    majBoussole();
  }

  function initEchelle() {
    majEchelle();
    window.addEventListener('resize', majEchelle);
    window.addEventListener('orientationchange', majEchelle);
    window.addEventListener('load', majEchelle);
    if (typeof ResizeObserver === 'function') {
      var observateur = new ResizeObserver(function () {
        majEchelle();
      });
      observateur.observe(cadre);
    }
    if (document.fonts && document.fonts.ready && typeof document.fonts.ready.then === 'function') {
      document.fonts.ready.then(function () {
        majEchelle();
      });
    }
  }

  /* ---------------------------------------------------------------------
     Boussole 360° continue
     --------------------------------------------------------------------- */
  var cap = CAP_DEFAUT;
  var fenetreBoussole = null;
  var pisteRuban = null;
  var itemsRuban = [];
  var repereCible = null;
  var capVisible = null;
  var capResume = null;
  var joueurCarte = null;
  var miniResume = null;
  var miniCarte = null;

  var dragActif = false;
  var dragX = 0;
  var dragCap = 0;

  var maintienDir = 0;
  var maintienTimer = null;
  var maintienRaf = null;
  var maintienInterval = null;
  var dernierTemps = 0;

  function normaliserAngle(v) {
    return ((v % 360) + 360) % 360;
  }

  function ecartCourt(depuis, vers) {
    return ((vers - depuis + 540) % 360) - 180;
  }

  function initBoussole() {
    fenetreBoussole = document.querySelector('[data-boussole]');
    pisteRuban = document.querySelector('[data-ruban-piste]');
    repereCible = document.querySelector('[data-repere-cible]');
    capVisible = document.querySelector('[data-cap-visible]');
    capResume = document.querySelector('[data-cap-resume]');
    joueurCarte = document.querySelector('[data-joueur]');
    miniResume = document.querySelector('[data-mini-resume]');
    miniCarte = document.querySelector('[data-mini]');

    if (!fenetreBoussole || !pisteRuban) {
      return;
    }

    construireRuban();
    brancherBoussole();
  }

  function construireRuban() {
    var frag = document.createDocumentFragment();
    var d;
    for (d = 0; d < 360; d += 5) {
      var item = document.createElement('span');
      item.className = 'b-item';

      var trait = document.createElement('span');
      trait.className = 'b-trait';
      if (d % 45 === 0) {
        trait.className += ' b-trait--45';
      } else if (d % 15 === 0) {
        trait.className += ' b-trait--15';
      }
      item.appendChild(trait);

      var mot = null;
      if (d % 90 === 0) {
        mot = document.createElement('span');
        mot.className = 'b-mot b-mot--cardinal';
        mot.textContent = CARDINAUX[d / 45];
      } else if (d % 45 === 0) {
        mot = document.createElement('span');
        mot.className = 'b-mot b-mot--inter';
        mot.textContent = CARDINAUX[d / 45];
      } else if (d % 30 === 0) {
        mot = document.createElement('span');
        mot.className = 'b-mot b-mot--deg';
        mot.textContent = d + '°';
      }
      if (mot) {
        item.appendChild(mot);
      }

      frag.appendChild(item);
      itemsRuban.push({ deg: d, el: item, mot: mot });
    }
    pisteRuban.appendChild(frag);
  }

  function majRuban() {
    var i;
    for (i = 0; i < itemsRuban.length; i++) {
      var it = itemsRuban[i];
      var delta = ecartCourt(cap, it.deg);
      it.el.style.transform = 'translateX(' + (delta * PXDEG).toFixed(2) + 'px)';
      if (it.mot) {
        it.mot.classList.toggle('est-cap', Math.abs(delta) <= 22.5);
      }
    }
  }

  function majRepere() {
    if (!repereCible) {
      return;
    }
    var c = CIBLES[cibleCourante];
    var delta = ecartCourt(cap, c.bearing);
    var x = delta * PXDEG;
    var bordG = false;
    var bordD = false;
    if (x < -BORD_REPERE) {
      x = -BORD_REPERE;
      bordG = true;
    } else if (x > BORD_REPERE) {
      x = BORD_REPERE;
      bordD = true;
    }
    repereCible.style.transform = 'translateX(' + x.toFixed(2) + 'px)';
    repereCible.classList.toggle('est-bord-g', bordG);
    repereCible.classList.toggle('est-bord-d', bordD);
  }

  function majJoueur() {
    if (!joueurCarte) {
      return;
    }
    joueurCarte.setAttribute('transform', 'translate(104 108) rotate(' + cap.toFixed(1) + ')');
  }

  function majResumeMini() {
    if (!miniResume) {
      return;
    }
    var c = CIBLES[cibleCourante];
    var deg = Math.round(cap) % 360;
    var idx = Math.round(cap / 45) % 8;
    miniResume.textContent =
      'Mini-carte : Les quais, Jour 2. Coordonnées X 128, Z \u2212342. ' +
      'Votre position au sud des quais, cap ' + deg + ' degrés, ' + CARDINAUX_LONGS[idx] + '. ' +
      'Quête suivie : ' + c.titre + '. ' + c.resume;
  }

  function majBoussole() {
    majRuban();

    var deg = Math.round(cap) % 360;
    var idx = Math.round(cap / 45) % 8;
    var court = CARDINAUX[idx];
    var longNom = CARDINAUX_LONGS[idx];

    if (capVisible) {
      capVisible.textContent = 'Cap\u00A0' + deg + '° · ' + court;
    }
    if (capResume) {
      capResume.textContent = 'Cap\u00A0' + deg + ' degrés, ' + longNom + '.';
    }
    if (fenetreBoussole) {
      fenetreBoussole.setAttribute('aria-valuenow', String(deg));
      fenetreBoussole.setAttribute('aria-valuetext', deg + ' degrés, ' + longNom);
    }

    majRepere();
    majJoueur();
    majResumeMini();
  }

  function setCap(valeur) {
    cap = normaliserAngle(valeur);
    majBoussole();
  }

  function boucleMaintien(ts) {
    if (!maintienDir) {
      return;
    }
    if (!dernierTemps) {
      dernierTemps = ts;
    }
    var dt = Math.min(64, ts - dernierTemps) / 1000;
    dernierTemps = ts;
    setCap(cap + maintienDir * VITESSE_MAINTIEN * dt);
    maintienRaf = window.requestAnimationFrame(boucleMaintien);
  }

  function arreterMaintien() {
    maintienDir = 0;
    dernierTemps = 0;
    if (maintienTimer) {
      window.clearTimeout(maintienTimer);
      maintienTimer = null;
    }
    if (maintienRaf) {
      window.cancelAnimationFrame(maintienRaf);
      maintienRaf = null;
    }
    if (maintienInterval) {
      window.clearInterval(maintienInterval);
      maintienInterval = null;
    }
  }

  function appuiRotation(direction, maj) {
    if (maj) {
      arreterMaintien();
      setCap(cap + direction * 15);
      return;
    }
    setCap(cap + direction * 1);
    arreterMaintien();
    maintienDir = direction;
    maintienTimer = window.setTimeout(function () {
      if (!maintienDir) {
        return;
      }
      if (mouvementReduit) {
        maintienInterval = window.setInterval(function () {
          if (maintienDir) {
            setCap(cap + maintienDir * 3);
          }
        }, 250);
      } else {
        dernierTemps = 0;
        maintienRaf = window.requestAnimationFrame(boucleMaintien);
      }
    }, 220);
  }

  function brancherBoussole() {
    fenetreBoussole.addEventListener('pointerdown', function (ev) {
      if (ev.pointerType === 'mouse' && ev.button !== 0) {
        return;
      }
      dragActif = true;
      dragX = ev.clientX;
      dragCap = cap;
      arreterMaintien();
      if (fenetreBoussole.setPointerCapture) {
        try {
          fenetreBoussole.setPointerCapture(ev.pointerId);
        } catch (err) {
          dragActif = true;
        }
      }
    });

    fenetreBoussole.addEventListener('pointermove', function (ev) {
      if (!dragActif) {
        return;
      }
      setCap(dragCap - (ev.clientX - dragX) * 0.35);
    });

    function finDrag(ev) {
      if (!dragActif) {
        return;
      }
      dragActif = false;
      if (fenetreBoussole.releasePointerCapture) {
        try {
          fenetreBoussole.releasePointerCapture(ev.pointerId);
        } catch (err) {
          dragActif = false;
        }
      }
    }

    fenetreBoussole.addEventListener('pointerup', finDrag);
    fenetreBoussole.addEventListener('pointercancel', finDrag);

    fenetreBoussole.addEventListener(
      'wheel',
      function (ev) {
        ev.preventDefault();
        var sens = ev.deltaY > 0 ? 1 : -1;
        setCap(cap + sens * 2);
      },
      { passive: false }
    );

    fenetreBoussole.addEventListener('keydown', function (ev) {
      if (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') {
        ev.preventDefault();
        if (ev.repeat) {
          return;
        }
        appuiRotation(ev.key === 'ArrowLeft' ? -1 : 1, ev.shiftKey);
      } else if (ev.key === 'Home') {
        ev.preventDefault();
        arreterMaintien();
        setCap(CAP_DEFAUT);
      }
    });

    fenetreBoussole.addEventListener('keyup', function (ev) {
      if (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') {
        arreterMaintien();
      }
    });

    fenetreBoussole.addEventListener('blur', arreterMaintien);
    window.addEventListener('blur', arreterMaintien);
  }

  /* ---------------------------------------------------------------------
     Cible de démo suivie : Mob ou Zone
     --------------------------------------------------------------------- */
  var cibleCourante = 'mob';
  var queteTitre = null;
  var queteType = null;
  var quetePiste = null;
  var queteJauge = null;
  var queteCompte = null;
  var queteXp = null;
  var quetePieces = null;
  var queteCible = null;
  var queteDirection = null;
  var queteDistance = null;
  var queteReperage = null;
  var boutonsCible = [];
  var annonceAction = null;

  function initCible() {
    queteTitre = document.querySelector('[data-quete-titre]');
    queteType = document.querySelector('[data-quete-type]');
    quetePiste = document.querySelector('[data-quete-piste]');
    queteJauge = document.querySelector('[data-quete-jauge]');
    queteCompte = document.querySelector('[data-quete-compte]');
    queteXp = document.querySelector('[data-quete-xp]');
    quetePieces = document.querySelector('[data-quete-pieces]');
    queteCible = document.querySelector('[data-quete-cible]');
    queteDirection = document.querySelector('[data-quete-direction]');
    queteDistance = document.querySelector('[data-quete-distance]');
    queteReperage = document.querySelector('[data-quete-reperage]');
    annonceAction = document.querySelector('[data-hud-annonce-action]');

    boutonsCible = Array.prototype.slice.call(document.querySelectorAll('[data-cible-bouton]'));
    boutonsCible.forEach(function (bouton) {
      bouton.addEventListener('click', function () {
        setCible(bouton.getAttribute('data-cible-bouton'), true);
      });
    });
  }

  function setCible(type, annoncerNous) {
    var c = CIBLES[type];
    if (!c) {
      return;
    }
    cibleCourante = type;

    if (miniCarte) {
      miniCarte.setAttribute('data-cible', type);
    }

    if (queteTitre) {
      queteTitre.textContent = c.titre;
      queteTitre.setAttribute('data-cle', 'tideworn.quest.' + c.id + '.title');
    }
    if (queteType) {
      queteType.textContent = c.typeLabel;
      queteType.setAttribute('data-cle', c.typeCle);
      queteType.classList.toggle('est-secondaire', c.secondaire);
    }
    if (quetePiste) {
      quetePiste.setAttribute('aria-valuemin', '0');
      quetePiste.setAttribute('aria-valuemax', String(c.max));
      quetePiste.setAttribute('aria-valuenow', String(c.now));
    }
    if (queteJauge) {
      queteJauge.style.width = c.pct + '%';
    }
    if (queteCompte) {
      queteCompte.textContent = c.compte;
      queteCompte.setAttribute('data-cle', 'tideworn.hud.quest.progress');
    }
    if (queteXp) {
      queteXp.textContent = c.xp;
    }
    if (quetePieces) {
      quetePieces.textContent = c.pieces;
    }
    if (queteCible) {
      queteCible.textContent = c.nom;
    }
    if (queteDirection) {
      queteDirection.textContent = c.direction;
    }
    if (queteDistance) {
      queteDistance.textContent = c.distance;
    }
    if (queteReperage) {
      queteReperage.classList.toggle('est-mob', type === 'mob');
    }
    if (repereCible) {
      repereCible.classList.toggle('est-mob', type === 'mob');
    }

    boutonsCible.forEach(function (bouton) {
      bouton.setAttribute('aria-pressed', bouton.getAttribute('data-cible-bouton') === type ? 'true' : 'false');
    });

    majRepere();
    majResumeMini();

    if (annoncerNous && annonceAction) {
      annoncer(
        annonceAction,
        'Cible de démo : ' + c.typeDemo + '. ' + c.nom + ', ' + c.direction + ', ' + c.distance.replace('\u00A0', ' ') + '.'
      );
    }
  }

  /* ---------------------------------------------------------------------
     États de démo
     --------------------------------------------------------------------- */
  var boutonsEtat = [];
  var annonceEtat = null;
  var vieValeur = null;
  var viePiste = null;
  var vieJauge = null;
  var enduranceValeur = null;
  var endurancePiste = null;
  var enduranceJauge = null;
  var identiteRang = null;
  var xpNiveau = null;
  var xpValeur = null;
  var xpPiste = null;
  var xpJauge = null;
  var pointsValeur = null;

  function initEtats() {
    boutonsEtat = Array.prototype.slice.call(document.querySelectorAll('[data-hud-etat-bouton]'));
    annonceEtat = document.querySelector('[data-hud-annonce]');

    vieValeur = document.querySelector('[data-vie-valeur]');
    viePiste = document.querySelector('[data-vie-piste]');
    vieJauge = document.querySelector('[data-vie-jauge]');
    enduranceValeur = document.querySelector('[data-endurance-valeur]');
    endurancePiste = document.querySelector('[data-endurance-piste]');
    enduranceJauge = document.querySelector('[data-endurance-jauge]');
    identiteRang = document.querySelector('[data-identite-rang]');
    xpNiveau = document.querySelector('[data-xp-niveau]');
    xpValeur = document.querySelector('[data-xp-valeur]');
    xpPiste = document.querySelector('[data-xp-piste]');
    xpJauge = document.querySelector('[data-xp-jauge]');
    pointsValeur = document.querySelector('[data-points-valeur]');

    boutonsEtat.forEach(function (bouton) {
      bouton.addEventListener('click', function () {
        setEtat(bouton.getAttribute('data-hud-etat-bouton'), true);
      });
    });

    var barre = document.querySelector('.hud-barre-etats');
    if (barre) {
      barre.addEventListener('keydown', function (ev) {
        var bouton = ev.target && ev.target.closest ? ev.target.closest('.hud-etat-bouton') : null;
        if (!bouton) {
          return;
        }
        var i = boutonsEtat.indexOf(bouton);
        var cible = -1;
        if (ev.key === 'ArrowRight') {
          cible = (i + 1) % boutonsEtat.length;
        } else if (ev.key === 'ArrowLeft') {
          cible = (i - 1 + boutonsEtat.length) % boutonsEtat.length;
        } else if (ev.key === 'Home') {
          cible = 0;
        } else if (ev.key === 'End') {
          cible = boutonsEtat.length - 1;
        }
        if (cible < 0) {
          return;
        }
        ev.preventDefault();
        var suivant = boutonsEtat[cible];
        setEtat(suivant.getAttribute('data-hud-etat-bouton'), true);
        suivant.focus();
      });
    }

    document.addEventListener('keydown', function (ev) {
      if (ev.defaultPrevented) {
        return;
      }
      var cible = ev.target;
      if (estChamp(cible)) {
        return;
      }
      if (ev.ctrlKey || ev.altKey || ev.metaKey) {
        return;
      }
      var touche = ev.key;
      if (touche === 'r' || touche === 'R' || touche === 't' || touche === 'T') {
        if (ev.repeat) {
          return;
        }
        ev.preventDefault();
        appuiRotation(touche.toLowerCase() === 'r' ? -1 : 1, ev.shiftKey);
        return;
      }
      if (touche >= '1' && touche <= '6') {
        var index = parseInt(touche, 10) - 1;
        if (ETATS[index]) {
          ev.preventDefault();
          setEtat(ETATS[index], true);
        }
      }
    });

    document.addEventListener('keyup', function (ev) {
      var touche = ev.key;
      if (touche === 'r' || touche === 'R' || touche === 't' || touche === 'T') {
        arreterMaintien();
      }
    });
  }

  function estChamp(el) {
    if (!el || !el.tagName) {
      return false;
    }
    var tag = el.tagName.toUpperCase();
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable === true;
  }

  function majVie(valeur, max) {
    var pct = Math.round((valeur / max) * 1000) / 10;
    if (vieValeur) {
      vieValeur.textContent = valeur + ' / ' + max;
    }
    if (viePiste) {
      viePiste.setAttribute('aria-valuemax', String(max));
      viePiste.setAttribute('aria-valuenow', String(valeur));
    }
    if (vieJauge) {
      vieJauge.style.width = pct + '%';
    }
  }

  function majEndurance(valeur, max) {
    var pct = Math.round((valeur / max) * 1000) / 10;
    if (enduranceValeur) {
      enduranceValeur.textContent = valeur + ' / ' + max;
    }
    if (endurancePiste) {
      endurancePiste.setAttribute('aria-valuemax', String(max));
      endurancePiste.setAttribute('aria-valuenow', String(valeur));
    }
    if (enduranceJauge) {
      enduranceJauge.style.width = pct + '%';
    }
  }

  function setEtat(etat, annoncerNous) {
    if (!ETATS_LIBELLES.hasOwnProperty(etat)) {
      return;
    }
    cadre.setAttribute('data-hud-etat', etat);

    boutonsEtat.forEach(function (bouton) {
      bouton.setAttribute('aria-pressed', bouton.getAttribute('data-hud-etat-bouton') === etat ? 'true' : 'false');
    });

    var combat = etat === 'combat';
    majVie(combat ? 6 : 20, 20);
    majEndurance(combat ? 41 : 82, 100);

    var alt = etat === 'identite';
    if (alt) {
      if (identiteRang) {
        identiteRang.textContent = 'Niveau 12 · Maître des quais';
        identiteRang.setAttribute('title', 'Niveau 12 · Maître des quais');
      }
      if (xpNiveau) {
        xpNiveau.textContent = 'Niveau 12';
      }
      if (xpValeur) {
        xpValeur.textContent = '980 / 1\u00A0200\u00A0XP';
      }
      if (xpPiste) {
        xpPiste.setAttribute('aria-valuemax', '1200');
        xpPiste.setAttribute('aria-valuenow', '980');
      }
      if (xpJauge) {
        xpJauge.style.width = ((980 / 1200) * 100).toFixed(3) + '%';
      }
      if (pointsValeur) {
        pointsValeur.textContent = '5';
      }
      setCap(CAP_IDENTITE);
    } else {
      if (identiteRang) {
        identiteRang.textContent = 'Niveau 7 · Matelot du quai';
        identiteRang.setAttribute('title', 'Niveau 7 · Matelot du quai');
      }
      if (xpNiveau) {
        xpNiveau.textContent = 'Niveau 7';
      }
      if (xpValeur) {
        xpValeur.textContent = '640 / 900\u00A0XP';
      }
      if (xpPiste) {
        xpPiste.setAttribute('aria-valuemax', '900');
        xpPiste.setAttribute('aria-valuenow', '640');
      }
      if (xpJauge) {
        xpJauge.style.width = ((640 / 900) * 100).toFixed(3) + '%';
      }
      if (pointsValeur) {
        pointsValeur.textContent = '3';
      }
      setCap(CAP_DEFAUT);
    }

    if (etat === 'quete') {
      resetReclamer();
    }

    if (etat === 'normal' && cibleCourante !== 'mob') {
      setCible('mob', false);
    }

    if (annoncerNous) {
      annoncer(annonceEtat, 'État de démo : ' + ETATS_LIBELLES[etat] + '.');
    }

    majEchelle();
  }

  /* ---------------------------------------------------------------------
     Bouton Réclamer (état Quête prête)
     --------------------------------------------------------------------- */
  var boutonReclamer = null;
  var etatQuetePrete = null;

  function initReclamer() {
    boutonReclamer = document.querySelector('[data-reclamer]');
    etatQuetePrete = document.querySelector('[data-quete-prete-etat]');
    if (!boutonReclamer) {
      return;
    }
    boutonReclamer.addEventListener('click', function () {
      if (boutonReclamer.disabled) {
        return;
      }
      boutonReclamer.disabled = true;
      boutonReclamer.textContent = 'Récompense réclamée';
      boutonReclamer.setAttribute('data-cle', 'tideworn.quests.claimed');
      if (etatQuetePrete) {
        etatQuetePrete.hidden = true;
      }
      annoncer(
        annonceAction,
        'Récompense réclamée : Le sel des mares. 50 XP, 25 pièces d\u2019or.'
      );
    });
  }

  function resetReclamer() {
    if (!boutonReclamer) {
      return;
    }
    boutonReclamer.disabled = false;
    boutonReclamer.textContent = 'Réclamer';
    boutonReclamer.setAttribute('data-cle', 'tideworn.quests.claim');
    if (etatQuetePrete) {
      etatQuetePrete.hidden = false;
      etatQuetePrete.textContent = 'À réclamer';
      etatQuetePrete.setAttribute('data-cle', 'tideworn.quests.to_claim');
    }
  }

  /* Démarrage : le script est chargé avec defer, le DOM est prêt. */
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
