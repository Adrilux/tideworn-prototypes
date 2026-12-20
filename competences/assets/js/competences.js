/*!
 * competences.js — interactions locales de E3 « Arbre de compétences par catégorie »
 * --------------------------------------------------------------------------------
 * Prototype Tideworn (direction B « Port englouti »). Aucune dépendance,
 * aucun accès réseau, aucune persistance : l’état vit uniquement en mémoire.
 *
 * Choix d’accessibilité documenté :
 *  - catégories : role="tablist" / role="tab" / role="tabpanel", activation
 *    automatique au flèches ←/→ et Origine/Fin ;
 *  - arbre : conteneur role="tree" et nœuds <button role="treeitem"> avec
 *    aria-selected, tabindex mobile, flèches spatiales, Origine/Fin,
 *    Entrée/Espace sélectionne (clic natif du bouton) ;
 *  - confirmation : role="alertdialog", aria-modal="true", focus piégé.
 */
(function () {
  'use strict';

  /* ---------------------------------------------------------------------
     Textes (valeurs exactes de fr_fr.json et clés proposées au §4.3)
     --------------------------------------------------------------------- */
  var TEXTES = {
    'tideworn.skills.category.combat': 'Combat',
    'tideworn.skills.category.defense': 'Défense',
    'tideworn.skills.category.endurance': 'Endurance',
    'tideworn.skills.category.exploration': 'Exploration',
    'tideworn.skills.category.artisanat': 'Artisanat',
    'tideworn.skills.category.count': '%s/%s',
    'tideworn.skills.category.combat.hint': 'Frappez plus fort et plus juste.',
    'tideworn.skills.category.defense.hint': 'Encaissez les coups de la marée.',
    'tideworn.skills.category.endurance.hint': 'Tenez l’effort plus longtemps.',
    'tideworn.skills.category.exploration.hint': 'Repérez les quais et leurs secrets.',
    'tideworn.skills.category.artisanat.hint': 'Façonnez ce que le port réclame.',
    'tideworn.skills.state.unlocked': 'Débloquée',
    'tideworn.skills.state.available': 'Disponible',
    'tideworn.skills.state.locked': 'Verrouillée',
    'tideworn.skills.state.selected': 'Sélectionnée',
    'tideworn.skills.placeholder.label': 'Emplacement réservé',
    'tideworn.skills.placeholder.short': 'À venir',
    'tideworn.skills.placeholder.hint': 'Contenu à définir',
    'tideworn.skills.placeholder.detail': 'Cette case de l’arbre est prête\u202f: son contenu (nom, effet, coût et prérequis) sera défini prochainement.',
    'tideworn.skills.error.placeholder': 'Emplacement réservé\u202f—\u202fcompétence à venir.',
    'tideworn.skills.unlock': 'Débloquer',
    'tideworn.skills.cost': 'Coût\u202f: %s point(s)',
    'tideworn.skills.prerequisites': 'Prérequis',
    'tideworn.skills.prerequisites.none': 'Aucun',
    'tideworn.skills.prerequisite.met': 'Prérequis rempli',
    'tideworn.skills.prerequisite.missing': 'Prérequis manquant',
    'tideworn.skills.locked.reason': 'Prérequis manquant\u202f: %s',
    'tideworn.skills.confirm.eyebrow': 'Déblocage',
    'tideworn.skills.confirm.title': 'Confirmer le déblocage',
    'tideworn.skills.confirm.text': 'Dépenser %s point(s) pour débloquer «\u202f%s\u202f»\u00a0?',
    'tideworn.skills.confirm.yes': 'Confirmer',
    'tideworn.skills.confirm.cancel': 'Annuler',
    'tideworn.skills.feedback.unlocked': 'Compétence débloquée\u202f: %s · %s point(s) restant(s)',
    'tideworn.skills.no_points': 'Aucun point de compétence disponible',
    'tideworn.skills.demo.zero': 'Démo\u202f: 0 point',
    'tideworn.skills.demo.restore': 'Démo\u202f: rendre les points',
    'tideworn.skills.error.already_unlocked': 'Compétence déjà débloquée.',
    'tideworn.skills.error.no_points': 'Points de compétence insuffisants.',
    'tideworn.skills.level': 'Niveau %s',
    'tideworn.skills.level_label': 'Niveau',
    'tideworn.skills.cost_label': 'Coût',
    'tideworn.skills.cost_value': '%s point(s)',
    'tideworn.skills.cross_prereq': 'Prérequis dans une autre catégorie\u202f: %s',
    'tideworn.skills.effect': 'Effet',
    'tideworn.skills.effect.manier_hache': 'Dégâts de hache +10 %',
    'tideworn.skills.effect.robustesse': 'Résistance +2',
    'tideworn.skills.effect.souffle_des_flots': 'Endurance maximale +10',
    'tideworn.skills.effect.oeil_du_quai': 'Portée de repérage +8 blocs',
    'tideworn.skills.effect.pied_marin': 'Vitesse sur les quais +5 %',
    'tideworn.skills.tree.aria': 'Arbre de compétences — %s',
    'tideworn.skills.tabs.aria': 'Catégories de compétences',
    'tideworn.skills.character_preview': 'Aperçu de démonstration de la fiche du personnage.',
    'tideworn.book.skills.points': 'Points disponibles : %s',
    'tideworn.menu.skills.manier_hache.label': 'Manier la hache',
    'tideworn.menu.skills.manier_hache.description': 'Améliore l’efficacité de vos coups de hache au combat.',
    'tideworn.menu.skills.robustesse.label': 'Robustesse',
    'tideworn.menu.skills.robustesse.description': 'Endurcit votre corps pour encaisser davantage de dégâts.',
    'tideworn.menu.skills.souffle_des_flots.label': 'Souffle des flots',
    'tideworn.menu.skills.souffle_des_flots.description': 'Renforce votre endurance pour tenir plus longtemps dans l’effort.',
    'tideworn.skills.oeil_du_quai.label': 'Œil du quai',
    'tideworn.skills.oeil_du_quai.description': 'Aiguise votre regard sur les quais\u202f: repère les prises et les ombres qui bougent.',
    'tideworn.skills.pied_marin.label': 'Pied marin',
    'tideworn.skills.pied_marin.description': 'Affermit votre pas sur les pontons glissants et les rochers mouillés.'
  };

  var CLES_CAT = {
    combat: 'tideworn.skills.category.combat',
    defense: 'tideworn.skills.category.defense',
    endurance: 'tideworn.skills.category.endurance',
    exploration: 'tideworn.skills.category.exploration',
    artisanat: 'tideworn.skills.category.artisanat'
  };

  var LIBELLES_DEMO = {
    normal: 'Normal',
    zero: '0 point',
    chargement: 'Chargement',
    vide: 'Vide',
    erreur: 'Erreur'
  };

  function t(cle) {
    return Object.prototype.hasOwnProperty.call(TEXTES, cle) ? TEXTES[cle] : cle;
  }

  function format(cle, valeurs) {
    var index = 0;
    return t(cle).replace(/%s/g, function () {
      var valeur = valeurs[index];
      index += 1;
      return valeur === undefined ? '' : String(valeur);
    });
  }

  /* ---------------------------------------------------------------------
     Données de démo : 5 catégories, 5 nœuds réels, 12 emplacements réservés
     --------------------------------------------------------------------- */
  var ORDRE = ['combat', 'defense', 'endurance', 'exploration', 'artisanat'];

  var IDS_CAT = {
    combat: ['manier_hache', 'combat_2', 'combat_3', 'combat_4'],
    defense: ['robustesse', 'defense_2', 'defense_3', 'defense_4'],
    endurance: ['souffle_des_flots', 'endurance_2'],
    exploration: ['oeil_du_quai', 'pied_marin', 'exploration_3'],
    artisanat: ['artisanat_1', 'artisanat_2', 'artisanat_3']
  };

  var NOEUDS = {
    manier_hache: {
      cat: 'combat', nom: 'Manier la hache',
      cleNom: 'tideworn.menu.skills.manier_hache.label',
      desc: 'Améliore l’efficacité de vos coups de hache au combat.',
      cleDesc: 'tideworn.menu.skills.manier_hache.description',
      effet: 'Dégâts de hache +10 %', cleEffet: 'tideworn.skills.effect.manier_hache',
      cout: 1, prerequis: [], pos: { x: 20, y: 60 }
    },
    combat_2: { cat: 'combat', placeholder: true, pos: { x: 40, y: 32 } },
    combat_3: { cat: 'combat', placeholder: true, pos: { x: 61, y: 66 } },
    combat_4: { cat: 'combat', placeholder: true, pos: { x: 80, y: 38 } },
    robustesse: {
      cat: 'defense', nom: 'Robustesse',
      cleNom: 'tideworn.menu.skills.robustesse.label',
      desc: 'Endurcit votre corps pour encaisser davantage de dégâts.',
      cleDesc: 'tideworn.menu.skills.robustesse.description',
      effet: 'Résistance +2', cleEffet: 'tideworn.skills.effect.robustesse',
      cout: 1, prerequis: [], pos: { x: 50, y: 82 }
    },
    defense_2: { cat: 'defense', placeholder: true, pos: { x: 45, y: 58 } },
    defense_3: { cat: 'defense', placeholder: true, pos: { x: 55, y: 36 } },
    defense_4: { cat: 'defense', placeholder: true, pos: { x: 50, y: 14 } },
    souffle_des_flots: {
      cat: 'endurance', nom: 'Souffle des flots',
      cleNom: 'tideworn.menu.skills.souffle_des_flots.label',
      desc: 'Renforce votre endurance pour tenir plus longtemps dans l’effort.',
      cleDesc: 'tideworn.menu.skills.souffle_des_flots.description',
      effet: 'Endurance maximale +10', cleEffet: 'tideworn.skills.effect.souffle_des_flots',
      cout: 1, prerequis: ['manier_hache', 'robustesse'], pos: { x: 32, y: 68 }
    },
    endurance_2: { cat: 'endurance', placeholder: true, pos: { x: 72, y: 26 } },
    oeil_du_quai: {
      cat: 'exploration', nom: 'Œil du quai',
      cleNom: 'tideworn.skills.oeil_du_quai.label',
      desc: 'Aiguise votre regard sur les quais\u202f: repère les prises et les ombres qui bougent.',
      cleDesc: 'tideworn.skills.oeil_du_quai.description',
      effet: 'Portée de repérage +8 blocs', cleEffet: 'tideworn.skills.effect.oeil_du_quai',
      cout: 1, prerequis: [], pos: { x: 28, y: 50 }
    },
    pied_marin: {
      cat: 'exploration', nom: 'Pied marin',
      cleNom: 'tideworn.skills.pied_marin.label',
      desc: 'Affermit votre pas sur les pontons glissants et les rochers mouillés.',
      cleDesc: 'tideworn.skills.pied_marin.description',
      effet: 'Vitesse sur les quais +5 %', cleEffet: 'tideworn.skills.effect.pied_marin',
      cout: 1, prerequis: ['oeil_du_quai'], pos: { x: 70, y: 24 }
    },
    exploration_3: { cat: 'exploration', placeholder: true, pos: { x: 70, y: 76 } },
    artisanat_1: { cat: 'artisanat', placeholder: true, pos: { x: 28, y: 48 } },
    artisanat_2: { cat: 'artisanat', placeholder: true, pos: { x: 50, y: 22 } },
    artisanat_3: { cat: 'artisanat', placeholder: true, pos: { x: 72, y: 48 } }
  };

  var LIENS = {
    combat: [['manier_hache', 'combat_2'], ['combat_2', 'combat_3'], ['combat_3', 'combat_4']],
    defense: [['robustesse', 'defense_2'], ['defense_2', 'defense_3'], ['defense_3', 'defense_4']],
    endurance: [['souffle_des_flots', 'endurance_2']],
    exploration: [['oeil_du_quai', 'pied_marin'], ['oeil_du_quai', 'exploration_3']],
    artisanat: [['artisanat_1', 'artisanat_2'], ['artisanat_2', 'artisanat_3']]
  };

  var EMBLEME_PAR_CAT = {
    combat: 'hache',
    defense: 'bouclier',
    endurance: 'souffle',
    exploration: 'longue_vue',
    artisanat: 'enclume'
  };

  /* ---------------------------------------------------------------------
     Icônes SVG inline (statiques, sans ressource externe)
     --------------------------------------------------------------------- */
  var ICONES = {
    hache: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" focusable="false"><path d="M6 21L16 5"/><path d="M13.5 8c2.2-2 4.8-2.4 7-1.3-.6 2.7-2.7 4.3-5.5 4.2-.9-.1-1.6-.4-2.2-1z"/><path d="M4.5 19l-1.7 1.7 2 2 1.7-1.7"/><path d="M18 3l2.6 3.4L18 9"/></svg>',
    bouclier: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" focusable="false"><path d="M12 3l8 3v6c0 4.5-3.2 7.6-8 9-4.8-1.4-8-4.5-8-9V6z"/><path d="M12 7v10"/><path d="M8 11h8"/></svg>',
    souffle: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" focusable="false"><path d="M3 15c2.2-2.2 4.4-2.2 6.6 0s4.4 2.2 6.6 0 3.3-2.2 4.8 0"/><path d="M3 19c2.2-2.2 4.4-2.2 6.6 0s4.4 2.2 6.6 0 3.3-2.2 4.8 0"/><path d="M8 10c1.5-2.5 2.5-3.8 4-5 1.5 1.2 2.5 2.5 4 5"/><path d="M12 5v4"/></svg>',
    longue_vue: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" focusable="false"><path d="M4 16L17 7l4 5-13 9z"/><path d="M8 14l3.5 4.5"/><circle cx="19" cy="5" r="1.4"/><path d="M19 7v3"/><path d="M15.5 6.5l1.6-1"/></svg>',
    enclume: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" focusable="false"><path d="M4 16c0-3.2 2.2-5 5-5h6c2.8 0 5 1.8 5 5v2H4z"/><path d="M10 11l2-7 2 7"/><path d="M6 20h12"/><path d="M14 15l4 4"/></svg>',
    interrogation: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" focusable="false"><circle cx="8" cy="8" r="6"/><path d="M6.2 6.3a1.9 1.9 0 1 1 2.6 1.8c-.6.3-.8.7-.8 1.4"/><circle cx="8" cy="12" r=".5" fill="currentColor"/></svg>',
    coche: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" focusable="false"><path d="M3 8.5l3.2 3.2L13 4.5"/></svg>',
    cadenas: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" focusable="false"><rect x="3" y="7" width="10" height="7" rx="1.5"/><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2"/></svg>',
    losange: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" focusable="false"><path d="M8 2.5L13.5 8 8 13.5 2.5 8z"/></svg>'
  };

  var ORNEMENT = '<svg class="tw-ornement" viewBox="0 0 600 380" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">' +
    '<g fill="none" stroke="rgba(169,183,174,.42)" stroke-width="1">' +
    '<circle cx="300" cy="190" r="150"/>' +
    '<circle cx="300" cy="190" r="104"/>' +
    '<circle cx="300" cy="190" r="58"/>' +
    '<path d="M300 42v296M152 190h296M195 85l210 210M405 85L195 295"/>' +
    '</g>' +
    '<polygon points="300,54 314,170 432,190 314,210 300,326 286,210 168,190 286,170" fill="rgba(201,162,74,.1)" stroke="rgba(201,162,74,.24)" stroke-width="1"/>' +
    '<polygon points="300,54 314,170 432,190 314,210 300,326 286,210 168,190 286,170" fill="none" stroke="rgba(169,183,174,.25)" stroke-width="1" transform="rotate(45 300 190)"/>' +
    '</svg>';

  /* ---------------------------------------------------------------------
     État en mémoire
     --------------------------------------------------------------------- */
  var etat = {
    points: 3,
    zero: false,
    etatDemo: 'normal',
    catActive: 'combat',
    selection: {},
    debloques: { robustesse: true },
    noeudAConfirmer: null,
    dernierFocus: null
  };

  ORDRE.forEach(function (cat) {
    etat.selection[cat] = IDS_CAT[cat][0];
  });

  var els = {};

  /* ---------------------------------------------------------------------
     Aides d’état
     --------------------------------------------------------------------- */
  function etatNoeud(id) {
    var n = NOEUDS[id];
    if (n.placeholder) {
      return 'a-venir';
    }
    if (etat.debloques[id]) {
      return 'debloquee';
    }
    var complet = n.prerequis.every(function (pid) {
      return !!etat.debloques[pid];
    });
    return complet ? 'disponible' : 'verrouillee';
  }

  function pointsEffectifs() {
    return etat.zero ? 0 : etat.points;
  }

  function nomNoeud(id) {
    var n = NOEUDS[id];
    return n.placeholder ? t('tideworn.skills.placeholder.label') : n.nom;
  }

  function nomEtat(code) {
    var cles = {
      debloquee: 'tideworn.skills.state.unlocked',
      disponible: 'tideworn.skills.state.available',
      verrouillee: 'tideworn.skills.state.locked',
      'a-venir': 'tideworn.skills.placeholder.short'
    };
    return t(cles[code]);
  }

  function cleEtat(code) {
    var cles = {
      debloquee: 'tideworn.skills.state.unlocked',
      disponible: 'tideworn.skills.state.available',
      verrouillee: 'tideworn.skills.state.locked',
      'a-venir': 'tideworn.skills.placeholder.short'
    };
    return cles[code];
  }

  function iconeEtat(code) {
    var icones = {
      debloquee: ICONES.coche,
      disponible: ICONES.losange,
      verrouillee: ICONES.cadenas,
      'a-venir': ICONES.interrogation
    };
    return icones[code];
  }

  function compteDebloques(cat) {
    return IDS_CAT[cat].filter(function (id) {
      return !NOEUDS[id].placeholder && !!etat.debloques[id];
    }).length;
  }

  function annoncerTexte(message) {
    els.annonce.textContent = '';
    window.setTimeout(function () {
      els.annonce.textContent = message;
    }, 30);
  }

  /* ---------------------------------------------------------------------
     Construction des arbres
     --------------------------------------------------------------------- */
  function etiquetteNoeud(id, codeEtat, selectionne) {
    var n = NOEUDS[id];
    var morceaux = [nomNoeud(id), nomEtat(codeEtat)];
    if (n.placeholder) {
      morceaux.push(t('tideworn.skills.placeholder.hint'));
    } else {
      morceaux.push(format('tideworn.skills.cost', [n.cout]));
      var nomsPrereq = n.prerequis.map(nomNoeud);
      morceaux.push(t('tideworn.skills.prerequisites') + ' : ' + (nomsPrereq.length ? nomsPrereq.join(', ') : t('tideworn.skills.prerequisites.none')));
      if (etat.debloques[id]) {
        morceaux.push(format('tideworn.skills.level', ['I']));
      }
    }
    if (selectionne) {
      morceaux.push(t('tideworn.skills.state.selected'));
    }
    return morceaux.join(', ');
  }

  function creerNoeud(id) {
    var n = NOEUDS[id];
    var bouton = document.createElement('button');
    bouton.type = 'button';
    bouton.className = 'tw-noeud';
    bouton.setAttribute('role', 'treeitem');
    bouton.setAttribute('aria-selected', 'false');
    bouton.dataset.noeud = id;
    bouton.dataset.cat = n.cat;
    bouton.style.left = n.pos.x + '%';
    bouton.style.top = n.pos.y + '%';
    bouton.tabIndex = -1;

    var tete = document.createElement('span');
    tete.className = 'tw-noeud-tete';
    var icone = document.createElement('span');
    icone.className = 'tw-noeud-icone';
    icone.setAttribute('aria-hidden', 'true');
    icone.innerHTML = n.placeholder ? ICONES.interrogation : ICONES[EMBLEME_PAR_CAT[n.cat]];
    var nom = document.createElement('span');
    nom.className = 'tw-noeud-nom';
    nom.textContent = nomNoeud(id);
    tete.appendChild(icone);
    tete.appendChild(nom);

    var pied = document.createElement('span');
    pied.className = 'tw-noeud-pied';
    var cout = document.createElement('span');
    cout.className = 'tw-noeud-cout';
    var badge = document.createElement('span');
    badge.className = 'tw-noeud-badge';
    pied.appendChild(cout);
    pied.appendChild(badge);

    bouton.appendChild(tete);
    bouton.appendChild(pied);

    bouton.addEventListener('click', function () {
      selectionner(n.cat, id, true);
    });
    bouton.addEventListener('focus', function () {
      majTabindex(n.cat, id);
    });
    bouton.addEventListener('keydown', function (ev) {
      clavierNoeud(ev, n.cat);
    });

    return bouton;
  }

  function construireArbres() {
    ORDRE.forEach(function (cat) {
      var arbre = document.querySelector('[data-arbre="' + cat + '"]');
      if (!arbre) {
        return;
      }

      var gabarit = document.createElement('div');
      gabarit.innerHTML = ORNEMENT;
      while (gabarit.firstChild) {
        arbre.insertBefore(gabarit.firstChild, arbre.firstChild);
      }

      IDS_CAT[cat].forEach(function (id) {
        arbre.appendChild(creerNoeud(id));
      });

      if (cat === 'endurance') {
        var etiquette = document.createElement('span');
        etiquette.className = 'tw-noeud-etiquette-transverse';
        etiquette.setAttribute('data-cle', 'tideworn.skills.cross_prereq');
        etiquette.textContent = format('tideworn.skills.cross_prereq', [
          t(CLES_CAT.combat) + ' · ' + t(CLES_CAT.defense)
        ]);
        etiquette.style.left = '26%';
        etiquette.style.top = '22%';
        arbre.appendChild(etiquette);
      }
    });
  }

  function majTabindex(cat, idFocus) {
    var arbre = document.querySelector('[data-arbre="' + cat + '"]');
    if (!arbre) {
      return;
    }
    var boutons = arbre.querySelectorAll('.tw-noeud');
    Array.prototype.forEach.call(boutons, function (b) {
      b.tabIndex = b.dataset.noeud === idFocus ? 0 : -1;
    });
  }

  function majNoeuds(cat) {
    var arbre = document.querySelector('[data-arbre="' + cat + '"]');
    if (!arbre) {
      return;
    }
    var idSelection = etat.selection[cat];
    var boutons = arbre.querySelectorAll('.tw-noeud');
    Array.prototype.forEach.call(boutons, function (bouton) {
      var id = bouton.dataset.noeud;
      var n = NOEUDS[id];
      var codeEtat = etatNoeud(id);
      var selectionne = id === idSelection;

      bouton.classList.remove('est-disponible', 'est-debloquee', 'est-verrouillee', 'est-a-venir', 'est-selectionnee');
      bouton.classList.add('est-' + codeEtat);
      if (selectionne) {
        bouton.classList.add('est-selectionnee');
      }
      bouton.setAttribute('aria-selected', selectionne ? 'true' : 'false');
      bouton.title = nomNoeud(id);

      var cout = bouton.querySelector('.tw-noeud-cout');
      if (n.placeholder) {
        cout.textContent = '—';
      } else {
        cout.textContent = n.cout + ' pt';
      }

      var badge = bouton.querySelector('.tw-noeud-badge');
      badge.innerHTML = iconeEtat(codeEtat) + '<span></span>';
      badge.lastChild.textContent = nomEtat(codeEtat);

      bouton.setAttribute('aria-label', etiquetteNoeud(id, codeEtat, selectionne));
    });
    majTabindex(cat, idSelection || IDS_CAT[cat][0]);
  }

  /* ---------------------------------------------------------------------
     Liens SVG
     --------------------------------------------------------------------- */
  function mesurerCarte(arbre, id) {
    var el = arbre.querySelector('[data-noeud="' + id + '"]');
    if (el) {
      var r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        return { demiL: r.width / 2, demiH: r.height / 2 };
      }
    }
    return { demiL: 61, demiH: 36 };
  }

  function rognage(dx, dy, longueur, carte, marge) {
    var ux = Math.abs(dx) / longueur;
    var uy = Math.abs(dy) / longueur;
    var t = Infinity;
    if (ux > 0.0001) {
      t = Math.min(t, (carte.demiL + marge) / ux);
    }
    if (uy > 0.0001) {
      t = Math.min(t, (carte.demiH + marge) / uy);
    }
    return isFinite(t) ? t : 0;
  }

  function dessinerLiens(cat) {
    var arbre = document.querySelector('[data-arbre="' + cat + '"]');
    if (!arbre) {
      return;
    }
    var largeur = arbre.clientWidth;
    var hauteur = arbre.clientHeight;
    if (!largeur || !hauteur) {
      return;
    }
    var svg = arbre.querySelector('.tw-liens');
    if (!svg) {
      return;
    }
    svg.setAttribute('viewBox', '0 0 ' + largeur + ' ' + hauteur);

    var marqueLigne = 3;
    var marques = '';
    LIENS[cat].forEach(function (paire) {
      var a = NOEUDS[paire[0]];
      var b = NOEUDS[paire[1]];
      var ax = a.pos.x / 100 * largeur;
      var ay = a.pos.y / 100 * hauteur;
      var bx = b.pos.x / 100 * largeur;
      var by = b.pos.y / 100 * hauteur;
      var dx = bx - ax;
      var dy = by - ay;
      var longueur = Math.sqrt(dx * dx + dy * dy) || 1;
      var carteA = mesurerCarte(arbre, paire[0]);
      var carteB = mesurerCarte(arbre, paire[1]);
      var tA = rognage(dx, dy, longueur, carteA, marqueLigne);
      var tB = rognage(dx, dy, longueur, carteB, marqueLigne);
      var visible = longueur - tA - tB;
      if (visible <= 1) {
        return;
      }
      var ux = dx / longueur;
      var uy = dy / longueur;
      var x1 = ax + ux * tA;
      var y1 = ay + uy * tA;
      var x2 = bx - ux * tB;
      var y2 = by - uy * tB;
      var etatCible = etatNoeud(paire[1]);
      var classe = etatCible === 'debloquee' ? 'lien--debloque' : (etatCible === 'disponible' ? 'lien--disponible' : 'lien--attente');
      marques += '<path class="' + classe + '" d="M ' + x1.toFixed(1) + ' ' + y1.toFixed(1) + ' L ' + x2.toFixed(1) + ' ' + y2.toFixed(1) + '"/>';
    });

    if (cat === 'endurance') {
      var source = NOEUDS.souffle_des_flots;
      var carteSource = mesurerCarte(arbre, 'souffle_des_flots');
      var sx = source.pos.x / 100 * largeur - carteSource.demiL - 6;
      var sy = source.pos.y / 100 * hauteur;
      var px = 0.04 * largeur;
      var lx = 0.26 * largeur;
      var ly = 0.22 * hauteur;
      marques += '<path class="lien--transverse" d="M ' + sx.toFixed(1) + ' ' + sy.toFixed(1) + ' L ' + px.toFixed(1) + ' ' + sy.toFixed(1) + ' L ' + px.toFixed(1) + ' ' + ly.toFixed(1) + ' L ' + lx.toFixed(1) + ' ' + ly.toFixed(1) + '"/>';
    }

    svg.innerHTML = marques;
  }

  /* ---------------------------------------------------------------------
     Sélection et panneau de détail
     --------------------------------------------------------------------- */
  function selectionner(cat, id, annoncer) {
    etat.selection[cat] = id;
    majNoeuds(cat);
    majTabindex(cat, id);
    renderDetail();
    if (annoncer) {
      annoncerTexte(nomNoeud(id) + ' — ' + nomEtat(etatNoeud(id)));
    }
  }

  function renderDetail() {
    var cat = etat.catActive;
    var id = etat.selection[cat] || IDS_CAT[cat][0];
    var n = NOEUDS[id];
    var codeEtat = etatNoeud(id);
    var estReserve = !!n.placeholder;

    els.detailCategorie.textContent = t(CLES_CAT[cat]);
    els.detailCategorie.setAttribute('data-cle', CLES_CAT[cat]);
    els.detailNom.textContent = nomNoeud(id);
    if (estReserve) {
      els.detailNom.setAttribute('data-cle', 'tideworn.skills.placeholder.label');
    } else {
      els.detailNom.setAttribute('data-cle', n.cleNom);
    }

    els.detailEtat.className = 'tw-badge tw-badge--' + codeEtat;
    els.detailEtat.textContent = nomEtat(codeEtat);

    els.detailIcone.innerHTML = estReserve ? ICONES.interrogation : ICONES[EMBLEME_PAR_CAT[cat]];
    els.detailDesc.textContent = estReserve ? t('tideworn.skills.error.placeholder') : n.desc;
    els.detailDesc.setAttribute('data-cle', estReserve ? 'tideworn.skills.error.placeholder' : n.cleDesc);

    els.detailListe.hidden = estReserve;
    els.detailReserve.hidden = !estReserve;
    els.btnDebloquer.hidden = estReserve;
    els.raison.hidden = true;
    els.raison.textContent = '';
    els.raison.removeAttribute('data-cle');

    if (estReserve) {
      els.btnDebloquer.disabled = true;
      els.btnDebloquer.removeAttribute('aria-describedby');
      return;
    }

    els.effet.textContent = n.effet;
    els.effet.setAttribute('data-cle', n.cleEffet);

    var gabaritCout = t('tideworn.skills.cost_value');
    var segments = gabaritCout.split('%s');
    els.cout.textContent = '';
    els.cout.appendChild(document.createTextNode(segments[0] || ''));
    var valeur = document.createElement('strong');
    valeur.textContent = String(n.cout);
    els.cout.appendChild(valeur);
    els.cout.appendChild(document.createTextNode(segments[1] || ''));
    els.cout.setAttribute('data-cle', 'tideworn.skills.cost_value');

    els.prerequis.textContent = '';
    if (!n.prerequis.length) {
      els.prerequis.textContent = t('tideworn.skills.prerequisites.none');
      els.prerequis.setAttribute('data-cle', 'tideworn.skills.prerequisites.none');
    } else {
      els.prerequis.removeAttribute('data-cle');
      var liste = document.createElement('ul');
      liste.className = 'tw-prereq-liste';
      liste.setAttribute('role', 'list');
      n.prerequis.forEach(function (pid) {
        var pn = NOEUDS[pid];
        var rempli = !!etat.debloques[pid];
        var item = document.createElement('li');
        item.className = 'tw-prereq-item';

        var nomPrereq = document.createElement('span');
        nomPrereq.className = 'tw-prereq-nom';
        nomPrereq.textContent = nomNoeud(pid);
        item.appendChild(nomPrereq);

        if (pn.cat !== cat) {
          var catPrereq = document.createElement('span');
          catPrereq.className = 'tw-prereq-cat';
          catPrereq.textContent = '(' + t(CLES_CAT[pn.cat]) + ')';
          item.appendChild(catPrereq);
        }

        var statut = document.createElement('span');
        statut.className = 'tw-prereq-statut ' + (rempli ? 'tw-prereq-statut--ok' : 'tw-prereq-statut--manquant');
        statut.textContent = t(rempli ? 'tideworn.skills.prerequisite.met' : 'tideworn.skills.prerequisite.missing');
        item.appendChild(statut);

        liste.appendChild(item);
      });
      els.prerequis.appendChild(liste);
    }

    els.niveau.textContent = codeEtat === 'debloquee' ? 'I' : '0';
    els.niveau.removeAttribute('data-cle');

    var raison = '';
    var cleRaison = '';
    if (codeEtat === 'debloquee') {
      raison = t('tideworn.skills.error.already_unlocked');
      cleRaison = 'tideworn.skills.error.already_unlocked';
    } else if (codeEtat === 'verrouillee') {
      var manquants = n.prerequis.filter(function (pid) {
        return !etat.debloques[pid];
      }).map(nomNoeud).join(' · ');
      raison = format('tideworn.skills.locked.reason', [manquants]);
      cleRaison = 'tideworn.skills.locked.reason';
    } else if (pointsEffectifs() < n.cout) {
      raison = t('tideworn.skills.error.no_points');
      cleRaison = 'tideworn.skills.error.no_points';
    }

    els.btnDebloquer.disabled = raison !== '';
    if (raison) {
      els.raison.textContent = raison;
      els.raison.setAttribute('data-cle', cleRaison);
      els.raison.hidden = false;
      els.btnDebloquer.setAttribute('aria-describedby', 'tw-detail-raison');
    } else {
      els.btnDebloquer.removeAttribute('aria-describedby');
    }
  }

  /* ---------------------------------------------------------------------
     Compteurs, points, onglets
     --------------------------------------------------------------------- */
  function majCompteurs() {
    ORDRE.forEach(function (cat) {
      var el = document.querySelector('[data-compteur="' + cat + '"]');
      if (el) {
        el.textContent = format('tideworn.skills.category.count', [compteDebloques(cat), IDS_CAT[cat].length]);
      }
    });
  }

  function majPoints() {
    var effectifs = pointsEffectifs();
    els.pointsValeur.textContent = String(effectifs);
    els.points.classList.toggle('est-vide', effectifs === 0);
    els.msgZero.hidden = effectifs !== 0;
    var texteBascule = etat.zero ? 'tideworn.skills.demo.restore' : 'tideworn.skills.demo.zero';
    els.bascule.textContent = t(texteBascule);
    els.bascule.setAttribute('data-cle', texteBascule);
    els.bascule.setAttribute('aria-pressed', etat.zero ? 'true' : 'false');
  }

  function activerOnglet(cat, donnerFocus, annoncer) {
    etat.catActive = cat;
    var onglets = document.querySelectorAll('[role="tab"]');
    Array.prototype.forEach.call(onglets, function (onglet) {
      var actif = onglet.dataset.cat === cat;
      onglet.setAttribute('aria-selected', actif ? 'true' : 'false');
      onglet.tabIndex = actif ? 0 : -1;
      if (actif && donnerFocus) {
        onglet.focus();
      }
    });
    var panneaux = document.querySelectorAll('[role="tabpanel"]');
    Array.prototype.forEach.call(panneaux, function (panneau) {
      panneau.hidden = panneau.dataset.cat !== cat;
    });
    if (!etat.selection[cat]) {
      etat.selection[cat] = IDS_CAT[cat][0];
    }
    majNoeuds(cat);
    renderDetail();
    dessinerLiens(cat);
    window.requestAnimationFrame(function () {
      dessinerLiens(cat);
      majIndiceDefilement(cat);
    });
    if (annoncer) {
      annoncerTexte(t(CLES_CAT[cat]) + ' — ' + format('tideworn.skills.category.count', [compteDebloques(cat), IDS_CAT[cat].length]));
    }
  }

  function majIndiceDefilement(cat) {
    var panneau = document.getElementById('tw-panneau-' + cat);
    if (!panneau) {
      return;
    }
    var zone = panneau.querySelector('.tw-arbre-zone');
    var indice = panneau.querySelector('.tw-scroll-hint');
    if (!zone || !indice) {
      return;
    }
    var defile = panneau.hidden ? false : zone.scrollHeight > zone.clientHeight + 1;
    indice.hidden = !defile;
  }

  /* ---------------------------------------------------------------------
     Clavier de l’arbre et des onglets
     --------------------------------------------------------------------- */
  function clavierNoeud(ev, cat) {
    var arbre = document.querySelector('[data-arbre="' + cat + '"]');
    if (!arbre) {
      return;
    }
    var boutons = Array.prototype.slice.call(arbre.querySelectorAll('.tw-noeud'));
    var courant = ev.currentTarget;

    if (ev.key === 'Home') {
      ev.preventDefault();
      if (boutons[0]) {
        boutons[0].focus();
      }
      return;
    }
    if (ev.key === 'End') {
      ev.preventDefault();
      if (boutons[boutons.length - 1]) {
        boutons[boutons.length - 1].focus();
      }
      return;
    }
    if (ev.key !== 'ArrowLeft' && ev.key !== 'ArrowRight' && ev.key !== 'ArrowUp' && ev.key !== 'ArrowDown') {
      return;
    }

    ev.preventDefault();
    var rect = courant.getBoundingClientRect();
    var cx = rect.left + rect.width / 2;
    var cy = rect.top + rect.height / 2;
    var meilleur = null;
    var meilleurScore = Infinity;

    boutons.forEach(function (b) {
      if (b === courant) {
        return;
      }
      var rb = b.getBoundingClientRect();
      var bx = rb.left + rb.width / 2;
      var by = rb.top + rb.height / 2;
      var dx = bx - cx;
      var dy = by - cy;
      var candidat = false;
      var score = 0;
      if (ev.key === 'ArrowLeft' && dx < -4) {
        candidat = true;
        score = -dx + Math.abs(dy) * 2;
      } else if (ev.key === 'ArrowRight' && dx > 4) {
        candidat = true;
        score = dx + Math.abs(dy) * 2;
      } else if (ev.key === 'ArrowUp' && dy < -4) {
        candidat = true;
        score = -dy + Math.abs(dx) * 2;
      } else if (ev.key === 'ArrowDown' && dy > 4) {
        candidat = true;
        score = dy + Math.abs(dx) * 2;
      }
      if (candidat && score < meilleurScore) {
        meilleurScore = score;
        meilleur = b;
      }
    });

    if (meilleur) {
      meilleur.focus();
    }
  }

  /* ---------------------------------------------------------------------
     Confirmation de déblocage
     --------------------------------------------------------------------- */
  function ouvrirConfirmation() {
    var cat = etat.catActive;
    var id = etat.selection[cat];
    var n = NOEUDS[id];
    if (!n || n.placeholder || els.btnDebloquer.disabled) {
      return;
    }
    etat.noeudAConfirmer = id;
    etat.dernierFocus = document.activeElement;
    els.confTexte.textContent = format('tideworn.skills.confirm.text', [n.cout, nomNoeud(id)]);
    if (els.normal) {
      els.normal.inert = true;
    }
    if (els.barreDemo) {
      els.barreDemo.inert = true;
    }
    els.voile.hidden = false;
    els.dialog.hidden = false;
    els.confAnnuler.focus();
  }

  function fermerConfirmation(rendreFocus) {
    els.voile.hidden = true;
    els.dialog.hidden = true;
    if (els.normal) {
      els.normal.inert = false;
    }
    if (els.barreDemo) {
      els.barreDemo.inert = false;
    }
    etat.noeudAConfirmer = null;
    if (!rendreFocus) {
      return;
    }
    if (document.activeElement && els.dialog.contains(document.activeElement)) {
      document.activeElement.blur();
    }
    if (etat.dernierFocus && document.body.contains(etat.dernierFocus) && !etat.dernierFocus.disabled) {
      etat.dernierFocus.focus();
    } else if (!els.btnDebloquer.disabled && !els.btnDebloquer.hidden) {
      els.btnDebloquer.focus();
    } else {
      els.detailNom.focus();
    }
  }

  function piegerDialogue(ev) {
    if (els.dialog.hidden) {
      return;
    }
    if (ev.key === 'Escape') {
      ev.preventDefault();
      fermerConfirmation(true);
      return;
    }
    if (ev.key !== 'Tab') {
      return;
    }
    var focusables = [els.confAnnuler, els.confConfirmer];
    var actif = document.activeElement;
    var dansDialogue = actif && els.dialog.contains(actif);
    var position = focusables.indexOf(actif);
    ev.preventDefault();
    if (!dansDialogue || position === -1) {
      (ev.shiftKey ? focusables[focusables.length - 1] : focusables[0]).focus();
      return;
    }
    if (ev.shiftKey) {
      focusables[(position - 1 + focusables.length) % focusables.length].focus();
    } else {
      focusables[(position + 1) % focusables.length].focus();
    }
  }

  function confirmerDeblocage() {
    var id = etat.noeudAConfirmer;
    if (!id) {
      return;
    }
    var n = NOEUDS[id];
    if (etatNoeud(id) !== 'disponible' || pointsEffectifs() < n.cout) {
      fermerConfirmation(true);
      return;
    }

    etat.points = Math.max(0, etat.points - n.cout);
    etat.debloques[id] = true;
    etat.noeudAConfirmer = null;
    els.voile.hidden = true;
    els.dialog.hidden = true;

    ORDRE.forEach(function (cat) {
      majNoeuds(cat);
    });
    majCompteurs();
    majPoints();
    majBoutonsDemo();
    dessinerLiens(etat.catActive);
    renderDetail();
    annoncerTexte(format('tideworn.skills.feedback.unlocked', [nomNoeud(id), pointsEffectifs()]));
    els.detailNom.focus();
  }

  /* ---------------------------------------------------------------------
     États de démo
     --------------------------------------------------------------------- */
  function majBoutonsDemo() {
    var boutons = document.querySelectorAll('.tw-etat-bouton');
    Array.prototype.forEach.call(boutons, function (bouton) {
      bouton.setAttribute('aria-pressed', bouton.dataset.etatCible === etat.etatDemo ? 'true' : 'false');
    });
  }

  function setEtatDemo(nom) {
    if (!Object.prototype.hasOwnProperty.call(LIBELLES_DEMO, nom)) {
      return;
    }
    etat.etatDemo = nom;
    etat.zero = nom === 'zero';
    document.documentElement.setAttribute('data-etat', nom);

    if (!els.dialog.hidden) {
      fermerConfirmation(false);
    }

    majBoutonsDemo();
    majPoints();
    renderDetail();
    dessinerLiens(etat.catActive);

    els.demoLive.textContent = 'État de démo : ' + LIBELLES_DEMO[nom] + '.';

    if (nom === 'zero') {
      annoncerTexte(t('tideworn.skills.no_points'));
    }
  }

  /* ---------------------------------------------------------------------
     Initialisation et événements
     --------------------------------------------------------------------- */
  function cacheElements() {
    els.points = document.getElementById('tw-points');
    els.pointsValeur = document.getElementById('tw-points-valeur');
    els.bascule = document.getElementById('tw-bascule-zero');
    els.fiche = document.getElementById('tw-fiche');
    els.ficheNote = document.getElementById('tw-fiche-note');
    els.msgZero = document.getElementById('tw-msg-zero');
    els.detailNom = document.getElementById('tw-detail-nom');
    els.detailCategorie = document.getElementById('tw-detail-categorie');
    els.detailEtat = document.getElementById('tw-detail-etat');
    els.detailIcone = document.getElementById('tw-detail-icone');
    els.detailDesc = document.getElementById('tw-detail-desc');
    els.detailListe = document.querySelector('.tw-detail-liste');
    els.effet = document.getElementById('tw-detail-effet');
    els.cout = document.getElementById('tw-detail-cout');
    els.prerequis = document.getElementById('tw-detail-prerequis');
    els.niveau = document.getElementById('tw-detail-niveau');
    els.raison = document.getElementById('tw-detail-raison');
    els.detailReserve = document.getElementById('tw-detail-reserve');
    els.btnDebloquer = document.getElementById('tw-debloquer');
    els.voile = document.getElementById('tw-confirmation-voile');
    els.dialog = document.getElementById('tw-confirmation');
    els.confTexte = document.getElementById('tw-conf-texte');
    els.confAnnuler = document.getElementById('tw-conf-annuler');
    els.confConfirmer = document.getElementById('tw-conf-confirmer');
    els.reessayer = document.getElementById('tw-reessayer');
    els.demoLive = document.getElementById('tw-demo-live');
    els.annonce = document.getElementById('tw-annonce');
    els.normal = document.querySelector('.tw-normal');
    els.barreDemo = document.querySelector('.tw-barre-demo');
    els.onglets = document.querySelector('.tw-onglets');
  }

  function brancherOnglets() {
    var onglets = Array.prototype.slice.call(document.querySelectorAll('[role="tab"]'));
    onglets.forEach(function (onglet, index) {
      onglet.addEventListener('click', function () {
        activerOnglet(onglet.dataset.cat, false, true);
      });
      onglet.addEventListener('keydown', function (ev) {
        var cible = index;
        if (ev.key === 'ArrowRight') {
          cible = (index + 1) % onglets.length;
        } else if (ev.key === 'ArrowLeft') {
          cible = (index - 1 + onglets.length) % onglets.length;
        } else if (ev.key === 'Home') {
          cible = 0;
        } else if (ev.key === 'End') {
          cible = onglets.length - 1;
        } else {
          return;
        }
        ev.preventDefault();
        activerOnglet(onglets[cible].dataset.cat, true, true);
      });
    });
  }

  function brancherBarreDemo() {
    var boutons = Array.prototype.slice.call(document.querySelectorAll('.tw-etat-bouton'));
    boutons.forEach(function (bouton, index) {
      bouton.addEventListener('click', function () {
        setEtatDemo(bouton.dataset.etatCible);
      });
      bouton.addEventListener('keydown', function (ev) {
        var cible = index;
        if (ev.key === 'ArrowRight') {
          cible = (index + 1) % boutons.length;
        } else if (ev.key === 'ArrowLeft') {
          cible = (index - 1 + boutons.length) % boutons.length;
        } else if (ev.key === 'Home') {
          cible = 0;
        } else if (ev.key === 'End') {
          cible = boutons.length - 1;
        } else {
          return;
        }
        ev.preventDefault();
        boutons[cible].focus();
      });
    });
  }

  function brancherDialogues() {
    els.btnDebloquer.addEventListener('click', ouvrirConfirmation);
    els.confAnnuler.addEventListener('click', function () {
      fermerConfirmation(true);
    });
    els.confConfirmer.addEventListener('click', confirmerDeblocage);
    els.voile.addEventListener('click', function () {
      if (!els.dialog.hidden) {
        fermerConfirmation(true);
      }
    });
  }

  function brancherGlobal() {
    els.bascule.addEventListener('click', function () {
      setEtatDemo(etat.zero ? 'normal' : 'zero');
    });

    els.fiche.addEventListener('click', function () {
      var ouvert = els.fiche.getAttribute('aria-expanded') === 'true';
      els.fiche.setAttribute('aria-expanded', ouvert ? 'false' : 'true');
      els.ficheNote.hidden = ouvert;
      if (!ouvert) {
        annoncerTexte(t('tideworn.skills.character_preview'));
      }
    });

    els.reessayer.addEventListener('click', function () {
      setEtatDemo('normal');
    });

    document.addEventListener('keydown', function (ev) {
      if (!els.dialog.hidden) {
        piegerDialogue(ev);
        return;
      }
      if (ev.key === 'Escape') {
        if (els.fiche.getAttribute('aria-expanded') === 'true') {
          els.fiche.setAttribute('aria-expanded', 'false');
          els.ficheNote.hidden = true;
          els.fiche.focus();
        }
        return;
      }
      if (ev.ctrlKey || ev.altKey || ev.metaKey) {
        return;
      }
      var cible = ev.target;
      if (cible && (cible.tagName === 'INPUT' || cible.tagName === 'TEXTAREA' || cible.tagName === 'SELECT' || cible.isContentEditable)) {
        return;
      }
      if (!els.dialog.hidden) {
        return;
      }
      var raccourcis = { '1': 'normal', '2': 'zero', '3': 'chargement', '4': 'vide', '5': 'erreur' };
      if (Object.prototype.hasOwnProperty.call(raccourcis, ev.key)) {
        ev.preventDefault();
        setEtatDemo(raccourcis[ev.key]);
      }
    });

    var minuterie = null;
    window.addEventListener('resize', function () {
      if (minuterie) {
        window.clearTimeout(minuterie);
      }
      minuterie = window.setTimeout(function () {
        dessinerLiens(etat.catActive);
        majIndiceDefilement(etat.catActive);
      }, 80);
    });

    if (typeof ResizeObserver === 'function') {
      var arbres = document.querySelectorAll('.tw-arbre');
      Array.prototype.forEach.call(arbres, function (arbre) {
        var panneau = arbre.closest('[role="tabpanel"]');
        var observateur = new ResizeObserver(function () {
          if (!panneau || !panneau.hidden) {
            dessinerLiens(arbre.dataset.arbre);
            majIndiceDefilement(arbre.dataset.arbre);
          }
        });
        observateur.observe(arbre);
      });
    }
  }

  function initialiser() {
    cacheElements();
    construireArbres();
    els.detailNom.setAttribute('tabindex', '-1');

    ORDRE.forEach(function (cat) {
      if (!etat.selection[cat]) {
        etat.selection[cat] = IDS_CAT[cat][0];
      }
    });

    if (els.onglets) {
      els.onglets.setAttribute('aria-label', t('tideworn.skills.tabs.aria'));
    }
    ORDRE.forEach(function (cat) {
      var arbre = document.querySelector('[data-arbre="' + cat + '"]');
      if (arbre) {
        arbre.setAttribute('aria-label', format('tideworn.skills.tree.aria', [t(CLES_CAT[cat])]));
      }
    });

    brancherOnglets();
    brancherBarreDemo();
    brancherDialogues();
    brancherGlobal();

    ORDRE.forEach(function (cat) {
      majNoeuds(cat);
    });
    majCompteurs();
    majPoints();
    majBoutonsDemo();
    renderDetail();

    activerOnglet('combat', false, false);
    window.requestAnimationFrame(function () {
      dessinerLiens('combat');
      majIndiceDefilement('combat');
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initialiser);
  } else {
    initialiser();
  }
})();
