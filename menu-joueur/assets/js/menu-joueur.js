/*!
 * menu-joueur.js — interactions de l'écran E « Menu joueur / Inventaire »
 * ------------------------------------------------------------------------
 * Prototype Tideworn · direction B « port englouti ».
 * Vanilla JS classique (IIFE, 'use strict'), aucune dépendance, aucun accès
 * réseau, aucun stockage, aucune évaluation dynamique. État en mémoire :
 * - inventaire 9×3 + barre d'action 9 (roving tabindex, flèches, Origine/Fin) ;
 * - sélection (clic ou Entrée/Espace) et encart détail fixe ;
 * - infobulle survol/focus (nom, quantité, durabilité), jamais coupée ;
 * - déplacement (bouton Déplacer ou touche M) avec échange de contenus ;
 * - dialogue Personnage superposé (focus piégé, Échap referme) ;
 * - voile « Menu fermé » (Échap, Fermer, E ou clic pour rouvrir) ;
 * - états de démo normal / chargement / vide / erreur (barre hors cadre).
 */
(function () {
  'use strict';

  /* -------------------------------------------------------------------
     Données de démonstration (valeurs du cadrage, aucun chiffre inventé)
     ------------------------------------------------------------------- */
  var OBJETS = {
    epee: {
      nom: 'Épée en fer',
      cleNom: 'tideworn.gear.item.iron_sword',
      desc: 'Une lame droite et fiable, marquée par les embruns du port. Idéale pour tenir les quais face aux rôdeurs.',
      cleDesc: 'tideworn.gear.item.iron_sword.desc',
      icone: 'epee',
      type: 'Arme · Épée',
      cleType: 'tideworn.gear.type.weapon',
      rarete: 'Peu commun',
      cleRarete: 'tideworn.gear.rarity.uncommon',
      rareteClasse: 'peu-commun',
      duraMax: 250
    },
    lanterne: {
      nom: 'Lanterne',
      cleNom: 'tideworn.gear.item.lantern',
      desc: 'Une lanterne à huile qui repousse la brume des ruelles noyées et éclaire les eaux basses.',
      cleDesc: 'tideworn.gear.item.lantern.desc',
      icone: 'lanterne',
      type: 'Outil · Lumière',
      cleType: 'tideworn.gear.type.light',
      rarete: 'Commun',
      cleRarete: 'tideworn.gear.rarity.common',
      rareteClasse: 'commun',
      duraMax: 64
    },
    canne: {
      nom: 'Canne à pêche',
      cleNom: 'tideworn.gear.item.fishing_rod',
      desc: 'Un long fil et un hameçon de fer\u00A0: les eaux du port englouti regorgent de prises pour qui sait attendre.',
      cleDesc: 'tideworn.gear.item.fishing_rod.desc',
      icone: 'canne',
      type: 'Outil · Pêche',
      cleType: 'tideworn.gear.type.tool',
      rarete: 'Commun',
      cleRarete: 'tideworn.gear.rarity.common',
      rareteClasse: 'commun',
      duraMax: 64
    },
    carte_mer: {
      nom: 'Carte des marées',
      cleNom: 'tideworn.gear.item.tide_map',
      desc: 'Une carte tachée d’embruns qui indique les courants, les hauts-fonds et les épaves du port.',
      cleDesc: 'tideworn.gear.item.tide_map.desc',
      icone: 'carte',
      type: 'Objet · Carte',
      cleType: 'tideworn.gear.type.map',
      rarete: 'Peu commun',
      cleRarete: 'tideworn.gear.rarity.uncommon',
      rareteClasse: 'peu-commun'
    },
    torche: {
      nom: 'Torche',
      cleNom: 'tideworn.gear.item.torch',
      desc: 'Une torche de bois et de charbon, utile pour s’aventurer dans les galeries inondées.',
      cleDesc: 'tideworn.gear.item.torch.desc',
      icone: 'torche',
      type: 'Objet · Lumière',
      cleType: 'tideworn.gear.type.torch',
      rarete: 'Commun',
      cleRarete: 'tideworn.gear.rarity.common',
      rareteClasse: 'commun'
    },
    pain: {
      nom: 'Pain',
      cleNom: 'tideworn.gear.item.bread',
      desc: 'Un pain doré, encore tiède\u00A0: de quoi reprendre des forces avant de repartir vers les quais.',
      cleDesc: 'tideworn.gear.item.bread.desc',
      icone: 'pain',
      type: 'Nourriture',
      cleType: 'tideworn.gear.type.food',
      rarete: 'Commun',
      cleRarete: 'tideworn.gear.rarity.common',
      rareteClasse: 'commun'
    },
    corde_sangle: {
      nom: 'Corde et sangle',
      cleNom: 'tideworn.gear.item.rope',
      desc: 'Une corde de chanvre et sa sangle de cuir\u00A0: de quoi attacher, remorquer ou sécuriser ce que la mer rejette.',
      cleDesc: 'tideworn.gear.item.rope.desc',
      icone: 'corde',
      type: 'Attirail · Corde',
      cleType: 'tideworn.gear.type.gear',
      rarete: 'Commun',
      cleRarete: 'tideworn.gear.rarity.common',
      rareteClasse: 'commun'
    },
    crochet: {
      nom: 'Crochet de quai',
      cleNom: 'tideworn.menu.shop.crochet_quai.label',
      desc: 'Un crochet de pêche pour ramener ce que cachent les eaux du port.',
      cleDesc: 'tideworn.menu.shop.crochet_quai.description',
      icone: 'crochet',
      type: 'Outil · Quai',
      cleType: 'tideworn.inventory.type.hook',
      rarete: 'Commun',
      cleRarete: 'tideworn.gear.rarity.common',
      rareteClasse: 'commun'
    },
    poisson: {
      nom: 'Poisson séché',
      cleNom: 'tideworn.item.poisson_seche',
      desc: 'Un poisson séché au sel des quais, longue conservation pour les traversées.',
      cleDesc: 'tideworn.item.poisson_seche.desc',
      icone: 'poisson',
      type: 'Nourriture',
      cleType: 'tideworn.gear.type.food',
      rarete: 'Commun',
      cleRarete: 'tideworn.gear.rarity.common',
      rareteClasse: 'commun'
    },
    lampe: {
      nom: 'Lampe à huile',
      cleNom: 'tideworn.menu.shop.lampe_huile.label',
      desc: 'Une lanterne à huile pour éclairer les ruelles noyées.',
      cleDesc: 'tideworn.menu.shop.lampe_huile.description',
      icone: 'lampe',
      type: 'Outil · Lumière',
      cleType: 'tideworn.gear.type.light',
      rarete: 'Commun',
      cleRarete: 'tideworn.gear.rarity.common',
      rareteClasse: 'commun'
    },
    corde_chanvre: {
      nom: 'Corde de chanvre',
      cleNom: 'tideworn.menu.shop.corde_chanvre.label',
      desc: 'Une corde solide pour attacher ou remorquer ce que la mer rejette.',
      cleDesc: 'tideworn.menu.shop.corde_chanvre.description',
      icone: 'corde',
      type: 'Attirail · Corde',
      cleType: 'tideworn.gear.type.gear',
      rarete: 'Commun',
      cleRarete: 'tideworn.gear.rarity.common',
      rareteClasse: 'commun'
    },
    carte_tresor: {
      nom: 'Carte au trésor',
      cleNom: 'tideworn.menu.shop.carte_tresor.label',
      desc: 'Une carte tachée d’embruns qui mène aux richesses englouties du quai.',
      cleDesc: 'tideworn.menu.shop.carte_tresor.description',
      icone: 'carte-tresor',
      type: 'Objet · Carte',
      cleType: 'tideworn.gear.type.map',
      rarete: 'Peu commun',
      cleRarete: 'tideworn.gear.rarity.uncommon',
      rareteClasse: 'peu-commun'
    },
    lanterne_veilleur: {
      nom: 'Lanterne du veilleur',
      cleNom: 'tideworn.item.lanterne_du_veilleur',
      desc: 'La lanterne du veilleur du phare, fidèle compagne des nuits de brume.',
      cleDesc: 'tideworn.item.lanterne_du_veilleur.desc',
      icone: 'lanterne-veilleur',
      type: 'Outil · Lumière',
      cleType: 'tideworn.gear.type.light',
      rarete: 'Peu commun',
      cleRarete: 'tideworn.gear.rarity.uncommon',
      rareteClasse: 'peu-commun'
    },
    filets: {
      nom: 'Filets du quai',
      cleNom: 'tideworn.item.filets_du_quai',
      desc: 'Des filets de pêche rapiécés, encore imprégnés du sel du port.',
      cleDesc: 'tideworn.item.filets_du_quai.desc',
      icone: 'filets',
      type: 'Attirail · Filets',
      cleType: 'tideworn.inventory.type.nets',
      rarete: 'Peu commun',
      cleRarete: 'tideworn.gear.rarity.uncommon',
      rareteClasse: 'peu-commun'
    }
  };

  /* Inventaire 9×3 : rangée 1 (9 objets), rangée 2 (6 objets + 3 vides), rangée 3 (9 vides). */
  var inventaire = [
    { o: 'epee', dura: 183 },
    { o: 'lanterne', dura: 64 },
    { o: 'canne', dura: 32 },
    { o: 'carte_mer' },
    { o: 'torche', qte: 6 },
    { o: 'pain', qte: 2 },
    { o: 'corde_sangle' },
    { o: 'crochet' },
    { o: 'poisson', qte: 2 },
    { o: 'lampe' },
    { o: 'corde_chanvre' },
    { o: 'carte_tresor' },
    { o: 'poisson', qte: 12 },
    { o: 'lanterne_veilleur' },
    { o: 'filets', qte: 2 },
    null, null, null,
    null, null, null, null, null, null, null, null, null
  ];

  /* Barre d'action 9 : l'épée est sélectionnée par défaut. */
  var barre = [
    { o: 'epee', dura: 183 },
    { o: 'lanterne', dura: 64 },
    { o: 'torche', qte: 6 },
    { o: 'pain', qte: 2 },
    { o: 'canne', dura: 32 },
    { o: 'carte_mer' },
    { o: 'corde_sangle' },
    { o: 'crochet' },
    null
  ];

  /* -------------------------------------------------------------------
     État en mémoire
     ------------------------------------------------------------------- */
  var selection = { zone: 'barre', index: 0 };
  var deplacement = null;
  var cases = { inventaire: [], barre: [] };
  var ETATS = ['normal', 'chargement', 'vide', 'erreur'];
  var LIBELLES_ETATS = { normal: 'Normal', chargement: 'Chargement', vide: 'Vide', erreur: 'Erreur' };

  /* -------------------------------------------------------------------
     Références DOM
     ------------------------------------------------------------------- */
  var html = document.documentElement;
  var main = document.getElementById('mj-principal');
  var cadre = document.getElementById('mj-cadre');
  var contenuCadre = document.getElementById('mj-cadre-contenu');
  var voile = document.getElementById('mj-voile');
  var annonces = document.getElementById('mj-annonces');
  var annoncesDemo = document.getElementById('mj-annonces-demo');
  var infobulle = document.getElementById('mj-infobulle');
  var dialogueFond = document.getElementById('mj-dialogue-fond');
  var dialogue = dialogueFond.querySelector('.mj-dialogue');
  var dialogueNote = document.getElementById('mj-dialogue-note');
  var boutonPersonnage = document.getElementById('mj-personnage');
  var boutonDeplacer = document.getElementById('mj-deplacer');
  var boutonsEtats = Array.prototype.slice.call(document.querySelectorAll('[data-etat-cible]'));
  var indexToolbar = 0;

  /* -------------------------------------------------------------------
     Utilitaires
     ------------------------------------------------------------------- */
  function texteSecurise(txt) {
    return String(txt)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function iconeSvg(id) {
    return '<svg class="mj-icone" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
      '<use href="#mj-ic-' + id + '"></use></svg>';
  }

  function contenuCellule(zone, index) {
    return (zone === 'inventaire' ? inventaire : barre)[index];
  }

  function etatActif() {
    var e = html.getAttribute('data-etat');
    return ETATS.indexOf(e) === -1 ? 'normal' : e;
  }

  function annoncer(texte) {
    annonces.textContent = '';
    window.setTimeout(function () {
      annonces.textContent = texte;
    }, 30);
  }

  function annoncerDemo(texte) {
    annoncesDemo.textContent = '';
    window.setTimeout(function () {
      annoncesDemo.textContent = texte;
    }, 30);
  }

  function libelleEmplacement(zone, index) {
    if (zone === 'inventaire') {
      return 'Inventaire\u00A0· rangée ' + (Math.floor(index / 9) + 1) + ', colonne ' + ((index % 9) + 1);
    }
    return 'Barre d’action\u00A0· emplacement ' + (index + 1);
  }

  function etiquetteCellule(zone, index, contenu) {
    var numero = index + 1;
    if (!contenu) {
      return (zone === 'inventaire' ? 'Emplacement ' + numero : 'Barre d’action ' + numero) + '\u00A0: vide';
    }
    var debut = zone === 'inventaire' ? 'Emplacement ' + numero + ', rangée d’inventaire' : 'Barre d’action ' + numero;
    var o = OBJETS[contenu.o];
    var texte = debut + '\u00A0: ' + o.nom;
    if (contenu.qte && contenu.qte > 1) texte += ', quantité\u00A0' + contenu.qte;
    if (typeof contenu.dura === 'number') {
      texte += ', durabilité\u00A0' + contenu.dura + '\u00A0sur\u00A0' + o.duraMax;
    }
    return texte;
  }

  /* -------------------------------------------------------------------
     Grilles : construction, rendu, sélection, navigation
     ------------------------------------------------------------------- */
  function construireGrille(zone, conteneur, nbRangees) {
    var liste = [];
    for (var r = 0; r < nbRangees; r++) {
      var rangee = document.createElement('div');
      rangee.className = 'mj-rangee';
      rangee.setAttribute('role', 'row');
      rangee.setAttribute('aria-rowindex', String(r + 1));
      for (var c = 0; c < 9; c++) {
        var index = r * 9 + c;
        var cell = document.createElement('div');
        cell.className = 'mj-case';
        cell.setAttribute('role', 'gridcell');
        cell.setAttribute('data-zone', zone);
        cell.setAttribute('data-index', String(index));
        cell.id = (zone === 'inventaire' ? 'mj-inv-' : 'mj-bar-') + (index + 1);
        cell.tabIndex = -1;
        lierCellule(cell, zone, index);
        rangee.appendChild(cell);
        liste.push(cell);
      }
      conteneur.appendChild(rangee);
    }
    cases[zone] = liste;
  }

  function lierCellule(el, zone, index) {
    el.addEventListener('click', function () {
      if (etatActif() !== 'normal' || !voile.hidden || !dialogueFond.hidden) return;
      if (deplacement) {
        if (deplacement.zone === zone && deplacement.index === index) {
          selectionnerEtFocus(zone, index);
          return;
        }
        selection = { zone: zone, index: index };
        executerDeplacement(zone, index);
        return;
      }
      selectionnerEtFocus(zone, index);
    });
    el.addEventListener('keydown', function (ev) {
      surToucheCellule(ev, zone, index);
    });
    el.addEventListener('focus', function () {
      afficherInfobullePour(zone, index);
    });
    el.addEventListener('blur', function () {
      masquerInfobulle();
    });
    el.addEventListener('mouseenter', function () {
      afficherInfobullePour(zone, index);
    });
    el.addEventListener('mouseleave', function () {
      if (document.activeElement !== el) masquerInfobulle();
    });
  }

  function rafraichirCases() {
    ['inventaire', 'barre'].forEach(function (zone) {
      cases[zone].forEach(function (el, index) {
        majCellule(el, zone, index, contenuCellule(zone, index));
      });
    });
  }

  function majCellule(el, zone, index, contenu) {
    var classes = ['mj-case'];
    var interne;
    if (!contenu) {
      classes.push('mj-case-vide');
      interne = iconeSvg('vide');
    } else {
      var o = OBJETS[contenu.o];
      if (o.rareteClasse === 'peu-commun') classes.push('mj-case--peu-commun');
      interne = iconeSvg(o.icone);
      if (contenu.qte && contenu.qte > 1) {
        interne += '<span class="mj-case-qte" aria-hidden="true">' + contenu.qte + '</span>';
      }
      if (typeof contenu.dura === 'number') {
        var pct = Math.max(0, Math.min(100, Math.round((contenu.dura / o.duraMax) * 1000) / 10));
        var bas = pct <= 35 ? ' mj-case-dura--bas' : '';
        interne += '<span class="mj-case-dura' + bas + '" aria-hidden="true">' +
          '<span style="width:' + pct + '%"></span></span>';
      }
    }
    var estSelection = selection.zone === zone && selection.index === index;
    var estSource = !!deplacement && deplacement.zone === zone && deplacement.index === index;
    if (estSelection) classes.push('est-selectionne');
    if (estSource) classes.push('est-source');
    el.className = classes.join(' ');
    el.innerHTML = interne;
    el.setAttribute('aria-label', etiquetteCellule(zone, index, contenu));
    el.setAttribute('aria-selected', estSelection ? 'true' : 'false');
    el.tabIndex = estSelection ? 0 : -1;
  }

  function selectionnerEtFocus(zone, index) {
    selection = { zone: zone, index: index };
    rafraichirCases();
    majDetail();
    var cell = cases[zone][index];
    if (cell) cell.focus();
    var contenu = contenuCellule(zone, index);
    var lieu = zone === 'inventaire'
      ? 'emplacement\u00A0' + (index + 1)
      : 'barre d’action\u00A0' + (index + 1);
    if (contenu) {
      annoncer(OBJETS[contenu.o].nom + ' sélectionné, ' + lieu + '.');
    } else {
      annoncer('Emplacement vide sélectionné, ' + lieu + '.');
    }
  }

  function cibleNavigation(zone, index, touche) {
    var col = index % 9;
    var rangee = Math.floor(index / 9);
    if (touche === 'ArrowLeft') return col > 0 ? { zone: zone, index: index - 1 } : null;
    if (touche === 'ArrowRight') return col < 8 ? { zone: zone, index: index + 1 } : null;
    if (touche === 'Home') return { zone: zone, index: rangee * 9 };
    if (touche === 'End') return { zone: zone, index: rangee * 9 + 8 };
    if (touche === 'ArrowUp') {
      if (zone === 'inventaire') {
        if (rangee > 0) return { zone: 'inventaire', index: index - 9 };
        return null;
      }
      return { zone: 'inventaire', index: 18 + col };
    }
    if (touche === 'ArrowDown') {
      if (zone === 'inventaire') {
        if (rangee < 2) return { zone: 'inventaire', index: index + 9 };
        return { zone: 'barre', index: col };
      }
      return null;
    }
    return null;
  }

  function surToucheCellule(ev, zone, index) {
    if (etatActif() !== 'normal' || !voile.hidden || !dialogueFond.hidden) return;
    var k = ev.key;
    if (k === 'ArrowLeft' || k === 'ArrowRight' || k === 'ArrowUp' || k === 'ArrowDown' || k === 'Home' || k === 'End') {
      ev.preventDefault();
      var cible = cibleNavigation(zone, index, k);
      if (cible) selectionnerEtFocus(cible.zone, cible.index);
      return;
    }
    if (k === 'Enter' || k === ' ' || k === 'Spacebar') {
      ev.preventDefault();
      if (deplacement) {
        if (deplacement.zone === zone && deplacement.index === index) return;
        selection = { zone: zone, index: index };
        executerDeplacement(zone, index);
      } else {
        selectionnerEtFocus(zone, index);
      }
    }
  }

  /* -------------------------------------------------------------------
     Encart détail fixe
     ------------------------------------------------------------------- */
  function majDetail() {
    var contenu = contenuCellule(selection.zone, selection.index);
    var rempli = document.getElementById('mj-detail-rempli');
    var vide = document.getElementById('mj-detail-vide');
    if (!contenu) {
      rempli.hidden = true;
      vide.hidden = false;
      document.getElementById('mj-detail-vide-lieu').textContent = libelleEmplacement(selection.zone, selection.index);
      boutonDeplacer.disabled = !deplacement;
      boutonDeplacer.setAttribute('aria-pressed', deplacement ? 'true' : 'false');
      return;
    }
    var o = OBJETS[contenu.o];
    rempli.hidden = false;
    vide.hidden = true;
    var icone = document.getElementById('mj-detail-icone');
    icone.className = 'mj-detail-icone' +
      (o.rareteClasse === 'peu-commun' ? ' mj-detail-icone--peu-commun' : '');
    icone.innerHTML = iconeSvg(o.icone);
    var nom = document.getElementById('mj-detail-nom');
    nom.textContent = o.nom;
    nom.setAttribute('data-cle', o.cleNom);
    var desc = document.getElementById('mj-detail-desc');
    desc.textContent = o.desc;
    desc.setAttribute('data-cle', o.cleDesc);
    var type = document.getElementById('mj-detail-type');
    type.textContent = o.type;
    type.setAttribute('data-cle', o.cleType);
    document.getElementById('mj-detail-emplacement').textContent =
      libelleEmplacement(selection.zone, selection.index);
    var rarete = document.getElementById('mj-detail-rarete');
    rarete.textContent = o.rarete;
    rarete.setAttribute('data-cle', o.cleRarete);
    document.getElementById('mj-detail-qte').textContent = String(contenu.qte || 1);
    var blocDura = document.getElementById('mj-detail-dura-bloc');
    if (typeof contenu.dura === 'number') {
      blocDura.hidden = false;
      document.getElementById('mj-detail-dura').textContent =
        contenu.dura + '\u00A0/\u00A0' + o.duraMax;
      document.getElementById('mj-detail-dura-jauge').style.width =
        Math.max(0, Math.min(100, (contenu.dura / o.duraMax) * 100)) + '%';
    } else {
      blocDura.hidden = true;
    }
    boutonDeplacer.disabled = false;
  }

  /* -------------------------------------------------------------------
     Infobulle survol/focus (nom, quantité, durabilité)
     ------------------------------------------------------------------- */
  var celluleDecrite = null;

  function afficherInfobullePour(zone, index) {
    if (etatActif() !== 'normal' || !voile.hidden || !dialogueFond.hidden) {
      masquerInfobulle();
      return;
    }
    var contenu = contenuCellule(zone, index);
    var cell = cases[zone][index];
    if (!contenu || !cell) {
      masquerInfobulle();
      return;
    }
    var o = OBJETS[contenu.o];
    var lignes = '<span class="mj-infobulle-ligne">' +
      '<span data-cle="tideworn.inventory.tooltip.quantity">Quantité\u00A0:</span> ' +
      (contenu.qte || 1) + '</span>';
    if (typeof contenu.dura === 'number') {
      lignes += '<span class="mj-infobulle-ligne">' +
        '<span data-cle="tideworn.inventory.tooltip.durability">Durabilité\u00A0:</span> ' +
        contenu.dura + '\u00A0/\u00A0' + o.duraMax + '</span>';
    }
    infobulle.innerHTML = '<strong>' + texteSecurise(o.nom) + '</strong>' + lignes;
    infobulle.hidden = false;
    var rect = cell.getBoundingClientRect();
    var larg = infobulle.offsetWidth;
    var haut = infobulle.offsetHeight;
    var x = rect.left + rect.width / 2 - larg / 2;
    x = Math.max(8, Math.min(x, window.innerWidth - larg - 8));
    var y = rect.bottom + 8;
    if (y + haut > window.innerHeight - 8) y = Math.max(8, rect.top - haut - 8);
    infobulle.style.left = Math.round(x) + 'px';
    infobulle.style.top = Math.round(y) + 'px';
    if (celluleDecrite && celluleDecrite !== cell) {
      celluleDecrite.removeAttribute('aria-describedby');
    }
    celluleDecrite = cell;
    cell.setAttribute('aria-describedby', 'mj-infobulle');
  }

  function masquerInfobulle() {
    if (celluleDecrite) {
      celluleDecrite.removeAttribute('aria-describedby');
      celluleDecrite = null;
    }
    infobulle.hidden = true;
  }

  /* -------------------------------------------------------------------
     Déplacement d'objet (bouton Déplacer ou touche M)
     ------------------------------------------------------------------- */
  function majEtatDeplacement() {
    var actif = !!deplacement;
    cadre.classList.toggle('est-deplacement', actif);
    boutonDeplacer.setAttribute('aria-pressed', actif ? 'true' : 'false');
    rafraichirCases();
  }

  function demarrerOuAnnulerDeplacement() {
    if (etatActif() !== 'normal' || !voile.hidden || !dialogueFond.hidden) return;
    if (deplacement) {
      annulerDeplacement(true);
      return;
    }
    var contenu = contenuCellule(selection.zone, selection.index);
    if (!contenu) {
      annoncer('Aucun objet à déplacer\u00A0: sélectionnez d’abord un objet.');
      return;
    }
    deplacement = { zone: selection.zone, index: selection.index };
    majEtatDeplacement();
    masquerInfobulle();
    annoncer('Déplacement de ' + OBJETS[contenu.o].nom + '\u00A0: choisissez la destination. Échap annule.');
  }

  function annulerDeplacement(avecAnnonce) {
    if (!deplacement) return;
    var source = { zone: deplacement.zone, index: deplacement.index };
    deplacement = null;
    selection = source;
    majEtatDeplacement();
    majDetail();
    var cell = cases[source.zone][source.index];
    if (cell) cell.focus();
    if (avecAnnonce) annoncer('Déplacement annulé.');
  }

  function executerDeplacement(zoneDest, indexDest) {
    if (!deplacement) return;
    var source = deplacement;
    var tabSource = source.zone === 'inventaire' ? inventaire : barre;
    var tabDest = zoneDest === 'inventaire' ? inventaire : barre;
    var contenuSource = tabSource[source.index];
    if (!contenuSource) {
      annulerDeplacement(false);
      return;
    }
    var nom = OBJETS[contenuSource.o].nom;
    var contenuDest = tabDest[indexDest];
    tabSource[source.index] = contenuDest;
    tabDest[indexDest] = contenuSource;
    deplacement = null;
    selection = { zone: zoneDest, index: indexDest };
    majEtatDeplacement();
    majDetail();
    var cell = cases[zoneDest][indexDest];
    if (cell) cell.focus();
    var destination = zoneDest === 'inventaire'
      ? 'l’emplacement ' + (indexDest + 1)
      : 'la barre d’action ' + (indexDest + 1);
    annoncer(nom + ' déplacé vers ' + destination + '.');
  }

  /* -------------------------------------------------------------------
     Dialogue « Personnage » (role=dialog, aria-modal, focus piégé)
     ------------------------------------------------------------------- */
  function ouvrirDialogue() {
    if (etatActif() !== 'normal' || !voile.hidden || !dialogueFond.hidden) return;
    masquerInfobulle();
    dialogueNote.hidden = true;
    dialogueFond.hidden = false;
    if ('inert' in main) main.inert = true;
    document.getElementById('mj-dialogue-fermer').focus();
    annoncer('Panneau Personnage ouvert.');
  }

  function fermerDialogue(avecAnnonce) {
    if (dialogueFond.hidden) return;
    dialogueFond.hidden = true;
    if ('inert' in main) main.inert = false;
    boutonPersonnage.focus();
    if (avecAnnonce !== false) annoncer('Panneau Personnage fermé.');
  }

  function piegerFocusDialogue(ev) {
    if (ev.key !== 'Tab') return;
    var candidats = dialogue.querySelectorAll('button:not([disabled]), [href], input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])');
    var visibles = [];
    for (var i = 0; i < candidats.length; i++) {
      if (candidats[i].offsetParent !== null) visibles.push(candidats[i]);
    }
    if (!visibles.length) {
      ev.preventDefault();
      dialogue.focus();
      return;
    }
    var premier = visibles[0];
    var dernier = visibles[visibles.length - 1];
    if (ev.shiftKey) {
      if (document.activeElement === premier || document.activeElement === dialogue || document.activeElement === document.body) {
        ev.preventDefault();
        dernier.focus();
      }
    } else if (document.activeElement === dernier) {
      ev.preventDefault();
      premier.focus();
    }
  }

  /* -------------------------------------------------------------------
     Fermeture du menu (voile « Menu fermé ») et réouverture
     ------------------------------------------------------------------- */
  function voilerMenu() {
    if (!dialogueFond.hidden) {
      fermerDialogue(true);
      return;
    }
    if (deplacement) {
      annulerDeplacement(true);
      return;
    }
    masquerInfobulle();
    contenuCadre.hidden = true;
    voile.hidden = false;
    document.getElementById('mj-rouvrir').focus();
    annoncer('Menu fermé. Appuyez sur Échap ou cliquez pour rouvrir.');
  }

  function rouvrirMenu(avecAnnonce) {
    if (voile.hidden) return;
    voile.hidden = true;
    contenuCadre.hidden = false;
    rafraichirCases();
    majDetail();
    var cell = cases[selection.zone][selection.index];
    if (cell && cell.offsetParent !== null) cell.focus();
    if (avecAnnonce !== false) annoncer('Menu rouvert.');
  }

  /* -------------------------------------------------------------------
     États de démo (data-etat sur <html>)
     ------------------------------------------------------------------- */
  function majBoutonsEtats() {
    var etat = etatActif();
    boutonsEtats.forEach(function (b, i) {
      var actif = b.getAttribute('data-etat-cible') === etat;
      b.setAttribute('aria-pressed', actif ? 'true' : 'false');
      b.tabIndex = i === indexToolbar ? 0 : -1;
    });
  }

  function focusBoutonEtat(i) {
    indexToolbar = (i + boutonsEtats.length) % boutonsEtats.length;
    majBoutonsEtats();
    boutonsEtats[indexToolbar].focus();
  }

  function appliquerEtat(etat, avecAnnonce) {
    if (ETATS.indexOf(etat) === -1) etat = 'normal';
    if (!dialogueFond.hidden) fermerDialogue(false);
    if (deplacement) annulerDeplacement(false);
    if (!voile.hidden) rouvrirMenu(false);
    masquerInfobulle();
    html.setAttribute('data-etat', etat);
    majBoutonsEtats();
    if (document.activeElement && document.activeElement.offsetParent === null) {
      boutonsEtats[indexToolbar].focus();
    }
    if (avecAnnonce) {
      var message = 'État de démo\u00A0: ' + LIBELLES_ETATS[etat] + '.';
      annoncerDemo(message);
      annoncer(message);
    }
  }

  /* -------------------------------------------------------------------
     Injection des cases factices (états chargement / vide)
     ------------------------------------------------------------------- */
  function injecterSquelettes() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-mj-squelette]'), function (zone) {
      var n = parseInt(zone.getAttribute('data-mj-squelette'), 10) || 0;
      var frag = document.createDocumentFragment();
      for (var i = 0; i < n; i++) {
        var c = document.createElement('span');
        c.className = 'mj-squelette-case';
        frag.appendChild(c);
      }
      zone.appendChild(frag);
    });
  }

  /* -------------------------------------------------------------------
     Écouteurs globaux
     ------------------------------------------------------------------- */
  document.addEventListener('keydown', function (ev) {
    var cible = ev.target;
    var dansChamp = cible && (cible.tagName === 'INPUT' || cible.tagName === 'TEXTAREA' ||
      cible.tagName === 'SELECT' || cible.isContentEditable);

    if (ev.key === 'Escape') {
      if (!dialogueFond.hidden) {
        ev.preventDefault();
        fermerDialogue(true);
        return;
      }
      if (deplacement) {
        ev.preventDefault();
        annulerDeplacement(true);
        return;
      }
      if (!voile.hidden) {
        ev.preventDefault();
        rouvrirMenu(true);
        return;
      }
      ev.preventDefault();
      voilerMenu();
      return;
    }

    if (!dialogueFond.hidden) {
      piegerFocusDialogue(ev);
      return;
    }

    if (dansChamp) return;
    if (ev.ctrlKey || ev.altKey || ev.metaKey) return;

    if (!voile.hidden) {
      if (ev.key === 'e' || ev.key === 'E') {
        ev.preventDefault();
        rouvrirMenu(true);
        return;
      }
      if (ev.key === 'Tab') {
        ev.preventDefault();
        document.getElementById('mj-rouvrir').focus();
      }
      return;
    }

    if (ev.key === 'm' || ev.key === 'M') {
      if (etatActif() === 'normal') {
        ev.preventDefault();
        demarrerOuAnnulerDeplacement();
      }
      return;
    }

    if (ev.key === '1' || ev.key === '2' || ev.key === '3' || ev.key === '4') {
      appliquerEtat(ETATS[parseInt(ev.key, 10) - 1], true);
    }
  });

  boutonsEtats.forEach(function (bouton, i) {
    bouton.addEventListener('click', function () {
      indexToolbar = i;
      appliquerEtat(bouton.getAttribute('data-etat-cible'), true);
    });
    bouton.addEventListener('focus', function () {
      indexToolbar = i;
      majBoutonsEtats();
    });
    bouton.addEventListener('keydown', function (ev) {
      if (ev.key === 'ArrowRight') {
        ev.preventDefault();
        focusBoutonEtat(i + 1);
      } else if (ev.key === 'ArrowLeft') {
        ev.preventDefault();
        focusBoutonEtat(i - 1);
      } else if (ev.key === 'Home') {
        ev.preventDefault();
        focusBoutonEtat(0);
      } else if (ev.key === 'End') {
        ev.preventDefault();
        focusBoutonEtat(boutonsEtats.length - 1);
      }
    });
  });

  document.getElementById('mj-fermer').addEventListener('click', function () {
    voilerMenu();
  });

  voile.addEventListener('click', function () {
    if (!voile.hidden) rouvrirMenu(true);
  });

  document.getElementById('mj-rouvrir').addEventListener('click', function (ev) {
    ev.stopPropagation();
    if (!voile.hidden) rouvrirMenu(true);
  });

  boutonDeplacer.addEventListener('click', function () {
    demarrerOuAnnulerDeplacement();
  });

  boutonPersonnage.addEventListener('click', function () {
    ouvrirDialogue();
  });

  document.getElementById('mj-dialogue-fermer').addEventListener('click', function () {
    fermerDialogue(true);
  });

  dialogueFond.addEventListener('click', function (ev) {
    if (ev.target === dialogueFond) fermerDialogue(true);
  });

  Array.prototype.forEach.call(document.querySelectorAll('[data-mj-dialogue-lien]'), function (bouton) {
    bouton.addEventListener('click', function () {
      dialogueNote.hidden = false;
      annoncer('Aperçu de démonstration — écran simulé dans le prototype.');
    });
  });

  document.getElementById('mj-reessayer').addEventListener('click', function () {
    appliquerEtat('normal', true);
    rafraichirCases();
    majDetail();
    var cell = cases[selection.zone][selection.index];
    if (cell) cell.focus();
    annoncer('Écran rétabli.');
  });

  window.addEventListener('scroll', masquerInfobulle, true);
  window.addEventListener('resize', masquerInfobulle);

  /* -------------------------------------------------------------------
     Initialisation
     ------------------------------------------------------------------- */
  construireGrille('inventaire', document.getElementById('mj-grille-inventaire'), 3);
  construireGrille('barre', document.getElementById('mj-grille-barre'), 1);
  injecterSquelettes();
  majBoutonsEtats();
  majEtatDeplacement();
  majDetail();
})();
