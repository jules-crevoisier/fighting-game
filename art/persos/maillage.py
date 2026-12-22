"""Étape 1 : nettoyer la sculpture brute (Meshy) et l'amener au budget du jeu.

python art/persos/maillage.py brut.glb sortie.npz --taille 1.74 --tris 26000
Met le perso en mètres, pieds à y=0, face à +Z, soude les sommets, retire les
débris, puis réduit en gardant plus de matière aux mains, au visage et aux plis.
"""
import argparse, json, sys
import bpy, bmesh
import numpy as np

def importer(path):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=path)
    o=[x for x in bpy.context.scene.objects if x.type=='MESH'][0]
    bpy.context.view_layer.objects.active=o; o.select_set(True)
    m=np.array(o.matrix_world); me=o.data
    v=np.empty(len(me.vertices)*3); me.vertices.foreach_get('co',v); v=v.reshape(-1,3)
    v=v@m[:3,:3].T+m[:3,3]
    v=np.c_[v[:,0],v[:,2],-v[:,1]]            # Blender Z-haut -> Y-haut, +Z devant
    me.vertices.foreach_set('co',v.ravel()); o.matrix_world=__import__('mathutils').Matrix()
    return o

def coords(me):
    v=np.empty(len(me.vertices)*3); me.vertices.foreach_get('co',v); return v.reshape(-1,3)

def main():
    a=argparse.ArgumentParser(); a.add_argument('entree'); a.add_argument('sortie')
    a.add_argument('--taille',type=float,default=1.74); a.add_argument('--tris',type=int,default=26000)
    a.add_argument('--visage',default='{}'); a=a.parse_args()
    o=importer(a.entree); me=o.data
    v=coords(me); lo,hi=v.min(0),v.max(0); s=a.taille/(hi[1]-lo[1])
    v=(v-[(lo[0]+hi[0])/2,lo[1],0])*s; me.vertices.foreach_set('co',v.ravel())
    bm=bmesh.new(); bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=2e-5)
    bmesh.ops.dissolve_degenerate(bm,edges=bm.edges,dist=1e-6)
    # débris : composantes de moins de 60 sommets
    seen=set(); kill=[]
    for start in bm.verts:
        if start in seen: continue
        stack=[start]; comp=[]; seen.add(start)
        while stack:
            x=stack.pop(); comp.append(x)
            for e in x.link_edges:
                y=e.other_vert(x)
                if y not in seen: seen.add(y); stack.append(y)
        if len(comp)<60: kill+=comp
    bmesh.ops.delete(bm,geom=kill,context='VERTS')
    for _ in range(1): bmesh.ops.smooth_vert(bm,verts=[x for x in bm.verts if abs(x.co.x)<.40*a.taille],factor=.5,use_axis_x=True,use_axis_y=True,use_axis_z=True)
    f=json.loads(a.visage); garder=f.pop('garder',[])
    for z in f.pop('zones',[]):                 # reliefs à effacer : lissage fort dans une boîte
        c=lambda x:(abs(x.co.x),x.co.y,x.co.z)
        k=[x for x in bm.verts if all(l<=q<=u for q,(l,u) in zip(c(x),z['boite']))]
        for _ in range(z['passes']): bmesh.ops.smooth_vert(bm,verts=k,factor=.5,use_axis_x=True,use_axis_y=True,use_axis_z=True)
    if f:                                       # visage : lisser puis reposer un nez net
        cx,cy,rx,ry,zmin=f['centre'][0],f['centre'][1],f['rayon'][0],f['rayon'][1],f['zmin']
        bm.normal_update(); w={}; top=f['haut']
        for x in bm.verts:
            d=((x.co.x-cx)/rx)**2+((x.co.y-cy)/ry)**2
            if x.co.z>zmin and d<1 and x.normal.z>.1 and x.co.y<top:
                w[x]=min(1,(1-d)*3.5)*min(1,max(0,(top-x.co.y)/.012))
        # surface porteuse : polynôme symétrique en x ajusté sur la sculpture
        def base(x,y):
            u,t=(x-cx)/rx,(y-cy)/ry
            return np.array([1,t,t*t,t**3,t**4,u*u,u*u*t,u*u*t*t,u**4,u**4*t])
        A=np.array([base(x.co.x,x.co.y) for x in w]); z=np.array([x.co.z for x in w])
        k=np.linalg.lstsq(A,z,rcond=None)[0]
        for _ in range(2):                      # écarter le nez et les creux d'origine
            r=z-A@k; ok=np.abs(r)<1.5*r.std(); k=np.linalg.lstsq(A[ok],z[ok],rcond=None)[0]
        for x,q in w.items(): x.co.z+=(float(base(x.co.x,x.co.y)@k)-x.co.z)*q
        for n in f.get('bosses',[]):            # [x,y,largeur,hauteur,relief]
            for x in w:
                x.co.z+=w[x]*n[4]*np.exp(-((x.co.x-n[0])/n[2])**2-((x.co.y-n[1])/n[3])**2)
    bmesh.ops.holes_fill(bm,edges=bm.edges,sides=12); bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
    bm.to_mesh(me); bm.free()
    v=coords(me)
    # poids de réduction : 1 = réduire librement, 0 = protéger
    g=o.vertex_groups.new(name='libre'); ax=np.abs(v[:,0]); H=a.taille
    w=np.ones(len(v))
    w[ax>.40*H]=.12                             # mains
    w[(ax>.33*H)&(ax<=.40*H)]=.5
    if f: w[((v[:,0]-cx)/rx)**2+((v[:,1]-cy)/ry)**2<1.1]=np.minimum(w[((v[:,0]-cx)/rx)**2+((v[:,1]-cy)/ry)**2<1.1],.35)
    for b in garder:                            # visage non resculpté : garder sa matière
        w[np.all([(q>=l)&(q<=u) for q,(l,u) in zip((ax,v[:,1],v[:,2]),b)],0)]=.3
    for k in range(len(v)): g.add([k],float(w[k]),'REPLACE')
    n=sum(len(p.vertices)-2 for p in me.polygons)
    mod=o.modifiers.new('d','DECIMATE'); mod.ratio=a.tris/n; mod.vertex_group='libre'; mod.vertex_group_factor=1.5
    bpy.ops.object.modifier_apply(modifier='d')
    mod=o.modifiers.new('t','TRIANGULATE'); bpy.ops.object.modifier_apply(modifier='t')
    me=o.data; v=coords(me); t=np.array([p.vertices[:] for p in me.polygons])
    for p in me.polygons: p.use_smooth=True
    n=np.empty(len(me.vertices)*3); me.vertices.foreach_get('normal',n)
    np.savez(a.sortie,v=v,t=t,n=n.reshape(-1,3)); print('sommets',len(v),'triangles',len(t),v.min(0),v.max(0))
main()
