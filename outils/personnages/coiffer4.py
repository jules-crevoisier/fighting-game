# coiffer4.py sortie : coiffure d'Ilse, tout en mèches dessinées. Raie à droite, grande masse balayée vers l'arrière et la gauche, tempes courtes, trois tailles, mèches mouillées au front
import sys,json,numpy as np; sys.path.insert(0,'/tmp/w'); import visage as VI
from scipy.spatial import cKDTree
from math import comb
e=np.load('enr_it1r.npz'); k,R,t0=float(e['k']),e['R'],e['t']; Hd=(e['V']-t0)@R/k; ox=(((e['yeux'][:,:3]-t0)@R/k).mean(0))[0]; Hd[:,0]-=ox
S=Hd[:11248]; c=np.array([0,0.,3.5]); rS=np.linalg.norm(S-c,axis=1); TU=cKDTree((S-c)/rS[:,None]); sm=lambda x,a,b:(lambda u:u*u*(3-2*u))(np.clip((x-a)/(b-a),0,1))
VS=[];FS=[];TT=[];info=[];nb=0; rg=np.random.default_rng(21)
def lame(C,larg,ep,plat,m=12,vis=0.,rac=0.,clair=2.2,fin=.12,ex=1.7,reflet=0.,bez=False,ns=22):
    "mèche pointue à arête, le long des points C ; largeur maximale vers le tiers, longue pointe"
    global nb
    C=np.array(C,float); q=np.linspace(0,1,ns+1)
    if bez: N=len(C)-1; C=sum(comb(N,i)*((1-q)**(N-i)*q**i)[:,None]*C[i] for i in range(N+1))
    else:
        s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(C,axis=0),axis=1))]; s/=s[-1]; from scipy.interpolate import CubicSpline; C=CubicSpline(s,C)(q)
    Tn=np.gradient(C,axis=0); Tn/=np.linalg.norm(Tn,axis=1)[:,None]; a=np.array(plat,float); P=[];tt=[]; info.append([C[0],C[ns//3],C[2*ns//3],C[-1]])
    for i in range(ns+1):
        a=a-(a@Tn[i])*Tn[i]; a/=np.linalg.norm(a); b=np.cross(Tn[i],a); b*=np.sign(b@(C[i]-c)) if not bez else 1; t=q[i]; pr=min(1.,.10+(t/fin)**.8)*(1-t**ex)**.85; w=larg*pr+.012; h=ep*pr**.8+.010; r=vis*np.sin(np.pi*t*.9); aa=a*np.cos(r)+b*np.sin(r); bb=b*np.cos(r)-a*np.sin(r)
        for j in range(m):
            th=2*np.pi*j/m; cr=np.cos(th); si=np.sin(th); ar=max(0.,1-abs(cr-.18)/1.18)**1.15 if si>0 else .35*(1-abs(cr))   # arête décalée dessus, plat dessous
            p=C[i]+aa*cr*w+bb*h*(ar if si>0 else -ar)*(1. if si>=0 else 1.); P.append(p); v=0.
            if reflet and si>-.01: u=(p-c)/np.linalg.norm(p-c); an=np.degrees(np.arctan2(u[2],-u[1])); f_=np.degrees(np.arcsin(np.clip(u[0],-1,1))); hb=reflet*(1-.62*abs(cr-.1))*sm(f_,-34,-14)*(1-sm(f_,48,66)); v=np.clip(1-.5*abs(an-(79+.16*f_+reflet_dec))/max(hb,.01),0,1) if hb>.5 else 0.
            tt.append((rac+(1-rac)*sm(t*clair,.10,1.),v))
    Fq=[]
    for s in range(ns):
        for j in range(m): A=s*m+j; B=s*m+(j+1)%m; Fq+=[[A,B,B+m],[A,B+m,A+m]]
    Fq+=[[0,(j+1)%m,j] for j in range(1,m-1)]; P.append(C[-1]+Tn[-1]*.05); tt.append((1.,0)); Fq+=[[ns*m+j,ns*m+(j+1)%m,(ns+1)*m] for j in range(m)]
    P=np.array(P); Fq=np.array(Fq); n=np.cross(P[Fq[:,1]]-P[Fq[:,0]],P[Fq[:,2]]-P[Fq[:,0]]); ce=P[Fq].mean(1); ax=C[np.clip(np.searchsorted(np.arange(ns)*2*m,np.arange(len(Fq)),'right')-1,0,ns)]
    if ((ce-ax)*n).sum()<0: Fq=Fq[:,::-1]
    VS.append(P); FS.append(Fq+nb); TT.append(np.array(tt)); nb+=len(P)
def dirc(f,a): f,a=np.radians(f),np.radians(a); return np.array([np.sin(f),-np.cos(a)*np.cos(f),np.sin(a)*np.cos(f)])
def rayon(u):
    v=TU.query_ball_point(u,.11); return np.percentile(rS[v],80) if v else 9.
def balaye(f0,a0,a1,df,larg,haut,bout,ep,n=11,pf=1.5,creux=.55,onde=0.,**kw):
    "chemin sur le crâne : a = avant vers arrière, f = droite vers gauche ; haut = volume au tiers, bout = décollement de la pointe"
    ts=np.linspace(0,1,n); f=f0+df*ts**pf+onde*np.sin(ts*5.5); a=a0+(a1-a0)*ts; U=[dirc(x,y) for x,y in zip(f,a)]; r=np.array([rayon(u) for u in U]); r=np.convolve(np.pad(r,2,'edge'),[.1,.2,.4,.2,.1],'valid')
    off=np.interp(ts,[0,.10,.30,.62,.85,1],[-.35,haut*.55,haut,haut*.55+creux*.45,creux,bout]); off=np.convolve(np.pad(off,1,'edge'),[.2,.6,.2],'valid'); off[0]=-.35; fr=np.radians(f[0]); ar=np.radians(a[0]); lame([c+u*(x+o) for u,x,o in zip(U,r,off)],larg,ep,(np.cos(fr),np.cos(ar)*np.sin(fr),-np.sin(ar)*np.sin(fr)),**kw)
reflet_dec=0.
# 1. pointes de nuque et mèche du front : inchangées, elles portent les os souples
for x0,z0,L,la,re in ((1.5,2.6,7.4,4.3,.9),(-1.5,-.6,6.6,3.8,1.3)):
    ys=lambda z:S[(abs(S[:,0]-x0)<1.2)&(abs(S[:,2]-z)<.9)][:,1].max(); z1=z0+4.2; lame([[x0*.8,ys(z1)-.3,z1],[x0,ys(z0+1.5)+1.3,z0+1.6],[x0*1.2,ys(z0)+L*.16,z0-3.0],[x0*1.4,ys(z0)+L*.50,z0-4.6],[x0*1.6,ys(z0)+L*.86,z0-4.6+re]],la*.80,1.15,(1,.1,.1),vis=.2*np.sign(x0),rac=.10,bez=True,ns=18,fin=.45,ex=1.25,clair=2.8)
nuq=len(info)
yf=S[(abs(S[:,0]-1.2)<.8)&(abs(S[:,2]-9.2)<.7)][:,1].min(); lame([[.4,yf+1.7,11.4],[.9,yf-1.5,11.9],[2.1,yf-1.7,9.6],[2.5,yf-.55,7.2]],.60,.22,(1,0,.2),m=8,vis=.3,rac=.0,bez=True,ns=14,fin=.15,clair=1.6)
# 2. dessous : arrière du crâne, du sommet à la nuque
for i,f0 in enumerate(np.linspace(-52,58,11)):
    balaye(f0,92+rg.uniform(-8,8),188+rg.uniform(-14,16),rg.uniform(-6,10),rg.uniform(1.35,2.1),.55+.25*(i%2),rg.uniform(1.,3.4),.45,m=6,ns=11,rac=.05,clair=2.8,fin=.45,creux=.35,pf=1.2)
for i,f0 in enumerate(np.linspace(-30,44,8)):   # second rang, plus bas
    balaye(f0,126+rg.uniform(-7,7),200+rg.uniform(-10,12),rg.uniform(-4,8),rg.uniform(1.2,1.8),.7,rg.uniform(.8,2.6),.45,m=6,ns=11,rac=.05,clair=2.8,fin=.4,creux=.4,pf=1.2)
for i in range(7):   # côté gauche, au-dessus de l'oreille
    f0=rg.uniform(38,56); a0=rg.uniform(52,96); balaye(f0,a0,a0+rg.uniform(60,86),rg.uniform(4,14),rg.uniform(1.0,1.6),rg.uniform(.7,1.4),rg.uniform(1.4,3.6),.45,m=8,ns=14,clair=3.,fin=.22)
# 3. grandes masses : du front vers l'arrière gauche
for i,(f0,a0,a1,df,la,ha,bo) in enumerate(((-31,45,152,20,1.9,1.3,3.0),(-18,40,164,34,2.7,2.7,5.2),(-3,35,156,44,3.1,3.3,6.6),(13,38,142,46,2.7,2.4,4.6),(29,42,128,37,2.1,1.5,5.0))): 
    reflet_dec=(-2,2,-1,3,0)[i]; n=(2,3,3,3,2)[i]; on=(2,-2,3,-2,1)[i]
    balaye(f0,a0+3,a1-14,df,la*.80,ha*.62,bo*.4,.5,m=8,ns=18,rac=0.,clair=.55,fin=.3)   # fond sombre, visible dans les creux
    for j in range(n):   # la masse est fendue : brins inégaux qui se resserrent à la racine et s'écartent au bout
        u=(j-(n-1)/2)/((n-1)/2); ec=(3.4 if n==3 else 2.7)*la; balaye(f0+u*ec*.9,a0+rg.uniform(-2.5,3.),a1+rg.uniform(-20,14),df+u*rg.uniform(1,6),la*(.40 if n==3 else .52)*rg.uniform(.8,1.12),ha*(1.-.10*abs(u))+rg.uniform(-.30,.30),bo*rg.uniform(.65,1.15),.62,m=8,ns=19,vis=.25+.12*u,fin=.30,ex=2.2,reflet=9.5,onde=on+rg.uniform(-1.4,1.4),clair=2.9)
# 4. moyennes : entre et par-dessus, longueurs inégales
for i in range(15):
    f0=-34+72*((i*.618)%1); a0=rg.uniform(41,84); reflet_dec=rg.uniform(-3,3); la=rg.uniform(.65,1.25); balaye(f0,a0,a0+rg.uniform(52,102),(34+rg.uniform(-12,14))*(1 if f0<40 else .5),la,rg.uniform(1.3,3.2) if a0<60 else rg.uniform(1.6,2.8),rg.uniform(1.6,5.0),.30+.22*la,m=8,ns=14,vis=rg.uniform(-.4,.4),reflet=7. if la>.9 else 0.,onde=rg.uniform(-3,3),clair=3.2,fin=.22,ex=2.)
# 5. fines : pointes qui sortent de la masse, naissance irrégulière
for i in range(12):
    f0=rg.uniform(-38,40); a0=rg.uniform(37,50) if i<9 else rg.uniform(70,130); balaye(f0,a0,a0+rg.uniform(26,60),rg.uniform(14,40),rg.uniform(.34,.62),rg.uniform(.4,1.6) if i<9 else rg.uniform(1.8,3.2),rg.uniform(1.4,3.4),.20,m=6,ns=10,vis=rg.uniform(-.6,.6),onde=rg.uniform(-4,4),clair=2.8)
# 6. mouillées : collées à la peau du front et de la tempe
def colle(pts,larg,**kw):   # pts (x,z) sur le visage
    Q=[]; fr=S[:,1]<-2
    Tz=cKDTree(S[fr][:,[0,2]]); Y=S[fr][:,1]
    for x,z,d in pts: i=Tz.query_ball_point([x,z],.7); Q.append([x,np.percentile(Y[i],20)-d if i else -8.,z])
    lame(Q,larg,.13,(1,0,.25),m=6,ns=14,fin=.2,clair=2.2,**kw); TT[-1][:,0]=np.minimum(TT[-1][:,0],.30)   # sombres : claires, elles se lisent en jeu comme des griffures
colle([(-.6,10.9,.5),(-1.5,9.7,.25),(-2.0,8.2,.13),(-1.75,6.9,.12)],.40); colle([(-1.6,10.8,.4),(-3.1,9.6,.2),(-4.2,7.9,.12),(-4.55,6.3,.14)],.32); colle([(3.0,10.7,.5),(4.2,9.3,.25),(5.1,7.4,.13),(5.2,5.6,.15),(4.9,4.5,.2)],.46)
for sg in (1,-1):   # devant les oreilles
    px=lambda y,z:np.abs(S[(np.sign(S[:,0])==sg)&(abs(S[:,1]-y)<.9)&(abs(S[:,2]-z)<.8)][:,0]).max(); q=[(-2.2,6.0,.1),(-3.3,4.7,.22),(-3.7,2.6,.22),(-3.9,.6,.22),(-4.5,-1.2 if sg>0 else .1,.10)]; lame([[sg*(px(y,z)+d_),y,z] for y,z,d_ in q],.42 if sg>0 else .30,.14,(0,1,0),m=6,ns=12,vis=.2*sg,fin=.2,clair=1.5)
X=np.concatenate(VS); F0=np.concatenate(FS); g=np.concatenate(TT); monde=lambda Q:((np.asarray(Q)+[ox,0,0])@R.T*k+t0)
json.dump(dict(nuque=[monde(i).tolist() for i in info[:nuq]],front=monde(info[nuq]).tolist()),open('/tmp/w/meches.json','w')); print('triangles cheveux',len(F0)); np.savez(sys.argv[1],V=monde(X),F=F0,T=g,LIBRE=0)
