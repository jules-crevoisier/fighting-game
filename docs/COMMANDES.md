# FANGSHIFT · Commandes de combat

## Téléphone

Par défaut, le pouce gauche pilote le stick. Pousse-le vers le haut pour sauter, vers le bas pour t’accroupir ou en diagonale pour sauter en avançant. Ramène-le au centre pour arrêter le mouvement.

Le pouce droit active les six commandes de combat. Tu peux conserver une direction et glisser d’un bouton à l’autre sans lever le pouce. Au contact, maintiens **Poing** pour enchaîner jusqu’à trois frappes.

### Personnaliser l’écran tactile

Ouvre **Réglages › Disposition** depuis l’accueil ou la pause.

1. Fais glisser le stick dans la zone turquoise. La poignée **Boutons** déplace les six touches ensemble dans la zone jaune.
2. Touche deux boutons l’un après l’autre pour échanger leurs places. Tu peux aussi faire glisser le premier sur le second.
3. Sélectionne **Essayer** et teste les deux pouces ensemble. Maintiens par exemple une direction et glisse de **Garde** à **Poing**. La ligne en haut indique les commandes reconnues.
4. Choisis **Modifier** pour ajuster les positions ou **Valider** pour les garder. La flèche de retour annule les changements en cours.

**Réinitialiser** remet les emplacements et l’ordre d’origine dans l’éditeur. Pour appliquer ce retour au combat, confirme avec **Valider**. La taille, l’opacité et le mode gaucher restent ceux des réglages. Le mode gaucher inverse les côtés des deux zones. Les positions s’adaptent à l’espace disponible après une rotation.

La disposition personnalisée s’applique quand un seul jeu de commandes s’affiche. Les deux panneaux du face-à-face tactile gardent leurs propres positions. Le clavier et les manettes conservent leurs touches. En cas d’indisponibilité du stockage local, le jeu t’indique que le réglage reste valable pour la session en cours.

## Clavier et manette

Les directions horizontales sont toujours celles de l’écran. « Avant » signifie vers l’adversaire et change donc de côté si les deux combattants se croisent.

| Action | Joueur 1 | Joueur 2 | Xbox | PlayStation |
| --- | --- | --- | --- | --- |
| Déplacement | Q et D ou A et D | ← et → | Stick gauche ou croix | Stick gauche ou croix |
| Saut | Z ou W | ↑ | Haut ou A | Haut ou ✕ |
| Accroupi | S | ↓ | Bas | Bas |
| Poing | J | Pavé num. 1 | X | □ |
| Pied | K | Pavé num. 2 | Y | △ |
| Spécial | L | Pavé num. 3 | B | ○ |
| Garde | U ou Maj gauche | Pavé num. 4 | LT ou LB | L2 ou L1 |
| Dash | I ou Espace | Pavé num. 5 | RB | R1 |
| Super | O | Pavé num. 6 | RT | R2 |
| Pause | Échap | Échap | Menu / Start | Options |

Les touches du joueur 2 sont celles du pavé numérique. Les chiffres au-dessus des lettres ne les remplacent pas. Les manettes utilisent la disposition standard du navigateur. La première manette détectée commande le joueur 1, la deuxième le joueur 2. Si une manette manque à l’appel, appuie sur l’un de ses boutons pour que le navigateur la détecte.

## Gestes à essayer au dojo

- **Poing, poing, poing** permet d’enchaîner trois frappes au contact.
- **Bas + poing** déclenche un uppercut. Après l’impact, saute et attaque en l’air.
- **Bas + pied** lance une balayette.
- **Avant + pied** permet une saisie si les deux combattants sont au sol et assez proches.
- **Deux impulsions dans la même direction** donnent un dash. Tu peux aussi maintenir la direction et appuyer sur la commande de dash.
- **Garde** permet de bloquer. Appuie juste avant l’impact pour tenter une parade. Maintiens aussi le bas pour protéger les jambes.
- **Super** consomme la jauge pleine. Le spécial propre à chaque personnage redevient disponible après un délai.

## Intégration

`Controls.attach(root)` recherche sous la racine du HUD une zone `[data-stick]` avec un enfant `.knob`, ainsi que les boutons portant les attributs `data-pad` suivants.

| Valeur | Action |
| --- | --- |
| `light` | Poing |
| `heavy` | Pied |
| `skill` | Spécial |
| `guard` | Garde |
| `dash` | Dash |
| `super` | Super |

Les zones tactiles doivent avoir `touch-action: none`. Le contrôleur applique la classe `.held` et déplace la poignée par la propriété CSS `translate`. Si le jeu entier est pivoté de +90° en mode portrait, active `controls.rotated`.

Appelle `read(0)` et, pour le duel local, `read(1)` une fois **par pas de simulation**, y compris lorsque plusieurs pas sont joués entre deux affichages. Les transitions reçues entre deux pas conservent les appuis brefs et l’ordre des gestes successifs. Le changement de visibilité, la perte de focus et la rotation réinitialisent les entrées. À la pause, appelle `reset()` ou `detach()`. À la sortie du combat, appelle `detach()` pour retirer les écouteurs.

`mountPadEditor(overlay, done)` renvoie une fonction de fermeture silencieuse à appeler avant le remplacement du panneau. L’éditeur utilise un second lecteur `Controls.attach(root, true)` limité au tactile. À la sortie, le rappel reçoit `saved`, `temporary` ou `cancel`. La clé locale `fangshift.layout.1` contient les positions relatives des deux zones et une permutation des six actions. Une donnée invalide rétablit la disposition initiale au chargement.
