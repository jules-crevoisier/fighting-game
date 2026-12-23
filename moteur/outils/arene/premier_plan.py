"""Peint les deux silhouettes du premier plan, déjà floues comme dans un objectif : filet et flotteurs à gauche, chaînes, bouée et cordage à droite.
usage : python3 premier_plan.py <dossier des sources> -> <sources>/cartes/cadre_g.png et cadre_d.png
Repère : une unité = la moitié de la hauteur de l'image ; x = 0 au bord extérieur et va vers le centre ; y = 0 en haut."""
import bpy, math, sys, random
import numpy as np
from formes import Tas, chainette, matiere, B
LARGE, HAUT = 0.8, 2.1

def chaine(t, x, y0, y1, e=1.0, z=0.0, derive=0.0):
    y = y0; k = 0; pas = 0.105 * e
    while y > y1:
        an = [(0.038 * e * math.cos(a), 0.068 * e * math.sin(a)) for a in [math.tau * i / 16 for i in range(17)]]; dx = derive * (y0 - y)
        t.tube([(x + dx + (u if k % 2 else u * .18), y + v, z + (u * .2 if k % 2 else u)) for u, v in an], 0.0125 * e, 8, bouts=False); y -= pas; k += 1
def gauche(r):
    f, c, b = Tas(), Tas(), Tas()
    # le filet : accroché au coin, il tombe en plis et se vide vers le bas
    N, M = 13, 26
    def p(i, j):
        u, v = i / N, j / M; large = 0.56 * (1 - v) ** 1.3 + 0.13 + 0.05 * math.sin(v * 9); return (-0.05 + u * large + 0.018 * math.sin(v * 21 + i * 2), 0.05 - v * (1.45 - 0.35 * u) - 0.05 * math.sin(u * 3.1) , 0.07 * math.sin(u * 13 + v * 3))
    for i in range(N + 1): f.tube([p(i + (1 if j % 2 and i < N else 0), j) for j in range(M + 1)], 0.005, 5)
    for i in range(1, N + 1): f.tube([p(i - (1 if j % 2 else 0), j) for j in range(M + 1)], 0.005, 5)
    bord = [p(N, j) for j in range(M + 1)]; c.tube(bord, 0.013, 8)
    for j in range(2, M, 4): x, y, z = bord[j]; b.tour((x, y + 0.045, z), [(0.012, 0), (0.042, -0.018), (0.046, -0.05), (0.040, -0.082), (0.012, -0.1)], 18)
    c.tube([(0.14 + 0.012 * math.sin(k * .7), 0.05 - k * 0.055, 0.12) for k in range(24)], 0.020, 10)  # le bout qui le retient, et son noeud
    for k in range(4): c.tour((0.143, -0.98 - k * 0.035, 0.12), [(0.02, 0), (0.042, -0.008), (0.045, -0.02), (0.02, -0.034)], 16)
    return [f.donner("filet", "corde", lisse=60), c.donner("bout", "corde", lisse=60), b.donner("lieges", "bois", lisse=50)]
def droite(r):
    f, c, b = Tas(), Tas(), Tas()
    chaine(f, 0.12, 0.05, -1.32, 1.15, 0.0, 0.03); chaine(f, 0.33, 0.05, -0.62, 0.9, 0.1, -0.02)
    f.tour((0.155, -1.36, 0), [(0.02, 0.05), (0.055, 0.03), (0.055, -0.03), (0.02, -0.05)], 18)  # émerillon et croc de levage
    f.tube([(0.155 + 0.085 * math.sin(a) * (1 if a > 0.6 else a / 0.6), -1.50 + 0.085 * math.cos(a), 0) for a in [i * 0.22 for i in range(20)]], [0.026 - 0.0008 * i for i in range(20)], 10)
    an = [(0.31 + 0.135 * math.cos(a), -0.80 + 0.135 * math.sin(a), 0.1 + 0.05 * math.cos(a)) for a in [math.tau * i / 40 for i in range(41)]]; b.tube(an, 0.046, 14, bouts=False)  # la bouée
    for q in range(4): a = q * math.pi / 2 + 0.6; c.tube([(0.31 + R * math.cos(a), -0.80 + R * math.sin(a), 0.1 + 0.05 * math.cos(a) + dz) for R, dz in ((0.08, 0), (0.10, 0.045), (0.135, 0.055), (0.17, 0.045), (0.19, 0))], 0.012, 8)
    c.tube([(q[0], q[1], q[2]) for q in chainette((-0.05, -0.28, 0.2), (0.62, 0.05, 0.05), 0.22, 30)], 0.017, 10)
    c.tube([(0.02 + 0.02 * math.sin(k * .5), 0.05 - k * 0.07, 0.15) for k in range(28)], 0.019, 10)
    return [f.donner("chaines", "fer", lisse=50), c.donner("cordes", "corde", lisse=60), b.donner("bouee", "bois", lisse=60)]

def peindre(dessin, sortie, H=1536):
    import cv2
    bpy.ops.wm.read_factory_settings(use_empty=True); dessin(random.Random(4)); s = bpy.context.scene
    for m, (c, r) in {"corde": ((0.10, 0.11, 0.12), 0.8), "fer": ((0.05, 0.06, 0.08), 0.35), "bois": ((0.16, 0.15, 0.14), 0.6)}.items():
        n = matiere(m).node_tree.nodes["Principled BSDF"]; n.inputs["Base Color"].default_value = (*c, 1); n.inputs["Roughness"].default_value = r
    def lampe(p, e, t, c):
        l = bpy.data.lights.new("l", "AREA"); l.energy = e; l.size = t; l.color = c; o = bpy.data.objects.new("l", l); o.location = B(p); o.rotation_euler = (B(0.2, -0.8, 0) - B(p)).to_track_quat("-Z", "Y").to_euler(); s.collection.objects.link(o)
    lampe((1.8, -0.2, -1.6), 60, 0.8, (0.55, 0.75, 1.0)); lampe((0.6, 1.2, -1.2), 30, 0.6, (0.5, 0.7, 1.0)); lampe((0.6, -1.0, 3), 3, 2, (0.6, 0.75, 1.0))
    c = bpy.data.cameras.new("c"); c.type = "ORTHO"; c.ortho_scale = HAUT; o = bpy.data.objects.new("c", c); o.location = B(LARGE / 2, -HAUT / 2, 5); o.rotation_euler = (math.pi / 2, 0, 0); s.collection.objects.link(o); s.camera = o
    s.render.engine = "CYCLES"; s.cycles.samples = 48; s.render.film_transparent = True; s.render.resolution_y = H; s.render.resolution_x = round(H * LARGE / HAUT); s.view_settings.view_transform = "Raw"; s.render.image_settings.file_format = "OPEN_EXR"; s.render.image_settings.color_mode = "RGBA"; s.render.filepath = "/tmp/cadre.exr"; bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load("/tmp/cadre.exr"); w, h = im.size; a = np.zeros(w * h * 4, "f4"); im.pixels.foreach_get(a); a = a.reshape(h, w, 4)[::-1].copy()  # Blender rend déjà multiplié par l'opacité
    R = 9; y, x = np.mgrid[-R:R + 1, -R:R + 1]; k = np.clip(R + 0.5 - np.hypot(x, y), 0, 1).astype("f4"); k /= k.sum()  # disque d'objectif, puis un rien de fondu
    a = cv2.copyMakeBorder(a, 40, 40, 40, 40, cv2.BORDER_CONSTANT); a = cv2.GaussianBlur(cv2.filter2D(np.minimum(a, 2), -1, k), (0, 0), 1.6)[40:-40, 40:-40]; al = np.clip(a[..., 3:], 0, 1); c = a[..., :3] / np.maximum(al, 1e-3)
    c = np.where(c <= 0.0031308, c * 12.92, 1.055 * np.maximum(c, 1e-6) ** (1 / 2.4) - 0.055).clip(0, 1); q = (np.concatenate([c[..., ::-1], al], 2) * 255).round().astype("u1"); q = cv2.resize(q, (512, 1344), interpolation=cv2.INTER_AREA); cv2.imwrite(sortie, q)

if __name__ == "__main__":
    for n, f in (("g", gauche), ("d", droite)): peindre(f, f"{sys.argv[1]}/cartes/cadre_{n}.png")
