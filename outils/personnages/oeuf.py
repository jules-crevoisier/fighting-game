# oeuf.py src.glb out.npz : retire l'ovale de visage lisse laissé par Meshy sous la perruque
import sys,numpy as np,trimesh,fast_simplification as fs
from scipy.spatial import cKDTree
g=trimesh.load(sys.argv[1],force='mesh',process=False); V=np.array(g.vertices); V=np.c_[V[:,0],-V[:,2],V[:,1]]; F=np.array(g.faces); u,i=np.unique(np.round(V,6),axis=0,return_inverse=True); F=i.ravel()[F]; F=F[(F[:,0]!=F[:,1])&(F[:,1]!=F[:,2])&(F[:,0]!=F[:,2])]
P,T=fs.simplify(u.astype(np.float32),F.astype(np.int32),target_count=260000,agg=4); P=P.astype(float)
n=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]]); n/=np.linalg.norm(n,axis=1)[:,None]+1e-12; c=P[T].mean(1); import scipy.sparse as sp,scipy.sparse.csgraph as cg
E=trimesh.graph.face_adjacency(T); seuil=np.cos(np.radians(float(sys.argv[3]) if len(sys.argv)>3 else 7)); m=(n[E[:,0]]*n[E[:,1]]).sum(1)>seuil
gr=np.where((abs(c[:,0]+.08)<.1)&(abs(c[:,2]+.3)<.1)&(n[:,1]<-.8)&(c[:,1]<-.3))[0]; L=cg.connected_components(sp.coo_matrix((np.ones(m.sum()),E[m].T),(len(T),)*2),directed=False)[1]; ok=np.isin(L,np.unique(L[gr]))
M=sp.coo_matrix((np.ones(2*len(E)),(np.r_[E[:,0],E[:,1]],np.r_[E[:,1],E[:,0]])),(len(T),)*2).tocsr()
for _ in range(6): ok=ok|(np.asarray(M@ok.astype(float)).ravel()>=2)      # bouche les trous de la zone
for _ in range(2): ok=ok|(np.asarray(M@ok.astype(float)).ravel()>=1)
print('ovale',ok.sum(),c[ok].min(0),c[ok].max(0)); ret=ok|((c[:,0]>-.02)&(c[:,1]<-.44)&(c[:,2]<.135)); T=T[~ret]
L=cg.connected_components(sp.coo_matrix((np.ones(len(T)*2),(np.r_[T[:,0],T[:,1]],np.r_[T[:,1],T[:,2]])),(len(P),)*2),directed=False)[1]; z=np.bincount(L[T[:,0]]); T=T[z[L[T[:,0]]]>400]; print('morceaux',np.sort(z)[::-1][:8]); us=np.unique(T); mp=np.full(len(P),-1); mp[us]=np.arange(len(us)); np.savez(sys.argv[2],V=P[us],F=mp[T]); trimesh.Trimesh(np.c_[P[us][:,0],P[us][:,2],-P[us][:,1]],mp[T],process=False).export('/tmp/oeuf.glb'); print(len(T))
