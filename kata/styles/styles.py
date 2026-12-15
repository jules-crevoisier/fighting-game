"""Essais de styles 3D simples sur Echo (même squelette, mêmes clips Kata).
   python3 kata/styles/styles.py kata/rigs/echo.glb kata/styles/out
Sorties : echo-base.glb (aller-retour sans changement, témoin), echo-lowpoly.glb (A),
echo-toon.glb (B), echo-epure.glb (C).

Couleurs : chaque pièce du maillage d'origine (manteau, manche, poche, guêtre…, un îlot de
sommets connectés) reçoit UNE couleur, celle qui couvre le plus de sa surface dans l'atlas,
ramenée à une palette courte et contrastée (gris clair, gris moyen, noir, accent). Les zones
d'accent imprimées (le sigle rose) gardent leur couleur face par face."""
import sys, os, bpy, bmesh, numpy as np
from mathutils.bvhtree import BVHTree

src, out = sys.argv[-2], sys.argv[-1]
os.makedirs(out, exist_ok=True)

# Palette de jeu (sRGB) : manteau clair, gris moyen, noir technique, accent
LIGHT, MID, DARK = (.78, .80, .84), (.38, .40, .47), (.09, .09, .12)

def load():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=src)
    for o in list(bpy.data.objects):
        if o.type == 'MESH' and o.name.startswith('Icosphere'): bpy.data.objects.remove(o)
    body = next(o for o in bpy.data.objects if o.type == 'MESH')
    arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
    return body, arm

def export(name):
    bpy.ops.export_scene.gltf(filepath=f'{out}/{name}.glb', export_format='GLB', export_animations=False,
                              export_vertex_color='ACTIVE', export_all_vertex_colors=False)
    print('->', name)

def faces(me):
    n = len(me.polygons)
    li = np.zeros(n, np.int32); me.polygons.foreach_get('loop_start', li)
    lt = np.zeros(n, np.int32); me.polygons.foreach_get('loop_total', lt)
    ar = np.zeros(n, np.float32); me.polygons.foreach_get('area', ar)
    lv = np.zeros(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', lv)
    return li, lt, ar, lv

def semantic_colors(body):
    """Couleur (sRGB) par face du maillage d'origine."""
    me = body.data
    img = me.materials[0].node_tree.nodes['Image Texture'].image
    w, h = img.size
    px = np.array(img.pixels[:], np.float32).reshape(h, w, 4)[..., :3]
    li, lt, ar, lv = faces(me)
    uv = np.zeros(len(me.loops) * 2, np.float32); me.uv_layers.active.data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
    uvc = np.add.reduceat(uv, li) / lt[:, None]
    col = px[(np.clip(uvc[:, 1], 0, .9999) * h).astype(int), (np.clip(uvc[:, 0], 0, .9999) * w).astype(int)]
    # accent : faces nettement saturées
    sat = col.max(1) - col.min(1)
    accent = sat > .22
    acc_col = col[accent].mean(0) if accent.any() else np.array([1, .2, .5])
    acc_col = .12 + .88 * (acc_col - acc_col.min()) / max(1e-6, acc_col.max() - acc_col.min())
    # îlots (pièces) par union-find sur les sommets
    parent = np.arange(len(me.vertices))
    def find(a):
        while parent[a] != a: parent[a] = parent[parent[a]]; a = parent[a]
        return a
    for s, t in zip(li, lt):
        r0 = find(lv[s])
        for k in range(s + 1, s + t):
            r = find(lv[k])
            if r != r0: parent[r] = r0
    root = np.array([find(v) for v in range(len(me.vertices))])
    isl = root[lv[li]]
    # valeur moyenne de chaque pièce (pondérée par l'aire, accents exclus)
    lum = col @ np.array([.3, .59, .11])
    keys, inv = np.unique(isl, return_inverse=True)
    wsum = np.bincount(inv, weights=ar * ~accent, minlength=len(keys)) + 1e-9
    ilum = np.bincount(inv, weights=lum * ar * ~accent, minlength=len(keys)) / wsum
    iarea = np.bincount(inv, weights=ar, minlength=len(keys))
    # la pièce la plus grande fixe la teinte « manteau » ; seuils relatifs à elle
    coat = ilum[np.argmax(iarea)]
    big = iarea >= .004 * iarea.sum()
    tone = np.where((ilum >= coat - .02) & big, 0, np.where(ilum >= coat - .07, 1, 2))
    base = np.array([LIGHT, MID, DARK])[tone][inv]
    print('pièces', len(keys), 'manteau', round(float(coat), 3), 'répartition', np.bincount(tone, weights=iarea, minlength=3).round(2).tolist())
    return np.where(accent[:, None], acc_col[None], base)

def write_colors(me, fc):
    li, lt, _, _ = faces(me)
    fc = np.where(fc <= .04045, fc / 12.92, ((fc + .055) / 1.055) ** 2.4)   # attribut en linéaire
    for a in list(me.color_attributes): me.color_attributes.remove(a)
    a = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER')
    a.data.foreach_set('color', np.repeat(np.c_[fc, np.ones(len(fc))], lt, 0).astype(np.float32).ravel())
    me.color_attributes.active_color = a

def transfer(src_obj, src_cols, dst):
    """Couleur de la face d'origine la plus proche de chaque nouvelle face."""
    bvh = BVHTree.FromObject(src_obj, bpy.context.evaluated_depsgraph_get(), deform=False)
    m = src_obj.matrix_world.inverted() @ dst.matrix_world
    n3 = m.to_3x3()
    out = []
    for f in dst.data.polygons:
        c = m @ f.center; nrm = (n3 @ f.normal).normalized()
        # surface la plus extérieure : rayon tiré de l'extérieur vers la face (évite doublures et couches internes)
        hit = bvh.ray_cast(c + nrm * .06, -nrm, .12)
        idx = hit[2] if hit[2] is not None else bvh.find_nearest(c)[2]
        out.append(src_cols[min(idx, len(src_cols) - 1)])
    return np.array(out)

def despeckle(obj, cols, rounds=3):
    """Vote des faces voisines : efface les triangles isolés d'une autre couleur."""
    keys, lab = np.unique(cols.round(4), axis=0, return_inverse=True)
    lab = lab.ravel()
    bm = bmesh.new(); bm.from_mesh(obj.data); bm.faces.ensure_lookup_table()
    nb = [[g.index for e in f.edges for g in e.link_faces if g.index != f.index] for f in bm.faces]
    bm.free()
    for _ in range(rounds):
        new = lab.copy()
        for i, n in enumerate(nb):
            if n:
                v = np.bincount(lab[n], minlength=len(keys))
                if v.max() >= 2 and v[lab[i]] == 0: new[i] = v.argmax()
        lab = new
    return keys[lab]

def vcol_material(name):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    v = nt.nodes.new('ShaderNodeVertexColor'); v.layer_name = 'Col'
    nt.links.new(v.outputs['Color'], b.inputs['Base Color']); b.inputs['Roughness'].default_value = .9
    return m

def reference(body):
    """Copie figée du maillage d'origine (pour retrouver les couleurs après simplification)."""
    ref = body.copy(); ref.data = body.data.copy(); bpy.context.collection.objects.link(ref)
    for m in list(ref.modifiers): ref.modifiers.remove(m)
    ref.parent = None; ref.matrix_world = body.matrix_world.copy()
    return ref

def apply(obj, mod):
    bpy.context.view_layer.objects.active = obj
    while obj.modifiers[0].name != mod.name: bpy.ops.object.modifier_move_up(modifier=mod.name)
    bpy.ops.object.modifier_apply(modifier=mod.name)

def simplified(name, ratio, smooth):
    body, arm = load()
    body.shape_key_clear()
    cols = semantic_colors(body)
    ref = reference(body)
    d = body.modifiers.new('dec', 'DECIMATE'); d.ratio = ratio; d.use_collapse_triangulate = True; apply(body, d)
    write_colors(body.data, despeckle(body, transfer(ref, cols, body)))
    body.data.polygons.foreach_set('use_smooth', np.full(len(body.data.polygons), smooth))
    body.data.materials.clear(); body.data.materials.append(vcol_material(name))
    bpy.data.objects.remove(ref)
    print(name, 'triangles', len(body.data.polygons))
    export(name)

# ---------- témoin : aller-retour à l'identique (vérifie que squelette et clips passent)
load(); export('echo-base')

# ---------- A. low poly facetté : ~2 800 triangles, une couleur par face, ombrage plat
simplified('echo-lowpoly', float(os.environ.get('LP_RATIO', .025)), False)

# ---------- B. aplats toon : ~16 000 triangles, ombrage lissé en 2 tons (dans le moteur) + contour épais
simplified('echo-toon', float(os.environ.get('TOON_RATIO', .14)), True)

# ---------- C. silhouette épurée : remaillage voxel (doigts, sangles, plis fondus), formes lissées
body, arm = load()
body.shape_key_clear()
cols = semantic_colors(body)
ref = reference(body)
dup = reference(body)
r = dup.modifiers.new('r', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = float(os.environ.get('VOXEL', .022)); apply(dup, r)
s = dup.modifiers.new('s', 'SMOOTH'); s.iterations = 10; s.factor = .7; apply(dup, s)
d = dup.modifiers.new('d', 'DECIMATE'); d.ratio = float(os.environ.get('EPURE_RATIO', .22)); apply(dup, d)
me = dup.data
write_colors(me, despeckle(dup, transfer(ref, cols, dup)))
me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool))
for g in list(dup.vertex_groups): dup.vertex_groups.remove(g)
for g in body.vertex_groups: dup.vertex_groups.new(name=g.name)
dt = dup.modifiers.new('dt', 'DATA_TRANSFER'); dt.object = body; dt.use_vert_data = True
dt.data_types_verts = {'VGROUP_WEIGHTS'}; dt.vert_mapping = 'POLYINTERP_NEAREST'; dt.layers_vgroup_select_src = 'ALL'; dt.layers_vgroup_select_dst = 'NAME'
apply(dup, dt)
bpy.data.objects.remove(body); bpy.data.objects.remove(ref)
dup.name = 'ECHO · Épuré'
me.materials.clear(); me.materials.append(vcol_material('Epure'))
dup.parent = arm; m = dup.modifiers.new('Armature', 'ARMATURE'); m.object = arm
print('echo-epure triangles', len(me.polygons))
export('echo-epure')
