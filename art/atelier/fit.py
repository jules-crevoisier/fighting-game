"""Fitting du patron aux repères métriques du personnage et occlusion en espace objet."""
from loom import *
specfiles={'oni':'cyborg_200','kiba':'kitsune_samurai','smog':'stalker_960','echo':'cyborg_200'}
joint_names=['pelvis','chest','head']+[n+'_'+s for s in ['R','L'] for n in ('shoulder','elbow','wrist','hip','knee','ankle')]
def spec(id):
    return json.loads((ART/'specs'/(specfiles[id]+'.3d_spec.json')).read_text(encoding='utf-8-sig'))
def to_game(a):
    x,y,z=np.moveaxis(np.asarray(a),-1,0)
    return np.stack((x,z,-y),-1)
def pattern_points(a):
    x,y,z=np.moveaxis(np.asarray(a),-1,0)
    return np.stack((x,-z,-y),-1)*400
def metric(A,p):
    p['metric']=True
    return p
def recipe(id,part):
    return next(t['geometry_recipe'] for t in spec(id)['sub_meshes'] if t['id']==part)
def lighting(A):
    sys.path.insert(0,str(BASE/'output'/'deps'))
    from embreex.rtcore_scene import EmbreeScene
    from embreex.mesh_construction import TriangleMesh
    scene=EmbreeScene()
    verts=[];tris=[];normals=[];count=0
    for p in A.parts:
        verts.append(p['p']);tris.append(p['tri']+count)
        count+=len(p['p']);normals.append(p['n'])
    pts=np.vstack(verts).astype('f')
    mesh=TriangleMesh(scene,pts,np.vstack(tris).astype('i'))
    n=unit(np.vstack(normals)).astype('f')
    m=len(pts)
    probe=pts+.0016*n
    strength=np.zeros(m)
    rng=np.random.default_rng(1408)
    # First hit at two distances. Limit the range so the bind pose does not
    # cast permanent shadows between the hands and the thighs.
    rays=36
    for i in range(rays):
        delta=rng.standard_normal((m,3),dtype='f')
        direction=unit(n+unit(delta))
        dist=np.full(m,.024 if i%2 else .081,dtype='f')
        occluded=scene.run(probe,direction,dists=dist)
        strength+=(occluded>=0)/rays
    count=0
    for part in A.parts:
        n=len(part['p'])
        occ=strength[count:count+n].reshape(part['grid'])
        value=gaussian_filter1d(gaussian_filter1d(occ,.76,axis=1),.68,axis=0)
        if part['wrap']:value[:,0]=value[:,-1]=.5*(value[:,0]+value[:,-1])
        part['occlusion']=np.clip(.24*occ+.76*value,0,1)
        count+=n
    A.acceleration=scene,mesh
def tailor(A):
    ref=spec(A.id)
    data=ref['skeleton_joints_m']
    bind=to_game([data[n] for n in joint_names])
    dims=ref['global_dimensions_m']
    raw=np.array(A.anchors)
    kiba=A.id=='kiba'
    smog=A.id=='smog'
    # Anchor head, eyes, shoulder, pelvis, knees and ankles, then interpolate cloth between them.
    landmarks={
        'kiba':[(55,1.82),(149,1.598),(231,1.405),(384,1.028),(404,.96),(609,.484),(756,.105),(809,0)],
        'smog':[(53,1.82),(124,1.65),(166,1.53),(226,1.4),(302,1.121),(409,.91),(580,.56),(611,.455),(658,.365),(726,.216),(757,.11),(811,0)],
        'echo':[(37,1.85),(99,1.7),(141,1.59),(208,1.44),(318,1.16),(409,.93),(516,.711),(620,.465),(759,.11),(814,0)]
    }['echo' if A.id=='oni' else A.id]
    coords=PchipInterpolator(*zip(*landmarks))
    # Vertices of a sleeve span multiple bones. Fit continuous centreline functions.
    for p in A.parts:
        q=p['p'];x,y,z=q.T
        b=int(p['bones'][0,0]);name=p['name']
        if p.get('metric'):
            pos=q/400
            pos[:,1]*=-1
        else:
            width=.002405 if kiba else .00244
            xs=x*width
            ys=coords(y)
            zs=z*(.00225 if kiba else .00223)
            if b in [3,4,5,9,10,11]:
                side='L' if b>8 else 'R'
                ix=[3,4,5] if b<8 else [9,10,11]
                start=raw[ix,1]
                target=bind[ix]
                end=data['hand_tip_'+side]
                t=np.append(start,start[-1]+63)
                goal=np.vstack([target,to_game(end)])
                xs=xs+np.interp(y,start,target[:,0]-raw[ix,0]*width)
                zs=zs+np.interp(y,start,target[:,2]-raw[ix,2]*.00223)
                ys=PchipInterpolator(t,goal[:,1])(y)
            if b in [6,7,8,12,13,14]:
                ix=[6,7,8] if b<9 else [12,13,14]
                start=raw[ix,1]
                target=bind[ix]
                xs+=np.interp(y,start,target[:,0]-raw[ix,0]*width)
                zs+=np.interp(y,start,target[:,2]-raw[ix,2]*.00223)
                ys=PchipInterpolator([*start,landmarks[-1][0]],[*target[:,1],0])(y)
            if b==2 and kiba:
                if name.startswith('Pavillon'):
                    xs*=.914
                    ys=remap(y,(55,1.82),(100,1.692),(111,1.666))
                elif name.startswith('Capuche'):
                    xs*=.926
                    ys=remap(y,(76,1.734),(106,1.692),(150,1.598),(227,1.41))
            if b==2 and not kiba:
                xs*=.966
                if smog and name.startswith('Capuche'):
                    zs-=.022*smooth((109-y)/37)*smooth((-z-14)/41)
            if name in ['Ruban','Boucle de serrage']:zs+=.014
            if name=='Doublure • poncho':xs*=1.078
            if name=='Imperméable' and smog:xs*=1+.122*smooth((y-331)/242)
            if name in ['Sangle','Sangle • boucle','Rabat','Double patte','Sangle • retour']:zs+=.005
            pos=np.column_stack([xs,ys,zs])
        p['p']=pos
    for foot in (8,14):
        parts=[p for p in A.parts if int(p['bones'][0,0])==foot]
        if not parts:continue
        sign=-1 if foot==8 else 1
        xyz=np.vstack([p['p'] for p in parts]);low=xyz.min(0);high=xyz.max(0)
        w=dims['foot_width_x'];length=dims['foot_length_y']
        center=dims['foot_center_spacing_x']*.5*sign
        for p in parts:
            v=p['p']
            v[:,0]=center+w*((v[:,0]-low[0])/(high[0]-low[0])-.5)
            v[:,2]=(v[:,2]-low[2])*length/(high[2]-low[2])-data['heel_R'][1]
            v[:,1]-=low[1]
    # Match the authored height, keeping ground and the ear tips exactly on datum planes.
    for p in A.parts:
        p['p'][:,1]=np.clip(p['p'][:,1],0,1.932 if A.id=='oni' else dims['total_height'])
        p['n'][:,1]*=-1
    cloth(A)
    if A.id=='kiba':
        from porcelain import relax
        relax(A)
    if A.id in ('smog','echo'):
        from shellcoat import relax
        relax(A)
    from finition import tailoring,retouch
    tailoring(A);retouch(A)
    if A.id=='kiba':
        from porcelain import sculpt
        sculpt(A)
    if A.id in ('echo','smog'):
        from shellcoat import sculpt
        sculpt(A)
        from attachments import secure
        secure(A)
    from dexterity import sculpt as gauntlets
    gauntlets(A,bind)
    lighting(A)
    return bind
def cloth(A):
    import hashlib
    folder=ART/'drapes'
    target=['Sarouel','Veste courte','Manche courte','Manche •','Pan de lin','Capuche • sergé','Imperméable','Doublure • poncho']
    clothing=[p for p in A.parts if any(p['name'].startswith(n) for n in target)]
    data={'pieces':json.dumps([{'name':p['name'],'wrap':p['wrap']} for p in clothing])}
    sha=hashlib.sha256()
    for i,p in enumerate(clothing):
        shape=(*p['grid'],3)
        data['p'+str(i)]=p['p'].reshape(shape)
        sha.update(p['p'].astype('f').tobytes())
    data['signature']=sha.hexdigest()
    np.savez(CACHE/(A.id+'-patrons.npz'),**data)
    if not (folder/(A.id+'.npz')).exists():return
    simulated=np.load(folder/(A.id+'.npz'))
    if str(simulated['signature'])!=data['signature']:
        print('Patron modifié, simulation à relancer',A.id);return
    for i,p in enumerate(clothing):
        drift=simulated['d'+str(i)]
        # Keep art-directed silhouette, mix drape with the fitted shape and preserve local wrinkles
        a=p['p'].reshape((*p['grid'],3))
        smoothing=gaussian_filter1d(gaussian_filter1d(drift,2.4,axis=1),1.9,axis=0)
        limit=.006 if 'Capuche' in p['name'] else .022
        drift=(drift-.53*smoothing)
        drift*=np.minimum(1,limit/np.maximum(np.linalg.norm(drift,axis=-1,keepdims=True),1e-8))
        if p['wrap']:drift[:,-1]=drift[:,0]
        a+=drift*.88
        dx=np.gradient(a,axis=1);dy=np.gradient(a,axis=0)
        if p['wrap']:dx[:,0]=dx[:,-1]=(a[:,1]-a[:,-2])*.5
        p['n']=unit(.22*p['n']+.78*unit(np.cross(dy,dx)).reshape(-1,3))
    print(A.id,'drapé Blender appliqué à',len(clothing),'pièces')
