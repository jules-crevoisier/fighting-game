"""Chevelure de Naya : coque tirée vers l'attache, frange séparée à sa gauche, mèches d'oreille, queue de cheval.

Tout est construit sur des nappes (Nappe) : une grille de points avec ses normales,
sur laquelle on dessine ensuite les traits, les ombres et les éclats.
Les pièces qui bougent portent p['souple'] = dict(nom, a) : a va de 0 (tenu) à 1 (libre).
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import numpy as np
import commun as c
from mathutils import Vector

C0 = np.array([0., -.045, 1.655])              # centre du crâne
ATT = np.array([0., .052, 1.786])              # attache de la queue
AXE = np.array([0., .80, .60])                 # direction de départ de la queue
pieces = []
def lis(x): x = np.clip(x, 0, 1); return x * x * (3 - 2 * x)
def nz(v): return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)
def ajoute(V, F, matiere='cheveux', souple=None, **k):
    V = np.asarray(V, float); p = dict(V=V, F=F, matiere=matiere, W={'Head': np.ones(len(V))}, **k)
    if souple is not None: p['souple'] = dict(nom=souple[0], a=np.clip(np.broadcast_to(souple[1], len(V)), 0, 1).astype(np.float32))
    pieces.append(p); return p

class Nappe:
    """Grille G[i, j] : i le long du poil (0 racine, 1 pointe), j en travers. N : normales dehors."""
    def __init__(s, G, N, souple=None, A=None): s.G, s.N, s.nom, s.A = G, nz(N), souple, A
    def en(s, t, u, marge=0.):
        t, u = np.broadcast_arrays(np.asarray(t, float), np.asarray(u, float)); n, m = s.G.shape[:2]
        x, y = np.clip(t, 0, 1) * (n - 1), np.clip(u, 0, 1) * (m - 1); i, j = np.minimum(x.astype(int), n - 2), np.minimum(y.astype(int), m - 2); f, g = (x - i)[..., None], (y - j)[..., None]
        b = lambda M: (M[i, j] * (1 - g) + M[i, j + 1] * g) * (1 - f) + (M[i + 1, j] * (1 - g) + M[i + 1, j + 1] * g) * f
        N = nz(b(s.N)); return b(s.G) + N * marge, N
    def souple(s, t): return None if s.nom is None else (s.nom, np.interp(np.ravel(t), np.linspace(0, 1, len(s.A)), s.A))
    def pose(s, T, U, matiere, marge, **k):
        """Pose un dessin : T, U grilles (n, m) de coordonnées."""
        P, N = s.en(T, U, marge); n, m = T.shape; F = [(i * m + j, i * m + j + 1, i * m + m + j + 1, i * m + m + j) for i in range(n - 1) for j in range(m - 1)]
        V, N = P.reshape(-1, 3), N.reshape(-1, 3); a, b, d = V[list(F[len(F) // 2][:3])]
        if np.cross(b - a, d - a) @ N[F[len(F) // 2][0]] < 0: F = [f[::-1] for f in F]
        return ajoute(V, F, matiere, souple=s.souple(T), N=N, trait=0., **k)
    def trait(s, t0, t1, u0, u1, l=.0016, n=22, arc=0., marge=.0016):
        """Trait d'encre effilé qui suit le poil."""
        q = np.linspace(0, 1, n); t = t0 + (t1 - t0) * q; u = u0 + (u1 - u0) * q + arc * np.sin(np.pi * q)
        a, _ = s.en(t, np.clip(u - .02, 0, 1)); b, _ = s.en(t, np.clip(u + .02, 0, 1)); k = np.maximum(np.linalg.norm(b - a, axis=1), 1e-5) / .04
        d = l * np.sin(np.pi * q ** .75) ** .8 / 2 / k; return s.pose(np.column_stack([t, t]), np.column_stack([u - d, u + d]), 'encre', marge)
    def ombre(s, t0, t1, u0, u1, l, n=20, matiere='cheveux', o=0., marge=.0007, ventre=.4):
        """Lame d'ombre (ou de couleur), pointue aux deux bouts. l : largeur en part de la nappe."""
        q = np.linspace(0, 1, n); t = t0 + (t1 - t0) * q; u = u0 + (u1 - u0) * q; d = l * np.where(q < ventre, lis(q / ventre), 1 - np.maximum((q - ventre) / (1 - ventre), 0) ** 1.6) / 2
        x = np.linspace(-1, 1, 4); return s.pose(np.repeat(t[:, None], 4, 1), u[:, None] + d[:, None] * x, matiere, marge, ombre=o, reflet=0.)
    def eclat(s, t, u0, u1, dents, ep=.05, onde=.0, force=9., jour=.8, marge=.0013, pas=10):
        """Bande de lumière en travers, d'un seul tenant : bord haut lisse, bord bas en dents. dents : [longueur, ...]."""
        n = len(dents); X = np.linspace(0, 1, pas * n + 1); T, U = [], []
        for x in X:
            f = x * n; k = min(int(f), n - 1); y = f - k; pic = dents[k] * (1 - abs(2 * y - 1)) ** 1.25
            e = lis(np.sin(np.pi * x) * 1.6); h = t + onde * np.sin(2 * np.pi * x * 1.5 + 1) - .05 * np.sin(np.pi * x)
            T.append(h + (ep + pic) * e * np.array([0, .55, 1.])); U.append(np.full(3, u0 + (u1 - u0) * x))
        return s.pose(np.array(T).T, np.array(U).T, 'cheveux', marge, reflet=force, ombre=jour)

# ── Coque : chaque colonne part de la ligne de front et file vers l'attache ──
# azimut (0 devant, 90 sa gauche, 180 nuque) -> hauteur du bord. Symétrique, puis un peu cassé.
BORD = np.array([(0, 1.7060), (10, 1.7125), (24, 1.7180), (38, 1.7110), (50, 1.6930), (60, 1.6700), (69, 1.6400), (75, 1.6230), (81, 1.6430), (88, 1.6600), (98, 1.6560), (107, 1.6320), (118, 1.5980), (138, 1.5760), (160, 1.5700), (180, 1.5760)])
_b = c.arbre_corps()
def crane(d):
    h = _b.ray_cast(Vector(C0 + nz(d) * .3), Vector(-nz(d))); return np.array(h[0]), nz(np.array(h[1]))
def bord(az):
    a = np.radians(az); z = np.interp(abs(az), *BORD.T) + .0012 * np.sin(np.radians(az) * 9 + 1); e = 1.3
    f = lambda e: np.array([np.sin(a) * np.cos(e), -np.cos(a) * np.cos(e), np.sin(e)])
    lo, hi = -1.0, 1.3
    for _ in range(24):
        e = (lo + hi) / 2
        if crane(f(e))[0][2] > z: hi = e
        else: lo = e
    return f(e)
def coque(nt=22):
    # masses : largeurs irrégulières, en degrés ; plus fines devant
    B = np.array([-180, -160, -136, -112, -92, -76, -62, -46, -28, -12, 6, 25, 40, 56, 72, 88, 110, 134, 158, 180.]); A = np.unique(np.concatenate([np.linspace(a, b, 7) for a, b in zip(B[:-1], B[1:])]).round(4))
    e1 = np.array([1., 0, 0]); e2 = np.cross(AXE, e1); dt = nz(ATT - AXE * .02 - C0); G = np.zeros((nt, len(A), 3)); H = np.zeros((nt, len(A))); O = np.zeros((nt, len(A)))
    for j, a in enumerate(A):
        d0 = bord(a); w = np.arccos(np.clip(d0 @ dt, -1, 1)); k = min(np.searchsorted(B, a, 'right') - 1, len(B) - 2); f = (a - B[k]) / (B[k + 1] - B[k]); bosse = (1 - abs(2 * f - 1) ** 2.6)
        h = C0 + d0 * .1 - ATT; psi = np.arctan2(h @ e2, h @ e1); an = ATT - AXE * .004 + .0235 * (np.cos(psi) * e1 + np.sin(psi) * e2) * (1 + .10 * (bosse - .5))
        for i in range(nt):
            t = i / (nt - 1); s = t * .985; d = (np.sin((1 - s) * w) * d0 + np.sin(s * w) * dt) / np.sin(w); p, n = crane(d)
            ep = .0016 + .0095 * lis(t / .22) + .0085 * lis((t - .1) / .6) + (.0052 * bosse - .0022) * lis(t / .14)
            p = p + nz(p - C0) * ep; m = lis((t - .52) / .48); G[i, j] = p * (1 - m) + an * m; H[i, j] = bosse
            O[i, j] = .50 - .46 * (1 - bosse) ** 2.2 * lis((t - .02) / .1)
    # lissage le long et en travers du tour, sans effacer les sillons
    for _ in range(3): G[1:-1] = (G[:-2] + 2 * G[1:-1] + G[2:]) / 4
    G[:, 0] = G[:, -1] = (G[:, 0] + G[:, -1]) / 2
    n, m = G.shape[:2]; V = np.vstack([G.reshape(-1, 3), G[0] + (C0 - G[0]) * .06]); base = n * m
    F = [(i * m + j, i * m + j + 1, i * m + m + j + 1, i * m + m + j) for i in range(n - 1) for j in range(m - 1)]
    F += [(base + j, base + j + 1, j + 1, j) for j in range(m - 1)]; a, b, d = V[list(F[n * m // 2][:3])]
    if np.cross(b - a, d - a) @ (a - C0) < 0: F = [f[::-1] for f in F]
    V2, F2 = V.copy(), F; N = c.normales(V2, F2); 
    for i in range(n): k = N[i * m] + N[i * m + m - 1]; N[i * m] = N[i * m + m - 1] = nz(k)
    N = nz(N); lisse = N[:base].reshape(n, m, 3)
    # les normales des masses sont adoucies vers celles de la tête : grands plans, pas de plastique
    ajoute(V, F, N=N, ombre=np.r_[O.ravel(), np.full(m, .2)], trait=np.r_[np.where(np.arange(n) < 2, .35, .03).repeat(m), np.full(m, .03)], reflet=0.)
    return Nappe(G, lisse), A, B
S, AZ, B = coque()
def ua(az): return np.interp(az, AZ, np.linspace(0, 1, len(AZ)))

# ── Un ruban : large, dessus bombé, bords coupés net, pointe effilée ──
def profil(t, r0, tm, p): return np.where(t < tm, r0 + (1 - r0) * lis(t / tm), 1 - np.clip((t - tm) / (1 - tm), 0, 1) ** p)
def ruban(P, l, nor=None, centre=C0, e=.26, galbe=.18, r0=.6, tm=.45, p=1.9, n=24, k=8, matiere='cheveux', ombre=.5, dessous=.03, trait=.8, nom=None, libre=(.12, 1.), racine=.10, creux=(), biais=0.):
    """l : demi-largeur ; e : bombé ; galbe : combien les bords retombent ; creux : [(u, force)] sillons sombres.
    biais : déplace la crête. libre : début et fin de la souplesse le long."""
    P = np.asarray(P, float); q = c.courbe(P, n); t = np.linspace(0, 1, n); T = nz(np.gradient(q, axis=0))
    N = q - np.asarray(centre) if nor is None else c.courbe(np.column_stack([P, np.broadcast_to(np.asarray(nor, float), P.shape)]), n)[:, 3:]
    N = nz(N - T * (N * T).sum(1, keepdims=True)); X = np.cross(T, N); w = l * profil(t, r0, tm, p); w[-1] = l * .015; x = np.linspace(-1, 1, k)
    y = e * (1 - np.abs(x - biais * (1 - x * x)) ** 2.2) - galbe * x * x; om = np.full((n, k), float(ombre)) if np.isscalar(ombre) else np.tile(np.interp(x, np.linspace(-1, 1, len(ombre)), ombre), (n, 1))
    for u, f in creux: g_ = np.exp(-((x - u) / .13) ** 2); y = y - .10 * f * g_; om = om - .42 * f * g_
    om[:2] = np.minimum(om[:2], .3); D = q[:, None] + w[:, None, None] * (X[:, None] * x[None, :, None] + N[:, None] * y[None, :, None])
    yb = np.array([-galbe - .02, -galbe * .4 - .10, -galbe - .02]); xb = np.array([.6, 0, -.6]); Dd = q[:, None] + w[:, None, None] * (X[:, None] * xb[None, :, None] + N[:, None] * yb[None, :, None])
    R = np.concatenate([D, Dd], 1); m = k + 3; V, F = c.anneaux(list(R)); a, b, d = V[list(F[m * (n // 2) + k // 2][:3])]
    if np.cross(b - a, d - a) @ N[n // 2] < 0: F = [f[::-1] for f in F]
    A = lis((t - libre[0]) / (libre[1] - libre[0])) ** 1.0 if nom else None
    ajoute(V, F, matiere, souple=(nom, np.repeat(A, m)) if nom else None, ombre=np.concatenate([np.clip(om, 0, 1), np.full((n, 3), dessous)], 1).ravel(), trait=np.maximum(trait * np.clip((np.repeat(t, m) - .03) / racine, 0, 1), .03), reflet=0., angle=50.)
    Nn = np.cross(np.gradient(D, axis=1), np.gradient(D, axis=0)); Nn *= np.sign((Nn * N[:, None]).sum(2, keepdims=True)); Nn[-1] = Nn[-2]
    return Nappe(D, Nn, nom, A)

# ── Frange : la raie est à sa gauche. Grande masse vers sa droite (x < 0), petite vers sa gauche ──
def frange():
    fd = dict(nom='frange_d', libre=(.35, 1.)); fg = dict(nom='frange_g', libre=(.35, 1.))
    # dessous sombres d'abord, puis les masses éclairées
    ruban([(.026, -.112, 1.722), (-.012, -.144, 1.746), (-.052, -.146, 1.732), (-.080, -.120, 1.696), (-.094, -.092, 1.655), (-.104, -.082, 1.618)], .026, ombre=.12, **fd)
    a = ruban([(.050, -.050, 1.752), (.026, -.072, 1.780), (.008, -.086, 1.787), (-.020, -.100, 1.783), (-.056, -.107, 1.766), (-.090, -.093, 1.732), (-.112, -.076, 1.682), (-.138, -.066, 1.640), (-.160, -.068, 1.634)], .038, r0=.48, galbe=.34, creux=[(.15, .8)], tm=.42, n=30, **fd)
    b = ruban([(.054, -.088, 1.738), (.034, -.108, 1.763), (.012, -.124, 1.772), (-.012, -.140, 1.765), (-.042, -.151, 1.747), (-.074, -.140, 1.716), (-.094, -.116, 1.668), (-.110, -.106, 1.622), (-.132, -.108, 1.600)], .032, r0=.48, creux=[(-.2, .7)], tm=.40, n=30, **fd)
    d = ruban([(.056, -.106, 1.722), (.038, -.126, 1.742), (.014, -.144, 1.748), (-.008, -.156, 1.740), (-.030, -.162, 1.724), (-.052, -.160, 1.706), (-.072, -.142, 1.680), (-.088, -.134, 1.662)], .024, r0=.62, tm=.4, trait=.6, **fd)
    ruban([(.036, -.110, 1.722), (.058, -.122, 1.736), (.082, -.104, 1.706), (.094, -.082, 1.664), (.102, -.074, 1.630)], .020, ombre=.12, **fg)
    g = ruban([(.012, -.056, 1.768), (.034, -.074, 1.785), (.050, -.082, 1.783), (.068, -.090, 1.765), (.090, -.088, 1.736), (.106, -.074, 1.694), (.124, -.062, 1.652), (.146, -.062, 1.640)], .033, r0=.48, galbe=.34, creux=[(-.1, .7)], tm=.42, n=28, **fg)
    h = ruban([(.016, -.098, 1.752), (.034, -.116, 1.768), (.048, -.123, 1.761), (.062, -.128, 1.738), (.079, -.123, 1.706), (.090, -.108, 1.672), (.102, -.098, 1.636), (.118, -.100, 1.620)], .022, r0=.48, tm=.45, **fg)
    return a, b, d, g, h
FA, FB, FD, FG, FH = frange()

# ── Mèches fines devant les oreilles ──
for s, nom in ((1, 'meche_g'), (-1, 'meche_d')):
    ruban([(.076 * s, -.070, 1.700), (.088 * s, -.084, 1.664), (.092 * s, -.093, 1.620), (.087 * s, -.099, 1.572), (.083 * s, -.108, 1.540), (.090 * s, -.118, 1.516)], .0105, e=.32, r0=.5, tm=.42, p=1.5, n=22, k=7, nom=nom, libre=(.2, 1.), trait=.65)
    ruban([(.078 * s, -.062, 1.690), (.089 * s, -.070, 1.650), (.092 * s, -.076, 1.610), (.092 * s, -.080, 1.578), (.099 * s, -.084, 1.558)], .007, e=.3, r0=.5, tm=.4, n=16, k=5, nom=nom, libre=(.2, 1.), ombre=.2, trait=.5)

# ── Queue de cheval ──
# Une colonne en S ; chaque masse s'en écarte de (x, dehors) avec une enveloppe large au milieu.
COL = c.courbe([(0, .050, 1.785), (0, .092, 1.822), (0, .150, 1.822), (0, .202, 1.768), (0, .222, 1.680), (0, .216, 1.580), (0, .222, 1.480), (0, .250, 1.400), (0, .292, 1.350)], 60)
tc = np.linspace(0, 1, 60); Tc = nz(np.gradient(COL, axis=0)); Nc = np.cross(np.array([1., 0, 0]), Tc); Nc *= np.sign(Nc[30, 1])
def masse(x, y, l, fin, tour=0., pointe=(0, 0, 0), n=26, **k):
    """x : écart de côté, y : écart vers le dehors (au plus large) ; fin : part de la colonne parcourue ;
    tour : où regarde le dessus (0 dehors, 90 sa gauche) ; pointe : petit coup de vent final."""
    t = np.linspace(.01, fin, 9); env = lis(t / .42) * (1 - .62 * lis((t - .55) / .5)); i = lambda M: np.column_stack([np.interp(t, tc, M[:, j]) for j in range(3)])
    r = np.radians(tour); P = i(COL) + env[:, None] * (np.array([x, 0, 0]) + i(Nc) * y) + lis((t / fin - .62) / .38)[:, None] ** 1.3 * np.array(pointe)
    # près de l'attache, les racines font le tour de l'anneau
    P += (1 - lis(t / .25))[:, None] * (np.array([1., 0, 0]) * np.sin(r) + i(Nc) * np.cos(r)) * .010
    N = i(Nc) * np.cos(r) + np.array([1., 0, 0]) * np.sin(r); return ruban(P, l, nor=N, n=n, nom='queue', libre=(.05, 1.), **{'r0': .34, 'tm': .45, 'p': 1.7, 'e': .34, 'galbe': .30, 'k': 8, **k})
# coeur sombre, puis turquoise côté cou, puis les masses éclairées
masse(0, .034, .050, .90, 0, r0=.5, ombre=.05, dessous=.02, trait=.6)
masse(0, -.030, .048, .86, 180, ombre=.05, dessous=.02, trait=.6)
masse(.016, -.046, .032, .93, 140, (.02, -.030, -.012), matiere='cheveux_accent', ombre=.45)
masse(-.018, -.044, .032, .84, 215, (-.02, -.036, -.004), matiere='cheveux_accent', ombre=.45)
Q1 = masse(.050, .004, .058, .92, 82, (.018, -.012, -.022), creux=[(.2, .8)])
Q2 = masse(-.050, .004, .058, .96, -82, (-.018, .002, -.016), creux=[(-.2, .8)])
Q3 = masse(.026, .036, .042, .86, 40, (.022, .060, .014), creux=[(-.1, .7)])
Q4 = masse(-.028, .036, .042, .80, -42, (-.026, .066, .024), creux=[(.1, .7)])
Q5 = masse(.004, .054, .038, 1., 4, (0, .022, -.004), r0=.52, creux=[(-.35, .5)])
Q6 = masse(.038, -.036, .030, .78, 108, (.010, -.050, .004), trait=.7)
Q7 = masse(-.038, -.036, .030, .72, -108, (-.010, -.054, .012), trait=.7)

# ── Attache : bande turquoise et anneau doré ──
def anneau(d, r, h, matiere, bomb=.12, m=28, **k):
    e1 = np.array([1., 0, 0]); e2 = np.cross(AXE, e1); a = np.linspace(0, 2 * np.pi, m, endpoint=False); R = []
    for z, f in ((-.5, .86), (-.5, 1.), (-.25, 1 + bomb), (.25, 1 + bomb), (.5, 1.), (.5, .86)): R.append(ATT + AXE * (d + z * h) + (np.cos(a)[:, None] * e1 + np.sin(a)[:, None] * e2) * r * f)
    V, F = c.anneaux(R, (False, False)); a_, b_, d_ = V[list(F[2 * m][:3])]
    if np.cross(b_ - a_, d_ - a_) @ (a_ - ATT) < 0: F = [f[::-1] for f in F]
    ajoute(V, F, matiere, angle=40., **k)
anneau(.002, .0255, .015, 'cheveux_accent', trait=.8); anneau(.0135, .0245, .006, 'metal', .16, trait=.6)

# ── Dessins ──
def encre_az(a0, a1, t0, t1, l=.0017, arc=0.): S.trait(t0, t1, ua(a0), ua(a1), l, arc=arc)
for a in B[1:-1]:
    if a in (-160, -112, -76, -46, -12, 25, 56, 88, 134): encre_az(a, a, .05 if abs(a) > 60 else .10, .80, .0018)
for a, t0, t1 in ((-100, .15, .6), (-54, .3, .78), (-20, .45, .85), (14, .4, .8), (64, .3, .75), (98, .2, .65), (-148, .1, .5), (146, .1, .55)): encre_az(a, a + 1, t0, t1, .0011)
S.eclat(.47, ua(-118), ua(118), [.06, .14, .04, .10, .17, .05, .11, .04, .07, .16, .05, .12, .04, .15, .06, .10], .030, .02)
FA.eclat(.36, .10, .90, [.04, .13, .05, .08], .03); FB.eclat(.34, .12, .90, [.10, .03, .07], .028); FG.eclat(.36, .10, .88, [.05, .11, .04], .03); FH.eclat(.36, .15, .85, [.08, .03], .025)
for q, d in ((Q1, [.05, .12, .06]), (Q2, [.06, .12, .05]), (Q3, [.10, .05, .08]), (Q4, [.07, .12, .05]), (Q5, [.05, .11, .06])): q.eclat(.30, .08, .92, d, .022)
S.ombre(.10, .42, ua(23), ua(25), .035, o=0., marge=.0022)
FA.trait(.10, .85, .70, .62, .0014); FA.trait(.2, .7, .28, .34, .001); FB.trait(.12, .85, .34, .44, .0014); FG.trait(.12, .85, .44, .5, .0013)
for q, u in ((Q1, .60), (Q2, .40), (Q3, .45), (Q4, .55), (Q5, .36)): q.trait(.06, .88, u, u, .0020); q.trait(.35, .80, u - .25, u - .18, .0012); q.trait(.12, .55, u + .24, u + .18, .0012)

# ── Cheveux échappés : nuque et ligne de front ──
for P, l in (([(.022, .020, 1.590), (.026, .036, 1.572), (.036, .042, 1.548)], .005), ([(-.018, .024, 1.590), (-.022, .040, 1.570), (-.020, .050, 1.546)], .005), ([(.0, .026, 1.592), (.002, .040, 1.574), (.008, .046, 1.556)], .004),
             ([(-.01, .0, 1.776), (-.022, -.02, 1.800), (-.044, -.036, 1.806)], .004)):
    ruban(P, l, e=.4, r0=.6, tm=.3, n=12, k=5, trait=.5)
c.sauver('cheveux', pieces)
