# combat : un combattant Meshy, ses effets et son combo filmé

- `peint.ts` : rendu dessiné d'un modèle à textures (jour net, ombre colorée, contour, lumière de bord, flammes). Joue les clips Kata sur leur rig, ou les transpose sur un autre rig Mixamo (`source`).
- `effets.ts` : éclats, ondes, traînées, étincelles, poussière, souffle, voile du décor, passe finale (lueur, lignes de vitesse, image d'impact). Tout dépend de l'âge en images, donc rejouable à l'identique.
- `film.ts`, `film.mjs` : le combo. `node combat/film.mjs <dossier> --perso x.glb --clips <dossier> [--carteA a.png --carteB b.png --source rig.glb --images 27,88 --part 0/4]`

Préparer un modèle Meshy (dossier `travail/` à côté de l'endroit où l'on lance) :
1. `outils/alleger.py brut.glb travail/bas.glb 60000 1.74` : allège, visage et mains denses.
2. `outils/cuire.py brut.glb travail/bas.glb travail/bag.glb 4096 1.74` : nouvelles UV, couleur et relief cuits depuis le modèle d'origine.
3. `outils/texel.py` puis `outils/yeux.py` : yeux redessinés dans la texture. Les repères de chaque visage (coins, paupières, iris) sont en tête de `yeux.py`.
4. `outils/textures.py modele.glb couleur.png relief.png sortie.glb` : change les textures d'un GLB, riggé ou non.

Les modèles ne sont pas dans le dépôt : ils sont dans les fichiers du projet, `persos/bagarreuse/`.

## Règles du film (mesurées sur 2XKO)
Élan court, contact en une seule image, pose tenue 9 images (léger) à 14 (lourd), 30 pour le spécial. L'éclat (`Fourche`) part 2 à 3 images
après le contact, dans le sens du coup ; la trace (`Croissant`) reste figée puis se défait. Caméra fixe sur les coups normaux.
Lignes de vitesse et image d'impact sont gardées pour le spécial. Les gestes ont le pied gauche devant : l'attaquante est posée telle quelle, l'adversaire en miroir.

## Jeu jouable (à côté du jeu actuel, qui n'est pas touché)
- `duel.ts` : les règles, sans rendu (60 images par seconde, mètres) : coups, garde, chutes, jauge, manches, adversaire.
- `persos.ts` : les combattants du jeu. `jeu.ts` : le combat en direct avec le rendu et les effets du film ; `ecran.ts` : barres, annonces, tactile ; `son.ts` : sons synthétisés.
- `node combat/jeu.mjs <sortie.html> --combattant bagarreuse,rig.glb,a.webp,b.webp,<clips> [--combattant boxeur,...] [--test]` fabrique une seule page qui s'ouvre d'un double clic. La page contient les modèles : ne jamais la committer. `--test` expose `window.essai` pour avancer image par image.
- `lobby.ts` (style dans `lobby-style.ts`, touches dans `commandes.ts`) : écran titre, lobby, sélection, face à face, pause, fin. `vitrine.ts` : les combattants en 3D derrière ces écrans.
- Ajouter un combattant : une entrée dans `PERSOS` (dont `mot`, sa phrase) et un `--combattant`. La sélection et ses notes (force, vitesse, allonge, tirées des règles et des gestes) suivent toutes seules.
- Portraits : construire une page `--test`, puis `node combat/portraits.mjs page.html dossier`, puis reconstruire avec `--portraits dossier`. Sans portrait, la case montre l'initiale.

## Sons
- `sons.ts` : les recettes, en code pur, sans navigateur ni fichier. Un coup empile claque, corps, masse, craquement, air et lieu ; `Pile.spectre` le rapproche d'un profil par octave relevé sur de vrais jeux de combat (étude seulement, aucun son copié).
- `sons-ouvrier.ts` les calcule au chargement, à côté du jeu ; `son.ts` les joue. Pendant le combat rien n'est synthétisé. La matière et le poids de chaque combattant sont dans `VOIX` (`son.ts`) ; un nouveau venu frappe à mains nues tant qu'il n'y est pas.
- Contrôle : `node combat/outils/sons.mjs <dossier>` écrit les WAV, `python3 combat/outils/spectre.py sortie.png a.wav b.wav` les dessine, `node combat/outils/ecoute.mjs page.html` fait une page d'écoute.
- Le grave doit gronder (bruit) et non tenir une note : une onde pure qui dure sonne comme une boîte à rythmes.
