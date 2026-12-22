import bpy,sys,time,numpy as np
haut,bas,dst,R,H=sys.argv[-5],sys.argv[-4],sys.argv[-3],int(sys.argv[-2]),float(sys.argv[-1]);t=time.time()
bpy.ops.wm.read_factory_settings(use_empty=True)
def imp(f):
  a=set(bpy.data.objects);bpy.ops.import_scene.gltf(filepath=f,merge_vertices=True);o=[x for x in set(bpy.data.objects)-a if x.type=='MESH'][0]
  bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o;bpy.ops.object.transform_apply(location=True,rotation=True,scale=True);return o
def co(o):
  c=np.empty(len(o.data.vertices)*3);o.data.vertices.foreach_get('co',c);return c.reshape(-1,3)
h=imp(haut);c=co(h);lo,hi=c.min(0),c.max(0);c=(c-[(lo[0]+hi[0])/2,(lo[1]+hi[1])/2,lo[2]])*(H/(hi[2]-lo[2]));h.data.vertices.foreach_set('co',c.ravel());h.data.update()
b=imp(bas);m=b.data
for p in m.polygons:p.use_smooth=True
while m.uv_layers:m.uv_layers.remove(m.uv_layers[0])
m.uv_layers.new(name='UVMap')
bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.smart_project(angle_limit=1.15,island_margin=0.0,scale_to_bounds=False);bpy.ops.object.mode_set(mode='OBJECT')
# le visage recoit 2,2 fois plus de texture : on agrandit ses ilots avant de ranger
k=co(b);uv=np.empty(len(m.loops)*2);m.uv_layers[0].data.foreach_get('uv',uv);uv=uv.reshape(-1,2);vi=np.empty(len(m.loops),int);m.loops.foreach_get('vertex_index',vi)
# ilots = boucles reliees par (sommet, uv)
key=np.round(np.column_stack([vi,uv*1e5])).astype(np.int64);_,g=np.unique(key,axis=0,return_inverse=True);g=g.ravel();par=np.arange(g.max()+1)
def f(x):
  while par[x]!=x:par[x]=par[par[x]];x=par[x]
  return x
for i in range(0,len(vi),3):
  a=f(g[i]);
  for j in(1,2):par[f(g[i+j])]=a
il=np.array([f(x) for x in range(len(par))])[g];u,il=np.unique(il,return_inverse=True)
n=np.bincount(il);P=k[vi];cen=np.column_stack([np.bincount(il,P[:,q])/n for q in range(3)])
s=np.ones(len(u));vis=(cen[:,2]>.873*H)&(np.abs(cen[:,0])<.09)&(cen[:,1]<0);s[vis]=2.2
cuv=np.column_stack([np.bincount(il,uv[:,q])/n for q in range(2)]);uv=(uv-cuv[il])*s[il,None]+cuv[il];m.uv_layers[0].data.foreach_set('uv',uv.ravel());print('ilots',len(u),'visage',int(vis.sum()))
bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.select_all(action='SELECT');bpy.ops.uv.pack_islands(margin=3/R,margin_method='FRACTION',rotate=True,shape_method='AABB');bpy.ops.object.mode_set(mode='OBJECT');print('uv',round(time.time()-t))
def img(n,cs):
  i=bpy.data.images.new(n,R,R);i.colorspace_settings.name=cs;return i
ic,inn=img('couleur','sRGB'),img('relief','Non-Color')
mat=bpy.data.materials.new('corps');mat.use_nodes=True;m.materials.clear();m.materials.append(mat);N=mat.node_tree;bs=N.nodes['Principled BSDF'];tc=N.nodes.new('ShaderNodeTexImage');tc.image=ic;tn=N.nodes.new('ShaderNodeTexImage');tn.image=inn
# source : la couleur en emission
hm=h.data.materials[0].node_tree;hb=[x for x in hm.nodes if x.type=='BSDF_PRINCIPLED'][0];src=hb.inputs['Base Color'].links[0].from_socket;em=hm.nodes.new('ShaderNodeEmission');hm.links.new(src,em.inputs[0]);out=[x for x in hm.nodes if x.type=='OUTPUT_MATERIAL'][0];hm.links.new(em.outputs[0],out.inputs[0])
sc=bpy.context.scene;sc.render.engine='CYCLES';sc.cycles.device='CPU';sc.cycles.samples=1;sc.render.bake.margin=6
bpy.ops.object.select_all(action='DESELECT');h.select_set(True);b.select_set(True);bpy.context.view_layer.objects.active=b
for ty,no in(('EMIT',tc),('NORMAL',tn)):
  N.nodes.active=no;bpy.ops.object.bake(type=ty,use_selected_to_active=True,cage_extrusion=.006,max_ray_distance=.02,margin=6);print(ty,round(time.time()-t))
N.links.new(tc.outputs[0],bs.inputs['Base Color']);nm=N.nodes.new('ShaderNodeNormalMap');N.links.new(tn.outputs[0],nm.inputs['Color']);N.links.new(nm.outputs[0],bs.inputs['Normal']);bs.inputs['Metallic'].default_value=0;bs.inputs['Roughness'].default_value=.8
for i,p in((ic,'couleur'),(inn,'relief')):i.filepath_raw=dst.replace('.glb','-'+p+'.png');i.file_format='PNG';i.save()
bpy.data.objects.remove(h);b.name='corps';b.select_set(True)
bpy.ops.export_scene.gltf(filepath=dst,export_format='GLB',export_image_format='JPEG',export_jpeg_quality=93,export_tangents=False);print('fini',round(time.time()-t))
