# lod.py modele.glb sortie.glb ratio : version allégée (UV, poids et os gardés) ; la tête garde ses formes et son maillage si ratio > .3, sinon elle est figée au calme et allégée
import bpy,sys
src,out,r=sys.argv[1],sys.argv[2],float(sys.argv[3]); bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=src); n=0; avant=0
for o in [o for o in bpy.context.scene.objects if o.type=='MESH' and len(o.data.materials)>1]:   # les rigs arrivent en un seul maillage : une pièce par matière, formes gardées sur la tête et les yeux seulement
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active=o; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.separate(type='MATERIAL'); bpy.ops.object.mode_set(mode='OBJECT')
for o in bpy.context.scene.objects:
    if o.type!='MESH': continue
    noms={o.data.materials[p.material_index].name.split('.')[0] for p in o.data.polygons} if len(o.data.materials) else set()
    if o.data.shape_keys and not noms&{'peau_tete','yeux'}: o.shape_key_clear()
for o in list(bpy.context.scene.objects):
    if o.type!='MESH': continue
    avant+=len(o.data.loop_triangles) or sum(len(p.vertices)-2 for p in o.data.polygons)
    if o.data.shape_keys:
        if r>.3: n+=sum(len(p.vertices)-2 for p in o.data.polygons); continue
        o.shape_key_clear()
    # sommets doublés par les coutures ressoudés, sinon la réduction ouvre des fentes
    import bmesh; b=bmesh.new(); b.from_mesh(o.data); bmesh.ops.remove_doubles(b,verts=b.verts,dist=1e-5); b.to_mesh(o.data); b.free()
    m=o.modifiers.new('lod','DECIMATE'); m.ratio=r if not o.name.startswith('Oeil') else max(r,.4); m.use_collapse_triangulate=True; bpy.context.view_layer.objects.active=o
    while o.modifiers[0].name!='lod': bpy.ops.object.modifier_move_up(modifier='lod')
    bpy.ops.object.modifier_apply(modifier='lod'); n+=len(o.data.polygons)
bpy.ops.export_scene.gltf(filepath=out,export_format='GLB',export_yup=True,export_morph=True,export_image_format='NONE',export_animations=False); print('triangles',avant,'->',n)
