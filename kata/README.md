# Kata : notre outil d'animation de combat

Kata fabrique des animations de jeu de combat à partir de **poses clés écrites en code**, les **contrôle** sur des critères chiffrés, les **filme** et les **exporte** en clips standard (GLB, FBX). Il ne dépend d'aucun moteur : three.js ne sert que pour les maths et le rendu d'aperçu.

```
npx tsx kata/kata.ts kata/moves/poings.ts            # fabrique, contrôle, filme, exporte
npx tsx kata/kata.ts kata/moves/poings.ts --sans-film # contrôle rapide (quelques secondes)
npx tsx kata/kata.ts kata/moves/poings.ts --fbx       # ajoute l'export FBX (pip install bpy)
npx tsx kata/kata.ts kata/moves/poings.ts --rig perso.glb --sortie perso   # autre personnage
npx tsx kata/pose-sheet.ts kata/moves/garde.ts garde  # planche d'une seule pose, 8 vues
VIEWS=mains npx tsx kata/pose-sheet.ts kata/moves/essais.ts poing   # gros plans des mains
```
La commande sort en erreur si un seul contrôle échoue. Sorties dans `kata/out/<nom>/` : `rapport.json`, `planche.png` (poses clés), `deroule.png` (toutes les images), `controle.png` (volumes de collision, centre de masse, appuis), `silhouette.png`, `film.mp4`, `ralenti.mp4`, `<nom>.glb`.

## Écrire un mouvement
Un mouvement (`kata/moves/*.ts`) est une liste de poses clés. Une pose se décrit en termes de combat, pas en angles d'os :
- **bassin** (position, rotation), **buste** (torsion, flexion), **tête** ;
- **mains** : cible du poignet (IK), direction du coude, orientation de la paume, forme de la main avec tous les doigts (`HAND.fist`, `open`, `relaxed`, `knife`, `claw`) ;
- **pieds** : position de la plante au sol (IK), orientation, talon levé ; le genou suit les orteils.

Repère : +Z vers l'adversaire, +Y en haut, +X à gauche du personnage. Mesures en mètres pour un corps de 1,78 m, remises à l'échelle du squelette.

Chaque partie du corps a sa propre courbe (`whip`, `early`, `late`, `settle`…) : c'est ce qui donne la chaîne hanche, buste, poing. `attach()` accroche une main au buste pour qu'elle suive le corps ; `extend()` règle l'extension d'un bras sans jamais verrouiller le coude. `data` reprend les images de coup du jeu (`src/combat-moves.ts`).

## Ce que le contrôle vérifie
Cibles atteignables, aucune interpénétration (volumes ajustés sur le maillage), poings fermés et pouce posé sur les doigts, poignets dans l'axe, pas d'hyperextension, torsions réalistes, regard sur l'adversaire, pieds plantés sans glisse ni enfoncement, centre de masse au-dessus des appuis, élan rattrapable sans faire un pas, accélération du corps plausible, pas d'à-coup, retour exact en garde, extension maximale sur la première image active, vitesse maximale juste avant l'impact, pose tenue pendant les images actives, fouetté, chaîne hanche → buste → poing pour les coups de puissance, silhouette lisible depuis la caméra de jeu. Enfin, chaque clip exporté est rejoué par un lecteur standard et comparé à l'original (écart toléré : 1 mm).

## Corrections automatiques
- **Morphologie** : chaque pose clé est adaptée au squelette. Une main ou un avant-bras qui entrerait dans le buste, la tête ou une jambe est écarté juste assez ; entre deux poses clés, une déviation en cloche fait contourner le corps sans changer le rythme.
- **Physique** : si le centre de masse accélère plus qu'un corps ne le peut sur ses appuis, le bassin compense (il recule quand un bras part, puis se laisse emporter). Les pieds et le poing d'impact ne bougent pas.

## Changer de personnage
`--rig chemin.glb` (ou `KATA_RIG`) : tout squelette humanoïde aux noms d'os Mixamo, en pose en T, face à +Z. Les poses sont résolues à nouveau sur ce squelette (proportions, orientation des os au repos), et les volumes de collision sont recalculés depuis son maillage.
`kata/rigs/xbot.glb` est le mannequin d'essai (X Bot de Mixamo, tel que distribué avec les exemples de three.js).

## Format des clips
GLB, 60 images/s, sur place, regard vers +Z, noms d'os du rig. Le clip porte le nom de l'action ; `extras` contient `contact`, `startup`, `active`, `recovery`, `limb`, `loop`.

## Echo : les 30 actions du jeu
Les poses sont écrites une fois pour le corps de référence (`kata/rigs/xbot.glb`) et **reciblées automatiquement** sur le personnage (`--rig kata/rigs/echo.glb --sortie echo`) : la main est replacée par rapport à l'épaule selon la longueur du bras, les bras et les jambes libres sont écartés du corps selon ses volumes. `kata/rigs/echo.glb` est fabriqué par `kata/tools/blend2rig.py` à partir de `art/blender/echo.blend` (pose de repos, noms d'os Mixamo, vrais os de doigts ajoutés).

| Fichier | Actions |
|---|---|
| `moves/garde.ts` | garde (= idle, boucle) |
| `moves/poings.ts` | jab, cross, hook, uppercut |
| `moves/pieds.ts` | kick, sweep |
| `moves/aerien.ts` | jump, fall, airPunch, airKick |
| `moves/speciaux.ts` | throw, skill (Onde double), super (Basse fréquence) |
| `moves/deplacements.ts` | walk, back, dash, backdash, crouch |
| `moves/defense.ts` | guard, lowGuard, block, parry, hit, stun |
| `moves/chutes.ts` | launch, down, rise, ko, win |

Options d'un mouvement : `air` (le moteur porte le corps), `travel` (vitesse du jeu : les pieds posés reculent exactement à cette vitesse, donc aucune glisse en jeu ; l'équilibre se juge alors sur le cycle), `free` (pieds qui traînent), `pivots`, `react` (le personnage subit : ni équilibre ni regard à tenir), `pose` (hors combat).

Chaque action sort aussi en `<nom>.json` pour un moteur qui anime par positions : position de chaque articulation par image (repère du personnage, mètres), orientation des mains, des pieds, de la tête et du buste, `grip` de chaque main (0 ouverte, 1 poing), `travel`, images de contact.

**Tissu** : ce qui pend sous l'entrejambe (manteau, tablier) ne compte pas dans le volume du bassin, c'est le moteur du jeu qui le fait glisser autour des jambes. La visionneuse en donne seulement un aperçu (points repoussés hors des cuisses et des tibias, jamais sous le sol).

## Mannequin : toutes les actions sur un corps libre de droits
`kata/rigs/mannequin.glb` est le mannequin de la [Universal Animation Library](https://quaternius.com/packs/universalanimationlibrary.html) (Standard) de Quaternius, licence **CC0 1.0** : squelette de type Unreal (pelvis, spine_01, upperarm_l…), 64 os. `kata/tools/ual2rig.py` renomme les os pour Kata, garde le nom Unreal dans `extras.ue` et retire les animations d'origine : aucune n'est utilisée.

`moves/arsenal.ts` ajoute 8 mouvements originaux : revers, percee, pointe, couperet, vrille, faille (spécial), archer (super) et la réaction pliure. Ils sont réglés sur le mannequin ; sur xbot et echo, plusieurs demandent encore un ajustement.

```
npx tsx kata/kata.ts kata/moves/arsenal.ts --rig kata/rigs/mannequin.glb --sortie mannequin
npx tsx kata/pack.ts --rig kata/rigs/mannequin.glb sortie.glb [--ue] kata/moves/arsenal.ts …   # tout dans un GLB ; --ue : noms d'os Unreal
```
`pack.ts` n'écrit rien si un seul mouvement échoue à un contrôle.

Deux options de plus : `spin: [a, b]` sur un mouvement (tour complet : le regard est libre entre ces images, il doit être revenu à l'impact) et `lift: { legL, legR }` sur une pose clé (hauteur du pas).

## VFX
Effets three.js calés sur les images de coup, sans état accumulé : chaque effet est une fonction du temps, donc pause, ralenti et retour en arrière donnent toujours la même image.

| Fichier | Rôle |
|---|---|
| `vfx/effets.ts` | éclat, anneau, copeaux, traînée, poussière, fissure, arc, lance ; ne dépend que de three.js |
| `vfx/table.ts` | quel effet, à quelle image, pour chaque coup |
| `vfx/scene.ts` | salle d'essai : adversaire, arrêts d'impact, recul, caméra |

```
npx tsx kata/vfx/page.ts pack.glb salle.html                          # salle d'essai en une page
npx tsx kata/vfx/film.ts pack.glb sortie/ planche vrille:30,38,42      # planche d'images
npx tsx kata/vfx/film.ts pack.glb sortie/ film montage.json            # film 1280 × 720
```

`npx tsx kata/diag.ts <fichier> <nom>` affiche image par image le centre de masse, la marge d'équilibre, l'élan, les appuis et l'extension des membres.
