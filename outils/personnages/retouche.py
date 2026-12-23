# retouche.py nom entree sortie : dessine le visage (yeux agrandis, mâchoire, nez, lèvres, cou) dans le repère du visage, en cm
import sys,json,numpy as np; sys.path.insert(0,'/tmp/w'); import visage as VI
nom,a,b=sys.argv[1:4]; e=dict(np.load('/tmp/w/'+a)); k,R,t=float(e['k']),e['R'],e['t']
O=dict(ilse=dict(sym=1.0,court=.94,oeil=1.36,ecart=.12,monte=.05,machoire=.85,menton=1.03,nez=.80,levres=.86,bouche=.94,cou=.80),bastien=dict(sym=0,oeil=1.16,ecart=.05,monte=0,machoire=1.03,menton=1.04,nez=1.0,levres=.86,bouche=1.0,cou=1.0))[nom]
if len(sys.argv)>4: O.update(json.loads(sys.argv[4]))
sm=lambda x,a,b:(lambda u:u*u*(3-2*u))(np.clip((x-a)/(b-a),0,1))
X=(e['V']-t)@R/k; Y=(e['yeux'][:,:3]-t)@R/k; r=e['yeux'][:,3]/k; g=np.ones(len(X))
from scipy.spatial import cKDTree
S=[-1,1,1]; mi=cKDTree(VI.V0).query(VI.V0*S)[1]
if O['sym']:   # aplomb : plan de symétrie recalculé puis moitiés moyennées
    fa=np.arange(9409); A=X[mi][fa]*S; B=X[fa]; a0,b0=A.mean(0),B.mean(0); U_,_,W_=np.linalg.svd((B-b0).T@(A-a0)); Q=U_@np.diag([1,1,np.linalg.det(U_@W_)])@W_   # B ~ Q A
    from scipy.spatial.transform import Rotation as Ro
    h=Ro.from_rotvec(Ro.from_matrix(Q).as_rotvec()/2).as_matrix()  # demi-rotation
    c=b0; X=(X-c)@h; Y=(Y-c)@h; c2=X[fa].mean(0)*0; R=R@h; t=t+ (c*k)@(e['R'].T); m0=(X[fa]+0).mean(0)[0]; X[:,0]-=(X+X[mi]*S)[fa][:,0].mean()/2*0
    dx=(X[fa][:,0]+X[mi][fa][:,0]).mean()/2; X[:,0]-=dx; Y[:,0]-=dx; t=t+np.array([dx,0,0])@R.T*k
    print('dissymétrie avant',np.linalg.norm(X-X[mi]*S,axis=1)[fa].mean().round(3),'cm'); X=X*(1-O['sym']/2)+X[mi]*S*O['sym']/2; Y=Y*(1-O['sym']/2)+Y[::-1]*S*O['sym']/2; r=r*0+r.mean(); up=c[2]; X[:,2]+=c[2]; Y[:,2]+=c[2]; X[:,1]+=c[1]; Y[:,1]+=c[1]; t=t-np.array([0,c[1],c[2]])@R.T*k
    e['R']=R; e['t']=t
mx=Y[:,0].mean(); X[:,0]-=mx; Y[:,0]-=mx
P=X[[3721,3725,3732,2081,0,4275]]; L=X[[6200,6213,6346,6461,5518,5957,5841,5702,5711,5533,6216,6207]] if 0 else None
lm=[5702,5711,5533,6216,6207,6470,5517,5966]; bo=X[lm].mean(0); nez=X[[3751,3756,3721,3725,3732]]; nz=nez.mean(0); jm=X[[1719,1722,2199,1447,966]]; mz=X[1447,2]; print('bouche',bo.round(2),'nez',nz.round(2),'menton',mz.round(2),'oeil',Y.round(2),r.round(2))
rac=O.get('court',1.); zz=X[:,2]; zb=np.clip(zz,mz,2.)-2.; X[:,2]=zz-(1-rac)*zb*(zz<2); bo[2]-=(1-rac)*(bo[2]-2); nz[2]-=0; mz-=(1-rac)*(mz-2)
x,y,z=X.T; av=sm(-y,1.,4.)
f=sm(-z,-bo[2]-2.2,-bo[2]+1.5)*sm(z,mz-3.5,mz-1.); x=x*(1+(O['machoire']-1)*f*1.0); f=sm(-z,-bo[2]+.6,-mz)*sm(z,mz-3,mz-.8)*av; x=x*(1+(O['menton']-1)*f)
f=np.exp(-((z-nz[2])/1.5)**2)*np.exp(-(x/2.4)**4)*av; x=x*(1+(O['nez']-1)*f)
f=np.exp(-((z-bo[2])/1.1)**4)*np.exp(-(x/3.4)**4)*av; z=z+(z-bo[2])*(O['levres']-1)*f; x=x*(1+(O['bouche']-1)*f)
f=sm(-z,-mz+.5,-mz+3.5)*(np.arange(len(X))>=0)*sm(z,mz-10.5,mz-5.5); cy=y[(z<mz-3)&(z>mz-5)&(np.arange(len(X))<11248)].mean(); g2=1+(O['cou']-1)*f; x=x*g2; y=cy+(y-cy)*g2
X=np.c_[x,y,z]; s=O['oeil']; nY=[]
for c,ry in zip(Y,r):
    d=X-c; q=np.sqrt((d[:,0]/2.9)**2+(d[:,2]/2.5)**2+(np.maximum(d[:,1],0)/6)**2); w=(1-sm(q,.42,1.35))*(np.abs(X[:,0])>0)*sm(np.sign(c[0])*X[:,0],.25,1.3)
    dd=d*(s-1)*w[:,None]; dd[:,1]*=.0; dd[:,0]+=np.sign(c[0])*O['ecart']*w; dd[:,2]+=O['monte']*w; X=X+dd; g+=(s-1)*w
    nr=ry*s; nY.append(np.r_[c+[np.sign(c[0])*O['ecart'],nr-ry,O['monte']],nr])
nY=np.array(nY); 
if nom=='ilse':   # incisive cassée : coin bas externe relevé
    F=VI.F[VI.MAT=='M_Teeth']; q=np.unique(F[F>=0]); W=VI.V0[q]; m=(W[:,0]>.0)&(W[:,0]<.89)&(W[:,1]<-9.6)&(W[:,2]<-.7)&(W[:,2]>-3.6); w=sm(W[:,0],.25,.75)*sm(-W[:,2],2.2,3.4)*m; X[q,2]+=w*.42; print('dent',int((w>0).sum()))
X[:,0]+=mx; nY[:,0]+=mx
e['V']=X@R.T*k+t; e['yeux']=np.c_[nY[:,:3]@R.T*k+t,nY[:,3]*k]; e['g']=g; np.savez('/tmp/w/'+b,**e)
