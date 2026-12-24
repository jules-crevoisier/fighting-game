# cuire.py source.glb nom triangles taille  -> /tmp/c/nom.npz (V,F,UV par coin) + nom-{normale,ao,zones,pos}.png/exr
import sys,os,time,numpy as np,trimesh,fast_simplification as fs,xatlas
src,nom,n,T=sys.argv[1],sys.argv[2],int(sys.argv[3]),int(sys.argv[4]); os.makedirs('/tmp/c',exist_ok=True); t0=time.time()
g=trimesh.load(src,force='mesh',process=False); V=np.array(g.vertices); V=np.c_[V[:,0],-V[:,2],V[:,1]]; F=np.array(g.faces)
u,i=np.unique(np.round(V,6),axis=0,return_inverse=True); f=i.ravel()[F]; f=f[(f[:,0]!=f[:,1])&(f[:,1]!=f[:,2])&(f[:,0]!=f[:,2])]
# petits débris (gouttes, éclats) retirés
import scipy.sparse as sp, scipy.sparse.csgraph as cg
nc,lab=cg.connected_components(sp.coo_matrix((np.ones(len(f)*2),(np.r_[f[:,0],f[:,1]],np.r_[f[:,1],f[:,2]])),(len(u),len(u))),directed=False); cnt=np.bincount(lab[f[:,0]],minlength=nc); f=f[cnt[lab[f[:,0]]]>len(f)*.0015]
P,L=fs.simplify(u.astype(np.float32),f.astype(np.int32),target_count=n,agg=3)
vm,ix,uv=xatlas.parametrize(P.astype(np.float32),L.astype(np.uint32)); print(nom,len(L),'tri, xatlas',round(time.time()-t0),'s',flush=True)
np.savez(f'/tmp/c/{nom}.npz',V=P,F=L,UV=uv[ix])   # UV (F,3,2), F indexe V sans couture
import bpy
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene
bpy.ops.import_scene.gltf(filepath=src); hi=[o for o in S.objects if o.type=='MESH'][0]
me=bpy.data.meshes.new('bas'); me.from_pydata(P.tolist(),[],L.tolist()); me.shade_smooth(); l=me.uv_layers.new(); l.data.foreach_set('uv',uv[ix].reshape(-1)); lo=bpy.data.objects.new('bas',me); S.collection.objects.link(lo)
S.render.engine='CYCLES'; S.cycles.samples=1; S.render.bake.use_selected_to_active=True; ext=float((P.max(0)-P.min(0)).max()); S.render.bake.cage_extrusion=.006*ext; S.render.bake.max_ray_distance=.014*ext; S.render.bake.margin=8
m=bpy.data.materials.new('b'); m.use_nodes=True; me.materials.append(m); tn=m.node_tree.nodes.new('ShaderNodeTexImage'); m.node_tree.nodes.active=tn
for o in S.objects: o.select_set(False)
hi.select_set(True); lo.select_set(True); bpy.context.view_layer.objects.active=lo
# zones : base couleur vers émission
hm=hi.data.materials[0]; nt=hm.node_tree; bs=[x for x in nt.nodes if x.type=='BSDF_PRINCIPLED'][0]; lk=bs.inputs['Base Color'].links
def cuit(typ,suf,fl=False,ns=1,size=T):
    S.cycles.samples=ns; im=bpy.data.images.new(suf,size,size,float_buffer=fl); im.colorspace_settings.name='Non-Color'; tn.image=im; bpy.ops.object.bake(type=typ); im.filepath_raw=f'/tmp/c/{nom}-{suf}.png'; im.file_format='PNG'; im.save(); print(nom,suf,round(time.time()-t0),'s',flush=True)
cuit('NORMAL','normale'); cuit('AO','ao',ns=24,size=T//2)
if lk:
    em=nt.nodes.new('ShaderNodeEmission'); nt.links.new(lk[0].from_socket,em.inputs[0]); o=[x for x in nt.nodes if x.type=='OUTPUT_MATERIAL'][0]; nt.links.new(em.outputs[0],o.inputs[0]); cuit('EMIT','zones')
