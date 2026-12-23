"""Peint les cartes de l'Écluse à partir des matières scannées : grandes masses au pinceau, usures placées à la main.
usage : python3 textures.py <dossier des sources>  -> <sources>/cartes/<matière>-{couleur,relief,orm}.jpg"""
import sys, os, numpy as np, cv2
S = sys.argv[1]; F = S + "/cartes"; os.makedirs(F, exist_ok=True)
R = np.random.default_rng(11)

def lire(m, c):
    return cv2.imread(f"{S}/textures/{m}/{c}.jpg")
def bruit(h, w, e, octaves=4, graine=None, raccord=False):
    """Bruit doux de 0 à 1 ; e = taille des grandes taches, en pixels (nombre ou paire x, y)."""
    r = np.random.default_rng(graine) if graine is not None else R
    ex, ey = e if isinstance(e, tuple) else (e, e); s = np.zeros((h, w), np.float32); a = 1.0; t = 0
    for o in range(octaves):
        n = r.random((max(3, int(h / ey * 2 ** o) + 3), max(3, int(w / ex * 2 ** o) + 3)), dtype=np.float32)
        s += a * cv2.resize(n, (w, h), interpolation=cv2.INTER_CUBIC); t += a; a *= 0.5
    s /= t
    return np.clip((s - 0.5) * 1.9 + 0.5, 0, 1)
def seuil(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def pinceau(i, fort=0.75):
    p = cv2.copyMakeBorder(i, 64, 64, 64, 64, cv2.BORDER_WRAP)
    h = cv2.edgePreservingFilter(p, flags=1, sigma_s=22, sigma_r=0.3)[64:-64, 64:-64]
    return cv2.addWeighted(h, fort, i, 1 - fort, 0)
def lum(i):
    g = cv2.cvtColor(i, cv2.COLOR_BGR2GRAY).astype(np.float32) / 255; return g / max(cv2.GaussianBlur(g, (0, 0), 200).mean(), 0.02)
def rvb(h):
    return np.array([int(h[k:k + 2], 16) for k in (5, 3, 1)], np.float32) / 255
def melanger(a, b, m):
    return a + (b - a) * m[..., None]
def relief(h, k, raccord=False):
    """Hauteur en mètres/pixel -> normales OpenGL."""
    b = cv2.BORDER_WRAP if raccord else cv2.BORDER_REPLICATE
    if raccord:
        dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k; dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k
    else:
        dx = cv2.Sobel(h, cv2.CV_32F, 1, 0, ksize=3, borderType=b) * k / 4; dy = cv2.Sobel(h, cv2.CV_32F, 0, 1, ksize=3, borderType=b) * k / 4
    n = np.dstack([np.ones_like(h), dy, -dx]); n /= np.linalg.norm(n, axis=2, keepdims=True)
    return n
def ajouter(n, i, f=1.0):
    d = i.astype(np.float32) / 127.5 - 1; m = np.dstack([n[..., 0], n[..., 1] + d[..., 1] * f, n[..., 2] + d[..., 2] * f]); return m / np.linalg.norm(m, axis=2, keepdims=True)
def poser(nom, c, n, ao, ru, me):
    cv2.imwrite(f"{F}/{nom}-couleur.jpg", (np.clip(c, 0, 1) * 255).astype(np.uint8), [1, 93])
    cv2.imwrite(f"{F}/{nom}-relief.jpg", ((n + 1) * 127.5).astype(np.uint8) if n.dtype != np.uint8 else n, [1, 94])
    f = lambda x: (np.broadcast_to(np.clip(x, 0, 1), c.shape[:2]) * 255).astype(np.uint8)
    cv2.imwrite(f"{F}/{nom}-orm.jpg", np.dstack([f(me), f(ru), f(ao)]), [1, 92]); print(nom, c.shape, np.round(c.mean((0, 1))[::-1], 2), flush=True)

def simple(nom, source, teintes, contraste=1.0, rug=(0.5, 0.9), metal=0.0, taille=1024, garde=0.0, relief_f=1.0, satur=None):
    """Matière qui se répète : la forme vient du scan, la couleur d'une rampe de teintes à nous."""
    i = cv2.resize(lire(source, "couleur"), (taille, taille), interpolation=cv2.INTER_AREA); p = pinceau(i)
    g = lum(p); v = np.clip((g - 1) * contraste * 1.6 + 0.5, 0, 1); T = np.array([rvb(t) for t in teintes]); k = v * (len(T) - 1); a = np.minimum(k.astype(int), len(T) - 2)
    c = T[a] + (T[a + 1] - T[a]) * (k - a)[..., None]
    if garde: c = c * (1 - garde) + p.astype(np.float32) / 255 * garde
    n = cv2.resize(cv2.bilateralFilter(lire(source, "relief"), 7, 25, 4), (taille, taille), interpolation=cv2.INTER_AREA)
    n = ajouter(np.dstack([np.ones((taille, taille), np.float32) * (1 / relief_f - 1), np.zeros((taille, taille, 2), np.float32)]), np.dstack([n[..., 0], n[..., 1], n[..., 2]]), 1.0) if relief_f != 1 else ajouter(np.zeros((taille, taille, 3), np.float32) + [1, 0, 0], n)
    r = lire(source, "rugosite"); r = cv2.resize(r[..., 0], (taille, taille)).astype(np.float32) / 255; r = (r - r.min()) / max(np.ptp(r), 0.01)
    h = lire(source, "hauteur"); ao = 1.0
    if h is not None:
        h = cv2.resize(h[..., 0], (taille, taille)).astype(np.float32) / 255; ao = np.clip(1 + (h - cv2.GaussianBlur(h, (0, 0), 14)) * 3, 0.35, 1)
    poser(nom, c, n, ao, rug[0] + (rug[1] - rug[0]) * r, metal)

def traits(img, pts, ep, v=1.0):
    for (a, b) in zip(pts, pts[1:]):
        cv2.line(img, tuple(int(x) for x in a), tuple(int(x) for x in b), v, max(1, int(ep)), cv2.LINE_AA)

def chiffre(img, t, p, m):
    u = np.zeros(img.shape, np.uint8); cv2.putText(u, t, p, cv2.FONT_HERSHEY_DUPLEX, 0.0095 * m, 255, int(0.036 * m), cv2.LINE_AA); np.maximum(img, u.astype(np.float32) / 255, out=img)

def porte(L=8.4, H=3.65, W=4096):
    """Tôle rivée passée à la chaux : écaillée aux joints, coulures sous les rivets, sel, algues, griffes, vieilles ombres."""
    h = round(W * H / L / 4) * 4; m = W / L; y = (np.arange(h, dtype=np.float32)[::-1, None] + 0.5) / m * np.ones((1, W), np.float32); x = np.ones((h, 1), np.float32) * (np.arange(W, dtype=np.float32) / m - L / 2)
    def carreler(i, metres):
        t = int(metres * m); i = cv2.resize(i, (t, t), interpolation=cv2.INTER_AREA if t < i.shape[0] else cv2.INTER_CUBIC); return np.tile(i, (h // t + 1, W // t + 1, 1))[:h, :W]
    chaux = lum(pinceau(carreler(lire("worn_plaster_wall", "couleur"), 2.9), 0.6)); fer = pinceau(carreler(lire("rusty_metal_05", "couleur"), 1.9), 0.7).astype(np.float32) / 255
    grand = bruit(h, W, 1500, 5, 1); moyen = bruit(h, W, 330, 5, 2); fin = bruit(h, W, 60, 4, 3)
    c = melanger(np.zeros((h, W, 3), np.float32) + rvb("#ece0c6"), np.zeros((h, W, 3), np.float32) + rvb("#bdb9a0"), seuil(grand, 0.35, 0.75)) * (0.80 + 0.2 * np.clip(chaux, 0.5, 1.4))[..., None]
    # la chaux passée à la brosse : longues touches verticales
    c *= (0.93 + 0.13 * bruit(h, W, (26, 900), 3, 4))[..., None]
    # joints des tôles
    dj = np.minimum(np.abs((y - 0.35 + 0.75) % 1.5 - 0.75), np.abs((x + L / 2 + 0.7) % 1.4 - 0.7)); lignes = np.abs((y - 0.35 + 0.75) % 1.5 - 0.75)
    # écailles : près des joints et en bas
    e = moyen * 0.62 + fin * 0.38 + 0.20 * np.exp(-dj / 0.09) + 0.10 * np.exp(-y / 0.7) + 0.05 * np.exp(-(L / 2 - np.abs(x)) / 0.5) - 0.075 - 0.10 * np.exp(-((x / 2.9) ** 2 + ((y - 1.9) / 1.3) ** 2)); ecaille = seuil(e, 0.735, 0.76); bord = seuil(e, 0.70, 0.735) * (1 - ecaille)
    rouille = np.clip(fer * [0.75, 0.85, 0.95], 0, 1) * 1.15
    c = melanger(c, c * 1.12, bord); c = melanger(c, rouille, ecaille * 0.85)
    # coulures de rouille sous les couvre-joints
    col = bruit(1, W, 18, 3, 5)[0]; col2 = bruit(1, W, 420, 3, 6)[0]
    for k in range(3):
        y0 = 0.35 + (k + 1) * 1.5; r_ = np.random.default_rng(40 + k); lg = 0.10 + 1.5 * np.roll(col, 700 * k) ** 3 * np.roll(col2, 500 * k)
        d = y0 - 0.05 - y; f = seuil(d, -0.03, 0.05) * np.exp(-np.maximum(d, 0) / lg[None]) * (np.roll(col, 911 * k)[None] ** 2.2) * (0.55 + 0.9 * bruit(h, W, (22, 1400), 3, 60 + k)) * seuil(np.roll(col2, 300 * k), 0.3, 0.7)[None]
        c = melanger(c, c * np.array([0.42, 0.62, 0.88], np.float32), np.clip(f * 1.25, 0, 0.8).astype(np.float32))
    # humidité et lignes de marée
    onde = (bruit(1, W, 700, 4, 7)[0] - 0.5) * 0.35
    for niv, f in ((2.35, 0.08), (1.65, 0.14), (1.05, 0.2)):
        b = niv + onde + (bruit(1, W, 60, 3, int(niv * 100))[0] - 0.5) * 0.12
        c *= (1 - f * seuil(b[None] - y, 0, 0.04) )[..., None]; l = np.exp(-((y - b[None]) / 0.018) ** 2) * bruit(h, W, 200, 3, int(niv * 77)); c = melanger(c, np.zeros_like(c) + rvb("#efe6d0"), (l * 0.35).astype(np.float32))
    # algues
    ba = 0.62 + (bruit(1, W, 500, 5, 8)[0] - 0.5) * 0.55 - 0.06; a = seuil(ba[None] - y + (bruit(h, W, (22, 90), 4, 9) - 0.5) * 0.5, -0.06, 0.24)
    al = melanger(np.zeros_like(c) + rvb("#2c3b22"), np.zeros_like(c) + rvb("#0d1a14"), seuil(fin * 0.6 + moyen * 0.4, 0.3, 0.7)); c = melanger(c, al, a * 0.96)
    # vieilles ombres : deux grandes taches de bêtes, presque effacées
    v = np.zeros((h // 4, W // 4), np.float32); P = lambda X, Y: ((X + L / 2) * m / 4, (H - Y) * m / 4)
    traits(v, [P(X, 2.0 + 0.36 * np.sin(X * 1.7) + 0.1 * X) for X in np.linspace(-3.7, -0.5, 60)], 0.5 * m / 4)
    cv2.ellipse(v, tuple(int(q) for q in P(2.35, 1.5)), (int(1.05 * m / 4), int(0.6 * m / 4)), 8, 0, 360, 1.0, -1); cv2.ellipse(v, tuple(int(q) for q in P(1.35, 2.0)), (int(0.5 * m / 4), int(0.36 * m / 4)), 25, 0, 360, 1.0, -1)
    v = cv2.GaussianBlur(v, (0, 0), 16); v = cv2.resize(v, (W, h)); v = seuil(v + (moyen - 0.5) * 1.1 + (bruit(h, W, (40, 700), 3, 10) - 0.5) * 0.6, 0.45, 0.8); c = melanger(c, c * np.array([0.60, 0.60, 0.56], np.float32), v * 0.62)
    # griffes jusqu'au fer
    g = np.zeros((h, W), np.float32)
    for (X, Y, lx, ly, n, ep) in ((-2.75, 2.95, 1.05, -1.2, 4, 0.032), (0.95, 2.35, 0.85, -0.8, 3, 0.024), (3.1, 3.0, -0.7, -1.25, 4, 0.03)):
        for k in range(n):
            t = np.linspace(0, 1, 40); q = [((X + k * 0.13 * (1 if lx < 0 else 0.8) + lx * u + 0.16 * np.sin(u * 2.5) + L / 2) * m, (H - (Y + 0.07 * k + ly * u * (0.86 + 0.1 * np.sin(k * 2.1)))) * m) for u in t]
            for i_, (p, s) in enumerate(zip(q, q[1:])): traits(g, [p, s], ep * m * np.sin(np.pi * (0.06 + 0.9 * i_ / 39)) ** 0.7)
    g0 = g.copy(); g = seuil(cv2.GaussianBlur(g, (0, 0), 3) + (fin - 0.5) * 0.5, 0.4, 0.62); gb = seuil(cv2.GaussianBlur(g0, (0, 0), 9) + (fin - 0.5) * 0.5, 0.16, 0.3) * (1 - g)
    c = melanger(c, c * 1.16, gb); c = melanger(c, np.zeros_like(c) + rvb("#3a2a20"), g * 0.93)
    # comptes de paris au charbon, en bas à gauche, et échelle d'eau à droite
    p = np.zeros((h, W), np.float32); r_ = np.random.default_rng(5)
    for li, (n, X0) in enumerate(((13, -3.98), (8, -3.95), (17, -3.98), (5, -3.9))):
        X = X0; Y = 1.72 - li * 0.2
        for k in range(n):
            if k % 5 == 4: a0, b0 = (X - 0.20, Y - 0.10), (X + 0.01, Y + 0.02)
            else: a0, b0 = (X + r_.normal(0, .004), Y + 0.02 + r_.normal(0, .006)), (X + r_.normal(0, .006), Y - 0.11 + r_.normal(0, .008))
            traits(p, [((q[0] + L / 2) * m, (H - q[1]) * m) for q in (a0, b0)], 0.011 * m); X += 0.045 if k % 5 != 4 else 0.055
    e0 = np.zeros((h, W), np.float32); X = 3.86
    for k in range(0, 36):
        Y = 0.1 * k + 0.1; w_ = 0.20 if k % 5 == 4 else 0.10; cv2.rectangle(e0, (int((X + L / 2 - w_) * m), int((H - Y - 0.022) * m)), (int((X + L / 2) * m), int((H - Y + 0.022) * m)), 1.0, -1)
        if k % 10 == 9: chiffre(e0, str((k + 1) // 10), (int((X + L / 2 - 0.47) * m), int((H - Y + 0.1) * m)), m)
    p = seuil(p * 0.8 + (fin - 0.5) * 0.9, 0.35, 0.7) * (1 - a); e0 = seuil(e0 * 0.9 + (fin * .5 + moyen * .5 - 0.5) * 1.1, 0.38, 0.62) * (1 - ecaille) * (1 - a * 0.7)
    c = melanger(c, np.zeros_like(c) + rvb("#262a27"), np.clip(p * 0.75 + e0 * 0.82, 0, 1))
    c *= (1 - 0.35 * np.exp(-dj / 0.05))[..., None]
    H_ = cv2.GaussianBlur((1 - ecaille) * 0.0022 - g * 0.006 + (chaux - 1) * 0.002 + a * bruit(h, W, 30, 3, 12) * 0.012 + (grand - 0.5) * 0.02, (0, 0), 1.2).astype(np.float32)
    n = relief(H_, m * 1.0)
    ru = 0.78 - 0.18 * ecaille - 0.25 * seuil(1.3 + onde[None] - y, 0, 0.5) * 0.8 - 0.2 * a; me = ecaille * 0.25
    poser("tole_chaulee", c, n, 1 - 0.45 * np.exp(-dj / 0.03) - 0.2 * g, ru, me)

def dalle(X=18.0, Z=13.7, W=4096):
    """Radier de grandes dalles : joints noirs, limon dans les creux, flaques, cercle des paris à la craie."""
    h = round(W * Z / X / 8) * 8; m = W / X; r = np.random.default_rng(21)
    H = np.zeros((h, W), np.float32); te = np.ones((h, W), np.float32); jo = np.full((h, W), 9.0, np.float32); z = 0
    while z < h:
        dz = int(r.uniform(0.5, 0.72) * m); x = -int(r.uniform(0, 1) * m)
        while x < W:
            dx = int(r.uniform(0.7, 1.35) * m); a, b, c_, d = max(x, 0), min(x + dx, W), z, min(z + dz, h)
            if b > a:
                gx, gz = r.normal(0, 0.004), r.normal(0, 0.004); yy, xx = np.mgrid[c_:d, a:b].astype(np.float32)
                H[c_:d, a:b] = r.normal(0, 0.005) + gx * (xx - x) / m + gz * (yy - z) / m; te[c_:d, a:b] = r.uniform(0.80, 1.18)
                jo[c_:d, a:b] = np.minimum(np.minimum(xx - x, x + dx - xx), np.minimum(yy - z, z + dz - yy)) / m
            x += dx
        z += dz
    fin = bruit(h, W, 40, 4, 31); moyen = bruit(h, W, 260, 5, 32); grand = bruit(h, W, 900, 4, 33)
    t = int(2.4 * m); roc = lire("worn_rock_natural_01", "couleur"); roc = np.tile(cv2.resize(pinceau(roc, 0.6), (t, t), interpolation=cv2.INTER_AREA), (h // t + 1, W // t + 1, 1))[:h, :W]; g = np.clip(lum(roc), 0.4, 1.7)
    rn = np.tile(cv2.resize(lire("worn_rock_natural_01", "relief"), (t, t), interpolation=cv2.INTER_AREA), (h // t + 1, W // t + 1, 1))[:h, :W]
    c = melanger(np.zeros((h, W, 3), np.float32) + rvb("#5d6459"), np.zeros((h, W, 3), np.float32) + rvb("#48524c"), seuil(moyen, 0.3, 0.7)) * (te * (0.55 + 0.45 * g))[..., None]
    joint = 1 - seuil(jo + (fin - 0.5) * 0.02, 0.008, 0.028); H = H - joint * 0.03 + (g - 1) * 0.006 + (grand - 0.5) * 0.03
    limon = seuil(moyen * 0.4 + (1 - grand) * 0.35 + 0.45 * np.exp(-jo / 0.07) + (fin - 0.5) * 0.35, 0.58, 0.95); c = melanger(c, np.zeros_like(c) + rvb("#3b382a"), limon * 0.6)
    c = melanger(c, np.zeros_like(c) + rvb("#0c120f"), joint * 0.85)
    zz = np.arange(h, dtype=np.float32)[:, None] / m - 7.2; xx = np.arange(W, dtype=np.float32)[None] / m - X / 2
    mousse = seuil(np.exp(-(zz + 7.2) / 1.1) * 0.8 + fin * 0.35 + 0.3 * np.exp(-jo / 0.04), 0.62, 0.95); c = melanger(c, np.zeros_like(c) + rvb("#1f2f1c"), np.broadcast_to(mousse, (h, W)) * 0.8)
    d = np.abs(np.sqrt((xx / 1.28) ** 2 + (zz * 1.75) ** 2) - 3.9); craie = np.exp(-(d / 0.03) ** 2) * seuil(moyen * 0.45 + fin * 0.55, 0.42, 0.62); c = melanger(c, np.zeros_like(c) + rvb("#b9b39d"), (craie * 0.5 * (1 - joint)).astype(np.float32))
    eau = seuil(-cv2.GaussianBlur(H, (0, 0), 2) + (0.5 - bruit(h, W, 1100, 3, 35)) * 0.075 + 0.006 * np.exp(-((zz + 0.2) / 2.4) ** 2), 0.012, 0.019); eau = np.broadcast_to(eau, (h, W)).astype(np.float32)
    hum = seuil(cv2.GaussianBlur(eau, (0, 0), 60) + (moyen - 0.5) * 0.25, 0.02, 0.5); c *= (1 - 0.34 * np.maximum(hum, eau))[..., None]
    n = ajouter(relief(cv2.GaussianBlur(H, (0, 0), 0.8), m), rn, 0.55); plat = np.zeros_like(n); plat[..., 0] = 1; n = melanger(n, plat, eau); n = (n / np.linalg.norm(n, axis=2, keepdims=True)).astype(np.float32)
    ru = (0.62 - 0.2 * hum + 0.12 * limon) * (1 - eau) + 0.04 * eau
    poser("dalle", c, n, 1 - 0.6 * joint * (1 - eau), ru, 0)
    cv2.imwrite(f"{F}/eau.png", (np.dstack([np.zeros_like(eau), ru, eau]) * 255).astype(np.uint8)[::2, ::2][: h // 8 * 4])

def ciel(W=2048):
    """Nuit verte de port : lueur basse, longs nuages au pinceau, lune voilée. Projection : u = angle, v = hauteur."""
    h = W // 2; y = np.linspace(1, 0, h, dtype=np.float32)[:, None] * np.ones((1, W), np.float32); x = np.ones((h, 1), np.float32) * np.linspace(0, 1, W, dtype=np.float32)
    c = melanger(np.zeros((h, W, 3), np.float32) + rvb("#3f6a5e"), np.zeros((h, W, 3), np.float32) + rvb("#14322f"), seuil(y, 0.0, 0.35)); c = melanger(c, np.zeros_like(c) + rvb("#0b1518"), seuil(y, 0.3, 0.9))
    n = bruit(h, W, (700, 90), 6, 71) * 0.6 + bruit(h, W, (260, 60), 5, 72) * 0.4; m = seuil(n, 0.46, 0.66) * seuil(y, 0.02, 0.2) * (1 - 0.6 * seuil(y, 0.6, 1)); c = melanger(c, c * 0.45 + rvb("#5d8574") * 0.42, m * 0.75)
    d = np.sqrt(((x - 0.60) * 2) ** 2 + (y - 0.36) ** 2); c = c + (np.exp(-(d / 0.10) ** 2) * 0.30 + np.exp(-d / 0.2) * 0.10)[..., None] * rvb("#cfe0c8"); c = melanger(c, np.zeros_like(c) + rvb("#f2e8d5"), seuil(-d, -0.021, -0.018) * (0.55 + 0.45 * (1 - m)))
    e = np.random.default_rng(3); 
    for _ in range(260): px, py = int(e.integers(0, W)), int(e.integers(0, h // 2)); c[py, px] += 0.35 * e.random() * (1 - m[py, px])
    poser("ciel", c, np.zeros_like(c) + [1, 0, 0], 1, 1, 0)

if __name__ == "__main__":
    qui = sys.argv[2:] 
    def fait(n): return not qui or n in qui
    if fait("simples"):
        simple("granit", "worn_rock_natural_01", ("#1d2a28", "#46544e", "#7d8478", "#a7a694"), 1.1, (0.45, 0.85))
        simple("paves", "cobblestone_floor_08", ("#0e1413", "#3c4843", "#6a7168", "#8d8d7e"), 1.0, (0.35, 0.8))
        simple("bois_noir", "dark_wooden_planks", ("#0b1010", "#232a25", "#474537", "#6b6450"), 1.0, (0.35, 0.8))
        simple("bois_use", "weathered_brown_planks", ("#1c1b17", "#4a4335", "#7d705a", "#a59a80"), 1.0, (0.55, 0.9))
        simple("bois_peint", "wood_peeling_paint_weathered", ("#0c1716", "#152522", "#1a2d29", "#223630", "#46503f"), 0.6, (0.4, 0.8))
        simple("coque", "wood_peeling_paint_weathered", ("#2a2a22", "#7a725a", "#b5a884", "#c9bc98", "#d2c6a4"), 0.9, (0.45, 0.8))
        simple("fer", "rusty_metal_05", ("#0c1113", "#1e2726", "#3d3a31", "#7a5236"), 1.1, (0.35, 0.8), 0.6)
        simple("chaux", "worn_rock_natural_01", ("#41463b", "#857b62", "#bfb190", "#d8ccac"), 1.1, (0.6, 0.9))
        simple("enduit", "worn_plaster_wall", ("#142422", "#28403c", "#3c564f", "#5b6f64"), 0.9, (0.7, 0.95))
        simple("tuile", "grey_roof_tiles_02", ("#0a1112", "#17272a", "#2b3c3c", "#47544f"), 1.0, (0.4, 0.8))
        simple("toile", "rough_linen", ("#5b5644", "#8a8268", "#b3a98b", "#d0c6a8"), 0.8, (0.8, 0.98), taille=512)
    if fait("porte"): porte()
    if fait("dalle"): dalle()
    if fait("ciel"): ciel()
