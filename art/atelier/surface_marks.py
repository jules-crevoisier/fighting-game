"""Transfère les coordonnées des panneaux sur les surpiqûres et attaches."""
import numpy as np
from scipy import sparse
import gzip

class Chart:
    def __init__(self,a,beg,w,end=None):
        self.sheet=a
        self.skip=max(0,np.where(a.weight[a.map].max(axis=1)>0)[0][0]-2)
        r,c=a.map.shape
        self.c=c
        self.first=beg
        r-=self.skip
        self.end=beg+r
        self.width=w
        self.columns=w if not a.split else min(c,w)
        y,x=np.divmod(a.map,c)
        self.vertex=np.stack((x/(c-1)*(self.columns-int(a.split)),
                      np.maximum(0,y-self.skip)+beg),axis=2).reshape(-1,2)
        if end is not None:self.height=end
    def grid(self):
        W=self.width
        x,y=np.round(self.vertex.T*32.)/32
        gx=np.floor(x).astype('i4')
        gy=np.floor(y).astype('i4')
        u=x-gx
        r=np.arange(len(x))
        col=np.stack([(gx+d)%W+gy*W for d in (0,1)],axis=-1).ravel()
        return sparse.csr_matrix((np.stack((1-u,u),axis=1).ravel(),(np.repeat(r,2),col)),shape=(len(x),W*self.height))
    def regular(self,bias):
        # Courbure sur un patron, jamais à travers des raccords de matière.
        s=np.arange(self.first*self.width,self.end*self.width).reshape((-1,self.width))[:,:self.columns]
        left=np.roll(s,1,1)
        right=np.roll(s,-1,1)
        if self.sheet.split:
            left[:,0]=s[:,0];right[:,-1]=s[:,-1]
        lower=np.minimum(np.arange(len(s))+1,len(s)-1)
        upper=np.maximum(np.arange(len(s))-1,0)
        q=np.stack((s,left,right,s[lower],s[upper]),-1).reshape((-1,5))
        n=self.width*self.height
        r=sparse.csr_matrix((np.tile([4.,-1.,-1.,-1.,-1.],len(q)),(np.repeat(q[:,0],5),q.ravel())),shape=(n,n))
        return (r.T@r+bias*r)*bias
    def project(self,points):
        import igl
        m=self.sheet.item
        v=self.sheet.ref.astype('d')
        a=m.tags[self.sheet.name].start
        f=m.f
        f=f[(a<=f[:,0])&(f[:,0]<a+len(v))].astype('i4')-a
        _,ids,p=igl.point_mesh_squared_distance(points.astype('d'),v,f)
        tri=f[ids]
        x,y,z=v[tri].transpose(1,0,2)
        weight=igl.barycentric_coordinates(p,x,y,z)
        uv=np.einsum('tij,ti->tj',self.vertex[tri],weight)
        uv[:,0]%=self.width
        return uv
    def garment(self,m,ids,parts,coords):
        src=self.sheet.name
        span=m.tags[src]
        target=np.zeros(len(ids),bool)
        target[span]=True
        coords[span]=self.vertex
        target=np.logical_and(~target,parts)
        take=np.flatnonzero(target)
        if len(take):coords[take]=self.project(m.points[take])

def atlas(m,charts,base):
    # 2 x 12 bits. Le même attribut sert aux phalanges sur d'autres sections.
    f=np.frombuffer(gzip.decompress((base/'assets'/(m.id+'.form')).read_bytes()),'i1').reshape((-1,7))
    ids=f[:,-1]
    coat=np.logical_or(ids==2,ids==6)
    inside=ids==3
    skirt=np.zeros(len(f),bool)
    # Les bords de la jupe fendue ont leur propre patron.
    for name,i,n,_ in m.groups:
        if name in ('Jupe • pan gauche','Jupe • galon') or (name=='Jupe • surjet' and i>=m.tags['Jupe • pan gauche'].stop):
            skirt[i:i+n]=True
    coords=np.zeros((len(f),2))
    for ch in charts:
        mask=skirt if ch.sheet.split else (inside&~skirt if ch.sheet.under else coat)
        ch.garment(m,ids,mask,coords)
    # Les rubans suivent leur point de fixation. Leur flexion reste libre.
    coat_chart=next(ch for ch in charts if not ch.sheet.under)
    for name,i,n,_ in m.groups:
        if ids[i]!=4:continue
        p=m.points[i:i+n].copy()
        edge=np.max(p[:,1])
        hi=p[:,1]>edge-.012
        if name in ('Dragonne','Cordon • ourlet'):
            sides=(p[:,0]<0)
            for s in (True,False):
                take=hi&(sides==s)
                if take.any():p[sides==s]=p[take].mean(axis=0)
        else:
            p[:]=p[hi].mean(axis=0)
        coords[i:i+n]=coat_chart.project(p)
    mask=np.isin(ids,[2,3,4,6])
    x,y=np.rint(coords[mask].T*32).astype('i4')
    assert x.min()>=0 and y.min()>=0 and x.max()<4096 and y.max()<4096
    xyz=np.stack([x%256,y%256,x//256+16*(y//256)],1)
    return (xyz-128).astype('i1')
def nested(model,flap,carrier,skin,inner,samples):
    """Placer le pan brodé devant la doublure, même au sommet du saut."""
    from scipy.ndimage import gaussian_filter
    import igl
    a=model.tags[carrier.name].start
    f=model.f
    f=f[(a<=f[:,0])&(f[:,0]<a+carrier.N)].astype('i4')-a
    speed=np.linalg.norm(model.joints[samples,7]-model.orig[7],axis=1)
    speed+=np.linalg.norm(model.joints[samples,13]-model.orig[13],axis=1)
    factor=np.clip((speed-.038)/.225,0.,1.)
    focus=flap.map.shape
    out=np.empty_like(skin)
    rest=carrier.ref.astype('d')
    _,tri,z=igl.point_mesh_squared_distance(flap.ref.astype('d'),rest,f)
    links=f[tri]
    axes=rest[links].transpose(1,0,2)
    uv=igl.barycentric_coordinates(z,*axes)
    for k,index in enumerate(samples):
        if factor[k]<=0.:
            out[k]=skin[k]
            continue
        guide=np.einsum('tij,ti->tj',inner[k,links],uv)
        # Laisser coulisser la partie basse. La couture haute demeure proche
        # de sa maille pendant que le reste cherche son appui sur la surface.
        shift=skin[k]-guide
        max_shift=.008+.047*np.linspace(0,1,focus[0])[:,None]**1.15
        reach=np.repeat(max_shift,focus[1],axis=1).reshape(-1,1)
        dist=np.linalg.norm(shift,axis=1,keepdims=True)
        clamped=shift*reach/np.sqrt(reach**2+dist**2)
        update=guide+.83*clamped+.17*shift
        p=flap.posed[index].astype('d')
        q=(carrier.posed[index]+inner[k]).astype('d')
        normal=igl.per_vertex_normals(q,f)
        for turn in range(2):
            r=p+update
            d,ids,t=igl.point_mesh_squared_distance(r,q,f)
            ix=f[ids]
            uvw=igl.barycentric_coordinates(t,*q[ix].transpose(1,0,2))
            n=np.einsum('tij,ti->tj',normal[ix],uvw)
            n/=np.maximum(1.e-6,np.linalg.norm(n,axis=1,keepdims=True))
            gap=np.einsum('ij,ij->i',r-t,n)
            amt=np.clip(.010-gap,0.,.041)
            change=np.nan_to_num(amt[:,None]*n).reshape((*focus,3))
            sm=gaussian_filter(change,(1.02,1.15,0),mode='nearest')
            update+=sm.reshape((-1,3))*.94
        out[k]=skin[k]+factor[k]*(update-skin[k])
    return out

def seam_prior(a):
    # De rares triangles ont une base de moins d'un millimètre à l'ourlet.
    # Les sommets presque communs suivent un seul point du correctif.
    ids=a.length<.008
    r=np.flatnonzero(ids)
    i,j=a.edges[ids].T
    e=a.sample[i]-a.sample[j]
    k=np.maximum(.008/np.maximum(a.length[ids],.00025)-1.,0.)
    return e.T@sparse.diags(k*k*1.35)@e
