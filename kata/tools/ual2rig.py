"""Kata : prépare le mannequin CC0 de Quaternius (Universal Animation Library) pour l'animation.
   python3 kata/tools/ual2rig.py UAL1_Standard.glb kata/rigs/mannequin.glb

 - garde le maillage, les poids et la pose de repos en T ;
 - renomme les os Unreal (pelvis, spine_01, upperarm_l…) aux noms humanoïdes de Kata (Hips, Spine, LeftArm…)
   et conserve le nom Unreal dans `extras.ue` de chaque os ;
 - retire les animations du pack : le mannequin ne porte que nos mouvements."""
import json, struct, sys

src, dst = sys.argv[1], sys.argv[2]
buf = open(src, 'rb').read()
jlen = struct.unpack('<I', buf[12:16])[0]
doc = json.loads(buf[20:20 + jlen])
data = buf[20 + jlen + 8:]

NAMES = {'pelvis': 'Hips', 'spine_01': 'Spine', 'spine_02': 'Spine1', 'spine_03': 'Spine2', 'neck_01': 'Neck', 'Head': 'Head'}
for s, S in (('l', 'Left'), ('r', 'Right')):
    NAMES.update({f'clavicle_{s}': S + 'Shoulder', f'upperarm_{s}': S + 'Arm', f'lowerarm_{s}': S + 'ForeArm', f'hand_{s}': S + 'Hand',
                  f'thigh_{s}': S + 'UpLeg', f'calf_{s}': S + 'Leg', f'foot_{s}': S + 'Foot', f'ball_{s}': S + 'ToeBase', f'ball_leaf_{s}': S + 'Toe_End'})
    for finger in ('thumb', 'index', 'middle', 'ring', 'pinky'):
        for i in (1, 2, 3): NAMES[f'{finger}_0{i}_{s}'] = f'{S}Hand{finger.capitalize()}{i}'
        NAMES[f'{finger}_04_leaf_{s}'] = f'{S}Hand{finger.capitalize()}4'
missing = set(NAMES) - {n['name'] for n in doc['nodes']}
if missing: sys.exit(f'os absents : {sorted(missing)}')
for n in doc['nodes']:
    if n['name'] in NAMES: n['extras'] = {'ue': n['name']}; n['name'] = NAMES[n['name']]

# Seules les données du maillage et de la peau sont conservées.
doc.pop('animations', None)
used = {}
def keep(i): return used.setdefault(i, len(used))
for m in doc['meshes']:
    for p in m['primitives']:
        p['attributes'] = {k: keep(v) for k, v in p['attributes'].items() if not k.startswith('TEXCOORD')}
        p['indices'] = keep(p['indices'])
for s in doc['skins']: s['inverseBindMatrices'] = keep(s['inverseBindMatrices'])
accessors, views, out = [], [], b''
for old in used:
    a = dict(doc['accessors'][old]); v = dict(doc['bufferViews'][a['bufferView']])
    o = v.get('byteOffset', 0)
    chunk = data[o:o + v['byteLength']]
    v.update(byteOffset=len(out), buffer=0); a['bufferView'] = len(views)
    out += chunk + b'\0' * (-len(chunk) % 4)
    views.append(v); accessors.append(a)
doc.update(accessors=accessors, bufferViews=views, buffers=[{'byteLength': len(out)}])
doc['asset']['copyright'] = 'Mannequin : Quaternius, Universal Animation Library, CC0 1.0'
j = json.dumps(doc, separators=(',', ':'), ensure_ascii=False).encode(); j += b' ' * (-len(j) % 4)
open(dst, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(j) + len(out)) + struct.pack('<I4s', len(j), b'JSON') + j + struct.pack('<I4s', len(out), b'BIN\0') + out)
print(f'RIG : {dst} ({len(NAMES)} os, {len(out) // 1024} ko)')
