"""Pose un maillage peint (peinture.py) sur un squelette Mixamo et écrit le GLB du jeu.

    python art/persos/assembler.py peint.npz rig.glb sortie.glb

Le maillage garde ses positions, ses normales peintes et ses UV. Les poids
viennent du maillage du rig : moyenne des sommets les plus proches, orientés
dans le même sens (une paume ne prend pas les poids de la cuisse voisine).
Si le maillage a été relu du rig (depuis_rig.py), ses poids sont repris tels quels.
"""
import json, struct, sys
import numpy as np
from scipy.spatial import cKDTree

TYPES = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
TAILLE = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}


def lire(fichier):
    b = open(fichier, 'rb').read()
    n = struct.unpack('<I', b[12:16])[0]
    j, bin_ = json.loads(b[20:20 + n]), b[28 + n:]

    def acc(i):
        a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]
        t = np.dtype(TYPES[a['componentType']]); c = TAILLE[a['type']]
        pas = v.get('byteStride', t.itemsize * c); o = v.get('byteOffset', 0) + a.get('byteOffset', 0)
        brut = np.frombuffer(bin_, np.uint8, pas * (a['count'] - 1) + t.itemsize * c, o)
        r = np.lib.stride_tricks.as_strided(brut, (a['count'], t.itemsize * c), (pas, 1)).copy().view(t)
        if a.get('normalized'):
            r = r / np.iinfo(t).max
        return r
    return j, acc


def poids(v, n, rv, rn, rj, rw, os, k=8):
    """Poids par os, denses, puis les quatre plus forts."""
    d, i = cKDTree(rv).query(v, k * 4)
    accord = np.einsum('ijk,ik->ij', rn[i], n)
    d = d + np.where(accord < .2, .03, 0)
    ordre = np.argsort(d, 1)[:, :k]
    d, i = np.take_along_axis(d, ordre, 1), np.take_along_axis(i, ordre, 1)
    f = 1 / (d + 1e-4) ** 2; f /= f.sum(1, keepdims=True)
    dense = np.zeros((len(v), os), np.float32)
    for a in range(k):
        for c in range(4):
            np.add.at(dense, (np.arange(len(v)), rj[i[:, a], c]), f[:, a] * rw[i[:, a], c])
    top = np.argsort(-dense, 1)[:, :4]
    w = np.take_along_axis(dense, top, 1)
    return top, w / w.sum(1, keepdims=True)


def main():
    peint, rig, sortie = sys.argv[1:4]
    m = np.load(peint); j, acc = lire(rig)
    ni = next(i for i, x in enumerate(j['nodes']) if 'skin' in x and 'mesh' in x)
    peau = j['skins'][j['nodes'][ni]['skin']]
    prims = j['meshes'][j['nodes'][ni]['mesh']]['primitives']
    lu = lambda c: np.concatenate([acc(p['attributes'][c]) for p in prims])
    v, n, uv, t = (m[c].astype(d) for c, d in (('v', np.float32), ('n', np.float32), ('uv', np.float32), ('t', np.uint32)))
    J, W = (m['J'], m['W']) if 'J' in m else poids(v, n, lu('POSITION'), lu('NORMAL'), lu('JOINTS_0').astype(int), lu('WEIGHTS_0'), len(peau['joints']))
    vues, accs, corps = [], [], b''

    def met(a, typ, cible=None, borne=False):
        nonlocal corps
        a = np.ascontiguousarray(a); corps += b'\0' * (-len(corps) % 4)
        vues.append({'buffer': 0, 'byteOffset': len(corps), 'byteLength': a.nbytes, **({'target': cible} if cible else {})})
        comp = next(k for k, d in TYPES.items() if a.dtype == d)
        x = {'bufferView': len(vues) - 1, 'componentType': comp, 'count': a.size // TAILLE[typ], 'type': typ}
        if borne: x['min'], x['max'] = a.min(0).tolist(), a.max(0).tolist()
        corps += a.tobytes(); accs.append(x); return len(accs) - 1

    # UV gardées avec l'origine en bas, comme src/laque.ts les lit.
    at = {'POSITION': met(v, 'VEC3', 34962, True), 'NORMAL': met(n, 'VEC3', 34962), 'TEXCOORD_0': met(uv, 'VEC2', 34962),
          'JOINTS_0': met(J.astype(np.uint8), 'VEC4', 34962), 'WEIGHTS_0': met(W.astype(np.float32), 'VEC4', 34962)}
    idx = met(t.reshape(-1).astype(np.uint16 if len(v) < 65536 else np.uint32), 'SCALAR', 34963)
    inv = met(acc(peau['inverseBindMatrices']).astype(np.float32), 'MAT4')
    noeuds = [{k: x for k, x in nd.items() if k in ('name', 'children', 'translation', 'rotation', 'scale', 'matrix', 'extras')} for nd in j['nodes']]
    noeuds[ni].update(mesh=0, skin=0)
    out = {'asset': {'version': '2.0', 'generator': 'art/persos/assembler.py'}, 'scene': 0, 'scenes': [j['scenes'][j.get('scene', 0)]],
           'nodes': noeuds, 'meshes': [{'name': 'perso', 'primitives': [{'attributes': at, 'indices': idx}]}],
           'skins': [{**{k: x for k, x in peau.items() if k in ('joints', 'skeleton', 'name')}, 'inverseBindMatrices': inv}],
           'accessors': accs, 'bufferViews': vues, 'buffers': [{'byteLength': len(corps) + (-len(corps) % 4)}]}
    s = json.dumps(out, separators=(',', ':')).encode(); s += b' ' * (-len(s) % 4); corps += b'\0' * (-len(corps) % 4)
    with open(sortie, 'wb') as f:
        f.write(struct.pack('<III', 0x46546c67, 2, 28 + len(s) + len(corps)) + struct.pack('<II', len(s), 0x4e4f534a) + s + struct.pack('<II', len(corps), 0x004e4942) + corps)
    print(sortie, len(v), 'sommets', len(t), 'triangles', len(peau['joints']), 'os')


if __name__ == '__main__':
    main()
