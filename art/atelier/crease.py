"""FANGSHIFT • correctifs locaux des étoffes à partir des poses du moteur.

Entrées mesurées sur le maillage réel par tools/skin-review.mjs --patron.
La physique corrige l'espace déjà déformé. Elle ne modifie ni les données
du patron ni les volumes et points de passage du mannequin.
"""
import os
for k in ('OPENBLAS_NUM_THREADS', 'OMP_NUM_THREADS', 'MKL_NUM_THREADS'):
    os.environ.setdefault(k, '3')
import numpy as np
from pathlib import Path
import math, json, time, sys
from scipy.spatial import cKDTree
import numba
from numba import njit,prange
from hem_contact import panels as contacts,knee_sleeve,unfold,guide
numba.set_num_threads(min(5,numba.config.NUMBA_DEFAULT_NUM_THREADS))
HOME=Path(__file__).resolve().parents[2]
if os.getenv('FANGSHIFT_TRIAL')=='1':HOME=HOME/'output/essayage'
QA=HOME/'output/qa'
MESH=HOME/'output/mesh'
CACHE=HOME/'output/pli'
CACHE.mkdir(exist_ok=True,parents=True)
PARTS={'Doublure • poncho':52,'Imperméable':69,'Jupe • pan gauche':29,'Sous-veste':53}

def read(name):
    return json.loads((MESH/(name+'.json')).read_text(encoding="utf-8"))

def ease(x):
    t=np.clip(x,0,1)
    return t*t*(3-2*t)

class Item:
    def __init__(self,id):
        self.id=id
        d=read(id);s=read(id+'.poses')
        self.scale=s['scale']
        frames=[p for clip in s['clips'] for p in clip['frames']]
        self.clips=[(clip['key'],i) for clip in s['clips'] for i in range(len(clip['frames']))]
        self.h=np.array([p['height'] for p in frames],np.float32)
        m=np.array([p['bones'] for p in frames],np.float32).reshape((-1,15,4,4))
        self.frames=len(frames)
        self.groups=d['groups']
        self.orig=np.array(s['bind'],np.float32)*self.scale
        ref=np.hstack((self.orig,np.ones((15,1),np.float32)))
        # matrices WebGL stockées en colonnes, vecteurs-lignes ici
        self.local=np.linalg.inv(m[:,0])
        self.base=m[:,0]
        self.joints=(np.einsum('bi,tbij->tbj',ref,m)@self.local)[:,:,:3]
        self.joints[:,[6,12]]=self.orig[[6,12]]
        n=np.load(MESH/(id+'.npz'))
        self.points=(np.rint(n['v'][:,:3]*9500).astype(np.float32)*(self.scale/9500))
        self.f=n['f']
        self.tags={}
        self.take={}
        src=np.memmap(QA/(id+'-drape.bin'),mode='r',dtype='<f4').reshape((self.frames,-1,3))
        pos=0
        for name,a,n,_ in self.groups:
            if name in PARTS:
                self.tags[name]=slice(a,a+n)
                p=src[:,pos:pos+n]
                self.take[name]=(p@self.local[:,:3,:3])+self.local[:,None,3,:3]
                pos+=n
        assert src.shape[1]==pos
    def goal(self):
        return self.joints[:,[7,8,13,14],:]

class Sheet:
    def __init__(self,m,name):
        self.name=name
        self.item=m
        self.under=not name.startswith('Imperm')
        self.split=name.startswith('Jupe')
        self.ref=m.points[m.tags[name]]
        self.posed=m.take[name]
        h=m.orig[6,1]-self.ref[:,1]
        self.N=len(self.ref)
        self.weight=ease((h+.075)/.243).astype(np.float32)
        cols=PARTS[name]
        assert len(h)%cols==0,name
        self.map=g=np.arange(self.N,dtype=np.int32).reshape(-1,cols)
        # Trame, chaîne, biais et rayons de courbure. La couture du milieu
        # dos a deux UV distincts sur des positions identiques.
        pairs=[];w=[]
        def add(a,b,weight):
            e=np.array([a.ravel(),b.ravel()]).T
            pairs.append(e);w.append(np.full(len(e),weight))
        add(g[:,1:],g[:,:-1],1.)
        add(g[1:,:],g[:-1,:],1.)
        add(g[1:,1:],g[:-1,:-1],.62)
        add(g[1:,:-1],g[:-1,1:],.62)
        add(g[:,2:],g[:,:-2],.54)
        add(g[2:,:],g[:-2,:],.54)
        add(g[3:,3:],g[:-3,:-3],.29)
        add(g[3:,:-3],g[:-3,3:],.29)
        if not self.split:
            add(g[:,1],g[:,-2],.8)
            add(g[1:,1],g[:-1,-2],.53)
            add(g[1:,-2],g[:-1,1],.53)
        q=np.concatenate(pairs);w=np.concatenate(w)
        valid=(self.weight[q[:,0]]+self.weight[q[:,1]])>.0001
        self.edges=q[valid].copy()
        self.stiff=w[valid].astype(np.float32)
        self.seam=np.stack([g[:,0],g[:,-1]],axis=1) if not self.split else np.empty((0,2),'i4')
        self.active=np.where(self.weight>0)[0].astype(np.int32)
        a,b=self.edges.T
        self.length=np.linalg.norm(self.ref[a]-self.ref[b],axis=1)
        self.mass=np.bincount(self.edges.ravel(),np.repeat(self.stiff,2),minlength=len(h)).astype('f')
        self.mass=1/np.maximum(self.mass,.1)
        self.radius=np.ones_like(h)*(.117 if self.under else .172)
        self.radius+=.019*(1-ease(h/.478))
    def solve(self,ix,passes=52):
        z=self.posed[ix]
        faces=contacts(self)
        base=guide(z,self.item.joints[ix],self.ref) if len(faces) else z
        d=relax(base,self.weight,self.active,self.edges,self.stiff,self.length,self.mass,
                 self.seam,self.item.joints[ix],self.radius,self.under,passes,faces)
        return d+(base-z) if len(faces) else d
    def metrics(self,p,tag):
        # Surfaces pondérées et contraintes de longueur biaises
        a=self.item.tags[self.name].start
        f=self.item.f
        f=f[(a<=f[:,0])&(f[:,0]<a+self.N)]-a
        f=f[self.ref[f[:,0],1]<self.item.orig[6,1]+.031]
        def eval_q(v):
            x=v[...,f[:,1],:]-v[...,f[:,0],:]
            y=v[...,f[:,2],:]-v[...,f[:,0],:]
            area=np.linalg.norm(np.cross(x,y),axis=-1)
            lengths=np.stack([np.linalg.norm(q,axis=-1) for q in (x,y,x-y)],axis=-1)
            return area,lengths
        a0,rest=eval_q(self.ref)
        metrics=[]
        for k in range(0,len(p),64):
            area,L=eval_q(p[k:k+64])
            q=np.max(L/np.maximum(rest,.0005),axis=-1)
            stats=[(x@a0)/a0.sum()*100 for x in (q>2,q>1.52,area<.4*a0,area>1.91*a0)]
            metrics.append(np.array([*stats,q.max(1)]).T)
        u=np.concatenate(metrics)
        print('%s • %s'%(self.name,tag),end=' ')
        print(' '.join('%.2f/%.2f'%e for e in zip(u.mean(0),u.max(0))))
        return u
@njit(fastmath=True,cache=True)
def patch(v,base,i,j,d,weight):
    x=v[j,0]-v[i,0]
    y=v[j,1]-v[i,1]
    z=v[j,2]-v[i,2]
    r=math.sqrt(x*x+y*y+z*z+1.e-10)
    q=r/max(d,.0001)
    # Réserve de fronce et élasticité. Les plis normaux du drap
    # restent libres. Les plis pincés et les tensions fortes dominent.
    stretch=max(q-1.071,0.)+.058*max(0.,q-1.)
    pinch=min(0.,q-.833)
    k=weight*(stretch+.71*pinch)*d/r
    # lissage des *corrections*, pas des plis sculptés
    m=.064*weight
    a=k*x+m*(x-base[j,0]+base[i,0])
    b=k*y+m*(y-base[j,1]+base[i,1])
    c=k*z+m*(z-base[j,2]+base[i,2])
    return a,b,c

@njit(fastmath=True,cache=True)
def capsule(v,i,bones,p,q,radius):
    x=bones[q,0]-bones[p,0]
    y=bones[q,1]-bones[p,1]
    z=bones[q,2]-bones[p,2]
    dx=v[i,0]-bones[p,0]
    dy=v[i,1]-bones[p,1]
    dz=v[i,2]-bones[p,2]
    t=min(1.,max(0.,(x*dx+y*dy+z*dz)/(x*x+y*y+z*z+1.e-8)))
    dx-=x*t
    dy-=y*t
    dz-=z*t
    dr=dx*dx+dy*dy+dz*dz
    if dr<radius*radius:
        k=.652*(radius/math.sqrt(dr+1.e-9)-1.)
        v[i,0]+=dx*k
        v[i,1]+=dy*k
        v[i,2]+=dz*k

@njit(parallel=True,fastmath=True,cache=True)
def relax(panels,weight,active,edges,stiff,length,mass,seam,joints,radius,under,passes,faces):
    result=np.empty_like(panels)
    for row in prange(len(panels)):
        b=panels[row]
        v=b.copy()
        delta=np.zeros_like(v)
        legs=joints[row]
        cloud=knee_sleeve(legs,0. if under else .042)
        for turn in range(passes):
            for e in range(len(edges)):
                i,j=edges[e,0],edges[e,1]
                x,y,z=patch(v,b,i,j,length[e],stiff[e])
                delta[i,0]+=x;delta[i,1]+=y;delta[i,2]+=z
                delta[j,0]-=x;delta[j,1]-=y;delta[j,2]-=z
            for i in active:
                a=weight[i]
                k=.981*a*mass[i]
                f=.0086+.424*(1.-a)**2
                for c in range(3):
                    v[i,c]+=(delta[i,c]*k-f*(v[i,c]-b[i,c]))
                    delta[i,c]=0.
                if a<.22:
                    continue
                capsule(v,i,legs,6,7,radius[i])
                capsule(v,i,legs,12,13,radius[i])
                if under:
                    capsule(v,i,legs,7,8,.090)
                    capsule(v,i,legs,13,14,.090)
            if len(faces) and (turn%5==1 or turn==passes-1):
                unfold(v,b,faces,cloud,turn)
            for s in range(len(seam)):
                i,j=seam[s,0],seam[s,1]
                for c in range(3):
                    d=(v[i,c]-b[i,c]+v[j,c]-b[j,c])*.5
                    v[i,c]=d+b[i,c]
                    v[j,c]=d+b[j,c]
        result[row]=v-b
    return result

def solve(m,selection):
    for name in m.tags:
        a=Sheet(m,name)
        p=a.posed[selection]
        start=time.time()
        change=a.solve(selection)
        print('%s • %.2fs / %d poses, |d| p90,95,99,max cm'%(name,time.time()-start,len(selection)),np.percentile(np.linalg.norm(change,axis=-1),[90,95,99,100]).round(4)*100)
        a.metrics(p,'origine')
        a.metrics(p+change,'PBD')
        np.savez(CACHE/(m.id+'_'+name.split(' ')[0]+'.npz'),delta=change,ix=selection)

if __name__=='__main__':
    m=Item('echo' if 'echo' in sys.argv else 'smog')
    selection=np.arange(0,m.frames,1 if '--full' in sys.argv else 6)
    solve(m,selection)
