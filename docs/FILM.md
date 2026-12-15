# FANGSHIFT · Les quatre masques

## Guide clavier

Le [guide du Dojo](../release/Fangshift-Clavier.mp4?raw=true) suit une partie au clavier depuis l’accueil. Les touches jaunes sont enfoncées, les touches turquoise ont été relâchées. À partir de la quatrième étape, le raccourci **R** replace les combattants entre les séquences.

| Début | Geste |
| --- | --- |
| 0 s | Ouvrir le Dojo avec les choix par défaut |
| 4 s | Avancer, reculer et s’accroupir |
| 7,5 s | Frapper en saut diagonal |
| 10,4 s | Maintenir le poing après la ruée |
| 13,5 s | Enchaîner du poing au pied |
| 16,5 s | Poursuivre après un uppercut |
| 20,3 s | Placer le Super |
| 23,3 s | Replacer les combattants |

Après `npm ci` et `npm run build`, lancer ces commandes avec Chrome, FFmpeg et FFprobe.

```powershell
node tools/trailer.mjs --dist --prise=clavier --fps=60 --hauteur=720 --nom=guide-clavier
Copy-Item -LiteralPath output/trailer/guide-clavier/Fangshift.mp4 -Destination release/Fangshift-Clavier.mp4
```

Le film dure 25,5 secondes. Le bandeau occupe les 120 lignes sous le jeu. Le fichier `tools/guide-clavier.mjs` définit les temps en pas de 1/60 s. Le tournage vérifie les appuis, les dégâts du premier pied sauté, les quatre compteurs de série et le retour à pleine vie. Avec `--photos`, il enregistre uniquement les vues de contrôle. Pour reprendre exactement les mêmes gestes, remplacer `--prise=clavier` par `--plan=output/trailer/guide-clavier/plan.json`.

## Présentation des quatre combattants

Le montage de **34 secondes** présente l’accueil, quatre portraits et les quatre ultimes en duel. Il suit neuf plans issus de huit prises du jeu. L’image avance à 60 images par seconde, le mix stéréo à 48 kHz. Les rencontres sont pilotées par une séquence de commandes reproductible, avec le niveau d’IA le plus accessible et une seule manche. Les dégâts, les réactions et les effets proviennent du moteur.

## Tourner et contrôler les deux versions

Depuis PowerShell à la racine du projet, utiliser Node avec les dépendances du jeu, Chrome ou Chromium, FFmpeg avec libx264 et AAC, FFprobe, et Python avec NumPy. Le premier appel lit la version web déjà construite dans `dist`. Utiliser un nom de montage distinct à chaque nouvelle version pour conserver les prises précédentes.

```powershell
node tools/montage.mjs --dist --nom=masques-finaux --hauteur=1080
python tools/controle-film.py --nom masques-finaux --vmaf
```

Le contrôle VMAF nécessite le filtre `libvmaf` de FFmpeg. Pour faire tous les autres contrôles avec une installation qui ne fournit pas ce filtre, retirer `--vmaf`.

Le dossier `output/trailer/masques-finaux/` reçoit les fichiers suivants.

| Fichier | Contenu |
|---|---|
| `Fangshift.mp4` | 1 920 × 1 080 à 60 i/s, H.264 High 4.2, CRF 17, son AAC 288 kbit/s |
| `Fangshift-mobile.mp4` | 1 280 × 720 à 60 i/s, H.264 High 3.2, CRF 21, débit de crête cible 6,2 Mbit/s, son AAC 160 kbit/s |
| `son.wav` | Mix stéréo original avant compression, PCM 16 bits, 1 632 000 échantillons par canal |
| `planche.jpg` | Vingt-cinq images choisies aux moments clés du film |
| `rapport.json` | Empreinte du code du jeu, liste des coupes image par image, empreintes SHA-256 et flux des vidéos |
| `verification.json` | Contrôles de durée, du montage, des doublons, du niveau, des crêtes et de la synchronisation |
| `vmaf.json` | Avec `--vmaf`, comparaison d’une image sur quatre de la vidéo mobile avec la principale réduite à 720p |

Les deux vidéos sont au format 16:9, en BT.709 et YUV 4:2:0. L’index du MP4 est placé en tête pour permettre une lecture progressive. Le second encodage vidéo applique un redimensionnement Lanczos. Les deux encodages audio repartent du même WAV.

## Reprendre un tournage

Chaque prise reste à côté du montage dans un dossier portant le suffixe `-face0` à `-face3` ou `-duel0` à `-duel3`. Conserver ces dossiers jusqu’au contrôle. Les commandes suivantes sont indépendantes.

```powershell
# Reprendre après une interruption sur la même version du jeu
node tools/montage.mjs --dist --nom=masques-finaux --reprendre

# Réassembler les huit prises déjà enregistrées sans ouvrir de navigateur
node tools/montage.mjs --nom=masques-finaux --assembler

# Répéter en 720p depuis le code de l’atelier, compilé en mémoire
node tools/montage.mjs --nom=repetition --hauteur=720
```

L’option `--sans-mobile` omet l’encodage léger. La variable `FANGSHIFT_TRIAL=1` utilise les patrons d’essai de `output/essayage` lorsque l’option `--dist` est absente. La commande refuse de monter des prises dont le script de jeu, la cadence ou la définition diffèrent.

## Revoir les plans

Les bornes indiquent les numéros d’image du montage à partir de zéro, première et dernière images incluses. Dans `tools/montage.mjs`, le tableau `segments` utilise les pas de simulation de chaque prise et exclut la borne de sortie.

| Images | Plan |
|---|---|
| 0 à 82 | Accueil |
| 83 à 286 | Quatre portraits successifs en rotation dans le Studio, 51 images par combattant |
| 287 à 945 | Choix des combattants, Viaduc Zéro et Lune écarlate de Kiba face à Oni |
| 946 à 1 211 | Quai 93 et Point critique de Smog face à Echo |
| 1 212 à 1 522 | Temple des ondes et Basse fréquence d’Echo face à Kiba |
| 1 523 à 2 039 | Mât 88, Ciel brisé d’Oni face à Smog et résultat |

Le montage échoue si un ultime attendu ou le résultat final sort du plan. En cas de changement du rythme d’un combat, regarder les événements du `rapport.json` de la prise, puis corriger ses bornes et les moments de la planche dans `tools/montage.mjs`. Un changement d’entrée, de durée ou d’adversaire demande une nouvelle capture.

Pour ajuster un mouvement tactile ou filmer une seule action, suivre le [guide des prises individuelles](AUDIO.md#capturer-le-jeu-en-stéréo). Par exemple, cette commande filme le Studio d’Echo.

```powershell
node tools/trailer.mjs --dist --prise=studio --hero=2 --arene=1 --hauteur=1080 --fps=60 --png --nom=studio-echo
```

## Vérifier la synchronisation

Le navigateur sans fenêtre exécute les commandes du jeu. Playwright et le protocole de débogage Chrome lisent les images du navigateur. Le graphe Web Audio du jeu est calculé dans un contexte hors ligne. L’outil ne capte ni le bureau, ni les haut-parleurs ni le microphone de l’ordinateur. La cadence est imposée pour le film. Pour mesurer les performances du jeu sur Android, utiliser le [profilage de la WebView](ANDROID.md).

Chaque pas de simulation correspond à 800 échantillons par canal. À chaque coupe, le son se fond sur deux images de part et d’autre du raccord, soit 3 200 échantillons. Le contrôleur vérifie les 2 040 images décodées par comparaison de luminance avec leurs prises. Il mesure le retard sonore par corrélation sur une fenêtre de 125 ms au milieu de chaque plan. Il vérifie aussi les deux flux avec FFprobe et mesure la sonie intégrée et les crêtes vraies après décodage AAC.

## Rendre les animations dans Blender

Les prises Blender montrent les gestes du squelette et les matériaux des scènes éditables. Leur bande-son reste vide. La première commande tourne les quatre portraits titrés du film Studio avec les textures 4K et les pistes NLA. La deuxième filme les quatre ultimes avec les textures intégrées et les caméras actives des scènes.

```powershell
$blender = 'C:\Program Files\Blender Foundation\Blender 5.2\blender.exe'
& $blender -b --factory-startup --python-exit-code 2 -P art/atelier/blender_prise.py -- --serie art/blender --textures art/textures --plan affiche --action display --fps 60 --hauteur 1080 --echantillons 32
& $blender -b --factory-startup --python-exit-code 2 -P art/atelier/blender_prise.py -- --serie art/blender --action super --fps 60 --hauteur 1080 --echantillons 16
```

Le dossier horodaté sous `output/blender/prises/` contient les PNG, le film `Fangshift-Studio.mp4` et le rapport des empreintes. L’option `--apercu` limite le calcul à trois vues par geste. Le [guide des scènes Blender](BLENDER.md#filmer-une-prise-depuis-blender) explique les variantes de caméra, de plage et d’action.
