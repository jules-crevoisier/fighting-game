# L'Écluse

Construit l'arène du premier duel : `arene.glb`, cartes de lumière, sondes et foule. Il faut Python 3.13 avec `bpy`, `numpy`, `scipy`, `opencv-python-headless`, `OpenEXR`, `Pillow`. `S` est un dossier hors du dépôt : modèles, textures et lumière ne vont jamais dans le dépôt, qui est public.

```sh
python3 sources.py $S                      # modèles et matières CC0 de Poly Haven
python3 textures.py $S                     # peint les cartes dans $S/cartes
python3 premier_plan.py $S                 # silhouettes floues du premier plan, cadre_g.png et cadre_d.png
cp studio/arene/sources-meshy/*.glb $S/foule/
python3 foule.py $S                        # 22 spectateurs animés dans $S/foule/pret
python3 ecluse.py $S scene.blend           # toute la scène
python3 voir.py scene.blend essai.jpg match betes=2.4   # aperçu depuis la caméra du jeu
python3 cuire.py scene.blend sortie qualite=1 foule=$S/foule/pret sources=$S
python3 toml.py scene.blend $S ../../donnees/decors/ecluse/arene.toml
```

- `qualite=0.05` : brouillon en deux minutes. `garder=1` reprend la dernière lumière calculée, si aucun sommet n'a changé.
- La lumière est cuite en quatre passes (`lumieres.py`) ; chaque round n'est qu'un mélange de ces passes.
- La lampe de chantier et le phare ne sont pas cuits : le moteur les calcule, avec les ombres des bêtes.
- Nœuds : `mur_` reçoit les ombres vivantes, `vent_` se balance autour de son origine, `reac_` joue son animation à chaque choc, `foule_` lit `foule-<n>.exr`, `devant_`, `reac_` et `barque` cachent les bêtes au lieu de les recevoir, `cadre_` se tient aux bords de l'image et s'écarte devant un combattant.
