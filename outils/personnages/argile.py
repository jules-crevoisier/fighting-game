# argile.py sortie.png modele.glb [vues az,az..] [zoom cx cy cz taille]  : rendu argile Cycles
import bpy,sys,math,numpy as np
from mathutils import Vector
out,src,azs=sys.argv[1:4]; zoom=[float(x) for x in sys.argv[4].split(',')] if len(sys.argv)>4 else None
res=int(sys.argv[5]) if len(sys.argv)>5 else 700
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
S=bpy.context.scene; obs=[o for o in S.objects if o.type=='MESH']
P=np.concatenate([np.array([o.matrix_world@Vector(c) for c in o.bound_box]) for o in obs]); a,b=P.min(0),P.max(0)
c=(a+b)/2; h=(b-a).max()
if zoom: c=np.array(zoom[:3])*(b-a)+a; h=zoom[3]*(b-a)[2]
tex=any(im.size[0]>64 for im in bpy.data.images)
if not tex or '--argile' in sys.argv:
    m=bpy.data.materials.new('a'); m.use_nodes=True; p=m.node_tree.nodes['Principled BSDF']; p.inputs['Base Color'].default_value=(.55,.42,.36,1); p.inputs['Roughness'].default_value=.55
    for o in obs: o.data.materials.clear(); o.data.materials.append(m)
for o in obs: o.data.shade_smooth()
S.render.engine='CYCLES'; S.cycles.samples=12; S.cycles.use_denoising=True; S.cycles.max_bounces=3
S.render.resolution_x=S.render.resolution_y=res
w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.25,.28,.33,1)
S.view_settings.view_transform='Standard'
def lampe(az,el,e,col,t):
    d=bpy.data.lights.new('l','AREA'); d.energy=e*h*h; d.color=col; d.size=t*h; o=bpy.data.objects.new('l',d); S.collection.objects.link(o)
    v=Vector((math.sin(az)*math.cos(el),-math.cos(az)*math.cos(el),math.sin(el))); o.location=Vector(c)+v*h*2.2; o.rotation_euler=v.to_track_quat('Z','Y').to_euler(); return o
cam=bpy.data.cameras.new('c'); cam.lens=85; co=bpy.data.objects.new('c',cam); S.collection.objects.link(co); S.camera=co
L=[lampe(-.8,.6,110,(1,.93,.85),.6),lampe(1.2,.2,22,(.7,.8,1),1.5),lampe(2.8,.5,90,(.8,.95,1),.5)]
import os
fs=[]
for i,az in enumerate(azs.split(',')):
    t=math.radians(float(az)); v=Vector((math.sin(t),-math.cos(t),.04)); co.location=Vector(c)+v*h*2.75; co.rotation_euler=v.to_track_quat('Z','Y').to_euler()
    f=f'{out}.{i}.png'; S.render.filepath=f; bpy.ops.render.render(write_still=True); fs.append(f)
from PIL import Image
I=[Image.open(f).convert('RGB') for f in fs]; W=Image.new('RGB',(sum(i.width for i in I),I[0].height)); x=0
for i in I: W.paste(i,(x,0)); x+=i.width
W.save(out); [os.remove(f) for f in fs]
