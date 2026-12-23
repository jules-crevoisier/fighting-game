# enrouler.py sculpture.glb reperes.npz sortie.npz [echelle_m]  : enroule la topologie ICT (MIT) sur la sculpture
import sys,numpy as np,trimesh,scipy.sparse as sp,scipy.sparse.linalg as sl
from scipy.spatial import cKDTree
src,lmf,out=sys.argv[1:4]
d=np.load('/tmp/w/ict.npz'); V0=d['V'].copy(); F=d['F']; NV=14062; NS=11248
Ft=F[:14034]; Q=Ft[Ft[:,3]>=0]; T=np.r_[Ft[:,:3],Q[:,[0,2,3]]]
g=trimesh.load(src,force='mesh',process=False); G=np.array(g.vertices); G=np.c_[G[:,0],-G[:,2],G[:,1]]; GF=np.array(g.faces)
# plus gros morceau
import scipy.sparse.csgraph as cg
uniq,inv=np.unique(np.round(G,5),axis=0,return_inverse=True); inv=inv.ravel()
E=np.r_[GF[:,:2],GF[:,1:]]; n=len(uniq); lab=cg.connected_components(sp.coo_matrix((np.ones(len(E)),(inv[E[:,0]],inv[E[:,1]])),(n,n)),directed=False)[1][inv]
best=max(np.unique(lab),key=lambda k:np.prod(np.ptp(G[lab==k],axis=0)) if (lab==k).sum()>1000 else 0); keep=lab==best
fk=keep[GF[:,0]]; m=trimesh.Trimesh(G,GF[fk],process=False); GN=np.array(m.vertex_normals); G=G[keep]; GN=GN[keep]
print('sculpture',len(G),G.min(0),G.max(0))
def normales(V):
    N=np.zeros_like(V); c=np.cross(V[T[:,1]]-V[T[:,0]],V[T[:,2]]-V[T[:,0]])
    for k in range(3): np.add.at(N,T[:,k],c)
    return N/(np.linalg.norm(N,axis=1,keepdims=True)+1e-12)
a=np.load('/tmp/w/lm_ict.npz'); b=np.load(lmf); L=np.isfinite(a['Q'][:,0])&np.isfinite(b['Q'][:,0])
# repère ICT -> sommet : rayon vu de face, parmi les sommets tournés vers l'avant
N0=normales(V0[:NV]); av=np.where((N0[:NS,1]<.15))[0]; av=av[av<9409]
t2=cKDTree(V0[av][:,[0,2]]); Lm=np.where(L)[0]; src_xz=a['Q'][Lm][:,[0,2]]; dd,ii=t2.query(src_xz); vi=av[ii]
# tenue des yeux : iris MediaPipe (468+) ignorés
ok=(dd<.35)&(Lm<468)&(b['N'][Lm][:,1]<-.05); Lm=Lm[ok]; vi=vi[ok]; tgt=b['Q'][Lm]
def simil(A,B):
    ca,cb=A.mean(0),B.mean(0); U,s,Vt=np.linalg.svd((B-cb).T@(A-ca)); D=np.diag([1,1,np.sign(np.linalg.det(U@Vt))]); R=U@D@Vt; k=(s*np.diag(D)).sum()/((A-ca)**2).sum(); return k,R,cb-k*R@ca
k,R,t=simil(V0[vi],tgt); print('echelle',k,'residu',np.linalg.norm(V0[vi]@R.T*k+t-tgt,axis=1).mean()/k)
# identité + expressions : premiers modes, ridge
I=d['I'][:60]; X=[e for e in d.files if e.startswith('E_') and ('mouth' in e or 'brow' in e or 'Squint' in e or 'jaw' in e or 'Blink' in e)]
B=np.concatenate([I,np.stack([d[e] for e in X])])
c=np.zeros(len(B))
for it in range(4):
    Vc=V0+np.tensordot(c,B,1); k,R,t=simil(Vc[vi],tgt)
    y=((tgt-t)@R/k-V0[vi]).ravel(); A=B[:,vi].reshape(len(B),-1).T; lam=np.r_[np.full(60,.6),np.full(len(X),25.)]
    c=np.linalg.solve(A.T@A+np.diag(lam),A.T@y)
print('residu pca',np.linalg.norm((V0[vi]+np.tensordot(c,B[:,vi],1))@R.T*k+t-tgt,axis=1).mean()/k)
Vall=(V0+np.tensordot(c,B,1))@R.T*k+t
V=Vall[:NV].copy(); 
# arêtes, laplacien
E=np.unique(np.sort(np.concatenate([np.c_[Ft[:,i],Ft[:,j]] for i,j in((0,1),(1,2),(2,3),(3,0))]+[Ft[:,[2,0]][Ft[:,3]<0]]),axis=1),axis=0); E=E[(E[:,0]>=0)&(E[:,0]!=E[:,1])]
rows=np.arange(len(E)); M=sp.coo_matrix((np.r_[np.ones(len(E)),-np.ones(len(E))],(np.r_[rows,rows],E.T.ravel())),(len(E),NV)).tocsr()
adj=sp.coo_matrix((np.ones(2*len(E)),(np.r_[E[:,0],E[:,1]],np.r_[E[:,1],E[:,0]])),(NV,NV)).tocsr(); deg=np.array(adj.sum(1)).ravel(); Lap=sp.eye(NV)-sp.diags(1/np.maximum(deg,1))@adj
# zones sans aimantation : bord interne paupières/lèvres/narines (à moins de 3 anneaux du creux)
creux=np.zeros(NV); creux[NS:]=1
near=creux.copy()
for _ in range(2): near=np.maximum(near,(adj@near>0)*1.)
libre=near>0
tree=cKDTree(G); LMk=len(vi); Pl=sp.coo_matrix((np.ones(LMk),(np.arange(LMk),vi)),(LMk,NV)).tocsr()
diag=np.ptp(G[:,2])
for it,(al,be,rmax) in enumerate([(60,8,.12),(30,6,.1),(15,5,.08),(8,4,.06),(4,3,.05),(2,2,.04),(1,1.5,.03),(.5,1,.025),(.25,.8,.02),(.12,.6,.015),(.06,.4,.012),(.03,.3,.01),(.03,.3,.01)]):
    N=normales(V); D,I2=tree.query(V[:NS],k=6,workers=-1)
    comp=(GN[I2]*N[:NS,None]).sum(2); cost=D+(comp<.5)*1e3; j=cost.argmin(1); r=np.arange(NS); P=G[I2[r,j]]; dist=D[r,j]; w=((comp[r,j]>.5)&(dist<rmax*diag)&~libre[:NS]).astype(float)
    # distance au plan : on ne garde que la composante normale à la fin
    if it>6: P=V[:NS]+((P-V[:NS])*GN[I2[r,j]]).sum(1,keepdims=True)*GN[I2[r,j]]
    W=sp.diags(np.r_[w,np.zeros(NV-NS)]); A=W+al*(M.T@M)*.5+al*4*(Lap.T@Lap)+be*(Pl.T@Pl)+1e-6*sp.eye(NV)
    rhs=W@np.r_[P-V[:NS],np.zeros((NV-NS,3))]+be*(Pl.T@(tgt-V[vi]))
    # déplacement lissé depuis l'état courant
    lu=sl.splu(A.tocsc()); V=V+lu.solve(np.asarray(rhs))
# relâchement : le déplacement redevient lisse dans le plan tangent, puis retour sur la sculpture ; fort sous la mâchoire, au cou et aux oreilles, léger sur les traits
x0=V0[:NV]; ore=(np.abs(x0[:,0])>6.6)&(x0[:,1]>-2.2)&(x0[:,2]>-3.5)&(x0[:,2]<6)&(np.abs(x0[:,1])<4)
fort=np.clip((-5.2-x0[:,2]-.25*np.maximum(-x0[:,1]-6,0))/2,0,1); fort=np.maximum(fort,np.clip((np.abs(x0[:,0])-5)/1.5,0,1)); lam=.12+.8*fort; lam[ore]=.95; lam[near>0]=.0
Pn=sp.diags(1/np.maximum(deg,1))@adj; ref=Vall[:NV]
for it in range(140):
    U=V-ref; dU=Pn@U-U; N=normales(V); 
    if it%2: dU-= (dU*N).sum(1,keepdims=True)*N*(~ore[:,None])
    V=V+dU*lam[:,None]
    if it%5==4:
        D,I2=tree.query(V[:NS],k=6,workers=-1); N=normales(V); comp=(GN[I2]*N[:NS,None]).sum(2); j=(D+(comp<.4)*1e3).argmin(1); r=np.arange(NS); P=G[I2[r,j]]; n=GN[I2[r,j]]; w=((comp[r,j]>.4)&(D[r,j]<.03*diag)&~libre[:NS])*(1-.35*ore[:NS]); V[:NS]+=((P-V[:NS])*n).sum(1,keepdims=True)*n*w[:,None]
L2=np.linalg.norm(V[E[:,0]]-V[E[:,1]],axis=1)/(np.linalg.norm(ref[E[:,0]]-ref[E[:,1]],axis=1)+1e-9); print('etirement max',L2.max(),'min',L2.min())
print('ecart median/95 (% tete)',np.percentile(np.linalg.norm(G[tree.query(V[:NS][~libre[:NS]])[1]]-V[:NS][~libre[:NS]],axis=1),[50,95])/diag*100)
# pièces rigides : similitude locale depuis la cavité qui les porte
W=Vall.copy(); W[:NV]=V
def porter(idx,ref,rigide=True):
    kk,RR,tt=simil(Vall[ref],V[ref]); W[idx]=Vall[idx]@RR.T*kk+tt
r_=lambda a,b:np.arange(a,b+1)
porter(r_(14062,21450),r_(11248,13293))
for idx,ref in (((21451,23020),(13294,13677)),((23021,24590),(13678,14061))): porter(r_(*idx),r_(*ref))
yeux=[]
for (a0,b0),(p0,p1) in (((21451,22220),(13294,13678)),((23021,23790),(13678,14062))):
    q=W[a0:b0+1]; A=np.c_[2*q,np.ones(len(q))]; s4=np.linalg.lstsq(A,(q**2).sum(1),rcond=None)[0]; ce=s4[:3]; ra=np.sqrt(s4[3]+ce@ce)
    cap=W[a0:b0+1]; yeux.append(np.r_[ce,ra])
    u=W[:NV]-ce; dd=np.linalg.norm(u,axis=1); m=(dd<ra*1.045)&(np.arange(NV)<NS); W[:NV][m]=ce+u[m]/dd[m,None]*ra*1.045
    print('oeil',ce,ra,'pousses',m.sum())
# fluides, cils : suivent la paupière la plus proche
kd=cKDTree(Vall[:NV]); idx=r_(24591,26718); dq,iq=kd.query(Vall[idx],k=4); w=1/(dq+1e-6); w/=w.sum(1,keepdims=True); W[idx]=Vall[idx]+((V-Vall[:NV])[iq]*w[...,None]).sum(1)
np.savez(out,V=W,V0=V0,k=k,R=R,t=t,c=c,yeux=np.array(yeux),base=Vall); print('ok')
