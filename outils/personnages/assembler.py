# assembler.py nom -> /tmp/a/<nom>.pkl : liste de pièces {nom,mat,V,F,UV,tex} en mètres, repère Blender, pieds à z=0
import sys,json,pickle,numpy as np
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
        V,F,U=cuit('ilse-cire'); cs=.62; V=(V-[.098,.03,.83])*[cs,cs*1.0,cs]+[0,.015,.285]; V=degage(V,F,B,BF,.012); piece('cire','tissu_cire',V,F,U,'ilse-cire')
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
        av=lisse(-.02,-.16,V[:,1])*(1-lisse(.05,.2,z)); V[:,:2]*=(1-.36*lisse(-.12,-.75,z))[:,None]; V[:,0]+=np.sign(V[:,0])*av*(.05+.05*lisse(-.1,-.7,z)); V+=[0,.045,.585]; V=degage(V,F,B,BF,.014); piece('peignoir','satin',V,F,U,'bastien-peignoir')
        H=np.load('/tmp/w/torsades.npz'); HV,HF=H['V'].astype(float),H['F'].astype(int)
    TH=H['T'] if 'T' in H.files else None
    # cou : le corps garde le sien jusqu'à zc, le cou du visage s'y colle puis passe dessous
    zc,pe=(.716,.55) if nom=='ilse' else (.728,.45); yc=B[(abs(B[:,2]-zc)<.01)&(abs(B[:,0])<.12)][:,1].mean(); plan=lambda q:q[:,2]-zc-pe*np.clip(q[:,1]-yc,-.045,.12)   # coupe inclinée : nuque haute, gorge basse
    c=B[BF].mean(1); mm=(abs(B[:,2]-.7)<.2)&(np.hypot(B[:,0],B[:,1]-yc)<.3); q=TV[9409:11248]; BN=normales(B,BF); d,i=cKDTree(B[mm]).query(q,k=6); w=1/(d+1e-4); w/=w.sum(1)[:,None]; n=(BN[mm][i]*w[...,None]).sum(1); n/=np.linalg.norm(n,axis=1)[:,None]; h=((q-(B[mm][i]*w[...,None]).sum(1))*n).sum(1)
    f=1-lisse(.004,.10 if nom=='ilse' else .05,plan(q)); dn=-(h+.010*(1-lisse(-.03,-.004,plan(q))))[:,None]*n*f[:,None]; print('cou : écart au corps',abs(h[f>.5]).mean().round(4)); cou_d=np.zeros_like(TV); cou_d[9409:11248]=dn
    B,BF,BU=coupe(B,BF,BU,plan(B)-.006,(c[:,2]>zc-.12)&(abs(c[:,0])<.34)|(c[:,2]>zc+.05)); 
    L=comp(HF,len(HV)); n=np.bincount(L[HF[:,0]]); z=T(HV)[:,2]; lo=np.array([z[L==j].max() if n[j] else 9 for j in range(len(n))]) if nom=='ilse' and len(n)<4000 else None
    if lo is not None: k=(n[L[HF[:,0]]]>300)&(lo[L[HF[:,0]]]>.78); HF=HF[k]; c=T(HV)[HF].mean(1); k=~((c[:,2]<TV[:9409][:,2].min()+.055)&(np.hypot(c[:,0],c[:,1]-yc)<.12)); k&=~((c[:,2]<TV[:9409][:,2].min()+.10)&(abs(c[:,0])<.075)&(c[:,1]<yc+.005)); print('mèches ôtées',int((~k).sum())); HF=HF[k]
    piece('corps','corps',B,BF,BU,CF['corps']); piece('cheveux','cheveux',T(HV),HF,None,None,T=TH)
    k=CF['taille']/1.90
    for p in P: p['V']=(p['V']+[0,0,.95])*k
    tete=dict(s=s*k,R=R,t=(t+[0,0,.95])*k,cou=cou_d*k)
    print({p['nom']:len(p['F']) for p in P}); pickle.dump(dict(pieces=P,tete=tete,taille=CF['taille']),open(f'/tmp/a/{nom}.pkl','wb'))
