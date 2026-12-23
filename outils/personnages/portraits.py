# verifier.py dossier out.png az z0,z1 res [morph] : relit modele.glb + cartes livrées et rend, comme le fera le moteur
import bpy,sys,math,os
from mathutils import Vector
d,out,az,z,res=sys.argv[1:6]; mo=sys.argv[6] if len(sys.argv)>6 else None; z0,z1=map(float,z.split(','))
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; bpy.ops.import_scene.gltf(filepath=d+'/modele.glb')
for m in bpy.data.materials:
    c=m.name if os.path.exists(f'{d}/{m.name}-couleur.png') else 'corps'; m.use_nodes=True; n=m.node_tree; p=[x for x in n.nodes if x.type=='BSDF_PRINCIPLED'][0]
    def im(s,cs): t=n.nodes.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(f'{d}/{c}-{s}.png'); t.image.colorspace_settings.name=cs; return t.outputs[0]
    n.links.new(im('couleur','sRGB'),p.inputs['Base Color']); s=n.nodes.new('ShaderNodeSeparateColor'); n.links.new(im('matiere','Non-Color'),s.inputs[0]); n.links.new(s.outputs[1],p.inputs['Roughness']); n.links.new(s.outputs[2],p.inputs['Metallic'])
    if os.path.exists(f'{d}/{c}-relief.png'): q=n.nodes.new('ShaderNodeNormalMap'); n.links.new(im('relief','Non-Color'),q.inputs['Color']); n.links.new(q.outputs[0],p.inputs['Normal'])
for o in S.objects:
    if o.type=='MESH' and mo and o.data.shape_keys: o.data.shape_keys.key_blocks[mo].value=1
S.render.engine='CYCLES'; S.cycles.samples=12; S.cycles.use_denoising=True; S.cycles.max_bounces=3; S.view_settings.view_transform='Standard'; h=z1-z0; S.render.resolution_x=int(int(res)*(1 if h<1 else .8)); S.render.resolution_y=int(res)
w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; b=w.node_tree.nodes['Background']; b.inputs[0].default_value=(.16,.24,.27,1); b.inputs[1].default_value=.75
c=Vector((float(os.environ.get('CX',0)),0,(z0+z1)/2)); cam=bpy.data.cameras.new('c'); cam.lens=85; co=bpy.data.objects.new('c',cam); S.collection.objects.link(co); S.camera=co; t=math.radians(float(az)); v=Vector((math.sin(t),-math.cos(t),.05)); dc=max(h*2.6,.6); cam.lens=85*dc/(h*2.6); co.location=c+v*dc; co.rotation_euler=v.to_track_quat('Z','Y').to_euler(); hh=max(h,.5)
for a,el,en,col,sz in ((-.8,.7,105,(1,.88,.72),.12),(1.3,.2,20,(.6,.82,1),1.4),(2.6,.5,130,(.6,1,.9),.4),(-2.5,.5,60,(.6,.8,1),.4)):
    l=bpy.data.lights.new('l','AREA'); l.energy=en*hh*hh; l.color=col; l.size=sz*hh; o=bpy.data.objects.new('l',l); S.collection.objects.link(o); a+=t*.6; v=Vector((math.sin(a)*math.cos(el),-math.cos(a)*math.cos(el),math.sin(el))); o.location=c+v*hh*2.2; o.rotation_euler=v.to_track_quat('Z','Y').to_euler()
for o in list(S.objects):
    if o.name.split('.')[0] in os.environ.get('SANS','').split(','): bpy.data.objects.remove(o)
S.render.film_transparent=True; S.render.image_settings.color_mode='RGBA'; S.cycles.samples=48
S.render.filepath=out; bpy.ops.render.render(write_still=True)
