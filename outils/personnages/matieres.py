# matieres.py ilse|bastien [taille] : peint chaque pièce par zone -> /tmp/f/<piece>-{couleur,matiere,relief}.png
# Couleur sans ombre ; R occlusion, G rugosité, B métal ; relief = relief cuit + grain de la matière
import sys,os,numpy as np,cv2
from multiprocessing import Pool
os.makedirs('/tmp/f',exist_ok=True); sm=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def raster(n,T):   # position 3D de chaque texel
    c=f'/tmp/f/_{n}-{T}.npy'
    if os.path.exists(c): return np.load(c)
    d=np.load(f'/tmp/c/{n}.npz'); V,F,U=d['V'],d['F'],d['UV']; P=np.full((T,T,3),np.nan,np.float32)
    for f,u in zip(V[F],U):
        p=np.c_[u[:,0]*T-.5,(1-u[:,1])*T-.5]; x0,y0=np.maximum(np.floor(p.min(0)).astype(int),0); x1,y1=np.minimum(np.ceil(p.max(0)).astype(int)+1,T)
        if x1<=x0 or y1<=y0: continue
        a,b,c_=p; D=(b[1]-c_[1])*(a[0]-c_[0])+(c_[0]-b[0])*(a[1]-c_[1])
        if abs(D)<1e-9: continue
        Y,X=np.mgrid[y0:y1,x0:x1]; l0=((b[1]-c_[1])*(X-c_[0])+(c_[0]-b[0])*(Y-c_[1]))/D; l1=((c_[1]-a[1])*(X-c_[0])+(a[0]-c_[0])*(Y-c_[1]))/D; l2=1-l0-l1; m=(l0>-.05)&(l1>-.05)&(l2>-.05)
        P[y0:y1,x0:x1][m]=(l0[...,None]*f[0]+l1[...,None]*f[1]+l2[...,None]*f[2])[m]
    np.save(c,P); return P
_g=np.random.default_rng(4).normal(size=(64,64,64)).astype(np.float32)
def bruit(P,f,o=3):   # bruit de valeur 3D, moyenne 0 écart 1 environ
    r=0;a=1.
    for i in range(o):
        Q=P*f*2**i+17*i; q=np.floor(Q).astype(int); t=(Q-q).astype(np.float32); t=t*t*(3-2*t); v=0
        for k in range(8):
            b=[(k>>j)&1 for j in range(3)]; w=1
            for j in range(3): w=w*(t[...,j] if b[j] else 1-t[...,j])
            v=v+w*_g[(q[...,0]+b[0])%64,(q[...,1]+b[1])%64,(q[...,2]+b[2])%64]
        r=r+a*v; a*=.5
    return r*1.6
# matière : couleur, rugosité, métal, contraste du bruit, usure des arêtes (couleur, force), saleté des creux, grain (type, force)
M=dict(
 peau_i=((226,170,142),.56,0,.03,None,0,('peau',.05)), peau_b=((116,70,48),.64,0,.03,None,0,('peau',.05)),
 coton_noir=((62,63,70),.88,0,.05,((104,104,110),.35),.25,('cote',.10)), toile=((70,84,104),.86,0,.10,((138,150,164),.55),.3,('toile',.22)), piece=((52,60,78),.84,0,.10,((116,128,146),.6),.3,('toile',.26)),
 botte=((30,40,40),.42,0,.10,((74,88,84),.35),.45,('caout',.06)), semelle=((58,52,48),.80,0,.12,((112,100,86),.5),.5,('caout',.12)), revers=((40,58,56),.46,0,.08,((96,120,114),.4),.45,('caout',.06)), laiton=((206,158,78),.32,1,.06,((250,216,150),.5),.4,('',0)),
 cuir_ocre=((96,54,34),.52,0,.12,((176,122,78),.7),.45,('cuir',.22)), cuir_fonce=((52,36,32),.60,0,.12,((146,104,72),.7),.4,('cuir',.22)), bande=((196,184,158),.92,0,.07,((236,228,208),.3),.35,('toile',.20)), ongle=((47,217,168),.25,0,.03,None,.1,('',0)),
 cire=((222,150,36),.30,0,.035,((250,212,124),.6),.80,('cire',.015)),
 satin_creme=((198,193,184),.42,0,.03,((250,246,238),.2),.18,('satin',.012)), satin_or=((226,218,204),.32,0,.05,((255,250,240),.4),.25,('satin',.012)), satin=((120,20,40),.52,0,.03,((176,54,70),.35),.22,('satin',.008)), doublure=((196,188,174),.95,0,.10,((192,184,170),.12),.12,('eponge',.20)), interieur=((96,16,34),.36,0,.05,None,.2,('satin',.008)),
 coton_gris=((150,147,146),.90,0,.05,((184,180,176),.3),.22,('cote',.08)), cuir_noir=((44,42,46),.48,0,.12,((112,102,96),.7),.4,('cuir',.20)), lacet=((222,206,170),.88,0,.05,None,.3,('toile',.2)), chaussette=((200,186,156),.92,0,.06,None,.3,('toile',.2)),
 gant_brun=((140,70,34),.46,0,.14,((206,140,86),.75),.45,('cuir',.24)), gant_brun2=((112,54,30),.50,0,.12,((190,126,80),.75),.45,('cuir',.24)), gant_noir=((42,38,42),.42,0,.14,((124,108,98),.8),.4,('cuir',.24)), gant_noir2=((56,46,46),.46,0,.12,((134,116,104),.8),.4,('cuir',.24)), couture=((226,190,116),.8,0,.05,None,.2,('toile',.1)),
)
def proche(Z,pal,ok):   # étiquette de la couleur la plus proche ; trous comblés par le voisin sûr
    c=np.array([p[0] for p in pal],np.float32); L=np.argmin(np.stack([((Z-k)**2).sum(-1) for k in c]),0).astype(np.uint8); return L
def comble(L,sur):
    _,lb=cv2.distanceTransformWithLabels((~sur).astype(np.uint8),cv2.DIST_L2,5,labelType=cv2.DIST_LABEL_PIXEL); mp=np.zeros(lb.max()+1,L.dtype); mp[lb[sur]]=L[sur]; return mp[lb]
def ilots(L,noms,n,seuil=.006,garde=('lacet','laiton','ongle','semelle')):   # taches isolées de zone : fondues dans la zone qui les entoure (connexité sur le maillage, pas sur l'UV)
    import scipy.sparse as sp, scipy.sparse.csgraph as cg
    d=np.load(f'/tmp/c/{n}.npz'); V,F,U=d['V'],d['F'],d['UV']; T=L.shape[0]; _,w=np.unique(V.round(6),axis=0,return_inverse=True); W=w.ravel()[F]; ar=np.linalg.norm(np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]),axis=1)/2
    e=np.sort(np.concatenate([W[:,[0,1]],W[:,[1,2]],W[:,[2,0]]]),1); fi=np.tile(np.arange(len(F)),3); o=np.lexsort(e.T); e,fi=e[o],fi[o]; k=(e[1:]==e[:-1]).all(1); A,B=fi[:-1][k],fi[1:][k]
    ba=np.array([[1,1,1],[4,1,1],[1,4,1],[1,1,4]],float); ba/=ba.sum(1)[:,None]; q=np.einsum('kj,fjc->fkc',ba,U); fl=L[np.clip(((1-q[...,1])*T).astype(int),0,T-1),np.clip((q[...,0]*T).astype(int),0,T-1)]; nz=len(noms); vo=np.stack([(fl==i).sum(1) for i in range(nz)],1); la=vo.argmax(1); tot=0
    for _ in range(3):
        m=la[A]==la[B]; C=cg.connected_components(sp.coo_matrix((np.ones(m.sum()),(A[m],B[m])),(len(F),len(F))),directed=False)[1]; S=np.bincount(C,ar); pe=(S[C]<seuil)&~np.isin(la,[noms.index(g) for g in garde if g in noms]); H=np.zeros((C.max()+1,nz))
        for a,b in((A,B),(B,A)): x=C[a]!=C[b]; np.add.at(H,(C[a[x]],la[b[x]]),ar[b[x]])
        if 'ongle' in noms: pe|=(la==noms.index('ongle'))&np.isin(H[C].argmax(1),[noms.index('cuir_ocre'),noms.index('cuir_fonce')])   # vernis égaré sur le cuir
        nv=np.where(pe&(H[C].sum(1)>0),H[C].argmax(1),la); ch=np.where(nv!=la)[0]; tot+=len(ch)
        for f in ch:
            p=np.c_[U[f][:,0]*T,(1-U[f][:,1])*T]; x0,y0=np.maximum(np.floor(p.min(0)).astype(int)-1,0); x1,y1=np.ceil(p.max(0)).astype(int)+2; s=np.zeros((min(y1,T)-y0,min(x1,T)-x0),np.uint8); cv2.fillConvexPoly(s,np.round(p-[x0,y0]).astype(np.int32),1); s=cv2.dilate(s,np.ones((3,3),np.uint8)); r=L[y0:y0+s.shape[0],x0:x0+s.shape[1]]; r[s>0]=nv[f]
        la=nv
        if not len(ch): break
    print(n,'îlots fondus',tot,'faces'); return L
def etiquettes(n,Z,P):
    x,y,z=[P[...,i] for i in range(3)]; lum=Z.sum(-1)/3; R,G,B=[Z[...,i] for i in range(3)]; h=cv2.cvtColor(Z.astype(np.float32)/255,cv2.COLOR_RGB2HSV); H,Sa,Va=[h[...,i] for i in range(3)]
    def pose(regles):
        noms=[]; L=np.zeros(z.shape,np.uint8); sur=np.zeros(z.shape,bool)
        for i,(nm,m) in enumerate(regles): m=m&np.isfinite(z); L[m]=i; sur|=m; noms.append(nm)
        L=comble(L,sur); return [cv2.medianBlur(L,5),noms]
    rouge=((H<14)|(H>346))&(Sa>.6); 
    if n=='ilse-corps':
        L,nn=pose([('peau_i',rouge&(Va>.45)&(z>-.05)),('toile',(H>195)&(H<235)&(Va>.12)&(Sa>.5)&(z<.34)&(z>-.62)),('piece',(H>192)&(H<206)&(Va>.45)&(z<-.02)),('coton_noir',(Sa<.18)&(Va>.6)&(np.abs(x)<.21)&(z>.38)),('botte',(z<-.44)&(Va<.16)),('revers',(H>20)&(H<45)&(Sa>.6)&(Va>.3)&(z<-.3)),('laiton',(H>20)&(H<55)&(Sa>.6)&(Va>.5)&(z>.2)&(z<.4)),('semelle',z<-.895)])
        sk=(L==0); LL=cv2.medianBlur(L,5); k=nn.index('coton_noir'); L[(L==0)&(z>.345)&(z<.455)&(np.abs(x)<.185)]=k; D=cv2.GaussianBlur((L==k).astype(np.float32),(0,0),5*L.shape[0]/2048)>.22; L[D&(L==0)&(np.abs(x)<.19)&(z>.3)]=k; L[(np.abs(x)>.205)&(z>.35)]=0; print('revers z',np.percentile(z[L==nn.index('revers')],[2,50,98])); return L,nn
    if n=='ilse-gant':
        A=np.array([-.40,.77,.70]);W=np.array([.10,-.15,-.03]);a=(W-A)/np.linalg.norm(W-A); u=(P-A)@a
        L,nn=pose([('cuir_ocre',(H>185)&(H<225)&(Sa>.5)&(Va>.2)&(u>1.1)),('cuir_fonce',(H>70)&(H<130)&(Sa>.5)&(Va>.15)&(u>1.1)),('peau_i',rouge&(Va>.4)&(u>1.3)),('bande',(Sa<.45)&(Va>.25)&(u>1.1)),('bande',u<1.12),('ongle',(Sa<.45)&(Va>.62)&(u>1.95))]); L[np.isin(L,[3,4])&(u>1.45)&(u<=1.92)]=0; L[np.isin(L,[3,4])&(u>1.92)]=5; return L,nn
    if n=='bastien-corps':
        L,nn=pose([('peau_b',(H>8)&(H<24)&(Va>.2)&(Va<.62)&(Sa>.6)),('coton_gris',(Sa<.35)&(Va>.5)&(z>.2)),('coton_gris',(np.abs(x)<.30)&(z>.24)&(z<.60)&(H>195)&(H<235)&(Va>.12)),('satin_creme',(H>195)&(H<235)&(Va>.12)&(z<.22)&(z>-.46)),('satin_or',(H>24)&(H<45)&(Va>.45)&(Sa>.6)&(z>-.46)&(np.abs(x)<.4)),('chaussette',(H>195)&(H<235)&(Va>.14)&(z<-.46)),('chaussette',(H>24)&(H<45)&(Va>.4)&(z<-.46)),('cuir_noir',(z<-.56)&(Va<.2)),('lacet',rouge&(Va>.38)&(z<-.5)),('semelle',z<-.915)])
        k=nn.index('coton_gris'); D=cv2.GaussianBlur((L==k).astype(np.float32),(0,0),5*L.shape[0]/2048)>.22; L[D&(L==0)&(z>.2)]=k; L[(z>.27)&(z<.66)&(np.abs(x)<.33)&(L!=0)]=k; k=nn.index('satin_creme'); zz=np.percentile(z[L==k],3); print('ourlet',zz); L[(L==k)&(z<zz+.028)]=nn.index('satin_or'); return L,nn
    if n=='bastien-gant':
        return pose([('gant_brun',rouge&(Va>.45)&(Sa>.85)),('gant_brun2',(z<-.1)&(Va>.2)),('lacet',(Sa<.12)&(Va>.6)&(x>.05)),('couture',(H>60)&(H<120)&(Sa>.4)&(Va>.4))])
    if n=='bastien-peignoir':
        L,nn=pose([('satin',rouge&(Va>.15)&(Sa>.75)),('doublure',(H>40)&(H<75)&(Sa<.45)&(Va>.22)),('interieur',(H>150)&(H<185)&(Va>.12))])
        nb,cc,st,_=cv2.connectedComponentsWithStats((L==0).astype(np.uint8)); pt=(st[:,4]<9000*(z.shape[0]/2048)**2)[cc]&(L==0); vo=cv2.dilate((L==1).astype(np.uint8),np.ones((41,41)))>0; L[pt&vo&(z>.55)]=1; return L,nn
    return np.zeros(z.shape,np.uint8),['cire']
def grain(k,P,T):
    if k in('toile','cote'): f=1100 if k=='toile' else 700; return np.sin(P[...,2]*f)*.5+np.sin((P[...,0]+P[...,1])*f)*.5
    if k=='cuir': b=bruit(P,95,2); return -np.abs(b)*1.2
    if k=='eponge': return bruit(P,330,2)*(1+.3*bruit(P,14,1))
    if k=='peau': return bruit(P,240,1)
    if k in('satin','cire','caout'): return bruit(P*[1,1,.35],60,2)
    return np.zeros(P.shape[:2],np.float32)
def peint(a):
    n,T,suf=a; d=f'/tmp/c/{n}'; P=raster(n,T); Pv=np.isfinite(P[...,0]); _,lb=cv2.distanceTransformWithLabels((~Pv).astype(np.uint8),cv2.DIST_L2,5,labelType=cv2.DIST_LABEL_PIXEL); mp=np.zeros((lb.max()+1,3),np.float32); mp[lb[Pv]]=P[Pv]; P=mp[lb]
    rd=lambda s:cv2.resize(cv2.imread(f'{d}-{s}.png'),(T,T),interpolation=cv2.INTER_AREA)[:,:,::-1].astype(np.float32)
    N=rd('normale')/127.5-1; ao=cv2.GaussianBlur(rd('ao')[...,0]/255,(0,0),1.2); Z=rd('zones') if os.path.exists(d+'-zones.png') else np.zeros((T,T,3),np.float32)
    mauvais=(N[...,2]<.35)|~np.isfinite(N[...,2]); N[mauvais]=(0,0,1)
    L,noms=etiquettes(n,Z,P); L=ilots(L,noms,n,.02 if 'peignoir' in n else .05 if n=='ilse-gant' else .006)
    if n=='bastien-gant':   # lacet : les chaînes de laçage seulement, pas les éclats isolés
        L=ilots(L,noms,n,.012,garde=())
        cl=np.isin(L,[noms.index('lacet'),noms.index('couture')]).astype(np.uint8); cl=cv2.morphologyEx(cl,cv2.MORPH_OPEN,np.ones((3,3),np.uint8)); nb,cc,st,_=cv2.connectedComponentsWithStats(cl); ok=(st[:,4]>220*(T/2048)**2)[cc]&(cl>0); br=np.where(cv2.medianBlur(((L==1)).astype(np.uint8),21)>0,1,0); L=np.where(np.isin(L,[noms.index('lacet'),noms.index('couture')])&~ok,br,L).astype(np.uint8)
    if n=='ilse-gant':   # vernis : seulement les vrais ongles, un amas compact entouré de peau
        from scipy.spatial import cKDTree
        import scipy.sparse as sp, scipy.sparse.csgraph as cg
        on=noms.index('ongle'); pas=max(1,T//512); G=np.argwhere((L==on)&Pv); g=G[::pas]; X=P[g[:,0],g[:,1]]; tr=cKDTree(X); e=tr.query_pairs(.012,output_type='ndarray'); lb_=cg.connected_components(sp.coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),(len(X),)*2),directed=False)[1]
        S=np.argwhere((L!=on)&Pv)[::pas*pas]; Ls=L[S[:,0],S[:,1]]; ts=cKDTree(P[S[:,0],S[:,1]]); ne=np.zeros(len(X),np.uint8); pi=noms.index('peau_i')
        for c in range(lb_.max()+1):
            m=lb_==c; q=X[m]; _,i=ts.query(q,k=12); fr=(Ls[i]==pi).mean(); ok=fr>.6 and m.sum()*pas>40*(T/2048)**2
            if m.sum()*pas>60: print('vernis',c,m.sum()*pas,'peau autour %.2f'%fr,q.mean(0).round(2),ok)
            ne[m]=on if ok else np.bincount(Ls[i].ravel()).argmax()
        L[G[:,0],G[:,1]]=ne[tr.query(P[G[:,0],G[:,1]])[1]]; L=cv2.medianBlur(L,5)
    if n=='bastien-corps':   # limites franches : haut de chaussette, et rien que de la peau au cou
        zz=P[...,2]; r_=np.hypot(P[...,0],P[...,1]-.02); ch=noms.index('chaussette'); L[(L==0)&(zz<-.487)]=ch; L[(L==ch)&(zz>=-.487)]=0; L[(zz>.60)&((L!=noms.index('coton_gris'))|(r_<.13))]=0
    if n=='bastien-peignoir':   # éponge : nervures du relief effacées ; satin : reflet large
        k_=np.where(L==noms.index('doublure'),.22,.55).astype(np.float32); Nl=np.stack([cv2.GaussianBlur(N[...,i],(0,0),5*T/2048) for i in(0,1)],-1); N[...,:2]=Nl*k_[...,None]; N[...,2]=np.sqrt(np.clip(1-(N[...,:2]**2).sum(-1),.05,1))
    # courbure du relief : arêtes (>0) et creux (<0)
    s=T/2048; nx,ny=[cv2.GaussianBlur(N[...,i],(0,0),1.6*s) for i in(0,1)]; cu=np.gradient(nx,axis=1)-np.gradient(ny,axis=0); cu=cv2.GaussianBlur(cu,(0,0),1.2*s)*s; cu/=np.percentile(np.abs(cu[Pv]),97)+1e-6
    b1=bruit(P,7); b2=bruit(P,34,3); C=np.zeros((T,T,3),np.float32); Ru=np.zeros((T,T),np.float32); Me=Ru.copy(); H=Ru.copy(); z=P[...,2]; tb=dict(gant_brun='gant_noir',gant_brun2='gant_noir2') if suf else {}
    for i,nm in enumerate(noms):
        m=(L==i); 
        if not m.any(): continue
        nm=tb.get(nm,nm); c,r,me,br,us,sal,(gk,gf)=M[nm]; ln=.15 if nm in('satin','cire','satin_creme','satin_or','doublure','interieur') else 1.; b2_=b2[m]*ln; c=np.array(c,np.float32); q=c*(1+br*(.7*b1[m]+.2*b2_))[:,None]; rr=r+.05*b2_
        cr=np.clip(-cu[m]-.15+.12*b2_,0,1)*sal; q=q*(1-cr[:,None]*np.array([.55,.62,.62],np.float32))                       # crasse dans les coutures
        if us: w=np.clip(cu[m]*.9-.25+.28*b2_,0,1)*us[1]; q=q*(1-w[:,None])+np.array(us[0],np.float32)*w[:,None]; rr=rr+.12*w
        if nm in('cire','botte','revers','semelle','cuir_noir','toile'):     # boue et sel vers le bas
            lo={'cire':-.55,'toile':-.45}.get(nm,-.72); w=np.clip(sm(-z[m]+.10*b1[m],-lo-.12,-lo+.35),0,1)*.45; q=q*(1-w[:,None])+np.array((112,98,80),np.float32)*w[:,None]; rr=rr+.3*w
        if nm=='cire': w=sm(-cv2.GaussianBlur(ao,(0,0),14*T/2048)[m],-.75,-.15)*.30; q=q*(1-w[:,None])+np.array((112,58,22),np.float32)*w[:,None]   # creux du nœud, des manches et de la capuche
        if nm=='cire': w=np.clip(b1[m]*.5-.3,0,1)*.22; q=q*(1-w[:,None])+np.array((158,98,26),np.float32)*w[:,None]; rr=rr+.15*w
        if nm.startswith('gant_') : w=sm(z[m]+.1*b1[m],.45,.85)*.28; q=q*(1-w[:,None])+np.array(us[0],np.float32)*w[:,None]; rr=rr+.1*w
        if nm=='revers': w=(np.abs(z[m]+.505)<.013)*(1-.35*np.clip(b2_,0,1)); q=q*(1-w[:,None])+np.array((47,217,168),np.float32)*w[:,None]
        if nm=='doublure':   # éponge usée : crasse au col et le long du bord, traînées, zones râpées
            bd=np.exp(-cv2.distanceTransform(m.astype(np.uint8),cv2.DIST_L2,5)[m]/(16*s)); w=np.clip(.26*bd+.16*sm(z[m]+.06*b1[m],.50,.82),0,.4); q=q*(1-w[:,None])+np.array((104,84,62),np.float32)*w[:,None]
            w=np.clip(b2[m]*.6-.35,0,1)*.08; q=q*(1-w[:,None])+np.array((150,128,100),np.float32)*w[:,None]; rr=np.maximum(rr,.93)
        if nm=='satin': rr=rr+.06*b1[m]
        C[m]=q; Ru[m]=rr; Me[m]=me; H[m]=gf*grain(gk,P,T)[m]
    bord=cv2.GaussianBlur
    if n=='bastien-corps':   # grands plis dessinés : teinte bleutée ici, ombre franche dans corps-ombre
        sys.path.insert(0,'/tmp/w'); import plis as PL; k=[i for i,x in enumerate(noms) if x=='coton_gris']; O=PL.plis(P,L==noms.index('satin_creme'),L==noms.index('satin_or'),np.isin(L,k)); np.save(f'/tmp/f/_{n}-plis.npy',cv2.resize(O.astype(np.float32),(2048,2048),interpolation=cv2.INTER_AREA)); O=np.maximum(O*.55,cv2.GaussianBlur(O.astype(np.float32),(0,0),7*s)*.5)[...,None]; C=C*(1-O)+C*np.array((.60,.68,.90),np.float32)*O
    C=np.clip(C,2,252); R=np.stack([ao,np.clip(Ru,.12,.96),Me],-1)
    if not suf:
        gx=np.gradient(H,axis=1); gy=np.gradient(H,axis=0); g=.55/s**0; Q=np.stack([N[...,0]-gx*g,N[...,1]+gy*g,N[...,2]],-1); Q/=np.linalg.norm(Q,axis=-1,keepdims=True); cv2.imwrite(f'/tmp/f/{n}-relief.png',((Q+1)*127.5).round().astype(np.uint8)[:,:,::-1])
        np.save(f'/tmp/f/_{n}-zones.npy',L); open(f'/tmp/f/_{n}-zones.txt','w').write(' '.join(noms))
    cv2.imwrite(f'/tmp/f/{n}{suf}-couleur.png',C.astype(np.uint8)[:,:,::-1]); cv2.imwrite(f'/tmp/f/{n}{suf}-matiere.png',(R*255).round().astype(np.uint8)[:,:,::-1])
    return n+suf,{nm:int((L==i).sum()*100/L.size) for i,nm in enumerate(noms)}
if __name__=='__main__':
    T=int(sys.argv[2]) if len(sys.argv)>2 else 2048
    J=dict(ilse=[('ilse-corps',T,''),('ilse-gant',T//2,''),('ilse-cire',min(T,2048),'')],bastien=[('bastien-corps',T,''),('bastien-gant',T//2,''),('bastien-gant',T//2,'_noir'),('bastien-peignoir',min(T,2048),'')])[sys.argv[1]]
    J=[j for j in J if len(sys.argv)<4 or sys.argv[3] in j[0]]
    with Pool(2) as p: [print(r) for r in p.imap(peint,J)]
