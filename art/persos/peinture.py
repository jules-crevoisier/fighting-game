"""Étape 2 : déplier et peindre. Les couleurs ne viennent pas de Meshy : son
rendu sert seulement à reconnaître les matières, chaque matière reçoit ensuite
un numéro d'encre du nuancier et des bords nets.

python art/persos/peinture.py maillage.npz segment.glb perso.json sortie.npz sortie-encres.png
"""
import sys, json, io
import bpy, bmesh, numpy as np
from PIL import Image
from scipy.spatial import cKDTree
import trimesh
S=2048
src,seg,conf,out,png=sys.argv[1:6]
C=json.load(open(conf)); H=C['taille']
d=np.load(src); V,Tt,N=d['v'],d['t'],d['n']
impose=np.full(len(Tt),-1)                      # encre fixée par le matériau du rig (gants, revers)
if 'matiere' in d:
    noms_=[k['nom'] for k in C['encres']]
    impose=np.array([noms_.index(n) if n in noms_ else -1 for n in d['noms'].tolist()])[d['matiere']]

# --- 1. couleurs de repérage, échantillonnées densément sur la sculpture
g=trimesh.load(seg,process=False,force='mesh')
img=np.asarray(g.visual.material.baseColorTexture.convert('RGB')).astype(np.float32)
gv=np.array(g.vertices); lo,hi=gv.min(0),gv.max(0); s=H/(hi[1]-lo[1]); gv=(gv-[(lo[0]+hi[0])/2,lo[1],0])*s
rng=np.random.default_rng(1); tr=np.array(g.faces); uv=np.array(g.visual.uv)
ar=np.linalg.norm(np.cross(gv[tr[:,1]]-gv[tr[:,0]],gv[tr[:,2]]-gv[tr[:,0]]),axis=1)
f=rng.choice(len(tr),1_000_000,p=ar/ar.sum()); r=rng.random((len(f),2)); m=r.sum(1)>1; r[m]=1-r[m]
b=np.c_[1-r.sum(1),r]
P=np.einsum('ij,ijk->ik',b,gv[tr[f]]); Q=np.einsum('ij,ijk->ik',b,uv[tr[f]])
h,w=img.shape[:2]; px=img[np.clip(((1-Q[:,1])*h).astype(int),0,h-1),np.clip((Q[:,0]*w).astype(int),0,w-1)]
names=[k['nom'] for k in C['encres']]
def dist(rgb):                                  # distance teinte + valeur
    o=[]
    for k in C['encres']:
        o.append(np.min([np.linalg.norm(rgb-np.array(q),axis=1) for q in k['repere']],axis=0) if k.get('repere') else np.full(len(rgb),1e9))
    return np.stack(o,1)
lab=dist(px).argmin(1)
def regles(P,lab):                              # corrections écrites à la main, en mètres
    for z in C.get('regles',[]):
        x={'x':np.abs(P[:,0]),'y':P[:,1],'z':P[:,2]}; k=np.ones(len(P),bool)
        for a,(l,u) in z['boite'].items(): k&=(x[a]>=l)&(x[a]<=u)
        if 'de' in z: k&=np.isin(lab,[names.index(n) for n in z['de']])
        if 'plan' in z: a,bb,c,e=z['plan']; k&=(a*x['x']+bb*x['y']+c*x['z']>e)
        lab[k]=names.index(z['vers'])
    return lab
lab=regles(P,lab); tree=cKDTree(P)
# vote de voisinage : bords lissés, taches effacées
nb=tree.query(P,k=C.get('lissage',220),workers=-1)[1]
for _ in range(3):
    L=lab[nb]; cnt=np.stack([(L==i).sum(1) for i in range(len(names))],1); lab=cnt.argmax(1)
lab=regles(P,lab)

# --- 2. dépliage : visage à plat (projection de face), le reste par îlots
F=C['visage']; vis=names.index(F['encre'])
cen=V[Tt].mean(1); fn=np.cross(V[Tt[:,1]]-V[Tt[:,0]],V[Tt[:,2]]-V[Tt[:,0]]); fn/=np.linalg.norm(fn,axis=1,keepdims=True)+1e-12
x0,y0,x1,y1=F['cadre']
face=(fn[:,2]>.12)&(cen[:,2]>F['zmin'])&(cen[:,0]>x0)&(cen[:,0]<x1)&(cen[:,1]>y0)&(cen[:,1]<y1)
face&=lab[tree.query(cen)[1]]==vis
face&=impose<0
bpy.ops.wm.read_factory_settings(use_empty=True)
me=bpy.data.meshes.new('p'); me.from_pydata(V.tolist(),[],Tt.tolist()); o=bpy.data.objects.new('p',me)
bpy.context.collection.objects.link(o); bpy.context.view_layer.objects.active=o; o.select_set(True)
me.uv_layers.new(name='UV')
for i,p in enumerate(me.polygons): p.select=not face[i]
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.uv.smart_project(angle_limit=1.15,island_margin=.003,area_weight=.3,scale_to_bounds=False)
bpy.ops.object.mode_set(mode='OBJECT')
u=np.empty(len(me.loops)*2); me.uv_layers[0].data.foreach_get('uv',u); u=u.reshape(-1,3,2)
R=F['uv']                                       # rectangle du visage dans l'atlas [u0,v0,u1,v1]
# le reste de l'atlas occupe la bande au-dessus du visage
u=u*[1,1-R[3]-.004]+[0,R[3]+.004]
c=V[Tt]; q=np.stack([(c[...,0]-x0)/(x1-x0),(c[...,1]-y0)/(y1-y0)],-1)
u[face]=(q*[R[2]-R[0],R[3]-R[1]]+[R[0],R[1]])[face]

# --- 3. encre de chaque texel
ids=np.zeros((S,S),np.uint8); done=np.zeros((S,S),bool); pos=np.zeros((S,S,3),np.float32); fixe=np.full((S,S),-1,np.int16)
for k in range(len(Tt)):
    a=u[k]*S-.5; l=np.maximum(np.floor(a.min(0)).astype(int)-1,0); e=np.minimum(np.ceil(a.max(0)).astype(int)+2,S)
    X,Y=np.meshgrid(np.arange(l[0],e[0]),np.arange(l[1],e[1]))
    t=np.array([a[1]-a[0],a[2]-a[0]]).T; det=t[0,0]*t[1,1]-t[0,1]*t[1,0]
    if abs(det)<1e-9: continue
    dx,dy=X-a[0,0],Y-a[0,1]; b1=(dx*t[1,1]-dy*t[0,1])/det; b2=(dy*t[0,0]-dx*t[1,0])/det; b0=1-b1-b2
    e_=.7/np.sqrt(abs(det)); ok=(b0>-e_)&(b1>-e_)&(b2>-e_)
    yy,xx=Y[ok],X[ok]; pos[yy,xx]=b0[ok,None]*V[Tt[k,0]]+b1[ok,None]*V[Tt[k,1]]+b2[ok,None]*V[Tt[k,2]]; done[yy,xx]=True; fixe[yy,xx]=impose[k]
yy,xx=np.nonzero(done); pt=pos[yy,xx]
nn=tree.query(pt,k=16,workers=-1)[1]
l=np.stack([(lab[nn]==i).sum(1) for i in range(len(names))],1).argmax(1)
def motifs(pt,l):                               # bandes, liserés : dessinés par le code
    for z in C.get('motifs',[]):
        k=l==names.index(z['sur'])
        for a,(lo_,hi_) in z.get('boite',{}).items():
            cc={'x':np.abs(pt[:,0]),'y':pt[:,1],'z':pt[:,2]}[a]; k&=(cc>=lo_)&(cc<=hi_)
        ax={'x':np.abs(pt[:,0]),'y':pt[:,1],'z':pt[:,2]}[z['axe']]
        k&=((ax-z.get('debut',0))%z['pas'])<z['trait']
        l[k]=names.index(z['vers'])
    return l
# Contours tirés au pinceau : chaque encre est adoucie dans l'atlas puis la plus
# forte l'emporte, ce qui efface la dentelure des échantillons de couleur.
from scipy.ndimage import gaussian_filter
brut=np.full((S,S),255,np.uint8); brut[yy,xx]=l
force=np.full(len(l),-1.,np.float32); doux=l.copy()
for i in np.unique(l):
    g=gaussian_filter((brut==i).astype(np.float32),6,truncate=2.5)[yy,xx]; m=g>force; force[m]=g[m]; doux[m]=i
l=doux
l=motifs(pt,l); k=fixe[yy,xx]; ids[yy,xx]=np.where(k>=0,k,l)
from scipy.ndimage import distance_transform_edt
ii=distance_transform_edt(~done,return_distances=False,return_indices=True); ids=ids[ii[0],ii[1]]
Image.fromarray(ids[::-1]).save(png)

# --- 4. sommets définitifs (dédoublés aux coutures) et normales lissées
A=[[] for _ in V]
adj=np.zeros((0,)); import scipy.sparse as sp
E=np.r_[Tt[:,[0,1]],Tt[:,[1,2]],Tt[:,[2,0]]]; M=sp.coo_matrix((np.ones(len(E)*2),(np.r_[E[:,0],E[:,1]],np.r_[E[:,1],E[:,0]])),shape=(len(V),)*2).tocsr()
M.data[:]=1; M=sp.diags(1/np.maximum(M.sum(1).A1 if hasattr(M.sum(1),'A1') else np.asarray(M.sum(1)).ravel(),1))@M
n=N.copy()
for _ in range(C.get('lissage_normales',2)): n=n*.5+(M@n)*.5; n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-9
if F.get('boule'):                              # visage : normales d'une forme simple, ombre propre
    cx,cy,cz,force=F['boule']; vf=np.zeros(len(V),bool); vf[Tt[face].ravel()]=True
    k=vf*1.; 
    for _ in range(6): k=np.minimum(k,M@k)
    b=V-[cx,cy,cz]; b[:,1]*=.55; b/=np.linalg.norm(b,axis=1,keepdims=True); n=n+(b-n)*(k*force)[:,None]; n/=np.linalg.norm(n,axis=1,keepdims=True)
key=np.c_[Tt.ravel(),np.round(u.reshape(-1,2)*S*4).astype(int)]
_,first,inv=np.unique(key,axis=0,return_index=True,return_inverse=True)
o_=Tt.ravel()[first]; np.savez(out,v=V[o_],n=n[o_],uv=u.reshape(-1,2)[first],t=inv.reshape(-1,3),source=o_,**({'J':d['J'][o_],'W':d['W'][o_]} if 'J' in d else {}))
print('sommets',len(o_),'visage',face.sum(),{names[i]:int((l==i).sum()) for i in range(len(names))})
