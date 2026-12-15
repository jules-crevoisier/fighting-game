# FANGSHIFT · Deux téléphones sur le même Wi-Fi

Ce guide décrit le duel réseau dans deux navigateurs. Un ordinateur du réseau héberge le jeu et arbitre les coups. Chaque joueur dispose des commandes tactiles sur son propre téléphone.

Pour jouer sans ordinateur, utilise [Fangshift Wi-Fi pour Android](ANDROID.md#duel-wi-fi-entre-deux-téléphones) sur les deux appareils. Les salons Android et Web sont distincts. L’édition **Fangshift** autonome fonctionne hors ligne. Chaque édition et chaque navigateur conservent leur propre progression.

## Démarrer

1. Relie le PC et les deux téléphones au même réseau privé de confiance. Garde le PC allumé jusqu’à la fin du match.
2. Sur le PC, ouvre PowerShell dans le dossier du projet. Avec Node.js et npm installés, exécute les commandes ci-dessous. La première installe les dépendances du projet.
3. Sur chaque téléphone, ouvre dans le navigateur **la même adresse réseau affichée par la commande**. Choisis l’adresse du Wi-Fi ou du réseau Ethernet relié au routeur. L’adresse de boucle locale `127.0.0.1` est réservée au PC.
4. Sur chaque écran, choisis **Jouer → Duel Wi-Fi**, ton combattant, puis **Arènes → Salon**. L’hôte appuie sur **Créer un salon**. Le second joueur saisit les quatre chiffres puis touche **Rejoindre**. L’arène de l’hôte est retenue.
5. Sur chaque écran, vérifie le côté indiqué, puis touche **Je suis prêt**. Le décompte démarre après la préparation des deux écrans. Le premier à gagner deux manches remporte le duel.
6. Pour rejouer, les deux adversaires acceptent la **Revanche**. En ligne, la pause ouvre le menu sans suspendre le chrono. Pour terminer, quitte le salon puis appuie sur **Ctrl + C** dans le terminal du PC.

```powershell
npm ci
npm run build
npm run lan
```

Sous Windows, après l’installation des dépendances, un double-clic sur `Duel Wi-Fi.cmd` lance aussi le serveur. Le script utilise la version déjà compilée. Relance `npm run build` après toute modification des sources.

Le serveur écoute sur le port 5480 jusqu’à sa fermeture. Aucun compte ni service de mise en relation externe n’intervient pendant le duel. L’installation des dépendances peut nécessiter un accès Internet.

## Livrées et compatibilité

Chaque combattant dispose de quatre livrées. Le duel utilise la tenue équipée dans ta collection. Si les deux côtés choisissent le même combattant dans la même tenue, l’invité passe automatiquement à la couleur voisine. Les deux premières livrées forment une paire et les deux dernières, une autre. Le changement reste valable pendant les revanches. Il ne modifie ni les achats ni la tenue de ton profil.

Le serveur utilise le protocole 3. Chaque instantané de cette version transmet aussi l’évasion, les ruées aériennes restantes et la variante du spécial. Les dix commandes de jeu conservent leur encodage. Si l’un des navigateurs utilise encore le protocole 1 ou 2, le salon adopte les règles de combat 2 pour les deux appareils. Avec un client de version 1, les livrées doivent aussi être limitées à 0 et 1. Un refus de version n’invalide pas le salon de l’hôte.

## Si un téléphone ne rejoint pas la partie

- **La page ne s’ouvre pas** — Vérifie l’adresse du PC et le port affiché. Certains réseaux invités isolent les appareils. Si Windows demande une autorisation réseau, limite-la au réseau privé de confiance.
- **Code inconnu** — Vérifie les quatre chiffres et la présence de l’hôte dans son salon. Un salon sans partie expire après huit minutes.
- **Version incompatible** — Actualise la page sur les deux appareils. En cas de mise à jour des fichiers sur le PC, recompile et relance le serveur avant de créer un nouveau salon.
- **Session fermée** — Passer le jeu en arrière-plan, verrouiller l’écran ou quitter interrompt le salon pour les deux joueurs. Une perte de connexion prolongée produit le même effet. Recrée un salon avec un nouveau code.
- **Commandes en retard** — Rapproche les téléphones du point d’accès et évite les transferts volumineux. Le serveur décide de chaque impact. Une connexion lente ajoute un délai visible.

## Limites du réseau

Le code sert à retrouver un salon sur un réseau de confiance. Il ne garantit pas l’identité des joueurs. Le trafic local HTTP et WebSocket est en clair. Garde le service sur le réseau privé et ne redirige pas le port vers Internet.

Le serveur distribue des ressources autorisées de `dist/`, refuse les origines étrangères, limite la taille et la cadence des messages, et réserve deux places par salon. Les clients transmettent leurs boutons. Le PC simule le combat à 60 pas par seconde, puis envoie les mêmes positions, ressources, événements et résultats aux deux écrans. Chaque côté contrôle les messages reçus avant de les appliquer. Le navigateur vérifie notamment les personnages, les livrées, les gestes et les données du combat. Le protocole privilégie la cohérence du résultat. Il n’emploie ni prédiction locale ni correction rétroactive.

## Vérification locale

```powershell
node --import tsx --test tests/lan.test.ts
```

Les seize contrôles automatisés utilisent exclusivement la boucle locale et des ports temporaires. Ils couvrent l’encodage des commandes, la diffusion des états, les restrictions HTTP et WebSocket, le nombre de places, la préparation des deux écrans, les deux manches, les revanches, les départs et les messages invalides. Les seize paires de livrées en miroir et les salons mixtes entre versions 1 et 2 sont testés.

Pour un essai manuel sur un seul ordinateur, après compilation, `node --import tsx tools/lan.mjs --loopback` limite le serveur à ce PC. Ouvre deux fenêtres visibles côte à côte.

### Parcours tactile de la version Web

Ferme d’abord toute autre instance du serveur. Dans une copie du projet dont les dépendances sont installées, exécute les commandes ci-dessous. Le contrôle utilise Chrome s’il est installé. Sinon, installe le navigateur de Playwright avec `npx playwright install chromium`.

```powershell
npm run build
node --import tsx tools/lan-review.mjs --captures
```

Le script ouvre le jeu sur `127.0.0.1:5480` dans deux contextes tactiles indépendants. Il passe par les boutons du jeu, crée le salon, essaie un code erroné, vérifie les deux confirmations et fait combattre Kiba et Echo dans le Temple des ondes. Il compare l’empreinte de tous les états du combat reçus sur les deux écrans, contrôle les résultats et les récompenses, demande une revanche, puis vérifie la fermeture du salon et le rejet de l’ancien code.

Un second salon oppose deux Kiba sur le Mât 88. Le script contrôle leurs tenues, touche le bouton Spécial sur un écran en portrait et recharge l’autre page pour interrompre la connexion. Avec le protocole 3, le navigateur affronte ensuite deux partenaires de test, une fois comme hôte et une fois comme invité. Ils utilisent les nouvelles tenues de Kiba sans modifier le profil du navigateur. L’option `--captures` enregistre les écrans dans `output/playwright/`. À la fin du contrôle, le navigateur et le serveur se ferment.

Lors du contrôle en protocole 3, les deux fenêtres ont reçu les mêmes 1 596 états pendant le duel, puis la revanche et la déconnexion ont été contrôlées. Lors du contrôle précédent, Chrome avait reçu les mêmes 2 055 états sur les deux écrans simulés de 844 × 390 et 915 × 412 pixels en protocole 2. Echo a gagné deux manches à zéro. Les tenues Laque et Cobalt de Kiba ont ensuite été vérifiées sur les deux côtés du duel. Le même serveur a aussi accepté deux anciens clients en protocole 1 sur 2 051 états identiques. Le nombre d’états varie selon le moment des appuis. Le test en boucle locale ne mesure ni la latence du Wi-Fi ni les performances de deux téléphones physiques.
