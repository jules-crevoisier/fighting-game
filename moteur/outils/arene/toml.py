"""Met à jour arene.toml d'après la scène : boucles de la foule et objets qui réagissent. usage : python3 toml.py scene.blend <dossier des sources> arene.toml"""
import bpy, json, sys, numpy as np
bpy.ops.wm.open_mainfile(filepath=sys.argv[1]); f = sys.argv[3]; s = open(f).read().split("[foule.1]")[0].split("[[reactions]]")[0]
R = [(n, q, d) for n, d in json.loads(bpy.context.scene["reactions"]) for q in ("chute", "lourd", "ko")]
P = [(f"reac_porte_{c}", "portegauche" if c < 3 else "portedroite", 4.0) for c in (0, 1, 4, 5)]  # la porte ne lâche qu'à la dernière manche
for m, (nom, quand, duree) in [("", r) for r in R] + [("round.3.", r) for r in R + P]:
    s += f'[[{m}reactions]]\nnoeud = "{nom}"\nquand = "{quand}"\nduree = {duree:.2f}\n'
for n in range(1, 23):
    a, c, b = map(int, np.load(f"{sys.argv[2]}/foule/pret/{n}.npz")["coupes"]); s += f"[foule.{n}]\ncalme = [0, {a}]\nchoc = [{a}, {a + c}]\njoie = [{a + c}, {a + c + b}]\n"
open(f, "w").write(s)
