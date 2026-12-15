"""FANGSHIFT • Patronage, peinture UV et rig.
Les points de contrôle sont en pixels dans le repère des planches, x depuis
le milieu, y vers le bas et z vers le spectateur. Les cartes dépliées sont
calculées en préproduction. Aucun panneau orienté vers la caméra en jeu.
"""
from pathlib import Path
import numpy as np
from scipy.interpolate import CubicSpline, PchipInterpolator
from scipy.ndimage import gaussian_filter1d
import cv2, math, sys, json, struct, gzip, os
from PIL import Image
BASE=Path(__file__).resolve().parents[2]
ART=BASE/'art'
# Les essais de coupe ne touchent ni les modèles de validation ni les exports.
RUN=Path(os.environ.get('FANGSHIFT_RUN', BASE/'output'/'essayage')).resolve() if os.environ.get('FANGSHIFT_TRIAL')=='1' else BASE
OUT=RUN/'assets'
CACHE=RUN/'output'/'mesh'
OUT.mkdir(exist_ok=True);CACHE.mkdir(parents=True,exist_ok=True)
pi=np.pi
sin,cos=np.sin,np.cos
def clamp(x): return np.clip(x,0,1)
def smooth(x):
    x=clamp(x)
    return x*x*(3-2*x)
def color(x):
    if isinstance(x,str):return np.array([int(x[j:j+2],16) for j in (0,2,4)],float)
    return np.array(x,float)
def lerp(a,b,t):return a+(b-a)*t
def unit(a):return a/np.maximum(np.linalg.norm(a,axis=-1,keepdims=True),1e-8)
def remap(x,*pairs):return np.interp(x,*zip(*pairs))
def power(x,q):return np.sign(x)*np.abs(x)**q
def spline(points,u):
    return PchipInterpolator(np.linspace(0,1,len(points)),np.array(points,dtype=float))(u)
def field(v,centers):
    out=np.zeros_like(v)
    for c,w,a in centers: out+=a*np.exp(-((v-c)/w)**2)
    return out
names=['pelvis','spine','head','upper.L','lower.L','palm.L','femur.L','shin.L','feet.L','upper.R','lower.R','palm.R','femur.R','shin.R','feet.R']
def bone(s,n):return n+(6 if s>0 else 0)
class Studio:
 def __init__(self,id,foot,height,anchors):
    self.id=id
    self.foot=foot;self.ratio=height/foot
    self.parts=[];self.anchors=anchors
 def loft(self,name,b,rows,paint,tex=(190,200),res=(28,15),square=1,sculpt=None,mat=.15,crease=.14,arc=(-pi,pi),caps=True,outline=.72,skin=None):
    """y,x,z,demi-largeur,profondeur,pentes XY et ZY,biais,torsion,superellipse"""
    rows=np.array([list(r)+[0]*(10-len(r)) for r in rows],float)
    rows[:,9]=np.where(rows[:,9]<.01,square,rows[:,9])
    l=np.linalg.norm(np.diff(rows[:,:5],axis=0),axis=1)
    t=np.concatenate(([0.],np.cumsum(np.maximum(l,2)**.76)))
    fun=PchipInterpolator(t/t[-1],rows)
    def surface(u,v):
        q=np.moveaxis(fun(v[:,0:1]),-1,0)
        y,x,z,w,d,xpitch,zpitch,sv,tw,k=q
        ang=arc[0]+u*(arc[1]-arc[0])
        a=ang+tw
        s=power(sin(a),k);c=power(cos(a),k)
        if sculpt is not None:dr,dy=sculpt(a,v,y)
        else:dr,dy=0,0
        xyz=np.stack([x+s*(w+dr),y+xpitch*s+zpitch*c+sv*sin(2*a)+dy,z+c*(d+dr)],-1)
        return xyz,ang
    return self.surface(name,b,surface,paint,tex,res,mat,crease,outline,skin,wrap=arc==(-pi,pi),caps=caps)
 def surface(self,name,b,surface,paint,tex,res,mat=.12,crease=.08,outline=.72,skin=None,wrap=False,caps=False,inside=False):
    nx,ny=res
    u,v=np.meshgrid(np.linspace(0,1,nx+1),np.linspace(0,1,ny+1))
    pos,ang=surface(u,v)
    du=np.gradient(pos,axis=1);dv=np.gradient(pos,axis=0)
    if wrap:du[:,0]=du[:,-1]=(pos[:,1]-pos[:,-2])*.5
    normal=unit(np.cross(du,dv))
    if inside:normal*=-1
    if crease>0:
        blur=gaussian_filter1d(gaussian_filter1d(normal,.79,axis=0),.82,axis=1)
        normal=unit(lerp(normal,blur,crease))
    if wrap:normal[:,0]=normal[:,-1]=unit(normal[:,0]+normal[:,-1])
    tri=[]
    for i in range(ny):
        for j in range(nx):
            k=i*(nx+1)+j
            tri.extend([(k,k+nx+1,k+1),(k+1,k+nx+1,k+nx+2)])
    if caps:
        for i in range(1,nx-1):
            t=ny*(nx+1)
            tri.extend([(0,i,i+1),(t,t+i+1,t+i)])
    if inside:tri=[(a,c,b) for a,b,c in tri]
    vector=None
    if callable(paint):
        h,w=tex[1],tex[0]
        if self.id=='oni' and w*h>=850:
            W,H=w*2,h*2
            uu,vv=np.meshgrid(np.linspace(0,1,W),np.linspace(0,1,H))
            xyz,theta=surface(uu,vv)
            vector=np.clip(paint(xyz,theta,vv),0,255).astype('u1')
            if wrap:vector[:,0]=vector[:,-1]=.5*(vector[:,0].astype('f')+vector[:,-1])
        uu,vv=np.meshgrid(np.linspace(0,1,w),np.linspace(0,1,h))
        xyz,theta=surface(uu,vv)
        rgb=paint(xyz,theta,vv)
    else:
        h=w=3
        rgb=np.broadcast_to(color(paint),(h,w,3))
    if wrap and w>6:
        m=(rgb[:,0]+rgb[:,-1])*.5
        rgb[:,0]=rgb[:,-1]=m
    material=mat(pos,ang,v) if callable(mat) else np.full(u.shape,mat)
    detail=np.full_like(u,outline)
    if skin is None:bone2=b;weights=np.zeros_like(u)
    else:bone2,weights=skin(pos,ang,v)
    bones=np.stack([np.broadcast_to(b,u.shape),np.broadcast_to(bone2,u.shape),clamp(weights)*255,clamp(material)*255],-1)
    chart=np.stack((u,v),-1)
    part=dict(name=name,grid=u.shape,wrap=wrap,p=pos.reshape(-1,3),n=normal.reshape(-1,3),uv=chart.reshape(-1,2),bones=bones.reshape(-1,4),tri=np.array(tri),line=detail.reshape(-1),rgb=np.clip(rgb,0,255).astype('uint8'))
    if vector is not None:part['vector']=vector
    self.parts.append(part)
    return part
 def tube(self,name,b,points,r,paint,mat=.23,segs=8,steps=None,outline=.44,tex=(32,96),skin=None):
    poly=np.asarray(points,float)
    t=np.concatenate(([0.],np.cumsum(np.linalg.norm(np.diff(poly,axis=0),axis=1))))
    fun=CubicSpline(t/t[-1],poly,bc_type='natural')
    dy=unit(fun(np.linspace(0,1,120),1))
    helper=np.eye(3)[np.argmin(np.max(abs(dy),axis=0))]
    axes=[unit(np.cross(dy[0],helper))]
    for m in dy[1:]:axes.append(unit(axes[-1]-np.dot(axes[-1],m)*m))
    af=CubicSpline(np.linspace(0,1,len(axes)),axes)
    def surface(u,v):
        p=fun(v[:,0:1])
        a=af(v[:,0:1]);d=unit(fun(v[:,0:1],1))
        ang=(u-.5)*pi*2
        radius=r(v) if callable(r) else np.full_like(u,r)
        normal=a*cos(ang)[...,None]+np.cross(d,a)*sin(ang)[...,None]
        return p+normal*radius[...,None],ang
    return self.surface(name,b,surface,paint,tex,(segs,steps or max(4,len(points)*4)),mat,.12,outline,skin,wrap=True,caps=True)
 def cap(self,name,b,origin,direction,length,r,paint,mat=.68,segs=16,outline=.57):
    ori=np.array(origin,float)
    d=unit(np.array(direction,float))*length
    return self.tube(name,b,[ori,ori+d],lambda t:r*(1-.12*(1-smooth(np.minimum(t,1-t)*9))),paint,mat,segs,5,outline,(128,52))
 def save(self):
    from fit import tailor
    from surfacing import finish
    anchor=tailor(self)
    gutter=5
    from sizing import cut
    size=2048
    coverage=cut(self.parts,size,gutter)
    atlas=np.full((size,size,4),[22,22,22,173],'uint8')
    details={**coverage,**finish(self,atlas)}
    data=[];idx=[];groups=[]
    count=0
    for p in self.parts:
        x,y=p['corner'];rgb=p['rgb'];h,w=rgb.shape[:2]
        uv=(p['uv']*(w-1,h-1)+[x+gutter+.5,y+gutter+.5])/size
        block=np.column_stack((p['p'],p['n'],uv,p['bones'],p['line']))
        if np.max(np.abs(p['bones'][:,:2]-np.rint(p['bones'][:,:2])))>1.e-6:
            raise ValueError(f"Indice d'os interpolé dans {self.id}/{p['name']}")
        face=p['tri']
        # A UV fan may close on its first point, leaving the last one unreferenced.
        used=np.zeros(len(block),bool)
        used[face]=True
        if not np.all(used):
            face=(np.cumsum(used)-1)[face]
            block=block[used]
        n=len(block)
        data.append(block)
        idx.append(face+count)
        groups.append([p['name'],count,n,len(p['tri'])])
        count+=n
    data=np.vstack(data)
    if not np.all(np.isfinite(data)):raise ValueError('Sommets non finis')
    if not 0<len(data)<65536:raise ValueError('Capacité des indices uint16 dépassée')
    # Les accessoires sont eux aussi en mètres. Contrôler avant la conversion
    # en int16 pour ne jamais renvoyer en scène un objet déplacé par débordement.
    lo,hi=data[:,:3].min(0),data[:,:3].max(0)
    if np.any(lo<[-.9,-.00015,-.65]) or np.any(hi>[.9,2.1,.65]):
        raise ValueError(f'Hors gabarit {self.id}, bornes {lo} à {hi}')
    if not (0<=data[:,8:10].min() and data[:,8:10].max()<len(names)):
        raise ValueError('Pilote de déformation absent')
    if np.any(data[:,10:12]<0) or np.any(data[:,10:12]>255.001):
        raise ValueError('Poids ou métallisation hors plage')
    idx=np.vstack(idx)
    if idx.min()<0 or idx.max()>=len(data):raise ValueError('Indice absent')
    # Les signes inversés ne sont utilisés qu'en duel avec racine négative.
    # Leurs coordonnées restent indépendantes du patron maître de Blender.
    print_box=details.pop('printBox')
    if self.id=='kiba' or print_box:
        import insignia
        stamp=({'insignia':insignia.needle(self,groups)} if self.id=='kiba'
               else {'printBox':print_box})
        (CACHE/(self.id+'.print.json')).write_text(json.dumps(stamp),encoding='utf8')
    info={**details,'joints':names,'bind':anchor.tolist(),'groups':groups,'size':size,'v':len(data),'f':len(idx)}
    (CACHE/(self.id+'.json')).write_text(json.dumps(info,ensure_ascii=False),encoding='utf8')
    np.savez(CACHE/(self.id+'.npz'),v=data,f=idx)
    from shape import extra
    extra(self.id,data,groups,anchor)
    assert len(data)<65536
    payload=struct.pack('<2I',len(data),idx.size)+anchor.astype('<f4').tobytes()
    for pack in [(data[:,:3]*9500).round().astype('<i2'),(data[:,3:6]*127).round().astype('i1'),(data[:,6:8]*65535).round().astype('<u2'),data[:,8:12].round().astype('u1'),(data[:,12]*100).astype('u1'),idx.astype('<u2')]:
        payload+=pack.tobytes()
    (OUT/(self.id+'.mesh')).write_bytes(gzip.compress(payload,compresslevel=5,mtime=0))
    Image.fromarray(atlas).save(OUT/(self.id+'.webp'),quality=96,method=4,exact=True)
    print(self.id,size,len(data),'vertices',len(idx),'triangles',len(self.parts),'charts')
