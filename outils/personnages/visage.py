import numpy as np
D=np.load('/tmp/w/ict.npz'); F=D['F']; MAT=D['MAT']; V0=D['V']; NV=14062; NS=11248
EXP=[k[2:] for k in D.files if k.startswith('E_')]
def bouche(z0): pass
def boucle(coteg):
    "bord des paupières : sommets ordonnés, [haut du coin interne au coin externe], [bas idem]"
    from collections import defaultdict
    E=defaultdict(int)
    for f in F[:9230]:
        q=[i for i in f if i>=0]
        for a,b in zip(q,q[1:]+q[:1]): E[tuple(sorted((a,b)))]+=1
    adj=defaultdict(list)
    for (a,b),c in E.items():
        if c==1: adj[a].append(b); adj[b].append(a)
    s=[i for i in adj if abs(V0[i,2]-3.5)<1.2 and abs(V0[i,0]-(3.2 if coteg else -3.2))<1.6 and V0[i,1]<-7][0]
    L=[s]; p=None; x=s
    while True:
        n=[k for k in adj[x] if k!=p]; p,x=x,n[0]
        if x==s: break
        L.append(x)
    P=V0[L]; sg=1 if coteg else -1; i=np.argmin(P[:,0]*sg); L=L[i:]+L[:i]; P=V0[L]; j=np.argmax(P[:,0]*sg)
    A=L[:j+1]; B=[L[0]]+L[:j-1:-1]
    return (A,B) if V0[A][:,2].mean()>V0[B][:,2].mean() else (B,A)
LID={c:boucle(c) for c in (True,False)}
def normales(V):
    Ft=F[:11144]; Q=Ft[Ft[:,3]>=0]; T=np.r_[Ft[:,:3],Q[:,[0,2,3]]]; N=np.zeros_like(V); c=np.cross(V[T[:,1]]-V[T[:,0]],V[T[:,2]]-V[T[:,0]])
    for k in range(3): np.add.at(N,T[:,k],c)
    return N/(np.linalg.norm(N,axis=1,keepdims=True)+1e-12)
def cils(V,yeux,ech,haut=1.0,aile=1.0):
    "bande de cils épaisse, dessinée : suit la paupière du haut, s'élargit et file en pointe vers l'extérieur. ech = taille d'un cm"
    P=[];Fa=[]
    for c,(ce) in ((True,yeux[0]),(False,yeux[1])):
        up=V[LID[c][0]]; o=ce[:3]; n=len(up); s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(up,axis=0),axis=1))]; s/=s[-1]
        t=np.linspace(0,1,26); C=np.stack([np.interp(t,s,up[:,k]) for k in range(3)],1)
        for _ in range(2): C[1:-1]=(C[:-2]+2*C[1:-1]+C[2:])/4
        r=C-o; r/=np.linalg.norm(r,axis=1,keepdims=True); tan=np.gradient(C,axis=0); tan/=np.linalg.norm(tan,axis=1,keepdims=True)
        hautv=np.cross(r,tan); hautv*=np.sign(hautv[:,2].mean()); hautv/=np.linalg.norm(hautv,axis=1,keepdims=True)
        w=(.06+.20*np.clip(t*1.15,0,1)**1.6)*ech*haut; w[0]*=.2
        ext=tan*(np.clip((t-.72)/.28,0,1)**1.5*.30*ech*aile)[:,None]
        a=C+r*.035*ech-hautv*.02*ech; b=C+r*(.10*ech)+hautv*w[:,None]*.35+ext*.4; d=C+r*(.10*ech+w[:,None]*.9)+hautv*w[:,None]*.75+ext
        k0=len(P)*0+sum(len(x) for x in P); P.append(np.stack([a,b,d],1).reshape(-1,3))
        for i in range(25):
            for j,l in((0,1),(1,2),(2,0)): q=[k0+3*i+j,k0+3*i+l,k0+3*(i+1)+l,k0+3*(i+1)+j]; Fa.append(q if c else q[::-1])
    return np.concatenate(P),np.array(Fa)
def oeil(ce,n=24,m=32,iris=.52):
    "globe, axe vers -y ; uv : disque, rayon 0.5 = 90 degrés"
    a=np.linspace(0,np.pi*.62,n); P=[ce[:3]+[0,-ce[3],0]];U=[[.5,.5]]
    for x in a[1:]:
        for k in range(m):
            p=2*np.pi*k/m; P.append(ce[:3]+ce[3]*np.array([np.sin(x)*np.cos(p),-np.cos(x),np.sin(x)*np.sin(p)])); U.append([.5+x/np.pi*np.cos(p),.5+x/np.pi*np.sin(p)])
    Fa=[[0,1+k,1+(k+1)%m] for k in range(m)]
    for i in range(n-2):
        for k in range(m): Fa.append([1+i*m+k,1+(i+1)*m+k,1+(i+1)*m+(k+1)%m,1+i*m+(k+1)%m])
    return np.array(P),Fa,np.array(U)
def tex_oeil(fic,coul=(47,217,168),n=1024,regard=(0,0),iris=.36,blanc=(238,232,224)):
    from PIL import Image,ImageDraw,ImageFilter
    s=n*2; im=Image.new('RGB',(s,s),blanc); g=ImageDraw.Draw(im)
    c=np.array(coul,float); cx,cy=s/2+regard[0]*s,s/2-regard[1]*s; R=iris*s/2*.5*1.32
    Y,X=np.mgrid[0:s,0:s]; r=np.hypot(X-cx,Y-cy)/R; th=np.arctan2(Y-cy,X-cx); A=np.asarray(im).astype(float)
    A*= (1-.35*np.clip((np.hypot(X-s/2,Y-s/2)/(s/2)-.33)/.35,0,1))[...,None]**1  # blanc qui tourne
    def mix(m,col): A[:]=A*(1-m[...,None])+np.array(col)*m[...,None]
    ed=lambda x,w=.02:np.clip(.5-x/w,0,1)
    mix(ed(r-1),c*.16)                                         # cerne
    grad=np.clip((Y-cy)/R*.5+.5,0,1); ir=c*(.38+.75*grad)[...,None]; m=ed(r-.86)[...,None]; A[:]=A*(1-m)+ir*m
    ray=(np.sin(th*17+3*np.sin(th*5))>.45)*ed(np.abs(r-.62)-.17,.03); mix(ray*.45,np.minimum(c*1.35+30,255))
    mix(ed(r-.42),(10,14,18)); 
    A[:]=np.clip(A,0,255)
    for dx,dy,rr in((-.34,-.40,.20),(.36,.38,.10)): mix(ed(np.hypot(X-cx-dx*R,Y-cy-dy*R)/R-rr),(255,255,250))
    Image.fromarray(A.astype(np.uint8)).resize((n,n),Image.LANCZOS).save(fic)
R_={ # recettes d'expression (noms ICT/ARKit ; * = deux côtés)
 'effort':{'browDown_*':.9,'eyeSquint_*':.7,'cheekSquint_*':.7,'noseSneer_*':.8,'jawOpen':.12,'mouthStretch_*':.7,'mouthUpperUp_*':.6,'mouthLowerDown_*':.8,'mouthSmile_*':.25},
 'cri':{'jawOpen':.95,'browDown_*':1,'noseSneer_*':.9,'mouthUpperUp_*':.7,'mouthLowerDown_*':.7,'mouthStretch_*':.45,'eyeSquint_*':.35,'cheekSquint_*':.6},
 'douleur':{'eyeBlink_L':1.,'eyeSquint_L':1.,'cheekSquint_L':1.,'browDown_L':.55,'browDown_R':.10,'eyeBlink_R':.30,'eyeSquint_R':.7,'cheekSquint_R':.4,'browInnerUp_*':1.3,'noseSneer_L':.9,'noseSneer_R':.3,'mouthFrown_*':1.25,'mouthStretch_L':1.1,'mouthStretch_R':.5,'mouthLowerDown_L':.9,'mouthLowerDown_R':.35,'mouthUpperUp_L':.35,'jawOpen':.24,'jawLeft':.7,'mouthLeft':.5},
 'victoire':{'mouthSmile_L':.95,'mouthSmile_R':.75,'jawOpen':.25,'mouthUpperUp_*':.35,'cheekSquint_*':.55,'browOuterUp_*':.45,'browInnerUp_*':.2,'eyeSquint_*':.3},
 'cligne':{'eyeBlink_*':1.0},
 'garde':{},'rage':{},   # une recette par personnage, dans persos.json
}
def narines():   # ailes du nez écartées et remontées : aucune forme ICT ne le fait
    d=np.zeros_like(V0)
    for sg in (1,-1):
        q=np.flatnonzero((V0[:9409,0]*sg>.6)&(V0[:9409,1]<-9)&(np.abs(V0[:9409,2]+.55)<.9)); a=V0[q[np.argsort(-V0[q,0]*sg*(np.abs(V0[q,0])<1.75))[0]]]
        w=np.exp(-(((V0[:NS]-a)/[.55,.9,.55])**2).sum(1)); d[:NS]+=w[:,None]*np.array([sg*.30,-.02,.12])
    return d
def ebrecher(e,dent=18221):   # coin cassé en biais sur l'incisive latérale du haut, côté droit (celui que la caméra voit en jeu)
    T=[[i for i in f if i>=0] for f,m in zip(F,MAT) if m=='M_Teeth']; v={dent}; n=0
    while len(v)!=n:
        n=len(v)
        for q in T:
            if v.intersection(q): v.update(q)
    v=np.array(sorted(v)); P=V0[v]; u=(P[:,0]-P[:,0].min())/np.ptp(P[:,0]); bas=P[:,2].min(); seuil=bas+1.25-.95*u   # le plus haut vers la canine
    dz=np.maximum(0,seuil-P[:,2]); d=np.zeros((len(v),3)); d[:,2]=dz; e['V'][v]+=d@e['R'].T*float(e['k']); return v
def melange(nom):
    d=np.zeros_like(V0)
    for k,v in R_[nom].items():
        for n in ([k[:-1]+'L',k[:-1]+'R'] if k.endswith('*') else [k]): d+=v*(narines() if n=='narines' else D['E_'+n])
    return d
def hors_globe(V,yeux,marge=1.04):
    for ce in yeux:
        u=V[:NS]-ce[:3]; r=np.linalg.norm(u,axis=1); m=(r<ce[3]*marge); V[:NS][m]=ce[:3]+u[m]/r[m,None]*ce[3]*marge
    return V
def pose(e,nom,force=1.,base=None):
    g=(e['g'] if 'g' in e else np.ones(len(e['V'])))[:,None]*float(e['k'])
    V=e['V'].copy()
    if base:
        R_['_b']=base; V+=melange('_b')@e['R'].T*g*(1. if nom=='calme' else 0. if nom=='douleur' else .35)
    if nom!='calme': V+=force*melange(nom)@e['R'].T*g
    return hors_globe(V,e['yeux'])
