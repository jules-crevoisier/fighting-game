"""Pièce `bas` : pantalon, ceinture, sangle et pochette, genouillère. Voir ../FICHE.md.

Le pantalon est une surface S(cote, u, z) : u de 0 à 10 fait le tour de la jambe
(0 milieu devant, 1 arête, 2-3 côté, 4-5 côté arrière, 6 dos, 7 milieu dos, 8-9 entrejambe),
z est la hauteur nominale. Une cage d'anneaux donne les plans, des plis y sont ajoutés, et tout
ce qui est posé dessus (bande, sangles, encres, ombres) reprend sa position et ses poids."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import numpy as np
from scipy.interpolate import PchipInterpolator as PI
from scipy import sparse
import commun as c

mm = .001
R0 = .86                                   # anneau de jonction : le bassin au-dessus, deux jambes en dessous
PLAN = np.array([(.20, .07), (.50, 0), (.80, .09), (1, .36), (.98, .68), (.78, .95), (.48, 1), (.20, .93), (0, .66), (0, .33)])
def sec(z, xi, xo, yf, yb, **d):
    """Anneau de jambe (10 coins) ; d : retouches (dx, dy, dz) par coin, en mm."""
    P = np.column_stack([xi + PLAN[:, 0] * (xo - xi), yf + PLAN[:, 1] * (yb - yf), np.full(10, z * 1000.)])
    for k, v in d.items(): P[int(k[1:])] += v
    return z, P * mm
def haut(z, p, bas=None):
    P = np.array([(x, y, z * 1000.) for x, y in p] + [(0, 60, z * 1000.), (0, -50, z * 1000.)], float)
    if bas: P[[0, 7, 8, 9]] = bas
    return z, P * mm
BASSIN = [
    haut(1.045, [(0, -140), (62, -131), (124, -110), (159, -45), (151, 24), (106, 74), (46, 91), (0, 84)]),
    haut(1.000, [(0, -136), (60, -130), (130, -112), (171, -48), (165, 32), (114, 95), (52, 110), (0, 100)]),
    haut(.930, [(0, -119), (66, -124), (142, -117), (192, -52), (187, 38), (133, 124), (62, 142), (0, 114)]),
    haut(R0, [(0, 0), (74, -125), (154, -119), (209, -54), (206, 40), (146, 125), (68, 142), (0, 0)],
         [(0, -98, 842), (0, 100, 842), (0, 45, 792), (0, -38, 792)])]
CAGE = {
 'G': BASSIN + [
    sec(.765, 9, 226, -130, 114), sec(.665, 14, 238, -128, 104), sec(.575, 16, 254, -120, 112),
    sec(.515, 16, 264, -116, 134, c0=(0, 0, -6), c1=(0, -8, -18), c2=(4, 0, -4), c3=(4, 0, -22), c4=(2, 0, -10), c6=(0, 6, -14)),
    sec(.493, 34, 226, -84, 112, c1=(0, 0, -6), c3=(0, 0, -8), c6=(0, 0, -6)),
    sec(.445, 32, 228, -74, 126, c1=(0, -2, -10), c3=(4, 0, -6), c4=(4, 0, -14), c6=(0, 6, -16)),
    sec(.408, 50, 206, -50, 118, c1=(0, 0, -8), c4=(0, 0, -10), c6=(0, 0, -8)),
    sec(.383, 67, 184, -26, 101), sec(.352, 68, 182, -24, 102), sec(.334, 58, 192, -33, 111), sec(.312, 55, 196, -37, 115)],
 'D': BASSIN + [
    sec(.765, 9, 226, -130, 113), sec(.680, 13, 238, -129, 105),
    sec(.622, 13, 256, -122, 126, c1=(0, -4, -8), c3=(4, 0, -14), c4=(2, 0, -8), c5=(0, 5, -8)),
    sec(.585, 17, 256, -116, 130, c1=(0, -6, -8), c3=(4, 0, -24), c4=(2, 0, -12), c6=(0, 6, -14), c9=(0, 0, -6)),
    sec(.560, 40, 204, -74, 98), sec(.490, 46, 190, -61, 92),
    sec(.445, 42, 212, -58, 118, c4=(4, 0, -8), c6=(0, 4, -8)), sec(.410, 50, 208, -48, 119, c4=(2, 0, -8), c6=(0, 0, -8)),
    sec(.383, 67, 184, -26, 101), sec(.352, 68, 182, -24, 102), sec(.334, 58, 192, -33, 111), sec(.312, 55, 196, -37, 115)]}
# Pli : points (u, z), hauteur, largeur, côté du creux (+1 : au-dessus/à gauche du tracé), encre, ombre.
PLIS = {'commun': [
    ([(.02, .838), (.9, .872), (2.2, .888)], .009, .036, -1, 1, 1),
    ([(6.6, .815), (6.0, .806), (5.0, .812), (4.2, .850)], .010, .036, -1, .4, 1.3)],
 'G': [
    ([(9.6, .775), (10.6, .728), (12.0, .610)], .011, .045, -1, 1, 1.5),
    ([(8.4, .775), (7.0, .720), (5.6, .620)], .010, .042, 1, .9, 1.3),
    ([(8.6, .620), (9.9, .566), (11.2, .548)], .012, .034, -1, 1, 1.3),
    ([(3.9, .610), (3.0, .565), (1.9, .553)], .012, .034, -1, 1, 1.3),
    ([(7.8, .600), (6.4, .555), (4.7, .572)], .012, .036, -1, 1, 1.2),
    ([(1.1, .390), (1.3, .425), (1.0, .465)], .009, .022, 1, .9, 1), ([(2.35, .390), (2.15, .43), (2.45, .475)], .009, .022, 1, .9, 1),
    ([(4.8, .390), (4.5, .43), (4.9, .46)], .009, .022, 1, .9, 1), ([(6.4, .390), (6.6, .43), (6.2, .465)], .009, .022, 1, .9, 1), ([(8.6, .390), (8.3, .43), (8.7, .455)], .008, .02, 1, .8, .8)],
 'D': [
    ([(9.6, .775), (10.6, .742), (12.2, .672)], .011, .042, -1, 1, 1.5),
    ([(8.4, .775), (7.0, .730), (5.6, .660)], .010, .042, 1, .9, 1.3),
    ([(8.6, .690), (9.8, .645), (11.0, .632)], .011, .032, -1, 1, 1.2),
    ([(4.2, .690), (3.1, .645), (2.0, .640)], .012, .032, -1, 1, 1.3),
    ([(8.2, .455), (6.6, .436), (4.6, .462)], .010, .030, -1, 1, 1),
    ([(2.3, .392), (2.1, .41), (2.4, .445)], .008, .020, 1, .9, .9), ([(4.8, .390), (4.5, .42), (4.9, .44)], .007, .020, 1, .8, .8), ([(.2, .392), (.5, .41), (.2, .435)], .006, .018, 1, .8, .8)]}
# Resserrages : (z, creux, demi-largeur)
SERRE = {'G': [(.735, .012, .024)], 'D': []}
BANDE = (2.66, 3.50)                        # la bande ivoire, en u
ECH = np.array([.066, 1.])                   # (u, z) en mètres environ
lis = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))

def tour(Q, ferme):
    """10 coins -> fonction de u : à mi-chemin entre polygone et spline."""
    if ferme: E = Q[np.arange(-2, 13) % 10]
    else: E = np.vstack([Q[2] * [-1, 1, 1], Q[1] * [-1, 1, 1], Q[:8], Q[6] * [-1, 1, 1], Q[5] * [-1, 1, 1], Q[4] * [-1, 1, 1]])
    def f(u):
        i = np.minimum(np.floor(u).astype(int), len(E) - 4); t = (u - i)[:, None]; a, b, d, e = E[i + 1], E[i + 2], E[i + 3], E[np.minimum(i + 4, len(E) - 1)]
        cr = .5 * (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t * t + (3 * b - a - 3 * d + e) * t ** 3)
        return cr * .6 + (b + (d - b) * t) * .4
    return f
def long_pli(U, Z, pts):
    """Distance signée et position 0..1 le long du tracé, en mètres."""
    C = c.courbe(np.column_stack([np.array(pts), np.zeros(len(pts))]), 24)[:, :2]; best = np.full(U.shape, 9.); sg = np.zeros(U.shape); tt = np.zeros(U.shape)
    for s in (-10, 0, 10):
        X = np.stack([U + s, Z], -1) * ECH; A = C[:-1] * ECH; D = np.diff(C, axis=0) * ECH
        for k in range(len(A)):
            r = X - A[k]; t = np.clip((r @ D[k]) / (D[k] @ D[k]), 0, 1); e = r - t[..., None] * D[k]; d = np.hypot(e[..., 0], e[..., 1]); m = d < best
            best = np.where(m, d, best); sg = np.where(m, np.sign(D[k][0] * e[..., 1] - D[k][1] * e[..., 0]), sg); tt = np.where(m, (k + t) / len(A), tt)
    return best * sg, tt
def profil(s):
    """Coupe d'un pli : dos en pente douce, chute raide, creux."""
    return np.where(s >= 0, 1 - lis(0, 1, s), np.where(s > -.42, 1 - 1.55 * lis(0, .42, -s), -.55 * (1 - lis(.42, 1.3, -s))))

class Jambe:
    NU = 40
    def __init__(j, cote):
        j.cote = cote; j.sx = 1 if cote == 'G' else -1; j.plis = PLIS['commun'] + PLIS[cote]; K = CAGE[cote]; z = np.array([k[0] for k in K])
        Zb = np.r_[1.045, 1.02, .99, .96, .925, .89]
        fin = [.385, .372, .352, .334, .312]
        Zj = np.r_[R0, {'G': [.838, .815, .79, .77, .75, .735, .718, .695, .67, .645, .62, .598, .577, .557, .538, .524, .512, .502, .492, .478, .462, .446, .43, .415, .40], 'D': [.838, .815, .79, .765, .74, .715, .692, .67, .65, .632, .615, .602, .592, .582, .572, .56, .54, .51, .48, .462, .446, .43, .415, .40]}[cote], fin]; j.Z = np.r_[Zb, Zj]; j.nb = len(Zb); j.U = np.arange(j.NU + 1) / 4.
        A = np.array([k[1] for k in K]); o = np.argsort(z); G = np.zeros((len(j.Z), 10, 3))
        for a in range(10):
            use = o if a < 8 else o[z[o] <= R0]; zz = np.maximum(j.Z, z[use[0]]) if a < 8 else np.clip(j.Z, z[use[0]], R0)
            for k in range(3):
                y = A[use, a, k]; G[:, a, k] = .62 * PI(z[use], y)(zz) + .38 * np.interp(zz, z[use], y)
        P = np.array([tour(G[i], i >= j.nb)(j.U) for i in range(len(j.Z))])
        P[:j.nb + 1, [0, 28], 0] = 0; P[j.nb, 28:, 0] = 0
        j.P = P; N = j.nor(); UU, ZZ = np.meshgrid(j.U, j.Z); H = np.zeros(UU.shape)
        for pts, h, l, cr, *_ in j.plis:
            d, t = long_pli(UU, ZZ, pts); H += h * np.sin(np.pi * np.clip(.12 + .76 * t, 0, 1)) ** .8 * profil(d * -cr / l) * (np.abs(d) < 1.35 * l)
        for zc, h, l in SERRE[cote]: H = H * (1 - .8 * np.exp(-((ZZ - zc) / l) ** 2)) - h * np.exp(-((ZZ - zc) / l) ** 2)
        H *= lis(1.0, .93, ZZ) * lis(.372, .40, ZZ)
        j.P = P + N * np.clip(H, -.014, .02)[..., None]
        j.P[:j.nb + 1, [0, 28], 0] = 0; j.P[j.nb, 28:, 0] = 0; j.P[..., 0] = np.maximum(j.P[..., 0], 0); j.P[j.nb + 1:, :, 0] = np.maximum(j.P[j.nb + 1:, :, 0], .003)
        j.P[:, -1] = np.where(np.arange(len(j.Z))[:, None] >= j.nb, j.P[:, 0], j.P[:, -1]); j.N = j.nor(); j.ombre()
    def nor(j):
        du = np.zeros_like(j.P); du[:, 1:-1] = j.P[:, 2:] - j.P[:, :-2]; du[:, 0] = du[:, -1] = j.P[:, 1] - j.P[:, -2]
        for i in range(j.nb): du[i, 0] = du[i, 28] = (1, 0, 0); du[i, 28] = (-1, 0, 0)
        dz = np.gradient(j.P, axis=0); n = np.cross(dz, du); n = -n if (n[12, 12] @ [1, 0, 0]) < 0 else n
        return n / np.maximum(np.linalg.norm(n, axis=2, keepdims=True), 1e-9)
    def ombre(j):
        U, Z = np.meshgrid(j.U, j.Z); o = np.full(U.shape, .5)
        ent = np.exp(-((U - 8.5) / 1.4) ** 2); o -= .34 * ent * lis(.60, .80, Z) * (Z <= R0 + 1e-6); o -= .16 * ent * (Z <= R0)
        o -= .30 * lis(.408, .39, Z) * lis(.36, .372, Z); j.O = np.clip(o, 0, 1)
    def __call__(j, u, z, h=0.):
        """Point, normale et poids sur le maillage réel, en repère du personnage."""
        u, z = np.broadcast_arrays(np.asarray(u, float), np.asarray(z, float)); u = u.ravel(); z = z.ravel(); s = np.where((z > R0) & ((u < 0) | (u > 7)), -1, 1); u = np.where(z > R0, np.where(u < 0, -u, np.where(u > 7, 14 - u, u)), u % 10) * 4
        i = np.clip(np.interp(-z, -j.Z, np.arange(len(j.Z))), 0, len(j.Z) - 1.0001); a = np.minimum(np.floor(u).astype(int), j.NU - 1); b = i.astype(int); p = (u - a)[:, None]; q = (i - b)[:, None]
        A00, A10, A11, A01 = (b, a), (b + 1, a), (b + 1, a + 1), (b, a + 1)          # mêmes triangles que le maillage
        if j.sx > 0: g = lambda M: np.where(q >= p, M[A00] * (1 - q) + M[A10] * (q - p) + M[A11] * p, M[A00] * (1 - p) + M[A01] * (p - q) + M[A11] * q)
        else: g = lambda M: np.where(p + q <= 1, M[A00] * (1 - p - q) + M[A10] * q + M[A01] * p, M[A11] * (p + q - 1) + M[A10] * (1 - p) + M[A01] * (1 - q))
        P, N = g(j.P), g(j.N); N /= np.linalg.norm(N, axis=1, keepdims=True); m = np.column_stack([s * j.sx, np.ones(len(s)), np.ones(len(s))])
        w = g(j.W); w[s < 0] = w[s < 0][:, [0, 3, 4, 1, 2]]
        return (P + N * np.broadcast_to(h, len(u))[:, None]) * m, N * m, w
G, D = Jambe('G'), Jambe('D')
n_ = G.nb                                    # la couture du milieu est commune aux deux moitiés
for ix in ((slice(0, n_ + 1), 0), (slice(0, n_ + 1), 28), (n_, slice(28, None))): G.P[ix] = D.P[ix] = (G.P[ix] + D.P[ix]) / 2; G.O[ix] = D.O[ix] = (G.O[ix] + D.O[ix]) / 2
G.N, D.N = G.nor(), D.nor()

# ── Un seul maillage : bassin et deux jambes soudés, poids lissés ──────────
def souder():
    V, cle, F, O, lieu = [], {}, [], [], {}
    for j in (G, D):
        nz = len(j.Z); id_ = -np.ones((nz, j.NU + 1), int)
        for i in range(nz):
            for k in range(j.NU + 1 if i >= j.nb else 29):
                p = j.P[i, k] * [j.sx, 1, 1]; q = tuple(np.round(p, 5) + 0.)
                if q not in cle: cle[q] = len(V); V.append(p); O.append(j.O[i, k])
                id_[i, k] = cle[q]
        lieu[j.cote] = id_
        for i in range(nz - 1):
            for k in range(j.NU if i >= j.nb else 28):
                f = (id_[i, k], id_[i + 1, k], id_[i + 1, k + 1], id_[i, k + 1]); f = tuple(dict.fromkeys(f if j.sx > 0 else f[::-1]))
                if len(f) > 2: F.append(f)
    bord = {}
    for f in F:
        for a, b in zip(f, f[1:] + f[:1]): bord[frozenset((a, b))] = bord.get(frozenset((a, b)), 0) + 1
    assert sum(v == 1 for v in bord.values()) == 56 + 80 and max(bord.values()) == 2, 'pantalon troué'
    return np.array(V), F, np.array(O), lieu
V, F, O, lieu = souder()
W = c.poids(V, ['Hips', 'LeftUpLeg', 'RightUpLeg', 'LeftLeg', 'RightLeg']); iW = {n: c.NOMS.index(n) for n in ('Hips', 'LeftUpLeg', 'LeftLeg', 'RightUpLeg', 'RightLeg')}
for a, b, s in (('Left', 'Right', 1), ('Right', 'Left', -1)):       # une jambe ne suit jamais l'autre
    for o in ('UpLeg', 'Leg'): m = V[:, 0] * s > .004; k = lis(.0, .02, V[:, 0] * s); x = W[:, iW[b + o]] * k; W[:, iW[b + o]] -= x; W[:, iW[a + o]] += x
E = np.array([(a, b) for f in F for a, b in zip(f, f[1:] + f[:1])]); M = sparse.coo_matrix((np.ones(len(E)), (E[:, 0], E[:, 1])), (len(V),) * 2).tocsr(); M = ((M + M.T) > 0).astype(float); M = sparse.diags(1 / np.asarray(M.sum(1)).ravel()) @ M
for _ in range(10): W = .4 * W + .6 * (M @ W)
k = np.maximum(.82 * lis(.90, 1.0, V[:, 2]), .95 * lis(.16, .06, np.abs(V[:, 0])) * lis(.82, .92, V[:, 2]) * np.where(V[:, 1] < .02, 1, .8))[:, None]; H_ = np.zeros_like(W); H_[:, iW['Hips']] = 1; W = W * (1 - k) + H_ * k          # la taille tient aux hanches
W = W[:, list(iW.values())]; W /= W.sum(1, keepdims=True); iW = {n: k for k, n in enumerate(iW)}
for j in (G, D):
    ii = lieu[j.cote].copy(); ii[ii < 0] = 0; j.W = W[ii]
dW = lambda w: {n: w[:, k] for n, k in iW.items()}
nV = c.normales(V, F); assert (nV[:, 1] * (V[:, 1] - .005) > 0).mean() > .8, 'faces à l\'envers'
P_ = [dict(V=V, F=F, matiere='pantalon', ombre=O, W=dW(W), angle=75, reflet=-.3)]

# ── Outils posés sur la surface ───────────────────────────────────────────
def nappe(j, A, B, matiere, h=.0036, m=2, n=None, coupe=False, **k):
    """Surface entre deux tracés (u, z) : ombre dessinée ou bande à plat."""
    n = n or max(8, len(A) * 5); f = lambda q: c.courbe(np.column_stack([np.array(q, float) * [ECH[0], 1], np.zeros(len(q))]), n)[:, :2] / [ECH[0], 1]
    a, b = f(A), f(B); L = [a + (b - a) * t for t in np.linspace(0, 1, m + 1)]; Q = np.vstack(L); X, N, w = j(Q[:, 0], Q[:, 1], h)
    F_ = [(r * n + i, r * n + i + 1, (r + 1) * n + i + 1, (r + 1) * n + i) for r in range(m) for i in range(n - 1)]
    e1, e2 = X[F_[n // 2][1]] - X[F_[n // 2][0]], X[F_[n // 2][3]] - X[F_[n // 2][0]]
    if np.cross(e1, e2) @ N[F_[n // 2][0]] < 0: F_ = [q[::-1] for q in F_]
    base = dict(V=X, N=N, W=dW(w), trait=np.zeros(len(X)), reflet=-.3)
    if not coupe: return dict(base, F=F_, matiere=matiere, **k)
    # Le dessin passe par-dessus la bande ivoire : on coupe le tracé et on repose le morceau dessus.
    dedans = lambda q: (Q[list(q), 0] % 10).min() > BANDE[0] - .02 and (Q[list(q), 0] % 10).max() < BANDE[1] + .02 and Q[list(q), 1].mean() > .386
    a_, b_ = [q for q in F_ if not dedans(q)], [q for q in F_ if dedans(q)]; P_.append(dict(base, F=a_, matiere=matiere, **k)) if a_ else None
    if b_: P_.append(dict(base, V=X + N * .0062, F=b_, matiere='pantalon_accent' if matiere == 'pantalon' else matiere, **k))
    return None
def encre(j, pts, larg, h=.0046, n=None, coupe=False):
    """Trait effilé : pts (u, z), largeurs en mètres."""
    pts = np.array(pts, float); n = n or max(8, 4 * len(pts) - 2); C = c.courbe(np.column_stack([pts * [ECH[0], 1], np.zeros(len(pts)), larg]), n); q = C[:, :2]; t = np.gradient(q, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True); b = np.column_stack([-t[:, 1], t[:, 0]]) * C[:, 3:] / 2
    s = 1 / np.array([ECH[0], 1]); r = nappe(j, (q - b) * s, (q + b) * s, 'encre', h, 1, n, coupe); return r
def lentille(j, pts, d, matiere='pantalon', **k):
    """Ombre pointue le long d'un tracé : d = largeur de chaque côté (m), pointe aux bouts."""
    pts = np.array(pts, float); n = 11; C = c.courbe(np.column_stack([pts * [ECH[0], 1], np.zeros(len(pts))]), n)[:, :2]; t = np.gradient(C, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True); b = np.column_stack([-t[:, 1], t[:, 0]])
    x = np.linspace(0, 1, n); g = np.interp(x, [0, .35, .72, 1], [0, .75, 1, 0])[:, None]; s = 1 / np.array([ECH[0], 1])
    return nappe(j, C * s, (C + b * g * d) * s, matiere, n=n, ombre=np.zeros(3 * n), **k)
for j in (G, D):
    for pts, h, l, cr, en, om in j.plis:
        C = c.courbe(np.column_stack([np.array(pts) * [ECH[0], 1], np.zeros(len(pts))]), 9)[:, :2]; t = np.gradient(C, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True); b = np.column_stack([-t[:, 1], t[:, 0]]) * cr
        q = (C + b * l * .30) / [ECH[0], 1]; q[:, 1] = np.maximum(q[:, 1], .386)
        if en: P_.append(encre(j, q, .0046 * en * np.interp(np.linspace(0, 1, 9), [0, .15, .5, 1], [.35, 1, .7, .05]), n=12, coupe=True))
        if om: P_.append(lentille(j, q, cr * l * .62 * om, coupe=True))

# ── Épaisseurs, bande latérale ────────────────────────────────────────────
def section(Q, N, T, sec_, w, ferme, matiere, **k):
    """Ruban de section `sec_` (travers, hauteur) le long de Q ; N dehors, T le long."""
    B = np.cross(N, T); B /= np.linalg.norm(B, axis=1, keepdims=True); sec_ = np.array(sec_, float); m = len(sec_); n = len(Q)
    X = np.concatenate([Q + B * a + N * h for a, h in sec_]); f = [(r * n + i, r * n + (i + 1) % n, (r + 1) * n + (i + 1) % n, (r + 1) * n + i) for r in range(m - 1) for i in range(n if ferme else n - 1)]
    f = [q[::-1] for q in f]
    if not ferme: f += [tuple(r * n for r in range(m))[::-1], tuple(r * n + n - 1 for r in range(m))]
    nn = c.normales(X, f); 
    if (nn * np.tile(N, (m, 1)))[n:-n].sum() < 0: f = [q[::-1] for q in f]
    return dict(V=X, F=f, matiere=matiere, W={a: np.tile(b, m) for a, b in w.items()}, **{'angle': 40, **k})
def profil_cuir(w, e, b=.0025): return [(-w / 2, -.006), (-w / 2, e - b * .6), (-w / 2 + b, e), (w / 2 - b, e), (w / 2, e - b * .6), (w / 2, -.006)]
def sangle(pts_j, w, e, matiere, ferme=False, h=0., lisse=0, amorti=None, **k):
    """Sangle posée : pts_j = [(jambe, u, z, …)] ; h = écart à la surface, par point."""
    j_, u, z = pts_j; X = np.zeros((len(u), 3)); N = X.copy(); w_ = np.zeros((len(u), len(iW)));
    for j in (G, D):
        m = np.array([a is j for a in j_])
        if m.any(): X[m], N[m], w_[m] = (lambda r: (r[0], r[1], r[2]))(j(u[m], z[m], np.broadcast_to(h, len(u))[m]))
    for _ in range(lisse):
        Y = (np.roll(X, 1, 0) + np.roll(X, -1, 0)) / 2; Y = X + (Y - X) * .5; r = ((Y - X) * N).sum(1, keepdims=True); X = Y + N * np.maximum(-r, 0) * .8; N = N + (np.roll(N, 1, 0) + np.roll(N, -1, 0)); N /= np.linalg.norm(N, axis=1, keepdims=True); w_ = (w_ * 2 + np.roll(w_, 1, 0) + np.roll(w_, -1, 0)) / 4
    if amorti is not None: q = w_.copy(); q[:, 1:] *= amorti; q[:, 0] += w_[:, 1:].sum(1) * (1 - amorti); w_ = q
    T = (np.roll(X, -1, 0) - np.roll(X, 1, 0)) if ferme else np.gradient(X, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True)
    return section(X, N, T, profil_cuir(w, e), dW(w_), ferme, matiere, **k)
for j in (G, D):
    z = np.array([x for x in j.Z if .385 <= x <= .995]); n = len(z)     # bande ivoire
    cols = [(2.66, -.001), (2.68, .0062), (2.75, .0065), (3.0, .0066), (3.25, .0066), (3.48, .0062), (3.50, -.001)]; R = [j(np.full(n, u), z, h) for u, h in cols]
    f = [(r * n + i, r * n + i + 1, (r + 1) * n + i + 1, (r + 1) * n + i) for r in range(6) for i in range(n - 1)]
    P_.append(dict(V=np.vstack([r[0] for r in R]), F=f if j.sx > 0 else [q[::-1] for q in f], matiere='pantalon_accent', W=dW(np.vstack([r[2] for r in R])), trait=np.repeat([.03, 1, 1, 1, 1, 1, .03], n), angle=50, reflet=-.3))

def revers(j_, u, z, dz):
    """Bord retourné vers l'intérieur : le vêtement a une épaisseur."""
    n = len(u); R = [G(a, b) if j is G else D(a, b) for j, a, b in zip(j_, u, z)]; X, N, w = (np.vstack([q[k] for q in R]) for k in range(3))
    f = [(r * n + i, r * n + (i + 1) % n, (r + 1) * n + (i + 1) % n, (r + 1) * n + i) for r in range(2) for i in range(n)]; Y = np.vstack([X, X - N * .006, X - N * .009 + [0, 0, dz]])
    e = np.cross(Y[1] - Y[0], Y[n] - Y[0])[2] * dz; f = f if e < 0 else [q[::-1] for q in f]
    return dict(V=Y, F=f, matiere='pantalon', ombre=np.r_[np.full(n, .5), np.zeros(2 * n)], trait=np.r_[np.ones(2 * n), np.full(n, .03)], W=dW(np.tile(w, (3, 1))), reflet=-.3)
n = 44; t = np.arange(n) / n * 14; P_.append(revers([G if x <= 7 else D for x in t], np.minimum(t, 14 - t), np.full(n, 1.045), -.03))
for j in (G, D): P_.append(revers([j] * 28, np.arange(28) * 10 / 28, np.full(28, .312), .03))

# ── Coutures et poches ────────────────────────────────────────────────────
for j in (G, D):
    P_.append(encre(j, [(1.55, .985), (1.95, .945), (2.62, .905)], [.0030, .0036, .0012])); P_.append(lentille(j, [(1.60, .985), (2.0, .945), (2.62, .905)], .012))   # poche avant
    P_.append(encre(j, [(1.05, .84), (1.12, .77), (1.10, .69), (1.14, .62)], [.0004, .0016, .0018, .0004]))      # pli marqué
    P_.append(encre(j, [(5.0, .945), (5.75, .935), (6.45, .948)], [.0012, .0028, .0012])); P_.append(encre(j, [(5.0, .945), (5.03, .885), (5.12, .862), (5.75, .845), (6.33, .862), (6.42, .885), (6.45, .948)], [.0018, .002, .002, .0022, .002, .002, .0018]))      # poche dos
    P_.append(nappe(j, [(5.0, .945), (5.75, .935), (6.45, .948)], [(5.03, .925), (5.75, .907), (6.42, .930)], 'pantalon', h=.0042, n=9, ombre=.12)); P_.append(encre(j, [(5.03, .925), (5.75, .907), (6.42, .930)], [.001, .0026, .001], h=.005))
P_.append(encre(G, [(0, .965), (0.02, .91), (0, .848)], [.0012, .0026, .0030])); P_.append(encre(G, [(.62, .975), (.60, .925), (.40, .885), (.02, .862)], [.0010, .0018, .0018, .0008]))   # braguette
P_.append(encre(G, [(7, .985), (7, .95), (7, .915)], [.0014, .0014, .0002]))

def galon(j, u, z, w, e, matiere, h=0., n=13, **k):
    """Lanière souple qui épouse le tissu : chaque bord suit sa propre place sur la surface."""
    m = np.array([ECH[0], 1]); C = c.courbe(np.column_stack([np.array(u) * m[0], z, np.zeros(len(u)), np.broadcast_to(h, len(u))]), n); q, t = C[:, :2], np.gradient(C[:, :2], axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True); b = np.column_stack([-t[:, 1], t[:, 0]])
    R = [j(*((q + b * a * w / 2) / m).T, C[:, 3] + g) for a, g in ((1.02, -.004), (1, e * .8), (.8, e), (0, e * 1.05), (-.8, e), (-1, e * .8), (-1.02, -.004))]; X = np.vstack([a[0] for a in R]); f = [(r * n + i, r * n + i + 1, (r + 1) * n + i + 1, (r + 1) * n + i) for r in range(6) for i in range(n - 1)] + [tuple(r * n + n - 1 for r in range(7))]
    nn = np.cross(X[3 * n + 1] - X[3 * n], X[4 * n] - X[3 * n]); f = f if nn @ R[3][1][0] > 0 else [a[::-1] for a in f]
    return dict(V=X, F=f, matiere=matiere, W=dW(np.vstack([a[2] for a in R])), **{'angle': 40, **k})

# ── Ceinture ──────────────────────────────────────────────────────────────
zc = lambda x: 1.003 - .11 * x                                       # plus basse du côté de la pochette
def autour(n):
    """La taille, d'un milieu devant à l'autre, par la gauche."""
    j_, u, z = [], [], []
    for t in np.arange(n) / n * 14: j = G if t <= 7 else D; v = t if t <= 7 else 14 - t; j_.append(j); u.append(v); z.append(1.)
    u = np.array(u); z = np.array(z)
    for _ in range(4): z = np.array([zc(a(b, d)[0][0, 0]) for a, b, d in zip(j_, u, z)])
    return j_, u, z
P_.append(sangle(autour(46), .046, .010, 'cuir', True, h=.0035, lisse=2, amorti=1.))
def zcu(j, u): 
    z = 1.
    for _ in range(4): z = zc(j(u, z)[0][0, 0])
    return z
for j, u in ((G, 2.1), (D, 2.1), (G, 4.7), (D, 4.7), (G, 6.6)):          # passants
    z = zcu(j, u) + np.array([.033, .028, .025, 0, -.025, -.028, -.035]); P_.append(sangle(([j] * 7, np.full(7, u), z), .013, .003, 'pantalon', h=np.array([.001, .006, .0155, .0165, .0155, .006, .001]), amorti=1., reflet=-.3))
z0 = zcu(G, .9); t = np.linspace(0, 1, 9)                                # bout de ceinture qui pend
P_.append(galon(G, np.interp(t, [0, .3, 1], [.55, 1.25, 1.62]), np.interp(t, [0, .3, 1], [z0 - .002, z0 - .022, z0 - .125]), .032, .007, 'cuir', h=np.interp(t, [0, .25, .5, 1], [.010, .010, .003, .002])))
P_.append(galon(G, np.array([1.585, 1.605, 1.625, 1.645]), z0 - np.array([.112, .12, .13, .142]), .037, .0095, 'metal', h=.003, n=5, angle=25))

# ── Pièces rigides ────────────────────────────────────────────────────────
def plaque(niveaux, pose, matiere, W, sommet=None, **k):
    """Relief : niveaux = [(contour (n,2) en mm, hauteur en mm)], sommet = (a, b, h) du centre ou None (fond plat)."""
    m = len(niveaux[0][0]); X = np.vstack([np.column_stack([q, np.broadcast_to(h, m)]) for q, h in niveaux]); f = [(r * m + i, r * m + (i + 1) % m, (r + 1) * m + (i + 1) % m, (r + 1) * m + i) for r in range(len(niveaux) - 1) for i in range(m)]; l = (len(niveaux) - 1) * m
    if sommet is None: f.append(tuple(l + i for i in range(m)))
    else: X = np.vstack([X, sommet]); f += [(l + i, l + (i + 1) % m, len(X) - 1) for i in range(m)]
    a = np.array(niveaux[0][0]); aire = (a[:, 0] * np.roll(a[:, 1], -1) - np.roll(a[:, 0], -1) * a[:, 1]).sum(); f = f if aire > 0 else [q[::-1] for q in f]
    return dict(V=pose(X * mm), F=f, matiere=matiere, W={o: np.full(len(X), v) for o, v in W.items()}, **{'angle': 22, **k})
def enroule(axe, R, z0, az, pente=0.):
    """(a, b, h) -> autour d'un axe vertical : a le long du tour (vers SA gauche), b en hauteur, h dehors."""
    def f(X): t = az + X[:, 0] / R; r = R + X[:, 2] + pente * X[:, 1]; return np.column_stack([axe[0] + r * np.sin(t), axe[1] - r * np.cos(t), z0 + X[:, 1]])
    return f
ech = lambda Q, s, d=(0, 0): (np.array(Q, float) - d) * s + d
# Boucle : anneau taillé, asymétrique, barré d'une griffe
b0 = enroule((0, .06), .210, zc(0) - .001, 0.); H = {'Hips': 1.}
Q = 1.18 * np.array([(-55, 6), (-41, 29), (-9, 25), (6, 35), (41, 28), (57, 2), (38, -28), (9, -25), (-6, -37), (-40, -28)])
P_.append(plaque([(ech(Q, .84), 6), (ech(Q, .84), 11)], b0, 'gant', H, reflet=0))
P_.append(plaque([(Q, 2), (Q, 14), (ech(Q, .93), 18), (ech(Q, .74), 18), (ech(Q, .68), 9)], b0, 'metal', H)); P_[-1]['F'].pop()
g_ = 1.18 * np.array([(-30, -23), (-20, -26), (4, -4), (30, 20), (22, 25), (-4, 6)]); P_.append(plaque([(g_, 8), (g_, 17), (ech(g_, .6), 21)], b0, 'metal', H))
l_ = 1.18 * np.array([(16, -14), (30, -14), (40, 1), (30, 14), (24, 6)]); P_.append(plaque([(l_, 9), (l_, 14)], b0, 'doublure', H, (*l_.mean(0), 21), trait=.6))
l_ = 1.18 * np.array([(-17, 15), (-34, 15), (-41, 3), (-33, -9), (-27, -2)]); P_.append(plaque([(l_, 9), (l_, 13), (ech(l_, .6, l_.mean(0)), 16)], b0, 'metal', H, trait=.6))

# Genouillère droite
W_ = {'RightLeg': .85, 'RightUpLeg': .15}; k0 = enroule((-.118, .024), .088, .492, 0., 0.)
def genou(Q, h, creux=None): Q = np.array(Q, float); return Q, h - np.abs(Q[:, 1]) ** 2 * .0009
K_ = 1.18 * np.array([(-41, 60), (-10, 70), (10, 70), (41, 60), (56, 33), (46, -18), (26, -56), (5, -80), (-5, -80), (-26, -56), (-46, -18), (-56, 33)])
P_.append(plaque([genou(ech(K_, 1.13), -4), genou(ech(K_, 1.13), 7), genou(ech(K_, 1.04), 10)], k0, 'gant', W_, reflet=0))
P_.append(plaque([genou(K_, 6), genou(K_, 19), genou(ech(K_, .93), 23), genou(ech(K_, .80), 22), genou(ech(K_, .77), 16)], k0, 'metal', W_)); P_[-1]['F'].pop()
def lame(bord, arete, h0, W, matiere, **k):
    """Plaque pliée sur une arête : bord gauche, arête, bord droit (a, b, h), avec tranche."""
    g_, d_ = np.array(bord, float), np.array(bord, float) * [-1, 1, 1]; m = np.array(arete, float); n = len(m); X = np.vstack([g_, m, d_]); lo = X - [0, 0, 1] * np.array([h0]); X[:, 2] -= X[:, 1] ** 2 * .0009; lo[:, 2] -= lo[:, 1] ** 2 * .0009
    f = [(r * n + i, r * n + i + 1, (r + 1) * n + i + 1, (r + 1) * n + i) for r in range(2) for i in range(n - 1)]; t = [*range(n), 2 * n - 1, *range(3 * n - 1, 2 * n - 1, -1), n]; q = 3 * n
    return dict(V=k0(np.vstack([X, lo]) * mm), F=f + [(t[(i + 1) % len(t)], t[i], q + t[i], q + t[(i + 1) % len(t)]) for i in range(len(t))], matiere=matiere, W={o: np.full(2 * q, v) for o, v in W.items()}, **{'angle': 18, **k})
P_.append(plaque([genou(ech(K_, .80), 12), genou(ech(K_, .80), 15)], k0, 'gant', W_, reflet=0))
P_.append(lame([(-39, -6, 20), (-22, -46, 20), (-3, -76, 17)], [(0, -26, 38), (0, -52, 31), (0, -77, 18)], 8, W_, 'chaussure', reflet=.2))
P_.append(lame([(-34, 57, 20), (-52, 33, 21), (-47, 9, 22)], [(0, 66, 25), (0, 36, 45), (0, -8, 45)], 9, W_, 'chaussure', reflet=.2))
P_.append(lame([(-50, 13, 25), (-46, -1, 25)], [(0, -4, 49), (0, -23, 47)], 10, W_, 'metal', reflet=.7))
P_.append(lame([(-13, 48, 40), (-19, 34, 42)], [(0, 42, 48), (0, 26, 51)], 8, W_, 'metal', reflet=.7, trait=.7))
for z, w in ((.557, .026), (.452, .024)): n = 24; P_.append(sangle(([D] * n, np.arange(n) * 10 / n, np.full(n, z)), w, .006, 'cuir', True, h=.002, lisse=3))

# Sangle de cuisse, pochette, suspente
n = 26; P_.append(sangle(([G] * n, np.arange(n) * 10 / n, .735 + .006 * np.cos(np.arange(n) * 2 * np.pi / n)), .036, .0075, 'cuir', True, h=.002, lisse=3))
up = 2.5; p, nn, _ = G(up, .725); az = np.arctan2(nn[0, 0], -nn[0, 1]); R = .13; q0 = enroule((p[0, 0] - R * np.sin(az), p[0, 1] + R * np.cos(az)), R, .722, az); W_ = {'LeftUpLeg': 1.}
C_ = 1.15 * np.array([(-40, 50), (40, 50), (46, 44), (46, -40), (34, -54), (-34, -54), (-46, -40), (-46, 44)])
P_.append(plaque([(C_, -6), (C_, 30), (ech(C_, .9), 36)], q0, 'cuir', W_, reflet=.6))
R_ = 1.15 * np.array([(-42, 57), (42, 57), (50, 50), (50, 6), (30, -8), (0, -17), (-30, -8), (-50, 6), (-50, 50)])
P_.append(plaque([(R_, -4), (R_, 37), (ech(R_, .92, (0, 20)), 42)], q0, 'cuir', W_, reflet=1))
o_ = np.array([(np.cos(a), np.sin(a)) for a in np.arange(8) * np.pi / 4 + .39]) * 9 + (0, 0); P_.append(plaque([(o_, 38), (o_, 45), (ech(o_, .6), 48)], q0, 'metal', W_))
z1 = zcu(G, 2.4); t = np.linspace(0, 1, 9); P_.append(galon(G, np.interp(t, [0, 1], [2.45, up]), z1 - .015 + (.768 - z1 + .015) * t, .024, .007, 'cuir', h=.002, reflet=.6))

def sur_plaque(pose, L, larg, h, W, matiere='encre', n=9):
    """Trait dessiné sur une pièce rigide : L = points (a, b) en mm."""
    C = c.courbe(np.column_stack([np.array(L, float), np.zeros(len(L)), larg]), n); t = np.gradient(C[:, :2], axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True); b = np.column_stack([-t[:, 1], t[:, 0]]) * C[:, 3:] / 2
    X = np.vstack([np.column_stack([C[:, :2] + b * s, np.full(n, h)]) for s in (1, -1)]); X = pose(X * mm); m = np.cross(X[1] - X[0], X[n] - X[0]); o = pose(np.array([[0, 0, 50.]]) * mm) - pose(np.array([[0, 0, 0.]])); f = [(i, i + 1, n + i + 1, n + i) for i in range(n - 1)]
    return dict(V=X, F=f if m @ o[0] > 0 else [q[::-1] for q in f], matiere=matiere, trait=np.zeros(2 * n), W={a: np.full(2 * n, v) for a, v in W.items()})
W_ = {'LeftUpLeg': 1.}
P_.append(sur_plaque(q0, [(-46, 44), (-46, 12), (-28, 0), (0, -9), (28, 0), (46, 12), (46, 44)], [.4, 1.3, 1.3, 1.6, 1.3, 1.3, .4], 43, W_, n=16))
P_.append(sur_plaque(q0, [(-40, -20), (-40, -44), (-30, -54), (-4, -54)], [.4, 1.4, 1.4, .3], 37.2, W_)); P_.append(sur_plaque(q0, [(22, 52), (27, 40), (24, 28)], [.3, 1.8, .3], 43, W_, n=6))
def trou(j, u, z, h, r_=.0036): P_.append(nappe(j, [(u - r_ / ECH[0], z), (u, z + r_), (u + r_ / ECH[0], z)], [(u - r_ / ECH[0], z), (u, z - r_), (u + r_ / ECH[0], z)], 'encre', h=h, n=6, m=1))
for u in (1.3, 1.75): trou(D, u, zcu(D, u), .0155)
for u, dz in ((1.30, .034), (1.43, .062), (1.52, .090)): trou(G, u, z0 - dz, .0135)

# Ruban du bas, noué dehors
for j in (G, D):
    n = 20; P_ += [sangle(([j] * n, np.arange(n) * 10 / n, np.full(n, .364)), .040, .005, 'veste_bord', True, h=.001, lisse=1), sangle(([j] * n, np.arange(n) * 10 / n, np.full(n, .366)), .013, .009, 'doublure', True, h=.001, lisse=1)]
    for i, (du, L_, l_) in enumerate(((.0, .085, .016), (.35, .065, .014))):
        p, N, w = j(3.0 + du, .366, .011); s = p[0]; nn = N[0]; tg = np.array([-nn[1], nn[0], 0]) * (1 if i else -1) * j.sx
        m = c.meche([s, s + nn * .016 + tg * .012 + [0, 0, .004], s + nn * .020 + tg * .024 + [0, 0, -L_ * .5], s + nn * .014 + tg * .040 + [0, 0, -L_]], [l_ * .35, l_ * .55, l_ * .8, l_ * .5], [.003] * 4, nn + [0, 0, .3], [(-1, 0), (0, 1), (1, 0), (0, -.6)], 7); P_.append(dict(V=m[0], F=m[1], matiere='doublure', W={('Left' if j.sx > 0 else 'Right') + 'Leg': np.ones(len(m[0]))}, angle=40))
    p, N, _ = j(3.15, .366, .012); o = p[0]; nn = N[0]; tg = np.array([-nn[1], nn[0], 0]); Q_ = np.array([(-13, 0), (-8, 12), (7, 13), (13, 1), (8, -12), (-7, -12)]); P_.append(plaque([(Q_, -3), (Q_, 7), (ech(Q_, .6), 12)], lambda X: o + tg * X[:, :1] + np.array([0, 0, 1.]) * X[:, 1:2] + nn * X[:, 2:], 'doublure', {('Left' if j.sx > 0 else 'Right') + 'Leg': 1.}))

# Grande masse d'ombre verticale sur le côté de la cuisse gauche, comme un aplat dessiné
P_.append(nappe(G, [(2.64, .885), (2.64, .72), (2.64, .60), (2.64, .535)], [(2.60, .885), (2.02, .74), (1.98, .62), (2.45, .535)], 'pantalon', n=12, ombre=0.))
P_ = [p for p in P_ if p]
# ── Sauvegarde ────────────────────────────────────────────────────────────
if __name__ == '__main__': c.sauver('bas', P_)
