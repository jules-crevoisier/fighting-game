"""La tête de Naya : visage, yeux, bouche, oreilles, crâne, cou, boucle d'oreille.

  python3 perso/pieces/tete.py            -> parts/tete.npz, tete_effort.npz et tete_douleur.npz

Le corps réaliste est restylisé en trois temps : narines et creux comblés, champs
gaussiens nommés (MODELE), puis bords des paupières et des lèvres amenés sur des
courbes dessinées (OEIL, BOUCHE). Tout le reste est du dessin posé sur la peau.
Unités : mètres. Les courbes du visage sont en (x, z) vues de face ; x > 0 = SA gauche.
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from commun import *
from scipy.sparse.linalg import splu
from scipy.spatial import cKDTree

ZO = 1.6415                     # hauteur de la ligne des yeux
def g(P, c, r): return np.exp(-(((P - np.asarray(c)) / np.asarray(r)) ** 2).sum(1))
def pas(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def V2(*p): return np.array(p, float)

# ── Dessin de l'oeil gauche, relatif à (0, ZO). Coin interne -> coin externe ──
OEIL = {
 'assuree': dict(haut=V2((.0142, -.0062), (.0180, .0016), (.0260, .0066), (.0370, .0082), (.0490, .0078), (.0610, .0056)),
                 bas=V2((.0142, -.0062), (.0200, -.0094), (.0300, -.0108), (.0420, -.0092), (.0530, -.0034), (.0610, .0052))),
 'effort': dict(haut=V2((.0142, -.0066), (.0185, -.0004), (.0265, .0040), (.0370, .0058), (.0490, .0062), (.0610, .0050)),
                bas=V2((.0142, -.0066), (.0200, -.0090), (.0300, -.0098), (.0420, -.0080), (.0530, -.0026), (.0610, .0050))),
}
OEIL['douleur'] = dict(haut=V2((.0142, -.0066), (.0185, -.0036), (.0265, -.0008), (.0370, .0010), (.0490, .0020), (.0610, .0030)), bas=V2((.0142, -.0066), (.0200, -.0082), (.0300, -.0086), (.0420, -.0070), (.0530, -.0026), (.0610, .0030)))
for o in OEIL.values():
    for k in o: o[k] = (o[k] - [.0375, 0]) * [1.05, 1.16] + [.0375, 0]      # taille finale des yeux
IRIS = dict(c=(.0362, .0010), r=.0118)
# profondeur (y) du bord des paupières selon x
def y_oeil(x): return np.interp(x, [.010, .0150, .024, .032, .040, .048, .0555, .062, .068], [-.1385, -.1410, -.1450, -.1463, -.1447, -.1401, -.1326, -.1245, -.1160])
SOURCIL = {
 'assuree': V2((.0110, .0176, .0010), (.0150, .0190, .0044), (.0260, .0232, .0046), (.0380, .0278, .0040), (.0510, .0298, .0028), (.0660, .0232, .0004)),
 'effort': V2((.0085, .0112, .0012), (.0125, .0134, .0050), (.0240, .0188, .0052), (.0370, .0250, .0044), (.0510, .0290, .0030), (.0660, .0240, .0004)),
 'douleur': V2((.0070, .0200, .0010), (.0115, .0190, .0050), (.0240, .0178, .0052), (.0370, .0172, .0044), (.0510, .0166, .0030), (.0640, .0120, .0004)),
}
# Bouche : x, z (absolu) du contour haut, de la fente (haut, bas) et du contour bas, de SA droite à SA gauche.
BOUCHE = {
 'assuree': dict(haut=V2((-.0225, 1.5698), (-.0130, 1.5752), (-.0045, 1.5786), (0, 1.5772), (.0048, 1.5788), (.0140, 1.5768), (.0264, 1.5758)),
                 fh=V2((-.0225, 1.5698), (-.0120, 1.5700), (-.0040, 1.5706), (0, 1.5697), (.0045, 1.5707), (.0145, 1.5716), (.0264, 1.5758)),
                 fb=V2((-.0225, 1.5698), (-.0120, 1.5698), (-.0040, 1.5703), (0, 1.5694), (.0045, 1.5704), (.0145, 1.5714), (.0264, 1.5758)),
                 bas=V2((-.0225, 1.5698), (-.0140, 1.5638), (-.0060, 1.5608), (0, 1.5603), (.0065, 1.5609), (.0155, 1.5648), (.0264, 1.5758))),
 'effort': dict(haut=V2((-.0285, 1.5690), (-.0170, 1.5788), (-.0050, 1.5822), (0, 1.5808), (.0052, 1.5822), (.0175, 1.5800), (.0300, 1.5722)),
                fente=V2((-.0285, 1.5690), (-.0170, 1.5700), (-.0045, 1.5706), (0, 1.5700), (.0048, 1.5706), (.0175, 1.5712), (.0300, 1.5722)),
                fh=V2((-.0285, 1.5690), (-.0170, 1.5752), (-.0045, 1.5772), (0, 1.5764), (.0048, 1.5772), (.0175, 1.5764), (.0300, 1.5722)),
                fb=V2((-.0285, 1.5690), (-.0175, 1.5626), (-.0045, 1.5612), (0, 1.5610), (.0048, 1.5612), (.0180, 1.5636), (.0300, 1.5722)),
                bas=V2((-.0285, 1.5690), (-.0185, 1.5562), (-.0070, 1.5524), (0, 1.5520), (.0070, 1.5524), (.0190, 1.5570), (.0300, 1.5722))),
}
# ── Modelé : (repère, centre, rayons, déplacement), en millimètres. Symétrique. ──
MODELE = [
 ('pointe du nez haut', (0, -186, 1609), (9, 12, 9), (0, 2.5, 4.5)),
 ('arete du nez',       (0, -172, 1630), (9, 12, 12), (0, 2.5, 0)),
 ('racine du nez',      (0, -159, 1648), (13, 14, 9), (0, 3.0, 0)),
 ('front',              (0, -154, 1692), (45, 30, 13), (0, -3.0, 0)),
 ('sous le nez',        (0, -165, 1594), (14, 14, 8), (0, -1.0, 2.0)),
 ('levres en avant',    (0, -163, 1568), (20, 16, 13), (0, -2.2, 0)),
 ('menton en avant',    (0, -155, 1533), (20, 22, 15), (0, -5.0, 3.0)),
 ('pommette',           (56, -128, 1618), (18, 22, 14), (3.0, -2.5, 1.5)),
 ('creux de joue',      (50, -118, 1584), (15, 24, 14), (-3.6, 1.5, 0)),
 ('angle de machoire',  (56, -62, 1553), (16, 22, 13), (4.0, 0, 0)),
]

BOUCHE['douleur'] = {k: v.copy() for k, v in BOUCHE['effort'].items()}
for e_, k_ in (('assuree', V2(.98, .96)), ('effort', V2(.92, 1.)), ('douleur', V2(.86, 1.))):
    for n_, q_ in BOUCHE[e_].items(): BOUCHE[e_][n_] = (q_ - [.0015, 1.5700]) * k_ + [.0015, 1.5700]

_a = BOUCHE['assuree']; _a['haut'] = _a['fh'] + (_a['haut'] - _a['fh']) * V2(1, .74)   # lèvre haute fine

def adj(n, F):
    a = {(f[i], f[(i + 1) % len(f)]) for f in F for i in range(len(f))}; a |= {(b, c) for c, b in a}; i, j = np.array(sorted(a)).T
    A = sparse.csr_matrix((np.ones(len(i)), (i, j)), (n, n)); return sparse.diags(1 / np.maximum(np.asarray(A.sum(1)).ravel(), 1)) @ A
def combler(V, A, libres):
    """Les sommets libres prennent la surface la plus lisse possible entre les autres."""
    L = sparse.identity(len(V), format='csr') - A; B = (L.T @ L).tocsr(); f = np.zeros(len(V), bool); f[libres] = 1; V = V.copy()
    V[f] = splu(B[f][:, f].tocsc()).solve(-B[f][:, ~f] @ V[~f]); return V
def bords(F):
    E = {(a, b) for f in F for a, b in zip(f, f[1:] + f[:1])}; B = {a: b for a, b in E if (b, a) not in E}; R = []
    while B:
        s = next(iter(B)); l = [s]; c = B.pop(s)
        while c != s: l.append(c); c = B.pop(c)
        R.append(l)
    return R
def arc(P):
    l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; return l / l[-1]
def sur(C, t):
    """Point de la spline C à la fraction de longueur t."""
    Q = courbe(C, 200); return np.column_stack([np.interp(t, np.linspace(0, 1, 200), Q[:, i]) for i in range(Q.shape[1])])

def base():
    """Peau de la tête fermée au nez, symétrique, subdivisée, avec les boucles des yeux et de la bouche."""
    V, F = corps((4, 5, 17, 22)); t = cKDTree(V); d, m = t.query(V * [-1, 1, 1]); ok = (m[m] == np.arange(len(V))) & (d < .004)
    V[ok] = (V[ok] + V[m[ok]] * [-1, 1, 1]) / 2
    A = adj(len(V), F); b = arbre(V, F); n = normales(V, F); dedans = []
    z = (np.abs(V[:, 0]) < .024) & (V[:, 2] > 1.588) & (V[:, 2] < 1.616) & (V[:, 1] < -.135)
    for i in np.where(z)[0]:
        o = Vector(V[i] + n[i] * 1e-4 + [0, -1e-4, -1e-4]); s = np.sign(V[i, 0])
        if all(b.ray_cast(o, Vector(k), .05)[0] is not None for k in ((0, -1, -.2), (0, -1, -1), (0, -.5, -1), (s * .5, -1, -.6), (s, -.6, -.4))): dedans.append(i)
    m = np.zeros(len(V)); m[dedans] = 1
    for _ in range(2): m = np.maximum(m, (A @ m > 0) * z)
    V = combler(V, A, np.where(m > 0)[0])
    for _ in range(2):   # la lèvre basse s'enroule vers l'intérieur : on la coupe à sa crête, là où passe la fente
        l = max((l for l in bords(F) if abs(V[l, 2].mean() - 1.57) < .012 and np.ptp(V[l, 0]) > .04), key=len)
        k = {v for v in branches(V, l)[1][1:-1] if abs(V[v, 0]) < .0235}; F = [f for f in F if not k & set(f)]
    V, F = compacter(V, F)
    V, F = lisser(V, F, 1); F = [tuple(map(int, f)) for f in F]; B = [l for l in bords(F)]
    yeux = {np.sign(V[l, 0].mean()): l for l in B if len(l) == 40 and abs(V[l, 2].mean() - 1.644) < .01}
    bouche = max((l for l in B if abs(V[l, 2].mean() - 1.57) < .012 and np.ptp(V[l, 0]) > .04), key=len)
    return V, F, yeux, bouche

def rbf(V, src, dst, fixe, sigma):
    """Amène src sur dst ; l'effet s'éteint en sigma et les points fixes ne bougent pas."""
    P = np.vstack([src, fixe]); D = np.vstack([dst - src, np.zeros_like(fixe)]); 
    def k(a, b): r = np.minimum(np.sqrt(((a[:, None] - b[None]) ** 2).sum(2)) / sigma, 1); return (1 - r) ** 4 * (4 * r + 1)
    c = np.linalg.solve(k(P, P) + 1e-4 * np.eye(len(P)), D); return V + np.vstack([k(v, P) @ c for v in np.array_split(V, 20)])

def branches(V, l):
    """Coupe une boucle aux coins (x extrêmes) : indices du haut et du bas, de |x| petit à grand ou de -x à +x."""
    x = V[l, 0]; i, j = int(np.argmin(x)), int(np.argmax(x)); r = lambda a, b: [l[k % len(l)] for k in range(a, b + 1 if b > a else b + len(l) + 1)]
    p, q = r(i, j), r(j, i)[::-1]
    return (p, q) if V[p, 2].mean() > V[q, 2].mean() else (q, p)

def modeler(expr):
    V, F, yeux, bouche = base(); A = adj(len(V), F); M = V.copy()
    # Grandes proportions : mâchoire en V, menton fin, cou plus mince, oreilles plus petites.
    k = np.interp(V[:, 2], [1.47, 1.505, 1.520, 1.535, 1.550, 1.565, 1.585, 1.61, 1.635], [1, .93, .83, .85, .895, .925, .945, .97, 1]); V[:, 0] *= 1 + (k - 1) * pas(.0, -.05, V[:, 1])
    cou = pas(1.45, 1.48, V[:, 2]) * pas(1.57, 1.50, V[:, 2]) * pas(-.125, -.08, V[:, 1]); V[:, 0] *= 1 - .08 * cou
    for nom, c, r, d in MODELE:
        c, r, d = (np.array(k, float) / 1000 for k in (c, r, d))
        for s in ((1, -1) if c[0] else (1,)):
            k = [s, 1, 1]; V = V + g(V, c * k, r)[:, None] * d * k
    # Nez : ailes serrées, dessous lissé.
    nez = pas(1.588, 1.596, V[:, 2]) * pas(1.632, 1.612, V[:, 2]) * pas(-.146, -.156, V[:, 1]) * pas(.030, .018, np.abs(V[:, 0]))
    for _ in range(14): V = V + (A @ V - V) * (nez * pas(1.612, 1.603, V[:, 2]) * .5 + nez * .1)[:, None]
    V[:, 0] *= 1 - .32 * nez
    # Oreilles
    for s in (1, -1):
        o = pas(.066, .074, V[:, 0] * s) * pas(-.075, -.066, V[:, 1]) * pas(-.022, -.030, V[:, 1]) * pas(1.578, 1.586, V[:, 2]) * pas(1.652, 1.646, V[:, 2])
        c = np.array([s * .072, -.055, 1.617]); V = V + ((V - c) * [-.18, .02, .04] + [0, 0, .006]) * o[:, None]
    # Paupières et lèvres sur leurs courbes
    src, dst = [], []
    for s, l in yeux.items():
        for b, k in zip(branches(V * [s, 1, 1], l), ('haut', 'bas')):
            q = sur(OEIL[expr][k], arc(V[b])); y = y_oeil(q[:, 0]) + (-.0012 if k == 'haut' else .0004) * np.sin(np.pi * arc(V[b])); p = np.column_stack([q[:, 0] * s, y, ZO + q[:, 1]])
            src.append(V[b[1:-1]] if k == 'bas' else V[b]); dst.append(p[1:-1] if k == 'bas' else p)
    bh, bl = branches(V, bouche); cl = lambda b, x: np.interp(x, V[b][np.argsort(V[b, 0]), 0], V[b][np.argsort(V[b, 0]), 2])
    dessous = V[:, 2] < (cl(bh, V[:, 0]) + cl(bl, V[:, 0])) / 2; dessous[bl] = True; dessous[bh] = False; B = BOUCHE[expr]
    for b, k in zip((bh, bl), ('fh', 'fb')):
        t = arc(V[b]); q = sur(B.get('fente', B[k]), t); y = V[b, 1]
        src.append(V[b[1:-1]] if k == 'fb' else V[b]); p = np.column_stack([q[:, 0], y, q[:, 1]]); dst.append(p[1:-1] if k == 'fb' else p)
    src, dst = np.vstack(src), np.vstack(dst); d = cKDTree(src).query(V)[0]; pr = V[:, 1] < -.05
    f = V[pr & (d > .017) & (d < .032)]; f = f[::max(1, len(f) // 260)]
    V = rbf(V, src, dst, f, .034)
    if 'fente' in B:   # bouche ouverte : chaque lèvre s'écarte de la fente fermée, le menton suit un peu
        c = {k: courbe(B[k], 80) for k in ('fente', 'fh', 'fb')}; z = {k: np.interp(V[:, 0], q[:, 0], q[:, 1]) for k, q in c.items()}
        h = V[:, 2] - z['fente']; m = pas(-.095, -.125, V[:, 1])
        V[:, 2] += m * np.where(dessous, (z['fb'] - z['fente']) * pas(-.034, -.004, h), (z['fh'] - z['fente']) * pas(.022, .003, h))
    return V, F, A, yeux, bouche

def alleger(V, F, garde, cible):
    """Réduit à `cible` triangles en gardant la finesse là où garde vaut 1."""
    m = bpy.data.meshes.new('t'); m.from_pydata(V.tolist(), [], F); o = bpy.data.objects.new('t', m); bpy.context.scene.collection.objects.link(o)
    g_ = o.vertex_groups.new(name='g')
    for i, w in enumerate(garde): g_.add([i], float(1 - w), 'REPLACE')
    k = o.modifiers.new('d', 'DECIMATE'); k.ratio = cible / sum(len(f) - 2 for f in F); k.vertex_group = 'g'; k.vertex_group_factor = 6.; k.use_collapse_triangulate = True
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); R = np.array([v.co for v in e.vertices]), [tuple(p.vertices) for p in e.polygons]; bpy.data.objects.remove(o); return R

def transfert(V, F, v):
    """Matrice qui interpole un attribut des sommets (V, F) aux points v."""
    T = [(f[0], f[i], f[i + 1]) for f in F for i in range(1, len(f) - 1)]; b = arbre(V, T); M = sparse.lil_matrix((len(v), len(V)))
    for i, p in enumerate(v):
        q, _, k, _ = b.find_nearest(Vector(p)); a = V[list(T[k])]; w = np.linalg.lstsq((a[1:] - a[0]).T, np.array(q) - a[0], rcond=None)[0]; w = np.clip([1 - w.sum(), *w], 0, 1)
        for j, x in zip(T[k], w / w.sum()): M[i, j] = x
    return M.tocsr()

def bouchon(V, l):
    """Ferme la fente des lèvres par des triangles courts entre le haut et le bas."""
    a, b = branches(V, l); i = j = 0; ta, tb = arc(V[a]), arc(V[b]); T = []
    while i < len(a) - 1 or j < len(b) - 1:
        if j == len(b) - 1 or (i < len(a) - 1 and ta[i + 1] <= tb[j + 1]): t = (a[i], a[i + 1], b[j]); i += 1
        else: t = (a[i], b[j + 1], b[j]); j += 1
        if len(set(t)) == 3: T.append(t if np.cross(V[t[1]] - V[t[0]], V[t[2]] - V[t[0]])[1] < 0 else t[::-1])
    return T

def proportions(X):
    """Dernière étape, sur la peau et tout le dessin : bas du visage court, menton en pointe, cou fin, nez discret."""
    X = np.array(X, float); x, y, z = X.T.copy(); devant = pas(-.02, -.07, y)
    X[:, 2] = np.interp(z, [1.44, 1.48, 1.523, ZO - .012, 2], [1.44, 1.480, 1.5405, ZO - .012, 2])
    k = np.interp(z, [1.43, 1.462, 1.485, 1.505, 1.517, 1.523, 1.540, 1.555, 1.570, 1.585, 1.615, 1.64, 1.67], [.84, .86, .92, .93, .85, .85, .895, .945, .955, .95, .965, .972, 1])
    dos = np.interp(z, [1.43, 1.462, 1.485, 1.53, 1.56, 1.60], [.84, .86, .90, .93, .97, 1]); X[:, 0] = x * (devant * k + (1 - devant) * dos)
    # Mâchoire : le bord monte du menton vers l'angle, qui se trouve sous l'oreille, à hauteur de la bouche
    X[:, 2] += .013 * pas(-.135, -.075, y) * pas(-.010, -.045, y) * pas(1.497, 1.515, z) * pas(1.575, 1.535, z)
    cou = pas(1.462, 1.485, z) * pas(1.545, 1.515, z) * pas(-.115, -.08, y); X[:, 1] += (-.022 - y) * .14 * cou
    m = pas(1.548, 1.528, z) * pas(1.500, 1.518, z) * pas(-.10, -.135, y); X[:, 1] -= .0015 * m   # menton
    lv = pas(1.550, 1.560, z) * pas(1.592, 1.580, z) * pas(-.12, -.15, y); X[:, 1] += .0022 * lv
    nez = pas(.024, .006, np.abs(x)) * pas(1.590, 1.600, z) * pas(1.655, 1.625, z); X[:, 1] += np.maximum(0, -.158 - y) * .12 * nez
    return X
def visage(expr):
    P = dessiner(expr)
    for p in P: p['V'] = proportions(p['V'])
    return P
def dessiner(expr):
    V, F, A, yeux, bouche = modeler(expr); P = []; n = len(V)
    plein = arbre(V, F + [tuple(l[::-1]) for l in yeux.values()] + bouchon(V, bouche))

    def poser(q, m=.0004):
        """Points (x, z) vus de face -> posés sur la peau, m au-dessus."""
        return projeter(np.column_stack([q[:, 0], np.full(len(q), -.3), q[:, 1]]), plein, m, (0, 1, 0))
    def bande(a, b, mat, m=.0005, k=3, n=28, lisse=0, **o):
        """Surface entre deux courbes (x, z), posée sur la peau."""
        a, b = courbe(a, n), courbe(b, n); R = [poser(a + (b - a) * t, m) for t in np.linspace(0, 1, k)]; Q = np.array(R)
        for _ in range(lisse):   # efface la fente et les facettes sous le dessin, sans jamais rentrer dans la peau
            y = Q[..., 1].copy(); y[1:-1] = (Q[:-2, :, 1] + 2 * Q[1:-1, :, 1] + Q[2:, :, 1]) / 4; y[:, 1:-1] = (y[:, :-2] + 2 * y[:, 1:-1] + y[:, 2:]) / 4; Q[..., 1] = np.minimum(Q[..., 1], y)
        Q = Q.reshape(-1, 3)
        f = [(i * n + j, i * n + j + 1, (i + 1) * n + j + 1, (i + 1) * n + j) for i in range(k - 1) for j in range(n - 1)]
        if np.cross(Q[1] + Q[n // 2] - 2 * Q[0], R[-1][n // 2] - Q[n // 2])[1] > 0: f = [x[::-1] for x in f]
        o.setdefault('N', N[proche.query(Q)[1]]); return dict(V=Q, F=f, matiere=mat, trait=np.zeros(len(Q)), **{k_: np.full(len(Q), float(x)) if np.isscalar(x) else x for k_, x in o.items()})
    def ruban(C, mat, m=.0005, n=26, **o):
        """Trait effilé (x, z, largeur) posé sur la peau."""
        c = courbe(C, n); t = np.gradient(c[:, :2], axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True); u = np.column_stack([-t[:, 1], t[:, 0]]) * c[:, 2:] / 2
        return bande(c[:, :2] + u, c[:, :2] - u, mat, m, 2, n, **o)

    # Normales du visage : lissées, pour une ombre en grandes formes.
    N = normales(V, F); av = np.maximum(pas(-.02, -.07, V[:, 1]), pas(1.53, 1.50, V[:, 2])) * pas(1.435, 1.45, V[:, 2])
    for _ in range(38): N = N + (A @ N - N) * .5 * av[:, None]
    N /= np.linalg.norm(N, axis=1, keepdims=True)
    ombre = np.full(n, .5); trait_ = np.ones(n)
    mach = np.interp(V[:, 1], [-.155, -.12, -.08, -.05, -.02], [1.5225, 1.522, 1.530, 1.545, 1.57])   # arête de la mâchoire
    proche = cKDTree(V); ombre = .5 - .36 * pas(.008, -.008, V[:, 2] - mach) * pas(.030, -.006, V[:, 1] + .010 + (1.57 - V[:, 2]) * .35)
    for l in [*yeux.values(), bouche]:
        d = cKDTree(V[l]).query(V)[0]; trait_ *= pas(.004, .015, d)
    trait_ *= 1 - g(V, (0, -.172, 1.600), (.022, .030, .013)) ; trait_ = np.maximum(trait_, .03)   # jamais 0 au milieu d'une maille
    # Le dessus et l'arrière du crâne, sous les cheveux, sont très allégés ; le bord des fentes ne bouge pas.
    d = cKDTree(V[[*yeux[1], *yeux[-1], *bouche]]).query(V)[0]
    cache = np.maximum(pas(1.700, 1.715, V[:, 2]), pas(-.030, -.012, V[:, 1]) * pas(1.545, 1.560, V[:, 2]))
    garde = np.clip(.55 + .45 * pas(.010, .003, d) - .47 * cache, 0, 1)
    v, f = alleger(V, F, garde, 9800 if expr == 'assuree' else 9200); q = transfert(V, F, v)
    P.append(dict(V=v, F=f, matiere='peau', N=q @ N, ombre=q @ ombre, trait=q @ trait_, reflet=np.zeros(len(v))))

    for s in (1, -1):
        O = OEIL[expr]; k = np.array([s, 1.]); h = O['haut'] * k + [0, ZO]; b = O['bas'] * k + [0, ZO]
        # Globe : une nappe courbe derrière la fente
        def globe(q, m=0.):
            x = q[:, 0] * s; r = (q[:, 1] - ZO) / .0135
            return np.column_stack([q[:, 0], y_oeil(x) + .0019 + .0020 * r * r - m, q[:, 1]])
        gx, gz = np.meshgrid(np.linspace(.0115, .0650, 16), np.linspace(-.0135, .0140, 7)); q = np.column_stack([gx.ravel() * s, gz.ravel() + ZO]); Q = globe(q)
        f = [(i * 16 + j, i * 16 + j + 1, (i + 1) * 16 + j + 1, (i + 1) * 16 + j) for i in range(6) for j in range(15)]; f = f if s > 0 else [x[::-1] for x in f]
        P.append(dict(V=Q, F=f, matiere='blanc_oeil', trait=np.zeros(len(Q)), ombre=np.ones(len(Q)), reflet=np.zeros(len(Q)), N=np.tile([s * .25, -.97, 0], (len(Q), 1))))
        def disque(c, r, mat, m, coupe=None, n=24):
            a = np.linspace(0, 2 * np.pi, n, endpoint=False); R = np.array([r]) if np.isscalar(r) else np.array(r)
            u = np.column_stack([np.cos(a), np.sin(a)]) * R; u = u if coupe is None else np.column_stack([u[:, 0], coupe(u)])
            q = np.vstack([[c], u + c]); X = globe(q, m); return dict(V=X, F=[(0, 1 + i, 1 + (i + 1) % n) for i in range(n)], matiere=mat, trait=np.zeros(n + 1), ombre=np.zeros(n + 1), reflet=np.zeros(n + 1), N=np.tile([0, -1., 0], (n + 1, 1)))
        u = courbe(O['haut'], 26) * k + [0, ZO]; Q = np.vstack([globe(u + [0, .001], .0002), globe(u + np.column_stack([np.zeros(26), -.0036 * np.sin(np.pi * np.linspace(.08, .92, 26)) ** .6]), .0002)])
        P.append(dict(V=Q, F=[(j, 26 + j, 27 + j, j + 1)[::int(s)] for j in range(25)], matiere='blanc_oeil', ombre=np.zeros(52), trait=np.zeros(52), reflet=np.zeros(52), N=np.tile([s * .25, -.97, 0], (52, 1))))
        c = np.array([IRIS['c'][0] * s, IRIS['c'][1] + ZO]); r = IRIS['r']
        P.append(disque(c, r, 'encre', .0003)); P.append(disque(c, r * .88, 'iris', .0005))
        P.append(disque(c, r * .88, 'veste', .0006, lambda u: np.maximum(u[:, 1], r * .18 - .25 * r * (u[:, 0] / r) ** 2)))
        P.append(disque(c - [0, r * .5], (r * .42, r * .2), 'iris_clair', .0007))
        P.append(disque(c, r * .42, 'pupille', .0009))
        P.append(disque(c + [-r * .34, r * .34], r * .23, 'eclat', .0012))
        # Tranche des paupières
        l = yeux[s]; p = V[l]; i = p.copy(); ce = p.mean(0); i[:, 1] += .005; i[:, [0, 2]] += (ce - p)[:, [0, 2]] * -.06; m = len(l)
        e = branches(V * [s, 1, 1], l)[0]; ht = {frozenset(x) for x in zip(e, e[1:])}; t = [(j, (j + 1) % m, m + (j + 1) % m, m + j) for j in range(m)]
        j = int(np.argmax(p[:, 2])); s_ = np.cross(p[(j + 1) % m] - p[j], i[j] - p[j])[2] < 0   # la tranche regarde l'intérieur de la fente
        for mat, c0 in (('encre', True), ('peau', False)): P.append(dict(V=np.vstack([p, i]), F=[f if s_ else f[::-1] for f in t if (frozenset((l[f[0]], l[f[1]])) in ht and p[f[0], 0] * s > .026) == c0], matiere=mat, trait=np.zeros(2 * m), ombre=np.zeros(2 * m), reflet=np.zeros(2 * m), N=np.tile([0, -1., 0], (2 * m, 1))))
        # Fard : une forme franche du cil au pli, qui file vers la tempe, et un coin sous l'oeil
        pl = h + V2((.0004, .0030), (-.0004, .0062), (0, .0086), (.0006, .0094), (.0036, .0084), (.0112, .0072)) * k
        P.append(bande(pl, np.vstack([h[:-1], h[-1] + k * [.0030, .0004]]) + [0, .0002], 'fard', .0005, 5, 34, 4, ombre=1, reflet=0))
        P.append(bande(b[3:] + V2((0, .0003), (0, .0003), (.0050, .0016)) * k, b[3:] + V2((.0004, -.0004), (.0024, -.0034), (.0050, .0014)) * k, 'fard', .0005, 3, 20, 3, ombre=1, reflet=0))
        # Cils du haut : masse épaisse vers l'extérieur, terminée en aile
        lh = np.vstack([h[0] + k * [-.0012, -.0012], h[1:-1] + [0, -.0014], h[-1] + k * [.0002, -.0010], h[-1] + k * [.0092, .0062]])
        hh = np.vstack([h[0] + k * [-.0010, -.0002], h[1] + k * [-.0008, .0016], h[2] + k * [-.0002, .0028], h[3] + [0, .0036], h[4] + k * [.0006, .0042], h[-1] + k * [.0022, .0042], h[-1] + k * [.0092, .0064]])
        P.append(bande(hh, lh, 'encre', .0013, 4, 40, lisse=6))
        P.append(ruban(np.column_stack([h[-1] + V2((-.0060, .0050), (.0010, .0066), (.0062, .0104)) * k, [.0030, .0024, .0002]]), 'encre', .0014, 14))
        # Ligne basse : fine, plus forte au coin externe
        bb = courbe(b, 40); P.append(ruban(np.column_stack([bb[9:], np.interp(np.linspace(0, 1, 31), [0, .6, 1], [.0002, .0009, .0018])]), 'encre', .0007, 26))
        # Pli de la paupière
        P.append(ruban(np.column_stack([pl[1:-1], [.0002, .0008, .0009, .0002]]), 'encre', .0008))
        # Sourcil : un seul coup de pinceau ; le gauche est coupé par une cicatrice
        S_ = SOURCIL[expr] * [s, 1, 1] + [0, ZO, 0]; S_[:, 1] += np.linspace(0, .0028, 6) * (s < 0); c = courbe(S_, 60)
        for a_, b_ in (((0, 41), (45, 60)) if s > 0 else ((0, 60),)): P.append(ruban(c[a_:b_], 'encre', .0009, b_ - a_))
    # Ombre d'un seul côté du nez, en lame
    P.append(bande(V2((-.0052, 1.6420), (-.0050, 1.6250), (-.0066, 1.6120), (-.0062, 1.6040)), V2((-.0052, 1.6420), (-.0088, 1.6250), (-.0118, 1.6120), (-.0122, 1.6040)), 'peau', .0004, 5, 26, 6, ombre=0, reflet=0))

    # ── Bouche ──
    B = dict(BOUCHE[expr])
    if 'fente' in B:   # bouche ouverte : le rouge va jusqu'au vrai bord de la peau
        for b, k in zip(branches(V, bouche), ('fh', 'fb')): q = V[b][:, [0, 2]]; B[k] = np.column_stack([np.interp(np.linspace(0, 1, 14), arc(q), q[:, i]) for i in (0, 1)])
    P.append(bande(B['haut'], B['fh'], 'levre', .0007, 7, 30, 10, ombre=0, reflet=0))
    P.append(bande(B['fb'], B['bas'], 'levre', .0004, 7, 30, 10, reflet=0))
    if expr == 'assuree':
        c = (B['fh'] + B['fb']) / 2; c[0] += [-.0004, .0006]; c[-1] += [.0014, .0016]
        P.append(ruban(np.column_stack([c, [.0003, .0010, .0011, .0014, .0011, .0011, .0003]]), 'encre', .0021, 40, lisse=8))
    else:
        # Dents serrées : une nappe derrière la fente, la ligne entre les rangées, les séparations.
        l = V[bouche]; o_ = np.argsort(l[:, 0]); lx = np.linspace(-.030, .032, 24); c = np.polyfit(l[:, 0], l[:, 1], 4); prof = lambda x, m: np.polyval(c, np.clip(x, -.0285, .0300)) + .0022 + m
        def nappe(a, b, mat, m, n=24, **o):
            a, b = courbe(a, n), courbe(b, n); Q = np.vstack([np.column_stack([q[:, 0], prof(q[:, 0], m), q[:, 1]]) for q in (a, b)]); k_ = len(Q)
            return dict(V=Q, F=[(j, n + j, n + j + 1, j + 1) for j in range(n - 1)], matiere=mat, trait=np.zeros(k_), reflet=np.zeros(k_), N=np.tile([0, -1., 0], (k_, 1)), ombre=np.full(k_, o.get('ombre', 1.)))
        P.append(nappe(B['fh'] + [0, .003], B['fb'] - [0, .003], 'bouche', .0016))
        dh, db = (sur(BOUCHE[expr][k], np.linspace(.10, .90, 9)) + [0, e] for k, e in (('fh', .003), ('fb', -.003)))
        P.append(nappe(dh, db, 'dents', .0004)); P.append(nappe(dh, dh * [1, 0] + [0, 1.5750], 'dents', .0002, ombre=0.))
        for a, b in ((0, .19), (1, .81)):   # commissures sombres
            t = np.linspace(a, b, 5); P.append(bande(sur(BOUCHE[expr]['fh'], t), sur(BOUCHE[expr]['fb'], t), 'bouche', .0009, 3, 10, 3, reflet=0))
        mi = lambda x: 1.5684 + .0008 * (x / .02) ** 2
        def fil(q, w): q = courbe(q, 10); t = np.gradient(q, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True); u = np.column_stack([-t[:, 1], t[:, 0]]) * (np.interp(np.linspace(0, 1, 10), [0, .5, 1], w) / 2)[:, None]; P.append(nappe(q + u, q - u, 'encre', 0., 10))
        fil(V2(*[(x, mi(x)) for x in (-.0265, -.012, 0, .013, .028)]), [.0006, .0011, .0006])
        for x in (-.0205, -.0158, -.0105, -.0050, .0008, .0066, .0121, .0174, .0222): fil(V2((x, 1.5785), (x, mi(x))), [.0001, .0004, .0006]); fil(V2((x * .93 + .003, mi(x)), (x * .93 + .003, 1.5585)), [.0006, .0004, .0001])
        for s in (1, -1):   # plis du froncement et des joues
            P.append(ruban(V2((.0052 * s, 1.6660, .0002), (.0042 * s, 1.6595, .0013), (.0060 * s, 1.6530, .0003)), 'encre', .0006, 14))
            P.append(ruban(V2((.0170 * s, 1.6040, .0002), (.0222 * s, 1.5985, .0008), (.0255 * s, 1.5910, .0002)), 'encre', .0006, 18, lisse=4))
    # ombre sous la lèvre
    P.append(bande(V2((-.0105, 1.5588), (0, 1.5576), (.0110, 1.5590)), V2((-.0105, 1.5588), (0, 1.5538), (.0110, 1.5590)), 'peau', .0004, ombre=0, reflet=0))

    # ── Nez ──
    P.append(bande(V2((-.0120, 1.6040), (-.0060, 1.6046), (0, 1.6052), (.0060, 1.6046), (.0120, 1.6040)), V2((-.0120, 1.6032), (-.0065, 1.6002), (0, 1.5978), (.0065, 1.6002), (.0120, 1.6032)), 'peau', .0004, 7, lisse=10, ombre=0, reflet=0))
    for s in (1, -1): P.append(ruban(V2((.0046 * s, 1.6036, .0003), (.0078 * s, 1.6046, .0013), (.0108 * s, 1.6060, .0003)), 'encre', .0016, 18, lisse=14))

    # Éclats dessinés : bout du nez, lèvre basse (reflet > 1 : forme tenue par le rendu)
    for a, b in ((V2((-.0044, 1.6135), (-.0030, 1.6170), (-.0012, 1.6195)), V2((-.0044, 1.6135), (-.0010, 1.6145), (-.0012, 1.6195))), (V2((-.0080, 1.5668), (-.0030, 1.5676), (.0020, 1.5668)), V2((-.0080, 1.5668), (-.0030, 1.5656), (.0020, 1.5668)))):
        if a[0, 1] < 1.6 and expr != 'assuree': a, b = a - [0, .0098], b - [0, .0098]
        P.append(bande(a, b, 'peau' if a[0, 1] > 1.6 else 'levre', .0009, 3, 12, 2, ombre=.69, reflet=5, N=np.tile([-.2, -.86, .47], (36, 1))))

    # ── Marques turquoise, pommette gauche ──
    for a, b, w in (((.0425, 1.6185), (.0620, 1.6250), .0040), ((.0445, 1.6110), (.0605, 1.6160), .0032)):
        a, b = np.array(a), np.array(b); P.append(ruban(np.column_stack([[a, a + (b - a) * .3, a + (b - a) * .7, b], [.0004, w, w * .8, .0003]]), 'cheveux_accent', .0004, 20, ombre=1, reflet=0))

    # ── Anneau doré, oreille gauche ──
    lobe = V[np.argmin(V[:, 2] + 9 * ((V[:, 0] < .076) | (np.abs(V[:, 1] + .052) > .03) | (V[:, 2] < 1.58)))]; ce = lobe + [.0012, .001, -.0062]; R = []
    for a in np.linspace(0, 2 * np.pi, 22, endpoint=False):
        u = np.array([.18 * np.cos(a), np.cos(a) * .98, np.sin(a)]); w = .0013 * (1.25 - .35 * np.sin(a)); R.append([ce + u * .0092 + (u * np.cos(b) + np.array([.98, -.18, 0]) * np.sin(b)) * w for b in np.linspace(0, 2 * np.pi, 6, endpoint=False)])
    a, f = anneaux(R + [R[0]], (False, False)); f = [tuple(v % 132 for v in x) for x in f]
    P.append(dict(V=a[:132], F=f, matiere='metal', trait=np.full(132, .6), W={'Head': np.ones(132)}))
    return P

if __name__ == '__main__':
    sauver('tete', visage('assuree'))
    for e in ('effort', 'douleur'): sauver('tete_' + e, visage(e))
