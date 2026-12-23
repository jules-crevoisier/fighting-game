# NAYA, le personnage test (niveau visé : 2XKO)

Une seule combattante, jugée à côté de vraies images de 2XKO, de près et à la caméra de jeu. Personnage original : on étudie 2XKO, on ne copie aucun costume ni visage.

## Qui
Kickboxeuse de rue, 24 ans, athlétique, sûre d'elle, un peu insolente. 1,76 m. Peau brun chaud, yeux ambre, sourcils épais et inclinés, fente dans le sourcil gauche, deux petites marques de peinture turquoise sur la pommette gauche, anneau doré à l'oreille gauche.

- **Cheveux** : noir bleuté, coupe au menton très volumineuse et asymétrique, rejetée vers SA droite, pointes larges, grosse mèche devant qui frôle l'œil droit, arrière en pointes. Deux ou trois mèches turquoise en dessous, une mèche avant gauche serrée dans une bague dorée. Aucun côté rasé, pas de queue de cheval.
- **Haut** : débardeur court anthracite à col montant, sans manches ; ventre nu et musclé. Blouson court ambre porté ouvert : grand col dressé qui encadre la mâchoire, manches bouffantes remontées aux coudes, poignets et bas côtelés sombres, empiècement sombre aux épaules, doublure turquoise visible au col et à l'ouverture.
- **Bras** : avant-bras droit bandé ivoire ; avant-bras gauche avec protège-bras de cuir et plaque de métal. Mitaines sombres à phalanges renforcées, doigts nus.
- **Bas** : ceinture de cuir à grosse boucle, sangle et pochette sur la cuisse gauche ; pantalon ample prune, bande ivoire sur le côté, resserré sous le genou ; genouillère à droite (la jambe qui frappe).
- **Chaussures** : montantes ivoire, sangles ambre, grosse semelle sombre, bout renforcé.

Rythme des couleurs : grandes masses simples (ambre en haut, prune en bas, ivoire aux extrémités), turquoise en petites touches. La main et le pied, qui frappent, sont clairs ou très contrastés.

## Ce qui fait le niveau 2XKO
1. **La silhouette d'abord** : grandes formes qui alternent droites et courbes, volumes exagérés (col, manches, cheveux, bottes), rien de mou ni de cylindrique.
2. **Des plans, pas des boules** : les volumes tournent par facettes larges et douces, pour que l'ombre tombe en formes dessinées et pointues, jamais en taches molles.
3. **Du dessin sur la forme** : plis, coutures, muscles et tendons sont des traits d'encre effilés (`trait`), épais au départ et fins à la pointe. Peu, mais bien placés.
4. **L'ombre se place à la main** : attribut `ombre` (0 = toujours à l'ombre, 0,5 = neutre, 1 = toujours au jour). Sous le menton, le col, la poitrine, dans les plis, à l'intérieur des vêtements.
5. **Chaque matière a son reflet** : cheveux en éclats nets, métal très contrasté, tissu presque mat.
6. **Des épaisseurs** : un vêtement a un bord, un revers, une couture. Jamais une feuille ni un corps peint.

## Contrat technique
- Tout est généré par `perso/pieces/<piece>.py` (Python, bpy et numpy), qui finit par `commun.sauver('<piece>', [...])`. Lire `perso/commun.py` en entier : aides, format d'une pièce, repère.
- **Pose A de `socle.npz`**, repère Blender (x = SA gauche, -y = devant, z = haut, mètres). Articulations : `commun.J`. Ne jamais changer la pose, l'échelle ni les proportions.
- Matières : uniquement celles de `palette.json`. Pour une nouvelle encre, la demander dans le compte rendu.
- Poids : repris du corps le plus proche. Pour une pièce rigide, donner `W={'LeftForeArm':np.ones(n)}` ; pour limiter, `zone=['Spine','Hips']`. Vérifier en mouvement (garde, kick, uppercut, crouch, win).
- Seules les parties visibles du corps sont gardées ; la peau sous un vêtement est supprimée avec 2 à 3 cm de recouvrement sous le bord.
- Budget en triangles : tête 14k, cheveux 14k, haut 18k, bas 12k, chaussures 10k, mains et avant-bras 14k (les deux côtés compris).
- Contrôle : `node perso/apercu.mjs /tmp/x.png <pieces> tete@35 tete@90 …`. Toujours regarder l'image. `nu` affiche le corps de base, une pièce absente est ignorée.

## Frontières (hauteurs en mètres, pose A)
| Pièce | Possède | S'arrête |
|---|---|---|
| `tete` | visage, yeux, bouche, oreilles, crâne, cou (groupes FS 2 à 8, 17, 22), boucle d'oreille | bas du cou, sous le col |
| `cheveux` | toute la chevelure, bague | ne descend pas sous z = 1,47 |
| `haut` | peau du torse, débardeur, blouson, bras jusqu'au coude (FS 1, 19, 20, 21) | taille z = 1,03 ; manche au coude |
| `bas` | ceinture, pantalon, genouillère, pochette (FS 18, 23, 24) | bas du pantalon z = 0,30 à 0,36 |
| `chaussures` | chaussures, chaussettes ou bandes de tibia (FS 13 à 16 et orteils) | haut z = 0,38, sous le pantalon |
| `mains` | du coude aux doigts, des deux côtés (FS 9 à 12, 64 à 103) | coude, sous la manche |

## Références
`/tmp/w/ref/2xko/*.png` : `vi` (visage), `akali` (cheveux), `samira` (peau, ombres), `yasuo` (tissu), `ekko` (tenue), `sett` (mains) ; `en_jeu_braum`, `en_jeu_ahri`, `match_1`, `match_2` = le vrai niveau du modèle 3D en jeu.

## Crédits
- Tête (modelé et expressions) : « Rain Rig » (CC BY 4.0) Blender Foundation | studio.blender.org, modifié. **À faire figurer dans les crédits du jeu.**
  `sources/extraire_rain.py` relève les expressions depuis `rain_v3.2.blend`, `pieces/tete.py` les amène aux proportions de Naya.
- Corps : Human Base Meshes, Blender Studio (CC0).
- Expressions : `tete` (calme), `tete_sourire`, `tete_effort`, `tete_douleur`, choisies par `Perso.visage()`.
