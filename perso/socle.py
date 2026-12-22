"""Le socle commun du personnage : corps, squelette et poids.

Part du corps féminin « Human Base Meshes » de Blender Studio (CC0, Dan Ulrich),
lui donne nos proportions, place les articulations sur les limites de phalanges
et de segments du maillage, et calcule les poids. Tout reste en pose A : c'est la
pose dans laquelle on modèle. Repère Blender : x = gauche du perso, -y = devant, z = haut.

  python3 perso/socle.py <human_base_meshes_bundle.blend> <drisse-rig.glb>   ->  perso/socle.npz
"""
import json, struct, sys
import numpy as np
import bpy

blend, rig = sys.argv[1:3]
bpy.ops.wm.open_mainfile(filepath=blend)
corps = bpy.data.objects['GEO-body_female_realistic']
me = corps.data
V = np.array([v.co for v in me.vertices])
F = [tuple(p.vertices) for p in me.polygons]
FS = np.zeros(len(F), int)
me.attributes['.sculpt_face_set'].data.foreach_get('value', FS)
yeux = []
for c in ('L', 'R'):
    o = bpy.data.objects['GEO-body_female_realistic.eye.' + c]
    m = np.array(o.matrix_local)
    p = np.array([v.co for v in o.data.vertices]) @ m[:3, :3].T + m[:3, 3]
    yeux.append((p.min(0) + p.max(0)) / 2)

def bord(a, b):
    """Centre de la boucle commune à deux groupes de faces."""
    s = [set(v for i in np.where(np.isin(FS, k))[0] for v in F[i]) for k in (a, b)]
    p = V[list(s[0] & s[1])]
    return (p.min(0) + p.max(0)) / 2
def bout(k):
    p = V[list(set(v for i in np.where(FS == k)[0] for v in F[i]))]
    return p.mean(0)

J = {}
J['Hips'] = np.array([0, .0, .93]); J['Spine'] = np.array([0, .005, 1.0]); J['Spine1'] = np.array([0, .0, 1.09])
J['Spine2'] = np.array([0, .005, 1.18]); J['Neck'] = np.array([0, .018, 1.375]); J['Head'] = np.array([0, -.012, 1.452]); J['HeadTop_End'] = np.array([0, -.012, 1.641])
J['LeftShoulder'] = np.array([.02, -.015, 1.335]); J['LeftArm'] = np.array([.139, .012, 1.312])
J['LeftForeArm'] = bord([21], [12]) + [0, .006, 0]; J['LeftHand'] = bord([12], [9])
J['LeftUpLeg'] = np.array([.083, .0, .875]); J['LeftLeg'] = bord([24], [15]) + [0, .004, 0]
J['LeftFoot'] = bord([15], [14]); J['LeftFoot'][2] = .075
J['LeftToeBase'] = np.array([.155, -.075, .018]); J['LeftToe_End'] = np.array([.165, -.145, .012])
for n, (a, b, c, d) in dict(Pinky=(64, 65, 66, 67), Ring=(68, 69, 70, 71), Middle=(72, 73, 74, 75), Index=(76, 77, 78, 79), Thumb=(80, 81, 82, 83)).items():
    J['LeftHand' + n + '1'], J['LeftHand' + n + '2'] = bord([9], [a]), bord([a], [b])
    J['LeftHand' + n + '3'], J['LeftHand' + n + '4'] = bord([b], [c]), bout(d)
    if n != 'Thumb':   # l'articulation est dans la paume, en amont du pli des doigts
        J['LeftHand' + n + '1'] += (J['LeftHand'] - J['LeftHand' + n + '1']) * .17
for k in [k for k in J if k.startswith('Left')]:
    J['Right' + k[4:]] = J[k] * [-1, 1, 1]

# ── Hiérarchie : celle du squelette qui porte déjà nos gestes ─────────────
b = open(rig, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; g = json.loads(b[20:20 + n])
noms, parent = [], {}
def descendre(i, p):
    x = g['nodes'][i]['name']
    if x.startswith('mixamorig:'):
        x = x[10:]; noms.append(x); parent[x] = p
        p = x
    for c in g['nodes'][i].get('children', []): descendre(c, p)
for r in g['scenes'][0]['nodes']: descendre(r, None)
R0 = {}
def quat(q):
    x, y, z, w = q
    return np.array([[1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)], [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)], [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)]])
loc = {x['name'][10:]: (np.array(x.get('translation', [0, 0, 0]), float), x.get('rotation', [0, 0, 0, 1])) for x in g['nodes'] if x['name'].startswith('mixamorig:')}
for k in noms: R0[k] = (R0[parent[k]] if parent[k] else np.eye(3)) @ quat(loc[k][1])
suite = {k: next((c for c in noms if parent[c] == k and 'Twist' not in c and np.linalg.norm(loc[c][0][[0, 2]]) < .02 * 1.5), None) for k in noms}
suite['Hips'] = 'Spine'; suite['Spine2'] = 'Neck'
for c in ('Left', 'Right'): suite[c + 'Hand'] = c + 'HandMiddle1'

# ── Proportions : un peu plus de jambe, de main et de tête, taille fine ───
ECH = dict(UpLeg=1.1, Leg=1.12, Foot=1.1, ToeBase=1.1, Hand=1.17, Arm=1.0, ForeArm=1.03, Shoulder=1.06, Hips=1.0, Spine=1.0, Spine1=.99, Spine2=1.0, Neck=1.12, Head=1.1)
def famille(k):
    k = k.replace('Left', '').replace('Right', '')
    if 'Twist' in k: k = k[:-6]
    return 'Hand' if k.startswith('Hand') else 'ToeBase' if k.startswith('Toe') else 'Head' if k == 'HeadTop_End' else k
N = {'Hips': J['Hips'].copy()}
for k in noms:
    p = parent[k]
    if p is None or 'Twist' in k: continue
    N[k] = N[p] + (J[k] - J[p]) * ECH[famille(p)]

# ── Poids par diffusion depuis les os (Blender), en pose A ────────────────
arm = bpy.data.armatures.new('a'); ao = bpy.data.objects.new('a', arm); bpy.context.scene.collection.objects.link(ao)
m2 = bpy.data.meshes.new('m'); m2.from_pydata(V.tolist(), [], F); mo = bpy.data.objects.new('m', m2); bpy.context.scene.collection.objects.link(mo)
bpy.context.view_layer.objects.active = ao; bpy.ops.object.mode_set(mode='EDIT')
for k in noms:
    if 'Twist' in k or k.endswith('_End') or k[-1] == '4' or suite[k] is None: continue
    e = arm.edit_bones.new(k); e.head = J[k]; e.tail = J[suite[k]]
bpy.ops.object.mode_set(mode='OBJECT')
bpy.ops.object.select_all(action='DESELECT'); mo.select_set(True); ao.select_set(True); bpy.context.view_layer.objects.active = ao
bpy.ops.object.parent_set(type='ARMATURE_AUTO')
W = np.zeros((len(V), len(noms)))
for v in m2.vertices:
    for x in v.groups: W[v.index, noms.index(mo.vertex_groups[x.group].name)] = x.weight
tete = (V[:, 2] > 1.40) & (np.abs(V[:, 0]) < .1)
W[tete & (V[:, 2] > 1.47)] = 0; W[tete & (V[:, 2] > 1.47), noms.index('Head')] = 1
W /= np.maximum(W.sum(1, keepdims=True), 1e-9)
vides = np.where(W.sum(1) < .5)[0]
print('sommets', len(V), 'sans poids', len(vides))

# ── Mise aux proportions : chaque segment s'étire autour de son os ────────
P = np.zeros_like(V)
for i, k in enumerate(noms):
    w = W[:, i]
    if not w.any(): continue
    e = ECH[famille(k)]; ep = {'Head': 1.1, 'Hand': 1.17, 'Foot': 1.1, 'ToeBase': 1.1, 'Neck': 1.0, 'Shoulder': 1.03, 'Arm': 1.05, 'ForeArm': 1.08, 'UpLeg': 1.04, 'Leg': 1.05, 'Spine1': .96, 'Spine': .98}.get(famille(k), 1.0)
    ax = J[suite[k]] - J[k] if suite[k] else np.array([0, 0, 1.]); ax = ax / np.linalg.norm(ax)
    d = V - J[k]; l = d @ ax
    P += w[:, None] * (N[k] + np.outer(l * e, ax) + (d - np.outer(l, ax)) * ep)
Y = [N['Head'] + (y - J['Head']) * 1.1 for y in yeux]
sol = P[:, 2].min(); P[:, 2] -= sol
for k in N: N[k] = N[k] - [0, 0, sol]
Y = [y - [0, 0, sol] for y in Y]

# ── Repères des os en pose A : le repère du repos en T, tourné au plus court ─
C = np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0.]])          # three (y haut) -> Blender (z haut)
def court(a, b):
    a, b = a / np.linalg.norm(a), b / np.linalg.norm(b); v = np.cross(a, b); c = a @ b
    K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + K + K @ K / (1 + c)
D, RA = {}, {}
for k in noms:
    p = parent[k]; base = D[p] if p else np.eye(3); t = C @ R0[k]
    if 'Twist' in k:
        seg = k[:-6]; D[k] = D[seg]; i = int(k[-1]) - 1; f = suite[seg]
        r = np.linalg.norm(loc[k][0]) / np.linalg.norm(loc[f][0]); N[k] = N[seg] + (N[f] - N[seg]) * r
    elif k.endswith('Hand'):
        c = k[:-4]; ref = lambda M: np.column_stack(rep(M))
        def rep(q):
            y = q[c + 'HandMiddle1'] - q[k]; y = y / np.linalg.norm(y); x = q[c + 'HandIndex1'] - q[c + 'HandPinky1']; x = x - y * (x @ y); x /= np.linalg.norm(x); return x, y, np.cross(x, y)
        q0 = {k: np.zeros(3)}
        for f in ('Middle1', 'Index1', 'Pinky1'): q0[c + 'Hand' + f] = t @ loc[c + 'Hand' + f][0]
        D[k] = np.column_stack(rep(N)) @ np.column_stack(rep(q0)).T
    elif suite[k] and k not in ('Hips', 'Spine2'):
        D[k] = court(base @ t @ (loc[suite[k]][0]), N[suite[k]] - N[k]) @ base
    else: D[k] = base
    RA[k] = D[k] @ t

# ── Squelette au repos en T, avec nos longueurs : c'est lui qui joue les gestes ─
T0 = {}
for k in noms:
    p = parent[k]
    T0[k] = C.T @ N[k] if p is None else RA[p].T @ (N[k] - N[p])
np.savez_compressed('perso/socle.npz', V=P, F=np.array([f if len(f) == 4 else f + (f[-1],) for f in F]), FS=FS, W=W, noms=np.array(noms), parent=np.array([parent[k] or '' for k in noms]),
    J=np.array([N[k] for k in noms]), RA=np.array([RA[k] for k in noms]), T0=np.array([T0[k] for k in noms]), Q0=np.array([loc[k][1] for k in noms]), yeux=np.array(Y))
print('taille', P[:, 2].max().round(3), 'yeux', Y[0].round(4), {k: N[k].round(3).tolist() for k in ('Hips', 'Neck', 'Head', 'HeadTop_End', 'LeftArm', 'LeftForeArm', 'LeftHand', 'LeftUpLeg', 'LeftLeg', 'LeftFoot')})
