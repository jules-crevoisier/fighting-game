"""FANGSHIFT • Finition des surfaces dans les coordonnées de coupe.

Le mannequin sert au drapé. L'occlusion et l'usure sont ensuite recalculées sur
les pièces assemblées, après la pose des poches, sangles et surpiqûres.
Ces informations voyagent avec le costume, sans ombre de caméra figée.
"""
import hashlib
import os
from collections import Counter
import cv2
import numpy as np
from PIL import Image
from etch import sample_grid
from loom import OUT, CACHE, clamp, smooth, unit, pi
from teinturier import palette, classement
from afterglow import Glow

# Both scenarios share vertex AO at long range. Texture rays are kept short
# to isolate the areas below hems and attachments. A deterministic phase shift
# from one texel to the next removes concentric bands around small fasteners.
def contact(part, scene, h, w, samples):
    uv=np.stack(np.meshgrid(np.linspace(0,1,w),np.linspace(0,1,h)),-1)
    points=sample_grid(part,part['p'],uv).astype('f')
    authored=unit(sample_grid(part,part['n'],uv)).astype('f')
    du=np.gradient(points,axis=1)
    dv=np.gradient(points,axis=0)
    face=unit(np.cross(dv,du))
    face[np.sum(face*authored,axis=2)<0]*=-1
    n=unit(.62*face+.38*authored).reshape(-1,3)
    # Surface normal does not face the same hemisphere on an inside lining.
    pos=points.reshape(-1,3)+.00092*n
    tangent=unit(du.reshape(-1,3))
    b=unit(np.cross(n,tangent))
    t=np.cross(b,n)
    rng=np.random.default_rng(411)
    m=len(n)
    offset=rng.random(m,dtype='f')*(2*pi)
    phase=rng.random(m,dtype='f')
    occ=np.zeros(m,'f')
    distance=np.empty(m,'f')
    for i in range(samples):
        radius=(phase+i)/samples
        theta=offset+2.39996323*i
        radial=np.sqrt(radius)
        rays=(n*np.sqrt(1.-radius)[:,None]+t*(radial*np.cos(theta))[:,None]+b*(radial*np.sin(theta))[:,None])
        distance[:]=(.012,.036,.023,.059)[i%4]
        occ+=scene.run(pos,rays,dists=distance)>=0
    occ=occ.reshape(h,w)/samples
    # Contact in the band of a metal stud should remain crisp after downsampling.
    occ=cv2.GaussianBlur(occ,(5,5),.85)
    if part['wrap']:occ[:,-1]=occ[:,0]=.5*(occ[:,-1]+occ[:,0])
    return occ


def projected_wear(part):
    # Signed normal change across each seam. Edges polish on the outside
    # and retain a little more pigment inside compressed creases.
    pos=part['p'].reshape((*part['grid'],3)).astype('f')
    normal=unit(part['n']).reshape(pos.shape).astype('f')
    result=np.zeros(part['grid'],'f')
    for axis in (0,1):
        dp=np.diff(pos,axis=axis)
        dn=np.diff(normal,axis=axis)
        angle=np.sum(dn*unit(dp),axis=-1)
        angle*=np.minimum(1,.018/(np.linalg.norm(dp,axis=-1)+.0005))
        lo=[slice(None),slice(None)];hi=lo.copy()
        lo[axis]=slice(None,-1);hi[axis]=slice(1,None)
        result[tuple(lo)]+=.5*angle
        result[tuple(hi)]+=.5*angle
    if part['wrap']:result[:,0]=result[:,-1]=result[:,0]+result[:,-1]
    return np.tanh(result*1.6)


def plate(part):
    h,w=part['rgb'].shape[:2]
    # The largest regions get a second denser pass over the skinned mesh.
    if min(h,w)<14 or h*w<1450 or min(part['grid'])<3:return None
    scale=min(1.,640/max(h,w))
    return max(8,round(h*scale)),max(8,round(w*scale))


def density(part,size):
    # Object-space length of a run of warp and weft in one UV unit.
    # A trimmed mean avoids the poles of hoods and tapered shoes.
    h,w=part['rgb'].shape[:2]
    if min(h,w)<9:return (0,0)
    p=part['p'].reshape((*part['grid'],3))
    out=[]
    for axis,span in ((1,w-1),(0,h-1)):
        line=np.linalg.norm(np.diff(p,axis=axis),axis=-1).sum(axis=axis)
        out.append(int(np.clip(round(np.median(line)*size/span*100),1,4095)))
    return tuple(out)


def contacts(A, samples):
    if not samples:return {}
    todo={i:plate(p) for i,p in enumerate(A.parts) if plate(p)}
    sig=hashlib.sha256(str((samples,todo,'bias.92-035-1')).encode())
    for p in A.parts:
        for field in ('p','n','tri'):
            sig.update(np.ascontiguousarray(p[field],dtype='f'))
    cache=CACHE/(A.id+'-contact.npz')
    key=sig.hexdigest()
    if cache.exists():
        with np.load(cache,allow_pickle=False) as data:
            if str(data['key'])==key:
                return {i:data[str(i)].astype('f')/255 for i in todo}
    maps={}
    for i,(h,w) in todo.items():
        aa=contact(A.parts[i],A.acceleration[0],h,w,samples)
        maps[str(i)]=np.round(clamp(aa)*255).astype('u1')
    np.savez(cache,key=key,**maps)
    return {i:maps[str(i)].astype('f')/255 for i in todo}


def channels(A,p,ink,colors,local):
    name=p['name']
    _,shade,mark,_=classement(A.id,name,p['p'])
    ref=colors[shade]
    h,w=ink.shape[:2]
    occlusion=cv2.resize(p['occlusion'].astype('f'),(w,h),interpolation=cv2.INTER_CUBIC)
    if local is not None:
        short=cv2.resize(local,(w,h),interpolation=cv2.INTER_CUBIC)
        occlusion=.42*occlusion+.58*short
    occlusion=clamp(occlusion)
    q=ink.astype('f')
    value=q.max(axis=-1)
    chroma=value-q.min(axis=-1)
    power=np.zeros((h,w),'f')
    saturated=smooth((value-98)/80)*smooth((chroma-32)/45)
    if (mark=='led' or ref['emission_strength']>0 or
          name.startswith(('Flex','Tricot','Spirale','Iris','Filtre • lumière','Œil','Diode','Anneau • tambour')) or
          name.endswith(('diode','liseré lumineux'))):
        # A mask painted onto the same chart as opaque housing only lights its
        # saturated pixels. This also preserves black separators in the hoses.
        power=saturated
        if A.id=='oni' and name.startswith(('Masque','Chapelet','Gantelet')):power*=.09
        if A.id=='kiba' and name.startswith(('Harnais','Épaul','Plastron','Étui','Cuissard')):power*=.13
    if name.startswith('Flex'):power*=.57
    if name=='Filtre • lumière':power*=.81
    base=ref['roughness']
    metal=p['bones'][:,3]/255
    # The specification sets the base, the local finish modulates it where a
    # housing contains several materials (patina, inserts, edge lacquer).
    mixed=np.clip(ref['metallic']*.64+metal*.36,0,1)
    if max(metal)>.55 and ref['metallic']<.18:mixed=np.maximum(mixed,metal*.83)
    p['bones'][:,3]=mixed*255
    if name.startswith(('Spirale','Visière','Iris')):base=min(base,.327)
    if name.startswith(('Sangle','Sac •','Pochette','Harnais')):base=max(.51,base-.037)
    rough=np.full((h,w),base,'f')
    if min(h,w)>7:
        wear=cv2.resize(projected_wear(p),(w,h),interpolation=cv2.INTER_CUBIC)
        brightness=q.mean(axis=-1)
        stroke=(brightness-cv2.GaussianBlur(brightness,(9,9),1.85))/255.
        # Preserve the value range of light fabrics. Edge abrasion is strongest
        # on high points of metal and gets masked out on stencilled details.
        patina=(.67+.33*(1.-occlusion))*(1-saturated)
        polish=(.045+.087*mixed.mean())
        rough+=.043*occlusion-polish*wear-.13*stroke
        rough-=np.clip(.032*(brightness-brightness.mean())/43,-.045,.045)
        boost=(wear*(4.5+7.5*mixed.mean())+stroke*13.)*patina
        q+=boost[...,None]
        if mark=='impression':rough-=.1*smooth((value-93)/65)
    rough+=(.214-rough)*power
    values=np.stack([1-occlusion,rough,power],-1)
    return np.clip(q+.5,0,255).astype('u1'),np.round(clamp(values)*255).astype('u1'),shade


def finish(A,atlas):
    import insignia
    prints=[]
    from emboss import Plates
    plates=Plates(A.id,atlas.shape[0])
    colors=palette(A.id)
    mapping=np.full((*atlas.shape[:2],4),[255,180,0,255],dtype='u1')
    glow=Glow(A)
    samples=int(os.environ.get('FANGSHIFT_CONTACT','24'))
    detail=contacts(A,samples)
    dens=[]
    counts=Counter()
    for i,p in enumerate(A.parts):
        x,y=p['corner']
        reverse=insignia.reprint(A,p,colors,detail.get(i))
        pigment,ma,name=channels(A,p,p['rgb'],colors,detail.get(i))
        ma=np.dstack((ma,glow.transfer(p,ma)))
        pigment=plates.pigment(p,pigment,ma)
        if reverse is not None:
            prints.append(insignia.segment(A.id,p,pigment,ma,reverse))
        counts[name]+=1
        h,w=ma.shape[:2]
        for target,chart in ((atlas,pigment),(mapping,ma)):
            target[y:y+h+10,x:x+w+10]=cv2.copyMakeBorder(chart,5,5,5,5,cv2.BORDER_REPLICATE)
        dens.append(density(p,atlas.shape[0]))
    plates.export()
    Image.fromarray(mapping).save(OUT/(A.id+'-map.webp'),quality=95,method=5,exact=True)
    pixels=sum(a.size for a in detail.values())
    A.acceleration=None
    print(A.id,'finitions :',len(counts),'matières,',len(detail),'zones de contact,',samples*pixels,'rayons UV')
    return {'printBox':insignia.publish(A.id,prints),'densities':dens,'finishes':dict(counts),'samples':samples,'probes':pixels,
            'lightProbeCount':glow.samples,'litTexels':glow.affected}
