# livrer.py nom dossier : modele.glb (matériaux nommés, morphs) + cartes PNG, à partir de /tmp/a, /tmp/f, /tmp/t
import bpy,sys,os,json,math,pickle,shutil,numpy as np,cv2; sys.path.insert(0,'/tmp/w'); import visage as VI
from mathutils import Euler
from scipy.spatial import cKDTree
import fast_simplification as fs
nom,dos=sys.argv[1:3]; os.makedirs(dos,exist_ok=True)
A=pickle.load(open(f'/tmp/a/{nom}.pkl','rb')); K=json.load(open('/tmp/w/persos.json'))[nom]; T=A['tete']; e=dict(np.load('/tmp/w/'+K['enr'])); D=VI.D; F=D['F']; MAT=D['MAT']; UVI=D['UVI']; VT=D['VT']
X=lambda P:np.asarray(P)@T['R'].T*T['s']+T['t']
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; mats={}
def mat(n):
    if n not in mats: mats[n]=bpy.data.materials.new(n)
    return mats[n]
def obj(n,P,Fa,noms,UVc,idx=None):
    me=bpy.data.meshes.new(n); me.from_pydata(np.asarray(P,float).tolist(),[],[list(map(int,f)) for f in Fa]); [me.materials.append(mat(x)) for x in noms]; me.shade_smooth(); l=me.uv_layers.new(); l.data.foreach_set('uv',np.asarray(UVc,float).ravel())
    if idx is not None: me.polygons.foreach_set('material_index',np.asarray(idx,int))
    o=bpy.data.objects.new(n,me); S.collection.objects.link(o); return o
GR=dict(peau_i='peau',peau_b='peau',coton_noir='tissu',toile='tissu',piece='tissu',coton_gris='tissu',chaussette='tissu',laiton='tissu',lacet='cuir',cuir_noir='cuir',botte='caoutchouc',revers='caoutchouc',semelle='caoutchouc' if nom=='ilse' else 'cuir',satin_creme='satin',satin_or='satin')
tri={}
lin=lambda c:np.array(c,float)
for p in A['pieces']:
    n=p['nom']; t=p['tex']; P,Fa=p['V'],p['F']
    if t is None:
        LI=p.get('LIBRE')
        if LI: q=int(Fa[:LI].max())+1; P1=P[:q]; Ps,Fs=fs.simplify(P1.astype(np.float32),Fa[:LI].astype(np.int32),target_count=17000-(len(Fa)-LI),agg=4); H=np.r_[np.asarray(p['T'])[:q][cKDTree(P1).query(Ps)[1]],np.asarray(p['T'])[q:]]; Fa=np.r_[Fs,Fa[LI:]-q+len(Ps)]; P=np.r_[Ps,P[q:]]   # les mèches dessinées restent entières
        elif len(Fa)>30000: P1=P; P,Fa=fs.simplify(P.astype(np.float32),Fa.astype(np.int32),target_count=17000,agg=4); H=None if p.get('T') is None else np.asarray(p['T'])[cKDTree(P1).query(P)[1]]
        else: H=p['T']
        if H is None: h0=np.ptp(X(e['V'][:9409])[:,2]); g=np.clip(cKDTree(X(e['V'][:11248])).query(P)[0]/h0/.11,0,1); g=g*g*(3-2*g)
        else: g=np.asarray(H,float)
        ec=g[:,1] if g.ndim==2 else np.zeros(len(g)); g=g[:,0] if g.ndim==2 else g; u=.02+.96*g[Fa]; obj('Cheveux',P,Fa,['cheveux'],np.stack([u,.02+.96*ec[Fa]],-1)); r=np.linspace(0,1,256)[None,:,None]; im=(lin(K['cheveux']['racine'])*(1-r)+lin(K['cheveux']['couleur'])*r).repeat(256,0); vv=1-(np.arange(256)+.5)/256; k_=np.clip((vv-.5)/.012+.5,0,1)[:,None,None]; im=im*(1-k_)+lin(K['cheveux'].get('eclat',(250,246,228)))*k_; cv2.imwrite(f'{dos}/cheveux-couleur.png',im.astype(np.uint8)[...,::-1]); m=np.zeros((256,256,3),np.uint8); m[...,0]=255; m[...,1]=int(255*(.40 if nom=='ilse' else .72)); cv2.imwrite(f'{dos}/cheveux-matiere.png',m[...,::-1]); tri[n]=len(Fa); continue
    U=p['UV'].copy()
    if t.endswith('corps'):
        L=np.load(f'/tmp/f/_{t}-zones.npy'); nz=open(f'/tmp/f/_{t}-zones.txt').read().split(); N=len(L); c=U.mean(1); z=L[np.clip(((1-c[:,1])*N).astype(int),0,N-1),np.clip((c[:,0]*N).astype(int),0,N-1)]; g=[GR[x] for x in nz]; un=sorted(set(g)); obj('Corps',P,Fa,[x+'_corps' for x in un],U,[un.index(g[i]) for i in z])
        zc,pe,yc=T['plan']; PO=np.load(f'/tmp/f/_{t}-{N}.npy'); wc=np.nan_to_num(PO[...,2]-zc-pe*np.clip(PO[...,1]-yc,-.045,.12),nan=-9); wc=np.clip((wc+.075)/.05,0,1)*(np.hypot(PO[...,0],PO[...,1]-yc)<.24)*(L==0); wc=(wc*wc*(3-2*wc))[...,None].astype(np.float32); wc[~np.isfinite(wc)]=0; ys,xs=np.where(wc[...,0]>0); bx=np.s_[ys.min():ys.max()+1,xs.min():xs.max()+1]; pe_=dict(ilse=(226,170,142),bastien=(116,70,48))[nom]
        for s,cible in(('couleur',pe_[::-1]),('relief',(255,127.5,127.5)),('matiere',(0,(.60 if nom=='ilse' else .66)*255,250))): im=cv2.imread(f'/tmp/f/{t}-{s}.png'); im[bx]=(im[bx]*(1-wc[bx])+np.array(cible,np.float32)*wc[bx]+.5).astype(np.uint8); cv2.imwrite(f'{dos}/corps-{s}.png',im)
        del PO
    elif n.startswith('gant'):
        if nom=='bastien': U[...,0]=U[...,0]/2+(.5 if n=='gant_d' else 0)
        obj('Gant_'+n[-1].upper(),P,Fa,['cuir_gants'],U)
    else:
        m='caoutchouc_cire' if n=='cire' else 'satin_peignoir'; obj('Cire' if n=='cire' else 'Peignoir',P,Fa,[m],U)
        for s in('couleur','relief','matiere'): shutil.copyfile(f'/tmp/f/{t}-{s}.png',f'{dos}/{m}-{s}.png')
    tri[n]=len(Fa)
for s in('couleur','relief','matiere'):
    a=cv2.imread(f'/tmp/f/{nom}-gant-{s}.png')
    if nom=='bastien': a=np.hstack([a,cv2.imread(f'/tmp/f/bastien-gant{"" if s=="relief" else "_noir"}-{s}.png')])
    cv2.imwrite(f'{dos}/cuir_gants-{s}.png',a)
# --- tête : peau (atlas visage | crâne), bouche et cils dans l'atlas des yeux, avec toutes les formes
tt='/tmp/t/'+nom; cv2.imwrite(f'{dos}/peau_tete-couleur.png',np.hstack([cv2.imread(f'{tt}-{k}-couleur.png') for k in('visage','crane')])); ru=np.hstack([cv2.imread(f'{tt}-{k}-rugosite.png',0) for k in('visage','crane')]); cv2.imwrite(f'{dos}/peau_tete-matiere.png',np.stack([np.zeros_like(ru),ru,np.full_like(ru,255)],-1))
VI.tex_oeil('/tmp/t/_o.png',coul=tuple(K['iris']),blanc=tuple(K.get('blanc',(238,232,224)))); o=cv2.imread('/tmp/t/_o.png'); sw=np.zeros_like(o); w=sw.shape[1]//3
for i,c in enumerate((tuple(K.get('gencive',(104,38,42))),(226,218,200),(20,14,16))): sw[:,i*w:(i+1)*w+3]=c[::-1]
ma=np.zeros((64,128,3),np.uint8); ma[...,2]=255; ma[...,1]=26; ma[:,64:,1]=80; ma[:,107:,1]=215; cv2.imwrite(f'{dos}/yeux-couleur.png',np.hstack([o,sw])); cv2.imwrite(f'{dos}/yeux-matiere.png',ma)
base=K.get('base'); VI.R_.update(K.get('formes',{}))
if K.get('ebreche'): VI.ebrecher(e)
def total(V):   # sommets : tête+bouche, puis cils
    Q,Fb=VI.cils(V,e['yeux'],e['k'],**K['cils']); r=X(e['V']); return np.r_[r+(X(V)-r)*T['fige'][:,None]+T['cou'],X(Q)],Fb
V0=VI.pose(e,'calme',base=base); P0,Fc=total(V0); nV=len(V0)
Fa=[];UVc=[];ix=[]
for k in range(len(F)):
    if MAT[k] not in('M_Face','M_BackHead','M_GumsTongue','M_Teeth'): continue
    if T['jette'][k]: continue
    q=[i for i in F[k] if i>=0]; uv=VT[[i for i in UVI[k] if i>=0]].copy()
    if MAT[k]=='M_Face': uv[:,0]=uv[:,0]*.5
    elif MAT[k]=='M_BackHead': uv[:,0]=.5+(uv[:,0]-1)*.5
    else: uv=np.tile([.5+(.5 if MAT[k]=='M_GumsTongue' else 1.5)/6,.5],(len(q),1))
    Fa.append(q);UVc.append(uv);ix.append(0 if MAT[k] in('M_Face','M_BackHead') else 1)
for q in Fc: Fa.append([int(i)+nV for i in q]);UVc.append(np.tile([.5+2.5/6,.5],(len(q),1)));ix.append(1)
us=np.unique(np.concatenate([np.array(q) for q in Fa])); mp=np.full(len(P0),-1); mp[us]=np.arange(len(us))
o=obj('Tete',P0[us],[mp[q] for q in Fa],['peau_tete','yeux'],np.concatenate(UVc),ix); o.shape_key_add(name='Basis')
R=VI.R_; base_ict=dict(machoire='jawOpen',cligne_g='eyeBlink_L',cligne_d='eyeBlink_R',plisse='eyeSquint_*',haut='eyeLookUp_*',bas='eyeLookDown_*',sourcils_fronces='browDown_*',sourcils_leves='browInnerUp_*',sourcils_dehors='browOuterUp_*',sourire_g='mouthSmile_L',sourire_d='mouthSmile_R',grimace='mouthStretch_*',levre_haut='mouthUpperUp_*',levre_bas='mouthLowerDown_*',nez='noseSneer_*',joues='cheekSquint_*',moue='mouthFrown_*',machoire_g='jawLeft',machoire_d='jawRight')
R['machoire_serree']={'browDown_*':.8,'eyeSquint_*':.5,'mouthPress_*':.8,'noseSneer_*':.35,'cheekSquint_*':.3}
dispo={k[2:] for k in D.files if k.startswith('E_')}; faits=['calme']
ks=o.shape_key_add(name='calme')
for n in['effort','cri','douleur','victoire','cligne','machoire_serree']+list(base_ict)+['garde','rage']:
    if n in base_ict:
        c=base_ict[n]
        if (c[:-1]+'L' if c.endswith('*') else c) not in dispo:
            if c.endswith('*') and c[:-2] in dispo: c=c[:-2]
            else: print('absent',c); continue
        R[n]={c:1.}
    try: Vn=VI.pose(e,n,base=base) if n in('effort','cri','douleur','victoire','garde','rage') else VI.hors_globe(V0+VI.melange(n)@e['R'].T*(e['g'] if 'g' in e else np.ones(len(V0)))[:,None]*float(e['k']),e['yeux'])
    except KeyError as z: print('absent',n,z); continue
    P=total(Vn)[0][us]; k=o.shape_key_add(name=n); k.data.foreach_set('co',P.astype(np.float32).ravel()); faits.append(n)
for q in o.data.shape_keys.key_blocks[1:]: q.value=0.   # Blender 5 crée les formes à 1
gx,gz=K.get('regard',(0,0))
for i,ce in enumerate(e['yeux']):
    Q,Fb,U=VI.oeil(ce,n=16,m=24,iris=.5); Rr=np.array(Euler((math.radians(-gz),0,math.radians(gx))).to_matrix()); uv=np.concatenate([U[q] for q in Fb])*[.5,1]; q=obj('Oeil_'+'GD'[i],X((Q-ce[:3])@Rr.T),Fb,['yeux'],uv); ct=X(ce[:3]); q.data.vertices.foreach_set('co',(X((Q-ce[:3])@Rr.T+ce[:3])-ct).astype(np.float32).ravel()); q.location=ct
# normales communes au bord du cou : aucune cassure de lumière entre la tête et le corps
_a,_b=bpy.data.objects['Corps'].data,bpy.data.objects['Tete'].data; _g=lambda m,c:(lambda a:(getattr(m,'vertices').foreach_get(c,a),a.reshape(-1,3))[1])(np.zeros(len(m.vertices)*3,np.float32)); _pa,_pb,_na,_nb=_g(_a,'co'),_g(_b,'co'),_g(_a,'normal'),_g(_b,'normal'); _d,_i=cKDTree(_pb).query(_pa); _k=_d<2e-5; print('sommets partagés au cou',int(_k.sum()))
_n=_na[_k]+_nb[_i[_k]]; _n/=np.linalg.norm(_n,axis=1)[:,None]+1e-9; _na[_k]=_n; _nb[_i[_k]]=_n; _a.normals_split_custom_set_from_vertices(_na.tolist()); _b.normals_split_custom_set_from_vertices(_nb.tolist())
bpy.ops.export_scene.gltf(filepath=f'{dos}/modele.glb',export_format='GLB',export_yup=True,export_morph=True,export_morph_normal=True,export_image_format='NONE',export_tangents=False,export_apply=False)
nt=sum(sum(len(p.vertices)-2 for p in o.data.polygons) for o in S.objects if o.type=='MESH')
print(nom,'triangles',nt,'matériaux',sorted(mats),'formes',faits); json.dump(dict(triangles=nt,taille=A['taille'],materiaux=sorted(mats),formes=faits,oeil_g=X(e['yeux'][0][:3]).tolist(),oeil_d=X(e['yeux'][1][:3]).tolist()),open(f'{dos}/fiche.json','w'),indent=1,ensure_ascii=False)
