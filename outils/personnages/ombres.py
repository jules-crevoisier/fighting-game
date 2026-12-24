# ombres.py nom dossier : masques d'ombre placée, un gris par matière (0,5 neutre, noir force l'ombre, blanc force le jour)
import bpy,sys,json,pickle,numpy as np,cv2; sys.path.insert(0,'/tmp/w'); import visage as VI
from mathutils.bvhtree import BVHTree
from mathutils import Vector
from scipy.ndimage import distance_transform_edt
import scipy.sparse as sp
nom,dos=sys.argv[1:3]; A=pickle.load(open(f'/tmp/a/{nom}.pkl','rb')); PI={p['nom']:p for p in A['pieces']}; NOIR,NEUTRE,JOUR=.14,.5,.78
rg=np.random.default_rng(1)
def normales(V,F):
    n=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]); N=np.zeros_like(V); [np.add.at(N,F[:,k],n) for k in range(3)]; return N/(np.linalg.norm(N,axis=1)[:,None]+1e-12)
def soude(V): _,i=np.unique(V.round(5),axis=0,return_inverse=True); return i.ravel()
def creux(V,F,autres,portee,nr=40,lisse=6):
    "part de ciel cachée autour de chaque point, grandes formes seulement"
    w=soude(V); m=w.max()+1; U=np.zeros((m,3)); U[w]=V; G=w[F]; N=normales(U,G); B=BVHTree.FromPolygons([tuple(p) for p in np.concatenate([U]+[a for a,_ in autres])],[tuple(map(int,f)) for f in np.concatenate([G]+[f+m+sum(len(x) for x,_ in autres[:i]) for i,(_,f) in enumerate(autres)])]); k=np.arange(nr)+.5; ph=k*2.39996; z=np.sqrt(1-k/nr); r=np.sqrt(k/nr); D=np.c_[r*np.cos(ph),r*np.sin(ph),z]
    o=np.zeros(m)
    for i in range(m):
        n=N[i]+[0,0,.35]; n/=np.linalg.norm(n)+1e-9; a=np.cross(n,[0,0,1.] if abs(n[2])<.9 else [1.,0,0]); a/=np.linalg.norm(a); R=np.c_[a,np.cross(n,a),n]; p=Vector(U[i]+N[i]*.006); c=0
        for d in D@R.T:
            if d@N[i]<=0: c+=1; continue
            h=B.ray_cast(p,Vector(d),portee)[3]
            if h is not None: c+=1-.5*h/portee
        o[i]=c/nr
    e=np.concatenate([G[:,[0,1]],G[:,[1,2]],G[:,[2,0]]]); M=sp.coo_matrix((np.ones(2*len(e)),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),(m,m)).tocsr(); M=sp.diags(1/np.maximum(np.asarray(M.sum(1)).ravel(),1))@M
    for _ in range(lisse): o=.4*o+.6*(M@o)
    return o[w]
def raster(U,F,vals,T):
    I=np.zeros((T,T),np.float32); C=np.zeros((T,T),bool)
    for f in F:
        p=np.c_[U[f][:,0]*T-.5,(1-U[f][:,1])*T-.5]; x0,y0=np.maximum(np.floor(p.min(0)).astype(int)-1,0); x1,y1=np.minimum(np.ceil(p.max(0)).astype(int)+2,T)
        if x1<=x0 or y1<=y0: continue
        a,b,c=p; d=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1])
        if abs(d)<1e-9: continue
        Y,X=np.mgrid[y0:y1,x0:x1]; l0=((b[1]-c[1])*(X-c[0])+(c[0]-b[0])*(Y-c[1]))/d; l1=((c[1]-a[1])*(X-c[0])+(a[0]-c[0])*(Y-c[1]))/d; l2=1-l0-l1; m=(l0>-.05)&(l1>-.05)&(l2>-.05); I[y0:y1,x0:x1][m]=(l0*vals[f[0]]+l1*vals[f[1]]+l2*vals[f[2]])[m]; C[y0:y1,x0:x1]|=m
    i=distance_transform_edt(~C,return_distances=False,return_indices=True); return I[i[0],i[1]],C
def tri_uv(p):   # sommets par coin, pour des UV par sommet
    U=np.asarray(p['UV'],float)
    if U.ndim==3: F=np.asarray(p['F']); return U.reshape(-1,2),np.arange(len(F)*3).reshape(-1,3),F.ravel()
    return U,np.asarray(p['F']),np.arange(len(p['V']))
def masque(p,o,T,part,mini):
    "part = part de la surface à l'ombre ; les taches plus petites que mini (m²) sont effacées"
    V,F=np.asarray(p['V'],float),np.asarray(p['F']); ar=np.linalg.norm(np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]),axis=1)/2; of=o[F].mean(1); od=np.argsort(-of); s=of[od][np.searchsorted(np.cumsum(ar[od]),part*ar.sum())]
    w=soude(V); G=w[F]; m=w.max()+1; ow=np.zeros(m); ow[w]=o; import scipy.sparse.csgraph as cg
    for sens in (1,-1):   # îlots d'ombre trop petits, puis trous de jour trop petits
        k=(ow[G].mean(1)-s)*sens>0; H=G[k]; L=cg.connected_components(sp.coo_matrix((np.ones(2*len(H)),(np.r_[H[:,0],H[:,1]],np.r_[H[:,1],H[:,2]])),(m,m)),directed=False)[1]; S=np.bincount(L[H[:,0]],ar[k],minlength=L.max()+1); pt=H[S[L[H[:,0]]]<mini]; q=np.unique(pt); ow[q]=np.where((ow[q]-s)*sens>-.02,s-sens*.02,ow[q])
    U,Ft,ix=tri_uv(p); I,C=raster(U,Ft,ow[w][ix],T); g=np.hypot(*np.gradient(cv2.GaussianBlur(I,(0,0),2)))+1e-5; k=np.clip((I-s)/(g*3)+.5,0,1); print(p['nom'],'seuil',round(float(s),3),'ombre',round(float(k[C].mean()),3)); return NEUTRE+(NOIR-NEUTRE)*k
def ecrit(n,I): cv2.imwrite(f'{dos}/{n}-ombre.png',(np.clip(I,0,1)*255+.5).astype(np.uint8))
R=lambda p:(np.asarray(p['V'],float),np.asarray(p['F']))
if __name__=='__main__':
    X=None; e=dict(np.load('/tmp/w/'+json.load(open('/tmp/w/persos.json'))[nom]['enr'])); T_=A['tete']; tv=e['V'][:11248]@T_['R'].T*T_['s']+T_['t']+T_['cou'][:11248]; tf=VI.F[:11144][:,:3]; q=VI.F[:11144]; q=q[q[:,3]>=0][:,[0,2,3]]; tete=(tv,np.r_[tf,q])
    c=PI['corps']; V=R(c)[0]; H=V[:,2].max(); u=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1)); zc=1.74*.80 if nom=='ilse' else 1.92*.775; haut=u(V[:,2],zc-.05,zc+.02)*(1-u(abs(V[:,0]),.19,.27)); o=creux(*R(c),[tete],.22)*(1-haut); Mc=masque(c,o,2048,.15,.006)
    if nom=='bastien': Mc=np.minimum(Mc,NEUTRE+(NOIR-NEUTRE)*np.load('/tmp/f/_bastien-corps-plis.npy'))
    ecrit('corps',Mc)   # clavicules laissées au jour
    k=[n for n in PI if n in('cire','peignoir')][0]; v=PI[k]; ecrit('caoutchouc_cire' if k=='cire' else 'satin_peignoir',masque(v,creux(*R(v),[R(c)],.16 if k!='cire' else .09),2048,.22 if k!='cire' else .27,.014 if k!='cire' else .007))
    g=PI['gant_g']; G=masque(g,creux(*R(g),[],.06),1024,.16,.0004); ecrit('cuir_gants',np.hstack([G,G]) if nom=='bastien' else G)
    vv,uu=np.mgrid[0:256,0:256]; vv=1-(vv+.5)/256; uu=(uu+.5)/256; H=np.where(vv>.5,1.,np.where(uu<(.16 if nom=='ilse' else .30),.25,.5)); ecrit('cheveux',H)
