"""Étoffe un corps trop mince sans toucher au squelette ni aux poids : les clips restent valables.
La peau s'écarte de l'axe de chaque membre et de la colonne ; tête, mains et pieds ne changent pas.
python -I etoffer.py rig.glb sortie.glb [force]"""
import json, struct, sys
import numpy as np
from scipy.spatial import cKDTree

brut = open(sys.argv[1], 'rb').read()
force = float(sys.argv[3]) if len(sys.argv) > 3 else 1
n = struct.unpack('<I', brut[12:16])[0]
doc, bin_ = json.loads(brut[20:20 + n]), bytearray(brut[28 + n:])
T = {5126: '<f4', 5125: '<u4', 5123: '<u2', 5121: 'u1'}
C = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}


def ou(i):
    a = doc['accessors'][i]
    v = doc['bufferViews'][a['bufferView']]
    assert v.get('byteStride', C[a['type']] * np.dtype(T[a['componentType']]).itemsize) == C[a['type']] * np.dtype(T[a['componentType']]).itemsize
    return a, v.get('byteOffset', 0) + a.get('byteOffset', 0)


def lire(i):
    a, o = ou(i)
    c = C[a['type']]
    return np.frombuffer(bytes(bin_), T[a['componentType']], a['count'] * c, o).reshape(-1, c).copy()


def ecrire(i, x):
    a, o = ou(i)
    d = x.astype(T[a['componentType']]).tobytes()
    bin_[o:o + len(d)] = d
    if 'min' in a:
        a.update(min=x.min(0).astype(float).tolist(), max=x.max(0).astype(float).tolist())


prim = next(m for m in doc['meshes'] if 'JOINTS_0' in m['primitives'][0]['attributes'])['primitives'][0]
A, peau = prim['attributes'], doc['skins'][0]
V, N, J, W = (lire(A[k]).astype(float) for k in ('POSITION', 'NORMAL', 'JOINTS_0', 'WEIGHTS_0'))
J, F = J.astype(int), lire(prim['indices']).reshape(-1, 3).astype(int)
noms = [doc['nodes'][k]['name'].replace('mixamorig:', '') for k in peau['joints']]
os_ = np.linalg.inv(lire(peau['inverseBindMatrices']).astype(float).reshape(-1, 4, 4).transpose(0, 2, 1))[:, :3, 3]
P = dict(zip(noms, os_))


def part(*prefixes):
    return (W * np.isin(J, [i for i, o in enumerate(noms) if o.startswith(prefixes)])).sum(1)


# Épaississement le long de chaque membre, de l'articulation du haut (0) à celle du bas (1).
MEMBRES = [
    ('UpLeg', 'Leg', [0, .2, .45, .75, 1], [1.08, 1.18, 1.26, 1.28, 1.24], .55),
    ('Leg', 'Foot', [0, .25, .5, .8, 1], [1.24, 1.34, 1.32, 1.20, 1.12], .8),
    ('Arm', 'ForeArm', [0, .25, .5, .8, 1], [1.24, 1.34, 1.34, 1.28, 1.24], .8),
    ('ForeArm', 'Hand', [0, .3, .6, 1], [1.24, 1.34, 1.24, 1.06], 1),
]
D = np.zeros_like(V)
for cote, sens in (('Left', 1), ('Right', -1)):
    for haut, bas, t, e, dedans in MEMBRES:
        a, b = P[cote + haut], P[cote + bas]
        axe = (b - a) / np.linalg.norm(b - a)
        x = (V - a) @ axe
        r = V - a - x[:, None] * axe
        # La face interne grossit moins : les cuisses et les bras ne se rentrent pas dedans.
        interne = np.clip(-np.sign(a[0]) * r[:, 0] / (np.linalg.norm(r, axis=1) + 1e-9), 0, 1)
        k = (np.interp(x / np.linalg.norm(b - a), t, e) - 1) * (1 - (1 - dedans) * interne)
        if haut == 'UpLeg':
            # Hanche pliée, l'arrière de la cuisse descend en boule et l'avant se creuse contre le ventre : on déplace le volume.
            avant, h = r[:, 2] / (np.linalg.norm(r, axis=1) + 1e-9), x / np.linalg.norm(b - a)
            k += np.where(avant < 0, np.interp(h, [0, .3, .65, .9], [.30, .30, .14, 0]), np.interp(h, [0, .2, .5], [.20, .16, 0])) * avant
        D += (part(cote + haut, cote + haut + 'Twist') * k)[:, None] * r

# Tronc : plus large et plus profond, la taille reste marquée.
y = [P['Hips'][1] - .10, P['Hips'][1], P['Spine1'][1], P['Spine2'][1], P['LeftArm'][1], P['Neck'][1] + .03]
colonne = np.array([np.interp(V[:, 1], [P[o][1] for o in ('Hips', 'Spine', 'Spine1', 'Spine2', 'Neck')], [P[o][c] for o in ('Hips', 'Spine', 'Spine1', 'Spine2', 'Neck')]) for c in (0, 2)]).T
q = part('Hips', 'Spine', 'LeftShoulder', 'RightShoulder')
D[:, 0] += q * (np.interp(V[:, 1], y, [1.13, 1.14, 1.24, 1.22, 1.17, 1]) - 1) * (V[:, 0] - colonne[:, 0])
D[:, 2] += q * (np.interp(V[:, 1], y, [1.12, 1.13, 1.18, 1.17, 1.14, 1]) - 1) * (V[:, 2] - colonne[:, 1])

# Champ lissé dans l'espace : les couches de vêtement avancent ensemble, sans se croiser.
_, coin, copie = np.unique(np.round(V, 5), axis=0, return_index=True, return_inverse=True)
copie = copie.ravel()
arbre = cKDTree(V[coin])
d, i = arbre.query(V[coin], 24)
p = np.exp(-(d / .012) ** 2)
E = D[coin]
for _ in range(3):
    E = (E[i] * p[..., None]).sum(1) / p.sum(1)[:, None]
D = E[copie] * force


def normales(X):
    f = np.cross(X[F[:, 1]] - X[F[:, 0]], X[F[:, 2]] - X[F[:, 0]])
    s = np.zeros((len(coin), 3))
    for c in range(3):
        np.add.at(s, copie[F[:, c]], f)
    return (s / (np.linalg.norm(s, axis=1)[:, None] + 1e-12))[copie]


V2 = V + D
N2 = N + normales(V2) - normales(V)
ecrire(A['POSITION'], V2)
ecrire(A['NORMAL'], N2 / np.linalg.norm(N2, axis=1)[:, None])
j = json.dumps(doc, separators=(',', ':')).encode()
j += b' ' * (-len(j) % 4)
open(sys.argv[2], 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(j) + len(bin_)) + struct.pack('<I4s', len(j), b'JSON') + j + struct.pack('<I4s', len(bin_), b'BIN\0') + bytes(bin_))
print('déplacement moyen %.1f mm, plus fort %.1f mm' % (np.linalg.norm(D, axis=1).mean() * 1000, np.linalg.norm(D, axis=1).max() * 1000))
