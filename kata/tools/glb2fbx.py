"""Kata : convertit un clip GLB (avec modèle) en FBX grâce à Blender sans interface.
   python3 kata/tools/glb2fbx.py entree.glb sortie.fbx      (pip install bpy)"""
import sys, bpy
src, dst = sys.argv[1], sys.argv[2]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.scene.render.fps = 60
bpy.ops.import_scene.gltf(filepath=src)
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
act = arm.animation_data.action if arm.animation_data else None
start, end = (int(act.frame_range[0]), int(round(act.frame_range[1]))) if act else (0, 0)
bpy.context.scene.frame_start, bpy.context.scene.frame_end = start, end
bpy.ops.export_scene.fbx(filepath=dst, add_leaf_bones=False, bake_anim=True, bake_anim_use_all_actions=False, bake_anim_use_nla_strips=False, bake_anim_simplify_factor=0.0, bake_anim_step=1.0)
print(f"FBX : {dst} ({len(arm.data.bones)} os, images {start} à {end}, action {act.name if act else 'aucune'})")
