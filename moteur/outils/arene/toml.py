"""Met à jour arene.toml d'après la scène : boucles de la foule et objets qui réagissent. usage : python3 toml.py scene.blend <dossier des sources> arene.toml"""
import bpy, json, sys, numpy as np
bpy.ops.wm.open_mainfile(filepath=sys.argv[1]); f = sys.argv[3]; s = open(f).read().split("[foule.1]")[0].split("[[reactions]]")[0]
for nom, duree in json.loads(bpy.context.scene["reactions"]):
    for quand in ("chute", "lourd", "ko"): s += f'[[reactions]]\nnoeud = "{nom}"\nquand = "{quand}"\nduree = {duree:.2f}\n'
for n in range(1, 23):
    a, c, b = map(int, np.load(f"{sys.argv[2]}/foule/pret/{n}.npz")["coupes"]); s += f"[foule.{n}]\ncalme = [0, {a}]\nchoc = [{a}, {a + c}]\njoie = [{a + c}, {a + c + b}]\n"
open(f, "w").write(s)
