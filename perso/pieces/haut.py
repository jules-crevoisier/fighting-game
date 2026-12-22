"""Haut de NAYA : ventre, débardeur, blouson. Voir ../FICHE.md.

Le blouson est une seule cage (devants, dos, manches) dessinée point par point puis
subdivisée. Chaque pli est un tracé dans le repère du vêtement : il creuse la maille,
pose une ombre pointue et un trait d'encre au même endroit.
Repères : torse (angle depuis le devant en degrés, z) ; manche (t le long du bras, angle
autour : 0 dehors, 90 devant, 180 côté torse, -90 derrière).
"""
import os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from commun import *
from mathutils import Vector
from mathutils.geometry import barycentric_transform

P = []                                                     # les pièces
A = np.array
def uni(v): v = np.asarray(v, float); return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)
def pas(x, a, b): x = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1); return x * x * (3 - 2 * x)

# ── Support : une surface sur laquelle on dessine, avec ses poids ─────────
class Toile:
    """Maille + repère. pose(u, v) lance un rayon depuis l'axe vers le dehors."""
    def __init__(s, V, F, W, axe, n=None):
        s.V, s.W, s.axe = np.asarray(V, float), W, axe; s.n = normales(V, F) if n is None else n
        s.T = [(f[0], f[i], f[i + 1]) for f in F for i in range(1, len(f) - 1)]; s.b = arbre(s.V, s.T)
    def lire(s, q, k):
        t = list(s.T[k]); a, b, c = s.V[t]; M = np.column_stack([b - a, c - a]); w = np.linalg.lstsq(M, q - a, rcond=None)[0]
        w = np.clip([1 - w.sum(), *w], 0, 1); w /= w.sum(); return uni(w @ s.n[t]), w @ s.W[t]
    def pose(s, U, marge):
        R = []
        for u in np.asarray(U, float):
            o, d = s.axe(*u); h = s.b.ray_cast(Vector(o), Vector(d))
            if h[0] is None: h = s.b.find_nearest(Vector(o + d * .08))
            q = A(h[0]); n, w = s.lire(q, h[2]); R.append((q + n * marge, n, w))
        return [A(x) for x in zip(*R)]
    def proche(s, Q, marge=0):
        R = []
        for q in np.asarray(Q, float):
            h = s.b.find_nearest(Vector(q)); p = A(h[0]); n, w = s.lire(p, h[2]); R.append((p + n * marge, n, w))
        return [A(x) for x in zip(*R)]
class Grille:
    """Toile d'une nappe régulière (nl rangs, nc colonnes) : u et v de 0 à 1."""
    def __init__(s, V, N, W, nc, nl): s.X = np.hstack([V, N, W]).reshape(nl, nc, -1)
    def pose(s, U, marge):
        nl, nc, _ = s.X.shape; U = np.clip(np.asarray(U, float), 0, 1) * [nc - 1, nl - 1]; i = np.minimum(U.astype(int), [nc - 2, nl - 2]); f = U - i; g = lambda a, b: s.X[i[:, 1] + b, i[:, 0] + a]; a, b = f[:, :1], f[:, 1:]
        Y = (g(0, 0) * (1 - a) + g(1, 0) * a) * (1 - b) + (g(0, 1) * (1 - a) + g(1, 1) * a) * b; n = uni(Y[:, 3:6]); return Y[:, :3] + n * marge, n, Y[:, 6:]
def poser(toile, U, marge, m, rangs=1):
    """pose() puis lissage le long des rangs : le trait ne tremble pas sur les facettes."""
    V, N, W = toile.pose(U, marge)
    for _ in range(m): X = V.reshape(rangs, -1, 3); Y = X.copy(); Y[:, 1:-1] = .5 * X[:, 1:-1] + .25 * (X[:, 2:] + X[:, :-2]); V = Y.reshape(-1, 3)
    return V, N, W
def relever(toile, V, N, F, h):
    """Remonte un aplat tant qu'une de ses faces passe sous la toile (qui est facettée)."""
    if not hasattr(toile, 'b'): return V
    F = A([f if len(f) == 4 else (*f, f[-1]) for f in F])
    for _ in range(6):
        M = np.vstack([V[F].mean(1), V[F[:, [0, 1]]].mean(1), V[F[:, [1, 2]]].mean(1), V[F[:, [2, 3]]].mean(1), V[F[:, [3, 0]]].mean(1), V]); Q = [F, F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 3]], F[:, [3, 0]], np.arange(len(V))[:, None]]; I = [i for q in Q for i in q]
        D = uni(np.vstack([N[F].mean(1)] * 5 + [N])); up = np.zeros(len(V))
        for m, d, i in zip(M, D, I):
            t = toile.b.ray_cast(Vector(m + d * .012), Vector(-d), .024)
            if t[0] is not None and t[3] - .012 < h: up[i] = np.maximum(up[i], h - (t[3] - .012))
        if up.max() < 1e-5: break
        V = V + N * np.minimum(up, .004)[:, None]
    return V
def dico(W): return {n: W[:, i] for i, n in enumerate(NOMS) if W[:, i].max() > 1e-4}
def forme(toile, X, Y, mat, ombre=-.1, marge=.0007, n=None, k=None, reflet=0., lisse=0):
    """Aplat dessiné entre deux bords X et Y (points du repère de la toile), pointes comprises."""
    n = n or max(6, 4 * max(len(X), len(Y))); X, Y = (np.asarray(B, float) if len(B) > 2 else np.linspace(B[0], B[-1], 3) for B in (X, Y)); X, Y = courbe(X, n), courbe(Y, n); k = k or 3
    U = np.vstack([X + (Y - X) * i / (k - 1) for i in range(k)]); V, N, W = poser(toile, U, marge, lisse, k)
    F = [(i * n + j, i * n + j + 1, i * n + n + j + 1, i * n + n + j) for i in range(k - 1) for j in range(n - 1)]
    if sum(np.cross(V[f[2]] - V[f[0]], V[f[3]] - V[f[1]]) @ N[f[0]] for f in F) < 0: F = [q[::-1] for q in F]
    V = relever(toile, V, N, F, marge * .7)
    P.append(dict(V=V, F=F, N=N, W=dico(W), matiere=mat, ombre=np.full(len(V), ombre), trait=np.zeros(len(V)), reflet=np.full(len(V), reflet)))
def ligne(toile, C, larg, mat='encre', marge=.0013, n=None, ombre=.5, lisse=0):
    """Trait effilé : C points du repère de la toile, larg en mm (un nombre par point)."""
    C = np.asarray(C, float); n = n or max(7, 5 * len(C)); C = courbe(np.column_stack([C, np.interp(np.linspace(0, 1, len(C)), np.linspace(0, 1, len(larg)), larg)]), n)
    q, N, W = poser(toile, C[:, :2], marge, lisse); c = uni(np.cross(N, np.gradient(q, axis=0))) * np.maximum(C[:, 2:3], 0) / 2000
    F = [(i, i + 1, n + i + 1, n + i) for i in range(n - 1)]
    V = relever(toile, np.vstack([q - c, q + c]), np.vstack([N, N]), F, marge * .7)
    P.append(dict(V=V, F=F, N=np.vstack([N, N]), W=dico(np.vstack([W, W])), matiere=mat, ombre=np.full(2 * n, ombre), trait=np.zeros(2 * n), reflet=np.zeros(2 * n)))
def voisins(F, n):
    I = [(a, b) for f in F for a, b in zip(f, f[1:] + f[:1])]; I = A(I + [(b, a) for a, b in I]); M = sparse.csr_matrix((np.ones(len(I)), (I[:, 0], I[:, 1])), (n, n)); M.data[:] = 1
    return sparse.diags(1 / np.maximum(A(M.sum(1)).ravel(), 1)) @ M

def boucles(F):
    """Chaînes de sommets le long des bords ouverts."""
    E_ = {(a, b) for f in F for a, b in zip(f, f[1:] + f[:1])}; S_ = {a: b for a, b in E_ if (b, a) not in E_}; R = []
    while S_:
        a, b = S_.popitem(); c = [a, b]
        while b in S_: b = S_.pop(b); c.append(b)
        if R and R[-1][0] == c[-1]: R[-1] = c[:-1] + R[-1]
        else: R.append(c)
    return R

# ── Repères ───────────────────────────────────────────────────────────────
def axe_torse(a, z): a = np.radians(a); return A([0, -.02, z]), A([np.sin(a), -np.cos(a), 0])
def bras(s):
    """Repère du bras : origine, axe (longueur comprise), dehors, devant."""
    n = 'Left' if s > 0 else 'Right'; o = J[n + 'Arm']; d = J[n + 'ForeArm'] - o; a = uni(d)
    e = uni(A([s, 0, 0]) - a * a[0] * s); f = A([0, -1., 0]); f = uni(f - a * (f @ a) - e * (f @ e)); return o, d, e, f
def axe_bras(s):
    o, d, e, f = bras(s); return lambda t, p: (o + d * t, e * np.cos(np.radians(p)) + f * np.sin(np.radians(p)))
def param_bras(V, s):
    o, d, e, f = bras(s); r = V - o; return r @ d / (d @ d), np.degrees(np.arctan2(r @ f, r @ e))

# ══ 1. La peau du ventre ══════════════════════════════════════════════════
Tc = arbre(*corps({1, 18, 19}))
def rayon(b, a, z): o, d = axe_torse(a, z); h = b.ray_cast(Vector(o), Vector(d)); return h[3] if h[0] else np.nan
def ventre():
    a = np.r_[np.linspace(-80, 80, 29), np.linspace(80, 280, 21)[1:-1]]; z = np.linspace(1.0, 1.236, 10); m = len(a)
    R = A([[rayon(Tc, x, y) for x in a] for y in z])
    for _ in range(3): R[1:-1] = .5 * R[1:-1] + .125 * (R[:-2] + R[2:]) + .125 * (np.roll(R, 1, 1) + np.roll(R, -1, 1))[1:-1]
    aa, zz = np.meshgrid(a, z); w = np.minimum(abs(aa), abs(aa - 360))
    R += .004 * np.exp(-((w - 78) / 26) ** 2 - ((zz - 1.055) / .03) ** 2) - .004 * np.exp(-((w - 85) / 35) ** 2 - ((zz - 1.14) / .035) ** 2)   # oblique, taille
    R -= .0035 * np.exp(-(w / 5) ** 2) * pas(zz, 1.05, 1.10)                                                               # sillon du milieu
    R += .003 * np.exp(-((w - 17) / 12) ** 2) * pas(zz, 1.06, 1.12)
    V = A([o + d * r for x, y, r in zip(aa.ravel(), zz.ravel(), R.ravel()) for o, d in [axe_torse(x, y)]])
    F = [(i * m + j, i * m + (j + 1) % m, i * m + m + (j + 1) % m, i * m + m + j) for i in range(len(z) - 1) for j in range(m)]
    return V, F
Vv, Fv = ventre(); Wv = poids(Vv)
P.append(dict(V=Vv, F=Fv, matiere='peau', W=dico(Wv), reflet=np.zeros(len(Vv)), angle=180))
peau = Toile(Vv, Fv, Wv, axe_torse)
def dessin_ventre():
    for s, g in ((1, 1.25), (-1, .85)):                      # la lumière vient de sa droite : plus d'ombre à gauche
        S = lambda C: [(s * a, z) for a, z in C]
        # Bord du grand droit : une ombre brisée à chaque étage, l'encre seulement en haut.
        forme(peau, S([(37, 1.212), (32, 1.176), (33, 1.164), (28.5, 1.134), (29, 1.120), (20, 1.070)]), S([(37, 1.212), (34 + 7 * g, 1.182), (33 + 7 * g, 1.158), (29 + 8 * g, 1.140), (28 + 4 * g, 1.112), (20, 1.070)]), 'peau', n=30)
        ligne(peau, S([(37, 1.212), (33.5, 1.188), (32, 1.172), (32.5, 1.160), (30, 1.142)]), [.6, 2.2, 2.6, 1.8, 0], n=18)
        # Étages : l'encre part du milieu et s'éteint, l'ombre s'accroche dessous en pointe.
        for z, l, e in ((1.170, 27 + s, 1.), (1.129 + s * .001, 22 - s, .75)):
            forme(peau, S([(0, z + .004), (6, z - .001), (15, z - .001), (l, z + .008)]), S([(0, z - .013 * g), (5, z - .006), (14, z - .005 - .007 * g), (l, z + .008)]), 'peau')
            ligne(peau, S([(0, z + .002), (6, z - .001), (14, z - .001), (l - 8, z + .003)]), [3 * e, 2.4 * e, 1.2 * e, 0])
        # Aine, hanche, côte.
        forme(peau, S([(72, 1.082), (60, 1.055), (47, 1.036), (33, 1.0)]), S([(72, 1.082), (68, 1.045), (56, 1.018), (46, 1.0)]), 'peau')
        ligne(peau, S([(66, 1.068), (56, 1.048), (44, 1.031), (33, 1.0)]), [0, 2.4, 2.2, 1])
        forme(peau, S([(52, 1.212), (58, 1.175), (72, 1.148)]), S([(52, 1.212), (66, 1.180), (72, 1.148)]), 'peau')
        ligne(peau, S([(53, 1.206), (58, 1.175), (70, 1.150)]), [0, 2., 0])
    ligne(peau, [(0, 1.212), (.4, 1.19), (0, 1.166)], [.6, 1.7, 3]); ligne(peau, [(0, 1.170), (-.4, 1.155), (-.2, 1.146)], [3, 1.6, 0]); ligne(peau, [(.2, 1.141), (.2, 1.134), (0, 1.126)], [0, 1.2, 2.4]); ligne(peau, [(0, 1.130), (.3, 1.112), (0, 1.098)], [2.4, 1.3, 0])
    forme(peau, [(-3, 1.083), (-1.5, 1.078), (0, 1.064)], [(-3, 1.083), (3.4, 1.083), (0, 1.064)], 'peau')
    ligne(peau, [(-3.4, 1.080), (0, 1.0855), (3.4, 1.080)], [0, 2.6, 0]); ligne(peau, [(0, 1.085), (.4, 1.078), (0, 1.070)], [2.6, 2.2, 0])
dessin_ventre()

# Haut du bras, visible seulement au ras de la manche.
for s, z in ((1, 21), (-1, 20)):
    V, F = corps({z}); t, _ = param_bras(V, s); V, F = compacter(V, [f for f in F if min(t[v] for v in f) > .69]); P.append(dict(V=V, F=F, matiere='peau', reflet=np.zeros(len(V))))

# ══ 2. Le débardeur ═══════════════════════════════════════════════════════
BAS_D = 1.208
def cou(p, h):
    """Point du cou à la hauteur h (0 = base du col, 1 = bord) dans la direction p (0 devant)."""
    h = h * 1.45; r = np.radians(p); ax = uni(J['Head'] - J['Neck']); o = J['Neck'] + ax * (.0 + h * .040) + A([0, 0, -.012]); d = A([np.sin(r), -np.cos(r), 0]); d = uni(d - ax * (d @ ax))
    q = arbre_corps().ray_cast(Vector(o), Vector(d)); return o + d * (min(q[3], .067 + .032 * np.cos(r) ** 2) + .008)       # borne : le trapèze part en biais
def debardeur():
    a = np.linspace(0, 360, 49)[:-1]; m = len(a); z = np.linspace(BAS_D, 1.345, 11); w = np.minimum(a, 360 - a)
    R = A([[rayon(Tc, x, y) for x in a] for y in z])
    for i in range(len(z)):                                  # le bras coupe la section : on interpole
        k = np.isnan(R[i]); R[i][k] = np.interp(np.where(k)[0], np.where(~k)[0], R[i][~k])
    R = np.minimum(R, .19 - .03 * np.exp(-((w - 88) / 16) ** 2) * (z[:, None] > 1.27)) + .0045; ra = np.radians(a)
    from scipy.spatial import ConvexHull
    for i in range(len(z)):                                  # tissu tendu entre les seins, pas moulé
        p = np.column_stack([np.sin(ra), -np.cos(ra)]) * R[i][:, None]; h = ConvexHull(p); e = h.equations
        d = np.column_stack([np.sin(ra), -np.cos(ra)]); q = np.min([np.where(d @ n[:2] > 1e-6, -n[2] / np.maximum(d @ n[:2], 1e-6), 9) for n in e], 0); R[i] += (q - R[i]) * .85 * (w < 100)
    H = R.copy(); k = R.argmax(0)                            # et qui tombe droit sous la poitrine
    for j in range(m):
        if w[j] < 75: l = np.interp(z, [z[0], z[k[j]]], [R[0, j], R[k[j], j]]); H[:, j] = np.where(z < z[k[j]], np.maximum(R[:, j], R[:, j] + (l - R[:, j]) * .6), R[:, j])
    R = H; V = [axe_torse(x, y)[0] + axe_torse(x, y)[1] * R[i, j] for i, y in enumerate(z) for j, x in enumerate(a)]
    F = [(i * m + j, i * m + (j + 1) % m, i * m + m + (j + 1) % m, i * m + m + j) for i in range(len(z) - 1) for j in range(m)]
    F = [f for f in F if not (min(w[v % m] for v in f) > 105 and min(V[v][2] for v in f) > 1.235)]      # dos caché par le blouson
    # Plastron : de la ligne des aisselles à la base du col, devant seulement.
    c = list(range(-8, 9)); base = (len(z) - 1) * m; prev = [base + j % m for j in c]; lig = 7; haut = [cou(j * 14, .04) for j in c]
    for i in range(1, lig + 1):
        u = i / lig; pts = [V[base + j % m] * (1 - u) + haut[k_] * u for k_, j in enumerate(c)]; pts = pts if i == lig else projeter(pts, None, .0055); ids = list(range(len(V), len(V) + len(c))); V += list(pts)
        F += [(prev[q], prev[q + 1], ids[q + 1], ids[q]) for q in range(len(c) - 1)]; prev = ids
    V = A(V); L = voisins(F, len(V)); fixe = A([i < m or i >= len(V) - len(c) for i in range(len(V))])
    for _ in range(5): V = np.where(fixe[:, None], V, .5 * V + .5 * (L @ V))
    for i, v in enumerate(V):
        if abs(v[0]) > .125: continue                         # flanc caché sous le blouson
        h = arbre_corps().find_nearest(Vector(v)); e = (A(v) - A(h[0])) @ A(h[1])
        if e < .004: V[i] = v + A(h[1]) * (.004 - e)
    return V, F
Vd, Fd = debardeur(); Wd = poids(Vd, ['Spine', 'LeftShoulder', 'RightShoulder', 'Neck']); L = voisins(Fd, len(Vd))
for _ in range(3): Wd = .5 * Wd + .5 * (L @ Wd)
P.append(dict(V=Vd, F=Fd, matiere='haut', W=dico(Wd), angle=180, reflet=np.zeros(len(Vd)))); tissu = Toile(Vd, Fd, Wd, axe_torse)
def bande(C0, C1, ep, mat, W, ombre=.5, **o):
    """Bande plate fermée entre deux boucles, en relief de ep."""
    m = len(C0); c = (C0 + C1) / 2; n = uni(np.cross(np.roll(C0, -1, 0) - np.roll(C0, 1, 0), C1 - C0)); n *= np.sign((n * (c - c.mean(0))).sum(1).mean())
    V, F = anneaux([C0 - n * ep * .4, C0 + n * ep, C1 + n * ep, C1 - n * ep * .4], (False, False)); F = F if o.pop('sens', 1) > 0 else [f[::-1] for f in F]
    P.append(dict(V=V, F=F, matiere=mat, W=dico(np.vstack(W if isinstance(W, list) else [W] * 4)), angle=50, **o)); return V, F
a = np.linspace(0, 360, 49)[:-1]
b0, _, w0 = tissu.pose([(x, BAS_D + .0005) for x in a], .000); b1, _, _ = tissu.pose([(x, BAS_D + .019) for x in a], .000); b0[:, 2] -= .004
bande(b0, b1, .0035, 'haut', w0, reflet=np.zeros(192))
c0 = A([cou(x, -.08) for x in np.linspace(0, 360, 33)[:-1]]); c1 = A([cou(x, .80) for x in np.linspace(0, 360, 33)[:-1]]); c2 = A([cou(x, 1.0) for x in np.linspace(0, 360, 33)[:-1]])
w0 = tissu.proche(c0)[2]; w1 = .6 * w0 + .4 * poids(c1)       # le col tient au plastron et suit un peu le cou
bande(c0, c1, .001, 'haut', [w0, w0, w1, w1], reflet=np.zeros(128)); bande(c1, c2, .0035, 'haut', w1, reflet=np.zeros(128))
def dessin_debardeur():
    for s in (1, -1):
        S = lambda C: [(s * a, z) for a, z in C]
        forme(tissu, S([(5, 1.240), (22, 1.233), (44, 1.236), (70, 1.258)]), S([(5, 1.240), (20, 1.241), (44, 1.253), (70, 1.280)]), 'haut', n=16)
        ligne(tissu, S([(9, 1.238), (24, 1.2325), (42, 1.236)]), [0, 1.8, 0])
    forme(tissu, [(40, 1.418), (32, 1.37), (29, 1.325), (35, 1.29), (38, 1.262), (45, 1.225)], [(40, 1.418), (50, 1.37), (60, 1.325), (64, 1.29), (66, 1.262), (66, 1.225)], 'haut')
    # Tensions entre les deux pointes, et un pli qui part de l'aisselle.
    ligne(tissu, [(-24, 1.300), (-10, 1.293), (6, 1.297)], [0, 1.8, 0]); ligne(tissu, [(22, 1.314), (10, 1.309), (-4, 1.316)], [0, 1.5, 0]); ligne(tissu, [(-40, 1.352), (-30, 1.330), (-24, 1.322)], [2, 1.6, 0])
dessin_debardeur()

# ══ 3. Le blouson ═════════════════════════════════════════════════════════
# Demi-cage gauche. Colonnes du bas : bord, devant, côté devant, côté, côté dos, dos, col, milieu dos.
BASR = [  # z, puis (x, y) par colonne
    (1.172, [(.112, -.138), (.138, -.122), (.157, -.080), (.166, -.018), (.150, .052), (.108, .090), (.060, .102), (0, .104)]),
    (1.190, [(.119, -.152), (.156, -.139), (.187, -.096), (.196, -.018), (.178, .068), (.126, .114), (.066, .125), (0, .127)]),
    (1.235, [(.113, -.165), (.152, -.152), (.184, -.102), (.192, -.018), (.176, .076), (.126, .121), (.066, .131), (0, .132)]),
    (1.290, [(.106, -.179), (.142, -.161), (.176, -.104), (.186, -.015), (.174, .080), (.126, .128), (.066, .137), (0, .138)]),
    (1.330, [(.100, -.174), (.134, -.152), (.168, -.092), (.182, -.008), (.174, .078), (.126, .126), (.066, .135), (0, .136)])]
DEV = [[(.092, -.150, 1.372), (.126, -.129, 1.374), (.166, -.080, 1.376)], [(.086, -.116, 1.412), (.124, -.096, 1.414), (.172, -.054, 1.416)]]
COUT = [(.086, .008, 1.494), (.130, .010, 1.488), (.182, .012, 1.474)]                 # couture d'épaule, du col à la pointe
DOS = [[(.176, .080, 1.380), (.128, .122, 1.380), (.066, .130, 1.380), (0, .131, 1.380)], [(.180, .062, 1.432), (.130, .098, 1.436), (.066, .114, 1.436), (0, .118, 1.436)]]
ENCOL = [(.052, .076, 1.488), (0, .092, 1.482)]                                         # encolure du dos
MANCHE = [  # t, rayons (mm) : dehors, dehors devant, devant, dedans devant, dedans, dedans derrière, derrière, dehors derrière
    (.17, [70, 72, 70, 60, 53, 60, 72, 72]), (.38, [76, 80, 77, 62, 53, 62, 80, 79]), (.58, [80, 86, 83, 64, 54, 66, 87, 84]),
    (.71, [88, 95, 91, 70, 58, 72, 96, 92]), (.80, [84, 90, 87, 69, 58, 71, 91, 88]), (.832, [62, 64, 62, 57, 54, 57, 64, 64]), (.856, [55, 55, 55, 53, 51, 53, 55, 55])]
def cage():
    V, F, T = [], [], []
    def pt(p): V.append(p); return len(V) - 1
    dosm = {}
    for s in (1, -1):
        def q(p, k=None):
            if s < 0 and k in dosm: return dosm[k]
            i = pt((s * p[0], p[1], p[2]))
            if k: dosm[k] = i
            return i
        def f(l, tag): F.append(tuple(l) if s > 0 else tuple(l[::-1])); T.append((tag, s))
        R = [[q((x, y, z), ('b', i) if j == 7 else None) for j, (x, y) in enumerate(c)] for i, (z, c) in enumerate(BASR)]
        for i in range(4):
            for j in range(7): f((R[i][j], R[i][j + 1], R[i + 1][j + 1], R[i + 1][j]), 'bas' + str(j))
        c = [q(p) for p in COUT]; e = [q(ENCOL[0]), q(ENCOL[1], 'e')]
        D = [R[4][:3]] + [[q(p) for p in l] for l in DEV] + [c]
        for i in range(3):
            for j in range(2): f((D[i][j], D[i][j + 1], D[i + 1][j + 1], D[i + 1][j]), 'dev%d%d' % (i, j))
        B = [R[4][4:]] + [[q(p, ('d', i) if j == 3 else None) for j, p in enumerate(l)] for i, l in enumerate(DOS)]
        B += [[c[2], c[1], c[0], None]]
        for i in range(2):
            for j in range(3): f((B[i][j], B[i][j + 1], B[i + 1][j + 1], B[i + 1][j]), 'dos%d%d' % (i, j))
        f((B[2][0], B[2][1], c[1], c[2]), 'dos20'); f((B[2][1], B[2][2], c[0], c[1]), 'dos21'); f((B[2][2], B[2][3], e[1], e[0]), 'dos22'); F.append((B[2][2], e[0], c[0]) if s > 0 else (c[0], e[0], B[2][2])); T.append(('dos23', s))
        # Emmanchure : dehors, devant ×2, aisselle devant, côté, aisselle dos, dos ×2.
        prev = [c[2], D[2][2], D[1][2], R[4][2], R[4][3], R[4][4], B[1][0], B[2][0]]; o, d, u, w = bras(1)
        for i, (t, r) in enumerate(MANCHE):
            ids = [q(o + d * t + (u * np.cos(p) + w * np.sin(p)) * x * .00108) for x, p in zip(r, np.radians(np.arange(8) * 45))]
            for j in range(8): k = (j + 1) % 8; f((prev[j], prev[k], ids[k], ids[j]), 'manE' if i == 0 and j in (0, 7) else 'man%d' % i)
            prev = ids
    return A(V, float), F, T
Vc, Fc, Tc_ = cage()
NIV = 2; Vb, Fb = lisser(Vc, Fc, NIV); tag = []
# Étiquettes : la subdivision ajoute les faces dans l'ordre de la cage (n coins -> n faces, puis 4).
for f_, t_ in zip(Fc, Tc_): tag += [t_] * (len(f_) * 4 ** (NIV - 1))
assert len(tag) == len(Fb), (len(tag), len(Fb))
estm = A([t[0].startswith('man') for t in tag]); cote = A([t[1] for t in tag])
sm = {s: np.zeros(len(Vb), bool) for s in (1, -1)}; tor = np.zeros(len(Vb), bool)
for f_, m_, s_ in zip(Fb, estm, cote):
    for v in f_:
        if m_: sm[s_][v] = True
        else: tor[v] = True
# Poids : la manche lit le bras, le torse lit le tronc, puis on fond le tout à l'emmanchure.
Q = Vb.copy()
for s in (1, -1):
    m = sm[s]; o, d, e, f = bras(s); t, p = param_bras(Vb[m], s); p = np.radians(p); Q[m] = o + d * np.clip(t, .0, 1)[:, None] + (e * np.cos(p)[:, None] + f * np.sin(p)[:, None]) * .045
Wb = poids(Q); Lb = voisins(Fb, len(Vb))
Wt = poids(Vb[tor & ~sm[1] & ~sm[-1]], ['Spine', 'LeftShoulder', 'RightShoulder']); Wb[tor & ~sm[1] & ~sm[-1]] = Wt
for c_ in ('Left', 'Right'):                                 # la manche tient au bras : le coude plie dedans
    a, b = NOMS.index(c_ + 'Arm'), NOMS.index(c_ + 'ForeArm'); k = [i for i, n in enumerate(NOMS) if n.startswith(c_ + 'ForeArm')]; x = Wb[:, k] * .8; Wb[:, k] -= x; Wb[:, a] += x.sum(1)
for _ in range(14): Wb = .5 * Wb + .5 * (Lb @ Wb)

# Plis : (repère, tracé, profondeur mm, demi-largeur mm, bourrelet mm).
PLIS = {1: [], -1: [], 0: []}
def pli(o, C, prof=10, larg=11, omb=16, enc=2.6, bour=6, dents=(0, .8, 1, 0)): PLIS[o].append((C, prof, larg, bour, omb, enc, dents))
Z2 = (0, .55, 1, .5, .75, 0); Z1 = (0, 1, .45, .6, 0)          # profils d'ombre : pointes doubles
# Manche gauche : le tissu remonté se tasse au-dessus du coude, puis tire depuis l'aisselle.
pli(1, [(.33, -84), (.46, -40), (0.550, -8), (0.570, 34), (0.670, 66)], 13, 12, 25, 3.2, 8, Z2)
pli(1, [(0.520, 118), (0.650, 84), (0.720, 40), (0.680, 4)], 12, 11, 19, 3, 7, Z1)
pli(1, [(0.550, -130), (0.650, -84), (0.760, -44), (0.770, -6)], 12, 11, 18, 3, 7, Z2)
pli(1, [(.19, 92), (.26, 80), (.37, 60), (.40, 44)], 9, 11, 24, 3, 4, (0, 1, .6, 0))
pli(1, [(.23, -98), (.29, -95), (.36, -90), (0.500, -62)], 9, 11, 22, 2.8, 4, (0, 1, .6, 0))
# Manche droite : même logique, autre dessin.
pli(-1, [(.30, 80), (.42, 44), (0.530, 14), (0.540, -30), (0.650, -64)], 13, 12, 25, 3.2, 8, Z2)
pli(-1, [(0.520, -116), (0.630, -80), (0.710, -38), (0.670, 0)], 12, 11, 19, 3, 7, Z1)
pli(-1, [(0.590, 124), (0.670, 84), (0.760, 48), (0.760, 6)], 12, 11, 18, 3, 7, Z2)
pli(-1, [(.20, 98), (.25, 93), (.30, 88), (.44, 86)], 9, 11, 20, 2.8, 4, (0, 1, .6, 0))
pli(-1, [(.24, -90), (.30, -80), (.38, -62), (.42, -46)], 9, 11, 24, 3, 4, (0, 1, .6, 0))
# Corps (angle, z) : tension depuis l'aisselle, bouffant au-dessus du bord côtelé.
pli(0, [(57, 1.336), (51, 1.310), (43, 1.290), (35, 1.284)], 9, 11, 22, 2.8, 4, (0, 1, .5, 0))
pli(0, [(-56, 1.336), (-51, 1.312), (-44, 1.280), (-37, 1.268)], 9, 11, 22, 2.8, 4, (0, 1, .5, 0))
pli(0, [(132, 1.342), (137, 1.322), (146, 1.300), (170, 1.294)], 10, 12, 26, 3, 5, (0, 1, .5, .55, 0))
pli(0, [(227, 1.350), (224, 1.332), (222, 1.318), (207, 1.316)], 10, 12, 22, 3, 5, (0, 1, .5, 0))
pli(0, [(240, 1.262), (222, 1.262), (204, 1.248), (186, 1.226)], 9, 11, 18, 2.6, 4, (0, .6, 1, .4, 0))
# Godets : le tissu qui bouffe au-dessus du bord côtelé, une dent d'ombre et son trait (angle, largeur, hauteur, penché).
GODETS = [(44, 8, .050, 7), (60, 9, .034, -6), (-46, 9, .042, -8), (112, 8, .034, 6), (129, 10, .058, 9), (150, 8, .030, -5), (174, 9, .046, 6), (201, 8, .034, -6), (226, 10, .060, -8), (243, 8, .036, 5)]
RT = .165                                                   # rayon qui convertit l'angle du torse en mètres
def plan(o, C):
    """Repère d'un pli -> mètres à plat (x autour, y vers le bas)."""
    C = np.asarray(C, float); return np.column_stack([np.radians(C[:, 1]) * .085, C[:, 0] * .268]) if o else np.column_stack([np.radians(C[:, 0]) * RT, -C[:, 1]])
def deplan(o, X): return np.column_stack([X[:, 1] / .268, np.degrees(X[:, 0] / .085)]) if o else np.column_stack([np.degrees(X[:, 0] / RT), -X[:, 1]])
def cotes_pli(X):
    """Sens de l'ombre le long d'un pli à plat : vers le bas du vêtement."""
    g = np.gradient(X, axis=0); h = uni(np.column_stack([-g[:, 1], g[:, 0]])); m = h.mean(0); return h * (np.sign(m[1] if abs(m[1]) > .3 else m[0]) or 1)
def brise(C, n):
    """Ligne brisée à peine arrondie."""
    C = np.asarray(C, float); l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]; X = np.column_stack([np.interp(np.linspace(0, l[-1], n), l, C[:, i]) for i in (0, 1)])
    for _ in range(max(1, n // 20)): X[1:-1] = .5 * X[1:-1] + .25 * (X[2:] + X[:-2])
    return X
def plat(V, o):
    if o: t, p = param_bras(V, o); return plan(o, np.column_stack([t, p])), 2 * np.pi * .085, sm[o] * (1 - pas(t, .77, .83))
    return plan(0, np.column_stack([np.degrees(np.arctan2(V[:, 0], -(V[:, 1] + .02))), V[:, 2]])), 2 * np.pi * RT, tor * 1.
def ecart(X, tour, C, h):
    """Distance signée (mm, positive côté ombre) à un pli, et position le long du pli (-1 à 1)."""
    n = len(X); R = np.full(n, 1e9); D = np.zeros(n); K = np.zeros(n)
    for dp in (0, tour, -tour):
        dd = X[:, None] + A([dp, 0]) - C[None]; q = np.hypot(dd[..., 0], dd[..., 1]) * 1000; i = q.argmin(1); m = q[np.arange(n), i]; d = (dd[np.arange(n), i] * h[i]).sum(1) * 1000; g = m < R; R[g], D[g], K[g] = m[g], np.where(d < 0, -m, m)[g], (i[g] / (len(C) - 1)) * 2 - 1
    return R, D, K
AR = A(sorted({(min(a, b), max(a, b)) for f in Fb for a, b in zip(f, f[1:] + f[:1])}))
def creuser(V):
    V = V.copy(); bords_ = np.zeros(len(V), bool)
    for c in boucles(Fb): bords_[c] = True
    for o in (1, -1, 0):                                     # la maille s'aligne sur chaque pli : arête nette
        for C, *_ in PLIS[o]:
            C = brise(plan(o, C), 60); h = cotes_pli(C); X, tour, m = plat(V, o); R_, d, k = ecart(X, tour, C, h); a, b = AR.T; q = (d[a] * d[b] < 0) & (R_[a] < 22) & (R_[b] < 22) & (abs(k[a]) < .985) & (abs(k[b]) < .985) & (m[a] > 0) & (m[b] > 0)
            a, b = a[q], b[q]; t = abs(d[a]) / (abs(d[a]) + abs(d[b])); src = np.where(t < .5, a, b); dst = np.where(t < .5, b, a); t = np.minimum(t, 1 - t); V0 = V.copy(); vu = set()
            for i in np.argsort(t):
                if src[i] not in vu and not bords_[src[i]]: vu.add(src[i]); V[src[i]] = V0[src[i]] + (V0[dst[i]] - V0[src[i]]) * t[i]
    n = normales(V, Fb); D = np.zeros(len(V))
    for o in (1, -1, 0):
        X, tour, m = plat(V, o)
        for C, prof, larg, bour, *_ in PLIS[o]:
            C = brise(plan(o, C), 60); r, d, k = ecart(X, tour, C, cotes_pli(C)); f = np.sqrt(np.maximum(1 - k ** 2, 0)); b = pas(d, 1., 5)
            D += m * f * (-prof * b * np.exp(-(r / larg / 1.4) ** 2) + bour * (1 - b) * np.exp(-(r / larg / 1.3) ** 2)) / 1000
        if not o:
            for a0, l, h, p in GODETS: x = (np.degrees(X[:, 0] / RT) - a0 + 180) % 360 - 180; q = np.clip((V[:, 2] - 1.178) / h, 0, 1); D -= m * .009 * np.exp(-((x - p * q) / (l * (1.1 - .7 * q))) ** 2) * (1 - q) * pas(V[:, 2], 1.171, 1.182)
    return V + n * D[:, None]
Vj = creuser(Vb); Nj = uni(normales(Vj, Fb) + .6 * normales(Vb, Fb))
def morceau(g): return [f for f, k in zip(Fb, g) if k]
EP = .006
est = lambda *n: A([t[0] in n for t in tag])
EMP = est('dev20', 'dev21', 'dos20', 'dos21', 'dos22', 'dos23', 'manE')                 # empiècement d'épaule
def piece(F, V=Vj, mat='veste', sens=1, **o):
    v, f, n, w, *x = compacter(V, F, Nj * sens, Wb, *o.values()); f = f if sens > 0 else [q[::-1] for q in f]
    P.append(dict(V=v, F=f, matiere=mat, W=dico(w), **({'N': n} if o.pop('lisse', True) is not False else {}), **dict(zip(o, x)))); return v, f
zero = np.zeros(len(Vj))
piece(morceau(~EMP), reflet=zero)
def relief(F, ep, mat):
    """Pièce rapportée : décollée de ep, avec sa tranche."""
    v, f, n, w = compacter(Vj, F, Nj, Wb); m = len(v); E_ = {(a, b) for q in f for a, b in zip(q, q[1:] + q[:1])}
    P.append(dict(V=np.vstack([v + n * ep, v - n * .001]), F=f + [(b, a, m + a, m + b) for a, b in E_ if (b, a) not in E_], matiere=mat, W=dico(np.vstack([w, w])), reflet=np.zeros(2 * m), angle=50))
relief(morceau(EMP), .003, 'veste_bord')
def doublure():
    V, F = lisser(Vc, Fc, 1); t = [x for f_, x in zip(Fc, Tc_) for _ in f_]; n = normales(V, F); E_ = {(a, b) for f in F for a, b in zip(f, f[1:] + f[:1])}; b = np.zeros(len(V), bool)
    for x, y in E_:
        if (y, x) not in E_: b[[x, y]] = True
    q = projeter(V[b], (Vj, Fb)); n0 = arbre(Vb, Fb); W = Toile(Vb, Fb, Wb, None).proche(V)[2]; V = V - n * .014; V[b] = q - n[b] * EP
    v, f, m, w = compacter(V, [f[::-1] for f, x in zip(F, t) if x[0] not in ('man0', 'man1', 'man2', 'man3', 'man4', 'man5', 'manE', 'bas3', 'man6')], -n, W); P.append(dict(V=v, F=f, N=m, matiere='doublure', W=dico(w), ombre=np.full(len(v), .25), reflet=np.zeros(len(v)), trait=np.zeros(len(v))))
doublure()
torse = Toile(Vj, morceau(~estm), Wb, axe_torse, Nj); manche = {s: Toile(Vj, morceau(estm & (cote == s)), Wb, axe_bras(s), Nj) for s in (1, -1)}


# ── Bord côtelé, poignets, col, fermeture ─────────────────────────────────
def cotes(C, W, bas, haut, n, ferme, rentre=.004, saillie=.0032, bombe=.004):
    """Bord côtelé : C la ligne d'attache, bas le sens de descente, n côtes. Les creux sont à l'ombre."""
    pr = [(0, 0), (.14, 1), (.62, 1), (.76, 0)]; u = A([(i + a) / n for i in range(n) for a, _ in pr] + ([] if ferme else [1.])); rel = A([b for _ in range(n) for _, b in pr] + ([] if ferme else [0]))
    l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]; l /= l[-1]; I = lambda X: np.column_stack([np.interp(u, l, X[:, i]) for i in range(X.shape[1])])
    c, w = I(C), I(W); b = uni(I(np.broadcast_to(bas, C.shape))); tg = uni(np.roll(c, -1, 0) - np.roll(c, 1, 0) if ferme else np.gradient(c, axis=0)); nn = uni(np.cross(tg, b)); g = c.mean(0); nn *= np.sign(((c - g) * nn).sum(1).mean())
    R, O = [], []
    for h, e, o in ((-.009, -.004, .0), (.0, 0, .5), (.5, bombe, .5), (1, .0, .5), (1, -.007, .1)):
        k = rel if o == .5 else rel * 0; R.append(c + b * h * (haut if h > 0 else 1) + nn * (e - rentre + saillie * k)[:, None]); O.append(np.where(k > .5, o, 0.))
    m = len(u); V = np.vstack(R); F = [(i * m + j, i * m + (j + 1) % m, i * m + m + (j + 1) % m, i * m + m + j) for i in range(len(R) - 1) for j in range(m if ferme else m - 1)]
    if sum(np.cross(V[f[2]] - V[f[0]], V[f[3]] - V[f[1]]) @ nn[f[0] % m] for f in F[m:3 * m]) < 0: F = [f[::-1] for f in F]
    if not ferme: F += [tuple(i * m for i in range(len(R))), tuple(i * m + m - 1 for i in range(len(R) - 1, -1, -1))]
    P.append(dict(V=V, F=F, matiere='veste_bord', W=dico(np.vstack([w] * len(R))), ombre=np.concatenate(O), reflet=np.zeros(len(V)), angle=50)); return V
B = boucles(Fb); bord = {}
for c in B:
    v = Vj[c]
    if len(c) < 60 and v[:, 2].max() < 1.26 and abs(v[:, 0]).min() > .1:
        s = 1 if v[0, 0] > 0 else -1; c = c + c[:1]; cotes(Vj[c], Wb[c], uni(bras(s)[1]), .030, 12, True)
    else: grand = c
g = grand; iz = Vb[g][:, 2]; basse = iz < 1.1735; k = next(i for i in range(len(g)) if basse[i] and not basse[i - 1]); g = g[k:] + g[:k]; m_ = int(basse.sum()); OURLET = g[:m_]; TOUR = g[m_ - 1:] + g[:1]
cotes(Vj[OURLET], Wb[OURLET], A([0, 0, -1.]), .036, 31, False)
# Col : du devant gauche au devant droit, trois rangs (base, milieu, bord).
COL = [  # base, milieu, bord
    [(.088, -.110, 1.412), (.112, -.130, 1.470), (.150, -.146, 1.540)],
    [(.092, -.050, 1.462), (.122, -.066, 1.515), (.152, -.076, 1.582)],
    [(.086, .010, 1.482), (.118, .008, 1.532), (.143, .008, 1.592)],
    [(.056, .072, 1.480), (.080, .088, 1.530), (.096, .104, 1.588)],
    [(0, .090, 1.474), (0, .112, 1.525), (0, .128, 1.580)]]
def col():
    C = COL + [[(-x, y, z) for x, y, z in r] for r in COL[-2::-1]]; nc, nr = 41, 7
    r = [courbe(A([c[i] for c in C]), nc) for i in range(3)]; G = A([courbe(A([a[j] for a in r]), nr) for j in range(nc)])      # (colonnes, rangs, 3)
    V = G.transpose(1, 0, 2).reshape(-1, 3); F = [(i * nc + j, i * nc + j + 1, i * nc + nc + j + 1, i * nc + nc + j) for i in range(nr - 1) for j in range(nc - 1)]
    N = normales(V, F); k = np.sign((N * (V - A([0, 0, 1.5])))[:, :2].sum()); F = F if k > 0 else [f[::-1] for f in F]; N *= k
    _, _, w0 = torse.proche(V[:nc]); S2 = np.zeros(len(NOMS)); S2[NOMS.index('Spine2')] = .55; S2[NOMS.index('Neck')] = .45; h = np.repeat(np.linspace(0, 1, nr), nc)[:, None]; h = pas(h, 0, .5)
    return V, F, N, np.tile(w0, (nr, 1)) * (1 - h) + S2 * h, nc, nr
Vk, Fk, Nk, Wk, nc, nr = col(); EC = .012                 # le rendu recule la doublure de 4 mm : garder de la marge
P.append(dict(V=Vk, F=Fk, N=Nk, matiere='veste', W=dico(Wk), reflet=np.zeros(len(Vk))))
P.append(dict(V=Vk - Nk * EC, F=[f[::-1] for f in Fk], N=-Nk, matiere='doublure', W=dico(Wk), reflet=np.zeros(len(Vk)), ombre=np.repeat(np.linspace(.0, .45, nr), nc), trait=np.zeros(len(Vk))))
def liseré(C, N, W, dedans, ep, larg, mat, sort=.0015, bout=0, **o):
    """Passepoil en U à cheval sur un bord : C le bord, N la normale dehors, dedans le sens de la pièce."""
    if bout: C = C.copy(); C[0] += uni(C[0] - C[1]) * bout; C[-1] += uni(C[-1] - C[-2]) * bout
    R = [C + dedans * larg + N * .0002, C + dedans * larg * .8 + N * sort, C - dedans * (.0062 if mat == 'veste_bord' and not bout else sort) + N * sort, C - dedans * (.0062 if mat == 'veste_bord' and not bout else sort) - N * (ep + sort), C + dedans * larg * .8 - N * (ep + sort), C + dedans * larg - N * (ep + .0002)]
    n = len(C); V = np.stack(R, 1).reshape(-1, 3); F = [(i * 6 + j, i * 6 + j + 1, i * 6 + 7 + j, i * 6 + 6 + j) for i in range(n - 1) for j in range(5)] + [(5, 4, 3, 2, 1, 0), tuple(6 * n - 6 + j for j in range(6))]
    if np.cross(V[F[1][2]] - V[F[1][0]], V[F[1][3]] - V[F[1][1]]) @ N[0] < 0: F = [f[::-1] for f in F]
    P.append(dict(V=V, F=F, matiere=mat, W=dico(np.repeat(W, 6, 0)), angle=50, reflet=np.zeros(len(V)), **o))
b = list(range((nr - 1) * nc, nr * nc)); liseré(Vk[b], Nk[b], Wk[b], uni(Vk[[i - nc for i in b]] - Vk[b]), EC, .012, 'veste_bord', .0024, .005)
# Fermeture : du bas du devant à la pointe du col, sur chaque bord.
def fermeture(s):
    T_ = [i for i in TOUR if Vj[i, 0] * s > .05]; T_ = sorted(T_, key=lambda i: Vj[i, 2]); T_ = [i for i in T_ if Vj[i, 2] < 1.415 and Vj[i, 1] < -.09]
    nb = {i: [] for i in T_}
    for f in Fb:
        for v in f:
            if v in nb: nb[v] += [x for x in f if x not in nb]
    C = Vj[T_]; N = Nj[T_]; W = Wb[T_]; D = uni(A([Vj[nb[i]].mean(0) for i in T_]) - C); D = uni(D - N * (D * N).sum(1, keepdims=True))
    e = [i * nc + (0 if s > 0 else nc - 1) for i in range(1, nr)]; d = [i + (1 if s > 0 else -1) for i in e]
    C = np.vstack([C, Vk[e]]); N = np.vstack([N, Nk[e]]); W = np.vstack([W, Wk[e]]); D = np.vstack([D, uni(Vk[d] - Vk[e])])
    def doux(X):
        for _ in range(14): X = np.vstack([X[:1], .5 * X[1:-1] + .25 * (X[2:] + X[:-2]), X[-1:]])
        return X
    X = courbe(np.hstack([C, N, D, W]), 32); C, N, D, W = X[:, :3], uni(doux(X[:, 3:6])), uni(doux(X[:, 6:9])), X[:, 9:]
    liseré(C, N, W, D, EP, .011, 'veste_bord')
    X = courbe(np.hstack([C, N, D, W]), 47); C, N, D, W = X[:, :3], uni(doux(X[:, 3:6])), uni(doux(X[:, 6:9])), X[:, 9:]; T = uni(np.gradient(C, axis=0)); V, F, w = [], [], []
    for i in range(1, 46):
        o = C[i] - N[i] * EP / 2 - D[i] * .0038; n0 = len(V)
        for a, b_, c_ in ((-1, -1, -1), (1, -1, -1), (1, 1, -1), (-1, 1, -1), (-1, -1, 1), (1, -1, 1), (1, 1, 1), (-1, 1, 1)): V.append(o + D[i] * a * .0032 + T[i] * b_ * .0021 + N[i] * c_ * .0056); w.append(W[i])
        q = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (2, 3, 7, 6), (0, 4, 7, 3)]; h = np.sign(np.linalg.det(A([D[i], T[i], N[i]]))); F += [tuple(n0 + x for x in (f if h > 0 else f[::-1])) for f in q]
    P.append(dict(V=A(V), F=F, matiere='metal', W=dico(A(w)), angle=20, trait=np.full(len(V), .35)))
    if s > 0:                                                # le curseur, resté en bas à gauche
        def bloc(o, d, t, n, a, b, c, w): V = A([o + d * x * a + t * y * b + n * z * c for z in (-1, 1) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]); F = [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]; F = F if np.linalg.det(A([d, t, n])) > 0 else [f[::-1] for f in F]; P.append(dict(V=V, F=F, matiere='metal', W=dico(np.tile(w, (8, 1))), angle=20, trait=np.full(8, .8)))
        i = 3; o = C[i] - D[i] * .003 - N[i] * EP / 2; bloc(o, D[i], T[i], N[i], .0062, .008, .0075, W[i]); b_ = A([0, 0, -1.]); n_ = uni(N[i] - b_ * (N[i] @ b_)); bloc(o + N[i] * .010 + b_ * .013, uni(np.cross(n_, b_)), b_, n_, .0038, .013, .0014, W[i])
for s in (1, -1): fermeture(s)

# ── Dessin du blouson : plis, coutures ────────────────────────────────────
def encrer(o):
    T_ = manche[o] if o else torse
    for C, prof, larg, bour, omb, enc, dents in PLIS[o]:
        X = brise(plan(o, C), 26); h = cotes_pli(X); q = np.interp(np.linspace(0, 1, 26), np.linspace(0, 1, len(dents)), dents)[:, None] * omb / 1000
        forme(T_, deplan(o, X - h * .001), deplan(o, X + h * q), 'veste', n=22, k=3, marge=.0014, lisse=1); ligne(T_, deplan(o, X), [.4, enc, enc, enc * .6, 0], n=24, marge=.0022, lisse=1)
    if not o:
        for a, l, h, p in GODETS:
            forme(torse, [(a - l * .15, 1.178), (a + p * .35, 1.178 + h * .5), (a + p, 1.178 + h)], [(a + l, 1.178), (a + l * .4 + p * .5, 1.178 + h * .42), (a + p, 1.178 + h)], 'veste', marge=.001)
            ligne(torse, [(a - l * .15, 1.178), (a + p * .35, 1.178 + h * .5), (a + p, 1.178 + h)], [2.6, 2, 0], marge=.002)
for o in (1, -1, 0): encrer(o)
ligne(torse, [(180, 1.400), (180, 1.33), (180, 1.25), (180, 1.18)], [1.2, 1.2, 1.2, 1.2], marge=.0014, n=24)      # couture du dos
# Éclats : quelques pans clairs et anguleux, sur les bosses tournées vers le jour.
def eclat(o, X, Y): forme(manche[o] if o else torse, X, Y, 'veste', ombre=.6, marge=.0012, reflet=4., n=12)
eclat(-1, [(.20, 34), (.30, 26), (.41, 22)], [(.20, 34), (.27, 38), (.41, 22)]); eclat(-1, [(.61, 44), (.66, 22), (.67, 8)], [(.61, 44), (.63, 24), (.67, 8)])
eclat(1, [(.62, 14), (.64, 0), (.71, -20)], [(.62, 14), (.68, 0), (.71, -20)]); eclat(1, [(.19, 58), (.26, 48), (.30, 50)], [(.19, 58), (.23, 54), (.30, 50)])
eclat(0, [(-43, 1.385), (-40, 1.355), (-42, 1.318)], [(-43, 1.385), (-46, 1.350), (-42, 1.318)]); eclat(0, [(43, 1.385), (46, 1.355), (42, 1.325)], [(43, 1.385), (41, 1.355), (42, 1.325)])
def ecusson(t0, p0):
    """Épaule gauche : un soleil qui se lève sur deux vagues."""
    T_ = manche[1]; loc = lambda X: np.column_stack([t0 + A(X, float)[:, 1] / 268, p0 - np.degrees(A(X, float)[:, 0] / 85)])
    def aplat(C, mat, h, tr=0., c=(0, 0)):
        C = A(C, float); m = len(C); c = A(c, float); U = np.vstack([c + (C - c) * k for k in (1, .66, .33)] + [[c]]); V, N, W = T_.pose(loc(U), h)
        for _ in range(4): N = uni(N * .5 + N.mean(0) * .5)
        F = [(i * m + j, i * m + (j + 1) % m, i * m + m + (j + 1) % m, i * m + m + j) for i in range(2) for j in range(m)] + [(2 * m + j, 2 * m + (j + 1) % m, 3 * m) for j in range(m)]
        if tr: V0, _, _ = T_.pose(loc(C), -.001); F += [(len(V) + j, len(V) + (j + 1) % m, (j + 1) % m, j) for j in range(m)]; V = np.vstack([V, V0]); N = np.vstack([N, N[:m]]); W = np.vstack([W, W[:m]])
        if np.cross(V[F[0][2]] - V[F[0][0]], V[F[0][3]] - V[F[0][1]]) @ N[0] < 0: F = [f[::-1] for f in F]
        P.append(dict(V=V, F=F, N=N, matiere=mat, W=dico(W), trait=np.full(len(V), tr), reflet=np.zeros(len(V))))
    ecu = A([(-20, -24), (0, -28), (20, -24), (23, 0), (15, 18), (0, 30), (-15, 18), (-23, 0)])
    aplat(ecu, 'cheveux_accent', .0022, .9); aplat(ecu * .84, 'veste_bord', .0034)
    aplat([(12 * np.cos(a), -1 - 12 * np.sin(a)) for a in np.linspace(0, np.pi, 9)], 'veste', .0044, c=(0, -4))
    for y, l in ((4, 17), (11.5, 12)): forme(T_, loc([(-l, y + 1), (-l * .5, y - 2.5), (0, y + .5), (l * .5, y - 2.5), (l, y + 1)]), loc([(-l, y + 1), (-l * .5, y + 1.8), (0, y + 4.8), (l * .5, y + 1.8), (l, y + 1)]), 'bande', ombre=.5, marge=.0046, n=14)
ecusson(.335, 14)
# Col : deux plans d'ombre qui partent du pied, une piqûre le long du bord.
for G, d in ((Grille(Vk, Nk, Wk, nc, nr), 'veste'), (Grille(Vk - Nk * EC, -Nk, Wk, nc, nr), 'doublure')):
    for s in (0, 1):
        S = lambda C: [(abs(s - a), b) for a, b in C]
        if d == 'veste':
            forme(G, S([(.02, .0), (.10, .42), (.17, .60)]), S([(.14, .0), (.155, .34), (.17, .60)]), d, marge=.001); ligne(G, S([(.02, .02), (.10, .42), (.17, .60)]), [3, 2, 0], marge=.0018)
            forme(G, S([(.34, .0), (.33, .40), (.29, .66)]), S([(.24, .0), (.28, .36), (.29, .66)]), d, marge=.001)
            ligne(G, S([(.03, .80), (.2, .82), (.35, .82), (.5, .82)]), [.9, .9, .9, .9], marge=.001, n=24)
        else: ligne(G, S([(.22, .05), (.20, .40), (.15, .70)]), [2.6, 2, 0], marge=.001); ligne(G, S([(.10, .08), (.09, .35), (.06, .55)]), [2, 1.6, 0], marge=.001)

# Le col roulé monte d'un centimètre : le cou de la tête dessinée est plus fin et plus long.
for p in P:
    if p['matiere'] == 'haut':
        V = np.array(p['V'], float); t = np.clip((V[:, 2] - 1.425) / .035, 0, 1); t = t * t * (3 - 2 * t); r = np.abs(V[:, 0]) < .085
        V[:, 2] += .012 * t * r; V[:, 0] *= 1 - .13 * t * r; p['V'] = V

if __name__ == '__main__':
    if 'compte' in sys.argv:
        for p in P: print(sum(len(f) - 2 for f in p['F']), p['matiere'], end=' ; ')
    sauver('haut', P)
