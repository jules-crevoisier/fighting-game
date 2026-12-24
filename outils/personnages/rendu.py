# rendu.py nom out.png azs [z0,z1] [res] [expr] [suffixe=couleur] [fond] : personnage assemblé, textures peintes
import bpy,sys,math,os,json,pickle,numpy as np; sys.path.insert(0,'/tmp/w'); import visage as VI
from mathutils import Vector,Euler
from PIL import Image
a=sys.argv[1:]; nom,out,azs=a[:3]; zr=[float(x) for x in a[3].split(',')] if len(a)>3 and a[3]!='-' else None; res=int(a[4]) if len(a)>4 else 800; ex=a[5] if len(a)>5 else 'calme'; suf=a[6] if len(a)>6 else 'couleur'
A=pickle.load(open(f'/tmp/a/{nom}.pkl','rb')); K=json.load(open('/tmp/w/persos.json'))[nom]; T=A['tete']; e=np.load('/tmp/w/'+K['enr']); D=VI.D
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene
lin=lambda c:tuple(np.where(np.array(c)/255<.04,np.array(c)/255/12.92,((np.array(c)/255+.055)/1.055)**2.4))
def mat(n,c=(.5,.5,.5),r=.5,tex=None,rug=None,mr=None,nor=None,sss=0,met=0,sheen=0):
    m=bpy.data.materials.new(n); m.use_nodes=True; nt=m.node_tree; p=nt.nodes['Principled BSDF']; p.inputs['Base Color'].default_value=(*c,1); p.inputs['Roughness'].default_value=r; p.inputs['Metallic'].default_value=met
    if sss: p.inputs['Subsurface Weight'].default_value=sss; p.inputs['Subsurface Radius'].default_value=(1,.35,.2); p.inputs['Subsurface Scale'].default_value=.006
    if sheen: p.inputs['Sheen Weight'].default_value=sheen
    def im(f,cs): t=nt.nodes.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(f); t.image.colorspace_settings.name=cs; return t
    if tex: nt.links.new(im(tex,'sRGB').outputs[0],p.inputs['Base Color'])
    if rug: nt.links.new(im(rug,'Non-Color').outputs[0],p.inputs['Roughness'])
    if mr: s=nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(im(mr,'Non-Color').outputs[0],s.inputs[0]); nt.links.new(s.outputs[1],p.inputs['Roughness']); nt.links.new(s.outputs[2],p.inputs['Metallic'])
    if nor: q=nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(im(nor,'Non-Color').outputs[0],q.inputs['Color']); nt.links.new(q.outputs[0],p.inputs['Normal'])
    return m
def obj(n,P,Fa,m,UVc=None):
    me=bpy.data.meshes.new(n); me.from_pydata(np.asarray(P).tolist(),[],[list(map(int,f)) for f in Fa]); me.materials.append(m); me.shade_smooth()
    if UVc is not None: l=me.uv_layers.new(); l.data.foreach_set('uv',np.asarray(UVc,float).ravel())
    o=bpy.data.objects.new(n,me); S.collection.objects.link(o); return o
from scipy.spatial import cKDTree
X=lambda P:np.asarray(P)@T['R'].T*T['s']+T['t']
for p in A['pieces']:
    n=p['nom']; t=p['tex']
    if t is None:
        H=K['cheveux']; m=mat(n,lin(H['couleur']),.5 if nom=='ilse' else .72); o=obj(n,p['V'],p['F'],m); h0=np.ptp(X(e['V'][:9409])[:,2]); dd=cKDTree(X(e['V'][:11248])).query(p['V'])[0]; g=np.clip(dd/h0/.11,0,1); g=p['T'] if p.get('T') is not None else g*g*(3-2*g)
        col=np.array(lin(H['racine']))*(1-g[:,None])+np.array(lin(H['couleur']))*g[:,None]; at=o.data.color_attributes.new('Col','FLOAT_COLOR','POINT'); at.data.foreach_set('color',np.c_[col,np.ones(len(col))].ravel()); nd=m.node_tree.nodes.new('ShaderNodeVertexColor'); nd.layer_name='Col'; m.node_tree.links.new(nd.outputs[0],m.node_tree.nodes['Principled BSDF'].inputs['Base Color']); continue
    if suf=='zones': f=f'/tmp/c/{t}-zones.png'; m=mat(n,tex=f if os.path.exists(f) else None)
    else:
        t2=t+('_noir' if n=='gant_d' and nom=='bastien' else ''); m=mat(n,tex=f'/tmp/f/{t2}-couleur.png',mr=f'/tmp/f/{t2}-matiere.png',nor=f'/tmp/f/{t}-relief.png',sss=.1 if t.endswith('corps') else 0)
    o=obj(n,p['V'],p['F'],m,p['UV'])
V=VI.pose(e,ex,base=K.get('base')); P=X(V)+T['cou']; F=D['F']; MAT=D['MAT']; UVI=D['UVI']; VT=D['VT']; uv=VT.copy(); uv[(VT[:,0]>1)&(VT[:,0]<2),0]-=1; tt='/tmp/t/'+nom
f=np.where((MAT=='M_Face')|(MAT=='M_BackHead'))[0]; Fa=[[i for i in F[k] if i>=0] for k in f]; Uc=np.concatenate([uv[[i for i in UVI[k] if i>=0]] for k in f])
o=obj('tete',P,Fa,mat('peau',tex=tt+'-visage-couleur.png',rug=tt+'-visage-rugosite.png',sss=.25),Uc); o.data.materials.append(mat('crane',tex=tt+'-crane-couleur.png',rug=tt+'-crane-rugosite.png',sss=.25)); o.data.polygons.foreach_set('material_index',(MAT[f]=='M_BackHead').astype(int)); s=o.modifiers.new('s','SUBSURF'); s.levels=s.render_levels=1
for n,c,r in (('M_GumsTongue',(.30,.05,.05),.35),('M_Teeth',(.78,.72,.60),.25)): obj(n,P,[[i for i in q if i>=0] for q in F[MAT==n]],mat(n,c,r))
VI.tex_oeil(tt+'-oeil.png',coul=tuple(K['iris']),blanc=tuple(K.get('blanc',(238,232,224)))); mo=mat('oeil',r=.1,tex=tt+'-oeil.png'); gx,gz=K.get('regard',(0,0))
for ce in e['yeux']:
    Q,Fb,U=VI.oeil(ce,iris=.5); R=np.array(Euler((math.radians(-gz),0,math.radians(gx))).to_matrix()); obj('oeil',X((Q-ce[:3])@R.T+ce[:3]),Fb,mo,np.concatenate([U[q] for q in Fb]))
Q,Fb=VI.cils(V,e['yeux'],e['k'],**K['cils']); obj('cils',X(Q),Fb,mat('cils',(.006,.005,.007),.5))
z0,z1=zr or (-.03,A['taille']+.05); h=z1-z0; W=int(res*(.78 if not zr else 1)); S.render.resolution_x=W; S.render.resolution_y=res
S.render.engine='CYCLES'; S.cycles.samples=12; S.cycles.use_denoising=True; S.cycles.max_bounces=3; S.view_settings.view_transform='Standard'
w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; b=w.node_tree.nodes['Background']; b.inputs[0].default_value=(.16,.24,.27,1); b.inputs[1].default_value=.75
cam=bpy.data.cameras.new('c'); cam.lens=85; co=bpy.data.objects.new('c',cam); S.collection.objects.link(co); S.camera=co; I=[]; c=Vector((0,0,(z0+z1)/2)); hh=max(h,.5)
L=[]
for az,el,en,col,sz in ((-.8,.7,105,(1,.88,.72),.12),(1.3,.2,20,(.6,.82,1),1.4),(2.6,.5,130,tuple(K['lisere']),.4),(-2.5,.5,60,(.6,.8,1),.4)):
    l=bpy.data.lights.new('l','AREA'); l.energy=en*hh*hh; l.color=col; l.size=sz*hh; o=bpy.data.objects.new('l',l); S.collection.objects.link(o); L.append((az,el,o))
dist=h*2.6*max(1,W/res)
for i,az in enumerate(azs.split(',')):
    t=math.radians(float(az)); v=Vector((math.sin(t),-math.cos(t),.05)); co.location=c+v*dist; co.rotation_euler=v.to_track_quat('Z','Y').to_euler()
    for a0,el,o in L: a1=a0+t*.6; v=Vector((math.sin(a1)*math.cos(el),-math.cos(a1)*math.cos(el),math.sin(el))); o.location=c+v*hh*2.2; o.rotation_euler=v.to_track_quat('Z','Y').to_euler()
    f=f'{out}.{i}.png'; S.render.filepath=f; bpy.ops.render.render(write_still=True); I.append(Image.open(f).convert('RGB')); os.remove(f)
im=Image.new('RGB',(W*len(I),res)); [im.paste(x,(W*k,0)) for k,x in enumerate(I)]; im.save(out)
