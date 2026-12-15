# FANGSHIFT · Éditions Android

L'édition **Fangshift** fonctionne sans réseau et ne demande que l'accès à la vibration. Pour un duel sur deux écrans sans ordinateur, installer **Fangshift Wi-Fi** sur les deux appareils. Les deux applications peuvent cohabiter. Chaque édition possède sa propre progression et ses réglages locaux.

L’APK de test contient le même jeu WebGL 2 que la version web. Une activité Java lui fournit une fenêtre plein écran, la gestion du retour Android et les vibrations. Le paquet `fr.fangshift.game` cible Android 15 (API 35), avec Android 8 (API 26) comme minimum de compilation. L’appareil doit disposer d’une WebView récente et du support graphique WebGL 2. Le minimum de compilation seul ne garantit pas la fluidité sur tous les téléphones.

## Construire

Depuis PowerShell à la racine du projet, installer les dépendances avec `npm ci`, puis lancer `npm run apk`. Cette commande reconstruit le site puis assemble `release/Fangshift.apk`. Pour employer le contenu déjà présent dans `dist`, lancer directement le script suivant.

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File tools/android.ps1
```

Le script utilise Java fourni avec Android Studio, la plateforme Android 35 et les Build Tools 35.0.1. Les paramètres `-JdkRoot` et `-SdkRoot` permettent de choisir d’autres chemins. L’option `-WebRoot <dossier>` sert à tester un dossier web contenant au moins `index.html` et `game.js`. Les fichiers intermédiaires résident dans un sous-dossier distinct de `output/android` pour chaque construction.

| Édition | Options | Fichier produit |
|---|---|---|
| Autonome | Aucune | `release/Fangshift.apk` |
| Wi-Fi | `-Wifi` | `release/Fangshift-Wifi.apk` |
| Essai autonome | `-WebRoot dist` | `output/android/Fangshift-test.apk` |
| Essai Wi-Fi | `-Wifi -WebRoot dist` | `output/android/Fangshift-Wifi-test.apk` |

Pour assembler l'édition Wi-Fi depuis le dernier jeu web, lancer la commande suivante.

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File tools/android.ps1 -Wifi
```

La construction web vérifie les quatre portraits dans `assets/portraits/`. En cas de changement de modèle, d’atlas, de matériau ou de pose, elle les recalcule par le moteur Three.js dans Chrome ou Chromium piloté par Playwright, avec WebGL 2. La session intercepte toutes les requêtes localement. Un rendu à 896 × 896 est réduit à 448 × 448 et stocké en WebP avec transparence. Les vignettes évitent quatre lectures synchrones de pixels à chaque démarrage sur téléphone. Utiliser `node tools/portraits.mjs --force` pour forcer le renouvellement des quatre portraits.

AAPT2 compile les ressources, Javac et D8 produisent les classes Android, puis Zipalign et Apksigner alignent et signent le tout. Le script vérifie la signature, l’activité principale, les seules permissions prévues pour l'édition choisie et les empreintes SHA-256 de chaque ressource web dans le paquet. La signature utilise le certificat de développement Android standard du profil local. La clé reste hors du projet. Ce paquet sert aux essais locaux. Une diffusion en boutique nécessiterait notamment une signature de publication et une validation sur appareils ciblés.

Les sous-dossiers de la version web gardent des chemins séparés par des barres obliques dans l’archive. Les ressources déjà compressées, dont les maillages `.mesh` et leurs formes `.form`, sont copiées directement. Ce choix évite une seconde décompression et permet à `AssetManager` de les retrouver sous Windows comme sur le téléphone.

## Lancer sur Android

Transférer `release/Fangshift.apk` sur un appareil Android compatible et ouvrir le fichier avec l’installateur du téléphone. Une mise à jour conserve normalement la progression locale lorsque l’identifiant du paquet et le certificat de signature restent les mêmes. Une désinstallation peut effacer cette progression.

Le jeu en paysage suit les deux sens de rotation. Un geste depuis le bord révèle temporairement les barres système. L’activité transmet les événements `androidback`, `androidpause` et `androidresume` sur `window`. Le pont `window.FangshiftAndroid.vibrate(ms)` limite chaque impulsion à 160 ms.

Les fichiers du jeu répondent sur l’origine locale `https://appassets.androidplatform.net/` via `shouldInterceptRequest`. Aucun site distant ne fournit le contenu. La WebView bloque les navigations externes ainsi que les accès aux fichiers du téléphone. La sauvegarde repose sur le stockage DOM local de cette origine. Toute version web installée dans un autre navigateur possède son propre stockage.

## Duel Wi-Fi entre deux téléphones

1. Installer la même version de `Fangshift-Wifi.apk` sur les deux téléphones et les connecter au même réseau Wi-Fi privé. Un accès à Internet et un compte sont inutiles.
2. Ouvrir **Jouer → Duel Wi-Fi**, choisir les combattants et avancer jusqu'au salon. L'hôte choisit l'arène de la rencontre et touche **Créer un salon**.
3. Le second joueur saisit les quatre chiffres puis touche **Rejoindre**. Si les quatre chiffres ne sont pas proposés ou si l'annonce reste introuvable, saisir le code direct entier de 7 ou 12 chiffres, y compris les zéros initiaux.
4. Comparer les six chiffres de vérification visibles sur les deux appareils. Toucher **Identiques** sur chacun uniquement s'ils concordent et que le second appareil est bien celui du partenaire. En cas de doute, annuler puis ouvrir un autre salon.
5. Toucher **Je suis prêt** sur les deux appareils. Garder les applications au premier plan pendant le duel.

L'invitation reste ouverte deux minutes et les joueurs ont une minute pour confirmer. Une sortie, la mise en veille, le passage en arrière-plan ou la perte du Wi-Fi ferme le salon. Une demande de revanche s'effectue à l'intérieur de la liaison tant qu'elle est ouverte.

La liaison exige des adresses IPv4 privées sur le même sous-réseau et la possibilité de communiquer entre clients. Les réseaux d'invités ou les bornes qui isolent les participants peuvent empêcher toute connexion. Le code direct remplace la découverte multicast quand cette dernière est filtrée. Il ne contourne pas l'isolation des téléphones. Le jeu sur le Web avec un ordinateur hôte constitue un autre mode de transport, incompatible avec cette invitation Android.

### Portée du pont natif

Seule la variante `fr.fangshift.wifi` compile les sources de `Android/wifi` et déclare `INTERNET` et `ACCESS_NETWORK_STATE` en plus de `VIBRATE`. Android groupe l'accès aux sockets locales sous la permission Internet pour cette cible API 35. La WebView continue de bloquer ses propres chargements réseau. À partir d'une cible API 37, prévoir la [permission réseau local](https://developer.android.com/privacy-and-security/local-network-permission) et son traitement à l'exécution avant de modifier la cible de compilation.

Le salon écoute sur l'adresse IPv4 de l'interface Wi-Fi sélectionnée, avec un port TCP dérivé du numéro de salon. Les connexions sortantes sont [liées à cette interface](https://developer.android.com/reference/android/net/Network#bindSocket(java.net.Socket)). Le pont rejette les adresses hors du sous-réseau privé, celle du téléphone, les passerelles, les adresses de réseau et de diffusion. Il ne reçoit aucune URL ni nom de domaine. Le code direct contient les quatre chiffres du salon et le dernier octet IPv4 sur trois chiffres pour les masques de /24 à /30. Avec un masque moins strict, les 24 bits bas sont écrits sur huit chiffres.

Sur Android 13 avec [extensions T de niveau 3](https://developer.android.com/reference/android/net/nsd/NsdServiceInfo#setNetwork(android.net.Network)) ou une version compatible ultérieure, [DNS-SD](https://developer.android.com/develop/connectivity/wifi/use-nsd) annonce le service `_fangshift._tcp` sur ce Wi-Fi. Le nom de service contient le code direct. Ces chiffres sont publics. L'invitation se vérifie après l'établissement d'un canal TLS 1.2 ou 1.3 avec certificats mutuels éphémères. Chaque appareil crée sa paire de clés dans [Android Keystore](https://developer.android.com/reference/android/security/keystore/KeyGenParameterSpec) pour ce salon. Une fois la liaison établie, le service de découverte et le port d'écoute sont fermés. L'empreinte à six chiffres lie les deux clés, le salon et un tirage aléatoire sur chaque appareil. Les commandes de jeu passent après les deux confirmations. La comparaison par les joueurs reste indispensable.

L'interface `window.FangshiftWifi` accepte `host(id)`, `join(id,code)`, `accept(id)`, `send(id,texte)` et `close(id)`. Les quatre premières renvoient un booléen. L'identifiant local est un entier positif sur 31 bits. L'événement `androidwifi` transporte en `detail` cet identifiant et l'un des types `waiting`, `pair`, `open`, `message` ou `close`. La limite est de 32 Kio de texte UTF-8 par message et de 64 Kio en attente par sens. L'hôte exécute l'arbitrage dans `src/lan-referee.ts`. Java transporte les messages entre les deux WebView sans les conserver.

## Enregistrer une photo du Studio

Une pression sur l’export du Studio enregistre la photo en PNG. À partir d’Android 10, elle apparaît dans **Images → Fangshift**. Sur Android 8 et 9, choisir le dossier dans le sélecteur système, puis valider ou annuler. Ces deux parcours ne requièrent pas de permission de stockage.

Le Studio appelle `window.FangshiftAndroid.savePng(nom, dataUrl)` avec un nom tel que `Fangshift-Kiba.png` et le résultat de `canvas.toDataURL('image/png')`. Utiliser de 1 à 80 caractères avant l’extension, commencer par une lettre ASCII ou un chiffre et employer uniquement ces caractères, les espaces, les tirets et les soulignés. Les PNG RVB et RVBA 8 bits non entrelacés doivent mesurer au plus 4 096 pixels par côté, neuf millions de pixels au total et 12 Mio. Le format 1 920 × 1 080 convient aux appareils mobiles.

Un retour `false` signifie que la demande a été refusée immédiatement. Un retour `true` déclenche le traitement asynchrone d’un portrait à la fois. Le navigateur reçoit l’événement `androidpng` sur `window`. Son objet `detail` contient `ok`, `name` et `status` parmi `saved`, `cancelled` et `error`. Lors d’un passage en arrière-plan, la notification attend la reprise du jeu.

Le code natif vérifie la structure PNG, les sommes de contrôle et le volume réel des lignes décompressées. Le navigateur ne choisit aucun chemin. La publication dans [l’album Android](https://developer.android.com/training/data-storage/shared/media) attend la fin de l’écriture. Sur les anciennes versions, le [sélecteur de documents](https://developer.android.com/training/data-storage/shared/documents-files) accorde l’accès au seul fichier choisi.

## Contrôle avant livraison

Sur l’appareil visé, vérifier le premier lancement en mode avion, les deux orientations du paysage, le dégagement de la découpe écran et les commandes simultanées à deux pouces. Essayer aussi le retour pendant le combat, le passage en arrière-plan, la reprise sans double piste audio et la persistance du profil après redémarrage. Enregistrer deux photos du Studio et vérifier que les deux restent disponibles dans l’application de photos.

La détection de la [zone utile d’une WebView](https://developer.android.com/develop/ui/views/layout/webapps/understand-window-insets) utilise les variables CSS natives en plein écran sur les versions compatibles. Les versions antérieures à la 136 utilisent une marge de découpe gérée par Android. Les choix d’intégration s’appuient aussi sur les guides Android pour [le contenu local](https://developer.android.com/develop/ui/views/layout/webapps/load-local-content), [le mode immersif](https://developer.android.com/develop/ui/views/layout/immersive) et [le retour haptique](https://developer.android.com/develop/ui/views/haptics/haptic-feedback).

## Essai dans un émulateur isolé

L’outil `Android/essai.mjs` utilise le SDK Windows installé, Platform Tools 35 ou ultérieurs et l’image Android 35 Google Play x86_64. Si la version du SDK est antérieure à 36.5 et que le binaire 37.3.10 est présent dans `output/android/sdk-37.3.10/emulator`, le contrôle le privilégie aussi pour les essais à un seul appareil. Le mode statique vérifie ces prérequis et calcule l’empreinte du paquet lorsqu’il est disponible. Ce mode ne démarre aucun processus ADB ni émulateur.

```powershell
node Android/essai.mjs --verifier
```

Une fois `release/Fangshift.apk` construit, la commande suivante lance un test automatique. Elle crée un profil temporaire distinct, démarre Android sans fenêtre ni son, identifie le profil, active le mode avion et coupe le Wi-Fi de cette seule instance. Elle installe une copie du paquet lu au début du test, vérifie le passage en paysage, capture l’accueil, met l’application en arrière-plan, la reprend puis la relance. Les captures, les journaux et le fichier `rapport.json` restent dans le sous-dossier d’essai indiqué sous `output/android/emulateur`. Le rapport donne l’empreinte SHA-256 de la copie testée. À chacune des trois captures, le script vérifie que le jeu est au premier plan. Une fenêtre d’erreur du système invalide donc l’essai même si le processus de jeu est toujours présent. Si Windows maintient le profil ouvert après la fermeture de l’émulateur, le script conserve le répertoire temporaire et indique le code d’erreur dans le rapport.

```powershell
node Android/essai.mjs --lancer
```

Le mode interactif remplace les contrôles de reprise et de relance par une série de commandes saisies dans le terminal. Chaque point est exprimé en pixels dans la dernière capture. Le paramètre `--materiel` sollicite la carte graphique du PC. L’option `--logiciel` force le rendu logiciel SwiftShader. Sans ces options, l’émulateur sélectionne le moteur, qui peut être logiciel même sur un ordinateur équipé d’une carte graphique.

Pour contrôler une construction intermédiaire produite avec `-WebRoot dist`, ajouter `--test`. L’émulateur charge alors `output/android/Fangshift-test.apk`. La version de livraison reste intacte.

```powershell
node Android/essai.mjs --lancer --interactif --materiel
```

| Commande | Effet dans la machine temporaire |
|---|---|
| `vue choix` | Enregistre une capture PNG nommée `choix`. |
| `photos` | Relit les PNG du Studio dans le dossier `Pictures/Fangshift` de la machine temporaire. Conserve les images originales et consigne leurs dimensions, leurs tailles et leurs empreintes SHA-256. |
| `taper 510 340` | Touche l’écran aux coordonnées indiquées. |
| `tenir 210 530 350` | Maintient un point pendant 350 ms. |
| `glisser 180 520 230 460 400` | Glisse du premier point au second en 400 ms. |
| `deux 180 662 1353 638 250` | Pose deux doigts, attend 250 ms, prend une capture et relâche les deux contacts. Dans l’exercice « Frapper bas » à 1560 × 720, ces points correspondent au bas du stick et au pied. |
| `attendre 1500` | Laisse le jeu avancer pendant 1,5 s avant la commande suivante. |
| `cadence duel` | Enregistre les statistiques récentes de la fenêtre Android et estime la cadence. |
| `memoire duel` | Relève la mémoire proportionnelle du processus Android et de son rendu WebView. |
| `retour` | Envoie la commande Retour d’Android. |
| `fond` puis `reprise` | Quitte momentanément le jeu puis revient à l’activité. |
| `relancer` | Redémarre le processus de jeu en conservant les données du profil de test. |
| `rotation 1` ou `rotation 3` | Simule l’une des deux orientations paysage du capteur. |
| `fin` | Termine la session et ferme la machine. |

L’outil génère un nom d’AVD unique et dirige les [dossiers Android](https://developer.android.com/tools/variables) vers l’espace temporaire de l’essai. Il réserve deux [ports d’émulation](https://developer.android.com/studio/run/emulator-commandline) et un port ADB privé. Le serveur dédié filtre les périphériques USB par un identifiant aléatoire, limite la détection automatique des autres émulateurs et désactive la connexion mDNS automatique. Chaque commande [ADB](https://android.googlesource.com/platform/packages/modules/adb/+/refs/heads/main/docs/user/adb.1.md) vise explicitement le port privé et le numéro de série de cette instance. L’installation exige un nom d’AVD conforme et la confirmation du système invité qu’il s’agit d’un émulateur. Le script n’accepte aucun nom de téléphone ou d’AVD en argument.

Les captures exigent une relecture visuelle. Un démarrage de l’activité et un format paysage ne suffisent pas à valider le rendu 3D. La commande `cadence` mesure les intervalles entre les images de la fenêtre Android à partir de `dumpsys gfxinfo framestats`. Le compositeur de la WebView peut afficher plusieurs fois la même image du jeu. L’audio, la vibration, la chauffe, le confort à deux pouces et les performances réelles demandent un essai sur appareil physique.

## Essai à deux Android simulés

Le mode `--paire` requiert [Android Emulator 36.5 ou supérieur](https://developer.android.com/studio/run/emulator-networking). En présence d'un SDK plus ancien, le lanceur accepte le composant officiel Android Emulator 37.3.10 décompressé dans `output/android/sdk-37.3.10/emulator`. Il conserve l'image API 35 et les outils du SDK existant. Les deux profils utilisent chacun leur propre serveur ADB. Ils partagent uniquement les fichiers temporaires et les ports réservés au simulateur réseau du test. Ils n'utilisent ni le réseau virtuel d'Android Studio ni un pont vers l'interface Wi-Fi physique.

Pour tester le transport seul avec la page de contrôle locale, lancer les deux commandes suivantes.

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File tools/android.ps1 -Wifi -WebRoot Android/controle-wifi
node Android/essai.mjs --lancer --materiel --paire --test
```

Le terminal accepte un préfixe `A` ou `B` pour cibler l'une des deux machines, ou `*` pour exécuter le même geste sur les deux. Les actions de chaque machine s'enchaînent indépendamment. Les coordonnées suivantes correspondent aux écrans de 1 560 × 720 du profil d'essai.

1. Attendre les deux confirmations de démarrage. Envoyer `* reseau` et vérifier deux adresses distinctes, normalement 10.0.2.16 et 10.0.2.17. Si le réseau virtuel n'est pas encore associé, envoyer `* lier`, attendre deux secondes, puis `* associer`.
2. Envoyer `A taper 82 73` pour créer le salon. Après trois secondes, envoyer `A vue salon` et lire le code sur la capture.
3. Envoyer `B taper 245 68`, puis `B numero 0123` en remplaçant les quatre chiffres par le code affiché. Envoyer `B taper 540 68` pour rejoindre. Après la découverte, vérifier les deux empreintes avec `* vue empreinte`.
4. Si les empreintes concordent, envoyer `A taper 761 65`, puis `* vue un-accord`. Vérifier que les téléphones sont toujours sur la demande de confirmation. Envoyer `B taper 761 65` puis `* vue accord`.
5. Envoyer `A taper 936 65`, puis `A vue envoi` après une seconde. Vérifier 121 allers-retours numérotés et zéro erreur. La sonde inclut des caractères accentués, des séparateurs Unicode, un message de près de 32 Kio et des contrôles de refus hors session. Refaire le test sur B, quitter via `A taper 1104 67` puis observer `B vue fermeture`. Recommencer en inversant les rôles et en entrant le code direct entier.
6. La commande `A couper` désactive le Wi-Fi de la machine A. La commande `A fond` retire le jeu du premier plan. Dans chaque cas, vérifier que le salon est bien abandonné. `fin` sans préfixe termine les deux machines.

Pour le jeu complet, remplacer le dossier de contrôle par `-WebRoot dist`. En mode `--paire --test`, la commande `* recharger` installe sur les deux machines temporaires la nouvelle copie vérifiée par le script de fabrication. Chaque rapport enregistre l'empreinte du paquet au démarrage puis à chaque mise à jour. Pour vérifier exactement le binaire de livraison, construire avec `-Wifi` seul et relancer sans `--test`. La commande de rechargement est alors désactivée.

Les contrôles hors réseau de l'encodage des adresses et des limites de sous-réseau sont indépendants du SDK.

```powershell
$jdk = Join-Path $env:ProgramFiles 'Android\Android Studio\jbr\bin'
New-Item -ItemType Directory -Force -Path output/android/adresses | Out-Null
& "$jdk\javac.exe" -encoding UTF-8 -d output/android/adresses Android/wifi/Adresse.java Android/tests/AdresseTest.java
& "$jdk\java.exe" -cp output/android/adresses fr.fangshift.wifi.AdresseTest
```

Le test de développement sur deux machines virtuelles Android 15 a couvert les salons à quatre et sept chiffres, l'inversion des rôles, la comparaison avant le premier paquet de jeu, une partie en deux manches, les récompenses, une revanche, la perte du réseau et la fermeture en arrière-plan. Les contrôles d'adressage couvrent aussi le format à douze chiffres, qui demande un sous-réseau plus étendu pour un duel réel. Ces essais sur un même ordinateur ne mesurent pas les délais d'un point d'accès physique.

## Mesurer le rendu et la mémoire

Lancer à la racine du projet après avoir produit `dist`.

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File tools/android.ps1 -WebRoot dist -Profil
node Android/essai.mjs --lancer --materiel --interactif --test
```

Le profil exige un dossier web explicite. Le script ajoute `Android/sonde.js` avant le démarrage du jeu dans le paquet temporaire et conserve le `game.js` original. La sonde transmet ses mesures au journal local de l’émulateur sans activer de port de débogage. Elle et sa méthode Java de mesure restent absentes de l’APK de livraison.

1. Attendre la stabilisation de l’accueil. Taper `memoire debut`. Ouvrir le Studio en mode planche, activer la rotation, attendre dix secondes et taper `memoire planche`.
2. Revenir au menu, lancer un duel et changer d’arène. Après le début du combat, attendre une dizaine de secondes et taper `memoire match1`. Revenir à l’accueil puis taper `memoire retour1`.
3. Répéter le parcours avec des titres différents pour comparer les quatre arènes. Utiliser `relancer` pour observer le redémarrage du jeu sur un émulateur déjà actif. Terminer avec `fin`.
4. Remplacer `essai-XXXXXX` par l’identifiant du dossier des preuves affiché au démarrage.

```powershell
node Android/rapport.mjs essai-XXXXXX
node Android/rapport.mjs essai-XXXXXX --json
```

Le rapport lit `rendu.log`, `memoire.json` et les métadonnées de l’essai. Il compte une image quand la WebView a émis des appels de dessin WebGL pendant une trame. Les scènes en pause peuvent rester à zéro pendant que la fenêtre Android continue à afficher 60 images par seconde. La moyenne stable écarte la première fenêtre de chaque écran et les fenêtres partielles. Les pics totaux conservent les transitions. Les valeurs par passage, les lectures synchrones et le solde d’objets WebGL sont accessibles avec `--json`.

Le champ `detail` des mesures JSON sépare les maillages des personnages (`costume`), leurs contours (`trait`), la profondeur des ombres sur les vêtements (`relief`), les silhouettes projetées au sol (`projection`) et le contact des appuis (`contact`). Chaque entrée donne le nombre moyen de tracés et de milliers de triangles par image. La case de profondeur par personnage est carrée, sa taille en pixels apparaît dans `relief.cotes`. La sonde identifie les programmes par les déclarations de leurs shaders au moment de la compilation. Elle ne demande aucune synchronisation au pilote pour effectuer ce comptage. Un changement de nom des uniformes peut nécessiter d’ajuster les signatures dans `Android/sonde.js`.

Ces nombres mesurent la géométrie soumise au GPU. Une ombre réutilisée sur une pose immobile ne demande pas de nouveau tracé. Pour comparer le coût d’une fonction, alterner deux copies du jeu sur un même émulateur en conservant personnages, arène, préférences et procédure de contrôle. Interrompre les rendus Blender et les encodages vidéo concurrents pendant ces essais.

La colonne **plis Kio/img** isole les transferts WebGL des cartes du tissu de Smog et Echo. La sonde reconnaît les tableaux RGBA de 48 × 72 et 48 × 37 envoyés à `texImage2D` ou `texSubImage2D`. Un envoi complet des deux grilles représente environ 20,44 Kio. Les duplications de personnage peuvent produire deux envois de la même taille par image. Sous `plis` dans le JSON figurent les fréquences par personnage et le volume par seconde. Une grille réutilisée entre deux poses ne compte pas comme un nouvel envoi. Ces compteurs donnent le trafic vers WebGL. Ils ne mesurent pas la durée de calcul des plis.

Le temps JS couvre les rappels de rendu et inclut le surcoût de la sonde. Il exclut les autres gestionnaires d’événements et le travail asynchrone du processeur graphique. La mémoire PSS répartit les pages partagées entre les processus. Elle n’inclut pas les allocations du pilote graphique de la machine hôte. Un retour régulier aux mêmes quantités d’objets et un plateau de mémoire après plusieurs cycles sont plus informatifs qu’un relevé isolé.

Le tableau `chronologie` du rapport JSON regroupe les événements par lancement. Les temps sont exprimés en millisecondes depuis le départ de la navigation. Les événements `ressource` indiquent le début de lecture, le premier octet, la fin et le volume de `game.js` lorsque la WebView les expose. Ils concernent la lecture locale, en amont du décodage de ses textures par le jeu. Les événements `tache` signalent une tâche du fil principal d’au moins 65 ms. Les événements `pilote` indiquent un appel de préparation WebGL d’au moins 5 ms, sans attendre la fin d’exécution sur le GPU. Les événements `commande` mesurent le temps synchrone de traitement de certains boutons de navigation entre la capture et la propagation du clic. Ils ne consignent aucun nom de joueur, code de salon ou autre texte saisi.

Pour distinguer le lancement à froid des coûts récurrents, attendre la stabilisation du système émulé, taper `relancer` et rejouer le même parcours. Avec `--test`, une nouvelle compilation de test peut être chargée par `recharger` dans le même appareil éphémère. Le script réinstalle uniquement son APK de test sous `output/android`, après contrôle de l’identité de l’émulateur. Les empreintes et horaires des mises à jour sont enregistrés dans `misesAJour`. La progression et les caches peuvent persister entre deux mises à jour. Pour retrouver un système vierge, terminer avec `fin` et relancer l’essai sur une nouvelle machine.

## Essai Web Audio

L’essai complémentaire calcule les quatre ambiances et les gestes spéciaux dans la WebView. Il s’exécute dans son propre émulateur isolé avec le même hôte Java que le jeu. Le paquet de diagnostic contient uniquement une page de contrôle locale et le moteur audio. Il reste dans `output/android/Fangshift-test.apk`. Le paquet de jeu reste intact dans `release/`.

```powershell
node tools/audio-review.mjs --android
powershell.exe -NoProfile -ExecutionPolicy Bypass -File tools/android.ps1 -WebRoot output/android/audio
node Android/essai.mjs --lancer --materiel --audio --interactif
```

Saisir `taper 414 156` dans le terminal, puis `attendre 9000`, `attendre 5000` et `vue mesures`. La mention **AUDIO OK** en vert confirme le déverrouillage d’un seul contexte, huit reprises successives, la synthèse des timbres et les contrôles de niveau des quatre arènes. Si la préparation se poursuit, attendre quelques secondes et reprendre une vue. Les calculs de mixage utilisent `OfflineAudioContext`. La sortie en temps réel reste muette.

Pour contrôler la mise en arrière-plan, lancer successivement `fond`, `attendre 1300`, `reprise`, `attendre 1200` et `vue reprise`. Vérifier que le compteur Android a avancé et que le contexte indique `running`. Après `retour`, la page de test ferme le contexte. `fin` termine l’émulateur.
