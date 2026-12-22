"""Relit un personnage déjà riggé (kata/tools/rigger.py) pour le peindre.

    python art/persos/depuis_rig.py rig.glb maillage.npz

Les sommets sont ressoudés par matériau. Les poids suivent chaque sommet, et le
nom du matériau de chaque triangle est gardé : peinture.py donne à un matériau
« gant » ou « revers » l'encre du même nom, sans passer par le repérage.
"""
import sys
import numpy as np
from assembler import lire

j, acc = lire(sys.argv[1])
ni = next(i for i, x in enumerate(j['nodes']) if 'skin' in x and 'mesh' in x)
V, N, T, J, W, M, noms = [], [], [], [], [], [], []
base = 0
for p in j['meshes'][j['nodes'][ni]['mesh']]['primitives']:
    a = p['attributes']; v = acc(a['POSITION'])
    _, un, inv = np.unique(np.round(v * 2e4).astype(int), axis=0, return_index=True, return_inverse=True)
    inv = inv.ravel(); n = np.zeros((len(un), 3)); np.add.at(n, inv, acc(a['NORMAL']))
    t = inv[acc(p['indices']).ravel().astype(int)].reshape(-1, 3)
    t = t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])]
    V.append(v[un]); N.append(n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-9)); T.append(t + base)
    J.append(acc(a['JOINTS_0'])[un].astype(int)); W.append(acc(a['WEIGHTS_0'])[un])
    M += [len(noms)] * len(t); noms.append(j['materials'][p['material']]['name']); base += len(un)
V, N, T, J, W = map(np.concatenate, (V, N, T, J, W))
np.savez(sys.argv[2], v=V.astype(float), n=N.astype(float), t=T, J=J, W=W, matiere=np.array(M), noms=np.array(noms))
print(len(V), 'sommets', len(T), 'triangles', noms)
