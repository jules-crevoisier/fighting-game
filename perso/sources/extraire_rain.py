"""Relève la tête de Rain dans plusieurs expressions et l'enregistre dans rain-visage.npz.

  python3 -I perso/sources/extraire_rain.py rain_v3.2.blend

Rain Rig (CC BY 4.0) Blender Foundation | studio.blender.org
Les expressions sont posées avec les commandes du rig d'origine (EXPR).
"""
import bpy, os, sys, math
import numpy as np
from mathutils import Quaternion

# expression : (os, 'loc' ou 'rot', axe, valeur). « * » = les deux côtés, en miroir. Mètres et degrés.
EXPR = {
 'repos': [],
 'calme': [('ACT-Lips_Corner.L', 'loc', 'y', .026), ('ACT-Lips_Corner.L', 'loc', 'z', .006), ('ACT-Lips_Corner.R', 'loc', 'y', .010), ('ACT-Eyelid_Upper*', 'loc', 'y', -.0025), ('ACT-Eyelid_Lower*', 'loc', 'y', .004), ('ACT-Cheek_Outer.L', 'loc', 'y', .010),
           ('MSTR-Eyebrow.L', 'loc', 'y', .010), ('MSTR-Eyebrow.R', 'loc', 'y', -.004)],
 'sourire': [('ACT-Lips_Corner*', 'loc', 'y', .036), ('ACT-Lips_Corner*', 'loc', 'z', .010), ('MSTR-Jaw', 'rot', 'x', 10), ('ACT-Eyelid_Lower*', 'loc', 'y', .012), ('MSTR-Eyebrow*', 'loc', 'y', .010), ('ACT-Cheek_Outer*', 'loc', 'y', .014)],
 'effort': [('MSTR-Jaw', 'rot', 'x', 17), ('ACT-Lips_Corner*', 'loc', 'z', .010), ('ACT-Lips_Corner*', 'loc', 'y', .008), ('MSTR-UpperLip', 'loc', 'y', .0055), ('MSTR-LowerLip', 'loc', 'y', -.002), ('MSTR-Eyebrow*', 'loc', 'y', -.015), ('MSTR-Eyebrow*', 'loc', 'x', -.008), ('ACT-Sneer*', 'loc', 'y', .010), ('ACT-Eyelid_Lower*', 'loc', 'y', .007), ('ACT-Eyelid_Upper*', 'loc', 'y', -.002)],
 'douleur': [('MSTR-Jaw', 'rot', 'x', 1), ('ACT-Lips_Corner*', 'loc', 'y', -.006), ('ACT-Lips_Corner*', 'loc', 'z', .014), ('MSTR-UpperLip', 'loc', 'y', .0065), ('MSTR-LowerLip', 'loc', 'y', -.0065), ('ACT-Eyelid_Upper.R', 'loc', 'y', -.0215), ('ACT-Eyelid_Lower.R', 'loc', 'y', .010), ('ACT-Eyelid_Upper.L', 'loc', 'y', -.009), ('ACT-Eyelid_Lower.L', 'loc', 'y', .011),
             ('MSTR-Eyebrow*', 'loc', 'y', -.012), ('MSTR-Eyebrow*', 'loc', 'x', -.010), ('ACT-Sneer*', 'loc', 'y', .012), ('ACT-Cheek_Outer*', 'loc', 'y', .010)],
}
OBJETS = {'peau': 'head', 'cils': 'eyelashes', 'sourcils': 'eyebrows', 'yeux': 'eyes', 'bas': 'gums_lower', 'haut': 'gums_upper', 'langue': 'tongue'}

if __name__ == '__main__':
    bpy.ops.wm.open_mainfile(filepath=sys.argv[-1], use_scripts=False)
    P = bpy.data.objects['RIG-rain'].pose.bones; R = {}
    for k, n in OBJETS.items():
        o = bpy.data.objects['GEO-rain-' + n]; o.hide_viewport = False
        for m in o.modifiers:
            if m.type == 'SUBSURF': m.show_viewport = k in ('peau', 'cils', 'sourcils'); m.levels = 1
            elif m.type == 'CORRECTIVE_SMOOTH': m.show_viewport = True
    repos = {p.name: (p.location.copy(), p.rotation_euler.copy(), p.rotation_quaternion.copy()) for p in P if p.name.startswith(('ACT', 'MSTR'))}
    for nom, ordres in EXPR.items():
        for n, (a, b, c) in repos.items(): P[n].location = a; P[n].rotation_euler = b; P[n].rotation_quaternion = c
        for os_, quoi, axe, v in ordres:
            for n in ([os_[:-1] + '.L', os_[:-1] + '.R'] if os_[-1] == '*' else [os_]):
                p = P[n]; i = 'xyz'.index(axe); d = n.endswith('.R')
                if quoi == 'loc': p.location[i] += -v if d and axe == 'x' else v
                else:
                    w = math.radians(-v if d and axe != 'x' else v)
                    if p.rotation_mode == 'QUATERNION': p.rotation_quaternion = p.rotation_quaternion @ Quaternion([(1, 0, 0), (0, 1, 0), (0, 0, 1)][i], w)
                    else: p.rotation_euler[i] += w
        bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get()
        for k, n in OBJETS.items():
            e = bpy.data.objects['GEO-rain-' + n].evaluated_get(dg); m = e.to_mesh(); M = np.array(e.matrix_world); V = np.array([v.co for v in m.vertices])
            R[f'{nom}_{k}'] = (V @ M[:3, :3].T + M[:3, 3]).astype(np.float32)
            if nom == 'repos':
                R['F_' + k] = np.array([(list(p.vertices) + [-1])[:4] for p in m.polygons], np.int32); R['M_' + k] = np.array([p.material_index for p in m.polygons], np.int8)
    np.savez_compressed(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'rain-visage.npz'), **R)
