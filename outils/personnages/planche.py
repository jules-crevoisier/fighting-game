# planche.py nom out.png azs mode(argile|noir) [z0,z1] [res] [expr] : personnage assemblé
import bpy,sys,math,os,json,pickle,numpy as np; sys.path.insert(0,'/tmp/w'); import visage as VI
from mathutils import Vector
from PIL import Image
nom,out,azs,mode=sys.argv[1:5]; zr=[float(x) for x in sys.argv[5].split(',')] if len(sys.argv)>5 else None; res=int(sys.argv[6]) if len(sys.argv)>6 else 800; ex=sys.argv[7] if len(sys.argv)>7 else 'calme'
A=pickle.load(open(f'/tmp/a/{nom}.pkl','rb')); K=json.load(open('/tmp/w/persos.json'))[nom]; T=A['tete']; e=np.load('/tmp/w/'+K['enr']); D=VI.D
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene
TC=dict(corps=(.42,.42,.44),cuir_gants=(.62,.42,.25),tissu_cire=(.72,.48,.12),cheveux=(.75,.70,.55),satin=(.40,.05,.09),tete=(.62,.45,.38)) 
if nom=='bastien': TC.update(corps=(.25,.16,.12),cuir_gants=(.30,.13,.05),cuir_gants_noir=(.03,.03,.035),tete=(.25,.16,.12),cheveux=(.12,.11,.11))
def obj(n,P,Fa,c):
    me=bpy.data.meshes.new(n); me.from_pydata(np.asarray(P).tolist(),[],[list(map(int,f)) for f in Fa]); me.shade_smooth(); m=bpy.data.materials.new(n); m.use_nodes=True; p=m.node_tree.nodes['Principled BSDF']; p.inputs['Base Color'].default_value=(*c,1); p.inputs['Roughness'].default_value=.6
    if mode=='noir': em=m.node_tree.nodes.new('ShaderNodeEmission'); em.inputs[0].default_value=(0,0,0,1); m.node_tree.links.new(em.outputs[0],m.node_tree.nodes['Material Output'].inputs[0])
    me.materials.append(m); o=bpy.data.objects.new(n,me); S.collection.objects.link(o)
for p in A['pieces']: obj(p['nom'],p['V'],p['F'],TC.get(p['mat'],(.5,.5,.5)))
V=VI.pose(e,ex,base=K.get('base')); X=lambda P:np.asarray(P)@T['R'].T*T['s']+T['t']; F=D['F']; MAT=D['MAT']
f=np.isin(MAT,['M_Face','M_BackHead','M_GumsTongue','M_Teeth']); obj('tete',X(V)+T['cou'],[[i for i in q if i>=0] for q in F[f]],TC['tete'])
for ce in e['yeux']:
    P,Fb,U=VI.oeil(ce,iris=.5); obj('oeil',X(P),Fb,(.7,.7,.7))
z0,z1=zr or (-.03,A['taille']+.05); h=z1-z0
S.render.engine='CYCLES'; S.cycles.samples=1 if mode=='noir' else 12; S.cycles.use_denoising=mode!='noir'; S.cycles.max_bounces=2; S.view_settings.view_transform='Standard'
W=int(res*(.74 if not zr else 1)); S.render.resolution_x=W; S.render.resolution_y=res
w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; b=w.node_tree.nodes['Background']; b.inputs[0].default_value=(1,1,1,1) if mode=='noir' else (.25,.30,.33,1); b.inputs[1].default_value=1 if mode=='noir' else .8
cam=bpy.data.cameras.new('c'); cam.type='ORTHO'; cam.ortho_scale=h*max(1,W/res); co=bpy.data.objects.new('c',cam); S.collection.objects.link(co); S.camera=co; I=[]
l=bpy.data.lights.new('l','SUN'); l.energy=3; l.angle=.05; lo=bpy.data.objects.new('l',l); S.collection.objects.link(lo)
for i,az in enumerate(azs.split(',')):
    t=math.radians(float(az)); v=Vector((math.sin(t),-math.cos(t),.04)); co.location=Vector((0,0,(z0+z1)/2))+v*6; co.rotation_euler=v.to_track_quat('Z','Y').to_euler(); t-=.8; lo.rotation_euler=Vector((math.sin(t),-math.cos(t),.8)).to_track_quat('Z','Y').to_euler()
    f=f'{out}.{i}.png'; S.render.filepath=f; bpy.ops.render.render(write_still=True); I.append(Image.open(f).convert('RGB')); os.remove(f)
im=Image.new('RGB',(W*len(I),res)); [im.paste(a,(W*k,0)) for k,a in enumerate(I)]; im.save(out)
