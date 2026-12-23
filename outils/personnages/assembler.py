# assembler.py nom -> /tmp/a/<nom>.pkl : liste de pièces {nom,mat,V,F,UV,tex} en mètres, repère Blender, pieds à z=0
import sys,json,pickle,cv2,numpy as np
sys.path.insert(0,'/tmp/w'); import visage as VI
from scipy.spatial import cKDTree
import scipy.sparse as sp, scipy.sparse.csgraph as cg
nom=sys.argv[1] if len(sys.argv)>1 else 'ilse'
def cuit(n): d=np.load(f'/tmp/c/{n}.npz'); return d['V'].astype(float),d['F'].astype(int),d['UV'].astype(float)
def simil(A,B,w=None,ech=None):
    w=np.ones(len(A)) if w is None else np.asarray(w,float); w=w/w.sum(); a=(w[:,None]*A).sum(0); b=(w[:,None]*B).sum(0); X=A-a; Y=B-b
    U,S,Vt=np.linalg.svd((w[:,None]*Y).T@X); d=np.array([1,1,np.sign(np.linalg.det(U@Vt))]); R=U@np.diag(d)@Vt; s=ech or (S*d).sum()/(w*(X**2).sum(1)).sum(); return s,R,b-s*R@a
def comp(F,n): return cg.connected_components(sp.coo_matrix((np.ones(len(F)*2),(np.r_[F[:,0],F[:,1]],np.r_[F[:,1],F[:,2]])),(n,n)),directed=False)[1]
def lisse(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def garde(V,F,UV,m):   # m : faces gardées
    F=F[m]; u=np.unique(F); mp=np.full(len(V),-1); mp[u]=np.arange(len(u)); return V[u],mp[F],(None if UV is None else UV[m])
def miroir(V,F,UV): V=V*[-1,1,1]; return V,F[:,::-1],UV[:,::-1]
def normales(V,F):
    n=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]); N=np.zeros_like(V); [np.add.at(N,F[:,i],n) for i in range(3)]; return N/np.maximum(np.linalg.norm(N,axis=1),1e-12)[:,None]
def voisins(F,n):
    i=np.r_[F[:,0],F[:,1],F[:,2]]; j=np.r_[F[:,1],F[:,2],F[:,0]]; M=sp.coo_matrix((np.ones(2*len(i)),(np.r_[i,j],np.r_[j,i])),(n,n)).tocsr(); M.data[:]=1; return sp.diags(1/np.maximum(np.asarray(M.sum(1)).ravel(),1))@M
def degage(V,F,B,BF,mg,it=60,liss=25):    # repousse un vêtement hors du corps, déplacement lissé
    N=normales(B,BF); ar=cKDTree(B); M=voisins(F,len(V)); V=V.copy()
    for k in range(it):
        d,i=ar.query(V,k=4); n=N[i].mean(1); n/=np.maximum(np.linalg.norm(n,axis=1),1e-9)[:,None]; sd=((V-B[i].mean(1))*n).sum(1); m=(sd<mg)&(d[:,0]<.13); D=np.where(m[:,None],(mg-sd)[:,None]*n,0)
        if k==0: print('sommets dans le corps',int((sd<0).sum()),'/',len(V))
        for _ in range(liss if k<it-6 else 1): D=.5*D+.5*(M@D)
        V+=D*(1.3 if k<it-6 else 1)
    print('reste',int(((sd<0)&m).sum())); return V
def emmanchure(V):   # agrandit le trou du bras d'un tiers vers le bas (jusqu'aux côtes) et un peu vers l'avant et l'arrière
    V=V.copy(); e=lisse(.19,.31,abs(V[:,0])); z=V[:,2].copy(); h=lisse(.05,.32,z)*(1-lisse(.66,.72,z))
    V[:,1]+=e*h*(np.interp(V[:,1],[-2,-.26,-.09,.08,.24,.32,2],[-2,-.26,-.130,.08,.262,.32,2])-V[:,1]); V[:,2]+=e*(np.interp(z,[-2,-.12,.32,.68,2],[-2,-.12,.19,.68,2])-z)
    s=abs(V[:,0]); hh=lisse(.08,.30,V[:,2]); s2=np.interp(s,[0,.26,.40,2],[0,.26,.315,1.915]); s2=s+(s2-s)*hh; V[:,2]-=.055*lisse(.24,.37,s2)**1.5*lisse(.45,.62,V[:,2]); V[:,0]=np.sign(V[:,0])*s2     # épaule plus courte, bord qui retombe sur le deltoïde
    c=1-lisse(.16,.30,s2); zz=V[:,2]; V[:,2]=zz-c*.45*np.maximum(zz-.70,0); V[:,1]+=c*lisse(.66,.76,zz)*lisse(.06,.16,V[:,1])*.012     # col plus bas
    return V
def ajuste_dos(V,F,B,BF,cible=.022):   # dos du peignoir posé à 2 ou 3 cm des omoplates, ampleur gardée sous la taille
    import trimesh; q,d,_=trimesh.proximity.closest_point(trimesh.Trimesh(B,BF,process=False),V); u=(q-V)/np.maximum(d,1e-6)[:,None]; m=metres(V[:,2]); T_=cKDTree(V); zone=lisse(-.02,.06,V[:,1])*lisse(1.12,1.28,m); k=np.where(zone>0)[0]
    g=np.zeros(len(V)); g[k]=[np.percentile(d[v],8) for v in T_.query_ball_point(V[k],.055)]; D=u*(np.maximum(g-cible,0)*zone)[:,None]; M=voisins(F,len(V))
    for _ in range(30): D=.4*D+.6*(M@D)
    print('dos rapproché de',(np.percentile(np.linalg.norm(D[k],axis=1),[50,95])*100).round(1),'cm'); return V+D
metres=lambda z:(z+.95)*1.92/1.9
def short_etroit(B,BF,BU,taux=.085):   # short plus étroit sous le peignoir, ourlet et ceinture inchangés
    L=np.load('/tmp/f/_bastien-corps-zones.npy'); nz=open('/tmp/f/_bastien-corps-zones.txt').read().split(); N=len(L); c=BU.mean(1); z=np.isin(L[np.clip(((1-c[:,1])*N).astype(int),0,N-1),np.clip((c[:,0]*N).astype(int),0,N-1)],[i for i,x in enumerate(nz) if x.startswith('satin')]); w=np.zeros(len(B)); np.maximum.at(w,BF[z].ravel(),1.); M=voisins(BF,len(B))
    for _ in range(4): w=.5*w+.5*(M@w)
    m=metres(B[:,2]); w*=lisse(.60,.72,m)*(1-lisse(.92,1.02,m)); B=B.copy(); ax=np.sign(B[:,0])*.13; e=lisse(.0,.10,abs(B[:,0])-.13); B[:,0]-=taux*w*e*(B[:,0]-ax); B[:,1]-=taux*w*(B[:,1]); return B
def affine(V,F,UV,z):   # coupe en deux les arêtes dont les deux bouts sont dans la zone, sans trou
    V=list(V); mi={}; nF=[]; nU=[]
    def m(a,b):
        k=(min(a,b),max(a,b))
        if k not in mi: mi[k]=len(V); V.append((V[a]+V[b])/2)
        return mi[k]
    for t,u in zip(F,UV):
        e=[z[t[i]] and z[t[(i+1)%3]] and np.linalg.norm(V[t[i]]-V[t[(i+1)%3]])>.026 for i in range(3)]; n=sum(e)
        if n==0: nF.append(t); nU.append(u); continue
        k=e.index(True) if n==1 else 0; t=np.roll(t,-k); u=np.roll(u,-k,0); a,b,c=t
        if n!=2: ab=m(a,b); uab=(u[0]+u[1])/2
        if n==1: nF+=[[a,ab,c],[ab,b,c]]; nU+=[[u[0],uab,u[2]],[uab,u[1],u[2]]]
        elif n==2:   # deux arêtes coupées : ab et bc après rotation
            while not (e[k%3] and e[(k+1)%3]): t=np.roll(t,-1); u=np.roll(u,-1,0); k+=1
            a,b,c=t; ab,bc=m(a,b),m(b,c); uab,ubc=(u[0]+u[1])/2,(u[1]+u[2])/2; nF+=[[ab,b,bc],[a,ab,bc],[a,bc,c]]; nU+=[[uab,u[1],ubc],[u[0],uab,ubc],[u[0],ubc,u[2]]]
        else: bc,ca=m(b,c),m(c,a); ubc,uca=(u[1]+u[2])/2,(u[2]+u[0])/2; nF+=[[a,ab,ca],[ab,b,bc],[ca,bc,c],[ab,bc,ca]]; nU+=[[u[0],uab,uca],[uab,u[1],ubc],[uca,ubc,u[2]],[uab,ubc,uca]]
    return np.array(V),np.array(nF),np.array(nU)
def plis(V,F,UV):   # grand pan arrière du ciré d'Ilse : plis verticaux qui s'ouvrent vers le bas, coin déchiré
    k=1.74/1.90; W=(V+[0,0,.95])*k; _,i,so=np.unique(W.round(6),axis=0,return_index=True,return_inverse=True); so=so.ravel(); W=W[i]; F=so[F]; dz=lambda W:(W[:,2]<.86)&((W[:,1]>-.03)|(W[:,0]<-.27))&(W[:,0]>-.6)&~((W[:,1]<-.02)&(W[:,2]>.58))
    for _ in range(1): W,F,UV=affine(W,F,UV,dz(W))
    th=np.arctan2(W[:,0]+.10,W[:,1]+.02); r=np.c_[W[:,0]+.10,W[:,1]+.02]; r/=np.linalg.norm(r,axis=1)[:,None]; A=.050*lisse(.88,.28,W[:,2])**1.2*lisse(-2.2,-1.6,th); f=11*th+1.1*np.sin(2.1*th+.7)+.5*np.sin(5*W[:,2]); g=.5+.5*np.sin(f+.45*np.sin(f)); W[:,:2]+=(A*(g-.30))[:,None]*r*dz(W)[:,None]
    x=W[:,0]; bas=.19+.17*lisse(-.03,.13,x)+.030*abs(((x*17)%1)-.5)*lisse(-.06,.02,x)+.012*np.sin(140*x); W,F,UV=coupe(W,F,UV,np.where(x>-.06,bas-W[:,2],-1.),(W[F][:,:,0].max(1)>-.06)&(W[F][:,:,2].max(1)<.55)&(W[F][:,:,1].min(1)>.05))
    return W/k-[0,0,.95],F,UV
def coupe(V,F,UV,d,zone=None):   # garde d<0, coupe nette des triangles ; zone = faces concernées
    d=np.where(abs(d)<1e-7,-1e-7,d); z=np.ones(len(F),bool) if zone is None else zone; sg=d[F]>0; out=z&sg.all(1); mix=z&sg.any(1)&~sg.all(1); nV=list(V); nF=[]; nU=[]; ed={}
    def pt(a,b):
        k=(min(a,b),max(a,b)); t=d[a]/(d[a]-d[b])
        if k not in ed: ed[k]=len(nV); nV.append(V[a]+t*(V[b]-V[a]))
        return ed[k],t
    for f in np.where(mix)[0]:
        po=[];pu=[]
        for i in range(3):
            a,b=F[f,i],F[f,(i+1)%3]; ua,ub=UV[f,i],UV[f,(i+1)%3]
            if d[a]<0: po.append(a);pu.append(ua)
            if (d[a]<0)!=(d[b]<0): q,t=pt(a,b); po.append(q);pu.append(ua+t*(ub-ua))
        for i in range(1,len(po)-1): nF.append([po[0],po[i],po[i+1]]);nU.append([pu[0],pu[i],pu[i+1]])
    k=~(out|mix); F2=np.r_[F[k],np.array(nF,int).reshape(-1,3)]; U2=np.r_[UV[k],np.array(nU,float).reshape(-1,3,2)]; return garde(np.array(nV),F2,U2,np.ones(len(F2),bool))
def surface(B,BF,q,k=6):   # normale et hauteur signée des points q au-dessus de B
    N=normales(B,BF); d,i=cKDTree(B).query(q,k=k); w=1/(d+1e-4); w/=w.sum(1)[:,None]; n=(N[i]*w[...,None]).sum(1); n/=np.linalg.norm(n,axis=1)[:,None]; return n,((q-(B[i]*w[...,None]).sum(1))*n).sum(1)
P=[]
def piece(n,mat,V,F,UV=None,tex=None,**k): P.append(dict(nom=n,mat=mat,V=V,F=F,UV=UV,tex=tex,**k))
CF=dict(ilse=dict(corps='ilse-corps',enr='enr_it1r.npz',lmt='lm_it1.npz',lmc='lm_ic2.npz',baisse=(0,-.002,-.020),taille=1.74),bastien=dict(corps='bastien-corps',enr='enr_th1r.npz',lmt='lm_th1.npz',lmc='lm_bc3.npz',taille=1.92))[nom]
B,BF,BU=cuit(CF['corps'])
# ---- tête : similitude des repères du visage
qa,qb=np.load('/tmp/w/'+CF['lmt'])['Q'],np.load('/tmp/w/'+CF['lmc'])['Q']; ok=np.isfinite(qa).all(1)&np.isfinite(qb).all(1); qa,qb=qa[ok],qb[ok]; s,R,t=simil(qa,qb); print('tête : échelle',round(s,3),'écart moyen',np.linalg.norm(qa@R.T*s+t-qb,axis=1).mean().round(4))
s*=CF.get('tete',1.0); t=qb.mean(0)-s*R@qa.mean(0)+np.array(CF.get('baisse',(0,0,0))); T=lambda X:X@R.T*s+t
e=dict(np.load('/tmp/w/'+CF['enr'])); TV=T(e['V']); tete=dict(s=s,R=R,t=t)
cou=TV[9409:11248]; print('cou ICT z',cou[:,2].min().round(3),'menton',TV[:9409][:,2].min().round(3))
if __name__=='__main__':
    if nom=='ilse':
        G,GF,GU=cuit('ilse-gant'); A=np.array([[-.40,.77,.70],[.10,-.15,-.03],[.50,-.77,-.82],[.10,-.90,-.34]]); C=np.array([[.336,.085,.375],[.472,.013,.185],[.565,-.030,-.010],[.460,-.075,.057]])
        a=(A[1]-A[0])/np.linalg.norm(A[1]-A[0]); u=(G-A[0])@a
        q=G-A[0]-u[:,None]*a; G=G+q*(.34*(1-lisse(1.0,1.4,u)))[:,None]     # avant-bras plus large
        g=.46*lisse(1.0,1.4,u); G=A[1]+(G-A[1])*(1+g)[:,None]; A[2:]=A[1]+(A[2:]-A[1])*1.46
        gs,gR,gt=simil(A,C,[1.5,3,.7,.7],ech=.192); print('gant : écarts',np.linalg.norm(A@gR.T*gs+gt-C,axis=1).round(3))
        G=np.c_[G,u]; G,GF,GU=coupe(G,GF,GU,.04-u); u=G[:,3]; G=G[:,:3]@gR.T*gs+gt
        n,h=surface(B,BF,G); w=1-lisse(.04,.32,u); G=G-n*((h-.004)*w)[:,None]          # la bande du haut se pose sur la peau
        ab=(C[1]-C[0])/np.linalg.norm(C[1]-C[0]); lim=((A[0]+a*.10)@gR.T*gs+gt-C[0])@ab
        for sg in (1,-1):
            v=(B-C[0]*[sg,1,1])@(ab*[sg,1,1]); c=B[BF].mean(1); B,BF,BU=coupe(B,BF,BU,v-lim,(c[:,0]*sg>.28)&(c[:,2]>.22)&(v[BF].min(1)<lim+.04))
        L=comp(BF,len(B)); n=np.bincount(L[BF[:,0]]); B,BF,BU=garde(B,BF,BU,L[BF[:,0]]==n.argmax())
        piece('gant_g','cuir_gants',G,GF,GU,'ilse-gant'); piece('gant_d','cuir_gants',*miroir(G,GF,GU),'ilse-gant')
        # ciré noué
        V,F,U=cuit('ilse-cire'); cs=.62; V=(V-[.098,.03,.83])*[cs,cs*1.0,cs]+[0,.015,.285]; V=degage(V,F,B,BF,.012); V,F,U=plis(V,F,U); k=1.74/1.90; import cire as CI; V,F,U=CI.retaille((V+[0,0,.95])*k,F,U,coupe); V=V/k-[0,0,.95]; piece('cire','tissu_cire',V,F,U,'ilse-cire')
        H=np.load('/tmp/w/ch_c.npz'); HV,HF=H['V'].astype(float),H['F'].astype(int)
    else:
        # gants de boxe : le modèle est une main droite (doigts +z, paume -y, pouce +x)
        G,GF,GU=cuit('bastien-gant'); sc=.27; W=np.array([.585,-.085,.135]); E0=np.array([.45,.0,.33]); a=(W-E0)/np.linalg.norm(W-E0); 
        for _ in range(3):   # axe réel de l'avant-bras gauche
            v=(B-W)@a; c=[B[(abs(v+q)<.02)&(B[:,0]>.34)&(np.linalg.norm(B-(W-a*q),axis=1)<.16)] for q in (.05,.17)]; c=[(x.min(0)+x.max(0))/2 for x in c]; a=c[0]-c[1]; a/=np.linalg.norm(a); W=c[0]+a*.05
        print('avant-bras',W.round(3),a.round(2))
        th=np.array([-.55,-.83,0]); th-=a*(th@a); th/=np.linalg.norm(th); R3=np.c_[th,np.cross(a,th)*1,a]   # colonnes = images de x,y,z
        X=(G-[-.08,G[GF].reshape(-1,3)[:,1].mean(),-.18])*[-1,1,1]*[1,1,1]; # miroir -> main gauche
        X=G-[-.09,0,-.10]; X[:,1]-=.06; cf=1+.16*(1-lisse(-.25,.0,G[:,2])); X[:,:2]*=cf[:,None]; R3=np.c_[th,-np.cross(th,a),a]; 
        GL=X@R3.T*sc+W; GF_=GF if np.linalg.det(R3)>0 else GF[:,::-1]; GU_=GU if np.linalg.det(R3)>0 else GU[:,::-1]
        piece('gant_g','cuir_gants',GL,GF_,GU_,'bastien-gant'); piece('gant_d','cuir_gants_noir',*miroir(GL,GF_,GU_),'bastien-gant')
        for sg in (1,-1):
            v=(B-W*[sg,1,1])@(a*[sg,1,1]); c=B[BF].mean(1); B,BF,BU=coupe(B,BF,BU,v+.13,(c[:,0]*sg>.40)&(v[BF].min(1)<.0))
            v=(B-W*[sg,1,1])@(a*[sg,1,1]); q=B-W*[sg,1,1]-v[:,None]*a*[sg,1,1]; r=np.linalg.norm(q,axis=1); lx=.056; m=(v>-.26)&(r<.16)&(B[:,0]*sg>.36); k=np.minimum(1,lx/np.maximum(r,1e-6)); k=1+(k-1)*lisse(-.215,-.16,v); B=np.where(m[:,None],B-q*(1-k)[:,None],B)
        L=comp(BF,len(B)); n=np.bincount(L[BF[:,0]]); B,BF,BU=garde(B,BF,BU,L[BF[:,0]]==n.argmax())
        V,F,U=cuit('bastien-peignoir'); V=(V-[-.022,0,.57])*[1.12,1.08,1.08]; z=V[:,2]
        co=lisse(.0,.28,z); V[:,1]+=.05*co; z=np.where(z>.03,.03+(z-.03)*(1-.50*lisse(.03,.15,z)),z); z=np.where(z<-.35,-.35+(z+.35)*.64,z); V[:,2]=z     # col rabattu, ourlet au mollet
        av=lisse(-.02,-.16,V[:,1])*(1-lisse(.05,.2,z)); V[:,:2]*=(1-.36*lisse(-.12,-.75,z))[:,None]; V[:,0]+=np.sign(V[:,0])*av*(.05+.05*lisse(-.1,-.7,z)); V+=[0,.045,.585]; V=emmanchure(V); B=short_etroit(B,BF,BU); V=degage(V,F,B,BF,.014); V=ajuste_dos(V,F,B,BF); V=ajuste_dos(V,F,B,BF,.016); hv=lisse(.55,.70,metres(V[:,2]))*(1-lisse(.95,1.08,metres(V[:,2])))*lisse(.08,.16,abs(V[:,0])); V[:,0]+=np.sign(V[:,0])*.016*hv; V[:,1]*=1+.05*hv; V=degage(V,F,B,BF,.012); piece('peignoir','satin',V,F,U,'bastien-peignoir')
        H=np.load('/tmp/w/torsades.npz'); HV,HF=H['V'].astype(float),H['F'].astype(int)
    TH=H['T'] if 'T' in H.files else None; LI=int(H['LIBRE']) if 'LIBRE' in H.files else 0
    # cou : le cou du visage épouse celui du corps au-dessus du plan de coupe, les deux sont coupés net et une bande les relie bord à bord
    zc,pe=(.716,.55) if nom=='ilse' else (.728,.45); yc=B[(abs(B[:,2]-zc)<.01)&(abs(B[:,0])<.12)][:,1].mean(); plan=lambda q:q[:,2]-zc-pe*np.clip(q[:,1]-yc,-.045,.12)   # coupe inclinée : nuque haute, gorge basse
    mm=(abs(B[:,2]-.7)<.2)&(np.hypot(B[:,0],B[:,1]-yc)<.3); TS=lambda x,l:x*l/(l+abs(x))
    import trimesh; tb_=trimesh.Trimesh(B,BF,process=False); BN=normales(B,BF)
    def haut(q):   # normale du corps et hauteur signée exacte au point le plus proche
        c_,d_,t_=trimesh.proximity.closest_point(tb_,q); g_=np.linalg.inv(np.stack([B[BF[t_]][:,k] for k in range(3)],-1)+1e-12*np.eye(3)); w_=np.clip(np.einsum('nij,nj->ni',g_,c_),0,1); n_=(BN[BF[t_]]*w_[...,None]).sum(1); n_/=np.linalg.norm(n_,axis=1)[:,None]; return c_,n_,d_
    lim=.055 if nom=='ilse' else .05; dq=np.zeros_like(TV); q0=TV[:11248]; f=1-lisse(.004,lim,plan(q0)); f[TV[:11248,2]<-9]=0; ou=np.where((f>0)&(plan(q0)>-.03))[0]
    c_,n_,d_=haut(q0[ou]); D_=(c_-q0[ou]); D_*=np.minimum(1,.03/np.maximum(d_,1e-6))[:,None]
    MF=VI.D['MAT']; FF=VI.D['F']; cote=np.isin(MF,['M_Face','M_BackHead']); av_=np.zeros(len(TV),bool); av_[np.unique(FF[MF=='M_BackHead'][FF[MF=='M_BackHead']>=0])]=1; D_*=av_[ou][:,None]; dq[ou]=D_*f[ou][:,None]
    Q3=[t_ for q_ in FF[cote] for t_ in ((q_[0],q_[1],q_[2]),(q_[0],q_[2],q_[3])) if t_[2]>=0]; M_=voisins(np.array(Q3),len(TV)); fx=np.zeros(len(TV)); fx[ou]=f[ou]*av_[ou]
    for _ in range(12): dq=np.where((fx>0)[:,None],.5*dq+.5*(M_@dq),dq)
    cou_d=dq; TD=TV+cou_d; pT=plan(TD); vv=np.where(FF>=0,FF,FF[:,:1]); jette=cote&((pT[vv]<.012).any(1))
    def boucles(E):   # boucles fermées à partir d'arêtes orientées
        nx={a_:b_ for a_,b_ in E}; L_=[]
        while nx:
            a_=next(iter(nx)); l_=[a_]
            while l_[-1] in nx: l_.append(nx.pop(l_[-1]))
            L_.append(l_[:-1] if l_[0]==l_[-1] else l_)
        return L_
    def bords(Fs,num):
        c_={}
        for t_ in Fs:
            t_=[i_ for i_ in t_ if i_>=0]
            for a_,b_ in zip(t_,t_[1:]+t_[:1]): c_[(num[a_],num[b_])]=(a_,b_)
        return [k_ for k_ in c_ if (k_[1],k_[0]) not in c_],c_
    _,so=np.unique(TV.round(5),axis=0,return_inverse=True); so=so.ravel(); E_,c_=bords([list(map(int,q_)) for q_ in FF[cote&~jette]],so); rep={}
    for (a_,b_),(ia,ib) in c_.items(): rep[a_]=ia
    BL=[l_ for l_ in boucles(E_)]; BL=[l_ for l_ in BL if pT[[rep[i_] for i_ in l_]].max()<.045 and len(l_)>20]; print('boucles tête',[len(l_) for l_ in BL]); LT=np.array([rep[i_] for i_ in max(BL,key=len)])
    grp=[np.where(so==so[i_])[0] for i_ in LT]; de=.012-pT[LT]
    for g_,x_ in zip(grp,de): cou_d[g_,2]+=x_
    TD=TV+cou_d; PT_=TD[LT]
    for _ in range(6): PT_=(np.roll(PT_,1,0)+2*PT_+np.roll(PT_,-1,0))/4
    for g_,x_ in zip(grp,PT_-TD[LT]): cou_d[g_]+=x_
    TD=TV+cou_d; Q4=np.array([t_ for q_ in FF[cote&~jette] for t_ in ((q_[0],q_[1],q_[2]),(q_[0],q_[2],q_[3])) if t_[2]>=0]); M4=voisins(so[Q4],len(TV)); r_1=np.zeros(so.max()+1,int); r_1[so]=np.arange(len(TV)); X4=TD[r_1]; X4=np.r_[X4,np.zeros((len(TV)-len(X4),3))]; w4=np.zeros(len(TV)); w4[:so.max()+1]=(1-lisse(.02,.05,pT[r_1]))*av_[r_1]; w4[so[LT]]=0
    for _ in range(15): X4+=(w4*.6)[:,None]*(M4@X4-X4)
    m4=w4[so]>0; cou_d[m4]+=X4[so[m4]]-TD[m4]; TD=TV+cou_d; PT_=TD[LT]
    c=B[BF].mean(1); B,BF,BU=coupe(B,BF,BU,plan(B)+.010,(c[:,2]>zc-.14)&(abs(c[:,0])<.34)|(c[:,2]>zc+.05)); L=comp(BF,len(B)); n=np.bincount(L[BF[:,0]]); B,BF,BU=garde(B,BF,BU,L[BF[:,0]]==n.argmax())
    _,so=np.unique(B.round(6),axis=0,return_inverse=True); so=so.ravel(); E_,c_=bords([list(map(int,q_)) for q_ in BF],so); pB=plan(B); rep={}; uvb={}
    for fi_,t_ in enumerate(BF):
        for k_ in range(3): uvb.setdefault(so[t_[k_]],(BU[fi_][k_],BU[fi_].mean(0))); rep[so[t_[k_]]]=t_[k_]
    BL=boucles(E_); BL=[l_ for l_ in BL if len(l_)>20 and np.median(abs(pB[[rep[i_] for i_ in l_]]+.010))<.004]; print('boucles corps',[len(l_) for l_ in BL]); lb=max(BL,key=len); PB_=B[[rep[i_] for i_ in lb]]; ub=np.array([uvb[i_][0] for i_ in lb]); ui=np.array([uvb[i_][1] for i_ in lb])
    ang=lambda q_:np.unwrap(np.arctan2(q_[:,0],-(q_[:,1]-yc)))
    if (ang(PT_)[-1]-ang(PT_)[0])*(ang(PB_)[-1]-ang(PB_)[0])<0: PT_=PT_[::-1]
    def abs_(q_): d_=np.r_[0,np.cumsum(np.linalg.norm(np.diff(np.r_[q_,q_[:1]],axis=0),axis=1))]; return d_/d_[-1]
    k0=np.argmin(np.linalg.norm(PT_-PB_[0],axis=1)); PT_=np.roll(PT_,-k0,0); tb,tt=abs_(PB_),abs_(PT_); aB,aT=ang(np.r_[PB_,PB_[:1]]),ang(np.r_[PT_,PT_[:1]]); sg_=np.sign(aB[-1]-aB[0]); aB,aT=sg_*aB,sg_*aT; aT+=2*np.pi*np.round((aB[0]-aT[0])/(2*np.pi)); aB=np.maximum.accumulate(aB)+np.arange(len(aB))*1e-7; aT=np.maximum.accumulate(aT)+np.arange(len(aT))*1e-7
    PTc=np.r_[PT_,PT_[:1]]; aa=np.r_[aT[:-1]-2*np.pi,aT[:-1],aT+2*np.pi]; PP=np.r_[PT_,PT_,PTc]; cib=np.stack([np.interp(aB[:-1],aa,PP[:,k_]) for k_ in range(3)],1)
    nR=4; m_=len(PB_); RG=[PB_*(1-r_/nR)+cib*(r_/nR) for r_ in range(nR)]
    for _ in range(3): RG=[RG[0]]+[(np.roll(R_,1,0)+2*R_+np.roll(R_,-1,0))/4 for R_ in RG[1:]]
    NV=np.concatenate(RG+[PT_]); id_=lambda r_,i_:r_*m_+i_%m_; mT=len(PT_); it_=lambda i_:nR*m_+i_%mT; G_=[]; UVr=lambda r_,i_:uc_+np.array([.0002*(abs(i_%16-8)-4),.0004*(r_-2)])
    GU_=[]; ca=B[BF].mean(1); fz=np.load(f'/tmp/f/_{nom}-corps-zones.npy'); cu_=BU.mean(1); lz=fz[np.clip(((1-cu_[:,1])*len(fz)).astype(int),0,len(fz)-1),np.clip((cu_[:,0]*len(fz)).astype(int),0,len(fz)-1)]; flou=cv2.erode((fz==0).astype(np.uint8),np.ones((3,3),np.uint8),iterations=int(.011*len(fz))); ok_=flou[np.clip(((1-cu_[:,1])*len(fz)).astype(int),0,len(fz)-1),np.clip((cu_[:,0]*len(fz)).astype(int),0,len(fz)-1)]>0; im_=cv2.imread(f'/tmp/f/{nom}-corps-couleur.png')[:,:,::-1].astype(float); re_=cv2.imread(f'/tmp/f/{nom}-corps-relief.png')[:,:,::-1].astype(float); N_=len(im_); ix=(np.clip(((1-cu_[:,1])*N_).astype(int),4,N_-5),np.clip((cu_[:,0]*N_).astype(int),4,N_-5)); sc=[abs(im_[a_-4:a_+5,b_-4:b_+5]-dict(ilse=(226,170,142),bastien=(116,70,48))[nom]).max()+abs(re_[a_-4:a_+5,b_-4:b_+5]-(127.5,127.5,255)).max() if o_ else 1e9 for a_,b_,o_ in zip(*ix,ok_)]; uc_=cu_[int(np.argmin(sc))]; print('peau unie',min(sc))
    for r_ in range(nR-1):
        for i_ in range(m_): G_+=[[id_(r_,i_+1),id_(r_,i_),id_(r_+1,i_)],[id_(r_,i_+1),id_(r_+1,i_),id_(r_+1,i_+1)]]; GU_+=[[UVr(r_,i_+1),UVr(r_,i_),UVr(r_+1,i_)],[UVr(r_,i_+1),UVr(r_+1,i_),UVr(r_+1,i_+1)]]
    j0=int(np.argmin(np.linalg.norm(PT_-RG[-1][0],axis=1))); i_=j_=0; dd_=lambda a_,b_:np.linalg.norm(NV[a_]-NV[b_])
    while i_<m_ or j_<mT:
        a_,b_=id_(nR-1,i_),it_(j0+j_); u0=UVr(nR-1,i_); pasi=i_<m_ and (j_>=mT or dd_(id_(nR-1,i_+1),b_)<=dd_(a_,it_(j0+j_+1)))
        if pasi: G_.append([id_(nR-1,i_+1),a_,b_]); GU_.append([UVr(nR-1,i_+1),u0,UVr(nR,i_)]); i_+=1
        else: G_.append([it_(j0+j_+1),a_,b_]); GU_.append([UVr(nR,i_+1),u0,UVr(nR,i_)]); j_+=1
    G_=np.array(G_); M5=voisins(G_,len(NV)); li=np.zeros(len(NV)); li[m_:nR*m_]=.7
    for _ in range(40): NV=NV+li[:,None]*(M5@NV-NV)
    nn_=np.cross(NV[G_[:,1]]-NV[G_[:,0]],NV[G_[:,2]]-NV[G_[:,0]]); 
    if (nn_*(NV[G_].mean(1)-[0,yc,zc-.12])).sum()<0: G_=G_[:,::-1]; GU_=[g_[::-1] for g_ in GU_]
    G_=G_+len(B); r0=np.array([rep[i_] for i_ in lb]); G_=np.where(G_<len(B)+m_,r0[np.clip(G_-len(B),0,m_-1)],G_); BF=np.r_[BF,G_]; B=np.r_[B,NV]; BU=np.r_[BU,np.array(GU_)]
    _,so=np.unique(B.round(6),axis=0,return_inverse=True); so=so.ravel(); r1=np.zeros(so.max()+1,int); r1[so]=np.arange(len(B)); X5=B[r1]; M6=voisins(so[BF],len(X5)); p5=plan(X5); w5=lisse(-.085,-.045,p5)*(np.hypot(X5[:,0],X5[:,1]-yc)<.15)*.5; w5[so[-mT:]]=0
    for _ in range(0 if nom=='ilse' else 7): X5=X5+w5[:,None]*(M6@X5-X5)
    B=X5[so]
    L=comp(HF,len(HV)); n=np.bincount(L[HF[:,0]]); z=T(HV)[:,2]; lo=np.array([z[L==j].max() if n[j] else 9 for j in range(len(n))]) if nom=='ilse' and len(n)<4000 else None
    lo=None
    if 0: pass
    piece('corps','corps',B,BF,BU,CF['corps']); piece('cheveux','cheveux',T(HV),HF,None,None,T=TH,LIBRE=LI)
    k=CF['taille']/1.90
    for p in P: p['V']=(p['V']+[0,0,.95])*k
    if nom=='ilse': M=json.load(open('/tmp/w/meches.json')); f=lambda Q:((T(np.array(Q))+[0,0,.95])*k).round(4).tolist(); json.dump(dict(nuque=[f(q) for q in M['nuque']],front=f(M['front'])),open('/tmp/a/ilse-meches.json','w'))
    tete=dict(s=s*k,R=R,t=(t+[0,0,.95])*k,cou=cou_d*k,jette=jette,fige=lisse(.03,.06,pT),plan=(zc,pe,yc))
    print({p['nom']:len(p['F']) for p in P}); pickle.dump(dict(pieces=P,tete=tete,taille=CF['taille']),open(f'/tmp/a/{nom}.pkl','wb'))
