"""Sépare les cheveux du vêtement dans les poids d'un rig, d'après la couleur peinte.
Un point de la veste qui suit la queue de cheval étire le tissu ; une mèche qui suit la tête casse la queue.
python -I meches.py rig.glb couleur.png sortie.glb [Queue|Pan]
Queue : cheveux bruns. Pan : pans d'une ceinture rouge, devant un pantalon."""
import json, struct, sys
import cv2, numpy as np
from scipy.sparse import coo_matrix
from scipy.spatial import cKDTree

famille = sys.argv[4] if len(sys.argv) > 4 else 'Queue'
brut = bytearray(open(sys.argv[1], 'rb').read())
n = struct.unpack('<I', brut[12:16])[0]
doc = json.loads(brut[20:20 + n])
T = {5126: '<f4', 5125: '<u4', 5123: '<u2', 5121: 'u1'}
C = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}


def lire(i):
    """Vue directe sur les données : écrire dedans modifie le fichier."""
    a = doc['accessors'][i]
    v = doc['bufferViews'][a['bufferView']]
    c = C[a['type']]
    d = np.dtype(T[a['componentType']])
    assert v.get('byteStride', c * d.itemsize) == c * d.itemsize
    o = 28 + n + v.get('byteOffset', 0) + a.get('byteOffset', 0)
    return np.frombuffer(memoryview(brut), d, a['count'] * c, o).reshape(-1, c)


prim = next(m for m in doc['meshes'] if 'JOINTS_0' in m['primitives'][0]['attributes'])['primitives'][0]
A = prim['attributes']
V, UV, J, W, F = (lire(A['POSITION']), lire(A['TEXCOORD_0']), lire(A['JOINTS_0']), lire(A['WEIGHTS_0']), lire(prim['indices']).reshape(-1, 3).astype(int))
assert W.dtype == np.float32
os_ = [doc['nodes'][k]['name'].replace('mixamorig:', '') for k in doc['skins'][0]['joints']]
queue = np.array([o.startswith(famille) for o in os_])

# Poids complets, un point par position : les coutures de texture restent fermées.
_, k = np.unique(np.round(V * 2e4).astype(int), axis=0, return_inverse=True)
k = k.ravel()
N = k.max() + 1
P = np.zeros((N, 3))
P[k] = V
D = np.zeros((N, len(os_)))
tout = np.zeros((len(V), len(os_)))
np.add.at(tout, (np.repeat(np.arange(len(V)), 4), J.ravel().astype(int)), W.ravel())
D[k] = tout

im = cv2.imread(sys.argv[2])
c = UV[F].mean(1)
bgr = im[np.clip((c[:, 1] * im.shape[0]).astype(int), 0, im.shape[0] - 1), np.clip((c[:, 0] * im.shape[1]).astype(int), 0, im.shape[1] - 1)].astype(int)
b, g, r = bgr.T
brun = ((r - b > 5) & (r - g > 5) & (r < 130) & (g > .52 * r)).astype(float)
f = k[F]
inc = coo_matrix((np.ones(f.size), (f.ravel(), np.repeat(np.arange(len(f)), 3))), shape=(N, len(f))).tocsr()
deg = np.asarray(inc.sum(1)).ravel()
rouge = ((r - g > 22) & (r - b > 15) & (g < 80)).astype(float)
h = brun if famille == 'Queue' else rouge
for _ in range(4):
    h = .5 * h + .5 * (inc @ h / deg)[f].mean(1)
cheveu = inc @ h / deg > .5
q = D[:, queue].sum(1)
chignon = P[q > .5][:, 1].max()  # sommet de la queue

# 1. Le vêtement ne suit jamais la queue : il reprend les poids du tissu voisin.
bas = P[:, 1] < chignon - (.16 if famille == 'Queue' else 0)
mal = ~cheveu & (q > 0) & bas
bon = ~cheveu & (q == 0) & bas
d, i = cKDTree(P[bon]).query(P[mal], 12)
p = 1 / (d + .004) ** 2
D[mal] = (D[bon][i] * p[..., None]).sum(1) / p.sum(1)[:, None]

meche, racine = [], np.zeros(0)
if famille == 'Queue':
    # 2. Les mèches de la queue restées sur la tête rejoignent leurs voisines.
    crane = P[cheveu & (q == 0) & (P[:, 2] > -.02)]
    reste = np.nonzero(cheveu & (q <= .5) & (P[:, 1] > chignon - .30))[0]
    vraie = np.nonzero(cheveu & (q > .5))[0]
    centre = np.array([0, crane[:, 1].max() - .12, .02])
    dehors = np.linalg.norm(P[reste] - centre, axis=1) > .135
    meche = reste[dehors & (P[reste][:, 2] < centre[2] - .02)]
    d, i = cKDTree(P[vraie]).query(P[meche], 12)
    p = 1 / (d + .004) ** 2
    D[meche] = (D[vraie][i] * p[..., None]).sum(1) / p.sum(1)[:, None]

    # 3. À la racine, le passage de la tête à la queue est adouci.
    arc = coo_matrix((np.ones(f.size * 2), (np.r_[f[:, 0], f[:, 1], f[:, 2], f[:, 1], f[:, 2], f[:, 0]], np.r_[f[:, 1], f[:, 2], f[:, 0], f[:, 0], f[:, 1], f[:, 2]])), shape=(N, N)).tocsr()
    da = np.asarray(arc.sum(1)).ravel()[:, None]
    racine = (P[:, 1] > chignon - .16) & (np.asarray(arc @ D[:, queue].sum(1)) > 0)
    for _ in range(6):
        D[racine] = (.5 * D + .5 * (arc @ D / da))[racine]

D /= D.sum(1, keepdims=True)
o = np.argsort(-D, 1)[:, :4]
w = np.take_along_axis(D, o, 1)
w /= w.sum(1, keepdims=True)
W[:] = w[k]
J[:] = o[k]
# 4. Là où le modèle a soudé le pan au vêtement derrière lui, la soudure est coupée (cachée par le pan).
q = D[:, queue].sum(1)
Q = q[f]
coupe = (Q.max(1) > .6) & (Q.min(1) < .15) & (P[f][:, :, 1].mean(1) < P[q > .5][:, 1].max() - .07)
if famille == 'Pan':
    I = lire(prim['indices']).reshape(-1, 3)
    I[coupe] = I[coupe][:, :1]
    print('soudures coupées :', int(coupe.sum()))
open(sys.argv[3], 'wb').write(brut)
print('vêtement rendu au corps :', int(mal.sum()), ' mèches rendues à la queue :', len(meche), ' racine adoucie :', int(racine.sum()))
