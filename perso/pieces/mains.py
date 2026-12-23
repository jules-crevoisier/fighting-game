"""Mains et avant-bras : du coude au bout des doigts, des deux côtés.

Tout est dessiné à gauche dans le repère de chaque os, en millimètres (x vers l'index,
y vers le bout, z vers le dos de la main), puis miroité. Les phalanges sont des blocs
rigides qui se recouvrent autour de l'articulation : le poing se ferme sans rien écraser.
"""
import os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from commun import NOMS, S, J, arbre as _arbre, arbre_corps, anneaux, courbe, normales, miroir, sauver, trait
from mathutils import Vector

arbre = lambda P, F: _arbre(P, dehors(P, F))
DOIGTS = dict(Index=(58., 31.4, 28.), Middle=(61.4, 37.8, 29.5), Ring=(62., 31.4, 28.5), Pinky=(54.8, 20.6, 25.))
LARG = dict(Index=10.3, Middle=10.6, Ring=10.2, Pinky=9.2)
os_ = lambda n: (S['J'][NOMS.index(n)], S['RA'][NOMS.index(n)])
u_ = lambda v: np.asarray(v, float) / np.linalg.norm(v)
def dehors(P, F):
    """Oriente les faces vers l'extérieur."""
    P = np.asarray(P, float); m = P.mean(0); t = 0
    for f in F: q = P[list(f)]; t += (q.mean(0) - m) @ np.cross(q - q[0], np.roll(q, -1, 0) - q[0]).sum(0)
    return F if t > 0 else [tuple(f[::-1]) for f in F]
def monde(P, n, base=np.eye(3)):
    o, R = os_(n); return o + np.asarray(P, float) @ base.T @ R.T / 1000
def piece(P, F, mat, os_nom, base=np.eye(3), **k):
    V = monde(P, os_nom, base); k.setdefault('W', {os_nom: np.ones(len(V))}); return dict(V=V, F=dehors(P, F), matiere=mat, **k)
# Le pouce plie autour de z : son dos (l'ongle) regarde +x-z. Même convention que les doigts après ce changement de base.
_d = u_([.88, 0, -.475]); POUCE = np.column_stack([np.cross([0, 1, 0], _d), [0, 1, 0], _d])

# ── Blocs ─────────────────────────────────────────────────────────────────
# Section d'un doigt : dos plat, deux épaules, flancs, dessous plus étroit.
SEC = np.array([(-.52, 1), (.52, 1), (1, .38), (1, -.35), (.6, -1), (-.6, -1), (-1, -.35), (-1, .38)])
def bloc(st):
    """st : (y, demi-largeur, dos, dessous, décalage x, décalage z). Renvoie P, F, ombre."""
    R = []; O = []
    for y, w, d, p, *r in st:
        dx, dz = (list(r) + [0, 0])[:2]
        R.append(np.array([(dx + a * w, y, dz + b * (d if b > 0 else p)) for a, b in SEC]))
        O.append([.58, .58, .44, .26, .2, .2, .26, .44])
    P, F = anneaux(R); return P, F, np.concatenate(O)
def encre(P, larg, os_nom, sur, base=np.eye(3), marge=.35, mat='encre', n=None, vers=None):
    t = trait(np.asarray(P, float), larg, sur=sur, marge=marge, matiere=mat, n=n, direction=vers)
    o, R = os_(os_nom); t['V'] = monde(t['V'], os_nom, base); t['N'] = t['N'] @ base.T @ R.T; t['W'] = {os_nom: np.ones(len(t['V']))}; return t

def doigt(nom):
    L1, L2, L3 = DOIGTS[nom]; w = LARG[nom]; B = f'LeftHand{nom}'; r = []
    pli = lambda s: r.append(s)
    # Première phalange, nue à partir de la mitaine ; elle porte l'angle carré du poing
    P, F, o = bloc([(12, w * .8, 8, 7.5), (30, w * .93, 9.8, 8.6), (L1 * .72, w * .94, 9.4, 8.2), (L1 - 7, w * .95, 10.2, 8.4), (L1 - 2, w * 1.0, 11.6, 8.2), (L1 + 5.5, w * .96, 11.4, 7), (L1 + 8.5, w * .74, 8, 5)])
    r.append(piece(P, F, 'peau', B + '1', ombre=o, angle=22)); s1 = arbre(P, F)
    P, F, o = bloc([(-8.5, w * .7, 7.4, 4), (-5.5, w * .88, 10.6, 6), (4, w * .9, 9.8, 7.4), (L2 * .55, w * .86, 8.8, 7.8), (L2 - 5, w * .89, 9.6, 7.6), (L2 + 3.5, w * .86, 9.6, 6.4), (L2 + 6.5, w * .66, 6.8, 4)])
    r.append(piece(P, F, 'peau', B + '2', ombre=o - .1, angle=22)); s2 = arbre(P, F)
    P, F, o = bloc([(-6.5, w * .66, 6.2, 4), (-3.5, w * .8, 8.8, 6), (L3 * .3, w * .81, 8.2, 7.6), (L3 * .62, w * .8, 7.2, 8.2), (L3 * .88, w * .68, 5.4, 6.6), (L3, w * .42, 2.8, 3.4)])
    r.append(piece(P, F, 'peau', B + '3', ombre=o - .1, angle=26)); s3 = arbre(P, F)
    ongle(r, B + '3', L3, w * .84, s3)
    # Plis : traits courts et effilés au creux des articulations, deux rides sur le dos de la phalange
    for c in (-1, 1):
        r.append(encre([(c * w * 1.05, L1 - 5, -7), (c * w * 1.05, L1 - 4, -3), (c * w * 1.05, L1 - 1, 2)], [1.6, 1.2, .1], B + '1', s1))
        r.append(encre([(c * w, L2 - 1, -7), (c * w, L2 - 2, -2.5), (c * w, L2 + .5, 2.5)], [1.3, .9, .1], B + '2', s2))
    r.append(encre([(-w * .5, L1 - 6.5, 14), (0, L1 - 5.4, 14), (w * .42, L1 - 6.2, 14)], [.1, .9, .1], B + '1', s1))
    r.append(encre([(-w * .4, L2 - 1, 13), (0, L2 - .2, 13), (w * .45, L2 - 1.2, 13)], [.1, .8, .1], B + '2', s2))
    # L'ombre encrée entre deux doigts serrés
    if nom != 'Pinky':
        r.append(encre([(-w * 1.05, 33.5, 2), (-w * 1.05, L1 * .75, 1.4), (-w * 1.05, L1 + 4, 2.4)], [2.6, 4.2, 1.2], B + '1', s1))
        r.append(encre([(-w, -4, 2.6), (-w, L2 * .5, 1.4), (-w, L2 + 2, 2)], [1.6, 3.4, .6], B + '2', s2))
    return r
def ongle(r, os_nom, L, w, sur, base=np.eye(3), k=1.):
    a, b, h = w * .56 * k, L * .47, .9
    C = [(-a, b + 1), (-a * .8, b - 1), (a * .8, b - 1), (a, b + 1), (a * .98, L * .84), (a * .62, L * .97), (-a * .62, L * .97), (-a * .98, L * .84)]
    def pose(e, hh):
        R = []
        for x, y in C:
            x, y = x * e, (y - L * .7) * e + L * .7; q = sur.ray_cast(Vector((x, min(y, L - .4), 40)), Vector((0, 0, -1)))[0]
            R.append((x, y, (q[2] if q else 3) + hh))
        return np.array(R)
    P, F = anneaux([pose(1.05, -1.5), pose(1.05, .5), pose(.88, h)], (False, True))
    r.append(piece(P, F, 'ongle', os_nom, base, ombre=np.full(len(P), .9), trait=np.full(len(P), .9), angle=25))
    t = pose(1.02, 1.4); q = np.array([t[5] * .5 + t[4] * .5, t[4], t[3], t[2], t[1], t[0], t[7], t[6] * .5 + t[7] * .5]); r.append(encre(q, [.1, .7, 1., 1.1, 1.1, 1., .7, .1], os_nom, sur, base, marge=h + .1, n=16))

def pouce():
    r = []; B = 'LeftHandThumb'
    # Métacarpien : la masse du pouce, dans la mitaine
    P, F, o = bloc([(-20, 11, 11, 13), (-10, 15.5, 14, 17), (4, 16, 14, 16), (17, 14.5, 13.5, 13.5), (25, 12, 12, 10), (29, 8, 8, 6)])
    r.append(piece(P, F, 'gant', B + '1', POUCE, ombre=o, angle=30))
    P, F, o = bloc([(-11, 9, 9, 6), (-6, 13, 12.8, 10), (3, 13.6, 13, 11.5), (13, 12.8, 12.2, 11.2), (14.5, 14, 13.4, 12.4), (20, 13.6, 13, 12), (21, 11.8, 11.2, 10.4)])
    r.append(piece(P, F, 'gant', B + '2', POUCE, ombre=o, angle=30))
    L2, L3 = 39., 30.
    P, F, o = bloc([(8, 9, 8, 8), (20, 10.6, 10, 9.6), (L2 - 13, 10.4, 9.6, 9), (L2 - 4, 11.6, 11, 9), (L2 + 4, 11.4, 11, 7.6), (L2 + 8.5, 9, 7.6, 5)])
    r.append(piece(P, F, 'peau', B + '2', POUCE, ombre=o, angle=28)); s2 = arbre(P, F)
    P, F, o = bloc([(-8.5, 9, 7, 4), (-4, 11.3, 10.4, 6.4), (6, 11.4, 9.4, 9), (15, 11.8, 8, 10), (25, 9.8, 5.8, 8), (L3, 6, 3, 4)])
    r.append(piece(P, F, 'peau', B + '3', POUCE, ombre=o, angle=30)); s3 = arbre(P, F)
    ongle(r, B + '3', L3, 11.4, s3, POUCE)
    for c in (-1, 1): r.append(encre([(c * 12, L2 - 1, -8), (c * 12, L2 - 2, -2), (c * 12, L2 + 1, 4)], [1.5, 1.1, .1], B + '2', s2, POUCE))
    r.append(encre([(-8, L2 - 6, 12), (0, L2 - 5, 12), (7, L2 - 6.5, 12)], [.1, 1., .1], B + '2', s2, POUCE))
    return r

def mitaine():
    r = []
    # Dos et paume : une boucle de points par hauteur, du poignet aux articulations.
    X = [(-26, [34, 25, 12, 0, -12, -23, -31, -31, -20, -8, 6, 20, 31], [2, 17, 22, 23, 22, 16, 3, -9, -19, -21, -21, -19, -10]),
         (-4, [31, 23, 11, 0, -12, -23, -30, -29, -19, -8, 6, 19, 29], [1, 15, 20, 21, 19, 13, 2, -9, -20, -20, -20, -20, -10]),
         (12, [35, 26, 13, 0, -14, -28, -37, -36, -24, -9, 7, 22, 34], [-1, 14, 20, 21, 19, 13, 0, -14, -26, -24, -26, -28, -15]),
         (32, [39, 29, 14, 0, -16, -33, -45, -43, -30, -10, 8, 24, 38], [-4, 13, 20, 21, 18, 12, -1, -16, -28, -24, -29, -37, -22]),
         (60, [39, 30, 15, 0, -18, -37, -52, -50, -34, -11, 8, 24, 38], [-4, 12, 17, 18, 16, 11, -1, -14, -25, -21, -26, -36, -22]),
         (86, [35, 30, 15, 0, -20, -42, -55, -53, -37, -12, 7, 23, 34], [-3, 11, 15.5, 16.5, 14.5, 9, -2, -13, -21, -18, -20, -25, -15]),
         (103, [33, 29, 14, 0, -21, -44, -54, -52, -38, -12, 6, 21, 31], [-2, 10, 14, 15, 13, 7.5, -2, -12, -18, -17, -18, -20, -14])]
    R = [np.column_stack([x, np.full(13, y), z]) for y, x, z in X]
    # La rangée des articulations suit l'arc de la main.
    fin = R[-1].copy(); fin[:, 1] = np.interp(fin[:, 0], [-56, -43, -21, 0, 20, 34], [90, 97, 109, 115, 115, 108]); R[-1][:, 1] = fin[:, 1] - 12
    R[-2][:, 1] = np.interp(R[-2][:, 0], [-56, -21, 34], [74, 84, 87]); fin[:, 2] = fin[:, 2] * .8 - .6; fin[:, 0] *= .97; R.append(fin)
    P, F = anneaux(R); n = len(P); b = 'LeftHand'; w = np.ones(n); w[:13] = .4; w[13:26] = .75; w[26:39] = .95; W = {b: w, 'LeftForeArm': 1 - w}
    o = np.tile([.48, .58, .58, .58, .58, .54, .44, .44, .42, .2, .16, .46, .44], len(R)).astype(float)
    r.append(piece(P, F, 'gant', b, W=W, ombre=o, angle=34)); dos = arbre(P, F)
    # Tendons : une arête par doigt, qui monte du dos de la main vers l'articulation
    for nom, x0, yk in (('Index', 13, 107), ('Middle', 0, 107), ('Ring', -13, 100), ('Pinky', -25, 88)):
        xk = {'Index': 20, 'Middle': 0, 'Ring': -21.5, 'Pinky': -42.8}[nom]; w = LARG[nom]; zk = {'Index': 13.4, 'Middle': 15.8, 'Ring': 14, 'Pinky': 9.5}[nom]; R = []
        for t, l, h in ((.42, 1., -.5), (.62, 3.4, .8), (.82, 6., 1.8), (.93, w * .8, 1.9 if nom != 'Index' else .8), (.97, w * .72, .2 if nom != 'Index' else -1.4), (1.0, w * .5, -7 if nom != 'Index' else -10)):
            x, y = x0 + (xk - x0) * t, yk * t; q = dos.ray_cast(Vector((x, min(y, yk - 5), 60)), Vector((0, 0, -1)))[0]; z = (q[2] if q else zk)
            R.append(np.array([(x - l * 1.2, y, z - 6), (x - l * 1.35, y, z - 1.6), (x - l * .38, y, z + h), (x + l * .38, y, z + h), (x + l * 1.35, y, z - 1.6), (x + l * 1.2, y, z - 6)]))
        P, F = anneaux(R); r.append(piece(P, F, 'gant', b, angle=28, ombre=np.tile([.2, .22, .62, .62, .4, .3], 6), trait=np.full(len(P), .6)))
    # Plis du cuir : rayons depuis la racine du pouce, et deux cassures au poignet
    for q, l in (([(37, 44, 3), (27, 38, 18), (16, 38, 24)], [2.6, 1.4, .1]), ([(38, 52, 3), (29, 52, 17), (21, 58, 22)], [2.4, 1.2, .1]), ([(38, 36, 2), (28, 26, 18), (22, 15, 22)], [2.2, 1.2, .1]), ([(-46, 50, 2), (-36, 58, 12), (-31, 68, 15)], [2., 1.3, .1]),
                 ([(-34, 4, 2), (-24, 9, 16), (-12, 8, 22)], [2.4, 1.3, .1]), ([(-20, 6, -26), (-6, 11, -26), (8, 8, -26)], [.1, 2., .1]), ([(4, 96, -20), (2, 70, -22), (6, 40, -28), (2, 18, -28)], [.2, 2.2, 1.6, .1])):
        r.append(encre(q, l, b, dos, n=12))
    # Étuis des doigts et plaques
    for nom, w in LARG.items():
        B = f'LeftHand{nom}1'; k = w + 1.; e = 33 if nom != 'Pinky' else 28
        P, F, o = bloc([(-7, k * .55, 6.5, 4), (-4.5, k * .86, 11, 8), (3, k * .98, 12.4, 10), (e - 8, k * .97, 11.4, 10), (e - 7, k * 1.05, 12.8, 11.3), (e - .8, k * 1.03, 12.4, 11), (e, k * .94, 11.2, 9.8)])
        r.append(piece(P, F, 'gant', B, ombre=o, angle=24))
        # Plaque de phalange : un écusson à arête centrale, pointe vers le bout du doigt
        a = w * .86; b0, b1 = -3.5, e - 9.5; C = np.array([(-a, b0 + 3), (-a * .6, b0), (0, b0 - .5), (a * .6, b0), (a, b0 + 3), (a * .92, b1 - 6), (0, b1), (-a * .92, b1 - 6)]); m = np.array([0, (b0 + b1) / 2 - 1])
        ecu = lambda s, z, ar: np.column_stack([m + (C - m) * s, z + ar * (np.abs(C[:, 0]) < 1)])
        P, F = anneaux([ecu(1, 10, 0), ecu(1, 14.2, .6), ecu(.8, 16.4, 1.4)], (False, False)); n = len(P); P = np.vstack([P, [(0, b0 + 6, 18.6), (0, b1 - 8, 18.4)]])
        F += [(16, 17, n), (17, 18, n), (18, 19, n), (19, 20, n), (20, 21, n + 1, n), (21, 22, n + 1), (22, 23, n + 1), (23, 16, n, n + 1)]
        r.append(piece(P, F, 'metal', B, angle=8, trait=np.full(len(P), .8)))
    # Panneau du dos : une couche de cuir épaisse, cousue
    def sur(q, h=0.):
        R = []
        for x, y in q: p = dos.ray_cast(Vector((x, y, 60)), Vector((0, 0, -1)))[0]; R.append((x, y, p[2] + h))
        return np.array(R)
    C = np.array([(-31, 50), (-25, 22), (-13, 8), (12, 8), (22, 22), (25, 52), (8, 60), (-13, 60)], float); C = np.array([C[i] * (1 - t) + C[(i + 1) % 8] * t for i in range(8) for t in (0, .5)]); m = C.mean(0)
    P, F = anneaux([sur(C, -1), sur(C, 2.2), sur(m + (C - m) * .93, 3.2), sur(m + (C - m) * .45, 3.6)], (False, True))
    r.append(piece(P, F, 'cuir', b, angle=30, ombre=np.full(len(P), .5))); sp = arbre(P, F)
    # Paume : deux coussinets épais, qui laissent le creux dans l'ombre
    def dessous(q, h):
        R = []
        for x, y in q: p = dos.ray_cast(Vector((x, y, -80)), Vector((0, 0, 1)))[0]; R.append((x, y, p[2] - h))
        return np.array(R)
    for C2 in ([(-46, 84), (-48, 52), (-36, 18), (-22, 10), (-12, 20), (-18, 50), (-22, 86), (-34, 90)], [(-14, 76), (22, 78), (26, 90), (6, 97), (-14, 94), (-16, 85)]):
        C2 = np.array(C2, float); m2 = C2.mean(0)
        P, F = anneaux([dessous(C2, -1), dessous(C2, 1.8), dessous(m2 + (C2 - m2) * .88, 3), dessous(m2 + (C2 - m2) * .4, 3.4)], (False, True))
        r.append(piece(P, F, 'gant', b, angle=30, ombre=np.full(len(P), .58)))
    c2 = m + (C - m) * .8
    for i in range(16):
        a, d = c2[i], c2[(i + 1) % 16]; L = np.linalg.norm(d - a); k = max(1, int(L / 9))
        for j in range(k):
            p, q = a + (d - a) * (j + .2) / k, a + (d - a) * (j + .72) / k
            r.append(encre([(*p, 30), (*(p + q) / 2, 30), (*q, 30)], [.9, 1., .9], b, sp, mat='bande', n=2, vers=(0, 0, -1)))
    return r

# ── Avant-bras ────────────────────────────────────────────────────────────
AO, AR = os_('LeftForeArm'); LA = 244.
_A = np.radians(np.arange(0, 360, 11.25)); _Y = np.arange(-20, 256, 6.); _T = np.array([[arbre_corps().ray_cast(Vector(AO + AR @ np.array([0, y, 0]) / 1000), Vector(AR @ np.array([np.cos(a), 0, np.sin(a)])))[3] * 1000 for a in _A] for y in _Y])
_T = (np.roll(_T, 1, 1) + 2 * _T + np.roll(_T, -1, 1)) / 4
def rayon(a, y):
    """Rayon de l'avant-bras (mm), a en degrés : 0 côté index, 90 dos, 180 côté petit doigt, 270 intérieur."""
    a = np.asarray(a, float) % 360 / 11.25; y = (np.clip(y, -20, 249) + 20) / 6; i = np.floor(y).astype(int); j = np.floor(a).astype(int) % 32; f, g = y - i, a - np.floor(a); i2 = np.minimum(i + 1, len(_Y) - 1); k = (j + 1) % 32
    return (_T[i, j] * (1 - g) + _T[i, k] * g) * (1 - f) + (_T[i2, j] * (1 - g) + _T[i2, k] * g) * f
def cyl(a, y, h=0.):
    a, y = np.broadcast_arrays(np.asarray(a, float), np.asarray(y, float)); r = rayon(a, y) + h; t = np.radians(a); return np.stack([r * np.cos(t), y + 0., r * np.sin(t)], -1)
def bras(P, F, mat, W=None, **k): return dict(V=AO + np.asarray(P) @ AR.T / 1000, F=dehors(P, F), matiere=mat, W={'LeftForeArm': np.ones(len(P))} if W is None else W, **k)
# Angles des arêtes : larges plans, arêtes adoucies
ARETES = np.array([a + d for a in (18, 62, 108, 155, 205, 250, 298, 340) for d in (-7, 7)], float)
def anneau_bras(Yf, prof, angles=ARETES, tour=0.):
    """Bande autour du bras. Yf(a) : hauteur du bord ; prof : (avancée, épaisseur) de la section."""
    A = angles + tour; R = [cyl(A, Yf(A) + dy, h) for dy, h in prof]; return anneaux(R, (False, False))
def peau(y1):
    Y = np.array([-14, 4, 22, 40, 58, 76, 94, y1]); R = []
    for y in Y:
        A = ARETES + (y - 40) * .12; q = cyl(A, y); m = 1 + .05 * np.cos(np.radians(2 * (A - 50))) * np.exp(-((y - 45) / 45) ** 2)
        q[:, [0, 2]] *= m[:, None]; R.append(q)
    P, F = anneaux(R, (False, False)); p = dict(V=AO + P @ AR.T / 1000, F=dehors(P, F), matiere='peau', angle=38); s = arbre(P, F); r = [p]
    for q, l in [([(12, 18), (30, 46), (40, 80)], [.4, 2., .2]), ([(98, 8), (112, 40), (110, 78)], [.2, 1.7, .3]), ([(292, 16), (300, 50), (306, 84)], [.3, 1.8, .2])]:
        t = trait(np.array([cyl(a, y, 1) for a, y in q]), l, sur=s, marge=.5); t['V'] = AO + t['V'] @ AR.T / 1000; t['N'] = t['N'] @ AR.T; r.append(t)
    return r
def revers():
    """Le poignet de la mitaine : un revers épais, moitié main moitié avant-bras."""
    r = []; biais = lambda a: 205 - 6 * np.cos(np.radians(a - 90))
    P, F = anneau_bras(biais, [(1, 1), (0, 5.5), (2, 7.4), (22, 7.8), (27, 6.6), (29, 4.6), (28, .5)]); n = len(P); t = np.repeat([0, 0, .02, .2, .3, .35, .35], 16)
    r.append(bras(P, F, 'gant', W={'LeftForeArm': 1 - t, 'LeftHand': t}, angle=30))
    P, F = anneau_bras(lambda a: biais(a) + 9, [(0, 6), (.6, 9), (3.8, 9.2), (4.4, 6)]); r.append(bras(P, F, 'doublure', angle=40, trait=np.full(len(P), .5)))
    return r

def bandes():
    r = []; g = np.random.default_rng(4)
    L = [(80, 30, 9, 60), (99, 30, 15, 90), (118, 28, 6, 30), (134, 31, 15, 75), (155, 28, 7, 120), (171, 31, 13, 65), (187, 21, 4, 90)]; av = None
    for i, (y, l, b, ph) in enumerate(L):
        Yf = lambda a, y=y, b=b, ph=ph: y + b * np.cos(np.radians(a - ph)); A = ARETES + (i * 7) % 20 - 10
        # Le bord de la bande précédente passe dessus : l'ombre suit exactement ce bord
        d = np.clip(av(A) - Yf(A), 3, l - 9) if av else np.full(16, 3.)
        prof = [(0 * d, .2), (0 * d, 1.4), (d - 1, 2.6), (d + 4.2 + 1.2 * np.sin(np.radians(A * 3)), 3.), (d + 5.4 + 1.2 * np.sin(np.radians(A * 3)), 3.1), (0 * d + l - 1.6, 5.2), (0 * d + l, 3.6), (0 * d + l, .2)]
        P, F = anneaux([cyl(A, Yf(A) + dy, h) for dy, h in prof], (False, False))
        r.append(bras(P, F, 'bande', angle=32, trait=np.full(len(P), 1.25), ombre=np.repeat([.0, .0, .0 if i else .6, .0 if i else .6, .6, .6, .5, .1], 16))); s = arbre(P, F); av0, av = av, lambda a, Yf=Yf, l=l: Yf(a) + l
        if i:
            for a0, k in ((-10, 1), (170, 1)):
                a = np.linspace(a0, a0 + 150, 9) + g.uniform(-25, 25); t = trait(cyl(a, av0(a) + .6, 7), 1.7 * np.sin(np.linspace(.12, 3.0, 9)), sur=s, marge=.3, n=20); t['V'] = AO + t['V'] @ AR.T / 1000; t['N'] = t['N'] @ AR.T; t['W'] = {'LeftForeArm': np.ones(len(t['V']))}; r.append(t)
        for a in (g.uniform(60, 200), g.uniform(230, 380)):
            A = a + np.array([0, 22, 48]); e = l * g.uniform(.62, .8); t = trait(np.array([cyl(x, Yf(x) + e + d, 6) for x, d in zip(A, (0, .8, -.6))]), [.1, 1., .1], sur=s, marge=.35); t['V'] = AO + t['V'] @ AR.T / 1000; t['N'] = t['N'] @ AR.T; t['W'] = {'LeftForeArm': np.ones(len(t['V']))}; r.append(t)
    # Une bande qui croise les autres
    Yf = lambda a: 132 - 34 * np.cos(np.radians(a - 70)); P, F = anneau_bras(Yf, [(0, 1), (0, 5), (1.5, 6.2), (19, 6.4), (20.5, 5.2), (20.5, 1)], tour=4); r.append(bras(P, F, 'bande', angle=32))
    # Le bout qui dépasse
    C = courbe(np.array([(*cyl(150, 118, 5), 9), (*cyl(168, 112, 8), 10), (*cyl(186, 98, 15), 10.5), (*cyl(200, 78, 24), 12)]), 6); o = np.array([0, 1., 0]); R = []
    for i, c in enumerate(C):
        p = c[:3]; t = u_(C[min(i + 1, 5), :3] - C[max(i - 1, 0), :3]); n = u_(p * [1, 0, 1]); l = u_(np.cross(t, n)); n = np.cross(l, t); w = c[3]
        R.append(np.array([p - l * w - n, p - l * w + n, p + n * 1.4, p + l * w + n, p + l * w - n, p - n * .6]) + ([t * 7 * k for k in (-1, -1, .2, 1, 1, .2)] if i == 5 else 0))
    P, F = anneaux(R); r.append(bras(P, F, 'bande', angle=32)); return r

def garde():
    r = []; haut = lambda a: 82 - 14 * np.cos(np.radians(a - 95))
    A = ARETES
    # Coque de cuir, évasée vers le coude, bord roulé
    P, F = anneaux([cyl(A, y0, h) for y0, h in [(haut(A) + 3, 1), (haut(A), 5.5), (haut(A) + 1.5, 9), (haut(A) + 7, 9.2), (haut(A) + 9, 6.6), (120., 5.4), (160., 5.2), (198., 5.4), (203., 6.6), (208., 6.4), (209., 1)]], (False, False))
    r.append(bras(P, F, 'cuir', angle=32)); s = arbre(P, F)
    # Plaque : trois plans, bord biseauté, pointe vers le coude
    def pt(u, v, h): return cyl(96 + u, v, h)
    C = [(0, 78), (30, 92), (47, 118), (44, 160), (27, 192), (0, 201), (-27, 192), (-44, 160), (-47, 118), (-30, 92)]
    def tour(k, h): return np.array([pt(a * k, 140 + (y - 140) * k, h + (3.2 if a == 0 else 0)) for a, y in C])
    P, F = anneaux([tour(1, 4), tour(1, 9.4), tour(.93, 11.8), tour(.8, 11.8), tour(.76, 10.4)], (False, False)); r.append(bras(P, F, 'metal', angle=18))
    t = tour(.78, 10.6); P = np.vstack([t, [pt(0, 112, 15.5), pt(0, 168, 15.)]]); F = [(0, 1, 10), (1, 2, 10), (2, 3, 11, 10), (3, 4, 11), (4, 5, 11), (5, 6, 11), (6, 7, 11), (7, 8, 10, 11), (8, 9, 10), (9, 0, 10)]
    Q = P.copy(); r.append(bras(P, F, 'metal', angle=12))
    if normales(Q, r[-1]['F'])[10] @ u_(Q[10] * [1, 0, 1]) < 0: r[-1]['F'] = [f[::-1] for f in r[-1]['F']]
    pl = arbre(P, r[-1]['F'])
    def grave(q, l):
        t = trait(np.array([pt(u, v, 24) for u, v in q]), l, sur=pl, marge=.3); t['V'] = AO + t['V'] @ AR.T / 1000; t['N'] = t['N'] @ AR.T; t['W'] = {'LeftForeArm': np.ones(len(t['V']))}; r.append(t)
    for y0, c in ((124, 1.), (137, .82), (149, .62)):
        for c1 in (-1, 1): grave([(c1 * .8, y0), (c1 * 15 * c, y0 + 9 * c), (c1 * 31 * c, y0 + 19 * c)], [3.4 * c, 3. * c, .6])
    for u, v in ((0, 88), (0, 187)):   # rivets
        o = pt(u, v, 11.5 if v < 100 else 11.5); n = u_(o * [1, 0, 1]); h = np.cross([0, 1., 0], n); c = [np.cos(np.arange(6) * np.pi / 3), np.sin(np.arange(6) * np.pi / 3)]
        P, F = anneaux([o + n * e + (np.outer(c[0], h) + np.outer(c[1], [0, 1, 0])) * q for q, e in ((3.4, -1), (3.4, 2.2), (2, 3.4))], (False, True)); r.append(bras(P, F, 'metal', angle=20, trait=np.full(len(P), .6)))
    # Deux coutures à l'encre sur le cuir
    for y0 in (0, 1):
        for a0 in (170, 262): a = np.linspace(a0, a0 + 88, 8); t = trait(cyl(a, (haut(a) + 14 if y0 == 0 else 199), 12), 1.1 * np.sin(np.linspace(.2, 2.9, 8)), sur=s, marge=.3); t['V'] = AO + t['V'] @ AR.T / 1000; t['N'] = t['N'] @ AR.T; t['W'] = {'LeftForeArm': np.ones(len(t['V']))}; r.append(t)
    # Sangles et boucles
    for y in (112, 176):
        P, F = anneau_bras(lambda a: y + 3 * np.cos(np.radians(a)), [(0, 4), (.4, 8), (14.6, 8), (15, 4)]); r.append(bras(P, F, 'gant', angle=32))
        o = cyl(196, y + 7.5, 9.5); n = u_(o * [1, 0, 1]); v = np.array([0, 1., 0]); h = np.cross(v, n)
        q = lambda a, b, e: o + h * a + v * b + n * e
        ext = [(-9, -8), (-7, -11), (7, -11), (9, -8), (9, 8), (7, 11), (-7, 11), (-9, 8)]; it = [(x * .62, z * .66) for x, z in ext]
        P, F = anneaux([np.array([q(a, b, e) for a, b in c]) for c, e in [(ext, -1.5), (ext, 2), ([(x * .9, z * .92) for x, z in ext], 3.2), ([(x * .7, z * .74) for x, z in ext], 3.2), (it, 2), (it, -1.5)]], (False, False)); r.append(bras(P, F, 'metal', angle=25, trait=np.full(len(P), .7)))
        P, F = anneaux([np.array([q(a, b, e) for a, b in [(x, -1.4), (x, 1.4)] for e in ((1, 3.4) if b < 0 else (3.4, 1))]) for x in (-8, 7)]); r.append(bras(P, F, 'metal', angle=25, trait=np.full(8, .5)))
    return r

if __name__ == '__main__':
    main = [p for n in DOIGTS for p in doigt(n)] + pouce() + mitaine() + revers()
    gauche = main + peau(112) + garde(); droite = main + peau(100) + bandes()
    # Tous les traits d'un même os et d'une même matière tiennent en peu de pièces ; le miroir fait la main droite.
    sauver('mains', gauche + [miroir(p) for p in droite])
