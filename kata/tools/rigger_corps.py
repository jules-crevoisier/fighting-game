"""Kata : rigge un personnage complet (vraies mains, cheveux) livré en pose en A, et le rend en pose en T.
   python3 kata/tools/rigger_corps.py kata/rigs/bagarreuse.json maillage.glb sortie.glb [--pose-a]

 - le maillage n'est pas retouché : mêmes sommets, même ordre, mêmes UV et matériaux ;
 - articulations du .json (repère Blender : x = gauche du personnage, y = arrière, z = haut), coude, poignet,
   genou et cheville recentrés dans la section du membre ;
 - doigts trouvés sur le maillage : là où la main se sépare en doigts, chaque doigt reçoit sa chaîne de trois os
   le long de sa propre ligne, et ses sommets ne dépendent que de sa chaîne ;
 - poids du corps par diffusion de chaleur sur une copie soudée, lissés, puis os de torsion (trois par bras,
   avant-bras et cuisse) ;
 - chaîne de cheveux (Queue1…) laissée au moteur, qui la pilote ;
 - enfin bras levés à l'horizontale, jambes à la verticale, doigts dépliés : c'est la pose de repos qu'attend Kata.
   Avec --pose-a, on s'arrête avant, pour contrôler les poids sur la pose d'origine."""
import sys, json
import bpy, bmesh
import numpy as np
from mathutils import Vector, Matrix, kdtree

args = [a for a in sys.argv if not a.startswith('--')]
cfg_file, src, dst = args[-3:]
POSE_A = '--pose-a' in sys.argv
C = json.load(open(cfg_file))
PRE = 'mixamorig:'
DOIGTS = ['Index', 'Middle', 'Ring', 'Pinky']
unit = lambda v: v / np.linalg.norm(v)

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
PARTIES = C.get('parties')       # corps livré en plusieurs objets (Corps, Gant_G, Tete, Cire…) : { chaleur: [...], tete: [...], yeux: {...}, tissu: [...] }
if PARTIES:
    objs = sorted((o for o in bpy.data.objects if o.type == 'MESH'), key=lambda o: (o.name != 'Corps', o.name))
    NOMS = [o.name for o in objs]
    for o in objs:
        bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
        bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        g = o.vertex_groups.new(name='obj:' + o.name); g.add(list(range(len(o.data.vertices))), 1., 'REPLACE')
        if o.name in PARTIES.get('tissu', []):          # marque lue par Kata : cette matière est une étoffe libre, pas un volume du corps
            for m_ in o.data.materials:
                if m_: m_['kata_tissu'] = 1
    body = objs[0]
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = body
    bpy.ops.object.join()
    for m_ in bpy.data.materials:          # vêtement ample taillé dans le corps (short flottant) : Kata ne le compte pas dans le volume du membre
        if m_.name in PARTIES.get('matieres_amples', []): m_['kata_tissu'] = 1
    part = np.full(len(body.data.vertices), -1)
    gi = {g.index: NOMS.index(g.name[4:]) for g in body.vertex_groups if g.name.startswith('obj:')}
    for v in body.data.vertices:
        for g in v.groups:
            if g.group in gi: part[v.index] = gi[g.group]
    for g in [g for g in body.vertex_groups]: body.vertex_groups.remove(g)
    print('objets réunis :', {nm: int((part == k).sum()) for k, nm in enumerate(NOMS)})
else:
    body = next(o for o in bpy.data.objects if o.type == 'MESH')
    bpy.ops.object.select_all(action='DESELECT'); body.select_set(True); bpy.context.view_layer.objects.active = body
    bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    part = np.zeros(len(body.data.vertices), int); NOMS = ['Corps']
for o in list(bpy.data.objects):
    if o is not body: bpy.data.objects.remove(o)
body.name = C['nom']
n = len(body.data.vertices)
P = np.array([v.co[:] for v in body.data.vertices])
E = np.array([e.vertices[:] for e in body.data.edges])
# sommets soudés par position (le fichier les dédouble le long des coutures de texture), jamais d'un objet à l'autre
_, inv = np.unique(np.c_[np.round(P, 5), part], axis=0, return_inverse=True)
inv = inv.ravel(); nw = inv.max() + 1
Pw = np.zeros((nw, 3)); Pw[inv] = P
partw = np.zeros(nw, int); partw[inv] = part
de = lambda *noms: np.isin(partw, [NOMS.index(x) for x in noms if x in NOMS])      # sommets soudés de ces objets
chair = de(*PARTIES['chaleur']) if PARTIES else np.ones(nw, bool)                # ce que la chaleur des os pèse : corps et gants
Pc = Pw[chair]
Ew = np.unique(np.sort(inv[E], axis=1), axis=0); Ew = Ew[Ew[:, 0] != Ew[:, 1]]

def composantes(mask):
    """Composantes connexes des sommets soudés retenus, de la plus grande à la plus petite."""
    par = np.arange(nw)
    def f(a):
        while par[a] != a: par[a] = par[par[a]]; a = par[a]
        return a
    for a, b in Ew[mask[Ew[:, 0]] & mask[Ew[:, 1]]]: par[f(a)] = f(b)
    groups = {}
    for i in np.nonzero(mask)[0]: groups.setdefault(f(i), []).append(i)
    return sorted((np.array(g) for g in groups.values()), key=len, reverse=True)

J = {k: np.array(v, float) for k, v in C['os'].items()}
for k in [k for k in J if k.startswith('Left')]:
    if 'Right' + k[4:] not in J: J['Right' + k[4:]] = J[k] * [-1, 1, 1]

def centre(a, b, t, rayon):
    """Centre de la section du membre a→b à la fraction t (milieu de la boîte englobante de la tranche)."""
    ax = b - a; L = np.linalg.norm(ax); ax /= L
    s = (Pc - a) @ ax; r = np.linalg.norm((Pc - a) - np.outer(s, ax), axis=1)
    m = (np.abs(s - t * L) < .012) & (r < rayon)
    if m.sum() < 8: return a + ax * t * L
    u = unit(np.cross(ax, [0, 0, 1]) if abs(ax[2]) < .9 else np.cross(ax, [1, 0, 0])); v = np.cross(ax, u)
    d = Pc[m] - (a + ax * t * L)
    return a + ax * t * L + u * (np.min(d @ u) + np.max(d @ u)) / 2 + v * (np.min(d @ v) + np.max(d @ v)) / 2

doigt_de = np.full(nw, -1); abscisse = np.zeros(nw); chaines = {}
for S, sg in (('Left', 1), ('Right', -1)):
    for (a, b, c), ray in ((('Arm', 'ForeArm', 'Hand'), C.get('rayon_bras', .06)), (('UpLeg', 'Leg', 'Foot'), C.get('rayon_jambe', .11))):
        if C.get('recentrer', True):
            A, B, Cc = J[S + a], J[S + b], J[S + c]
            J[S + b] = centre(A, B, 1, ray); J[S + c] = centre(B, Cc, 1, ray * (.75 if c == 'Hand' else 1))
    # ------------------------------------------------------------ main : axe, paume, doigts
    w, el = J[S + 'Hand'], J[S + 'ForeArm']
    ax = unit(w - el)
    if not C.get('doigts', True):
        # Gant de boxe, poing fermé : pas de doigts à plier. Kata a tout de même besoin des os de la main pour orienter la
        # paume ; on les pose dans le gant, sans leur donner de sommets.
        loin = Pc[(np.linalg.norm(Pc - w, axis=1) < C.get('poing_rayon', .3)) & (Pc[:, 0] * sg > 0) & ((Pc - w) @ ax > .02)]
        axm = unit(loin.mean(0) - w) if len(loin) > 20 else ax
        lat = unit(np.cross(axm, np.cross([0, -1, 0], axm)))      # vers le pouce : l'avant du personnage, bras le long du corps
        Lm = C.get('poing_long', .16)
        for k, f in enumerate(DOIGTS):
            for q, d_ in enumerate((.5, .75, .9, 1.)): J[f'{S}Hand{f}{q + 1}'] = w + axm * Lm * d_ + lat * (.03 - .02 * k)
        for q, (d_, l_) in enumerate(((.12, .03), (.32, .05), (.5, .055), (.65, .06))): J[f'{S}HandThumb{q + 1}'] = w + axm * Lm * d_ + lat * l_
        continue
    s = (Pw - w) @ ax; r = np.linalg.norm((Pw - w) - np.outer(s, ax), axis=1)
    main = (s > -.02) & (r < .17) & (Pw[:, 0] * sg > 0) & chair
    # la main pend contre la cuisse : on ne garde que ce qui tient au poignet
    pres = (s > -.01) & (s < .03) & (r < C.get('rayon_poignet', .03))
    garde = np.zeros(nw, bool)
    for c in composantes(main):
        if pres[c].any(): garde[c] = True
    main = garde
    if C.get('axe_main') == 'auto':
        # Main cassée par rapport à l'avant-bras : on remonte la main le long de son propre axe (du poignet vers le bout
        # des doigts), sinon les coupes traversent les doigts en biais et le bas d'un doigt reste collé à la paume.
        loin = Pw[main][np.argsort(s[main])[-max(20, int(main.sum() * .08)):]].mean(0)
        ax = unit(loin - w)
        s = (Pw - w) @ ax; r = np.linalg.norm((Pw - w) - np.outer(s, ax), axis=1)
    long_main = s[main].max()
    # On remonte la main du poignet vers le bout des doigts : chaque fois qu'un morceau se sépare en deux, ses
    # parties naissent à cette hauteur. Un doigt est un morceau qui ne se sépare plus ; le pouce naît le premier.
    vivants = [(0., np.nonzero(main)[0])]; feuilles = []
    for cut in np.arange(.2, .9, .015) * long_main:
        suite = []
        for naissance, c in vivants:
            m = np.zeros(nw, bool); m[c] = True
            subs = [x for x in composantes(m & (s > cut)) if len(x) > 6 and s[x].max() - cut > .08 * long_main]
            if len(subs) >= 2: suite += [(cut, x) for x in subs]
            elif len(subs) == 1: suite.append((naissance, c))
            else: feuilles.append((naissance, c))
        vivants = suite
    feuilles += vivants
    feuilles = [(b, c[s[c] > b]) for b, c in feuilles if b > 0]
    feuilles = sorted(feuilles, key=lambda f: -len(f[1]))[:5]
    if len(feuilles) < 5: raise SystemExit(f'main {S} : {len(feuilles)} doigts séparés sur le maillage, il en faut 5')
    feuilles.sort(key=lambda f: f[0])
    pouce = feuilles[0]; fingers = [c for _, c in feuilles[1:]]; cut = feuilles[-1][0]
    # ordre des doigts : de l'index (côté pouce) à l'auriculaire
    cp = Pw[pouce[1]].mean(0)
    lat = unit(np.cross(ax, np.cross(cp - w, ax)))            # du poignet vers le pouce, perpendiculaire à l'axe
    fingers.sort(key=lambda c: -(Pw[c].mean(0) - w) @ lat)
    # Gant à doigts coupés : le bout nu du pouce est un morceau à part, et lui seul était pris pour le pouce. Si le
    # pouce trouvé est bien plus petit que les doigts, on prend tout ce qui dépasse du bord de la main côté pouce.
    if len(pouce[1]) < .4 * np.mean([len(c) for c in fingers]):
        dl = (Pw - w) @ lat; pris = np.zeros(nw, bool)
        for c in fingers: pris[c] = True
        bord = dl[fingers[0]].max()
        cand = main & ~pris & (dl > bord + C.get('pouce_marge', .004))
        gros = max(composantes(cand), key=len) if cand.any() else pouce[1]
        tout = np.zeros(nw, bool); tout[gros] = True; tout[pouce[1]] = True
        print(f'main {S} : pouce repris par le bord de la main, {len(pouce[1])} → {int(tout.sum())} sommets')
        pouce = (pouce[0], np.nonzero(tout)[0])
    def ligne(c, depart):
        """Ligne médiane d'un doigt : centres de tranches le long de son axe principal."""
        pts = Pw[c]; m0 = pts.mean(0)
        d = np.linalg.svd(pts - m0)[2][0]
        if d @ ax < 0: d = -d
        t = (pts - m0) @ d; ks = np.linspace(t.min(), t.max(), 9)
        mid = [pts[(t >= ks[i]) & (t <= ks[i + 1])].mean(0) for i in range(8) if ((t >= ks[i]) & (t <= ks[i + 1])).any()]
        tip = pts[np.argmax(t)]
        return np.array(mid + [mid[-1] + d * ((tip - mid[-1]) @ d)])
    def sur(line, dist):
        """Point à la distance `dist` du début de la ligne (prolongée en ligne droite avant le début)."""
        seg = np.linalg.norm(np.diff(line, axis=0), axis=1); cum = np.concatenate([[0], np.cumsum(seg)])
        if dist <= 0: return line[0] + unit(line[0] - w) * dist      # avant la base du doigt : le long du métacarpe, vers le poignet
        i = min(np.searchsorted(cum, dist) - 1, len(seg) - 1); i = max(i, 0)
        return line[i] + (line[i + 1] - line[i]) * (dist - cum[i]) / seg[i]
    def pose_chaine(nom, comp, parts, visible):
        """`visible` : part du doigt (de sa base à son bout) qui dépasse de la paume."""
        line = ligne(comp, None)
        lv = np.linalg.norm(np.diff(line, axis=0), axis=1).sum(); tot = lv / visible; back = tot - lv
        cum = np.concatenate([[0], np.cumsum(parts)]) * tot
        pts = [sur(line, d - back) for d in cum]
        for q in range(4): J[f'{S}Hand{nom}{q + 1}'] = pts[q]
        chaines[S + nom] = (comp, line, back, cum)
        # abscisse de chaque sommet du doigt le long de sa ligne, depuis la base du doigt
        seg = np.diff(line, axis=0); sl = np.linalg.norm(seg, axis=1); c0 = np.concatenate([[0], np.cumsum(sl)])
        for i in comp:
            k = np.clip(((Pw[i] - line[:-1]) * seg).sum(1) / sl ** 2, 0, 1)
            d = np.linalg.norm(Pw[i] - (line[:-1] + seg * k[:, None]), axis=1); j = np.argmin(d)
            abscisse[i] = back + c0[j] + k[j] * sl[j]
        doigt_de[comp] = len(chaines) - 1
    for nom, comp in zip(DOIGTS, fingers): pose_chaine(nom, comp, C.get('phalanges', [.45, .27, .28]), C.get('doigt_visible', .68))
    # pouce : sa partie libre est la dernière phalange et la moitié de la précédente ; sa base est près du poignet
    comp = pouce[1]; line = ligne(comp, None); lv = np.linalg.norm(np.diff(line, axis=0), axis=1).sum()
    # L'articulation à la base du pouce libre est juste sous la palmure, sur le bord de la main : pas plus loin dans
    # la paume, sinon elle tombe là où se replie le bout de l'index et le pouce traverse les doigts du poing fermé.
    cote = lambda v: v.get(S, v.get('defaut', 0)) if isinstance(v, dict) else v   # réglage par main : {"Left": .., "Right": ..}
    pb = cote(C.get('pouce_base', .15)); base = sur(line, -pb * lv)
    J[S + 'HandThumb1'] = w + (base - w) * .35 + lat * .012
    # Pouce très écarté de la paume (gros gant) : sa racine recule dans son propre prolongement, sinon le premier os part
    # de travers et le pouce se replie sous la main.
    pa = cote(C.get('pouce_aligne', 0))
    if pa: J[S + 'HandThumb1'] = (1 - pa) * J[S + 'HandThumb1'] + pa * (base - unit(line[min(2, len(line) - 1)] - line[0]) * .8 * lv)
    J[S + 'HandThumb2'] = base; J[S + 'HandThumb3'] = sur(line, .5 * lv); J[S + 'HandThumb4'] = line[-1]
    chaines[S + 'Thumb'] = (comp, line, pb * lv, np.array([-np.linalg.norm(base - J[S + 'HandThumb1']), 0, (pb + .5) * lv, (pb + 1) * lv]) + 0)
    seg = np.diff(line, axis=0); sl = np.linalg.norm(seg, axis=1); c0 = np.concatenate([[0], np.cumsum(sl)])
    for i in comp:
        k = np.clip(((Pw[i] - line[:-1]) * seg).sum(1) / sl ** 2, 0, 1)
        d = np.linalg.norm(Pw[i] - (line[:-1] + seg * k[:, None]), axis=1); j = np.argmin(d)
        abscisse[i] = .55 * lv + c0[j] + k[j] * sl[j]
    doigt_de[comp] = len(chaines) - 1
    if '--dump' in sys.argv: np.savez(f'/tmp/main-{S}.npz', P=Pw[main], d=doigt_de[main], w=w, ax=ax, lat=lat, line=line, J=np.array([J[S + 'HandThumb' + q] for q in '1234']), F=np.array([J[S + 'Hand' + f + q] for f in DOIGTS for q in '1234']))
    # Ongles, plis et petits morceaux détachés : ce qui touche un doigt sans lui être relié le suit quand même.
    debut = len(chaines) - 5
    for _ in range(4):
        pris = np.nonzero(doigt_de >= debut)[0]
        kd = kdtree.KDTree(len(pris))
        for i in pris: kd.insert(Pw[i], int(i))
        kd.balance()
        volume = (r < .17 * max(1, long_main / .17)) & (Pw[:, 0] * sg > 0) & (s > cut) if C.get('doigt_colle', 0) else np.zeros(nw, bool)   # morceaux non reliés au poignet
        for i in np.nonzero((main | volume) & (doigt_de < 0) & (s > pouce[0]))[0]:
            _, j, d = kd.find(Pw[i])
            if d < .006 or (d < C.get('doigt_colle', 0) and s[i] > cut): doigt_de[i] = doigt_de[j]; abscisse[i] = abscisse[j]   # doigt_colle : gants à doigts coupés, le bout nu est un morceau à part
    if C.get('doigt_colle', 0): print(f'main {S} : volume {int(volume.sum())}, hors main {int((volume & ~main).sum())}, restés sans doigt {int((volume & (doigt_de < 0)).sum())}')
    for k, nom in enumerate(DOIGTS + ['Thumb']):
        c0, line, back, cum = chaines[S + nom]; chaines[S + nom] = (np.nonzero(doigt_de == debut + k)[0], line, back, cum)
    print(f'main {S} : longueur {long_main:.3f}, doigts séparés à {cut:.3f}, pouce à {pouce[0]:.3f}, sommets par doigt', [len(c) for c in fingers], len(comp))

# ---------------------------------------------------------------- squelette
PARENT = {'Spine': 'Hips', 'Spine1': 'Spine', 'Spine2': 'Spine1', 'Neck': 'Spine2', 'Head': 'Neck', 'HeadTop_End': 'Head'}
for k in J:
    if k.startswith('Oeil'): PARENT[k] = 'Head'          # un os par œil, au centre du globe : le moteur fait tourner le regard
queue = sorted(k for k in J if k.startswith('Queue'))
for i, k in enumerate(queue): PARENT[k] = 'Head' if i == 0 else queue[i - 1]
# Autres chaînes souples pilotées par le moteur (pans de ceinture, tresses…) : { préfixe: { parent, zone } } dans le .json.
CHAINES = C.get('chaines', {})
chaine_os = {}
for pre_, ch_ in CHAINES.items():
    ks = sorted(k for k in J if k.startswith(pre_) and k[len(pre_):len(pre_) + 1].isdigit()); chaine_os[pre_] = ks
    for i, k in enumerate(ks): PARENT[k] = ch_['parent'] if i == 0 else ks[i - 1]
for S in ('Left', 'Right'):
    PARENT.update({S + 'Shoulder': 'Spine2', S + 'Arm': S + 'Shoulder', S + 'ForeArm': S + 'Arm', S + 'Hand': S + 'ForeArm',
                   S + 'UpLeg': 'Hips', S + 'Leg': S + 'UpLeg', S + 'Foot': S + 'Leg', S + 'ToeBase': S + 'Foot', S + 'Toe_End': S + 'ToeBase'})
    for f in DOIGTS + ['Thumb']:
        for q in (1, 2, 3, 4): PARENT[f'{S}Hand{f}{q}'] = S + 'Hand' if q == 1 else f'{S}Hand{f}{q - 1}'
    for seg, nxt in (('Arm', 'ForeArm'), ('ForeArm', 'Hand'), ('UpLeg', 'Leg')):
        for q in (1, 2, 3):
            PARENT[f'{S}{seg}Twist{q}'] = S + seg
            t = (q - 1) / 3 if seg != 'ForeArm' else q / 3
            J[f'{S}{seg}Twist{q}'] = J[S + seg] + (J[S + nxt] - J[S + seg]) * min(t, .9)
V = lambda k: Vector(J[k])
arm = bpy.data.objects.new('Armature', bpy.data.armatures.new('Armature')); bpy.context.scene.collection.objects.link(arm)
bpy.ops.object.select_all(action='DESELECT'); arm.select_set(True); bpy.context.view_layer.objects.active = arm
bpy.ops.object.mode_set(mode='EDIT')
order, todo = ['Hips'], [k for k in J if k != 'Hips']
while todo:
    for k in list(todo):
        if PARENT[k] in order: order.append(k); todo.remove(k)
kids = {}
for k in order[1:]: kids.setdefault(PARENT[k], []).append(k)
SUITE = {'Hips': 'Spine', 'Spine2': 'Neck', 'Head': 'HeadTop_End', 'LeftHand': 'LeftHandMiddle1', 'RightHand': 'RightHandMiddle1'}
for k in order:
    b = arm.data.edit_bones.new(PRE + k); b.head = V(k)
    main_kid = SUITE.get(k) or next((c for c in kids.get(k, []) if 'Twist' not in c), None)
    d = (V(main_kid) - V(k)) if main_kid else (V(k) - V(PARENT[k])) if k in PARENT else Vector((0, 0, .1))
    if 'Twist' in k:
        p = PARENT[k]; d = V(p.replace('UpLeg', 'Leg') if 'UpLeg' in p else p.replace('ForeArm', 'Hand') if 'ForeArm' in p else p.replace('Arm', 'ForeArm')) - V(p)
    b.tail = V(k) + d.normalized() * (.05 if 'Twist' in k or not main_kid else max(.012, d.length))
    if k in PARENT: b.parent = arm.data.edit_bones[PRE + PARENT[k]]
bpy.ops.object.mode_set(mode='OBJECT')

# ---------------------------------------------------------------- poids : chaleur sur une copie soudée, sans doigts ni torsion
me = bpy.data.meshes.new('soude')
keep = np.unique(inv[np.array([p.vertices[:] for p in body.data.polygons if len(p.vertices) == 3])], axis=0)
keep = keep[(keep[:, 0] != keep[:, 1]) & (keep[:, 1] != keep[:, 2]) & (keep[:, 0] != keep[:, 2])]
tous = keep.copy()          # toutes les faces soudées : sert à lisser les poids des tissus le long de leur propre maillage
keep = keep[chair[keep[:, 0]]]          # tête, yeux, cheveux et tissus ne sont pas pesés par la chaleur : ils reprennent plus bas le poids de la chair la plus proche
ich = np.nonzero(chair)[0]; vers = np.full(nw, -1); vers[ich] = np.arange(len(ich))      # la copie ne contient que la chair
me.from_pydata(Pw[ich].tolist(), [], vers[keep].tolist()); me.update()
tmp = bpy.data.objects.new('soude', me); bpy.context.scene.collection.objects.link(tmp)
for b in arm.data.bones: b.use_deform = not any(s in b.name for s in ('Hand', 'Twist', '_End', 'Oeil')) or b.name.endswith('Hand')
for b in arm.data.bones:          # les chaînes à zone sont pesées à la main plus bas : elles ne prennent rien à la chaleur des os
    if any(b.name == PRE + k for ks in chaine_os.values() for k in ks): b.use_deform = False
VOXEL = C.get('voxel', 0)      # corps fait de plusieurs coques qui se chevauchent : la chaleur échoue. On pèse une enveloppe refaite en voxels, puis chaque sommet reprend le poids de l'enveloppe.
if VOXEL:
    bpy.ops.object.select_all(action='DESELECT'); tmp.select_set(True); bpy.context.view_layer.objects.active = tmp
    so = tmp.modifiers.new('epais', 'SOLIDIFY'); so.thickness = VOXEL * 1.6; so.offset = 0          # les coques ouvertes (short, débardeur, gant) disparaîtraient des voxels
    bpy.ops.object.modifier_apply(modifier='epais')
    rm = tmp.modifiers.new('enveloppe', 'REMESH'); rm.mode = 'VOXEL'; rm.voxel_size = VOXEL; rm.adaptivity = 0
    bpy.ops.object.modifier_apply(modifier='enveloppe')
    print(f'enveloppe en voxels de {VOXEL * 1000:.0f} mm : {len(tmp.data.vertices)} sommets')
bpy.ops.object.select_all(action='DESELECT'); tmp.select_set(True); arm.select_set(True); bpy.context.view_layer.objects.active = arm
bpy.ops.object.parent_set(type='ARMATURE_AUTO')
if not tmp.vertex_groups or not any(v.groups for v in tmp.data.vertices): raise SystemExit('poids automatiques impossibles sur ce maillage')
bpy.ops.object.select_all(action='DESELECT'); tmp.select_set(True); bpy.context.view_layer.objects.active = tmp
bpy.ops.object.mode_set(mode='WEIGHT_PAINT')
bpy.ops.object.vertex_group_smooth(group_select_mode='ALL', factor=.5, repeat=C.get('lissage', 2))
bpy.ops.object.mode_set(mode='OBJECT')
names = [g.name for g in tmp.vertex_groups]
Wt = np.zeros((nw, len(names)))
if VOXEL:
    We = np.zeros((len(tmp.data.vertices), len(names))); Pe = np.array([v.co[:] for v in tmp.data.vertices])
    for v in tmp.data.vertices:
        for g in v.groups: We[v.index, g.group] = g.weight
    bon = np.nonzero(We.sum(1) > 1e-6)[0]; ke = kdtree.KDTree(len(bon))
    for i in bon: ke.insert(Pe[i], int(i))
    ke.balance()
    for i in ich:
        acc = np.zeros(len(names)); tot = 0.
        for _, j, d in ke.find_n(Pw[i], 8): w_ = 1 / (d + VOXEL * .5) ** 2; acc += w_ * We[j]; tot += w_
        Wt[i] = acc / tot
else:
    for v in tmp.data.vertices:
        for g in v.groups: Wt[ich[v.index], g.group] = g.weight
sans = Wt.sum(1) < 1e-6
if VOXEL and C.get('lissage_chair', 8):      # l'enveloppe a deux parois sur les coques minces : on lisse ensuite le long du vrai maillage
    ar = np.unique(np.sort(np.vstack([tous[:, [0, 1]], tous[:, [1, 2]], tous[:, [0, 2]]]), axis=1), axis=0)
    ar = ar[chair[ar[:, 0]] & chair[ar[:, 1]]]; deg = np.zeros(nw); np.add.at(deg, ar[:, 0], 1); np.add.at(deg, ar[:, 1], 1)
    for _ in range(C.get('lissage_chair', 8)):
        som = np.zeros_like(Wt); np.add.at(som, ar[:, 0], Wt[ar[:, 1]]); np.add.at(som, ar[:, 1], Wt[ar[:, 0]])
        m_ = chair & (deg > 0); Wt[m_] = .5 * Wt[m_] + .5 * som[m_] / deg[m_][:, None]
if sans.any():      # sommets isolés que la chaleur n'a pas atteints : poids du sommet pesé le plus proche
    ok = np.nonzero(~sans & chair)[0]; kd = kdtree.KDTree(len(ok))
    for i in ok: kd.insert(Pw[i], int(i))
    kd.balance()
    for i in np.nonzero(sans)[0]:      # mélange des 8 plus proches : un seul voisin donnait des poids en dents de scie sur les tissus
        acc = np.zeros(Wt.shape[1]); tot = 0.
        for _, j, d in kd.find_n(Pw[i], 8): w_ = 1 / (d + .003) ** 2; acc += w_ * Wt[j]; tot += w_
        Wt[i] = acc / tot
    print(f'{int(sans.sum())} sommets sans poids, repris sur leur voisin')
bpy.data.objects.remove(tmp)
col = lambda k: names.index(PRE + k)
def ensure(k):
    global Wt
    if PRE + k not in names: names.append(PRE + k); Wt = np.hstack([Wt, np.zeros((nw, 1))])
    return names.index(PRE + k)
ramp = lambda x, a, b: np.clip((x - a) / (b - a), 0, 1)
lisse = lambda x: x * x * (3 - 2 * x)
Wt /= Wt.sum(1, keepdims=True)
# Cheveux : la chaîne ne tient que la mèche ; tout ce qui est ailleurs et qu'elle aurait attrapé revient à la tête.
R = C.get('rigide', {})
queue_d = [k for k in queue if not k.endswith('_End')]
if queue_d:
    qc = [col(k) for k in queue_d]; hc = col('Head')
    zone = R.get('queue')          # [x min, x max, y min, z min] : boîte où la mèche pend
    if zone:
        hors = ~((Pw[:, 0] > zone[0]) & (Pw[:, 0] < zone[1]) & (Pw[:, 1] > zone[2]) & (Pw[:, 2] > zone[3]))
        back = Wt[:, qc].sum(1) * hors
        for c in qc: Wt[hors, c] = 0
        Wt[:, hc] += back
def sur_chaine(masque, os_):
    """Donne entièrement les sommets du masque à la chaîne, selon leur place le long d'elle, avec un fondu aux articulations."""
    global Wt
    pts = np.array([J[k] for k in os_]); qc = [ensure(k) for k in os_ if not k.endswith('_End')]
    for i in np.nonzero(masque)[0]:
        best = None
        for s_ in range(len(pts) - 1):
            a_, b_ = pts[s_], pts[s_ + 1]; u = float(np.clip(np.dot(Pw[i] - a_, b_ - a_) / np.dot(b_ - a_, b_ - a_), 0, 1)); d_ = np.linalg.norm(Pw[i] - (a_ + (b_ - a_) * u))
            if best is None or d_ < best[0]: best = (d_, s_, u)
        _, s_, u = best
        Wt[i] = 0
        if s_ + 1 < len(qc) and u > .5: Wt[i, qc[s_]] = 1.5 - u; Wt[i, qc[s_ + 1]] = u - .5        # fondu autour de chaque articulation
        elif s_ > 0 and u < .5: Wt[i, qc[s_]] = .5 + u; Wt[i, qc[s_ - 1]] = .5 - u
        else: Wt[i, qc[s_]] = 1
# Un bras ne tire que ce qui l'entoure : gant ou avant-bras collés au ventre dans la pose livrée ne doivent rien prendre au tronc.
def loin_de(a_, b_, R_):
    L_ = b_ - a_; u = np.clip(((Pw - a_) @ L_) / (L_ @ L_), 0, 1); d_ = np.linalg.norm(Pw - (a_ + u[:, None] * L_), axis=1)
    return ramp(d_, R_, R_ * 1.35)
RB = C.get('portee_bras', 0)
if RB:
    for S in ('Left', 'Right'):
        bout = J[S + 'Hand'] + (J[S + 'Hand'] - J[S + 'ForeArm']) / np.linalg.norm(J[S + 'Hand'] - J[S + 'ForeArm']) * C.get('poing_long', .1) * 1.6
        for cols, f_ in (([k for k, nm in enumerate(names) if nm.startswith(PRE + S + 'Arm')], loin_de(J[S + 'Arm'], J[S + 'ForeArm'], RB)),
                         ([k for k, nm in enumerate(names) if nm.startswith(PRE + S + 'ForeArm') or nm.startswith(PRE + S + 'Hand')], loin_de(J[S + 'ForeArm'], bout, RB))):
            pris = Wt[:, cols].sum(1) * f_; Wt[:, cols] *= (1 - f_)[:, None]
            reste = Wt.sum(1); vide = reste < 1e-4; Wt[vide, col('Spine2')] = 1; Wt /= Wt.sum(1, keepdims=True)
# Chaque os reste chez lui : la tête et le cou ne descendent pas dans le tronc, une jambe ne prend rien de l'autre côté,
# pied et orteils ne montent pas au-dessus du mollet. Ce qui est retiré se répartit sur les os restants du sommet.
def retire(cols, f_):
    global Wt
    Wt[:, cols] *= (1 - f_)[:, None]; vide = Wt.sum(1) < 1e-4; Wt[vide, col('Hips')] = 1; Wt /= Wt.sum(1, keepdims=True)
if PARTIES:
    retire([k for k, nm in enumerate(names) if nm in (PRE + 'Head', PRE + 'Neck')], ramp(J['Neck'][2] - Pw[:, 2], .06, .14))
    for S, sg in (('Left', 1), ('Right', -1)):
        retire([k for k, nm in enumerate(names) if nm.startswith(PRE + S) and any(x in nm for x in ('Leg', 'Foot', 'Toe'))], ramp(-sg * Pw[:, 0], .0, .08))
        retire([k for k, nm in enumerate(names) if nm.startswith(PRE + S) and any(x in nm for x in ('Foot', 'Toe'))], ramp(Pw[:, 2], J[S + 'Foot'][2] + .12, J[S + 'Foot'][2] + .25))
        retire([k for k, nm in enumerate(names) if nm.startswith(PRE + S + 'Leg')], ramp(Pw[:, 2], J[S + 'Leg'][2] + .15, J[S + 'Leg'][2] + .3))
# La cuisse ne tire ni la taille ni l'autre côté du corps : au-dessus de l'articulation de la hanche son poids revient au bassin.
for S, sg in (('Left', 1), ('Right', -1)):
    cu = [k for k, nm in enumerate(names) if nm.startswith(PRE + S + 'UpLeg')]; zh = J[S + 'UpLeg'][2]
    f_ = np.maximum(ramp(Pw[:, 2], zh + .06, zh + .16), ramp(-sg * Pw[:, 0], .0, .08))
    pris = Wt[:, cu].sum(1) * f_; Wt[:, cu] *= (1 - f_)[:, None]; Wt[:, col('Hips')] += pris
if PARTIES:
    hc, nk = col('Head'), col('Neck')
    # Tissus : ils reprennent le poids de la chair la plus proche, mais jamais celui de la tête, du cou ni des mains.
    tis = de(*PARTIES.get('tissu', []))
    if tis.any():
        sans = ('Head', 'Neck', 'Hand', 'ForeArm') + (('Arm',) if PARTIES.get('tissu_sans_bras') else ())      # tissu_sans_bras : vêtement sans manches, le haut suit la cage thoracique et les clavicules, jamais les bras
        interdits = [k for k, nm in enumerate(names) if any(x in nm for x in sans)]
        perdu = Wt[np.ix_(tis, interdits)].sum(1)
        tmp_ = Wt[tis]; tmp_[:, interdits] = 0; tmp_[:, col(PARTIES.get('tissu_repli', 'Spine2'))] += perdu; Wt[tis] = tmp_
        # ni celui des jambes : une étoffe qui tombe des hanches suit le bassin (ou sa chaîne), sinon chaque pas la déchire
        jambes = [k for k, nm in enumerate(names) if any(x in nm for x in ('UpLeg', 'Leg', 'Foot', 'Toe'))]
        perdu = Wt[np.ix_(tis, jambes)].sum(1); tmp_ = Wt[tis]; tmp_[:, jambes] = 0; tmp_[:, col('Hips')] += perdu; Wt[tis] = tmp_
        # puis lissage le long du tissu lui-même : deux points voisins sur l'étoffe ne doivent pas suivre deux os sans lien
        ar = np.unique(np.sort(np.vstack([tous[:, [0, 1]], tous[:, [1, 2]], tous[:, [0, 2]]]), axis=1), axis=0)
        ar = ar[tis[ar[:, 0]] & tis[ar[:, 1]]]; deg = np.zeros(nw); np.add.at(deg, ar[:, 0], 1); np.add.at(deg, ar[:, 1], 1)
        for _ in range(C.get('lissage_tissu', 24)):
            som = np.zeros_like(Wt); np.add.at(som, ar[:, 0], Wt[ar[:, 1]]); np.add.at(som, ar[:, 1], Wt[ar[:, 0]])
            m_ = tis & (deg > 0); Wt[m_] = .5 * Wt[m_] + .5 * som[m_] / deg[m_][:, None]
    if tis.any() and PARTIES.get('tissu_bloc'):      # étoffe nouée qui tient en bloc (nœud et ceinture) : tout suit cet os, les chaînes reprennent ensuite ce qui pend
        Wt[tis] = 0; Wt[tis, col(PARTIES['tissu_bloc'])] = 1
    if tis.any() and PARTIES.get('col'):      # col : l'arrière suit un peu le cou pour accompagner la tête qui se penche
        c_ = PARTIES['col']; f_ = (ramp(Pw[:, 2], c_['z'], c_['z'] + .05) * ramp(Pw[:, 1], 0, .04) * c_.get('cou', .25) * tis)[:, None]
        Wt = Wt * (1 - f_); Wt[:, nk] += f_[:, 0]
    if tis.any() and PARTIES.get('dos_plaque'):      # dos d'un vêtement ample : il reste plaqué sur la cage thoracique quand les épaules montent, sinon il gonfle comme un sac
        d_ = PARTIES['dos_plaque']; f_ = ramp(Pw[:, 1], d_.get('y', .04), d_.get('y', .04) + .06) * d_.get('part', .75) * tis
        for S in ('Left', 'Right'):
            c_ = col(S + 'Shoulder'); pris = Wt[:, c_] * f_; Wt[:, c_] -= pris; Wt[:, col('Spine2')] += pris
        if d_.get('colonne'):      # et il suit la colonne étage par étage, comme la chair dessous : tout sur le haut du buste, il s'écartait du dos dès qu'il se cambre
            tr = ['Hips', 'Spine', 'Spine1', 'Spine2']; zc = np.array([J[k][2] for k in tr]); ct = [col(k) for k in tr]
            tot = Wt[:, ct].sum(1); u = np.interp(Pw[:, 2], zc, np.arange(4)); m_ = (f_ > 0) & (tot > 0)
            for k_ in range(4):
                cible = np.clip(1 - np.abs(u - k_), 0, 1) * tot; Wt[m_, ct[k_]] = (1 - f_[m_]) * Wt[m_, ct[k_]] + f_[m_] * cible[m_]
    if tis.any() and PARTIES.get('emmanchure'):      # emmanchure : le bord haut d'un vêtement sans manches, posé sur le deltoïde, suit un peu le bras du col vers la frange ; rien en dessous ni sur les côtes
        e_ = PARTIES['emmanchure']
        for S, sg in (('Left', 1), ('Right', -1)):
            f_ = (ramp(sg * Pw[:, 0], e_['x'][0], e_['x'][1]) * ramp(Pw[:, 2], e_['z'], e_['z'] + .04) * (1 - ramp(Pw[:, 1], e_.get('y', 9), e_.get('y', 9) + .05)) * e_.get('bras', .35) * tis)[:, None]      # `y` : rien derrière cette profondeur, le dos reste au buste
            Wt = Wt * (1 - f_); Wt[:, col(S + 'Arm')] += f_[:, 0]
    # Tête, cheveux : entièrement sur la tête ; sous le menton seulement, fondu vers le poids du cou voisin.
    z0, z1 = PARTIES.get('cou', [0, 0])
    for nm in PARTIES.get('tete', []):
        m = de(nm); f_ = np.ones((int(m.sum()), 1))
        if nm == 'Tete' and z1 > z0:      # le fondu ne touche que l'arrière du dessous de la mâchoire : devant `cou_y`, tout suit la tête
            f_ = np.maximum(lisse(ramp(Pw[m, 2], z0, z1)), ramp(PARTIES.get('cou_y', 0) - Pw[m, 1], 0, .03))[:, None]
        t_ = Wt[m] * (1 - f_); t_[:, hc] += f_[:, 0]; Wt[m] = t_
    for nm, os_ in PARTIES.get('yeux', {}).items():
        c_ = ensure(os_); m = de(nm); Wt[m] = 0; Wt[m, c_] = 1
for pre_, ch_ in CHAINES.items():
    ks = chaine_os[pre_]; cs = [ensure(k) for k in ks if not k.endswith('_End')]; pc = col(ch_['parent'])
    if 'rayon' in ch_:
        # Mèche : pas de boîte. Lui appartient ce qui est à moins de `rayon` de sa ligne d'os et plus près d'elle que des autres mèches ;
        # le poids passe du parent à la chaîne le long du premier os, pour que la racine reste accrochée au crâne.
        def vers_ligne(ks_):
            pts = np.array([J[k] for k in ks_]); best = np.full(nw, 1e9); absc = np.zeros(nw); cum = 0.
            for a_, b_ in zip(pts[:-1], pts[1:]):
                L_ = np.linalg.norm(b_ - a_); u = np.clip(((Pw - a_) @ (b_ - a_)) / (L_ * L_), 0, 1); d_ = np.linalg.norm(Pw - (a_ + u[:, None] * (b_ - a_)), axis=1)
                m_ = d_ < best; best[m_] = d_[m_]; absc[m_] = cum + u[m_] * L_; cum += L_
            return best, absc, np.linalg.norm(pts[1] - pts[0])
        d0, ab, l0 = vers_ligne(ks); dedans = (d0 < ch_['rayon']) & de(ch_['objet'])
        for autre, c2 in CHAINES.items():
            if autre != pre_ and 'rayon' in c2: dedans &= d0 <= vers_ligne(chaine_os[autre])[0]
        Wt[:, pc] += Wt[:, cs].sum(1) * ~dedans
        for c in cs: Wt[~dedans, c] = 0
        sur_chaine(dedans, ks)
        f_ = lisse(np.clip(ab[dedans] / l0, 0, 1))[:, None]; t_ = Wt[dedans] * f_; t_[:, pc] += 1 - f_[:, 0]; Wt[dedans] = t_
        print(f'{int(dedans.sum())} sommets donnés à la mèche {pre_}'); continue
    z = ch_['zone']          # [x min, x max, y min, y max, z min, z max] : tout ce qui est dedans appartient à la chaîne, rien dehors
    dedans = (Pw[:, 0] > z[0]) & (Pw[:, 0] < z[1]) & (Pw[:, 1] > z[2]) & (Pw[:, 1] < z[3]) & (Pw[:, 2] > z[4]) & (Pw[:, 2] < z[5])
    if 'objet' in ch_: dedans &= de(ch_['objet'])       # seulement le tissu de cet objet : la jambe qui passe dans la boîte reste à la jambe
    Wt[:, pc] += Wt[:, cs].sum(1) * ~dedans
    for c in cs: Wt[~dedans, c] = 0
    sur_chaine(dedans, ks)
    # en haut de la zone, la chaîne se raccorde à son parent sur 4 cm
    haut = dedans & (Pw[:, 2] > z[5] - .04); f_ = ((z[5] - Pw[haut, 2]) / .04)[:, None]
    Wt[haut] *= f_; Wt[haut, pc] += 1 - f_[:, 0]
    print(f'{int(dedans.sum())} sommets donnés à la chaîne {pre_}')
if PARTIES and CHAINES and PARTIES.get('tissu'):      # bord des zones : la boîte coupe net dans l'étoffe, on fond la couture sur quelques arêtes
    tis = de(*PARTIES['tissu'], *sorted({c_['objet'] for c_ in CHAINES.values() if 'rayon' in c_}))      # étoffes et chevelures à mèches
    ar = np.unique(np.sort(np.vstack([tous[:, [0, 1]], tous[:, [1, 2]], tous[:, [0, 2]]]), axis=1), axis=0)
    ar = ar[tis[ar[:, 0]] & tis[ar[:, 1]]]; deg = np.zeros(nw); np.add.at(deg, ar[:, 0], 1); np.add.at(deg, ar[:, 1], 1)
    if Wt.shape[1] < len(names): Wt = np.hstack([Wt, np.zeros((nw, len(names) - Wt.shape[1]))])
    for _ in range(C.get('lissage_couture', 6)):
        som = np.zeros_like(Wt); np.add.at(som, ar[:, 0], Wt[ar[:, 1]]); np.add.at(som, ar[:, 1], Wt[ar[:, 0]])
        m_ = tis & (deg > 0); Wt[m_] = .5 * Wt[m_] + .5 * som[m_] / deg[m_][:, None]
# Mèches longues : les sommets que le rig d'origine (Meshy) donnait aux cheveux et qui pendent sous le crâne suivent
# la chaîne, même plaqués contre le dos. Sans ça la chaleur des os les donne au buste et ils s'étirent en fils.
CH = C.get('cheveux')
if CH and queue_d:
    import struct
    raw = open(CH['source'], 'rb').read(); jl = struct.unpack('<I', raw[12:16])[0]; G = json.loads(raw[20:20 + jl]); BIN = raw[20 + jl + 8:]
    def lire(i):
        a = G['accessors'][i]; bv = G['bufferViews'][a['bufferView']]
        nc = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]; dt = {5126: '<f4', 5123: '<u2', 5121: 'u1', 5125: '<u4'}[a['componentType']]
        off = bv.get('byteOffset', 0) + a.get('byteOffset', 0); st = bv.get('byteStride') or np.dtype(dt).itemsize * nc
        return np.stack([np.frombuffer(BIN, dtype=dt, count=nc, offset=off + st * i) for i in range(a['count'])]).astype(float)
    at = G['meshes'][0]['primitives'][0]['attributes']
    sp = lire(at['POSITION']); sj = lire(at['JOINTS_0']).astype(int); sw = lire(at['WEIGHTS_0']); sw /= max(1, sw.max())
    noms = [G['nodes'][j]['name'] for j in G['skins'][0]['joints']]; qs = [noms.index(k) for k in CH['os']]
    part = (np.isin(sj, qs) * sw).sum(1)
    from mathutils import kdtree
    kq = kdtree.KDTree(len(sp))
    for i, q in enumerate(sp): kq.insert((q[0], -q[2], q[1]), i)         # glTF (y en haut) → Blender (z en haut)
    kq.balance()
    cheveu = np.array([part[kq.find(q)[1]] for q in Pw]) > CH.get('seuil', .3)
    meche = cheveu & (Pw[:, 2] < CH.get('sous', R.get('tete', 1.5))) & (Pw[:, 1] > CH.get('derriere', 0))
    sur_chaine(meche, queue)
    print(f'{int(meche.sum())} sommets de mèches rendus à la chaîne de cheveux')
# Visage : tout ce qui est devant l'angle de la mâchoire et au-dessus de la ligne dessous du menton → angle de la mâchoire
# suit la tête entièrement. Sinon le menton suit en partie le cou et se décale du visage quand la tête tourne.
V = R.get('visage')        # { menton: [y, z], machoire: [y, z], largeur }
if V:
    (y0, z0), (y1, z1) = V['menton'], V['machoire']
    ligne = z0 + (z1 - z0) * np.clip((Pw[:, 1] - y0) / (y1 - y0), 0, 1)
    hc = col('Head'); nk = col('Neck')
    # seulement ce qui suit déjà surtout la tête et le cou : un col de veste qui monte à cette hauteur reste au buste
    m = (Pw[:, 1] < y1) & (Pw[:, 2] > ligne) & (np.abs(Pw[:, 0]) < V.get('largeur', .1)) & (Wt[:, hc] + Wt[:, nk] > .6) & (Wt[:, hc] > .3)
    Wt[m] = 0; Wt[m, hc] = 1
    print(f'{int(m.sum())} sommets du visage fixés sur la tête')
if 'tete' in R:     # au-dessus de la base du crâne, ce qui suit déjà surtout la tête la suit entièrement (visage, cheveux courts)
    hc = col('Head'); m = (Pw[:, 2] > R['tete']) & (Wt[:, hc] > .5) & (Wt[:, [col(k) for k in queue_d]].sum(1) < .05 if queue_d else True)
    Wt[m] = 0; Wt[m, hc] = 1
for S, sg in (('Left', 1), ('Right', -1)):
    # Doigts : chaque sommet d'un doigt ne dépend que de la main et de la chaîne de ce doigt.
    hand = col(S + 'Hand')
    for f in (DOIGTS + ['Thumb'] if C.get('doigts', True) else []):
        comp, line, back, cum = chaines[S + f]
        cols = [ensure(f'{S}Hand{f}{q}') for q in (1, 2, 3)]
        a = abscisse[comp]; L = cum[1:] - cum[:-1]
        w1 = lisse(ramp(a, cum[0] + (.0 if f != 'Thumb' else -.2 * L[0]), cum[0] + .45 * L[0]))      # main → 1re phalange
        pf = C.get('phalange_fondu', .22)      # demi-largeur du fondu à chaque articulation, en part de phalange (plus large sur des doigts à gros polygones)
        w2 = lisse(ramp(a, cum[1] - pf * L[1], cum[1] + pf * L[1]))                                 # 1re → 2e
        w3 = lisse(ramp(a, cum[2] - pf * L[2], cum[2] + pf * L[2]))                                 # 2e → 3e
        Wt[comp] = 0
        Wt[comp, hand] = 1 - w1; Wt[comp, cols[0]] = w1 * (1 - w2); Wt[comp, cols[1]] = w2 * (1 - w3); Wt[comp, cols[2]] = w3
    if C.get('doigts', True):
        # Palmures : entre deux doigts, la peau qui ne fait partie d'aucun doigt restait entièrement sur la main, collée à des
        # voisins entièrement sur un doigt ; poing fermé, elle pointait en épines sur les jointures. Autour de cette frontière,
        # chaque sommet prend la moyenne de ses voisins proches (noyau de 5 mm, trois passes).
        dgt = np.nonzero((doigt_de >= 0) & (Pw[:, 0] * sg > 0))[0]
        if len(dgt):
            pres = np.nonzero((Wt[:, hand] > .5) & (doigt_de < 0))[0]
            pres = pres[np.linalg.norm(Pw[pres] - Pw[dgt].mean(0), axis=1) < .12]
            dmin = np.array([np.linalg.norm(Pw[dgt] - Pw[i], axis=1).min() for i in pres])
            bord = pres[dmin < C.get('palmure', .012)]
            if len(bord):
                tous = np.r_[pres, dgt]
                zone = np.array([i for i in tous if np.linalg.norm(Pw[bord] - Pw[i], axis=1).min() < .016])
                D2 = ((Pw[zone][:, None] - Pw[tous][None]) ** 2).sum(2); G = np.exp(-D2 / (2 * .005 ** 2)); G /= G.sum(1, keepdims=True)
                for _ in range(3): Wt[zone] = G @ Wt[tous]
                print(f'palmures {S} : {len(bord)} sommets de frontière, {len(zone)} adoucis')
        # Base du pouce : la chair de la paume autour du métacarpien et de la première phalange (cachée dans la main) suit
        # le pouce, en fondu avec la distance. Sinon le pouce libre tourne seul et la peau s'étire entre lui et la paume.
        comp, line, back, cum = chaines[S + 'Thumb']
        T1, T2, T3 = J[S + 'HandThumb1'], J[S + 'HandThumb2'], line[0]; lv_ = cum[3] - back; c1, c2 = ensure(S + 'HandThumb1'), ensure(S + 'HandThumb2')
        def dseg(a_, b_):
            u = np.clip((Pw - a_) @ (b_ - a_) / np.dot(b_ - a_, b_ - a_), 0, 1); return np.linalg.norm(Pw - (a_ + np.outer(u, b_ - a_)), axis=1)
        paume = (Wt[:, hand] > .05) & (doigt_de < 0)
        f2 = lisse(np.clip(1 - dseg(T2, T3) / (C.get('thenar', .55) * lv_), 0, 1)) * paume
        f1 = lisse(np.clip(1 - dseg(T1, T2) / (C.get('thenar', .55) * lv_), 0, 1)) * paume * (1 - f2)
        h0 = Wt[:, hand].copy()
        Wt[:, c2] += h0 * f2; Wt[:, c1] += h0 * f1; Wt[:, hand] = h0 * (1 - f2 - f1)
        # Pouce loin de sa position de référence (gros gant) : la peau entre pouce et paume se déchirait. On adoucit les poids
        # de proche en proche le long des arêtes, sur quelques rangs autour de la frontière du pouce.
        if C.get('pouce_lisse', 0):
            dans = np.zeros(nw, bool); dans[comp] = True
            zone = np.zeros(nw, bool); fr = Ew[dans[Ew[:, 0]] != dans[Ew[:, 1]]]; zone[fr.ravel()] = True
            for _ in range(C.get('pouce_rangs', 3)):
                e = Ew[zone[Ew[:, 0]] | zone[Ew[:, 1]]]; zone[e.ravel()] = True
            zone &= (doigt_de < 0) | dans
            e = Ew[zone[Ew[:, 0]] | zone[Ew[:, 1]]]
            for _ in range(C['pouce_lisse']):
                acc = np.zeros_like(Wt); cnt = np.zeros(nw)
                np.add.at(acc, e[:, 0], Wt[e[:, 1]]); np.add.at(acc, e[:, 1], Wt[e[:, 0]]); np.add.at(cnt, e[:, 0], 1); np.add.at(cnt, e[:, 1], 1)
                Wt[zone] = .5 * Wt[zone] + .5 * acc[zone] / np.maximum(cnt[zone], 1)[:, None]
            print(f'pouce {S} : {int(zone.sum())} sommets adoucis autour de sa base')
        print(f'base du pouce {S} : {int((f1 + f2 > .3).sum())} sommets de paume suivent le pouce')
    # Gant porté sur la main nue (objet à part) : chaque point du cuir prend le poids de la peau qu'il recouvre, doigt par
    # doigt. Calculés à part, ses poids sautaient de la main à la 2e phalange d'un voisin à l'autre et le cuir partait en pointes.
    if PARTIES and PARTIES.get('gants', {}).get(S) and C.get('doigts', True):
        g_ = np.nonzero(de(PARTIES['gants'][S]) & (doigt_de < 0))[0]
        ip = np.nonzero((doigt_de >= 0) & (Pw[:, 0] * sg > 0))[0]
        kd = kdtree.KDTree(len(ip))
        for i in ip: kd.insert(Pw[i], int(i))
        kd.balance(); pris = np.zeros(nw, bool)
        for i in g_:
            r_ = kd.find_n(Pw[i], 4)
            ec = PARTIES.get('gant_ecart', .012)
            if r_[0][2] > ec: continue
            p_ = np.array([1 / (d_ + 1e-4) for _, _, d_ in r_]); f_ = min(1, 2 * (1 - r_[0][2] / ec))      # plein poids jusqu'à mi-écart, puis fondu avec ce qu'il avait
            Wt[i] = (1 - f_) * Wt[i] + f_ * (p_[:, None] * Wt[[j for _, j, _ in r_]]).sum(0) / p_.sum(); pris[i] = True
        for _ in range(2): e = Ew[pris[Ew[:, 0]] | pris[Ew[:, 1]]]; pris[e.ravel()] = True      # deux rangs autour, pour fondre la frontière
        pris &= de(PARTIES['gants'][S]) & (doigt_de < 0)
        e = Ew[pris[Ew[:, 0]] & pris[Ew[:, 1]]]
        for _ in range(PARTIES.get('gant_lissage', 4)):
            acc = np.zeros_like(Wt); cnt = np.zeros(nw)
            np.add.at(acc, e[:, 0], Wt[e[:, 1]]); np.add.at(acc, e[:, 1], Wt[e[:, 0]]); np.add.at(cnt, e[:, 0], 1); np.add.at(cnt, e[:, 1], 1)
            m_ = pris & (cnt > 0); Wt[m_] = .5 * Wt[m_] + .5 * acc[m_] / cnt[m_][:, None]
        print(f'gant {S} : {int(pris.sum())} sommets sur {len(g_)} suivent la peau qu\'ils recouvrent')
    # Os de torsion : le poids de l'os se répartit le long du membre en « chapeaux » aux nœuds 0, 1/3, 2/3, 1
    for seg, nxt in (('Arm', 'ForeArm'), ('ForeArm', 'Hand'), ('UpLeg', 'Leg')):
        A, B = J[S + seg], J[S + nxt]; axs = B - A; L = np.linalg.norm(axs); axs /= L
        t = np.clip((Pw - A) @ axs / L, 0, 1) * 3
        w = Wt[:, col(S + seg)].copy()
        nodes = [f'{seg}Twist1', f'{seg}Twist2', f'{seg}Twist3', seg] if seg != 'ForeArm' else [seg, f'{seg}Twist1', f'{seg}Twist2', f'{seg}Twist3']
        Wt[:, col(S + seg)] = 0
        for q, nm in enumerate(nodes):
            c = ensure(S + nm); Wt[:, c] += w * np.clip(1 - np.abs(t - q), 0, 1)
idx = np.argsort(-Wt, axis=1)[:, 4:]
np.put_along_axis(Wt, idx, 0, axis=1)
Wt /= Wt.sum(1, keepdims=True)
if PARTIES and PARTIES.get('gants') and C.get('doigts', True):
    # Dernier filet sur les gants : là où deux voisins du maillage suivent encore des os différents à plus de 40 %, on moyenne
    # ces sommets avec leurs voisins, le long des arêtes seulement (deux doigts ne se mélangent que là où le cuir les relie).
    g_ = de(*PARTIES['gants'].values()); e = Ew[g_[Ew[:, 0]] & g_[Ew[:, 1]]]
    for _ in range(PARTIES.get('gant_filet', 8)):
        d_ = np.abs(Wt[e[:, 0]] - Wt[e[:, 1]]).sum(1) / 2; m_ = np.zeros(nw, bool); m_[e[d_ > .4].ravel()] = True
        if not m_.any(): break
        acc = np.zeros_like(Wt); cnt = np.zeros(nw)
        np.add.at(acc, e[:, 0], Wt[e[:, 1]]); np.add.at(acc, e[:, 1], Wt[e[:, 0]]); np.add.at(cnt, e[:, 0], 1); np.add.at(cnt, e[:, 1], 1)
        Wt[m_] = .5 * Wt[m_] + .5 * acc[m_] / cnt[m_][:, None]
    idx = np.argsort(-Wt, axis=1)[:, 4:]; np.put_along_axis(Wt, idx, 0, axis=1); Wt /= Wt.sum(1, keepdims=True)
    print(f'gants : {int(m_.sum())} sommets encore en saut après le filet')
if PARTIES:      # raccords bord à bord entre deux objets (cou : tête contre corps) : mêmes poids des deux côtés, sinon une fente s'ouvre
    kb = kdtree.KDTree(nw)
    for i in range(nw): kb.insert(Pw[i], i)
    kb.balance(); vu = np.zeros(nw, bool); nb_ = 0; objet = np.zeros(nw, int)
    for k_, nm_ in enumerate(NOMS): objet[de(nm_)] = k_
    for i in range(nw):
        if vu[i]: continue
        gr = [j for _, j, _ in kb.find_range(Pw[i], 3e-4)]
        if len(gr) > 1 and len({int(objet[j]) for j in gr}) > 1: Wt[gr] = Wt[gr].mean(0); nb_ += len(gr)
        vu[gr] = True
    print(f'{nb_} sommets de raccord entre objets, poids égalisés')
Wo = Wt[inv]                                  # retour sur les sommets d'origine
for k, nm in enumerate(names):
    g = body.vertex_groups.new(name=nm)
    for i in np.nonzero(Wo[:, k] > 1e-4)[0]: g.add([int(i)], float(Wo[i, k]), 'REPLACE')
for b in arm.data.bones: b.use_deform = True
body.parent = arm
mod = body.modifiers.new('Armature', 'ARMATURE'); mod.object = arm

# ---------------------------------------------------------------- de la pose en A à la pose en T
if not POSE_A:
    bpy.ops.object.select_all(action='DESELECT'); arm.select_set(True); bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='POSE')
    def viser(nom, cible):
        """Tourne l'os (rotation la plus courte, en monde) pour que sa direction devienne `cible`."""
        pb = arm.pose.bones[PRE + nom]; bpy.context.view_layer.update()
        d = (pb.tail - pb.head).normalized(); q = d.rotation_difference(Vector(cible).normalized())
        m = pb.matrix.copy(); loc = m.to_translation()
        pb.matrix = Matrix.Translation(loc) @ q.to_matrix().to_4x4() @ Matrix.Translation(-loc) @ m
        bpy.context.view_layer.update()
    for S, sg in (('Left', 1), ('Right', -1)):
        viser(S + 'Arm', (sg, 0, 0)); viser(S + 'ForeArm', (sg, 0, 0)); viser(S + 'Hand', (sg, 0, 0))
        viser(S + 'UpLeg', (0, 0, -1)); viser(S + 'Leg', (0, 0, -1))
        # pied remis à plat : la jambe a tourné, le pied garde son orientation d'origine
        pb = arm.pose.bones[PRE + S + 'Foot']; bpy.context.view_layer.update()
        rest = arm.data.bones[PRE + S + 'Foot'].matrix_local.to_3x3().to_4x4()
        pb.matrix = Matrix.Translation(pb.matrix.to_translation()) @ rest; bpy.context.view_layer.update()
        if C.get('deplier', True):
            for f in DOIGTS:
                for q in (2, 3):     # doigts dépliés : chaque phalange dans le prolongement de la première
                    p1 = arm.pose.bones[f'{PRE}{S}Hand{f}1']; bpy.context.view_layer.update()
                    viser(f'{S}Hand{f}{q}', (p1.tail - p1.head))
    # La peau suit la pose par notre propre calcul (mêmes matrices que celles qui deviennent le repos juste après) :
    # appliquer le modificateur laissait les doigts à 1 cm de leurs os.
    bpy.context.view_layer.update()
    Mb = {pb.name: np.array(pb.matrix @ arm.data.bones[pb.name].matrix_local.inverted()) for pb in arm.pose.bones}
    DBG = {pb.name: (np.array(pb.matrix.to_translation()), np.array(pb.head), np.array(arm.data.bones[pb.name].head_local)) for pb in arm.pose.bones}
    bpy.ops.object.mode_set(mode='OBJECT')
    gn = {g.index: g.name for g in body.vertex_groups}
    for mod_ in [m_ for m_ in body.modifiers if m_.type == 'ARMATURE']: body.modifiers.remove(mod_)
    if '--dbg' in sys.argv:
        gi = body.vertex_groups[PRE + 'LeftHandIndex2'].index
        vs = [v.index for v in body.data.vertices if any(g.group == gi and g.weight > .99 for g in v.groups)]
        c0 = np.mean([np.array(body.data.vertices[i].co) for i in vs], axis=0)
        print('DBG avant : n', len(vs), 'dist centroïde → tête I2', np.linalg.norm(c0 - DBG[PRE + 'LeftHandIndex2'][2]).round(4), 'groupes du 1er', [(gn[g.group], round(g.weight, 3)) for g in body.data.vertices[vs[0]].groups], 'monde corps', np.array(body.matrix_world).round(3).tolist(), 'monde arm', np.array(arm.matrix_world).round(3).tolist())
    avant = np.array([v.co[:] for v in body.data.vertices])
    for v in body.data.vertices:
        co = np.array([*v.co, 1.]); acc = np.zeros(4); tot = 0.
        for g in v.groups:
            if g.weight > 0 and gn[g.group] in Mb: acc += g.weight * (Mb[gn[g.group]] @ co); tot += g.weight
        if tot > 0: v.co = Vector(acc[:3] / tot)
    FORMES = body.data.shape_keys.key_blocks if body.data.shape_keys else []
    if FORMES:       # formes du visage : chaque forme garde son écart à la pose de base
        apres = np.array([v.co[:] for v in body.data.vertices]); dep = apres - avant
        for kb in FORMES:
            q = np.array([d.co[:] for d in kb.data]) + dep
            kb.data.foreach_set('co', q.ravel())
    body.data.update()
    if '--dbg' in sys.argv:
        c1 = np.mean([np.array(body.data.vertices[i].co) for i in vs], axis=0)
        print('DBG après : dist centroïde → tête I2', np.linalg.norm(c1 - DBG[PRE + 'LeftHandIndex2'][0]).round(4))
    bpy.ops.object.select_all(action='DESELECT'); arm.select_set(True); bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='POSE'); bpy.ops.pose.armature_apply(selected=False); bpy.ops.object.mode_set(mode='OBJECT')
    mod = body.modifiers.new('Armature', 'ARMATURE'); mod.object = arm
    if '--dbg' in sys.argv:
        for k in ('LeftHand', 'LeftHandIndex1', 'LeftHandIndex2', 'LeftHandIndex3', 'LeftForeArm'):
            d = DBG[PRE + k]; print('DBG', k, 'pose', d[0].round(4), 'repos avant', d[2].round(4), 'repos après', np.array(arm.data.bones[PRE + k].head_local).round(4))
    # pieds au sol
    # On déplace les données elles-mêmes, peau et os du même pas. Déplacer les deux objets décalait la peau deux fois
    # (elle est enfant de l'armature) : tout le squelette se retrouvait 1 cm sous le corps, énorme pour des doigts.
    dz = -min(v.co.z for v in body.data.vertices)
    for v in body.data.vertices: v.co.z += dz
    for kb in FORMES:
        for d in kb.data: d.co.z += dz
    body.data.update()
    bpy.ops.object.select_all(action='DESELECT'); arm.select_set(True); bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='EDIT')
    for eb in arm.data.edit_bones: eb.head.z += dz; eb.tail.z += dz
    bpy.ops.object.mode_set(mode='OBJECT')
tris = sum(len(p.vertices) - 2 for p in body.data.polygons)
print('articulations :', {k: [round(float(x), 3) for x in J[k]] for k in ('LeftArm', 'LeftForeArm', 'LeftHand', 'LeftUpLeg', 'LeftLeg', 'LeftFoot')})
print(f'{C["nom"]} : {len(body.data.vertices)} sommets, {tris} triangles, {len(arm.data.bones)} os')
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=dst, export_format='GLB', export_yup=True, export_animations=False, export_skins=True, export_all_influences=False, export_apply=False, export_morph=True, export_morph_normal=False, export_extras=True)
