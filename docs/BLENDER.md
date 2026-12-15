# FANGSHIFT · Retoucher les combattants dans Blender

Les fichiers `art/blender/kiba.blend`, `echo.blend`, `smog.blend` et `oni.blend` s’ouvrent directement dans Blender 5.2 LTS. Chaque fichier contient le personnage, ses textures intégrées, une armature, des clés de forme, **31 actions à 60 images par seconde**, quatre caméras et trois sources de lumière.

## Choisir une vue de travail

Ouvrir la scène en conservant son interface. Les espaces de travail se trouvent en haut de la fenêtre. Faire défiler les onglets avec la molette si certains sont hors champ.

| Espace | Usage |
|---|---|
| **Personnage** | Voir le personnage habillé et les propriétés de l’armature déjà sélectionnée. |
| **Modèle** et **Sculpture** | Examiner la silhouette de trois quarts, puis les volumes en argile unie. |
| **Atlas UV** et **Retouche** | Retrouver l’atlas couleur intégré. Sélectionner la pièce et passer en mode Édition pour afficher ses UV. |
| **Matières** | Comparer le rendu éclairé, le groupe de nœuds du nuancier et la carte de surface. Le rouge code l’occlusion, le vert la rugosité, le bleu l’émission et l’alpha l’inverse de l’éclat local. |
| **Animation** | Comparer le cadrage de la caméra à gauche et le squelette en superposition à droite. Les bandes NLA se trouvent sous les deux vues. |
| **Guide** | Lire le mémo de la scène, avec les plages d’images, les contacts de chaque action et les commandes de rendu. |

La caméra **Portrait de face** recadre le modèle pendant ses prises. Pour garder un point de vue fixe, choisir **Trois quarts**, **Profil** ou **Dos** comme caméra dans les propriétés de la scène. **F12** lance le rendu EEVEE avec les sources de lumière du plateau.

## Lire une animation

L’image 1 correspond au repos. **Espace** lit les prises à partir de l’image 2. La touche **0 du pavé numérique** montre la caméra et ses cadrages successifs. Les marqueurs de la chronologie permettent d’aller directement à la présentation, au salut de première manche, à la garde, aux déplacements, aux frappes, aux actions propres au personnage et à sa victoire.

Dans l’éditeur d’animation non linéaire (NLA), sélectionner l’armature puis une bande sur la piste `FANGSHIFT · Actions du jeu`. **Tab** ouvre le mode de retouche de cette bande. Les repères de l’éditeur d’action marquent les contacts. Pour travailler librement sur le personnage, revenir à l’image 1 ou désactiver la piste NLA.

Les prises sont des gestes individuels du moteur placés bout à bout. La marche et les ruées restent sur place. Les sauts incluent l’altitude. Les déplacements dans l’arène, les adversaires, les arrêts sur impact et les effets visuels dépendent d’un combat et restent calculés dans le jeu.

## Première retouche

1. Ouvrir le personnage et enregistrer une copie de travail sous un autre nom. L’éditeur de texte de chaque scène contient un mémo `LIRE · FANGSHIFT`.
2. Dans l’Outliner, développer le modèle, puis les collections du visage, des vêtements, des accessoires et des membres. Les noms numérotés suivent l’ordre des pièces du patron.
3. Sélectionner l’objet `Pose` dans `00 · Armature`. Activer les superpositions avec **Maj + Alt + Z** pour voir les os. Passer en mode Pose pour tester les articulations.
4. Dans les propriétés personnalisées de l’objet armature, essayer `fang_poing_R` et `fang_poing_L`. Chaque curseur va de **0**, main ouverte, à **1**, poing fermé. Les deux côtés sont indépendants et animables.
5. Pour reprendre un doigt, ouvrir ses données de maillage puis les clés de forme. La base s’appelle `Main ouverte`, la forme cible `Poing fermé`. Le curseur global de la main pilote les cinq doigts. Ajuster les sommets de la clé cible sans appliquer le pilote.
6. Pour ajuster la courbure à mi-course, régler le curseur de la main sur **0,5** puis retoucher `Poing souple`. Cette clé affiche la vraie main à demi fermée. Sa référence `Mi-course · référence linéaire`, verrouillée et muette, sert à isoler la correction de volume. Le pilote applique la courbe `4 × fermeture × (1 − fermeture)`. La correction s’annule aux deux extrémités de la course. Les anciens patrons sans fichier `.fold` conservent une interpolation linéaire.
7. Passer en **Aperçu du matériau** ou en **Rendu**. Le curseur `fang_aplats` sur l’armature compare l’atlas illustré à 0 et les aplats du nuancier PBR à 1. La vue solide par défaut montre directement l’atlas, sans éclairage.

## Retoucher le drapé de Smog et Echo

Sur l’armature, **fang_coutures** règle l’effet de la correction liée aux jambes. La valeur **1** restitue le réglage du jeu. Passer à **0** conserve le drapé de base et permet de voir ce que la retouche apporte. Le maximum de **2** est utile pour exagérer un pli en image fixe. Ce gain reste indépendant des actions.

Pour une pose libre, passer à l’image 1, désactiver la piste NLA et régler `fang_tissu` sur **1**. Tourner une hanche ou fléchir un genou. Le vêtement se recalcule également pour les poses qui ne figurent dans aucune prise. Les courbes de l’armature réactivent le drapé pendant les actions importées.

Conserver la collection **89 · Guides de drapé** dans la scène. Son objet masqué **Champ de couture** contient les données du patron et n’apparaît pas au rendu. Dans les nœuds de géométrie, **Empreinte des jambes** calcule les directions des cuisses et des tibias dans le repère du bassin. Les propriétés `centres` et `modes` de l’objet indiquent le nombre de poses de référence et de modes de déformation propres au personnage. Le résultat est partagé par les panneaux, les doublures, les rubans et les poches concernés. Les scènes fonctionnent avec les scripts intégrés désactivés.

L’attribut de point `fang_couture` indique l’adresse du tissu à 1/32 de maille dans la grille, indépendamment des UV de couleur. Smog utilise 48 × 72 mailles et Echo 48 × 37. Pour retoucher une couture, conserver la même adresse sur ses deux lèvres. Les coordonnées entières désignent le centre des mailles. L’axe horizontal boucle à 48, l’axe vertical s’arrête à 71 pour Smog et 36 pour Echo.

## Vérifier la dragonne d’Echo

Avec **fang_tissu** actif, la grande dragonne suit les deux cuisses, le vent et le sol. La réserve des deux brins se déroule dans le coude de l’anse à mesure que les jambes s’écartent. La petite dragonne latérale reste un ruban libre. Pour examiner la différence, choisir le coup de pied aérien vers l’image 17 de l’action, puis la chute au sol.

Les 29 anneaux de sept sommets sont identifiés par la section 12 de `.form`. L’attribut **fang_anse** garde leur abscisse et leur orientation. Conserver l’ordre des anneaux et le sommet double de chaque fermeture UV. Les points de la section 12 ne reçoivent plus d’adresse dans `.drape`. Une nouvelle coupe nécessite donc de régénérer ensemble les formes, le champ de couture et la géométrie Éco.

Le rapport Blender mesure à chaque pose les longueurs des 28 segments, la garde au sol et les écarts de position et de normale. Pour contrôler aussi la sortie WebGL2 du jeu, exécuter `node tools/controle-dragonne.mjs` à la racine du projet. Le rapport `output/qa/dragonne.json` donne les extrêmes avec trois forces de vent et les images correspondantes. L’option `--avant=chemin` compare une copie de l’ancien couple `echo.form` et `echo.drape` de section 4, à géométrie et poses identiques. L’option `--detail` enregistre les positions en mètres et les normales sans vent, six nombres flottants 32 bits par sommet dans l’ordre des actions.

Pour comparer directement le résultat de chaque image entre le GPU et une scène Blender déjà enregistrée, exécuter les deux commandes suivantes avec les mêmes fichiers de pose. La seconde rouvre la scène sans l’enregistrer et écrit `output/qa/dragonne-concordance.json`.

```powershell
node tools/controle-dragonne.mjs --detail
blender -b --factory-startup --disable-autoexec --python-exit-code 2 -P art/atelier/blender_anse.py
```

## Ajuster les manches

Sur Smog et Echo, les manches, les passepoils et les pattes suivent la flexion des coudes. Pour la tester, passer à l’image 1, désactiver la piste NLA et plier le bras en mode Pose. Déplacer le curseur **fang_manches** de l’armature de **0** à **1** pour comparer la coupe simple au réglage du jeu. Le maximum de **2** exagère le pli. La vue Repos conserve les volumes d’origine.

Le modificateur **Manche · flexion du coude** agit après l’armature et avant la subdivision facultative. Il mesure l’angle entre le bras et l’avant-bras, interpole les deux profils voisins et applique la correction dans les axes du bras. Les guides masqués de la collection **89** assurent le suivi, y compris pour les poses libres.

Chaque pièce porte des attributs de point `fang_coude_00`, `fang_coude_01` et suivants. Leurs vecteurs sont des déplacements en mètres dans les axes du patron Blender. Les champs `fang_normale_coude_00` et suivants décrivent les écarts de normale associés. Les étiquettes des nœuds précisent les angles. Pour modifier un raccord, préserver la continuité des deux côtés de la couture et de son passepoil.

## Animer les masques

Les quatre canaux du groupe **Masque** sont présents dans chaque action. Pour essayer les curseurs à la main, placer la scène à l’image 1, sélectionner l’armature puis ouvrir ses propriétés personnalisées. Désactiver la piste NLA pour conserver ces réglages manuels pendant un rendu ou un changement d’image.

| Propriété | Au repos | Effet |
|---|---:|---|
| `fang_lueur` | 1 | Intensité des optiques. Les diodes et les flexibles suivent 64 % de la variation. Évaluer la lumière en aperçu du matériau ou en rendu. |
| `fang_ouverture` | 1 | Ouverture de chaque fente lumineuse autour de son axe courbe. Kiba et Smog déplacent aussi leurs paupières. |
| `fang_mandibule` | 0 | Ouverture de la mâchoire d’Oni. Seule la rangée inférieure de dents accompagne la mandibule. La joue se déforme progressivement à la charnière. |
| `fang_reticule` | 0 rad | Rotation des anneaux et repères d’Echo avec une correction de profondeur pour épouser la visière. |

Les nœuds de géométrie **Masque** agissent dans le repère du patron avant le modificateur d’armature. Ils conservent le nombre et l’ordre des sommets. Le profil de chaque œil se retouche dans l’attribut `fang_fente`, en mètres. Les signatures lumineuses sont pondérées par `fang_eclat`. Les curseurs sans effet sur la morphologie considérée peuvent rester à leur valeur d’origine.

Le curseur indépendant **`fang_diffusion`** permet de doser, de 0 à 2, le reflet des optiques sur les surfaces voisines. Le réglage initial de 0,78 conserve une lueur légère sur les joues et les lentilles. Elle suit à la fois `fang_lueur` et `fang_ouverture`. Le rendu en aplats désactive ce reflet pour préserver le nuancier.

## Anatomie et matériaux

Une unité Blender vaut un mètre. Le modèle regarde vers **−Y**, le haut est **+Z** et le sol est à **Z = 0**. Le côté anatomique gauche utilise **+X** et le suffixe `_L`. Le côté droit utilise **−X** et `_R`. Du moteur vers Blender, un point `(x, y, z)` devient `(x, −z, y)` et la coordonnée verticale de l’UV devient `1 − v`. Cette rotation préserve l’ordre des sommets des triangles.

| Personnage | Référence dans `art/specs` | Os | Nuances |
|---|---|---:|---:|
| Kiba | `kitsune_samurai.3d_spec.json` | 29 | 9 |
| Echo | `cyborg_200.3d_spec.json` | 29 | 8 |
| Smog | `stalker_960.3d_spec.json` | 29 | 8 |
| Oni | Patron original avec les pivots de jeu d’Echo | 15 | 17 |

Pour les trois fiches, chaque tête d’os reprend les coordonnées métriques du repère correspondant. Les quatorze repères auxiliaires sont organisés dans une collection d’os distincte. Les quinze os de déformation suivent l’ordre du moteur dans `fang_index_jeu` et conservent leurs noms. Les poids sont linéaires, avec deux influences au maximum par sommet.

Pour contrôler un point de `skeleton_joints_m`, revenir à l’image 1, sélectionner l’armature puis passer en **mode Édition**. Au besoin, afficher la collection d’os **08 · Repères auxiliaires** dans les données de l’armature. Sélectionner l’os et lire les coordonnées de sa tête dans la barre latérale **N → Élément → Transformer**. La propriété personnalisée d’os `fang_xyz_m` conserve le triplet de référence de la fiche en mètres. Ces coordonnées sont déjà dans le repère Blender. Les ancres internes du jeu sont converties séparément.

Après réouverture, le contrôle compare toutes les têtes d’os à leur position source avec une tolérance de 1 µm par axe. Le dictionnaire `articulations_blender` de `controle.json` indique pour chaque nom `cible_xyz_m`, `tete_xyz_m`, `ecart_max_m` et `indice_jeu`. Un indice nul au sens JSON (`null`) désigne un repère auxiliaire. L’indice numérique `0` désigne le bassin. Pour Oni, la référence provient des quinze ancres converties du patron.

Les deux images de chaque personnage partagent le dépliage `Atlas` et la résolution du patron, jusqu’à 2 048 × 2 048 pixels. L’albédo est en sRGB. La carte de surface en **Non-Color** utilise le rouge pour l’occlusion de contact, le vert pour la rugosité et le bleu pour les zones lumineuses. Les matériaux des trois fiches conservent leurs valeurs RVB linéaires, leur métallisation, leur rugosité et leurs paramètres d’émission. Les anneaux, les optiques et les marquages qui partagent un même module sont isolés par des masques locaux. Le nuancier d’Oni vient des teintes du patron, avec bronze, onyx et galons tissés.

Conserver le mode alpha **Channel Packed** sur les deux images. Leurs canaux alpha contiennent des données indépendantes de la couleur. La transparence des pièces reste inchangée.

| Image de Kiba | Encodage et usage de l’alpha |
|---|---|
| `kiba.webp` | Hauteur de la couture, des galons et des marquages. Le gris neutre vaut 173 sur 255. Un millimètre de relief correspond à 29 niveaux supplémentaires. |
| `kiba-map.webp` | Réflexion locale des optiques. Une valeur alpha de 1 supprime l’éclat et une valeur proche de 0,5 donne le maximum. Le groupe de nœuds **Reflet des optiques** combine ce signal avec la teinte du personnage et les deux canaux animés du masque. |

Pour examiner les coutures dans **Matières**, régler `fang_aplats` sur 0 et comparer `fang_relief` à 0 puis à 1. Le nœud **Bump** utilise la pente de l’alpha brut et une distance de 8,7931 mm pour toute son étendue. La valeur initiale de 1 applique cette pente à l’éclairage diffus et aux reflets du BSDF Principled. Le jeu adoucit la pente diffuse à 62 % tout en gardant les reflets à 100 %. Le passage au nuancier en aplats neutralise automatiquement le relief. Le nombre de sommets reste constant.

Sur Kiba, Echo et Smog, `fang_encre` dose la correction de densité du costume d’origine de 0 à 1. La propriété de pièce `fang_encre_jeu` indique la matière de jeu. L’attribut de maillage `fang_densite` porte ses trois coefficients pour les noirs, les demi-teintes et le voile froid. Les valeurs sont acquises dans `src/inking.ts` avec les poses du moteur. Le groupe de nœuds **Sérigraphie** applique cette courbe en sRGB avant de revenir au RVB linéaire. Le plateau Blender corrige l’albédo après occlusion de contact. Le jeu applique la courbe au pigment éclairé. Les optiques et les aplats du nuancier conservent leurs couleurs. Le costume d’Oni ne demande aucune correction de densité.

Un modificateur de subdivision Catmull-Clark de niveau 1, placé après l’armature, adoucit certaines pièces souples au rendu. Les frontières sont marquées et les UV restent fixes. La subdivision reste désactivée dans la vue de travail et n’augmente pas la géométrie exportée pour le téléphone. Pour la prévisualiser, activer temporairement l’icône d’écran du modificateur et la désactiver avant l’export.

### Articuler le costume

Les modificateurs de nœuds de géométrie reproduisent le calcul de `src/sewing.ts`. Cinq guides masqués suivent le bassin, les cuisses et les jambes. Les actions pilotent `fang_tissu`, `fang_temps` et `fang_altitude`. Le curseur `fang_vent` ajoute un vent latéral aux rubans et aux panneaux. Il reste à zéro dans les prises isolées. L’éclairage est propre à Blender.

| Zone de `fang_zone` | Déformation |
|---|---|
| 2, 3, 4 et 6 | Le modificateur **Patron** conserve la coupe au repos. Après la pose, le modificateur **Drapé** suit les genoux dans le repère du bassin. L’ourlet glisse vers les chevilles sans hériter de la torsion des cuisses. Les pans extérieurs et la doublure s’écartent progressivement des jambes. |
| 5 | Les cordons oscillent après la pose. Sur les deux flexibles de Smog, les guides de tête et de poitrine maintiennent le raccord au masque. La section suit progressivement la rotation de la poitrine sur les 7,9 premiers centimètres depuis le pivot. |
| 7 et 8 | La bavette d’Oni et les panneaux avant de Kiba pivotent au niveau de la ceinture. La jambe la plus avancée de chaque côté pilote la bascule. |
| 9 et 10 | Les poches avant et arrière d’Echo s’ouvrent avec la cuisse correspondante et se soulèvent selon son écart latéral. |
| 11 | L’arrière de Kiba amortit la rotation des plaques près du sol. Le bas de la pièce **Pan de lin · dos** se courbe sous la dernière plaque en fonction de l’altitude du bassin et de son orientation. |

Sur les zones 7 à 11, conserver le modificateur **Bascule** avant l’armature. Il agit sur la géométrie au repos, puis les poids continuent à agir sur les deux os des pièces qui le nécessitent. Les normales des panneaux et du masque sont en espace tangent pour accompagner les mouvements de l’armature.

## Filmer une prise depuis Blender

Le script `art/atelier/blender_prise.py` lit directement les scènes enregistrées. Il rend les maillages, les matériaux et les bandes NLA dans Blender. Il fonctionne aussi sur une copie de travail. Aucun lancement du jeu n’est nécessaire. Pour filmer les personnages en combat avec leur bande-son, suivre le [guide du montage](FILM.md). Depuis PowerShell à la racine du projet, commencer par trois vues de contrôle du geste ultime.

```powershell
$blender = 'C:\Program Files\Blender Foundation\Blender 5.2\blender.exe'
& $blender -b --factory-startup --python-exit-code 2 -P art/atelier/blender_prise.py -- --source art/blender/kiba.blend --action super --apercu
```

Sans `--apercu`, le script rend toute la prise. La première commande suivante exploite la caméra et le rapport d’image de la copie. La deuxième filme les quatre saluts de première manche. La troisième crée quatre portraits titrés de deux secondes et demie en 16:9.

```powershell
& $blender -b --factory-startup --python-exit-code 2 -P art/atelier/blender_prise.py -- --source .\art\blender\kiba-retouche.blend --plage 2 181 --fps 30 --hauteur 1080
& $blender -b --factory-startup --python-exit-code 2 -P art/atelier/blender_prise.py -- --serie art/blender --action entrance --fps 30 --hauteur 1080
& $blender -b --factory-startup --python-exit-code 2 -P art/atelier/blender_prise.py -- --serie art/blender --plan affiche --fps 30 --hauteur 1080 --echantillons 24
```

- `--action` recherche un identifiant de bande NLA, par exemple `display`, `entrance`, `jump`, `kick`, `super` ou `win`. La présentation `display` est le choix par défaut. Pour filmer une animation personnelle, utiliser `--plage` avec les deux numéros d’image inclus.
- `--plan scene` conserve le point de vue actif. `--plan affiche` ajoute en mémoire une caméra qui suit la tête, un contre-jour coloré, un décor et des titres. Les polices du jeu sont utilisées si les dépendances Node sont installées.
- `--plan details` filme quatre secondes de l’action `display`. Chaque portrait commence par 96 images titrées. La caméra suit ensuite les optiques pendant 76 images, puis le mouvement de la manche pendant 68 images. Une source de lumière verticale accompagne le déplacement pour faire ressortir les reliefs. Le réglage `--apercu` de ce plan produit quinze vues par personnage.
- `--fps` accepte 15, 20, 30 ou 60. À 30 images par seconde, le script prend une image sur deux sur la chronologie à 60. Le geste conserve son rythme.
- Chaque exécution crée un dossier distinct dans `output/blender/prises/`. Il contient les PNG et un `rapport.json` avec les empreintes des fichiers Blender, les textures intégrées, la liste des images rendues et leurs empreintes. L’outil ouvre les scènes avec les scripts embarqués désactivés et vérifie que les sources sont restées intactes.
- Si FFmpeg avec libx264 est installé, les PNG sont aussi assemblés en `Fangshift-Studio.mp4` sans son. Si FFprobe est disponible, l’outil vérifie les dimensions et le nombre d’images. L’option `--png` conserve uniquement la séquence et son rapport.

### Utiliser les textures 4K

L’option `--textures art/textures` remplace les deux WebP du personnage par trois PNG de 4 096 × 4 096 dans la copie en mémoire. Utiliser les plaques issues du même patron pour garantir la correspondance des îlots UV. L’option `--hauteur` fixe séparément la résolution de l’image rendue. La première commande produit trois vues 3 840 × 2 160 par personnage. La seconde tourne le film complet de seize secondes à 1 920 × 1 080 et 60 images/s.

```powershell
& $blender -b --factory-startup --python-exit-code 2 -P art/atelier/blender_prise.py -- --serie art/blender --textures art/textures --plan affiche --apercu --hauteur 2160 --echantillons 16
& $blender -b --factory-startup --python-exit-code 2 -P art/atelier/blender_prise.py -- --serie art/blender --textures art/textures --plan details --action display --fps 60 --hauteur 1080 --echantillons 48
```

Le rapport ajoute `textures_4k` à chaque prise avec les dimensions des trois PNG, leur empreinte et le nombre de matériaux raccordés. La couleur `-colour.png` est en sRGB. La hauteur `-height.png` et la surface `-surface.png` sont en **Non-Color**. La hauteur séparée remplace le canal alpha de l’atlas sur la prise. Elle conserve le même zéro et la même pente physique. L’alpha de la surface conserve l’éclat local.

Après une retouche locale, il est possible de conserver les images inchangées d’une série complète des quatre personnages. Reprendre la même commande en ajoutant `--reprendre chemin/du/dossier/précédent --conserver smog oni` pour recalculer seulement Kiba et Echo. Indiquer uniquement les plans dont le cadrage, les éclairages et le titrage restent identiques. Le script compare le format, la cadence, les empreintes des scènes, les plaques et chaque PNG réutilisé. Il crée une nouvelle série et ne modifie aucun fichier de la précédente.

Pour ouvrir la version 4K dans la scène d’un personnage, partir de son fichier d’origine dans `art/blender`, ouvrir une **Console Python** dans Blender avec **Maj + F4** et y exécuter ces lignes. La dernière active les plaques de Kiba. Adapter le nom au personnage ouvert.

```python
import bpy, runpy
from pathlib import Path
art = Path(bpy.path.abspath("//")).parent
prise = runpy.run_path(str(art / "atelier" / "blender_prise.py"))
prise["habiller"]("kiba", art / "textures")
```

Cette opération change la scène en mémoire. Pour garder ces réglages, enregistrer une copie distincte. Les PNG 4K restent liés à leurs fichiers. Les deux WebP intégrés restent disponibles pour le retour au jeu. Les retouches des PNG haute définition ne sont pas automatiquement reportées sur les WebP.

## Vérifier toute la production et le film

Utiliser cette commande sur les quatre scènes créées par l’atelier, avec leurs fiches de fabrication dans `output/blender`, les patrons et les plaques 4K d’origine. Prévoir les dépendances Node du projet, Python avec Pillow et Blender 5.2. La vérification du film demande aussi FFmpeg, FFprobe et les PNG de la prise.

```powershell
node tools/controle-blender.mjs
node tools/controle-blender.mjs --film=output/blender/prises/identifiant-de-la-prise
```

La première commande suffit pour contrôler les scènes. La seconde vérifie aussi la séquence de **douze plans, 1080p60, seize secondes**. Remplacer `identifiant-de-la-prise` par le nom du dossier produit par `blender_prise.py`. Les options `--blender=chemin` et `--python=chemin` permettent de choisir les exécutables.

Le calcul des grilles utilise directement `Drape.fit` de `src/pleats.ts` avec les matrices exportées par `tools/poses.mjs`. Le script `art/atelier/blender_controle.py` rouvre ensuite les quatre fichiers avec les scripts intégrés désactivés. Il vérifie l’armature, les actions à chaque image, les espaces de travail, les pixels des 20 textures et les 24 flux retournés au jeu. Pour Smog et Echo, les écarts `coutures.typescript` sont mesurés après interpolation, avant pondération par la pose. Ils portent sur les déplacements du tissu dans le repère du bassin. Pour les deux coudes, `manches.ecart_max_m` compare à chaque image les sommets évalués dans Blender au calcul indépendant depuis les tables de jeu et les matrices exportées.

Le contrôle du film compare les empreintes des scènes, des plaques et des 960 PNG, le découpage des prises et la cadence du MP4. Il redécode la vidéo pour repérer les images dupliquées. Il accepte aussi les quatre portraits de dix secondes au total obtenus par `--plan affiche` en 1080p60, avec les plaques 4K. Un rapport `output/blender/bilan-final.json` est écrit après réussite. Les calculs intermédiaires et les retours du test passent par un dossier temporaire dédié. Le contrôle n’enregistre aucune modification dans les scènes ou les ressources du jeu.

Avec FFmpeg et son filtre `libvmaf`, ajouter `--qualite` à la commande avec `--film` pour comparer chaque image H.264 au PNG correspondant après la même conversion BT.709 en 4:2:0 que l’encodeur. La section `film.qualite` indique les scores VMAF par plan, ainsi que les changements de luminosité les plus marqués d’une image à la suivante. Vérifier que les indices `coupes_mesurees` correspondent aux onze changements de plan annoncés sous `coupes`.

### Sonoriser le film sans réencoder les images

Pour le plan `details` à 60 images/s uniquement, la commande suivante ajoute la partition **Fibre optique**. Elle conserve `Fangshift-Studio.mp4` et produit `Fangshift-Studio-son.mp4`. Le [guide audio](AUDIO.md#film-blender-studio) détaille les pistes séparées, les niveaux et les mesures de synchronisation.

```powershell
node tools/studio-son.mjs --pistes --film=output/blender/prises/identifiant-de-la-prise
```

## Régénérer les sources

Le script lit les tableaux et les fiches produits par l’atelier dans `output/mesh` ainsi que les fichiers `.webp`, `-map.webp`, `.form` et `.fold` dans `assets`. Pour Smog et Echo, `art/atelier/blender_plis.py` vérifie aussi la correspondance entre le CRC du `.mesh` et celui du champ `.drape`. Terminer la génération des patrons et des formes avant de lancer Blender.

La première commande ci-dessous échantillonne les matrices finales de `Performer`, les instants de contact, les expressions de `src/expression.ts` et le degré réel de fermeture des doigts. Elle récupère les zones mobiles et les profils des yeux depuis l’attribut `faceMap` du moteur. Il faut donc que `src/palette-data.ts` corresponde aux derniers patrons. Elle utilise les dépendances Node du projet, en mémoire, sans démarrer le jeu. Le résultat est enregistré dans `output/mesh/<nom>.poses.json`. Le facteur de taille du moteur est retiré des translations lors de l’import. Sans cet intermédiaire, le personnage reste une source au repos.

Depuis PowerShell à la racine du projet, lancer les commandes suivantes.

```powershell
node tools/poses.mjs
$blender = 'C:\Program Files\Blender Foundation\Blender 5.2\blender.exe'
& $blender -b --factory-startup --python-exit-code 2 -P art/atelier/blender_studio.py -- kiba echo smog oni --export --apercu --mains --signature --integral
```

On peut indiquer un seul nom ou omettre la liste pour traiter tous les patrons disponibles. Le script construit chaque scène dans un fichier temporaire, la rouvre avec les scripts intégrés désactivés et la valide avant de l’enregistrer. L’empreinte SHA-256 de la version générée et celles de ses sources sont consignées dans `output/blender/<nom>/construction.json`. Un fichier Blender modifié à la main, ou dont l’empreinte est absente, est protégé. Pour reprendre la génération dans ce cas, conserver le fichier protégé à un autre emplacement.

Les options suivantes produisent des contrôles dans `output/blender/<nom>/`.

| Option | Résultat |
|---|---|
| `--apercu` | Vue de face de l’atlas dans `face.png`. |
| `--mains` | Trois vues à cadrage constant de la main ouverte, à mi-course et fermée. |
| `--masque` | Gros plans du masque au repos, au K.-O. et en plein effort. |
| `--eclat` | Deux rendus EEVEE identiques à la lumière indirecte près, dans `eclat-direct.png` et `eclat-diffusion.png`. |
| `--relief` | Deux vues de trois quarts à éclairage constant, dans `relief-lisse.png` et `relief-pente.png`. Le second rendu applique la hauteur de l’alpha de l’atlas. |
| `--encre` | Comparaison de la sérigraphie sur les héros concernés, dans `encre-avant.png` et `encre-apres.png`. |
| `--signature` | Vue du dernier contact de l’action ultime dans `signature.png`. |
| `--revue` | Gros plans des textiles avant et après subdivision, deux rendus Cycles sur processeur pour comparer atlas et nuancier, contrôle du relief, de l’encre, de l’éclat, du masque, des mains et du geste ultime. |
| `--integral` | Vérification des quinze matrices, des contrôles animés, des pilotes des dix doigts et des grilles de drapé à chaque image après réouverture du fichier. Chaque prise rapporte son `ecart_pilotes_doigts_max`. |
| `--export` | Copie des données de jeu dans `retour/` et comparaison avec les originaux. |
| `--normales-surface` | Recalcul des normales à l’export pour une sculpture qui remplace les normales du patron. |

Pour Kiba, le contrôle intégral compare le pan de lin à sa déformation attendue et mesure sa garde au sol à chaque image sur `sweep`, `down`, `rise` et `ko`. Ces mesures se trouvent dans `lin_au_sol`. Elles portent sur la géométrie seule, avant le trait d’encre du jeu.

Pour Smog, le bas du poncho et les rubans suivent aussi la bissectrice entre la cuisse et le tibia au-dessus du genou. Quand **fang_coutures** est supérieur à zéro, deux corrections accompagnent la levée de la jambe. La pointe de la doublure se dégage de la rotule d’appui après le déplacement du patron. Le haut de l’imperméable suit ensuite la remontée de chaque cuisse, jusque sous l’aisselle. Pour voir les deux effets, comparer les valeurs **0** et **1** sur le coup de pied au sol, puis sur le coup de pied aérien. L’option `--integral` contrôle les sommets des sections 2, 3 et 4 sur toutes les images du coup de pied au sol, du saut et des deux frappes aériennes. Les prises correspondantes indiquent leurs écarts sous `drape_au_genou`.

Sur Smog et Echo, le groupe **Envers de la doublure** assombrit uniquement les faces arrière de la section 3 en mode atlas. Le coefficient de 0,20 en RVB linéaire approxime l’atténuation de 0,46 appliquée par le jeu en sRGB. La doublure partage les triangles du tissu pour éviter les traversées.

Sous `coutures`, la vérification compare les déplacements continus calculés par Blender à un calcul NumPy indépendant basé sur les matrices du jeu. Le rapport donne l’écart maximal en unités du canal signé avant arrondi, puis le nombre de demi-entiers qui basculent d’une unité à cause des écarts de précision. Le contrôle échoue si un arrondi s’écarte de plus d’une unité ou s’il se trouve hors de la zone d’incertitude mesurée. L’interpolation bilinéaire et la rotation depuis le bassin sont vérifiées séparément sur les sommets.

Le rapport `controle.json` mesure les écarts des pivots et des UV, compare une pose articulée au calcul de déformation du moteur et vérifie les dix clés des doigts à plusieurs valeurs. Pour chaque prise, il indique la plage d’images, les contacts et les erreurs maximales des matrices. Les vêtements et les mains sont également contrôlés sommet par sommet lors du salut, du saut, des circulaires au sol et en l’air, du dernier contact de l’ultime, du relevé et du K.-O. Les mesures d’orientation du masque et des panneaux indiquent la médiane, le 99e centile et le maximum des écarts en degrés entre le repère tangent de Blender et les normales du moteur.

Les normales de coins sont comparées aux normales d’origine. Certaines faces de fermeture reçoivent le lissage radial de leur module. Le compteur `source_triangles_normales_opposees` signale les divergences prononcées déjà présentes dans le patron. L’ordre des indices est vérifié séparément et préservé.

## Vérifier des patrons d’essayage

Quand les patrons, les textures et le nuancier d’essai existent sous `output/essayage`, on peut isoler la chaîne de contrôle entière. Les poses sont écrites dans `output/essayage/output/mesh`, les sources temporaires dans `output/blender/essai/fichiers` et leurs rapports dans `output/blender/essai/<nom>`. L’outil de capture suit le même choix des patrons lorsqu’il compile le jeu en mémoire.

Pour contrôler un autre lot de travail, définir aussi `FANGSHIFT_RUN` sur le chemin absolu de sa racine avant de lancer les commandes. Dans ce cas, le dossier d’essai Blender prend un suffixe lié au chemin du lot. La console indique sa destination. Les patrons de production et le dossier d’essai principal restent intacts.

```powershell
$ancien = $env:FANGSHIFT_TRIAL
try {
    $env:FANGSHIFT_TRIAL = '1'
    node tools/poses.mjs smog
    & $blender -b --factory-startup --python-exit-code 2 -P art/atelier/blender_studio.py -- smog --integral --export --signature
    node tools/trailer.mjs --prise=portrait --hero=1 --arene=2 --photos --nom=essai-smog
} finally {
    $env:FANGSHIFT_TRIAL = $ancien
}
```

## Exporter une retouche

Enregistrer la copie avec les textures modifiées intégrées au fichier. Le script suivant lit la copie sans l’enregistrer et écrit uniquement dans `output/blender/kiba/retouche/`.

```powershell
& $blender -b --factory-startup --python-exit-code 2 -P art/atelier/blender_studio.py -- --ouvrir .\art\blender\kiba-retouche.blend --export --apercu --mains
```

Le retour comprend le maillage `.mesh`, les formes `.form`, les corrections `.fold`, `.drape` et `.sleeve` lorsqu’elles sont présentes, les deux WebP et les intermédiaires `.npz` et `.json`. Le rapport de retour indique si le contenu décompressé de chaque flux correspond encore à la source. Une différence après retouche est attendue. Aucune copie automatique vers les ressources du jeu n’est effectuée.

- Préserver les groupes d’os, les attributs `fang_*`, les clés des doigts et les coordonnées de l’atlas. Les modificateurs de forme supplémentaires doivent être appliqués sur une copie ou désactivés dans la vue de travail.
- Les coutures nouvelles qui portent plusieurs UV ou normales de coin séparent les sommets concernés. La limite du format est de 65 535 sommets après cette séparation. Le retour propage les formes aux nouveaux indices.
- Chaque sommet de `.form` occupe sept octets signés. Les trois premiers codent le déplacement du doigt par pas de 1,25 mm, les trois suivants sa normale fermée, puis vient le code de zone. L’attribut entier `fang_zone` conserve aussi les zones mobiles des vêtements. Les normales de fermeture sont recalculées lorsqu’une forme de doigt change.
- Seuls les sommets de zone 1 alimentent le flux gzip `.fold`, dans le même ordre que `.form`. Chaque correction additive occupe trois octets signés par pas de 0,4 mm dans le repère de repos du jeu. Modifier uniquement `Poing souple` conserve les normales de fermeture.
- Pour les zones 2, 3, 4 et 6, le retour `.drape` reconstruit les directions, les coefficients, les bases de déformation et les coordonnées depuis les attributs des maillages. Le champ reçoit le CRC du nouveau `.mesh`. Le gain `fang_coutures` multiplie l’amplitude exportée. Le remettre à **1** avant export pour conserver le réglage d’origine.
- Le retour `.sleeve` reconstruit les profils, les indices des points et le CRC du nouveau maillage. La limite est de 2 048 points corrigés. Le pas de position augmente si nécessaire pour les grandes retouches. Les écarts de normale restent quantifiés au 1/56 et bornés sur un octet signé. Le gain `fang_manches` est appliqué au retour. Le remettre à **1** pour conserver le réglage d’origine.
- Une retouche conserve les quatre canaux de chaque WebP en **Channel Packed**. L’atlas reçoit la couleur sRGB et la hauteur linéaire en alpha. La carte de surface garde ses quatre canaux en **Non-Color**.
- Les actions NLA, lumières et nœuds de rendu Blender restent dans le fichier de travail. Les gestes du jeu sont définis dans `src/pose.ts` et `src/motions.ts`. Pour retrouver des modifications de couleur dans le jeu, les inscrire dans l’atlas ou dans la carte de surface. Une nouvelle génération depuis les patrons de l’atelier remplace les ressources du jeu par les données de ces patrons.
