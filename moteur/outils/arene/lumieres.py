"""Les lampes de l'Écluse, les mêmes pour les essais d'image et pour la cuisson. Un état par round."""
import bpy, math
from formes import B
LAMPE = dict(position=(0, 0.5, 4.5), vise=(0, 1.7, -7.0), couleur=(1.0, 0.56, 0.24), force=4200.0, angle=100.0)
ROUNDS = {  # part des lampions allumés, ambiance du ciel, force du ciel, lune, couleur de lune
    1: dict(lampions=1.0, ciel=(0.035, 0.115, 0.105), fciel=2.0, lune=1.3, clune=(0.50, 0.85, 0.80)),
    2: dict(lampions=0.55, ciel=(0.035, 0.110, 0.110), fciel=2.2, lune=0.6, clune=(0.50, 0.85, 0.85)),
    3: dict(lampions=0.0, ciel=(0.030, 0.105, 0.110), fciel=2.6, lune=2.6, clune=(0.55, 0.90, 0.88)),
}
def poser(nom, genre, p, vise, couleur, force, **k):
    l = bpy.data.lights.new(nom, genre); l.color = couleur; l.energy = force
    for a, v in k.items(): setattr(l, a, v)
    o = bpy.data.objects.new(nom, l); o.location = B(p); o.rotation_euler = (B(vise) - B(p)).to_track_quat("-Z", "Y").to_euler(); bpy.context.scene.collection.objects.link(o); return o
def vider():
    for o in [o for o in bpy.data.objects if o.type == "LIGHT"]: bpy.data.objects.remove(o)
PASSES = ("rebond", "lampions", "ciel", "lune")  # cuites une fois ; chaque round n'est qu'un mélange
def melange(n):
    r = ROUNDS[n]; return {"rebond": (1, 1, 1), "lampions": (r["lampions"],) * 3, "ciel": tuple(c * r["fciel"] for c in r["ciel"]), "lune": tuple(c * r["lune"] for c in r["clune"])}
def allumer(n=1, seule=None):
    """Toutes les lampes du round, ou une seule passe de cuisson à force neutre."""
    vider(); s = bpy.context.scene; r = ROUNDS[n]; v = lambda p: seule in (None, p)
    if v("rebond"): poser("chantier", "SPOT", LAMPE["position"], LAMPE["vise"], LAMPE["couleur"], LAMPE["force"], spot_size=math.radians(LAMPE["angle"]), spot_blend=0.8, shadow_soft_size=0.035)
    w = bpy.data.worlds.get("nuit") or bpy.data.worlds.new("nuit"); s.world = w; w.use_nodes = True; f = w.node_tree.nodes["Background"]
    f.inputs[0].default_value = (*r["ciel"], 1) if not seule else (1, 1, 1, 1); f.inputs[1].default_value = (r["fciel"] if not seule else 1) if v("ciel") else 0
    L = s.get("lampions", []); m = len(L) // 3
    if v("lampions"):
        for i in range(m):
            if seule or (i * 7919 % 100) / 100 < r["lampions"]: poser("lampion", "POINT", L[3 * i:3 * i + 3], (0, 0, 0), (1, 0.45, 0.14), 14, shadow_soft_size=0.13)
    if v("lune"): poser("lune", "SUN", (2.5, 8, -10), (0, 0, 0), r["clune"] if not seule else (1, 1, 1), r["lune"] if not seule else 1, angle=0.03)
    e = bpy.data.materials.get("lampion")
    if e: e.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = 0.75 if r["lampions"] else 0
