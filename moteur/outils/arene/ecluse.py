"""L'Écluse : construit l'arène du premier duel dans Blender (module bpy).
usage : python3 ecluse.py <dossier des sources> <sortie.blend>"""
import bpy, bmesh, json, math, os, random, sys
from mathutils import Vector, Matrix
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import formes
from formes import verdir, B, Tas, chainette, mur_pierres, objet, matiere, alea, pivoter

QUAI, PORTE_Z, PORTE_X, PORTE_H = 2.7, -7.0, 4.2, 3.65
CARTES = None

def deplier(o, x0, x1, y0, y1):
    """UV unique : le plan x, y du mur sur toute l'image."""
    me = o.data; u = me.uv_layers[0].data
    for l in me.loops:
        p = me.vertices[l.vertex_index].co
        u[l.index].uv = ((p.x - x0) / (x1 - x0), (p.z - y0) / (y1 - y0))

def porte():
    """Porte levante : tôles rivées passées à la chaux, couvre-joints peu saillants, poutre basse, passerelle de service où la foule s'accoude."""
    X = PORTE_X; larg, haut = 1.4, 1.5; Y = [0.35, 1.85, 3.35, PORTE_H]
    t = Tas()
    for i in range(6):
        for y0, y1 in zip([0.0] + Y, Y):
            if y1 == y0: continue
            x0 = -X + i * larg; e = alea.uniform(-0.007, 0.007)
            t.boite(x0 + 0.003, x0 + larg - 0.003, y0 + 0.003, y1 - 0.003, PORTE_Z - 0.1, PORTE_Z + e, 0.006, 0.003)
    a = t.donner("mur_porte", "tole_chaulee", "mur")
    t = Tas()
    for y in Y[:3]: t.boite(-X, X, y - 0.06, y + 0.06, PORTE_Z - 0.05, PORTE_Z + 0.022, 0.006)
    for i in range(7):
        x = -X + i * larg; t.boite(max(x - 0.05, -X), min(x + 0.05, X), 0.0, PORTE_H, PORTE_Z - 0.05, PORTE_Z + 0.016, 0.005)
    for y in Y[:3]:
        for i in range(int(2 * X / 0.14)):
            for d in (-0.035, 0.035): t.tour((-X + 0.07 + i * 0.14, y + d, PORTE_Z + 0.02), [(0.014, 0), (0.012, 0.008), (0.004, 0.012)], 7, (0, 0, 1))
    b = t.donner("mur_porte_joints", "tole_chaulee", "mur", 35)
    for o in (a, b): deplier(o, -X, X, 0, PORTE_H)
    f = Tas(); f.boite(-X, X, 0.0, 0.10, PORTE_Z - 0.2, PORTE_Z + 0.10, 0.03, 0.01)
    f.boite(-X - 0.1, X + 0.1, PORTE_H - 0.02, PORTE_H + 0.16, PORTE_Z - 0.1, PORTE_Z + 0.2, 0.02)  # tête de la porte
    for i in range(13):
        x = -X + i * 0.7
        f.loft([[(x - 0.03, PORTE_H - 0.02, PORTE_Z), (x + 0.03, PORTE_H - 0.02, PORTE_Z), (x + 0.03, PORTE_H - 0.02, PORTE_Z + 0.28), (x - 0.03, PORTE_H - 0.02, PORTE_Z + 0.28)], [(x - 0.03, PORTE_H - 0.30, PORTE_Z), (x + 0.03, PORTE_H - 0.30, PORTE_Z), (x + 0.03, PORTE_H - 0.26, PORTE_Z + 0.03), (x - 0.03, PORTE_H - 0.26, PORTE_Z + 0.03)]])
        f.tube([(x, PORTE_H + 0.05, PORTE_Z - 0.12), (x, PORTE_H + 1.1, PORTE_Z - 0.12)], 0.018, 7)
    for h, r in ((1.1, 0.024), (0.6, 0.014)): f.tube([(-X - 0.2, PORTE_H + h, PORTE_Z - 0.12), (X + 0.2, PORTE_H + h, PORTE_Z - 0.12)], r, 8)
    f.donner("ferrures_porte", "fer", lisse=35)
    p = Tas(); x = -X - 0.2
    while x < X + 0.2:
        w = alea.uniform(0.17, 0.24); p.boite(x, x + w - 0.012, PORTE_H + 0.12, PORTE_H + 0.17, PORTE_Z - 1.9, PORTE_Z + 0.32, 0.006, 0.004, teinte=alea.uniform(0.75, 1.1)); x += w
    p.donner("passerelle", "bois_noir")

def tetes():
    """Les deux têtes de l'écluse : piles de pierre, glissières de fer, tours de levage au-dessus du quai."""
    t = Tas(); f = Tas()
    for s in (-1, 1):
        x0, x1 = s * PORTE_X, s * (PORTE_X + 1.15)
        a, b = (min(x0, x1), max(x0, x1))
        for i in range(6):
            y0 = i * QUAI / 6
            c = alea.uniform(0.35, 0.75)
            for u0, u1 in ((a, a + c), (a + c, b)):
                t.boite(u0 + 0.005, u1 - 0.005, y0 + 0.005, y0 + QUAI / 6 - 0.005, -8.2, -6.25 + alea.uniform(-0.02, 0.02), 0.03, 0.01, teinte=alea.uniform(0.85, 1.1), segments=2)
        t.boite(a - 0.06, b + 0.06, QUAI, QUAI + 0.2, -8.3, -6.15, 0.035, 0.008, segments=2)
        g = s * (PORTE_X - 0.02)  # glissière en U
        f.boite(g - 0.05, g + 0.05, 0, 7.6, PORTE_Z + 0.03, PORTE_Z + 0.32, 0.01)
        f.boite(min(g, g + s * 0.3), max(g, g + s * 0.3), 0, 7.6, PORTE_Z + 0.3, PORTE_Z + 0.36, 0.01)
        c = s * (PORTE_X + 0.62)  # tour en treillis
        coins = [(c + i * 0.42, -7.2 + k * 0.42) for i in (-1, 1) for k in (-1, 1)]
        for x, z in coins:
            f.boite(x - 0.05, x + 0.05, QUAI + 0.2, 8, z - 0.05, z + 0.05, 0.006)
        for k in range(4):
            y0, y1 = QUAI + 0.25 + k * 1.2, QUAI + 0.25 + (k + 1) * 1.2
            for (p, q) in ((0, 1), (2, 3), (0, 2), (1, 3)):
                (xa, za), (xb, zb) = coins[p], coins[q]
                f.tube([(xa, y0, za), (xb, y1, zb)], 0.022, 5); f.tube([(xb, y0, zb), (xa, y1, za)], 0.022, 5); f.tube([(xa, y0, za), (xb, y0, zb)], 0.03, 5)
        # crémaillère et chaîne de levage
        f.boite(s * (PORTE_X - 0.25) - 0.06, s * (PORTE_X - 0.25) + 0.06, 3.4, 7.8, PORTE_Z + 0.03, PORTE_Z + 0.12, 0.01)
    g = Tas()  # guérites de l'éclusier, au pied des tours : des planches claires où l'ombre des bêtes se lit encore, entre la porte et le quai
    for s in (-1, 1):
        for i in range(8):
            x = s * (PORTE_X + 0.10 + i * 0.158); y = PORTE_H + 0.95 + alea.uniform(-0.05, 0.05); g.boite(min(x, x + s * 0.15), max(x, x + s * 0.15), QUAI + 0.2, y, -6.98, -6.74 + alea.uniform(0, 0.012), 0.006, 0.003, teinte=alea.uniform(0.85, 1.1))
    g.donner("guerites", "coque")
    f.boite(-PORTE_X - 1.3, PORTE_X + 1.3, 7.6, 8.1, -7.6, -6.6, 0.03)
    verdir(t.donner("tetes", "chaux")); f.donner("treuils", "fer")

def bajoyers():
    """Murs de côté, qui s'ouvrent vers la caméra, couronnés de grandes dalles."""
    t = Tas()
    for s in (-1, 1):
        A, C = (s * (PORTE_X + 1.1), -6.3), (s * 7.4, 5.5)
        if s < 0: mur_pierres(t, C, A, 0, QUAI - 0.24, dedans=1)
        else: mur_pierres(t, A, C, 0, QUAI - 0.24, dedans=1)
        L = math.hypot(C[0] - A[0], C[1] - A[1]); n = round(L / 1.25)
        for i in range(n):  # couronnement
            m = (i + 0.5) / n; x, z = A[0] + (C[0] - A[0]) * m, A[1] + (C[1] - A[1]) * m
            an = math.atan2(-(C[1] - A[1]), C[0] - A[0])
            x += s * 0.42; w = L / n - 0.015
            t.boite(x - w / 2, x + w / 2, QUAI - 0.235, QUAI + 0.02, z - 0.5, z + 0.5, 0.035, 0.008, Matrix.Rotation(an, 3, "Z"), teinte=alea.uniform(0.95, 1.15), segments=2)
    verdir(t.donner("bajoyers", "chaux"))
    q = Tas()  # dessus des quais
    for s in (-1, 1):
        q.loft([[(s * 5.7, QUAI, -6.3), (s * 7.9, QUAI, 5.5)], [(s * 26, QUAI, -6.3), (s * 26, QUAI, 5.5)]], ferme=False)
        q.loft([[(s * 5.3, QUAI, -6.3), (s * 26, QUAI, -6.3)], [(s * 5.3, QUAI, -15), (s * 26, QUAI, -15)]], ferme=False)
    q.donner("quais", "paves")

def escalier():
    """Escalier de pierre, à gauche, du quai à la dalle."""
    t = Tas(); n = 14; h = QUAI / n; g = 0.27
    for i in range(n):
        z1 = -6.2 + (i + 1) * g; y = QUAI - i * h
        t.boite(-5.75, -4.35, y - h * 1.02 if i < n - 1 else 0, y - 0.004, z1 - g - 0.03, z1, 0.025, 0.006, teinte=alea.uniform(0.92, 1.12), segments=2)
        t.boite(-5.7, -4.4, 0, y - h, z1 - g, z1 - 0.03, 0.0)
    verdir(t.donner("escalier", "granit"), haut=0.7)
    for _ in range(20): alea.random()  # la rampe retirée tirait vingt nombres : la foule garde ses places

def barque(nom, long=4.6, larg=1.75, creux=0.85):
    """Barque de pêche à clins. Renvoie l'objet, quille le long de x, posée à y=0."""
    t = Tas(); bo = Tas(); n = 26; clins = 8
    def section(u):
        k = (1 - abs(2 * u - 1) ** 2.4); k = max(k, 0.0)
        av = 0.55 * max(0, (u - 0.55) / 0.45) ** 2 + 0.28 * max(0, (0.3 - u) / 0.3) ** 2
        w = larg / 2 * (k ** 0.62) * (1 if u > 0.5 else 0.80 + 0.2 * u * 2) + 0.03
        return w, av
    for cote in (-1, 1):
        for c in range(clins):
            an = []
            for i in range(n + 1):
                u = i / n; w, av = section(u); P = []
                for a in (c / clins, (c + 1.12) / clins):
                    f = math.sin(min(a, 1) * math.pi / 2) ** 0.8; y = 0.08 + av * (0.35 + 0.65 * a) + (creux) * (1 - math.cos(min(a, 1.1) * math.pi / 2)) ** 0.9
                    out = 0.022 if a == c / clins else 0.0
                    P.append(((u - 0.5) * long * (0.9 + 0.1 * a), y, cote * (w * f + out)))
                (p, q) = P; e = 0.02 * cote
                an.append([p, q, (q[0], q[1], q[2] - e), (p[0], p[1], p[2] - e)])
            te = alea.uniform(0.85, 1.08); t.loft(an, teinte=(te * 0.5, te * 0.55, te * 0.55) if c < 3 else te)
        # plat-bord
        an = []
        for i in range(n + 1):
            u = i / n; w, av = section(u); y = 0.08 + av + creux * 1.06; x = (u - 0.5) * long
            an.append([(x, y, cote * (w - 0.05)), (x, y, cote * (w + 0.05)), (x, y + 0.045, cote * (w + 0.05)), (x, y + 0.045, cote * (w - 0.05))])
        bo.loft(an, teinte=0.95)
    an = []
    for i in range(n + 1):  # quille, étrave
        u = i / n; w, av = section(u); y0 = 0.02 + av * 0.35
        an.append([((u - 0.5) * long * 0.92, y0 - 0.05, -0.035), ((u - 0.5) * long * 0.92, y0 - 0.05, 0.035), ((u - 0.5) * long * 0.92, y0 + 0.12, 0.035), ((u - 0.5) * long * 0.92, y0 + 0.12, -0.035)])
    t.loft(an, teinte=0.7)
    for u in (0.28, 0.5, 0.72):  # bancs
        w, av = section(u); x = (u - 0.5) * long; bo.boite(x - 0.13, x + 0.13, 0.62 + av, 0.655 + av, -w * 0.93, w * 0.93, 0.008, teinte=0.95)
    for i in range(3, n - 2, 2):  # membrures
        u = i / n; w, av = section(u); x = (u - 0.5) * long; pts = []
        for k in range(-7, 8):
            a = abs(k) / 7; f = math.sin(a * math.pi / 2) ** 0.8; y = 0.12 + av * (0.35 + 0.65 * a) + creux * (1 - math.cos(a * math.pi / 2)) ** 0.9
            pts.append((x, y, math.copysign(max(w * f - 0.04, 0), k)))
        bo.tube(pts, 0.022, 5, teinte=0.8)
    o = t.donner(nom, "coque", lisse=35); q = bo.donner(nom + "_bords", "bois_use", lisse=35); q.parent = o
    return o

def placer(o, x, y, z, cap=0, roulis=0, tangage=0, e=1):
    o.matrix_world = Matrix.Translation(B(x, y, z)) @ Matrix.Rotation(math.radians(cap), 4, "Z") @ Matrix.Rotation(math.radians(roulis), 4, "X") @ Matrix.Rotation(math.radians(tangage), 4, "Y") @ Matrix.Scale(e, 4)
    return o

def sol():
    t = Tas(); t.loft([[(-9, 0, -7.2), (-9, 0, 6.5)], [(9, 0, -7.2), (9, 0, 6.5)]], ferme=False)
    o = t.donner("sol_dalle", "dalle", "sol")
    me = o.data
    for l in me.loops:
        p = me.vertices[l.vertex_index].co; me.uv_layers[0].data[l.index].uv = ((p.x + 9) / 18, (6.5 + p.y) / 13.7 if False else 1 - (-p.y + 7.2) / 13.7)

def lampions():
    """Guirlandes tendues d'un quai à l'autre, haut dans le cadre."""
    c = Tas(); P = []; r = 0.10; l = Tas()
    l.tour((0, -0.07 - r * 1.05, 0), [(0.05, -r), (r * 0.72, -r * 0.8), (r, -r * 0.3), (r, r * 0.3), (r * 0.72, r * 0.8), (0.05, r)], 14, teinte=1)
    un = l.donner("vent_lampions", "lampion", "vent", 60); k = 0; froid = un.data.copy(); froid.materials[0] = matiere("lampion_eteint"); T_ = random.Random(4)
    for me in (un.data, froid):  # la hauteur du papier lit le dégradé de la flamme
        for b in me.loops: q = me.vertices[b.vertex_index].co; me.uv_layers[0].data[b.index].uv = (math.atan2(q.y, q.x) / math.tau + 0.5, min(max((q.z + 0.07 + 2.05 * r) / (2 * r), 0.01), 0.99))
    for (a, b, creux, n) in (((-6.3, 6.0, -10.3), (-2.1, 5.95, -10.3), 0.55, 9), ((-2.1, 5.95, -10.3), (2.1, 6.0, -10.3), 0.6, 9), ((2.1, 6.0, -10.3), (6.3, 5.95, -10.3), 0.55, 9), ((-7, 6.0, 1.4), (-5.6, 5.55, -6), 0.5, 7), ((7, 6.0, 1.2), (5.9, 5.6, -5.6), 0.5, 7), ((-13, 5.8, -9.5), (-5.6, 5.5, -6.2), 0.6, 8), ((13, 5.8, -9.5), (5.9, 5.5, -6.2), 0.6, 8)):
        pts = chainette(a, b, creux, 40); c.tube(pts, 0.008, 5)
        for i in range(1, n):
            p = pts[round(i * 40 / n)]
            c.tube([p, p - Vector((0, 0.07, 0))], 0.004, 4)
            q = p - Vector((0, 0.07 + r * 1.05, 0)); P.append(q)
            o = objet(f"vent_lampions_{k}", froid if k in (6, 17, 33) else un.data, None, "vent") if k else un; o.location = B(p); o.scale = (T_.choice((0.7, 0.85, 1.0, 1.15, 1.3)),) * 3; k += 1
    for s in (-1, 1):
        for z in ((-6, -2.2, 1.4) if s < 0 else (-5.2, -3.4, 1.2)):
            x = s * (5.75 if z < -5 else 6.6 if z < -2 else 7.1)
            c.tube([(x, QUAI, z), (x, 6.6, z)], [0.05, 0.035], 8)
    c.donner("cables", "corde", "vent", 50)
    return P

GRADINS = ((-10.8, 3.6), (-12.2, 4.0), (-13.6, 4.4))
def chaland():
    """Un chaland amarré derrière la porte, côté bassin plein : la moitié du port est montée dessus pour voir."""
    c = Tas(); b = Tas(); f = Tas()
    c.loft([[(x, 1.2, z0), (x, 3.2, z0 + 0.25), (x, 3.2, -15), (x, 1.2, -15)] for x, z0 in ((-7.4, -11.4), (-6.2, -10.4), (0, -10.15), (6.2, -10.4), (7.4, -11.4))], teinte=0.6)
    for z, y in GRADINS: b.boite(-6.3, 6.3, y - 0.12, y, z - 0.75, z + 0.65, 0.01, teinte=0.8)
    for x in (-6.3, -2.1, 2.1, 6.3): f.tube([(x, 3.2, -10.35), (x, 6.6, -10.35)], [0.05, 0.03], 8)
    c.donner("chaland", "bois_noir"); b.donner("gradins", "bois_noir"); f.donner("mats", "bois_noir", lisse=40)

def garde_corps():
    f = Tas(); s_ = []
    for s in (-1, 1):
        A, C = (s * 5.62, -6.1), (s * 7.75, 5.2)
        n = 9
        pts = [(A[0] + (C[0] - A[0]) * i / n, A[1] + (C[1] - A[1]) * i / n) for i in range(n + 1)]
        for x, z in pts:
            f.tour((x, QUAI, z), [(0.09, 0), (0.09, 0.04), (0.035, 0.08), (0.03, 0.85), (0.055, 0.9), (0.055, 0.96), (0.01, 1.0)], 10)
        for h, r in ((0.45, 0.018), (0.88, 0.024)):
            for (xa, za), (xb, zb) in zip(pts, pts[1:]):
                f.tube(chainette((xa, QUAI + h, za), (xb, QUAI + h, zb), 0.09, 8), r * 0.7, 6)
    f.donner("garde_corps", "fer", lisse=40)

def ville():
    """Maisons du port derrière les quais, bateaux de l'autre côté de la porte, phare, ciel : grandes masses sombres."""
    t = Tas(); f = Tas(); c = Tas()
    for s, xs, z0 in ((-1, (6.6, 9.6, 13.0, 16.2, 20.5), -13), (1, (8.6, 11.0, 15.0, 18.6, 23), -16), (-1, (-9, -5.2, -1.5, 2.2, 5.5), -40), (1, (5.0, 9.5, 13), -42)):
        for i, (a, b) in enumerate(zip(xs, xs[1:])):
            z = z0 - i * 0.6; loin = z0 < -30; h = alea.uniform(4.2, 6.4) + (4.5 if loin else 0); x0, x1 = sorted((s * a, s * b)); q = QUAI
            te = alea.choice(((1, .95, .8), (.8, 1, .95), (1.1, .9, .7), (.75, .9, .95)))
            t.boite(x0, x1 - 0.05, q, q + h, z - 5, z, 0.02, teinte=te)
            c.loft([[(x0 - 0.15, q + h, z + 0.3), (x1 + 0.1, q + h, z + 0.3), (x1 + 0.1, q + h + 0.12, z + 0.3), (x0 - 0.15, q + h + 0.12, z + 0.3)], [(x0 - 0.15, q + h + 2.0, z - 2.5), (x1 + 0.1, q + h + 2.0, z - 2.5), (x1 + 0.1, q + h + 2.12, z - 2.5), (x0 - 0.15, q + h + 2.12, z - 2.5)]])
            c.boite(x0 + 0.5, x0 + 1.1, q + h, q + h + 2.4, z - 2.2, z - 1.5, 0.02)
            m = max(2, round((x1 - x0) / 1.25))
            for k in range(int(h / 1.9)):
                for w in range(m):
                    cx = x0 + (x1 - x0) * (w + 0.5) / m; y = q + 0.95 + k * 1.9; al = alea.random() < 0.34; te2 = alea.uniform(0.5, 1.2)
                    if al: f.boite(cx - 0.27, cx + 0.27, y, y + 1.0, z, z + 0.02, teinte=te2)
                    c.boite(cx - 0.34, cx + 0.34, y - 0.08, y, z, z + 0.1); c.boite(cx - 0.02, cx + 0.02, y, y + 1.0, z, z + 0.05); c.boite(cx - 0.3, cx + 0.3, y + 0.5, y + 0.54, z, z + 0.05)
                    for v in (-1, 1): c.boite(cx + v * 0.3, cx + v * 0.6, y - 0.02, y + 1.02, z, z + 0.05)
    t.donner("maisons", "enduit"); f.donner("fenetres", "fenetre"); c.donner("toits", "tuile")
    p = Tas(); x, z = 14.5, -34
    p.tour((x, -1, z), [(2.6, 0), (2.4, 3.5), (1.25, 3.6), (1.1, 5), (0.92, 8.2), (1.35, 8.4), (1.35, 8.55), (0.7, 8.6), (0.7, 9.7), (1.0, 9.75), (0.0, 10.6)], 28)
    p.donner("phare", "phare", lisse=40)
    g = Tas(); g.tour((x, 0, z), [(0.5, 7.75), (0.5, 8.55)], 12); g.donner("fanal", "fanal")
    e = Tas(); e.loft([[(-60, 1.6, -9), (60, 1.6, -9)], [(-60, 1.6, -70), (60, 1.6, -70)]], ferme=False); e.donner("bassin", "bassin")
    d = Tas(); R_ = 75; n = 40
    d.loft([[(R_ * math.sin(a), h, -R_ * math.cos(a)) for a in [math.radians(-100 + 200 * i / n) for i in range(n + 1)]] for h in (-4, 46)], ferme=False)
    o = d.donner("ciel", "ciel"); me = o.data
    for l in me.loops:
        q = me.vertices[l.vertex_index].co; me.uv_layers[0].data[l.index].uv = ((math.degrees(math.atan2(q.x, q.y)) + 100) / 200, (q.z + 4) / 50)

SOURCES = None
def modele(nom, x, y, z, cap=0, e=1, groupe="decor", teinte=None, alleger=None, roulis=0, tangage=0, pieces=None):
    """Objet Poly Haven (CC0). Les copies partagent leur maillage."""
    cle = f"{nom}"; r = []
    if cle not in modele.cache:
        a = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f"{SOURCES}/modeles/{nom}/{nom}.gltf"); n = [o for o in set(bpy.data.objects) - a]
        bpy.context.view_layer.update(); P = []
        for o in n:
            if o.type == "MESH": o.data.transform(o.matrix_world); P.append((o.name, o.data))
        for o in n: bpy.data.objects.remove(o)
        for k, me in P:
            if alleger and len(me.polygons) > alleger:
                t = bpy.data.objects.new("t", me); bpy.context.scene.collection.objects.link(t); m = t.modifiers.new("d", "DECIMATE"); m.ratio = alleger / len(me.polygons); bpy.context.view_layer.update()
                me2 = bpy.data.meshes.new_from_object(t.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(t); P[P.index((k, me))] = (k, me2)
        modele.cache[cle] = sorted(P)
    for k, (nm, me) in enumerate(modele.cache[cle]):
        if pieces is not None and k not in pieces: continue
        o = objet(f"{nom}_{k}", me, None, groupe); placer(o, x, y, z, cap, roulis, tangage, e); r.append(o)
    return r
modele.cache = {}
def delaver():
    """Aucun rouge vif dans le décor : bouées et accessoires passent à l'ocre éteint."""
    import numpy as np
    for m in bpy.data.materials:
        if not any(k in m.name.lower() for k in ("buoy", "bucket", "tyre")): continue
        for n in m.node_tree.nodes:
            if n.type == "TEX_IMAGE" and n.image and "diff" in n.image.name:
                a = np.zeros(n.image.size[0] * n.image.size[1] * 4, "f4"); n.image.pixels.foreach_get(a); a = a.reshape(-1, 4); g = a[:, :3] @ np.array([.4, .5, .1], "f4"); k = np.clip((a[:, 0] - a[:, 1]) * 2.5, 0, 0.85)[:, None]
                a[:, :3] = a[:, :3] * (1 - k) + (g[:, None] * np.array([1.15, .82, .42], "f4")) * k; n.image.pixels.foreach_set(a.ravel()); n.image.pack()

def sursaut(nom, L, haut, angle, sens=1, eau=False):
    """Un objet que le choc soulève : il part, retombe, rebondit deux fois plus bas et s'immobilise. Animation jouée par le moteur à chaque choc."""
    from mathutils import Quaternion
    o = L[0]; o.name = "reac_" + nom; o.rotation_mode = "QUATERNION"; p0 = o.location.copy(); q0 = o.rotation_quaternion.copy(); t = 0; g = 9.81; h = haut; a = angle
    def cle(t, y, an): o.location = p0 + Vector((0, 0, y)); o.rotation_quaternion = Quaternion((0, 1, 0), math.radians(an) * sens) @ q0; o.keyframe_insert("location", frame=t); o.keyframe_insert("rotation_quaternion", frame=t)
    while h > 0.004:
        n = max(2, round(2 * math.sqrt(2 * h / g) * 30))
        for i in range(n): u = i / n; cle(t + i, 4 * h * u * (1 - u), a * math.sin(math.pi * u))
        t += n; h *= 0.28; a *= -0.45
    cle(t, 0, 0); o.location = p0; o.rotation_quaternion = q0; o.animation_data.action.name = o.name; REACTIONS.append((o.name, t / 30)); return o

REACTIONS = []

def objets():
    """Ce que la fête et la marée ont laissé."""
    modele("dutch_ship_medium", -7.5, -0.4, -21, 28, 1, "loin", alleger=9000); modele("dutch_ship_large_01", 6.5, -0.6, -30, -18, 1, "loin", alleger=12000)
    M = modele
    for x, z, c in ((-6.3, -2.0, 10), (-5.75, -1.6, 60), (-6.05, -1.15, 130)): M("wine_barrel_01", x, 0, z, c)
    M("wooden_crate_01", 6.35, 0, -1.7, 80, 1.25); M("wooden_crate_02", 6.6, 0, -0.9, 12, 1.1); M("wooden_crate_01", 6.4, 0.44, -1.6, 66, 1.2)
    sursaut("bouee", M("ocean_buoy", 6.1, 0.1, -5.9, 30, 0.8, roulis=62), 0.06, 9); M("old_tyre", -3.75, 0, -6.4, 0, 1.1, tangage=8); M("old_tyre", -3.35, 0.02, -6.25, 40, 1.1, roulis=90)
    for s, z in ((-1, 0.6), (1, -2.2), (1, 1.4)): M("old_tyre", s * (6.45 if z < 0 else 6.95), 1.3, z, 90 + s * 9, 1.25)
    M("lifebuoy", 5.05, 1.55, -6.17, 0, 0.9); M("wooden_barrels_01", 9.2, QUAI, -8.5, 20); sursaut("seau", M("wooden_bucket_01", -4.05, 0, -3.1, 40), 0.10, 16)
    sursaut("caisse", M("wooden_crate_02", 3.62, 0, -5.95, 8, 0.95), 0.05, 5); sursaut("cageot", M("wooden_crate_01", 3.66, 0.41, -5.98, -14, 0.8), 0.13, -11); sursaut("panier", M("wicker_basket_01", -3.72, 0, -4.7, 25, 1.25), 0.12, 13)
    M("street_lamp_01", -6.5, QUAI, -8.6, 30, 1.05); M("street_lamp_01", 7.0, QUAI, -8.9, -30, 1.05)
    M("wicker_basket_01", 5.75, 0, -2.0, 0, 1.6)
    # chaînes le long des murs, maillon par maillon ; chacune pend à son anneau
    for n, (x, z, y1, y0) in enumerate(((-4.75, -6.15, 2.4, 0.1), (4.62, -6.15, 2.5, 0.05), (6.0, -4.6, 2.3, 0.4), (-6.65, -0.6, 2.3, 0.2))):
        c = Tas(); y = y1; k = 0
        while y > y0:
            an = [(0.045 * math.cos(a), 0.075 * math.sin(a)) for a in [2 * math.pi * i / 12 for i in range(13)]]
            c.tube([(x + (u if k % 2 else 0), y + v, z + (0 if k % 2 else u) + 0.05) for u, v in an], 0.013, 6, bouts=False); y -= 0.118; k += 1
        pivoter(c.donner(f"vent_chaines_{n}", "fer", "vent", 60), (x, y1 + 0.07, z + 0.05))
    f = Tas()  # échelle de fer et anneaux d'amarrage
    for i in range(9): y = 0.25 + i * 0.29; f.tube([(5.35, y, -6.2), (5.35, y, -6.06), (5.72, y, -6.0), (5.75, y, -6.14)], 0.016, 6)
    f.donner("echelons", "fer", lisse=50)
    n = Tas()  # filet jeté sur le bord du quai, à droite
    for i in range(15):
        u = i / 14; x = 5.95 + u * 1.1 * 0.18; z = -4.9 + u * 2.3
        n.tube([(x + 0.55, QUAI + 0.06, z), (x + 0.02, QUAI + 0.05, z), (x - 0.09, QUAI - 0.35, z + 0.05 * math.sin(i)), (x - 0.10, QUAI - 0.75 - 0.25 * math.sin(u * 3.1), z + 0.09 * math.sin(i * 2.1))], 0.007, 4)
    for k in range(8):
        n.tube([(5.95 + (i / 24) * 0.2 - 0.095, QUAI - 0.12 - k * 0.09 - (0.035 * k) * math.sin(i / 24 * 3.1), -4.9 + i / 24 * 2.3) for i in range(25)], 0.006, 4)
    pivoter(n.donner("vent_filet", "corde", "vent", 60), (6.4, QUAI + 0.05, -3.8))
    b = Tas()  # premier plan : bittes et amarre
    for s in (-1, 1):
        b.tour((s * 6.6, 0, 2.1), [(0.26, 0), (0.24, 0.1), (0.17, 0.16), (0.15, 0.62), (0.24, 0.7), (0.24, 0.8), (0.12, 0.86), (0.0, 0.87)], 24)
    b.tour((1.02, -4, 5.2), [(0.17, 0), (0.12, 0.1), (0.12, 0.54), (0.145, 0.57), (0.145, 0.63), (0.08, 0.67), (0.0, 0.68)], 24); b.tube(chainette((1.0, -3.4, 5.2), (3.4, -3.45, 5.0), 0.25, 18), 0.03, 8)
    for k in range(3): b.tour((1.02, -3.66 + k * 0.055, 5.2), [(0.1, 0), (0.16, 0.012), (0.17, 0.028), (0.16, 0.044), (0.1, 0.056)], 24)
    for s in (-1, 1):
        b.tour((s * 5.7, 0, 3.6), [(0.19, 0), (0.18, 2.9), (0.0, 3.0)], 18); b.tube(chainette((s * 5.7, 1.7, 3.6), (s * 7.2, 2.3, 1.0), 0.5, 18), 0.035, 8)
    b.donner("bittes", "bois_noir", lisse=40)

def devant(nom, x, y, z, cap=0, e=1, **k):
    """Un objet posé devant la porte : il cache les bêtes, et leur lumière le détoure."""
    L = modele(nom, x, y, z, cap, e, alleger=k.pop("alleger", 2500), **k)
    for o in L: o.name = "devant_" + o.name
    if nom not in ("portable_generator", "plastic_crate_02", "small_wooden_table_01", "hand_truck"):  # petits à l'écran : des images deux fois plus petites suffisent
        for i in {n.image for o in L for m in o.data.materials for n in m.node_tree.nodes if n.type == "TEX_IMAGE" and n.image and n.image.size[0] > 512}: i.scale(512, 512); i.pack()
    return L

def pied_de_porte():
    """Ce que les dockers, les parieurs et la marée ont laissé au pied de la porte. Rien de plus haut que le genou au milieu : la bande des corps reste calme."""
    D = devant; r = random.Random(21)
    # à gauche : le chariot du port, des caisses à poisson, le banc du soigneur
    D("hand_truck", -4.42, 0, -5.95, 24, 0.95, tangage=-14); D("plastic_crate_02", -3.45, 0, -6.35, 12, 1.25); D("plastic_crate_02", -3.42, 0.31, -6.37, -6, 1.25); D("plastic_crate_03", -2.86, 0, -6.2, -24, 1.2); D("plastic_crate_01", -2.55, 0, -5.75, 64, 1.1, roulis=0)
    D("rubber_boots", -2.05, 0, -6.35, 18, 1.0, pieces=(2, 3))
    # à droite : le groupe électrogène qui nourrit la lampe, ses bidons, la table des paris
    D("portable_generator", 2.95, 0, -6.2, -16, 1.0); D("metal_jerrycan", 2.32, 0, -6.35, 30, 1.0); D("metal_jerrycan", 2.12, 0.09, -6.0, 70, 1.0, roulis=88); D("cardboard_box_01", 4.25, 0, -5.7, 28, 1.0)
    D("small_wooden_table_01", -4.35, 0, -4.35, 78, 1.1); D("oil_tin", -4.3, 0.59, -4.5, 30, 1.1); D("wooden_bucket_02", -3.0, 0, -4.75, 0, 0.8)
    # au milieu : bas, épars
    D("can_rusted", 0.75, 0.06, -6.1, 35, 1.0, roulis=90); D("can_rusted", -0.35, 0, -6.4, 0, 1.0); D("wine_bottles_01", 1.15, 0, -6.45, 8, 1.0, pieces=(0, 1)); D("wine_bottles_01", 0.35, 0.045, -5.6, 118, 1.0, pieces=(2,), roulis=90); D("WetFloorSign_01", 3.75, 0.09, -4.7, 60, 0.95, tangage=84)
    D("wooden_broom", 4.05, 0.16, -6.45, -10, 1.0, roulis=-9)
    c = Tas()  # glènes de cordage, et le câble de la lampe qui file vers l'avant
    def glene(x, z, R, tours, h=0.045):
        c.tube([(x + (R + 0.05 * math.sin(a * 0.37) - 0.025 * (a // math.tau % 3)) * math.cos(a), 0.022 + h * a / math.tau * 0.8 + 0.006 * math.sin(a * 5), z + (R + 0.04 * math.sin(a * 0.53)) * math.sin(a)) for a in [i * math.tau / 20 for i in range(20 * tours)]], 0.021, 7)
    glene(-1.45, -6.1, 0.27, 5); glene(1.75, -5.5, 0.2, 3); glene(-3.7, -5.25, 0.24, 4)
    c.tube([(-1.2 + 0.09 * i, 0.02, -5.98 + 0.12 * math.sin(i * 0.9) + 0.03 * i) for i in range(16)], 0.02, 7)
    c.donner("devant_glenes", "cordage", lisse=60)
    k = Tas(); k.tube([(3.2 + 1.45 * (1 - math.cos(u * 1.4)) + 0.10 * math.sin(u * 9), 0.014, -5.95 + 8.6 * u + 0.12 * math.sin(u * 7)) for u in [i / 60 for i in range(61)]], 0.013, 6); k.donner("cable_lampe", "fer", lisse=60)
    n = Tas(); P = {}  # filet en tas, avec ses flotteurs de liège
    for i in range(23):
        for j in range(9): u, v = i / 22 - 0.5, j / 8 - 0.5; h = max(0.0, 1 - (u * 2) ** 2) * max(0.0, 1 - (v * 2) ** 2); P[i, j] = (-0.05 + u * 1.5 + r.uniform(-.02, .02), 0.012 + 0.20 * h ** 0.7 * (0.7 + 0.5 * math.sin(u * 17 + v * 5)) + r.uniform(0, .015), -6.35 + v * 0.62 + 0.05 * math.sin(u * 11))
    for i in range(23): n.tube([P[i, j] for j in range(9)], 0.006, 4)
    for j in range(9): n.tube([P[i, j] for i in range(23)], 0.006 if j else 0.014, 4)
    for i in range(1, 23, 3): x, y, z = P[i, 8]; n.tour((x - 0.04, y + 0.035, z), [(0.01, 0), (0.034, 0.012), (0.036, 0.05), (0.01, 0.07)], 10, axe=(1, 0.1 * (i % 3), 0.3))
    n.donner("devant_filet", "cordage", lisse=60)
    # lampes à pétrole : les seules lueurs chaudes à hauteur du sol, petites
    f = Tas()
    for x, z, e in ((-1.95, -6.3, 0.72), (2.0, -6.62, 0.72), (-4.12, -4.2, 0.62)):
        y = 0.59 if e < 0.7 else 0; D("vintage_oil_lamp", x, y, z, 20, e, pieces=(0,)); f.tour((x, y + 0.40 * e, z), [(0.004, 0), (0.022, 0.025), (0.026, 0.055), (0.015, 0.10), (0.003, 0.15)], 12)
        LUEURS_SOL.append((x, y + 0.55 * e, z))
    f.donner("devant_flammes", "flamme", lisse=60)
    im = bpy.data.images.new("halo", 128, 128, alpha=True); import numpy as np
    v, u = np.mgrid[0:128, 0:128] / 63.5 - 1; q = np.ones((128, 128, 4), "f4"); q[..., :3] = (1.0, 0.46, 0.14); q[..., 3] = 0.55 * np.clip(1 - np.hypot(u, v), 0, 1) ** 2.2; im.pixels.foreach_set(q.ravel()); im.pack()
    h = matiere("halo"); b = h.node_tree.nodes["Principled BSDF"]; b.inputs["Base Color"].default_value = (0, 0, 0, 1); b.inputs["Emission Color"].default_value = (1.0, 0.40, 0.11, 1); b.inputs["Emission Strength"].default_value = 0.55; t = h.node_tree.nodes.new("ShaderNodeTexImage"); t.image = im; h.surface_render_method = "BLENDED"
    h.node_tree.links.new(t.outputs[0], b.inputs["Base Color"]); h.node_tree.links.new(t.outputs[1], b.inputs["Alpha"]); P = []; F = []; U = []
    for x, y, z in LUEURS_SOL:  # un halo dans l'air, une flaque de lumière dessous
        for C in ([(x - .5, y - .5, z + .13), (x + .5, y - .5, z + .13), (x + .5, y + .5, z + .13), (x - .5, y + .5, z + .13)], [(x - .75, .012, z + .85), (x + .75, .012, z + .85), (x + .75, .012, z - .45), (x - .75, .012, z - .45)]): F.append(tuple(range(len(P), len(P) + 4))); P += [B(c) for c in C]; U += [(0, 0), (1, 0), (1, 1), (0, 1)]
    me = bpy.data.meshes.new("halos"); me.from_pydata(P, [], F); uv = me.uv_layers.new(name="UVMap")
    for l in me.loops: uv.data[l.index].uv = U[l.vertex_index]
    me.materials.append(h); objet("devant_halos", me).hide_render = True
    # papiers de la fête, piétinés
    m = {}
    for i, t in enumerate(((0.62, 0.56, 0.42), (0.55, 0.30, 0.06), (0.06, 0.30, 0.27))):
        q = Tas()
        for _ in range(110):
            x = r.uniform(-6, 6); z = -6.6 + 8.2 * r.random() ** 1.3; a = r.uniform(0, 6.3); l, w = r.uniform(0.018, 0.045), r.uniform(0.012, 0.022); y = 0.006 + r.uniform(0, 0.004); ca, sa = math.cos(a), math.sin(a)
            q.loft([[(x + ca * u * l - sa * w, y, z + sa * u * l + ca * w), (x + ca * u * l + sa * w, y + r.uniform(0, .012), z + sa * u * l - ca * w)] for u in (-1, 1)], ferme=False)
        q.donner(f"papiers_{i}", f"papier_{i}")
LUEURS_SOL = []

def grues():
    """Deux grues du port, en treillis, loin derrière le public : l'étage du fond."""
    f = Tas(); l = Tas()
    for x, z, h, fl, s in ((-5.6, -19.0, 9.6, 6.6, 1), (7.8, -23.0, 11.5, 8.0, -1)):
        def poutre(a, b, w, pas):
            a, b = Vector(a), Vector(b); d = (b - a); n = max(2, round(d.length / pas)); d.normalize(); u = d.cross(Vector((0, 0, 1))); u = u.normalized() if u.length > .1 else Vector((1, 0, 0)); v = d.cross(u); C = [u * i * w + v * k * w for i, k in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
            for c in C: f.tube([a + c, b + c * 0.75], 0.055, 5)
            for q in range(n):
                p0, p1 = a.lerp(b, q / n), a.lerp(b, (q + 1) / n)
                for i in range(4): f.tube([p0 + C[i], p1 + C[(i + 1) % 4]], 0.03, 4); f.tube([p0 + C[i], p0 + C[(i + 1) % 4]], 0.03, 4)
        poutre((x, 1, z), (x, h, z), 0.45, 1.0); poutre((x - s * 2.4, h, z), (x + s * fl, h + 2.2, z), 0.32, 0.8); f.boite(x - 0.8, x + 0.8, h - 0.9, h + 0.5, z - 0.7, z + 0.7, 0.05); f.boite(x - s * 2.4 - 0.7, x - s * 2.4 + 0.7, h - 0.9, h + 0.2, z - 0.6, z + 0.6, 0.05)
        f.tube([(x, h + 2.6, z), (x + s * fl, h + 2.2, z)], 0.03, 4); f.tube([(x, h, z), (x, h + 2.6, z)], 0.08, 5); f.tube([(x + s * fl * .9, h + 1.95, z), (x + s * fl * .9, 5.4, z)], 0.025, 4); f.tour((x + s * fl * .9, 5.5, z), [(0.05, 0), (0.16, -0.1), (0.16, -0.4), (0.05, -0.5)], 8)
        l.tour((x + s * fl, h + 2.5, z), [(0.01, 0), (0.09, 0.08), (0.01, 0.18)], 8); l.boite(x - 0.5, x + 0.5, h - 0.35, h + 0.15, z + 0.70, z + 0.73)
    f.donner("grues", "fer"); l.donner("feux_grues", "fenetre")

def cadre():
    """Premier plan : deux rideaux de silhouettes floues. Le moteur les tient aux bords de l'image et les écarte devant un combattant (voir premier_plan.py)."""
    for s, n in ((-1, "g"), (1, "d")):
        P, F, U = [], [], []
        for j in range(17):
            for i in range(2): P.append(B(s * (10 + 0.05 - i * 0.8), -j / 16 * 2.1, 2.0)); U.append((i, 1 - j / 16))
        for j in range(16): a = j * 2; F.append((a, a + 1, a + 3, a + 2))
        me = bpy.data.meshes.new(f"cadre_{n}"); me.from_pydata(P, [], F); uv = me.uv_layers.new(name="UVMap")
        for b in me.loops: uv.data[b.index].uv = U[b.vertex_index]
        m = matiere(f"cadre_{n}"); b = m.node_tree.nodes["Principled BSDF"]; t = m.node_tree.nodes.new("ShaderNodeTexImage"); t.image = bpy.data.images.load(f"{SOURCES}/cartes/cadre_{n}.png"); m.node_tree.links.new(t.outputs[0], b.inputs["Base Color"]); m.node_tree.links.new(t.outputs[1], b.inputs["Alpha"]); m.surface_render_method = "BLENDED"; m.use_backface_culling = False
        me.materials.append(m); o = objet(f"cadre_{n}", me, None, "cadre"); o.hide_render = True

def tentures():
    """Longues toiles de fête pendues aux garde-corps, le long des quais, avec bouées, échelle et lanternes : les murs de côté racontent aussi la soirée."""
    T_ = random.Random(3); SARCELLE, OS, NUIT = (0.16, 0.36, 0.33), (0.66, 0.62, 0.52), (0.13, 0.21, 0.20)
    def mur(s, k, sort=0.0):
        A, C = Vector((s * (PORTE_X + 1.1), 0, -6.3)), Vector((s * 7.4, 0, 5.5)); d = (C - A).normalized(); return A + d * k + Vector((-s * d.z, 0, abs(d.x))) * (0.54 + sort), d, Vector((-s * d.z, 0, abs(d.x)))
    n = 0
    for s, L in ((1, ((6.0, 1.05, 2.0, SARCELLE, OS), (7.6, 0.8, 1.55, OS, NUIT), (9.4, 1.15, 2.05, SARCELLE, OS))), (-1, ((7.0, 0.95, 1.9, SARCELLE, OS), (8.7, 1.1, 2.05, OS, NUIT)))):
        for k, l, h, fond, motif in L:
            t = Tas(); bande = {}; N, V = 36, 18; ph = T_.uniform(0, 6); an = []
            o, d, no = mur(s, k); B0 = Vector((o.x, QUAI - 0.02, o.z))
            def pt(i, j, e=0.0):
                u, v = i / N - 0.5, j / V; pli = (0.05 * math.sin(u * 15 + ph) + 0.022 * math.sin(u * 37 + ph * 2)) * (0.35 + 0.65 * v) + 0.07 + 0.05 * v
                bas = h * (1 + 0.012 * math.sin(u * 60 + ph) + (0.10 * (0.5 - abs(u)) if j == V else 0)); return B0 + d * (u * l * (1 - 0.05 * math.sin(v * 3))) + no * (pli + e) - Vector((0, v * bas, 0))
            for i in range(N):  # bandes verticales et ourlet sombre en bas
                for j in range(V):
                    u, v = (i + 0.5) / N, (j + 0.5) / V; te = fond
                    if u < 0.11 or u > 0.89: te = motif
                    if v > 0.90: te = NUIT
                    te = tuple(c * bande.setdefault(i, T_.uniform(0.93, 1.0)) * (1 - 0.35 * max(0, v - 0.6)) for c in te); t.loft([[pt(i, j), pt(i, j + 1)], [pt(i + 1, j), pt(i + 1, j + 1)]], ferme=False, teinte=te)
            def rond(a, R): return pt((R * math.cos(a) / l + 0.5) * N, (R * math.sin(a) / h + 0.42) * V, 0.022)
            for r0, r1, pas in ((0.0, 0.17 * l, 4), (0.225 * l, 0.26 * l, 2)):  # soleil de la fête, cousu sur la toile : il en suit les plis
                for q in range(48):
                    a0, a1 = q * math.tau / 48, (q + 1) * math.tau / 48
                    for m in range(pas): R0, R1 = r0 + (r1 - r0) * m / pas, r0 + (r1 - r0) * (m + 1) / pas; t.loft([[rond(a0, max(R0, 0.002)), rond(a0, R1)], [rond(a1, max(R0, 0.002)), rond(a1, R1)]], ferme=False, teinte=motif)
            for q in range(12):  # rayons
                a = q * math.tau / 12; t.loft([[rond(a - 0.13, 0.29 * l), rond(a - 0.01, 0.37 * l)], [rond(a + 0.13, 0.29 * l), rond(a + 0.01, 0.37 * l)]], ferme=False, teinte=motif)
            bmesh.ops.remove_doubles(t.b, verts=t.b.verts, dist=0.0005); pivoter(t.donner(f"vent_tenture_{n}", "toile", "vent", 80), tuple(B0)); n += 1
    for s, k, y in ((1, 8.45, 1.5), (-1, 7.85, 1.5)):
        o, d, no = mur(s, k, 0.05); modele("lifebuoy", o.x, y, o.z, -s * (90 - math.degrees(math.atan2(abs(d.x), abs(d.z)))), 0.95)
    c = Tas()
    for s, k0, k1 in ((1, 6.65, 7.1), (1, 8.1, 8.8), (-1, 7.55, 8.15)):
        a, _, _ = mur(s, k0, 0.03); b, _, _ = mur(s, k1, 0.03); c.tube(chainette((a.x, 2.3, a.z), (b.x, 2.3, b.z), 0.55, 16), 0.018, 6)
    c.donner("amarres_murs", "corde", lisse=50)

def fanions():
    """Fanions de la fête, tendus au-dessus de l'écluse : les seules couleurs franches du décor, toujours hors de la bande des corps."""
    c = Tas(); T_ = random.Random(9); n = 0; M = {}
    for i, t in enumerate(((0.55, 0.30, 0.06), (0.06, 0.30, 0.27), (0.62, 0.56, 0.42), (0.10, 0.16, 0.15))):
        m = matiere(f"fanion_{i}"); b = m.node_tree.nodes["Principled BSDF"]; b.inputs["Base Color"].default_value = (*t, 1); b.inputs["Roughness"].default_value = 0.9
        me = bpy.data.meshes.new(f"fanion_{i}"); me.from_pydata([B(-0.13, 0, 0), B(0.13, 0, 0), B(0.09, -0.16, 0.012), B(-0.05, -0.17, 0.02), B(0.01, -0.36, 0.0)], [], [(0, 1, 2, 3), (3, 2, 4)]); me.uv_layers.new(name="UVMap"); me.materials.append(m); M[i] = me
    for a, b, creux, k in (((-5.4, 5.3, -6.4), (5.4, 5.35, -6.4), 0.55, 26), ((-5.5, 5.5, -5.6), (6.9, 6.3, 0.6), 0.6, 30), ((5.5, 5.5, -5.6), (-6.9, 6.3, 0.6), 0.6, 30), ((5.35, QUAI + 1.75, -6.2), (7.0, QUAI + 1.9, 1.2), 0.35, 20), ((-5.35, QUAI + 1.75, -6.2), (-7.0, QUAI + 1.9, 1.2), 0.35, 20)):
        pts = chainette(a, b, creux, 60); c.tube(pts, 0.006, 4); cap = math.atan2(-(b[2] - a[2]), b[0] - a[0])
        for i in range(1, k):
            f = i * 60 / k; j = int(f); p = pts[j].lerp(pts[min(j + 1, 60)], f - j); o = objet(f"vent_fanion_{n}", M[T_.choice((0, 0, 1, 1, 2, 3))], None, "vent"); o.location = B(p); o.rotation_euler = (T_.uniform(-0.12, 0.12), 0, cap + T_.uniform(-0.2, 0.2)); n += 1
    c.donner("cordes_fanions", "corde", "vent", 50); print("fanions", n)

def jets():
    """Nappes d'eau qui jaillissent de la porte. Le moteur les fait couler ; ici, seulement leur forme. teinte rouge : 0 filet d'un joint, 1 nappe du bas ; verte : brèche ; bleue : son côté."""
    m = matiere("jet"); m.surface_render_method = "BLENDED"; m.node_tree.nodes["Principled BSDF"].inputs["Alpha"].default_value = 0.5
    def nappe(nom, x, l0, l1, y, z, v, genre, bas=0.0, nu=14, nv=20, breche=(0, 0), pente=0.0):
        fin = math.sqrt(2 * (y - bas) / 9.81); P = []; F = []; U = []
        for j in range(nv + 1):
            t = fin * j / nv; l = l0 + (l1 - l0) * j / nv
            for i in range(nu + 1): u = i / nu; P.append(B(x + (u - 0.5) * l, y + pente * (u - 0.5) - 4.905 * t * t, z + v * t * (0.9 + 0.1 * math.sin(u * 9)))); U.append((u, 1 - j / nv))
        for j in range(nv):
            for i in range(nu): a = j * (nu + 1) + i; F.append((a, a + 1, a + nu + 2, a + nu + 1))
        me = bpy.data.meshes.new(nom); me.from_pydata(P, [], F); uv = me.uv_layers.new(name="UVMap"); c = me.color_attributes.new("teinte", "BYTE_COLOR", "CORNER"); me.color_attributes.active_color = c
        for b in me.loops: uv.data[b.index].uv = U[b.vertex_index]; c.data[b.index].color = (genre, *breche, 1)
        me.shade_smooth(); me.materials.append(m); o = objet(nom, me, None, "jets"); o.hide_render = True
    k = 0
    for x, l, y in ((-2.8, 0.42, 1.85), (0.0, 0.65, 1.85), (2.8, 0.36, 1.85), (-1.4, 0.24, 1.85), (1.4, 0.30, 3.3), (-4.05, 0.22, 2.7), (4.05, 0.22, 2.2)):
        for v in (1.0, 1.45): nappe(f"jet_{k}", x, l * 0.6, l * 1.5, y, PORTE_Z + 0.02, v, 0); k += 1
    for d in (0, 1):  # la brèche du dernier K.O., une par côté : le gros de l'eau par la déchirure, le reste au ras de la dalle
        s = 2 * d - 1
        for x, l0, l1, y, v, creux, p in ((2.05, 1.1, 1.4, 3.3, 1.5, 0.05, 0), (2.2, 1.2, 2.1, 2.5, 2.6, 0.12, 0), (2.3, 1.2, 2.8, 1.6, 3.8, 0.15, 0), (3.6, 0.5, 0.8, 1.2, 2.4, 0.2, 0), (2.4, 2.4, 4.2, 0.6, 5.0, 0.1, 0), (2.5, 2.8, 4.2, 0.4, 3.4, 0, 0)): nappe(f"jet_{k}", s * x, l0, l1, y, PORTE_Z - 0.08, v, creux, 0.05, 26, 22, (1, d), s * p); k += 1
    for v, y in ((1.8, 0.30), (3.0, 0.24)): nappe(f"jet_{k}", 0, 8.3, 8.5, y, PORTE_Z + 0.02, v, 1, 0.08, 40, 10); k += 1

def adoucir(im, k_=1.0):
    """Éteint les rouges vifs et rapproche les habits de la nuit verte : la foule ne doit jamais attirer l'œil."""
    import numpy as np
    a = np.zeros(im.size[0] * im.size[1] * 4, "f4"); im.pixels.foreach_get(a); a = a.reshape(-1, 4); g = a[:, :3] @ np.array([.3, .59, .11], "f4"); sat = a[:, :3].max(1) - a[:, :3].min(1)
    rouge = np.clip((a[:, 0] - np.maximum(a[:, 1], a[:, 2] * 1.05) * 1.75) * 9, 0, 0.8); k = np.clip(np.maximum((sat - 0.30) * 2.2, rouge), 0, 0.8)[:, None] + 0.15; a[:, :3] = (a[:, :3] * (1 - k) + g[:, None] * k) * np.array([.92, .97, .9]); v = a[:, :3].max(1, keepdims=True); a[:, :3] *= k_ * 0.72 / (1 + 0.9 * np.maximum(v - 0.25, 0)); im.pixels.foreach_set(a.ravel())

def foule():
    """Quarante spectateurs : aux garde-corps, sur la passerelle de la porte, sur les piles."""
    import numpy as np
    d = SOURCES + "/foule/pret"; G = {}
    for n in range(1, 23):
        q = np.load(f"{d}/{n}.npz"); m = matiere(f"foule_{n}"); a = m.node_tree; b = a.nodes["Principled BSDF"]
        t = a.nodes.new("ShaderNodeTexImage"); t.image = bpy.data.images.load(f"{d}/{n}.png"); t.image.scale(1024, 1024); adoucir(t.image, 0.5 if n in (1, 3, 5, 6, 8, 11, 12, 16, 17, 18, 22) else 0.85); t.image.pack(); a.links.new(t.outputs[0], b.inputs["Base Color"]); b.inputs["Roughness"].default_value = 0.85; G[n] = (q, m)
    P = []; r = alea; DEBOUT, ASSIS, DEVANT = (1, 3, 5, 6, 8, 11, 12, 16, 17, 18, 22), (10, 2, 15, 9, 4, 13, 7, 14, 19, 21, 20), (2, 10, 15, 13, 21, 14)
    x = -3.9
    while x < 3.95:  # assis au bord de la porte, jambes dans le vide
        P.append((x, PORTE_H + 0.17, PORTE_Z + 0.30, ASSIS)); x += r.choice((r.uniform(0.62, 0.8), r.uniform(0.62, 0.8), r.uniform(1.0, 1.5)))
    for z, y in GRADINS:  # debout sur le chaland, têtes au-dessus de la porte
        x = -5.6 + r.uniform(0, 0.4)
        while x < 5.7: P.append((x, y, z + r.uniform(-0.2, 0.2), DEBOUT)); x += r.uniform(0.5, 0.95)
    for s in (-1, 1):
        k = 0.03
        while k < 0.62:
            P.append((s * (5.62 + 2.13 * k + 0.34), QUAI, -6.1 + 11.3 * k, DEBOUT)); k += r.uniform(0.05, 0.085)
            if r.random() < 0.55: P.append((s * (5.62 + 2.13 * k + 1.0 + r.uniform(0, 0.5)), QUAI, -6.1 + 11.3 * k, DEBOUT))
        for _ in range(5): P.append((s * r.uniform(5.7, 7.6), QUAI, r.uniform(-8.3, -6.9), DEBOUT))
    h = QUAI / 14
    marches = len(P)  # tirés comme les autres pour ne pas changer la suite, puis retirés : ils passaient devant la bête quand le combat va à gauche
    P += [(-4.95, QUAI - 4 * h + 0.29, -6.2 + 3.95 * .27, ASSIS), (-4.75, QUAI - 7 * h + 0.29, -6.2 + 6.95 * .27, ASSIS), (-4.98, QUAI - 9 * h + 0.29, -6.2 + 9.35 * .27, ASSIS)]
    P += [(s * 4.6, QUAI + 0.27, -5.99, ASSIS) for s in (-1, 1)]
    avant = []; L = []
    for i, (x, y, z, G_) in enumerate(P):
        n = G_[(i - sum(p[3] is not ASSIS for p in P[:i])) % len(G_)] if G_ is ASSIS else r.choice([k for k in G_ if k not in avant]); avant = (avant + [n])[-4:]; q, m = G[n]; im = r.randrange(int(q["coupes"][0])); y -= q["x"][im][:, 1].max() if G_ is DEVANT else 0; cap = (math.degrees(math.atan2(-x * 0.9, 1.5 - z)) + r.uniform(-16, 16)) * (0.35 if G_ is ASSIS else 1); e = r.uniform(0.96, 1.05)
        if marches <= i < marches + 3: continue
        k = len(L); L.append((n, x, y, z, cap, e, im)); X = q["x"][im]; me = bpy.data.meshes.new(f"foule_{n}_{k}"); me.from_pydata(np.c_[X[:, 0], -X[:, 2], X[:, 1]].tolist(), [], q["f"].tolist())
        u = me.uv_layers.new(name="UVMap"); uv = q["uv"][q["f"].ravel()]; u.data.foreach_set("uv", np.c_[uv[:, 0], 1 - uv[:, 1]].astype("f4").ravel()); me.shade_smooth(); me.materials.append(m)
        placer(objet(f"foule_{n}_{k}", me, None, "foule"), x, y, z, cap, e=e)
    bpy.context.scene["foule"] = [float(v) for l in L for v in l]; print("foule", len(L))

ECHELLE = {"granit": 2.2, "chaux": 2.2, "paves": 1.6, "bois_noir": 1.8, "bois_use": 1.8, "bois_peint": 2.4, "coque": 2.4, "fer": 1.2, "enduit": 3.0, "tuile": 2.0, "toile": 0.7, "tole_chaulee": 1, "dalle": 1, "ciel": 1}
LUEURS = {"flamme": ((1.0, 0.50, 0.16), 7.0), "lampion": ((1.0, 0.33, 0.05), 1.3), "fenetre": ((1.0, 0.45, 0.14), 0.9), "fanal": ((0.95, 0.93, 0.8), 14.0)}
UNIS = {"cordage": (0.30, 0.25, 0.17), "flamme": (0.6, 0.3, 0.1), "papier_0": (0.62, 0.56, 0.42), "papier_1": (0.55, 0.30, 0.06), "papier_2": (0.06, 0.30, 0.27), "lampion_eteint": (0.10, 0.075, 0.05), "corde": (0.05, 0.05, 0.045), "phare": (0.32, 0.36, 0.33), "lampion": (0.75, 0.42, 0.16), "fenetre": (0.02, 0.04, 0.045), "fanal": (0.8, 0.8, 0.7), "bassin": (0.012, 0.03, 0.03)}
def habiller(cartes):
    """Branche les cartes peintes sur les matières, sous une forme que glTF sait écrire."""
    for m in bpy.data.materials:
        a = m.node_tree; b = a.nodes.get("Principled BSDF")
        if not b or m.name not in ECHELLE and m.name not in UNIS: continue
        L = a.links.new
        if m.name in UNIS:
            b.inputs["Base Color"].default_value = (*UNIS[m.name], 1); b.inputs["Roughness"].default_value = 0.7
            if m.name in LUEURS: c, f = LUEURS[m.name]; b.inputs["Emission Color"].default_value = (*c, 1); b.inputs["Emission Strength"].default_value = f
            if m.name == "lampion":
                import numpy as np
                v, u = np.mgrid[0:64, 0:64] / 63; f = (0.30 + 0.95 * np.exp(-((v - 0.42) / 0.30) ** 2)) * (0.86 + 0.14 * np.cos(v * 60)); q = np.ones((64, 64, 4), "f4"); q[..., :3] = np.clip(f[..., None] * np.array([1.0, 0.62 + 0.0, 0.26]) + (np.clip(f - 0.95, 0, 1)[..., None] * [0, .5, .5]), 0, 1)
                im = bpy.data.images.new("lampion_flamme", 64, 64); im.pixels.foreach_set(q.ravel()); im.pack(); t = a.nodes.new("ShaderNodeTexImage"); t.image = im; L(t.outputs[0], b.inputs["Emission Color"])
            continue
        uv = a.nodes.new("ShaderNodeUVMap"); uv.uv_map = "UVMap"; ma = a.nodes.new("ShaderNodeMapping"); e = 1 / ECHELLE[m.name]; ma.inputs["Scale"].default_value = (e, e, e); L(uv.outputs[0], ma.inputs[0])
        def image(c, brut):
            t = a.nodes.new("ShaderNodeTexImage"); t.image = bpy.data.images.load(f"{cartes}/{m.name}-{c}.jpg", check_existing=True); t.interpolation = "Linear"
            if brut: t.image.colorspace_settings.name = "Non-Color"
            L(ma.outputs[0], t.inputs[0]); return t
        c = image("couleur", False); v = a.nodes.new("ShaderNodeVertexColor"); v.layer_name = "teinte"; x = a.nodes.new("ShaderNodeMix"); x.data_type = "RGBA"; x.blend_type = "MULTIPLY"; x.inputs[0].default_value = 1
        L(c.outputs[0], x.inputs[6]); L(v.outputs[0], x.inputs[7]); L(x.outputs[2], b.inputs["Base Color"])
        o = image("orm", True); sp = a.nodes.new("ShaderNodeSeparateColor"); L(o.outputs[0], sp.inputs[0]); L(sp.outputs[1], b.inputs["Roughness"]); L(sp.outputs[2], b.inputs["Metallic"])
        if m.name == "ciel":
            L(c.outputs[0], b.inputs["Emission Color"]); b.inputs["Emission Strength"].default_value = 1; b.inputs["Base Color"].default_value = (0, 0, 0, 1)
            for k in list(b.inputs["Base Color"].links): a.links.remove(k)
            continue
        n = a.nodes.new("ShaderNodeNormalMap"); L(image("relief", True).outputs[0], n.inputs["Color"]); L(n.outputs[0], b.inputs["Normal"])

if __name__ == "__main__":
    bpy.ops.wm.read_factory_settings(use_empty=True)
    SOURCES = sys.argv[1]
    porte(); tetes(); bajoyers(); escalier(); sol(); chaland(); garde_corps(); ville(); objets(); delaver()
    placer(barque("barque", 5.2, 1.9, 0.8), 5.55, 0.10, -4.15, cap=38, roulis=-27)
    P = lampions()
    fanions(); foule(); tentures(); jets(); pied_de_porte(); grues(); cadre()
    bpy.context.scene.render.fps = 30
    habiller(sys.argv[1] + "/cartes")
    bpy.context.scene["lampions"] = [c for p in P + LUEURS_SOL for c in p]
    bpy.context.scene["reactions"] = json.dumps(REACTIONS); print(REACTIONS); n = sum(len(o.data.polygons) for o in bpy.data.objects if o.type == "MESH"); print("faces", n)
    bpy.ops.wm.save_as_mainfile(filepath=sys.argv[-1])
