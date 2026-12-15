# FANGSHIFT · Musique et son

Les sept compositions et les bruitages sont écrits et joués en code. Le jeu fabrique ses instruments dans le navigateur ou la WebView. Il fonctionne hors ligne. Les fichiers d’écoute du banc de test restent dans `output/audio/` et n’alourdissent pas l’application.

## Écoute

Pour un aperçu d’une minute, ouvrir `output/audio/Fangshift-extrait.mp3`. **Les quatre masques** relie l’accueil et le dojo aux quatre affrontements, puis à l’écran de résultat. L’extrait utilise les arrangements et les effets du moteur. Les enchaînements et les niveaux ont été adaptés à cette écoute continue.

Les sept arrangements durent ensemble près de douze minutes. Un morceau de combat suit l’arène choisie. Quand la pression monte, le séquenceur densifie les percussions, ouvre la basse et ajoute des arpèges. Au dojo, la musique conserve son tempo tranquille et l’ambiance suit le lieu.

| Écran | Titre | BPM | Boucle | À écouter |
| --- | --- | ---: | ---: | --- |
| Accueil | Sous tension | 106 | 109 s | Attaque du psaltérion puis réponse du koto sur une basse syncopée |
| Dojo | Respire | 87 | 132 s | Batterie en retrait, graines, cordes pincées et flûte |
| Viaduc Zéro | Dernier train | 152 | 101 s | Rythme des roues, caisse en acier à mi-temps puis reprise à l’archet |
| Temple des ondes | Septième flèche | 134 | 115 s | Caisse en bois, flûte en bambou, cloches de bronze et grands tambours |
| Quai 93 | Contre-pression | 172 | 89 s | Frappes sur le cercle, batterie brisée, remous et corne de brume |
| Mât 88 | Porteuse 88 | 148 | 104 s | Caisse jouée aux balais, verre frotté, balises et survol du cargo |
| Résultat | Au matin | 112 | 69 s | Accord majeur, notes en réponse et retour au calme |

`signatures0.wav` enchaîne la sélection, la technique et la série spéciale de chaque combattant. Chaque bloc dure cinq secondes. Les quatre extraits d’arène suivent à partir de la vingtième seconde.

| Temps | Combattant | Signature |
| ---: | --- | --- |
| 0 s | Kiba | Froissement de tissu, attaque au plectre, voix montante et corde frottée au dernier contact |
| 5 s | Smog | Prise d’air, double détente du respirateur, turbine et voix filtrée |
| 10 s | Echo | Réponse des deux côtés du casque, notes ascendantes, voix dédoublée et carillon |
| 15 s | Oni | Voix rauque, pas de cuir lourd, gong et coups de tambour dans le grave |

Les voix sont des efforts sans paroles. Chaque masque possède son propre contour de hauteur, son cycle d’ouverture glottique, ses résonances de voyelles et sa proportion de souffle. Le son d’un contact associe un choc de la paume, la détente du gant et la résonance propre à chaque combattant. L’attaque du direct et le poids du crochet changent à l’intérieur de la même série. Une frappe dans le vide et un coup paré ont chacun un son distinct.

Les repères des lieux interviennent dès la sélection. On entend les essieux sur le viaduc, le bol de bronze au temple, les gouttes au quai et le craquement du givre au Mât 88. Un balayage rapide des cartes coupe progressivement le son précédent.

Au début de la première manche, chaque combattant donne son salut puis reprend ses appuis. Ces deux gestes ont un son propre à chaque masque. Le changement de plan marque la 42ᵉ image. En mode mouvements réduits, le bruit du changement de plan disparaît avec la coupe. Le geste du vainqueur se fait entendre pendant le retrait de la musique qui suit le K.O. Si sa barre de vie est intacte, il reçoit un dernier accent à la 68ᵉ image. Ces repères suivent les pas de simulation dans les relectures, y compris au ralenti.

## Intégration

`src/audio.ts` exporte `AudioEngine`. Un appel à `unlock()` depuis une interaction crée le contexte. Les réglages de volume et le choix de musique peuvent précéder le premier geste.

| Appel | Fonction |
| --- | --- |
| `music(theme, stage)` | Fondu vers `menu`, `dojo`, `fight`, `result` ou `off`. Les lieux suivent l’ordre du tableau, de 0 à 3. |
| `volume(musique, effets)` | Deux curseurs de 0 à 1. Le silence musical arrête la minuterie. Mettre les deux à zéro arrête aussi la préparation des instruments. |
| `intensity(v)` | Pression du combat de 0 à 1, lissée sur plusieurs pas musicaux. |
| `sfx(nom, pan, personnage, direction, geste)` | L’un des 53 événements de `src/audio-fx.ts`. Panoramique de −1 à 1 et combattant de 0 à 3. La direction vaut 1 pour un personnage tourné vers la droite, −1 vers la gauche ou 0 en l’absence de direction. Le geste facultatif précise la nature du coup, le combo et la variante du mouvement. |
| `sfx('arena', 0, stage)` | Court aperçu sonore du lieu choisi. |
| `pause(true)`, `pause(false)` | Suspension et reprise du contexte et des minuteries lors d’un changement d’activité. |
| `dispose()` | Libération des minuteries et fermeture du contexte. |

La partition dans `src/audio-score.ts` avance de 190 ms sur l’horloge audio. Les frappes partent à l’événement. Le mixeur réserve jusqu’à 32 voix pour la musique, 7 pour le lieu et 28 pour les effets. Les nouvelles attaques ont priorité sur les résonances faibles. Les impacts forts atténuent brièvement la musique. Le lieu suit le curseur musical et conserve son niveau pendant les coups. Une réverbération stéréo courte, un compresseur et un limiteur protègent la sortie commune.

`src/audio-dsp.ts`, `src/audio-organic.ts` et `src/audio-samples.ts` fabriquent les 79 timbres à 24 kHz en mono. Les échantillons de la banque complète représentent 7 385 856 octets, soit 7,04 Mio. La synthèse se répartit en blocs de 1 024 échantillons pendant les moments libres. Un timbre nécessaire immédiatement est terminé à la demande. Les filtres et le mixage travaillent à la fréquence du périphérique.

## Réactivité du duel

La marche, le recul, la garde et l’accroupissement ont un appui discret au départ du geste. Leur maintien reste silencieux. Le rush, la prolongation de combo, le déplacement aérien, le relevé et le dégagement défensif emploient des matières différentes. La nature du geste détermine le poids de la frappe, même quand les dégâts diminuent en série. La garde amortit le choc, la parade laisse résonner la plaque, le contre et la punition ont des doubles accents distincts.

Depuis la racine, `node tools/audio-duel.mjs --wav` simule 192 manches à partir des commandes et du moteur de jeu, puis rend quatre matchs et une série de gestes isolés dans `output/audio/duels-v3-48000/`. Avec `--v2`, le même parcours utilise les règles historiques. Le rapport contrôle les sons prioritaires aux vitesses ×0,25, ×1 et ×2, dont un passage accéléré à 20 images/s. Les temps d’attaque sont mesurés après le limiteur, en mono sur la bande de 310 à 6 450 Hz. Ils excluent la latence du périphérique.

## Reproduire les mesures

À la racine du projet, lancer la commande choisie. Sauf pour les timbres seuls, ouvrir ensuite [le banc local](http://127.0.0.1:5188). Les mesures et les WAV stéréo passent par `OfflineAudioContext`. Le serveur local se ferme après avoir écrit le rapport et les fichiers d’écoute.

| Commande | Sortie |
| --- | --- |
| `node tools/audio-review.mjs --long` | Sept boucles complètes, signatures, effets et combat dans `output/audio/`, avec `rapport.json`. |
| `node tools/audio-review.mjs --extrait` | Après le rendu complet à 48 kHz, assemblage de l’extrait d’une minute avec FFmpeg, sans serveur. |
| `node tools/audio-review.mjs --courts` | Accueil et quatre arènes sur 14 s, signatures et combat dans `output/audio/brefs/`. |
| `node tools/audio-review.mjs --rapport` | Contrôles sur des extraits de 18 s, sans WAV, sous `output/audio/mesures-48000/`. |
| `node tools/audio-review.mjs --timbres` | Les instruments isolés dans `output/audio/timbres.wav`, sans serveur. |
| `node tools/audio-review.mjs --android` | Une page muette dans `output/android/audio/` pour l’[essai de WebView Android](ANDROID.md#essai-web-audio). |
| `node tools/audio-review.mjs --mobile` | Deux filtres d’écoute mono sur le fichier de contrôle `combat0.wav`, avec FFmpeg et sans serveur. |

Le bouton **Tester le contexte muet** vérifie le déverrouillage, huit cycles de pause et de reprise, la réutilisation d’un seul contexte, le silence et l’arrêt des minuteries. Il teste ensuite la préparation différée des timbres sans diffuser de son. Attendre **CONTEXTE OK** dans la page. Pour un second essai à 44,1 kHz, définir `$env:AUDIO_HZ = '44100'` avant la commande `--rapport`. Les résultats apparaissent alors dans `output/audio/mesures-44100/`.

Le banc compare chaque échantillon de la préparation par blocs à la synthèse continue et vérifie que chaque arène conserve son identité en duel et au dojo. Sur le PC de contrôle avec Chrome 159 à 48 kHz, les 1 849 blocs sont identiques au calcul continu. Le 99e centile du temps de calcul d’un bloc est de 0,5 ms. Le champ `panorama` du rapport mesure la différence de niveau droite moins gauche de deux frappes au même point, d’abord au bord gauche du terrain, puis au centre et au bord droit. Au centre, les deux directions donnent respectivement −4,25 et +4,14 dB.

Pour relever le niveau intégré et la crête vraie à partir d’un WAV, exécuter `ffmpeg -hide_banner -nostats -i output/audio/combat0.wav -filter_complex ebur128=peak=true -f null NUL`.

| Rendu de contrôle · Chrome 159 à 48 kHz | Niveau intégré | Crête vraie |
| --- | ---: | ---: |
| Accueil | −21,2 LUFS | −5,2 dBTP |
| Dojo | −23,6 LUFS | −7,4 dBTP |
| Viaduc Zéro | −18,9 LUFS | −4,8 dBTP |
| Temple des ondes | −19,9 LUFS | −3,8 dBTP |
| Quai 93 | −19,4 LUFS | −5,0 dBTP |
| Mât 88 | −18,9 LUFS | −4,2 dBTP |
| Résultat | −22,0 LUFS | −6,5 dBTP |




Les écoutes utilisent les volumes de jeu de 56 % pour la musique et 81 % pour les effets. À 48 kHz, la réduction du combat en mono fait perdre 0,19 dB de niveau. À 44,1 kHz, la perte atteint 0,27 dB. Le test de surcharge déclenche 720 événements en neuf secondes, les deux curseurs au maximum. La crête d’échantillon atteint −0,9 dBFS aux deux fréquences.

Avant la révision des commandes, quatre duels contrôlés dans les arènes ont servi à régler la direction des frappes. Les niveaux des sorties stéréo avant encodage vont de −15,9 à −14,8 LUFS, avec des crêtes vraies de −1,8 à −1,1 dBTP. Sur les 74 contacts qui enlèvent au moins 2,2 % de la barre de vie, les 77 ms de l’impact dépassent en moyenne de 4,89 dB les 69 ms qui le précèdent. Une fois les deux canaux réunis, le niveau de ces contacts baisse de 0,26 dB en moyenne. Sur les 4 999 fenêtres de 50 ms mesurées tous les 10 ms entre l’entrée en scène et le résultat, aucune ne descend sous −55 dBFS.

## Écouter à faible volume

Sur la version précédente à 65 timbres, la WebView 124 à 48 kHz de l’émulateur Android 35 a produit les quatre extraits de combat avec leurs attaques spéciales, terminé la synthèse et repris son contexte après mise en arrière-plan. Les crêtes d’échantillon observées vont de −2,6 à −1,4 dBFS. Ce test muet comprend huit reprises supplémentaires puis la fermeture du contexte.

Sur ordinateur, deux filtres mono permettent d’identifier les effets qui risquent de disparaître en réduisant la restitution des basses. Pour refaire les quatre duels de contrôle, capturer d’abord chaque combat avec `tools/trailer.mjs`. Si les dossiers existent déjà et contiennent `plan.json`, `rapport.json` et `son.wav`, seule la dernière commande est nécessaire. Choisir d’autres noms pour conserver les prises précédentes.

```powershell
node tools/trailer.mjs --son --nom=mixD-0 --prise=duel --hero=0 --rival=3 --arene=0 --duree=17.2
node tools/trailer.mjs --son --nom=mixD-1 --prise=duel --hero=1 --rival=2 --arene=1 --duree=24
node tools/trailer.mjs --son --nom=mixD-2 --prise=duel --hero=2 --rival=0 --arene=2 --duree=20.8
node tools/trailer.mjs --son --nom=mixD-3 --prise=duel --hero=3 --rival=1 --arene=3 --duree=22.8
node tools/audio-review.mjs --mobile mixD-0 mixD-1 mixD-2 mixD-3
```

Le dossier `output/audio/telephone/` reçoit les WAV mono à 48 kHz et un rapport `mobile.json` avec le filtre exact et l’instant de chaque contact. Les chiffres mesurent le contraste des 74 impacts retenus avec la fraction de seconde qui précède chacun d’eux.

| Écoute | Contraste moyen | Médiane |
|---|---:|---:|
| Stéréo originale | +4,89 dB | +4,92 dB |
| Mono, bande de 180 à 8 200 Hz et gain de −18 dB | +5,34 dB | +4,70 dB |
| Mono, double coupe à 300 Hz, plafond à 5 800 Hz et gain de −24 dB | +4,78 dB | +4,53 dB |

Le niveau du système reste inchangé. Les filtres donnent une indication sur les petits haut-parleurs. La latence et le rendu acoustique restent à vérifier sur téléphone physique.

## Film Blender Studio

**Fibre optique** accompagne le film de seize secondes du [studio Blender](BLENDER.md). Les huit mesures à 120 BPM reprennent les premières notes de **Sous tension**, le thème de l’accueil. Les 35 timbres proviennent du jeu. Kiba répond au plectre, Smog ouvre les valves du masque, Echo fait chanter la visière puis Oni ferme la marche au taiko et au gong.

```powershell
node tools/studio-son.mjs --pistes
node tools/studio-son.mjs --pistes --film=output/blender/prises/identifiant-de-la-prise
```

Le premier appel permet d’écouter le morceau avant le rendu du film. Il écrit le master stéréo `Fangshift-Studio.wav` à 48 kHz sur 24 bits, une écoute AAC `Fangshift-Studio.m4a` et les mesures dans `output/audio/studio/`. Avec `--pistes`, six WAV flottants 32 bits conservent séparément la percussion, la basse, les cordes, les masques, le souffle et les réflexions avant traitement du mix complet. Pour sauvegarder un nouvel essai ailleurs, ajouter `--nom=autre-essai`.

Le deuxième appel attend les images rendues avec `--plan details --fps 60`. L’outil vérifie les quatre personnages, les douze plans et l’empreinte de la version muette. Il place le film sonorisé `Fangshift-Studio-son.mp4` et `rapport-son.json` à côté du film muet. Les deux MP4 utilisent les mêmes données H.264. La commande requiert les dépendances Node du projet, FFmpeg et FFprobe.

Chaque image dure 800 échantillons par canal. Le salut, l’accent du masque et le mouvement du textile partent aux images 0, 96 et 172 de chaque portrait. Le contrôle redécode l’AAC et compare 125 ms d’audio à chaque coupe avec le mix d’origine. Les douze repères de l’écoute AAC à 256 kbit/s ne présentent aucun retard d’échantillon. Le niveau intégré atteint −15,3 LUFS pour une crête vraie de −1,9 dBTP. La réduction mono fait perdre 0,30 dB.

## Capturer le jeu en stéréo

Le [guide du montage](FILM.md) donne les deux commandes pour produire et contrôler le film de 34 secondes en 1080p60 et 720p60. Pour enregistrer une seule prise ou adapter les gestes, utiliser les commandes ci-dessous.

L’outil `tools/trailer.mjs` ouvre son propre navigateur sans fenêtre avec Playwright. Il joue les commandes sur les menus, les boutons et les surfaces tactiles du jeu. Le bureau, le microphone et la sortie audio de l’ordinateur restent hors de la capture. Il utilise un contexte Web Audio hors ligne à 48 kHz avec le bus stéréo du jeu. Le navigateur calcule chaque image avec un pas de simulation de 1/60 s et chaque pas correspond à 800 échantillons par canal. Cette cadence sert à la vidéo. Pour mesurer la fluidité réelle sur Android, utiliser le [profilage de la WebView](ANDROID.md).

La vidéo demande Chrome ou Chromium, les dépendances du projet et FFmpeg avec libx264, AAC et FFprobe. Chaque commande écrit dans `output/trailer/<nom>`. Choisir un nom distinct pour conserver les prises précédentes.

```powershell
node tools/trailer.mjs --prise=duel --hauteur=1080 --fps=60 --png --nom=viaduc
node tools/trailer.mjs --prise=portrait --hero=1 --arene=2 --hauteur=1080 --fps=60 --nom=masque-smog
node tools/trailer.mjs --prise=studio --hero=2 --arene=1 --photos --nom=studio-echo
node tools/trailer.mjs --prise=duel --hero=3 --rival=1 --arene=3 --son --nom=ecoute-oni
```

Le fichier `Fangshift.mp4` contient l’image H.264 et le son AAC stéréo. Les fichiers séparés `image.mp4` et `son.wav` permettent de reprendre le montage. Le journal `rapport.json` indique l’empreinte de la version, les événements observés, le nombre d’images et la crête du mix avant compression. Les options `--photos` et `--son` permettent un contrôle sans encodage vidéo. L’option `--png` conserve les images sans perte pendant le transfert vers l’encodeur.

Par défaut, la compilation du jeu se fait en mémoire. La variable `FANGSHIFT_TRIAL=1` utilise les patrons de `output/essayage`. L’option `--dist` lit directement le paquet web de livraison, indépendamment de cette variable.

Pour ajuster les gestes, copier `plan.json` hors du dossier de prise puis passer ce fichier par `--plan=chemin.json`. Les instants des gestes utilisent les pas de simulation. Une rotation de 90 pas dans le Studio peut s’écrire `[201, "glisse", "studio", 90, [0.4,0.5,0.6,0.5]]`. Les deux couples de coordonnées indiquent le départ et l’arrivée en fractions de l’écran. Les options `--debut` et `--duree` découpent la prise en secondes en conservant la simulation antérieure. La commande `node tools/trailer.mjs --aide` recense les gestes et les parcours.

Pour enchaîner des prises dans un script Node, réutiliser la fonction renvoyée par `tournage()`. Le premier appel fige la version compilée en mémoire. Chaque prise ouvre un navigateur vierge avec son propre contexte audio. Le rapport contient l’empreinte `empreinte` du script du jeu, identique pour toutes les prises d’une même source.

```js
import { tournage } from './tools/trailer.mjs'
const filmer = tournage()
for (const [id, arene] of [[0, 0], [1, 2], [2, 1], [3, 3]]) {
  await filmer(['--prise=portrait', '--hero='+id, '--arene='+arene, '--fps=60', '--nom=portrait-'+id])
}
```
