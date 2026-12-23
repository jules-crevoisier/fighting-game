# coiffer3.py sortie [json] : pose la coiffure rejetée en arrière (ich3.npz) sur le crâne d'Ilse, en cm dans le repère du visage
import sys,json,numpy as np; sys.path.insert(0,'/tmp/w'); import visage as VI
from scipy.spatial import cKDTree
O=dict(s=[18.6,16.6,17.6],o=[.2,3.5,7.55],rot=0.,pousse=1.); 
if len(sys.argv)>2: O.update(json.loads(sys.argv[2]))
e=np.load('enr_it1r.npz'); k,R,t=float(e['k']),e['R'],e['t']; Hd=(e['V']-t)@R/k; ox=(((e['yeux'][:,:3]-t)@R/k).mean(0))[0]; Hd[:,0]-=ox
d=np.load('ich3.npz'); X=d['V'].astype(float)*np.array(O['s']); a=np.radians(O['rot']); X=X@np.array([[1,0,0],[0,np.cos(a),-np.sin(a)],[0,np.sin(a),np.cos(a)]]).T+np.array(O['o'])
X[:,1]-=np.clip(4.-X[:,2],0,14)*.34*np.clip((X[:,1]-1.5)/3,0,1)      # la nuque suit le cou
# gonflement doux là où la peau traverserait
V0=VI.V0[:11248]; S=Hd[:11248]; c=np.array([0,0.,3.5]); sc=(S[:,2]>9.5)|((S[:,1]>-3.0)&(S[:,2]>4.0))|((S[:,1]>2.5)&(S[:,2]>-2)); G=S[sc][::6]; rg=np.linalg.norm(G-c,axis=1); ug=(G-c)/rg[:,None]
r=np.linalg.norm(X-c,axis=1); u=(X-c)/r[:,None]; T=cKDTree(u); need=np.array([max(0,g+.25-np.percentile(r[v],85)) if len(v)>5 else 0 for g,v in zip(rg,T.query_ball_point(ug,.05))]); print('à gonfler (cm)',np.percentile(need,[50,90,100]).round(2))
D,I=cKDTree(ug).query(u,k=40); w=np.exp(-(D/.14)**2)+1e-9; sh=(w*need[I]).sum(1)/w.sum(1)*O['pousse']*np.clip(1-(D[:,0]-.1)/.4,0,1); X=X+u*sh[:,None]
# racines sombres : près de la naissance avant et du crâne
dd=cKDTree(S).query(X)[0]; g=np.clip((dd-.25)/2.6,0,1); av=np.linalg.norm((X-[0,-8.2,10.4])/[4.,3.,2.6],axis=1); g=np.minimum(g,np.clip((av-.35)/1.1,0,1)); g=g*g*(3-2*g)
X[:,0]+=ox; np.savez(sys.argv[1],V=X@R.T*k+t,F=d['F'],T=g)
