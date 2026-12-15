# Décors 3D de FANGSHIFT

## Quatre scènes

Le plan de combat est à z = 0. Une unité représente un mètre. Les personnages se déplacent latéralement, tandis que la caméra peut orbiter autour d'eux. Les dalles biseautées, les garde-corps, les rues, les bâtiments et les machines occupent des profondeurs distinctes. Les nuages et les montagnes lointaines sont peints par le code sur un panorama cylindrique.

| Scène | Repères en volume | Mouvement et réaction aux chocs |
| --- | --- | --- |
| Viaduc Zéro | Voie ferrée, pylônes, gare, tour et enseignes | Trois navettes d’entretien croisent la rame à contre-sens. Les feux réagissent à son passage. Les étincelles rebondissent derrière le pied d’appel |
| Temple des ondes | Escaliers, portiques, lanternes, deux renards sculptés et cristal facetté | Les lanternes de papier s’envolent derrière les statues. Les étoffes prennent le vent, le cercle du cristal se dilate et les pétales se soulèvent |
| Quai 93 | Extracteur à pales vrillées, postes de maintenance, portes et clapets | Les sondes balaient la passerelle. Les voyants suivent le rotor, les techniciens réagissent et les éclaboussures dessinent des ondes sous les appuis |
| Mât 88 | Relais à treillis, parabole, éoliennes, viaduc, treuils et balises | La cabine suit le câble au-dessus de la vallée. Les rafales la font osciller et tendent la manche à air. Le transporteur traverse le col et les pas chassent la poudreuse |

Les enseignes du viaduc utilisent sept glyphes vectoriels dessinés dans `stage-east.ts`. Elles restent lisibles sur un téléphone dépourvu de police japonaise. Les couleurs, les éclairages et les motifs des quatre scènes sont produits localement.

## Rendu

`new Stage(scene, index)` regroupe l'architecture fixe dans une géométrie commune. Les éléments animés sont regroupés par mouvement ou matériau. Les visages et les membres des deux techniciens du quai, par exemple, sont animés dans un seul maillage.

`stage.update(tempsEnSecondes, camera)` fonctionne en sélection, au studio et en combat. Le niveau Éco ramène la largeur des textures de ciel et de sol de 2 560 à 1 600 pixels. Les volumes et les silhouettes restent identiques. Quand la réduction des mouvements est activée, la position des accessoires est conservée et les tampons d'animation cessent d'être mis à jour. Les reflets restent liés à la position de la caméra.

`Painting` conserve les dimensions et la fonction de dessin du ciel et du sol. Après le transfert WebGL, les deux canevas sources reviennent à 0 × 0. Leurs surfaces représentent 20 Mio par arène en Équilibré et Ultra, 7,81 Mio en Éco. Les textures avec leurs niveaux de réduction restent sur le GPU. Lors d’une reprise avec perte du contexte, la première nouvelle demande de pixels régénère les peintures. Pour interroger leur taille sans les redessiner, lire `texture.width` et `texture.height`. L’accès à `texture.image` demande les pixels.

En sélection, le lieu suivant reprend les combattants déjà préparés si leurs identités, leurs tenues et le niveau de détail concordent. Les ombres conservent leurs silhouettes et adoptent la lumière du nouveau lieu. Three reçoit les matériaux du prochain décor avant la libération du précédent. Il peut ainsi réutiliser les programmes communs sans garder une deuxième arène en mémoire pendant la partie.

Lors de `webglcontextlost`, les vues et le vestiaire signalent à `GpuRelease` leurs géométries, matériaux et textures, y compris les ressources encore hors champ. La libération intervient une seule fois par ressource avant le remplacement du contexte. Les scènes, les données de pose et les objets de jeu restent utilisables. Toute nouvelle vue possédant sa propre scène doit la signaler dans `collectGPU` pour participer à cette reprise.

`stage.event(e, combat)` reçoit les événements transmis par `Director`. Une seule onde se propage à la fois, depuis l'abscisse du choc. Le délai dépend de la distance réelle de l'accessoire au plan de combat. Aucune valeur du combat n'est modifiée. Un changement de manche ou la réduction des mouvements annule la réaction.

Les ombres fixes utilisent la direction de lumière de chaque décor. Les empreintes des accessoires sont réunies dans un seul tracé pour éviter de noircir les recouvrements. Les lueurs projetées suivent l'intersection entre le sol et la direction de la source virtuelle vue depuis la caméra. Les ombres des combattants sont traitées séparément par `Contact`.

Les éléments fragiles de premier plan passent devant les personnages à faible opacité. Dans le temple, une couche de pétales repose sur les dalles et réagit à distance. Les feux, balises et lanternes utilisent un unique maillage de halos dont les groupes de quatre sommets changent d’opacité indépendamment.

Les effets d’appui suivent les chevilles après animation. Le pied qui freine après une course ou une esquive chasse les particules dans la direction du mouvement. Le rayon du trait dépend de la distance parcourue et du gabarit du combattant. Un déplacement inférieur à 8 cm ou une interruption avant la pose du pied annule le freinage. Après une projection ou un K.-O., la poussée part des bords de la capuche et du bassin.

Les fragments restent aux coordonnées du contact quand le personnage repart. Le battement d’un pétale, la trajectoire d’une goutte et le rebond sur une plaque d’acier sont calculés dans la géométrie des effets. Six sources peuvent coexister pendant 0,61 à 1,31 seconde selon le sol. La réduction des mouvements les désactive. Les fulgurances des attaques produisent une lueur près de leur origine et une traînée dans la direction du reflet calculé depuis la caméra.

`stage.dispose()` retire le groupe de la scène, libère ses ressources et détache ses mises à jour.

## Caméra et limites du décor

En inspection, le centre horizontal reste sur la piste entre −3,65 et +3,65 m. L’orbite peut atteindre 0,82 radian, soit environ 47°. Quand la caméra s’écarte du même côté que le centre choisi, l’angle maximal diminue progressivement à partir de 2,60 m pour atteindre 0,62 radian, environ 35,5°, au bord. L’orbite du côté opposé conserve toute son amplitude. Le facteur de distance va de 0,34 à 1,4 et la correction verticale de −0,91 à +1,56 m. Ces réglages permettent de recadrer sur un détail et de faire sortir un combattant du cadre.

Au Studio, les décors utilisent une perspective verticale de 26° au lieu des 30° du duel. Le grossissement va de 0,65 à 6,6 et l’inclinaison de −0,096 à +0,40 radian. En extérieur, le point de visée reste au moins à 8 cm du sol. L’inclinaison se corrige quand la caméra risque de passer sous 14 cm. Le Studio fait pivoter le modèle sur la piste.

Les portiques et les portes de service se trouvent à 8,95 m du centre. Le Mât se termine par un parapet à 9,923 m et des toits en contrebas. Les escaliers, postes de filtration et travées du viaduc se prolongent sur les côtés. Les plans très larges révèlent la façade sous la piste. Elle partage le maillage de l’architecture. Le moteur limite la plage d’indices aux parties visibles, sans ajouter de passe de rendu.

Le Théâtre appelle `stage.rewind(t, manche)` avant un saut, puis `stage.warmup(t)` après les événements de chaque pas de rattrapage. Seule la mise à jour finale place les volumes animés. Les mouvements de fond dépendent du temps absolu en secondes et le relais d’Arcade retrouve son état à chaque manche.

## Reproduire les contrôles

Depuis la racine du projet, lancer `node tools/stage-review.mjs`, puis ouvrir [l’atelier local](http://127.0.0.1:5187/?i=3&t=5.8&battle&a=0&b=3&angle=25). Il utilise le même port que l'atelier des effets. Arrêter l'un avant d'ouvrir l'autre.

| Paramètres de l'URL | Effet |
| --- | --- |
| `i=0` à `i=3` | Scène selon l'ordre du tableau |
| `t=5.8` | Temps fixe en secondes. Omettre pour animer la scène |
| `x=-1.52&y=2.27&z=8.6&angle=29` | Centre horizontal, hauteur, distance et angle en degrés |
| `battle&a=1&b=3&first=1&skin=0` | Deux combattants en garde avec les deux indices de livrée |
| `quality=0`, `quality=1`, `quality=2` | Éco, Équilibré et Ultra |
| `t=5.8&pulse=.26&hitx=-.7` | Même scène, 260 ms après un K.-O. simulé à x = −0,7 |
| `reduced` | Désactive le mouvement du décor et ses réactions |

Quelques cadrages de contrôle permettent de repérer une attache décalée ou une vue à travers la piste.

| Vue | Point à examiner |
| --- | --- |
| [Viaduc, train et entretien](http://127.0.0.1:5187/?i=0&t=7.81&battle&a=0&b=1) | Navettes au-dessus de la caténaire |
| [Temple, bord de piste](http://127.0.0.1:5187/?i=1&t=4&angle=35.52&x=3.65&target=.335&y=.57&z=10.36) | Marches, base des portiques et façade sous le plateau |
| [Quai, profil opposé](http://127.0.0.1:5187/?i=2&t=3.91&angle=-46.98&x=3.65&target=1.245&y=1.48&z=6.91) | Porte, coffres et sondes au-dessus de la passerelle |
| [Mât, plongée du Studio](http://127.0.0.1:5187/?i=3&t=3.82&fov=26&x=-1.685&target=1.2&y=6.7663&z=13.166) | Support de la parabole, téléphérique et silhouettes dans la vallée |

Dans la console de l'atelier, exécuter les contrôles suivants.

```js
await window.auditStages({quality: 0})
await window.auditStages({quality: 1})
await window.auditStages({quality: 2, reduced: true})
await window.verifyPaintings()
await window.verifyImpulse()
```

`verifyPaintings` contrôle les quatre décors aux deux tailles de texture. Il vérifie la libération des canevas, la stabilité des dimensions, l’absence de redessin à l’image suivante et la restauration des pixels lors d’un nouvel envoi. Un contrôle complémentaire dans l’application complète a forcé des pertes de contexte sur le lobby, les sélections, l’Arcade, le duel et le Studio. Sur Chrome, les PNG du Studio produits avec les mêmes réglages et la pose arrêtée sont restés identiques avant et après reprise.

La première fonction parcourt 28 points de vue par scène, avec des angles allant de −40° à +40°, des centres à ±2,7 m et des hauteurs de 0,6 et 2,4 m. Elle vérifie les indices, les attributs numériques, l'absence de pixels transparents dans les vues, les erreurs WebGL et la libération des géométries et textures de scène. Elle chronomètre également 480 mises à jour CPU du décor sans dessin.

La seconde fonction compare les pixels à caméra fixe. Elle attend un mouvement entre deux instants, un retour identique au premier instant, une variation après un choc et aucune dérive au même cadrage en mouvement réduit. Le seuil de différence est de six niveaux cumulés sur les canaux rouge, vert et bleu.

### Éclairage et relais de la Tour

L'orientation de la lumière arrière utilise la pente des ombres du mobilier et des combattants, calculée dans `stage-rays.ts`. À chaque image, `Contact` transforme cette direction dans le repère de la caméra et règle la lumière diffuse renvoyée par le sol. La tache abricot du Viaduc suit le passage de la rame, les dessous des manches prennent la couleur des lanternes au Temple, puis la lumière verte du rotor au Quai. Au Mât, la neige donne aux ombres une dominante bleue. L'effet s'atténue pendant les sauts.

Après la mise à jour du décor, `Stage.illuminate` additionne la lumière des sources proches de chaque flanc. Un passage devant une lampe fait voyager son reflet sur le masque et les vêtements. Les deux couleurs sont recalculées depuis les positions du lieu et du personnage, sans dépendre de l’image précédente. Une coupe sur le masque, un salut en écran partagé ou un fond uni du Studio remet ces couleurs à zéro. Le retour en arène retrouve la lumière au temps choisi dans le Théâtre.

En Arcade, appeler `director.stage.relay(accent(id, skin))` lors de la création du duel. La victoire de J1 à la dernière manche active le lieu. Le moteur du Quai accélère, les signaux du Viaduc passent au vert et les six facettes du cristal du Temple dévoilent une pierre à la couleur du vainqueur. Chaque scène n'affiche que l'animation qui lui correspond. Pour l'épilogue au Mât, activer immédiatement la parabole avec `location.stage.relay(accent(id, skin), true)`.

Avec `node tools/stage-review.mjs`, exécuter `await window.verifyRelay()`. Le contrôle compare les pixels avant la victoire, vérifie les cas de défaite et de manche intermédiaire, déclenche les relais et teste la stabilité des images en mouvement réduit. L'activation en attente n'ajoute aucun appel de dessin. Les ressources d'Arcade sont libérées à la fermeture du décor.

Pour voir la phase finale de chaque duel dans `tools/stage-match-review.mjs`, ouvrir [le Quai](http://127.0.0.1:5187/?seed=3&i=2&a=0&b=1&wins=1&arcade&t=934), [le Viaduc](http://127.0.0.1:5187/?seed=4&i=0&a=0&b=2&wins=1&arcade&t=770) ou [le Temple](http://127.0.0.1:5187/?seed=3&i=1&a=0&b=3&wins=1&arcade&t=1011). La [vue de l'épilogue](http://127.0.0.1:5187/?i=3&t=5.1&age=1.1&relay=ff2568&z=8.24&angle=9&y=1.97&target=1.53) utilise le serveur des arènes `tools/stage-review.mjs`.

### Contrôler une partie complète

Arrêter l’atelier des arènes avant de lancer `node tools/stage-match-review.mjs`, qui utilise le même port. Deux adversaires pilotés par l’IA disputent le match. La caméra, les éléments d’interface, les ombres et les effets proviennent du jeu. L’atelier laisse choisir une image précise sans charger de sauvegarde.

```js
const plan = await window.matchStart('seed=3&i=1&a=1&b=2&skin=2&alt=3')
await window.seekMatch(plan.super[0] + 11)
await window.seekMatch(plan.ko.at(-1) + 84)
window.inspectMatch()
```

Le paramètre `live` de l’URL déclenche la lecture. `clean` masque les contrôles et les jauges. Le contrôle `await window.auditDuels()` suit les centres des masques et compare les scores aux simulations sans rendu. Utiliser aussi `await window.auditDuels('quality=0&step=2')`, `await window.auditDuels('quality=2&reduced')` et `await window.auditDuels('free&step=2')` à différentes tailles.

La navigation image par image fait évoluer la simulation, les personnages, la caméra et les effets jusqu’à l’image choisie. Seules les images demandées sont soumises au GPU. Ce contrôle vérifie la composition et le comportement des animations. La cadence sur téléphone se mesure séparément dans l’application.

Pour contrôler les quatre matériaux du sol, relancer le serveur avec `node tools/effects-review.mjs`. Exécuter `await window.verifyFootfalls()` dans la console. Le test vérifie l’appui initial, la réception, la persistance en pause, la dissipation et la réduction des mouvements.

### Annonces des Supers

Chaque joueur dispose d'un gros plan par match. La caméra suit le masque pendant les huit pas de gel déjà prévus par la simulation, environ 133 ms à vitesse normale. Elle retrouve les deux personnages dès la fin du gel. L'entraînement, la caméra libre, les mouvements réduits et les déclenchements simultanés conservent le cadre de combat.

Avec `node tools/stage-match-review.mjs`, les liens ci-dessous ouvrent le cinquième pas du gros plan. Pour comparer le retour au cadre large et la première touche, remplacer la valeur finale de `t` par le numéro de l'image souhaitée.

| Joueur 1 | Annonce | Retour | Première touche |
| --- | ---: | ---: | ---: |
| [Kiba](http://127.0.0.1:5187/?seed=3&i=0&a=0&b=3&t=368) | 364–371 | 372 | 381 |
| [Smog](http://127.0.0.1:5187/?seed=3&i=1&a=1&b=2&skin=2&alt=3&t=448) | 444–451 | 452 | 464 |
| [Echo](http://127.0.0.1:5187/?seed=10&i=2&a=2&b=0&skin=0&alt=1&t=370) | 366–373 | 374 | 382 |
| [Oni](http://127.0.0.1:5187/?seed=4&i=3&a=3&b=1&skin=2&alt=1&t=442) | 438–445 | 446 | 462 |

Le test `await window.verifySignature()` lance les quatre attaques des deux côtés du terrain, à 60 et 30 images simulées par seconde. Il compare les événements et les états de combat à une seconde partie sans rendu, vérifie le retour des deux masques, puis teste les exclusions et la bascule en caméra libre. Relancer `window.matchStart(...)` après ce test pour reprendre la navigation.

## Mesures de référence

Contrôles exécutés dans Chromium aux tailles 688 × 470 en Éco, 943 × 395 en Équilibré et 1 152 × 648 en Ultra avec les mouvements réduits. Les 336 vues cumulées ont passé les contrôles. Les appels et triangles ci-dessous correspondent au décor seul, de face, en Équilibré. Le cadrage et la position des véhicules peuvent modifier ces valeurs.

| Scène | Appels de rendu | Triangles dessinés | Éco, Mio | Équilibré et Ultra, Mio |
| --- | ---: | ---: | ---: | ---: |
| Viaduc Zéro | 11 | 22 678 | 16,86 | 33,11 |
| Temple des ondes | 12 | 29 132 | 16,44 | 32,69 |
| Quai 93 | 12 | 21 254 | 15,57 | 31,82 |
| Mât 88 | 14 | 23 964 | 14,52 | 30,77 |

Une série complémentaire de 880 rendus Éco à petite résolution a couvert les cadrages très proches, les deux bords, le recul maximal, les formats carré et panoramique et les vues du Studio. Chaque pixel présentait une opacité complète. Sur les quatre lieux, 423 360 rayons ont aussi testé les obstacles opaques devant un gabarit de 1,12 m de large échantillonné entre 0,31 et 2,11 m de hauteur. Aucun n’a été bloqué. Cette mesure contrôle le dégagement de la silhouette. En caméra libre, le joueur peut toujours cadrer une partie du corps ou le décor seul.

La mémoire est estimée à partir des tampons de géométrie et des textures RGBA avec leurs niveaux de réduction. Elle exclut les copies CPU, les surfaces de rendu, le pilote graphique, les personnages et leurs effets. Les performances sur téléphone physique restent à mesurer.
