"""Rend l'arène depuis la caméra du jeu. usage : python3 voir.py scene.blend sortie.jpg [cadre] [gris] [corps=fichier.blend] [ech=32]"""
import bpy, sys, math
from mathutils import Vector, Matrix
sys.path.insert(0, __file__.rsplit("/", 1)[0])
from formes import B
CADRES = {"pres": (0, 1.12, 2.78, 1.2), "match": (0, 1.47, 3.65, 1.2), "large": (0, 1.45, 3.9, 1.2), "droite": (3.2, 1.3, 3.2, 1.2), "gauche": (-3.2, 1.3, 3.2, 1.2), "saut": (0.5, 2.6, 4.2, 2.2)}
OS, SODIUM = (0.89, 0.81, 0.68), (1.0, 0.33, 0.045)
def camera(cadre):
    x, y, h, oeil = CADRES[cadre]
    c = bpy.data.cameras.new("cam"); o = bpy.data.objects.new("cam", c); bpy.context.scene.collection.objects.link(o)
    c.sensor_fit = "VERTICAL"; c.angle = math.radians(24)
    p = B(x, oeil, h / 2 / math.tan(math.radians(12))); o.location = p
    o.rotation_euler = (B(x, y, 0) - p).to_track_quat("-Z", "Y").to_euler(); bpy.context.scene.camera = o
def lampe(nom, genre, p, vise, couleur, force, **k):
    l = bpy.data.lights.new(nom, genre); l.color = couleur; l.energy = force
    for a, v in k.items(): setattr(l, a, v)
    o = bpy.data.objects.new(nom, l); o.location = B(p); o.rotation_euler = (B(vise) - B(p)).to_track_quat("-Z", "Y").to_euler(); bpy.context.scene.collection.objects.link(o)
def betes(t):
    """Ombres provisoires sur la porte, à la taille t en mètres : une murène et un dogue, en silhouettes posées devant la porte."""
    import numpy as np
    m = bpy.data.materials.new("encre"); m.use_nodes = True; b = m.node_tree.nodes["Principled BSDF"]; b.inputs["Base Color"].default_value = (.0015, .003, .003, 1); b.inputs["Roughness"].default_value = 1; b.inputs["Specular IOR Level"].default_value = 0
    def forme(pts, z=-6.93):
        me = bpy.data.meshes.new("bete"); me.from_pydata([B(x, y, z) for x, y in pts], [], [list(range(len(pts)))]); me.materials.append(m); o = bpy.data.objects.new("bete", me); o.visible_shadow = False; bpy.context.scene.collection.objects.link(o)
    u = np.linspace(0, 1, 60); k = t / 3.2; A = np.c_[-2.2 + k * (-0.9 + 1.0 * np.sin(u * 7.2) * (1 - 0.45 * u) + 0.9 * u), 0.05 + k * (3.0 * u ** 0.9)]; d = np.gradient(A, axis=0); d /= np.linalg.norm(d, axis=1)[:, None]; w = k * (0.16 + 0.30 * np.sin(np.pi * np.clip(u * 0.9 + 0.1, 0, 1)))[:, None]; no = np.c_[-d[:, 1], d[:, 0]] * w
    for i in range(59): forme([A[i] + no[i], A[i + 1] + no[i + 1], A[i + 1] - no[i + 1], A[i] - no[i]])
    x, y = A[-1]; q = k * 0.62; forme([(x - q * .5, y - q * .4), (x - q * .3, y + q * .5), (x + q * .6, y + q * .55), (x + q * 2.1, y + q * .15), (x + q * 2.0, y - q * .05), (x + q * 1.7, y + q * .02), (x + q * 1.6, y - q * .2), (x + q * 1.35, y), (x + q * .7, y - q * .12), (x + q * 1.4, y - q * .5), (x + q * 1.9, y - q * .75), (x + q * 1.7, y - q * .95), (x + q * .5, y - q * .75)])
    D = [(-1.55, 1.55), (-1.5, 1.35), (-1.2, 1.3), (-1.45, 1.12), (-1.35, .95), (-.8, 1.0), (-.75, .55), (-.95, 0), (-.5, 0), (-.4, .75), (.55, .8), (.75, .4), (.6, 0), (1.05, 0), (1.15, .7), (1.2, 1.35), (1.75, 1.95), (1.6, 2.0), (1.05, 1.6), (-.2, 1.75), (-.55, 1.95), (-.55, 2.35), (-.8, 2.05), (-1.1, 1.95)]
    forme([(2.35 + a * t / 2.35 * .92, .02 + b_ * t / 2.35) for a, b_ in D], -6.92)
if __name__ == "__main__":
    a = sys.argv; o = dict(x.split("=") for x in a if "=" in x)
    bpy.ops.wm.open_mainfile(filepath=a[1]); s = bpy.context.scene
    if "corps" in o:
        with bpy.data.libraries.load(o["corps"]) as (de, vers): vers.objects = de.objects
        for ob in vers.objects:
            s.collection.objects.link(ob); g = ob.name.startswith("bag")
            ob.matrix_world = Matrix.Translation((-0.85 if g else 0.85, 0, 0)) @ Matrix.Rotation(math.radians(82 if g else -82), 4, "Z")
    camera(next((k for k in CADRES if k in a), "large"))
    if "gris" in a:
        g = bpy.data.materials.new("gris"); g.use_nodes = True; g.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (.4, .4, .4, 1)
        bpy.context.view_layer.material_override = g
    import lumieres
    n = int(o.get("round", 1)); lumieres.allumer(n)
    for x in s.objects:
        if x.name.startswith(("vent_lampions", "vent_fanion", "cordes_f")) or x.name == "cables": x.visible_shadow = False
    for g, t in (("bete", o.get("betes")),):
        if t: betes(float(t))
    s.render.engine = "CYCLES"; s.cycles.samples = int(o.get("ech", 32)); s.cycles.use_denoising = True; s.cycles.max_bounces = 5
    s.render.resolution_x, s.render.resolution_y = 1280, 720; s.render.image_settings.file_format = "JPEG"
    s.view_settings.view_transform = "AgX"; s.view_settings.look = "AgX - Medium High Contrast"
    s.render.filepath = a[2]; bpy.ops.render.render(write_still=True)
