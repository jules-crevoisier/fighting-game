# coiffer3.py sortie [json] : pose la coiffure rejetée en arrière (ich3.npz) sur le crâne d'Ilse, en cm dans le repère du visage
import sys,json,numpy as np; sys.path.insert(0,'/tmp/w'); import visage as VI
from scipy.spatial import cKDTree
O=dict(s=[18.6,16.6,17.6],o=[.2,3.5,7.55],rot=0.,pousse=1.,h0=1.6,couche=.20,recul=.75); 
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
# --- couchée par l'eau : hauteur au-dessus du crâne comprimée, le trop-plein part vers l'arrière
def crane(Q,k=24):
    dd,i=TS.query(Q,k=k); w=1/(dd+.3); w/=w.sum(1)[:,None]; n=(NS[i]*w[...,None]).sum(1); n/=np.linalg.norm(n,axis=1)[:,None]; return n,((Q-(S[i]*w[...,None]).sum(1))*n).sum(1)
NS=(VI.normales(e['V'])@R)[:11248]; TS=cKDTree(S); n,h=crane(X); h2=np.where(h<O['h0'],h,O['h0']+(h-O['h0'])*O['couche']); ex=np.maximum(h-h2,0); arr=np.array([0,1.,-.35]); tg=arr-(n@arr)[:,None]*n; tg/=np.linalg.norm(tg,axis=1)[:,None]+1e-9
haut=np.clip((X[:,2]-1.5)/3,0,1); X=X+(-n*ex[:,None]+tg*(ex*O['recul'])[:,None])*haut[:,None]
F0=d['F']
import scipy.sparse as sp   # petits trous de la sculpture effacés : lissage qui garde le volume
_E=np.concatenate([F0[:,[0,1]],F0[:,[1,2]],F0[:,[2,0]]]); _M=sp.coo_matrix((np.ones(2*len(_E)),(np.r_[_E[:,0],_E[:,1]],np.r_[_E[:,1],_E[:,0]])),(len(X),)*2).tocsr(); _M.data[:]=1; _M=sp.diags(1/np.maximum(np.asarray(_M.sum(1)).ravel(),1))@_M
for _ in range(O.get('lisse',70)): X=X+.6*(_M@X-X); X=X-.61*(_M@X-X)
VS=[X]; FS=[F0]; TT=[np.c_[g,np.zeros(len(g))]]; nb=len(X); info=[]
SG=-1.
def meche(p,larg,ep,vis=0.,m=14,ns=20,rac=.0,plat=(1,0,0),fin=.0,ecl=None,clair=2.2):    # mèche mouillée : lame pointue à trois arêtes, le long d'une courbe
    global nb
    p=np.array(p,float); q=np.linspace(0,1,ns+1); from math import comb; N=len(p)-1; C=sum(comb(N,i)*((1-q)**(N-i)*q**i)[:,None]*p[i] for i in range(N+1)); Tn=np.gradient(C,axis=0); Tn/=np.linalg.norm(Tn,axis=1)[:,None]; a=np.array(plat,float); P=[];tt=[]
    for s in range(ns+1):
        a=a-(a@Tn[s])*Tn[s]; a/=np.linalg.norm(a); b=np.cross(Tn[s],a); t=q[s]; w=larg*(.62+.95*t-1.57*t**2.3)*(1-t**7)+.015; e_=ep*(.8+.5*t-1.3*t**2)+.012; ra=min(1.,.03+(t/fin)**.7) if fin else 1.; w*=ra; e_*=ra; r=vis*t; aa=a*np.cos(r)+b*np.sin(r); bb=np.cross(Tn[s],aa)
        for j in range(m): th=2*np.pi*j/m; cr=np.cos(th); P.append(C[s]+aa*cr*w+bb*np.sin(th)*e_*(1+.30*np.cos(cr*7.+.8)*(1-t*.6))); tt.append((rac+(1-rac)*min(1,t*clair)**(1.3 if clair<2.3 else 1.9),0. if ecl is None or np.sin(th)*ecl[3]<-.05 else max(0.,1-.5*(abs(t-ecl[0]-.10*cr)/ecl[1]+abs(cr-ecl[2])/.30))))
    Fq=[]
    for s in range(ns):
        for j in range(m): A=s*m+j; B=s*m+(j+1)%m; Fq+=[[A,B,B+m],[A,B+m,A+m]]
    P.append(C[-1]); tt.append((1,0)); Fq+=[[ns*m+j,ns*m+(j+1)%m,(ns+1)*m] for j in range(m)]; P=np.array(P); VS.append(P); FS.append(np.array(Fq)+nb); TT.append(np.array(tt)); nb+=len(P); info.append([C[0],C[ns//3],C[2*ns//3],C[-1]])
# nageoire de nuque : quatre pointes qui partent en arrière
yn=S[(abs(S[:,0])<1.5)&(abs(S[:,2]-1)<1)][:,1].max(); print('nuque y',yn.round(2))
for x0,z0,L,la,re in ((.6,4.6,9.5,2.5,.6),(-1.9,2.0,11.5,2.7,1.6),(1.7,-.4,10.5,2.5,.9),(-.5,-3.4,8.0,2.1,1.5)):
    ys=lambda z:S[(abs(S[:,0]-x0)<1.2)&(abs(S[:,2]-z)<.9)][:,1].max(); z1=z0+4.2; meche([[x0*.8,ys(z1)+.2,z1],[x0,ys(z0+1.5)+3.0,z0+2.4],[x0*1.25,ys(z0)+L*.42,z0-2.6],[x0*1.5,ys(z0)+L*.72,z0-3.4],[x0*1.6,ys(z0)+L,z0-3.6+re]],la,.80,vis=.35*np.sign(x0),rac=.30,plat=(.30,.1,1))
nuq=len(info)
# une seule mèche courte sur le front, au-dessus du sourcil
yf=S[(abs(S[:,0]-1.2)<.8)&(abs(S[:,2]-9.2)<.7)][:,1].min(); meche([[.4,yf+1.7,11.4],[.9,yf-1.5,11.9],[2.1,yf-1.7,9.6],[2.5,yf-.55,7.2]],.85,.30,vis=.3,rac=.1,plat=(1,0,.2),fin=.15)
# deux mèches fines devant les oreilles, jusqu'à la pommette
for sg in (1,-1):
    px=lambda y,z:np.abs(S[(np.sign(S[:,0])==sg)&(abs(S[:,1]-y)<.9)&(abs(S[:,2]-z)<.8)][:,0]).max()
    q=[(-1.6,6.6,.15),(-3.3,5.2,.35),(-3.7,2.6,.30),(-3.9,.4,.30),(-4.6+.5*(sg<0),-1.6+.7*(sg<0),.12)]; meche([[sg*(px(y,z)+d_),y,z] for y,z,d_ in q],.50 if sg>0 else .40,.20,vis=.3*sg,rac=.15,plat=(0,1,0),fin=.2)
# mèches fines, inégales, couchées par-dessus les grosses
hx=cKDTree(X[:,:2])
def dessus(x,y):
    v=hx.query_ball_point([x,y],.45); return X[v][:,2].max() if v else np.nan
_r=np.linalg.norm(X-c,axis=1); _T=cKDTree((X-c)/_r[:,None])
def sur(f,a): u_=np.array([np.sin(f),-np.cos(a)*np.cos(f),np.sin(a)*np.cos(f)]); v=_T.query_ball_point(u_,.10); return u_,(np.percentile(_r[v],92) if len(v) else np.nan)
for n_,(f0,a0,a1,la,df,ec,lev) in enumerate(((-51,35,138,2.5,14,.40,1.2),(-35,37,150,2.4,20,.33,1.8),(-20,33,160,3.4,24,.42,1.5),(4,32,158,3.9,20,.30,2.6),(29,36,150,3.1,4,.40,1.6),(50,34,136,2.5,-8,.33,1.1))):
    ts=np.linspace(0,1,9); fs_=np.radians(f0+df*ts**1.5); as_=np.radians(a0+(a1-a0)*ts); q=[sur(f,a) for f,a in zip(fs_,as_)]; rr=np.array([v for _,v in q]); ok=np.isfinite(rr); rr=np.interp(ts,ts[ok],rr[ok]); rr=np.convolve(np.pad(rr,1,'edge'),[.25,.5,.25],'valid')
    off=np.interp(ts,[0,.12,.3,.75,1],[-.8,-.15,.15,.35,lev])+.32*(n_%2)*np.clip(ts*4,0,1); f=fs_[0]; meche([c+u_*(v+o_) for (u_,_),v,o_ in zip(q,rr,off)],la,.55,vis=.22*np.sign(f0),rac=.0,plat=(np.cos(f),np.cos(as_[0])*np.sin(f),-np.sin(as_[0])*np.sin(f)),fin=.20,ecl=(ec,.15,-.12*np.sign(f0),SG),clair=2.5)
_u=(X-c)/_r[:,None]; _f=np.degrees(np.arcsin(np.clip(_u[:,0],-1,1))); _a=np.degrees(np.arctan2(_u[:,2],-_u[:,1])); _p=lambda x,a,b:np.clip((x-a)/(b-a),0,1)
TT[0][:,0]*=1-.85*_p(_a,30,40)*_p(-_a,-120,-85)*_p(-abs(_f),-62,-50)
VS[0]=c+_u*(_r-1.0*_p(_a,40,56)*_p(-_a,-140,-115)*_p(-abs(_f),-58,-44))[:,None]   # la base s'efface sous les grandes mèches
X=np.concatenate(VS); _g=(_a<66)&(abs(_f)<60)&(_a>15); FS[0]=FS[0][~_g[FS[0]].all(1)]; F0=np.concatenate(FS); g=np.concatenate(TT)
monde=lambda Q:((np.asarray(Q)+[ox,0,0])@R.T*k+t); json.dump(dict(nuque=[monde(i).tolist() for i in info[:nuq]],front=monde(info[nuq]).tolist()),open('/tmp/w/meches.json','w'))
np.savez(sys.argv[1],V=monde(X),F=F0,T=g,LIBRE=len(FS[0]))
