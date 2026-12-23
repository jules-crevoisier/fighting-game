"""Détache les pans d'une ceinture du pantalon, après meches.py.
Chaque pan reçoit sa propre chaîne d'os, les morceaux de tissu rouge restés collés aux cuisses sont retirés,
et une doublure de pantalon bouche les trous qu'ils cachaient.
python -I ceinture.py rig.glb couleur.png sortie.glb"""
import json, struct, sys
import cv2, numpy as np
from scipy.interpolate import RegularGridInterpolator, griddata
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree

brut = open(sys.argv[1], 'rb').read()
n = struct.unpack('<I', brut[12:16])[0]
doc, bin_ = json.loads(brut[20:20 + n]), brut[28 + n:]
T = {5126: '<f4', 5125: '<u4', 5123: '<u2', 5121: 'u1'}
C = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}


def lire(i):
    a = doc['accessors'][i]
    v = doc['bufferViews'][a['bufferView']]
    c, d = C[a['type']], np.dtype(T[a['componentType']])
    assert v.get('byteStride', c * d.itemsize) == c * d.itemsize
    return np.frombuffer(bin_, d, a['count'] * c, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, c).copy()


def ecrire(i, x):
    """Remplace le contenu d'un accesseur, rangé à la fin du fichier."""
    global bin_
    bin_ += b'\0' * (-len(bin_) % 4)
    a = doc['accessors'][i]
    v = {k: w for k, w in doc['bufferViews'][a['bufferView']].items() if k == 'target'}
    d = x.astype(T[a['componentType']]).tobytes()
    doc['bufferViews'].append({'buffer': 0, 'byteOffset': len(bin_), 'byteLength': len(d), **v})
    a.update(bufferView=len(doc['bufferViews']) - 1, count=x.size // C[a['type']], byteOffset=0)
    if 'min' in a:
        a.update(min=x.min(0).tolist(), max=x.max(0).tolist())
    bin_ += d


prim = next(m for m in doc['meshes'] if 'JOINTS_0' in m['primitives'][0]['attributes'])['primitives'][0]
A, peau = prim['attributes'], doc['skins'][0]
V, N, UV, J, W = (lire(A[k]) for k in ('POSITION', 'NORMAL', 'TEXCOORD_0', 'JOINTS_0', 'WEIGHTS_0'))
F, IBM = lire(prim['indices']).reshape(-1, 3).astype(int), lire(peau['inverseBindMatrices'])
noms = [doc['nodes'][k]['name'].replace('mixamorig:', '') for k in peau['joints']]
pans = [i for i, o in enumerate(noms) if o.startswith('Pan')]
q = (W * np.isin(J, pans)).sum(1)

im = cv2.imread(sys.argv[2])
h, l = im.shape[:2]


def couleur(uv):
    return im[np.clip((uv[:, 1] * h).astype(int), 0, h - 1), np.clip((uv[:, 0] * l).astype(int), 0, l - 1)].astype(int)


# 1. Le rouge collé au pantalon, sous la ceinture, disparaît.
b, g, r = couleur(UV[F].mean(1)).T
rouge = (r - g > 22) & (r - b > 15) & (g < .62 * r)
centre, haut = V[F].mean(1), V[q > .9][:, 1].max()
pan = q[F].mean(1) > .5
reste = rouge & ~pan & (centre[:, 1] < haut - .02) & (centre[:, 1] > .5) & (centre[:, 2] > 0) & (abs(centre[:, 0]) < .2)
F = F[~reste & (np.linalg.norm(np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]), axis=1) > 0)]

# 2. Doublure : la surface du pantalon prolongée derrière les pans, trois millimètres en retrait.
x0, x1 = V[q > .5][:, 0].min() - .05, V[q > .5][:, 0].max() + .05
y0, y1 = .66, haut + .01
propre = np.zeros(len(V), bool)
propre[np.unique(F[q[F].max(1) < .01])] = True
b, g, r = couleur(UV).T
propre &= (N[:, 2] > .25) & (V[:, 2] > .02) & (r - g < 22) & (V[:, 1] > y0 - .06) & (V[:, 1] < y1 + .06) & (abs(V[:, 0]) < .24)
nx, ny = 36, 48
X, Y = np.meshgrid(np.linspace(x0, x1, nx), np.linspace(y0, y1, ny))
Z = griddata(V[propre][:, :2], V[propre][:, 2], (X, Y), 'linear')
Z = np.where(np.isnan(Z), griddata(V[propre][:, :2], V[propre][:, 2], (X, Y), 'nearest'), Z)
G = gaussian_filter(Z, 1.2)
# Ce qui dépasse encore devant cette surface est un bout de soudure entre le pan et le pantalon.
fond = RegularGridInterpolator((Y[:, 0], X[0]), G, bounds_error=False, fill_value=9)
centre, face = V[F].mean(1), np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])[:, 2]
ecart = centre[:, 2] - fond(centre[:, 1::-1])
bout = (q[F].mean(1) <= .5) & (centre[:, 1] < haut - .06) & (abs(centre[:, 0]) < .14) & (centre[:, 2] > 0) & ((ecart > .016) | (ecart > -.012) & (face < 0))
F = F[~bout]
Z = np.minimum(Z, G) - .003
D = np.stack([X, Y, Z], -1).reshape(-1, 3)
dy, dx = np.gradient(G, Y[:, 0], X[0])
Nd = np.stack([-dx, -dy, np.ones_like(G)], -1).reshape(-1, 3)
Nd /= np.linalg.norm(Nd, axis=1)[:, None]
# Couleur : un point sombre et uni du pantalon. Poids : ceux du tissu voisin.
unis = cv2.blur(im, (41, 41)).astype(int)
cand = np.nonzero(propre)[0]
px = unis[np.clip((UV[cand, 1] * h).astype(int), 0, h - 1), np.clip((UV[cand, 0] * l).astype(int), 0, l - 1)]
teinte = UV[cand[np.argmin(abs(px - np.median(px, 0)).sum(1))]]
tout = np.zeros((len(V), len(noms)))
np.add.at(tout, (np.repeat(np.arange(len(V)), 4), J.ravel().astype(int)), W.ravel())
d, i = cKDTree(V[cand]).query(D, 16)
p = 1 / (d + .01) ** 2
P = (tout[cand][i] * p[..., None]).sum(1) / p.sum(1)[:, None]
o = np.argsort(-P, 1)[:, :4]
w = np.take_along_axis(P, o, 1)
w /= w.sum(1, keepdims=True)
k = np.arange(nx * ny).reshape(ny, nx) + len(V)
a_, b_, c_, d_ = k[:-1, :-1].ravel(), k[:-1, 1:].ravel(), k[1:, 1:].ravel(), k[1:, :-1].ravel()
F = np.r_[F, np.stack([a_, b_, c_], 1), np.stack([a_, c_, d_], 1)]

# 3. Le pan de gauche garde la chaîne d'origine, celui de droite en reçoit une copie.
milieu = -.01
copie, parent = {}, None
for i in pans:
    s = dict(doc['nodes'][peau['joints'][i]])
    vieux = peau['joints'][i]
    s['name'] = s['name'].replace('Pan', 'PanB')
    s.pop('children', None)
    doc['nodes'].append(s)
    neuf = len(doc['nodes']) - 1
    pere = next(x for x in doc['nodes'] if vieux in x.get('children', [])) if parent is None else doc['nodes'][parent]
    pere.setdefault('children', []).append(neuf)
    parent = neuf
    copie[i] = len(peau['joints'])
    peau['joints'].append(neuf)
    IBM = np.r_[IBM, IBM[[i]]]
droite = V[:, 0] > milieu
for i, j in copie.items():
    J[droite[:, None] & (J == i)] = j

ecrire(A['POSITION'], np.r_[V, D])
ecrire(A['NORMAL'], np.r_[N, Nd])
ecrire(A['TEXCOORD_0'], np.r_[UV, np.repeat(teinte[None], len(D), 0)])
ecrire(A['JOINTS_0'], np.r_[J, o])
ecrire(A['WEIGHTS_0'], np.r_[W, w])
ecrire(prim['indices'], F.reshape(-1, 1))
ecrire(peau['inverseBindMatrices'], IBM)
bin_ += b'\0' * (-len(bin_) % 4)
doc['buffers'][0]['byteLength'] = len(bin_)
t = json.dumps(doc, separators=(',', ':')).encode()
t += b' ' * (-len(t) % 4)
open(sys.argv[3], 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(t) + len(bin_)) + struct.pack('<I4s', len(t), b'JSON') + t + struct.pack('<I4s', len(bin_), b'BIN\0') + bin_)
print('rouge retiré :', int(reste.sum()), 'bouts de soudure :', int(bout.sum()), 'triangles ; doublure :', len(D), 'points')
