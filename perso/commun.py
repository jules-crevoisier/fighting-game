"""Outils partagés par toutes les pièces du personnage. Voir FICHE.md.

Repère : Blender. x = gauche du perso, -y = devant, z = haut, mètres, pose A.
Une « pièce » est un dict : V (n,3), F (liste de faces, 3 à n sommets), matiere,
et en option par sommet : ombre (0 toujours à l'ombre, .5 neutre, 1 toujours au
jour), trait (épaisseur du contour, 1 normal, 0 aucun), reflet (0..1), N (normales
imposées), W ({os: poids (n,)}) ; et angle (arête vive au-delà, degrés, 60 par défaut).
"""
import json, os, struct
import numpy as np
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from scipy import sparse

ICI = os.path.dirname(os.path.abspath(__file__))
S = dict(np.load(ICI + '/socle.npz'))
NOMS = [str(n) for n in S['noms']]
J = {n: S['J'][i] for i, n in enumerate(NOMS)}
PALETTE = json.load(open(ICI + '/palette.json'))

def corps(zones=None):
    """(V, F) du corps nu, ou seulement des groupes de faces donnés (numéros FS)."""
    F = [tuple(dict.fromkeys(f)) for f in S['F'].tolist()]
    if zones is None: return S['V'].copy(), F
    return compacter(S['V'], [f for f, s in zip(F, S['FS']) if s in zones])
def compacter(V, F, *extra):
    u = sorted({v for f in F for v in f}); m = {v: i for i, v in enumerate(u)}
    r = (np.asarray(V)[u], [tuple(m[v] for v in f) for f in F])
    return r + tuple(np.asarray(e)[u] for e in extra) if extra else r
def arbre(V, F): return BVHTree.FromPolygons([tuple(map(float, v)) for v in V], [tuple(map(int, f)) for f in F])
_corps = None
def arbre_corps():
    global _corps
    if _corps is None: _corps = arbre(*corps())
    return _corps
def projeter(P, sur=None, marge=0., direction=None):
    """Pose des points sur une surface (V,F) ou un arbre ; par défaut au plus proche, sinon par un rayon."""
    b = arbre_corps() if sur is None else sur if isinstance(sur, BVHTree) else arbre(*sur); R = []
    for p in np.asarray(P, float):
        h = b.ray_cast(Vector(p), Vector(direction)) if direction is not None else b.find_nearest(Vector(p))
        R.append(p if h[0] is None else np.array(h[0]) + np.array(h[1]) * marge)
    return np.array(R)
def normales(V, F):
    V = np.asarray(V, float); n = np.zeros_like(V)
    for f in F:
        p = V[list(f)]; c = np.cross(p - p[0], np.roll(p, -1, 0) - p[0]).sum(0)
        for v in f: n[v] += c
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
def lisser(V, F, n=1, plis=None):
    """Subdivision de Catmull-Clark ; plis = {(a,b): 0..1} garde des arêtes nettes."""
    m = bpy.data.meshes.new('t'); m.from_pydata([tuple(map(float, v)) for v in V], [], [tuple(map(int, f)) for f in F])
    if plis:
        a = m.attributes.new('crease_edge', 'FLOAT', 'EDGE')
        for i, e in enumerate(m.edges): a.data[i].value = plis.get(tuple(e.vertices), plis.get(tuple(e.vertices)[::-1], 0))
    o = bpy.data.objects.new('t', m); bpy.context.scene.collection.objects.link(o)
    s = o.modifiers.new('s', 'SUBSURF'); s.levels = n; d = bpy.context.evaluated_depsgraph_get(); e = o.evaluated_get(d).to_mesh()
    r = np.array([v.co for v in e.vertices]), [tuple(p.vertices) for p in e.polygons]
    bpy.data.objects.remove(o); return r
def courbe(P, n):
    """n points régulièrement espacés sur une spline de Catmull-Rom passant par P (colonnes quelconques)."""
    P = np.asarray(P, float); Q = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]]); R = []
    for i in range(len(P) - 1):
        a, b, c, d = Q[i:i + 4]
        for t in np.linspace(0, 1, 24, endpoint=False): R.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    R = np.array(R + [P[-1]]); k = min(3, P.shape[1]); l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(R[:, :k], axis=0), axis=1))]
    return np.column_stack([np.interp(np.linspace(0, l[-1], n), l, R[:, i]) for i in range(R.shape[1])])
def anneaux(R, ferme=(True, True)):
    """Relie des boucles de même nombre de points en tube ; bouts bouchés ou non."""
    m = len(R[0]); V = np.vstack(R); F = [(i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j) for i in range(len(R) - 1) for j in range(m)]
    if ferme[0]: F.append(tuple(range(m - 1, -1, -1)))
    if ferme[1]: F.append(tuple((len(R) - 1) * m + j for j in range(m)))
    return V, F
def meche(P, larg, epais, normale, section=None, n=14):
    """Mèche pleine le long de P. larg et epais : listes (même longueur que P). normale : sens du
    dessus, un vecteur ou un par point. Section par défaut : dos arrondi à arête, dessous plat."""
    P = np.asarray(P, float); nor = np.broadcast_to(np.asarray(normale, float), P.shape)
    C = courbe(np.column_stack([P, larg, epais, nor]), n); p = C[:, :3]; t = np.gradient(p, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True)
    u = C[:, 5:] - t * (C[:, 5:] * t).sum(1, keepdims=True); u /= np.linalg.norm(u, axis=1, keepdims=True); b = np.cross(t, u)
    s = section or [(-1, 0), (-.62, .62), (0, 1), (.62, .62), (1, 0), (.5, -.45), (-.5, -.45)]
    return anneaux([p[i] + b[i] * C[i, 3] * a_[:, :1] + u[i] * C[i, 4] * a_[:, 1:] for i in range(n) for a_ in [np.array(s, float)]])
def trait(P, larg, sur=None, marge=.0008, n=None, matiere='encre', direction=None):
    """Trait d'encre effilé, posé sur une surface : renvoie une pièce prête (sans contour)."""
    P = np.asarray(P, float); n = n or max(6, len(P) * 5); C = courbe(np.column_stack([P, larg]), n)
    b = arbre_corps() if sur is None else sur if isinstance(sur, BVHTree) else arbre(*sur); nor = []; q = []
    for p in C[:, :3]:
        h = b.ray_cast(Vector(p), Vector(direction)) if direction is not None else b.find_nearest(Vector(p)); h = h if h[0] is not None else (Vector(p), Vector((0, -1, 0)))
        q.append(np.array(h[0]) + np.array(h[1]) * marge); nor.append(np.array(h[1]))
    q, nor = np.array(q), np.array(nor); t = np.gradient(q, axis=0); c = np.cross(nor, t); c /= np.maximum(np.linalg.norm(c, axis=1, keepdims=True), 1e-9)
    V = np.vstack([q - c * C[:, 3:4] / 2, q + c * C[:, 3:4] / 2]); F = [(i, i + 1, n + i + 1, n + i) for i in range(n - 1)]
    return dict(V=V, F=F, matiere=matiere, N=np.vstack([nor, nor]), trait=np.zeros(2 * n))
def coque(V, F, ep):
    """Donne une épaisseur à une surface ouverte : V poussé de ep (nombre ou par sommet) plus un revers et des bords."""
    n = normales(V, F); ep = np.broadcast_to(np.asarray(ep, float), len(V))[:, None]; m = len(V); A = {}
    for f in F:
        for a, b in zip(f, f[1:] + f[:1]): A[(a, b)] = 1
    return np.vstack([V + n * ep, V]), list(F) + [tuple(m + v for v in f[::-1]) for f in F] + [(b, a, m + a, m + b) for a, b in A if (b, a) not in A]
def miroir(p):
    """L'autre côté (x -> -x), poids compris."""
    q = dict(p); q['V'] = np.asarray(p['V']) * [-1, 1, 1]; q['F'] = [tuple(f[::-1]) for f in p['F']]
    if p.get('N') is not None: q['N'] = np.asarray(p['N']) * [-1, 1, 1]
    if p.get('W'): q['W'] = {('Right' + k[4:] if k.startswith('Left') else 'Left' + k[5:] if k.startswith('Right') else k): w for k, w in p['W'].items()}
    return q
def sauver(nom, pieces):
    if nom.startswith('tete'):
        for p in pieces: p['visage'] = True
    for p in pieces:
        p['V'] = np.asarray(p['V'], np.float32); assert np.isfinite(p['V']).all(), 'sommet invalide'; assert p['matiere'] in PALETTE, 'matière absente de palette.json : ' + p['matiere']
    np.savez_compressed(f'{ICI}/parts/{nom}.npz', p=np.array(pieces, dtype=object))
    print(nom, len(pieces), 'pièces', sum(len(f) - 2 for p in pieces for f in p['F']), 'triangles')
def charger(nom): return list(np.load(f'{ICI}/parts/{nom}.npz', allow_pickle=True)['p'])

# ── Assemblage : poids repris du corps, normales, écriture du GLB ─────────
_tri = None
def poids(V, zone=None):
    """Poids du corps au point le plus proche. zone : liste d'os (préfixes) seuls autorisés."""
    global _tri
    if _tri is None:
        T = [(f[0], f[i], f[i + 1]) for f in corps()[1] for i in range(1, len(f) - 1)]; _tri = (np.array(T), arbre(S['V'], T))
    T, b = _tri; W = np.zeros((len(V), len(NOMS)))
    for i, p in enumerate(np.asarray(V, float)):
        q, _, k, _ = b.find_nearest(Vector(p)); t = T[k]; A, B, C = S['V'][t]; q = np.array(q)
        m = np.column_stack([B - A, C - A]); uv = np.linalg.lstsq(m, q - A, rcond=None)[0]; c = np.clip([1 - uv.sum(), *uv], 0, 1); W[i] = c / c.sum() @ S['W'][t]
    if zone:
        ok = np.array([any(n.startswith(z) for z in zone) for n in NOMS]); W[:, ~ok] = 0
        s = W.sum(1); vide = s < 1e-6
        if vide.any(): W[vide, NOMS.index(zone[0])] = 1
    return W / W.sum(1, keepdims=True)
# Les os de vrille prennent une part du bras, de l'avant-bras et de la cuisse.
def vriller(V, W):
    for s in ('Left', 'Right'):
        for seg, f in (('Arm', 'ForeArm'), ('ForeArm', 'Hand'), ('UpLeg', 'Leg')):
            i = NOMS.index(s + seg); ks = [NOMS.index(f'{s}{seg}Twist{j}') for j in (1, 2, 3)]; a, d = J[s + seg], J[s + f] - J[s + seg]
            t = np.clip((V - a) @ d / (d @ d), 0, 1); r = [np.linalg.norm(S['J'][k] - a) / np.linalg.norm(d) for k in ks]
            w = W[:, i].copy(); W[:, i] = 0; x = np.interp(t, r, [0, 1, 2]); lo = np.minimum(np.floor(x).astype(int), 1); fr = x - lo
            for j in (0, 1): m = lo == j; W[m, ks[j]] += (w * (1 - fr))[m]; W[m, ks[j + 1]] += (w * fr)[m]
    return W
def _sommets(p):
    """Éclate les sommets aux arêtes vives. Renvoie indices, normales, normales lisses (contour), triangles."""
    V = np.asarray(p['V'], float); F = [f for f in p['F']]; lis = normales(V, F)
    if p.get('N') is not None: idx = np.arange(len(V)); nor = np.asarray(p['N'], float); C = [list(f) for f in F]
    else:
        fn = []
        for f in F: q = V[list(f)]; fn.append(np.cross(q - q[0], np.roll(q, -1, 0) - q[0]).sum(0))
        fn = np.array(fn); fu = fn / np.maximum(np.linalg.norm(fn, axis=1, keepdims=True), 1e-14)
        vf = [[] for _ in V]
        for i, f in enumerate(F):
            for v in f: vf[v].append(i)
        c = np.cos(np.radians(p.get('angle', 60))); vu = {}; idx = []; nor = []; C = []
        for i, f in enumerate(F):
            l = []
            for v in f:
                a = np.array(vf[v]); a = a[fu[a] @ fu[i] >= c - 1e-6]; k = (v, a.tobytes())
                if k not in vu:
                    n = fn[a].sum(0) if len(a) else fn[i]; vu[k] = len(idx); idx.append(v); nor.append(n / max(np.linalg.norm(n), 1e-14))
                l.append(vu[k])
            C.append(l)
        idx = np.array(idx); nor = np.array(nor)
    T = np.array([(f[0], f[i], f[i + 1]) for f in C for i in range(1, len(f) - 1)])
    return idx, nor, lis[idx], T
C3 = np.array([[1, 0, 0], [0, 0, 1], [0, -1, 0.]])   # Blender -> three (y haut, +z devant)
# Os souples : nom -> (os porteur, articulation, bout), repère de Blender. Le rendu les anime comme des ressorts.
SOUPLES = {'Queue1': ('Head', (0, .060, 1.795), (0, .222, 1.680)), 'Queue2': ('Queue1', (0, .222, 1.680), (0, .222, 1.480)), 'Queue3': ('Queue2', (0, .222, 1.480), (0, .292, 1.350)),
           'FrangeD': ('Head', (-.030, -.120, 1.755), (-.130, -.090, 1.620)), 'FrangeG': ('Head', (.050, -.105, 1.755), (.130, -.075, 1.625)),
           'MecheD': ('Head', (-.083, -.073, 1.677), (-.091, -.104, 1.537)), 'MecheG': ('Head', (.083, -.073, 1.677), (.091, -.104, 1.537))}
def poids_souples(s, n):
    a = np.asarray(s['a'], float); W = np.zeros((n, len(SOUPLES))); k = list(SOUPLES); pas = lambda x, y: (lambda t: t * t * (3 - 2 * t))(np.clip((a - x) / (y - x), 0, 1))
    if s['nom'] == 'queue':
        u, v, w = pas(0, .15), pas(.25, .62), pas(.60, .97); W[:, 0] = u * (1 - v); W[:, 1] = v * (1 - w); W[:, 2] = v * w
    else: W[:, k.index({'frange_d': 'FrangeD', 'frange_g': 'FrangeG', 'meche_d': 'MecheD', 'meche_g': 'MecheG'}[s['nom']])] = a
    return W
def ecrire_glb(pieces, chemin):
    bin_, vues, acc, prims, mats = bytearray(), [], [], [], []
    def ajout(a, typ, ct, cible=None, bornes=False):
        nonlocal bin_
        while len(bin_) % 4: bin_ += b'\0'
        d = a.tobytes(); vues.append({'buffer': 0, 'byteOffset': len(bin_), 'byteLength': len(d), **({'target': cible} if cible else {})}); bin_ += d
        x = {'bufferView': len(vues) - 1, 'componentType': ct, 'count': len(a), 'type': typ}
        if bornes: x['min'] = a.min(0).tolist(); x['max'] = a.max(0).tolist()
        acc.append(x); return len(acc) - 1
    for p in pieces:
        V = np.asarray(p['V'], float); idx, nor, lis, T = _sommets(p); n = len(V)
        if p.get('W'):
            W = np.zeros((n, len(NOMS)))
            for k, w in p['W'].items(): W[:, NOMS.index(k)] = w
            W /= np.maximum(W.sum(1, keepdims=True), 1e-9)
        else: W = poids(V, p.get('zone'))
        # Le visage est d'un bloc : sans cela, le coin des lèvres suit un peu le cou et se déchire.
        if p.get('visage'):
            t = np.clip((V[:, 2] + .6 * np.maximum(0, -V[:, 1] - .02) - 1.5) / .05, 0, 1)[:, None]; W *= 1 - t; W[:, NOMS.index('Head')] += t[:, 0]
        W = np.hstack([vriller(V, W), np.zeros((n, len(SOUPLES)))])
        if p.get('souple'): X = poids_souples(p['souple'], n); W *= 1 - X.sum(1, keepdims=True); W[:, len(NOMS):] = X
        o = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, o, 1); w /= w.sum(1, keepdims=True)
        at = {k: np.broadcast_to(np.asarray(p[k] if p.get(k) is not None else d, float), n) for k, d in (('ombre', .5), ('trait', 1.), ('reflet', 1.))}
        at['rouge'] = np.broadcast_to(np.asarray(p['rouge'] if p.get('rouge') is not None else 0., float), n)
        col = np.column_stack([at['ombre'], at['trait'], at['reflet'], 1 - at['rouge']])[idx].astype(np.float32)
        if p['matiere'] not in mats: mats.append(p['matiere'])
        prims.append({**({'extras': {'expression': p['expression']}} if p.get('expression') else {}), 'attributes': {'POSITION': ajout((V[idx] @ C3.T).astype(np.float32), 'VEC3', 5126, 34962, True), 'NORMAL': ajout((nor @ C3.T).astype(np.float32), 'VEC3', 5126, 34962), '_LISSE': ajout((lis @ C3.T).astype(np.float32), 'VEC3', 5126, 34962),
            'COLOR_0': ajout(col, 'VEC4', 5126, 34962), 'JOINTS_0': ajout(o[idx].astype(np.uint16), 'VEC4', 5123, 34962), 'WEIGHTS_0': ajout(w[idx].astype(np.float32), 'VEC4', 5126, 34962)},
            'indices': ajout(T.astype(np.uint32).ravel(), 'SCALAR', 5125, 34963), 'material': mats.index(p['matiere'])})
    noms = NOMS + list(SOUPLES); par = [str(x) for x in S['parent']] + [v[0] for v in SOUPLES.values()]; m = len(noms)
    RA = np.array([C3 @ r for r in S['RA']] + [np.eye(3)] * len(SOUPLES)); P = np.vstack([S['J'], [v[1] for v in SOUPLES.values()]]) @ C3.T; inv = np.tile(np.eye(4), (m, 1, 1))
    for i in range(m): inv[i, :3, :3] = RA[i].T; inv[i, :3, 3] = -RA[i].T @ P[i]
    ibm = ajout(inv.transpose(0, 2, 1).reshape(m, 16).astype(np.float32), 'MAT4', 5126)
    # La pose A de modelage, comme un geste d'une image.
    def q(R):
        w = np.sqrt(max(0, 1 + R[0, 0] + R[1, 1] + R[2, 2])) / 2
        if w > 1e-3: return [(R[2, 1] - R[1, 2]) / 4 / w, (R[0, 2] - R[2, 0]) / 4 / w, (R[1, 0] - R[0, 1]) / 4 / w, w]
        i = int(np.argmax(np.diag(R))); j, k = (i + 1) % 3, (i + 2) % 3; s = np.sqrt(max(1e-9, 1 + R[i, i] - R[j, j] - R[k, k])) * 2; r = [0, 0, 0, (R[k, j] - R[j, k]) / s]; r[i] = s / 4; r[j] = (R[j, i] + R[i, j]) / s; r[k] = (R[k, i] + R[i, k]) / s; return r
    T0, Q0 = S['T0'].tolist(), S['Q0'].tolist()
    for i in range(len(NOMS), m): j = noms.index(par[i]); T0.append((RA[j].T @ (P[i] - P[j])).tolist()); Q0.append([float(x) for x in q(RA[j].T @ RA[i])])
    noeuds = [{'name': 'mixamorig:' + n, 'translation': T0[i], 'rotation': Q0[i], 'children': [j for j in range(m) if par[j] == n]} for i, n in enumerate(noms)]
    for x in noeuds:
        if not x['children']: del x['children']
    t = ajout(np.array([[0.], [1.]], np.float32), 'SCALAR', 5126, None, True); sa, ch = [], []
    for i, n in enumerate(NOMS):
        L = RA[i] if not par[i] else RA[NOMS.index(par[i])].T @ RA[i]; sa.append({'input': t, 'output': ajout(np.array([q(L)] * 2, np.float32), 'VEC4', 5126)}); ch.append({'sampler': len(sa) - 1, 'target': {'node': i, 'path': 'rotation'}})
    noeuds.append({'name': 'perso', 'mesh': 0, 'skin': 0})
    g = {'asset': {'version': '2.0'}, 'scene': 0, 'scenes': [{'nodes': [0, m]}], 'nodes': noeuds, 'meshes': [{'primitives': prims}], 'materials': [{'name': x} for x in mats],
         'skins': [{'joints': list(range(m)), 'inverseBindMatrices': ibm, 'skeleton': 0}], 'animations': [{'name': 'poseA', 'samplers': sa, 'channels': ch}], 'accessors': acc, 'bufferViews': vues, 'buffers': [{'byteLength': len(bin_)}]}
    j = json.dumps(g).encode(); j += b' ' * (-len(j) % 4); bin_ += b'\0' * (-len(bin_) % 4)
    open(chemin, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(j) + len(bin_)) + struct.pack('<II', len(j), 0x4E4F534A) + j + struct.pack('<II', len(bin_), 0x4E4942) + bytes(bin_))
if __name__ == '__main__':
    import sys
    # python3 perso/commun.py sortie.glb corps tete cheveux …   (« nu » = le corps de base)
    P = []
    for n in sys.argv[2:]:
        if n == 'nu':
            V, F = corps(); P.append(dict(V=V, F=F, matiere='peau'))
        elif os.path.exists(f'{ICI}/parts/{n}.npz'):
            l = charger(n)
            if n.startswith('tete') and 'tete' in sys.argv[2:]:
                for p in l: p['expression'] = n[5:] or 'calme'
            P += l
        else: print('absent :', n)
    ecrire_glb(P, sys.argv[1]); print(sys.argv[1], sum(len(f) - 2 for p in P for f in p['F']), 'triangles')
