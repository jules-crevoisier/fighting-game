# greffer_formes.py rig.glb ancien_modele.glb nouveau_modele.glb sortie.glb forme[,forme] : ajoute (ou remplace) des formes de visage dans un rig déjà fait.
# Os, poids, triangles, UV et ordre des sommets restent identiques ; les sommets de repos déplacés entre les deux modèles (dent ébréchée) suivent.
import sys,json,struct,numpy as np
from scipy.spatial import cKDTree
rig,vieux,neuf,sortie,noms=sys.argv[1:6]; noms=noms.split(',')
TY={5121:np.uint8,5123:np.uint16,5125:np.uint32,5126:np.float32}; NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}
class Glb:
    def __init__(s,f):
        d=open(f,'rb').read(); n=struct.unpack('<I',d[12:16])[0]; s.j=json.loads(d[20:20+n]); s.b=bytearray(d[28+n:28+n+struct.unpack('<I',d[20+n:24+n])[0]])
    def vue(s,v,off,t,n,k):
        v=s.j['bufferViews'][v]; t=np.dtype(t); return np.ndarray((n,k),t,s.b,v.get('byteOffset',0)+off,(v.get('byteStride') or t.itemsize*k,t.itemsize))
    def lire(s,i):
        a=s.j['accessors'][i]; k=NC[a['type']]; r=np.array(s.vue(a['bufferView'],a.get('byteOffset',0),TY[a['componentType']],a['count'],k)) if 'bufferView' in a else np.zeros((a['count'],k),np.float32)
        if 'sparse' in a: q=a['sparse']; ix=s.vue(q['indices']['bufferView'],q['indices'].get('byteOffset',0),TY[q['indices']['componentType']],q['count'],1)[:,0]; r[ix]=s.vue(q['values']['bufferView'],q['values'].get('byteOffset',0),np.float32,q['count'],k)
        return r
    def ecrire(s,i,ou,val):   # sommets de repos seulement (accès dense)
        a=s.j['accessors'][i]; assert 'sparse' not in a; s.vue(a['bufferView'],a.get('byteOffset',0),np.float32,a['count'],3)[ou]=val
    def ajouter(s,M):
        while len(s.b)%4: s.b.append(0)
        M=np.ascontiguousarray(M,np.float32); s.j['bufferViews'].append(dict(buffer=0,byteOffset=len(s.b),byteLength=M.nbytes)); s.b+=M.tobytes(); s.j['accessors'].append(dict(bufferView=len(s.j['bufferViews'])-1,componentType=5126,count=len(M),type='VEC3',min=M.min(0).tolist(),max=M.max(0).tolist())); return len(s.j['accessors'])-1
    def prims(s): return [(m,p,s.j['materials'][p['material']]['name']) for m in s.j['meshes'] for p in m['primitives']]
R,A,N=Glb(rig),Glb(vieux),Glb(neuf); pr=lambda g,mat:[(m,p) for m,p,n in g.prims() if n==mat and p.get('targets')][0]
yh=lambda g,p:g.lire(p['attributes']['POSITION'])[:,1].max(); dy=yh(R,pr(R,'peau_tete')[1])-yh(A,pr(A,'peau_tete')[1]); print('décalage en hauteur',round(float(dy),5))
faits=set()
for m,p,mat in R.prims():
    if not p.get('targets'): continue
    nt=m['extras']['targetNames']; faits.add(id(m)); iz=p['targets'][nt.index('calme')]['POSITION']
    if mat not in('peau_tete','yeux'): p['targets']+=[{'POSITION':iz} for n in noms if n not in nt]; continue
    pa,pn=pr(A,mat)[1],pr(N,mat)[1]; ma=pr(N,mat)[0]; at=lambda g,q,k:g.lire(q['attributes'][k])
    Pa,Pn,Ua,Un,Nn=at(A,pa,'POSITION'),at(N,pn,'POSITION'),at(A,pa,'TEXCOORD_0'),at(N,pn,'TEXCOORD_0'),at(N,pn,'NORMAL'); assert len(Pa)==len(Pn) and np.abs(Ua-Un).max()<1e-6,'ordre des sommets différent'
    P,U=at(R,p,'POSITION'),at(R,p,'TEXCOORD_0'); d,i=cKDTree(np.c_[Pa+[0,dy,0],Ua*.05]).query(np.c_[P,U*.05]); ok=d<2e-5; i=np.where(ok,i,0)
    print(mat,'reconnus',int(ok.sum()),'/',len(P),'modèle',len(Pa))
    # contrôle : une forme existante doit être retrouvée à l'identique
    t0=nt.index('cri'); e=np.abs(R.lire(p['targets'][t0]['POSITION'])-A.lire(pa['targets'][t0]['POSITION'])[i])[ok].max(); print('  écart sur « cri »',float(e)); assert e<2e-4
    bouge=ok&(np.abs(Pn-Pa).max(1)[i]>1e-6)
    if bouge.any(): R.ecrire(p['attributes']['POSITION'],bouge,(P+(Pn-Pa)[i])[bouge]); R.ecrire(p['attributes']['NORMAL'],bouge,Nn[i][bouge]); print('  sommets de repos déplacés',int(bouge.sum()))
    for n in noms:
        M=np.where(ok[:,None],N.lire(pn['targets'][ma['extras']['targetNames'].index(n)]['POSITION'])[i],0)
        if n in nt: a=p['targets'][nt.index(n)]['POSITION']; R.ecrire(a,slice(None),M); R.j['accessors'][a].update(min=np.float32(M).min(0).tolist(),max=np.float32(M).max(0).tolist())   # déjà greffée : remplacée sur place
        else: p['targets'].append({'POSITION':R.ajouter(M)})
for m in R.j['meshes']:
    if id(m) in faits: m['extras']['targetNames']+=[n for n in noms if n not in m['extras']['targetNames']]; m['weights']=[0]*len(m['extras']['targetNames'])
while len(R.b)%4: R.b.append(0)
R.j['buffers'][0]['byteLength']=len(R.b); J=json.dumps(R.j,separators=(',',':'),ensure_ascii=False).encode(); J+=b' '*(-len(J)%4)
open(sortie,'wb').write(struct.pack('<4sII',b'glTF',2,28+len(J)+len(R.b))+struct.pack('<I4s',len(J),b'JSON')+J+struct.pack('<I4s',len(R.b),b'BIN\0')+R.b); print('écrit',sortie)
