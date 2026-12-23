"""La tête de Naya : visage, yeux, bouche, oreilles, cou, boucle d'oreille.

  python3 perso/pieces/tete.py            -> parts/tete.npz, tete_sourire.npz, tete_effort.npz, tete_douleur.npz

Le modelé et les mouvements du visage viennent de Rain (sources/rain-visage.npz) :
« Rain Rig » (CC BY 4.0) Blender Foundation | studio.blender.org, modifié.
Tout est dessiné dans le repère de Rain au repos, porté sur chaque expression, puis
amené aux proportions de Naya par vers_naya(). x > 0 = SA gauche.
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from commun import *

R = np.load(ICI + '/sources/rain-visage.npz')
EXPR = ('calme', 'sourire', 'effort', 'douleur')
def pas(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def bosse(P, c, r): return np.exp(-(((P - np.asarray(c)) / np.asarray(r)) ** 2).sum(1))
def faces(k): return [tuple(int(v) for v in f if v >= 0) for f in R['F_' + k]]
def unit(v): return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)

# ── Proportions de Naya ───────────────────────────────────────────────────
ECH = .885
def vers_naya(P):
    P = np.array(P, float); x, y, z = P.T.copy(); s = np.sign(x)
    # oreilles plus petites et plus près du crâne
    m = pas(.096, .108, np.abs(x)) * pas(1.37, 1.40, z); P[:, 0] -= s * m * (np.abs(x) - .096) * .42; P[:, 2] -= m * (z - 1.462) * .20; P[:, 1] -= m * (y + .02) * .15
    # bas du visage plus fin, menton un peu plus long
    b = 1 - pas(1.355, 1.455, z); c = pas(-.02, -.08, y); P[:, 0] *= 1 - .15 * b * c; P[:, 2] -= .007 * (1 - pas(1.340, 1.385, z)) * c
    P[:, 0] *= 1 - .035 * pas(.03, .09, np.abs(x)) * (1 - pas(1.50, 1.58, z)) * pas(.0, -.06, y)
    # nez plus petit et plus étroit
    n = bosse(np.column_stack([np.abs(x), y, z]), (0, -.165, 1.426), (.020, .020, .017)); P[:, 0] *= 1 - .32 * n; P[:, 1] += .0040 * n; P[:, 2] += .0025 * n
    # yeux plus grands, coin externe relevé
    ey = np.exp(-(((np.abs(x) - .049) / .040) ** 2 + ((z - 1.472) / .030) ** 2 + (np.maximum(0, y + .07) / .03) ** 2) ** 2); P[:, 0] += s * ey * (np.abs(x) - .049) * .10; P[:, 2] += ey * ((z - 1.472) * .13 + .09 * (np.abs(x) - .049))
    # bouche un peu moins large
    bo = np.exp(-(((x) / .050) ** 2 + ((z - 1.386) / .030) ** 2) ** 2) * pas(-.09, -.115, y); P[:, 0] *= 1 - .09 * bo
    # lèvres plus pleines
    l = bosse(np.column_stack([np.abs(x), y, z]), (0, -.155, 1.388), (.022, .016, .013)); P[:, 1] += .0012 * l
    # cou : il redescend dans le col, plus fin
    k = 1 - pas(1.31, 1.352, z - .35 * np.maximum(0, y + .02)); P[:, 0] *= 1 - .10 * k
    P = P * ECH + [0, -.0285, 1.6415 - 1.4735 * ECH]
    # sous les cheveux, le crâne se retire un peu pour ne jamais percer
    d = P - [0, -.045, 1.655]; k = np.maximum(pas(1.722, 1.740, P[:, 2]), pas(1.668, 1.690, P[:, 2]) * pas(-.075, -.055, P[:, 1])); return P - d * (.045 * k)[:, None]

# ── Découpe : une frontière lisse entre deux matières, où f change de signe ──
def decouper(F, f, A):
    """Coupe les faces F là où f (par sommet) passe par 0. A : liste de tableaux par sommet à prolonger.
    Renvoie (faces f>0, faces f<=0, [A prolongés])."""
    n = len(f); neuf = {}; mel = []; dedans, dehors = [], []
    f = np.where(np.abs(f) < 1e-9, 1e-9, f)
    def coupe(a, b):
        k = (a, b) if a < b else (b, a)
        if k not in neuf: neuf[k] = n + len(mel); t = f[k[0]] / (f[k[0]] - f[k[1]]); mel.append((k[0], k[1], t))
        return neuf[k]
    for q in F:
        s = [f[v] > 0 for v in q]
        if all(s): dedans.append(q); continue
        if not any(s): dehors.append(q); continue
        for garde, sortie in ((True, dedans), (False, dehors)):
            r = []
            for i, a in enumerate(q):
                b = q[(i + 1) % len(q)]
                if (f[a] > 0) == garde: r.append(a)
                if (f[a] > 0) != (f[b] > 0): r.append(coupe(a, b))
            if len(r) > 2: sortie.append(tuple(r))
    if mel:
        a, b, t = (np.array(x) for x in zip(*mel)); A = [np.concatenate([X, X[a] + (X[b] - X[a]) * t.reshape((-1,) + (1,) * (X.ndim - 1))]) for X in A]
    return dedans, dehors, A

# ── Bouche, au repos : bord du rouge à lèvres et profondeur de la fente ──
LX = [0, .0045, .0100, .0170, .0230, .0278, .0305]
LH = [1.3990, 1.4006, 1.3998, 1.3970, 1.3932, 1.3896, 1.3885]
LB = [1.3762, 1.3763, 1.3772, 1.3794, 1.3826, 1.3864, 1.3885]
FY = [-.1545, -.1535, -.1505, -.1465, -.1410, -.1345, -.1310]
def sdf_levres(P): a = np.abs(P[:, 0]); return np.where(a < .0305, np.minimum(np.interp(a, LX, LH) - P[:, 2], P[:, 2] - np.interp(a, LX, LB)), -.01 - a + .0305)

def preparer():
    """Une fois pour toutes : le maillage de la peau découpé en peau, lèvres et intérieur de bouche."""
    V0 = R['repos_peau'].astype(float); F = faces('peau'); t = arbre(V0, F); inter = np.zeros(len(V0), bool)
    boite = (np.abs(V0[:, 0]) < .05) & (V0[:, 2] > 1.360) & (V0[:, 2] < 1.436) & (V0[:, 1] > -.154)
    for i in np.where(boite)[0]:
        p = V0[i] + [0, -.0006, 0]; inter[i] = t.ray_cast(Vector(p), Vector((0, -1, 0)))[0] is not None and V0[i, 1] > np.interp(abs(V0[i, 0]), LX, FY) + .001
    g = sdf_levres(V0); fond = V0[:, 1] - np.interp(np.abs(V0[:, 0]), LX, FY) - .0035
    cav = np.where(inter, np.maximum(fond, .0005), np.where(g > 0, np.minimum(fond, .004), -.004))
    A = [V0] + [R[f'{e}_peau'].astype(float) for e in EXPR]
    dedans, reste, B = decouper(F, cav, A + [g]); A, g = B[:-1], B[-1]
    levre, peau, A = decouper(reste, g, A)
    return dict(zip(('repos',) + EXPR, A)), peau, levre, dedans
VP, PEAU, LEVRE, CAVITE = preparer()

def chaine(haut):
    """Le bord intérieur d'une lèvre : sommets communs au rouge et à la cavité, de SA droite à SA gauche."""
    V = VP['repos']; c = {tuple(sorted(e)) for f in CAVITE for e in zip(f, f[1:] + f[:1])}; s = {v for f in LEVRE for e in zip(f, f[1:] + f[:1]) if tuple(sorted(e)) in c for v in e}
    s = [v for v in s if (V[v, 2] > 1.3888) == haut and abs(V[v, 0]) < .0215] + [int(np.argmin(((V[:len(R['repos_peau'])] - [k * .0288, -.1335, 1.3886]) ** 2).sum(1))) for k in (-1, 1)]
    return np.array(s)[np.argsort(V[s, 0])]

# ── Oeil : tout est tracé sur le globe, en angles (azimut, hauteur) ──
CENTRE = np.array([.04663, -.08871, 1.47325]); RG = .0379
def globe(az, el, s, r=RG): return np.stack([CENTRE[0] * s + r * np.sin(az) * np.cos(el), CENTRE[1] - r * np.cos(az) * np.cos(el), CENTRE[2] + r * np.sin(el)], -1)
# regard (azimut, hauteur) en radians, iris : rayon angulaire
REGARD = {'calme': (.10, .00), 'sourire': (.06, .01), 'effort': (.0, -.03), 'douleur': (-.12, -.05)}
IRIS = {'calme': .420, 'sourire': .430, 'effort': .350, 'douleur': .380}

def visage(e):
    P = []; V = VP[e]; V0 = VP['repos']; tout = PEAU + LEVRE + CAVITE; NV = normales(V, tout)
    def ajoute(v, F, mat, **o): P.append(dict(V=np.asarray(v, float), F=[tuple(f) for f in F], matiere=mat, **o)); return P[-1]
    def morceau(F, mat, **o):
        v, f, i = compacter(V, F, np.arange(len(V))); i = i.astype(int); d = dict(V=v, F=f, matiere=mat, _i=i)
        for k, x in o.items(): d[k] = x[i] if isinstance(x, np.ndarray) else np.full(len(i), float(x))
        P.append(d); return d
    x, y, z = V0.T; a = np.abs(x); A = np.column_stack([a, y, z])
    # Rougeurs : pommettes, bout du nez, oreilles, menton ; paupière un peu plus chaude
    rouge = np.clip(.62 * bosse(A, (.062, -.122, 1.434), (.024, .035, .014)) + .42 * bosse(A, (0, -.170, 1.427), (.017, .02, .011)) + .55 * pas(.104, .122, a) + .20 * bosse(A, (0, -.139, 1.356), (.016, .02, .008))
                    + .50 * bosse(A, (.056, -.128, 1.490), (.026, .02, .008)), 0, .8)
    # Le visage prend la lumière comme une forme simple : pas de taches autour de la bouche et des joues
    face = pas(-.055, -.105, y) * pas(1.335, 1.36, z); rond = unit((V - [0, -.02, 1.455]) / np.array([.10, .15, .17]) ** 2)
    doux = face * (.48 - .45 * bosse(A, (0, -.16, 1.43), (.016, .03, .026))) ; N = unit(NV * (1 - doux[:, None]) + rond * doux[:, None])
    om = .52 + .06 * face; om = om - .30 * (1 - pas(1.325, 1.365, z)) * pas(.02, -.05, y)
    d = morceau(PEAU, 'peau', ombre=np.clip(om, 0, 1), reflet=0., trait=np.where(z < 1.345, .5, .85) * (1 - .96 * np.minimum(1, 1.6 * bosse(A, (0, -.15, 1.385), (.034, .04, .020)))), rouge=rouge); d['N'] = N[d['_i']]
    haut = V0[:, 2] > 1.3890; d = morceau(LEVRE, 'levre', ombre=np.where(haut, .06, .66), reflet=.0, trait=.03); d['N'] = unit(NV * .6 + rond * .4)[d['_i']]
    morceau(CAVITE, 'bouche', ombre=.2, reflet=0., trait=.03)

    # ── Trait de la bouche : le bord des lèvres, appuyé au milieu et aux coins ──
    def ruban(C, l, mat, avant=.0012, **o):
        C = np.asarray(C, float); n = len(C); t = unit(np.gradient(C, axis=0)); u = unit(np.cross(t, [0, -1., 0])); l = np.broadcast_to(l, n)[:, None] / 2; q = C + [0, -avant, 0]
        return ajoute(np.vstack([q - u * l, q + u * l]), [(i, i + 1, n + i + 1, n + i) for i in range(n - 1)], mat, trait=0., reflet=0., N=np.tile([0, -1., 0], (2 * n, 1)), **o)
    ch = chaine(True); hx = np.linspace(-.0278, .0278, 40)
    def ligne(c): q = V[c]; r = np.column_stack([np.interp(hx, V0[c, 0], q[:, i]) for i in range(3)]); r[1:-1] = (r[:-2] + 2 * r[1:-1] + r[2:]) / 4; return r
    H = ligne(ch)
    if e == 'calme':   # bouche fermée : la fente est un trait d'encre
        M = np.column_stack([np.polyval(np.polyfit(hx, H[:, k], 4), hx) for k in range(3)]); S0 = arbre(V, PEAU + LEVRE); M[:, 1] = [S0.ray_cast(Vector((p[0], -.3, p[2])), Vector((0, 1, 0)))[0][1] for p in M]; t = np.linspace(0, 1, 40); l = np.interp(t, [0, .06, .3, .5, .7, .93, 1], [.0004, .0013, .0009, .0013, .0010, .0019, .0004])
        ruban(M, l, 'encre', .0012)
    # Dents, gencives, langue
    for k in ('haut', 'bas'):
        W, F, M = R[f'{e}_{k}'].astype(float), faces(k), R['M_' + k]
        for j, mat in ((0, 'gencive'), (1, 'dents')):
            v, f = compacter(W, [q for q, m in zip(F, M) if m == j]); prof_ = pas(-.095, -.138, v[:, 1]); ajoute(v, f, mat, ombre=.15 + (.75 if j else .30) * prof_, reflet=0., trait=.03)
    v = R[e + '_langue'].astype(float); ajoute(v, faces('langue'), 'langue', ombre=.55, reflet=0., trait=.03)

    # ── Yeux ──
    PEAU_ = arbre(V, PEAU)
    cil = R[e + '_cils'].astype(float); cil0 = R['repos_cils'].astype(float); src = R[e + '_sourcils'].astype(float); src0 = R['repos_sourcils'].astype(float)
    for s in (1, -1):
        # blanc, avec l'ombre de la paupière : la hauteur du cil au-dessus de chaque point
        n = 34; az, el = np.meshgrid(np.linspace(-1.05, 1.15, n) * s, np.linspace(-.75, .75, n), indexing='ij'); G = globe(az, el, s).reshape(-1, 3)
        q = cil[cil[:, 0] * s > 0]; o = np.argsort(q[:, 0] * s); bx = np.linspace(.024, .080, 15); bz = np.array([np.min(q[np.abs(q[:, 0] * s - b) < .006][:, 2]) if (np.abs(q[:, 0] * s - b) < .006).any() else np.nan for b in bx]); ok = ~np.isnan(bz); bz = np.interp(bx, bx[ok], bz[ok])
        def sous(p, k): return pas(k + .0015, k - .0015, np.interp(p[..., 0] * s, bx, bz) - p[..., 2])
        F = [(i * n + j, i * n + j + 1, i * n + n + j + 1, i * n + n + j) for i in range(n - 1) for j in range(n - 1)]
        if s > 0: F = [f[::-1] for f in F]
        ajoute(G, F, 'blanc_oeil', ombre=1 - .97 * sous(G, .0052), reflet=0., trait=0., N=np.tile([0, -1., .1], (n * n, 1)))
        ga, ge = REGARD[e]; C0 = unit(globe(np.array(ga), np.array(ge), 0, 1.) - CENTRE * [0, 1, 1]); X = unit(np.cross([0, 0, 1.], C0)); X = X if X[0] > 0 else -X; Z = np.cross(X, C0); Z = Z if Z[2] > 0 else -Z
        def disque(r0, r1, mat, couche, cx=0., cz=0., a0=0., a1=2 * np.pi, m=36, ov=1., **o):
            """Anneau ou part d'anneau sur le globe, de r0 à r1 (angles), centré en (cx, cz) du regard."""
            t = np.linspace(a0, a1, m); pts = []
            for r in (r0, r1):
                r = r(t) if callable(r) else r; u, w = cx + r * np.cos(t), cz + r * ov * np.sin(t); pts.append(CENTRE * [s, 1, 1] + (RG + .00025 * couche) * unit(C0 + u[:, None] * X + w[:, None] * Z))
            v = np.vstack(pts); return ajoute(v, [(i, i + 1, m + i + 1, m + i) for i in range(m - 1)], mat, trait=0., reflet=0., N=np.tile([0, -1., 0], (2 * m, 1)), **o)
        r = IRIS[e]; ov = 1.08
        disque(0, r, 'iris_bord', 1, ov=ov); disque(0, r * .88, 'iris', 2, ov=ov)
        disque(lambda t: r * (.80 - .30 * np.sin((t - 3.55) / 2.33 * np.pi)), r * .82, 'iris_clair', 3, a0=3.55, a1=5.88, ov=ov)      # croissant clair en bas
        disque(0, r * .46, 'pupille', 4, ov=ov)
        disque(0, r * .27, 'eclat', 6, cx=-.42 * r, cz=.44 * r, ov=1.15); disque(0, r * .12, 'eclat', 6, cx=.40 * r, cz=-.42 * r)
        # cils : plus épais, tirés vers l'extérieur
        i = np.where(cil0[:, 0] * s > 0)[0]; v = cil[i].copy(); t = pas(.050, .090, cil0[i, 0] * s); v[:, 0] += s * .0035 * t; v[:, 2] += .0030 * t ** 2; v[:, 1] -= .0006
        m = {int(k): j for j, k in enumerate(i)}; ajoute(v, [tuple(m[k] for k in f) for f in faces('cils') if all(k in m for k in f)], 'encre', trait=.25, reflet=0.)
        # sourcil : un seul coup de pinceau, qui suit celui de Rain ; carré au départ, effilé au bout
        i = src0[:, 0] * s > 0; v, ax = src[i], src0[i][:, 0] * s; t = np.linspace(.0205, .0905, 26); C_ = np.column_stack([np.polyval(np.polyfit(ax, v[:, k], 5), t) for k in range(3)])
        C_ = np.array([[p[0], h[0][1], p[2]] if (h := PEAU_.ray_cast(Vector((p[0], -.3, p[2])), Vector((0, 1, 0))))[0] is not None else p for p in C_])
        ruban(C_, np.interp(np.linspace(0, 1, 26), [0, .04, .30, .62, .88, 1], [.0034, .0076, .0102, .0084, .0042, .0004]), 'sourcil', .0016)

    for p in P:
        if '_i' in p: del p['_i']
        n0 = p.get('N'); v = np.asarray(p['V'], float)
        if n0 is not None and p['matiere'] in ('peau', 'levre'): pass
        p['V'] = vers_naya(v)
        n = len(v)
        for k in ('ombre', 'trait', 'reflet'):
            if k in p and np.ndim(p[k]) == 0: p[k] = np.full(n, float(p[k]))
        if p['matiere'] not in ('peau',): p['W'] = {'Head': np.ones(n)}

    # ── Marques turquoise, pommette gauche ──
    S_ = arbre(vers_naya(V), PEAU)
    for a, b, w in (((.0385, 1.6050), (.0590, 1.6125), .0036), ((.0410, 1.5980), (.0570, 1.6035), .0028)):
        a, b = np.array(a), np.array(b); t = np.linspace(0, 1, 5)[:, None]; q = a + (b - a) * t; P.append({**trait(np.column_stack([q[:, 0], np.full(5, -.3), q[:, 1]]), [.0004, w, w, w * .7, .0003], sur=S_, marge=.0006, n=20, matiere='cheveux_accent', direction=(0, 1, 0)), 'ombre': np.ones(40), 'reflet': np.zeros(40), 'W': {'Head': np.ones(40)}})
    # ── Anneau doré, oreille gauche ──
    v = vers_naya(V0)[sorted({k for f in PEAU for k in f})]; q = v[(v[:, 0] > .090)]; ce = q[np.argmin(q[:, 2])] + [.001, 0, -.0055]; L = []
    for a in np.linspace(0, 2 * np.pi, 22, endpoint=False):
        u = np.array([.18 * np.cos(a), np.cos(a) * .98, np.sin(a)]); w = .0013 * (1.25 - .35 * np.sin(a)); L.append([ce + u * .0088 + (u * np.cos(b) + np.array([.98, -.18, 0]) * np.sin(b)) * w for b in np.linspace(0, 2 * np.pi, 6, endpoint=False)])
    a, f = anneaux(L + [L[0]], (False, False)); P.append(dict(V=a[:132], F=[tuple(v % 132 for v in x) for x in f], matiere='metal', trait=np.full(132, .6), W={'Head': np.ones(132)}))
    return P

if __name__ == '__main__':
    for e in EXPR: sauver('tete' if e == 'calme' else 'tete_' + e, visage(e))
