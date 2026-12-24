"""Kata : rigge un personnage à partir de son seul maillage (pose en T, face à +Z en glTF, pieds à y = 0).
   python3 kata/tools/rigger.py kata/rigs/drisse.json maillage.glb sortie.glb

 - squelette humanoïde aux noms Mixamo, articulations placées d'après les mesures du fichier .json ;
 - mains remplacées par des gants construits en code (kata/tools/main.py), doigts séparés, poids exacts ;
 - poids du corps par diffusion de chaleur depuis les os, puis lissés ;
 - os de torsion : trois par bras, par avant-bras et par cuisse, pour que la rotation d'un membre se répartisse
   sur sa longueur au lieu de vriller le coude, le poignet ou la hanche ;
 - parties rigides (bonnet et cheveux, revers de pantalon, bottes) attachées à un seul os.
Coordonnées du .json en mètres, repère Blender : x = gauche du personnage, y = arrière, z = haut."""
import sys, json, math, os
import bpy, bmesh
import numpy as np
from mathutils import Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import main as gant

cfg_file, src, dst = sys.argv[-3:]
C = json.load(open(cfg_file))
J = {k: Vector(v) for k, v in C['os'].items()}       # os du côté gauche et de l'axe
PRE = 'mixamorig:'

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
body = next(o for o in bpy.data.objects if o.type == 'MESH')
bpy.context.view_layer.objects.active = body; body.select_set(True)
bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
for o in list(bpy.data.objects):
    if o is not body: bpy.data.objects.remove(o)
body.name = C['nom']
body.data.materials.clear()
corps = bpy.data.materials.new('corps'); body.data.materials.append(corps)

# ---------------------------------------------------------------- mains : on coupe, on remplace par des gants
W = J['LeftHand']; coupe = W.x - C['gant']['coupe']
bm = bmesh.new(); bm.from_mesh(body.data)
bmesh.ops.delete(bm, geom=[v for v in bm.verts if abs(v.co.x) > coupe], context='VERTS')
bm.to_mesh(body.data); bm.free()
T = C['gant']['taille']
V, Q, PW, OS = gant.construire(T, tuple(C['gant']['manche']), C['gant']['recul'])
mats = {n: bpy.data.materials.new(n) for n in ('gant', 'revers')}
mats['gant'].diffuse_color = (.9, .88, .8, 1); mats['revers'].diffuse_color = (.75, .15, .12, 1)
parts = []
for S, sg in (('Left', 1), ('Right', -1)):
    me = bpy.data.meshes.new('gant' + S)
    me.from_pydata([(sg * (W.x + u), W.y + v, W.z + w) for u, v, w in V], [], [q if sg > 0 else q[::-1] for q in Q])
    o = bpy.data.objects.new('gant' + S, me); bpy.context.scene.collection.objects.link(o)
    me.materials.append(mats['gant'])
    for i, ws in PW.items():
        for n, w in ws.items():
            g = o.vertex_groups.get(PRE + S + n) or o.vertex_groups.new(name=PRE + S + n)
            g.add([i], w, 'REPLACE')
    m = o.modifiers.new('lisse', 'SUBSURF'); m.levels = 1
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    bpy.ops.object.modifier_apply(modifier='lisse')
    for p in o.data.polygons: p.use_smooth = True
    parts.append(o)
    # revers du gant : un bourrelet autour du poignet, qui cache la jonction avec l'avant-bras
    a, b = C['gant']['manche']; r = C['gant']['bourrelet']
    bpy.ops.mesh.primitive_torus_add(major_radius=1, minor_radius=r / a, major_segments=20, minor_segments=8)
    t = bpy.context.active_object; t.name = 'revers' + S
    t.rotation_euler = (0, math.pi / 2, 0); t.scale = (b - r * .15, a - r * .15, a * 1.7)      # après rotation : l'axe du tore est x
    t.location = (sg * (W.x - C['gant']['recul'] * T + r * .3), W.y, W.z)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    t.data.materials.append(mats['revers'])
    for p in t.data.polygons: p.use_smooth = True
    t.vertex_groups.new(name=PRE + S + 'ForeArm').add(range(len(t.data.vertices)), 1, 'REPLACE')
    parts.append(t)
    for n, p in OS.items(): J[S + n] = Vector((sg * (W.x + p[0]), W.y + p[1], W.z + p[2]))

# ---------------------------------------------------------------- squelette
for n in [k for k in J if k.startswith('Left') and 'Hand' not in k]: J['Right' + n[4:]] = Vector((-J[n].x, J[n].y, J[n].z))
PARENT = {'Spine': 'Hips', 'Spine1': 'Spine', 'Spine2': 'Spine1', 'Neck': 'Spine2', 'Head': 'Neck', 'HeadTop_End': 'Head'}
for S in ('Left', 'Right'):
    PARENT.update({S + 'Shoulder': 'Spine2', S + 'Arm': S + 'Shoulder', S + 'ForeArm': S + 'Arm', S + 'Hand': S + 'ForeArm',
                   S + 'UpLeg': 'Hips', S + 'Leg': S + 'UpLeg', S + 'Foot': S + 'Leg', S + 'ToeBase': S + 'Foot', S + 'Toe_End': S + 'ToeBase'})
    for f in gant.DOIGTS + ['Thumb']:
        for q in (1, 2, 3, 4): PARENT[f'{S}Hand{f}{q}'] = S + 'Hand' if q == 1 else f'{S}Hand{f}{q - 1}'
    # os de torsion : trois le long du bras (0, 1/3, 2/3 de la rotation), de l'avant-bras (1/3, 2/3, 1) et de la cuisse (0, 1/3, 2/3)
    for seg, nxt in (('Arm', 'ForeArm'), ('ForeArm', 'Hand'), ('UpLeg', 'Leg')):
        for q in (1, 2, 3):
            PARENT[f'{S}{seg}Twist{q}'] = S + seg
            t = (q - 1) / 3 if seg != 'ForeArm' else q / 3
            J[f'{S}{seg}Twist{q}'] = J[S + seg].lerp(J[S + nxt], min(t, .9))
arm = bpy.data.objects.new('Armature', bpy.data.armatures.new('Armature')); bpy.context.scene.collection.objects.link(arm)
bpy.ops.object.select_all(action='DESELECT'); arm.select_set(True); bpy.context.view_layer.objects.active = arm
bpy.ops.object.mode_set(mode='EDIT')
order, todo = ['Hips'], [k for k in J if k != 'Hips']
while todo:
    for k in list(todo):
        if PARENT[k] in order: order.append(k); todo.remove(k)
kids = {}
for k in order[1:]: kids.setdefault(PARENT[k], []).append(k)
for k in order:
    b = arm.data.edit_bones.new(PRE + k); b.head = J[k]
    main_kid = next((c for c in kids.get(k, []) if 'Twist' not in c and (k != 'Hips' or c == 'Spine') and (k != 'Spine2' or c == 'Neck') and ('Hand' not in k or k[-4:] != 'Hand' or 'Middle1' in c)), None)
    d = (J[main_kid] - J[k]) if main_kid else (J[k] - J[PARENT[k]]) if k in PARENT else Vector((0, 0, .1))
    if 'Twist' in k: d = J[PARENT[k].replace('UpLeg', 'Leg').replace('ForeArm', 'Hand') if 'ForeArm' in k or 'UpLeg' in k else PARENT[k].replace('Arm', 'ForeArm')] - J[PARENT[k]]
    b.tail = J[k] + d.normalized() * (.05 if 'Twist' in k or not main_kid else max(.02, d.length))
    if k in PARENT: b.parent = arm.data.edit_bones[PRE + PARENT[k]]
bpy.ops.object.mode_set(mode='OBJECT')

# ---------------------------------------------------------------- poids du corps : chaleur depuis les os, sans les doigts ni les os de torsion
for b in arm.data.bones: b.use_deform = not any(s in b.name for s in ('Hand', 'Twist', '_End')) or b.name.endswith('Hand')
bpy.ops.object.select_all(action='DESELECT'); body.select_set(True); arm.select_set(True); bpy.context.view_layer.objects.active = arm
bpy.ops.object.parent_set(type='ARMATURE_AUTO')
if not body.vertex_groups: raise SystemExit('poids automatiques impossibles sur ce maillage')
bpy.ops.object.select_all(action='DESELECT'); body.select_set(True); bpy.context.view_layer.objects.active = body
bpy.ops.object.mode_set(mode='WEIGHT_PAINT')
bpy.ops.object.vertex_group_smooth(group_select_mode='ALL', factor=.5, repeat=C.get('lissage', 2))
bpy.ops.object.mode_set(mode='OBJECT')

n = len(body.data.vertices)
P = np.array([v.co[:] for v in body.data.vertices])
names = [g.name for g in body.vertex_groups]
Wt = np.zeros((n, len(names)))
for v in body.data.vertices:
    for g in v.groups: Wt[v.index, g.group] = g.weight
col = lambda k: names.index(PRE + k)
def ensure(k):
    global Wt
    if PRE + k not in names: names.append(PRE + k); Wt = np.hstack([Wt, np.zeros((n, 1))])
    return names.index(PRE + k)
# Parties rigides : tout ce qui est au-dessus de la base du crâne suit la tête ; revers et bottes suivent le tibia et le pied.
R = C.get('rigide', {})
def rigide(mask, bone, fondu=None):
    w = np.ones(n) if fondu is None else fondu
    w = w * mask
    c = ensure(bone); Wt[:] = Wt * (1 - w)[:, None]; Wt[:, c] += w
ramp = lambda x, a, b: np.clip((x - a) / (b - a), 0, 1)
if 'tete' in R: rigide(P[:, 2] > R['tete'][0], 'Head', ramp(P[:, 2], R['tete'][0], R['tete'][1]))
for S, sg in (('Left', 1), ('Right', -1)):
    side = P[:, 0] * sg > 0
    if 'revers' in R:   # revers de pantalon : rigide sur le tibia, fondu vers le genou au-dessus
        a, b, c = R['revers']; rigide(side & (P[:, 2] > a) & (P[:, 2] < c), S + 'Leg', 1 - ramp(P[:, 2], b, c))
    if 'botte' in R:    # tige de botte : suit le pied en bas, le tibia en haut
        a, b = R['botte']; m = side & (P[:, 2] < b)
        k = ramp(P[:, 2], a, b); tot = Wt[:, col(S + 'Foot')] + Wt[:, col(S + 'Leg')]
        avant = ramp(-(P[:, 1] - J[S + 'Foot'].y), .02, .07)       # l'avant de la botte (cou-de-pied et bout) reste au pied
        k = k * (1 - avant)
        Wt[m, col(S + 'Leg')] = (tot * k)[m]; Wt[m, col(S + 'Foot')] = (tot * (1 - k))[m]
    # Os de torsion : le poids de l'os se répartit le long du membre en « chapeaux » aux nœuds 0, 1/3, 2/3, 1
    for seg, nxt in (('Arm', 'ForeArm'), ('ForeArm', 'Hand'), ('UpLeg', 'Leg')):
        A, B = np.array(J[S + seg]), np.array(J[S + nxt]); ax = B - A; L = np.linalg.norm(ax); ax /= L
        t = np.clip((P - A) @ ax / L, 0, 1) * 3
        w = Wt[:, col(S + seg)].copy()
        hats = [np.clip(1 - np.abs(t - q), 0, 1) for q in range(4)]
        nodes = [f'{seg}Twist1', f'{seg}Twist2', f'{seg}Twist3', seg] if seg != 'ForeArm' else [seg, f'{seg}Twist1', f'{seg}Twist2', f'{seg}Twist3']
        Wt[:, col(S + seg)] = 0
        for h, nm in zip(hats, nodes):
            c = ensure(S + nm); Wt[:, c] += w * h
# quatre influences au plus, somme = 1
idx = np.argsort(-Wt, axis=1)[:, 4:]
np.put_along_axis(Wt, idx, 0, axis=1)
Wt /= Wt.sum(1, keepdims=True)
body.vertex_groups.clear()
for k, nm in enumerate(names):
    g = body.vertex_groups.new(name=nm)
    for i in np.nonzero(Wt[:, k] > 1e-4)[0]: g.add([int(i)], float(Wt[i, k]), 'REPLACE')

# ---------------------------------------------------------------- gants : mêmes os, manche et revers sur le dernier os de torsion de l'avant-bras
for o in parts:
    for g in o.vertex_groups:
        if g.name.endswith('ForeArm'): g.name = g.name + 'Twist3'
bpy.ops.object.select_all(action='DESELECT')
for o in parts: o.select_set(True)
body.select_set(True); bpy.context.view_layer.objects.active = body
bpy.ops.object.join()
for p in body.data.polygons: p.use_smooth = True
for b in arm.data.bones: b.use_deform = True
tris = sum(len(p.vertices) - 2 for p in body.data.polygons)
print(f'{C["nom"]} : {len(body.data.vertices)} sommets, {tris} triangles, {len(arm.data.bones)} os')
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=dst, export_format='GLB', export_yup=True, export_animations=False, export_skins=True, export_all_influences=False, export_apply=False)
