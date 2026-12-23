"""Calcule la lumière cuite de l'Écluse et écrit le dossier du décor.
usage : python3 cuire.py scene.blend <dossier de sortie> [qualite=1] [rounds=1,2,3] [sonde=0]"""
import bpy, sys, os, time, math, json, struct, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lumieres
from formes import B
CARTES = {"sol_dalle": ("sol", 1024, 780), "mur_porte": ("mur", 1024, 448), "mur_porte_joints": ("mur", 1024, 448)}
IGNORES = {"ciel", "lampion", "lampion_eteint", "fenetre", "fanal"}
t0 = time.time()
def dire(*a): print(f"[{time.time() - t0:5.0f}s]", *a, flush=True)

def decouper(o, pas):
    """Ajoute des sommets sur les grandes faces, pour que la lumière par sommet ait du détail."""
    import bmesh
    b = bmesh.new(); b.from_mesh(o.data)
    for _ in range(5):
        e = [e for e in b.edges if e.calc_length() > pas]
        if not e: break
        bmesh.ops.subdivide_edges(b, edges=e, cuts=1, use_grid_fill=True)
    bmesh.ops.triangulate(b, faces=[f for f in b.faces if len(f.verts) > 4]); b.to_mesh(o.data); b.free()

def preparer():
    s = bpy.context.scene; S = []
    for o in list(s.objects):
        if o.type != "MESH" or o.name.startswith(("foule_", "jet_", "vent_fanion")): continue
        if o.data.materials and o.data.materials[0].name in IGNORES: continue
        if o.name in CARTES:
            g, w, h = CARTES[o.name]; o["lumiere"] = g; me = o.data; u = me.uv_layers.new(name="lumiere"); a = np.zeros(len(me.loops) * 2, "f4"); me.uv_layers[0].data.foreach_get("uv", a); u.data.foreach_set("uv", a); continue
        if o.data.users > 1: o.data = o.data.copy()
        n = o.name.split(".")[0]
        if n in ("bajoyers", "tetes", "escalier"): decouper(o, 0.4)
        elif n in ("quais", "passerelle", "maisons", "bassin"): decouper(o, 1.2)
        c = o.data.color_attributes.new("cuisson", "FLOAT_COLOR", "POINT"); o.data.color_attributes.active_color = c; S.append(o)
    return S
def choisir(L):
    bpy.ops.object.select_all(action="DESELECT")
    for o in L: o.select_set(True)
    bpy.context.view_layer.objects.active = L[0]
def lire_sommets(o):
    a = np.zeros(len(o.data.vertices) * 4, "f4"); o.data.color_attributes["cuisson"].data.foreach_get("color", a); return a.reshape(-1, 4)[:, :3].copy()

def cuire(S, q, passes):
    """Une passe par famille de lampes. Tous les objets par sommet sont réunis le temps du calcul : une seule scène à préparer."""
    s = bpy.context.scene; V = {}; I = {}; D = []
    for k, o in enumerate(S):
        d = bpy.data.objects.new("t", o.data.copy()); d.matrix_world = o.matrix_world; s.collection.objects.link(d); n = len(d.data.vertices)
        at = d.data.attributes.new("rang", "INT", "POINT"); at.data.foreach_set("value", np.arange(n, dtype="i4") + sum(D)); D.append(n); o.hide_render = True
        d.name = f"cuit_{k}"
    T = [bpy.data.objects[f"cuit_{k}"] for k in range(len(S))]; choisir(T); bpy.ops.object.join(); T = bpy.context.view_layer.objects.active; N = sum(D); rang = np.zeros(N, "i4"); T.data.attributes["rang"].data.foreach_get("value", rang); T.data.color_attributes.active_color = T.data.color_attributes["cuisson"]; bornes = np.cumsum([0] + D)
    for p in passes:
        lumieres.allumer(1, seule=p); filtre = {"INDIRECT"} if p == "rebond" else {"DIRECT", "INDIRECT"}; s.cycles.samples = max(2, int(80 * q))
        choisir([T]); bpy.ops.object.bake(type="DIFFUSE", pass_filter=filtre, target="VERTEX_COLORS"); x = np.zeros((N, 3), "f4"); x[rang] = lire_sommets(T); V[p] = [x[a:b] for a, b in zip(bornes, bornes[1:])]; dire("sommets", p)
        for g in sorted({v[0] for v in CARTES.values()}):
            L = [bpy.data.objects[k] for k, v in CARTES.items() if v[0] == g]; _, w, h = CARTES[L[0].name]; im = bpy.data.images.new("c", w, h, float_buffer=True, alpha=False)
            for o in L:
                a = o.data.materials[0].node_tree; t = a.nodes.get("cuisson") or a.nodes.new("ShaderNodeTexImage"); t.name = "cuisson"; t.image = im; a.nodes.active = t; o.data.uv_layers.active = o.data.uv_layers["lumiere"]
            choisir(L); s.cycles.samples = max(4, int(128 * q)); bpy.ops.object.bake(type="DIFFUSE", pass_filter=filtre, target="IMAGE_TEXTURES", margin=8)
            z = np.zeros(w * h * 4, "f4"); im.pixels.foreach_get(z); I[p, g] = z.reshape(h, w, 4)[::-1, :, :3].copy(); bpy.data.images.remove(im)
        dire("cartes", p)
    bpy.data.objects.remove(T)
    for o in S: o.hide_render = False
    return V, I
def ecrire_exr(f, a):
    import OpenEXR; OpenEXR.File({"compression": OpenEXR.ZIP_COMPRESSION, "type": OpenEXR.scanlineimage}, {"RGB": np.ascontiguousarray(a, dtype=np.float16)}).write(f)
def nettoyer(a):
    import cv2; return np.maximum(cv2.bilateralFilter(cv2.medianBlur(a.astype("f4"), 3), 9, 0.35 * float(np.median(a)) + 0.005, 4), 0)
def teintes(f):
    """Blender écrit une couleur blanche en COLOR_0 et nos teintes en COLOR_1, or un moteur ne lit que la première : on remet la nôtre devant."""
    b = open(f, "rb").read(); n = struct.unpack("<I", b[12:16])[0]; j = json.loads(b[20:20 + n]); k = 0
    for m in j["meshes"]:
        for p in m["primitives"]:
            a = p["attributes"]
            if "COLOR_1" in a: a["COLOR_0"] = a.pop("COLOR_1"); k += 1
    t = json.dumps(j, separators=(",", ":")).encode(); t += b" " * (-len(t) % 4); reste = b[20 + n:]
    open(f, "wb").write(struct.pack("<4sII", b"glTF", 2, 20 + len(t) + len(reste)) + struct.pack("<I4s", len(t), b"JSON") + t + reste); dire("teintes remises", k)

def sonde(n, f, q):
    s = bpy.context.scene; lumieres.allumer(n)
    for l in [l for l in bpy.data.objects if l.name.startswith("chantier")]: bpy.data.objects.remove(l)
    c = bpy.data.cameras.new("sonde"); c.type = "PANO"
    (c if hasattr(c, "panorama_type") else c.cycles).panorama_type = "EQUIRECTANGULAR"
    o = bpy.data.objects.new("sonde", c); s.collection.objects.link(o); o.location = B(0, 1.2, 0); o.rotation_euler = (math.pi / 2, 0, -math.pi / 2); s.camera = o; s.cycles.samples = int(48 * q); s.cycles.use_denoising = True
    s.render.resolution_x, s.render.resolution_y = (2048, 1024) if q >= 0.5 else (512, 256); s.render.image_settings.file_format = "HDR"; s.render.filepath = f; bpy.ops.render.render(write_still=True); bpy.data.objects.remove(o); dire("sonde", n)

if __name__ == "__main__":
    os.environ["OPENCV_IO_ENABLE_OPENEXR"] = "1"; a = sys.argv; o = dict(x.split("=") for x in a if "=" in x); q = float(o.get("qualite", 1)); d = a[2]; os.makedirs(d, exist_ok=True); R = [int(x) for x in o.get("rounds", "1,2,3").split(",")]
    bpy.ops.wm.open_mainfile(filepath=a[1]); s = bpy.context.scene; s.render.engine = "CYCLES"; s.cycles.max_bounces = 4; s.cycles.use_denoising = False; s.cycles.sample_clamp_indirect = 4
    S = preparer(); dire("sommets", sum(len(x.data.vertices) for x in S), "objets", len(S))
    for x in s.objects:
        if x.name.startswith(("vent_lampions", "vent_fanion", "cordes_f")): x.visible_shadow = False
    f = d + "/../passes.npz"
    if o.get("garder") == "1" and os.path.exists(f): z = np.load(f, allow_pickle=True); V, I = z["V"].item(), z["I"].item()
    else: V, I = cuire(S, q, lumieres.PASSES); np.savez(f, V=np.array(V, dtype=object), I=np.array(I, dtype=object))
    for n in R:
        m = lumieres.melange(n)
        for g in {k[1] for k in I}: ecrire_exr(f"{d}/lumiere-{g}-{n}.exr", nettoyer(sum(I[p, g] * np.array(m[p], "f4") for p in m)))
        for k, x in enumerate(S): at = x.data.attributes.new(f"_LUM{n}", "FLOAT_VECTOR", "POINT"); at.data.foreach_set("vector", np.clip(sum(V[p][k] * np.array(m[p], "f4") for p in m), 0, 60).astype("f4").ravel())
        if int(o.get("sonde", 1)): sonde(n, f"{d}/sonde-{n}.hdr", q); s.cycles.use_denoising = False
    lumieres.allumer(1); lumieres.vider()  # les lampions restent allumés dans le fichier
    for x in S: x.data.color_attributes.remove(x.data.color_attributes["cuisson"]); x.data.color_attributes.active_color = x.data.color_attributes.get("teinte")
    # la foule : une géométrie par spectateur, partagée par ses copies
    F = {}; L = s.get("foule", []); import re
    for x in [x for x in s.objects if x.name.startswith("foule_")]:
        n, i = map(int, x.name.split("_")[1:3])
        if n not in F:
            z = np.load(f"{o['foule']}/{n}.npz"); X = z["x"]; me = x.data; me.vertices.foreach_set("co", np.c_[X[0][:, 0], -X[0][:, 2], X[0][:, 1]].astype("f4").ravel()); me.update(); at = me.attributes.new("_SOMMET", "FLOAT", "POINT"); at.data.foreach_set("value", np.arange(len(me.vertices), dtype="f4")); me.name = f"foule_{n}"; F[n] = me
            ecrire = (X - X[0]).astype("f4"); ecrire_exr(f"{d}/foule-{n}.exr", ecrire); dire("foule", n, ecrire.shape, "coupes", z["coupes"])
        x.data = F[n]; x["decalage"] = int(L[i * 7 + 6])
    if "sources" in o: import shutil; shutil.copy(o["sources"] + "/cartes/eau.png", d)
    bpy.ops.export_scene.gltf(filepath=f"{d}/arene.glb", export_format="GLB", export_extras=True, export_attributes=True, export_apply=False, export_lights=False, export_cameras=False, export_animations=True, export_animation_mode="ACTIONS", export_force_sampling=True, export_frame_range=False, export_yup=True, export_image_format="AUTO", export_vertex_color="ACTIVE", export_tangents=False)
    teintes(f"{d}/arene.glb"); dire("arene.glb", os.path.getsize(f"{d}/arene.glb") // 1000000, "Mo")
