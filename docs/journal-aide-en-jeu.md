# Journal — ranger les textes d'aide (version 2.11.0)

Branche `aide-en-jeu`, partie de `main` (`b7358df`, où les demandes de fusion nº 6 à 9 sont
fusionnées). Le plan suivi est `claude/textes-aide-plan-rangement.md` (fichier du projet), avec
les décisions de Florian du 20 novembre 2026. Ce journal dit ce qui a été fait lot par lot, ce
qui s'écarte du plan et pourquoi, et donne les tables à relire : « ancienne clé → nouvelle
place », les textes des bulles, des infobulles, des astuces et de la leçon.

Rien n'est touché dans `src/sim` : ni singe à 10 000 ordres, ni mesure du joueur automatique.
Chaque lot s'est fermé sur les tests (`npm test`), le lint, la construction de
`dist/index.html`, l'essai de fumée entier et la mesure des dix fiches.

La **version 2.11.1** (les réponses de Florian après sa partie d'essai, et deux corrections)
a sa section plus bas : « Version 2.11.1 ».

## La mesure des dix fiches

`tools/smoke/sheets.mjs` refait les dix fiches du graphique de « En bref » : il ouvre
`dist/index.html` depuis le disque dans Chrome sans écran, en 1440 × 900, réglages Standard,
met chaque fiche dans l'état du plan et mesure le bas du dernier élément visible de
`#unit-body`. Lancé sur la 2.10.5, il redonne les dix valeurs « aujourd'hui » du plan au pixel
près (972, 923, 753, 692, 683, 528, 433, 412, 270, 294) : la méthode est donc la même.
`--gate` sort en erreur si une fiche dépasse sa valeur « aide rangée » de plus de 10 px.

| Fiche | Visible | 2.10.5 | Cible « aide rangée » | 2.11.0 | Écart à la cible |
| --- | --- | --- | --- | --- | --- |
| Groupe d'escorte en mer (Atlantique) | 626 | 972 | 629 | 614 | −15 |
| Groupe d'escorte au port (Atlantique) | 626 | 923 | 535 | 493 | −42 |
| Escadrille au sol (Kanalkampf) | 626 | 753 | 681 | 681 | 0 |
| Big wing, onglet Commandes | 626 | 692 | 645 | 645 | 0 |
| Patrouille Whitley au sol (Atlantique) | 626 | 683 | 611 | 611 | 0 |
| Convoi en haute mer (Atlantique) | 689 | 528 | 369 | 347 | −22 |
| Convoi HX 55 en mer (Kanalkampf) | 689 | 433 | 253 | 253 | 0 |
| Convoi côtier au port (Kanalkampf) | 689 | 412 | 330 | 330 | 0 |
| Big wing, onglet Rassemblement | 626 | 270 | 182 | 182 | 0 |
| Biggin Hill, onglet Ordres | 759 | 294 | 174 | 174 | 0 |

Six fiches tombent sur leur cible au pixel près ; quatre sont en dessous (voir « Écarts au
plan », points 3 et 4). Les deux fiches d'escorte tiennent dans la fenêtre sans défiler.
Les captures avant et après, côte à côte, sont dans `docs/aide-en-jeu/` (une image par
fiche, le panneau de la fiche seul).

## Lot par lot

### Préparation

- Branche `aide-en-jeu` depuis `main`. Outil de mesure `tools/smoke/sheets.mjs`. Deux écarts
  entre le plan et le code, trouvés en refaisant les mesures : aucune formation n'existe au
  début d'un scénario (l'outil crée la big wing par la page Formations), et la valeur du plan
  pour l'onglet Rassemblement (270 px) n'est retrouvée qu'avec une big wing d'une seule
  escadrille (la 242) : c'est l'état mesuré, l'outil le reprend.

### Lot 1 — séparer l'état de l'aide

- Deux styles : `.state-line` (texte droit, jamais replié ; `.awaited` en ocre, `.warn` et
  `.warn-line` en brun-rouge) et `.hint`, qui ne garde que l'aide.
- Chaque ligne « Garder » des tableaux reclassée ; les onze phrases « Couper en deux »
  coupées : l'état d'un côté, l'aide de l'autre.
- Porte tenue : aides repliées, aucune ligne d'état ne disparaît. L'essai de fumée le
  vérifie sur « En l'air 5 min après l'ordre de décoller. », « Désengagée de H01. » et un
  tracé en attente sous silence radio (étape « state lines stay with the help folded »).
- **Une faute de méthode, corrigée** : j'ai d'abord fermé ce lot sur le seul groupe
  « interface » de l'essai de fumée. L'essai entier a ensuite montré quatre vérifications
  (ordres en attente sous silence radio, fin de route d'un convoi, « Retour au planning »)
  qui lisaient encore la classe `.hint` et les anciennes phrases. Six lignes de l'essai
  lisent maintenant `.state-line` et les phrases raccourcies (commit à part). Depuis, chaque
  lot est fermé sur l'essai de fumée entier.

### Lot 2 — le « ? » de section

- `section()` et `subTitle()` (`src/ui/commands.js`) reçoivent la clé d'aide et posent le
  « ? » dans le titre. La bulle (`src/ui/helpBubble.js`) s'ouvre au premier plan, à côté du
  « ? » ; Échap, un clic ailleurs, sa croix ou un second clic sur le « ? » la ferment. Son
  lien ouvre l'aide par `openHelp(app, onglet, ancre)`.
- `src/ui/helpTopics.js` : une entrée par bulle, avec la rubrique d'aide où elle mène.
- Onglets sans sections : le « ? » est à côté de « Stock minimum », « Envoyer un train »,
  « Lieu du rassemblement ».
- Réglage « Aides des fiches » : *Masquées (un « ? » par section)* par défaut, *Affichées*
  pour qui débute (le texte de chaque bulle sous le titre de sa section ; le « ? » reste,
  pour le lien vers l'aide).
- Reprise des réglages enregistrés : voir « Écarts au plan », point 1.
- Le « ? » agrandissait de 3 px la ligne de chaque titre (15 px sur une fiche à cinq
  sections) : ses marges verticales sont négatives, le titre garde sa hauteur.
- Porte tenue : par défaut, aucune phrase d'aide dans une fiche ; un seul « ? » par section
  qui a une aide ; un clic ouvre la bulle, Échap la ferme, son lien ouvre la bonne rubrique.

### Lot 3 — ranger les phrases

- Les tableaux appliqués ligne par ligne : voir la table « ancienne clé → nouvelle place ».
- Textes jamais affichés : voir plus bas. Code mort retiré : `orderFollow` et
  `orderLeaveFormation` (`actions.js`), le bloc `orders` et `legForm` de `escortSheet`,
  `huntAndPortLines`, `behaviourButtons`, l'option `behaviour` de `huntLines`, l'option
  `sail` de `exitLines`.
- Petites corrections : la section d'un convoi au port s'intitule « Au port : appareillage » ;
  la leçon sur le carburant nomme l'alerte « Carburant bas » ; le profil de montée d'une
  patrouille de Coastal Command n'affiche plus « Aucun raid sur la table » (ni le raid, qui
  n'est pas son affaire), et les bandes du profil ont leur légende (`profile.window`).
- Porte tenue : `node tools/smoke/sheets.mjs --gate`, tableau ci-dessus.

### Lot 4 — l'aide générale en rubriques

- `help.rubrics.<onglet>` : 44 rubriques titrées (106 paragraphes de 560 signes au plus ; le
  plus long en faisait 1 332), chacune avec son ancre. En tête de chaque onglet, la liste des
  titres ; dans les textes, des liens d'une rubrique à l'autre (`[[onglet:ancre|titre]]`).
  Les onglets de l'aide restent en vue quand le texte défile ; l'aide passe à 680 px de large.
- Rubriques nouvelles : « Tracés et ordres sur la carte », « La carte », « Lire une fiche »,
  « Trains et stocks », « Radars et installations », « Rejoindre un convoi », « Repères et
  contacts U-Boot », « Vitesse, zigzag et traînards », « Silence radio », « Groupes de soutien », « Achats en
  Amérique », « Le rythme des quarts », « Fiches techniques », « Astuces de première fois ». Les longs paragraphes
  de « Ce scénario » de l'Atlantique (quarts, silence radio) y sont passés ; le scénario en
  garde un résumé et un lien.
- Leçons : leur propre « Ce scénario » (`help.scenario.lecon-*`).
- Touches : Q (rapport de quart), + et − (zoom).
- Images refaites par `tools/smoke/help-images.mjs` (la fiche d'une escadrille en vol, la
  page Effectifs, la fiche d'un groupe d'escorte en mer).
- `tests/help.test.js` : chaque lien de bulle et chaque lien écrit dans l'aide mène à une
  rubrique qui existe, et porte son titre.

### Lot 5 — astuces de première fois et tutoriel

- `src/ui/tips.js` : cinq astuces, chacune à son occasion, une à la fois, dans une petite
  carte en bas à gauche de la carte, au-dessus de l'échelle. Elle est sous la fiche (z-index
  2 contre 3) et à côté d'elle, où que la fiche soit rangée ; dans une petite fenêtre, où la
  fiche prend le bas de l'écran, elle est au-dessus. Après « Compris », rien pendant
  vingt secondes : pas une astuce sur l'autre. La clé `jeu-1940.tips.v1` reprend
  `jeu-1940.scheduleHint.v1`. « Revoir les astuces » dans les Réglages, onglet Carte et fiche.
- Leçon 2 « Tracer et corriger » : scénario `lecon-tracer` (un ciel sans raid, le 32 Sqn),
  dix étapes. L'instructeur fait décoller l'escadrille, le temps s'arrête, puis chaque étape
  attend son geste : tracer, déplacer un carré, glisser un « + », prolonger depuis l'anneau,
  retirer un point, mesurer à la règle, régler l'altitude d'un point. Un geste fait avant son
  étape est redemandé (condition `flagSince`) ; pendant ces étapes le temps reste arrêté et
  l'escadrille en main (`hold`). 171 mots ; l'essai de fumée la joue à la
  souris et la mesure à 3,0 minutes en première lecture.
- Leçons renumérotées (noms, titres des scénarios) ; les textes qui comptaient quatre leçons
  en comptent cinq (menu, aide, fin de la leçon 5, README).
- Station radar mobile : le geste de pose (`mru.hint`, jamais affiché jusqu'ici) s'affiche
  sous le bouton pendant la pose. Voir « Écarts au plan », point 6.
- L'aide jamais ouverte : un point sur le bouton « Aide », jusqu'à la première lecture.
  Voir « Questions », point 3.
- Porte tenue : chaque astuce s'affiche une fois, « Compris » tient après un rechargement,
  aucune pendant une leçon, la carte d'astuce ne passe pas au premier plan, les cinq leçons
  sont jouées de bout en bout à l'essai de fumée.

### Lot 6 — panneau de droite, pages et réglages

- « Cliquez sur une unité… » : seulement tant qu'aucune fiche n'a été ouverte dans ce
  navigateur (une fiche ouverte par une leçon ne compte pas), sans « à droite de la carte ».
- Page Effectifs : les réponses (« Heure non comprise », « Plan copié vers… ») s'écrivent
  dans la page, sous son titre.
- Un « ? » dans le titre des pages Effectifs, Formations, Fiches techniques et Charger, et
  du bloc « Achats en Amérique » ; un « ? » par réglage (huit). La bulle s'ouvre devant la
  page ; Échap ne ferme qu'elle.
- « Prévision de tonnage » et « À décider » : leur phrase en infobulle du titre.
- Les états vides des pages (« Aucun rapport », « Aucun convoi en mer »…) prennent le style
  d'état.

### Lot 7 — vérifier et rendre compte

- Version 2.11.0 (paquet, `src/core/version.js`, README). README mis à jour.
- Relecture par un agent neuf, puis corrections : voir « Relecture par un agent neuf ».

## Écarts au plan, et pourquoi

1. **Reprise du réglage « Aides des fiches ».** Le plan veut qu'un joueur qui n'a jamais
   touché au réglage prenne le nouveau défaut, et que celui qui a choisi « Affichées » le
   garde. Or la 2.10 enregistrait le réglage avec tous les autres, qu'on y ait touché ou non :
   rien ne distingue les deux cas. J'ai choisi l'intention principale (l'aide masquée par
   défaut) : les réglages enregistrés avant la 2.11.0 prennent « Masquées » ; depuis, un choix
   fait dans les Réglages est marqué (`sheetHelpChosen`) et gardé. Un joueur de la 2.10 qui
   avait choisi « Repliées » ne voit pas de différence ; celui qui tenait à « Affichées »
   doit le choisir une fois.
2. **« L'état garde la clé actuelle, l'aide en prend une nouvelle. »** Quand la clé actuelle
   se terminait par `Hint` (`orders.dryHint`, `orders.scheduledRouteHint`,
   `sheet.stragglerHint`, `rally.routeHint`…), j'ai donné à l'état un nom juste
   (`orders.dry`, `orders.scheduledNoRoute`, `sheet.straggler`, `rally.routeAfter`) : une
   clé `…Hint` qui porte un état aurait trompé le prochain lecteur. La table donne les deux.
3. **La section « Convois » d'un groupe d'escorte n'apparaît que si elle a quelque chose à
   offrir** (un convoi à rejoindre, un convoi à quitter). Dans le plan, la phrase allait au
   « ? » de la section ; mais sans convoi en mer la section n'aurait plus eu qu'un titre.
   C'est l'origine des −42 px de la fiche au port. En Réaliste, où « Rejoindre » n'est pas
   offert, la règle des 15 km se lit dans l'aide (« Rejoindre un convoi »).
4. **Port sans chenal** (Halifax, Sydney, Douvres…) : la liste « Sortie » n'a rien à
   proposer, elle n'est plus affichée ; la section s'intitule « Au port : appareillage » et
   sa bulle est écrite pour ce cas (`portPlain`).
5. **Infobulles et bulles.** Le plan demande que ce que dit une infobulle figure aussi dans
   la bulle de sa section. C'est le cas partout sauf deux endroits, faute de place dans
   quatre phrases : le format du champ « Fin » n'est pas dans les bulles d'une big wing, d'un
   groupe de soutien et d'un convoi quand on trace à la souris (il y est en ordres par caps,
   et le champ montre ses exemples) ; la barre de commandes n'a pas de « ? », donc le zigzag
   et les traînards d'un convoi sont en infobulle et dans l'aide seulement (la ligne de
   vitesse dit déjà « au mieux 11, avec traînards »).
6. **`mru.hint` n'est pas une sixième astuce.** Le plan en faisait une astuce de première
   fois ; la décision du 20 novembre en fixe cinq au plus. Le geste de pose s'affiche donc
   sous le bouton « Déployer », pendant la pose seulement, et dans l'aide (« Radars et
   installations »).
7. **Textes jamais affichés : 38 clés, pas 17.** Le plan en comptait dix-sept. En cherchant
   toute clé de `fr.json` qu'aucun code ne lit, j'en trouve 38 (des libellés surtout), plus
   les deux à reprendre et `save.details.note`. Trois sont reprises comme prévu
   (`orders.alertHint` est le texte de la bulle « Au sol », `mru.hint`, `profile.window`),
   `save.details.note` est gardée, les 37 autres sont retirées. Liste plus bas.
8. **La leçon 2 dure 3,0 minutes à l'essai, pour « deux à trois ».** Sept gestes à douze
   secondes chacun en font déjà la moitié. Ses textes ont été resserrés de 209 à 171 mots.
9. **Bulle dans les Réglages : pas de texte « affiché ».** « Affichées » écrit le texte des
   bulles dans les fiches et sous le titre des pages. Dans les Réglages, il n'y a que les
   « ? » : c'est la décision 5 (« un « ? » par réglage »), et la page serait redevenue un mur
   de phrases.
10. **La note « Réglages de la partie en cours… » et « Les réglages s'appliquent tout de
    suite… » restent écrites** dans les Réglages : elles disent à qui la page s'applique,
    c'est un état de la page, pas un mode d'emploi.
11. **« En ocre : à transmettre à la relève de 16 h. »** Le plan disait « En ocre : transmis
    à la relève de 16 h ». La relecture a trouvé que « transmis » se lit comme déjà fait ;
    « à transmettre » reprend le mot de chaque étape de la liste. À toi de trancher.
12. **« Traînard : seul, sans escorte. »** reste la ligne du plan, sauf quand un groupe
    d'escorte l'a rejoint : la ligne nomme alors le groupe.
13. **Les bulles ont deux formes là où les gestes diffèrent** : en ordres par caps
    (Réaliste) on ne trace pas, il n'y a ni carré ni anneau. Le plan ne le prévoyait que
    pour la première phrase de « Route et étapes ».

## Tests existants modifiés

« Un test existant ne s'affaiblit jamais pour passer. » Voici chaque vérification existante
que j'ai dû changer, et pourquoi ; aucune n'a été retirée.

- Essai de fumée (lot 1) : six lignes, qui nourrissent quatre vérifications, lisaient la
  classe `.hint` et l'ancienne phrase ; elles lisent `.state-line` et la phrase d'état
  raccourcie par le plan. Elles vérifient la même chose : que la ligne est là, et, pour la
  vérification négative (« pas de « Sans autre ordre » quand un ordre est donné »), que la
  nouvelle phrase n'y est pas.
- Essai de fumée, étape « the help of the sheets (C8) » : réécrite pour la bulle, comme le
  plan le demande ; elle vérifie plus qu'avant (huit vérifications au lieu de trois).
- `tests/help.test.js`, premier test : l'aide n'est plus `help.sheet`, `help.air`… mais
  `help.rubrics` ; le test vérifie les rubriques (titre, ancre unique, paragraphes courts).
- `tests/keys.test.js` : trois cas ajoutés (« + » n'est pas une touche de vitesse) ; les cas
  existants, AZERTY compris, sont inchangés.
- `tests/help.test.js` et `tests/scenarios.test.js` : quatre leçons → cinq ; « trois à cinq
  minutes » reste exigé des quatre premières, la nouvelle doit annoncer deux à trois.
- Essai de fumée, tutoriel : « quatre leçons » → cinq ; la durée de la leçon 2 est vérifiée
  entre 2 et 3,5 minutes en première lecture.
- Le test « l'aide parle de la fiche telle qu'elle est (pas d'anciens onglets) » interdit
  les mots « onglet Ordres » dans l'aide. Mon premier texte de « Trains et stocks » les
  employait pour l'onglet Ordres d'une installation (qui existe). Je n'ai pas touché au
  test : j'ai récrit la phrase (« « Envoyer un train », dans la fiche d'un port ou d'un
  dépôt »).

## Relecture par un agent neuf, et corrections

Un agent sans mémoire du chantier a relu la branche (`496dc55`) : le code, les textes contre
les règles du jeu, la table de ce journal, les tests modifiés. Il n'a rien modifié. Verdict :
les contraintes sont tenues (`src/sim` intact, aucun test affaibli, rien de perdu « à part
les variantes en ordres par caps »), une régression bloquante et six défauts importants.
Tout ce qui suit est corrigé, sauf mention contraire.

| nº | Ce qu'il a trouvé | Ce qui est fait |
| --- | --- | --- |
| 1 | **Bloquant.** Le jeu ne démarrait plus quand le navigateur refuse son stockage (cookies bloqués) : `tips.js` lisait `localStorage` hors de son `try` | Lu dans le `try` ; un test avec un stockage qui lève une erreur |
| 2 | Un clic n'importe où sur la carte d'astuce ouvrait l'aide | Seuls ses deux boutons répondent ; vérifié à l'essai de fumée |
| 3 | La légende du profil de montée recouvrait son titre | La légende a sa ligne, sous le titre ; elle se resserre sur une fiche étroite |
| 4 | Le « ? » placé dans le `<label>` d'un réglage lui prenait sa liste (lecteur d'écran, clic sur le nom) | Le « ? » est à côté du label ; vérifié pour les cinq listes |
| 5 | En ordres par caps (Réaliste), plusieurs bulles parlaient de gestes qui n'existent pas alors (tracé tiré, carré, anneau) ; deux variantes « caps » de la 2.10 étaient perdues | Dix bulles ont deux formes (tracé, ordres par caps) ; l'astuce du port et l'infobulle d'« Appareiller » aussi ; un test interdit ces gestes dans toute bulle en ordres par caps |
| 6 | La touche « + », que l'aide annonce pour le zoom, passait le jeu à ×1 sur un clavier suisse (Maj + 1) | « + » n'est plus une touche de vitesse ; trois cas ajoutés à `tests/keys.test.js` |
| 7 | Fenêtre de 820 px ou moins : la carte d'astuce passait sous la fiche, ou devenait une colonne de 25 px | Elle se range au-dessus de la fiche ; vérifié à 800 × 600 |
| 8 | « Revoir les astuces » ne faisait pas revenir « Cliquez sur une unité… » si une fiche était ouverte | Seule l'ouverture d'une fiche compte, pas la fiche restée ouverte |
| 9 | Bulle : restée derrière une page qui s'ouvre seule ; « ? » redessiné sans son état ; deux « Stock minimum » confondus ; ne suivait pas le défilement | Une page qui s'ouvre ferme la bulle ; la bulle suit son « ? » d'un dessin à l'autre et au défilement, et s'en va avec lui ; chaque « ? » ouvre sa bulle |
| 10 | « Maj + double-clic dézoome » laisse une règle de longueur nulle | La phrase est retirée de l'aide (le geste reste, comme avant) |
| 11 | « En ocre : transmis à la relève de 16 h. » se lit comme déjà transmis | « En ocre : à transmettre à la relève de 16 h. » — voir « Écarts au plan », point 11 |
| 12 | « Traînard : seul, sans escorte. » faux quand un groupe l'a rejoint | La ligne dit alors « sous l'escorte de EG 2 » |
| 13 | La ligne de la table sur `unit.memberHint*` était trompeuse | Corrigée : la fiche d'un membre n'a pas de « ? », le reste est dans l'aide |
| 14 | Fiche en bas : une règle CSS visait `p.hint` et ne s'appliquait plus aux lignes d'état | Elle vise `p.state-line` et `p.warn-line` |
| 15 | Un départ programmé pendant une leçon faisait venir l'astuce dans la partie suivante | Aucune occasion n'est retenue pendant une leçon |
| 16 | Le premier lien vers une rubrique de « La fiche » arrivait 450 px trop bas (image pas encore dessinée) | La rubrique est ramenée en vue une fois l'image dessinée |
| 17 | Quatre inexactitudes de texte (`groundPlain`, « carré » dans l'Atlantique, la bulle « Mission » d'une patrouille, la règle du port pour un convoi) | Récrites ; la patrouille de Coastal Command a sa bulle (`missionCover`) |
| 18 | Leçon 2 : Espace relançait le temps, et la route à corriger s'envolait | Les étapes de geste gardent le temps arrêté et l'escadrille en main (`hold`) |
| 19 | « carré » ou « point » pour la même poignée ; une infobulle sans point final | « carré » pour la poignée, « point » pour le point de route ; point final ajouté |
| — | Liens de bulle faibles (`cards`, `setDev`, les bulles navales vers l'onglet Air) | Rubriques « Fiches techniques » et « Groupes de soutien » ; le mode développeur a son paragraphe |
| — | Restes : `sheetHelp.js`, `.help-folded`, `openBubbleKey`, `sec.convoyPort` employée pour un groupe | Retirés ; la clé s'appelle `sec.portSail` |
| — | Espace sur un « ? » mettait le jeu en pause | Espace presse le « ? » |

Laissé tel quel, et dit ici :

- **« bulle » a deux sens** dans les textes : la bulle d'un « ? » et la « bulle d'un port »
  (sa zone), qui existait avant. Voir « Questions », point 5.
- **Les bulles sont longues** : toutes tiennent en quatre phrases, mais plusieurs grâce aux
  « ; » et aux « : » (jusqu'à 130 mots pour la route d'un convoi). Avec « Aides des fiches :
  affichées », la fiche d'une escadrille au sol fait 948 px, contre 753 en 2.10.5, et celle
  d'un groupe d'escorte en mer 1 084 px contre 972 : ce mode écrit tout
  (`node tools/smoke/sheets.mjs --help shown`). Voir « Questions », point 1.
- **Entraînement repasse devant** au menu principal pour qui avait fait les quatre leçons :
  la cinquième lui reste à faire.
- Espace sur un autre bouton qui a le clavier (« Compris ») met toujours le jeu en pause :
  c'est le comportement d'avant, pour tous les boutons.

## Questions

1. **Longueur des bulles.** Tu les reliras dans la table plus bas. Si tu les veux plus
   courtes, dis-moi lesquelles : ce qui sort d'une bulle a déjà sa place dans la rubrique
   d'aide où mène son lien.
2. **Réglage « Aides des fiches » d'un joueur de la 2.10.** Tous prennent « Masquées », y
   compris celui qui avait choisi « Affichées » (rien ne le distinguait). Cela te va-t-il ?
3. **Le point sur le bouton « Aide »** tant que l'aide n'a jamais été ouverte : c'est ma façon
   de me servir de la note « aide lue », que le jeu écrivait sans la relire. Une proposition
   plus visible (une astuce au premier lancement) aurait fait une sixième astuce.
4. **La pose d'une station radar mobile** : le geste s'affiche sous « Déployer » pendant la
   pose, et non en astuce (cinq au plus). Veux-tu qu'elle remplace une des cinq ?
5. **« Bulle d'un port »** : veux-tu un autre mot (« zone », « abords ») maintenant que
   « bulle » désigne aussi celle du « ? » ?
6. **« En ocre : à transmettre à la relève de 16 h. »** au lieu de « transmis à la relève »
   (le mot du plan) : garde-t-on ma version ?
7. **La section « Convois » absente** quand il n'y a rien à rejoindre : en Réaliste, où
   « Rejoindre » n'est pas offert, elle n'apparaît que pour quitter un convoi. Préfères-tu
   une section toujours là, avec une ligne d'état « Aucun convoi en mer » ?

## Version 2.11.1

20 novembre 2026, après-midi. Florian a joué la 2.11.0 (« c'est vraiment plus lisible ») et
répondu aux sept questions ci-dessus. La demande de fusion nº 10 était déjà fusionnée dans
`main` (`ecd1416`) et sa branche supprimée sur GitHub : la branche `aide-en-jeu` repart donc
de `main`, et la 2.11.1 a sa propre demande de fusion.

### Les sept réponses

| nº | Question | Réponse de Florian | Ce qui change |
| --- | --- | --- | --- |
| 1 | Longueur des bulles | Correctes | Rien |
| 2 | Réglage « Aides des fiches » d'avant la 2.11.0 | Oui, tous passent à « Masquées » | Rien |
| 3 | Le point sur le bouton « Aide » | Gardé | Rien |
| 4 | La pose de la station radar mobile | Reste sous « Déployer », sans astuce | Rien |
| 5 | « Bulle d'un port » | « Abords », partout où le joueur lit ce mot | Quatre phrases (voir plus bas) |
| 6 | « À transmettre à la relève » | Ma version reste | Rien |
| 7 | Section « Convois » | Reste absente quand elle est vide | Rien |

Le reste de la liste « laissé tel quel » ne change pas, sauf deux points : « bulle » n'a plus
qu'un sens (réponse 5), et la touche Espace (plus bas).

### « Abords » au lieu de « bulle »

« Bulle » ne désigne plus que celle d'un « ? ». Les quatre phrases où le joueur lisait
« la bulle d'un port » ou « d'un aérodrome », toutes dans `data/i18n/fr.json` :

| Où | Avant | Après |
| --- | --- | --- |
| Bulle « Convois » d'un groupe d'escorte (`sheetHelp.convoys`) | Une route qui finit dans la bulle d'un port y entre. | Une route qui finit aux abords d'un port y entre. |
| Aide, « Tracés et ordres sur la carte », 1re phrase | … celui d'un groupe d'escorte qui finit dans la bulle d'un port y entre. | … qui finit aux abords d'un port y entre. |
| Aide, « Tracés et ordres sur la carte », « La fin du tracé » | … se poser si le tracé finit dans la bulle d'un aérodrome | … si le tracé finit aux abords d'un aérodrome |
| Aide, « Chasse aux U-Boote » | … un tracé qui finit dans la bulle d'un port y entre. | … qui finit aux abords d'un port y entre. |

Aucun autre fichier de données ne porte ce mot. Dans le code, les noms anglais ne changent
pas. Le README disait encore « bulle d'un port » à deux endroits : corrigé.

À savoir : le jeu a maintenant deux mots voisins pour deux zones. Les **abords** d'un port
sont le cercle tireté de 15 km où un tracé « entre au port ». Les **approches** des ports
sont les 80 km des eaux suivies du silence radio. Aucun texte ne les confond, mais rien ne
dit au joueur que les abords sont ce cercle.

### Une astuce ne survit pas à son occasion

Vu en jouant : « Au port : la sortie » restait affichée une fois le groupe en mer, et
retenait « Silence radio ». Une astuce restait en effet sur la carte jusqu'à « Compris »,
quoi qu'il arrive.

- À chaque image, l'astuce affichée revérifie son occasion (`src/ui/tips.js`,
  `updateTips`). Si elle n'est plus là, l'astuce quitte la carte **sans compter comme
  vue** : rien n'est écrit dans le navigateur, elle reviendra avec son occasion.
- La carte est libre aussitôt : la première astuce pas encore vue dont l'occasion est là la
  prend, sans le silence de vingt secondes, qui ne suit que « Compris ».
- Les occasions, inchangées : une unité qui se déplace en main (« Tracer et corriger »), un
  point de route choisi, un groupe d'escorte en main au port, un navire en main sous silence
  radio en haute mer.
- « Programmer un départ » naît d'un ordre et non d'un état : son occasion dure tant que
  l'unité qui était en main à l'ordre le reste. Lâchée, l'astuce s'en va ; le prochain
  départ programmé la ramène.
- Le texte de l'astuce suit ce qui est en main (le point d'un navire après celui d'une
  escadrille).

Ce que je n'ai pas changé : une astuce affichée dont l'occasion tient toujours garde la
carte, même si une autre, mieux placée dans la liste, devient possible. Une seule à la fois,
et pas de carte qui change sous les yeux. Deux conséquences, trouvées à la relecture :

- **Dans un navigateur qui n'a encore vu aucune astuce**, le groupe qui appareille reçoit
  d'abord « Tracer et corriger » (l'astuce de toute première fiche convient à un groupe en
  mer), et elle garde la carte jusqu'à « Compris ». « Silence radio » ne vient qu'ensuite,
  vingt secondes après. Le cas que tu as vu est corrigé : « Au port : la sortie » ne reste
  plus. Mais « Silence radio » peut encore attendre derrière une autre astuce qui, elle,
  tombe juste. Un test fixe ce comportement ; voir « Questions », plus bas.
- **« Programmer un départ »** peut ne jamais s'afficher pour un départ donné : si une autre
  astuce tient la carte au moment de l'ordre et que l'unité est lâchée avant qu'elle se
  libère, l'occasion est passée. Le prochain départ programmé la ramène. Programmé depuis la
  page Effectifs sans rien en main, le départ garde son astuce jusqu'au premier clic sur
  une unité.

Tests ajoutés (`tests/tips.test.js`, trois) : le groupe au port prend la mer, « Au port : la
sortie » s'en va sans être notée et « Silence radio » prend la carte ; l'unité lâchée, la
carte se range ; reprise, l'astuce revient tout de suite ; « Compris » compte toujours et
demande toujours vingt secondes ; le point qui n'est plus choisi ; le départ programmé et son
unité ; le navigateur neuf, où « Tracer et corriger » passe avant « Silence radio ». À l'essai de fumée : le même groupe, sorti du port jusqu'à la haute mer (capture
`tip-silence`), puis lâché et repris.

### Espace sur un bouton qui a le clavier

Espace est la touche de pause. Sur un bouton qui a le clavier, elle actionne maintenant le
bouton, sans toucher à l'horloge : « Compris », un « ? », une vitesse, le titre d'une section
repliée, tous les boutons (`spacePressesControl`, dans `src/ui/keys.js`, lue par le
gestionnaire de touches de `src/ui/input.js`). Le cas particulier du « ? », ajouté à la
2.11.0 dans `src/ui/helpBubble.js`, est retiré : la règle générale couvre le « ? » et la
bulle qu'il ouvre, qui prend le focus (un second appui sur Espace n'y fait rien, comme à la
2.11.0).

**« Avoir le clavier »** : avoir le focus, quand le focus a bougé pour la dernière fois au
clavier (Tab ou Maj + Tab), et non d'un clic. Un bouton cliqué à la souris garde le focus du
navigateur, mais Espace y reste la pause : sinon, cliquer « ×10 » puis appuyer sur Espace
n'arrêterait plus le jeu. Le jeu note donc lui-même comment le focus a bougé. Je n'ai pas pu
m'appuyer sur `:focus-visible` du navigateur : mesuré dans Chrome, il passe à « clavier »
dès la première touche pressée après un clic, Espace comprise.

Conséquence à connaître : la note vaut pour toute la page, pas bouton par bouton. « Aide »
cliqué à la souris, Tab dans l'aide, Échap : le navigateur rend le focus à « Aide », son
anneau est visible, et Espace le presse. Qui joue au clavier seul met en pause par le
bouton « Pause », le premier dans l'ordre de Tab, ou par Espace quand aucun bouton n'a le
focus.

**Espace tenue enfoncée** ne fait plus qu'une pause. Avant, chaque répétition de la touche
basculait l'horloge : une seconde et demie tenue laissait filer une demi-minute de jeu
(mesuré à la relecture, sur la 2.11.0 comme sur la 2.11.1).

Ce qui ne change pas : dans un message ou une page (une fenêtre ouverte) et au menu
principal, les touches du jeu ne répondaient déjà pas, et Espace y actionnait déjà le
bouton ; dans un champ de saisie, Espace écrit un espace.

Tests ajoutés (`tests/keys.test.js`, quatre) : un bouton, un titre de section ou la bulle
d'un « ? » atteints au clavier ; partout ailleurs la pause (bouton cliqué, bouton désactivé,
carte, lien) ; Tab donne le clavier, un clic le reprend, Tab avec Ctrl, Alt ou Meta ne
compte pas ; Espace tenue. À l'essai de fumée : Tab jusqu'à « Compris » puis Espace
(l'astuce est notée, l'horloge n'a pas bougé) ; Tab jusqu'à un « ? » puis Espace deux fois
(sa bulle s'ouvre, l'horloge ne bouge pas) ; « ×10 » cliqué à la souris puis Espace deux
fois (pause, puis reprise) ; Espace tenue (une seule pause).

### Relecture par un agent neuf (2.11.1)

Un agent sans mémoire du chantier a relu le commit `c9ff615`, sans rien modifier : les
tests, le lint, la construction et l'essai de fumée entier rejoués, puis ses propres essais
dans la page. Rien de bloquant, deux points importants, sept mineurs.

| Gravité | Ce qu'il a trouvé | Ce qui est fait |
| --- | --- | --- |
| Important | Navigateur neuf : le groupe qui appareille reçoit « Tracer et corriger », qui retient « Silence radio » en haute mer. Mes tests ne le voyaient pas | Laissé ainsi (une seule astuce à la fois, pas de carte qui change sous les yeux), écrit ici et dans le README, fixé par un test. C'est ta question 1 |
| Important | Tab jusqu'à un « ? », Espace, Espace : le second appui basculait la pause (la bulle a pris le focus). À la 2.11.0 il ne faisait rien | Corrigé : la bulle ouverte au clavier garde Espace. Second appui ajouté à l'essai de fumée |
| Mineur | « Programmer un départ » depuis la page Effectifs sans rien en main ; occasion perdue pendant les vingt secondes de silence | Laissé, et écrit plus haut |
| Mineur | La note « clavier ou souris » vaut pour toute la page : après Tab dans une page ouverte à la souris, Espace presse le bouton qui retrouve le focus | Laissé (son anneau est visible) ; la définition est corrigée ici et dans le README |
| Mineur | Tab avec Ctrl, Alt ou Meta comptait comme « clavier » | Ignoré désormais, avec un test |
| Mineur | Espace tenue basculait la pause à chaque répétition (déjà à la 2.11.0) | Corrigé, avec un test et une vérification à l'essai de fumée |
| Mineur | Après Espace sur un bouton de fiche atteint au clavier, le redessin de la fiche fait perdre le focus | Laissé : c'était déjà le cas avant, et avec Entrée aussi |
| Mineur | Le README disait encore « bulle d'un port » (deux endroits) | Corrigé |
| Mineur | « Abords » (15 km) et « approches » (80 km) : deux mots voisins | Écrit plus haut ; rien de changé |
| Mineur | Une phrase inexacte de ce journal (« sauf la touche Espace ») | Corrigée |

Il a aussi vérifié, sans rien trouver : aucun test ni contrôle retiré ou affaibli, les deux
nouveaux tests d'astuces échouent bien sur l'ancien code, `src/sim` intact, 187 680 états
balayés sans erreur dans les occasions des astuces, pas de clignotement de la carte,
`:focus-visible` qui se comporte comme je l'ai écrit. Il n'a pas vérifié Firefox, Edge ni un
écran tactile.

### Questions (2.11.1)

1. **Une astuce plus précise doit-elle prendre la carte à une astuce plus générale ?**
   Aujourd'hui non : « Tracer et corriger », affichée pour un groupe en mer, garde la carte
   quand le silence radio commence, jusqu'à « Compris ». Je peux laisser « Silence radio »,
   « Un point choisi » et « Au port : la sortie » la remplacer. La carte changerait alors
   sous les yeux du joueur, et un test de la 2.11.0 (« une seule à la fois ») dit l'inverse.
2. **« Abords »** : veux-tu qu'une phrase dise que ce sont les 15 km du cercle tireté ?

### Vérifications

- `npm test` : 481 tests, tous verts (474 à la 2.11.0). Aucun test existant n'est modifié.
- `npm run lint` : propre. `npm run build` : `dist/index.html` à jour.
- Essai de fumée entier : 350 vérifications, toutes vertes (343 à la 2.11.0).
- `src/sim` n'est pas touché : ni singe, ni joueur automatique.
- Vérifié dans Chrome sans écran seulement. Pas dans Firefox : la règle ne dépend pas du
  navigateur, mais je ne l'y ai pas essayée.

## Version 2.12.1 : les abords d'un port

26 novembre 2026. Florian a répondu aux deux questions de la 2.11.1.

| Question | Réponse de Florian | Ce qui est fait |
| --- | --- | --- |
| 1. Une astuce plus précise doit-elle prendre la carte à une plus générale ? | Non : une astuce ne remplace pas celle qui est affichée | Rien ne change : c'est le comportement de la 2.11.1 |
| 2. Une phrase qui dise que les abords d'un port sont son cercle de 15 km ? | Oui | Fait, ci-dessous |

### La phrase

- **Rubrique « Tracés et ordres sur la carte »** (`sheet:traces`), premier paragraphe, juste
  après la phrase où le mot paraît : « Les abords d'un port sont son cercle en tirets de
  15 km de rayon, marqué « entrée au port » sur la carte quand un navire est choisi ; de
  trop loin, la carte ne le dessine pas. »
- **Les deux autres endroits où le joueur lit le mot** renvoient à ce cercle, sans chiffre :
  « aux abords d'un port (son cercle en tirets sur la carte) ». Ce sont la rubrique
  « Chasse aux U-Boote » (`sea:chasse`) et la bulle « Convois » d'un groupe d'escorte. Tu
  demandais une phrase ; ces deux parenthèses s'y ajoutent, parce que le lien de la bulle
  mène à « Rejoindre un convoi », qui ne définit pas le mot.
- **Pourquoi sans chiffre** : chacun de ces deux textes a déjà un autre « 15 km » (une
  chasse de « 30 min et 15 km au plus » ; le groupe qui prend station « à moins de 15 km
  d'un convoi »). Le même nombre deux fois, pour deux choses, aurait prêté à confusion.
- **Les approches des ports gardent leurs 80 km**, dits dans la rubrique « Le rythme des
  quarts » de l'onglet « Temps et alertes ». Les deux mots ont maintenant chacun leur
  distance dans l'aide.
- Les deux nombres viennent de `data/rules.json` (`navigation.portBubbleKm`,
  `seaComms.portKm`). Un test lit la phrase et la compare aux règles : si une règle change,
  le test tombe et rappelle de corriger l'aide. Il tombe aussi si un nouveau texte parle
  des « abords d'un port » sans renvoyer au cercle.

### Quand le cercle se voit

Lu dans `src/render/scene.js` (`drawPortBubbles`) :

- le cercle est dessiné quand un convoi, un groupe d'escorte ou un groupe de soutien est
  choisi (et toujours avec les ordres par caps), autour des ports qui acceptent ce navire :
  Liverpool et la Clyde pour un groupe ou un convoi océanique, Southampton pour un convoi
  côtier ;
- il n'est pas dessiné quand ses 15 km font moins de 6 pixels, et son nom n'est écrit qu'à
  partir de 14 pixels.

Mesuré ensuite dans `dist/index.html` (Chrome sans écran, un navire choisi, sa fiche
ouverte) : la taille des 15 km à l'écran, dans chaque vue.

| Vue | Fenêtre de 1 280 × 720 | 1 440 × 900 | 1 920 × 1 080 | 2 560 × 1 440 |
| --- | --- | --- | --- | --- |
| Atlantique (touche A) | 1,7 px : rien | 2,1 px : rien | 2,9 px : rien | 4,6 px : rien |
| Grande-Bretagne (L), à Kanalkampf | 10,9 px : cercle sans nom | 14,6 px : cercle et nom | 19,9 px : cercle et nom | 27,4 px : cercle et nom |
| Angleterre (G), à Kanalkampf | 14,6 px : cercle et nom | 19,5 px : cercle et nom | 34,1 px : cercle et nom | 53,5 px : cercle et nom |

« Hiver dans l'Atlantique » n'offre que la vue Atlantique (L et G n'y changent rien) : le
cercle n'y paraît qu'en rapprochant la carte, de deux à quatre fois selon la fenêtre.
D'où la fin de la phrase, « de trop loin, la carte ne le dessine pas ».

### Relecture par un agent neuf

Un agent sans mémoire du chantier a relu le commit, sans rien modifier. Rien de bloquant.

| Gravité | Ce qu'il a trouvé | Ce qui est fait |
| --- | --- | --- |
| Important | Le README disait que l'essai de fumée lisait la phrase « dans la page construite », alors que la vérification tournait sur la version de développement | Une vérification de plus lit la phrase dans l'aide de `dist/index.html` ; le README dit les deux |
| Mineur | La phrase taisait la condition de zoom : dans la vue Atlantique, le joueur qui choisit un groupe ne voit aucun cercle | « de trop loin, la carte ne le dessine pas » ajouté ; mesuré ensuite dans la page (tableau ci-dessus) |
| Mineur | La raison donnée pour laisser la bulle « Convois » (un autre « 15 km ») valait aussi pour « Chasse aux U-Boote », qui a le sien | Les deux textes renvoient au cercle, sans chiffre |
| Mineur | Le test acceptait « 15 km de rayon » même si la règle passait à 5 ; l'essai de fumée comparait à un 15 écrit en dur | Le test lit « de 15 km de rayon » en entier ; l'essai de fumée compare au chiffre des règles de la page |
| Mineur | « Florian a joué la 2.12.0 » : ses mots sont « j'ai testé » | Corrigé dans `docs/journal-quarts.md` |

Relevé par la relecture, hors de cette demande, et laissé tel quel :

- **« Aux abords d'un aérodrome »** (même rubrique) reste sans définition : c'est un cercle
  en tirets de 12 km, sans nom sur la carte (question 1).
- **Le tracé d'un convoi qui finit dans le cercle entre au port**, même avec un ordre de
  fin, qui tombe alors. La rubrique « Fin de route d'un convoi » ne le dit pas.
- « Silence radio » et la bulle « Communications en mer » disent « approches des ports »
  sans les 80 km ; seule « Le rythme des quarts » les donne. Rien ne se contredit.

### Vérifications

- `npm test` : 502 tests verts (501 à la 2.12.0). Aucun test existant n'est modifié.
- `npm run lint` : propre. `npm run build` : `dist/index.html` reconstruit.
- `npm run smoke`, en entier : 366 vérifications vertes (364 à la 2.12.0). Les deux
  nouvelles lisent la phrase dans l'aide du jeu, puis dans celle de `dist/index.html`.
- Ni singe ni joueur automatique : `src/sim`, `data/scenarios` et `data/rules.json` ne sont
  pas touchés (`git diff origin/main --stat` sur ces chemins est vide).
- GitHub rejoue les tests, le lint, la construction et l'essai de fumée à chaque envoi.
- Vérifié dans Chrome sans écran seulement, pas dans Firefox ni Edge.

### Questions

1. **« Aux abords d'un aérodrome »** : veux-tu la même phrase pour lui ? C'est un cercle en
   tirets de 12 km, sans nom sur la carte ; un tracé d'escadrille qui finit dedans peut
   finir par un atterrissage.

## Version 2.12.2 : les abords d'un aérodrome

26 novembre 2026, soir. Florian a répondu aux trois questions du compte rendu de la 2.12.1
(`claude/compte-rendu-quarts.md`, fichier du projet). Ses mots : « 1) les aérodrome aussi.
Ou circuit d'approche. Qu'est ce qui est aéronautique ? Sans devoir recontroler tout le jeu
et chaque document ? 2) oui on ajoute. 3) oui ».

| Question | Ce qui est fait |
| --- | --- |
| 1. La même phrase pour les abords d'un aérodrome ? | La phrase est ajoutée. Le mot reste « abords » : voir « Quel mot est aéronautique » |
| 2. Dire, dans « Fin de route d'un convoi », qu'un tracé qui finit dans le cercle d'un port y entre même avec un ordre de fin ? | Fait, en un paragraphe, parce que la règle a trois cas |
| 3. Porter la décision du 26 novembre sur les arrêts de l'Atlantique dans les deux fichiers du projet ? | Pas fait : voir « Les fichiers du projet » |

### Quel mot est aéronautique

- **« Abords d'un aérodrome » est le mot des textes aéronautiques français** pour ce qui
  entoure un terrain. La réglementation de la circulation aérienne a un chapitre sur les
  séparations « aux abords des aérodromes ». Selon aeroVFR, le règlement européen des
  règles de l'air demande, de nuit, un plan de vol dès que le vol quitte « les abords d'un
  aérodrome ».
- **Le circuit d'aérodrome** (ou tour de piste, ou circuit de piste) est autre chose : le
  trajet qu'un avion suit aux abords de l'aérodrome pour se poser, avec ses branches (vent
  traversier, vent arrière…). C'est un trajet autour de la piste, pas une zone.
- **« Circuit d'approche »** n'apparaît dans aucune de ces sources.
- **Dans le jeu**, le cercle de 12 km est la zone où un tracé peut finir par un
  atterrissage : ce sont bien les abords. Le jeu ne dessine aucun circuit.
- **Une coïncidence** : selon aeroVFR, la pratique française compte 6,5 milles nautiques,
  soit 12 km, pour un vol de nuit « aux abords d'un aérodrome ». C'est le chiffre du jeu.

Le mot ne change donc pas, et il n'y a rien à renommer. Contrôlé par recherche, sans
relire le jeu :

| Où | « abords d'un aérodrome » | « circuit » |
| --- | --- | --- |
| Textes du jeu (`data/i18n/fr.json`) | deux fois, dans le seul paragraphe qui le définit | jamais |
| Leçons (`data/tutorial.json`), images de l'aide (`data/help`) | jamais | jamais |
| `README.md` | les nouveautés de la 2.11.1 et de la 2.12.2, la liste des tests | les nouveautés de la 2.12.2 |
| Journaux du dépôt (`docs/`) | ce journal seulement (2.11.1, 2.12.1, 2.12.2) | cette section seulement |
| Documents du projet (recherche dans le projet) | les comptes rendus de l'aide et des quarts | jamais |

« Bulle d'un aérodrome », le mot d'avant la 2.11.1, ne reste que dans l'historique de ce
journal. Un test refuse tout nouvel emploi du mot (« abords d'un aérodrome », « de
l'aérodrome », « des aérodromes ») hors du paragraphe qui le définit.

Sources, lues par la recherche le 26 novembre 2026 (extraits, pas les textes entiers) :

- [Arrêté du 12 juillet 2019, procédures générales de circulation aérienne (SIA)](https://www.sia.aviation-civile.gouv.fr/pub/media/reglementation/file/r/d/rda_ta_gen_061.pdf) :
  le circuit d'aérodrome et ses positions.
- [Annexe RCA 3 consolidée (ministère chargé des transports)](https://www.ecologie.gouv.fr/sites/default/files/documents/Annexe%20consolid%C3%A9e%20RCA3%20maj%20SERA%20v0.44_clean.pdf) :
  un titre « aux abords des aérodromes ».
- [Les aérodromes, cahier du BIA (CIRAS de Nancy-Metz)](https://sites.ac-nancy-metz.fr/ciras/cahierdubia/NRS_laerodrome/aerodromes.html) :
  le circuit de piste, trajet suivi « aux abords d'un aérodrome » pour atterrir.
- [Les règles de l'air à la mode européenne, aeroVFR, 2014](https://aerovfr.com/2014/10/les-regles-de-lair-a-la-mode-europeenne) :
  le plan de vol hors des « abords d'un aérodrome », et les 6,5 milles nautiques.

Ce sont des sources de vocabulaire, d'aujourd'hui. Je n'ai pas lu le règlement européen
lui-même, ni cherché l'usage de la RAF en 1940 : le jeu est écrit en français. Elles ne
vont pas dans `claude/sources.md`, qui est la liste des dates, des unités et de leurs
capacités.

### La phrase

- **Rubrique « Tracés et ordres sur la carte »** (`sheet:traces`), paragraphe « La fin du
  tracé », juste après l'endroit où le mot paraît : « Les abords d'un aérodrome sont son
  cercle en tirets de 12 km de rayon, sans légende, montré quand une escadrille est choisie
  (pas pendant son ravitaillement) ; de trop loin, la carte ne le dessine pas. »
- Le même paragraphe disait déjà ce que le cercle permet : « se poser si le tracé finit aux
  abords d'un aérodrome ». Ce n'est pas automatique, à la différence d'un port :
  l'escadrille orbite au bout de son tracé, et « Se poser à… » se choisit dans sa fiche,
  section « Route et étapes ».
- Les 12 km viennent de `data/rules.json` (`squadron.landBubbleKm`). Un test compare la
  phrase à la règle.

Lu dans `src/render/scene.js` (`drawAirfieldBubbles`, `drawRouteEditor`) :

- le cercle est dessiné autour de chaque aérodrome quand une escadrille est choisie et
  qu'elle est prête (quel que soit son état d'alerte), au décollage, en vol, au combat ou
  sur le retour ; pas pendant son ravitaillement ; une big wing compte par son chef ;
- tracer depuis un aérodrome sans escadrille choisie ne le montre pas ;
- il n'est pas dessiné quand ses 12 km font moins de 7 pixels ; aucune légende n'est écrite.

Mesuré dans `dist/index.html` (Chrome sans écran, une escadrille prête choisie, sa fiche
ouverte) :

| Vue | Fenêtre de 1 280 × 720 | 1 440 × 900 | 1 920 × 1 080 | 2 560 × 1 440 |
| --- | --- | --- | --- | --- |
| Atlantique (touche A) | 1,4 px : rien | 1,6 px : rien | 2,4 px : rien | 3,7 px : rien |
| Grande-Bretagne (L), à Kanalkampf | 8,8 px : cercle | 11,7 px : cercle | 15,9 px : cercle | 21,9 px : cercle |
| Angleterre (G), à Kanalkampf | 11,7 px : cercle | 15,6 px : cercle | 27,3 px : cercle | 42,8 px : cercle |

### Fin de route d'un convoi

La rubrique (`sea:fin-de-route`) a un quatrième paragraphe :

> Un tracé qui finit aux abords d'un port (son cercle en tirets sur la carte) y entre ; si
> le convoi avait déjà reçu un ordre de fin, cet ordre est abandonné. Un ordre donné après
> ce tracé reprend la main, et le convoi n'entre plus au port. Sous silence radio, un ordre
> de fin parti à la même relève que le tracé s'applique après lui.

Ma question disait seulement « y entre, même avec un ordre de fin, qui tombe alors ». La
relecture a montré que ce n'est vrai que dans un sens. Mesuré sur « Hiver dans
l'Atlantique », avec un tracé qui finit à 4,4 km de la Clyde :

| Communications | Ce que le joueur fait | Ce que fait le convoi |
| --- | --- | --- |
| En direct ou par radio | le tracé seul | il entre à la Clyde |
| En direct | l'ordre « S'arrêter », puis le tracé | il entre à la Clyde ; l'ordre est abandonné |
| En direct | le tracé, puis l'ordre | il n'entre plus : l'ordre reste, la route s'arrête à l'entrée du chenal |
| Par radio | l'ordre à une relève, le tracé au quart suivant | il entre à la Clyde ; l'ordre est abandonné |
| Par radio | l'ordre et le tracé dans le même quart, dans un sens ou dans l'autre | il n'entre plus : l'ordre reste, la route s'arrête à l'entrée du chenal |

- Rien ne change dans la simulation. Ces règles datent de la 2.10.5 et
  `tests/convoyend.test.js` les tient déjà (« the order goes with what it was the end of »,
  « a line the game took into port can be told to end otherwise », « by radio the order
  waits for the relief »). Par radio, c'est voulu : `src/sim/comms.js` lit l'ordre de fin
  d'une relève après les routes de cette relève.
- La règle vaut pour un tracé, pas pour des étapes au cap : des étapes qui finissent dans le
  cercle n'entrent pas au port.
- Le paragraphe dit aussi le cas sans ordre, que la rubrique taisait : un tracé qui finit
  dans le cercle entre au port, même s'il ne passe pas par l'entrée d'un chenal.
- La bulle « Route et étapes » d'un convoi ne change pas : elle a déjà ses quatre phrases.

### Les fichiers du projet

La décision à porter est la réponse 1 de Florian sur les quarts
(`docs/journal-quarts.md`, « Version 2.12.1 ») : l'Atlantique garde ses alertes en direct
près de nous, et ses arrêts dépassent la cible de 30 à 60, ce qui est accepté. Elle
remplace deux lignes de `claude/decisions-audit-m2.md`, et complète la ligne « Quarts et
navires » de `claude/cahier-des-charges.md`.

Ce n'est pas fait, pour trois raisons.

- **Ces deux fichiers sont des copies.** Chacun renvoie à un document en ligne de Florian.
  Le premier dit : « En cas d'écart, le document en ligne fait foi. » Le second se présente
  comme la copie, au 26 novembre, de sa « version de référence modifiable ».
- **Une ligne changée dans la copie seule serait perdue** à la prochaine copie.
- **Je ne peux pas corriger une ligne d'un fichier du projet** : je dois le renvoyer en
  entier, donc retaper 40 000 signes de chaque document, au risque d'en altérer un chiffre.

La décision est déjà notée dans le projet, dans `claude/compte-rendu-quarts.md`. Je propose
de modifier les deux documents en ligne, deux lignes chacun, si Florian le veut : ce sont
ses documents (question 1). Le texte proposé est dans le compte rendu.

### Relecture par un agent neuf

Un agent sans mémoire du chantier a relu le commit, sans rien modifier. Rien de bloquant,
deux points importants, onze mineurs.

| Gravité | Ce qu'il a trouvé | Ce qui est fait |
| --- | --- | --- |
| Important | « Y entre, et l'ordre tombe » n'était vrai que si l'ordre précède le tracé. Un ordre donné après, ou parti par radio dans le même quart, reste, et le convoi n'entre plus | Le paragraphe dit les trois cas ; les mesures sont refaites (tableau ci-dessus) |
| Important | En insérant le nouveau test, j'avais déplacé la fin du test de la 2.12.1 : la vérification « 15 km n'est pas 80 km » comparait les 12 km de l'aérodrome | Les trois lignes sont revenues à leur place ; le test de la 2.12.1 est de nouveau entier |
| Mineur | « Sans nom » se lisait mal : un aérodrome a son nom sur la carte | « sans légende » |
| Mineur | « Prête ou en vol » : avec la fatigue, une escadrille « Au repos » montre aussi le cercle ; en ravitaillement, non | « quand une escadrille est choisie (pas pendant son ravitaillement) » |
| Mineur | « L'ordre tombe » peut se lire « l'ordre est donné » | « cet ordre est abandonné » |
| Mineur | Le README attribuait le mot aux règles de l'air, et ce journal au règlement européen, au-delà de ce que disent les sources ; « circuit d'approche n'est pas le terme en usage » ne se prouve pas | Reformulé : textes aéronautiques français, « selon aeroVFR », « n'apparaît dans aucune de ces sources » |
| Mineur | Le tableau de recherche comptait mal (deux emplois dans `fr.json`, la liste des tests du README, les journaux) | Corrigé |
| Mineur | Le test du mot ne refusait que « abords d'un aérodrome » ; il interdisait aussi de donner un jour le même rayon aux deux cercles | Il refuse les autres formes ; l'interdiction est retirée |
| Mineur | Le README annonçait trois réponses et n'en rapportait que deux | La troisième y est, avec sa raison |
| Mineur | Cette section était peu claire pour qui n'y était pas (quelle décision, quel outil, qui modifie) | Réécrite |

Laissé tel quel, et posé à Florian :

- **Un ordre de fin donné après un tracé qui entrait au port** arrête le convoi à l'entrée
  du chenal, et non au bout du tracé dessiné : dans la mesure, à 220 km de la Clyde. La fin
  du tracé avait été remplacée par le chenal (question 2).
- **Le cercle dessiné d'un aérodrome est un rond**, alors que la zone se mesure en vraie
  distance : d'est en ouest, elle dépasse le dessin d'environ 3 % près de Londres et 16 % à
  Oban (calcul de la relecture). Le cercle d'un port, lui, est dessiné en ellipse
  (question 3).

### Vérifications

- `npm test` : 504 tests verts (502 à la 2.12.1). Deux tests de plus. Celui de la 2.12.1
  sur les abords d'un port est modifié, sans être affaibli : il compte un emploi de plus du
  mot (trois au lieu de deux), tous tenus de renvoyer au cercle.
- `npm run lint` : propre. `npm run build` : `dist/index.html` reconstruit.
- `npm run smoke`, en entier : 367 vérifications vertes (366 à la 2.12.1). La nouvelle lit
  les deux phrases dans l'aide du jeu ; celle de `dist/index.html` lit aussi la phrase de
  l'aérodrome.
- Ni singe ni joueur automatique : `src/sim`, `data/scenarios` et `data/rules.json` ne sont
  pas touchés.
- GitHub rejoue les tests, le lint, la construction et l'essai de fumée à chaque envoi.
- Vérifié dans Chrome sans écran seulement, pas dans Firefox ni Edge.

### Questions

1. **Les deux documents en ligne** (cahier des charges, décisions de l'audit) : veux-tu que
   j'y porte moi-même ta décision sur les arrêts de l'Atlantique, deux lignes chacun ? Tu
   peux aussi les coller toi-même : le texte est dans le compte rendu.
2. **Un ordre de fin donné après un tracé qui entrait au port** : le convoi s'arrête à
   l'entrée du chenal, pas au bout de ton tracé. Veux-tu qu'il aille au bout du tracé
   dessiné ? C'est un changement de la simulation.
3. **Le cercle d'un aérodrome** est dessiné rond, un peu plus étroit que la zone réelle
   d'est en ouest. Veux-tu que je le dessine en ellipse, comme celui d'un port ?

## Version 2.12.3 : un tracé qui finit au port

28 novembre 2026. Florian a répondu aux trois questions du compte rendu de la 2.12.2. Ses
mots : « Question 1, tu peux modifier toi, 2 si le tracé fini au port, l'ordre de fin
devient rentrer au port en question, sauf si je mets autre chose manuellement, comme un
autre port par exemple, ou la couverture d'un autre convoi. 3 oui ellipse ».

| Question | Ce qui est fait |
| --- | --- |
| 1. Porter dans les deux documents en ligne la décision du 26 novembre sur les arrêts de l'Atlantique ? | Fait : voir « Les deux documents en ligne » |
| 2. Un ordre de fin et un tracé qui entre au port | Florian donne la règle. Elle est appliquée au convoi et au groupe d'escorte : voir « La règle » |
| 3. Le cercle d'un aérodrome en ellipse ? | Fait : voir « L'ellipse » |

Cette version touche la simulation (`src/sim`) : le singe et le joueur automatique ont
tourné. La relecture a trouvé deux défauts bloquants ; la version décrite ici est celle
d'après les corrections.

### La règle

Un tracé qui finit aux abords d'un port a ce port pour fin de route, quoi qu'on ait dit au
navire avant. Un autre ordre de fin, donné ensuite à la main, prend sa place. C'est le
dernier donné qui compte, en direct comme par radio.

### Pour un convoi

Une seule ligne du tableau de la 2.12.2 change : par radio, dans le même quart, l'ordre
puis le tracé. Mesuré sur « Hiver dans l'Atlantique », tracé qui finit à 4,4 km de la
Clyde :

| Communications | Ce que le joueur fait | Ce que fait le convoi |
| --- | --- | --- |
| En direct ou par radio | le tracé seul | il entre à la Clyde |
| En direct | l'ordre « S'arrêter », puis le tracé | il entre à la Clyde ; l'ordre est abandonné |
| En direct | le tracé, puis l'ordre | il n'entre plus : l'ordre reste |
| Par radio | l'ordre à une relève, le tracé au quart suivant | il entre à la Clyde ; l'ordre est abandonné |
| Par radio | l'ordre, puis le tracé, dans le même quart | **il entre à la Clyde ; l'ordre est abandonné** (avant : l'ordre restait) |
| Par radio | le tracé, puis l'ordre, dans le même quart | il n'entre plus : l'ordre reste |

- **Ce qui ne change pas** : un ordre de fin donné après un tracé qui entrait au port fait
  suivre ce tracé sans le chenal (dans la mesure, la route s'arrête à l'entrée du chenal, à
  221 km de la Clyde). C'est ce qu'il faut pour « un autre port » : le convoi prend le
  chenal de l'autre port depuis le large. La question 2 de la 2.12.2 proposait de le faire
  aller « au bout du tracé dessiné » : la réponse de Florian ne le demande pas.
- La rubrique « Fin de route d'un convoi » (`sea:fin-de-route`), quatrième paragraphe :

> Un tracé qui finit aux abords d'un port (son cercle en tirets sur la carte) y entre : la
> fin de route devient l'entrée dans ce port, et un ordre de fin donné avant est abandonné.
> Un autre ordre de fin, donné ensuite, prend sa place : le convoi suit son tracé sans le
> chenal, comme ci-dessus, puis exécute cet ordre. En direct comme par radio, c'est le
> dernier donné qui compte.

### Par radio et au projecteur

`src/sim/comms.js`, `sendOrder`. Depuis la 2.10.5, un ordre de fin qui attend la relève
passe après les routes de la même relève : il est la fin de la route envoyée avec lui.
C'est toujours vrai, avec quatre règles de plus.

- **L'ordre, puis un tracé qui finit dans le cercle d'un port** : l'ordre est retiré. La
  liste « Ordres en route » de la fiche ne montre plus que le tracé.
- **Le tracé, puis l'ordre, puis un point du tracé déplacé** avant la relève : l'ordre
  tient. La fiche dit au jeu que c'est une retouche, et le tracé renvoyé garde l'âge du
  premier (`since`, sur le signal). Un tracé dessiné de nouveau, lui, est le dernier
  donné : s'il finit au port, l'ordre est retiré.
- **L'ordre attend la relève, un de nos avions arrive, le tracé part au projecteur** et
  finit dans le cercle d'un port : l'ordre en attente est retiré. Un tracé qui finit en
  mer ne le retire pas : l'ordre en est la fin, comme depuis la 2.10.5.
- **Le tracé attend la relève, l'ordre part au projecteur** : l'ordre s'applique tout de
  suite, et il attend aussi après le tracé, dont il est la fin.

Un écart avec les ordres en direct, voulu et visible dans la fiche :

- **Un ordre retiré ne revient pas** si le tracé est ensuite annulé, remplacé par un tracé
  qui finit en mer, ou refusé à la relève (il touche terre depuis la vraie position du
  navire). En direct, l'ordre donné avant reste. Par radio, la liste « Ordres en route »
  montre ce qui attend : l'ordre n'y est plus, il faut le redonner.

Un ordre de fin confié à un groupe d'escorte (« Confier à… ») n'est pas touché par ces
règles : il est remis à la rencontre, quoi qu'on ait tracé entre-temps.

### Pour un groupe d'escorte

Avant la 2.12.3, un groupe dont le tracé finissait dans le cercle d'un port y entrait, et
la liste « En fin de tracé » disparaissait de sa fiche : rien ne permettait de changer
d'avis, sauf redessiner.

- **La liste reste affichée** et montre « Entrer au port : … » (`shipEndNow`, dans
  `src/sim/naval.js` ; `shipEndLine`, dans `src/ui/panels.js`).
- **Cette fin vaut pour ce tracé seulement.** Ce que le groupe avait reçu avant
  (`endAction`) est gardé dessous et revient ensuite.
- **Un autre choix prend sa place** (`setShipEndAction`, `lineShortOfHarbour`) : le groupe
  suit son tracé jusqu'aux eaux du port, à 20 km (`navigation.harbourKm`), sans y entrer,
  puis fait ce qu'on lui a dit.
- **Le même port choisi de nouveau** ne change rien.
- **Trop tard** : une fois le groupe à moins de 20 km du port, l'ordre est refusé, et la
  fiche dit « Trop tard : le groupe est déjà dans les eaux du port. » Plus rare : tout le
  tracé est dans un bras de mer d'où la carte n'a aucun chemin ; la fiche dit alors « Pas
  possible depuis ce tracé : la carte n'a pas de chemin de mer pour cela. »
- **Un groupe rappelé par « Retour au port »** n'est pas sur un tracé à lui : rien ne
  change, la liste reste cachée, et un ordre de fin reçu alors est gardé pour sa prochaine
  route, comme avant.
- **Un groupe parti chasser en route** n'a plus de tracé : un ordre de fin reçu alors est
  gardé pour plus tard. Après la chasse, il reprend le chemin du port, liste cachée.
- **Un groupe encore au port**, qui prépare sa sortie puis un tracé jusque dans le cercle
  d'un autre port : la même règle. Son chemin de sortie est gardé.
- **Un groupe de soutien reste ensemble.** Quand le tracé du chef entre au port, les autres
  groupes rentrent aussi ; si le chef ne rentre plus, ils reprennent leur poste
  (`homeWith`, dans `src/sim/formations.js`).

Mesuré sur Kanalkampf, avec EG 1 :

| Où | Ce que le joueur fait | Ce que fait le groupe |
| --- | --- | --- |
| Estuaire de la Clyde : groupe à 42 km du port, tracé droit dessiné jusqu'à 7 km | le tracé seul | il entre à la Clyde, 112 minutes plus tard |
| | puis « S'arrêter et attendre » ou « Chercher un U-Boot sur place » | il s'arrête à 20 km de la Clyde, en mer |
| | puis « Garder le cap » | il s'arrête à 20 km de la Clyde, devant la côte |
| | puis « Entrer au port : Liverpool » | il quitte son tracé à 20 km de la Clyde et entre à Liverpool 12 heures plus tard |
| | puis « Rejoindre HX 55 » | il part vers le convoi depuis le bout de ce qui reste du tracé |
| | puis « Entrer au port : la Clyde » | rien ne change : il entre à la Clyde |
| | le groupe déjà à 19,5 km du port, puis « S'arrêter et attendre » | refusé : « Trop tard » |
| Estuaire de la Clyde : tracé qui suit l'estuaire jusqu'à 2 km du port | puis « Entrer au port : Liverpool » | il quitte son tracé à 21 km de la Clyde et entre à Liverpool, sans toucher terre |
| | puis « Rejoindre HX 55 » | il part vers le convoi, sans toucher terre |
| Baie de Liverpool : groupe à 54 km du port, tracé dessiné jusqu'à 8 km | puis « S'arrêter et attendre » | il s'arrête à 21 km de Liverpool |
| | puis « Garder le cap » | il garde son cap et s'arrête à 9 km de Liverpool, en mer, devant la côte |
| | puis « Entrer au port : la Clyde » | il quitte son tracé à 21 km de Liverpool, puis entre à la Clyde |
| Baie de Liverpool : groupe de soutien, EG 1 chef et EG 2 | « S'arrêter et attendre » pour le groupe de soutien | les deux s'arrêtent ensemble, à 21 et 23 km de Liverpool |

Pourquoi les eaux du port, et pas le bout du trait : à moins de 20 km d'un port, le jeu
ne surveille plus la côte, et la carte n'a souvent aucun chemin pour en repartir (dans le
cercle de la Clyde, trois cases de mer sur quatre, d'après la relecture). Un tracé laissé
plus loin ne ramène pas non plus le port quand on en déplace un point : il finit hors du
cercle. Le tracé est coupé par `shortOfHarbour` (`src/sim/searoute.js`), puis ramené au
dernier point d'où la carte a un chemin : vers le port demandé, ou vers le large pour un
convoi à rejoindre, un arrêt, un cap ou une chasse (`canDoFrom`).

La rubrique « Chasse aux U-Boote » (`sea:chasse`) a un cinquième paragraphe :

> Un tracé qui finit aux abords d'un port (son cercle en tirets sur la carte) y entre :
> pour ce tracé, la liste montre « Entrer au port », puis elle revient à votre choix
> d'avant. Un autre choix, fait pendant ce tracé, prend sa place : le groupe suit son
> tracé jusqu'aux eaux du port, à 20 km, sans y entrer, puis fait ce que vous avez choisi.
> Une fois le groupe dans ces eaux, il est trop tard.

Sauvegardes : un groupe a deux champs de plus, `lineIntoPort` (il entre au port par son
tracé, pas par un ordre de retour) et `homeWith` (il rentre avec le chef de son groupe de
soutien). Une partie d'avant la 2.12.3 les reçoit vides : un groupe qui y rentrait au port
continue, liste cachée. Le format ne change pas.

### Deux défauts plus anciens, corrigés

La relecture les a montrés ; ils dataient d'avant la 2.12.3, mais la nouvelle liste y
menait.

- **« Garder le cap » à moins de 20 km d'un port.** Le jeu n'y surveille pas la côte, pour
  laisser passer les étapes au cap qui sortent d'un port. Un navire sans étape, qui gardait
  seulement son cap, traversait la terre et s'arrêtait dedans ; on ne pouvait plus lui
  tracer de route. Il s'arrête maintenant devant la côte (`checkCoast`, dans
  `src/sim/convoy.js`). Mesuré avant et après sur un tracé qui finit à 17 km de Liverpool.
- **Le chef d'un groupe de soutien s'arrête au bout de son tracé.** Les autres groupes
  continuaient seuls, droit devant : 89 km plus loin après quatre heures, dans la mesure.
  Ils s'arrêtent maintenant avec lui, et repartent avec lui.

Vu aussi, et laissé : avec des étapes au cap près d'un port, un groupe peut encore finir
arrêté sur la terre de la carte. Le singe le montre dès la 2.12.2, avec un contrôle que je
n'ai pas gardé (question 3).

### Trois choses trouvées en route, avant la relecture

- **Ma première version écrivait « Entrer au port » dans l'ordre de fin du groupe.** Cet
  ordre reste d'une route à l'autre : le groupe serait retourné tout seul dans ce port à la
  fin de son tracé suivant. La fin du tracé est maintenant déduite du tracé, sans toucher
  à ce que le joueur avait choisi.
- **Un choix refusé restait affiché dans la liste**, et le message « Trop tard »
  n'apparaissait qu'après un clic ailleurs : une fiche ne se redessine pas tant qu'une de
  ses listes a le clavier, et elle garde le choix du joueur. Sur un tracé qui entre au
  port, la liste est remise comme la fiche l'a dessinée et la fiche est redessinée
  aussitôt (`src/ui/panelActions.js`). C'est l'essai de fumée qui l'a montré.
- **Un groupe parti chasser en route** : un ordre de fin reçu alors aurait été refusé à
  tort. C'est le singe qui l'a montré.

### L'ellipse

- Les abords d'un aérodrome se mesurent en vraie distance (`airfieldsAround`, dans
  `src/sim/squadron.js`). Sur la carte, un kilomètre d'est en ouest est d'autant plus court
  que l'on va au nord : la zone y est plus large que haute.
- `drawAirfieldBubbles` (`src/render/scene.js`) dessine maintenant une ellipse, par
  `zoneRadii` (`src/render/camera.js`) : son bord est à 12 km tout autour.
- Largeur de l'ellipse par rapport à sa hauteur : 1,5 % de plus à Warmwell, 11 % à
  Aldergrove, 16 % à Oban. Le rond d'avant laissait dehors jusqu'à un septième de la zone.
- La phrase de l'aide ne change pas : « son cercle en tirets de 12 km de rayon » reste
  vrai, comme pour un port, dessiné lui aussi en ellipse.

### Les deux documents en ligne

Florian : « tu peux modifier toi ». Fait le 28 novembre, par le connecteur de documents :

- **Cahier des charges**, ligne « Quarts et navires (20 novembre 2026) » : une phrase
  « Décisions du 26 novembre 2026 » (alertes de l'Atlantique gardées ; environ 60 arrêts
  en jouant simple et 85 en jouant soigné, acceptés pour ce scénario long ; eaux suivies ;
  rythme déduit des navires ; 233 Sqn ; parties d'Adlertag d'avant la 2.12.0).
- **Décisions de l'audit**, « Le rythme des quarts » : deux phrases, « Revu les 20 et
  26 novembre 2026 » (alertes en direct) et « Levée pour l'Atlantique le 26 novembre 2026 »
  (la cible de 30 à 60 arrêts).

Les deux fichiers du projet (`claude/cahier-des-charges.md`,
`claude/decisions-audit-m2.md`) sont des copies du 26 novembre : ils n'ont pas ces phrases.
La règle du 28 novembre n'est pas encore dans le cahier des charges (questions 1 et 2).

### Relecture par un agent neuf

Un agent sans mémoire du chantier a relu le commit `1ad6f92`, sans rien modifier, avec ses
propres essais (26 scripts). Verdict : pas prêt. Deux points bloquants, six importants,
sept mineurs. Tout ce qui suit est corrigé dans le commit suivant, sauf mention.

| Gravité | Ce qu'il a trouvé | Ce qui est fait |
| --- | --- | --- |
| Bloquant | Un tracé qui suit l'estuaire de la Clyde jusqu'à 2 km du port était gardé entier. De là, la carte n'a aucun chemin : « Entrer au port : Liverpool » entrait à la Clyde, sans le dire, et « Rejoindre » échouait le groupe à terre. Mon explication (« la carte ne connaît l'estuaire que par son chenal ») était fausse | Le tracé est coupé aux eaux du port, à 20 km, puis ramené à un point d'où la carte a un chemin. Un test suit l'estuaire |
| Bloquant | « Garder le cap » au bout du tracé gardé faisait traverser la terre au groupe (20 km à l'intérieur, près de Liverpool), sans tracé possible ensuite. Ma ligne du tableau (« il attend à 20 km ») cachait un groupe à terre. Le défaut est plus ancien | Corrigé à la source : voir « Deux défauts plus anciens » |
| Important | Un groupe de soutien se séparait : le chef s'arrêtait au large, l'autre groupe entrait au port | Les groupes reprennent leur poste ; un test |
| Important | Par radio, l'ordre de fin retiré à l'envoi du tracé était perdu si le tracé était refusé, annulé, remplacé ; un point déplacé sur le tracé en attente retirait un ordre donné après lui ; et le README promettait au groupe de « retrouver la fin qu'on lui avait dite », faux par radio | Le point déplacé est corrigé (un tracé renvoyé garde son âge). Les trois autres cas sont voulus et dits, ici et dans le README : voir « Par radio et au projecteur » |
| Important | Canaux mêlés (un ordre attend la relève, l'autre part au projecteur) : le dernier donné ne gagnait pas | Corrigé dans les deux sens ; un test |
| Important | « Trop tard : déjà dans les eaux du port » était faux là où il paraissait : refus dès 20,5 km en eau libre, puis de nouveau accepté à 4 km du port | Le refus tient maintenant à une seule chose : le groupe est à moins de 20 km du port |
| Important | Après « S'arrêter », déplacer un point du tracé ramenait « Entrer au port », au large de Liverpool et pour un groupe au port qui change de sortie | Le tracé gardé finit hors du cercle : le port ne revient pas. Deux tests |
| Important | Tests manquants : groupe de soutien, tracé modifié par radio, groupe encore au port ; un test dont une branche ne tournait jamais (pas de Southampton dans ce scénario) ; un autre qui « préparait » un tracé en écrivant les champs à la main ; le singe ne passait pas par la radio | Tous ajoutés ou refaits. Le singe envoie aussi ses tracés par radio |
| Mineur | Le commentaire de `seaPath` était resté au-dessus d'une autre fonction | Remis |
| Mineur | La coupe du tracé regardait la terre tous les 1,5 km, le contrôle des tracés tous les 3 km : deux tracés sur 206 étaient coupés à 60 km de Liverpool | La terre ne compte plus qu'à moins de 45 km du port, où un tracé qui entre a le droit de la toucher |
| Mineur | Aide du convoi : « le convoi n'entre plus dans ce port » est faux si l'autre ordre est ce port par un autre chenal ; rien ne disait où il quitte son tracé | « le convoi suit son tracé sans le chenal, comme ci-dessus, puis exécute cet ordre » |
| Mineur | Aide du groupe : « sa fin de tracé » ambigu ; « pour ce tracé seulement » ne disait pas que le choix d'avant revient ; la liste était citée avant d'être présentée ; « trop tard » absent | Paragraphe réécrit, après celui qui présente la liste |
| Mineur | README : « un sixième de la zone » ; à Oban, le rond laissait dehors 14 %, un septième | Corrigé |
| Mineur | L'aide dit ailleurs que le tracé d'un convoi « suit sa propre règle », et le README que la règle est « la même » pour un convoi et un groupe | README : « la règle vaut pour un convoi et pour un groupe » |
| Mineur | Aucune ligne au journal du jeu quand le tracé d'un groupe perd son entrée au port ; un convoi en a une | Laissé : la fiche et la carte le montrent |

Il a aussi vérifié, sans rien y trouver : les tests modifiés ne sont pas affaiblis ; les
chiffres du tableau du convoi et de l'ellipse ; les anciennes sauvegardes ; le sens de
l'ellipse ; les règles d'architecture. Il n'a pas pu lancer le lint ni l'essai de fumée.

**Seconde lecture.** Le même agent a relu les corrections (commit `f797da5`), avec six
scripts de plus et 671 tracés tirés au hasard. Les deux points bloquants et les points
importants sont confirmés corrigés. Rien de bloquant ; un point important, nouveau, et
trois mineurs, tous corrigés dans le troisième commit :

| Gravité | Ce qu'il a trouvé | Ce qui est fait |
| --- | --- | --- |
| Important | Ma correction « au projecteur » retirait l'ordre de fin en attente dès que le convoi allait au port, même pour un tracé qui finit en mer et que le jeu prolonge par le chenal : le convoi entrait à la Clyde, alors qu'à la 2.12.2 il s'arrêtait au large | L'ordre n'est retiré que pour un tracé qui finit dans le cercle d'un port, comme par radio. Deux tests |
| Mineur | Un groupe qui rentrait avec son chef, puis recevait son propre tracé vers le port, voyait ce tracé effacé quand le chef ne rentrait plus | Son propre tracé le détache du chef. Un test |
| Mineur | « Trop tard… dans les eaux du port » servait aussi quand la carte n'avait pas de chemin : « Rejoindre HX 55 » était refusé à 54 km de Liverpool parce que le convoi était au fond du chenal de la Clyde, après une demi-seconde de calcul | Pour un convoi à rejoindre, il suffit d'un chemin vers le large : accepté. Le cas sans chemin a son propre message |
| Mineur | « En direct comme par radio, c'est le dernier donné qui compte » était faux pour un tracé dessiné de nouveau après « le tracé, puis l'ordre » | Le jeu distingue maintenant la retouche du tracé neuf : la phrase est vraie |

Il n'a pas relancé le lint ni l'essai de fumée, ni vérifié le chiffre de 89 km. Ce
troisième commit, lui, n'a pas été relu par un agent : j'ai rejoué ses scripts dessus.

### Vérifications

- `npm test` : 530 tests verts (504 à la 2.12.2). Vingt-six de plus : vingt-cinq dans
  `tests/portend.test.js`, un dans `tests/camera.test.js`. Le test de l'aide sur la fin de
  route (`tests/help.test.js`) suit les nouvelles phrases, sans être affaibli : il en
  vérifie plus, dont les 20 km lus dans les règles.
- Un test existant a échoué pendant les corrections (`tests/exitstep.test.js`) : ma
  première correction de « Garder le cap » arrêtait aussi un groupe qui sort du port pour
  rejoindre un convoi. C'est le code que j'ai corrigé, pas le test.
- `npm run lint` : propre. `npm run build` : `dist/index.html` reconstruit.
- `npm run smoke`, en entier : 370 vérifications vertes (367 à la 2.12.2). Les trois
  nouvelles : la liste montre « Entrer au port », un autre choix raccourcit le tracé hors
  des eaux du port, et « Trop tard » s'affiche dans la fiche.
- Le singe, 10 000 ordres par scénario, sur les cinq : aucun problème. Il trace maintenant
  des lignes qui finissent au port, en direct et par radio, et contrôle le dernier pas d'un
  groupe qui entre au port par son tracé.
- Le joueur automatique : dix parties rejouées sur la 2.12.2 et sur la 2.12.3, identiques
  (cinq sur l'Atlantique, deux sur Adlertag, deux sur Kanalkampf, une sur le 15 septembre).
  Il ne donne ni ordre de fin ni tracé à ses groupes : c'est attendu.
- Les scripts des deux relectures, rejoués sur le code corrigé.
- GitHub rejoue les tests, le lint, la construction et l'essai de fumée à chaque envoi.
- Vérifié dans Chrome sans écran seulement, pas dans Firefox ni Edge.

### Questions

1. **La règle du 28 novembre dans le cahier des charges** : veux-tu que je l'y écrive, en
   une ligne, comme j'ai fait pour ta décision du 26 ?
2. **Les deux copies du projet** (`claude/cahier-des-charges.md`,
   `claude/decisions-audit-m2.md`) datent du 26 novembre. Veux-tu que je les refasse depuis
   tes documents en ligne ?
3. **Un groupe peut encore s'arrêter sur la terre de la carte** avec des étapes au cap
   près d'un port : le jeu n'y surveille pas la côte. C'est plus ancien que ce chantier.
   Veux-tu que je le corrige dans une prochaine version ?
4. **Un groupe de soutien dont le chef entre au port** : les autres groupes vont au port le
   plus proche d'eux, pas forcément celui du chef. C'est ainsi depuis longtemps. Veux-tu
   qu'ils suivent le chef dans son port ?

## Version 2.12.4 : plus d'arrêt à terre, et le port du chef

29 novembre 2026. Florian a répondu aux quatre questions du compte rendu de la 2.12.3 :
« 1) oui. 2) oui 3) oui il faut corriger 4) non, on doit avoir un ordre de que l'on peut
activer au bout d'un itinéraire et qui fait " rester groupé avec "..." Et le nom des
groupes à proximité ou un convoi. Tu en penses quoi ? »

J'ai donné mon avis sur le point 4 (l'ordre existe déjà pour un convoi, « Rejoindre » ; pour
un groupe, je proposais de passer par le groupe de soutien). Sa décision, une demi-heure
plus tard : « je crois qu'on part faux, étant donné qu'on a déjà une gestion de groupe pour
les parties combattantes que sont les big wing et les groupes de soutien, on va rester avec
cette outils et si un chef rentre au port les autres du groupe y rentre aussi. C'est plus
facile. En mode escorte, un escorteur rentre aussi au port avec le convoi. C'est aussi plus
facile. On va pas trop ce compliqué. »

| Question | Ce qui est fait |
| --- | --- |
| 1. La règle du 28 novembre dans le cahier des charges | Fait : une phrase de plus dans la ligne « Quarts et navires », du document en ligne |
| 2. Refaire les deux copies du projet | Pas fait dans cette séance : voir la fin, « À faire » |
| 3. Un groupe peut s'arrêter sur la terre de la carte | Corrigé : voir « Plus d'arrêt à terre » |
| 4. Les groupes d'un groupe de soutien, quand le chef entre au port | Pas de nouvel ordre. Ils entrent dans le port du chef. Un escorteur entre au port avec son convoi : c'était déjà le cas |

Cette version touche la simulation (`src/sim`) : le singe et le joueur automatique ont
tourné.

### Le groupe de soutien entre au port de son chef

- **Avant** : quand le chef entrait dans un port, chaque autre groupe allait au port le
  plus proche de lui. **Maintenant** : tous vont dans le port du chef (`homeWithLeader`,
  dans `src/sim/formations.js`).
- **Mesuré sur Kanalkampf** : EG 1, chef, devant Liverpool ; EG 2 devant la Clyde. Le chef
  rentre à Liverpool. Avant, EG 2 entrait à la Clyde ; maintenant, à Liverpool.
- **Si le chef change de port**, les autres changent aussi (`homeAsked`, un champ de plus
  sur un groupe).
- **Un groupe renvoyé au port pour son propre compte** garde son port.
- **L'autonomie** : quand le plus court rentre, tous rentrent dans le port où il va. Avant,
  chacun au plus proche.
- S'il n'y a pas de chemin vers le port du chef, le groupe va au plus proche, comme avant.
- L'aide le dit, rubrique « Groupes de soutien » : « Quand le chef entre dans un port, les
  autres groupes y entrent aussi. Quand le plus court d'entre eux arrive au bout de son
  autonomie, tout le groupe rentre, dans le même port. »

### L'escorteur entre au port avec son convoi

Le jeu le faisait déjà (`keepStation`, dans `src/sim/naval.js`) : le convoi arrivé, le
groupe qui l'escorte entre dans son port. Rien ne change dans le code. Un test le garde
maintenant, et l'aide le dit, rubrique « Rejoindre un convoi » : « Quand le convoi entre au
port, le groupe qui l'escorte y entre avec lui. »

### Plus d'arrêt à terre

J'avais annoncé un cas : les étapes au cap près d'un port. Pour trouver les autres, j'ai
fait noter au singe, seconde par seconde, chaque groupe qui passait sur la terre de la
carte et ce qu'il faisait à ce moment. Avec celui que le relecteur a trouvé ensuite, il y
avait huit chemins.

| Ce qui menait à terre | Avant | Maintenant |
| --- | --- | --- |
| Une étape au cap sans fin, à moins de 20 km d'un port | Le jeu n'y surveillait pas la côte : le navire traversait la terre et s'y arrêtait à 20 km | Il ne traverse qu'une langue de terre du port, large de 5 km au plus (`navigation.harbourStripKm`), derrière laquelle la mer revient ; sinon il s'arrête devant la côte (`checkCoast`, `seaAgainInHarbour`, dans `src/sim/convoy.js`) |
| Le rendez-vous d'un groupe de soutien posé sur la terre | Les groupes y allaient tout droit et s'arrêtaient à terre, sans tracé possible ensuite | Un point à terre est refusé, et la fiche le dit ; les groupes rejoignent le point par la mer (`setRallyPoint`, dans `src/sim/rally.js`) |
| « Rentrer au port » sans chemin de mer | Le groupe gardait la route qu'il avait et la suivait comme si elle menait au port ; dans la trace du singe, 88 km à l'intérieur des terres | Il s'arrête et attend, et la fiche le dit (`sendEscortHome`). S'il est posé sur la terre de la carte à moins de 45 km d'un port, il y entre tout droit, comme un tracé dessiné jusqu'au port (`homeRoute`) |
| Un groupe dans les eaux intérieures d'un port, à qui l'on dit de rejoindre un convoi | Il allait droit sur le convoi : depuis la Clyde, 30 minutes à travers la terre | Il sort par le chenal, jusqu'au premier point d'où la carte a un chemin vers le convoi (`steerForConvoy`, dans `src/sim/naval.js`) : 0 seconde à terre dans la même mesure. Sans aucun chemin, il s'arrête en mer |
| Une étape au cap commencée tout contre la côte | La côte n'était regardée qu'une fois par minute : le navire montait dessus entre deux regards | Elle est regardée aussi au moment où le pas suivant mènerait à terre |
| Un groupe qui rejoint un convoi, une terre sur son chemin | Il ne cherchait à la contourner que toutes les 5 minutes, et la touchait entre-temps | Il cherche dès qu'elle est devant lui |
| Un navire sur un cap ou un îlot plus fin que le contrôle des tracés (3 km), au moment où sa route finit | Le contrôle de la côte l'arrêtait là, sur la terre | Il continue jusqu'à l'eau, juste devant (`seaJustAhead`) |
| Un navire arrêté sur la terre, quelle qu'en soit la cause | Tout tracé lui était refusé | Un tracé qui rejoint la mer en moins de 20 km est accepté (`landUnderfoot`, dans `routeConvoy`) |

Les douze caps mesurés (étape sans fin, groupe à 16 km de Liverpool puis de la Clyde, caps
90, 45, 0, 315, 270 et 180) : à la 2.12.3, six finissaient arrêtés sur la terre ; à la
2.12.4, aucun, et aucun ne touche la terre. Le relecteur a élargi la mesure à 144 caps,
tout autour des deux ports : 95 finissaient à terre à la 2.12.3, 13 après mon premier
commit, aucun après les corrections. Sur ces 144, la plus longue traversée d'une langue
de terre dure dix minutes.

Ce qui reste possible : un navire peut encore passer sur la terre de la carte en suivant un
tracé valide (une langue de terre plus fine que le contrôle, ou les abords d'un port où un
tracé qui entre a le droit de la toucher). Il ne s'y arrête plus, d'après le singe.

Deux choses de plus, trouvées par le même contrôle :

- **Un convoi perdu gardait son ordre de fin pendant une seconde.** Corrigé (`sinkShips`).
- **« Rentrer au port » répond maintenant vrai ou faux** (`escortHome`) : faux quand il n'y
  a pas de chemin. La fiche affiche alors « Pas de chemin de mer d'ici vers un port : le
  groupe s'arrête. Tracez-lui d'abord une route vers le large. »

### Le singe

- **Un contrôle de plus** (`ashoreFlaw`, dans `tools/bot/monkey.mjs`) : aucun groupe arrêté
  n'est sur la terre de la carte. À la 2.12.3, ce contrôle échouait.
- **Un faux ordre en moins** : le singe appelait la sortie du port (`leavePort`) pour un
  groupe déjà en mer, ce que le jeu ne fait jamais. Le groupe recevait le chenal d'un port
  où il n'était pas et traversait la terre pour le rejoindre. La plupart des cas de mon
  premier comptage venaient de là.

### Sauvegardes

Un groupe a deux champs de plus : `homeAsked` (le port où il suit son chef) et
`steerTriedT` (la dernière fois qu'il a cherché à contourner une terre). Une partie plus
ancienne les reçoit vides. Le format ne change pas. Dans une partie de la 2.12.3 reprise
en 2.12.4, un groupe qui rentrait déjà avec son chef vers le port le plus proche de lui
change de cap pour le port du chef : c'est la nouvelle règle.

### Ce qui reste

- **Un arrêt automatique faute de chemin n'a pas sa propre ligne** au journal du jeu. Un
  groupe à court de mazout dans un bras de mer sans issue sur la carte s'arrête ; le journal
  dit encore « … est à court de mazout et rentre », et la fiche, une fois le groupe à sec,
  « À sec : rentre au port ».
- **Une langue de terre du port de 5 km au plus** peut encore être traversée par une étape
  au cap, quand la mer revient derrière : la carte ne connaît pas les passes étroites.
- **Le message de la fiche** (« Pas de chemin de mer… ») est vérifié par un test, pas dans
  le navigateur.

### Relecture par un agent neuf

Un agent sans mémoire du chantier a relu le premier commit (`7e18992`), sans rien modifier,
avec ses propres essais. Verdict : rien de bloquant ; quatre points importants, un manque
de tests, cinq mineurs. Tout est corrigé dans le commit suivant, sauf mention.

| Gravité | Ce qu'il a trouvé | Ce qui est fait |
| --- | --- | --- |
| Important | Sur 144 caps sans fin autour des deux ports, 13 finissaient encore à terre : le navire, posé sur une langue de terre avec de l'eau juste devant, y était arrêté ; ou il montait sur la côte entre deux regards | La règle de l'eau juste devant vaut aussi près d'un port ; la côte est regardée au pas qui mènerait à terre. 0 sur 144. Un test balaie ces caps |
| Important | Mon repli « tout droit vers le port » faisait traverser 32 km de terre à un groupe en mer dans le Loch Fyne (58 minutes sur 81), et le retour automatique pour le mazout aussi. À la 2.12.3, il restait en mer | Le repli ne vaut plus que pour un navire posé sur la terre de la carte. En mer sans chemin, il s'arrête. Un test |
| Important | La fiche disait « Pas de chemin de mer » pour un groupe de soutien dont un membre était au port | Seuls comptent les groupes à qui l'ordre s'adresse. Un test |
| Important | Les boutons « Rentrer au port » et « Rentrer réarmer » d'un rapport de quart ne nomment pas de port : chaque groupe allait au sien, contre la décision de Florian | Sans port nommé, tout le groupe de soutien va au port le plus proche de son chef. Un test |
| Important | Trois de mes corrections pouvaient être retirées sans qu'un test échoue ; aucun test du message de la fiche | Quatre tests de plus |
| Mineur | Quand c'est le convoi qui est enfermé, le groupe descendait tout le chenal (476 km, 16 heures) pour rien | Il ne prend du chenal que ce qu'il faut pour trouver un chemin ; sinon il s'arrête en mer |
| Mineur | Un arrêt automatique faute de chemin est muet, et le journal dit « et rentre » | Laissé : voir « Ce qui reste » |
| Mineur | Le journal était parti avec ses marques à remplir | Rempli |
| Mineur | Une partie de la 2.12.3 reprise : un membre change de port au chargement | Dit dans « Sauvegardes » |
| Mineur | Un commentaire resté au-dessus d'une autre fonction ; `homeAsked` pas vidé avec `homeWith` | Corrigés |

Il a aussi vérifié, sans rien y trouver : les chiffres de ce journal (les douze caps, la
sortie de la Clyde, les ports du groupe de soutien) ; 140 départs pour rejoindre un convoi
par version, depuis le port, la rade et le chenal, sans régression ; 684 étapes au cap, dont
un convoi côtier devant Douvres, Portsmouth, Southampton et Portland, sans qu'une seule qui
allait bien aille plus mal ; un chemin de retour depuis toute la mer ouverte ; les tests
existants, intacts. Il n'a pas pu lancer le lint ni l'essai de fumée.

**Seconde lecture.** Le même agent a relu les corrections (commit `1cecb0f`). Les quatre
points importants et le chenal sont confirmés corrigés. Rien de bloquant ; deux points
importants de plus, corrigés dans le troisième commit :

| Gravité | Ce qu'il a trouvé | Ce qui est fait |
| --- | --- | --- |
| Important | Ma correction du regard sur la côte laissait passer bien plus de terre : un seul point d'eau, dans une crique, suffisait pour traverser 26 km. Onze caps qui s'arrêtaient devant la côte traversaient 10 à 50 minutes de terre, et finissaient dans des criques d'où l'on ne rentre pas | La langue de terre traversée est bornée à 5 km (`navigation.harbourStripKm`). Les douze caps ne touchent plus la terre. Un test |
| Important | Le contrôle du singe échouait en réglage Standard : un rendez-vous de groupe de soutien posé sur la terre, que rien ne refusait. C'est plus ancien que ce chantier | Le huitième chemin du tableau : corrigé. Un test |
| Mineur | Le regard « au pas qui mènerait à terre » ne laissait pas d'abord la main au pilote : un convoi côtier devant Portsmouth, que le pilote prenait pour Southampton, était arrêté | Le pilote d'abord |
| Mineur | Chercher dans le chenal coûte un tiers de seconde quand c'est le convoi qui est enfermé | Laissé : une fois par minute au plus, puis le groupe s'arrête |
| Mineur | Deux de mes corrections pouvaient encore être retirées sans qu'un test échoue | Un test de plus pour la première (la langue de terre loin d'un port) ; pas pour la seconde (le pas du regard) |
| Mineur | Quatre phrases de ce journal et le message de la fiche (« une route vers le large ») étaient devenus faux | Corrigés |

Ce troisième commit n'a pas été relu par un agent : j'ai rejoué ses scripts dessus.

### Vérifications

- `npm test` : 548 tests verts (530 à la 2.12.3). Dix-huit de plus, tous dans
  `tests/ashore.test.js`. Aucun test existant n'est modifié.
- `npm run lint` : propre. `npm run build` : `dist/index.html` reconstruit.
- `npm run smoke`, en entier : 370 vérifications vertes, comme à la 2.12.3.
- Le singe, 10 000 ordres par scénario, sur les cinq, en Réaliste (`npm run fuzz`) puis en
  Standard : aucun problème, avec le contrôle de plus (aucun groupe arrêté sur la terre de
  la carte).
- Le joueur automatique : dix parties rejouées sur la 2.12.2 et sur la 2.12.4, identiques
  (cinq sur l'Atlantique, deux sur Adlertag, deux sur Kanalkampf, une sur le 15 septembre).
  L'équilibre ne bouge pas.
- Les scripts du relecteur, rejoués sur le code corrigé : 0 cap sur 144 finit à terre ; le
  groupe du Loch Fyne reste en mer ; le groupe de Liverpool ne descend plus le chenal.
- GitHub rejoue les tests, le lint, la construction et l'essai de fumée à chaque envoi.
- Vérifié dans Chrome sans écran seulement, pas dans Firefox ni Edge.

### Questions

1. **Une étape au cap peut encore traverser une langue de terre de 5 km au plus, près d'un
   port**, quand la mer revient derrière. Je l'ai laissé : la carte ne connaît pas les
   passes étroites, et le navire ne finit pas à terre. Veux-tu que je l'interdise aussi ?
2. **Un groupe qui s'arrête tout seul faute de chemin** (à court de mazout dans un bras de
   mer sans issue sur la carte) n'a pas sa ligne au journal du jeu. Veux-tu que j'en ajoute
   une ?

### À faire

**Les deux copies du projet** (`claude/cahier-des-charges.md`,
`claude/decisions-audit-m2.md`) ne sont pas refaites. Pour les refaire, chaque document doit
passer en entier, deux fois, par la conversation (environ 80 000 signes chacun) : cette
séance est trop longue pour le porter sans risque. Je le ferai au début d'une nouvelle
conversation, si tu me le redis. D'ici là, les documents en ligne font foi, et ils sont à
jour : la règle du 28 novembre est dans le cahier des charges.

## Version 2.12.5 : un groupe arrêté faute de chemin le dit

29 novembre 2026. Florian a répondu aux deux questions du compte rendu de la 2.12.4 :
« 1) Non cela ne ce verra pas. 2) Oui volontier ».

| Question | Ce qui est fait |
| --- | --- |
| 1. Interdire aussi la traversée d'une langue de terre de 5 km près d'un port ? | Non : rien ne change |
| 2. Une ligne au journal du jeu quand un groupe s'arrête tout seul faute de chemin ? | Fait : voir plus bas |

Cette version touche la simulation (`src/sim`), pour des événements : aucun navire ne bouge
autrement qu'à la 2.12.4. Le singe et le joueur automatique ont tourné.

### La ligne

- **Un événement de plus**, `escortNoWay`, émis par `sendEscortHome` (`src/sim/naval.js`)
  quand il n'y a pas de chemin de mer vers un port. Sa ligne : « Le 2e groupe d'escorte
  n'a pas de chemin de mer vers un port : il s'arrête. Tracez-lui une route à la main. »
- **Qui l'émet**, c'est-à-dire tout ce qui envoie un groupe au port :
  - l'ordre « Rentrer au port » du joueur, en direct ou par radio ;
  - le chef de son groupe de soutien qui entre au port, ou un groupe de la formation qui
    rentre faute de mazout (`src/sim/formations.js`) ;
  - la fin d'une chasse sur le chemin du port (`src/sim/asw.js`) ;
  - le bout d'un tracé qui finit par « Entrer au port », ou de ses étapes dans le cercle
    d'un port ;
  - son convoi qui n'est plus en mer.
- **Qui ne l'émet pas** : les rapports « à court de mazout » et « à sec », qui le disent
  avec leurs mots (plus bas) ; et un groupe déjà à sec, qui l'a dit en tombant à sec.
- **Par radio**, la ligne paraît à la relève, quand le groupe reçoit l'ordre. Avant, le
  rapport disait seulement « n'a pas pu exécuter l'ordre reçu », sans raison.
- **Une fois, quand il s'arrête** : le groupe reste marqué « rentre », pour que le jeu ne
  redemande pas à chaque regard. Tant qu'il est arrêté faute de chemin, un nouvel ordre
  « Rentrer au port » ne la redit pas : la fiche répond.
- **Sous silence radio**, quand c'est le jeu qui envoie le groupe au port, la ligne donne sa
  position, comme ses autres rapports (« à court de mazout », « à sec ») : le groupe a rompu
  le silence pour le dire. Pour un ordre reçu par radio, non.

### Un groupe d'une formation

Un tracé dessiné depuis un groupe d'un groupe de soutien va à son chef : le conseil
« Tracez-lui une route à la main » ne peut pas être suivi tel quel.

- Les événements `escortNoWay` et `escortLowFuel` portent `member` pour un groupe qui n'est
  pas le chef de sa formation.
- Sa ligne, au journal, dans le bandeau et dans la fiche : « … il s'arrête. Retirez-le de
  sa formation, puis tracez-lui une route à la main. » Le bouton « Retirer de la
  formation » est dans sa fiche.
- Quand l'ordre va à toute la formation, la fiche nomme les groupes arrêtés : « EG 2 : pas
  de chemin de mer d'ici vers un port, arrêté. À retirer de la formation, puis route à tracer
  à la main. » Si c'est le chef, la fiche garde son message d'avant, sans nom ; le journal
  le nomme.

### À court de mazout, et à sec

Ces deux rapports existaient, et disaient faux quand il n'y avait pas de chemin.

| Rapport | Avant, sans chemin | Maintenant, sans chemin |
| --- | --- | --- |
| À court de mazout, au journal | « Le 1er groupe d'escorte est à court de mazout et rentre. » | « Le 1er groupe d'escorte est à court de mazout, mais n'a pas de chemin de mer vers un port : il s'arrête. Tracez-lui une route à la main. » |
| À court, dans le bandeau | « 1er groupe d'escorte doit rentrer se ravitailler. » | « 1er groupe d'escorte doit rentrer se ravitailler, mais n'a pas de chemin de mer vers un port : il s'arrête. Tracez-lui une route à la main. » |
| À sec, au journal et dans le bandeau | « 1er groupe d'escorte n'a plus de mazout : il rentre à  à … nœuds au plus. », avec un nom de port vide | « 1er groupe d'escorte n'a plus de mazout et pas de chemin de mer vers un port : il reste où il est. » |
| À sec, dans la fiche | « À sec : rentre au port à … nœuds », et « À sec : rentre au port le plus proche… » | « À sec : arrêté, sans chemin de mer vers un port », et « À sec, et pas de chemin de mer vers un port : le groupe reste où il est. » |
| À sec, dans le rapport de quart | « à sec, rentre à  », avec un nom de port vide | « à sec, arrêté sans chemin de mer vers un port » |

- Les deux événements portent un champ de plus, `noWay`. Avec un chemin, rien ne change.
- **Le bandeau « Escorte à court » reste affiché** tant que le groupe n'est pas en route vers
  un port (`inPortOrHomeward`, dans `src/ui/alertRules.js`). Avant, le jeu le croyait
  reparti, puisqu'il portait la marque « rentre ». Il se ferme si le groupe tombe à sec : le
  bandeau « Escorte à sec » prend sa place. La même règle vaut pour le bandeau « Escorte
  sans grenades ».
- Sans chemin, le bandeau ne dit pas que le convoi n'a plus d'escorte : une ligne de moins à
  tenir, pour un cas qui ne se présente qu'au fond d'un bras de mer.
- **Le rapport de quart**, sous « À décider », ne propose plus « Rentrer au port » pour un
  groupe arrêté faute de chemin : le bouton ne pouvait rien. Il dit « EG 1 est arrêté, sans
  chemin de mer vers un port. » (`pendingDecisions`, champ `noWay`). Un rapport déjà écrit
  suit l'état du groupe : le bouton s'en va si le groupe n'a plus de chemin, et revient s'il
  en a un.
- **L'aide**, page « Autonomie », a un paragraphe de plus : quoi faire au fond d'un bras de
  mer, et ne pas y laisser un groupe tomber à sec.
- Une fonction dit l'état « arrêté faute de chemin » pour tous : `stoppedNoWay`, dans
  `src/sim/naval.js`.

### Un groupe à sec et sans chemin est bloqué

Trouvé en écrivant les tests, et laissé tel quel.

- Un groupe à sec ne reçoit ni tracé ni étapes : « Plus de mazout : le groupe ne peut que
  rentrer au port » (`routeConvoy`, `addLeg`). C'est la règle d'avant.
- Sans chemin de mer vers un port, il ne peut donc plus rien faire. Le conseil « Tracez-lui
  une route à la main » serait faux : les textes du groupe à sec ne le donnent pas, ni au
  journal, ni dans le bandeau, ni dans la fiche, et `escortNoWay` n'est pas émis pour lui.
- Le rapport « à court de mazout » arrive un jour de mer avant : c'est là que le joueur peut
  encore le sortir.
- Où cela peut arriver, d'après le relevé de l'agent de relecture sur la côte ouest et
  l'Écosse, scénario Kanalkampf : 120 points de mer sur 8 790 n'ont pas de chemin, soit 1,4 %. Ce sont des lochs,
  Strangford, le loch Ryan, le Forth, le Tay, le fond du Moray Firth, Scapa Flow et le haut
  de la Mersey. Les chenaux des ports n'en ont aucun (1 333 points regardés). L'Atlantique
  non plus, mais regardé à grandes mailles (687 points).
- Lui permettre un tracé à la main, à vitesse réduite, change une règle : la question est
  posée à Florian.

### Un défaut plus ancien : la côte dite des milliers de fois

Trouvé par l'agent de relecture, présent à la 2.12.4.

- Un groupe d'une formation, séparé de son chef par une terre, met le cap droit sur lui.
  La côte l'arrête, la formation le relance au regard suivant, la côte l'arrête encore.
- À chaque arrêt, le journal écrivait « la côte est droit devant, le groupe stoppe et attend
  vos ordres ». Mesuré : 3 889 lignes en 8 heures pour un groupe dans le Firth of Clyde, son
  chef en mer d'Irlande.
- **Corrigé** (`checkCoast`, dans `src/sim/convoy.js`) : un groupe qui suit son chef ne le
  redit pas à moins de 3 km de l'endroit où il l'a dit (`navigation.coastLookaheadKm`). Un
  champ de plus, `coastSaid`, effacé quand il reprend sa place derrière son chef, sort de la
  formation ou entre au port. Même mesure après : 1 ligne.
- Arrêté plus loin par une autre côte, il le dit : le test le remet à son point de départ,
  son chef a avancé, et la côte l'arrête à une dizaine de kilomètres du premier endroit.
- Un groupe seul, arrêté deux fois au même endroit par deux ordres du joueur, le dit deux
  fois, comme avant.
- **Pas corrigé** : ce groupe ne contourne toujours pas la terre pour rejoindre son chef. Un
  groupe qui rejoint un convoi, lui, la contourne (`steerForConvoy`). La question est posée
  à Florian.

### Vu, et laissé

- **Un escorteur quitte un convoi qui s'arrête en mer** et attend des ordres : il rentre au
  port, sans ligne au journal (`keepStation`, dans `src/sim/naval.js`). Présent à la 2.12.4.
  La question est posée à Florian.
- **Pas de bandeau pour la nouvelle ligne** : Florian a demandé une ligne au journal. Le
  groupe n'appelle le joueur qu'à la relève, par « À décider ». La question est posée à
  Florian.
- **Des bandeaux qui se ferment tout seuls**, depuis le lot M2.10 : « Navires arrêtés avant
  la côte », pour un convoi comme pour un groupe, et « Navires en attente d'ordres » pour un
  groupe. La règle qui dit « le joueur a répondu » (`ANSWERED`, dans `src/ui/alertRules.js`)
  ne cherche l'unité que parmi les convois, et tient un navire arrêté pour déjà reparti. Lu
  dans le code et vérifié hors navigateur, pas vu dans une page. La question est posée à
  Florian.
- La fiche d'un groupe à sec propose encore ses ports, avec une distance prise jusqu'à
  l'entrée du chenal (`seaKmToPort`), même sans chemin. Plus ancien.

### Relecture par un agent neuf

Deux lectures par le même agent, sur une copie en lecture seule, avec ses propres scripts.

**Première lecture**, sur le premier commit (`9f88bdd`) : rien de bloquant, quatre défauts à
corriger, des remarques, deux défauts plus anciens.

| Trouvé | Ce qui est fait |
| --- | --- |
| 1. Un groupe d'une formation recevait le conseil « Tracez-lui une route à la main », qu'il ne peut pas suivre | Sa ligne dit « Retirez-le de sa formation… » |
| 2. « Rentrer au port » pour un groupe de soutien : le groupe arrêté n'avait aucune ligne, l'ordre du joueur étant muet | L'ordre du joueur donne la ligne |
| 3. Par radio, le groupe lâchait son tracé et s'arrêtait, sans raison au journal | La ligne paraît à la relève |
| 4. La fiche d'un groupe à sec lui conseillait encore un tracé | Un message propre au groupe à sec |
| 5. Le bandeau « Escorte à court » d'un groupe bloqué ne se fermait plus une fois à sec | Il se ferme |
| 6. Le rapport de quart proposait « Rentrer au port » à un groupe sans chemin | Plus de bouton |
| 7. Pas de bandeau pour la nouvelle ligne | Laissé : question à Florian |
| 8. Sous silence radio, la ligne donne la position du groupe | Gardé, et noté plus haut |
| 9. Le test déplaçait le groupe en mer libre avant de lui tracer une route | Le tracé part du loch, en quatre points |
| 10. Noms des groupes, liste de ce qui émet la ligne, aide en jeu | Corrigés |
| Plus ancien : la côte dite des milliers de fois | Corrigé |
| Plus ancien : un escorteur quitte sans le dire un convoi arrêté en mer | Laissé : question à Florian |

**Seconde lecture**, sur le deuxième commit (`168e54b`) : les points 1 à 6 sont clos. Aucun
navire ne bouge autrement : positions, états, routes, mazout et tirage au sort identiques à
chaque seconde sur ses montages, la 2.12.4 comprise. Un défaut neuf, et des points mineurs.

| Trouvé | Ce qui est fait |
| --- | --- |
| N1. Deux lignes identiques à la relève : un groupe hors de portée entend son chef et reçoit l'ordre par radio dans la même seconde | La ligne est dite quand le groupe s'arrête, pas tant qu'il est arrêté |
| N2. Dans un rapport de quart déjà écrit, la marque « sans chemin » restait figée | Le rapport suit l'état du groupe |
| N3. `coastSaid` n'était jamais oublié, et se déplaçait à chaque arrêt muet | Noté quand la ligne est dite ; oublié hors de la formation et au port |
| N4. La position donnée sous silence radio : faux pour un ordre reçu par radio | Le journal le dit |
| N5. « Retirez-le » après plusieurs noms ; le chef arrêté n'est pas nommé par la fiche | Texte refait ; le journal le dit |
| N6. « L'Atlantique n'en a aucun » : plus fort que la mesure ; un bandeau annoncé qui se ferme tout seul | Le journal le dit ; le défaut des bandeaux est une question à Florian |

Les corrections de la seconde lecture n'ont pas été relues par l'agent. Elles ont leurs
tests.

### Vérifications

- `npm test` : 554 tests verts (548 à la 2.12.4). Les six de plus sont dans
  `tests/ashore.test.js`. Aucun test existant n'est changé.
- `npm run lint` : propre. `dist/index.html` reconstruit.
- Essai de fumée entier : 370 vérifications, comme à la 2.12.4.
- Singe : 10 000 ordres par scénario, sur les cinq, en Réaliste et en Standard, sans
  problème. Un comptage à part, sur trois scénarios, n'a vu aucune des lignes nouvelles : le
  singe ne les couvre pas, les tests oui.
- Joueur automatique : dix parties rejouées sur la 2.12.2 et sur la 2.12.5, identiques.

### À faire

Les deux copies du projet (`claude/cahier-des-charges.md`, `claude/decisions-audit-m2.md`)
ne sont toujours pas refaites : voir « À faire », version 2.12.4.

## Table « ancienne clé → nouvelle place »

Toutes les clés de `data/i18n/fr.json` retirées ou récrites par ce chantier. Les textes des
bulles, des infobulles et des astuces cités ici sont donnés en entier dans les tables
suivantes.

| Ancienne clé | Texte (début) | Ce qui reste dans la fiche | Où est allé le reste |
| --- | --- | --- | --- |
| **Partout où l'on trace une route** | | | |
| `orders.drawHint` | Glissez depuis l'unité pour tracer sa route. Sur le tracé : glissez un… | — | 1re phrase de la bulle « Route et étapes » (`sheetHelpLead.route.draw`) ; astuce « Tracer et corriger » (`firstTips.sheet`) ; leçon 2 ; aide « Tracés et ordres sur la carte » |
| `orders.headingsHint` | Mesurez le cap avec la règle (glissez depuis l'unité), puis ajoutez l'… | — | 1re phrase de la bulle « Route et étapes » en ordres par caps (`sheetHelpLead.route.headings`) ; `firstTips.sheet.textHeadings` ; aide « Cap direct et étapes au cap » |
| `orders.followingRoute` | Suit son tracé ({n} point{s}). Glissez un point pour le déplacer, un «… | État : « Suit son tracé · {n} point{s}. » | Le geste : bulle « Route et étapes » |
| `orders.waitingRoute` | Tracé préparé ({n} point{s} après la sortie) : il attend l'appareillag… | État : « Tracé préparé · {n} point{s} : attend l'appareillage. » ; pour une escadrille, `orders.waitingRouteAir` (« … attend le décollage. ») | Le geste : bulle « Route et étapes » |
| `orders.endHintAir`<br>`orders.endHintAirNoGrid`<br>`orders.endHintSea` | Fin : durée (6, 1 h 30), heure (14:20), carré (J5) ou position (51N 1E… | — | Infobulle du champ « Fin » (`tips.legEnd.*`) ; bulles `routeAir` et `routeEscort` ; aide « Cap direct et étapes au cap » |
| `orders.pointHintAir`<br>`orders.pointHintSea` | ↑ ↓ règlent l'altitude que l'escadrille vise en allant vers ce point.… | — | Bulle « Route et étapes » ; infobulle de « Supprimer ce point » (`tips.pointDelete`) ; astuce « Un point choisi » (`firstTips.point`) ; aide « Tracés et ordres sur la carte » |
| `orders.awaitedRoute` | Tracé de {n} point{s} en attente : il part par radio à la relève de {h… | État : « Tracé de {n} point{s} en attente : il part par radio à la relève de {hour} h. » | « En ocre, modifiable » : bulle « Communications », aide « Silence radio » |
| `orders.awaitedRouteShip` | Tracé de {n} point{s} confié à {group} : il sera remis à la rencontre.… | État, sans « Il reste sur la carte, en ocre » | — |
| `orders.awaitedLegs` | En ocre : pas encore transmis. Ces ordres partent par radio à la relèv… | État : « En ocre : à transmettre à la relève de {hour} h. » | Le reste : bulle « Communications », aide « Silence radio » |
| `orders.exitStepHint` | La sortie attend l'ordre d'appareiller (le bouton, ou l'heure programm… | — | Bulle « Route et étapes » d'un groupe (`sheetHelp.routeEscort.draw`) ; astuce « Au port : la sortie » (`firstTips.exit.text`) ; aide « Appareiller » |
| `orders.exitStepHintHeadings` | La sortie attend l'ordre d'appareiller (le bouton, ou l'heure programm… | — | La même bulle en ordres par caps, sans l'anneau (`sheetHelp.routeEscort.headings`) ; `firstTips.exit.textHeadings` |
| `orders.convoyEnd.hint` | Sans ordre, un convoi s'arrête au bout d'un tracé et attend ; au bout… | — | Bulle « Route et étapes » d'un convoi (`sheetHelp.routeConvoy`) ; aide « Fin de route d'un convoi » |
| `orders.convoyEnd.hintNow` | Le convoi n'a plus rien à suivre : l'ordre choisi ici s'exécute tout d… | — | Infobulle de la liste « Et maintenant » (`tips.convoyEndNow`) ; bulle `routeConvoy` |
| `orders.convoyEnd.autoPort` | Ce tracé passe près de l'entrée de ce chenal et finit vers ce port : s… | État : « Sans autre ordre, le convoi entre de lui-même dans ce port. » | Le reste : bulle `routeConvoy` (dernière phrase), aide « Fin de route d'un convoi » |
| **Escadrilles** | | | |
| `orders.scrambleHint` | Glissez depuis l'aérodrome vers le raid : l'escadrille prête décolle e… | — | Retirée des deux endroits (fiche d'une escadrille, onglet Ordres d'un aérodrome) ; leçon 1 ; bulle `routeAir.draw` ; aide « Intercepter un raid, couvrir un convoi » |
| `orders.scrambleHintHeadings` | Préparez un cap direct ou des étapes, puis faites décoller l'escadrill… | — | Bulle `routeAir.headings` : « Au sol, préparez des étapes, puis faites décoller l'escadrille : elles attendent le décollage. » |
| `orders.scheduleHint`<br>`orders.understood` | Programmer un départ : l'heure saisie est celle de l'ordre. L'unité pa… | — | Astuce de première fois « Programmer un départ » (`firstTips.schedule`, `firstTips.understood`) ; aide « Programmer un départ » |
| `orders.scheduledRouteHint` | Glissez depuis l'aérodrome pour tracer la route : elle attend le décol… | État, seulement sans route ni étapes : « Sans route ni étapes : patrouillera au-dessus de sa base. » (`orders.scheduledNoRoute`) | Le geste : bulles `routeAir` et `groundPlain` |
| `orders.interceptHint` | Le contrôleur guide l'escadrille et la fait monter au-dessus du raid.… | — | Infobulle des boutons « Intercepter » (`tips.intercept`) ; bulle « Mission » ; aide « Intercepter un raid, couvrir un convoi » |
| `orders.coverHint` | L'escadrille tourne au-dessus du convoi et le suit. | — | Infobulle des boutons « Couvrir » (`tips.cover`) ; bulle « Mission » |
| `orders.letGo`<br>`orders.letGoMany` | Désengagée de {raids} : elle laisse ce raid tranquille, quelle que soi… | État : « Désengagée de {raids}. » | La règle : infobulle de « Rompre » (`cmd.breakOffTitle`), bulle « Mission », aide « Face à l'ennemi » |
| `sheet.roleHint.watch`<br>`sheet.roleHint.coastal` | Section de guet : elle ne combat pas. Ce qu'elle voit est plotté avec… | Onglet Fiche technique, au-dessus de la carte de l'avion (`cards.role.*`) | Aide « Intercepter un raid, couvrir un convoi » |
| `unit.memberHintAir`<br>`unit.memberHintSea` | Les ordres se donnent à la formation : elle décolle, vole et rentre en… | État : « Ordres : par {name}. » (`unit.ordersVia`), avec « Voir la formation » | Aide « Formations » et « Groupes de soutien ». (La fiche d'un membre n'a pas de section, donc pas de « ? » ; les bulles « Formation » et « Groupe de soutien » sont sur la fiche d'une unité hors formation, à côté du bouton qui en crée une.) |
| **Convois** | | | |
| `orders.sailHint` | Le convoi attend au port : préparez ses étapes, puis donnez l'ordre d'… | — | Supprimée de la fiche (doublon). L'infobulle d'« Appareiller » dit son action (`tips.sailConvoy` ; `tips.sailConvoyHeadings` en ordres par caps) |
| `orders.sailScheduledHint` | Tracez la route depuis le port, ou préparez des étapes : elles attende… | — | Bulle « Au port : appareillage » (`sheetHelp.convoyPort`) ; aide « Appareiller » |
| `orders.speedHint` | Au maximum, des navires lents décrochent et deviennent des traînards.… | — | Infobulle de la vitesse maximale d'un convoi (`tips.boostConvoy`) et du zigzag (`tips.zigzagOn`, `tips.zigzagOff`) ; aide « Vitesse, zigzag et traînards » |
| `orders.zigzagOn`<br>`orders.zigzagOff` | Zigzag : oui | — | `tips.zigzagOn`, `tips.zigzagOff` |
| `sheet.stragglerHint` | Un navire tombé derrière son convoi : seul, sans escorte, une proie fa… | État : « Traînard : seul, sans escorte. » (`sheet.straggler`), ou « Traînard, tombé derrière son convoi : sous l'escorte de {group}. » (`sheet.stragglerEscorted`) | Aide « Vitesse, zigzag et traînards » |
| **Groupes d'escorte et groupes de soutien** | | | |
| `orders.exitHint` | Choisir une sortie en fait la première étape du groupe : elle se dessi… | — | Bulle « Au port : sortie et appareillage » (`sheetHelp.port`) ; infobulle d'« Appareiller » réduite à son action (`tips.sailEscort`) ; aide « Appareiller » |
| `orders.exitHintNoChannel` | Appareiller : le groupe sort au large du port et y attend vos ordres,… | — | Infobulle d'« Appareiller » dans un port sans chenal (`tips.sailEscortNoChannel`) ; bulle `portPlain` |
| `orders.sailScheduledHintEscort` | À l'heure dite, le groupe appareille avec ce qui est préparé : sa sort… | — | Bulle « Au port » ; aide « Programmer un départ » |
| `orders.joinHint` | Le groupe prend station dès qu'il est à moins de 15 km d'un convoi. «… | — | Bulle « Convois » ; infobulle de « Rejoindre … » (`tips.join`) ; aide « Rejoindre un convoi » |
| `orders.behaviourHint`<br>`orders.behaviours.stay`<br>`orders.behaviours.hunt` | Rester : le groupe garde son poste et n'attaque qu'un U-Boot qu'il peu… | — | Une phrase par bouton, barre de commandes (`tips.behaviour.stay`, `tips.behaviour.hunt`) ; bulle « Chasse aux U-Boote » ; aide « Chasse aux U-Boote » |
| `orders.patternHint` | Grenadage plein : dix grenades par passe. Économe : cinq, avec moins d… | — | Bulle « Chasse aux U-Boote » (les passes à blanc) ; les infobulles de « Plein » et « Économe » existaient ; aide « Chasse aux U-Boote » |
| `orders.dryHint` | Plus de mazout : le groupe rentre au port le plus proche, à {kn} nœuds… | Alerte raccourcie (`orders.dry`) : « À sec : rentre au port le plus proche, {kn} nœuds au plus. Seul le port peut changer. » | — |
| `comms.channel.radio` | En haute mer, sous silence radio : la position est une estimation, et… | État raccourci : « En haute mer, sous silence radio : position estimée, ordres par radio à la relève de {hour} h. » | Le B-Dienst : bulle « Communications », aide « Silence radio » |
| `comms.askPositionHint` | Le navire répond par radio à la relève de {hour} h : un point sûr pour… | — | Infobulle de « Demander la position » (`tips.askPosition`) ; bulle « Communications » |
| `unit.groupHint` | Tracez la route depuis le groupe de soutien : ses groupes suivent le c… | — | Bulles « Gérer la formation » (`sheetHelp.manageSea`) et `routeGroup` ; aide « Groupes de soutien » |
| **Big wings et rassemblements** | | | |
| `unit.wingHintGround`<br>`unit.wingHintAir`<br>`unit.wingHintGroundHeadings`<br>`unit.wingHintAirHeadings` | Glissez depuis le chef (ou son aérodrome) pour tracer la route de la f… | — | Bulle « Route et étapes » d'une big wing (`sheetHelp.routeWing.draw` et `.headings`) ; aide « Formations » |
| `rally.routeHint` | Route après le rendez-vous : glissez depuis le point RV sur la carte (… | État : « Route après le rendez-vous : {n} point{s}. » ou « Pas de route après le rendez-vous : la formation tournera au-dessus du point. » (`rally.routeAfter`, `rally.routeNone`) | Le geste : bulle « Lieu du rassemblement », aide « Rassemblement » |
| `rally.timeSet` | Rendez-vous à {time} : la formation part à cette heure ; les premiers… | État : « Rendez-vous à {time}. » | Le reste : bulle « Lieu du rassemblement » |
| `rally.missingHintAir`<br>`rally.missingHintSea` | Au rendez-vous, s'il manque une escadrille, la question vous est posée… | — | Bulle « Lieu du rassemblement » ; une infobulle par bouton (`tips.missing.wait`, `.slow`, `.go`) |
| `rally.leaderHint`<br>`rally.leaderHintSea` | Sur le chef : les membres décollent à leur heure et rejoignent le chef… | — | Bulle « Lieu du rassemblement » ; infobulle de « Sur le chef » (`tips.rallyLeaderAir`, `tips.rallyLeaderSea`) et de « Sur un point » (`tips.rallyPoint`) |
| `rally.aid.auto`<br>`rally.aid.eta`<br>`rally.aid.none` | Arcade : les départs sont calculés pour que tous arrivent ensemble. | — | Dernière phrase de la bulle « Lieu du rassemblement », selon l'aide à l'interception (`sheetHelpLead.rally.*`) |
| `unit.mergeHint` | Toutes les unités de l'autre formation rejoignent celle-ci, à la suite… | — | Infobulle des boutons « Prendre … » (`tips.merge`) ; bulles « Gérer la formation » |
| **Installations, contacts et panneau de droite** | | | |
| `logistics.minHint` | Ordre permanent : quand le stock (trains en route compris) passe sous… | — | Infobulle du champ (`tips.minStock`) ; bulle « Stock minimum » |
| `logistics.minAuto` | Arcade : seuil automatique de {n} t. | — | Supprimée : le champ montre le seuil en grisé. En Arcade, l'infobulle du champ le dit (`tips.minStockAuto`) |
| `logistics.trainHint` | Un train compte au plus {wagons} wagons : citernes de {fuel} t pour le… | — | Infobulle des champs de chargement (`tips.trainLoad`) ; bulle « Envoyer un train » |
| `logistics.perAircraft` | {n} t de matériel par avion | Ligne du tableau : « Matériel par avion · 8 t » | — |
| `sheet.detectedAt` | Détecté à {time} | Ligne du tableau : « Détecté · 12:02 » | — |
| `sheet.uplotHint` | Les deux cercles grandissent avec l'âge du plot : en tirets, ce que le… | Légende : « Tirets : en surface · pointillé : en plongée. » (`sheet.uplotLegend`) | Les vitesses : aide « Repères et contacts U-Boot » |
| `sheet.ucontactHint` | Le U-Boot est suivi tant qu'il reste en vue ou au contact de l'ASDIC.… | — | Aide « Repères et contacts U-Boot » |
| `panel.hint`<br>`panel.hintHeadings` | Cliquez sur une unité ou une installation pour ouvrir sa fiche à droit… | Seulement tant qu'aucune fiche n'a été ouverte ; sans « à droite de la carte » | « Revoir les astuces » la fait revenir |
| `offers.intro` | Avant le prêt-bail, la Grande-Bretagne paie comptant. Les convois part… | — | Bulle du « ? » de « Achats en Amérique » (`sheetHelp.offers`) ; aide « Achats en Amérique » |
| `offers.forecastHint`<br>`offers.forecastHintLend` | Sans compter les pertes à venir, ni un éventuel prêt-bail. « Achetable… | — | Infobulle du titre « Prévision de tonnage » (`tips.forecast`, `tips.forecastLend`) ; aide « Achats en Amérique » |
| **Ailleurs à l'écran** | | | |
| `roster.intro` | Choisissez un aérodrome, puis réglez chaque escadrille : son état main… | — | Bulle du « ? » du titre de la page Effectifs (`sheetHelp.roster`) ; aide « La page Effectifs » |
| `formations.intro.air`<br>`formations.intro.naval` | Une big wing est une seule unité : une fiche, les mêmes ordres pour to… | — | Bulle du « ? » du titre de la page Formations (`sheetHelp.formationsAir`, `.formationsNaval`) |
| `cards.intro` | Les chiffres que le jeu utilise, proches de ceux de l'époque. Le plafo… | — | Bulle du « ? » du titre de la page Fiches techniques (`sheetHelp.cards`) |
| `watch.decideHint` | Une décision laissée de côté reste dans les rapports suivants, sans ar… | — | Infobulle du titre « À décider » (`tips.decide`) ; aide « Le rythme des quarts » |
| `watch.decide.marker` | {convoy} : {n} repère(s) U-Boot sur sa route dans les 24 heures ({plot… | Sans la parenthèse du geste : « … Changer de route, ou la garder. » | — |
| `settings.seaCommsHint`<br>`settings.watchStopsHint`<br>`settings.alertSpeedsHint`<br>`settings.sheetHint`<br>`settings.sheetHelpHint`<br>`settings.viewZonesHint`<br>`settings.devHint` | Silence radio (dans l'Atlantique) : hors des eaux suivies — eaux fermé… | — | Un « ? » par réglage (`sheetHelp.setSeaComms`, `.setWatchStops`, `.setAlertSpeeds`, `.setSheetPos`, `.setSheetHelp`, `.setViewZones`, `.setDev`) |
| `menu.loadIntro` | La partie en cours, ses cinq dernières sauvegardes automatiques (une p… | — | Bulle du « ? » du titre de la page Charger (`sheetHelp.load`) |
| `sheet.helpToggle` | Aide de cette section | — | Remplacée par `help.mark` (« Aide », le nom du « ? ») |
| `help.sheet`<br>`help.air`<br>`help.sea`<br>`help.time`<br>`help.games`<br>`help.keys` | La fiche d'une unité s'ouvre quand on clique l'unité, sur la carte ou… | — | `help.rubrics.<onglet>` : les mêmes textes, coupés en 44 rubriques titrées |
| `unit.stackTab`<br>`unit.siteTab` | {name} : ouvrir sa fiche (les unités superposées sur la carte ont chac… | Infobulle d'un onglet de pile, sans sa parenthèse | L'explication : aide « Unités superposées » |
| `cmd.breakOffTitle` | Désengager {raid} (D) : sortir du combat, tourner sur place et laisser… | Infobulle de « Rompre », avec la règle : « … et laisser ce raid tranquille jusqu'à un nouvel ordre sur lui » | — |
| `profile.window` | zone de combat possible | Légende des bandes du profil de montée (jamais affichée jusqu'ici) : « zone de combat possible » (ocre), à côté de « avec l'avantage de l'altitude » (vert, `profile.advantage`) | — |

Inchangées, mais passées du style d'aide au style d'état (lot 1) : `orders.followingUntilRelief`,
`orders.noLeg`, `orders.noLegReady`, `orders.awaitedLand` (alerte), `orders.convoyEnd.intoPort`,
`orders.convoyEnd.intoPortVia`, `orders.convoyEnd.waiting`, `orders.alertNow`,
`orders.manualNow`, `orders.recall`, `orders.sailJoin`, `orders.chargesSpare` et ses sœurs,
`comms.channel.direct`, `comms.channel.lamp`, `rally.underWay`, `sheet.noneHere`,
`sheet.noAttack`, `logistics.unloading`, `offers.congress` (alerte), `offers.lendLease`,
`orders.rosterOverrideUntil` et ses sœurs, `formations.startHint.*`, `formations.total.*`,
`formations.addMore`, `cards.notes.*`, `reports.none`, `reports.noSquadron`,
`reports.naval.noPass`, `watch.convoysNone`, `watch.signalsNone`, `watch.none`,
`watch.noneFiltered`.

Récrites pour d'autres raisons : `settings.sheetHelpChoices.folded` (« Masquées (un « ? » par
section) »), `help.steps` et `help.scenario.hiver-atlantique` (résumé et lien vers la
rubrique), `help.images.sheet` et `help.images.escort` (légendes des images refaites), les
noms des leçons et les titres de leurs scénarios (renumérotés), la fin des leçons 1 et 5,
`tutorial.lessons.supply.steps.base.text` (« Carburant bas »), `menu.trainingText`,
`menu.trainingFirst`, `menu.trainingIntro` (cinq leçons).

## Textes des bulles (à relire)

Une bulle tient en deux à quatre phrases (`tests/sheethelp.test.js` le vérifie pour chaque
réglage du jeu), puis vient son lien « Plus dans l'aide : « rubrique » ».

| Bulle | Où | Texte | Lien « Plus dans l'aide » |
| --- | --- | --- | --- |
| `ground` | Fiche d'une escadrille ou d'une big wing, section « Au sol » (avec la fatigue) | Le délai d'un état d'alerte, c'est le temps pour être en l'air après l'ordre de décoller. Monter d'un cran prend la différence (du repos à l'alerte : 1 h 55) ; descendre est immédiat. Seul le Repos repose vraiment : Disponible repose peu, l'Alerte fatigue un peu, le Cockpit davantage. Un départ programmé donne l'ordre à l'heure saisie : l'escadrille part ensuite selon son état. | Air · « États d'alerte » |
| `groundPlain` | La même section, sans la fatigue | **Tracé :** « Programmer » donne l'ordre de décoller à l'heure saisie, une fois ou chaque jour. Avec un départ programmé, la route tracée depuis l'aérodrome et les étapes préparées attendent l'heure ; sans lui, un tracé depuis l'aérodrome fait décoller tout de suite. Sans route ni étapes, l'escadrille patrouille au-dessus de sa base.<br>**Ordres par caps :** « Programmer » donne l'ordre de décoller à l'heure saisie, une fois ou chaque jour. Les étapes préparées attendent le décollage. Sans étapes, l'escadrille patrouille au-dessus de sa base. | Air · « Programmer un départ » |
| `routeAir` | Escadrille, section « Route et étapes » | **Tracé :** Un carré choisi se règle avec ↑ ↓ : c'est l'altitude que l'escadrille vise en allant vers ce point. Une étape au cap se donne sous « Nouvelle étape » : un cap, puis une fin (durée, heure, position, ou carré là où la carte a sa grille) ; sans fin, elle dure jusqu'à nouvel ordre. Au sol, une route tracée depuis l'aérodrome fait décoller l'escadrille prête ; avec un départ programmé, elle attend l'heure.<br>**Ordres par caps :** Une étape, c'est un cap, puis une fin (durée, heure, position, ou carré là où la carte a sa grille) ; sans fin, elle dure jusqu'à nouvel ordre. En vol, « Cap direct » donne un cap à suivre tout de suite. Au sol, préparez des étapes, puis faites décoller l'escadrille : elles attendent le décollage. *(précédé de la phrase du tracé, ci-dessous)* | La fiche · « Tracés et ordres sur la carte » |
| `routeWing` | Big wing, section « Route et étapes » | **Tracé :** Toutes les escadrilles de la formation suivent la route du chef, à la vitesse de la plus lente. Décollée ensemble, elle se rassemble au-dessus du chef avant de partir. Un carré choisi se règle avec ↑ ↓ : c'est l'altitude visée en allant vers ce point.<br>**Ordres par caps :** Donnez un cap ou des étapes au chef : toutes les escadrilles de la formation le suivent, à la vitesse de la plus lente. Décollée ensemble, elle se rassemble au-dessus du chef avant de partir. *(précédé de la phrase du tracé, ci-dessous)* | Air · « Formations : big wing et groupe de soutien » |
| `routeEscort` | Groupe d'escorte, section « Route et étapes » | **Tracé :** Au port, la sortie choisie est la première étape du groupe : elle attend « Appareiller » ou l'heure programmée, et se prolonge depuis l'anneau à son bout ou par des étapes au cap. Une étape au cap prend une fin (durée, heure ou position) ; sans fin, elle dure jusqu'à nouvel ordre. La liste de fin de route dit ce que le groupe fait ensuite : attendre, garder le cap, rejoindre un convoi, chasser ou entrer dans un port.<br>**Ordres par caps :** Au port, la sortie choisie est la première étape du groupe : elle attend « Appareiller » ou l'heure programmée, et se prolonge par des étapes au cap, qui partent du bout de la sortie. Une étape prend une fin (durée, heure ou position) ; sans fin, elle dure jusqu'à nouvel ordre. La liste de fin de route dit ce que le groupe fait ensuite : attendre, garder le cap, rejoindre un convoi, chasser ou entrer dans un port. *(précédé de la phrase du tracé, ci-dessous)* | Mer · « Appareiller » |
| `routeGroup` | Groupe de soutien, section « Route et étapes » | Les groupes du groupe de soutien suivent le chef en ligne de file. Au port, la sortie choisie est leur première étape : elle attend « Appareiller » ou l'heure programmée. Quand le plus court arrive au bout de son autonomie, tous rentrent. *(précédé de la phrase du tracé, ci-dessous)* | Mer · « Groupes de soutien » |
| `routeConvoy` | Convoi, section « Route et étapes » | Sans ordre, un convoi s'arrête au bout d'un tracé et attend ; au bout de ses étapes, il garde le cap. La liste de fin de route en décide autrement, tout de suite s'il n'a plus rien à suivre : « Entrer à… » le mène par le large à l'entrée du chenal choisi, où le pilote monte à bord ; « Reprendre la route de l'Amirauté » la rejoint au prochain point devant lui. Un tracé qui passe près de l'entrée d'un chenal et finit vers son port y entre de lui-même. *(précédé de la phrase du tracé, ci-dessous)* | Mer · « Fin de route d'un convoi » |
| `mission` | Escadrille de chasse ou big wing, section « Mission » | « Couvrir » fait tourner l'escadrille au-dessus du convoi, qu'elle suit. En Arcade, « Intercepter » laisse le contrôleur la guider et la faire monter au-dessus du raid ; sa chance dépend de la couverture radar au point de rencontre. « Rompre », dans la barre de commandes, la désengage d'un raid : elle le laisse tranquille, quelle que soit son attitude, jusqu'à un nouvel ordre sur lui. | Air · « Face à l'ennemi » |
| `missionCover` | Patrouille de Coastal Command, section « Mission » | « Couvrir » fait tourner l'escadrille au-dessus du convoi, qu'elle suit. Coastal Command couvre tout convoi en mer : il voit les U-Boote en surface et les oblige à plonger, sans combattre les raids. | Air · « Intercepter un raid, couvrir un convoi » |
| `formation` | Escadrille, section « Formation » | Une big wing est une seule unité : les ordres se donnent à la formation, qui décolle, vole et rentre ensemble. Chaque escadrille garde son état d'alerte et peut partir à sa propre heure. | Air · « Formations : big wing et groupe de soutien » |
| `group` | Groupe d'escorte, section « Groupe de soutien » | Un groupe de soutien réunit des groupes d'escorte : les ordres se donnent au groupe de soutien, dont les groupes appareillent, escortent et rentrent ensemble. Quand le plus court arrive au bout de son autonomie, tous rentrent. | Mer · « Groupes de soutien » |
| `manageAir` | Big wing, section « Gérer la formation » | Une big wing est une seule unité : une fiche, les mêmes ordres pour toutes ses escadrilles. Une escadrille à court d'essence ou de munitions la quitte et rentre ; le chef suivant prend la tête. « Composer… » ouvre la page Formations, pour ajouter une escadrille ou changer de chef ; « Dissoudre » rend à chacune ses propres ordres. Dans l'onglet Membres, « Prendre… » fait passer ici toutes les escadrilles d'une autre big wing. | Air · « Formations : big wing et groupe de soutien » |
| `manageSea` | Groupe de soutien, section « Gérer la formation » | Les ordres donnés au groupe de soutien valent pour tous ses groupes, qui suivent le chef en ligne de file. Quand le plus court arrive au bout de son autonomie, tous rentrent. « Composer… » ouvre la page Formations ; « Dissoudre » rend à chaque groupe ses propres ordres. Dans l'onglet Membres, « Prendre… » fait passer ici tous les groupes d'un autre groupe de soutien. | Mer · « Groupes de soutien » |
| `convoyPort` | Convoi au port, section « Au port : appareillage » | **Tracé :** Un tracé tiré depuis le port fait appareiller le convoi tout de suite. Des étapes préparées attendent « Appareiller », dans la barre de commandes. Avec un appareillage programmé, tracé et étapes attendent l'heure dite. Sans rien de préparé à cette heure, le convoi n'a nulle part où aller, et l'ordre attend.<br>**Ordres par caps :** Des étapes préparées attendent « Appareiller », dans la barre de commandes, ou l'heure programmée. Sans étape préparée à cette heure, le convoi n'a nulle part où aller, et l'ordre attend. | Mer · « Appareiller » |
| `port` | Groupe d'escorte au port, section « Au port : sortie et appareillage » | **Tracé :** Choisir une sortie en fait la première étape du groupe : en rade, ou par un chenal jusqu'au large. Elle attend « Appareiller » ou l'heure programmée ; sans sortie choisie, un tracé tiré depuis le port part tout de suite. À l'heure dite, le groupe appareille avec ce qui est préparé, ou sort en rade et y attend vos ordres s'il n'y a rien.<br>**Ordres par caps :** Choisir une sortie en fait la première étape du groupe : en rade, ou par un chenal jusqu'au large. Elle attend « Appareiller » ou l'heure programmée, avec les étapes au cap qui la suivent. À l'heure dite, le groupe appareille avec ce qui est préparé, ou sort en rade et y attend vos ordres s'il n'y a rien. | Mer · « Appareiller » |
| `portPlain` | Groupe d'escorte dans un port sans chenal, section « Au port : appareillage » | **Tracé :** « Appareiller » fait sortir le groupe au large du port, où il attend vos ordres. Un tracé tiré depuis le port part tout de suite. Avec un appareillage programmé, tracé et étapes attendent l'heure dite.<br>**Ordres par caps :** « Appareiller » fait sortir le groupe au large du port, où il attend vos ordres ou prend les étapes préparées. Avec un appareillage programmé, les étapes attendent l'heure dite. | Mer · « Appareiller » |
| `comms` | Navire en mer, section « Communications (silence radio) » | En haute mer, sous silence radio, la position d'un navire est une estimation et vos ordres partent par radio à la relève suivante. D'ici là ils restent sur la carte, en ocre, et se modifient encore. Une route envoyée par radio peut être lue par le B-Dienst ; au projecteur d'un avion en vue, ou portée par un groupe d'escorte, elle ne l'est pas. « Demander la position » fait répondre le navire à la relève : un point sûr pour vous, un relèvement pour les U-Boote. | Mer · « Silence radio » |
| `convoys` | Groupe d'escorte, section « Convois » | Le groupe prend station dès qu'il est à moins de 15 km d'un convoi. « Rejoindre » calcule lui-même la route d'interception (sauf en Réaliste) et contourne la terre ; « Rentrer au port » aussi. Une route qui finit aux abords d'un port y entre. | Mer · « Rejoindre un convoi » |
| `uboats` | Groupe d'escorte, section « Chasse aux U-Boote » | Rester : le groupe garde son poste et n'attaque qu'un U-Boot qu'il peut rejoindre sans lâcher son convoi (30 min et 15 km au plus). Chasser : il quitte le convoi pour un contact frais et revient seul, U-Boot coulé, contact perdu ou grenades tombées au tiers gardé pour le convoi ; le convoi reste sans escorte pendant ce temps. Grenadage plein : dix grenades par passe ; économe : cinq, avec moins de chances mais deux fois plus de passes. À vide, le groupe passe encore, à blanc : le U-Boot reste en plongée et perd le convoi. | Mer · « Chasse aux U-Boote » |
| `rallyAir` | Big wing, onglet Rassemblement, « Lieu du rassemblement » | **Tracé :** Sur le chef : les membres décollent à leur heure et rejoignent le chef, qui les attend au-dessus de sa base (15 min au plus). Sur un point : avec une heure de rendez-vous, la formation part à cette heure et les premiers arrivés l'attendent ; pour la route d'après, glissez depuis le point RV sur la carte. S'il manque une escadrille à l'heure, la question vous est posée : attendre (pas plus que le délai saisi), partir lentement pour être rattrapé, ou partir sans elle ; sans réponse, le choix fait ici s'applique.<br>**Ordres par caps :** Sur le chef : les membres décollent à leur heure et rejoignent le chef, qui les attend au-dessus de sa base (15 min au plus). Sur un point : avec une heure de rendez-vous, la formation part à cette heure et les premiers arrivés l'attendent sur place. S'il manque une escadrille à l'heure, la question vous est posée : attendre (pas plus que le délai saisi), partir lentement pour être rattrapé, ou partir sans elle ; sans réponse, le choix fait ici s'applique. *(suivi de la phrase de l'aide au rassemblement, ci-dessous)* | Air · « Rassemblement » |
| `rallySea` | Groupe de soutien, onglet Rassemblement, « Lieu du rassemblement » | **Tracé :** Sur le chef : le chef appareille à son heure avec ses propres ordres ; chaque groupe appareille à la sienne, le rejoint en mer et prend son poste. Sur un point : avec une heure de rendez-vous, le groupe de soutien part à cette heure et les premiers arrivés l'attendent ; pour la route d'après, glissez depuis le point RV sur la carte. S'il manque un groupe à l'heure, le choix fait ici s'applique : attendre (pas plus que le délai saisi), partir lentement pour être rattrapé, ou partir sans lui.<br>**Ordres par caps :** Sur le chef : le chef appareille à son heure avec ses propres ordres ; chaque groupe appareille à la sienne, le rejoint en mer et prend son poste. Sur un point : avec une heure de rendez-vous, le groupe de soutien part à cette heure et les premiers arrivés l'attendent sur place. S'il manque un groupe à l'heure, le choix fait ici s'applique : attendre (pas plus que le délai saisi), partir lentement pour être rattrapé, ou partir sans lui. *(suivi de la phrase de l'aide au rassemblement, ci-dessous)* | Mer · « Groupes de soutien » |
| `minStock` | Aérodrome ou usine, onglet Ordres, « Stock minimum » | Le stock minimum est un ordre permanent : quand le stock (trains en route compris) passe sous ce seuil, un train part du port le mieux placé. Champ vide : pas d'ordre. En Arcade, le seuil est automatique. | Air · « Trains et stocks » |
| `train` | Port ou dépôt, onglet Ordres, « Envoyer un train » | Un train compte au plus {wagons} wagons : citernes de {fuel} t pour le carburant, wagons couverts de {materiel} t pour le reste. Il lui faut au moins {min} t. Un petit train prend quand même un des trains de la ligne. | Air · « Trains et stocks » |
| `offers` | Panneau de droite, onglet Logistique, « Achats en Amérique » | Avant le prêt-bail, la Grande-Bretagne paie comptant. Les convois partent chargés à plein tant que la réserve le permet ; ce qu'elle ne peut plus payer part sur lest. | Mer · « Achats en Amérique » |
| `roster` | Page Effectifs, titre | Choisissez un aérodrome, puis réglez chaque escadrille : son état maintenant, son plan de chaque jour (de 00:00 à 24:00, il se répète) ou, case cochée, un plan d'exception pour les prochaines {n} h en heures H. Un état choisi à la main garde la main jusqu'à « Retour au planning ». | Air · « La page Effectifs » |
| `formationsAir` | Page Formations, titre (big wings) | Une big wing est une seule unité : une fiche, les mêmes ordres pour toutes ses escadrilles. Elle décolle ensemble, se rassemble au-dessus de son chef, puis vole à la vitesse de la plus lente. Une escadrille à court d'essence ou de munitions la quitte et rentre ; le chef suivant (★) prend la tête. | Air · « Formations : big wing et groupe de soutien » |
| `formationsNaval` | Page Formations, titre (groupes de soutien) | Un groupe de soutien réunit des groupes d'escorte : ils appareillent, escortent et chassent ensemble. Quand le plus court d'entre eux arrive au bout de son autonomie, tout le groupe rentre au port. | Mer · « Groupes de soutien » |
| `cards` | Page Fiches techniques, titre | Les chiffres que le jeu utilise, proches de ceux de l'époque. Le plafond limite l'altitude qu'on peut ordonner. | La fiche · « Fiches techniques » |
| `load` | Menu principal, page Charger, titre | La partie en cours, ses cinq dernières sauvegardes automatiques (une par jour de jeu, toutes les deux heures de jeu dans une bataille d'une journée), la dernière de chacune des parties d'avant (cinq au plus) et vos sauvegardes manuelles. Charger une sauvegarde remplace la partie en cours, qui est d'abord gardée parmi les sauvegardes automatiques. | Parties et réglages · « Sauvegardes » |
| `setSeaComms` | Réglages, « Communications en mer » | Silence radio (dans l'Atlantique) : hors des eaux suivies — eaux fermées aux U-Boote, approches des ports, couverture des radars côtiers — vos navires ne sont vus que par estimation. Un ordre part par radio à la relève suivante, au projecteur si un de vos avions est en vue, ou confié à un groupe qui rejoint le convoi. | Mer · « Silence radio » |
| `setWatchStops` | Réglages, « Arrêt aux relèves » | Dans l'Atlantique, un rapport s'écrit à chaque relève de quart (0, 4, 8, 12, 16 et 20 h), que le jeu s'arrête ou non : onglet « Signaux » du journal. Entre deux relèves, le jeu ne s'arrête que pour la première attaque d'un convoi dans la nuit. | Temps et alertes · « Le rythme des quarts » |
| `setAlertSpeeds` | Réglages, « Vitesse du jeu à chaque alerte » | Avec « Ralentir le temps à chaque alerte », chaque alerte ramène le jeu au plus à la vitesse choisie ici. En mer, tout passe à ×1 par défaut : on décide, puis on accélère soi-même. | Temps et alertes · « Les alertes ralentissent le temps » |
| `setSheetPos` | Réglages, « Fiche d'unité » | Tirez le bord de la fiche pour l'élargir (ou la grandir en bas). Ses sections se replient d'un clic sur leur titre et restent comme vous les laissez. | La fiche · « Place et taille de la fiche » |
| `setSheetHelp` | Réglages, « Aides des fiches » | Masquées, les aides d'une fiche s'ouvrent section par section avec le « ? ». Affichées, leur texte reste écrit sous le titre de chaque section : utile pour débuter. | La fiche · « Lire une fiche » |
| `setTips` | Réglages, « Revoir les astuces » | Cinq astuces courtes s'affichent au coin de la carte, chacune la première fois qu'elle sert, jamais pendant une leçon. « Revoir les astuces » les fait revenir, chacune à son occasion ; la phrase « Cliquez sur une unité… » du panneau de droite revient aussi. | Parties et réglages · « Astuces de première fois » |
| `setViewZones` | Réglages, « Zones de vue des unités » | Ce que voient les unités, de jour ou de nuit. Un avion : son rayon de vue sur les autres avions (à même altitude ; de bien plus haut ou plus bas, moitié moins loin) et, pour une patrouille côtière, sur un U-Boot en surface. Un groupe d'escorte : un U-Boot en surface (vigies, radar s'il en a) et en plongée (ASDIC). | Mer · « Repères et contacts U-Boot » |
| `setDev` | Réglages, « Mode développeur » | Pour contrôler les scénarios : les vraies positions ennemies en magenta et un onglet « Ennemis ». Il ne change rien à la partie. Le cocher demande le mot de passe. | Parties et réglages · « Réglages de la partie, réglages du joueur » |

Les phrases qui dépendent d'un réglage :

| Phrase | Quand | Texte |
| --- | --- | --- |
| `sheetHelpLead.route.draw` | Début d'une bulle « Route et étapes », ordres par tracé | Glissez depuis l'unité pour tracer sa route ; sur le tracé, glissez un carré pour déplacer son point, un « + » pour en ajouter un, l'anneau du bout pour prolonger, et double-cliquez un carré (ou Suppr) pour retirer son point. |
| `sheetHelpLead.route.headings` | La même, en ordres par caps (Réaliste) | En ordres par caps, la route se donne en étapes : mesurez le cap à la règle (glissez depuis l'unité), puis ajoutez l'étape mesurée ou tapez-la sous « Nouvelle étape ». |
| `sheetHelpLead.rally.auto` | Fin de la bulle du rassemblement, en Arcade | Les départs sont calculés pour que tous arrivent ensemble. |
| `sheetHelpLead.rally.default` | En Standard | L'heure d'arrivée de chacun s'affiche selon son départ ; sans heure, il part au lancement du plan. |
| `sheetHelpLead.rally.none` | En Réaliste | À vous de compter le délai de décollage, la montée et le trajet (règle, profil) ; sans heure, un membre part au lancement du plan. |

## Infobulles (à relire)

Une ligne chacune (200 signes et deux phrases au plus, vérifié).

| Infobulle | Texte |
| --- | --- |
| `tips.legEnd.air` | Fin de l'étape : une durée (6, 1 h 30), une heure (14:20), un carré (J5) ou une position (51N 1E). Vide : jusqu'à nouvel ordre. |
| `tips.legEnd.airNoGrid` | Fin de l'étape : une durée (6, 1 h 30), une heure (14:20) ou une position (56N 12O). Vide : jusqu'à nouvel ordre. |
| `tips.legEnd.sea` | Fin de l'étape : une durée en heures (30, 6 min), une heure (14:20) ou une position (56N 12O). Vide : jusqu'à nouvel ordre. |
| `tips.pointDelete` | Retirer ce point du tracé (Suppr, ou double-clic sur son carré). |
| `tips.convoyEndNow` | Le convoi n'a plus rien à suivre : l'ordre choisi ici s'exécute tout de suite. |
| `tips.intercept` | Le contrôleur guide l'escadrille et la fait monter au-dessus du raid ; la chance affichée dépend de la couverture au point de rencontre. |
| `tips.cover` | L'escadrille tourne au-dessus du convoi et le suit. |
| `tips.sailConvoy` | Appareiller avec les étapes préparées. Sans étape, tirez un tracé depuis le port : le convoi part aussitôt. |
| `tips.sailEscort` | Appareiller : le groupe prend la sortie choisie, puis son tracé ou ses étapes. Sans sortie choisie, il sort en rade et y attend vos ordres. |
| `tips.sailEscortNoChannel` | Appareiller : le groupe sort au large du port et y attend vos ordres, ou prend votre tracé ou vos étapes. |
| `tips.behaviour.stay` | Rester : le groupe garde son poste et n'attaque qu'un U-Boot qu'il peut rejoindre sans lâcher son convoi (30 min et 15 km au plus). |
| `tips.behaviour.hunt` | Chasser : le groupe quitte le convoi pour un contact frais et revient seul. Le convoi reste sans escorte pendant ce temps. |
| `tips.join` | Rejoindre : le groupe calcule sa route d'interception, contourne la terre et prend station à moins de 15 km du convoi. |
| `tips.askPosition` | Le navire répond par radio à la relève de {hour} h : un point sûr pour vous, mais aussi un relèvement pour le commandement des U-Boote. |
| `tips.merge` | Toutes les unités de l'autre formation rejoignent celle-ci, à la suite. |
| `tips.rallyLeaderAir` | Les membres décollent à leur heure et rejoignent le chef, qui les attend au-dessus de sa base (15 min au plus). |
| `tips.rallyLeaderSea` | Le chef appareille à son heure avec ses propres ordres ; chaque groupe le rejoint en mer et prend son poste. |
| `tips.rallyPoint` | Tous se retrouvent sur un point de la carte, à une heure fixée ou au plus tôt. |
| `tips.missing.wait` | Attendre le retardataire au rendez-vous, pas plus longtemps que le délai saisi. |
| `tips.missing.slow` | Partir à l'heure, mais lentement : le retardataire rattrape la formation en route. |
| `tips.missing.go` | Partir à l'heure sans lui : le retardataire suit le plan en retard. |
| `tips.zigzagOn` | Zigzag : oui. Il gêne les U-Boote, mais ralentit le convoi d'environ 15 %. |
| `tips.zigzagOff` | Zigzag : non. Le zigzag gêne les U-Boote, mais ralentit le convoi d'environ 15 %. |
| `tips.boostConvoy` | Vitesse maximale ({best} nœuds) : des navires lents décrochent et deviennent des traînards. À {n} nœuds ou moins, le convoi reste groupé. |
| `tips.minStock` | Ordre permanent : quand le stock (trains en route compris) passe sous ce seuil, un train part du port le mieux placé. Vide : pas d'ordre. |
| `tips.minStockAuto` | En Arcade, le seuil est automatique : il s'affiche en grisé. Un seuil saisi ici le remplace. |
| `tips.trainLoad` | Au plus {wagons} wagons par train : citernes de {fuel} t pour le carburant, wagons couverts de {materiel} t pour le reste. Au moins {min} t par train. |
| `tips.forecast` | Sans compter les pertes à venir, ni un éventuel prêt-bail. « Achetables » : les convois qui peuvent encore arriver avant la fin, payés avec la réserve. |
| `tips.forecastLend` | Sans compter les pertes à venir. Les convois qui peuvent encore arriver avant la fin partent chargés à plein. |
| `tips.decide` | Une décision laissée de côté reste dans les rapports suivants, sans arrêter le jeu une seconde fois. |
| `tips.sailConvoyHeadings` | Appareiller avec les étapes préparées. Sans étape, le convoi n'a nulle part où aller. |
| `cmd.breakOffTitle` | Rompre {raid} (D) : sortir du combat, tourner sur place et laisser ce raid tranquille jusqu'à un nouvel ordre sur lui |

## Astuces de première fois (à relire)

Bouton « Compris », et un lien « Plus dans l'aide » vers la rubrique.

| Astuce | Occasion | Titre | Texte |
| --- | --- | --- | --- |
| `firstTips.sheet.text` | La première fiche d'une unité qui se déplace | Tracer et corriger | Glissez depuis l'unité pour tracer sa route. Sur le tracé, glissez un carré pour le déplacer, un « + » pour ajouter un point, l'anneau du bout pour prolonger. |
| `firstTips.sheet.textHeadings` | La première fiche d'une unité qui se déplace (ordres par caps) | Tracer et corriger | En ordres par caps, glissez depuis l'unité pour mesurer un cap à la règle, puis ajoutez l'étape mesurée (Entrée) : la route se donne en étapes. |
| `firstTips.point.text` | Le premier point choisi sur un tracé | Un point choisi | ↑ ↓ règlent l'altitude que l'escadrille vise en allant vers ce point. Suppr, ou un double-clic sur le carré, le retire. |
| `firstTips.point.textSea` | Le premier point choisi sur un tracé (navire) | Un point choisi | Glissez le carré pour déplacer ce point. Suppr, ou un double-clic sur le carré, le retire. |
| `firstTips.exit.text` | Le premier groupe d'escorte au port (port à chenaux) | Au port : la sortie | La sortie choisie devient la première étape du groupe : elle attend « Appareiller » ou l'heure programmée, et se prolonge depuis l'anneau à son bout. |
| `firstTips.exit.textHeadings` | Le premier groupe d'escorte au port (port à chenaux) (ordres par caps) | Au port : la sortie | La sortie choisie devient la première étape du groupe : elle attend « Appareiller » ou l'heure programmée, et se prolonge par des étapes au cap. |
| `firstTips.silence.text` | Le premier navire en haute mer sous silence radio | Silence radio | En haute mer, la position de ce navire est une estimation. Vos ordres partent par radio à la relève suivante : d'ici là ils restent sur la carte, en ocre, et se modifient encore. |
| `firstTips.schedule.text` | Le premier départ programmé | Programmer un départ | L'heure saisie est celle de l'ordre. L'unité part ensuite selon son état : 2 min au cockpit, 5 min en alerte, 30 min disponible, 2 h au repos. Anticipez l'état d'alerte, ou programmez-le dans les effectifs. |

## La leçon 2, « Tracer et corriger » (à relire)

| Étape | Titre | Texte |
| --- | --- | --- |
| `welcome` | Tracer et corriger | Une route se trace à la souris, puis se corrige sur la carte. L'instructeur fait d'abord décoller le 32 Sqn. |
| `takeoff` | Décollage | Dès que le 32 Sqn est en l'air, le temps s'arrête : à vous. |
| `draw` | Tracer | Glissez depuis l'escadrille jusqu'où vous voulez l'envoyer, puis relâchez : ce trait est sa route. |
| `move` | Déplacer un point | Glissez un carré de la route pour le déplacer. |
| `insert` | Ajouter un point | Glissez un « + », au milieu d'un trait : un point de plus. |
| `extend` | Prolonger | Glissez depuis l'anneau, au bout du tracé, pour prolonger la route. |
| `delete` | Retirer un point | Double-cliquez un carré pour le retirer (ou cliquez-le, puis Suppr). |
| `ruler` | Mesurer | Maj + glisser mesure un cap et une distance, sans donner d'ordre. |
| `altitude` | L'altitude d'un point | Cliquez un carré, puis ↑ ou ↓ : l'altitude visée en allant vers ce point. |
| `end` | Leçon terminée | Convois et groupes d'escorte se tracent et se corrigent de même. L'aide (?) réunit ces gestes sous « Tracés et ordres sur la carte ». Leçon suivante : le carburant. |

## Les rubriques de l'aide

| Onglet | Rubriques (ancre) |
| --- | --- |
| La fiche | La fiche d'une unité (`fiche`) · Lire une fiche (`lire`) · Place et taille de la fiche (`place`) · La carte (`carte`) · Tracés et ordres sur la carte (`traces`) · Cap direct et étapes au cap (`caps`) · Unités superposées (`piles`) · Rapports (`rapports`) · Fiches techniques (`techniques`) |
| Air | Face à l'ennemi (`attitude`) · Intercepter un raid, couvrir un convoi (`interception`) · États d'alerte (`alerte`) · Fatigue (`fatigue`) · La page Effectifs (`effectifs`) · Programmer un départ (`programmer`) · Formations : big wing et groupe de soutien (`formations`) · Rassemblement (`rassemblement`) · Trains et stocks (`trains`) · Radars et installations (`radars`) |
| Mer | Appareiller (`appareiller`) · Fin de route d'un convoi (`fin-de-route`) · Rejoindre un convoi (`rejoindre`) · Groupes de soutien (`soutien`) · Chasse aux U-Boote (`chasse`) · Repères et contacts U-Boot (`reperes`) · Vitesse, zigzag et traînards (`vitesse`) · Autonomie (`autonomie`) · Silence radio (`silence`) · Le commandement des U-Boote (`bdu`) · Le globe (`globe`) · Patrouilles de Coastal Command (`patrouilles`) · Achats en Amérique (`achats`) |
| Temps et alertes | Les alertes ralentissent le temps (`alertes`) · À décider (`decider`) · Pages et pause (`pages`) · Le rythme des quarts (`quarts`) |
| Parties et réglages | Le menu principal (`menu`) · Le menu d'une partie (`partie`) · Sauvegardes (`sauvegardes`) · Exporter et importer (`fichiers`) · Si le navigateur n'enregistre plus (`stockage`) · Réglages de la partie, réglages du joueur (`reglages`) · Astuces de première fois (`astuces`) |
| Touches | Clavier (`touches`) |

## Textes jamais affichés

Aucun code ne lisait ces 38 clés. Le texte de `orders.alertHint` est devenu la bulle « Au
sol » ; les 37 autres sont retirées.

| Clé | Texte |
| --- | --- |
| `app.loading` | Chargement de la table de traçage… |
| `panel.sheet` | Fiche |
| `orders.cruise` | Croisière |
| `orders.orbit` | Orbiter (Orbit) |
| `orders.home` | Rentrer (Pancake) |
| `orders.sail` | Appareiller |
| `orders.centre` | Centrer la carte |
| `orders.escortSailHint` | Préparez des étapes ou une route, puis appareillez. |
| `orders.alertHint` | Le délai d'un état, c'est le temps pour être en l'air après l'ordre de décoller. Monter d'… |
| `orders.convoySpeed` | Vitesse |
| `orders.speedBest` | {n} nœuds (le maximum) |
| `orders.formation` | Big Wing |
| `orders.followLeader` | Voler avec {name} |
| `orders.leaveFormation` | Quitter la formation |
| `orders.formationHint` | En formation, l'escadrille suit son chef et attaque avec lui : l'escorte allemande se part… |
| `orders.speed` | Vitesse |
| `orders.rosterIntro` | Le planning de chaque escadrille se répète chaque jour, de 00:00 à 24:00 (des heures, pas… |
| `orders.rosterEmpty` | Vide : l'escadrille garde son état. Ajoutez des changements ci-dessous. |
| `orders.hours` | {n} h |
| `orders.breakOff` | Désengager {raid} |
| `orders.homePortPick` | Rentrer au port… |
| `map.noIntercept` | Interception impossible |
| `map.nothing` | rien en vue |
| `map.now` | maintenant |
| `map.rail` | chemin de fer |
| `map.zigzag` | zigzag |
| `sites.status.intact` | En service |
| `sites.status.damaged` | Endommagé |
| `sites.status.out` | Hors service |
| `sites.effects.none` | Aucun |
| `profile.title` | Vue de profil |
| `profile.contactNone` | Le raid est trop loin ou trop rapide pour le contact au cap actuel. |
| `profile.you` | {squadron} |
| `types.Hurricane` | Hurricane |
| `types.Spitfire` | Spitfire |
| `unit.roe` | Face à l'ennemi |
| `menu.open` | Menu |
| `menu.openTitle` | Menu de la partie : reprendre, sauvegarder, réglages, recommencer, menu principal |

Lues seulement par du code mort, retirées avec lui :

| Clé | Texte |
| --- | --- |
| `orders.followRefused` | Impossible de rejoindre cette escadrille. |
| `orders.escortSail` | Appareiller |
| `orders.behaviour` | Face aux U-Boote |

Gardées : `save.details.note` (une note pour les traducteurs), `mru.hint` (affichée pendant
la pose d'une station mobile), `profile.window` (légende du profil de montée).
