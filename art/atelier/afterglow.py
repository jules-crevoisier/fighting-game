"""FANGSHIFT · Carte de diffusion locale des optiques.

Pour les surfaces voisines du masque et des articulations, on évalue la
distance dans le modèle à la pièce lumineuse, l'orientation et l'occultation
du trajet. L'artiste garde le contrôle de l'étendue et de l'intensité.
Aucun flou en plein écran. Le résultat occupe le canal libre de l'ORM.
"""
from scipy.spatial import cKDTree
import cv2
import numpy as np
from loom import unit,clamp,smooth
from etch import sample_grid

SOURCES = {
    # Portée en millimètres et contribution au pigment local dans le shader.
    'kiba':{'Iris • vermeil':(29,1.),'Genou • diode':(23,.69),
            'Optique • radius':(19,.58),'Tabi • cheville • diode':(21,.48)},
    'smog':{'Œil':(31,1.),'Filtre • lumière':(33,.63),'Diode • nez':(18,.45),
            'Flex • retour':(32,.3),'Diode':(13,.45)},
    'echo':{'Spirale':(30,1.),'Filtre • lumière':(22,.69)},
    'oni':{'Iris • foudre':(27,1.),'Anneau • tambour':(34,.56),
           'Diode • genou':(20,.56),'Diode • poing':(20,.52),'Diode • axe':(17,.42)}
}

def source_cloud(A):
    batches=[]
    for p in A.parts:
        key=p['name']
        if key not in SOURCES[A.id]:continue
        color=p['rgb']
        if np.max(color.max(-1).astype('f')-color.min(-1))<26:continue
        radius,power=SOURCES[A.id][key]
        # Vertex and mid-edge samples. Subdivide the painted optics, including
        # their borders. Inactive grooves in a luminous tube stay dark.
        h,w=p['grid']
        x,y=np.meshgrid(np.linspace(0,1,w*2-1),np.linspace(0,1,h*2-1))
        uv=np.column_stack([x.ravel(),y.ravel()])
        rgb=cv2.resize(color,(x.shape[1],x.shape[0]),interpolation=cv2.INTER_LINEAR).reshape(-1,3)
        mask=(rgb.max(-1)>105)&(rgb.max(-1).astype('f')-rgb.min(-1)>36)
        if not mask.sum(): continue
        uv=uv[mask]
        v=sample_grid(p,p['p'],uv)
        n=unit(sample_grid(p,p['n'],uv))
        batches.append(np.column_stack((v,n,np.full(len(v),radius*.001),np.full(len(v),power))))
    if not batches: raise ValueError(f'Pas de source {A.id}')
    return np.vstack(batches).astype('f')


class Glow:
    def __init__(self,A):
        self.scene=A.acceleration[0]
        self.cloud=source_cloud(A)
        self.tree=cKDTree(self.cloud[:,:3])
        self.samples=0;self.affected=0
        self.range=np.max(self.cloud[:,6])*2.4

    def trace(self,part,h,w):
        uv=np.stack(np.meshgrid(np.linspace(0,1,w),np.linspace(0,1,h)),-1)
        orig=sample_grid(part,part['p'],uv).reshape(-1,3).astype('f')
        n=unit(sample_grid(part,part['n'],uv)).reshape(-1,3).astype('f')
        dist,idx=self.tree.query(orig,distance_upper_bound=self.range)
        lit=idx<len(self.cloud)
        value=np.zeros(len(orig),'f')
        if not np.any(lit):return value.reshape(h,w)
        orig=orig[lit];n=n[lit]
        near=self.cloud[idx[lit]]
        d=near[:,:3]-orig
        t=dist[lit].astype('f')/near[:,6]
        # A soft near field suggests scattering in the varnish. Exactly on
        # the same light source, leave the original painted gradients intact.
        falloff=.73*np.exp(-3.3*t*t)+.27*np.exp(-.91*t*t)
        toward=unit(d+.006*near[:,3:6])
        facing=np.sum(toward*n,axis=1)
        front=.23+.77*smooth((facing+.33)/1.167)
        distance=np.linalg.norm(d,axis=1)
        gap=np.maximum(0.,distance-.004).astype('f')
        blocked=self.scene.run(orig+.00142*n,unit(d).astype('f'),dists=gap)>=0
        energy=falloff*front*near[:,7]*(1-.72*blocked)
        self.samples+=len(energy)
        value[lit]=clamp(energy)
        return value.reshape(h,w)

    def transfer(self,p,ma):
        h,w=ma.shape[:2]
        if self.tree.query(p['p'],distance_upper_bound=self.range+.031)[0].min()==np.inf:
            return np.full((h,w),255,'u1')
        # High detail near the lens, broader falloff on neighbouring textile.
        s=min(1.,518/max(h,w))
        ph,pw=max(5,round(h*s)),max(5,round(w*s))
        energy=self.trace(p,ph,pw)
        energy=cv2.GaussianBlur(energy,(5,5),.69)
        energy=cv2.resize(energy,(w,h),interpolation=cv2.INTER_LINEAR)
        energy*=1.-ma[:,:,2].astype('f')/255.
        if p['wrap']:energy[:,-1]=energy[:,0]=.5*(energy[:,-1]+energy[:,0])
        self.affected+=int((energy>.01).sum())
        # Keep alpha >= 50% to limit rounding in decoders that premultiply
        # their intermediate WebP pixel buffer before upload to WebGL.
        return 255-np.rint(126*clamp(energy)).astype('u1')
