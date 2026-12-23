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
if os.environ.get('OMBRE'):   # aperçu : encre à deux tons, le masque déplace le seuil comme le fait le moteur
    for m in bpy.data.materials:
        c=m.name if os.path.exists(f'{d}/{m.name}-couleur.png') else 'corps'
        if not m.use_nodes or not os.path.exists(f'{d}/{c}-couleur.png'): continue
        n=m.node_tree; sortie=[x for x in n.nodes if x.type=='OUTPUT_MATERIAL'][0]; co_=n.nodes.new('ShaderNodeTexImage'); co_.image=bpy.data.images.load(f'{d}/{c}-couleur.png',check_existing=True); g=n.nodes.new('ShaderNodeNewGeometry'); do=n.nodes.new('ShaderNodeVectorMath'); do.operation='DOT_PRODUCT'; do.inputs[1].default_value=(-.55,-.55,.63); n.links.new(g.outputs['Normal'],do.inputs[0]); ad=n.nodes.new('ShaderNodeMath'); ad.operation='ADD'; n.links.new(do.outputs['Value'],ad.inputs[0]); f_=f'{d}/{c}-ombre.png'
        if os.path.exists(f_) and os.environ['OMBRE']=='2': t=n.nodes.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(f_); t.image.colorspace_settings.name='Non-Color'; q=n.nodes.new('ShaderNodeMath'); q.operation='MULTIPLY_ADD'; q.inputs[1].default_value=3.4; q.inputs[2].default_value=-1.7; n.links.new(t.outputs[0],q.inputs[0]); n.links.new(q.outputs[0],ad.inputs[1])
        else: ad.inputs[1].default_value=0
        r=n.nodes.new('ShaderNodeMapRange'); r.inputs[1].default_value=-.02; r.inputs[2].default_value=.04; n.links.new(ad.outputs[0],r.inputs[0]); mx=n.nodes.new('ShaderNodeMix'); mx.data_type='RGBA'; mx.blend_type='MIX'; mu=n.nodes.new('ShaderNodeMix'); mu.data_type='RGBA'; mu.blend_type='MULTIPLY'; mu.inputs[0].default_value=1; n.links.new(co_.outputs[0],mu.inputs[6]); mu.inputs[7].default_value=(.26,.19,.27,1); n.links.new(r.outputs[0],mx.inputs[0]); n.links.new(mu.outputs[2],mx.inputs[6]); n.links.new(co_.outputs[0],mx.inputs[7]); em=n.nodes.new('ShaderNodeEmission'); n.links.new(mx.outputs[2],em.inputs[0]); n.links.new(em.outputs[0],sortie.inputs[0])
for o in S.objects:
    if o.type=='MESH' and mo and o.data.shape_keys: o.data.shape_keys.key_blocks[mo].value=1
S.render.engine='CYCLES'; S.cycles.samples=12; S.cycles.use_denoising=True; S.cycles.max_bounces=3; S.view_settings.view_transform='Standard'; h=z1-z0; S.render.resolution_x=int(int(res)*(1 if h<1 else .8)); S.render.resolution_y=int(res)
w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; b=w.node_tree.nodes['Background']; b.inputs[0].default_value=(.16,.24,.27,1); b.inputs[1].default_value=.75
c=Vector((float(os.environ.get('CX',0)),0,(z0+z1)/2)); cam=bpy.data.cameras.new('c'); cam.lens=85; co=bpy.data.objects.new('c',cam); S.collection.objects.link(co); S.camera=co; t=math.radians(float(az)); v=Vector((math.sin(t),-math.cos(t),.05)); dc=max(h*2.6,.6); cam.lens=85*dc/(h*2.6); co.location=c+v*dc; co.rotation_euler=v.to_track_quat('Z','Y').to_euler(); hh=max(h,.5)
for a,el,en,col,sz in ((-.8,.7,105,(1,.88,.72),.12),(1.3,.2,20,(.6,.82,1),1.4),(2.6,.5,130,(.6,1,.9),.4),(-2.5,.5,60,(.6,.8,1),.4)):
    l=bpy.data.lights.new('l','AREA'); l.energy=en*hh*hh; l.color=col; l.size=sz*hh; o=bpy.data.objects.new('l',l); S.collection.objects.link(o); a+=t*.6; v=Vector((math.sin(a)*math.cos(el),-math.cos(a)*math.cos(el),math.sin(el))); o.location=c+v*hh*2.2; o.rotation_euler=v.to_track_quat('Z','Y').to_euler()
for o in list(S.objects):
    if o.name.split('.')[0] in os.environ.get('SANS','').split(','): bpy.data.objects.remove(o)
S.render.filepath=out; bpy.ops.render.render(write_still=True)
