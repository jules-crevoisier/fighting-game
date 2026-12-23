# cire.py : retaille du ciré d'Ilse. Devant et côté coupés à mi-cuisse, traîne gardée derrière seulement, pour toujours voir les deux jambes
import numpy as np,scipy.sparse as sp,scipy.sparse.csgraph as cg
lis=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def ourlet(W):
    "hauteur de coupe (m) : mi-cuisse devant et sur le côté, puis une diagonale franche vers la traîne"
    x,y=W[:,0],W[:,1]; th=np.degrees(np.arctan2(-(x+.10),-(y-.02))); th=np.where(th<-50,th+360,th)   # 0 devant, 90 côté droit du corps, 180 derrière
    h=.70-.03*lis(20,80,th)-.56*lis(92,158,th); return h+.009*np.sin(th*.55)+.006*np.sin(th*1.7+1)+.012*(np.abs(((th/17)%1)-.5)-.25)
def retaille(W,F,UV,coupe):
    _,i,w=np.unique(W.round(6),axis=0,return_index=True,return_inverse=True); W=W[i]; F=w.ravel()[F]; F_ok=(F[:,0]!=F[:,1])&(F[:,1]!=F[:,2])&(F[:,2]!=F[:,0]); F=F[F_ok]; UV=UV[F_ok]
    e=np.r_[F[:,:2],F[:,1:],F[:,[2,0]]]; l=np.linalg.norm(W[e[:,0]]-W[e[:,1]],axis=1); M=sp.coo_matrix((np.r_[l,l],(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),(len(W),)*2).tocsr(); M.data=np.minimum(M.data,1)
    x,y,z=W.T; pan=np.where((z<.60)&(x<.02))[0]; ma=np.where((z<.675)&(x>-.20)&(x<-.03)&(y<-.175)&(z>.60))[0]; mb=np.where((z<.72)&(x>.08))[0]; mz=np.where(z>.99)[0]
    dp=cg.dijkstra(M,indices=pan,min_only=True); dm=cg.dijkstra(M,indices=np.r_[ma,mb],min_only=True); P=(dp<dm)&(z<.90)
    zone=P[F].all(1)|((z[F].min(1)<.60)&(x[F].max(1)<.1)); n0=len(W); W2,F2,U2=coupe(W,F,UV,ourlet(W)-z,zone)
    L=cg.connected_components(sp.coo_matrix((np.ones(2*len(F2)),(np.r_[F2[:,0],F2[:,1]],np.r_[F2[:,1],F2[:,2]])),(len(W2),)*2),directed=False)[1]; ar=np.linalg.norm(np.cross(W2[F2[:,1]]-W2[F2[:,0]],W2[F2[:,2]]-W2[F2[:,0]]),axis=1)/2; b=np.bincount(L[F2[:,0]],ar); k=b[L[F2[:,0]]]>.015; F2,U2=F2[k],U2[k]
    # ourlet replié : chaque bord coupé reçoit une lèvre vers l'intérieur, sinon la tôle de tissu paraît sans épaisseur
    N=np.zeros_like(W2); n=np.cross(W2[F2[:,1]]-W2[F2[:,0]],W2[F2[:,2]]-W2[F2[:,0]]); [np.add.at(N,F2[:,j],n) for j in range(3)]; N/=np.linalg.norm(N,axis=1)[:,None]+1e-12
    E=np.concatenate([F2[:,[0,1]],F2[:,[1,2]],F2[:,[2,0]]]); UE=np.concatenate([U2[:,[0,1]],U2[:,[1,2]],U2[:,[2,0]]]); key=np.sort(E,1); _,inv,c=np.unique(key,axis=0,return_inverse=True,return_counts=True); m=(c[inv.ravel()]==1)&(np.abs(W2[E][:,:,2]-np.stack([ourlet(W2[E[:,0]]),ourlet(W2[E[:,1]])],1))<.004).all(1)
    E,UE=E[m],UE[m]; bv=np.unique(E); mp=np.full(len(W2),-1); mp[bv]=len(W2)+np.arange(len(bv)); W3=np.r_[W2,W2[bv]-N[bv]*.006+[0,0,.004]]; a,b_=E.T; F3=np.r_[F2,np.c_[b_,a,mp[a]],np.c_[b_,mp[a],mp[b_]]]; ua,ub=UE[:,0],UE[:,1]; U3=np.concatenate([U2,np.stack([ub,ua,ua],1),np.stack([ub,ua,ub],1)])
    print('ciré : faces',len(F),'->',len(F3),'bord coupé',len(E)); return W3,F3,U3
