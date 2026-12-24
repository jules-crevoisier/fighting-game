"""Kata : construit une main (gant) en code, aux proportions anatomiques, doigts séparés.
Tout est en quadrilatères ; chaque articulation de doigt est encadrée d'anneaux d'arêtes, et les os
tombent exactement dans les articulations puisque la main et son squelette sortent des mêmes mesures.

Repère de la main gauche en pose en T, paume vers le bas : u = vers le bout des doigts, v = vers l'auriculaire,
w = vers le dos de la main. La main droite est le miroir.
Utilisé par kata/tools/rigger.py."""
import math
import numpy as np

# Mesures (mètres) pour une main d'adulte de 19 cm gantée ; `taille` les met à l'échelle.
DOIGTS = ['Index', 'Middle', 'Ring', 'Pinky']
LARG = [.0215, .0215, .0205, .0185]          # largeur de chaque doigt à sa base
ECART = .0042                                # fente entre deux doigts
LONG = [.086, .096, .089, .069]              # longueur de chaque doigt (articulation de la base au bout)
JOINT = [.092, .098, .092, .081]             # distance poignet → articulation de la base
EVENTAIL = [-4, 0, 3.5, 8]                   # écartement naturel au repos (degrés)
PHAL = [.46, .30, .24]                       # phalanges : proximale, moyenne, distale
POUCE = dict(base=(.030, -.004), sortie=42, tombe=24, os=[.026, .031, .027])   # sortie : angle par rapport aux doigts ; tombe : sous le plan de la paume


def construire(taille=1.0, manche=(.056, .050), recul=.04):
    """Renvoie (sommets, quads, poids, os) dans le repère (u, v, w) de la main gauche.
    poids : {indice de sommet: {nom d'os: poids}} ; os : {nom: position}. `manche` = demi-axes de l'ouverture du gant."""
    T = taille
    total = sum(LARG) + 3 * ECART
    bords = []                                # 8 bords en v : doigt, fente, doigt, fente…
    v = -total / 2
    for f in range(4):
        bords.append(v); v += LARG[f]; bords.append(v); v += ECART
    centre = [(bords[2 * f] + bords[2 * f + 1]) / 2 for f in range(4)]
    U = [-recul, 0, .024, .052]               # tranches de la paume avant la ligne des articulations
    S = [None, .74, .86, .97, 1.0]            # largeur relative de la paume à chaque tranche
    H = [None, .030, .0225, .0185, .0135]     # demi-épaisseur
    e = .0045
    sommets, cle = [], {}
    poids = {}

    def som(k, p, w):
        if k not in cle:
            cle[k] = len(sommets); sommets.append(tuple(c * T for c in p)); poids[cle[k]] = w
        return cle[k]

    def knuckle(vv):
        return float(np.interp(vv, centre, JOINT))

    # --- positions
    def paume(i, j, k):
        sg = 1 if k else -1
        if i == 0:      # ouverture du gant : ellipse autour du poignet
            a = math.pi * (.5 + (j - 3.5) / 7 * .82) if k else -math.pi * (.5 + (j - 3.5) / 7 * .82)
            return (U[0], -manche[0] * math.cos(a) / T, manche[1] * math.sin(a) / T * 1.0)
        rond = .72 if j in (0, 7) else 1
        if i == 4:
            return (knuckle(bords[j]), bords[j], sg * H[4] * rond)
        return (U[i], bords[j] * S[i], sg * H[i] * rond)

    def doigt(f, n, cote, k):
        L = LONG[f]; p1, p2 = L * PHAL[0], L * (PHAL[0] + PHAL[1])
        d = [0, p1 * .5, p1 - e, p1 + e, (p1 + p2) / 2, p2 - e, p2 + e, L - .007, L - .001][n]
        fin = [1, 1.3, 1.28, 1.28, 1.24, 1.2, 1.2, 1.12, .7][n]     # le lissage arrondit un tube carré : on compense
        a = math.radians(EVENTAIL[f])
        D = (math.cos(a), math.sin(a)); Sd = (-math.sin(a), math.cos(a))
        hw = LARG[f] / 2 * fin; hh = [.0135, .0118, .0116, .0116, .0113, .011, .011, .0105, .0098][n] * fin * (1.0 if f < 3 else .92)
        c = (JOINT[f], centre[f])
        sv = 1 if cote else -1
        return (c[0] + D[0] * d + Sd[0] * hw * sv, c[1] + D[1] * d + Sd[1] * hw * sv, (hh if k else -hh) - .001 * n / 8)

    a, t = math.radians(POUCE['sortie']), math.radians(POUCE['tombe'])
    Dt = np.array([math.cos(a) * math.cos(t), -math.sin(a) * math.cos(t), -math.sin(t)])
    Nt = np.cross(Dt, [0, 0, 1]); Nt /= np.linalg.norm(Nt)        # largeur du pouce (dans le plan de la paume)
    if Nt[0] < 0: Nt = -Nt
    Ht = np.cross(Nt, Dt)                                          # épaisseur du pouce
    if Ht[2] < 0: Ht = -Ht
    o1, o2, o3 = POUCE['os']
    Bt = np.array([POUCE['base'][0] + .008, bords[0] * .9, POUCE['base'][1]])
    dT = [.012, o1 - e, o1 + e, o1 + o2 * .5, o1 + o2 - e, o1 + o2 + e, o1 + o2 + o3 - .007, o1 + o2 + o3 - .001]

    def pouce(m, cote, k):
        fin = [1.1, 1.05, 1.05, 1.02, 1, 1, .95, .62][m]
        p = Bt + Dt * dT[m] + Nt * (.0168 * fin * (1 if cote else -1)) + Ht * (.0158 * fin * (1 if k else -1))
        return tuple(p)

    def P(i, j, k):
        """Sommet du treillis. i : tranche (0–4 paume, 5–12 doigt) ; j : bord en v (0–7 ; négatif = pouce) ; k : dessous/dessus."""
        if j < 0:
            m = -j - 1
            w = {'Hand': .35, 'HandThumb1': .65} if m == 0 else {'HandThumb1': 1} if m < 1 else None
            if w is None:
                w = [None, {'HandThumb1': .7, 'HandThumb2': .3}, {'HandThumb1': .3, 'HandThumb2': .7}, {'HandThumb2': 1}, {'HandThumb2': .7, 'HandThumb3': .3}, {'HandThumb2': .3, 'HandThumb3': .7}, {'HandThumb3': 1}, {'HandThumb3': 1}][m]
            return som(('t', i, j, k), pouce(m, i == 3, k), w)
        if i <= 4:
            if i == 4 and j % 2 == 0 and j // 2 < 4 or i == 4 and j % 2 == 1:
                f = j // 2
                w = {'Hand': .6, f'Hand{DOIGTS[f]}1': .4}
            else:
                w = {'Hand': 1} if i >= 2 else {'Hand': .75, 'ForeArm': .25} if i == 1 else {'Hand': .3, 'ForeArm': .7}
            return som(('p', i, j, k), paume(i, j, k), w)
        f, n = j // 2, i - 4
        nm = [f'Hand{DOIGTS[f]}{q}' for q in (1, 2, 3)]
        w = [None, {nm[0]: 1}, {nm[0]: .7, nm[1]: .3}, {nm[0]: .3, nm[1]: .7}, {nm[1]: 1}, {nm[1]: .7, nm[2]: .3}, {nm[1]: .3, nm[2]: .7}, {nm[2]: 1}, {nm[2]: 1}][n]
        return som(('f', f, n, j % 2, k), doigt(f, n, j % 2, k), w)

    # --- cellules occupées : (ci, cj) = entre les tranches ci, ci+1 et les bords cj, cj+1
    occ = set()
    for ci in range(4):
        for cj in range(7): occ.add((ci, cj))
    for f in range(4):
        for ci in range(4, 12): occ.add((ci, 2 * f))
    for cj in range(-8, 0): occ.add((2, cj))
    quads = []
    for (ci, cj) in sorted(occ):
        c = lambda i, j, k: P(i, j, k)
        if cj < 0:
            # le pouce sort par le flanc de la paume : son premier anneau est le flanc de la cellule (2, 0)
            j0 = lambda j: (lambda i, k: P(i, 0, k) if j == 0 else P(i, j, k))
            A, B = j0(cj + 1), j0(cj)       # anneau côté paume, anneau côté bout
            quads += [(A(2, 0), A(3, 0), B(3, 0), B(2, 0)), (A(3, 1), A(2, 1), B(2, 1), B(3, 1)), (A(2, 1), A(2, 0), B(2, 0), B(2, 1)), (A(3, 0), A(3, 1), B(3, 1), B(3, 0))]
            if (ci, cj - 1) not in occ: quads.append((B(2, 0), B(3, 0), B(3, 1), B(2, 1)))
            continue
        # dessous, dessus
        quads.append((c(ci, cj, 0), c(ci, cj + 1, 0), c(ci + 1, cj + 1, 0), c(ci + 1, cj, 0)))
        quads.append((c(ci, cj, 1), c(ci + 1, cj, 1), c(ci + 1, cj + 1, 1), c(ci, cj + 1, 1)))
        if (ci, cj - 1) not in occ: quads.append((c(ci, cj, 0), c(ci + 1, cj, 0), c(ci + 1, cj, 1), c(ci, cj, 1)))
        if (ci, cj + 1) not in occ: quads.append((c(ci, cj + 1, 0), c(ci, cj + 1, 1), c(ci + 1, cj + 1, 1), c(ci + 1, cj + 1, 0)))
        if (ci + 1, cj) not in occ: quads.append((c(ci + 1, cj, 0), c(ci + 1, cj + 1, 0), c(ci + 1, cj + 1, 1), c(ci + 1, cj, 1)))
        # ci == 0 : pas de face arrière, le gant est ouvert sur l'avant-bras
    os = {'Hand': (0, 0, 0)}
    for f in range(4):
        a = math.radians(EVENTAIL[f]); L = LONG[f]
        for q, d in enumerate([-.004, L * PHAL[0], L * (PHAL[0] + PHAL[1]), L]):
            os[f'Hand{DOIGTS[f]}{q + 1}'] = tuple(T * x for x in (JOINT[f] + math.cos(a) * d, centre[f] + math.sin(a) * d, -.001))
    for q, d in enumerate([-.004, o1, o1 + o2, o1 + o2 + o3]):
        os[f'HandThumb{q + 1}'] = tuple(T * (Bt + Dt * d))
    return sommets, quads, poids, os
