# reperes.py modele(.glb|.npz) sortie.npz : 478 repères du visage (MediaPipe) projetés sur le maillage. Repère Blender (z haut, -y devant).
import bpy,sys,math,numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
src,out=sys.argv[1:3]; haut=float(sys.argv[3]) if len(sys.argv)>3 else None  # fraction haute gardée pour cadrer la tête
bpy.ops.wm.read_factory_settings(use_empty=True)
S=bpy.context.scene
if src.endswith('.npz'):
    d=np.load(src); me=bpy.data.meshes.new('m'); me.from_pydata(d['V'].tolist(),[],[ [int(i) for i in f if i>=0] for f in d['F']]); o=bpy.data.objects.new('m',me); S.collection.objects.link(o)
else:
    bpy.ops.import_scene.gltf(filepath=src); o=[o for o in S.objects if o.type=='MESH'][0]
me=o.data; n=len(me.vertices); V=np.empty(n*3); me.vertices.foreach_get('co',V); V=V.reshape(-1,3); M=np.array(o.matrix_world); V=V@M[:3,:3].T+M[:3,3]
me.calc_loop_triangles(); T=np.empty(len(me.loop_triangles)*3,int); me.loop_triangles.foreach_get('vertices',T); T=T.reshape(-1,3)
a,b=V.min(0),V.max(0); 
if haut: zc=b[2]-haut*(b[2]-a[2])/2; H=haut*(b[2]-a[2])*1.15
else: zc=(a[2]+b[2])/2; H=(b[2]-a[2])*1.1
top=V[V[:,2]>zc-H*.2]; xc=(top[:,0].min()+top[:,0].max())/2; c=Vector((xc,(a[1]+b[1])/2,zc))
m=bpy.data.materials.new('a'); m.use_nodes=True; p=m.node_tree.nodes['Principled BSDF']; p.inputs['Base Color'].default_value=(.6,.42,.34,1); p.inputs['Roughness'].default_value=.6
me.materials.clear(); me.materials.append(m); me.shade_smooth()
S.render.engine='CYCLES'; S.cycles.samples=16; S.cycles.use_denoising=True; S.render.resolution_x=S.render.resolution_y=1000
w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.6,.6,.6,1); S.view_settings.view_transform='Standard'
l=bpy.data.lights.new('l','SUN'); l.energy=1.6; lo=bpy.data.objects.new('l',l); lo.rotation_euler=(math.radians(50),0,math.radians(-20)); S.collection.objects.link(lo)
cam=bpy.data.cameras.new('c'); cam.type='ORTHO'; cam.ortho_scale=H; co=bpy.data.objects.new('c',cam); S.collection.objects.link(co); S.camera=co
co.location=c+Vector((0,-H*4,0)); co.rotation_euler=(math.pi/2,0,0); cam.clip_end=H*10
png=out+'.png'; S.render.filepath=png; bpy.ops.render.render(write_still=True)
import mediapipe as mp, cv2
from mediapipe.tasks import python as P; from mediapipe.tasks.python import vision as Vi
D=Vi.FaceLandmarker.create_from_options(Vi.FaceLandmarkerOptions(base_options=P.BaseOptions(model_asset_path='/tmp/w/face_landmarker.task',delegate=P.BaseOptions.Delegate.CPU),min_face_detection_confidence=.2))
im=cv2.imread(png); r=D.detect(mp.Image(image_format=mp.ImageFormat.SRGB,data=cv2.cvtColor(im,cv2.COLOR_BGR2RGB)))
if not r.face_landmarks: print('AUCUN VISAGE'); sys.exit(1)
L=np.array([[q.x,q.y] for q in r.face_landmarks[0]]); B=BVHTree.FromPolygons(V.tolist(),T.tolist())
Q=np.full((len(L),3),np.nan); N=np.zeros((len(L),3)); Fi=np.full(len(L),-1)
for i,(x,y) in enumerate(L):
    h=B.ray_cast(Vector((c.x+(x-.5)*H,-H*4+c.y,c.z-(y-.5)*H)),Vector((0,1,0)))
    if h[0]: Q[i]=h[0]; N[i]=h[1]; Fi[i]=h[2]
    cv2.circle(im,(int(x*1000),int(y*1000)),2,(0,255,0),-1)
cv2.imwrite(png,im); np.savez(out,Q=Q,N=N,Fi=Fi,T=T); print('ok',np.isfinite(Q[:,0]).sum())
