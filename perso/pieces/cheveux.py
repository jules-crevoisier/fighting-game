"""Chevelure de Naya : calotte, grandes masses, mèches moyennes, pointes, bague."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import numpy as np
import commun as c
from mathutils import Vector

C0 = np.array([0., -.058, 1.655])            # centre du crâne
pieces = []
def ajoute(V, F, matiere='cheveux', **k):
    V = np.asarray(V, float); pieces.append(dict(V=V, F=F, matiere=matiere, W={'Head': np.ones(len(V))}, **k)); return pieces[-1]
def lis(x): x = np.clip(x, 0, 1); return x * x * (3 - 2 * x)

# ── Calotte : rayons depuis le centre du crâne jusqu'à la ligne de front ──
# (azimut en degrés : 0 devant, 90 sa gauche, 180 nuque ; hauteur du bord)
BORD = [(-180, 1.548), (-150, 1.550), (-125, 1.572), (-105, 1.625), (-92, 1.655), (-80, 1.652), (-73, 1.615), (-66, 1.628), (-58, 1.672), (-45, 1.690), (-30, 1.704), (-12, 1.712),
        (4, 1.706), (17, 1.714), (30, 1.706), (44, 1.690), (57, 1.674), (66, 1.630), (73, 1.612), (80, 1.650), (92, 1.655), (105, 1.625), (125, 1.572), (150, 1.550), (180, 1.548)]
def calotte(na=72, nr=11):
    A = np.linspace(-180, 180, na, endpoint=False); zb = np.interp(A, *np.array(BORD).T); b = c.arbre_corps(); R = []
    def touche(az, el):
        d = np.array([np.sin(az) * np.cos(el), -np.cos(az) * np.cos(el), np.sin(el)]); h = b.ray_cast(Vector(C0), Vector(d)); n = np.array(h[1]); return np.array(h[0]), n * np.sign(n @ d)
    bas = []
    for a, z in zip(np.radians(A), zb):       # on descend jusqu'au bord
        e = 1.2
        while e > -1.2 and touche(a, e)[0][2] > z: e -= .012
        bas.append(e)
    for i in range(nr):
        t = i / (nr - 1); r = []
        for a, e in zip(np.radians(A), bas):
            p, n = touche(a, e + (np.pi / 2 - .02 - e) * (1 - t)); r.append(p + n * (.0015 + .0075 * lis((1 - t) * 3.2)))
        R.append(r)
    R.append([p + (C0 - p) * .05 for p in np.array(R[-1])])
    V, F = c.anneaux([np.array(r) for r in R], (True, False))
    k = np.repeat(np.arange(nr + 1), na); return ajoute(V, [f[::-1] for f in F], ombre=np.where(V[:, 1] > -.03, .2, .4), trait=np.where(k >= nr - 1, .45, .03), reflet=0.)
calotte()

# ── Une mèche : colonne choisie à la main, section à arête, profil de lame ──
def profil(t, r0, tm, p): return np.where(t < tm, r0 + (1 - r0) * lis(t / tm), 1 - np.clip((t - tm) / (1 - tm), 0, 1) ** p)
class M: pass
def degager(q, r=.178, haut=1.720, bas=1.590):
    """Écarte la colonne d'une mèche pour qu'elle passe par-dessus le col dressé du blouson."""
    d = q[:, :2] - [0, -.02]; k = np.linalg.norm(d, axis=1); but = r * lis((haut - q[:, 2]) / (haut - bas)); m = np.sqrt(np.maximum(but - k, 0) ** 2 + 1e-6) - 1e-3
    for _ in range(5): m[1:-1] = (m[:-2] + 2 * m[1:-1] + m[2:]) / 4
    q = q.copy(); q[:, :2] += d / k[:, None] * m[:, None]; return q
def meche(P, l, e=.5, crete=0., r0=.6, tm=.45, p=1.7, tour=0., n=20, ombre=(.04, .62), trait=.75, mat='cheveux', centre=None, nor=None, creux=.3, galbe=0., angle=24., enfoui=.17, col=False):
    """l demi-largeur, e hauteur de crête / l, crete position de l'arête (-1..1), tour vrille en degrés (nombre
    ou liste le long), ombre = (côté -, côté +), galbe = combien les bords s'enroulent autour de la tête.
    Mèche qui descend, vue de dehors : le côté + est à gauche de l'image, donc au jour."""
    P = np.array(P, float); P[0] += (C0 - P[0]) * enfoui; q = c.courbe(P, n); q = degager(q) if col else q; t = np.linspace(0, 1, n); T = np.gradient(q, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True)
    N = q - (C0 if centre is None else np.asarray(centre)) if nor is None else c.courbe(np.column_stack([P, np.broadcast_to(np.asarray(nor, float), P.shape)]), n)[:, 3:]
    N = N - T * (N * T).sum(1, keepdims=True); N /= np.linalg.norm(N, axis=1, keepdims=True); B = np.cross(T, N)
    a = np.radians(np.interp(t, np.linspace(0, 1, len(np.atleast_1d(tour))), np.atleast_1d(tour)))[:, None]; N, B = N * np.cos(a) + B * np.sin(a), B * np.cos(a) - N * np.sin(a)
    w = l * profil(t, r0, tm, p); w[-1] = l * .012; k = crete
    X = [-1, (k - 1) / 2, k, (k + 1) / 2, 1]; g = lambda x: -galbe * x * x
    S = np.array([(x, y * e + g(x)) for x, y in zip(X, (0, .58, 1, .58, 0))] + [((k + 1) / 2, -creux * e + g(.5)), ((k - 1) / 2, -creux * e + g(.5))]); m = M(); m.k = k
    R = [q[i] + w[i] * (B[i] * S[:, :1] + N[i] * S[:, 1:]) for i in range(n)]
    V, F = c.anneaux(R); s = np.tile(np.arange(7), n); tt = np.repeat(t, 7); om = np.choose(s, [ombre[0], ombre[0], sum(ombre) / 2, ombre[1], ombre[1], .02, .02])
    m.R = np.array(R); m.S = S; m.n = n; m.t = t
    m.p = ajoute(V, F, mat, ombre=om, trait=np.maximum(trait * np.clip((tt - .06) / .3, 0, 1) ** .7, .03), reflet=0., angle=angle); return m
def suit(m, tt, ss, suite, l, h=0., **k):
    """Mèche qui longe une autre aux points (tt, ss), racine enfouie, puis la quitte par des points choisis."""
    hh = np.r_[-.005, np.full(len(tt) - 1, h)]; a = [sur(m, t, s, x) for t, s, x in zip(tt, ss, hh)]
    P = [x[0] for x in a] + [np.array(p) for p in suite]; N = [x[1] for x in a]
    for _ in range(3): P = [P[0]] + [(P[i - 1] + 4 * P[i] + P[i + 1]) / 6 for i in range(1, len(P) - 1)] + [P[-1]]
    for p in P[len(N):]:
        v = p - C0; v = v / np.linalg.norm(v) + N[-1]; N.append(v / np.linalg.norm(v))
    return meche(P, l, nor=np.array(N), enfoui=0., **{'col': True, **k})
def sur(m, t, s, marge):
    """Point de la surface du dessus : t le long, s en travers (-1..1)."""
    x = np.clip(t, 0, 1) * (m.n - 1); i = int(min(x, m.n - 2)); f = x - i; r = m.R[i] * (1 - f) + m.R[i + 1] * f; X = m.S[:5, 0]
    j = int(np.clip(np.searchsorted(X, s) - 1, 0, 3)); g = (s - X[j]) / (X[j + 1] - X[j]); p = r[j] * (1 - g) + r[j + 1] * g
    d = m.R[i + 1] - m.R[i]; nn = np.cross(r[j + 1] - r[j], d.sum(0)); nn /= max(np.linalg.norm(nn), 1e-9); nn *= -np.sign(nn @ ((r[5] + r[6]) / 2 - r[2])) or 1
    return p + nn * marge, nn
def lame(m, a, b, sa, sb, l, k, mat='cheveux', marge=.0009, ventre=.4, **at):
    """Aplat dessiné sur la mèche, de (a,sa) à (b,sb), pointu aux deux bouts. Il suit les plis de la section."""
    a, b = max(a, .01), min(b, .985); U = np.r_[np.linspace(0, 1, k), (np.arange(m.n) / (m.n - 1) - a) / (b - a)]; U = np.unique(U[(U >= 0) & (U <= 1)].round(4)); G, N = [], []
    for u in U:
        t, s = a + (b - a) * u, sa + (sb - sa) * u; w = l * np.sin(np.pi * u ** (np.log(.5) / np.log(ventre))) if 0 < u < 1 else .003
        X = m.S[1:4, 0]; x0, x1 = np.clip([s - w, s + w], -.97, .97); k0 = np.clip(X[np.argmin(abs(X - s))], x0 + 1e-3, x1 - 1e-3)
        for x in (x0, k0, x1): p, n = sur(m, t, x, marge); G.append(p); N.append(n)
    ajoute(np.array(G), [f for i in range(len(U) - 1) for j in (0, 1) for f in [(3 * i + j, 3 * i + j + 1, 3 * i + j + 4, 3 * i + j + 3)]], mat, N=np.array(N), trait=0., **at)
def eclat(m, t, liste, force=5.):
    """Éclats en bande : liste de (s, longueur, demi-largeur, décalage)."""
    for s, L, l, d in liste: lame(m, t + d - L / 2, t + d + L / 2, s, s * .96, l, 7, reflet=force, ombre=.75)
def encre(m, a, b, sa, sb, l=.026): lame(m, a, b, sa, sb, l * .7, 8, 'encre', .0006, .3)

# ── Grandes masses, sa droite : le mouvement part de la raie, retombe et file vers l'arrière ──
G3 = meche([(.036, -.034, 1.755), (-.020, -.030, 1.822), (-.098, -.020, 1.808), (-.156, .006, 1.732), (-.164, .044, 1.644), (-.206, .104, 1.572)], .072, .36, .1, galbe=.32, r0=.75, n=31, p=2.1, col=True)
F1 = meche([(.036, -.106, 1.738), (-.010, -.138, 1.785), (-.080, -.150, 1.770), (-.122, -.140, 1.700), (-.126, -.120, 1.620), (-.112, -.112, 1.540)], .046, .3, 0, ombre=(.05, .1), n=12)
G2 = meche([(.038, -.084, 1.748), (-.014, -.106, 1.818), (-.090, -.112, 1.808), (-.150, -.094, 1.734), (-.164, -.062, 1.640), (-.182, -.006, 1.540)], .064, .38, -.15, galbe=.3, r0=.5, n=31, p=2.1, col=True)
G1 = meche([(.047, -.118, 1.712), (.016, -.166, 1.774), (-.044, -.194, 1.768), (-.094, -.192, 1.704), (-.103, -.180, 1.615), (-.054, -.188, 1.505)], .046, .46, -.3, tm=.44, n=31, galbe=.15, p=2., r0=.3)
# ── Arrière ──
G4 = meche([(.026, -.010, 1.757), (.000, .048, 1.794), (-.050, .100, 1.735), (-.082, .124, 1.645), (-.134, .168, 1.542)], .070, .36, .1, galbe=.32, n=27, p=2.1, col=True)
G5 = meche([(.036, -.014, 1.753), (.046, .044, 1.776), (.056, .096, 1.704), (.046, .128, 1.618), (-.012, .172, 1.512)], .060, .36, -.1, galbe=.3, n=20, p=2.1, col=True)
# ── Sa gauche, rejetée derrière l'oreille ──
G6 = meche([(.038, -.074, 1.747), (.082, -.062, 1.766), (.117, -.014, 1.728), (.123, .044, 1.672), (.112, .106, 1.608), (.068, .168, 1.545)], .050, .40, 0, galbe=.25, n=20, p=2., col=True)
G7 = meche([(.042, -.124, 1.724), (.076, -.124, 1.732), (.102, -.086, 1.704), (.113, -.032, 1.678), (.116, .030, 1.644), (.134, .096, 1.612)], .032, .46, 0, p=2., col=True)
# ── Mèches moyennes : elles longent une masse puis s'en séparent ──
A1 = suit(G2, [.10, .28, .48, .62], [.1, .2, .35, .5], [(-.178, .000, 1.636), (-.190, .046, 1.596), (-.222, .088, 1.600)], .030, .003, p=2.)
A2 = suit(G3, [.2, .4, .56], [.2, .3, .45], [(-.176, .066, 1.660), (-.190, .100, 1.620), (-.228, .140, 1.612)], .030, .002)
A3 = suit(G3, [.3, .5, .66], [-.3, -.35, -.4], [(-.172, .030, 1.590), (-.192, .070, 1.520)], .030, .002, p=2.1)
A4 = suit(G4, [.2, .4, .56], [.3, .4, .5], [(-.124, .134, 1.640), (-.146, .152, 1.600), (-.190, .176, 1.590)], .032, .002, p=2.)
A5 = suit(G5, [.25, .45, .6], [.2, .2, .2], [(.006, .156, 1.600), (-.052, .192, 1.548)], .028, .002, p=2.)
A6 = suit(G6, [.2, .4, .6], [-.3, -.35, -.4], [(.100, .130, 1.622), (.086, .176, 1.594)], .024, .002)
A7 = suit(G1, [.1, .28, .46], [-.45, -.5, -.55], [(-.080, -.190, 1.660), (-.080, -.184, 1.610), (-.048, -.190, 1.566)], .015, .001, col=False)
A8 = suit(G1, [.12, .3, .5], [.5, .55, .6], [(-.122, -.166, 1.650), (-.128, -.150, 1.600), (-.160, -.124, 1.556)], .020, .001, p=2., col=False)
# ── Pointes : épis à la raie et à l'arrière ──
E1 = meche([(.010, -.060, 1.770), (-.004, -.030, 1.812), (-.040, .012, 1.836), (-.092, .040, 1.836)], .024, .45, 0, r0=.3, tm=.45, n=16)
E2 = suit(G6, [.10, .22, .34], [-.35, -.45, -.5], [(.096, .066, 1.738), (.108, .112, 1.730)], .022, .002, r0=.08)
# ── Pattes et nuque : petites pointes couchées sur la peau ──
for x in (1, -1):
    meche([(x * .080, -.092, 1.700), (x * .091, -.090, 1.668), (x * .0955, -.082, 1.635), (x * .093, -.080, 1.602)], .014, .3, 0, r0=.8, tm=.3, n=10, ombre=(.3, .5), trait=.5, enfoui=0.)
for x, y, z, w, d in ((.066, .012, 1.590, .016, .004), (.040, .030, 1.590, .018, -.004), (.010, .036, 1.588, .018, -.008), (-.022, .034, 1.588, .018, -.008), (-.052, .022, 1.590, .017, -.004)):
    meche(c.projeter([(x, y, z), (x + d * .4, y, z - .024), (x + d * .7, y, z - .044), (x + d, y, z - .064)], marge=.004), w, .3, 0, r0=.9, tm=.3, n=8, ombre=(.05, .3), trait=.5, enfoui=0.)
# ── Fond sombre : on ne voit jamais le jour entre la nuque et l'arrière ──
for P in ([(.070, .000, 1.700), (.092, .044, 1.650), (.092, .070, 1.600), (.084, .076, 1.575)], [(.030, .040, 1.710), (.048, .092, 1.655), (.042, .104, 1.610), (.030, .106, 1.580)],
          [(-.040, .030, 1.710), (-.050, .082, 1.655), (-.054, .094, 1.610), (-.058, .096, 1.580)]):
    meche(P, .046, .25, 0, r0=.8, tm=.3, n=9, ombre=(.0, .06), enfoui=0., p=2.4)
# ── Dessous turquoise ──
T1 = meche([(-.095, -.100, 1.725), (-.126, -.100, 1.650), (-.132, -.092, 1.580), (-.154, -.062, 1.500)], .024, .4, 0, mat='cheveux_accent', enfoui=0., n=14, r0=.75, tm=.35, p=2., col=True)
T2 = meche([(-.080, .010, 1.680), (-.130, .036, 1.620), (-.142, .060, 1.570), (-.180, .106, 1.518)], .024, .4, 0, mat='cheveux_accent', enfoui=0., n=14, r0=.75, tm=.35, p=2., col=True)
T3 = meche([(.054, .034, 1.672), (.074, .082, 1.622), (.064, .132, 1.564), (.014, .166, 1.500)], .024, .4, 0, mat='cheveux_accent', enfoui=0., n=14, r0=.75, tm=.35, p=2., col=True)
# ── Mèche avant gauche, serrée dans la bague puis évasée ──
L0 = meche([(.040, -.128, 1.716), (.068, -.138, 1.724), (.096, -.128, 1.692), (.108, -.112, 1.642), (.104, -.101, 1.596), (.103, -.100, 1.570)], .021, .55, 0, r0=.12, tm=.4, p=2.6)
P1 = meche([(.050, -.116, 1.716), (.038, -.146, 1.752), (.010, -.176, 1.752), (-.014, -.184, 1.724), (-.018, -.178, 1.684)], .013, .5, .1, r0=.7, tm=.35, p=1.8, n=14)
P2 = meche([(.048, -.120, 1.722), (.050, -.156, 1.742), (.066, -.170, 1.722), (.070, -.164, 1.680)], .008, .5, .1, r0=.7, tm=.35, p=1.8, n=11)
L1 = meche([(.104, -.101, 1.600), (.103, -.100, 1.578), (.103, -.104, 1.550), (.090, -.120, 1.500)], .015, .6, 0, r0=.45, tm=.45, p=1.8, n=12, enfoui=0.)
def bague(m, t, h=.013, jeu=1.18):
    x = t * (m.n - 1); i = int(x); f = x - i; r = m.R[i] * (1 - f) + m.R[i + 1] * f; o = r.mean(0); d = m.R[i + 1].mean(0) - m.R[i].mean(0); d /= np.linalg.norm(d); e = r[4] - r[0]; w = np.linalg.norm(e) / 2 * jeu + .0012
    e = e - d * (e @ d); e /= np.linalg.norm(e); g = np.cross(d, e); A = np.radians(np.arange(8) * 45 + 22.5); S = np.column_stack([np.cos(A), np.sin(A) * .85])
    R = [o + d * z + (e * S[:, :1] + g * S[:, 1:]) * w * k for z, k in ((-h / 2, .8), (-h / 2, 1.0), (-h * .3, 1.12), (h * .3, 1.12), (h / 2, 1.0), (h / 2, .8))]
    V, F = c.anneaux(R); return ajoute(V, F, 'metal', angle=30., trait=.7)
bague(L0, .84, .016)
# ── Dessins : ombres en lame, éclats en bande, traits ──
def ombres(m, L):
    for a, b, sa, sb, l in L: lame(m, a, b, sa, sb, l, 10, marge=.0005, ventre=.35, ombre=0., reflet=0.)
ombres(G2, [(.10, .62, -.1, -.35, .10), (.16, .8, .3, .2, .07)])
ombres(G3, [(.08, .6, .0, -.15, .10), (.2, .85, -.6, -.3, .10)])
ombres(G1, [(.06, .55, .1, .0, .12), (.35, .9, .5, .2, .09)])
ombres(G4, [(.1, .6, 0, -.1, .1), (.2, .8, -.5, -.3, .1)])
ombres(G5, [(.1, .7, 0, 0, .1)]); ombres(G6, [(.08, .7, .1, .0, .11), (.3, .85, .5, .2, .08)]); ombres(G7, [(.1, .7, .1, .1, .12)])
def bande(m, t, s0, s1, prof, arc=.035, force=9., jour=.8):
    """Éclat d'un seul tenant en travers de la mèche : haut en arc lisse, bas en dents de longueurs prof."""
    n = len(prof)
    def dent(x): f = x * n; k = min(int(f), n - 1); return prof[k] * (1 - abs(2 * (f - k) - 1)) ** 1.5   # pointe fine, creux arrondi
    X = np.unique(np.r_[np.linspace(0, 1, 6 * n + 1), [(x - s0) / (s1 - s0) for x in m.S[1:4, 0] if s0 < x < s1]].round(5)); q = 4; G, N = [], []
    for x in X:
        e = np.sin(np.pi * x) ** .7; a = t - .4 * arc * np.sin(np.pi * x) + .03 * x; b = a + 1e-3 + (arc * .7 + dent(x)) * e
        for u in np.linspace(a, b, q): p, nn = sur(m, u, s0 + (s1 - s0) * x, .0017); G.append(p); N.append(nn)
    ajoute(np.array(G), [(q * i + j, q * i + q + j, q * i + q + j + 1, q * i + j + 1) for i in range(len(X) - 1) for j in range(q - 1)], N=np.array(N), trait=0., reflet=force, ombre=jour)
bande(G1, .36, .04, .66, [.05, .20, .10], .03)
bande(G2, .37, -.06, .66, [.05, .26, .13, .04], .04)
bande(G3, .34, .16, .74, [.12, .05], .03)
bande(G4, .34, .14, .76, [.07, .26, .12], .04)
bande(G5, .37, .06, .58, [.17, .07], .03)
bande(G6, .33, .04, .74, [.08, .24, .12], .035)
bande(G7, .36, .14, .74, [.15, .05], .02)
bande(A3, .5, .1, .65, [.10], .02); bande(A5, .52, .1, .7, [.10], .02); bande(L0, .40, .1, .8, [.16, .06], .02)
# celles qu'on voit de face et de trois quarts, sur le pan tourné vers l'avant
bande(G2, .45, -.80, -.28, [.18, .07], .03, jour=.95); bande(G1, .31, -.80, -.40, [.07, .17], .03, jour=.95)
bande(G3, .40, -.70, -.30, [.12], .02, jour=.95)
# ── Traits d'encre : la racine et la séparation des masses ──
encre(G1, .10, .62, .42, .50); encre(G1, .22, .55, -.10, -.02, .022)
encre(G2, .08, .55, .62, .66); encre(G2, .30, .78, .12, .0, .022)
encre(G3, .10, .48, .60, .66); encre(G3, .25, .70, -.05, .0, .02)
encre(G4, .08, .50, .62, .60); encre(G4, .3, .7, .35, .28, .02); encre(G5, .10, .60, .45, .40); encre(G5, .3, .75, -.4, -.3, .02)
encre(G6, .10, .55, .62, .66); encre(G6, .3, .8, -.12, -.05, .022); encre(G7, .10, .6, .5, .5, .04)
c.sauver('cheveux', pieces)
