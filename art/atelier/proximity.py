"""Contrôle des couches d'un costume sur les prises de l'armature.

Le solveur de proximité travaille en millimètres et exclut le simple
effleurement. Un triangle traversé compte une fois, quel que soit le
nombre de triangles qu'il coupe. Les bords d'UV restent distincts.
"""
import numpy as np
from numba import njit
import os,json,sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
TRIAL=os.getenv('FANGSHIFT_TRIAL')=='1' or '--essai' in sys.argv
BASE=ROOT/'output/essayage' if TRIAL else ROOT
SRC=BASE/'output/mesh'
QA=BASE/'output/qa'
QA.mkdir(exist_ok=True,parents=True)

class Costume:
    def __init__(self,id):
        self.id=id
        self.groups=json.loads((SRC/(id+'.json')).read_text(encoding='utf-8'))['groups']
        doc=np.load(SRC/(id+'.npz'))
        self.v=doc['v']
        self.f=doc['f']
        self.pos=(self.v[:,:3]*9500.).round()/9.5
        self.weight=self.v[:,10].round()/255.
        self.rig=self.v[:,8:10].round().astype(int)
        self.at=np.cumsum([0]+[k[3] for k in self.groups])
        self.clips=json.loads((SRC/(id+'.poses.json')).read_text(encoding='utf-8'))['clips']
        self.frames={f"{c['key']}-{k}":q for c in self.clips for k,q in enumerate(c['frames'])}
        self.labels=list(self.frames)
        self.joints=np.asarray([q['bones'] for q in self.frames.values()]).reshape(-1,15,4,4).transpose((0,1,3,2))[:,:,:3,:4].copy()
        self.joints[:,:,:,3]*=1000./1.335
    def faces(self,j):
        return self.f[self.at[j]:self.at[j+1]]-self.groups[j][1]
    def vertices(self,j):
        _,i,n,_=self.groups[j]
        return slice(i,i+n)
    def collect(self,test):
        return [j for j,(n,i,*_) in enumerate(self.groups) if test(n,self.rig[i,0])]
    def skin(self,sample,j,pos=None,weights=None):
        # Déformation à deux os pour les pièces sans ressort ni carte d'angles.
        sl=self.vertices(j)
        if pos is None:pos=self.pos[sl]
        if weights is None:weights=self.weight[sl]
        rig=self.rig[sl]
        tr=self.joints[sample]
        mat=tr[:,np.unique(rig)]
        slots=np.searchsorted(np.unique(rig),rig)
        xyz=np.column_stack([pos,np.ones(len(pos))])
        return _skin(np.ascontiguousarray(mat),xyz,np.asarray(weights),slots)
    def save(self,name,report):
        path=QA/(name+'-'+self.id+'.json')
        path.write_text(json.dumps(report,ensure_ascii=False),encoding='utf-8')

@njit(cache=True)
def _skin(mat,p,w,slots):
    out=np.empty((len(mat),len(p),3))
    for k in range(len(mat)):
        for v in range(len(p)):
            i=slots[v,0];j=slots[v,1]
            for a in range(3):
                x=0.
                for d in range(4):x+=p[v,d]*(mat[k,i,a,d]*(1.-w[v])+mat[k,j,a,d]*w[v])
                out[k,v,a]=x
    return out

@njit(cache=True)
def _ray(a,b,m,n,o):
    x=b[0]-a[0];y=b[1]-a[1];z=b[2]-a[2]
    u0=n[0]-m[0];u1=n[1]-m[1];u2=n[2]-m[2]
    v0=o[0]-m[0];v1=o[1]-m[1];v2=o[2]-m[2]
    px=y*v2-z*v1;py=z*v0-x*v2;pz=x*v1-y*v0
    det=px*u0+py*u1+pz*u2
    if abs(det)<1.e-10:return False
    r0=a[0]-m[0];r1=a[1]-m[1];r2=a[2]-m[2]
    u=(r0*px+r1*py+r2*pz)/det
    if u<0 or u>1:return False
    q0=r1*u2-r2*u1;q1=r2*u0-r0*u2;q2=r0*u1-r1*u0
    v=(q0*x+q1*y+q2*z)/det
    if v<0 or u+v>1:return False
    t=(q0*v0+q1*v1+q2*v2)/det
    return t>1.e-7 and t<1.-1.e-7

@njit(cache=True)
def bounds(v,t):
    b=np.empty((len(t),6))
    for i in range(len(t)):
        for d in range(3):
            a=v[t[i,0],d];u=v[t[i,1],d];w=v[t[i,2],d]
            b[i,d]=min(a,u,w)
            b[i,d+3]=max(a,u,w)
    return b

@njit(cache=True)
def _test(pts,ids,a,v,f,b):
    found=np.zeros(len(ids),np.bool_)
    for i in range(len(a)):
        for j in range(len(b)):
            if a[i,3]<b[j,0] or b[j,3]<a[i,0] or a[i,4]<b[j,1] or b[j,4]<a[i,1] or a[i,5]<b[j,2] or b[j,5]<a[i,2]:continue
            u=pts[ids[i,0]];r=pts[ids[i,1]];s=pts[ids[i,2]]
            m=v[f[j,0]];n=v[f[j,1]];o=v[f[j,2]]
            if (_ray(u,r,m,n,o) or _ray(r,s,m,n,o) or _ray(s,u,m,n,o) or
                _ray(m,n,u,r,s) or _ray(n,o,u,r,s) or _ray(o,m,u,r,s)):
                found[i]=True
                break
    return found

@njit(cache=True)
def _lumps(b,w):
    # Le patron garde ses faces consécutives par rangée de points.
    # Chaque boîte englobe exactement les bornes des faces du paquet.
    out=np.empty(((len(b)+w-1)//w,6))
    for k in range(len(out)):
        for d in range(3):
            lo=b[k*w,d];hi=b[k*w,d+3]
            for j in range(k*w+1,min((k+1)*w,len(b))):
                lo=min(lo,b[j,d])
                hi=max(hi,b[j,d+3])
            out[k,d]=lo;out[k,d+3]=hi
    return out

@njit(inline="always")
def _disjoint(a,i,b,j):
    return (a[i,3]<b[j,0] or b[j,3]<a[i,0] or a[i,4]<b[j,1] or
            b[j,4]<a[i,1] or a[i,5]<b[j,2] or b[j,5]<a[i,2])

@njit(cache=True)
def _bins(pts,ids,a,v,f,b):
    # Les boîtes écartent uniquement des paires disjointes. Le prédicat
    # final reste le même test bilatéral de six segments que dans _test.
    w=12
    aa=_lumps(a,w);bb=_lumps(b,w)
    found=np.zeros(len(ids),np.bool_)
    for g in range(len(aa)):
        for h in range(len(bb)):
            if _disjoint(aa,g,bb,h):continue
            for i in range(w*g,min(len(a),w*g+w)):
                if found[i] or _disjoint(a,i,bb,h):continue
                for j in range(w*h,min(len(b),w*h+w)):
                    if _disjoint(a,i,b,j):continue
                    u=pts[ids[i,0]];r=pts[ids[i,1]];s=pts[ids[i,2]]
                    m=v[f[j,0]];n=v[f[j,1]];o=v[f[j,2]]
                    if (_ray(u,r,m,n,o) or _ray(r,s,m,n,o) or _ray(s,u,m,n,o) or
                        _ray(m,n,u,r,s) or _ray(n,o,u,r,s) or _ray(o,m,u,r,s)):
                        found[i]=True
                        break
    return found

@njit(cache=True)
def _all(A,ia,B,ib):
    out=np.zeros((len(A),len(ia)),np.bool_)
    for k in range(len(A)):
        a=bounds(A[k],ia)
        b=bounds(B[k],ib)
        out[k]=_bins(A[k],ia,a,B[k],ib,b)
    return out

def collisions(A,ia,B,ib):
    assert len(A)==len(B)
    return _all(np.ascontiguousarray(A,dtype='d'),np.ascontiguousarray(ia,dtype='i4'),
                np.ascontiguousarray(B,dtype='d'),np.ascontiguousarray(ib,dtype='i4'))

def area(A,t):
    ab=A[...,t[:,1],:]-A[...,t[:,0],:]
    ac=A[...,t[:,2],:]-A[...,t[:,0],:]
    return np.linalg.norm(np.cross(ab,ac),axis=-1).sum(axis=-1)*.5
