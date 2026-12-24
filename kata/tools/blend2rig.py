"""Kata : prépare un personnage d'origine du jeu (art/blender/<nom>.blend) pour l'animation.
   python3 kata/tools/blend2rig.py art/blender/echo.blend kata/rigs/echo.glb

 - garde le maillage, l'atlas de couleur et l'armature d'origine (pose de repos) ;
 - renomme les os aux noms humanoïdes standard (Hips, Spine, LeftArm…) ;
 - ajoute de vrais os de doigts : chaque doigt est déjà un maillage séparé, on lui donne
   trois phalanges articulées (il était jusque-là soudé au poignet, donc impossible à fermer) ;
 - réunit tout en un seul maillage et exporte en GLB."""
import sys, bpy, numpy as np
from mathutils import Vector

src, dst = sys.argv[-2], sys.argv[-1]
bpy.ops.wm.open_mainfile(filepath=src)
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
arm.data.pose_position = 'REST'
arm.animation_data_clear()
meshes = [o for o in bpy.data.objects if o.type == 'MESH']

NAMES = {'pelvis': 'Hips', 'spine_01': 'Spine', 'spine_02': 'Spine1', 'chest': 'Spine2', 'neck': 'Neck', 'head': 'Head', 'hood_apex': 'HeadTop_End', 'eye_level': 'Eye'}
for s, S in (('L', 'Left'), ('R', 'Right')):
    NAMES.update({f'clavicle_{s}': S + 'Shoulder', f'shoulder_{s}': S + 'Arm', f'elbow_{s}': S + 'ForeArm', f'wrist_{s}': S + 'Hand', f'hand_tip_{s}': S + 'Hand_End',
                  f'hip_{s}': S + 'UpLeg', f'knee_{s}': S + 'Leg', f'ankle_{s}': S + 'Foot', f'toe_{s}': S + 'ToeBase', f'heel_{s}': S + 'Heel'})

# --- Mesure des doigts (dans le repère monde, armature à l'identité)
def finger_axis(o):
    P = np.array([o.matrix_world @ v.co for v in o.data.vertices])
    c = P.mean(0)
    _, _, vt = np.linalg.svd(P - c)
    return P, c, vt[0]

plan = []   # (objet, os parent, noms, points d'articulation, t de chaque sommet, bornes)
for s, S in (('L', 'Left'), ('R', 'Right')):
    wrist = arm.data.bones[f'wrist_{s}']
    w = np.array(arm.matrix_world @ wrist.head_local)
    fingers = [o for o in meshes if (' Doigt ' in o.name or 'Pouce' in o.name) and f'wrist_{s}' in o.vertex_groups]
    info = {}
    for o in fingers:
        P, c, ax = finger_axis(o)
        t = (P - c) @ ax
        if np.linalg.norm(c + ax * t.min() - w) > np.linalg.norm(c + ax * t.max() - w): ax, t = -ax, -t
        info[o.name] = (o, P, c, ax, t)
    thumb = next(v for k, v in info.items() if 'Pouce' in k)
    tb = thumb[2] + thumb[3] * thumb[4].min()
    others = sorted((v for k, v in info.items() if 'Pouce' not in k), key=lambda v: np.linalg.norm(v[2] + v[3] * v[4].min() - tb))
    for name, (o, P, c, ax, t), cuts in [('Thumb', thumb, (0, .38, .70, 1))] + [(n, v, (0, .44, .72, 1)) for n, v in zip(('Index', 'Middle', 'Ring', 'Pinky'), others)]:
        lo, hi = t.min(), t.max(); L = hi - lo
        pts = []
        for k in cuts:
            tk = lo + k * L
            near = np.abs(t - tk) < .09 * L
            mid = P[near].mean(0) if near.sum() >= 4 else c + ax * tk
            pts.append(c + ax * tk + (mid - (c + ax * ((t[near].mean() if near.sum() >= 4 else tk)))) * .85)
        plan.append((o, f'wrist_{s}', [f'{S}Hand{name}{i}' for i in (1, 2, 3, 4)], pts, (t - lo) / L, cuts))

# --- Os des doigts
bpy.context.view_layer.objects.active = arm
bpy.ops.object.mode_set(mode='EDIT')
eb = arm.data.edit_bones
inv = arm.matrix_world.inverted()
for o, parent, names, pts, _, _ in plan:
    prev = eb[parent]
    for i in range(4):
        b = eb.new(names[i])
        b.head = inv @ Vector(pts[i]) if i < 3 else inv @ Vector(pts[3])
        b.tail = inv @ Vector(pts[i + 1]) if i < 3 else inv @ Vector(pts[3] + (pts[3] - pts[2]) / max(1e-6, np.linalg.norm(pts[3] - pts[2])) * .012)
        b.parent = prev; b.use_connect = False; b.use_deform = i < 3
        prev = b
for s in ('L', 'R'):   # bout de pied, pour les appuis
    toe = eb[f'toe_{s}']
    e = eb.new(('Left' if s == 'L' else 'Right') + 'Toe_End'); e.head = toe.tail; e.tail = toe.tail + (toe.tail - toe.head); e.parent = toe; e.use_deform = False
bpy.ops.object.mode_set(mode='OBJECT')

# --- Poids des phalanges : fondu doux autour de chaque articulation
for o, parent, names, _, tn, cuts in plan:
    for g in list(o.vertex_groups): o.vertex_groups.remove(g)
    groups = [o.vertex_groups.new(name=n) for n in names[:3]]
    band = .07
    for vi, t in enumerate(tn):
        wts = [0., 0., 0.]
        seg = 0 if t < cuts[1] else 1 if t < cuts[2] else 2
        wts[seg] = 1.
        for j in (1, 2):
            d = (t - cuts[j]) / band
            if -1 < d < 1:
                a = .5 + .5 * d          # 0 → phalange d'avant, 1 → phalange d'après
                a = a * a * (3 - 2 * a)
                wts = [0., 0., 0.]; wts[j - 1] = 1 - a; wts[j] = a
        for g, wv in zip(groups, wts):
            if wv > 1e-4: g.add([vi], wv, 'REPLACE')

for b in arm.data.bones:
    if b.name in NAMES: b.name = NAMES[b.name]

# --- Un seul maillage, une seule matière (atlas de couleur)
atlas = next((i for i in bpy.data.images if 'Atlas' in i.name), None)
mat = bpy.data.materials.new('Kata')
mat.use_nodes = True
bsdf = next(n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
if atlas:
    tex = mat.node_tree.nodes.new('ShaderNodeTexImage'); tex.image = atlas
    mat.node_tree.links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
bsdf.inputs['Roughness'].default_value = .75
bpy.ops.object.select_all(action='DESELECT')
for o in meshes:
    o.data.materials.clear(); o.data.materials.append(mat)
    o.select_set(True)
bpy.context.view_layer.objects.active = meshes[0]
bpy.ops.object.join()
body = bpy.context.view_layer.objects.active
body.name = 'Corps'
for o in list(bpy.data.objects):
    if o.type not in ('MESH', 'ARMATURE'): bpy.data.objects.remove(o)
bpy.ops.export_scene.gltf(filepath=dst, export_format='GLB', export_animations=False, export_yup=True, export_skins=True, export_def_bones=False, export_image_format='JPEG', export_jpeg_quality=85, export_all_influences=False)
print(f'RIG : {dst} ({len(arm.data.bones)} os, {len(body.data.vertices)} sommets)')
