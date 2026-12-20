/* ==========================================================================
   transitions.js — prototype « transitions fluides entre écrans » (Tideworn)
   --------------------------------------------------------------------------
   JavaScript classique (aucun module), état en mémoire uniquement.
   La navigation remplace le contenu du cadre sans rechargement de page ni
   modification de location ; la scène de jeu reste continue en arrière-plan.
   ========================================================================== */
(function () {
  'use strict';

  var html = document.documentElement;

  var VUES = {
    jeu: { titre: 'En jeu', commande: '' },
    e1: { titre: 'Menu', commande: '/menu' },
    e2: { titre: 'Personnage', commande: '/personnage' },
    e3: { titre: 'Compétences', commande: '/competences' },
    e5: { titre: 'Quêtes', commande: '/quetes' },
    e6: { titre: 'Équipement', commande: '/equipement' },
    e8: { titre: 'Caisses', commande: '/coffres' }
  };

  var ETATS = ['normal', 'chargement', 'ancien', 'reduit'];

  var ETAT_LIBELLES = {
    normal: 'Navigation fluide',
    chargement: 'Chargement simulé (600 ms)',
    ancien: 'Ancien comportement (fermeture / retour au jeu)',
    reduit: 'Mouvement réduit'
  };

  /* Durées (ms) — contrat de la direction §3.4 */
  var DUREE_SORTIE = 140;
  var DUREE_ENTREE = 180;
  var DECALAGE_ENTREE = 60;
  var DUREE_FERMETURE = 120;
  var DUREE_SCENE = 200;
  var DUREE_OUVERTURE = 180;
  var DUREE_CHARGEMENT = 600;
  var DUREE_BANDEAU = 1100;

  /* Éléments principaux */
  var zoneCadre = document.getElementById('tr-zone-cadre');
  var cadre = document.getElementById('tr-cadre');
  var jeu = document.getElementById('tr-jeu');
  var flashJeu = document.getElementById('tr-jeu-flash');
  var rappelJeu = document.getElementById('tr-jeu-rappel');
  var infoAncien = document.getElementById('tr-info-ancien');
  var commandeCadre = document.getElementById('tr-commande');
  var indicateurCadre = document.getElementById('tr-chargement');
  var barreCadre = document.getElementById('tr-chargement-barre');
  var indicateurJeu = document.getElementById('tr-chargement-jeu');
  var optionChargement = document.getElementById('tr-opt-chargement');
  var basculeAncien = document.getElementById('tr-bascule-ancien');
  var infoDemo = document.getElementById('tr-demo-info');
  var barreOutils = document.getElementById('tr-demo-toolbar');

  var vues = {};
  Array.prototype.forEach.call(document.querySelectorAll('.tr-vue'), function (vue) {
    vues[vue.getAttribute('data-vue')] = vue;
  });

  var boutonsEtats = barreOutils
    ? barreOutils.querySelectorAll('.tr-etat-btn')
    : [];

  /* État en mémoire */
  var etat = normaliserEtat(html.getAttribute('data-etat'));
  var vueCourante = 'jeu';
  var indexToolbar = 0;
  var occupe = false;
  var dejaFerme = false;
  var minuteries = [];

  var requeteMouvement = null;
  if (window.matchMedia) {
    requeteMouvement = window.matchMedia('(prefers-reduced-motion: reduce)');
  }

  /* ------------------------------------------------------------------
     Utilitaires
     ------------------------------------------------------------------ */
  function normaliserEtat(valeur) {
    return ETATS.indexOf(valeur) === -1 ? 'normal' : valeur;
  }

  function elementProche(cible, selecteur) {
    if (!cible) return null;
    if (cible.nodeType === 1 && cible.closest) {
      return cible.closest(selecteur);
    }
    if (cible.parentElement && cible.parentElement.closest) {
      return cible.parentElement.closest(selecteur);
    }
    return null;
  }

  function planifier(fonction, delai) {
    var id = window.setTimeout(function () {
      var position = minuteries.indexOf(id);
      if (position !== -1) minuteries.splice(position, 1);
      fonction();
    }, delai);
    minuteries.push(id);
    return id;
  }

  function annoncer(idZone, texte) {
    var zone = document.getElementById(idZone);
    if (!zone) return;
    zone.textContent = '';
    window.setTimeout(function () {
      var cible = document.getElementById(idZone);
      if (cible) cible.textContent = texte;
    }, 40);
  }

  function mouvementReduit() {
    return etat === 'reduit' || !!(requeteMouvement && requeteMouvement.matches);
  }

  function chargementActif() {
    return etat === 'chargement' || !!(optionChargement && optionChargement.checked);
  }

  /* ------------------------------------------------------------------
     États de démo
     ------------------------------------------------------------------ */
  /* Garde le cadre en 16:9 dans l'espace disponible (1280×720 et 960×540) */
  function ajusterCadre() {
    if (!zoneCadre || !cadre) return;
    var largeurZone = zoneCadre.clientWidth;
    var hauteurZone = zoneCadre.clientHeight;
    if (largeurZone <= 0 || hauteurZone <= 0) return;
    var largeur = Math.min(1120, largeurZone, hauteurZone * (16 / 9));
    cadre.style.width = Math.floor(largeur) + 'px';
    cadre.style.height = 'auto';
  }

  function majBoutonsEtats() {
    Array.prototype.forEach.call(boutonsEtats, function (bouton, index) {
      var actif = bouton.getAttribute('data-etat-cible') === etat;
      bouton.setAttribute('aria-pressed', actif ? 'true' : 'false');
      bouton.tabIndex = index === indexToolbar ? 0 : -1;
    });
  }

  function majInfoDemo() {
    if (!infoDemo) return;
    var texte = '';
    if (etat === 'reduit') {
      texte = 'Mouvement réduit actif — transitions instantanées.';
    } else if (requeteMouvement && requeteMouvement.matches) {
      texte = 'Préférence système : mouvement réduit respecté.';
    }
    infoDemo.textContent = texte;
    infoDemo.setAttribute('data-actif', texte ? 'true' : 'false');
  }

  function appliquerEtat(nouvelEtat, avecAnnonce) {
    etat = normaliserEtat(nouvelEtat);
    html.setAttribute('data-etat', etat);

    if (optionChargement) {
      optionChargement.checked = etat === 'chargement';
    }
    if (basculeAncien) {
      basculeAncien.setAttribute('aria-pressed', etat === 'ancien' ? 'true' : 'false');
    }

    var indexActif = 0;
    Array.prototype.forEach.call(boutonsEtats, function (bouton, index) {
      if (bouton.getAttribute('data-etat-cible') === etat) indexActif = index;
    });
    indexToolbar = indexActif;
    majBoutonsEtats();
    majInfoDemo();
    window.setTimeout(ajusterCadre, 0);

    if (avecAnnonce) {
      annoncer('tr-annonces-demo', 'État de démo\u00a0: ' + ETAT_LIBELLES[etat]);
    }
  }

  function focaliserBoutonEtat(index) {
    if (!boutonsEtats.length) return;
    indexToolbar = (index + boutonsEtats.length) % boutonsEtats.length;
    majBoutonsEtats();
    boutonsEtats[indexToolbar].focus();
  }

  /* ------------------------------------------------------------------
     Cadre, vues, chargement, focus, annonces
     ------------------------------------------------------------------ */
  function titreDe(cible) {
    return document.getElementById('tr-titre-' + cible);
  }

  function focaliserTitre(cible) {
    var titre = titreDe(cible);
    if (!titre) return;
    try {
      titre.focus({ preventScroll: true });
    } catch (erreur) {
      titre.focus();
    }
  }

  function annoncerVue(cible) {
    if (cible === 'jeu') {
      annoncer('tr-annonces', 'Retour au jeu — menu fermé, Rouvrir /menu disponible.');
      return;
    }
    var vue = VUES[cible];
    annoncer('tr-annonces', 'Écran ' + vue.titre + ', ' + vue.commande);
  }

  function montrerChargement(actif) {
    var depuisJeu = vueCourante === 'jeu';

    if (indicateurJeu) {
      indicateurJeu.hidden = !(actif && depuisJeu);
    }
    if (indicateurCadre) {
      indicateurCadre.hidden = !(actif && !depuisJeu);
    }
    if (barreCadre) {
      barreCadre.hidden = !(actif && !depuisJeu);
    }

    if (actif) {
      var conteneur = depuisJeu ? indicateurJeu : indicateurCadre;
      var message = conteneur
        ? conteneur.querySelector('[data-cle="tideworn.transitions.loading"]')
        : null;
      if (message) {
        message.textContent = '';
        window.setTimeout(function () {
          if (message) message.textContent = 'Chargement de l’écran…';
        }, 40);
      }
    }
  }

  function montrerBandeauAncien() {
    if (!infoAncien) return;
    infoAncien.hidden = false;
    planifier(function () {
      if (infoAncien) infoAncien.hidden = true;
    }, DUREE_BANDEAU);
  }

  function activerVue(cible) {
    Object.keys(vues).forEach(function (code) {
      var vue = vues[code];
      vue.classList.remove('est-sortante', 'est-entrante');
      if (code === cible) {
        vue.hidden = false;
        vue.removeAttribute('inert');
        vue.scrollTop = 0;
      } else {
        vue.hidden = true;
        vue.setAttribute('inert', '');
      }
    });
  }

  function majCadre(cible) {
    var vue = VUES[cible] || VUES.jeu;
    if (commandeCadre) {
      commandeCadre.textContent = vue.commande || '/menu';
    }
    if (cible === 'jeu') {
      cadre.hidden = true;
      jeu.hidden = false;
      if (flashJeu) flashJeu.hidden = true;
      if (rappelJeu) rappelJeu.hidden = !dejaFerme;
    } else {
      cadre.hidden = false;
      jeu.hidden = true;
      if (flashJeu) flashJeu.hidden = true;
    }
    html.setAttribute('data-vue', cible);
  }

  /* ------------------------------------------------------------------
     Transitions
     ------------------------------------------------------------------ */
  function echangerVueInstantanee(cible) {
    var entrante = vues[cible];
    if (!entrante) return;

    Object.keys(vues).forEach(function (code) {
      var vue = vues[code];
      vue.classList.remove('est-sortante', 'est-entrante');
      if (code === cible) {
        vue.hidden = false;
        vue.removeAttribute('inert');
        vue.scrollTop = 0;
      } else {
        vue.hidden = true;
        vue.setAttribute('inert', '');
      }
    });

    cadre.classList.remove('est-fermeture', 'est-ouverture');
    majCadre(cible);
    vueCourante = cible;
    annoncerVue(cible);
    focaliserTitre(cible);
  }

  function transitionFluideVers(cible) {
    var sortante = vues[vueCourante];
    var entrante = vues[cible];
    if (!sortante || !entrante) return;

    sortante.classList.remove('est-entrante');
    entrante.classList.remove('est-sortante', 'est-entrante');

    sortante.classList.add('est-sortante');
    sortante.setAttribute('inert', '');

    entrante.hidden = false;
    entrante.removeAttribute('inert');
    entrante.scrollTop = 0;
    void entrante.offsetWidth;
    entrante.classList.add('est-entrante');

    majCadre(cible);
    vueCourante = cible;
    annoncerVue(cible);
    focaliserTitre(cible);

    planifier(function () {
      sortante.hidden = true;
      sortante.classList.remove('est-sortante');
    }, DUREE_SORTIE);

    planifier(function () {
      entrante.classList.remove('est-entrante');
      occupe = false;
    }, DECALAGE_ENTREE + DUREE_ENTREE + 10);
  }

  function ouvrirCadreDepuisJeu(cible) {
    activerVue(cible);
    majCadre(cible);

    var reduit = mouvementReduit();
    if (!reduit) {
      cadre.classList.remove('est-fermeture', 'est-ouverture');
      void cadre.offsetWidth;
      cadre.classList.add('est-ouverture');
    }

    vueCourante = cible;
    annoncerVue(cible);
    focaliserTitre(cible);

    if (reduit && etat === 'ancien') {
      montrerBandeauAncien();
    }

    planifier(function () {
      cadre.classList.remove('est-ouverture');
      occupe = false;
    }, (reduit ? 0 : DUREE_OUVERTURE) + 10);
  }

  function transitionAncienneVers(cible) {
    var sortante = vues[vueCourante];
    if (!sortante) return;

    sortante.setAttribute('inert', '');
    cadre.classList.remove('est-ouverture', 'est-fermeture');
    void cadre.offsetWidth;
    cadre.classList.add('est-fermeture');

    planifier(function () {
      cadre.hidden = true;
      cadre.classList.remove('est-fermeture');
      sortante.hidden = true;
      jeu.hidden = false;
      if (flashJeu) flashJeu.hidden = false;

      var titreJeu = titreDe('jeu');
      if (titreJeu) {
        try {
          titreJeu.focus({ preventScroll: true });
        } catch (erreur) {
          titreJeu.focus();
        }
      }
      annoncer('tr-annonces-actions', 'Ancien comportement — fermeture de l’écran, retour au jeu.');
    }, DUREE_FERMETURE);

    planifier(function () {
      if (flashJeu) flashJeu.hidden = true;
      activerVue(cible);
      cadre.classList.remove('est-fermeture', 'est-ouverture');
      void cadre.offsetWidth;
      cadre.classList.add('est-ouverture');
      majCadre(cible);
      vueCourante = cible;
      annoncerVue(cible);
      focaliserTitre(cible);

      planifier(function () {
        cadre.classList.remove('est-ouverture');
        occupe = false;
      }, DUREE_OUVERTURE + 10);
    }, DUREE_FERMETURE + DUREE_SCENE);
  }

  function fermerVersJeu() {
    var sortante = vues[vueCourante];
    var reduit = mouvementReduit();
    var ancien = etat === 'ancien';

    if (reduit) {
      if (sortante) {
        sortante.hidden = true;
        sortante.setAttribute('inert', '');
        sortante.classList.remove('est-sortante', 'est-entrante');
      }
      cadre.classList.remove('est-fermeture', 'est-ouverture');
      dejaFerme = true;
      vueCourante = 'jeu';
      majCadre('jeu');
      if (ancien) {
        montrerBandeauAncien();
        annoncer('tr-annonces-actions', 'Ancien comportement\u00a0: fermeture puis retour au jeu, sans mouvement.');
      }
      annoncerVue('jeu');
      focaliserTitre('jeu');
      occupe = false;
      return;
    }

    if (sortante) sortante.setAttribute('inert', '');
    cadre.classList.remove('est-ouverture', 'est-fermeture');
    void cadre.offsetWidth;
    cadre.classList.add('est-fermeture');

    planifier(function () {
      cadre.hidden = true;
      cadre.classList.remove('est-fermeture');
      if (sortante) {
        sortante.hidden = true;
        sortante.classList.remove('est-sortante', 'est-entrante');
      }
      dejaFerme = true;
      vueCourante = 'jeu';
      majCadre('jeu');
      if (ancien) {
        if (flashJeu) flashJeu.hidden = false;
        planifier(function () {
          if (flashJeu) flashJeu.hidden = true;
        }, DUREE_SCENE);
      }
      annoncerVue('jeu');
      focaliserTitre('jeu');
      occupe = false;
    }, DUREE_FERMETURE + 10);
  }

  function lancerTransition(cible) {
    var depart = vueCourante;
    var reduit = mouvementReduit();
    var ancien = etat === 'ancien';

    if (cible === 'jeu') {
      fermerVersJeu();
      return;
    }

    if (depart === 'jeu') {
      ouvrirCadreDepuisJeu(cible);
      return;
    }

    if (reduit) {
      echangerVueInstantanee(cible);
      if (ancien) {
        montrerBandeauAncien();
        annoncer('tr-annonces-actions', 'Ancien comportement\u00a0: fermeture puis réouverture de l’écran, sans mouvement.');
      }
      occupe = false;
      return;
    }

    if (ancien) {
      transitionAncienneVers(cible);
      return;
    }

    transitionFluideVers(cible);
  }

  function naviguer(cible) {
    if (occupe) return;
    if (!VUES[cible]) return;
    if (cible === vueCourante) return;

    occupe = true;

    if (chargementActif()) {
      montrerChargement(true);
      planifier(function () {
        montrerChargement(false);
        lancerTransition(cible);
      }, DUREE_CHARGEMENT);
      return;
    }

    lancerTransition(cible);
  }

  function retourArriere() {
    if (occupe || vueCourante === 'jeu') return;
    if (vueCourante === 'e1') {
      naviguer('jeu');
    } else {
      naviguer('e1');
    }
  }

  /* ------------------------------------------------------------------
     Actions de démonstration (quêtes, caisses)
     ------------------------------------------------------------------ */
  function brancherActionsDemo() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-reclamer]'), function (bouton) {
      bouton.addEventListener('click', function () {
        var quete = elementProche(bouton, '.tr-quete');
        if (!quete) return;

        var badge = quete.querySelector('[data-etat-reclamation]');
        if (badge) {
          badge.textContent = 'Récompense réclamée';
          badge.setAttribute('data-cle', 'tideworn.quests.claimed');
          badge.classList.remove('tr-badge--or');
          badge.classList.add('tr-badge--ok');
        }
        bouton.hidden = true;

        var titre = quete.querySelector('.tr-quete-titre');
        if (titre) {
          titre.setAttribute('tabindex', '-1');
          try {
            titre.focus({ preventScroll: true });
          } catch (erreur) {
            titre.focus();
          }
        }
        var nom = titre ? titre.textContent : '';
        annoncer('tr-annonces-actions', 'Récompense réclamée — ' + nom + '.');
      });
    });

    Array.prototype.forEach.call(document.querySelectorAll('[data-ouvrir-caisse]'), function (bouton) {
      bouton.addEventListener('click', function () {
        var caisse = elementProche(bouton, '.tr-caisse');
        if (!caisse) return;

        var statut = caisse.querySelector('[data-statut-caisse]');
        var titre = caisse.querySelector('.tr-caisse-titre');
        var nom = titre ? titre.textContent : 'Caisse';

        if (statut) {
          statut.textContent = 'Indisponible dans cette démo — aucun achat réel.';
        }
        annoncer('tr-annonces-actions', nom + '\u00a0: action de démonstration indisponible, aucun achat réel.');
      });
    });
  }

  /* ------------------------------------------------------------------
     Écouteurs
     ------------------------------------------------------------------ */
  function brancherEvenements() {
    /* Navigation par boutons (scénario, tuiles, actions) et retours */
    document.addEventListener('click', function (evenement) {
      var declencheur = elementProche(evenement.target, '[data-vers]');
      if (declencheur) {
        if (declencheur.disabled) return;
        evenement.preventDefault();
        naviguer(declencheur.getAttribute('data-vers'));
        return;
      }

      var retour = elementProche(evenement.target, '[data-action="retour"]');
      if (retour) {
        evenement.preventDefault();
        retourArriere();
      }
    });

    /* Bascule de comparaison « Ancien comportement » */
    if (basculeAncien) {
      basculeAncien.addEventListener('click', function () {
        var actif = basculeAncien.getAttribute('aria-pressed') === 'true';
        appliquerEtat(actif ? 'normal' : 'ancien', true);
      });
    }

    /* Option « Chargement simulé (600 ms) » */
    if (optionChargement) {
      optionChargement.addEventListener('change', function () {
        if (optionChargement.checked) {
          appliquerEtat('chargement', true);
        } else if (etat === 'chargement') {
          appliquerEtat('normal', true);
        }
      });
    }

    /* Boutons d'états de démo */
    Array.prototype.forEach.call(boutonsEtats, function (bouton) {
      bouton.addEventListener('click', function () {
        appliquerEtat(bouton.getAttribute('data-etat-cible'), true);
      });
    });

    /* Barre d'états : flèches, Début, Fin (focus mobile) */
    if (barreOutils) {
      barreOutils.addEventListener('keydown', function (evenement) {
        var cible = evenement.target;
        if (!cible || cible.getAttribute('data-etat-cible') === null) return;

        if (evenement.key === 'ArrowRight' || evenement.key === 'ArrowDown') {
          evenement.preventDefault();
          focaliserBoutonEtat(indexToolbar + 1);
        } else if (evenement.key === 'ArrowLeft' || evenement.key === 'ArrowUp') {
          evenement.preventDefault();
          focaliserBoutonEtat(indexToolbar - 1);
        } else if (evenement.key === 'Home') {
          evenement.preventDefault();
          focaliserBoutonEtat(0);
        } else if (evenement.key === 'End') {
          evenement.preventDefault();
          focaliserBoutonEtat(boutonsEtats.length - 1);
        }
      });
    }

    /* Clavier global : Échap = retour ; chiffres 1–4 = états de démo */
    document.addEventListener('keydown', function (evenement) {
      if (evenement.defaultPrevented) return;

      if (evenement.key === 'Escape') {
        if (vueCourante !== 'jeu') {
          evenement.preventDefault();
          retourArriere();
        }
        return;
      }

      if (evenement.ctrlKey || evenement.metaKey || evenement.altKey) return;

      var cible = evenement.target;
      if (cible && (cible.tagName === 'INPUT' || cible.tagName === 'TEXTAREA' || cible.tagName === 'SELECT' || cible.isContentEditable)) {
        return;
      }

      if (evenement.key >= '1' && evenement.key <= '4') {
        var index = parseInt(evenement.key, 10) - 1;
        if (ETATS[index]) {
          evenement.preventDefault();
          appliquerEtat(ETATS[index], true);
        }
      }
    });
  }

  /* ------------------------------------------------------------------
     Initialisation
     ------------------------------------------------------------------ */
  function initialiser() {
    appliquerEtat(etat, false);

    Object.keys(vues).forEach(function (code) {
      var vue = vues[code];
      vue.classList.remove('est-sortante', 'est-entrante');
      if (code === 'e1') {
        vue.hidden = false;
        vue.removeAttribute('inert');
      } else {
        vue.hidden = true;
        vue.setAttribute('inert', '');
      }
    });

    cadre.hidden = true;
    jeu.hidden = false;
    if (rappelJeu) rappelJeu.hidden = true;
    if (flashJeu) flashJeu.hidden = true;
    if (infoAncien) infoAncien.hidden = true;
    if (indicateurJeu) indicateurJeu.hidden = true;
    if (indicateurCadre) indicateurCadre.hidden = true;
    if (barreCadre) barreCadre.hidden = true;

    vueCourante = 'jeu';
    html.setAttribute('data-vue', 'jeu');

    if (requeteMouvement) {
      if (typeof requeteMouvement.addEventListener === 'function') {
        requeteMouvement.addEventListener('change', majInfoDemo);
      } else if (typeof requeteMouvement.addListener === 'function') {
        requeteMouvement.addListener(majInfoDemo);
      }
    }

    brancherActionsDemo();
    brancherEvenements();
    ajusterCadre();
    window.addEventListener('resize', ajusterCadre);
  }

  initialiser();
})();
