# Ilse et Bastien : fabrication des deux combattants

Ces scripts transforment des sculptures brutes en fichiers prêts pour le moteur Rust.
Les modèles, textures et sculptures ne sont pas dans ce dépôt, qui est public : ils vivent dans les fichiers du projet, sous `studio/personnages/`.

## Installation
`pip install bpy numpy scipy opencv-python trimesh mediapipe fast-simplification xatlas pillow`, puis cloner [ICT-FaceKit](https://github.com/USC-ICT/ICT-FaceKit) (licence MIT) et donner son chemin dans la variable `ICT_FACEKIT`.
Les scripts travaillent dans `/tmp` : copier ce dossier dans `/tmp/w`, les sculptures GLB dans `/tmp/m`.

## Ordre
| Étape | Script | Résultat |
| --- | --- | --- |
| 1 | `ict.py` | maillage de visage et expressions ICT |
| 2 | `reperes.py` | 478 points du visage trouvés sur la sculpture |
| 3 | `enrouler.py` | maillage ICT posé sur la sculpture |
| 4 | `retouche.py` | dessin du visage : aplomb, yeux, mâchoire, dent cassée d'Ilse |
| 5 | `oeuf.py`, `coiffer4.py`, `torsades.py` | cheveux d'Ilse, torsades de Bastien |
| 6 | `cuire.py` | pièce allégée, UV, relief, occlusion et zones de matière |
| 7 | `peindre_tete.py`, `matieres.py` | couleur, rugosité et métal, peints par zone |
| 8 | `assembler.py` | pièces placées, coupées et raccordées |
| 9 | `livrer.py` | `modele.glb` et cartes PNG, formats de `studio/moteur.md` |

Contrôle : `verifier.py` relit les fichiers livrés et les rend ; `rendu.py` et `planche.py` montrent les étapes ; `betes.py` dessine les têtes de la murène et du dogue.
Réglages de chaque personnage : `persos.json`, et les dictionnaires en tête de `matieres.py`, `retouche.py` et `assembler.py`.

## Pièges
- `portraits.py` : portraits détourés des cinq expressions, depuis les fichiers livrés.
- `plis.py` : plis dessinés du short, de la ceinture et du débardeur de Bastien.
- `cire.py` : retaille du ciré d'Ilse (devant à mi-cuisse, traîne derrière).
- `lod.py` : versions allégées (à partir du modèle avec squelette).
- Cou : la tête et le corps sont coupés net puis reliés bord à bord (`assembler.py`). Les sommets du bord ont la même position et la même normale dans `Tete` et `Corps` : même poids des deux côtés, et ne pas recalculer les normales.
- `matieres.py` fond les taches isolées de zone (`ilots`) dans la zone qui les entoure.
- Blender 5 crée les formes de visage à la valeur 1 : `livrer.py` les remet à 0.
- La couleur racine-pointe des cheveux est calculée avant de les déplacer, sinon les mèches proches du crâne deviennent noires.
