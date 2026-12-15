"""FANGSHIFT · Couture et simulation des patrons dans Blender 5.2.

Construire d'abord la forme de confection par mannequin.py. Les coutures
sont des arêtes libres reliant deux lisières réellement séparées. La carte
d'assemblage restitue un seul point par couture au maillage UV exporté.
"""
import bpy
import numpy as np
from mathutils import Vector
from pathlib import Path
import math,json,sys,os

BASE=Path(__file__).resolve().parents[2]
ROOT=BASE/'output'/'mesh'
SAVE=Path(os.environ.get('FANGSHIFT_FITTING',BASE/'art'/'drapes'))
SAVE.mkdir(exist_ok=True,parents=True)
END=32
COLORS={'kiba':(.69,.67,.64),'echo':(.26,.26,.23),'smog':(.16,.18,.21),'oni':(.32,.16,.54)}


def panels(name,field,closed,ease):
    """Séparer les panneaux à leur couture de montage et marquer le droit-fil."""
    h,w=field.shape[:2]
    nx=w-int(closed)
    cut=[]
    # Orientation of a sleeve: towards the body on the medial side of
    # either arm. Trouser side-seams oppose the inseams. Hood seams start
    # in the crown. The middle of an open lapel is never joined across.
    if closed:
        if 'Manche' in name:cut=[.25 if field[:,:,0].mean()>0 else .75]
        else:cut=[.25,.75]
    elif 'Capuche' in name:cut=[.5]
    elif 'Veste courte' in name:cut=[.25,.75] if 'foudre' in name else [.5]
    cuts=[round(f*(w-1)) for f in cut]
    edges=cuts+[nx+cuts[0]] if closed else [0]+cuts+[nx-1]
    columns=[]
    spans=[]
    for a,b in zip(edges,edges[1:]):
        start=len(columns)
        columns.extend(range(a,b+1))
        spans.append((start,len(columns)-1))
    stride=len(columns)
    # Atlas coordinates preserve the unrolled grain even across the centre back.
    ux=np.asarray(columns,dtype=int)/(w-1)
    group=np.arange(h)[:,None]*nx + np.asarray(columns,dtype=int)[None,:]%nx
    field=field[:,:nx].reshape(-1,3)
    source=np.column_stack([field[:,0],-field[:,2],field[:,1]])
    raw=source+ease.reshape(h,w,3)[:,:nx,:].reshape(-1,3)
    verts=raw[group]
    quads=[];stitches=[]
    for i,(start,end) in enumerate(spans):
        for row in range(h-1):
            for col in range(start,end):
                a=row*stride+col
                quads.append((a,a+stride,a+stride+1,a+1))
        if i>0 or closed:
            other=spans[i-1][1]
            # Open a small curved seam allowance so the two edges have an
            # actual rest distance before the springs start to pull.
            tangent=verts[:,start+1]-verts[:,other-1]
            opening=np.minimum(np.linalg.norm(tangent,axis=1)*.11,.0024)
            taper=np.minimum(1.,np.sin(np.linspace(0,np.pi,h))*7.)
            tangent*=((opening*taper+.00003)/np.maximum(np.linalg.norm(tangent,axis=1),1.e-7))[:,None]
            verts[:,start]+=tangent
            verts[:,other]-=tangent
            for row in range(h):
                stitches.append((row*stride+other,row*stride+start))
    return dict(verts=verts.reshape(-1,3),faces=quads,edges=stitches,lookup=group.ravel(),
                h=h,w=w,nx=nx,stride=stride,source=source,ux=ux,closed=closed,spans=spans)


def tint(obj,c):
    obj.color=(*c,1.)
    mat=bpy.data.materials.new('Toile • '+obj.name)
    mat.diffuse_color=obj.color;mat.roughness=.76
    obj.data.materials.append(mat)


def studio(id):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene
    scene.render.fps=30
    scene.unit_settings.system='METRIC'
    scene.frame_start=1;scene.frame_end=END
    scene.name='Cabine • '+id.upper()
    block=np.load(ROOT/(id+'-patrons.npz'))
    labels=json.loads(str(block['pieces']))
    shape=np.load(ROOT/(id+'-mannequin.npz'))
    assert str(shape['signature'])==str(block['signature']),'Relancer mannequin.py après une modification de coupe.'
    def collection(name):
        coll=bpy.data.collections.new(name)
        scene.collection.children.link(coll)
        return coll
    anatomy=collection('01 • Forme de confection')
    costumes=collection('02 • Pièces de patron')
    def form(name,v,faces,group,edges=()):
        mesh=bpy.data.meshes.new(name)
        mesh.from_pydata(v.tolist(),list(edges),list(faces));mesh.update()
        obj=bpy.data.objects.new(name,mesh)
        group.objects.link(obj)
        mesh.polygons.foreach_set('use_smooth',np.ones(len(mesh.polygons),dtype=bool))
        return obj
    dummy=form('Mannequin • '+id.upper(),shape['vertices'],shape['faces'].tolist(),anatomy)
    dummy.modifiers.new('Corps • collision','COLLISION')
    dummy.collision.thickness_outer=.004
    dummy.collision.thickness_inner=.001
    dummy.collision.cloth_friction=6
    dummy['Volume (L)']=float(shape['litres'])
    dummy['Calage']='29 repères · '+str(shape['hash'])[:12]
    dummy.hide_render=True
    tint(dummy,(.085,.102,.127))
    active=[]
    for i,rec in enumerate(labels):
        field=block['p'+str(i)]
        pattern=panels(rec['name'],field,rec['wrap'],shape['ease'+str(i)])
        verts=pattern['verts'];h=pattern['h'];stride=pattern['stride']
        obj=form(rec['name'],verts,pattern['faces'],costumes,pattern['edges'])
        dark='Sarouel' in obj.name or 'lin' in obj.name
        tint(obj,(.124,.131,.16) if dark else (.44,.38,.35) if 'Doublure' in obj.name else COLORS[id])
        uv=obj.data.uv_layers.new(name='Droit-fil')
        for face in obj.data.polygons:
            for loop in face.loop_indices:
                idx=obj.data.loops[loop].vertex_index
                uv.data[loop].uv=(pattern['ux'][idx%stride],1.-(idx//stride)/(h-1))
        # Named groups give an artist a persistent selection per fabric panel.
        for n,(a,b) in enumerate(pattern['spans']):
            group=obj.vertex_groups.new(name='Panneau '+str(n+1).zfill(2))
            group.add([r*stride+k for r in range(h) for k in range(a,b+1)],1.,'REPLACE')
        if pattern['edges']:
            group=obj.vertex_groups.new(name='Lisières à coudre')
            group.add([n for e in pattern['edges'] for n in e],1.,'REPLACE')
        group=obj.vertex_groups.new(name='Attaches')
        lower='Manche' in obj.name or 'Sarouel' in obj.name
        stitches=set(n for e in pattern['edges'] for n in e)
        for j in range(len(verts)):
            x,y,z=verts[j]
            u=pattern['ux'][j%stride];v=(j//stride)/(h-1)
            anchor=max(0.,1-v*6.,1-(1-v)*(9 if lower else 19))
            if not pattern['closed']:anchor=max(anchor,1.-min(u,1-u)*16.)
            if 'Imperméable' in obj.name:
                anchor=max(anchor,.51*math.exp(-((z-1.07)/.04)**2),.56*math.exp(-(x/.045)**2))
            if 'Capuche' in obj.name:
                anchor=max(anchor,.72,1-min(u,1-u)*4.7)
            if 'Veste courte' in obj.name:anchor=max(.28,anchor)
            if 'Pan de lin' in obj.name:anchor=max(.183,anchor)
            group.add([j],min(1,max(.082,anchor,.19 if j in stitches else 0)),'REPLACE')
        mod=obj.modifiers.new('Drapé physique','CLOTH')
        cfg=mod.settings;col=mod.collision_settings
        cfg.vertex_group_mass=group.name
        cfg.pin_stiffness=15;cfg.quality=12
        cfg.mass=.24
        cfg.time_scale=.48
        cfg.air_damping=5
        cfg.tension_stiffness=22
        cfg.compression_stiffness=16
        cfg.shear_stiffness=9
        cfg.bending_stiffness=.15 if 'Capuche' not in obj.name else .6
        cfg.bending_damping=.43
        cfg.shrink_min=-.052 if lower else -.023
        cfg.tension_damping=7;cfg.compression_damping=7
        cfg.use_sewing_springs=bool(pattern['edges'])
        # Zero is Blender's unlimited spring force. Large velocity impulses
        # on both sides of an underarm would otherwise pull the seam apart.
        cfg.sewing_force_max=0.
        col.use_collision=True;col.collision_quality=4
        col.distance_min=.003;col.impulse_clamp=.0014
        col.use_self_collision=False
        mod.point_cache.frame_start=1;mod.point_cache.frame_end=END
        active.append((obj,mod,pattern))
    print(id,'simulation de',len(active),'vêtements et',sum(len(p['edges']) for _,_,p in active),'coutures',flush=True)
    for frame in range(1,END+1):
        scene.frame_set(frame)
        graph=bpy.context.evaluated_depsgraph_get()
        for obj,*_ in active:obj.evaluated_get(graph).data.update()
    saved=dict(signature=block['signature'],body=shape['hash'])
    metrics={}
    for i,(obj,mod,p) in enumerate(active):
        result=obj.evaluated_get(graph).data
        xyz=np.empty_like(p['verts'],dtype='f')
        result.vertices.foreach_get('co',xyz.ravel())
        idx=p['lookup']
        # Average the two lisières, without ever welding across a UV island.
        welded=np.zeros_like(p['source'])
        np.add.at(welded,idx,xyz)
        welded/=np.bincount(idx)[:,None]
        delta=welded-p['source']
        err=np.linalg.norm(delta,axis=1)
        if not np.all(np.isfinite(delta)) or err.max()>.25:raise ValueError('Échec de simulation de '+obj.name)
        row=metrics[obj.name]={'moyenne_mm':round(float(err.mean()*1000),3),'p95_mm':round(float(np.percentile(err,95)*1000),3),'max_mm':round(float(err.max()*1000),3)}
        if p['edges']:
            a,b=np.array(p['edges']).T
            gap=np.linalg.norm(xyz[a]-xyz[b],axis=1)
            if gap.max()>.003:raise ValueError('Couture à reprendre • '+obj.name)
            initial=np.linalg.norm(p['verts'][a]-p['verts'][b],axis=1)
            row.update(points_couture=len(a),ouverture_mm=round(float(initial.mean()*1000),3),
                       residu_mm=round(float(gap.mean()*1000),3),residu_max_mm=round(float(gap.max()*1000),3))
        grid=np.stack([delta[:,0],delta[:,2],-delta[:,1]],-1).reshape(p['h'],p['nx'],3)
        if p['closed']:grid=np.concatenate((grid,grid[:,:1]),axis=1)
        saved['d'+str(i)]=grid
    scene.frame_set(1)
    for name,n in [('Montage',1),('Mise en tension',9),('Essayage',END)]:scene.timeline_markers.new(name,frame=n)
    text=bpy.data.texts.new('LISEZ-MOI')
    text.write('Cabine FANGSHIFT • '+id.upper()+'\nLancer la lecture à partir de la première image pour le drapé.\n'
      'Les lisières reliées par des arêtes libres sont cousues par le modificateur Tissu.\n'
      'Modifier les groupes Attaches et Lisières à coudre en vue Édition.\n'
      'La forme de confection continue est ajustée au personnage. Elle ne sert qu’aux collisions.\n'
      'Les pièces détaillées, matériaux et actions se trouvent dans art/blender.\n')
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            space=area.spaces.active
            space.shading.type='SOLID';space.shading.color_type='MATERIAL'
            space.shading.show_cavity=True;space.shading.cavity_type='BOTH'
            space.overlay.show_overlays=False
            view=space.region_3d
            view.view_rotation=Vector((.45,1.,-.12)).to_track_quat('-Z','Y')
            view.view_location=(0,0,.936);view.view_distance=3.12;view.view_perspective='ORTHO'
    bpy.context.view_layer.objects.active=active[0][0]
    active[0][0].select_set(True)
    np.savez_compressed(SAVE/(id+'.npz'),**saved)
    (SAVE/(id+'.json')).write_text(json.dumps(metrics,ensure_ascii=False,indent=2),encoding='utf-8')
    print(metrics,flush=True)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(SAVE/(id+'-cloth.blend')),compress=True)

for hero in sys.argv[sys.argv.index('--')+1:]:studio(hero)
