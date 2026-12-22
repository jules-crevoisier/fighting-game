"""Les chaussures : montantes de boxe et de rue, sangle ambre, semelle à étages.

Tout se dessine dans le repère du pied : s vers la pointe, t vers l'extérieur, z en haut.
La tige est une surface S(k, v) : k court de la pointe (0) au col (12), v fait le tour,
0 sur le dessus, 1 au bas côté extérieur, -1 au bas côté intérieur. Empiècements, sangle,
œillets, ombres et coutures sont des morceaux de cette surface, décalés vers dehors.
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from commun import *

A = np.radians(9); SA, CA = np.sin(A), np.cos(A); O = np.array([.1285, .0975])
def monde(P): P = np.asarray(P, float); return np.column_stack([O[0] + P[:, 0] * SA + P[:, 1] * CA, O[1] - P[:, 0] * CA + P[:, 1] * SA, P[:, 2]])
def local(P): P = np.asarray(P, float); d = P[:, :2] - O; return np.column_stack([d[:, 0] * SA - d[:, 1] * CA, d[:, 0] * CA + d[:, 1] * SA, P[:, 2]])
def pas(x, a, b): x = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1); return x * x * (3 - 2 * x)
def os_(P):
    """Semelle et contrefort au pied, avant sur les orteils, tige vers le tibia (repère du pied)."""
    s, z = P[:, 0], P[:, 2]; o = pas(s, .166, .222); h = z - .45 * np.maximum(s - .05, 0); l = pas(h, .055, .165) * (1 - o)
    return {'LeftToeBase': o, 'LeftLeg': l, 'LeftFoot': np.maximum(1 - o - l, 0)}
PIECES = []
def poser(V, F, m, rigide=False, **k):
    V = np.asarray(V, float); W = os_(V)
    if rigide: W = {n: np.full(len(V), w) for n, w in ((n, os_(V.mean(0)[None])[n][0]) for n in W)}
    if k.get('N') is not None: k['N'] = monde(np.asarray(k['N']) + local(np.zeros((1, 3)))*0) - monde(np.zeros((1, 3)))
    p = dict(V=monde(V), F=[tuple(map(int, f)) for f in F], matiere=m, W=W, **k); PIECES.append(p); return p
def dehors(V, F):
    """Retourne les faces d'un volume fermé si elles regardent dedans."""
    V = np.asarray(V); c = V.mean(0); v = sum(np.dot(V[f[0]] - c, np.cross(V[f[i]] - c, V[f[i + 1]] - c)) for f in F for i in range(1, len(f) - 1))
    return V, F if v > 0 else [tuple(f[::-1]) for f in F]

# ── La forme ──────────────────────────────────────────────────────────────
#     dessus s,z     dessous/arrière s,z   ½larg bas, haut   ext.  forme  axe t
T = np.array([
    [.281, .048,  .285, .027,  .023, .026,  1.10, 0, -.003],   # 0 pointe
    [.270, .067,  .275, .018,  .039, .040,  1.10, 0, -.002],
    [.249, .0755, .250, .010,  .050, .049,  1.10, 0, .000],
    [.220, .0790, .215, .004,  .054, .052,  1.10, 0, .002],
    [.191, .085,  .178, .004,  .053, .049,  1.10, 0, .002],
    [.163, .100,  .138, .006,  .048, .043,  1.09, 0, .001],
    [.138, .122,  .095, .008,  .045, .038,  1.07, .2, .000],   # 6 cou-de-pied
    [.120, .145,  .046, .010,  .045, .036,  1.05, .6, .000],
    [.110, .167,  .002, .012,  .045, .037,  1.03, 1, -.001],   # 8 talon
    [.107, .187, -.016, .048,  .043, .039,  1.03, 1.2, -.002],
    [.108, .206, -.010, .098,  .040, .041,  1.03, 1.6, -.003],
    [.112, .224, -.003, .152,  .043, .044,  1.03, 2, -.004],
    [.119, .243, -.017, .216,  .049, .049,  1.03, 2, -.004]])  # 12 col
FORMES = np.array([   # (part du bas vers le dessus, part de la largeur) ; paires serrées = arêtes biseautées
    [(0, 0), (0, .91), (.17, 1), (.42, .96), (.53, .87), (.83, .55), (.91, .43), (1, 0)],
    [(0, 0), (0, .50), (.09, .88), (.26, 1), (.62, .97), (.75, .86), (.96, .44), (1, 0)],
    [(0, 0), (0, .40), (.14, .86), (.32, 1), (.66, .98), (.80, .86), (.98, .42), (1, 0)]])
def ligne(k):
    k = np.clip(k, 0, 12); i = min(int(k), 11); x = k - i; g = lambda j: T[j] if 0 <= j <= 12 else 2 * T[0] - T[1] if j < 0 else 2 * T[12] - T[11]
    a, b, c, d = g(i - 1), g(i), g(i + 1), g(i + 2); return .5 * (2 * b + (c - a) * x + (2 * a - 5 * b + 4 * c - d) * x * x + (3 * b - a - 3 * c + d) * x ** 3)
def S0(k, v):
    if abs(v) > 7 / 6: v -= np.sign(v) * 7 / 3   # passe derrière le talon
    r = ligne(k); a = np.clip(r[7], 0, 2); i = min(int(a), 1); f = FORMES[i] * (1 - a + i) + FORMES[i + 1] * (a - i)
    q = 7 - min(abs(v), 7 / 6) * 6; j = min(int(q), 6); p = f[j] * (1 - q + j) + f[j + 1] * (q - j)
    w = (r[4] * (1 - p[0]) + r[5] * p[0]) * p[1] * (r[6] if v > 0 else 1); c = pas(k, 10, 12) * .012 * np.sin(np.pi * np.clip(p[0], 0, 1))
    return np.array([r[2] + (r[0] - r[2]) * p[0], r[8] + w * np.sign(v), r[3] + (r[1] - r[3]) * p[0] - c])
def Sn(k, v, d=.05):
    a = S0(min(k + .12, 12), v) - S0(max(k - .12, 0), v); b = S0(k, v + d) - S0(k, v - d); n = np.cross(b, a); n /= max(np.linalg.norm(n), 1e-9); return n
def P_(k, v, e=0.): return S0(k, v) + Sn(k, v) * e
def suivre(B, n):
    """n points réguliers le long d'une ligne brisée (k, v), courbée."""
    B = np.asarray(B, float)
    if len(B) == n: return B
    return courbe(B, n) if len(B) > 2 else np.linspace(B[0], B[-1], n)
def grille(a, b, nu, nv, bis):
    a, b = suivre(a, nu), suivre(b, nu); pa = np.array([S0(*x) for x in a]); pb = np.array([S0(*x) for x in b])
    lu = np.linalg.norm(np.diff((pa + pb) / 2, axis=0), axis=1).sum(); lv = np.linalg.norm(pa - pb, axis=1).mean()
    r = lambda n, l: np.r_[0, np.clip(bis / l, 0, .3), np.linspace(0, 1, n)[1:-1], 1 - np.clip(bis / l, 0, .3), 1]
    u, w = r(nu, lu), r(nv, lv); ix = np.linspace(0, 1, nu)
    return [[(1 - y) * np.array([np.interp(x, ix, a[:, c]) for c in (0, 1)]) + y * np.array([np.interp(x, ix, b[:, c]) for c in (0, 1)]) for y in w] for x in u], u, w
def plaque(a, b, ep, m, nu=8, nv=3, bis=.0022, dec=0., prof=.004, **k):
    """Empiècement épais à bord biseauté entre deux lignes (k, v). dec : hauteur du dessous, nombre ou f(u, w)."""
    G, u, w = grille(a, b, nu, nv, bis); n, l = len(u), len(w); V = []; h = dec if callable(dec) else lambda x, y: dec
    for i in range(n):
        for j in range(l):
            bord = i in (0, n - 1) or j in (0, l - 1); V.append(P_(*G[i][j], h(u[i], w[j]) + ep - (bis * .8 if bord else 0)))
    F = [(i * l + j, (i + 1) * l + j, (i + 1) * l + j + 1, i * l + j + 1) for i in range(n - 1) for j in range(l - 1)]
    c = [(i, 0) for i in range(n)] + [(n - 1, j) for j in range(1, l)] + [(i, l - 1) for i in range(n - 2, -1, -1)] + [(0, j) for j in range(l - 2, 0, -1)]
    z = len(V); V += [P_(*G[i][j], h(u[i], w[j]) - prof) for i, j in c]; q = len(c)
    F += [(c[x][0] * l + c[x][1], z + x, z + (x + 1) % q, c[(x + 1) % q][0] * l + c[(x + 1) % q][1]) for x in range(q)]
    V = np.array(V); f = F[(n // 2) * (l - 1) + (l - 1) // 2]; x = V[list(f)]
    if np.dot(np.cross(x[1] - x[0], x[3] - x[0]), Sn(*G[n // 2][l // 2])) < 0: F = [g[::-1] for g in F]
    return poser(V, F, m, **k)
def ombre(a, b, m='chaussure', nu=7, nv=3, e=.0028, f=-.06):
    """Ombre dessinée : une forme plate posée sur la tige, toujours dans l'encre sombre."""
    a, b = suivre(a, nu), suivre(b, nu); V = []; N = []
    for i in range(nu):
        for y in np.linspace(0, 1, nv): c = a[i] * (1 - y) + b[i] * y; V.append(P_(*c, e)); N.append(Sn(*c))
    F = [(i * nv + j, (i + 1) * nv + j, (i + 1) * nv + j + 1, i * nv + j + 1) for i in range(nu - 1) for j in range(nv - 1)]
    x = np.array(V)[list(F[len(F) // 2])]
    if np.dot(np.cross(x[1] - x[0], x[3] - x[0]), N[len(N) // 2]) < 0: F = [f[::-1] for f in F]
    n = len(V); return poser(V, F, m, ombre=np.full(n, f), trait=np.zeros(n), reflet=np.zeros(n))
def encre(L, larg, e=.0012, n=10):
    """Trait effilé posé sur la tige, le long de points (k, v)."""
    C = courbe(np.column_stack([np.asarray(L, float), larg]), n); q = np.array([P_(a, b, e) for a, b, _ in C]); N = np.array([Sn(a, b) for a, b, _ in C])
    c = np.cross(N, np.gradient(q, axis=0)); c /= np.linalg.norm(c, axis=1, keepdims=True); w = C[:, 2:3] / 2
    return poser(np.vstack([q - c * w, q + c * w]), [(i, i + 1, n + i + 1, n + i) for i in range(n - 1)], 'encre', trait=np.zeros(2 * n))
def repere(k, v, e, dk, dv):
    n = Sn(k, v, .1); x = P_(k + dk, v + dv) - P_(k - dk, v - dv); x -= n * (x @ n); x /= np.linalg.norm(x); return P_(k, v, e), x, np.cross(n, x), n
def deux(f):
    for c in (1, -1): f(c)

# ── La tige ───────────────────────────────────────────────────────────────
VS = [(7 - j) / 6 for j in range(1, 8)]; TOUR = [-v for v in VS] + VS[-2::-1]
def tube(ks, m, e=0., bout=False, **k):
    R = [[P_(a, v, e - .005 * (abs(v) < .2 and 3.4 < a < 11)) for v in TOUR] for a in ks]; V, F = anneaux(R, (bout, False)); V = np.array(V); x = V[list(F[6])]
    if np.dot(np.cross(x[1] - x[0], x[3] - x[0]), Sn(ks[0], TOUR[6])) < 0: F = [f[::-1] for f in F]
    return poser(V, F, m, **k)
tube([1.9, 3, 3.7, 4.4, 5.1, 5.8, 6.5, 7.2, 7.9, 8.5, 9.1, 9.8, 10.5, 11.3], 'chaussure', reflet=.4)
# Ombres dessinées : le pied rentre dans la semelle, plis d'aine de la cheville, dessous du col.
def ombres(c):
    ombre([(2.4, 1.0 * c), (3.6, 1.0 * c), (5.2, 1.0 * c), (6.4, 1.0 * c)], [(2.4, .90 * c), (3.6, .86 * c), (4.4, .74 * c), (6.4, .99 * c)])
    ombre([(10.9, .40 * c), (10.9, .75 * c), (10.9, 1.16 * c)], [(10.7, .40 * c), (10.05, .74 * c), (10.6, 1.16 * c)])
    ombre([(8.2, .52 * c), (8.75, .72 * c), (9.35, .95 * c)], [(8.6, .52 * c), (9.05, .70 * c), (9.36, .95 * c)])
deux(ombres)
# Bout renforcé : une coque épaisse, avec sa face avant biseautée.
def bout():
    ks = [0, .45, 1, 1.7, 2.3]; R = [[P_(k + (.42 * (1 - abs(v)) if k == 2.3 else 0), v, .0045 if k < 2.3 else .003) for v in TOUR] for k in ks]
    c = np.mean(R[0], 0); R = [[c + (np.array(p) - c) * .72 + [.0005, 0, .001] for p in R[0]]] + R + [[P_(2.36 + .42 * (1 - abs(v)), v, -.003) for v in TOUR]]
    V, F = anneaux(R, (True, False)); x = np.array(V)[list(F[14 * 0 + 6])]
    if (np.cross(x[1] - x[0], x[3] - x[0])).sum() < 0: F = [f[::-1] for f in F]
    poser(V, F, 'chaussure')
bout()
# Plaque de métal du bout : c'est elle qui touche.
def coquille():
    vs = [-.66, -.38, 0, .38, .66]; h = [.85, 1.45, 1.8, 1.45, .85]; e = .0098
    def rang(x, d):   # x : 0 au ras de la semelle, 1 au bord haut
        L = []
        for v, k in zip(vs, h):
            q = P_(0, v, e - d); q[2] = max(q[2], .047 - .002 * abs(v))
            L.append([q[0] + .0035 - .010 * abs(v), q[1] * .98, .031] if x < .2 else q if x < .5 else P_(k * (x - .5) / .5 + .02, v * (1 - .12 * x), e - d))
        return np.array(L)
    haut_, bas_ = [rang(x, 0) for x in (0, .3, .75, .93)], rang(1, .004)
    R = haut_ + [bas_, rang(1, .013)]; m = 5; V = np.vstack(R); F = [(i * m + j, i * m + j + 1, (i + 1) * m + j + 1, (i + 1) * m + j) for i in range(len(R) - 1) for j in range(m - 1)]
    for c, j in ((1, 0), (-1, 4)):   # tranches des côtés
        b = len(V); V = np.vstack([V, [R[i][j] + [-.004, .0015 * -c, -.006] for i in range(4)]]); F += [((i + 1) * m + j, b + i + 1, b + i, i * m + j)[::c] for i in range(3)]
    x = V[list(F[m])]
    if np.cross(x[1] - x[0], x[3] - x[0])[0] < 0: F = [f[::-1] for f in F]
    poser(V, F, 'metal', trait=1.3)
coquille()
# Languette sombre au fond du laçage.
plaque([(3.3, -.20), (4, -.25), (7, -.27), (10.3, -.27)], [(3.3, .20), (4, .25), (7, .27), (10.3, .27)], .0055, 'veste_bord', nu=9, nv=3, ombre=.42)
# Garants d'œillets, contrefort, empiècement latéral.
def cote(c):
    plaque([(2.95, .10 * c), (3.3, .27 * c), (6, .27 * c), (8.5, .27 * c), (10.9, .27 * c)], [(2.75, .30 * c), (3.6, .52 * c), (6, .50 * c), (8.5, .47 * c), (10.9, .44 * c)], .0082, 'chaussure', nu=9, nv=2, reflet=.4, trait=1.5)
    plaque([(2.55, .72 * c), (3.6, .66 * c), (4.7, .62 * c), (5.7, .60 * c)], [(3.1, 1.02 * c), (3.9, 1.02 * c), (4.6, 1.02 * c), (5.2, 1.02 * c)], .0045, 'chaussure', nu=6, nv=2, reflet=.4, trait=1.5)
deux(cote)
# Contrefort d'une seule pièce, à trois pans, puis tirant au talon.
def sym(L): return L + [(k, 7 / 3 - v) for k, v in L[-2::-1]]
plaque(sym([(6.6, .96), (6.9, .98), (7.3, 1.0), (7.75, 1.07), (8.05, 7 / 6)]), sym([(8.5, .83), (9.3, .86), (9.8, .93), (9.95, 1.0), (9.8, 7 / 6)]), .0105, 'semelle', nu=9, nv=3)
plaque(sym([(9.2, 1.06), (9.2, 7 / 6)]), sym([(10.75, 1.03), (10.75, 7 / 6)]), .0145, 'chaussure_accent', nu=3, nv=4)
# Lacets : gros boudins aplatis à section taillée.
SEC = [(-1, 0), (-.6, .85), (.6, .85), (1, 0), (.6, -.5), (-.6, -.5)]
def lacet(k0, k1, d=.0128, w=.0058, ep=.0042):
    v = np.linspace(-.37, .37, 7); P = np.array([P_(k0 + (k1 - k0) * (x + .37) / .74, x, d - .004 * (abs(x) > .33)) for x in v]); N = np.array([Sn(k0, x) for x in v])
    poser(*dehors(*meche(P, [w] * 7, [ep] * 7, N, SEC, 7)), 'chaussure')
for k in (3.75, 4.55, 5.3): lacet(k - .12, k + .12)
for k in (8.9, 10.1): lacet(k + .14, k - .14)
# ── La sangle : en travers du cou-de-pied, vers l'arrière dehors, vers l'avant dedans ──
SV = np.array([(4.75, 6.05, -1.12), (5.1, 6.45, -.8), (5.55, 6.95, -.45), (5.95, 7.4, -.15), (6.2, 7.75, .15), (6.5, 8.15, .45), (6.85, 8.55, .8), (7.05, 8.75, 1.0)])
haut = lambda u, w: .0060 - .0055 * float(pas(u, .84, .94)) + .0055 * np.exp(-((u - .5) / .23) ** 4)
plaque(SV[:, [0, 2]], SV[:, [1, 2]], .005, 'chaussure_accent', nu=12, nv=3, bis=.0026, dec=haut, prof=.004, trait=1.4)
# Rabat de la sangle : une seconde épaisseur qui passe dans la boucle et finit en pointe.
mi = lambda u, w: np.array([np.interp(u, np.linspace(0, 1, 8), SV[:, 0] * (1 - w) + SV[:, 1] * w), np.interp(u, np.linspace(0, 1, 8), SV[:, 2])])
plaque([mi(.60, .16), mi(.70, .16), mi(.77, .16), mi(.83, .5)], [mi(.60, .84), mi(.70, .84), mi(.77, .84), mi(.835, .5)], .0095, 'chaussure_accent', nu=6, nv=2, dec=.006, prof=.002)
# Traits : surpiqûre du bout, plis de flexion à la bosse du pied et à la cheville, œillets.
def dessin(c):
    encre([(2.62, .97 * c), (2.72, .70 * c), (2.92, .42 * c), (3.05, .20 * c)], [.0006, .0014, .0014, .0005], .0014)
    encre([(3.9, .90 * c), (4.08, .78 * c), (4.45, .66 * c)], [.0034, .0022, .0003], .0062, 8)
    encre([(8.35, .50 * c), (8.55, .62 * c), (8.95, .78 * c)], [.0036, .0022, .0003], .0016, 8)
    encre([(7.95, .52 * c), (8.0, .60 * c), (8.2, .70 * c)], [.0026, .0016, .0003], .0016, 6)
    encre([(9.6, .98 * c), (9.75, .80 * c), (10.05, .62 * c)], [.0028, .0018, .0003], .0022, 8)
    for k in (3.75, 4.55, 5.3, 8.9, 10.1):
        q = k + (.12 if k < 6 else -.14) * (c * 1.12); a, x, y, n = repere(q, .405 * c, .0112, .05, .05)
        poser(np.array([a + x * np.cos(t) * .0042 + y * np.sin(t) * .0042 for t in np.linspace(0, 2 * np.pi, 6, endpoint=False)]), [tuple(range(6))], 'encre', trait=np.zeros(6))
deux(dessin)
# Ombres portées de la sangle, dessinées.
ombre([(4.75, -1), (5.15, -.75), (5.6, -.5)], [(4.35, -1), (4.85, -.78), (5.5, -.52)])
ombre([(6.45, .5), (6.85, .75), (7.15, 1.0)], [(6.2, .52), (6.2, .78), (5.9, 1.0)])
ombre([(4.75, -1), (5.15, -.75), (5.6, -.5)], [(4.6, -1), (5.0, -.76), (5.6, -.51)], e=.0034, f=-.6, nv=2)
ombre([(6.45, .5), (6.85, .75), (7.15, 1.0)], [(6.4, .51), (6.6, .76), (6.75, 1.0)], e=.0034, f=-.6, nv=2)
# ── Col matelassé et doublure ─────────────────────────────────────────────
def col():
    def anneau(pr, m, **q):
        vs = [.29, .5, .667, .833, 1.]; vs += [7 / 6] + [-v for v in vs[::-1]]; R = [[P_(k, v, e) + [0, 0, h] for v in vs] for k, e, h in pr]; V = np.vstack(R); m_ = len(vs)
        F = [(i * m_ + j, i * m_ + j + 1, (i + 1) * m_ + j + 1, (i + 1) * m_ + j) for i in range(len(pr) - 1) for j in range(m_ - 1)]; x = V[list(F[2])]
        if m != 'doublure': F += [tuple(i * m_ for i in range(len(pr))), tuple(i * m_ + m_ - 1 for i in range(len(pr) - 1, -1, -1))]
        if np.dot(np.cross(x[1] - x[0], x[3] - x[0]), Sn(11.2, vs[2])) * (-1 if m == 'doublure' else 1) < 0: F = [f[::-1] for f in F]
        poser(V, F, m, **q)
    anneau([(10.7, -.001, 0), (10.75, .0045, 0), (11.05, .0085, 0), (11.35, .0055, 0), (11.4, .001, 0)], 'chaussure', reflet=.4, trait=1.3)
    anneau([(11.4, -.001, 0), (11.42, .006, 0), (11.6, .010, 0), (11.95, .0095, .001), (12, .006, .007), (12, -.001, .008)], 'veste_bord')
    anneau([(12, -.001, .008), (12, -.0065, .003), (11.3, -.0075, 0)], 'doublure')
col()
for c in (1, -1):
    for v in (.62, .98): encre([(10.74, v * c), (11.05, (v + .01) * c), (11.36, v * c)], [.0006, .0022, .0006], .0087, 5)
# Languette épaisse qui dépasse du col, avec son étiquette.
def languette():
    P = np.array([[.106, 0, .205], [.1125, 0, .232], [.1180, 0, .259], [.1215, 0, .281]]) + [0, -.004, 0]; N = np.array([[.975, 0, -.22]] * 4)
    sec = [(-1, .1), (-.93, .7), (-.55, 1), (.55, 1), (.93, .7), (1, .1), (.93, -.6), (-.93, -.6)]
    V, F = meche(P, [.028, .031, .034, .029], [.006, .0075, .008, .0055], N, sec, 6); poser(*dehors(V, F), 'chaussure', reflet=.4)
    a, b = np.array([.1245, -.004, .254]), np.array([.1280, -.004, .271]); V, F = meche([a, (a + b) / 2, b], [.016] * 3, [.0022] * 3, N[:3], [(-1, -1), (-1, .5), (-.85, 1), (.85, 1), (1, .5), (1, -1)], 3); poser(*dehors(V, F), 'chaussure_accent')
languette()
# ── La semelle ────────────────────────────────────────────────────────────
C = np.array([(-.021, 0), (-.017, .024), (0, .041), (.032, .049), (.075, .048), (.12, .050), (.165, .059), (.21, .0635), (.246, .061), (.274, .046), (.293, .024), (.299, -.004),
              (.290, -.030), (.270, -.049), (.236, -.058), (.19, -.056), (.15, -.048), (.11, -.0435), (.07, -.043), (.03, -.046), (0, -.039), (-.017, -.023)])
Q = courbe(np.vstack([C, C[:1]]), 41)[:-1]; ta = np.roll(Q, -1, 0) - np.roll(Q, 1, 0); NO = np.column_stack([-ta[:, 1], ta[:, 0]]); NO /= np.linalg.norm(NO, axis=1, keepdims=True)
if (NO * (Q - Q.mean(0))).sum() < 0: NO = -NO
ZT = lambda s: np.interp(s, [-.03, .0, .06, .12, .2, .25, .285, .30], [.030, .025, .017, .016, .016, .021, .040, .043])
ZB = lambda s: np.interp(s, [-.03, -.012, .0, .078, .092, .13, .15, .225, .265, .30], [-.024, -.033, -.035, -.035, -.022, -.022, -.034, -.034, -.024, -.002])
def etages(pr, m, fond=False, **k):
    R = [np.column_stack([q := Q + NO * o, ZB(q[:, 0]) + (ZT(q[:, 0]) - ZB(q[:, 0])) * h]) for o, h in pr]; V, F = anneaux(R, (False, False)); n = len(Q)
    if fond: b = (len(R) - 1) * n; F += [(b + i, b + i + 1, b + (n - i - 1) % n, b + (n - i) % n) for i in range(1, n // 2 - 1)] + [(b, b + 1, b + n - 1), (b + n // 2 - 1, b + n // 2, b + n // 2 + 1)]
    V = np.array(V); x = V[list(F[(len(pr) - 1) // 2 * n + n // 4])]; no = np.r_[NO[n // 4], 0]
    if np.dot(np.cross(x[1] - x[0], x[3] - x[0]), no) < 0: F = [f[::-1] for f in F[:(len(pr) - 1) * n]] + F[(len(pr) - 1) * n:]
    if fond:
        G = F[(len(pr) - 1) * n:]; x = V[list(G[3])]
        if np.cross(x[1] - x[0], x[2] - x[0])[2] > 0: F = F[:(len(pr) - 1) * n] + [f[::-1] for f in G]
    poser(V, F, m, **k)
etages([(-.007, .97), (-.001, 1), (.0025, .93), (.0025, .68), (-.001, .63)], 'semelle', ombre=.6)
etages([(0, .66), (0, .53)], 'chaussure_accent', trait=.0)
etages([(-.002, .55), (.0045, .52), (.0075, .45), (.0075, .24), (.004, .16)], 'semelle')
etages([(.0041, .17), (.0035, .158)], 'chaussure', fond=True, trait=0.)
# Crampons : pavés biseautés ; ceux du bord remontent sur le flanc et découpent la silhouette.
def pave(P, h0, h1=0., m='semelle', bi=.0022):
    P = np.asarray(P, float); c = P.mean(0); n = len(P); d = P - c; r = 1 - bi / np.linalg.norm(d, axis=1, keepdims=True)
    z = lambda p, h: ZB(p[:, 0]) + (ZT(p[:, 0]) - ZB(p[:, 0])) * h
    a, b, e = P, P, c + d * r; V, F = anneaux([np.column_stack([a, z(a, h0)]), np.column_stack([b, z(b, h1) + .0022]), np.column_stack([e, z(e, h1)])], (False, True)); poser(*dehors(V, F), m)
def bordure(s0, s1, c, prof=.021):
    """Crampon de bord entre deux abscisses, côté c."""
    j = [i for i in range(len(Q)) if Q[i, 1] * c > 0]; q = Q[j]; no = NO[j]; o = np.argsort(q[:, 0]); g = lambda s, e: np.array([np.interp(s, q[o, 0], q[o, i] + no[o, i] * e) for i in (0, 1)])
    pave([g(s0, .0095), g((s0 + s1) / 2, .0105), g(s1, .0095), g(s1 - .004, -prof), g(s0 + .004, -prof)], .40)
for c in (1, -1):
    for a, b in ((-.004, .020), (.026, .050), (.056, .080), (.142, .163), (.169, .190), (.196, .217), (.223, .243), (.249, .266)): bordure(a, b, c)
def chevron(s, l, e, b=.012, **k): pave([(s + b, 0), (s, l), (s - e, l), (s - e + b, 0), (s - e, -l), (s, -l)], .2, **k)
# Évents en biais au creux de la voûte, sur le flanc.
for c in (1, -1):
    for x in (.096, .108, .120):
        g = lambda s, h, e: [s, c * (np.interp(s, [.09, .12, .15], [.0515, .0535, .060] if c > 0 else [.047, .0475, .052]) + e), ZB(np.array(s)) + (ZT(s) - ZB(np.array(s))) * h]
        q = [(x, .22), (x + .005, .22), (x + .009, .44), (x + .004, .44)]; V, F = anneaux([np.array([g(a, h, e) for a, h in q]) for e in (.004, .0095)]); poser(*dehors(V, F), 'chaussure_accent', trait=.6)
chevron(.152, .027, .013); chevron(.258, .022, .012, .010); chevron(.012, .018, .014, -.007); chevron(.052, .022, .013); chevron(.033, .021, .012, m='chaussure_accent')
def disque(s, t, r, m, h1, n=9): a = np.linspace(0, 2 * np.pi, n, endpoint=False); pave(np.column_stack([s + np.cos(a) * r, t + np.sin(a) * r]), .2, h1, m)
pave([(.292, -.014), (.284, -.032), (.272, -.028), (.279, -.009), (.279, .010), (.272, .027), (.285, .028), (.293, .012)][::-1], .25)
pave([(.076, -.012), (.076, .012), (.136, .016), (.128, 0), (.136, -.016)], .2, .08)
disque(.207, .003, .029, 'semelle', 0); disque(.207, .003, .0205, 'chaussure_accent', -.02); disque(.207, .003, .010, 'semelle', -.05)
# ── Bandes de tibia ───────────────────────────────────────────────────────
def jambe(z, n=16):
    V = S['V']; q = V[(V[:, 0] > .02) & (V[:, 0] < .3)]; b = arbre_corps(); c = local(q[(abs(q[:, 2] - z) < .012) & (abs(q[:, 1]) < .13)].mean(0)[None])[0]; R = []
    for a in np.linspace(0, 2 * np.pi, n, endpoint=False):
        d = np.array([np.cos(a), np.sin(a), 0]); w = monde([d])[0] - monde([[0, 0, 0]])[0]; o = monde([c * [1, 1, 0] + [0, 0, z]])[0]; h = b.ray_cast(Vector(o), Vector(w)); R.append(h[3] if h[0] else .04)
    return c, np.array(R)
def bandes():
    zs = np.linspace(.18, .42, 13); J_ = [jambe(z) for z in zs]; cc = np.array([j[0] for j in J_]); rr = np.array([j[1] for j in J_]); an = np.linspace(0, 2 * np.pi, 16, endpoint=False)
    def pt(z, e): return np.array([[np.interp(z[i], zs, cc[:, 0]) + np.cos(a) * (np.interp(z[i], zs, rr[:, i]) + e), np.interp(z[i], zs, cc[:, 1]) + np.sin(a) * (np.interp(z[i], zs, rr[:, i]) + e), z[i]] for i, a in enumerate(an)])
    V, F = anneaux([pt(np.full(16, z), -.0015) for z in (.19, .29, .37)], (False, False)); poser(*dehors(V, F), 'veste_bord')
    for i, z in enumerate((.262, .286, .311, .336)):
        inc = (.013 if i % 2 else -.010) * np.cos(an - .9 - .7 * i); a = z + inc
        V, F = anneaux([pt(a, .001), pt(a + .001, .0075), pt(a + .004, .0092), pt(a + .034, .0052), pt(a + .035, .001)], (False, False)); poser(*dehors(V, F), 'bande', reflet=.3, ombre=np.repeat([.5, .5, .5, .42, .3], 16))
bandes()
# ── Boucle de métal, posée sur la sangle côté extérieur ──────────────────
def boucle():
    o, x, y, n = repere(7.35, .48, .0135, .07, .10); r = lambda a, b, h, c=.0035: np.array([o + x * p + y * q + n * h for p, q in ((a - c, b), (a, b - c), (a, -b + c), (a - c, -b), (-a + c, -b), (-a, -b + c), (-a, b - c), (-a + c, b))])
    V, F = anneaux([r(.019, .027, -.004), r(.019, .027, .004), r(.0165, .0245, .0068), r(.0115, .019, .0068, .002), r(.0105, .018, -.003, .002)], (False, False)); F += [(b, a, 32 + a, 32 + b) for a, b in [(i, (i + 1) % 8) for i in range(0)]]
    poser(*dehors(V, F), 'metal', rigide=True)
    b = lambda s, h, w: [o + x * s + y * w + n * h, o + x * s - y * w + n * h]; V = np.array([*b(-.016, .003, .0032), *b(-.016, .0095, .0022), *b(.0155, .003, .0032), *b(.0155, .0085, .0022)])
    poser(*dehors(V, [(0, 1, 3, 2), (4, 6, 7, 5), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3), (0, 4, 5, 1)]), 'metal', rigide=True)
boucle()

sauver('chaussures', PIECES + [miroir(p) for p in PIECES])
