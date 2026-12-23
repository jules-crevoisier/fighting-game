"""Petites formes pour bâtir un décor en code. Repère du jeu : x à droite, y en haut, z vers la caméra ; Blender reçoit (x, -z, y)."""
import bpy, bmesh, math, random
from mathutils import Vector, Matrix, noise

alea = random.Random(7)

def B(x, y=None, z=None):
    if y is None:
        x, y, z = x
    return Vector((x, -z, y))

def objet(nom, me, mat=None, groupe=None):
    o = bpy.data.objects.new(nom, me)
    c = bpy.data.collections.get(groupe or "decor")
    if not c:
        c = bpy.data.collections.new(groupe or "decor")
        bpy.context.scene.collection.children.link(c)
    c.objects.link(o)
    if mat:
        me.materials.clear()
        me.materials.append(matiere(mat))
    return o

def matiere(nom):
    m = bpy.data.materials.get(nom)
    if not m:
        m = bpy.data.materials.new(nom)
        m.use_nodes = True
    return m

def T(t):
    return t if isinstance(t, tuple) else (t, t, t)

def verdir(o, bas=0.0, haut=1.1, couleur=(0.36, 0.52, 0.34), sombre=0.55, trouble=0.35):
    """Assombrit et verdit le pied d'un mur, comme une marque de marée."""
    me = o.data; c = me.color_attributes["teinte"].data
    for l in me.loops:
        p = me.vertices[l.vertex_index].co; h = (p.z + trouble * noise.noise(p * 1.3) - bas) / (haut - bas); k = max(0, min(1, 1 - h)); k = k * k * (3 - 2 * k); a = c[l.index].color
        c[l.index].color = tuple(a[i] * (1 - k + k * couleur[i] * (sombre + 0.45)) for i in range(3)) + (1,)

class Tas:
    """Accumule des formes dans un seul maillage. UV en mètres (projection par la face dominante)."""
    def __init__(s):
        s.b = bmesh.new()
        s.uv = s.b.loops.layers.uv.new("UVMap")
        s.teinte = s.b.loops.layers.float_color.new("teinte")
    def _finir(s, faces, m=None, teinte=1.0, decal=None):
        d = decal or (alea.random() * 7, alea.random() * 7)
        for f in faces:
            f.normal_update()
            n = f.normal
            for l in f.loops:
                p = l.vert.co
                if abs(n.z) > 0.7: u = (p.x, p.y)
                elif abs(n.x) > abs(n.y): u = (p.y, p.z)
                else: u = (p.x, p.z)
                l[s.uv].uv = (u[0] + d[0], u[1] + d[1])
                l[s.teinte] = (*T(teinte), 1)
    def boite(s, x0, x1, y0, y1, z0, z1, biseau=0.0, jeu=0.0, tour=None, teinte=1.0, segments=1, decal=None):
        r = bmesh.ops.create_cube(s.b, size=1)
        c = B((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)
        M = Matrix.Translation(c) @ (tour.to_4x4() if tour else Matrix()) @ Matrix.Diagonal((abs(x1 - x0), abs(z1 - z0), abs(y1 - y0), 1))
        bmesh.ops.transform(s.b, matrix=M, verts=r["verts"])
        if jeu:
            for v in r["verts"]:
                v.co += Vector([alea.uniform(-jeu, jeu) for _ in range(3)])
        faces = {f for v in r["verts"] for f in v.link_faces}
        if biseau:
            e = list({e for f in faces for e in f.edges})
            k = bmesh.ops.bevel(s.b, geom=e, offset=biseau, segments=segments, affect="EDGES", profile=0.6)
            faces = {f for v in k["verts"] for f in v.link_faces} | {f for f in faces if f.is_valid}
        s._finir(faces, teinte=teinte, decal=decal)
        return faces
    def loft(s, anneaux, ferme=True, bouts=True, teinte=1.0, uv=None):
        """anneaux : listes de points (repère du jeu) de même longueur."""
        A = [[s.b.verts.new(B(p)) for p in a] for a in anneaux]
        n = len(A[0]); fs = []; long = 0
        for i in range(len(A) - 1):
            pas = (A[i + 1][0].co - A[i][0].co).length
            tour = 0
            for k in range(n if ferme else n - 1):
                q = (A[i][k], A[i][(k + 1) % n], A[i + 1][(k + 1) % n], A[i + 1][k])
                l = (q[0].co - q[1].co).length
                try: f = s.b.faces.new(q)
                except ValueError: continue
                f.smooth = True
                for lo, (a, b) in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))):
                    lo[s.uv].uv = (tour + a * l, long + b * pas) if not uv else (uv * (tour + a * l), uv * (long + b * pas))
                    lo[s.teinte] = (*T(teinte), 1)
                tour += l
                fs.append(f)
            long += pas
        if bouts and ferme:
            for a in (A[0][::-1], A[-1]):
                try: f = s.b.faces.new(a); s._finir([f], teinte=teinte); fs.append(f)
                except ValueError: pass
        return A
    def tube(s, points, r, n=8, teinte=1.0, bouts=True):
        """Tube le long de points du jeu ; r : rayon ou liste."""
        P = [Vector(p) for p in points]; an = []; haut = None
        for i, p in enumerate(P):
            t = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized()
            if haut is None:
                haut = t.orthogonal().normalized()
            haut = (haut - t * haut.dot(t)).normalized(); c = t.cross(haut)
            R = r[i] if isinstance(r, (list, tuple)) else r
            an.append([p + (haut * math.cos(a) + c * math.sin(a)) * R for a in [2 * math.pi * k / n for k in range(n)]])
        return s.loft(an, teinte=teinte, bouts=bouts)
    def tour(s, c, profil, n=24, axe=(0, 1, 0), teinte=1.0):
        """Solide de révolution : profil = [(rayon, hauteur)…] autour de `axe` depuis c."""
        ax = Vector(axe).normalized(); u = ax.orthogonal().normalized(); v = ax.cross(u); c = Vector(c)
        return s.loft([[c + ax * h + (u * math.cos(a) + v * math.sin(a)) * max(r, 1e-4) for a in [2 * math.pi * k / n for k in range(n)]] for r, h in profil], teinte=teinte)
    def donner(s, nom, mat, groupe=None, lisse=None):
        bmesh.ops.recalc_face_normals(s.b, faces=s.b.faces)
        me = bpy.data.meshes.new(nom); s.b.to_mesh(me); s.b.free()
        o = objet(nom, me, mat, groupe)
        if lisse is not None:
            me.shade_smooth()
            me.set_sharp_from_angle(angle=math.radians(lisse))
        return o

def pivoter(o, p):
    """Déplace l'origine d'un objet au point p (repère du jeu) sans bouger ses sommets : il se balance autour de ce point."""
    v = o.matrix_world.inverted() @ B(p); o.data.transform(Matrix.Translation(-v)); o.matrix_world = o.matrix_world @ Matrix.Translation(v); return o

def chainette(a, b, creux, n=16):
    """Points d'un câble pendu entre a et b."""
    a, b = Vector(a), Vector(b)
    return [a.lerp(b, i / n) - Vector((0, creux * (1 - (2 * i / n - 1) ** 2), 0)) for i in range(n + 1)]

def mur_pierres(t, a, b, y0, y1, ep=0.5, assise=0.42, longueur=(0.7, 1.35), jeu=0.012, biseau=0.028, saillie=0.03, dedans=1):
    """Mur en vraies pierres de taille entre a=(x,z) et b=(x,z). La face vue est du côté gauche de a vers b (dedans=1)."""
    ax, az = a; bx, bz = b
    L = math.hypot(bx - ax, bz - az); ux, uz = (bx - ax) / L, (bz - az) / L; nx, nz = uz * dedans, -ux * dedans
    n = max(1, round((y1 - y0) / assise)); h = (y1 - y0) / n
    ang = math.atan2(-uz, ux)
    for i in range(n):
        s = -alea.uniform(0, 0.5)
        while s < L:
            l = alea.uniform(*longueur); s0, s1 = max(s, 0), min(s + l, L)
            if L - s1 < 0.25: s1 = L
            if s1 - s0 > 0.05:
                m = (s0 + s1) / 2; sa = alea.uniform(-saillie, saillie * 0.4)
                cx, cz = ax + ux * m - nx * (ep / 2 - sa), az + uz * m - nz * (ep / 2 - sa)
                w = s1 - s0 - 0.012
                t.boite(cx - w / 2, cx + w / 2, y0 + i * h + 0.005, y0 + (i + 1) * h - 0.005, cz - ep / 2, cz + ep / 2, biseau, jeu, Matrix.Rotation(ang, 3, "Z"), teinte=alea.uniform(0.82, 1.12), segments=2)
            s += l
            if s1 == L: break
