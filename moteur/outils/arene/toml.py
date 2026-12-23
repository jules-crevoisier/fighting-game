"""Met à jour arene.toml d'après la scène : boucles de la foule et objets qui réagissent. usage : python3 toml.py scene.blend <dossier des sources> arene.toml"""
import bpy, json, sys, numpy as np
bpy.ops.wm.open_mainfile(filepath=sys.argv[1]); f = sys.argv[3]; s = open(f).read().split("[foule.1]")[0].split("[[reactions]]")[0]
R = [(n, q, d) for n, d in json.loads(bpy.context.scene["reactions"]) for q in ("chute", "lourd", "ko") if n != "reac_porte" or q == "ko"]
for m, (nom, quand, duree) in [(m, r) for m in ("", "round.3.") for r in R if m or r[0] != "reac_porte"]:  # la porte ne cède qu'à la dernière manche
    s += f'[[{m}reactions]]\nnoeud = "{nom}"\nquand = "{quand}"\nduree = {duree:.2f}\n'
for n in range(1, 23):
    a, c, b = map(int, np.load(f"{sys.argv[2]}/foule/pret/{n}.npz")["coupes"]); s += f"[foule.{n}]\ncalme = [0, {a}]\nchoc = [{a}, {a + c}]\njoie = [{a + c}, {a + c + b}]\n"
open(f, "w").write(s)
