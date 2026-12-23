"""La foule : pose vingt-deux spectateurs, tirés de huit corps, sur des mouvements partagés et range leurs positions image par image.
usage : python3 foule.py <dossier des sources> -> <sources>/foule/pret/<n>.npz (positions, triangles, uv) et <n>.png"""
import json, struct, sys, os, numpy as np
C = {5121: np.uint8, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}; N = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}
IPS = 30
def lire(f):
    b = open(f, "rb").read(); n = struct.unpack("<I", b[12:16])[0]; return json.loads(b[20:20 + n]), b[28 + n:]
def acc(j, b, i):
    a = j["accessors"][i]; v = j["bufferViews"][a["bufferView"]]; t = np.dtype(C[a["componentType"]]); n = N[a["type"]]; o = v.get("byteOffset", 0) + a.get("byteOffset", 0); s = v.get("byteStride", n * t.itemsize)
    r = np.stack([np.frombuffer(b, t, n, o + k * s) for k in range(a["count"])]) if s != n * t.itemsize else np.frombuffer(b, t, n * a["count"], o).reshape(-1, n)
    return r / np.iinfo(t).max if a.get("normalized") else r
def mat(t, r, s):
    x, y, z, w = np.asarray(r, float) / np.linalg.norm(r)
    M = np.eye(4); M[:3, :3] = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]) * np.asarray(s); M[:3, 3] = t; return M
class Mouvement:
    def __init__(s, f):
        j, b = lire(f); s.noms = {n.get("name"): n for n in j["nodes"]}; s.p = {}; a = j["animations"][0]
        for c in a["channels"]:
            m = a["samplers"][c["sampler"]]; s.p[(j["nodes"][c["target"]["node"]]["name"], c["target"]["path"])] = (acc(j, b, m["input"])[:, 0], acc(j, b, m["output"]))
        s.fin = max(t[-1] for t, _ in s.p.values())
    def a(s, nom, quoi, t):
        if (nom, quoi) not in s.p: return None
        T, V = s.p[(nom, quoi)]; i = min(np.searchsorted(T, t), len(T) - 1); k = max(i - 1, 0); f = 0 if i == k else np.clip((t - T[k]) / (T[i] - T[k]), 0, 1); A, B = V[k], V[i]
        if quoi == "rotation" and np.dot(A, B) < 0: B = -B
        return A + (B - A) * f
class Corps:
    def __init__(s, f):
        s.j, s.b = lire(f); j, b = s.j, s.b; n = next(n for n in j["nodes"] if "mesh" in n and "skin" in n); s.sk = j["skins"][n["skin"]]
        s.ib = acc(j, b, s.sk["inverseBindMatrices"]).reshape(-1, 4, 4).transpose(0, 2, 1); P = j["meshes"][n["mesh"]]["primitives"]; assert len(P) == 1; A = P[0]["attributes"]
        V = acc(j, b, A["POSITION"]); s.V = np.c_[V, np.ones(len(V))]; s.w = acc(j, b, A["WEIGHTS_0"]); s.jo = acc(j, b, A["JOINTS_0"]).astype(int); s.uv = acc(j, b, A["TEXCOORD_0"]); s.f = acc(j, b, P[0]["indices"]).reshape(-1, 3)
        s.hanches = next(n for n in j["nodes"] if n.get("name", "").endswith("Hips"))
    def image(s, f):
        m = s.j["materials"][0]["pbrMetallicRoughness"]["baseColorTexture"]["index"]; v = s.j["bufferViews"][s.j["images"][s.j["textures"][m]["source"]]["bufferView"]]; open(f, "wb").write(s.b[v.get("byteOffset", 0):v.get("byteOffset", 0) + v["byteLength"]])
    def poser(s, mv, t):
        W = {}
        def go(i, P):
            n = s.j["nodes"][i]; nom = n.get("name"); r = mv.a(nom, "rotation", t); T = n.get("translation", [0, 0, 0])
            if n is s.hanches:
                q = mv.a(nom, "translation", t); r0 = mv.noms[nom].get("translation", T); T = np.asarray(q) * (np.linalg.norm(T) / np.linalg.norm(r0)) if q is not None else T
            W[i] = P @ (np.array(n["matrix"]).reshape(4, 4).T if "matrix" in n else mat(T, r if r is not None else n.get("rotation", [0, 0, 0, 1]), n.get("scale", [1, 1, 1])))
            for c in n.get("children", []): go(c, W[i])
        for r in s.j["scenes"][0]["nodes"]: go(r, np.eye(4))
        J = np.stack([W[q] @ s.ib[a] for a, q in enumerate(s.sk["joints"])]); return np.einsum("vk,vkab,vb->va", s.w, J[s.jo], s.V, optimize=True)[:, :3]
def boucle(X, k=12):
    """Referme un mouvement : les dernières images fondent vers les premières."""
    n = len(X) - k; Y = X[:n].copy()
    for i in range(k): f = (i + 1) / (k + 1); f = f * f * (3 - 2 * f); Y[i] = X[n + i] * (1 - f) + X[i] * f
    return Y
class Mixte:
    """Les jambes d'un mouvement, le buste d'un autre : un assis peut applaudir, croiser les bras ou crier."""
    BAS = ("Hips", "UpLeg", "Leg", "Foot", "Toe")
    def __init__(s, bas, haut): s.bas, s.haut, s.noms, s.fin = bas, haut, bas.noms, haut.fin
    def a(s, nom, quoi, t): return s.bas.a(nom, quoi, t % s.bas.fin) if any(k in nom for k in s.BAS) else s.haut.a(nom, quoi, t)
class Penche:
    """Le sursaut d'un gros coup : le buste plonge vers la dalle, reste, puis se redresse. Joué par-dessus le calme."""
    fin = 1.5
    def __init__(s, calme, angle): s.calme, s.noms, s.angle = calme, calme.noms, angle
    def a(s, nom, quoi, t):
        r = s.calme.a(nom, quoi, t % s.calme.fin)
        if quoi != "rotation" or r is None or not nom.endswith(("Spine", "Spine1", "Neck")): return r
        f = np.clip(t / 0.2, 0, 1) * np.clip((s.fin - t) / 0.7, 0, 1); f = f * f * (3 - 2 * f); d = np.radians(s.angle) * f * (-0.6 if nom.endswith("Neck") else 1) / 2
        x, y, z, w = r / np.linalg.norm(r); c, q = np.cos(d), np.sin(d); return np.array([w * q + x * c, y * c + z * q, z * c - y * q, w * c - x * q])
# les assis qui se lèvent d'un bond au K.O. : (mouvement)
LEVES = {2: "a49", 9: "a298", 13: "a306", 15: "a49", 20: "a298", 21: "a306"}
# n : (corps, posture, calme, joie, habits, miroir). « a32+a243 » : jambes de l'un, buste de l'autre.
TOUS = {
    1: (1, "debout", "a243", "a49", None, 0), 2: (2, "assis", "a32", "a300", None, 0), 3: (3, "debout", "a252", "a306", None, 0), 4: (4, "assis", "a33+a252", "a354", None, 0),
    5: (5, "debout", "a252", "a298", None, 0), 6: (6, "debout", "a247", "a306", None, 0), 7: (7, "assis", "a33", "a354", None, 1), 8: (8, "debout", "a243", "a49", None, 0),
    9: (6, "assis", "a32+a298", "a300", None, 0), 10: (1, "assis", "a33+a243", "a354", None, 0), 11: (7, "debout", "a243", "a298", (.9, .75, .5), 1), 12: (4, "debout", "a247", "a49", (.6, .75, .7), 1),
    13: (3, "assis", "a32+a247", "a300", None, 0), 14: (5, "assis", "a33+a306", "a354", None, 1), 15: (8, "assis", "a32+a49", "a354", None, 0),
    16: (2, "debout", "a247", "a298", (.95, .8, .55), 1), 17: (6, "debout", "a252", "a49", (.5, .7, .68), 1), 18: (1, "debout", "a252", "a298", (.7, .62, .5), 1),
    19: (3, "assis", "a33", "a354", (.55, .72, .68), 1), 20: (7, "assis", "a32+a252", "a300", (.95, .82, .6), 0), 21: (4, "assis", "a32", "a300", (.8, .66, .46), 1), 22: (5, "debout", "a243", "a306", (.75, .8, .7), 1)}
def rhabiller(f, teinte):
    """Change la couleur des habits, pas celle de la peau."""
    import cv2
    i = cv2.imread(f)[..., ::-1].astype(np.float32) / 255; M, m = i.max(2), i.min(2); s = (M - m) / np.maximum(M, 1e-3); r, g, b = i[..., 0], i[..., 1], i[..., 2]
    peau = np.clip((s - 0.22) * 8, 0, 1) * np.clip((r - g) * 12, 0, 1) * np.clip((g - b) * 14, 0, 1) * np.clip((M - 0.2) * 6, 0, 1); k = cv2.GaussianBlur(1 - peau, (0, 0), 2)[..., None]
    gris = (i @ np.array([.3, .59, .11], np.float32))[..., None] * 0.75 + 0.06; cv2.imwrite(f, ((i * (1 - k) + gris * np.array(teinte, np.float32) * k).clip(0, 1) * 255).astype(np.uint8)[..., ::-1])
if __name__ == "__main__":
    d = sys.argv[1] + "/foule"; os.makedirs(d + "/pret", exist_ok=True); M = {n: Mouvement(f"{d}/{n}.glb") for p in TOUS.values() for q in p[2:4] for n in q.split("+")} 
    print({k: round(float(m.fin), 2) for k, m in M.items()})
    M2 = lambda q: M[q] if "+" not in q else Mixte(*(M[k] for k in q.split("+")))
    for n, (corps, pose, calme, joie, teinte, miroir) in TOUS.items():
        c = Corps(f"{d}/c{corps}.glb"); X = []; coupes = []
        for mv, maxi in ((M2(calme), 5.0), (Penche(M2(calme), 24 if pose == "assis" else 14), 1.5), (M[LEVES[n]] if n in LEVES else M2(joie), 4.0)):
            k = int(min(mv.fin, maxi) * IPS); Y = np.stack([c.poser(mv, i / IPS) for i in range(k)]); Y = Y if isinstance(mv, Penche) else boucle(Y)
            if len(coupes) == 2: Y = np.concatenate([Y] * int(np.ceil(130 / len(Y))))[:max(130, len(Y))]  # la joie tient plus de quatre secondes : toute la fin de la manche
            coupes.append(len(Y)); X.append(Y)
        h = np.argsort(-(c.w * np.array([1.0 if c.j["nodes"][q].get("name", "").endswith("Hips") else 0 for q in c.sk["joints"]])[c.jo]).sum(1))[:150]  # sommets du bassin
        X = np.concatenate(X).astype(np.float32); b = X[0][h].mean(0); X[..., 0] -= b[0]; X[..., 2] -= b[2]
        # debout : semelles à 0 ; assis : dessous des cuisses à 0
        X[..., 1] -= np.percentile(X[0][:, 1], 0.2) if pose == "debout" else X[0][h][:, 1].min() + 0.03
        if miroir: X[..., 0] *= -1; c.f = c.f[:, ::-1]
        if n in LEVES: j = sum(coupes[:2]); X[j:, :, 1] += X[0][h][:, 1].min() - np.percentile(X[j][:, 1], 0.2); X[j:, :, 2] -= 0.12  # debout sur la tête de la porte
        np.savez_compressed(f"{d}/pret/{n}.npz", x=X, f=c.f, uv=c.uv, coupes=coupes, assis=pose == "assis"); c.image(f"{d}/pret/{n}.png")
        if teinte: rhabiller(f"{d}/pret/{n}.png", teinte)
        print(n, pose, len(c.V), coupes, X[0].min(0).round(2), X[0].max(0).round(2), "joie", X[sum(coupes[:2]):].max((0, 1)).round(2), flush=True)
