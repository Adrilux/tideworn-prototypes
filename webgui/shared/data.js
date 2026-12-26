/*!
 * data.js — données de démonstration Tideworn (contrat 1.1, 2026-12-26)
 * ---------------------------------------------------------------------------
 * Source unique : tous les écrans lisent window.TIDEWORN_DEMO_DATA (et .i18n).
 * Aucune requête réseau, aucune fonction exécutée à l’import : uniquement des
 * littéraux. Chaque enregistrement porte source: "reel" | "demo".
 * Réel : 36 quêtes, 52 PNJ, 5 marchands, 4 classes / 16 pouvoirs, 4 coffres,
 *        26 items (item.tideworn.*) + butins des coffres, 3 grades, 2 caisses.
 * Fictif (démo) : Player528, progressions x/y, états de quête, donneurs, stocks,
 *        historique d’achats, attributs, équipement porté, apprentissages.
 */
window.TIDEWORN_DEMO_DATA = {
  "meta": {
    "version": "1.1",
    "date": "2026-12-26",
    "quetesTotal": 36,
    "pnjTotal": 52,
    "marchandsTotal": 5,
    "itemsReels": 26,
    "itemsTotal": 39,
    "butinsTotal": 13,
    "classesTotal": 4,
    "pouvoirsTotal": 16,
    "coffresTotal": 4,
    "credits": "Tideworn — données de démonstration, aucun serveur requis"
  },
  "player": {
    "id": "Player528",
    "nom": "Player528",
    "titre": "Veilleur du Seuil",
    "classe": "guerrier_des_quais",
    "niveau": 24,
    "xp": 3420,
    "xpMax": 5200,
    "vie": 64,
    "vieMax": 72,
    "endurance": 58,
    "enduranceMax": 90,
    "pieces": 12850,
    "wornium": 180,
    "pointsCompetences": 3,
    "pointsAttributs": 1,
    "suivi": [
      "tideworn:la_veille_faiblit",
      "tideworn:la_brume_des_quais",
      "tideworn:le_guet_des_quais"
    ],
    "attributs": {
      "force": 18,
      "agilite": 12,
      "defense": 9,
      "degatsClasse": 5,
      "critique": 12,
      "vitesse": 8
    },
    "attributsBonus": {
      "force": "+2",
      "agilite": "+1",
      "defense": "+2 (classe)",
      "degatsClasse": "+5 %",
      "critique": "+2 %",
      "vitesse": "+0 %"
    },
    "equipementResume": [
      {
        "slot": "casque",
        "libelle": "Casque",
        "itemId": "casque_ecume",
        "nom": "Casque d’écume",
        "rarete": "common",
        "niveau": 20
      },
      {
        "slot": "plastron",
        "libelle": "Plastron",
        "itemId": "plastron_ecume",
        "nom": "Plastron d’écume",
        "rarete": "uncommon",
        "niveau": 24
      },
      {
        "slot": "jambieres",
        "libelle": "Jambières",
        "itemId": "jambieres_ecume",
        "nom": "Jambières d’écume",
        "rarete": "uncommon",
        "niveau": 22
      },
      {
        "slot": "bottes",
        "libelle": "Bottes",
        "itemId": "bottes_ecume",
        "nom": "Bottes d’écume",
        "rarete": "common",
        "niveau": 20
      },
      {
        "slot": "arme",
        "libelle": "Arme",
        "itemId": "hache_des_quais",
        "nom": "Hache des quais",
        "rarete": "uncommon",
        "niveau": 24
      },
      {
        "slot": "arme_specialite",
        "libelle": "Arme de spécialité",
        "itemId": "couteau_de_quai",
        "nom": "Couteau de quai",
        "rarete": "common",
        "niveau": 24
      },
      {
        "slot": "acces",
        "libelle": "Accessoire",
        "itemId": null,
        "nom": null,
        "rarete": null,
        "niveau": null
      }
    ],
    "source": "demo"
  },
  "quests": [
    {
      "id": "tideworn:la_brume_des_quais",
      "nom": "La brume des quais",
      "type": "PRINCIPALE",
      "description": "La brume monte sur les quais déserts et les rodeurs s’y multiplient ; chassez-en quatre avant qu’elle ne se referme sur le port.",
      "donneur": "pnj-10",
      "donneurSource": "demo",
      "prerequis": [
        "tideworn:le_sel_des_mares"
      ],
      "objectifs": [
        {
          "type": "KILL",
          "cible": "tideworn:rodeur_des_quais",
          "libelle": "Rodeur des quais",
          "x": 4,
          "y": 4
        }
      ],
      "zone": "Les Quais",
      "recompenses": {
        "xp": 100,
        "pieces": 60
      },
      "position": {
        "x": 110,
        "z": 105
      },
      "etat": "a-reclamer",
      "suivi": true,
      "source": "reel",
      "sourceEtat": "demo"
    },
    {
      "id": "tideworn:la_cloche_des_landres",
      "nom": "La cloche des Landres",
      "type": "SECONDAIRE",
      "description": "Un golem de corail a pris la cloche de la Chapelle pour cœur et veille sur les Landres Sauvages ; abattez-le pour rendre le chant au Cristal.",
      "donneur": "pnj-40",
      "donneurSource": "demo",
      "prerequis": [],
      "objectifs": [
        {
          "type": "KILL",
          "cible": "tideworn:golem_de_corail",
          "libelle": "Golem de corail",
          "x": 0,
          "y": 1
        }
      ],
      "zone": "Landres sauvages",
      "recompenses": {
        "xp": 280,
        "pieces": 170
      },
      "position": {
        "x": -750,
        "z": -30
      },
      "etat": "disponible",
      "suivi": false,
      "source": "reel",
      "sourceEtat": "demo"
    },
    {
      "id": "tideworn:la_cloche_engloutie",
      "nom": "La cloche engloutie",
      "type": "SECRETE",
      "description": "Au fond de la rade repose une cloche que les marées n’ont jamais rendue ; restez sur la rade le temps de la remonter.",
      "donneur": "pnj-15",
      "donneurSource": "demo",
      "prerequis": [
        "tideworn:le_murmure_des_abysses"
      ],
      "objectifs": [
        {
          "type": "ZONE",
          "cible": "la_rade",
          "libelle": "La Rade",
          "x": 0,
          "y": 30
        }
      ],
      "zone": "La Rade",
      "recompenses": {
        "xp": 150,
        "pieces": 120
      },
      "position": {
        "x": -105,
        "z": 100
      },
      "etat": "verrouillee",
      "suivi": false,
      "source": "reel",
      "sourceEtat": "demo"
    },
    {
      "id": "tideworn:la_commande_du_greffier",
      "nom": "La commande du greffier",
      "type": "SECONDAIRE",
      "description": "Le greffier du vieux port attend trois crabes des abysses ; livrez-les pour honorer le contrat.",
      "donneur": "pnj-14",
      "donneurSource": "demo",
      "prerequis": [
        "tideworn:les_filets_du_quai"
      ],
      "objectifs": [
        {
          "type": "KILL",
          "cible": "tideworn:crabier_des_abysses",
          "libelle": "Crabier des abysses",
          "x": 0,
          "y": 3
        }
      ],
      "zone": "La Rade",
      "recompenses": {
        "xp": 80,
        "pieces": 70
      },
      "position": {
        "x": -105,
        "z": 100
      },
      "etat": "verrouillee",
      "suivi": false,
      "source": "reel",
      "sourceEtat": "demo"
    },
    {
      "id": "tideworn:la_commande_du_torrent",
      "nom": "La commande du Torrent",
      "type": "SECONDAIRE",
      "description": "Les planches du Torrent sont retenues par trois noyés des quais qui rôdent dans les Bois Profonds ; abattez-les pour honorer la commande du Seuil.",
      "donneur": "pnj-36",
      "donneurSource": "demo",
      "prerequis": [],
      "objectifs": [
        {
          "type": "KILL",
          "cible": "tideworn:noye_des_quais",
          "libelle": "Noyé des quais",
          "x": 0,
          "y": 3
        }
      ],
      "zone": "Bois Profonds",
      "recompenses": {
        "xp": 110,
        "pieces": 75
      },
      "position": {
        "x": -380,
        "z": 460
      },
      "etat": "disponible",
      "suivi": false,
      "source": "reel",
      "sourceEtat": "demo"
    },
    {
      "id": "tideworn:la_dette_de_sel",
      "nom": "La dette de sel",
      "type": "SECONDAIRE",
      "description": "Les séchoirs de la Côte des Brisants doivent encore trente secondes de garde au sel qui les protège ; tenez la côte pour solder la dette de la Confrérie.",
      "donneur": "pnj-51",
      "donneurSource": "demo",
      "prerequis": [],
      "objectifs": [
        {
          "type": "ZONE",
          "cible": "cote_des_brisants",
          "libelle": "Côte des Brisants",
          "x": 0,
          "y": 30
        }
      ],
      "zone": "Côte des Brisants",
      "recompenses": {
        "xp": 85,
        "pieces": 55
      },
      "position": {
        "x": 190,
        "z": 675
      },
      "etat": "disponible",
      "suivi": false,
      "source": "reel",
      "sourceEtat": "demo"
    },
    {
      "id": "tideworn:la_dime_des_chaumes",
      "nom": "La dîme des Chaumes",
      "type": "SECONDAIRE",
      "description": "Les Chaumes du Val-Aubier attendent leur dîme ; restez sur le val trente-cinq secondes pour la lever.",
      "donneur": "pnj-15",
      "donneurSource": "demo",
      "prerequis": [],
      "objectifs": [
        {
          "type": "ZONE",
          "cible": "val_aubier",
          "libelle": "Val-Aubier",
          "x": 0,
          "y": 35
        }
      ],
      "zone": "Val-Aubier",
      "recompenses": {
        "xp": 90,
        "pieces": 50
      },
      "position": {
        "x": 520,
        "z": 95
      },
      "etat": "disponible",
      "suivi": false,
      "source": "reel",
      "sourceEtat": "demo"
    },
    {
      "id": "tideworn:la_lanterne_perdue",
      "nom": "La lanterne perdue",
      "type": "SECONDAIRE",
      "description": "Le veilleur a égaré sa lanterne dans le phare ; restez dans ses murs le temps de la retrouver avant la nuit.",
      "donneur": "pnj-10",
      "donneurSource": "demo",
      "prerequis": [],
      "objectifs": [
        {
          "type": "ZONE",
          "cible": "le_phare",
          "libelle": "Le Phare",
          "x": 0,
          "y": 25
        }
      ],
      "zone": "Le Phare",
      "recompenses": {
        "xp": 35,
        "pieces": 20
      },
      "position": {
        "x": 110,
        "z": -95
      },
      "etat": "terminee",
      "suivi": false,
      "source": "reel",
      "sourceEtat": "demo"
    },
    {
      "id": "tideworn:la_lisiere_qui_se_referme",
      "nom": "La lisière qui se referme",
      "type": "SECONDAIRE",
      "description": "La lisière de la Forêt Sauvage se referme sur les sentiers du Silence ; demeurez-y quarante secondes pour apprendre à la franchir sans réveiller ce qui dort dessous.",
      "donneur": "pnj-34",
      "donneurSource": "demo",
      "prerequis": [],
      "objectifs": [
        {
          "type": "ZONE",
          "cible": "foret_sauvage_bois_profonds",
          "libelle": "Forêt sauvage des Bois Profonds",
          "x": 0,
          "y": 40
        }
      ],
      "zone": "Forêt sauvage des Bois Profonds",
      "recompenses": {
        "xp": 120,
        "pieces": 80
      },
      "position": {
        "x": -630,
        "z": 265
      },
      "etat": "disponible",
      "suivi": false,
      "source": "reel",
      "sourceEtat": "demo"
    },
    {
      "id": "tideworn:la_maree_des_spores",
      "nom": "La marée des spores",
      "type": "SECONDAIRE",
      "description": "À la Côte Sauvage, la marée pousse des spores qui voilent la lanterne ; gardez la côte trente-cinq secondes pour que le Fanal continue de brûler clair.",
      "donneur": "pnj-31",
      "donneurSource": "demo",
      "prerequis": [],
      "objectifs": [
        {
          "type": "ZONE",
          "cible": "cote_sauvage",
          "libelle": "Côte sauvage",
          "x": 0,
          "y": 35
        }
      ],
      "zone": "Côte sauvage",
      "recompenses": {
        "xp": 110,
        "pieces": 70
      },
      "position": {
        "x": 320,
        "z": 500
      },
      "etat": "disponible",
      "suivi": false,
      "source": "reel",
      "sourceEtat": "demo"
    },
    {
      "id": "tideworn:la_pierre_au_col",
      "nom": "La pierre au col",
      "type": "SECONDAIRE",
      "description": "Au col du Nivemont, une pierre marque le passage des guides du Givre ; tenez le col quarante secondes pour mériter le droit de redescendre.",
      "donneur": "pnj-10",
      "donneurSource": "demo",
      "prerequis": [],
      "objectifs": [
        {
          "type": "ZONE",
          "cible": "nivemont_sauvage",
          "libelle": "Nivemont sauvage",
          "x": 0,
          "y": 40
        }
      ],
      "zone": "Nivemont sauvage",
      "recompenses": {
        "xp": 125,
        "pieces": 80
      },
      "position": {
        "x": -585,
        "z": -465
      },
      "etat": "disponible",
      "suivi": false,
      "source": "reel",
      "sourceEtat": "demo"
    },
    {
      "id": "tideworn:la_veille_faiblit",
      "nom": "La Veille faiblit",
      "type": "PRINCIPALE",
      "description": "La Veille de la côte des Brisants s’éteint lentement ; tenez votre poste sur la côte pendant trente secondes pour la ranimer.",
      "donneur": "pnj-10",
      "donneurSource": "demo",
      "prerequis": [],
      "objectifs": [
        {
          "type": "ZONE",
          "cible": "cote_des_brisants",
          "libelle": "Côte des Brisants",
          "x": 12,
          "y": 30
        }
      ],
      "zone": "Côte des Brisants",
      "recompenses": {
        "xp": 120,
        "pieces": 80
      },
      "position": {
        "x": 190,
        "z": 842
      },
      "etat": "en-cours",
      "suivi": true,
      "source": "reel",
      "sourceEtat": "demo"
    },
    {
      "id": "tideworn:le_bois_qui_ecoute",
      "nom": "Le bois qui écoute",
      "type": "SECONDAIRE",
      "description": "Quatre rodeurs des quais se sont glissés jusqu’aux lisières des Bois Profonds et écoutent les bûcherons ; chassez-les avant qu’ils ne rapportent le Silence au port.",
      "donneur": "pnj-52",
      "donneurSource": "demo",
      "prerequis": [],
      "objectifs": [
        {
          "type": "KILL",
          "cible": "tideworn:rodeur_des_quais",
          "libelle": "Rodeur des quais",
          "x": 0,
          "y": 4
        }
      ],
      "zone": "Bois Profonds",
      "recompenses": {
        "xp": 130,
        "pieces": 85
      },
      "position": {
        "x": -380,
        "z": 400
      },
      "etat": "disponible",
      "suivi": false,
      "source": "reel",
      "sourceEtat": "demo"
    },
    {
      "id": "tideworn:le_chant_des_abysses",
      "nom": "Le chant des abysses",
      "type": "SECONDAIRE",
      "description": "Une litanie monte du marché inondé à chaque marée ; demeurez dans les abysses quarante secondes pour en percer le refrain.",
      "donneur": "pnj-15",
      "donneurSource": "demo",
      "prerequis": [],
      "objectifs": [
        {
          "type": "ZONE",
          "cible": "les_abysses",
          "libelle": "Les Abysses",
          "x": 0,
          "y": 40
        }
      ],
      "zone": "Les Abysses",
      "recompenses": {
        "xp": 50,
        "pieces": 30
      },
      "position": {
        "x": -108,
        "z": -45
      },
      "etat": "disponible",
      "suivi": false,
      "source": "reel",
      "sourceEtat": "demo"
    },
    {
      "id": "tideworn:le_chant_faux",
      "nom": "Le chant faux",
      "type": "SECONDAIRE",
      "description": "Le Cristal des Landres chante juste pour qui sait écouter, mais un refrain faux court sous les éclats ; demeurez trente-cinq secondes dans les Landres Sauvages pour le démêler.",
      "donneur": "pnj-38",
      "donneurSource": "demo",
      "prerequis": [],
      "objectifs": [
        {
          "type": "ZONE",
          "cible": "landres_sauvages",
          "libelle": "Landres sauvages",
          "x": 0,
          "y": 35
        }
      ],
      "zone": "Landres sauvages",
      "recompenses": {
        "xp": 120,
        "pieces": 75
      },
      "position": {
        "x": -750,
        "z": -10
      },
      "etat": "disponible",
      "suivi": false,
      "source": "reel",
      "sourceEtat": "demo"
    },
    {
      "id": "tideworn:le_corail_veilleur",
      "nom": "Le corail veilleur",
      "type": "SECONDAIRE",
      "description": "Un golem de corail monte la garde dans la nef de la cathédrale engloutie ; abattez-le pour ouvrir la voie.",
      "donneur": "pnj-10",
      "donneurSource": "demo",
      "prerequis": [
        "tideworn:le_gardien_du_phare"
      ],
      "objectifs": [
        {
          "type": "KILL",
          "cible": "tideworn:golem_de_corail",
          "libelle": "Golem de corail",
          "x": 0,
          "y": 1
        }
      ],
      "zone": "Le Phare",
      "recompenses": {
        "xp": 320,
        "pieces": 200
      },
      "position": {
        "x": 140,
        "z": -110
      },
      "etat": "verrouillee",
      "suivi": false,
      "source": "reel",
      "sourceEtat": "demo"
    },
    {
      "id": "tideworn:le_fanal_de_brisants",
      "nom": "Le Fanal des Brisants",
      "type": "SECONDAIRE",
      "description": "Les méduses des brumes viennent s’échouer autour du Fanal des Brisants ; abattez-en quatre pour protéger le hameau.",
      "donneur": "pnj-10",
      "donneurSource": "demo",
      "prerequis": [],
      "objectifs": [
        {
          "type": "KILL",
          "cible": "tideworn:meduse_des_brumes",
          "libelle": "Méduse des brumes",
          "x": 0,
          "y": 4
        }
      ],
      "zone": "Côte des Brisants",
      "recompenses": {
        "xp": 100,
        "pieces": 60
      },
      "position": {
        "x": 190,
        "z": 842
      },
      "etat": "disponible",
      "suivi": false,
      "source": "reel",
      "sourceEtat": "demo"
    },
    {
      "id": "tideworn:le_gardien_du_phare",
      "nom": "Le gardien du phare",
      "type": "PRINCIPALE",
      "description": "Le phare abandonné abrite une colonie de méduses des brumes ; dissipez-en six pour rendre la côte aux vivants.",
      "donneur": "pnj-10",
      "donneurSource": "demo",
      "prerequis": [
        "tideworn:la_brume_des_quais"
      ],
      "objectifs": [
        {
          "type": "KILL",
          "cible": "tideworn:meduse_des_brumes",
          "libelle": "Méduse des brumes",
          "x": 0,
          "y": 6
        }
      ],
      "zone": "Le Phare",
      "recompenses": {
        "xp": 200,
        "pieces": 150
      },
      "position": {
        "x": 110,
        "z": -95
      },
      "etat": "verrouillee",
      "suivi": false,
      "source": "reel",
      "sourceEtat": "demo"
    },
    {
      "id": "tideworn:le_golem_des_ruines",
      "nom": "Le golem des ruines",
      "type": "SECONDAIRE",
      "description": "Un golem de corail veille sur la colline en ruines ; abattez-le pour dégager le chemin des épaves.",
      "donneur": "pnj-14",
      "donneurSource": "demo",
      "prerequis": [
        "tideworn:les_brumes_du_cimetiere"
      ],
      "objectifs": [
        {
          "type": "KILL",
          "cible": "tideworn:golem_de_corail",
          "libelle": "Golem de corail",
          "x": 0,
          "y": 1
        }
      ],
      "zone": "Le Cimetière des épaves",
      "recompenses": {
        "xp": 350,
        "pieces": 220
      },
      "position": {
        "x": 180,
        "z": -300
      },
      "etat": "verrouillee",
      "suivi": false,
      "source": "reel",
      "sourceEtat": "demo"
    },
    {
      "id": "tideworn:le_guet_des_quais",
      "nom": "Le guet des quais",
      "type": "SECONDAIRE",
      "description": "Les quais ne dorment jamais : tenez votre poste au cœur du quartier pendant trente secondes pour rassurer les pêcheurs.",
      "donneur": "pnj-14",
      "donneurSource": "demo",
      "prerequis": [],
      "objectifs": [
        {
          "type": "ZONE",
          "cible": "les_quais",
          "libelle": "Les Quais",
          "x": 0,
          "y": 30
        }
      ],
      "zone": "Les Quais",
      "recompenses": {
        "xp": 45,
        "pieces": 25
      },
      "position": {
        "x": 110,
        "z": 105
      },
      "etat": "en-cours",
      "suivi": true,
      "source": "reel",
      "sourceEtat": "demo"
    },
    {
      "id": "tideworn:le_murmure_des_abysses",
      "nom": "Le murmure des abysses",
      "type": "SECRETE",
      "description": "Une voix monte des profondeurs du marché inondé ; éliminez les noyés des quais qui en gardent l’entrée.",
      "donneur": "pnj-15",
      "donneurSource": "demo",
      "prerequis": [],
      "objectifs": [
        {
          "type": "KILL",
          "cible": "tideworn:noye_des_quais",
          "libelle": "Noyé des quais",
          "x": 0,
          "y": 3
        }
      ],
      "zone": "Les Abysses",
      "recompenses": {
        "xp": 120,
        "pieces": 90
      },
      "position": {
        "x": -108,
        "z": -45
      },
      "etat": "disponible",
      "suivi": false,
      "source": "reel",
      "sourceEtat": "demo"
    },
    {
      "id": "tideworn:le_pain_des_chaumes",
      "nom": "Le pain des Chaumes",
      "type": "SECONDAIRE",
      "description": "Le four du Seuil attend le blé du Val-Aubier ; restez quarante secondes sur le val pour rassurer les moissonneurs et lever la fournée.",
      "donneur": "pnj-43",
      "donneurSource": "demo",
      "prerequis": [],
      "objectifs": [
        {
          "type": "ZONE",
          "cible": "val_aubier",
          "libelle": "Val-Aubier",
          "x": 0,
          "y": 40
        }
      ],
      "zone": "Val-Aubier",
      "recompenses": {
        "xp": 95,
        "pieces": 60
      },
      "position": {
        "x": 525,
        "z": 175
      },
      "etat": "disponible",
      "suivi": false,
      "source": "reel",
      "sourceEtat": "demo"
    },
    {
      "id": "tideworn:le_reve_de_l_arbre",
      "nom": "Le rêve de l’Arbre",
      "type": "SECONDAIRE",
      "description": "Sous la Sylve Sauvage, l’Arbre rêve entre deux Veilles ; restez trente-cinq secondes parmi ses racines pour surprendre le sens de son sommeil.",
      "donneur": "pnj-15",
      "donneurSource": "demo",
      "prerequis": [],
      "objectifs": [
        {
          "type": "ZONE",
          "cible": "sylve_sauvage",
          "libelle": "Sylve sauvage",
          "x": 0,
          "y": 35
        }
      ],
      "zone": "Sylve sauvage",
      "recompenses": {
        "xp": 115,
        "pieces": 70
      },
      "position": {
        "x": 215,
        "z": -290
      },
      "etat": "disponible",
      "suivi": false,
      "source": "reel",
      "sourceEtat": "demo"
    },
    {
      "id": "tideworn:le_roi_sous_la_souche",
      "nom": "Le roi sous la souche",
      "type": "SECRETE",
      "description": "La nuit, sous la Souche-Mère et la lisière de la Forêt Sauvage, un roi noyé sort de l’écume pour reprendre sa cour ; affrontez-le dans l’obscurité et brisez son trône.",
      "donneur": "pnj-35",
      "donneurSource": "demo",
      "prerequis": [
        "tideworn:la_lisiere_qui_se_referme"
      ],
      "objectifs": [
        {
          "type": "KILL",
          "cible": "tideworn:roi_noye",
          "libelle": "Roi noyé",
          "x": 0,
          "y": 1
        }
      ],
      "zone": "Forêt sauvage des Bois Profonds",
      "recompenses": {
        "xp": 650,
        "pieces": 350
      },
      "position": {
        "x": -660,
        "z": 240
      },
      "etat": "verrouillee",
      "suivi": false,
      "source": "reel",
      "sourceEtat": "demo"
    },
    {
      "id": "tideworn:le_sel_des_mares",
      "nom": "Le sel des mares",
      "type": "PRINCIPALE",
      "description": "Les mares salées attirent les rodeurs des quais ; abattez-en deux pour sécuriser les abords de la ville inondée.",
      "donneur": "pnj-10",
      "donneurSource": "demo",
      "prerequis": [],
      "objectifs": [
        {
          "type": "KILL",
          "cible": "tideworn:rodeur_des_quais",
          "libelle": "Rodeur des quais",
          "x": 2,
          "y": 2
        }
      ],
      "zone": "Les Quais",
      "recompenses": {
        "xp": 50,
        "pieces": 25
      },
      "position": {
        "x": 110,
        "z": 105
      },
      "etat": "terminee",
      "suivi": false,
      "source": "reel",
      "sourceEtat": "demo"
    },
    {
      "id": "tideworn:le_silence_des_epaves",
      "nom": "Le silence des épaves",
      "type": "SECONDAIRE",
      "description": "Les coques brisées du cimetière marin gardent leurs secrets ; restez parmi les épaves quarante-cinq secondes pour les entendre.",
      "donneur": "pnj-14",
      "donneurSource": "demo",
      "prerequis": [],
      "objectifs": [
        {
          "type": "ZONE",
          "cible": "le_cimetiere_des_epaves",
          "libelle": "Le Cimetière des épaves",
          "x": 0,
          "y": 45
        }
      ],
      "zone": "Le Cimetière des épaves",
      "recompenses": {
        "xp": 55,
        "pieces": 35
      },
      "position": {
        "x": 80,
        "z": -250
      },
      "etat": "disponible",
      "suivi": false,
      "source": "reel",
      "sourceEtat": "demo"
    },
    {
      "id": "tideworn:le_souffle_du_gouffre",
      "nom": "Le souffle du Gouffre",
      "type": "SECONDAIRE",
      "description": "Le Gouffre de Pierrefendre respire à contresens des vivants ; tenez son bord trente secondes pour compter ses soupirs sans descendre.",
      "donneur": "pnj-24",
      "donneurSource": "demo",
      "prerequis": [],
      "objectifs": [
        {
          "type": "ZONE",
          "cible": "pierrefendre_sauvage",
          "libelle": "Pierrefendre sauvage",
          "x": 0,
          "y": 30
        }
      ],
      "zone": "Pierrefendre sauvage",
      "recompenses": {
        "xp": 120,
        "pieces": 75
      },
      "position": {
        "x": 757,
        "z": 447
      },
      "etat": "disponible",
      "suivi": false,
      "source": "reel",
      "sourceEtat": "demo"
    },
    {
      "id": "tideworn:le_trone_noye",
      "nom": "Le trône noyé",
      "type": "PRINCIPALE",
      "description": "Au fond du vieux port, le Roi noyé tient sa cour d’écume ; descendez l’affronter et brisez son trône.",
      "donneur": "pnj-10",
      "donneurSource": "demo",
      "prerequis": [
        "tideworn:le_gardien_du_phare"
      ],
      "objectifs": [
        {
          "type": "KILL",
          "cible": "tideworn:roi_noye",
          "libelle": "Roi noyé",
          "x": 0,
          "y": 1
        }
      ],
      "zone": "La Rade",
      "recompenses": {
        "xp": 600,
        "pieces": 320
      },
      "position": {
        "x": -105,
        "z": 100
      },
      "etat": "verrouillee",
      "suivi": false,
      "source": "reel",
      "sourceEtat": "demo"
    },
    {
      "id": "tideworn:les_brumes_du_cimetiere",
      "nom": "Les brumes du cimetière",
      "type": "SECONDAIRE",
      "description": "Les méduses des brumes nichent entre les mâts brisés ; dispersez-en six avant que le brouillard ne se referme.",
      "donneur": "pnj-14",
      "donneurSource": "demo",
      "prerequis": [
        "tideworn:le_silence_des_epaves"
      ],
      "objectifs": [
        {
          "type": "KILL",
          "cible": "tideworn:meduse_des_brumes",
          "libelle": "Méduse des brumes",
          "x": 0,
          "y": 6
        }
      ],
      "zone": "Le Cimetière des épaves",
      "recompenses": {
        "xp": 130,
        "pieces": 80
      },
      "position": {
        "x": 80,
        "z": -250
      },
      "etat": "verrouillee",
      "suivi": false,
      "source": "reel",
      "sourceEtat": "demo"
    },
    {
      "id": "tideworn:les_dents_du_froid",
      "nom": "Les dents du froid",
      "type": "SECONDAIRE",
      "description": "Deux golems de corail veillent aux approches du Nivemont Sauvage ; abattez-les pour ouvrir le passage du col aux caravanes du Givre.",
      "donneur": "pnj-10",
      "donneurSource": "demo",
      "prerequis": [],
      "objectifs": [
        {
          "type": "KILL",
          "cible": "tideworn:golem_de_corail",
          "libelle": "Golem de corail",
          "x": 0,
          "y": 2
        }
      ],
      "zone": "Nivemont sauvage",
      "recompenses": {
        "xp": 260,
        "pieces": 160
      },
      "position": {
        "x": -560,
        "z": -500
      },
      "etat": "disponible",
      "suivi": false,
      "source": "reel",
      "sourceEtat": "demo"
    },
    {
      "id": "tideworn:les_eclats_du_gouffre",
      "nom": "Les éclats du Gouffre",
      "type": "SECONDAIRE",
      "description": "Quatre crabiers des abysses arrachent les éclats de pierre au bord de Pierrefendre et dispersent les archives ; éliminez-les avant la prochaine marée.",
      "donneur": "pnj-25",
      "donneurSource": "demo",
      "prerequis": [],
      "objectifs": [
        {
          "type": "KILL",
          "cible": "tideworn:crabier_des_abysses",
          "libelle": "Crabier des abysses",
          "x": 0,
          "y": 4
        }
      ],
      "zone": "Pierrefendre sauvage",
      "recompenses": {
        "xp": 140,
        "pieces": 90
      },
      "position": {
        "x": 760,
        "z": 470
      },
      "etat": "disponible",
      "suivi": false,
      "source": "reel",
      "sourceEtat": "demo"
    },
    {
      "id": "tideworn:les_filets_du_quai",
      "nom": "Les filets du quai",
      "type": "SECONDAIRE",
      "description": "Les filets du quai sont déchirés par la houle et les crabiers des abysses ; éliminez-en cinq avant la prochaine marée.",
      "donneur": "pnj-10",
      "donneurSource": "demo",
      "prerequis": [],
      "objectifs": [
        {
          "type": "KILL",
          "cible": "tideworn:crabier_des_abysses",
          "libelle": "Crabier des abysses",
          "x": 0,
          "y": 5
        }
      ],
      "zone": "Les Quais",
      "recompenses": {
        "xp": 40,
        "pieces": 30
      },
      "position": {
        "x": 110,
        "z": 105
      },
      "etat": "disponible",
      "suivi": false,
      "source": "reel",
      "sourceEtat": "demo"
    },
    {
      "id": "tideworn:les_noms_du_marche",
      "nom": "Les noms du marché",
      "type": "SECONDAIRE",
      "description": "Trois rodeurs des quais effacent les noms sur les étals du marché ; abattez-les pour que les vivants sachent encore qui ils sont.",
      "donneur": "pnj-47",
      "donneurSource": "demo",
      "prerequis": [],
      "objectifs": [
        {
          "type": "KILL",
          "cible": "tideworn:rodeur_des_quais",
          "libelle": "Rodeur des quais",
          "x": 0,
          "y": 3
        }
      ],
      "zone": "Bois Profonds",
      "recompenses": {
        "xp": 90,
        "pieces": 60
      },
      "position": {
        "x": -340,
        "z": 450
      },
      "etat": "disponible",
      "suivi": false,
      "source": "reel",
      "sourceEtat": "demo"
    },
    {
      "id": "tideworn:les_ombres_noiees",
      "nom": "Les ombres noyées",
      "type": "SECONDAIRE",
      "description": "Les noyés des quais rôdent entre les étals engloutis ; abattez-en cinq pour rendre le marché aux vivants.",
      "donneur": "pnj-15",
      "donneurSource": "demo",
      "prerequis": [
        "tideworn:le_chant_des_abysses"
      ],
      "objectifs": [
        {
          "type": "KILL",
          "cible": "tideworn:noye_des_quais",
          "libelle": "Noyé des quais",
          "x": 0,
          "y": 5
        }
      ],
      "zone": "Les Abysses",
      "recompenses": {
        "xp": 110,
        "pieces": 65
      },
      "position": {
        "x": -108,
        "z": -45
      },
      "etat": "verrouillee",
      "suivi": false,
      "source": "reel",
      "sourceEtat": "demo"
    },
    {
      "id": "tideworn:les_racines_du_silence",
      "nom": "Les racines du silence",
      "type": "SECONDAIRE",
      "description": "Les racines des Bois Profonds se referment sur les sentiers ; demeurez dans les bois trente secondes pour apprendre où elles se taisent.",
      "donneur": "pnj-15",
      "donneurSource": "demo",
      "prerequis": [],
      "objectifs": [
        {
          "type": "ZONE",
          "cible": "bois_profonds",
          "libelle": "Bois Profonds",
          "x": 0,
          "y": 30
        }
      ],
      "zone": "Bois Profonds",
      "recompenses": {
        "xp": 110,
        "pieces": 70
      },
      "position": {
        "x": -430,
        "z": 520
      },
      "etat": "disponible",
      "suivi": false,
      "source": "reel",
      "sourceEtat": "demo"
    },
    {
      "id": "tideworn:les_rameurs_du_large",
      "nom": "Les rameurs du large",
      "type": "SECONDAIRE",
      "description": "Quatre noyés des quais reviennent avec la houle sur la Côte des Brisants et tirent les barques vers le large ; abattez-les pour rendre les filets aux pêcheurs.",
      "donneur": "pnj-51",
      "donneurSource": "demo",
      "prerequis": [],
      "objectifs": [
        {
          "type": "KILL",
          "cible": "tideworn:noye_des_quais",
          "libelle": "Noyé des quais",
          "x": 0,
          "y": 4
        }
      ],
      "zone": "Côte des Brisants",
      "recompenses": {
        "xp": 140,
        "pieces": 90
      },
      "position": {
        "x": 100,
        "z": 680
      },
      "etat": "disponible",
      "suivi": false,
      "source": "reel",
      "sourceEtat": "demo"
    }
  ],
  "pnjs": [
    {
      "id": "pnj-01",
      "nom": "Eudes de la Coudraie",
      "role": "Aubergiste des Quatre-Vents",
      "faction": "Ordre de la Vigie",
      "portrait": null,
      "repliMedaillon": true,
      "badge": "Marchand",
      "menu": {
        "type": "MERCHANT",
        "id": "eudes_de_la_coudraie"
      },
      "replique": "« Bienvenue aux Quatre-Vents, voyageur. Ici on paie en pièces ou en services, mais on ne repart jamais le ventre vide. »",
      "lignes": [
        "Bienvenue aux Quatre-Vents, voyageur.",
        "Ici on paie en pièces ou en services, mais on ne repart jamais le ventre vide.",
        "Les Quatre-Vents ne ferment jamais tout à fait ; même la nuit, la soupe reste chaude."
      ],
      "actionBar": false,
      "source": "reel"
    },
    {
      "id": "pnj-02",
      "nom": "Tiburce Ferrand",
      "role": "Forgeron du Seuil",
      "faction": "Ordre de la Vigie",
      "portrait": null,
      "repliMedaillon": true,
      "badge": "Marchand",
      "menu": {
        "type": "MERCHANT",
        "id": "tiburce_ferrand"
      },
      "replique": "« Le fer du Seuil ne plie pas. Apporte-moi du charbon des Bois Profonds et je te rends une lame qui tient. »",
      "lignes": [
        "Le fer du Seuil ne plie pas.",
        "Apporte-moi du charbon des Bois Profonds et je te rends une lame qui tient.",
        "Le charbon des Bois Profonds chauffe la forge mieux que n’importe quel bois des collines."
      ],
      "actionBar": false,
      "source": "reel"
    },
    {
      "id": "pnj-03",
      "nom": "Alixandre Marot",
      "role": "Intendante de la Halle aux Grains",
      "faction": "Moissonneurs / Ordre",
      "portrait": null,
      "repliMedaillon": true,
      "badge": null,
      "menu": null,
      "replique": "« Le grain entre, le grain sort ; je tiens le compte. Toi, tu veux acheter ou tu viens réclamer comme les autres ? »",
      "lignes": [
        "Le grain entre, le grain sort ; je tiens le compte.",
        "Toi, tu veux acheter ou tu viens réclamer comme les autres ?",
        "Le compte de la dîme monte jusqu’à la Veille centrale, et chaque sac pèse son poids de soupçons."
      ],
      "actionBar": false,
      "source": "reel"
    },
    {
      "id": "pnj-04",
      "nom": "Sœur Hersende",
      "role": "Chapelaine des Veilleurs",
      "faction": "Ordre de la Vigie",
      "portrait": null,
      "repliMedaillon": true,
      "badge": null,
      "menu": null,
      "replique": "« Ici on ne demande pas de miracle : on garde la flamme. Entre, allume une chandelle et dis ton nom aux Cendres. »",
      "lignes": [
        "Ici on ne demande pas de miracle : on garde la flamme.",
        "Entre, allume une chandelle et dis ton nom aux Cendres.",
        "Les Cendres et les Gardiennes veillent sur le Seuil ; ici, on ne laisse pas une flamme s’éteindre."
      ],
      "actionBar": false,
      "source": "reel"
    },
    {
      "id": "pnj-05",
      "nom": "Capitaine Odon de Vireloup",
      "role": "Capitaine de la Vigie",
      "faction": "Ordre de la Vigie",
      "portrait": null,
      "repliMedaillon": true,
      "badge": null,
      "menu": null,
      "replique": "« Le Seuil tient par la garde, pas par les prières. Si tu portes une lame, sers-toi ; sinon, sers-nous. »",
      "lignes": [
        "Le Seuil tient par la garde, pas par les prières.",
        "Si tu portes une lame, sers-toi ; sinon, sers-nous.",
        "La garde tient les quatre portes du rempart ; au-delà, c’est la nuit qui commande."
      ],
      "actionBar": false,
      "source": "reel"
    },
    {
      "id": "pnj-06",
      "nom": "Josse",
      "role": "Palefrenier des Écuries",
      "faction": "Ordre de la Vigie",
      "portrait": null,
      "repliMedaillon": true,
      "badge": null,
      "menu": null,
      "replique": "« Doucement, les chevaux sentent ceux qui ont peur. Tu veux un relais ou tu cherches juste un toit pour la nuit ? »",
      "lignes": [
        "Doucement, les chevaux sentent ceux qui ont peur.",
        "Tu veux un relais ou tu cherches juste un toit pour la nuit ?",
        "Les montures de la garnison partent à l’aube vers les cols, et reviennent rarement avant la nuit."
      ],
      "actionBar": false,
      "source": "reel"
    },
    {
      "id": "pnj-07",
      "nom": "Sévaire l’Ancien",
      "role": "Gardien de la Veille du Seuil",
      "faction": "Ordre de la Vigie",
      "portrait": null,
      "repliMedaillon": true,
      "badge": null,
      "menu": null,
      "replique": "« Je garde la Veille centrale depuis plus d’hivers que tu n’en as vécu. Elle tient encore… mais ne me demande pas pourquoi. »",
      "lignes": [
        "Je garde la Veille centrale depuis plus d’hivers que tu n’en as vécu.",
        "Elle tient encore… mais ne me demande pas pourquoi.",
        "La Veille centrale éclaire le plateau depuis la Vigie ; son foyer ne s’éteint pas."
      ],
      "actionBar": false,
      "source": "reel"
    },
    {
      "id": "pnj-08",
      "nom": "Sergent Mahaut Brisevent",
      "role": "Garde du rempart et des portes",
      "faction": "Ordre de la Vigie",
      "portrait": null,
      "repliMedaillon": true,
      "badge": null,
      "menu": null,
      "replique": "« Les portes ouvrent à l’aube et ferment au coucher du soleil. Hors de ces heures, c’est le rempart qui parle. »",
      "lignes": [
        "Les portes ouvrent à l’aube et ferment au coucher du soleil.",
        "Hors de ces heures, c’est le rempart qui parle.",
        "Les quatre portes du Seuil s’ouvrent sur les axes ; le rempart garde le reste."
      ],
      "actionBar": false,
      "source": "reel"
    },
    {
      "id": "pnj-09",
      "nom": "Mère Clémence",
      "role": "Guérisseuse des Réfugiés",
      "faction": null,
      "portrait": null,
      "repliMedaillon": true,
      "badge": null,
      "menu": null,
      "replique": "« Ici on n’a pas de toit, mais on a des mains. Montre-moi ta blessure ; on verra le prix après. »",
      "lignes": [
        "Ici on n’a pas de toit, mais on a des mains.",
        "Montre-moi ta blessure ; on verra le prix après.",
        "Le camp des Réfugiés se serre hors les murs, entre les portes ouest et sud."
      ],
      "actionBar": false,
      "source": "reel"
    },
    {
      "id": "pnj-10",
      "nom": "Aubry du Givre",
      "role": "Guide du Givre, maître du refuge",
      "faction": "Clan du Givre",
      "portrait": null,
      "repliMedaillon": true,
      "badge": "Quêtes",
      "menu": {
        "type": "QUEST_GIVER",
        "id": "aubry_du_givre"
      },
      "replique": "« La montagne ne demande pas ton nom, elle regarde tes pas. Prouve que tu peux marcher avant de me demander un guide. »",
      "lignes": [
        "La montagne ne demande pas ton nom, elle regarde tes pas.",
        "Prouve que tu peux marcher avant de me demander un guide.",
        "Au refuge, on laisse une pierre au col avant de redescendre vers la vallée."
      ],
      "actionBar": false,
      "source": "reel"
    },
    {
      "id": "pnj-11",
      "nom": "Frère Onfroi",
      "role": "Ermite de la Flèche",
      "faction": "Clan du Givre",
      "portrait": null,
      "repliMedaillon": true,
      "badge": null,
      "menu": null,
      "replique": "« Je veille sur du silence et un peu de glace. Si la Flèche t’a mené jusqu’ici, c’est qu’elle a quelque chose à te dire. »",
      "lignes": [
        "Je veille sur du silence et un peu de glace.",
        "Si la Flèche t’a mené jusqu’ici, c’est qu’elle a quelque chose à te dire.",
        "La Flèche-de-Givre dresse son cône au-dessus de l’ermitage ; elle écoute la glace."
      ],
      "actionBar": false,
      "source": "reel"
    },
    {
      "id": "pnj-12",
      "nom": "Tesseline",
      "role": "Doyenne des pêcheurs du Lac Gelé",
      "faction": "Clan du Givre",
      "portrait": null,
      "repliMedaillon": true,
      "badge": null,
      "menu": null,
      "replique": "« La glace garde ce qu’on lui confie. Je vends le poisson, pas les secrets du lac — ceux-là, on les entend gratis. »",
      "lignes": [
        "La glace garde ce qu’on lui confie.",
        "Je vends le poisson, pas les secrets du lac — ceux-là, on les entend gratis.",
        "Sous la glace du lac gelé, les coups réguliers n’ont rien de poissons."
      ],
      "actionBar": false,
      "source": "reel"
    },
    {
      "id": "pnj-13",
      "nom": "Boèce le Cendreux",
      "role": "Vieux mineur de la Mine du Givre",
      "faction": "Clan du Givre",
      "portrait": null,
      "repliMedaillon": true,
      "badge": null,
      "menu": null,
      "replique": "« On a muré la mine par l’intérieur, je te dis. Le froid n’aurait jamais eu besoin de ça. »",
      "lignes": [
        "On a muré la mine par l’intérieur, je te dis.",
        "Le froid n’aurait jamais eu besoin de ça.",
        "La mine a été murée de l’intérieur ; personne n’a jamais rouvert la porte."
      ],
      "actionBar": false,
      "source": "reel"
    },
    {
      "id": "pnj-14",
      "nom": "Perrine des Racines",
      "role": "Aubergiste du Relais des Racines",
      "faction": "Veilleurs de l’Arbre",
      "portrait": null,
      "repliMedaillon": true,
      "badge": null,
      "menu": null,
      "replique": "« Pends ta hache à l’entrée, mets tes bottes au coin du feu. Ici, la forêt juge ceux qui entrent en silence. »",
      "lignes": [
        "Pends ta hache à l’entrée, mets tes bottes au coin du feu.",
        "Ici, la forêt juge ceux qui entrent en silence.",
        "La lisière de la Sylve Écarlate commence au pont de racines ; au-delà, la forêt juge."
      ],
      "actionBar": false,
      "source": "reel"
    },
    {
      "id": "pnj-15",
      "nom": "Maurelle",
      "role": "Herboriste de la Sylve",
      "faction": "Veilleurs de l’Arbre",
      "portrait": null,
      "repliMedaillon": true,
      "badge": "Quêtes",
      "menu": {
        "type": "QUEST_GIVER",
        "id": "maurelle"
      },
      "replique": "« Tu sens cette odeur ? Elle n’ouvre qu’après la Veillée. Cueille-la trop tôt et tu n’as qu’une mauvaise herbe. »",
      "lignes": [
        "Tu sens cette odeur ?",
        "Elle n’ouvre qu’après la Veillée.",
        "Cueille-la trop tôt et tu n’as qu’une mauvaise herbe.",
        "La Veillée ouvre les fleurs de la Sylve ; avant elle, on ne cueille que du vert."
      ],
      "actionBar": false,
      "source": "reel"
    },
    {
      "id": "pnj-16",
      "nom": "Doyenne Aloïse",
      "role": "Gardienne des archives de l’Abbaye",
      "faction": "Veilleurs de l’Arbre",
      "portrait": null,
      "repliMedaillon": true,
      "badge": null,
      "menu": null,
      "replique": "« Les murs sont tombés, pas les pages. Je cherche un nom qu’on a effacé exprès de nos registres. »",
      "lignes": [
        "Les murs sont tombés, pas les pages.",
        "Je cherche un nom qu’on a effacé exprès de nos registres.",
        "L’abbaye archivait la mémoire des arbres ; il en reste des pages et des ruines."
      ],
      "actionBar": false,
      "source": "reel"
    },
    {
      "id": "pnj-17",
      "nom": "Amaury Verdier",
      "role": "Chef des Veilleurs de l’Arbre",
      "faction": "Veilleurs de l’Arbre",
      "portrait": null,
      "repliMedaillon": true,
      "badge": null,
      "menu": null,
      "replique": "« L’Arbre rêve, et la forêt se souvient pour lui. Nous, on empêche seulement les maladroits de réveiller son mauvais côté. »",
      "lignes": [
        "L’Arbre rêve, et la forêt se souvient pour lui.",
        "Nous, on empêche seulement les maladroits de réveiller son mauvais côté.",
        "L’Arbre-Cœur rêve sous la Sylve Écarlate ; les Veilleurs veillent sur son sommeil."
      ],
      "actionBar": false,
      "source": "reel"
    },
    {
      "id": "pnj-18",
      "nom": "Ermite Théobald",
      "role": "Reclus de la Clairière Pâle",
      "faction": "Veilleurs de l’Arbre",
      "portrait": null,
      "repliMedaillon": true,
      "badge": null,
      "menu": null,
      "replique": "« Prends un souvenir avant d’entrer. La clairière te rendra ta mémoire — mais pas forcément la même. »",
      "lignes": [
        "Prends un souvenir avant d’entrer.",
        "La clairière te rendra ta mémoire — mais pas forcément la même.",
        "La clairière pâle rend la mémoire, mais jamais tout à fait celle qu’on a laissée."
      ],
      "actionBar": false,
      "source": "reel"
    },
    {
      "id": "pnj-19",
      "nom": "Gervaise l’Accueillante",
      "role": "Aubergiste du Relais d’Aubier",
      "faction": "Moissonneurs d’Aubier",
      "portrait": null,
      "repliMedaillon": true,
      "badge": "Quêtes",
      "menu": {
        "type": "QUEST_GIVER",
        "id": "gervaise_accueillante"
      },
      "replique": "« Une chope de cidre, une miche de pain d’hier, et les nouvelles du Val par-dessus. Assieds-toi. »",
      "lignes": [
        "Une chope de cidre, une miche de pain d’hier, et les nouvelles du Val par-dessus.",
        "Assieds-toi.",
        "L’Axe Est mène au Relais d’Aubier ; le cidre y est plus sûr que les rumeurs."
      ],
      "actionBar": false,
      "source": "reel"
    },
    {
      "id": "pnj-20",
      "nom": "Pons le Colporteur",
      "role": "Colporteur itinérant",
      "faction": "Indépendant",
      "portrait": null,
      "repliMedaillon": true,
      "badge": "Marchand",
      "menu": {
        "type": "MERCHANT",
        "id": "pons_le_colporteur"
      },
      "replique": "« J’ai de tout : sel, aiguilles, rumeurs. Les rumeurs sont moins chères qu’on croit, il suffit de les porter pour moi. »",
      "lignes": [
        "J’ai de tout : sel, aiguilles, rumeurs.",
        "Les rumeurs sont moins chères qu’on croit, il suffit de les porter pour moi.",
        "Le Val-Aubier est long, et un colporteur voit plus de choses que bien des veilleurs."
      ],
      "actionBar": false,
      "source": "reel"
    },
    {
      "id": "pnj-21",
      "nom": "Mahaut des Chaumes",
      "role": "Doyenne du Hameau des Chaumes",
      "faction": "Moissonneurs d’Aubier",
      "portrait": null,
      "repliMedaillon": true,
      "badge": null,
      "menu": null,
      "replique": "« On paie la dîme depuis soixante ans, et le grenier du Seuil prospère. Cette année, on va recalculer ensemble. »",
      "lignes": [
        "On paie la dîme depuis soixante ans, et le grenier du Seuil prospère.",
        "Cette année, on va recalculer ensemble.",
        "Les Moissonneurs paient la dîme depuis soixante ans ; le grenier du Seuil en garde le compte."
      ],
      "actionBar": false,
      "source": "reel"
    },
    {
      "id": "pnj-22",
      "nom": "Fulbert",
      "role": "Meunier d’Aubier",
      "faction": "Moissonneurs d’Aubier",
      "portrait": null,
      "repliMedaillon": true,
      "badge": null,
      "menu": null,
      "replique": "« La roue tourne, la meule chauffe : c’est déjà bien. Mais certaines nuits, elle moud toute seule, et ce blé-là n’est pas à moi. »",
      "lignes": [
        "La roue tourne, la meule chauffe : c’est déjà bien.",
        "Mais certaines nuits, elle moud toute seule, et ce blé-là n’est pas à moi.",
        "Le ruisseau du Val fait tourner la roue ; certaines nuits, elle moud sans que personne l’ait demandé."
      ],
      "actionBar": false,
      "source": "reel"
    },
    {
      "id": "pnj-23",
      "nom": "Frère Blaisot",
      "role": "Chapelain des Blés",
      "faction": "Moissonneurs d’Aubier",
      "portrait": null,
      "repliMedaillon": true,
      "badge": null,
      "menu": null,
      "replique": "« La miche de l’an 411 n’a pas moisi en soixante ans. Moi je dis qu’elle attend quelqu’un pour qui la partager. »",
      "lignes": [
        "La miche de l’an 411 n’a pas moisi en soixante ans.",
        "Moi je dis qu’elle attend quelqu’un pour qui la partager.",
        "La miche de l’an 411 repose à la Chapelle des Blés ; les récoltes jurent sur elle."
      ],
      "actionBar": false,
      "source": "reel"
    },
    {
      "id": "pnj-24",
      "nom": "Barnabé le Fouilleur",
      "role": "Chef fouilleur du Camp des Oubliés",
      "faction": "Oubliés de Pierrefendre",
      "portrait": null,
      "repliMedaillon": true,
      "badge": "Quêtes",
      "menu": {
        "type": "QUEST_GIVER",
        "id": "barnabe_le_fouilleur"
      },
      "replique": "« Le Gouffre donne et reprend. Toi qui arrives du Seuil, tu veux une part du butin ou une part de vérité ? »",
      "lignes": [
        "Le Gouffre donne et reprend.",
        "Toi qui arrives du Seuil, tu veux une part du butin ou une part de vérité ?",
        "Le Gouffre ouvre son ellipse au cœur de Pierrefendre ; on y nomme les morts chaque semaine."
      ],
      "actionBar": false,
      "source": "reel"
    },
    {
      "id": "pnj-25",
      "nom": "Isabeau des Archives",
      "role": "Archiviste des Oubliés",
      "faction": "Oubliés de Pierrefendre",
      "portrait": null,
      "repliMedaillon": true,
      "badge": "Quêtes",
      "menu": {
        "type": "QUEST_GIVER",
        "id": "isabeau_des_archives"
      },
      "replique": "« Une page manque, et c’est celle qui expliquait la fêlure. Retrouve-la et je te dirai peut-être pourquoi nous sommes oubliés. »",
      "lignes": [
        "Une page manque, et c’est celle qui expliquait la fêlure.",
        "Retrouve-la et je te dirai peut-être pourquoi nous sommes oubliés.",
        "Les Archives tiennent sur un plateau ruiné ; la page manquante explique la fêlure."
      ],
      "actionBar": false,
      "source": "reel"
    },
    {
      "id": "pnj-26",
      "nom": "Nicaise",
      "role": "Aubergiste du Relais du Col-Fendu",
      "faction": "Oubliés de Pierrefendre",
      "portrait": null,
      "repliMedaillon": true,
      "badge": null,
      "menu": null,
      "replique": "« Repose-toi, mais ne laisse rien traîner. Le vent du col vole tout ce qui n’est pas noué. »",
      "lignes": [
        "Repose-toi, mais ne laisse rien traîner.",
        "Le vent du col vole tout ce qui n’est pas noué.",
        "Le Col-Fendu sépare le Val de Pierrefendre ; le vent y prend tout ce qui n’est pas noué."
      ],
      "actionBar": false,
      "source": "reel"
    },
    {
      "id": "pnj-27",
      "nom": "Grison le Sourd",
      "role": "Fouilleur du bord du Gouffre",
      "faction": "Oubliés de Pierrefendre",
      "portrait": null,
      "repliMedaillon": true,
      "badge": null,
      "menu": null,
      "replique": "« Je ne les entends pas venir, eux. Mais le Gouffre, je le sens dans mes dents quand il respire. »",
      "lignes": [
        "Je ne les entends pas venir, eux.",
        "Mais le Gouffre, je le sens dans mes dents quand il respire.",
        "Le bord du Gouffre se fouille sans répit ; rien ne se dépile après le coucher du soleil."
      ],
      "actionBar": false,
      "source": "reel"
    },
    {
      "id": "pnj-28",
      "nom": "Anselme le Salé",
      "role": "Doyen pêcheur du Hameau des Brisants",
      "faction": "Confrérie du Fanal",
      "portrait": null,
      "repliMedaillon": true,
      "badge": "Marchand",
      "menu": {
        "type": "MERCHANT",
        "id": "anselme_le_sale"
      },
      "replique": "« La mer prend, la mer rend. Cette semaine, elle a surtout pris ; alors ne pêche pas trop près des Spores. »",
      "lignes": [
        "La mer prend, la mer rend.",
        "Cette semaine, elle a surtout pris ; alors ne pêche pas trop près des Spores.",
        "Les Brisants vivent face au Fanal ; quand la mer prend, on prie la lanterne."
      ],
      "actionBar": false,
      "source": "reel"
    },
    {
      "id": "pnj-29",
      "nom": "Guillemette",
      "role": "Aubergiste des Embruns",
      "faction": "Confrérie du Fanal",
      "portrait": null,
      "repliMedaillon": true,
      "badge": null,
      "menu": null,
      "replique": "« Assieds-toi près du feu. Ici, on ne raconte pas les naufrages avant la troisième chope. »",
      "lignes": [
        "Assieds-toi près du feu.",
        "Ici, on ne raconte pas les naufrages avant la troisième chope.",
        "Les Embruns sont le dernier toit avant le Fanal ; ici, les naufrages attendent la troisième chope."
      ],
      "actionBar": false,
      "source": "reel"
    },
    {
      "id": "pnj-30",
      "nom": "Frère Mathurin",
      "role": "Chapelain des Naufragés",
      "faction": "Confrérie du Fanal",
      "portrait": null,
      "repliMedaillon": true,
      "badge": null,
      "menu": null,
      "replique": "« Chaque lanterne allumée ici est un nom qu’on n’oubliera pas. Allume la tienne, puis nous parlerons. »",
      "lignes": [
        "Chaque lanterne allumée ici est un nom qu’on n’oubliera pas.",
        "Allume la tienne, puis nous parlerons.",
        "La Chapelle des Naufragés garde le mur des noms perdus en mer ; chaque lanterne est un nom."
      ],
      "actionBar": false,
      "source": "reel"
    },
    {
      "id": "pnj-31",
      "nom": "Godefrin le Borgne",
      "role": "Vieux gardien du Fanal",
      "faction": "Confrérie du Fanal",
      "portrait": null,
      "repliMedaillon": true,
      "badge": "Quêtes",
      "menu": {
        "type": "QUEST_GIVER",
        "id": "godefrin_le_borgne"
      },
      "replique": "« Le Fanal brûle encore, mais mes yeux se fatiguent et l’huile baisse. Un jour prochain, il faudra que quelqu’un garde la lumière. »",
      "lignes": [
        "Le Fanal brûle encore, mais mes yeux se fatiguent et l’huile baisse.",
        "Un jour prochain, il faudra que quelqu’un garde la lumière.",
        "Le Fanal veille sur les Brisants depuis des générations ; sa lanterne ne doit jamais manquer d’huile."
      ],
      "actionBar": false,
      "source": "reel"
    },
    {
      "id": "pnj-32",
      "nom": "Rozenn",
      "role": "Guetteuse de la Tour du Guet Marin",
      "faction": "Confrérie du Fanal",
      "portrait": null,
      "repliMedaillon": true,
      "badge": null,
      "menu": null,
      "replique": "« Je veille sur la mer et je vois tout ce qui bouge. Le Fanal a bleui deux fois cette lune ; ça ne présage rien de bon. »",
      "lignes": [
        "Je veille sur la mer et je vois tout ce qui bouge.",
        "Le Fanal a bleui deux fois cette lune ; ça ne présage rien de bon.",
        "La Tour du Guet Marin surveille l’estuaire ; le Fanal a bleui deux fois cette lune."
      ],
      "actionBar": false,
      "source": "reel"
    },
    {
      "id": "pnj-33",
      "nom": "Tanneguy",
      "role": "Doyen bûcheron du Hameau du Grand-Sapin",
      "faction": "Bûcherons du Silence",
      "portrait": null,
      "repliMedaillon": true,
      "badge": null,
      "menu": null,
      "replique": "« Tu peux rester une nuit, mais ne pose pas de questions sur la Souche. Ici, le Silence se respecte. »",
      "lignes": [
        "Tu peux rester une nuit, mais ne pose pas de questions sur la Souche.",
        "Ici, le Silence se respecte.",
        "Le Hameau du Grand-Sapin vit du bois des Bois Profonds ; on y paie le Silence."
      ],
      "actionBar": false,
      "source": "reel"
    },
    {
      "id": "pnj-34",
      "nom": "Colomban",
      "role": "Charbonnier du Silence",
      "faction": "Bûcherons du Silence",
      "portrait": null,
      "repliMedaillon": true,
      "badge": "Quêtes",
      "menu": {
        "type": "QUEST_GIVER",
        "id": "colomban"
      },
      "replique": "« Ma meule chauffe plus fort quand la Souche craque. Je ne sais pas ce que ça veut dire — et je préfère ne pas le demander. »",
      "lignes": [
        "Ma meule chauffe plus fort quand la Souche craque.",
        "Je ne sais pas ce que ça veut dire — et je préfère ne pas le demander.",
        "La Charbonnière ne s’éteint jamais ; quand la Souche-Mère craque, la meule chauffe plus fort."
      ],
      "actionBar": false,
      "source": "reel"
    },
    {
      "id": "pnj-35",
      "nom": "Père Goustan",
      "role": "Ermite de la Souche-Mère",
      "faction": "Bûcherons du Silence",
      "portrait": null,
      "repliMedaillon": true,
      "badge": "Quêtes",
      "menu": {
        "type": "QUEST_GIVER",
        "id": "pere_goustan"
      },
      "replique": "« Je n’abats rien, je n’allume rien, j’écoute. La Souche m’a dit un nom que je ne connais pas. Assieds-toi et tais-toi un peu. »",
      "lignes": [
        "Je n’abats rien, je n’allume rien, j’écoute.",
        "La Souche m’a dit un nom que je ne connais pas.",
        "Assieds-toi et tais-toi un peu.",
        "La Souche-Mère murmure un nom gravé dans l’écorce ; on vient l’écouter sans rien abattre."
      ],
      "actionBar": false,
      "source": "reel"
    },
    {
      "id": "pnj-36",
      "nom": "Judicaël",
      "role": "Scieur du Torrent",
      "faction": "Bûcherons du Silence",
      "portrait": null,
      "repliMedaillon": true,
      "badge": "Quêtes",
      "menu": {
        "type": "QUEST_GIVER",
        "id": "judicael"
      },
      "replique": "« Les planches du Torrent valent leur prix en charbon. Commande, paie d’avance, et ne touche pas à la scie. »",
      "lignes": [
        "Les planches du Torrent valent leur prix en charbon.",
        "Commande, paie d’avance, et ne touche pas à la scie.",
        "La Scierie débite les grumes au fil du torrent pour fournir le Seuil en planches."
      ],
      "actionBar": false,
      "source": "reel"
    },
    {
      "id": "pnj-37",
      "nom": "Perrot le Noir",
      "role": "Hors-la-loi du camp caché",
      "faction": null,
      "portrait": null,
      "repliMedaillon": true,
      "badge": null,
      "menu": null,
      "replique": "« Les collecteurs du Seuil nous prennent pour des coupeurs de bourse. Nous, on préfère couper leur dîme. »",
      "lignes": [
        "Les collecteurs du Seuil nous prennent pour des coupeurs de bourse.",
        "Nous, on préfère couper leur dîme.",
        "Le camp caché se marque d’une main noire sur les troncs ; on y compte la dîme autrement."
      ],
      "actionBar": false,
      "source": "reel"
    },
    {
      "id": "pnj-38",
      "nom": "Évain",
      "role": "Doyen des Tailleurs de Lumière",
      "faction": "Tailleurs de Lumière",
      "portrait": null,
      "repliMedaillon": true,
      "badge": "Quêtes",
      "menu": {
        "type": "QUEST_GIVER",
        "id": "evain"
      },
      "replique": "« Le Cristal chante pour qui sait écouter. Je cherche encore à savoir combien de temps le Fanal tiendra. »",
      "lignes": [
        "Le Cristal chante pour qui sait écouter.",
        "Je cherche encore à savoir combien de temps le Fanal tiendra.",
        "Les Landres de Cristal s’écoutent avant de se parler ; le Cristal-Mère chante pour qui sait."
      ],
      "actionBar": false,
      "source": "reel"
    },
    {
      "id": "pnj-39",
      "nom": "Oriane",
      "role": "Maîtresse tailleuse de l’Atelier",
      "faction": "Tailleurs de Lumière",
      "portrait": null,
      "repliMedaillon": true,
      "badge": null,
      "menu": null,
      "replique": "« Un éclat volé chante faux dans le sac. Si tu en entends un, rapporte-le : la Lumière ne se prend pas. »",
      "lignes": [
        "Un éclat volé chante faux dans le sac.",
        "Si tu en entends un, rapporte-le : la Lumière ne se prend pas.",
        "L’Atelier taille la Lumière ; un éclat volé chante faux jusque dans son sac."
      ],
      "actionBar": false,
      "source": "reel"
    },
    {
      "id": "pnj-40",
      "nom": "Sœur Bertile",
      "role": "Veilleuse de la Chapelle de la Lumière",
      "faction": "Tailleurs de Lumière",
      "portrait": null,
      "repliMedaillon": true,
      "badge": "Quêtes",
      "menu": {
        "type": "QUEST_GIVER",
        "id": "soeur_bertile"
      },
      "replique": "« Le chant du Cristal répond au Souffle du Gouffre, et il se rapproche. Prie, écoute, ou fais comme tu veux — mais ne frappe jamais la Mère. »",
      "lignes": [
        "Le chant du Cristal répond au Souffle du Gouffre, et il se rapproche.",
        "Prie, écoute, ou fais comme tu veux — mais ne frappe jamais la Mère.",
        "La Chapelle de la Lumière écoute le chant du Cristal répondre au Souffle du Gouffre."
      ],
      "actionBar": false,
      "source": "reel"
    },
    {
      "id": "pnj-41",
      "nom": "Abel le Silex",
      "role": "Vieux carrier de la Carrière d’Améthyste",
      "faction": "Tailleurs de Lumière",
      "portrait": null,
      "repliMedaillon": true,
      "badge": null,
      "menu": null,
      "replique": "« Je ne taille plus, je montre aux jeunes où la pierre est trop dure pour leurs outils. Le cristal n’aime pas les pressés. »",
      "lignes": [
        "Je ne taille plus, je montre aux jeunes où la pierre est trop dure pour leurs outils.",
        "Le cristal n’aime pas les pressés.",
        "La Carrière d’Améthyste enseigne la dureté de la pierre ; le cristal n’aime pas les pressés."
      ],
      "actionBar": false,
      "source": "reel"
    },
    {
      "id": "pnj-42",
      "nom": "Aveline du Carreau",
      "role": "Poissonnière des étals",
      "faction": "Confrérie du Fanal",
      "portrait": null,
      "repliMedaillon": true,
      "badge": null,
      "menu": null,
      "replique": "« Le poisson du matin se vend avant midi ; après, il ne reste que le sel et les histoires. »",
      "lignes": [
        "Le poisson du matin se vend avant midi.",
        "Après, il ne reste que le sel et les histoires.",
        "Aveline tient son étal au quartier marchand, côté sud-est du Seuil."
      ],
      "actionBar": false,
      "source": "reel"
    },
    {
      "id": "pnj-43",
      "nom": "Colart le Panetier",
      "role": "Boulanger du Seuil",
      "faction": "Moissonneurs / Ordre",
      "portrait": null,
      "repliMedaillon": true,
      "badge": "Quêtes",
      "menu": {
        "type": "QUEST_GIVER",
        "id": "colart_le_panetier"
      },
      "replique": "« Le pain sort au premier coup de cloche ; à midi, il n’en reste que la croûte. »",
      "lignes": [
        "Le pain sort au premier coup de cloche.",
        "À midi, il n’en reste que la croûte.",
        "Le four de Colart fume dès l’aube au quartier marchand du Seuil."
      ],
      "actionBar": false,
      "source": "reel"
    },
    {
      "id": "pnj-44",
      "nom": "Simonne de la Navette",
      "role": "Tisserande",
      "faction": "Ordre de la Vigie",
      "portrait": null,
      "repliMedaillon": true,
      "badge": null,
      "menu": null,
      "replique": "« La laine du Val, le fil du Seuil : ce qui tient chaud se tisse entre les deux. »",
      "lignes": [
        "La laine du Val, le fil du Seuil.",
        "Ce qui tient chaud se tisse entre les deux.",
        "L’échoppe de Simonne borde le quartier de l’habitat, à l’est du Seuil."
      ],
      "actionBar": false,
      "source": "reel"
    },
    {
      "id": "pnj-45",
      "nom": "Guérin le Charron",
      "role": "Charron du quartier artisanal",
      "faction": "Ordre de la Vigie",
      "portrait": null,
      "repliMedaillon": true,
      "badge": null,
      "menu": null,
      "replique": "« Une roue se règle avant la pluie, pas après la casse. »",
      "lignes": [
        "Une roue se règle avant la pluie.",
        "Pas après la casse.",
        "L’atelier de Guérin occupe le quartier artisanal, au nord-ouest du Seuil."
      ],
      "actionBar": false,
      "source": "reel"
    },
    {
      "id": "pnj-46",
      "nom": "Foulque de la Porte",
      "role": "Garde de la porte Nord",
      "faction": "Ordre de la Vigie",
      "portrait": null,
      "repliMedaillon": true,
      "badge": null,
      "menu": null,
      "replique": "« La porte s’ouvre à qui entre les mains vides ; le reste, on le regarde de plus près. »",
      "lignes": [
        "La porte s’ouvre à qui entre les mains vides.",
        "Le reste, on le regarde de plus près.",
        "Foulque monte la garde à l’intérieur de la porte nord du Seuil."
      ],
      "actionBar": false,
      "source": "reel"
    },
    {
      "id": "pnj-47",
      "nom": "Ermessent la Commère",
      "role": "Commère du marché",
      "faction": "Indépendant",
      "portrait": null,
      "repliMedaillon": true,
      "badge": "Quêtes",
      "menu": {
        "type": "QUEST_GIVER",
        "id": "ermessent_la_commere"
      },
      "replique": "« On dit que le Fanal a bleui, on dit que le Beffroi sonne treize fois… on dit beaucoup, au marché. »",
      "lignes": [
        "On dit que le Fanal a bleui…",
        "On dit que le Beffroi sonne treize fois…",
        "On dit beaucoup, au marché du Seuil."
      ],
      "actionBar": false,
      "source": "reel"
    },
    {
      "id": "pnj-48",
      "nom": "Denisot le Muletier",
      "role": "Muletier des écuries",
      "faction": "Ordre de la Vigie",
      "portrait": null,
      "repliMedaillon": true,
      "badge": null,
      "menu": null,
      "replique": "« Les mules savent où est le foin, même quand le muletier a bu. »",
      "lignes": [
        "Les mules savent où est le foin.",
        "Même quand le muletier a bu.",
        "Denisot tient la cour des écuries, à l’est du Seuil."
      ],
      "actionBar": false,
      "source": "reel"
    },
    {
      "id": "pnj-49",
      "nom": "Jacquette la Lavandière",
      "role": "Lavandière du puits",
      "faction": "Indépendant",
      "portrait": null,
      "repliMedaillon": true,
      "badge": null,
      "menu": null,
      "replique": "« L’eau du puits ne ment pas : elle dit qui s’est battu et qui a trop bu. »",
      "lignes": [
        "L’eau du puits ne ment pas.",
        "Elle dit qui s’est battu et qui a trop bu.",
        "Jacquette lave le linge au lavoir du quartier est du Seuil."
      ],
      "actionBar": false,
      "source": "reel"
    },
    {
      "id": "pnj-50",
      "nom": "Thibaut le Garçon de Ferme",
      "role": "Valet de ferme du relais",
      "faction": "Moissonneurs d’Aubier",
      "portrait": null,
      "repliMedaillon": true,
      "badge": null,
      "menu": null,
      "replique": "« Les champs du relais nourrissent les voyageurs, et les voyageurs nourrissent les rumeurs. »",
      "lignes": [
        "Les champs du relais nourrissent les voyageurs.",
        "Et les voyageurs nourrissent les rumeurs.",
        "Thibaut travaille aux champs du relais d’Aubier."
      ],
      "actionBar": false,
      "source": "reel"
    },
    {
      "id": "pnj-51",
      "nom": "Mahiet le Saleur",
      "role": "Saleur de poisson",
      "faction": "Confrérie du Fanal",
      "portrait": null,
      "repliMedaillon": true,
      "badge": "Quêtes",
      "menu": {
        "type": "QUEST_GIVER",
        "id": "mahiet_le_saleur"
      },
      "replique": "« Le sel, c’est la mer qui nous rend un peu de ce qu’elle a pris. »",
      "lignes": [
        "Le sel, c’est la mer qui nous rend un peu de ce qu’elle a pris.",
        "Mahiet fait sécher et saler le poisson aux séchoirs des Brisants."
      ],
      "actionBar": false,
      "source": "reel"
    },
    {
      "id": "pnj-52",
      "nom": "Renaud des Hauts-Sapins",
      "role": "Bûcheron du Silence",
      "faction": "Bûcherons du Silence",
      "portrait": null,
      "repliMedaillon": true,
      "badge": "Quêtes",
      "menu": {
        "type": "QUEST_GIVER",
        "id": "renaud_des_hauts_sapins"
      },
      "replique": "« Le sapin qu’on coupe sans parler brûle plus longtemps. »",
      "lignes": [
        "Le sapin qu’on coupe sans parler brûle plus longtemps.",
        "Renaud empile ses rondins au Grand-Sapin, en lisière des Bois Profonds."
      ],
      "actionBar": false,
      "source": "reel"
    }
  ],
  "marchands": [
    {
      "id": "eudes_de_la_coudraie",
      "menuId": "tideworn:auberge_des_quatre_vents",
      "pnj": "pnj-01",
      "nom": "Eudes de la Coudraie",
      "titreKey": "tideworn.menu.title.auberge_des_quatre_vents",
      "titre": "Auberge des Quatre-Vents",
      "articles": [
        {
          "entryId": "soupe_du_soir",
          "labelKey": "tideworn.menu.shop.soupe_du_soir.label",
          "descriptionKey": "tideworn.menu.shop.soupe_du_soir.description",
          "label": "Soupe du soir",
          "description": "La soupe chaude des Quatre-Vents, servie même la nuit.",
          "prix": 25,
          "devise": "coins",
          "lot": 1,
          "icone": "minecraft:rabbit_stew",
          "item": "minecraft:rabbit_stew",
          "stock": 8,
          "sourceStock": "demo",
          "source": "reel"
        },
        {
          "entryId": "miche_de_pain",
          "labelKey": "tideworn.menu.shop.miche_de_pain.label",
          "descriptionKey": "tideworn.menu.shop.miche_de_pain.description",
          "label": "Miche de pain",
          "description": "Deux miches de pain d’hier, encore bonnes à tremper.",
          "prix": 12,
          "devise": "coins",
          "lot": 2,
          "icone": "minecraft:bread",
          "item": "minecraft:bread",
          "stock": 12,
          "sourceStock": "demo",
          "source": "reel"
        },
        {
          "entryId": "chope_de_cidre",
          "labelKey": "tideworn.menu.shop.chope_de_cidre.label",
          "descriptionKey": "tideworn.menu.shop.chope_de_cidre.description",
          "label": "Chope de cidre",
          "description": "Une chope de cidre d’Aubier pour étancher la route.",
          "prix": 15,
          "devise": "coins",
          "lot": 1,
          "icone": "minecraft:honey_bottle",
          "item": "minecraft:honey_bottle",
          "stock": 10,
          "sourceStock": "demo",
          "source": "reel"
        },
        {
          "entryId": "galette_du_vent",
          "labelKey": "tideworn.menu.shop.galette_du_vent.label",
          "descriptionKey": "tideworn.menu.shop.galette_du_vent.description",
          "label": "Galette des Vents",
          "description": "Quatre galettes fraîches des Quatre-Vents, à tremper dans la soupe.",
          "prix": 10,
          "devise": "coins",
          "lot": 4,
          "icone": "minecraft:cookie",
          "item": "minecraft:cookie",
          "stock": 6,
          "sourceStock": "demo",
          "source": "reel"
        }
      ],
      "source": "reel"
    },
    {
      "id": "marchand_du_quai",
      "menuId": "tideworn:marche_du_quai",
      "pnj": null,
      "nom": "Marchand du quai",
      "titreKey": "tideworn.menu.title.shop",
      "titre": "Boutique",
      "articles": [
        {
          "entryId": "lampe_huile",
          "labelKey": "tideworn.menu.shop.lampe_huile.label",
          "descriptionKey": "tideworn.menu.shop.lampe_huile.description",
          "label": "Lampe à huile",
          "description": "Une lanterne à huile pour éclairer les ruelles noyées.",
          "prix": 120,
          "devise": "coins",
          "lot": 1,
          "icone": "minecraft:lantern",
          "item": "minecraft:lantern",
          "stock": 4,
          "sourceStock": "demo",
          "source": "reel"
        },
        {
          "entryId": "corde_chanvre",
          "labelKey": "tideworn.menu.shop.corde_chanvre.label",
          "descriptionKey": "tideworn.menu.shop.corde_chanvre.description",
          "label": "Corde de chanvre",
          "description": "Une corde solide pour attacher ou remorquer ce que la mer rejette.",
          "prix": 40,
          "devise": "coins",
          "lot": 1,
          "icone": "minecraft:lead",
          "item": "minecraft:lead",
          "stock": 10,
          "sourceStock": "demo",
          "source": "reel"
        },
        {
          "entryId": "crochet_quai",
          "labelKey": "tideworn.menu.shop.crochet_quai.label",
          "descriptionKey": "tideworn.menu.shop.crochet_quai.description",
          "label": "Crochet de quai",
          "description": "Un crochet de pêche pour ramener ce que cachent les eaux du port.",
          "prix": 0,
          "devise": "coins",
          "lot": 1,
          "icone": "minecraft:fishing_rod",
          "item": "minecraft:fishing_rod",
          "stock": 1,
          "sourceStock": "demo",
          "source": "reel"
        },
        {
          "entryId": "carte_tresor",
          "labelKey": "tideworn.menu.shop.carte_tresor.label",
          "descriptionKey": "tideworn.menu.shop.carte_tresor.description",
          "label": "Carte au trésor",
          "description": "Une carte tachée d’embruns qui mène aux richesses englouties du quai.",
          "prix": 300,
          "devise": "coins",
          "lot": 1,
          "icone": "minecraft:map",
          "item": "minecraft:map",
          "stock": 2,
          "sourceStock": "demo",
          "source": "reel"
        }
      ],
      "source": "reel"
    },
    {
      "id": "tiburce_ferrand",
      "menuId": "tideworn:forge_du_seuil",
      "pnj": "pnj-02",
      "nom": "Tiburce Ferrand",
      "titreKey": "tideworn.menu.title.forge_du_seuil",
      "titre": "Forge du Seuil",
      "articles": [
        {
          "entryId": "lame_du_seuil",
          "labelKey": "tideworn.menu.shop.lame_du_seuil.label",
          "descriptionKey": "tideworn.menu.shop.lame_du_seuil.description",
          "label": "Lame du Seuil",
          "description": "Une lame forgée au Seuil, qui tient quand le fer ordinaire plie.",
          "prix": 180,
          "devise": "coins",
          "lot": 1,
          "icone": "minecraft:iron_sword",
          "item": "minecraft:iron_sword",
          "stock": 2,
          "sourceStock": "demo",
          "source": "reel"
        },
        {
          "entryId": "charbon_de_forge",
          "labelKey": "tideworn.menu.shop.charbon_de_forge.label",
          "descriptionKey": "tideworn.menu.shop.charbon_de_forge.description",
          "label": "Charbon de forge",
          "description": "Du charbon des Bois Profonds qui chauffe la forge mieux que le bois des collines.",
          "prix": 20,
          "devise": "coins",
          "lot": 8,
          "icone": "minecraft:charcoal",
          "item": "minecraft:charcoal",
          "stock": 6,
          "sourceStock": "demo",
          "source": "reel"
        },
        {
          "entryId": "fer_du_seuil",
          "labelKey": "tideworn.menu.shop.fer_du_seuil.label",
          "descriptionKey": "tideworn.menu.shop.fer_du_seuil.description",
          "label": "Fer du Seuil",
          "description": "Deux lingots de fer du Seuil, prêts à prendre une nouvelle trempe.",
          "prix": 60,
          "devise": "coins",
          "lot": 2,
          "icone": "minecraft:iron_ingot",
          "item": "minecraft:iron_ingot",
          "stock": 8,
          "sourceStock": "demo",
          "source": "reel"
        },
        {
          "entryId": "bouclier_renforce",
          "labelKey": "tideworn.menu.shop.bouclier_renforce.label",
          "descriptionKey": "tideworn.menu.shop.bouclier_renforce.description",
          "label": "Bouclier renforcé",
          "description": "Un bouclier renforcé de fer du Seuil, pour tenir quand la lame plie.",
          "prix": 140,
          "devise": "coins",
          "lot": 1,
          "icone": "minecraft:shield",
          "item": "minecraft:shield",
          "stock": 3,
          "sourceStock": "demo",
          "source": "reel"
        }
      ],
      "source": "reel"
    },
    {
      "id": "anselme_le_sale",
      "menuId": "tideworn:sel_des_brisants",
      "pnj": "pnj-28",
      "nom": "Anselme le Salé",
      "titreKey": "tideworn.menu.title.sel_des_brisants",
      "titre": "Sel des Brisants",
      "articles": [
        {
          "entryId": "poisson_sale",
          "labelKey": "tideworn.menu.shop.poisson_sale.label",
          "descriptionKey": "tideworn.menu.shop.poisson_sale.description",
          "label": "Poisson salé",
          "description": "Deux poissons salés par les pêcheurs du Hameau des Brisants.",
          "prix": 14,
          "devise": "coins",
          "lot": 2,
          "icone": "minecraft:cod",
          "item": "minecraft:cod",
          "stock": 10,
          "sourceStock": "demo",
          "source": "reel"
        },
        {
          "entryId": "lanterne_de_brisants",
          "labelKey": "tideworn.menu.shop.lanterne_de_brisants.label",
          "descriptionKey": "tideworn.menu.shop.lanterne_de_brisants.description",
          "label": "Lanterne des Brisants",
          "description": "Une lanterne des Brisants pour tenir jusqu’au prochain feu.",
          "prix": 55,
          "devise": "coins",
          "lot": 1,
          "icone": "minecraft:lantern",
          "item": "minecraft:lantern",
          "stock": 5,
          "sourceStock": "demo",
          "source": "reel"
        },
        {
          "entryId": "huile_de_fanal",
          "labelKey": "tideworn.menu.shop.huile_de_fanal.label",
          "descriptionKey": "tideworn.menu.shop.huile_de_fanal.description",
          "label": "Huile de fanal",
          "description": "Un peu d’huile pour que la lanterne du Fanal ne manque jamais.",
          "prix": 30,
          "devise": "coins",
          "lot": 2,
          "icone": "minecraft:glowstone_dust",
          "item": "minecraft:glowstone_dust",
          "stock": 8,
          "sourceStock": "demo",
          "source": "reel"
        },
        {
          "entryId": "bougie_des_brisants",
          "labelKey": "tideworn.menu.shop.bougie_des_brisants.label",
          "descriptionKey": "tideworn.menu.shop.bougie_des_brisants.description",
          "label": "Bougie des Brisants",
          "description": "De petites bougies de suif pour les nuits sans fanal.",
          "prix": 12,
          "devise": "coins",
          "lot": 4,
          "icone": "minecraft:candle",
          "item": "minecraft:candle",
          "stock": 12,
          "sourceStock": "demo",
          "source": "reel"
        }
      ],
      "source": "reel"
    },
    {
      "id": "pons_le_colporteur",
      "menuId": "tideworn:colportage_du_val",
      "pnj": "pnj-20",
      "nom": "Pons le Colporteur",
      "titreKey": "tideworn.menu.title.colportage_du_val",
      "titre": "Colportage du Val",
      "articles": [
        {
          "entryId": "sel_des_mares",
          "labelKey": "tideworn.menu.shop.sel_des_mares.label",
          "descriptionKey": "tideworn.menu.shop.sel_des_mares.description",
          "label": "Sel des mares",
          "description": "Du sel des mares, troqué par le colporteur sur les chemins du Val.",
          "prix": 18,
          "devise": "coins",
          "lot": 4,
          "icone": "minecraft:sugar",
          "item": "minecraft:sugar",
          "stock": 9,
          "sourceStock": "demo",
          "source": "reel"
        },
        {
          "entryId": "aiguille_du_val",
          "labelKey": "tideworn.menu.shop.aiguille_du_val.label",
          "descriptionKey": "tideworn.menu.shop.aiguille_du_val.description",
          "label": "Aiguille du Val",
          "description": "Une aiguille de colporteur pour coudre vivres et bourses en chemin.",
          "prix": 22,
          "devise": "coins",
          "lot": 1,
          "icone": "minecraft:shears",
          "item": "minecraft:shears",
          "stock": 4,
          "sourceStock": "demo",
          "source": "reel"
        },
        {
          "entryId": "corde_de_colporteur",
          "labelKey": "tideworn.menu.shop.corde_de_colporteur.label",
          "descriptionKey": "tideworn.menu.shop.corde_de_colporteur.description",
          "label": "Corde de colporteur",
          "description": "Une corde de colporteur pour sangler la mule et les ballots.",
          "prix": 30,
          "devise": "coins",
          "lot": 1,
          "icone": "minecraft:lead",
          "item": "minecraft:lead",
          "stock": 6,
          "sourceStock": "demo",
          "source": "reel"
        },
        {
          "entryId": "carte_des_chemins",
          "labelKey": "tideworn.menu.shop.carte_des_chemins.label",
          "descriptionKey": "tideworn.menu.shop.carte_des_chemins.description",
          "label": "Carte des chemins",
          "description": "Une carte froissée des chemins du Val-Aubier, annotée par le colporteur.",
          "prix": 90,
          "devise": "coins",
          "lot": 1,
          "icone": "minecraft:map",
          "item": "minecraft:map",
          "stock": 3,
          "sourceStock": "demo",
          "source": "reel"
        }
      ],
      "source": "reel"
    }
  ],
  "items": [
    {
      "id": "arc_des_brumes",
      "nom": "Arc des brumes",
      "source": "reel",
      "lore": [
        "Bois noueux enveloppé de brume, tendu d’une corde de chanvre blanchi.",
        "Ses flèches sifflent comme le vent entre les pilotis du port."
      ],
      "rarete": "rare",
      "type": "arme",
      "attaque": {
        "nom": "Volée des brumes",
        "description": "Cinq flèches de brume s’abattent en éventail devant vous.",
        "declencheur": "Furtivité + clic droit"
      },
      "stats": {
        "primitive": "VOLÉE — 5 flèches 60°, portée 16 blocs, 4,0 PV par flèche",
        "mana": 24,
        "recharge": 14
      }
    },
    {
      "id": "baton_du_veilleur",
      "nom": "Bâton du veilleur",
      "source": "reel",
      "lore": [
        "Un bâton de veille orné d’une lanterne qui ne craint ni le vent ni le sel.",
        "Sa flamme pâle guide les pas perdus jusqu’à la porte du phare."
      ],
      "rarete": "uncommon",
      "type": "arme",
      "attaque": {
        "nom": "Lueur du veilleur",
        "description": "Une flamme pâle rend des points de vie à vous et vos alliés proches.",
        "declencheur": "Clic droit"
      },
      "stats": {
        "primitive": "SOIN — rayon 4 blocs, +4 PV alliés, aucun dégât",
        "mana": 22,
        "recharge": 12
      }
    },
    {
      "id": "baton_maree_noire",
      "nom": "Bâton de la marée noire",
      "source": "reel",
      "lore": [
        "Un anneau d’or étreint une perle noire où dort la marée d’équinoxe.",
        "Les nuits sans lune, les vagues viennent lécher le pied de ce bâton."
      ],
      "rarete": "legendary",
      "type": "arme",
      "attaque": {
        "nom": "Marée noire",
        "description": "Une nappe d’encre noire noie le sol, blessant et ralentissant.",
        "declencheur": "Clic droit"
      },
      "stats": {
        "primitive": "ZONE_AU_SOL — rayon 4,5 blocs, 4 s, 3,0 PV/s, ralentissement 35 %",
        "mana": 42,
        "recharge": 23
      }
    },
    {
      "id": "bottes_abysses",
      "nom": "Bottes des abysses",
      "source": "reel",
      "lore": [
        "Bottes de plongeur lourd, semelles de fer et coraux aux chevilles.",
        "Elles laissent derrière elles une trace de lueur abyssale."
      ],
      "rarete": "rare",
      "type": "armure",
      "stats": {
        "slot": "bottes",
        "armure": 3,
        "robustesse": 2,
        "recul": 0.05,
        "pv": 0,
        "durabilite": 416
      }
    },
    {
      "id": "bottes_ecume",
      "nom": "Bottes d’écume",
      "source": "reel",
      "lore": [
        "Bottes à revers d’écume, renforcées de fer aux talons.",
        "Chaque pas sur les quais résonne comme un ressac lointain."
      ],
      "rarete": "common",
      "type": "armure",
      "stats": {
        "slot": "bottes",
        "armure": 2,
        "robustesse": 0,
        "recul": 0,
        "pv": 0,
        "durabilite": 198
      }
    },
    {
      "id": "bottes_roi_noye",
      "nom": "Bottes du roi noyé",
      "source": "reel",
      "lore": [
        "Bottes du roi noyé, ornées d’or, de perles et de runes marines.",
        "Elles foulent les quais comme les dalles d’un palais sous les flots."
      ],
      "rarete": "legendary",
      "type": "armure",
      "stats": {
        "slot": "bottes",
        "armure": 4,
        "robustesse": 3,
        "recul": 0.1,
        "pv": 2,
        "durabilite": 546
      }
    },
    {
      "id": "casque_abysses",
      "nom": "Casque des abysses",
      "source": "reel",
      "lore": [
        "Un globe de scaphandre cerclé de laiton, où veille une lueur verte.",
        "Les bernacles y poussent plus vite que sur les coques d’épave."
      ],
      "rarete": "rare",
      "type": "armure",
      "stats": {
        "slot": "casque",
        "armure": 3,
        "robustesse": 2,
        "recul": 0,
        "pv": 0,
        "durabilite": 352
      }
    },
    {
      "id": "casque_ecume",
      "nom": "Casque d’écume",
      "source": "reel",
      "lore": [
        "Un heaume de plaques bleu mer, cerclé de laiton et coiffé d’écume.",
        "Les dockers le portent quand la brume monte sur les quais."
      ],
      "rarete": "common",
      "type": "armure",
      "stats": {
        "slot": "casque",
        "armure": 2,
        "robustesse": 0,
        "recul": 0,
        "pv": 0,
        "durabilite": 176
      }
    },
    {
      "id": "casque_roi_noye",
      "nom": "Casque du roi noyé",
      "source": "reel",
      "lore": [
        "Heaume d’or couronné d’écume, forgé pour un roi que la mer garde.",
        "Ses runes s’allument quand la marée noire monte sur le port."
      ],
      "rarete": "legendary",
      "type": "armure",
      "stats": {
        "slot": "casque",
        "armure": 4,
        "robustesse": 3,
        "recul": 0.1,
        "pv": 2,
        "durabilite": 462
      }
    },
    {
      "id": "couteau_de_quai",
      "nom": "Couteau de quai",
      "source": "reel",
      "lore": [
        "Outil des dockers devenu arme, affûté sur les cordages du port.",
        "Sa lame de cuivre garde la couleur des filets abandonnés."
      ],
      "rarete": "common",
      "type": "arme",
      "attaque": {
        "nom": "Bond du quai",
        "description": "Une ruée brève vers la cible, lame en avant.",
        "declencheur": "Clic droit"
      },
      "stats": {
        "primitive": "RUÉE — ruée 5 blocs, 1 cible, 5,0 PV, recul 0,2",
        "mana": 10,
        "recharge": 5
      }
    },
    {
      "id": "epee_ecume",
      "nom": "Épée d’écume",
      "source": "reel",
      "lore": [
        "Une lame simple, trempée dans l’écume des quais.",
        "Les matelots jurent qu’elle sèche plus vite que le vent."
      ],
      "rarete": "common",
      "type": "arme",
      "attaque": {
        "nom": "Écume tranchante",
        "description": "Un arc d’écume frappe et ralentit les ennemis devant vous.",
        "declencheur": "Clic droit"
      },
      "stats": {
        "primitive": "ÉCUME — cône 4 blocs, 90°, 8,0 PV, ralentissement 20 % / 2 s",
        "mana": 14,
        "recharge": 7
      }
    },
    {
      "id": "focalisateur_du_phare",
      "nom": "Focalisateur du phare",
      "source": "reel",
      "lore": [
        "Lentille de verre et de cuivre montée sur un fût de fanal.",
        "Elle concentre la flamme du phare en un faisceau qui perce la brume."
      ],
      "rarete": "epic",
      "type": "relique",
      "attaque": {
        "nom": "Faisceau du phare",
        "description": "Un faisceau lumineux traverse la brume et éclate à l’impact.",
        "declencheur": "Clic droit"
      },
      "stats": {
        "primitive": "PROJECTILE_MAGIQUE — portée 28 blocs, 12,0 PV + 4,0 PV éclaboussure",
        "mana": 34,
        "recharge": 18
      }
    },
    {
      "id": "hache_des_quais",
      "nom": "Hache des quais",
      "source": "reel",
      "lore": [
        "Fer des chantiers navals, lié de varech pour mieux tenir le manche.",
        "Les dockers la sortent quand la brume se referme sur les quais."
      ],
      "rarete": "uncommon",
      "type": "arme",
      "attaque": {
        "nom": "Tourbillon des quais",
        "description": "Une rotation brutale qui frappe et repousse tout autour de vous.",
        "declencheur": "Clic droit"
      },
      "stats": {
        "primitive": "TOURNOYANT — 2,4 s, rayon 3,5 blocs, 11,0 PV au total",
        "mana": 18,
        "recharge": 10
      }
    },
    {
      "id": "harpon_des_epaves",
      "nom": "Harpon des épaves",
      "source": "reel",
      "lore": [
        "Remonté d’une épave, sa pointe de cuivre clair a gardé le goût du large.",
        "Chaque barbe ébréchée marque une épave ramenée jusqu’aux quais."
      ],
      "rarete": "rare",
      "type": "arme",
      "attaque": {
        "nom": "Trait des épaves",
        "description": "Le harpon transperce sa cible et la tire jusqu’à vous.",
        "declencheur": "Clic droit"
      },
      "stats": {
        "primitive": "TRACTION — rayon 12 blocs, 9,0 PV, attire à 4 blocs",
        "mana": 26,
        "recharge": 15
      }
    },
    {
      "id": "jambieres_abysses",
      "nom": "Jambières des abysses",
      "source": "reel",
      "lore": [
        "Grèves massives où des veines vertes courent entre les plaques.",
        "Les marins jurent qu’elles tiennent debout dans la vase noire."
      ],
      "rarete": "epic",
      "type": "armure",
      "stats": {
        "slot": "jambieres",
        "armure": 6,
        "robustesse": 2,
        "recul": 0.05,
        "pv": 2,
        "durabilite": 480
      }
    },
    {
      "id": "jambieres_ecume",
      "nom": "Jambières d’écume",
      "source": "reel",
      "lore": [
        "Des grèves souples, nouées de cordelette et gravées de vagues.",
        "On les dit taillées pour courir sur les pontons glissants."
      ],
      "rarete": "uncommon",
      "type": "armure",
      "stats": {
        "slot": "jambieres",
        "armure": 4,
        "robustesse": 0,
        "recul": 0,
        "pv": 0,
        "durabilite": 242
      }
    },
    {
      "id": "jambieres_roi_noye",
      "nom": "Jambières du roi noyé",
      "source": "reel",
      "lore": [
        "Grèves royales où l’or s’enroule en vagues autour du métal noir.",
        "Nul trône englouti ne s’est jamais relevé sans elles."
      ],
      "rarete": "legendary",
      "type": "armure",
      "stats": {
        "slot": "jambieres",
        "armure": 7,
        "robustesse": 3,
        "recul": 0.1,
        "pv": 2,
        "durabilite": 630
      }
    },
    {
      "id": "lame_port_englouti",
      "nom": "Lame du port englouti",
      "source": "reel",
      "lore": [
        "Acier bleui dans les eaux noires, garde d’or forgée à la lueur du fanal.",
        "Les cloches du port sonnent clair quand sa pointe touche la marée."
      ],
      "rarete": "legendary",
      "type": "arme",
      "attaque": {
        "nom": "Faille du port englouti",
        "description": "Une large entaille bleue fauche tous les ennemis devant vous.",
        "declencheur": "Clic droit"
      },
      "stats": {
        "primitive": "DEGATS_ZONE — arc 7 blocs, 130°, 14,0 PV, recul 0,6",
        "mana": 45,
        "recharge": 25
      }
    },
    {
      "id": "masse_des_abysses",
      "nom": "Masse des abysses",
      "source": "reel",
      "lore": [
        "Une boule de fer noyée dont le cœur vert luit comme une marée basse.",
        "Quand elle retombe, les quais tremblent jusqu’au fond de la rade."
      ],
      "rarete": "epic",
      "type": "arme",
      "attaque": {
        "nom": "Tremblement des abysses",
        "description": "Un impact au sol projette une onde qui renverse les ennemis.",
        "declencheur": "Clic droit"
      },
      "stats": {
        "primitive": "ONDE_DE_CHOC — rayon 5 blocs, 16,0 PV, recul 1,2",
        "mana": 32,
        "recharge": 18
      }
    },
    {
      "id": "orbe_des_marees",
      "nom": "Orbe des marées",
      "source": "reel",
      "lore": [
        "Une sphère d’eau ancienne où tourne lentement la marée.",
        "Elle apaise les blessures et ranime le courage des noyés."
      ],
      "rarete": "rare",
      "type": "relique",
      "attaque": {
        "nom": "Bénédiction des marées",
        "description": "Une onde de marée rend des points de vie et protège vos alliés.",
        "declencheur": "Clic droit"
      },
      "stats": {
        "primitive": "BENEDICTION — rayon 8 blocs, +4 PV, résistance 20 % / 5 s",
        "mana": 26,
        "recharge": 16
      }
    },
    {
      "id": "plastron_abysses",
      "nom": "Plastron des abysses",
      "source": "reel",
      "lore": [
        "Cuirasse de fer noyé, greffée de corail et d’un cœur vert lumineux.",
        "Elle bat au rythme des courants qui dorment sous la rade."
      ],
      "rarete": "epic",
      "type": "armure",
      "stats": {
        "slot": "plastron",
        "armure": 8,
        "robustesse": 2,
        "recul": 0.1,
        "pv": 2,
        "durabilite": 512
      }
    },
    {
      "id": "plastron_ecume",
      "nom": "Plastron d’écume",
      "source": "reel",
      "lore": [
        "Cuirasse légère où l’écume des vagues s’est figée sur le métal.",
        "Elle sent encore le sel des marées basses et le goudron du port."
      ],
      "rarete": "uncommon",
      "type": "armure",
      "stats": {
        "slot": "plastron",
        "armure": 5,
        "robustesse": 1,
        "recul": 0,
        "pv": 0,
        "durabilite": 264
      }
    },
    {
      "id": "plastron_roi_noye",
      "nom": "Plastron du roi noyé",
      "source": "reel",
      "lore": [
        "Cuirasse d’or et de bleu abyssal, sertie de perles et de corail.",
        "Les courants se courbent devant elle comme devant un trône."
      ],
      "rarete": "legendary",
      "type": "armure",
      "stats": {
        "slot": "plastron",
        "armure": 9,
        "robustesse": 4,
        "recul": 0.15,
        "pv": 2,
        "durabilite": 672
      }
    },
    {
      "id": "relique_du_roi_noye",
      "nom": "Relique du roi noyé",
      "source": "reel",
      "lore": [
        "Un fragment de couronne que la mer n’a jamais cessé de porter.",
        "Ceux qui l’élèvent entendent l’ordre ancien des marées."
      ],
      "rarete": "legendary",
      "type": "relique",
      "attaque": {
        "nom": "Colère du roi noyé",
        "description": "Une onde ancienne renverse et ralentit les ennemis autour de vous.",
        "declencheur": "Clic droit"
      },
      "stats": {
        "primitive": "ONDE_DE_CHOC — rayon 5 blocs, 14,0 PV, recul 1,2, ralentissement 25 % / 2 s",
        "mana": 40,
        "recharge": 24
      }
    },
    {
      "id": "trident_du_roi_noye",
      "nom": "Trident du roi noyé",
      "source": "reel",
      "lore": [
        "Trois pointes d’or et de corail, portées par un roi que la mer n’a jamais rendu.",
        "Les courants se taisent sur son passage, comme aux portes d’un palais englouti."
      ],
      "rarete": "epic",
      "type": "arme",
      "attaque": {
        "nom": "Courroux du roi noyé",
        "description": "Un projectile d’eau noire explose à l’impact et ralentit.",
        "declencheur": "Clic droit"
      },
      "stats": {
        "primitive": "PROJECTILE_MAGIQUE — 24 blocs, 12,0 PV + 4,0 PV éclaboussure",
        "mana": 35,
        "recharge": 20
      }
    },
    {
      "id": "zone_wand",
      "nom": "Baguette de sélection de zone",
      "source": "reel",
      "lore": [],
      "rarete": "common",
      "type": "outil",
      "stats": {
        "usage": "Outil d’administration — sélection de zone"
      }
    },
    {
      "id": "caisse_engloutie",
      "nom": "Caisse engloutie",
      "rarete": "epic",
      "type": "butin",
      "source": "reel",
      "lore": [
        "Une caisse remontée des profondeurs, lourde de trésors rares."
      ],
      "stats": {
        "provenance": [
          {
            "coffre": "abysses",
            "poids": 8,
            "quantite": 1
          },
          {
            "coffre": "noire",
            "poids": 30,
            "quantite": 1
          }
        ],
        "itemVanilla": "minecraft:barrel"
      }
    },
    {
      "id": "carte_marees",
      "nom": "Carte des marées",
      "rarete": "rare",
      "type": "butin",
      "source": "reel",
      "lore": [
        "Une carte des courants et des bancs de sable, précieuse pour les pêcheurs nocturnes."
      ],
      "stats": {
        "provenance": [
          {
            "coffre": "abysses",
            "poids": 22,
            "quantite": 1
          }
        ],
        "itemVanilla": "minecraft:compass"
      }
    },
    {
      "id": "wornium_bonus",
      "nom": "Wornium bonus",
      "rarete": "rare",
      "type": "butin",
      "source": "reel",
      "lore": [
        "Un lot de Wornium remonté des profondeurs  : crédité aussitôt sur votre solde."
      ],
      "stats": {
        "provenance": [
          {
            "coffre": "abysses",
            "poids": 20,
            "quantite": 1
          },
          {
            "coffre": "noire",
            "poids": 25,
            "quantite": 1
          }
        ],
        "worniumGain": 5
      }
    },
    {
      "id": "epee_fer",
      "nom": "Épée en fer",
      "rarete": "uncommon",
      "type": "butin",
      "source": "reel",
      "lore": [
        "Une lame simple mais fiable, encore marquée par le sel des quais."
      ],
      "stats": {
        "provenance": [
          {
            "coffre": "abysses",
            "poids": 25,
            "quantite": 1
          },
          {
            "coffre": "quais",
            "poids": 25,
            "quantite": 1
          }
        ],
        "itemVanilla": "minecraft:iron_sword"
      }
    },
    {
      "id": "lanterne",
      "nom": "Lanterne",
      "rarete": "uncommon",
      "type": "butin",
      "source": "reel",
      "lore": [
        "Une lanterne de veilleur, protégée du vent et du sel."
      ],
      "stats": {
        "provenance": [
          {
            "coffre": "abysses",
            "poids": 25,
            "quantite": 1
          },
          {
            "coffre": "quais",
            "poids": 28,
            "quantite": 1
          }
        ],
        "itemVanilla": "minecraft:soul_lantern"
      }
    },
    {
      "id": "lampe_huile",
      "nom": "Lampe à huile",
      "rarete": "common",
      "type": "butin",
      "source": "reel",
      "lore": [
        "Une lanterne à huile pour éclairer les ruelles noyées."
      ],
      "stats": {
        "provenance": [
          {
            "coffre": "ecume",
            "poids": 30,
            "quantite": 1
          }
        ],
        "itemVanilla": "minecraft:lantern"
      }
    },
    {
      "id": "corde_chanvre",
      "nom": "Corde de chanvre",
      "rarete": "common",
      "type": "butin",
      "source": "reel",
      "lore": [
        "Une corde solide pour attacher ou remorquer ce que la mer rejette."
      ],
      "stats": {
        "provenance": [
          {
            "coffre": "ecume",
            "poids": 25,
            "quantite": 1
          }
        ],
        "itemVanilla": "minecraft:lead"
      }
    },
    {
      "id": "crochet_quai",
      "nom": "Crochet de quai",
      "rarete": "common",
      "type": "butin",
      "source": "reel",
      "lore": [
        "Un crochet de pêche pour ramener ce que cachent les eaux du port."
      ],
      "stats": {
        "provenance": [
          {
            "coffre": "ecume",
            "poids": 20,
            "quantite": 1
          }
        ],
        "itemVanilla": "minecraft:tripwire_hook"
      }
    },
    {
      "id": "pain",
      "nom": "Pain",
      "rarete": "common",
      "type": "butin",
      "source": "reel",
      "lore": [
        "Une miche encore tiède, à partager avant de reprendre la mer."
      ],
      "stats": {
        "provenance": [
          {
            "coffre": "ecume",
            "poids": 15,
            "quantite": 2
          }
        ],
        "itemVanilla": "minecraft:bread"
      }
    },
    {
      "id": "torche",
      "nom": "Torche",
      "rarete": "common",
      "type": "butin",
      "source": "reel",
      "lore": [
        "Une torche de chanvre goudronné qui brûle même sous la bruine."
      ],
      "stats": {
        "provenance": [
          {
            "coffre": "ecume",
            "poids": 10,
            "quantite": 3
          },
          {
            "coffre": "quais",
            "poids": 35,
            "quantite": 6
          }
        ],
        "itemVanilla": "minecraft:torch"
      }
    },
    {
      "id": "epee_marees",
      "nom": "Épée des marées",
      "rarete": "legendary",
      "type": "butin",
      "source": "reel",
      "lore": [
        "Une lame forgée dans le cuivre des épaves ; elle chante quand la marée monte."
      ],
      "stats": {
        "provenance": [
          {
            "coffre": "noire",
            "poids": 10,
            "quantite": 1
          }
        ],
        "itemVanilla": "minecraft:diamond_sword"
      }
    },
    {
      "id": "lanterne_phare",
      "nom": "Lanterne du phare",
      "rarete": "legendary",
      "type": "butin",
      "source": "reel",
      "lore": [
        "La lanterne du vieux phare, dont la flamme ne craint ni la brume ni les abysses."
      ],
      "stats": {
        "provenance": [
          {
            "coffre": "noire",
            "poids": 15,
            "quantite": 1
          }
        ],
        "itemVanilla": "minecraft:sea_lantern"
      }
    },
    {
      "id": "carte_tresor",
      "nom": "Carte au trésor",
      "rarete": "rare",
      "type": "butin",
      "source": "reel",
      "lore": [
        "Une carte tachée d’embruns qui mène aux richesses englouties du quai."
      ],
      "stats": {
        "provenance": [
          {
            "coffre": "noire",
            "poids": 20,
            "quantite": 1
          },
          {
            "coffre": "quais",
            "poids": 12,
            "quantite": 1
          }
        ],
        "itemVanilla": "minecraft:map"
      }
    }
  ],
  "economie": {
    "grades": [
      {
        "menuId": "tideworn:grades_du_quai",
        "entryId": "matelot_du_quai",
        "labelKey": "tideworn.menu.ranks.matelot_du_quai.label",
        "descriptionKey": "tideworn.menu.ranks.matelot_du_quai.description",
        "label": "Matelot du quai",
        "description": "Le premier grade des quais, la reconnaissance des dockers pour vos premiers services.",
        "prix": 200,
        "devise": "coins",
        "icone": "minecraft:leather_helmet",
        "possessionKey": "matelot_du_quai",
        "possede": true,
        "sourcePossede": "demo",
        "source": "reel"
      },
      {
        "menuId": "tideworn:grades_du_quai",
        "entryId": "ecuyer_des_dunes",
        "labelKey": "tideworn.menu.ranks.ecuyer_des_dunes.label",
        "descriptionKey": "tideworn.menu.ranks.ecuyer_des_dunes.description",
        "label": "Écuyer des dunes",
        "description": "Un rang respecté des gardes-côtes, pour ceux qui tiennent bon face à la marée.",
        "prix": 500,
        "devise": "coins",
        "icone": "minecraft:iron_helmet",
        "possessionKey": "ecuyer_des_dunes",
        "possede": false,
        "sourcePossede": "demo",
        "source": "reel"
      },
      {
        "menuId": "tideworn:grades_du_quai",
        "entryId": "maitre_des_quais",
        "labelKey": "tideworn.menu.ranks.maitre_des_quais.label",
        "descriptionKey": "tideworn.menu.ranks.maitre_des_quais.description",
        "label": "Maître des quais",
        "description": "L’autorité suprême du port, réservée aux vétérans qui ont dompté la mer.",
        "prix": 2000,
        "devise": "coins",
        "icone": "minecraft:diamond_helmet",
        "possessionKey": "maitre_des_quais",
        "possede": false,
        "sourcePossede": "demo",
        "source": "reel"
      }
    ],
    "caisses": [
      {
        "menuId": "tideworn:caisses_du_quai",
        "entryId": "caisse_maree_basse",
        "labelKey": "tideworn.menu.crates.caisse_maree_basse.label",
        "descriptionKey": "tideworn.menu.crates.caisse_maree_basse.description",
        "label": "Caisse de marée basse",
        "description": "Une caisse de butin ramassée à pied sec quand la mer se retire.",
        "prix": 250,
        "devise": "coins",
        "icone": "minecraft:chest",
        "lot": "caisse_quais",
        "source": "reel"
      },
      {
        "menuId": "tideworn:caisses_du_quai",
        "entryId": "caisse_engloutie",
        "labelKey": "tideworn.menu.crates.caisse_engloutie.label",
        "descriptionKey": "tideworn.menu.crates.caisse_engloutie.description",
        "label": "Caisse engloutie",
        "description": "Une caisse remontée des profondeurs, lourde de trésors rares.",
        "prix": 1000,
        "devise": "coins",
        "icone": "minecraft:barrel",
        "lot": "caisse_quais",
        "source": "reel"
      }
    ],
    "competences": [
      {
        "menuId": "tideworn:competences_du_quai",
        "entryId": "manier_hache",
        "labelKey": "tideworn.menu.skills.manier_hache.label",
        "descriptionKey": "tideworn.menu.skills.manier_hache.description",
        "label": "Manier la hache",
        "description": "Améliore l’efficacité de vos coups de hache au combat.",
        "prix": 0,
        "icone": "minecraft:iron_axe",
        "skill": "hache",
        "source": "reel"
      },
      {
        "menuId": "tideworn:competences_du_quai",
        "entryId": "robustesse",
        "labelKey": "tideworn.menu.skills.robustesse.label",
        "descriptionKey": "tideworn.menu.skills.robustesse.description",
        "label": "Robustesse",
        "description": "Endurcit votre corps pour encaisser davantage de dégâts.",
        "prix": 0,
        "icone": "minecraft:shield",
        "skill": "robustesse",
        "source": "reel"
      },
      {
        "menuId": "tideworn:competences_du_quai",
        "entryId": "souffle_des_flots",
        "labelKey": "tideworn.menu.skills.souffle_des_flots.label",
        "descriptionKey": "tideworn.menu.skills.souffle_des_flots.description",
        "label": "Souffle des flots",
        "description": "Renforce votre endurance pour tenir plus longtemps dans l’effort.",
        "prix": 0,
        "icone": "minecraft:feather",
        "skill": "endurance",
        "source": "reel"
      }
    ],
    "historique": [
      {
        "date": "2026-12-26",
        "libelle": "Coffre des quais",
        "montant": -20,
        "devise": "wornium",
        "source": "demo"
      },
      {
        "date": "2026-12-25",
        "libelle": "Charbon de forge ×8",
        "montant": -20,
        "devise": "coins",
        "source": "demo"
      },
      {
        "date": "2026-12-25",
        "libelle": "Quête : Le guet des quais",
        "montant": 25,
        "devise": "coins",
        "source": "demo"
      }
    ]
  },
  "classes": [
    {
      "id": "guerrier_des_quais",
      "nom": "Guerrier des quais",
      "role": "Combattant de mêlée robuste",
      "description": "Gardien des pontons, rompu aux rixes de taverne et aux coups de hache. Il encaisse les assauts, repousse les créatures de la rade et brise les lignes ennemies au contact.",
      "accent": "#D89A5E",
      "icon": "classe_guerrier_des_quais",
      "source": "reel",
      "baseModifiers": {
        "maxHealth": 4,
        "manaMax": -10,
        "armor": 2,
        "classDamagePct": 0.05
      },
      "noeuds": [
        {
          "id": "guerrier_r1",
          "row": 1,
          "cost": 1,
          "kind": "passive",
          "kindFr": "passif",
          "powerId": null,
          "nom": "Cœur de docker",
          "description": "Votre carrure encaisse les premiers assauts.",
          "effet": "PV max +2",
          "prerequis": [],
          "modifiers": {
            "maxHealth": 2
          },
          "effets": [
            "+2 Vie max"
          ],
          "appris": true,
          "source": "reel",
          "sourceAppris": "demo"
        },
        {
          "id": "guerrier_r2",
          "row": 2,
          "cost": 1,
          "kind": "power",
          "kindFr": "pouvoir",
          "powerId": "mur_de_boucliers",
          "nom": "Mur de boucliers",
          "description": "Débloque le pouvoir Mur de boucliers (emplacement 3).",
          "effet": "Débloque le pouvoir Mur de boucliers (P3)",
          "prerequis": [
            "guerrier_r1"
          ],
          "modifiers": {},
          "effets": [
            "Débloque le pouvoir Mur de boucliers (emplacement 3)"
          ],
          "appris": true,
          "source": "reel",
          "sourceAppris": "demo"
        },
        {
          "id": "guerrier_r3",
          "row": 3,
          "cost": 2,
          "kind": "passive",
          "kindFr": "passif",
          "powerId": null,
          "nom": "Bras noueux",
          "description": "Vos coups de mêlée et vos attaques spéciales frappent plus fort.",
          "effet": "Dégâts des armes de mêlée et des attaques spéciales d’armes +5 %",
          "prerequis": [
            "guerrier_r2"
          ],
          "modifiers": {
            "meleeDamagePct": 0.05,
            "specialDamagePct": 0.05
          },
          "effets": [
            "+0,05 Dégâts de mêlée",
            "+0,05 Dégâts des pouvoirs"
          ],
          "appris": false,
          "source": "reel",
          "sourceAppris": "demo"
        },
        {
          "id": "guerrier_r4",
          "row": 4,
          "cost": 2,
          "kind": "power",
          "kindFr": "pouvoir",
          "powerId": "charge_du_belier",
          "nom": "Charge du bélier",
          "description": "Débloque le pouvoir Charge du bélier (emplacement 4).",
          "effet": "Débloque le pouvoir Charge du bélier (P4)",
          "prerequis": [
            "guerrier_r3"
          ],
          "modifiers": {},
          "effets": [
            "Débloque le pouvoir Charge du bélier (emplacement 4)"
          ],
          "appris": false,
          "source": "reel",
          "sourceAppris": "demo"
        },
        {
          "id": "guerrier_r5",
          "row": 5,
          "cost": 2,
          "kind": "passive",
          "kindFr": "passif",
          "powerId": null,
          "nom": "Peau de cuivre",
          "description": "Votre peau se durcit et votre mana s’étoffe.",
          "effet": "Armure +1 et mana max +5",
          "prerequis": [
            "guerrier_r4"
          ],
          "modifiers": {
            "armor": 1,
            "manaMax": 5
          },
          "effets": [
            "+1 Armure",
            "+5 Mana max"
          ],
          "appris": false,
          "source": "reel",
          "sourceAppris": "demo"
        },
        {
          "id": "guerrier_r6",
          "row": 6,
          "cost": 2,
          "kind": "passive",
          "kindFr": "passif",
          "powerId": null,
          "nom": "Maître des quais",
          "description": "Vous êtes une légende des pontons.",
          "effet": "PV max +2 et recharge des pouvoirs −1 s",
          "prerequis": [
            "guerrier_r5"
          ],
          "modifiers": {
            "maxHealth": 2,
            "powerCooldownReduction": 1
          },
          "effets": [
            "+2 Vie max",
            "−1 s Recharge des pouvoirs"
          ],
          "appris": false,
          "source": "reel",
          "sourceAppris": "demo"
        }
      ],
      "pouvoirs": [
        {
          "id": "frappe_du_quai",
          "nom": "Frappe du quai",
          "description": "Un large coup de lame cuivrée fauche et repousse les ennemis devant vous.",
          "slot": 0,
          "mana": 12,
          "rechargeSec": 6,
          "occupationTicks": 8,
          "primitive": "DEGATS_ZONE",
          "damage": 7,
          "heal": 0,
          "unlockNodeId": null,
          "source": "reel"
        },
        {
          "id": "cri_du_contremaitre",
          "nom": "Cri du contremaître",
          "description": "Un cri de ralliement repousse les ennemis et protège vos alliés proches.",
          "slot": 1,
          "mana": 16,
          "rechargeSec": 14,
          "occupationTicks": 12,
          "primitive": "ONDE_DE_CHOC",
          "damage": 5,
          "heal": 0,
          "unlockNodeId": null,
          "source": "reel"
        },
        {
          "id": "mur_de_boucliers",
          "nom": "Mur de boucliers",
          "description": "Un rempart d’énergie protège le lanceur et ses alliés proches.",
          "slot": 2,
          "mana": 20,
          "rechargeSec": 18,
          "occupationTicks": 10,
          "primitive": "BENEDICTION",
          "damage": 0,
          "heal": 0,
          "unlockNodeId": "guerrier_r2",
          "source": "reel"
        },
        {
          "id": "charge_du_belier",
          "nom": "Charge du bélier",
          "description": "Une ruée irrésistible renverse le premier ennemi sur votre passage.",
          "slot": 3,
          "mana": 24,
          "rechargeSec": 22,
          "occupationTicks": 15,
          "primitive": "RUEE",
          "damage": 13,
          "heal": 0,
          "unlockNodeId": "guerrier_r4",
          "source": "reel"
        }
      ]
    },
    {
      "id": "arcaniste",
      "nom": "Arcaniste",
      "role": "Lanceur de sorts à distance",
      "description": "Érudit des runes et des étoiles noyées, il canalise l’énergie du port englouti en traits et explosions arcaniques. Puissant à distance, il reste vulnérable au corps à corps.",
      "accent": "#9B8CFF",
      "icon": "classe_arcaniste",
      "source": "reel",
      "baseModifiers": {
        "maxHealth": -2,
        "manaMax": 15,
        "manaRegen": 0.5,
        "classDamagePct": 0.02
      },
      "noeuds": [
        {
          "id": "arcaniste_r1",
          "row": 1,
          "cost": 1,
          "kind": "passive",
          "kindFr": "passif",
          "powerId": null,
          "nom": "Esprit affûté",
          "description": "Votre esprit embrasse plus de mana.",
          "effet": "Mana max +5",
          "prerequis": [],
          "modifiers": {
            "manaMax": 5
          },
          "effets": [
            "+5 Mana max"
          ],
          "appris": true,
          "source": "reel",
          "sourceAppris": "demo"
        },
        {
          "id": "arcaniste_r2",
          "row": 2,
          "cost": 1,
          "kind": "power",
          "kindFr": "pouvoir",
          "powerId": "bouclier_arcanique",
          "nom": "Bouclier arcanique",
          "description": "Débloque le pouvoir Bouclier arcanique (emplacement 3).",
          "effet": "Débloque le pouvoir Bouclier arcanique (P3)",
          "prerequis": [
            "arcaniste_r1"
          ],
          "modifiers": {},
          "effets": [
            "Débloque le pouvoir Bouclier arcanique (emplacement 3)"
          ],
          "appris": false,
          "source": "reel",
          "sourceAppris": "demo"
        },
        {
          "id": "arcaniste_r3",
          "row": 3,
          "cost": 2,
          "kind": "passive",
          "kindFr": "passif",
          "powerId": null,
          "nom": "Concentration",
          "description": "Votre mana se régénère plus vite.",
          "effet": "Régénération de mana +0,5 /s",
          "prerequis": [
            "arcaniste_r2"
          ],
          "modifiers": {
            "manaRegen": 0.5
          },
          "effets": [
            "+0,5 Régénération de mana"
          ],
          "appris": false,
          "source": "reel",
          "sourceAppris": "demo"
        },
        {
          "id": "arcaniste_r4",
          "row": 4,
          "cost": 2,
          "kind": "power",
          "kindFr": "pouvoir",
          "powerId": "meteore_arcanique",
          "nom": "Météore arcanique",
          "description": "Débloque le pouvoir Météore arcanique (emplacement 4).",
          "effet": "Débloque le pouvoir Météore arcanique (P4)",
          "prerequis": [
            "arcaniste_r3"
          ],
          "modifiers": {},
          "effets": [
            "Débloque le pouvoir Météore arcanique (emplacement 4)"
          ],
          "appris": false,
          "source": "reel",
          "sourceAppris": "demo"
        },
        {
          "id": "arcaniste_r5",
          "row": 5,
          "cost": 2,
          "kind": "passive",
          "kindFr": "passif",
          "powerId": null,
          "nom": "Puissance des runes",
          "description": "Vos sorts arcaniques frappent plus fort.",
          "effet": "Dégâts des pouvoirs +8 %",
          "prerequis": [
            "arcaniste_r4"
          ],
          "modifiers": {
            "powerDamagePct": 0.08
          },
          "effets": [
            "+0,08 Dégâts des pouvoirs"
          ],
          "appris": false,
          "source": "reel",
          "sourceAppris": "demo"
        },
        {
          "id": "arcaniste_r6",
          "row": 6,
          "cost": 2,
          "kind": "passive",
          "kindFr": "passif",
          "powerId": null,
          "nom": "Archimage du port",
          "description": "Vous maîtrisez les arcanes du port englouti.",
          "effet": "Dégâts des pouvoirs +7 % et recharge des pouvoirs −1 s",
          "prerequis": [
            "arcaniste_r5"
          ],
          "modifiers": {
            "powerDamagePct": 0.07,
            "powerCooldownReduction": 1
          },
          "effets": [
            "+0,07 Dégâts des pouvoirs",
            "−1 s Recharge des pouvoirs"
          ],
          "appris": false,
          "source": "reel",
          "sourceAppris": "demo"
        }
      ],
      "pouvoirs": [
        {
          "id": "trait_arcanique",
          "nom": "Trait arcanique",
          "description": "Un projectile d’énergie améthyste éclate à l’impact.",
          "slot": 0,
          "mana": 14,
          "rechargeSec": 5,
          "occupationTicks": 8,
          "primitive": "PROJECTILE_MAGIQUE",
          "damage": 7,
          "heal": 0,
          "unlockNodeId": null,
          "source": "reel"
        },
        {
          "id": "eclat_arcanique",
          "nom": "Éclat arcanique",
          "description": "Une zone d’énergie crépite trois fois au sol.",
          "slot": 1,
          "mana": 20,
          "rechargeSec": 10,
          "occupationTicks": 20,
          "primitive": "ZONE_AU_SOL",
          "damage": 2.5,
          "heal": 0,
          "unlockNodeId": null,
          "source": "reel"
        },
        {
          "id": "bouclier_arcanique",
          "nom": "Bouclier arcanique",
          "description": "Un voile arcanique absorbe les coups et vous protège un court instant.",
          "slot": 2,
          "mana": 22,
          "rechargeSec": 20,
          "occupationTicks": 6,
          "primitive": "BENEDICTION",
          "damage": 0,
          "heal": 0,
          "unlockNodeId": "arcaniste_r2",
          "source": "reel"
        },
        {
          "id": "meteore_arcanique",
          "nom": "Météore arcanique",
          "description": "Un météore de runes s’écrase et souffle les ennemis alentour.",
          "slot": 3,
          "mana": 32,
          "rechargeSec": 26,
          "occupationTicks": 24,
          "primitive": "DEGATS_ZONE",
          "damage": 14,
          "heal": 0,
          "unlockNodeId": "arcaniste_r4",
          "source": "reel"
        }
      ]
    },
    {
      "id": "mage_des_marees",
      "nom": "Mage des marées",
      "role": "Contrôle et soutien des flots",
      "description": "Prêtre des flots et des orages, il invoque vagues, embruns et éclairs pour contenir les créatures et panser les blessures de ses alliés. Ses sorts de zone excellent à tenir un passage.",
      "accent": "#5CC9C2",
      "icon": "classe_mage_des_marees",
      "source": "reel",
      "baseModifiers": {
        "manaMax": 10,
        "manaRegen": 0.5,
        "classDamagePct": -0.02
      },
      "noeuds": [
        {
          "id": "mage_des_marees_r1",
          "row": 1,
          "cost": 1,
          "kind": "passive",
          "kindFr": "passif",
          "powerId": null,
          "nom": "Âme des flots",
          "description": "Votre mana s’étoffe au rythme de la marée.",
          "effet": "Mana max +5",
          "prerequis": [],
          "modifiers": {
            "manaMax": 5
          },
          "effets": [
            "+5 Mana max"
          ],
          "appris": true,
          "source": "reel",
          "sourceAppris": "demo"
        },
        {
          "id": "mage_des_marees_r2",
          "row": 2,
          "cost": 1,
          "kind": "power",
          "kindFr": "pouvoir",
          "powerId": "chaine_eclairs",
          "nom": "Chaîne d’éclairs",
          "description": "Débloque le pouvoir Chaîne d’éclairs (emplacement 3).",
          "effet": "Débloque le pouvoir Chaîne d’éclairs (P3)",
          "prerequis": [
            "mage_des_marees_r1"
          ],
          "modifiers": {},
          "effets": [
            "Débloque le pouvoir Chaîne d’éclairs (emplacement 3)"
          ],
          "appris": false,
          "source": "reel",
          "sourceAppris": "demo"
        },
        {
          "id": "mage_des_marees_r3",
          "row": 3,
          "cost": 2,
          "kind": "passive",
          "kindFr": "passif",
          "powerId": null,
          "nom": "Marée bienfaisante",
          "description": "Vos soins de classe rendent davantage de points de vie.",
          "effet": "Soin des pouvoirs de soin +1 PV",
          "prerequis": [
            "mage_des_marees_r2"
          ],
          "modifiers": {
            "powerHealBonus": 1
          },
          "effets": [
            "+1 Soins des pouvoirs"
          ],
          "appris": false,
          "source": "reel",
          "sourceAppris": "demo"
        },
        {
          "id": "mage_des_marees_r4",
          "row": 4,
          "cost": 2,
          "kind": "power",
          "kindFr": "pouvoir",
          "powerId": "colonne_des_marees",
          "nom": "Colonne des marées",
          "description": "Débloque le pouvoir Colonne des marées (emplacement 4).",
          "effet": "Débloque le pouvoir Colonne des marées (P4)",
          "prerequis": [
            "mage_des_marees_r3"
          ],
          "modifiers": {},
          "effets": [
            "Débloque le pouvoir Colonne des marées (emplacement 4)"
          ],
          "appris": false,
          "source": "reel",
          "sourceAppris": "demo"
        },
        {
          "id": "mage_des_marees_r5",
          "row": 5,
          "cost": 2,
          "kind": "passive",
          "kindFr": "passif",
          "powerId": null,
          "nom": "Ressac",
          "description": "Vos sorts de marée frappent plus fort et reviennent plus vite.",
          "effet": "Dégâts des pouvoirs +5 % et recharge des pouvoirs −1 s",
          "prerequis": [
            "mage_des_marees_r4"
          ],
          "modifiers": {
            "powerDamagePct": 0.05,
            "powerCooldownReduction": 1
          },
          "effets": [
            "+0,05 Dégâts des pouvoirs",
            "−1 s Recharge des pouvoirs"
          ],
          "appris": false,
          "source": "reel",
          "sourceAppris": "demo"
        },
        {
          "id": "mage_des_marees_r6",
          "row": 6,
          "cost": 2,
          "kind": "passive",
          "kindFr": "passif",
          "powerId": null,
          "nom": "Voix de l’océan",
          "description": "L’océan répond à votre appel.",
          "effet": "Régénération de mana +0,5 /s et portée des pouvoirs +2 blocs",
          "prerequis": [
            "mage_des_marees_r5"
          ],
          "modifiers": {
            "manaRegen": 0.5,
            "powerRangeBonus": 2
          },
          "effets": [
            "+0,5 Régénération de mana",
            "+2 Portée des pouvoirs"
          ],
          "appris": false,
          "source": "reel",
          "sourceAppris": "demo"
        }
      ],
      "pouvoirs": [
        {
          "id": "vague_de_maree",
          "nom": "Vague de marée",
          "description": "Une vague d’écume turquoise renverse et ralentit les ennemis.",
          "slot": 0,
          "mana": 16,
          "rechargeSec": 8,
          "occupationTicks": 12,
          "primitive": "ECUME",
          "damage": 6,
          "heal": 0,
          "unlockNodeId": null,
          "source": "reel"
        },
        {
          "id": "source_de_lumiere",
          "nom": "Source de lumière",
          "description": "Une onde de lumière rend des points de vie et protège vos alliés.",
          "slot": 1,
          "mana": 20,
          "rechargeSec": 14,
          "occupationTicks": 12,
          "primitive": "BENEDICTION",
          "damage": 0,
          "heal": 4,
          "unlockNodeId": null,
          "source": "reel"
        },
        {
          "id": "chaine_eclairs",
          "nom": "Chaîne d’éclairs",
          "description": "Un éclair rebondit de cible en cible.",
          "slot": 2,
          "mana": 24,
          "rechargeSec": 18,
          "occupationTicks": 16,
          "primitive": "VOLEE",
          "damage": 6,
          "heal": 0,
          "unlockNodeId": "mage_des_marees_r2",
          "source": "reel"
        },
        {
          "id": "colonne_des_marees",
          "nom": "Colonne des marées",
          "description": "Une colonne d’eau ancienne noie et ralentit tout autour d’elle.",
          "slot": 3,
          "mana": 30,
          "rechargeSec": 24,
          "occupationTicks": 22,
          "primitive": "ZONE_AU_SOL",
          "damage": 3,
          "heal": 0,
          "unlockNodeId": "mage_des_marees_r4",
          "source": "reel"
        }
      ]
    },
    {
      "id": "rodeur_des_brumes",
      "nom": "Rôdeur des brumes",
      "role": "Combattant agile à distance",
      "description": "Silhouette insaisissable des brumes du port, il harcèle à l’arc et frappe par surprise avant de disparaître. Sa vitesse et sa mobilité compensent une résistance fragile.",
      "accent": "#C4D6CC",
      "icon": "classe_rodeur_des_brumes",
      "source": "reel",
      "baseModifiers": {
        "classSpeedPct": 0.05
      },
      "noeuds": [
        {
          "id": "rodeur_des_brumes_r1",
          "row": 1,
          "cost": 1,
          "kind": "passive",
          "kindFr": "passif",
          "powerId": null,
          "nom": "Pas léger",
          "description": "Vous filez plus vite entre les pilotis.",
          "effet": "Vitesse de déplacement +3 %",
          "prerequis": [],
          "modifiers": {
            "speedPct": 0.03
          },
          "effets": [
            "+0,03 Vitesse"
          ],
          "appris": true,
          "source": "reel",
          "sourceAppris": "demo"
        },
        {
          "id": "rodeur_des_brumes_r2",
          "row": 2,
          "cost": 1,
          "kind": "power",
          "kindFr": "pouvoir",
          "powerId": "piege_de_brume",
          "nom": "Piège de brume",
          "description": "Débloque le pouvoir Piège de brume (emplacement 3).",
          "effet": "Débloque le pouvoir Piège de brume (P3)",
          "prerequis": [
            "rodeur_des_brumes_r1"
          ],
          "modifiers": {},
          "effets": [
            "Débloque le pouvoir Piège de brume (emplacement 3)"
          ],
          "appris": false,
          "source": "reel",
          "sourceAppris": "demo"
        },
        {
          "id": "rodeur_des_brumes_r3",
          "row": 3,
          "cost": 2,
          "kind": "passive",
          "kindFr": "passif",
          "powerId": null,
          "nom": "Œil du faucon",
          "description": "Vos pouvoirs de traque frappent plus fort.",
          "effet": "Dégâts des pouvoirs +5 %",
          "prerequis": [
            "rodeur_des_brumes_r2"
          ],
          "modifiers": {
            "powerDamagePct": 0.05
          },
          "effets": [
            "+0,05 Dégâts des pouvoirs"
          ],
          "appris": false,
          "source": "reel",
          "sourceAppris": "demo"
        },
        {
          "id": "rodeur_des_brumes_r4",
          "row": 4,
          "cost": 2,
          "kind": "power",
          "kindFr": "pouvoir",
          "powerId": "pluie_de_fleches",
          "nom": "Pluie de flèches",
          "description": "Débloque le pouvoir Pluie de flèches (emplacement 4).",
          "effet": "Débloque le pouvoir Pluie de flèches (P4)",
          "prerequis": [
            "rodeur_des_brumes_r3"
          ],
          "modifiers": {},
          "effets": [
            "Débloque le pouvoir Pluie de flèches (emplacement 4)"
          ],
          "appris": false,
          "source": "reel",
          "sourceAppris": "demo"
        },
        {
          "id": "rodeur_des_brumes_r5",
          "row": 5,
          "cost": 2,
          "kind": "passive",
          "kindFr": "passif",
          "powerId": null,
          "nom": "Souffle court",
          "description": "Vous récupérez plus vite entre deux pouvoirs.",
          "effet": "Recharge des pouvoirs −1 s et régénération de mana +0,5 /s",
          "prerequis": [
            "rodeur_des_brumes_r4"
          ],
          "modifiers": {
            "powerCooldownReduction": 1,
            "manaRegen": 0.5
          },
          "effets": [
            "−1 s Recharge des pouvoirs",
            "+0,5 Régénération de mana"
          ],
          "appris": false,
          "source": "reel",
          "sourceAppris": "demo"
        },
        {
          "id": "rodeur_des_brumes_r6",
          "row": 6,
          "cost": 2,
          "kind": "passive",
          "kindFr": "passif",
          "powerId": null,
          "nom": "Fantôme du port",
          "description": "Vous disparaissez dans la brume entre deux traits.",
          "effet": "Recharge des pouvoirs −1 s et mana max +5",
          "prerequis": [
            "rodeur_des_brumes_r5"
          ],
          "modifiers": {
            "powerCooldownReduction": 1,
            "manaMax": 5
          },
          "effets": [
            "−1 s Recharge des pouvoirs",
            "+5 Mana max"
          ],
          "appris": false,
          "source": "reel",
          "sourceAppris": "demo"
        }
      ],
      "pouvoirs": [
        {
          "id": "trait_des_brumes",
          "nom": "Trait des brumes",
          "description": "Un trait de brume perce la cible à distance et la ralentit.",
          "slot": 0,
          "mana": 12,
          "rechargeSec": 6,
          "occupationTicks": 7,
          "primitive": "VOLEE",
          "damage": 7,
          "heal": 0,
          "unlockNodeId": null,
          "source": "reel"
        },
        {
          "id": "pas_de_brume",
          "nom": "Pas de brume",
          "description": "Un pas dans la brume vous porte plus loin et vous rend plus vif.",
          "slot": 1,
          "mana": 14,
          "rechargeSec": 12,
          "occupationTicks": 6,
          "primitive": "RUEE",
          "damage": 0,
          "heal": 0,
          "unlockNodeId": null,
          "source": "reel"
        },
        {
          "id": "piege_de_brume",
          "nom": "Piège de brume",
          "description": "Un piège de brume ralentit et blesse ceux qui s’y attardent.",
          "slot": 2,
          "mana": 22,
          "rechargeSec": 18,
          "occupationTicks": 10,
          "primitive": "ZONE_AU_SOL",
          "damage": 2,
          "heal": 0,
          "unlockNodeId": "rodeur_des_brumes_r2",
          "source": "reel"
        },
        {
          "id": "pluie_de_fleches",
          "nom": "Pluie de flèches",
          "description": "Trois volées de flèches s’abattent sur une zone désignée.",
          "slot": 3,
          "mana": 28,
          "rechargeSec": 22,
          "occupationTicks": 34,
          "primitive": "DEGATS_ZONE",
          "damage": 3.5,
          "heal": 0,
          "unlockNodeId": "rodeur_des_brumes_r4",
          "source": "reel"
        }
      ]
    }
  ],
  "coffres": [
    {
      "id": "ecume",
      "nom": "Coffre d’écume",
      "descKey": "tideworn.lootbox.chest.ecume.desc",
      "description": "Un coffre léger déposé par l’écume sur les marches du quai  : de quoi tenir une journée au port.",
      "rarete": "common",
      "prix": 10,
      "hue": "#5AD9D0",
      "lots": [
        {
          "id": "lampe_huile",
          "nom": "Lampe à huile",
          "labelKey": "tideworn.menu.shop.lampe_huile.label",
          "descriptionKey": "tideworn.menu.shop.lampe_huile.description",
          "description": "Une lanterne à huile pour éclairer les ruelles noyées.",
          "rarete": "common",
          "poids": 30,
          "quantite": 1,
          "itemVanilla": "minecraft:lantern"
        },
        {
          "id": "corde_chanvre",
          "nom": "Corde de chanvre",
          "labelKey": "tideworn.menu.shop.corde_chanvre.label",
          "descriptionKey": "tideworn.menu.shop.corde_chanvre.description",
          "description": "Une corde solide pour attacher ou remorquer ce que la mer rejette.",
          "rarete": "common",
          "poids": 25,
          "quantite": 1,
          "itemVanilla": "minecraft:lead"
        },
        {
          "id": "crochet_quai",
          "nom": "Crochet de quai",
          "labelKey": "tideworn.menu.shop.crochet_quai.label",
          "descriptionKey": "tideworn.menu.shop.crochet_quai.description",
          "description": "Un crochet de pêche pour ramener ce que cachent les eaux du port.",
          "rarete": "common",
          "poids": 20,
          "quantite": 1,
          "itemVanilla": "minecraft:tripwire_hook"
        },
        {
          "id": "pain",
          "nom": "Pain",
          "labelKey": "tideworn.lootbox.item.pain",
          "descriptionKey": "tideworn.lootbox.item.pain.description",
          "description": "Une miche encore tiède, à partager avant de reprendre la mer.",
          "rarete": "common",
          "poids": 15,
          "quantite": 2,
          "itemVanilla": "minecraft:bread"
        },
        {
          "id": "torche",
          "nom": "Torche",
          "labelKey": "tideworn.lootbox.item.torche",
          "descriptionKey": "tideworn.lootbox.item.torche.description",
          "description": "Une torche de chanvre goudronné qui brûle même sous la bruine.",
          "rarete": "common",
          "poids": 10,
          "quantite": 3,
          "itemVanilla": "minecraft:torch"
        }
      ],
      "totalPoids": 100,
      "source": "reel",
      "sourcePoids": "reel"
    },
    {
      "id": "quais",
      "nom": "Coffre des quais",
      "descKey": "tideworn.lootbox.chest.quais.desc",
      "description": "Un coffre de docker bardé de fer et de cordages, chargé du matériel des quais.",
      "rarete": "uncommon",
      "prix": 20,
      "hue": "#E8C15A",
      "lots": [
        {
          "id": "carte_tresor",
          "nom": "Carte au trésor",
          "labelKey": "tideworn.menu.shop.carte_tresor.label",
          "descriptionKey": "tideworn.menu.shop.carte_tresor.description",
          "description": "Une carte tachée d’embruns qui mène aux richesses englouties du quai.",
          "rarete": "rare",
          "poids": 12,
          "quantite": 1,
          "itemVanilla": "minecraft:map"
        },
        {
          "id": "lanterne",
          "nom": "Lanterne",
          "labelKey": "tideworn.lootbox.item.lanterne",
          "descriptionKey": "tideworn.lootbox.item.lanterne.description",
          "description": "Une lanterne de veilleur, protégée du vent et du sel.",
          "rarete": "uncommon",
          "poids": 28,
          "quantite": 1,
          "itemVanilla": "minecraft:soul_lantern"
        },
        {
          "id": "epee_fer",
          "nom": "Épée en fer",
          "labelKey": "tideworn.lootbox.item.epee_fer",
          "descriptionKey": "tideworn.lootbox.item.epee_fer.description",
          "description": "Une lame simple mais fiable, encore marquée par le sel des quais.",
          "rarete": "uncommon",
          "poids": 25,
          "quantite": 1,
          "itemVanilla": "minecraft:iron_sword"
        },
        {
          "id": "torche",
          "nom": "Torche",
          "labelKey": "tideworn.lootbox.item.torche",
          "descriptionKey": "tideworn.lootbox.item.torche.description",
          "description": "Une torche de chanvre goudronné qui brûle même sous la bruine.",
          "rarete": "common",
          "poids": 35,
          "quantite": 6,
          "itemVanilla": "minecraft:torch"
        }
      ],
      "totalPoids": 100,
      "source": "reel",
      "sourcePoids": "reel"
    },
    {
      "id": "abysses",
      "nom": "Coffre des abysses",
      "descKey": "tideworn.lootbox.chest.abysses.desc",
      "description": "Remonté des profondeurs, il luit d’une lueur violette et garde des trésors rares.",
      "rarete": "epic",
      "prix": 40,
      "hue": "#7BA7FF",
      "lots": [
        {
          "id": "caisse_engloutie",
          "nom": "Caisse engloutie",
          "labelKey": "tideworn.menu.crates.caisse_engloutie.label",
          "descriptionKey": "tideworn.menu.crates.caisse_engloutie.description",
          "description": "Une caisse remontée des profondeurs, lourde de trésors rares.",
          "rarete": "epic",
          "poids": 8,
          "quantite": 1,
          "itemVanilla": "minecraft:barrel"
        },
        {
          "id": "carte_marees",
          "nom": "Carte des marées",
          "labelKey": "tideworn.lootbox.item.carte_marees",
          "descriptionKey": "tideworn.lootbox.item.carte_marees.description",
          "description": "Une carte des courants et des bancs de sable, précieuse pour les pêcheurs nocturnes.",
          "rarete": "rare",
          "poids": 22,
          "quantite": 1,
          "itemVanilla": "minecraft:compass"
        },
        {
          "id": "wornium_bonus",
          "nom": "Wornium bonus",
          "labelKey": "tideworn.lootbox.item.wornium_bonus",
          "descriptionKey": "tideworn.lootbox.item.wornium_bonus.description",
          "description": "Un lot de Wornium remonté des profondeurs  : crédité aussitôt sur votre solde.",
          "rarete": "rare",
          "poids": 20,
          "quantite": 1,
          "worniumGain": 5
        },
        {
          "id": "epee_fer",
          "nom": "Épée en fer",
          "labelKey": "tideworn.lootbox.item.epee_fer",
          "descriptionKey": "tideworn.lootbox.item.epee_fer.description",
          "description": "Une lame simple mais fiable, encore marquée par le sel des quais.",
          "rarete": "uncommon",
          "poids": 25,
          "quantite": 1,
          "itemVanilla": "minecraft:iron_sword"
        },
        {
          "id": "lanterne",
          "nom": "Lanterne",
          "labelKey": "tideworn.lootbox.item.lanterne",
          "descriptionKey": "tideworn.lootbox.item.lanterne.description",
          "description": "Une lanterne de veilleur, protégée du vent et du sel.",
          "rarete": "uncommon",
          "poids": 25,
          "quantite": 1,
          "itemVanilla": "minecraft:soul_lantern"
        }
      ],
      "totalPoids": 100,
      "source": "reel",
      "sourcePoids": "reel"
    },
    {
      "id": "noire",
      "nom": "Coffre de la marée noire",
      "descKey": "tideworn.lootbox.chest.noire.desc",
      "description": "Le coffre légendaire du port englouti  : noir comme la marée, cerclé d’or et de légendes.",
      "rarete": "legendary",
      "prix": 60,
      "hue": "#FF7A90",
      "lots": [
        {
          "id": "epee_marees",
          "nom": "Épée des marées",
          "labelKey": "tideworn.lootbox.item.epee_marees",
          "descriptionKey": "tideworn.lootbox.item.epee_marees.description",
          "description": "Une lame forgée dans le cuivre des épaves ; elle chante quand la marée monte.",
          "rarete": "legendary",
          "poids": 10,
          "quantite": 1,
          "itemVanilla": "minecraft:diamond_sword"
        },
        {
          "id": "lanterne_phare",
          "nom": "Lanterne du phare",
          "labelKey": "tideworn.lootbox.item.lanterne_phare",
          "descriptionKey": "tideworn.lootbox.item.lanterne_phare.description",
          "description": "La lanterne du vieux phare, dont la flamme ne craint ni la brume ni les abysses.",
          "rarete": "legendary",
          "poids": 15,
          "quantite": 1,
          "itemVanilla": "minecraft:sea_lantern"
        },
        {
          "id": "carte_tresor",
          "nom": "Carte au trésor",
          "labelKey": "tideworn.menu.shop.carte_tresor.label",
          "descriptionKey": "tideworn.menu.shop.carte_tresor.description",
          "description": "Une carte tachée d’embruns qui mène aux richesses englouties du quai.",
          "rarete": "rare",
          "poids": 20,
          "quantite": 1,
          "itemVanilla": "minecraft:map"
        },
        {
          "id": "caisse_engloutie",
          "nom": "Caisse engloutie",
          "labelKey": "tideworn.menu.crates.caisse_engloutie.label",
          "descriptionKey": "tideworn.menu.crates.caisse_engloutie.description",
          "description": "Une caisse remontée des profondeurs, lourde de trésors rares.",
          "rarete": "epic",
          "poids": 30,
          "quantite": 1,
          "itemVanilla": "minecraft:barrel"
        },
        {
          "id": "wornium_bonus",
          "nom": "Wornium bonus",
          "labelKey": "tideworn.lootbox.item.wornium_bonus",
          "descriptionKey": "tideworn.lootbox.item.wornium_bonus.description",
          "description": "Un lot de Wornium remonté des profondeurs  : crédité aussitôt sur votre solde.",
          "rarete": "epic",
          "poids": 25,
          "quantite": 1,
          "worniumGain": 10
        }
      ],
      "totalPoids": 100,
      "source": "reel",
      "sourcePoids": "reel"
    }
  ],
  "i18n": {
    "tideworn.book.character.balance": "Solde",
    "tideworn.book.character.mana": "Mana",
    "tideworn.book.character.health": "Vie",
    "tideworn.book.character.level": "Niveau",
    "tideworn.book.character.name": "Nom",
    "tideworn.book.character.skill_points": "Points de compétence",
    "tideworn.book.character.to_skills": "Voir les compétences",
    "tideworn.book.character.xp": "Expérience",
    "tideworn.book.close": "Fermer",
    "tideworn.book.empty": "Aucune donnée à afficher",
    "tideworn.book.gear.bag": "Sac",
    "tideworn.book.gear.count": "%s objets",
    "tideworn.book.gear.empty": "Aucun équipement",
    "tideworn.book.gear.local_note": "Les objets affichés proviennent de votre inventaire",
    "tideworn.book.loading": "Chargement…",
    "tideworn.book.page": "Page %s / %s",
    "tideworn.book.page.next": "Page suivante",
    "tideworn.book.page.prev": "Page précédente",
    "tideworn.book.quests.count": "%s quêtes",
    "tideworn.book.quests.empty": "Aucune quête en cours",
    "tideworn.book.quests.journal": "Journal",
    "tideworn.book.quests.state.active": "En cours",
    "tideworn.book.quests.state.claimed": "Récompense récupérée",
    "tideworn.book.settings.open_options": "Ouvrir les options locales",
    "tideworn.book.settings.reset": "Réinitialiser les options",
    "tideworn.book.skills.pending": "Les compétences détaillées seront bientôt disponibles. Dépensez vos points dans le menu Compétences.",
    "tideworn.book.skills.points": "Points disponibles  : %s",
    "tideworn.book.tab.character": "Personnage",
    "tideworn.book.tab.gear": "Équipement",
    "tideworn.book.tab.map": "Carte et repères",
    "tideworn.book.tab.quests": "Quêtes",
    "tideworn.book.tab.skills": "Compétences",
    "tideworn.book.title": "Carnet de survie",
    "tideworn.book.unavailable": "Le Carnet n’est disponible que sur le serveur Tideworn",
    "tideworn.currency.coins": "pièces d’or",
    "tideworn.currency.crowns": "couronnes",
    "tideworn.currency.wornium": "Wornium",
    "tideworn.currency.wornium.label": "Wornium",
    "tideworn.currency.wornium.preview": "aperçu",
    "tideworn.error.conflict": "Conflit  : les données ont été modifiées entre-temps",
    "tideworn.error.details_missing": "Détail de l’erreur indisponible",
    "tideworn.error.dialog_unavailable": "Ce dialogue n’est pas disponible",
    "tideworn.error.forbidden": "Vous n’avez pas la permission requise",
    "tideworn.error.insufficient_funds": "Solde insuffisant.",
    "tideworn.error.insufficient_wornium": "Solde Wornium insuffisant.",
    "tideworn.error.internal": "Erreur interne du serveur",
    "tideworn.error.invalid": "Demande invalide",
    "tideworn.error.invalid_amount": "Quantité invalide.",
    "tideworn.error.network": "Connexion au serveur perdue",
    "tideworn.error.out_of_range": "Vous êtes trop loin pour effectuer cette action",
    "tideworn.error.rate_limited": "Trop de demandes  : patientez un instant",
    "tideworn.error.timeout": "Le serveur n’a pas répondu à temps",
    "tideworn.error.unauthorized": "Action non autorisée",
    "tideworn.error.unknown": "Une erreur est survenue (détail indisponible)",
    "tideworn.hud.balance": "Solde  : %s %s",
    "tideworn.hud.bar.mana": "Mana",
    "tideworn.hud.bar.health": "Vie",
    "tideworn.hud.bar.value": "%s / %s",
    "tideworn.hud.compass.cap": "Cap %s° · %s",
    "tideworn.hud.compass.day": "Jour %s",
    "tideworn.hud.compass.label": "Boussole",
    "tideworn.hud.hint.map": "Carte",
    "tideworn.hud.level": "Niveau %s",
    "tideworn.hud.minimap.label": "Mini-carte  : %s",
    "tideworn.hud.minimap.player": "Votre position",
    "tideworn.hud.minimap.quest": "Quête",
    "tideworn.hud.quest.bearing": "N %s°",
    "tideworn.hud.quest.completed": "Quête terminée",
    "tideworn.hud.quest.distance_km": "%s km",
    "tideworn.hud.quest.distance_m": "%s m",
    "tideworn.hud.quest.mob_label": "Cible",
    "tideworn.hud.quest.none": "Aucune quête suivie",
    "tideworn.hud.quest.progress": "%s / %s",
    "tideworn.hud.quest.target": "%s · %s · %s",
    "tideworn.hud.quest.title": "Quête en cours",
    "tideworn.hud.quest.tracked": "Suivie",
    "tideworn.hud.quest.zone_label": "Zone",
    "tideworn.hud.skill_points": "Points  : %s",
    "tideworn.hud.target.title": "Cible",
    "tideworn.hud.waiting": "En attente des données…",
    "tideworn.hud.weather.clear": "Dégagé",
    "tideworn.hud.weather.fog": "Brume",
    "tideworn.hud.xp": "Expérience",
    "tideworn.hud.xp.value": "%s / %s XP",
    "tideworn.loot.rarity.common": "Commun",
    "tideworn.loot.rarity.epic": "Épique",
    "tideworn.loot.rarity.legendary": "Légendaire",
    "tideworn.loot.rarity.rare": "Rare",
    "tideworn.loot.rarity.uncommon": "Peu commun",
    "tideworn.lootbox.card.desc": "Quatre coffres à ouvrir avec du Wornium  : contenu, chances et raretés.",
    "tideworn.lootbox.chance.value": "%s %",
    "tideworn.lootbox.chest.abysses.desc": "Remonté des profondeurs, il luit d’une lueur violette et garde des trésors rares.",
    "tideworn.lootbox.chest.abysses.name": "Coffre des abysses",
    "tideworn.lootbox.chest.ecume.desc": "Un coffre léger déposé par l’écume sur les marches du quai  : de quoi tenir une journée au port.",
    "tideworn.lootbox.chest.ecume.name": "Coffre d’écume",
    "tideworn.lootbox.chest.noire.desc": "Le coffre légendaire du port englouti  : noir comme la marée, cerclé d’or et de légendes.",
    "tideworn.lootbox.chest.noire.name": "Coffre de la marée noire",
    "tideworn.lootbox.chest.quais.desc": "Un coffre de docker bardé de fer et de cordages, chargé du matériel des quais.",
    "tideworn.lootbox.chest.quais.name": "Coffre des quais",
    "tideworn.lootbox.detail.title": "Contenu du coffre",
    "tideworn.lootbox.empty.text": "Aucune variante de coffre à butin n’est proposée pour le moment. Revenez au port un peu plus tard.",
    "tideworn.lootbox.empty.title": "Aucun coffre disponible",
    "tideworn.lootbox.error.hint": "Vérifiez la connexion au serveur puis réessayez.",
    "tideworn.lootbox.eyebrow": "Butin du port · E8",
    "tideworn.lootbox.footer.back": "retourne au menu",
    "tideworn.lootbox.footer.enter": "sélectionne",
    "tideworn.lootbox.footer.nav": "naviguent",
    "tideworn.lootbox.footer.note": "Prototype HTML · direction B «  port englouti  » · tirage simulé localement",
    "tideworn.lootbox.gain.wornium": "Bonus  : +%s Wornium",
    "tideworn.lootbox.insufficient": "Wornium insuffisant",
    "tideworn.lootbox.item.carte_marees": "Carte des marées",
    "tideworn.lootbox.item.carte_marees.description": "Une carte des courants et des bancs de sable, précieuse pour les pêcheurs nocturnes.",
    "tideworn.lootbox.item.epee_fer": "Épée en fer",
    "tideworn.lootbox.item.epee_fer.description": "Une lame simple mais fiable, encore marquée par le sel des quais.",
    "tideworn.lootbox.item.epee_marees": "Épée des marées",
    "tideworn.lootbox.item.epee_marees.description": "Une lame forgée dans le cuivre des épaves ; elle chante quand la marée monte.",
    "tideworn.lootbox.item.lanterne": "Lanterne",
    "tideworn.lootbox.item.lanterne.description": "Une lanterne de veilleur, protégée du vent et du sel.",
    "tideworn.lootbox.item.lanterne_phare": "Lanterne du phare",
    "tideworn.lootbox.item.lanterne_phare.description": "La lanterne du vieux phare, dont la flamme ne craint ni la brume ni les abysses.",
    "tideworn.lootbox.item.pain": "Pain",
    "tideworn.lootbox.item.pain.description": "Une miche encore tiède, à partager avant de reprendre la mer.",
    "tideworn.lootbox.item.torche": "Torche",
    "tideworn.lootbox.item.torche.description": "Une torche de chanvre goudronné qui brûle même sous la bruine.",
    "tideworn.lootbox.item.wornium_bonus": "Wornium bonus",
    "tideworn.lootbox.item.wornium_bonus.description": "Un lot de Wornium remonté des profondeurs  : crédité aussitôt sur votre solde.",
    "tideworn.lootbox.journal.count": "%s ouvertures",
    "tideworn.lootbox.journal.count.one": "%s ouverture",
    "tideworn.lootbox.journal.empty": "Aucune ouverture pour l’instant",
    "tideworn.lootbox.journal.empty.hint": "Ouvrez un coffre pour voir le butin s’inscrire ici.",
    "tideworn.lootbox.journal.from": "dans",
    "tideworn.lootbox.journal.order": "Ouverture n°",
    "tideworn.lootbox.journal.title": "Journal des ouvertures",
    "tideworn.lootbox.menu.desc": "Quatre coffres scellés à ouvrir avec du Wornium  : butin, chances et raretés.",
    "tideworn.lootbox.offline": "Hors-ligne",
    "tideworn.lootbox.open": "Ouvrir",
    "tideworn.lootbox.preview.currency": "aperçu — monnaie à créer",
    "tideworn.lootbox.qty.multi": "×%s",
    "tideworn.lootbox.reset": "Réinitialiser la démo",
    "tideworn.lootbox.reset.done": "Démo réinitialisée  : 48 Wornium et journal vidé.",
    "tideworn.lootbox.reset.hint": "Restaure 48 Wornium et vide le journal.",
    "tideworn.lootbox.reveal.eyebrow": "Coffre ouvert",
    "tideworn.lootbox.reveal.remaining": "Wornium restant  :",
    "tideworn.lootbox.reveal.title": "Butin obtenu",
    "tideworn.lootbox.roulette.rolling": "Ouverture du coffre…",
    "tideworn.lootbox.roulette.skip": "Passer",
    "tideworn.lootbox.roulette.sound": "Ticks sonores",
    "tideworn.lootbox.simulated_note": "Tirage réalisé par le serveur",
    "tideworn.lootbox.subtitle": "Quatre coffres scellés, du plus modeste au plus légendaire  : ouvrez-les avec du Wornium et découvrez leur butin.",
    "tideworn.lootbox.table.caption": "Contenu complet du coffre",
    "tideworn.lootbox.table.chance": "Chance",
    "tideworn.lootbox.table.effect": "Description",
    "tideworn.lootbox.table.item": "Objet",
    "tideworn.lootbox.table.rarity": "Rareté",
    "tideworn.lootbox.title": "Coffres à butin",
    "tideworn.lootbox.toast.opened": "%s ouvert  : %s (%s).",
    "tideworn.lootbox.unavailable": "Coffres indisponibles",
    "tideworn.lootbox.variants.hint": "Choisissez une variante pour afficher son contenu complet. Flèches pour parcourir, Entrée pour sélectionner.",
    "tideworn.lootbox.variants.title": "Variantes de coffres",
    "tideworn.menu.action.accept": "Accepter",
    "tideworn.menu.action.buy": "Acheter",
    "tideworn.menu.action.claim": "Récupérer",
    "tideworn.menu.action.roll": "Ouvrir la caisse",
    "tideworn.menu.action.select": "Sélectionner",
    "tideworn.menu.action.spend_point": "Dépenser",
    "tideworn.menu.badge.current": "Actif",
    "tideworn.menu.badge.default": "Offre spéciale",
    "tideworn.menu.badge.owned": "Possédé",
    "tideworn.menu.balance": "Solde  : %s %s",
    "tideworn.menu.close": "Fermer",
    "tideworn.menu.closed.hint": "Appuyez sur Échap ou cliquez pour rouvrir.",
    "tideworn.menu.closed.reopen": "Rouvrir le menu",
    "tideworn.menu.closed.title": "Menu fermé",
    "tideworn.menu.command.hint": "Commande  : %s",
    "tideworn.menu.crates.caisse_engloutie.description": "Une caisse remontée des profondeurs, lourde de trésors rares.",
    "tideworn.menu.crates.caisse_engloutie.label": "Caisse engloutie",
    "tideworn.menu.crates.caisse_maree_basse.description": "Une caisse de butin ramassée à pied sec quand la mer se retire.",
    "tideworn.menu.crates.caisse_maree_basse.label": "Caisse de marée basse",
    "tideworn.menu.empty": "Aucune entrée disponible",
    "tideworn.menu.free": "Gratuit",
    "tideworn.menu.loading": "Chargement du menu…",
    "tideworn.menu.portals.count": "7 portails",
    "tideworn.menu.price": "%s %s",
    "tideworn.menu.quantity": "Quantité",
    "tideworn.menu.quantity.max": "Maximum  : %s",
    "tideworn.menu.quantity.min": "Minimum  : %s",
    "tideworn.menu.quantity.value": "%s",
    "tideworn.menu.ranks.ecuyer_des_dunes.description": "Un rang respecté des gardes-côtes, pour ceux qui tiennent bon face à la marée.",
    "tideworn.menu.ranks.ecuyer_des_dunes.label": "Écuyer des dunes",
    "tideworn.menu.ranks.maitre_des_quais.description": "L’autorité suprême du port, réservée aux vétérans qui ont dompté la mer.",
    "tideworn.menu.ranks.maitre_des_quais.label": "Maître des quais",
    "tideworn.menu.ranks.matelot_du_quai.description": "Le premier grade des quais, la reconnaissance des dockers pour vos premiers services.",
    "tideworn.menu.ranks.matelot_du_quai.label": "Matelot du quai",
    "tideworn.menu.result.confirm": "Confirmer l’achat",
    "tideworn.menu.result.ok": "Action effectuée",
    "tideworn.menu.shop.aiguille_du_val.description": "Une aiguille de colporteur pour coudre vivres et bourses en chemin.",
    "tideworn.menu.shop.aiguille_du_val.label": "Aiguille du Val",
    "tideworn.menu.shop.bouclier_renforce.description": "Un bouclier renforcé de fer du Seuil, pour tenir quand la lame plie.",
    "tideworn.menu.shop.bouclier_renforce.label": "Bouclier renforcé",
    "tideworn.menu.shop.bougie_des_brisants.description": "De petites bougies de suif pour les nuits sans fanal.",
    "tideworn.menu.shop.bougie_des_brisants.label": "Bougie des Brisants",
    "tideworn.menu.shop.carte_des_chemins.description": "Une carte froissée des chemins du Val-Aubier, annotée par le colporteur.",
    "tideworn.menu.shop.carte_des_chemins.label": "Carte des chemins",
    "tideworn.menu.shop.carte_tresor.description": "Une carte tachée d’embruns qui mène aux richesses englouties du quai.",
    "tideworn.menu.shop.carte_tresor.label": "Carte au trésor",
    "tideworn.menu.shop.charbon_de_forge.description": "Du charbon des Bois Profonds qui chauffe la forge mieux que le bois des collines.",
    "tideworn.menu.shop.charbon_de_forge.label": "Charbon de forge",
    "tideworn.menu.shop.chope_de_cidre.description": "Une chope de cidre d’Aubier pour étancher la route.",
    "tideworn.menu.shop.chope_de_cidre.label": "Chope de cidre",
    "tideworn.menu.shop.corde_chanvre.description": "Une corde solide pour attacher ou remorquer ce que la mer rejette.",
    "tideworn.menu.shop.corde_chanvre.label": "Corde de chanvre",
    "tideworn.menu.shop.corde_de_colporteur.description": "Une corde de colporteur pour sangler la mule et les ballots.",
    "tideworn.menu.shop.corde_de_colporteur.label": "Corde de colporteur",
    "tideworn.menu.shop.crochet_quai.description": "Un crochet de pêche pour ramener ce que cachent les eaux du port.",
    "tideworn.menu.shop.crochet_quai.label": "Crochet de quai",
    "tideworn.menu.shop.fer_du_seuil.description": "Deux lingots de fer du Seuil, prêts à prendre une nouvelle trempe.",
    "tideworn.menu.shop.fer_du_seuil.label": "Fer du Seuil",
    "tideworn.menu.shop.galette_du_vent.description": "Quatre galettes fraîches des Quatre-Vents, à tremper dans la soupe.",
    "tideworn.menu.shop.galette_du_vent.label": "Galette des Vents",
    "tideworn.menu.shop.huile_de_fanal.description": "Un peu d’huile pour que la lanterne du Fanal ne manque jamais.",
    "tideworn.menu.shop.huile_de_fanal.label": "Huile de fanal",
    "tideworn.menu.shop.lame_du_seuil.description": "Une lame forgée au Seuil, qui tient quand le fer ordinaire plie.",
    "tideworn.menu.shop.lame_du_seuil.label": "Lame du Seuil",
    "tideworn.menu.shop.lampe_huile.description": "Une lanterne à huile pour éclairer les ruelles noyées.",
    "tideworn.menu.shop.lampe_huile.label": "Lampe à huile",
    "tideworn.menu.shop.lanterne_de_brisants.description": "Une lanterne des Brisants pour tenir jusqu’au prochain feu.",
    "tideworn.menu.shop.lanterne_de_brisants.label": "Lanterne des Brisants",
    "tideworn.menu.shop.miche_de_pain.description": "Deux miches de pain d’hier, encore bonnes à tremper.",
    "tideworn.menu.shop.miche_de_pain.label": "Miche de pain",
    "tideworn.menu.shop.poisson_sale.description": "Deux poissons salés par les pêcheurs du Hameau des Brisants.",
    "tideworn.menu.shop.poisson_sale.label": "Poisson salé",
    "tideworn.menu.shop.sel_des_mares.description": "Du sel des mares, troqué par le colporteur sur les chemins du Val.",
    "tideworn.menu.shop.sel_des_mares.label": "Sel des mares",
    "tideworn.menu.shop.soupe_du_soir.description": "La soupe chaude des Quatre-Vents, servie même la nuit.",
    "tideworn.menu.shop.soupe_du_soir.label": "Soupe du soir",
    "tideworn.menu.skills.manier_hache.description": "Améliore l’efficacité de vos coups de hache au combat.",
    "tideworn.menu.skills.manier_hache.label": "Manier la hache",
    "tideworn.menu.skills.oeil_du_quai.description": "Aiguise votre regard sur les quais  : repère les prises et les ombres qui bougent.",
    "tideworn.menu.skills.oeil_du_quai.label": "Œil du quai",
    "tideworn.menu.skills.pied_marin.description": "Affermit votre pas sur les pontons glissants et les rochers mouillés.",
    "tideworn.menu.skills.pied_marin.label": "Pied marin",
    "tideworn.menu.skills.robustesse.description": "Endurcit votre corps pour encaisser davantage de dégâts.",
    "tideworn.menu.skills.robustesse.label": "Robustesse",
    "tideworn.menu.skills.souffle_des_flots.description": "Renforce votre endurance pour tenir plus longtemps dans l’effort.",
    "tideworn.menu.skills.souffle_des_flots.label": "Souffle des flots",
    "tideworn.menu.title": "Menu",
    "tideworn.menu.title.auberge_des_quatre_vents": "Auberge des Quatre-Vents",
    "tideworn.menu.title.colportage_du_val": "Colportage du Val",
    "tideworn.menu.title.crates": "Caisses",
    "tideworn.menu.title.forge_du_seuil": "Forge du Seuil",
    "tideworn.menu.title.quests": "Quêtes",
    "tideworn.menu.title.ranks": "Grades",
    "tideworn.menu.title.sel_des_brisants": "Sel des Brisants",
    "tideworn.menu.title.shop": "Boutique",
    "tideworn.menu.title.skills": "Compétences",
    "tideworn.menu.unavailable": "Indisponible",
    "tideworn.merchant.anselme_le_sale": "Anselme le Salé",
    "tideworn.merchant.caisse_du_quai": "Caisse du quai",
    "tideworn.merchant.colomban": "Colomban",
    "tideworn.merchant.donneur_de_quetes": "Donneur de quêtes",
    "tideworn.merchant.eudes_de_la_coudraie": "Eudes de la Coudraie",
    "tideworn.merchant.gervaise_accueillante": "Gervaise l’Accueillante",
    "tideworn.merchant.godefrin_le_borgne": "Godefrin le Borgne",
    "tideworn.merchant.greffier_des_grades": "Greffier des grades",
    "tideworn.merchant.marchand_du_quai": "Marchand du quai",
    "tideworn.merchant.pons_le_colporteur": "Pons le Colporteur",
    "tideworn.merchant.table_des_savoirs": "Table des savoirs",
    "tideworn.merchant.tableau_des_quetes": "Tableau des quêtes",
    "tideworn.merchant.tiburce_ferrand": "Tiburce Ferrand",
    "tideworn.quest.la_brume_des_quais.description": "La brume monte sur les quais déserts et les rodeurs s’y multiplient ; chassez-en quatre avant qu’elle ne se referme sur le port.",
    "tideworn.quest.la_brume_des_quais.title": "La brume des quais",
    "tideworn.quest.la_cloche_engloutie.clue": "Le son d’une cloche résonne parfois sous la rade quand la brume se lève.",
    "tideworn.quest.la_cloche_engloutie.description": "Au fond de la rade repose une cloche que les marées n’ont jamais rendue ; restez sur la rade le temps de la remonter.",
    "tideworn.quest.la_cloche_engloutie.title": "La cloche engloutie",
    "tideworn.quest.la_commande_du_greffier.description": "Le greffier du vieux port attend trois crabes des abysses ; livrez-les pour honorer le contrat.",
    "tideworn.quest.la_commande_du_greffier.title": "La commande du greffier",
    "tideworn.quest.la_dime_des_chaumes.description": "Les Chaumes du Val-Aubier attendent leur dîme ; restez sur le val trente-cinq secondes pour la lever.",
    "tideworn.quest.la_dime_des_chaumes.title": "La dîme des Chaumes",
    "tideworn.quest.la_lanterne_perdue.description": "Le veilleur a égaré sa lanterne dans le phare ; restez dans ses murs le temps de la retrouver avant la nuit.",
    "tideworn.quest.la_lanterne_perdue.title": "La lanterne perdue",
    "tideworn.quest.la_veille_faiblit.description": "La Veille de la côte des Brisants s’éteint lentement ; tenez votre poste sur la côte pendant trente secondes pour la ranimer.",
    "tideworn.quest.la_veille_faiblit.title": "La Veille faiblit",
    "tideworn.quest.le_chant_des_abysses.description": "Une litanie monte du marché inondé à chaque marée ; demeurez dans les abysses quarante secondes pour en percer le refrain.",
    "tideworn.quest.le_chant_des_abysses.title": "Le chant des abysses",
    "tideworn.quest.le_corail_veilleur.description": "Un golem de corail monte la garde dans la nef de la cathédrale engloutie ; abattez-le pour ouvrir la voie.",
    "tideworn.quest.le_corail_veilleur.title": "Le corail veilleur",
    "tideworn.quest.le_fanal_de_brisants.description": "Les méduses des brumes viennent s’échouer autour du Fanal des Brisants ; abattez-en quatre pour protéger le hameau.",
    "tideworn.quest.le_fanal_de_brisants.title": "Le Fanal des Brisants",
    "tideworn.quest.le_gardien_du_phare.description": "Le phare abandonné abrite une colonie de méduses des brumes ; dissipez-en six pour rendre la côte aux vivants.",
    "tideworn.quest.le_gardien_du_phare.title": "Le gardien du phare",
    "tideworn.quest.le_golem_des_ruines.description": "Un golem de corail veille sur la colline en ruines ; abattez-le pour dégager le chemin des épaves.",
    "tideworn.quest.le_golem_des_ruines.title": "Le golem des ruines",
    "tideworn.quest.le_guet_des_quais.description": "Les quais ne dorment jamais : tenez votre poste au cœur du quartier pendant trente secondes pour rassurer les pêcheurs.",
    "tideworn.quest.le_guet_des_quais.title": "Le guet des quais",
    "tideworn.quest.le_murmure_des_abysses.clue": "Les pêcheurs parlent d’une voix qui monte des quais brumeux à marée basse.",
    "tideworn.quest.le_murmure_des_abysses.description": "Une voix monte des profondeurs du marché inondé ; éliminez les noyés des quais qui en gardent l’entrée.",
    "tideworn.quest.le_murmure_des_abysses.title": "Le murmure des abysses",
    "tideworn.quest.le_sel_des_mares.description": "Les mares salées attirent les rodeurs des quais ; abattez-en deux pour sécuriser les abords de la ville inondée.",
    "tideworn.quest.le_sel_des_mares.title": "Le sel des mares",
    "tideworn.quest.le_silence_des_epaves.description": "Les coques brisées du cimetière marin gardent leurs secrets ; restez parmi les épaves quarante-cinq secondes pour les entendre.",
    "tideworn.quest.le_silence_des_epaves.title": "Le silence des épaves",
    "tideworn.quest.le_trone_noye.description": "Au fond du vieux port, le Roi noyé tient sa cour d’écume ; descendez l’affronter et brisez son trône.",
    "tideworn.quest.le_trone_noye.title": "Le trône noyé",
    "tideworn.quest.les_brumes_du_cimetiere.description": "Les méduses des brumes nichent entre les mâts brisés ; dispersez-en six avant que le brouillard ne se referme.",
    "tideworn.quest.les_brumes_du_cimetiere.title": "Les brumes du cimetière",
    "tideworn.quest.les_filets_du_quai.description": "Les filets du quai sont déchirés par la houle et les crabiers des abysses ; éliminez-en cinq avant la prochaine marée.",
    "tideworn.quest.les_filets_du_quai.title": "Les filets du quai",
    "tideworn.quest.les_ombres_noiees.description": "Les noyés des quais rôdent entre les étals engloutis ; abattez-en cinq pour rendre le marché aux vivants.",
    "tideworn.quest.les_ombres_noiees.title": "Les ombres noyées",
    "tideworn.quest.les_racines_du_silence.description": "Les racines des Bois Profonds se referment sur les sentiers ; demeurez dans les bois trente secondes pour apprendre où elles se taisent.",
    "tideworn.quest.les_racines_du_silence.title": "Les racines du silence",
    "tideworn.quest.secret.clue": "Une rumeur circule sur le port  : explorez les quais brumeux pour révéler cette quête.",
    "tideworn.quest.secret.clue.title": "Indice",
    "tideworn.quest.secret.hint": "Quête secrète — indice à découvrir",
    "tideworn.quest.secret.progress": " ? / ?",
    "tideworn.quest.secret.revealed": "Quête secrète révélée",
    "tideworn.quest.secret.unknown": "?? ?",
    "tideworn.quest.state.active": "En cours",
    "tideworn.quest.state.completed": "Terminée",
    "tideworn.quest.state.new": "À accepter",
    "tideworn.quest.track.not_found": "Quête introuvable",
    "tideworn.quest.track.ok": "Quête suivie",
    "tideworn.quest.track.unauthorized": "Action non autorisée",
    "tideworn.quest.type.event": "Événement",
    "tideworn.quest.type.main": "Principale",
    "tideworn.quest.type.secret": "Secrète",
    "tideworn.quest.type.side": "Secondaire",
    "tideworn.state.connecting": "Connexion au serveur Tideworn…",
    "tideworn.state.loading": "Chargement…",
    "tideworn.state.no_data": "Aucune donnée",
    "tideworn.state.ready": "Prêt",
    "tideworn.state.refreshing": "Actualisation…",
    "tideworn.state.saving": "Enregistrement…",
    "tideworn.state.waiting": "En attente…",
    "tideworn.classe.arcaniste.description": "Érudit des runes et des étoiles noyées, il canalise l’énergie du port englouti en traits et explosions arcaniques. Puissant à distance, il reste vulnérable au corps à corps.",
    "tideworn.classe.arcaniste.nom": "Arcaniste",
    "tideworn.classe.arcaniste.role": "Lanceur de sorts à distance",
    "tideworn.classe.aucune.nom": "Aucune classe",
    "tideworn.classe.aucune.role": "Choisissez une classe pour débloquer pouvoirs et talents.",
    "tideworn.classe.changer": "Changer de classe",
    "tideworn.classe.changer.titre": "Changer de classe",
    "tideworn.classe.choisir": "Choisir cette classe",
    "tideworn.classe.choisir.titre": "Choisir une classe",
    "tideworn.classe.confirm.annuler": "Annuler",
    "tideworn.classe.confirm.changer": "Passer de %s à %s ?",
    "tideworn.classe.confirm.choisir": "Choisir %s ?",
    "tideworn.classe.confirm.choisir_oui": "Choisir cette classe",
    "tideworn.classe.confirm.conservation": "Chaque classe conserve son niveau, son expérience et ses talents  : aucune progression n’est perdue.",
    "tideworn.classe.confirm.cout": "Coût  : %s pièces d’or.",
    "tideworn.classe.confirm.gratuit": "Ce changement est gratuit.",
    "tideworn.classe.confirm.oui": "Changer de classe",
    "tideworn.classe.erreur.deja_active": "Cette classe est déjà active.",
    "tideworn.classe.erreur.delai": "Patientez avant de changer de classe.",
    "tideworn.classe.erreur.echec": "Changement de classe impossible.",
    "tideworn.classe.erreur.inconnue": "Classe inconnue.",
    "tideworn.classe.erreur.occupe": "Action en cours  : réessayez dans un instant.",
    "tideworn.classe.erreur.pieces": "Pièces insuffisantes  : %s requises.",
    "tideworn.classe.guerrier_des_quais.description": "Gardien des pontons, rompu aux rixes de taverne et aux coups de hache. Il encaisse les assauts, repousse les créatures de la rade et brise les lignes ennemies au contact.",
    "tideworn.classe.guerrier_des_quais.nom": "Guerrier des quais",
    "tideworn.classe.guerrier_des_quais.role": "Combattant de mêlée robuste",
    "tideworn.classe.identite": "Classe active",
    "tideworn.classe.inactive": "Classe inactive  : choisissez cette classe pour dépenser vos points de talent.",
    "tideworn.classe.mage_des_marees.description": "Prêtre des flots et des orages, il invoque vagues, embruns et éclairs pour contenir les créatures et panser les blessures de ses alliés. Ses sorts de zone excellent à tenir un passage.",
    "tideworn.classe.mage_des_marees.nom": "Mage des marées",
    "tideworn.classe.mage_des_marees.role": "Contrôle et soutien des flots",
    "tideworn.classe.message.level_up": "Niveau de classe %s atteint (%s)  : 1 point de talent gagné.",
    "tideworn.classe.niveau": "Niveau de classe %s",
    "tideworn.classe.points_competence": "Points de compétence  : %s",
    "tideworn.classe.points_talent": "Points de talent  : %s",
    "tideworn.classe.rodeur_des_brumes.description": "Silhouette insaisissable des brumes du port, il harcèle à l’arc et frappe par surprise avant de disparaître. Sa vitesse et sa mobilité compensent une résistance fragile.",
    "tideworn.classe.rodeur_des_brumes.nom": "Rôdeur des brumes",
    "tideworn.classe.rodeur_des_brumes.role": "Combattant agile à distance",
    "tideworn.classe.succes.changee": "Classe active  : %s.",
    "tideworn.classe.succes.choisie": "Classe choisie  : %s.",
    "tideworn.classe.titre": "Classe",
    "tideworn.classe.xp": "%s / %s XP de classe",
    "tideworn.classes.arcaniste.description": "Érudit des runes et des étoiles noyées, il canalise l’énergie du port englouti en traits et explosions arcaniques. Puissant à distance, il reste vulnérable au corps à corps.",
    "tideworn.classes.arcaniste.label": "Arcaniste",
    "tideworn.classes.arcaniste.role": "Lanceur de sorts à distance",
    "tideworn.classes.change.confirm": "Passer de %s à %s ?",
    "tideworn.classes.change.cost": "Coût  : %s pièces d’or.",
    "tideworn.classes.change.free": "Ce changement est gratuit.",
    "tideworn.classes.change.ok": "Classe active  : %s.",
    "tideworn.classes.change.same": "Cette classe est déjà active.",
    "tideworn.classes.choose.hint": "Choisissez la classe qui guidera votre style de combat.",
    "tideworn.classes.choose.title": "Choisir une classe",
    "tideworn.classes.error.already_unlocked": "Talent déjà débloqué.",
    "tideworn.classes.error.insufficient_funds": "Pièces insuffisantes : %s requises.",
    "tideworn.classes.error.level_too_low": "Niveau de classe trop bas.",
    "tideworn.classes.error.no_points": "Points de talent insuffisants.",
    "tideworn.classes.error.prerequisites": "Prérequis manquants.",
    "tideworn.classes.error.rate_limited": "Patientez avant de changer de classe.",
    "tideworn.classes.error.same_class": "Cette classe est déjà active.",
    "tideworn.classes.error.unknown": "Classe inconnue.",
    "tideworn.classes.error.wrong_class": "Ce talent appartient à une autre classe.",
    "tideworn.classes.free": "Gratuit",
    "tideworn.classes.guerrier_des_quais.description": "Gardien des pontons, rompu aux rixes de taverne et aux coups de hache. Il encaisse les assauts, repousse les créatures de la rade et brise les lignes ennemies au contact.",
    "tideworn.classes.guerrier_des_quais.label": "Guerrier des quais",
    "tideworn.classes.guerrier_des_quais.role": "Combattant de mêlée robuste",
    "tideworn.classes.label": "Classe",
    "tideworn.classes.level_up": "Niveau de classe %s atteint (%s)  : 1 point de talent gagné.",
    "tideworn.classes.level_up.toast": "Niveau %s atteint : %s",
    "tideworn.classes.mage_des_marees.description": "Prêtre des flots et des orages, il invoque vagues, embruns et éclairs pour contenir les créatures et panser les blessures de ses alliés. Ses sorts de zone excellent à tenir un passage.",
    "tideworn.classes.mage_des_marees.label": "Mage des marées",
    "tideworn.classes.mage_des_marees.role": "Contrôle et soutien des flots",
    "tideworn.classes.none": "Aucune classe",
    "tideworn.classes.rodeur_des_brumes.description": "Silhouette insaisissable des brumes du port, il harcèle à l’arc et frappe par surprise avant de disparaître. Sa vitesse et sa mobilité compensent une résistance fragile.",
    "tideworn.classes.rodeur_des_brumes.label": "Rôdeur des brumes",
    "tideworn.classes.rodeur_des_brumes.role": "Combattant agile à distance",
    "tideworn.classes.state.active": "Active",
    "tideworn.classes.state.kept": "Conservée",
    "tideworn.classes.state.unstarted": "Non commencée",
    "tideworn.classes.title": "Classes",
    "tideworn.classes.tree.arcaniste.arcaniste_r1.description": "Votre esprit embrasse plus de mana.",
    "tideworn.classes.tree.arcaniste.arcaniste_r1.effect": "Mana max +5",
    "tideworn.classes.tree.arcaniste.arcaniste_r1.label": "Esprit affûté",
    "tideworn.classes.tree.arcaniste.arcaniste_r2.description": "Débloque le pouvoir Bouclier arcanique (emplacement 3).",
    "tideworn.classes.tree.arcaniste.arcaniste_r2.effect": "Débloque le pouvoir Bouclier arcanique (P3)",
    "tideworn.classes.tree.arcaniste.arcaniste_r2.label": "Bouclier arcanique",
    "tideworn.classes.tree.arcaniste.arcaniste_r3.description": "Votre mana se régénère plus vite.",
    "tideworn.classes.tree.arcaniste.arcaniste_r3.effect": "Régénération de mana +0,5 /s",
    "tideworn.classes.tree.arcaniste.arcaniste_r3.label": "Concentration",
    "tideworn.classes.tree.arcaniste.arcaniste_r4.description": "Débloque le pouvoir Météore arcanique (emplacement 4).",
    "tideworn.classes.tree.arcaniste.arcaniste_r4.effect": "Débloque le pouvoir Météore arcanique (P4)",
    "tideworn.classes.tree.arcaniste.arcaniste_r4.label": "Météore arcanique",
    "tideworn.classes.tree.arcaniste.arcaniste_r5.description": "Vos sorts arcaniques frappent plus fort.",
    "tideworn.classes.tree.arcaniste.arcaniste_r5.effect": "Dégâts des pouvoirs +8 %",
    "tideworn.classes.tree.arcaniste.arcaniste_r5.label": "Puissance des runes",
    "tideworn.classes.tree.arcaniste.arcaniste_r6.description": "Vous maîtrisez les arcanes du port englouti.",
    "tideworn.classes.tree.arcaniste.arcaniste_r6.effect": "Dégâts des pouvoirs +7 % et recharge des pouvoirs −1 s",
    "tideworn.classes.tree.arcaniste.arcaniste_r6.label": "Archimage du port",
    "tideworn.classes.tree.guerrier_des_quais.guerrier_r1.description": "Votre carrure encaisse les premiers assauts.",
    "tideworn.classes.tree.guerrier_des_quais.guerrier_r1.effect": "PV max +2",
    "tideworn.classes.tree.guerrier_des_quais.guerrier_r1.label": "Cœur de docker",
    "tideworn.classes.tree.guerrier_des_quais.guerrier_r2.description": "Débloque le pouvoir Mur de boucliers (emplacement 3).",
    "tideworn.classes.tree.guerrier_des_quais.guerrier_r2.effect": "Débloque le pouvoir Mur de boucliers (P3)",
    "tideworn.classes.tree.guerrier_des_quais.guerrier_r2.label": "Mur de boucliers",
    "tideworn.classes.tree.guerrier_des_quais.guerrier_r3.description": "Vos coups de mêlée et vos attaques spéciales frappent plus fort.",
    "tideworn.classes.tree.guerrier_des_quais.guerrier_r3.effect": "Dégâts des armes de mêlée et des attaques spéciales d’armes +5 %",
    "tideworn.classes.tree.guerrier_des_quais.guerrier_r3.label": "Bras noueux",
    "tideworn.classes.tree.guerrier_des_quais.guerrier_r4.description": "Débloque le pouvoir Charge du bélier (emplacement 4).",
    "tideworn.classes.tree.guerrier_des_quais.guerrier_r4.effect": "Débloque le pouvoir Charge du bélier (P4)",
    "tideworn.classes.tree.guerrier_des_quais.guerrier_r4.label": "Charge du bélier",
    "tideworn.classes.tree.guerrier_des_quais.guerrier_r5.description": "Votre peau se durcit et votre mana s’étoffe.",
    "tideworn.classes.tree.guerrier_des_quais.guerrier_r5.effect": "Armure +1 et mana max +5",
    "tideworn.classes.tree.guerrier_des_quais.guerrier_r5.label": "Peau de cuivre",
    "tideworn.classes.tree.guerrier_des_quais.guerrier_r6.description": "Vous êtes une légende des pontons.",
    "tideworn.classes.tree.guerrier_des_quais.guerrier_r6.effect": "PV max +2 et recharge des pouvoirs −1 s",
    "tideworn.classes.tree.guerrier_des_quais.guerrier_r6.label": "Maître des quais",
    "tideworn.classes.tree.mage_des_marees.mage_des_marees_r1.description": "Votre mana s’étoffe au rythme de la marée.",
    "tideworn.classes.tree.mage_des_marees.mage_des_marees_r1.effect": "Mana max +5",
    "tideworn.classes.tree.mage_des_marees.mage_des_marees_r1.label": "Âme des flots",
    "tideworn.classes.tree.mage_des_marees.mage_des_marees_r2.description": "Débloque le pouvoir Chaîne d’éclairs (emplacement 3).",
    "tideworn.classes.tree.mage_des_marees.mage_des_marees_r2.effect": "Débloque le pouvoir Chaîne d’éclairs (P3)",
    "tideworn.classes.tree.mage_des_marees.mage_des_marees_r2.label": "Chaîne d’éclairs",
    "tideworn.classes.tree.mage_des_marees.mage_des_marees_r3.description": "Vos soins de classe rendent davantage de points de vie.",
    "tideworn.classes.tree.mage_des_marees.mage_des_marees_r3.effect": "Soin des pouvoirs de soin +1 PV",
    "tideworn.classes.tree.mage_des_marees.mage_des_marees_r3.label": "Marée bienfaisante",
    "tideworn.classes.tree.mage_des_marees.mage_des_marees_r4.description": "Débloque le pouvoir Colonne des marées (emplacement 4).",
    "tideworn.classes.tree.mage_des_marees.mage_des_marees_r4.effect": "Débloque le pouvoir Colonne des marées (P4)",
    "tideworn.classes.tree.mage_des_marees.mage_des_marees_r4.label": "Colonne des marées",
    "tideworn.classes.tree.mage_des_marees.mage_des_marees_r5.description": "Vos sorts de marée frappent plus fort et reviennent plus vite.",
    "tideworn.classes.tree.mage_des_marees.mage_des_marees_r5.effect": "Dégâts des pouvoirs +5 % et recharge des pouvoirs −1 s",
    "tideworn.classes.tree.mage_des_marees.mage_des_marees_r5.label": "Ressac",
    "tideworn.classes.tree.mage_des_marees.mage_des_marees_r6.description": "L’océan répond à votre appel.",
    "tideworn.classes.tree.mage_des_marees.mage_des_marees_r6.effect": "Régénération de mana +0,5 /s et portée des pouvoirs +2 blocs",
    "tideworn.classes.tree.mage_des_marees.mage_des_marees_r6.label": "Voix de l’océan",
    "tideworn.classes.tree.points": "Points de talent  : %s",
    "tideworn.classes.tree.power_node": "Pouvoir",
    "tideworn.classes.tree.rodeur_des_brumes.rodeur_des_brumes_r1.description": "Vous filez plus vite entre les pilotis.",
    "tideworn.classes.tree.rodeur_des_brumes.rodeur_des_brumes_r1.effect": "Vitesse de déplacement +3 %",
    "tideworn.classes.tree.rodeur_des_brumes.rodeur_des_brumes_r1.label": "Pas léger",
    "tideworn.classes.tree.rodeur_des_brumes.rodeur_des_brumes_r2.description": "Débloque le pouvoir Piège de brume (emplacement 3).",
    "tideworn.classes.tree.rodeur_des_brumes.rodeur_des_brumes_r2.effect": "Débloque le pouvoir Piège de brume (P3)",
    "tideworn.classes.tree.rodeur_des_brumes.rodeur_des_brumes_r2.label": "Piège de brume",
    "tideworn.classes.tree.rodeur_des_brumes.rodeur_des_brumes_r3.description": "Vos pouvoirs de traque frappent plus fort.",
    "tideworn.classes.tree.rodeur_des_brumes.rodeur_des_brumes_r3.effect": "Dégâts des pouvoirs +5 %",
    "tideworn.classes.tree.rodeur_des_brumes.rodeur_des_brumes_r3.label": "Œil du faucon",
    "tideworn.classes.tree.rodeur_des_brumes.rodeur_des_brumes_r4.description": "Débloque le pouvoir Pluie de flèches (emplacement 4).",
    "tideworn.classes.tree.rodeur_des_brumes.rodeur_des_brumes_r4.effect": "Débloque le pouvoir Pluie de flèches (P4)",
    "tideworn.classes.tree.rodeur_des_brumes.rodeur_des_brumes_r4.label": "Pluie de flèches",
    "tideworn.classes.tree.rodeur_des_brumes.rodeur_des_brumes_r5.description": "Vous récupérez plus vite entre deux pouvoirs.",
    "tideworn.classes.tree.rodeur_des_brumes.rodeur_des_brumes_r5.effect": "Recharge des pouvoirs −1 s et régénération de mana +0,5 /s",
    "tideworn.classes.tree.rodeur_des_brumes.rodeur_des_brumes_r5.label": "Souffle court",
    "tideworn.classes.tree.rodeur_des_brumes.rodeur_des_brumes_r6.description": "Vous disparaissez dans la brume entre deux traits.",
    "tideworn.classes.tree.rodeur_des_brumes.rodeur_des_brumes_r6.effect": "Recharge des pouvoirs −1 s et mana max +5",
    "tideworn.classes.tree.rodeur_des_brumes.rodeur_des_brumes_r6.label": "Fantôme du port",
    "tideworn.classes.tree.title": "Talents de classe",
    "tideworn.hud.class_level": "Niveau de classe %s",
    "tideworn.hud.class_xp": "%s / %s XP de classe",
    "tideworn.hud.classe.aucune": "Aucune classe choisie",
    "tideworn.hud.classe.ecran": "Écran Compétences",
    "tideworn.hud.classe.niveau": "%s · Niv. %s",
    "tideworn.hud.classe.pouvoirs": "Pouvoirs de classe",
    "tideworn.hud.classe.talent": "Talents  : %s",
    "tideworn.hud.classe.xp": "%s / %s XP de classe",
    "tideworn.hud.pouvoir.aria.aucune": "Aucune classe choisie — ouvrez l’écran Compétences",
    "tideworn.hud.pouvoir.aria.mana": "%s — mana insuffisant",
    "tideworn.hud.pouvoir.aria.pret": "%s — touche %s — %s mana — prêt",
    "tideworn.hud.pouvoir.aria.recharge": "%s — recharge %s s",
    "tideworn.hud.pouvoir.aria.verrouille": "%s — verrouillé",
    "tideworn.hud.talent_points": "Points de talent  : %s",
    "tideworn.menu.classe.ligne": "Classe  : %s · Niv. %s",
    "tideworn.menu.classe.titre": "Classe",
    "tideworn.powers.bouclier_arcanique.description": "Un voile arcanique absorbe les coups et vous protège un court instant.",
    "tideworn.powers.bouclier_arcanique.label": "Bouclier arcanique",
    "tideworn.powers.chaine_eclairs.description": "Un éclair rebondit de cible en cible.",
    "tideworn.powers.chaine_eclairs.label": "Chaîne d’éclairs",
    "tideworn.powers.charge_du_belier.description": "Une ruée irrésistible renverse le premier ennemi sur votre passage.",
    "tideworn.powers.charge_du_belier.label": "Charge du bélier",
    "tideworn.powers.colonne_des_marees.description": "Une colonne d’eau ancienne noie et ralentit tout autour d’elle.",
    "tideworn.powers.colonne_des_marees.label": "Colonne des marées",
    "tideworn.powers.cooldown": "Pouvoir en recharge  : %s s",
    "tideworn.powers.cri_du_contremaitre.description": "Un cri de ralliement repousse les ennemis et protège vos alliés proches.",
    "tideworn.powers.cri_du_contremaitre.label": "Cri du contremaître",
    "tideworn.powers.eclat_arcanique.description": "Une zone d’énergie crépite trois fois au sol.",
    "tideworn.powers.eclat_arcanique.label": "Éclat arcanique",
    "tideworn.powers.error.cooldown": "Pouvoir en recharge : %s s",
    "tideworn.powers.error.dead": "Pouvoir indisponible ici",
    "tideworn.powers.error.locked": "Pouvoir non débloqué",
    "tideworn.powers.error.mana": "Mana insuffisant",
    "tideworn.powers.error.no_class": "Aucune classe choisie",
    "tideworn.powers.error.occupied": "Action en cours",
    "tideworn.powers.error.range": "Aucune cible valide",
    "tideworn.powers.error.spectator": "Pouvoir indisponible ici",
    "tideworn.powers.error.target": "Aucune cible valide",
    "tideworn.powers.frappe_du_quai.description": "Un large coup de lame cuivrée fauche et repousse les ennemis devant vous.",
    "tideworn.powers.frappe_du_quai.label": "Frappe du quai",
    "tideworn.powers.hud.empty": "Aucune classe choisie",
    "tideworn.powers.hud.ready": "Prêt",
    "tideworn.powers.label": "Pouvoir",
    "tideworn.powers.mana": "Mana insuffisant",
    "tideworn.powers.meteore_arcanique.description": "Un météore de runes s’écrase et souffle les ennemis alentour.",
    "tideworn.powers.meteore_arcanique.label": "Météore arcanique",
    "tideworn.powers.mur_de_boucliers.description": "Un rempart d’énergie protège le lanceur et ses alliés proches.",
    "tideworn.powers.mur_de_boucliers.label": "Mur de boucliers",
    "tideworn.powers.pas_de_brume.description": "Un pas dans la brume vous porte plus loin et vous rend plus vif.",
    "tideworn.powers.pas_de_brume.label": "Pas de brume",
    "tideworn.powers.piege_de_brume.description": "Un piège de brume ralentit et blesse ceux qui s’y attardent.",
    "tideworn.powers.piege_de_brume.label": "Piège de brume",
    "tideworn.powers.pluie_de_fleches.description": "Trois volées de flèches s’abattent sur une zone désignée.",
    "tideworn.powers.pluie_de_fleches.label": "Pluie de flèches",
    "tideworn.powers.source_de_lumiere.description": "Une onde de lumière rend des points de vie et protège vos alliés.",
    "tideworn.powers.source_de_lumiere.label": "Source de lumière",
    "tideworn.powers.title": "Pouvoirs",
    "tideworn.powers.trait_arcanique.description": "Un projectile d’énergie améthyste éclate à l’impact.",
    "tideworn.powers.trait_arcanique.label": "Trait arcanique",
    "tideworn.powers.trait_des_brumes.description": "Un trait de brume perce la cible à distance et la ralentit.",
    "tideworn.powers.trait_des_brumes.label": "Trait des brumes",
    "tideworn.powers.vague_de_maree.description": "Une vague d’écume turquoise renverse et ralentit les ennemis.",
    "tideworn.powers.vague_de_maree.label": "Vague de marée",
    "tideworn.merchant.aubry_du_givre": "Aubry du Givre (Refuge du Givre)",
    "tideworn.merchant.barnabe_le_fouilleur": "Barnabé le Fouilleur (Camp des Oubliés)",
    "tideworn.merchant.colart_le_panetier": "Colart le Panetier (Quartier marchand)",
    "tideworn.merchant.ermessent_la_commere": "Ermessent la Commère (Marché du Seuil)",
    "tideworn.merchant.evain": "Évain (Hameau des Tailleurs)",
    "tideworn.merchant.isabeau_des_archives": "Isabeau des Archives (Archives de Pierrefendre)",
    "tideworn.merchant.judicael": "Judicaël (Scierie du Torrent)",
    "tideworn.merchant.mahiet_le_saleur": "Mahiet le Saleur (Séchoirs des Brisants)",
    "tideworn.merchant.maurelle": "Maurelle (Hameau des Cerisiers-Rouges)",
    "tideworn.merchant.pere_goustan": "Père Goustan (Ermitage de la Souche-Mère)",
    "tideworn.merchant.renaud_des_hauts_sapins": "Renaud des Hauts-Sapins (Grand-Sapin)",
    "tideworn.merchant.soeur_bertile": "Sœur Bertile (Chapelle de la Lumière)",
    "tideworn.quest.la_lisiere_qui_se_referme.title": "La lisière qui se referme",
    "tideworn.quest.la_lisiere_qui_se_referme.description": "La lisière de la Forêt Sauvage se referme sur les sentiers du Silence ; demeurez-y quarante secondes pour apprendre à la franchir sans réveiller ce qui dort dessous.",
    "tideworn.quest.la_lisiere_qui_se_referme.dialogue.1": "La meule chauffe quand la Souche craque, mais ce n’est pas le bois qui grogne.",
    "tideworn.quest.la_lisiere_qui_se_referme.dialogue.2": "Tiens la lisière quarante secondes, sans hache et sans mot.",
    "tideworn.quest.la_lisiere_qui_se_referme.dialogue.3": "Si les branches se referment derrière toi, ne te retourne pas : c’est qu’elles t’ont reconnu.",
    "tideworn.quest.le_reve_de_l_arbre.title": "Le rêve de l’Arbre",
    "tideworn.quest.le_reve_de_l_arbre.description": "Sous la Sylve Sauvage, l’Arbre rêve entre deux Veilles ; restez trente-cinq secondes parmi ses racines pour surprendre le sens de son sommeil.",
    "tideworn.quest.le_reve_de_l_arbre.dialogue.1": "L’Arbre ne parle pas : il rêve, et la sève retient ses paroles.",
    "tideworn.quest.le_reve_de_l_arbre.dialogue.2": "Marche doucement dans la Sylve, trente-cinq secondes, et prête l’oreille au sol.",
    "tideworn.quest.le_reve_de_l_arbre.dialogue.3": "Cueilleur trop tôt ne rapporte que du vert ; qui attend le rêve rapporte un nom.",
    "tideworn.quest.la_pierre_au_col.title": "La pierre au col",
    "tideworn.quest.la_pierre_au_col.description": "Au col du Nivemont, une pierre marque le passage des guides du Givre ; tenez le col quarante secondes pour mériter le droit de redescendre.",
    "tideworn.quest.la_pierre_au_col.dialogue.1": "La montagne ne demande pas ton nom, elle regarde tes pas.",
    "tideworn.quest.la_pierre_au_col.dialogue.2": "Pose une pierre au col et reste-y quarante secondes avant de redescendre.",
    "tideworn.quest.la_pierre_au_col.dialogue.3": "Le vent du Givre efface les traces ; la pierre, elle, reste.",
    "tideworn.quest.le_souffle_du_gouffre.title": "Le souffle du Gouffre",
    "tideworn.quest.le_souffle_du_gouffre.description": "Le Gouffre de Pierrefendre respire à contresens des vivants ; tenez son bord trente secondes pour compter ses soupirs sans descendre.",
    "tideworn.quest.le_souffle_du_gouffre.dialogue.1": "Le Gouffre donne et reprend ; on ne lui tourne pas le dos.",
    "tideworn.quest.le_souffle_du_gouffre.dialogue.2": "Reste trente secondes sur sa lèvre, assez pour entendre le souffle remonter.",
    "tideworn.quest.le_souffle_du_gouffre.dialogue.3": "Ceux qui descendent trop loin ne reviennent pas avec leurs noms.",
    "tideworn.quest.le_chant_faux.title": "Le chant faux",
    "tideworn.quest.le_chant_faux.description": "Le Cristal des Landres chante juste pour qui sait écouter, mais un refrain faux court sous les éclats ; demeurez trente-cinq secondes dans les Landres Sauvages pour le démêler.",
    "tideworn.quest.le_chant_faux.dialogue.1": "Un éclat volé chante faux dans le sac ; la Lumière ne se prend pas.",
    "tideworn.quest.le_chant_faux.dialogue.2": "Écoute les Landres trente-cinq secondes, jusqu’à ce que le faux se taise.",
    "tideworn.quest.le_chant_faux.dialogue.3": "Ne frappe jamais la Mère : c’est elle qui te dira quel chant est le tien.",
    "tideworn.quest.la_maree_des_spores.title": "La marée des spores",
    "tideworn.quest.la_maree_des_spores.description": "À la Côte Sauvage, la marée pousse des spores qui voilent la lanterne ; gardez la côte trente-cinq secondes pour que le Fanal continue de brûler clair.",
    "tideworn.quest.la_maree_des_spores.dialogue.1": "Le Fanal brûle encore, mais mes yeux se fatiguent et l’huile baisse.",
    "tideworn.quest.la_maree_des_spores.dialogue.2": "Tiens la Côte Sauvage trente-cinq secondes quand la marée monte.",
    "tideworn.quest.la_maree_des_spores.dialogue.3": "Si la lumière bleuit, ce n’est pas le vent : c’est la mer qui te parle.",
    "tideworn.quest.les_dents_du_froid.title": "Les dents du froid",
    "tideworn.quest.les_dents_du_froid.description": "Deux golems de corail veillent aux approches du Nivemont Sauvage ; abattez-les pour ouvrir le passage du col aux caravanes du Givre.",
    "tideworn.quest.les_dents_du_froid.dialogue.1": "Le corail pousse jusque dans la neige, et il garde les cols comme des chiens.",
    "tideworn.quest.les_dents_du_froid.dialogue.2": "Deux golems barrent la montée ; brisez leurs dents de corail.",
    "tideworn.quest.les_dents_du_froid.dialogue.3": "Prends garde à la mène : le froid ne pardonne pas les pas pressés.",
    "tideworn.quest.le_bois_qui_ecoute.title": "Le bois qui écoute",
    "tideworn.quest.le_bois_qui_ecoute.description": "Quatre rodeurs des quais se sont glissés jusqu’aux lisières des Bois Profonds et écoutent les bûcherons ; chassez-les avant qu’ils ne rapportent le Silence au port.",
    "tideworn.quest.le_bois_qui_ecoute.dialogue.1": "Le sapin qu’on coupe sans parler brûle plus longtemps.",
    "tideworn.quest.le_bois_qui_ecoute.dialogue.2": "Quatre rodeurs rôdent entre les rondins ; qu’ils n’entendent rien de nous.",
    "tideworn.quest.le_bois_qui_ecoute.dialogue.3": "Le bois a des oreilles depuis que la mer est montée jusqu’aux racines.",
    "tideworn.quest.les_rameurs_du_large.title": "Les rameurs du large",
    "tideworn.quest.les_rameurs_du_large.description": "Quatre noyés des quais reviennent avec la houle sur la Côte des Brisants et tirent les barques vers le large ; abattez-les pour rendre les filets aux pêcheurs.",
    "tideworn.quest.les_rameurs_du_large.dialogue.1": "Le sel, c’est la mer qui nous rend un peu de ce qu’elle a pris.",
    "tideworn.quest.les_rameurs_du_large.dialogue.2": "Quatre noyés rament au large ; empêche-les de reprendre les barques.",
    "tideworn.quest.les_rameurs_du_large.dialogue.3": "Aux séchoirs, on compte les poissons ; ce soir, on comptera aussi les morts.",
    "tideworn.quest.les_eclats_du_gouffre.title": "Les éclats du Gouffre",
    "tideworn.quest.les_eclats_du_gouffre.description": "Quatre crabiers des abysses arrachent les éclats de pierre au bord de Pierrefendre et dispersent les archives ; éliminez-les avant la prochaine marée.",
    "tideworn.quest.les_eclats_du_gouffre.dialogue.1": "Une page manque, et c’est celle qui expliquait la fêlure.",
    "tideworn.quest.les_eclats_du_gouffre.dialogue.2": "Quatre crabiers grattent le bord du Gouffre ; rends-leur leurs pinces.",
    "tideworn.quest.les_eclats_du_gouffre.dialogue.3": "Chaque éclat emporte un mot ; ne laisse pas la mer finir la phrase.",
    "tideworn.quest.la_cloche_des_landres.title": "La cloche des Landres",
    "tideworn.quest.la_cloche_des_landres.description": "Un golem de corail a pris la cloche de la Chapelle pour cœur et veille sur les Landres Sauvages ; abattez-le pour rendre le chant au Cristal.",
    "tideworn.quest.la_cloche_des_landres.dialogue.1": "Le chant du Cristal répond au Souffle du Gouffre, et il se rapproche.",
    "tideworn.quest.la_cloche_des_landres.dialogue.2": "Un golem porte notre cloche dans les Landres ; ne frappe jamais la Mère.",
    "tideworn.quest.la_cloche_des_landres.dialogue.3": "Quand la cloche retombera, la Chapelle saura de nouveau prier.",
    "tideworn.quest.la_dette_de_sel.title": "La dette de sel",
    "tideworn.quest.la_dette_de_sel.description": "Les séchoirs de la Côte des Brisants doivent encore trente secondes de garde au sel qui les protège ; tenez la côte pour solder la dette de la Confrérie.",
    "tideworn.quest.la_dette_de_sel.dialogue.1": "Le sel, c’est la mer qui nous rend un peu de ce qu’elle a pris.",
    "tideworn.quest.la_dette_de_sel.dialogue.2": "Trente secondes sur la côte, et la dette de la Confrérie est payée.",
    "tideworn.quest.la_dette_de_sel.dialogue.3": "Le poisson salé nourrit le Fanal autant que l’huile.",
    "tideworn.quest.le_pain_des_chaumes.title": "Le pain des Chaumes",
    "tideworn.quest.le_pain_des_chaumes.description": "Le four du Seuil attend le blé du Val-Aubier ; restez quarante secondes sur le val pour rassurer les moissonneurs et lever la fournée.",
    "tideworn.quest.le_pain_des_chaumes.dialogue.1": "Le pain sort au premier coup de cloche ; à midi, il n’en reste que la croûte.",
    "tideworn.quest.le_pain_des_chaumes.dialogue.2": "Quarante secondes au Val-Aubier, et les sacs remontent au four.",
    "tideworn.quest.le_pain_des_chaumes.dialogue.3": "Un val sans pain, c’est un Seuil sans matines.",
    "tideworn.quest.la_commande_du_torrent.title": "La commande du Torrent",
    "tideworn.quest.la_commande_du_torrent.description": "Les planches du Torrent sont retenues par trois noyés des quais qui rôdent dans les Bois Profonds ; abattez-les pour honorer la commande du Seuil.",
    "tideworn.quest.la_commande_du_torrent.dialogue.1": "Les planches du Torrent valent leur prix en charbon.",
    "tideworn.quest.la_commande_du_torrent.dialogue.2": "Trois noyés gardent le bois du torrent ; commande payée d’avance, à toi de la livrer.",
    "tideworn.quest.la_commande_du_torrent.dialogue.3": "Et ne touche pas à la scie : elle a déjà pris assez de noms.",
    "tideworn.quest.les_noms_du_marche.title": "Les noms du marché",
    "tideworn.quest.les_noms_du_marche.description": "Trois rodeurs des quais effacent les noms sur les étals du marché ; abattez-les pour que les vivants sachent encore qui ils sont.",
    "tideworn.quest.les_noms_du_marche.dialogue.1": "On dit que le Fanal a bleui, on dit que le Beffroi sonne treize fois…",
    "tideworn.quest.les_noms_du_marche.dialogue.2": "On dit surtout que trois rodeurs rayent les noms des étals.",
    "tideworn.quest.les_noms_du_marche.dialogue.3": "Un nom oublié ne revient pas à la marée suivante.",
    "tideworn.quest.le_roi_sous_la_souche.title": "Le roi sous la souche",
    "tideworn.quest.le_roi_sous_la_souche.description": "La nuit, sous la Souche-Mère et la lisière de la Forêt Sauvage, un roi noyé sort de l’écume pour reprendre sa cour ; affrontez-le dans l’obscurité et brisez son trône.",
    "tideworn.quest.le_roi_sous_la_souche.clue": "Quand la lisière se referme, la Souche murmure un nom que seule la nuit ose prononcer.",
    "tideworn.quest.le_roi_sous_la_souche.dialogue.1": "Je n’abats rien, je n’allume rien, j’écoute.",
    "tideworn.quest.le_roi_sous_la_souche.dialogue.2": "La Souche m’a dit un nom que je ne connais pas.",
    "tideworn.quest.le_roi_sous_la_souche.dialogue.3": "Il ne se montre jamais au jour : attends que la Veille s’éteigne à la lisière.",
    "tideworn.quest.le_roi_sous_la_souche.dialogue.4": "Assieds-toi et tais-toi un peu ; il viendra te chercher sous les racines.",
    "tideworn.book.gear.preview_count": "%s / 5",
    "ui.etat.indisponible": "Menu indisponible pour l’instant.",
    "ui.etat.retour_menu": "Retour au menu",
    "ui.etat.chargement": "Chargement…",
    "ui.etat.vide.quetes_suivies": "Aucune quête suivie.",
    "ui.etat.vide.quetes": "Aucune quête pour l’instant.",
    "ui.etat.vide.objets": "Aucun objet dans le sac.",
    "ui.etat.offline": "Hors ligne — données de démonstration.",
    "ui.action.reprendre": "Reprendre",
    "ui.action.quitter": "Quitter",
    "ui.action.suivre": "Suivre",
    "ui.action.accepter": "Accepter",
    "ui.action.abandonner": "Abandonner",
    "ui.action.reclamer": "Réclamer",
    "ui.action.acheter": "Acheter",
    "ui.action.equiper": "Équiper",
    "ui.action.retirer": "Retirer",
    "ui.action.ouvrir": "Ouvrir",
    "ui.action.passer": "Passer",
    "ui.action.continuer": "Continuer",
    "ui.action.fermer": "Fermer",
    "ui.action.debloquer": "Débloquer",
    "ui.action.confirmer": "Confirmer",
    "ui.action.annuler": "Annuler",
    "ui.action.reinitialiser": "Réinitialiser",
    "ui.action.ameliorer": "Améliorer",
    "ui.action.apprendre": "Apprendre",
    "ui.action.voir_competences": "Voir les compétences",
    "ui.action.voir_equipement": "Voir l’équipement",
    "ui.action.ouvrir_coffre": "Ouvrir un coffre",
    "ui.action.menu": "Menu",
    "ui.action.personnage": "Personnage",
    "ui.action.competences": "Compétences",
    "ui.action.argent": "Argent",
    "ui.action.quetes": "Quêtes",
    "ui.action.equipement": "Équipement",
    "ui.action.reglages": "Réglages",
    "ui.action.coffres": "Coffres",
    "ui.action.inventaire": "Inventaire",
    "ui.feedback.quete_acceptee": "Quête acceptée.",
    "ui.feedback.quete_suivie": "Quête suivie.",
    "ui.feedback.recompenses_reclamees": "Récompenses réclamées.",
    "ui.feedback.achat_effectue": "Achat effectué.",
    "ui.feedback.reglages_enregistres": "Réglages enregistrés.",
    "ui.feedback.abandonnee": "Quête abandonnée.",
    "ui.feedback.trois_max": "Trois quêtes suivies au maximum.",
    "ui.feedback.deja_suivie": "Cette quête est déjà suivie.",
    "ui.feedback.attribut_ameliore": "Attribut amélioré.",
    "ui.feedback.aucun_point_attribut": "Aucun point d’attribut disponible.",
    "ui.feedback.pouvoir_appris": "Pouvoir appris.",
    "ui.feedback.grade_debloque": "Grade débloqué.",
    "ui.feedback.quete_deja_acceptee": "Quête déjà acceptée.",
    "ui.erreur.pieces_insuffisantes": "Pièces insuffisantes.",
    "ui.erreur.wornium_insuffisant": "Wornium insuffisant.",
    "ui.erreur.stock_epuise": "Stock épuisé.",
    "ui.erreur.achat_impossible": "Achat impossible pour l’instant.",
    "ui.erreur.points_insuffisants": "Points insuffisants.",
    "ui.erreur.niveau_requis": "Niveau 30 requis",
    "ui.erreur.apprenez_d_abord": "Apprenez d’abord : %s",
    "ui.erreur.hote_seulement": "Disponible dans le jeu complet",
    "ui.erreur.deja_appris": "Nœud déjà appris.",
    "ui.erreur.prerequis_manquant": "Prérequis manquants.",
    "ui.confirm.abandonner_quete": "Abandonner cette quête ?",
    "ui.confirm.definitif": "Cette action est définitive.",
    "ui.confirm.debloquer_grade": "Débloquer ce grade ?",
    "ui.confirm.suivre": "Confirmer",
    "ui.confirm.annuler": "Annuler",
    "ui.titre.menu": "Le Seuil",
    "ui.titre.sommaire": "WebGUI — Tous les menus",
    "ui.e2.point_attribut": "Point d’attribut disponible",
    "ui.e2.points_attribut": "Points d’attribut disponibles",
    "ui.e2.equipement_porte": "Équipement porté",
    "ui.e2.classe_verrouillee": "Palier de classe verrouillé",
    "ui.e2.cout_amelioration": "Coût : 1 point d’attribut",
    "ui.e2.force": "Force",
    "ui.e2.agilite": "Agilité",
    "ui.e2.defense": "Défense",
    "ui.e2.degats_classe": "Dégâts de classe",
    "ui.e2.critique": "Critique",
    "ui.e2.vitesse": "Vitesse",
    "ui.e2.bonus": "Bonus",
    "ui.e2.valeur": "Valeur",
    "ui.e2.attribut": "Attribut",
    "ui.e2.identite": "Identité",
    "ui.e2.classe": "Classe",
    "ui.e2.titre": "Titre",
    "ui.e2.niveau": "Niveau",
    "ui.e2.jauges": "Jauges",
    "ui.e2.vie": "Vie",
    "ui.e2.endurance": "Endurance",
    "ui.e2.experience": "Expérience",
    "ui.e2.emplacement": "Emplacement",
    "ui.e2.objet": "Objet",
    "ui.e2.aucun_equipement": "Aucun équipement porté.",
    "ui.e2.palier_verrouille_texte": "Ce palier de classe s’ouvre au niveau 30.",
    "ui.e2.retour_menu": "Retour au menu",
    "ui.e3.points_dispo": "Points disponibles : %s",
    "ui.e3.rang": "Rangée",
    "ui.e3.rangees": "Rangées",
    "ui.e3.cout": "Coût : %s point(s)",
    "ui.e3.prerequis": "Prérequis",
    "ui.e3.aucun_prerequis": "Aucun prérequis",
    "ui.e3.passif": "Passif",
    "ui.e3.pouvoir": "Pouvoir",
    "ui.e3.appris": "Appris",
    "ui.e3.a_apprendre": "À apprendre",
    "ui.e3.mana": "Mana",
    "ui.e3.recharge": "Recharge",
    "ui.e3.incantation": "Incantation",
    "ui.e3.degats": "Dégâts",
    "ui.e3.detail": "Détail du nœud",
    "ui.e3.arbre": "Arbre de classe",
    "ui.e3.retour_menu": "Retour au menu",
    "ui.e3.classe_actuelle": "Classe actuelle",
    "ui.e3.effets": "Effets",
    "ui.e3.verrouille_texte": "Apprenez d’abord : %s",
    "ui.e3.tous_bloques": "Explorez l’arbre pour révéler les nœuds.",
    "ui.e4.pieces": "Pièces",
    "ui.e4.solde_pieces": "Solde en pièces",
    "ui.e4.solde_wornium": "Solde en Wornium",
    "ui.e4.explication_wornium": "monnaie des coffres",
    "ui.e4.historique": "Historique d’achats",
    "ui.e4.possede": "Possédé",
    "ui.e4.verrouille": "Verrouillé",
    "ui.e4.avantages": "Avantages",
    "ui.e4.palier": "Palier",
    "ui.e4.prix": "Prix",
    "ui.e4.etat": "État",
    "ui.e4.confirm_texte": "Cette dépense débitera %s pièces de votre solde de démonstration.",
    "ui.e4.confirm_annuler": "Annuler",
    "ui.e4.montant": "Montant",
    "ui.e4.date": "Date",
    "ui.e4.libelle": "Libellé",
    "ui.e4.grade_possede": "Grade possédé",
    "ui.e4.grade_debloque": "Débloqué le 2026-12-26",
    "ui.e4.retour_menu": "Retour au menu",
    "ui.e4.raccourci_coffres": "Envie de butin ? Ouvrez un coffre avec votre Wornium.",
    "ui.e4.solde_insuffisant": "Pièces insuffisantes.",
    "ui.e4.total": "Total",
    "ui.e4.achat_grade": "Achat de grade",
    "ui.e4.succes_texte": "Grade débloqué — solde mis à jour.",
    "ui.e4.caisses_note": "Les caisses s’ouvrent avec des pièces puis se révèlent à la roulette.",
    "ui.e4.voir_coffres": "Voir les coffres",
    "ui.e4.cout_insuffisant": "Pièces insuffisantes.",
    "ui.e1.sous_titre": "Le port s’éveille sous les lanternes ; vos quêtes suivies et tous les écrans du port vous attendent.",
    "ui.e1.quete_suivie": "Quête suivie",
    "ui.e1.quete_suivante": "Quête suivie",
    "ui.e1.aucune_suivie": "Aucune quête suivie.",
    "ui.e1.portails": "Entrées du menu",
    "ui.e1.portail_inventaire": "Inventaire · Écran E",
    "ui.e1.inventaire_desc": "Sac complet façon Minecraft, filtres et recherche.",
    "ui.e1.voir_quetes": "Voir dans le journal",
    "ui.e1.offline": "Hors ligne — données de démonstration.",
    "ui.e1.quitter": "Quitter",
    "ui.e1.reprendre": "Reprendre",
    "ui.e1.suivies_max": "3 quêtes suivies au maximum",
    "ui.e1.quete_terminee": "Objectif atteint",
    "ui.e1.quete_en_cours": "En cours",
    "ui.e1.quete_a_reclamer": "À réclamer",
    "ui.e1.quete_disponible": "Disponible",
    "ui.e1.recompense_xp": "XP",
    "ui.e1.recompense_pieces": "pièces",
    "ui.e1.donneur": "Donneur",
    "ui.e1.zone": "Zone",
    "ui.e1.prerequis": "Prérequis",
    "ui.e1.voir_competences": "Voir les compétences",
    "ui.e1.pied_gauche": "Tideworn · WebGUI · 9 entrées",
    "ui.e1.pied_droite": "Échap Fermer · Entrée Sélectionner",
    "ui.e1.joueur": "Joueur",
    "ui.e1.niveau": "Niveau %s",
    "ui.e1.suivies_compteur": "Quêtes suivies : %s / 3",
    "ui.e1.quete_etat_verrouillee": "Verrouillée",
    "ui.e1.quete_etat_terminee": "Terminée",
    "ui.e1.quete_etat_en_cours": "En cours",
    "ui.e1.quete_etat_a_reclamer": "À réclamer",
    "ui.e1.quete_etat_disponible": "Disponible",
    "ui.common.fermer": "Fermer",
    "ui.common.ecran_suivant": "Écran suivant",
    "ui.common.retour": "Retour",
    "ui.common.or": "pièces d’or",
    "ui.common.wornium": "Wornium",
    "ui.common.xp": "XP",
    "ui.common.points": "points",
    "ui.common.voir": "Voir",
    "ui.common.ouvert": "Ouvrir",
    "ui.common.bientot": "Bientôt disponible"
  }
};
