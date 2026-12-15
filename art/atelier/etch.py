"""FANGSHIFT · Travail en relief sur une pièce déjà drapée.

Les dimensions de relief sont en millimètres dans la normale du vêtement.
L'adressage UV suit les triangles réels, y compris au niveau d'un pli très
serré. Les attaches futures utilisent les mêmes poids de peau que la base.
"""
from loom import *
from scipy.ndimage import gaussian_filter

INK='17171d'
SHADOW='302f36'
CHARCOAL='434349'
BEVEL='858189'

def rgb3(s):return tuple(float(v) for v in color(s))

class Ink:
    """Pigment, aplats, pochoirs et traits biseautés dans le repère du patron."""
    def __init__(self,part,base=None,size=None,mirror=False):
        self.p=part
        self.flip=mirror
        if size is not None:self.w,self.h=size
        else:self.h,self.w=part['rgb'].shape[:2]
        # Deux échantillons par axe sur les dessins d'encre. Les traits sont
        # vectoriels jusque dans l'atlas d'édition et filtrés pour le mobile.
        self.k=2
        W,H=self.w*self.k,self.h*self.k
        self.U,self.V=np.meshgrid(np.linspace(0,1,W),np.linspace(0,1,H))
        self.press=np.zeros((H,W),'f')
        if base is None and 'press' in part:
            self.press=cv2.resize(part['press'],(W,H),interpolation=cv2.INTER_LINEAR)
            if mirror:self.press=self.press[:,::-1].copy()
        if base is None:
            self.data=cv2.resize(part.get('vector',part['rgb']),(W,H),interpolation=cv2.INTER_CUBIC).astype('f')
            if mirror:self.data=self.data[:,::-1].copy()
        else:
            self.data=np.full((H,W,3),color(base),'f')
        self.scale=np.array([self.w-1,self.h-1])
        self.seed=abs(sum((i+1)*ord(v) for i,v in enumerate(part['name'])))
        self.rng=np.random.default_rng(self.seed)
    def tone(self,s,t):
        self.data[:]=lerp(self.data,color(s),clamp(t)[...,None])
        return self
    def brush(self,force=1.,freq=1.):
        x,y=self.U,self.V
        rng=self.rng
        f=freq*pi
        base=sin(8*f*x+2.42*y+sin(7*y))*.37+cos(4*f*y-2.27*x)*.28+.18*sin(22*f*x-y*1.46)
        noise=gaussian_filter(rng.normal(0,1,x.shape),(.5,2.1))
        base+=noise*.42
        self.data+=force*base[...,None]
        return self
    def path(self,points,c,w=1.,opacity=1.,close=False,curve=False,depth=None):
        pts=np.array(points,dtype=float)
        if curve and len(pts)>2:pts=spline(pts,np.linspace(0,1,1+len(pts)*9))
        # Fixed point coordinates for fine silver seams across small charts.
        poly=np.round(pts*(self.scale*self.k+self.k-1)*16).astype('int32')
        w*=self.k
        pad=4+round(abs(w))
        x0,y0=np.maximum(0,(np.min(poly,axis=0)>>4)-pad)
        x1,y1=np.minimum([self.w*self.k,self.h*self.k],(np.max(poly,axis=0)>>4)+pad)
        if x1<=x0 or y1<=y0:return self
        m=np.zeros((y1-y0,x1-x0),'uint8')
        poly-=np.array([x0*16,y0*16],dtype='int32')
        if w==0:cv2.fillPoly(m,[poly],255,cv2.LINE_AA,4)
        else:cv2.polylines(m,[poly],close,255,max(1,round(w)),cv2.LINE_AA,4)
        buf=self.data[y0:y1,x0:x1]
        mask=(opacity/255.)*m
        buf+=((color(c)-buf)*mask[...,None]).astype('f')
        if depth is None and w>0:
            # Fines rainures dans les coques et couture de montage. Les
            # remplissages et les ombres peintes restent plats par défaut.
            value=np.mean(color(c))
            depth=-.41 if value<53 else -.19 if value<91 else .17
        if depth is not None:
            self.press[y0:y1,x0:x1]+=mask*depth
        return self
    def poly(self,points,c,opacity=1.,border=None,width=1.,depth=None):
        self.path(points,c,0,opacity,depth=depth)
        if border is not None:self.path(points,border,width,opacity,True)
        return self
    def rect(self,x0,y0,x1,y1,c,opacity=1.,border=None,width=1.,bevel=0):
        k=bevel
        j=k*self.w/self.h
        return self.poly([(x0+k,y0),(x1-k,y0),(x1,y0+j),(x1,y1-j),(x1-k,y1),(x0+k,y1),(x0,y1-j),(x0,y0+j)],c,opacity,border,width)
    def oval(self,x,y,rx,ry,c,opacity=1.,border=None,width=1.):
        a=np.linspace(0,2*pi,41)[:-1]
        return self.poly(np.column_stack([x+rx*cos(a),y+ry*sin(a)]),c,opacity,border,width)
    def hatch(self,x,y,count=4,step=(.005,.0),d=(.016,-.016),c=INK,opacity=.39):
        for i in range(count):
            u,v=x+step[0]*i,y+step[1]*i
            s=self.rng.uniform(.4,1.3)
            self.path([(u,v),(u+d[0]*s,v+d[1]*s)],c,1,opacity*self.rng.uniform(.47,1))
        return self
    def sewn(self,pts,distance=4,length=2.2,c=INK,opacity=.52,width=1.):
        pos=np.asarray(pts)*self.scale
        s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(pos,axis=0),axis=-1))]
        for t in np.arange(0,s[-1],distance):
            p=np.column_stack([np.interp([t,t+length],s,x) for x in pos.T])/self.scale
            self.path(p,c,width,opacity,depth=.68)
        return self
    def end(self,grain=1.0,wear=0):
        h,w=self.h,self.w
        if wear>0:
            rng=self.rng
            for _ in range(round(w*h*wear*.00029)):
                x,y=rng.uniform(0,1,2);r=rng.uniform(1,5)
                self.path([(x,y),(x+r*.62/w,y-r/h)],'f4f0e2' if rng.random()>.5 else INK,1,rng.uniform(.035,.18))
        if grain>0:
            self.data+=self.rng.normal(0,grain,(h*self.k,w*self.k,1))
        if self.p['wrap'] and self.w>9:
            self.data[:,0]=self.data[:,-1]=.5*(self.data[:,0]+self.data[:,-1])
        if self.p['wrap'] and self.w>9:
            self.press[:,0]=self.press[:,-1]=.5*(self.press[:,0]+self.press[:,-1])
        self.p['vector']=np.ascontiguousarray(np.clip(self.data[:,::-1] if self.flip else self.data,0,255).astype('uint8'))
        self.p['rgb']=cv2.resize(self.p['vector'],(w,h),interpolation=cv2.INTER_AREA)
        self.p['press']=np.ascontiguousarray(self.press[:,::-1] if self.flip else self.press)
        return self.p

def find(A,name,side=0):
    return next(p for p in A.parts if p['name']==name and (side==0 or side*p['p'][:,0].mean()>0))

def sample_grid(src,m,uv):
    h,w=src['grid']
    q=np.asarray(uv,float)
    u,v=q[...,0],q[...,1]
    if src['wrap']:u=u%1.
    x=clamp(u)*(w-1);y=clamp(v)*(h-1)
    i=np.minimum(x.astype(int),w-2)
    j=np.minimum(y.astype(int),h-2)
    x=x-i;y=y-j
    n=j*w+i
    # The diagonal goes from the upper right to the lower left.
    d=np.maximum(x+y-1,0);d0=1-x-y+d
    def weight(a):return a[...,None]
    return m[n]*weight(d0)+m[n+1]*weight(x-d)+m[n+w]*weight(y-d)+m[n+w+1]*weight(d)
def field_normal(pos):
    return unit(np.cross(np.gradient(pos,axis=0),np.gradient(pos,axis=1)))
def normals(p,power=.88):
    a=p['p'].reshape((*p['grid'],3))
    x=np.gradient(a,axis=1);y=np.gradient(a,axis=0)
    if p['wrap']:x[:,0]=x[:,-1]=.5*(a[:,1]-a[:,-2])
    n=unit(np.cross(y,x)).reshape((-1,3))
    if np.sum(n*p['n'])<0:n*=-1
    p['n']=unit(p['n']*(1-power)+power*n)

class Mount:
    def __init__(self,A,p,flip=False):
        self.A=A;self.p=p;self.flip=flip;self.b=int(p['bones'][0,0])
    def at(self,uv):
        u=np.asarray(uv,dtype=float).copy()
        if self.flip:u[...,0]=1-u[...,0]
        p=self.p
        bones=sample_grid(p,p['bones'],u)
        h,w=p['grid']
        # A bone number is discrete, even when the weight is fractional.
        if not np.all(p['bones'][:,1]==p['bones'][0,1]):
            idx=(np.rint(clamp(u[...,0])*(w-1))+w*np.rint(clamp(u[...,1])*(h-1))).astype(int)
            bones[...,:2]=p['bones'][idx,:2]
        return sample_grid(p,p['p'],u),unit(sample_grid(p,p['n'],u)),bones
    def surface(self,n,coords,z,tint,res=(9,8),mat=.32,line=.32,soft=.19,tex=(3,3),contour=None):
        def work(u,v):
            uv=coords(u,v)
            pts,nrm,bones=self.at(uv)
            d=z(u,v) if callable(z) else z
            pos=pts+nrm*(np.asarray(d)*.001)[...,None]
            if contour is not None:pos=contour(pos,nrm,u,v)
            return pos,nrm,bones
        def grid(u,v):return work(u,v)[0],u
        p=self.A.surface(n,self.b,grid,tint,tex,res,mat,0.,line)
        v,u=np.moveaxis(p['uv'].reshape((*p['grid'],2)),-1,0)[::-1]
        pos,nrm,bones=work(u,v)
        dirs=field_normal(pos)
        if (dirs*nrm).sum()<0:
            p['tri']=p['tri'][:,::-1].copy()
            dirs*=-1
        p['n']=unit(lerp(dirs,nrm,soft)).reshape(-1,3)
        p['bones'][:,:3]=bones.reshape((-1,4))[:,:3]
        return p
    def relief(self,n,left,right,c,depth=4,base=-.68,res=(8,8),mat=.4,line=.39,soft=.26,ridge=.84,bevel=None,curve=False,contour=None):
        L=np.array(left,dtype=float);R=np.array(right,dtype=float)
        def edge(p,v):
            if curve:return spline(p,v)
            return np.stack([np.interp(v,np.linspace(0,1,len(p)),a) for a in p.T],-1)
        def coords(u,v):
            return lerp(edge(L,v),edge(R,v),u[...,None])
        def shape(u,v):
            x,y=bevel or (1.32/res[0],1.29/res[1])
            e=np.minimum(np.minimum(u,1-u)/x,np.minimum(v,1-v)/y)
            d=depth(u,v) if callable(depth) else depth
            return lerp(base,d+ridge*sin(u*pi)*sin(v*pi),smooth(e))
        patch=self.surface(n,coords,shape,c,res,mat,line,soft,contour=contour)
        x,y=patch['uv'].T
        grid=coords(x,y)
        if self.flip:grid[...,0]=1-grid[...,0]
        patch['lining']=(self.p,grid)
        return patch
    def tab(self,n,u0,v0,u1,v1,c,**kw):
        return self.relief(n,[(u0,v0),(u0,v1)],[(u1,v0),(u1,v1)],c,**kw)
    def seam(self,n,points,c,r=1.3,offset=1,steps=14,mat=.25,line=.24,curve=True,sides=5):
        e=np.linspace(0,1,steps+1)
        if curve:uv=spline(points,e)
        else:uv=np.stack([np.interp(e,np.linspace(0,1,len(points)),x) for x in np.asarray(points).T],-1)
        path,normal,bones=self.at(uv)
        chain=(path+normal*(offset*.001))*[1,-1,1]
        if np.min(np.linalg.norm(np.diff(chain,axis=0),axis=1))<.000015:return
        p=self.A.tube(n,self.b,chain,r*.001,c,mat,sides,steps,line)
        p['p'][:,1]*=-1;p['n'][:,1]*=-1
        # Le passepoil suit la longueur de sa courbe. Seuls les poids sont
        # continus. L'identifiant de l'os est celui du point le plus proche.
        l=np.r_[0,np.cumsum(np.linalg.norm(np.diff(chain,axis=0),axis=1))]
        t=l/l[-1]
        nearest=np.searchsorted((t[:-1]+t[1:])*.5,e)
        ap=bones[nearest].copy()
        ap[:,2]=np.interp(e,t,bones[:,2])
        p['bones'][:,:3]=np.repeat(ap[:,:3],sides+1,axis=0)
        return p
    def stud(self,n,uv,r,c,h=2.6,offset=.9,segs=12,mat=.58,line=.39):
        pos,normal,bones=self.at(uv)
        return stud(self.A,n,self.b,pos+normal*offset*.001,normal,r,c,h,segs,mat,line,bones)
def stud(A,n,b,center,normal,r,c,h=2.6,segs=12,mat=.58,line=.39,bones=None):
    """Pastille sertie avec chant biseauté et normales séparées sur la face."""
    axis=unit(np.asarray(normal,float))
    x=unit(np.cross(axis,np.eye(3)[np.argmin(abs(axis))]))
    y=np.cross(axis,x)
    def work(u,v):
        t=2*pi*u
        d=remap(v,(0,.9),(1/3,1),(2/3,.88),(1,.54))*r*.001
        z=remap(v,(0,-.52),(1/3,.714),(2/3,.98),(1,1.05))*h*.001
        return np.asarray(center)+(x*sin(t)[...,None]+y*cos(t)[...,None])*d[...,None]+axis*z[...,None],t
    p=A.surface(n,b,work,c,(3,3),(segs,3),mat,0,line,wrap=True,caps=True)
    t=p['uv'][:,0]*pi*2;v=p['uv'][:,1]
    p['n']=unit((x*sin(t)[:,None]+y*cos(t)[:,None])*(1-smooth(v*1.337))[:,None]+axis*smooth(v*1.6)[:,None])
    v0=p['p'][p['tri'][0]]
    if np.dot(np.cross(v0[1]-v0[0],v0[2]-v0[0]),p['n'][0])<0:p['tri']=p['tri'][:,::-1].copy()
    if bones is not None:p['bones'][:,:3]=bones[:3]
    return p
def strap(A,name,b,points,width=36,thick=8,tint=SHADOW,segments=22,mat=.15,skin=None):
    """Sangle lisse de largeur constante, axe de face imposé à chaque repère.
    Les points sont (x,y,z, nx,ny,nz) en mm. Les normales donnent l'enroulement.
    """
    poly=np.asarray(points,float)
    t=np.r_[0,np.cumsum(np.linalg.norm(np.diff(poly[:,:3],axis=0),axis=-1))]
    curve=CubicSpline(t/t[-1],poly,bc_type='natural')
    def form(u,v):
        sample=curve(v)
        position=sample[...,:3]
        tangent=unit(curve(v,1)[...,:3])
        across=unit(np.cross(sample[...,3:],tangent))
        axis=unit(np.cross(tangent,across))
        dx=remap(u,(0,-.478),(.11,-.5),(.22,-.428),(.78,.428),(.89,.5),(1,.478))
        value=width(v) if callable(width) else width
        depth=remap(u,(0,-.56),(.11,.37),(.22,.51),(.5,.587),(.78,.51),(.89,.37),(1,-.56))
        depth=depth*thick
        p=position+across*(dx*value)[...,None]+axis*depth[...,None]
        return p*.001,u
    p=A.surface(name,b,form,tint,(3,3),(10,segments),mat,.27,.68,skin)
    p['n']*=-1
    t=Ink(p,tint,(89,256)).brush(3.2)
    t.tone('121318',.7*smooth((abs(t.U-.5)-.333)*12))
    t.tone('121318',.23*smooth((sin(t.V*88*pi)-.08)*4))
    t.path([(.218,0),(.218,1)],'77767b',1,.84).path([(.782,0),(.782,1)],'77767b',1,.84)
    t.sewn([(.263,0),(.263,1)],4,2,'8b898a',.78).sewn([(.737,0),(.737,1)],4,2,'8b898a',.78)
    t.end(.99,.48)
    return Mount(A,p)
def buckle(m,n,start,end,ink='59565b',width=1.,depth=1.):
    s=.5-.482*width;e=.5+.482*width
    m.tab(n,s,start,e,end,INK,depth=4*depth,res=(7,5),mat=.32,line=.42)
    p=m.tab(n,s+.03,start+.05*(end-start),e-.03,end-.05*(end-start),ink,depth=7*depth,base=.6,res=(9,7),mat=.56,line=.34,soft=.19)
    i=Ink(p,ink,(78,64))
    i.rect(.24,.215,.76,.785,'17181d',border='111218',bevel=.049)
    i.rect(.31,.24,.68,.76,'2d2b2f',border='67666a',bevel=.024)
    i.path([(.207,.14),(.762,.14),(.813,.21)],'b6b2ac',2,.71)
    i.path([(.156,.764),(.18,.853),(.782,.853)],'221f24',2,.83)
    i.end(.78,1.1)
    return p
def pipe(A,name,b,points,r,c,mat=.25,segs=8,steps=13,line=.4,skin=None):
    """Coordonnées métriques en millimètres et ordre Y vers le haut."""
    p=A.tube(name,b,np.asarray(points)*[.001,-.001,.001],r*.001,c,mat,segs,steps,line,skin=skin)
    p['p'][:,1]*=-1;p['n'][:,1]*=-1
    return p
def barcodes(t,x,y,w,h,paint,opacity=.77,seed=1093):
    rng=np.random.default_rng(seed)
    n=21
    bars=rng.integers(1,5,size=n)
    unit=w/(n*1.3+bars.sum())
    z=x
    for b in bars:
        t.rect(z,y,z+unit*b,y+h,paint,opacity)
        z+=unit*(b+1.3)
    return t
def distress(t,palette,amount=.022):
    # Chip tiny flakes along a printed motif, preserving fibres in its centre.
    v=t.data
    edge=np.clip(np.max(np.abs(cv2.Laplacian(v,cv2.CV_32F)),axis=-1)*.025,0,1)
    rng=t.rng
    plane=gaussian_filter(rng.normal(0,1,edge.shape),(.61,1.3))
    mask=(rng.random(edge.shape)+plane*.19>1.054-amount*(1.+edge*4))
    t.tone(palette,mask*.684)
    return t
def taper(n):return .5+np.power(abs(n-.5)*2,.66)*.5*np.sign(n-.5)
