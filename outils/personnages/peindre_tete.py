# peindre_tete.py nom enr.npz sortie_dossier [taille]  : couleur, matière et zones de la tête, peintes dans l'espace neutre ICT
import sys,numpy as np,cv2; sys.path.insert(0,'/tmp/w'); import visage as VI
from scipy.ndimage import distance_transform_edt, gaussian_filter
nom,enr,out=sys.argv[1:4]; T=int(sys.argv[4]) if len(sys.argv)>4 else 2048
D=VI.D; F=D['F']; V0=D['V']; UVI=D['UVI']; VT=D['VT']; MAT=D['MAT']; e=np.load(enr); V=e['V']
LM=[1225,1888,1052,367,1719,1722,2199,1447,966,3661,4390,3927,3924,2608,3272,4088,3443,268,493,1914,2044,1401,3615,4240,4114,2734,2509,978,4527,4942,4857,1140,2075,1147,4269,3360,1507,1542,1537,1528,1518,1511,3742,3751,3756,3721,3725,3732,5708,5695,2081,0,4275,6200,6213,6346,6461,5518,5957,5841,5702,5711,5533,6216,6207,6470,5517,5966]
P68=V0[LM]
def raster(mat,u0):
    f=F[MAT==mat]; u=UVI[MAT==mat]; pos=np.zeros((T,T,3),np.float32); cov=np.zeros((T,T),bool)
    for q,w in zip(f,u):
        for t in ((0,1,2),(0,2,3)):
            if q[t[2]]<0: continue
            uv=VT[w[list(t)]]-[u0,0]; p=np.c_[uv[:,0]*T-.5,(1-uv[:,1])*T-.5]; x0,y0=np.floor(p.min(0)).astype(int)-1; x1,y1=np.ceil(p.max(0)).astype(int)+2; x0=max(x0,0);y0=max(y0,0);x1=min(x1,T);y1=min(y1,T)
            if x1<=x0 or y1<=y0: continue
            Y,X=np.mgrid[y0:y1,x0:x1]; a,b,c=p; d=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1])
            if abs(d)<1e-9: continue
            l0=((b[1]-c[1])*(X-c[0])+(c[0]-b[0])*(Y-c[1]))/d; l1=((c[1]-a[1])*(X-c[0])+(a[0]-c[0])*(Y-c[1]))/d; l2=1-l0-l1; m=(l0>-.02)&(l1>-.02)&(l2>-.02)
            v=V0[q[list(t)]]; pos[y0:y1,x0:x1][m]=(l0[...,None]*v[0]+l1[...,None]*v[1]+l2[...,None]*v[2])[m]; cov[y0:y1,x0:x1]|=m
    i=distance_transform_edt(~cov,return_distances=False,return_indices=True); return pos[i[0],i[1]],cov
rng=np.random.default_rng(3)
def seg(P,poly,ferme=False):
    "distance (cm) dans le plan xz à une ligne brisée + abscisse 0..1"
    A=np.asarray(poly,float); 
    if ferme: A=np.r_[A,A[:1]]
    best=np.full(P.shape[:-1],1e9); s=np.zeros_like(best); L=np.r_[0,np.cumsum(np.linalg.norm(np.diff(A,axis=0),axis=1))]
    for i in range(len(A)-1):
        d=A[i+1]-A[i]; t=np.clip(((P-A[i])@d)/(d@d+1e-9),0,1); q=np.linalg.norm(P-A[i]-t[...,None]*d,axis=-1); m=q<best; best[m]=q[m]; s[m]=((L[i]+t*np.linalg.norm(d))/L[-1])[m]
    return best,s
def dedans(P,poly):
    A=np.asarray(poly,float); c=np.zeros(P.shape[:-1],bool); j=len(A)-1
    for i in range(len(A)):
        cond=((A[i,1]>P[...,1])!=(A[j,1]>P[...,1]))&(P[...,0]<(A[j,0]-A[i,0])*(P[...,1]-A[i,1])/(A[j,1]-A[i,1]+1e-12)+A[i,0]); c^=cond; j=i
    return c
ed=lambda d,w:np.clip(.5-d/w,0,1); sm=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def cat(p,n=4):
    out=[]; 
    for i in range(len(p)-1):
        a,b,c,d=p[max(i-1,0)],p[i],p[i+1],p[min(i+2,len(p)-1)]
        for t in np.linspace(0,1,n,endpoint=False): out.append(.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t**3))
    return np.array(out+[p[-1]])
C={
 'ilse':dict(peau=(226,170,142),chaud=(214,112,92),levres=(196,104,94),sourcil=(58,44,40),liner=(22,16,20),racine=(44,38,40),taches=1,fard=.34,barbe=0,cicatrice=1,ombre_oeil=(120,62,70),ob=.5),
 'bastien':dict(peau=(116,70,48),chaud=(134,58,40),levres=(104,50,46),sourcil=(34,26,26),liner=(20,12,12),racine=(46,40,40),taches=0,fard=.25,barbe=1,cicatrice=0,ombre_oeil=(62,30,28),ob=.45),
}[nom]
def implante(x,y,z,A,rug,mix):   # Bastien : dessus fourni, côtés rasés de près, trait de rasoir net entre les deux
    haut=5.35+.12*np.clip(-y-6,0,3)*-1; bord=z-(7.35-.10*np.clip(y,-9,3)-.35*np.clip(y-3,0,9)); front=z-(8.3-.012*x*x); d=np.minimum(haut-np.abs(x),front); d=np.minimum(d,8.0-y*1.0); d=np.where(z>5.5,d,-9.)
    top=ed(-d,.10); trait=ed(np.abs(d+.10)-.07,.05)
    cote=sm(z,1.2,4.2)*(sm(y+.3*np.sin(z*3.1)+.2*np.sin(z*7.7),-7.0,-4.8)+ (np.abs(x)>6.2)*sm(y,-7.5,-6.6)).clip(0,1)*(z<11); g=rng.random(x.shape); mix(cote*(.36+.16*(g>.6))*(1-trait),(50,28,22)); mix(top*.93,(36,30,31)); rug[:]=np.maximum(rug,.85*np.maximum(top,cote*.8))
def tondu(x,y,z):   # Ilse : côtés et nuque ras, même formule sur les deux atlas pour ne laisser aucune couture ; le dessus est plein
    bas=np.interp(y,[-6,-3,0,3,7],[4.2,2.6,2.2,.4,-2.6]); g=rng.random(x.shape); yb=y+.55*np.sin(z*1.9+.6)+.32*np.sin(z*4.3+2)+.22*np.sin(z*9.1)+.25*np.sin(z*23+y*3); ras=sm(z+.3*np.sin(y*3.1)+.2*np.sin(y*7.3),bas-1.,bas+2.8)*sm(yb,-6.6,-3.2)*(1-.35*(g>.7)*(1-sm(yb,-5.,-2.6)))*(.58+.16*(g>.55)); plein=sm(z+.10*np.clip(y,0,9)+.25*np.sin(y*4.1),9.2,11.)*sm(yb,-7.8,-5.2); return np.clip(np.maximum(ras,plein*.92),0,1)
def peindre(p,face):
    x,y,z=p[...,0],p[...,1],p[...,2]; Q=np.stack([x,z],-1); av=sm(-y,3,5.5)
    A=np.ones(p.shape,np.float32)*np.array(C['peau'],np.float32); rug=np.full(x.shape,.56 if nom=='ilse' else .66,np.float32)
    def mix(m,c): A[:]=A*(1-m[...,None])+np.array(c,np.float32)*m[...,None]
    ch=np.array(C['chaud'])
    # modelé de teinte par zones (pas d'ombre) : joues, nez, oreilles, menton chauds ; front et mâchoire plus froids
    for cx,cz,rx,rz,f in ((4.6,-.2,2.6,1.9,.55),(-4.6,-.2,2.6,1.9,.55),(0,.3,1.3,1.2,.5),(0,-6.2,2,1.2,.25)): mix(np.exp(-(((x-cx)/rx)**2+((z-cz)/rz)**2))*f*av*C['fard']/.55,ch)
    mix(sm(np.abs(x),6.8,8)*(np.abs(y)<4)*(z>-4)*(z<6)*.5,ch)
    b=BR; A*=(1+.018*b)[...,None]
    if not face:
        ra=sm(z,1.5,3.5)*1.; 
        if nom=='bastien': implante(x,y,z,A,rug,mix); return A,rug
        h=tondu(x,y,z); mix(h,C['racine']); rug[:]=rug*(1-h)+.75*h; return A,rug
    # paupières
    for c in (True,False):
        up,lo=[V0[i][:,[0,2]] for i in VI.LID[c]]; du,s=seg(Q,up); dl,sl=seg(Q,lo); d=np.minimum(du,dl); front=(y<-6.5)
        mix(np.exp(-(du/.75)**2)*C['ob']*front*(.35+.65*s),C['ombre_oeil']); mix(np.exp(-(dl/.5)**2)*.4*C['ob']*front,C['ombre_oeil'])
        ha=dedans(Q,np.r_[up,lo[::-1]])&(du<dl*1.5); mix(np.maximum(ed(du-(.17+.21*s if nom=='ilse' else .13+.15*s),.05),ha)*front,C['liner']); mix(ed(dl-.045,.05)*.75*front*sm(sl,.25,.7),C['liner'])
    # sourcils : trait anguleux et plein
    for sg in (1,-1):
        L=P68[22:27] if P68[22:27][:,0].mean()*sg>0 else P68[17:22]; L=L[np.argsort(np.abs(L[:,0]))][:,[0,2]]; L=cat(L+[[0,.05]],6); L=L[1:]
        d,s=seg(Q,L); w=np.where(s<.62,.40+.10*np.sin(s*5),.46*(1-s)/.38+.03); w=w*(1.12 if nom=='bastien' else 1.12)
        mb=ed(d-w,.07)*av; mix(mb,C['sourcil']); rug[:]=np.maximum(rug,.85*mb)
        if nom=='ilse' and sg<0: mix(ed(np.abs((x+4.6)+.5*(z-5.6))-.13,.06)*(d<w+.05),C['peau'])  # entaille
    # lèvres
    out=cat(np.r_[P68[48:60],P68[48:49]][:,[0,2]],4); di,_=seg(Q,out); ins=dedans(Q,out); m=ed(np.where(ins,-di,di),.12)*(y<-7.5)
    mix(m*.8,C['levres'])
    if nom=='ilse': mix(m*.85*ed(-(z-P68[60:68][:,2].mean()),.25),(222,136,118))   # lèvre du haut claire : sombre, le moteur l'épaissit en trait d'encre
    rug[:]=rug*(1-m)+.34*m
    inn=cat(np.r_[P68[60:68],P68[60:61]][:,[0,2]],4); dn,_=seg(Q,inn); mix(ed(dn-.05,.06)*(.8 if nom=='bastien' else .8-.6*ed(-(z-P68[60:68][:,2].mean()),.12))*(y<-7.5),(52,18,20))
    # narines
    for sg in (1,-1): d=np.hypot((x-sg*.75)/.55,(z+.15-P68[33][2]+.05)/.32); mix(ed(d-1,.5)*(y<-9.5)*0.0,(40,16,14))
    if C['taches']:
        n=260; fx=rng.normal(0,3.6,n); fz=rng.normal(.2,1.25,n); 
        from scipy.spatial import cKDTree
        r=rng.uniform(.035,.085,n); d,i=cKDTree(np.c_[fx,fz]).query(Q); mix(ed(d-r[i],.05)*.42*(y<-5),(168,96,72))
    if C['cicatrice']:
        S=cat(np.array([[1.35,-5.3],[1.0,-6.0],[1.15,-6.7],[.8,-7.3]]),5); d,s=seg(Q,S); w=.10*np.sin(np.pi*np.clip(s,.05,.95)); mix(ed(d-w,.05)*(y<-6),(246,206,186)); mix(ed(np.abs(d-w-.05)-.02,.05)*.4*(y<-6),(176,96,84))
    if C['barbe']:
        g=rng.random(x.shape); up=np.interp(np.abs(x),[0,2.2,3.2,5,6.5,7.6],[-4.6,-4.4,-3.2,-3.6,-1.6,1.8]); J=P68[8:17]; o=np.argsort(J[:,1]); zj=np.interp(y,J[o,1],J[o,2]); jaw=ed(z-up,.5)*sm(z-zj,-1.5,-.2)*sm(-y,.4,1.6)*(1-m); mo=np.exp(-((z+2.75)/.55)**2)*sm(3.6-np.abs(x),0,1.2)*(y<-8.5)*(1-m); den=np.clip(jaw*.95+mo,0,1); mix(den*.66,(48,27,21)); gr=(g>.93)*2.; mix(np.clip(gr*den,0,1)*.7,(168,162,156)); rug[:]=np.maximum(rug,.8*den)
        d=np.abs(x-2.2+.25*(z-2)); 
    # le cou garde la teinte de la peau nue : le moteur y lit son blanc (carte en .25,.86) ; l'éclaircir grise tout le visage
    # cuir chevelu : ligne d'implantation
    if nom=='bastien': implante(x,y,z,A,rug,mix); return A,rug
    # Ilse : racines en mèches irrégulières qui partent de la peau
    f=lambda u:.55*np.sin(u*2.1+.7)+.35*np.sin(u*4.7+2)+.25*np.sin(u*9.3)+.3*np.abs(np.sin(u*14.+np.sin(u*5)))
    zf=10.1-.035*np.abs(x)**2+.45*f(x); l=sm(z-zf,-.05,1.3); brin=.5+.5*np.sin(x*26+3*np.sin(x*7)+z*.8); h=np.clip(l*1.25-(1-l)*brin*.55,0,1)
    temp=tondu(x,y,z); h=np.clip(np.maximum(h,temp),0,1); mix(h,C["racine"]); rug[:]=rug*(1-h)+.75*h
    return A,rug
def ombre(p,face):   # ombres placées à la main : quelques grandes formes, bord net ; 0,5 neutre, noir force l'ombre, blanc force le jour
    x,y,z=p[...,0],p[...,1],p[...,2]; O=np.full(x.shape,.5,np.float32); W=.07; J=P68[0:17]; o=np.argsort(J[:,1]); zj=np.interp(y,J[o,1],J[o,2]); k=np.zeros(x.shape,np.float32); cl=np.zeros(x.shape,np.float32)
    def forme(poly,Q,ou): 
        nonlocal k; P_=cat(np.r_[poly,poly[:1]],5); d,_=seg(Q,P_); k=np.maximum(k,ed(np.where(dedans(Q,P_),-d,d),W)*ou)
    av=y<-5.; fm=lambda *f,T=.75: T*np.logaddexp.reduce([q/T for q in f])   # coins arrondis : maximum adouci des bords
    dos=(z+3.3+1.45*(y+.2)+.10*np.clip(z+7,-4,4)**2-.8)/1.76; cou=ed(z-(zj-.35),W*2)*ed(fm(dos,z+2.6,-(z+(10.9 if nom=='bastien' else 11.0)+(0 if nom=='bastien' else .45)*np.abs(x)*(y<0)-(.35 if nom=='bastien' else .5)*np.clip(y,0,9)+(-.085 if nom=='bastien' else .05)*np.clip(np.abs(x),0,6)**2*((y<0)|(nom=='bastien')))),W*3); k=np.maximum(k,cou)
    if face:
        nz=P68[33]; lb=P68[57]; bn=1. if nom=='bastien' else .55   # courte chez Ilse : en rage, la lèvre remonte dessus et l'ombre devient une moustache
        for c in(True,False):
            sg=1 if c else -1; Q=np.stack([x*sg,z],-1); cote=av&(x*sg>-.3); up=V0[VI.LID[c][0]][:,[0,2]]*[sg,1]; up=up[np.argsort(up[:,0])]; b=P68[22:27] if P68[22:27][:,0].mean()*sg>0 else P68[17:22]; b=b[:,[0,2]]*[sg,1]; b=b[np.argsort(b[:,0])]
            t=np.linspace(0,1,9); U_=np.stack([np.interp(t,np.linspace(0,1,len(up)),up[:,i]) for i in(0,1)],-1); B_=np.stack([np.interp(t,np.linspace(0,1,len(b)),b[:,i]) for i in(0,1)],-1); h=.42-.20*t**1.4 if nom=='bastien' else .46-.26*t**1.3
            forme(np.r_[U_-[0,.12],(U_+(B_-U_)*h[:,None])[::-1]],Q,cote)                                    # sous l'arcade
            l=1. if c else .55; q0=np.array([[1.0,3.1],[1.25,2.0],[1.75,.75],[2.0,-.15]]); q1=np.array([[1.55,-.35],[1.15,.55],[.85,1.8],[.8,2.9]]); forme(np.r_[q0[:,:]*[1,1],q1+np.array([(1-l)*.35,0])],Q,cote)   # côté du nez
            # sous la pommette : rien ; vu en jeu, une forme dure à cet endroit se lit comme une balafre
            for cx,cz,rx,rz in((4.3,1.0,1.7,.75),): cl=np.maximum(cl,ed(np.hypot((x*sg-cx)/rx,(z-cz+.25*(x*sg-cx))/rz)-1,.12)*cote)
        Q=np.stack([x,z],-1); forme(np.array([[-1.35,nz[2]-.05],[0,nz[2]-.18],[1.35,nz[2]-.05],[.75,nz[2]-.75*bn],[0,nz[2]-.95*bn],[-.55,nz[2]-.7*bn]]),Q,av); forme(np.array([[-1.5,lb[2]-.12],[0,lb[2]-.22],[1.5,lb[2]-.12],[.8,lb[2]-.75],[-.7,lb[2]-.75]]),Q,av)
        jo=sm(z-(zj+.55),0,.25)*(1-sm(z,1.6,2.3))*sm(-y,-1.2,-.4)*sm(np.abs(x),2.6,3.2); O=O+.36*jo; cl=np.maximum(cl,ed(np.abs(x)-(.30-.02*z),.10)*(z>.9)*(z<4.6)*av); O=O+.16*cl
    O=np.clip(O,0,.94); return O*(1-k)+.14*k
import os
for mat,u0,f in (('M_Face',0,True),('M_BackHead',1,False)):
    c=f'/tmp/t/raster-{mat}-{T}.npz'
    if os.path.exists(c): z=np.load(c); p,cov=z['p'],z['cov']
    else: p,cov=raster(mat,u0); np.savez(c,p=p,cov=cov)
    m=cv2.dilate(cov.astype(np.uint8),np.ones((9,9)))>0; q=p[m]; b=gaussian_filter(rng.normal(size=(T//4,T//4)),T/360); b=cv2.resize(b/b.std(),(T,T)); BR=b[m]
    ob_=np.full((T,T),.5,np.float32); ob_[m]=ombre(q,f); ij=distance_transform_edt(~cov,return_distances=False,return_indices=True); ob_=ob_[ij[0],ij[1]]; cv2.imwrite(f"{out}/{nom}-{'visage' if f else 'crane'}-ombre.png",(ob_*255+.5).astype(np.uint8)); a,r=peindre(q,f); A=np.zeros((T,T,3),np.float32)+np.array(C['peau'],np.float32); A[m]=a; R=np.full((T,T),.56,np.float32); R[m]=r; k='visage' if f else 'crane'; ij=distance_transform_edt(~cov,return_distances=False,return_indices=True); A=A[ij[0],ij[1]]; R=R[ij[0],ij[1]]
    cv2.imwrite(f'{out}/{nom}-{k}-couleur.png',np.clip(A,0,255).astype(np.uint8)[...,::-1]); cv2.imwrite(f'{out}/{nom}-{k}-rugosite.png',(R*255).astype(np.uint8))
