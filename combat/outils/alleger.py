import bpy,sys,time,numpy as np
src,dst,cible,H=sys.argv[-4],sys.argv[-3],int(sys.argv[-2]),float(sys.argv[-1]);t=time.time()
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src,merge_vertices=True)
o=[x for x in bpy.data.objects if x.type=='MESH'][0];m=o.data;bpy.context.view_layer.objects.active=o;o.select_set(True)
bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
n=len(m.vertices);c=np.empty(n*3);m.vertices.foreach_get('co',c);c=c.reshape(-1,3)
lo,hi=c.min(0),c.max(0);c=(c-[(lo[0]+hi[0])/2,(lo[1]+hi[1])/2,lo[2]])*(H/(hi[2]-lo[2]));m.vertices.foreach_set('co',c.ravel());m.update()
print('importe',n,len(m.polygons),round(time.time()-t),c.min(0),c.max(0))
z=c[:,2]/H;x=np.abs(c[:,0])/H
# mains : au bout des bras ; tete : visage devant ; articulations en complement
w=np.full(n,.25)
xm=x.max();main=(x>xm-.075)&(z>.38)&(z<.62)
tete=(z>.875)&(x<.05)&(c[:,1]<-.01)
art=np.zeros(n,bool)
for a,b in((.28,.07),(.055,.04),(.50,.05)):art|=np.abs(z-a)<b/2
for q in(.15,):art|=(np.abs(x-q)<.02)&(z>.6)
w[art]=.45;w[tete]=.92;w[main]=.55
g=o.vertex_groups.new(name='d')
for k in np.unique(w):g.add(np.nonzero(w==k)[0].tolist(),float(k),'REPLACE')
d=o.modifiers.new('d','DECIMATE');d.ratio=cible/len(m.polygons);d.vertex_group='d';d.invert_vertex_group=True;d.vertex_group_factor=2.0;d.use_collapse_triangulate=True
bpy.ops.object.modifier_apply(modifier='d')
k=np.empty(len(m.vertices)*3);m.vertices.foreach_get('co',k);k=k.reshape(-1,3);f=np.array([p.vertices[:] for p in m.polygons]);cc=k[f].mean(1)
X=np.abs(cc[:,0])/H;Z=cc[:,2]/H;print('triangles',len(f),'main G',int(((cc[:,0]>0)&(X>xm-.075)&(Z>.38)&(Z<.62)).sum()),'main D',int(((cc[:,0]<0)&(X>xm-.075)&(Z>.38)&(Z<.62)).sum()),'tete',int((Z>.875).sum()))
o.vertex_groups.clear();o.name='bagarreuse'
for p in m.polygons:p.use_smooth=True
for i in bpy.data.images:
  if i.size[0]>2048:i.scale(2048,2048)
bpy.ops.export_scene.gltf(filepath=dst,export_format='GLB',export_image_format='JPEG',export_jpeg_quality=92);print('fini',round(time.time()-t))
