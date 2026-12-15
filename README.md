# FANGSHIFT

Jeu de combat 3D en duel, jouable hors ligne sur PC et sous Android. Les menus, la progression, les défis et les relectures sont en français.

![Dojo de Fangshift sur PC, au troisième coup de la série Espace et J](docs/dojo-clavier.png)

## Jouer

[Voir les huit gestes au clavier en 26 secondes](release/Fangshift-Clavier.mp4?raw=true) · Les touches s’allument en jaune quand il faut appuyer et passent au turquoise au relâchement.

Télécharge [Fangshift.html](release/Fangshift.html) avec le bouton de téléchargement de GitHub puis ouvre le fichier avec un navigateur compatible WebGL 2. Le fichier contient le jeu et ses ressources. Le navigateur conserve les sauvegardes localement. Pour changer de machine, utilise **Carrière → Transférer**.

Sur Android, choisis [Fangshift hors ligne](release/Fangshift.apk) ou [Fangshift Wi-Fi](release/Fangshift-Wifi.apk) pour affronter un autre téléphone du même réseau. Ces deux APK sont signés avec une clé de développement locale. Chaque application possède ses propres sauvegardes. Lis les [instructions Android](docs/ANDROID.md) avant de changer d’édition.

Pour aller directement au Dojo depuis l’accueil, presse **S** puis **Entrée trois fois**. Tu démarres face à un mannequin immobile avec les choix par défaut. Les touches de déplacement permettent aussi de naviguer dans les menus.

Appuie sur **Espace + J**, puis garde **J** enfoncé pour approcher et donner trois coups. Pour varier, relâche **J** pendant la ruée et appuie sur **K**. Le suivi à gauche indique la commande reçue, le geste en cours et ce que tu peux enchaîner. **R** replace les deux combattants en entraînement libre. **F3** affiche le compteur d’images par seconde et le niveau de qualité adaptative. Le même compteur s’ouvre au lancement si l’adresse se termine par `?fps`. Dans **Pause → Commandes → Clavier**, tu peux modifier les touches des deux joueurs.

| Action | Joueur 1 | Joueur 2 local |
| --- | --- | --- |
| Déplacer, sauter, s’accroupir | ZQSD ou WASD | Flèches |
| Poing, pied, spécial | J, K, L | Pavé 1, 2, 3 |
| Garde, dash, super | U, I, O | Pavé 4, 5, 6 |
| Raccourcis garde et dash | Maj gauche, Espace | |
| Pause | Échap | Échap |

**S + J** lance le rival en l’air. Saute à l’impact avec **Z** ou **W**, puis fais **J** et **K**. Essaie aussi **S + L** au sol et **L** en plein saut. Chaque combattant a ses propres variantes. Une fois par manche, **U + I** ou **Maj gauche + Espace** permet une évasion pendant une série adverse, hors saisies et supers.

## Choisir une partie

- Dans **Arcade**, gravis la tour avec chaque combattant. La carrière conserve ta progression, tes livrées et les relectures des derniers duels.
- Dans **Dojo**, choisis une leçon, une épreuve de masque ou un entraînement libre. Enregistre une attaque du mannequin et rejoue-la au ralenti pour travailler la défense.
- Dans **Face-à-face**, joue à deux sur le même écran au clavier, à la manette ou avec les deux panneaux tactiles. Le mode **Duel Wi-Fi** utilise deux appareils.
- Depuis les résultats, **Analyse** propose un exercice selon tes actions. Le **Théâtre** permet de revoir le combat image par image.

## Reprendre le développement

Utilise Node.js 24 et npm. Les modèles et textures du jeu sont déjà compilés dans `assets/`. Les versions de dépendances sont verrouillées dans `package-lock.json`.

```sh
npm ci
npm run dev
```

Ouvre l’adresse locale affichée dans le terminal. `npm test` lance les tests de simulation. `npm run build` vérifie le TypeScript et reconstruit `dist/` ainsi que le fichier autonome. `npm run lan` lance le salon Wi-Fi depuis le PC. Les scripts de vérification graphique utilisent Chrome et Playwright.

Pour vérifier les commandes après un changement, lance `npm run test:combat`, puis `npm run build` et `npm run test:clavier`. Le test `npm run test:lecons` parcourt les menus et les dix leçons au clavier seul. La commande `npm run test:speciaux` joue les huit variantes dans Chrome et produit les captures dans `output/jouabilite/speciaux/`. FFmpeg est facultatif pour assembler la planche.

- [Combat et simulation](docs/COMBAT.md)
- [Commandes et tactile](docs/COMMANDES.md)
- [Progression et relecture](docs/CARRIERE.md)
- [Android](docs/ANDROID.md) et [réseau local](docs/LAN.md)
- [Atelier Blender](docs/BLENDER.md), [arènes](docs/ARENES.md), [audio](docs/AUDIO.md) et [film](docs/FILM.md)

## Organisation

`src/` contient le code du jeu et ses shaders. `tests/` contient les tests automatiques. `tools/` regroupe construction, export et contrôles. `Android/` contient les hôtes WebView et le transport Wi-Fi local. Les captures de test, caches et clés de signature restent sur le poste de développement.

Les licences des bibliothèques et polices sont dans [release/Licences.txt](release/Licences.txt).
