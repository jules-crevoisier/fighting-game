"""Écart inter-couches, retour des côtes et trame sur le correctif empaqueté."""
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'art/atelier'))
import pleat_field as P
import numpy as np
from crease import Item,Sheet
from surface_marks import atlas,Chart
import gzip,struct,igl

def decode(m,path,remap=False):
    data=gzip.decompress((path/(m.id+'.drape')).read_bytes())
    version,signature,w,h,n,k,step,band,minval,slope=struct.unpack('<6I4f',data[:40])
    p=40
    c=np.frombuffer(data,'<f4',n*12,p).reshape(n,12);p+=c.nbytes
    coeff=np.frombuffer(data,'<f4',n*k,p).reshape(n,k);p+=coeff.nbytes
    modes=np.frombuffer(data,'i1',w*h*k*3,p).reshape(k,-1);p+=modes.nbytes
    if remap:
        charts=[]
        for name in m.tags:
            charts.append(Chart(Sheet(m,name),charts[-1].end if charts else 0,w))
        xyz=atlas(m,charts,P.HOME)
        data=data[:p]+xyz.tobytes()
        (path/(m.id+'.drape')).write_bytes(gzip.compress(data,compresslevel=9,mtime=0))
    code=np.frombuffer(data,'i1',offset=p).reshape(-1,3).astype('i4')+128
    index=np.frombuffer(gzip.decompress((P.HOME/'assets'/(m.id+'.form')).read_bytes()),'i1').reshape(-1,7)[:,6]
    mask=np.isin(index,[2,3,4,6])
    uv=np.zeros((len(index),2))
    uv[mask,0]=(code[:,0]+256*(code[:,2]%16))/32.
    uv[mask,1]=(code[:,1]+256*(code[:,2]//16))/32.
    K=P.kernels(P.local_pose(m.joints),c,band,minval)
    d=np.rint((K@coeff)@modes/step)
    grid=np.clip(d,-127,127).astype(np.float32).reshape(m.frames,h,w,3)*(slope*step)
    return grid,uv

def sample(grid,uv):
    _,h,w,_=grid.shape
    x,y=uv.T
    i=np.floor(x).astype('i4')
    j=np.floor(y).astype('i4')
    a=(x-i)[None,:,None].astype('f')
    b=(y-j)[None,:,None].astype('f')
    def pair(j):
        return grid[:,j,i%w]*(1-a)+grid[:,j,(i+1)%w]*a
    return pair(j)*(1-b)+pair(np.minimum(h-1,j+1))*b

def outside(x,a,p,y,b,q):
    f=x.f
    s=x.tags[b.name].start
    f=f[(s<=f[:,0])&(f[:,0]<s+b.N)].astype('i4')-s
    def once(r,t):
        _,I,z=igl.point_mesh_squared_distance(r.astype('d'),t.astype('d'),f)
        n=np.cross(t[f[:,1]]-t[f[:,0]],t[f[:,2]]-t[f[:,0]])
        n/=np.maximum(1e-8,np.linalg.norm(n,axis=1,keepdims=True))
        return 1000*((r-z)*n[I]).sum(1)
    r=np.stack([once(i,j) for i,j in zip(p,q)])
    f=(r<-3).mean(axis=1)
    far=(r<-8).mean(axis=1)
    print('pan sous doublure % (moy,p95,max)',(np.array([f.mean(),np.quantile(f,.95),f.max()])*100).round(2),
          'retrait 8mm',round(100*far.mean(),2),'recul P1', round(float(np.quantile(r,.01)),1))

def measure(m,grid,uv):
    ix=np.unique(np.r_[np.arange(0,m.frames,15),np.arange(m.clips.index(('airKick',10)),m.clips.index(('airKick',24)))])
    if m.id=='smog':
        a=Sheet(m,'Jupe • pan gauche');b=Sheet(m,'Doublure • poncho')
        p,q=a.posed[ix],b.posed[ix]
        dx=sample(grid[ix],uv[m.tags[a.name]])
        dy=sample(grid[ix],uv[m.tags[b.name]])
        outside(m,a,p,m,b,q)
        outside(m,a,p+dx,m,b,q+dy)
    for name in m.tags:
        a=Sheet(m,name)
        def ratio(z):
            i,j=a.edges.T
            d=np.linalg.norm(z[:,i]-z[:,j],axis=-1)
            return d/np.maximum(a.length,.0001)
        p=a.posed[ix]
        y=sample(grid[ix],uv[m.tags[name]])
        r=ratio(p+y)
        u,v=np.unravel_index(r.argmax(),r.shape)
        i,j=a.edges[v]
        print(name,'pic',np.round(r[u,v],2),m.clips[ix[u]],'L0',round(float(a.length[v]*1000),2),'mm',
              'U,V',uv[m.tags[name]][[i,j]].tolist(),'face',i,j,'ecart de correction mm',round(float(np.linalg.norm(y[u,i]-y[u,j]))*1000,2))

if __name__=='__main__':
    m=Item('echo' if 'echo' in sys.argv else 'smog')
    grid,uv=decode(m,P.CACHE if '--trial' in sys.argv else P.HOME/'assets','--remap' in sys.argv)
    measure(m,grid,uv)
