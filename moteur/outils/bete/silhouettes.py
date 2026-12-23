"""Bêtes provisoires : deux silhouettes plates avec leur squelette et leurs gestes, au format de studio/moteur.md.
python3 silhouettes.py <dossier de sortie> : écrit murene/ et dogue/ (modele.glb, gestes/*.glb)."""
import json, math, os, struct, sys
import numpy as np

tau = math.tau
lisse = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(min(max((x - a) / (b - a), 0), 1))


class Glb:
    def __init__(s): s.j = dict(asset=dict(version="2.0"), scene=0, scenes=[dict(nodes=[0])], nodes=[], accessors=[], bufferViews=[]); s.b = b""
    def ranger(s, a, genre, ct, bornes=False):
        a = np.ascontiguousarray(a); s.b += b"\0" * (-len(s.b) % 4)
        s.j["bufferViews"].append(dict(buffer=0, byteOffset=len(s.b), byteLength=a.nbytes)); s.b += a.tobytes()
        x = dict(bufferView=len(s.j["bufferViews"]) - 1, componentType=ct, count=len(a), type=genre)
        if bornes: v = a.reshape(len(a), -1); x |= dict(min=v.min(0).tolist(), max=v.max(0).tolist())
        s.j["accessors"].append(x); return len(s.j["accessors"]) - 1
    def ecrire(s, f):
        s.j["buffers"] = [dict(byteLength=len(s.b))]; j = json.dumps(s.j).encode(); j += b" " * (-len(j) % 4); b = s.b + b"\0" * (-len(s.b) % 4)
        os.makedirs(os.path.dirname(f), exist_ok=True)
        open(f, "wb").write(struct.pack("<III", 0x46546C67, 2, 28 + len(j) + len(b)) + struct.pack("<II", len(j), 0x4E4F534A) + j + struct.pack("<II", len(b), 0x4E4942) + b)


class Bete:
    """Os : nom, parent, longueur (le fils commence au bout du père), angle de repos dans le repère du père."""
    def __init__(s): s.os, s.formes = [], []
    def os_(s, nom, pere, place, angle=0.): s.os.append((nom, pere, place, angle)); return len(s.os) - 1
    def forme(s, os, pts, oeil=False): s.formes.append((os, np.array(pts, float), oeil))
    def gelule(s, os, a, b, ra, rb, n=14):
        a, b = np.array(a, float), np.array(b, float); d = b - a; t = math.atan2(d[1], d[0]); p = []
        for i in range(n + 1): u = t + math.pi / 2 + math.pi * i / n; p.append(a + ra * np.array([math.cos(u), math.sin(u)]))
        for i in range(n + 1): u = t - math.pi / 2 + math.pi * i / n; p.append(b + rb * np.array([math.cos(u), math.sin(u)]))
        s.forme(os, p)
    def noeuds(s, g):
        for nom, pere, (x, y), a in s.os: g.j["nodes"].append(dict(name=nom, translation=[x, y, 0], rotation=[0, 0, math.sin(a / 2), math.cos(a / 2)]))
        for i, (_, pere, _, _) in enumerate(s.os):
            if pere is not None: g.j["nodes"][pere].setdefault("children", []).append(i)
    def monde(s):
        m = []
        for _, pere, (x, y), a in s.os:
            l = np.array([[math.cos(a), -math.sin(a), 0, x], [math.sin(a), math.cos(a), 0, y], [0, 0, 1, 0], [0, 0, 0, 1]]); m.append(l if pere is None else m[pere] @ l)
        return m
    def ecrire(s, dossier, gestes):
        g = Glb(); s.noeuds(g); m = s.monde(); g.j["materials"] = [dict(name="ombre"), dict(name="oeil")]; prims = []
        for oeil in (False, True):
            P, J, I = [], [], []
            for os, p, o in s.formes:
                if o != oeil: continue
                n = len(P); P += [(m[os] @ [x, y, 0, 1])[:3] for x, y in p]; J += [[os, 0, 0, 0]] * len(p); I += [v for i in range(1, len(p) - 1) for v in (n, n + i, n + i + 1)]
            if P: prims.append(dict(material=int(oeil), indices=g.ranger(np.array(I, "u4"), "SCALAR", 5125), attributes=dict(
                POSITION=g.ranger(np.array(P, "f4"), "VEC3", 5126, True), JOINTS_0=g.ranger(np.array(J, "u1"), "VEC4", 5121), WEIGHTS_0=g.ranger(np.array([[1, 0, 0, 0]] * len(P), "f4"), "VEC4", 5126))))
        inv = np.array([np.linalg.inv(x).T for x in m], "f4")
        g.j["meshes"] = [dict(primitives=prims)]; g.j["skins"] = [dict(joints=list(range(len(s.os))), inverseBindMatrices=g.ranger(inv, "MAT4", 5126))]
        g.j["nodes"].append(dict(name="Peau", mesh=0, skin=0)); g.j["scenes"][0]["nodes"].append(len(s.os)); g.ecrire(f"{dossier}/modele.glb")
        for nom, (n, boucle, f) in gestes.items():
            g = Glb(); s.noeuds(g); t = g.ranger((np.arange(n + 1) / 60).astype("f4"), "SCALAR", 5126, True); poses = [f(i / n, i) for i in range(n + 1)]; S, C = [], []
            for o in range(len(s.os)):
                a = np.array([s.os[o][3] + p[0].get(o, 0.) for p in poses]) / 2
                S.append(dict(input=t, output=g.ranger(np.stack([a * 0, a * 0, np.sin(a), np.cos(a)], 1).astype("f4"), "VEC4", 5126))); C.append(dict(sampler=len(S) - 1, target=dict(node=o, path="rotation")))
            x, y = s.os[0][2]; S.append(dict(input=t, output=g.ranger(np.array([[x + p[1][0], y + p[1][1], 0] for p in poses], "f4"), "VEC3", 5126))); C.append(dict(sampler=len(S) - 1, target=dict(node=0, path="translation")))
            g.j["animations"] = [dict(name=nom, samplers=S, channels=C, extras=dict(loop=boucle))]; g.ecrire(f"{dossier}/gestes/{nom}.glb")


def murene(dossier):
    N, L = 30, .30
    def angles(t, arme=0., lance=0., mou=0.):
        r = []
        for i in range(N):
            s = i / (N - 1)
            a = 2.05 * lisse(.12, .46, s) - 2.25 * lisse(.56, .96, s)
            a += .30 * math.sin(tau * (1.25 * s - t)) * lisse(0, .3, s) * (1 - .35 * lisse(.8, 1, s))
            a += arme * (.55 * lisse(.2, .5, s) - .45 * lisse(.7, 1, s))
            b = 1.15 * lisse(.15, .4, s) - 1.35 * lisse(.45, .75, s) + .10 * math.sin(tau * 2 * s)
            a = a * (1 - lance) + b * lance
            a = a * (1 - mou) + mou * (.25 * math.sin(tau * (1.6 * s - t)))
            r.append(a)
        return r
    def relatifs(a): return [a[0]] + [a[i] - a[i - 1] for i in range(1, N)]
    b = Bete(); repos = relatifs(angles(0)); racine = b.os_("Racine", None, (-1.9, .28)); p = racine; os = []
    for i, a in enumerate(repos):
        p = b.os_(f"Dos{i}", p, (0, 0) if i == 0 else (L, 0), a); os.append(p)
        w = lambda s: .05 + .34 * lisse(-.05, .45, s) + .05 * math.sin(math.pi * s)
        s0, s1 = i / N, (i + 1) / N; b.gelule(p, (0, 0), (L, 0), w(s0), w(s1))
        # Nageoire dorsale : une crête déchirée.
        h = .26 * math.sin(math.pi * min(1, .12 + s0)) ** .7
        if i < N - 2: b.forme(p, [(0, w(s0) * .8), (L * 1.15, w(s1) * .8), (L * .55, w(s1) + h * .72), (L * .18, w(s0) + h)][::-1])
    tete = b.os_("Tete", p, (L, 0)); b.gelule(tete, (-.1, .02), (.42, .10), .44, .33); b.gelule(tete, (.35, .16), (1.12, .10), .27, .13)
    b.forme(tete, [(1.05, .22), (1.30, .12), (1.12, .0)]); b.forme(tete, [(-.25, .40), (.35, .42), (.0, .74)])
    for x, h in ((.45, .20), (.62, .16), (.78, .22), (.93, .15), (1.06, .24)): b.forme(tete, [(x - .05, .0), (x + .06, .0), (x + .05, -h)])
    m = b.os_("Machoire", tete, (.05, -.16), -.30); b.gelule(m, (0, -.05), (.95, -.03), .25, .09)
    for x, h in ((.42, .15), (.58, .20), (.74, .15), (.88, .21)): b.forme(m, [(x - .05, .02), (x + .05, .02), (x + .05, h + .02)])
    b.forme(tete, [(.40, .23), (.50, .19), (.66, .23), (.52, .31)], True)
    def poser(a, gueule, x=0., y=0.):
        r = relatifs(a); return {o: v - w for o, v, w in zip(os, r, repos)} | {m: gueule, tete: .05 * gueule}, (x, y)
    def calme(k, i): return poser(angles(k), -.10 * math.sin(tau * k * 2) - .05)
    def guette(k, i): return poser(angles(k * 2, .35), -.35 - .10 * math.sin(tau * k * 4))
    def coup(bas):
        def f(k, i):
            arme, lance = lisse(0, 7, i) * (1 - lisse(8, 11, i)), lisse(8, 12, i) * (1 - lisse(20, 40, i))
            g = -.95 * lisse(2, 9, i) * (1 - lisse(12, 14, i)) - .1
            return poser([a - (bas * .30 * lance if j > N * .45 else 0) for j, a in enumerate(angles(k, arme * 1.3, lance))], g, 1.3 * lance, 0)
        return f
    def blessee(k, i): e = math.exp(-i / 9) * lisse(0, 2, i); return poser([a + e * (.9 * lisse(.3, 1, j / N) + .25 * math.sin(j * .9 + i * .8)) for j, a in enumerate(angles(k))], -.8 * e, -.5 * e)
    def retire(k, i): return poser(angles(k, 0, 0, lisse(0, 34, i)), -.05, -.6 * lisse(0, 40, i), -.9 * lisse(20, 45, i))
    b.ecrire(dossier, dict(calme=(180, True, calme), guette=(90, True, guette), frappe_haut=(46, False, coup(0)), frappe_bas=(46, False, coup(1)), mord=(46, False, coup(.4)), blessee=(40, False, blessee), retire=(46, False, retire), shift=(46, False, coup(0))))


def dogue(dossier):
    b = Bete(); r = b.os_("Racine", None, (-.9, 1.62))
    b.gelule(r, (-.15, .02), (.75, .0), .50, .46)
    dos = b.os_("Dos", r, (.75, .02)); b.gelule(dos, (0, 0), (.85, .06), .47, .72); b.forme(dos, [(.1, .4), (.55, .92), (1.0, .74), (1.3, .3)][::-1])
    cou = b.os_("Cou", dos, (1.05, .30), .42); b.gelule(cou, (-.1, 0), (.55, .02), .62, .50)
    tete = b.os_("Tete", cou, (.62, .06), -.52); b.gelule(tete, (.02, .05), (.34, .02), .45, .37); b.gelule(tete, (.42, .02), (.86, -.04), .25, .22)
    b.forme(tete, [(.95, .16), (1.12, .10), (1.08, -.10), (.9, -.2)][::-1])                       # truffe
    b.forme(tete, [(-.26, .30), (.10, .42), (-.02, .80), (-.22, .66)][::-1])                       # oreilles
    b.forme(tete, [(.08, .38), (.34, .34), (.30, .68)][::-1])
    for x, h in ((.62, .16), (.80, .13), (.93, .20)): b.forme(tete, [(x - .06, -.18), (x + .06, -.18), (x + .02, -.22 - h)])
    m = b.os_("Machoire", tete, (.12, -.24), -.18); b.gelule(m, (0, -.03), (.66, -.06), .22, .15)
    for x, h in ((.45, .15), (.70, .20)): b.forme(m, [(x - .05, .02), (x + .06, .02), (x + .02, h + .06)])
    b.forme(m, [(.1, -.15), (.5, -.18), (.34, -.40)][::-1])                                          # babines
    b.forme(tete, [(.26, .10), (.36, .07), (.50, .13), (.38, .19)], True)
    q = b.os_("Queue1", r, (-.55, .28), 2.55); b.gelule(q, (0, 0), (.45, 0), .15, .08); q2 = b.os_("Queue2", q, (.45, 0), -.45); b.gelule(q2, (0, 0), (.42, 0), .08, .03)
    pattes = []
    for loin in (0, 1):
        d = .32 * loin; e = 1 - .06 * loin
        a = b.os_(f"Bras{loin}", dos, (.78 + d, -.28), -1.72); b.gelule(a, (-.1, 0), (.62, 0), .36 * e, .23 * e); c = b.os_(f"AvantBras{loin}", a, (.62, 0), .22); b.gelule(c, (0, 0), (.62, 0), .22 * e, .15 * e)
        p = b.os_(f"Main{loin}", c, (.62, 0), 1.42); b.gelule(p, (-.02, -.0), (.26, -.02), .16, .13); [b.forme(p, [(x, -.10), (x + .1, -.10), (x + .13, -.24)]) for x in (.05, .17, .29)]
        g = b.os_(f"Cuisse{loin}", r, (-.22 + d, -.12), -1.22); b.gelule(g, (-.05, 0), (.62, 0), .44 * e, .24 * e); h = b.os_(f"Jambe{loin}", g, (.62, 0), -.95); b.gelule(h, (0, 0), (.52, 0), .22 * e, .12 * e)
        k = b.os_(f"Pied{loin}", h, (.52, 0), .85); b.gelule(k, (0, 0), (.34, 0), .12, .11); n = b.os_(f"Griffe{loin}", k, (.34, 0), 1.25); b.gelule(n, (0, 0), (.24, 0), .13, .11)
        pattes.append((a, c, p, g, h, k))
    def calme(k, i):
        s, u = math.sin(tau * k), math.sin(tau * k - .9)
        o = {dos: .025 * s, cou: -.05 * u, tete: .05 * u - .03 * s, m: -.10 - .10 * max(0, math.sin(tau * k * 3)), q: .18 * math.sin(tau * k * 2), q2: .25 * math.sin(tau * k * 2 - .8)}
        for a, c, p, g, h, j in pattes: o |= {a: .02 * s, c: -.04 * s, g: .02 * s, h: .03 * s}
        return o, (0, .035 * s)
    def guette(k, i): o, (x, y) = calme((k * 2) % 1 if k < 1 else 0, i); o[cou] -= .35; o[tete] += .22; o[m] -= .15; return o, (x, y - .10)
    def coup(bas):
        def f(k, i):
            A, B = lisse(0, 7, i) * (1 - lisse(8, 11, i)), lisse(8, 12, i) * (1 - lisse(20, 42, i)); o = {dos: -.18 * A + (.20 - .42 * bas) * B, cou: .35 * A - (.32 + .3 * bas) * B, tete: .1 * A + .12 * B, m: -.75 * lisse(2, 9, i) * (1 - lisse(12, 14, i)) - .1, q: .5 * A - .6 * B}
            for n, (a, c, p, g, h, j) in enumerate(pattes): o |= {a: .30 * A + (1.0 - .35 * n) * B, c: -.45 * A + .1 * B, p: -.5 * B, g: -.25 * A - .75 * B, h: .3 * A + .75 * B, j: -.45 * B}
            return o, (-.45 * A + 1.7 * B, -.22 * A + (.42 - .5 * bas) * B)
        return f
    def blessee(k, i): e = math.exp(-i / 9) * lisse(0, 2, i); return {dos: .22 * e, cou: .55 * e, tete: .45 * e, m: -.6 * e, q: -.8 * e}, (-.75 * e, .08 * e)
    def retire(k, i): e = lisse(0, 36, i); return {cou: -.7 * e, tete: -.2 * e, dos: -.1 * e}, (-.8 * e, -1.5 * lisse(14, 45, i))
    b.ecrire(dossier, dict(calme=(150, True, calme), guette=(120, True, guette), frappe_haut=(46, False, coup(0)), frappe_bas=(46, False, coup(1)), mord=(46, False, coup(.4)), blessee=(40, False, blessee), retire=(46, False, retire), shift=(46, False, coup(0))))


murene(sys.argv[1] + "/murene"); dogue(sys.argv[1] + "/dogue")
