# foncer_meches.py entree.glb sortie.glb : assombrit les trois mèches mouillées collées au front d'Ilse (coordonnée u des cheveux : 0 racine, 1 pointe).
# Seules les UV changent : os, poids, formes et triangles restent identiques.
import sys,json,struct,numpy as np
d=bytearray(open(sys.argv[1],'rb').read()); n=struct.unpack('<I',d[12:16])[0]; j=json.loads(d[20:20+n]); base=20+n+8; vus=0
def acces(i,k):
    a=j['accessors'][i]; v=j['bufferViews'][a['bufferView']]; assert a['componentType']==5126
    return np.ndarray((a['count'],k),np.float32,d,base+v.get('byteOffset',0)+a.get('byteOffset',0),(v.get('byteStride') or 4*k,4))
tete=max(j['accessors'][p['attributes']['POSITION']]['max'][1] for m in j['meshes'] for p in m['primitives'] if j['materials'][p['material']]['name']=='peau_tete')
cible=np.load('/tmp/w/meches_front.npy')   # positions des trois mèches, hauteur comptée depuis le sommet de la tête
for m in j['meshes']:
    for p in m['primitives']:
        if j['materials'][p['material']]['name']!='cheveux': continue
        P=np.array(acces(p['attributes']['POSITION'],3)); P[:,1]-=tete; uv=acces(p['attributes']['TEXCOORD_0'],2)
        from scipy.spatial import cKDTree
        s=cKDTree(cible).query(P)[0]<8e-4; u=(uv[s,0]-.02)/.96; uv[s,0]=.02+.96*np.minimum(u,.30); vus+=int(s.sum())
print('sommets assombris',vus); open(sys.argv[2],'wb').write(d)
