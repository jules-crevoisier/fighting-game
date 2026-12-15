"""FANGSHIFT · Coupe en mouvement des manches raglan.

Chaque coude est une charnière à un degré de liberté. En plaçant une fois
son axe dans le repère du bras, le même calcul couvre le salut, la garde et
les coups du jeu. Tous les nombres du solveur sont en millimètres réels.
"""
from pathlib import Path
import math, json, gzip, struct, os, sys
import numpy as np
from numba import njit

ROOT=Path(__file__).resolve().parents[2]
TRIAL=os.getenv('FANGSHIFT_TRIAL')=='1'
BASE=ROOT/'output/essayage' if TRIAL else ROOT
SRC=BASE/'output/mesh'
OUT=BASE/'output/manche'
OUT.mkdir(exist_ok=True,parents=True)
S=1.335
UP_LEN=.403
FORE_LEN=.383
STEPS=11
RANGE=150
FLEX=RANGE/(STEPS-1)
def ramp(x):
    x=np.clip(x,0,1)
    return x*x*(3-2*x)
def length(v):
    return np.sqrt(np.maximum(np.einsum('...i,...i->...',v,v),1.e-14))
def unit(v):
    return v/length(v)[...,None]

def read(name):
    v=np.load(SRC/(name+'.npz'))['v']
    desc=json.loads((SRC/(name+'.json')).read_text(encoding='utf-8'))
    b=(BASE/'assets'/(name+'.mesh')).read_bytes()
    bind=np.frombuffer(gzip.decompress(b),'<f4',45,8).reshape((-1,3)).astype(np.float64)
    return v,desc['groups'],bind,struct.unpack('<I',b[-8:-4])[0]

def axis(a,b,d):
    y=unit(a-b)
    x=unit(np.array([y[1],-y[0],0.]))
    return np.stack((x,y*d/(S*length(a-b)),np.cross(x,y)),1)

def rotation(angle):
    u=math.radians(angle)
    c=math.cos(u);s=math.sin(u)
    return np.array([[1.,0.,0.],[0.,c,s],[0.,-s,c]])

def weave(rows,cols):
    ij=np.arange(rows*cols).reshape(rows,cols)
    pairs=[]
    for di,dj,tension in [(0,1,.821),(1,0,.817),(1,1,.577),(1,-1,.577),(0,2,.243),(2,0,.271),(2,2,.155),(2,-2,.155)]:
        a=ij[:rows-di]
        b=np.roll(ij[di:],-dj,axis=1)
        pairs.append(np.column_stack((a.ravel(),b.ravel(),np.full(a.size,tension))))
    return np.concatenate(pairs)

@njit(cache=True)
def settle(current,target,weight,A,B,K,L,cs,sn,rad,loops,pin):
    for epoch in range(loops):
        # Coudre les deux sens en alternance pour éviter une torsion du tube
        # sur le côté de la patte. Le rayon se mesure contre les deux os.
        for j in range(len(A)):
            p=j if epoch%2==0 else len(A)-1-j
            i=A[p];h=B[p]
            w0=weight[i];w1=weight[h]
            if w0+w1<1.e-7: continue
            x=current[h,0]-current[i,0]
            y=current[h,1]-current[i,1]
            z=current[h,2]-current[i,2]
            d=math.sqrt(max(1.e-10,x*x+y*y+z*z))
            s=K[p]*(1-L[p]/d)/(w0+w1)
            current[i,0]+=w0*x*s;current[i,1]+=w0*y*s;current[i,2]+=w0*z*s
            current[h,0]-=w1*x*s;current[h,1]-=w1*y*s;current[h,2]-=w1*z*s
        for i in range(len(current)):
            w=weight[i]
            if w<1.e-8:continue
            u=min(1.,pin+.12*(1.-w))
            x=current[i,0]*(1.-u)+target[i,0]*u
            y=current[i,1]*(1.-u)+target[i,1]*u
            z=current[i,2]*(1.-u)+target[i,2]*u
            for b in range(2):
                v0,v1=(1.,0.) if b==0 else (-cs,sn)
                distance=max(0.,v0*y+v1*z)
                d0=y-v0*distance;d1=z-v1*distance
                r=math.sqrt(max(1.e-9,x*x+d0*d0+d1*d1))
                if r<rad:
                    k=(rad/r-1.)*.812*w
                    x+=k*x;y+=k*d0;z+=k*d1
            # Là où l'intérieur du coude touche à la fois l'avant-bras
            # et le biceps, une seconde projection verticale annulerait
            # la première. Le tissu s'écarte transversalement de l'axe.
            if cs<-.18 and y>0. and -cs*y+sn*z>0.:
                a=min(abs(z),abs(sn*y+cs*z))
                risk=rad*rad-a*a
                if x*x<risk:
                    x+=(math.copysign(math.sqrt(risk),x)-x)*w*.77
            current[i,0]=x;current[i,1]=y;current[i,2]=z
    return current

class Sleeve:
    def __init__(self,id,data,side):
        self.id=id
        v,parts,b,sig=data
        self.sign=side
        self.bone=bone=9 if side==1 else 3
        name='Manche • gauche' if side>0 else 'Manche • droite'
        _,i,n,_=next(item for item in parts if item[0]==name)
        self.start=i
        self.cols=43;self.rows=39
        assert n==(self.cols+1)*self.rows
        self.original=cloth=v[i:i+n].reshape((self.rows,self.cols+1,-1))[:,:-1].copy().reshape((-1,v.shape[1]))
        coords=np.rint(cloth[:,:3].astype('d')*9500.)/9.5-b[bone+1]*1000.
        self.upper=axis(b[bone],b[bone+1],UP_LEN)
        self.lower=axis(b[bone+1],b[bone+2],FORE_LEN)
        self.p=coords@self.upper
        self.q=coords@self.lower
        self.w=np.where(cloth[:,9]==bone+1,np.rint(cloth[:,10])/255.,0.)[:,None]
        self.rad=53 if id=='smog' else 49
        r=np.arange(len(coords))//self.cols
        self.freedom=ramp((r-12)/4.)*ramp((29-r)/4.)
        pairs=weave(self.rows,self.cols)
        self.a,self.b=pairs[:,:2].astype(int).T
        self.k=pairs[:,2]
        self.l=length(self.edges(self.linear(1.)))
    def linear(self,angle):
        return (1.-self.w)*self.p+self.w*(self.q@rotation(angle).T)
    def edges(self,x):
        return x[self.a]-x[self.b]
    def distance(self,x,u):
        y=x@rotation(u)
        upper=np.hypot(np.hypot(x[:,0],x[:,2]),np.minimum(0.,x[:,1]))
        lower=np.hypot(np.hypot(y[:,0],y[:,2]),np.maximum(0.,y[:,1]))
        return np.minimum(upper,lower)
    def score(self,x,angle):
        radius=self.distance(x,angle)[self.freedom>.3]
        ep=length(self.edges(x))/np.maximum(.3,self.l)
        ep=ep[((self.freedom[self.a]+self.freedom[self.b])>.4)&(self.k>.5)]
        return np.array([np.mean(radius<45)*100,np.percentile(radius,5),np.mean(ep<.622)*100,np.mean(ep>1.55)*100,np.percentile(ep,98)])
    def simulate(self):
        old=self.linear(0)
        x=old.copy()
        # La pose bras tendu du solveur ne coïncide pas avec les os
        # légèrement fléchis du patron. La poser elle aussi sur le bras.
        x=settle(x,old,self.freedom,self.a,self.b,self.k,self.l,1.,0.,self.rad,86,.034)
        delta=[x-old]
        for idx in range(1,(STEPS-1)*6+1):
            angle=idx*FLEX/6
            a=math.radians(angle)
            target=self.linear(angle)
            x+=target-old
            x=settle(x,target,self.freedom,self.a,self.b,self.k,self.l,math.cos(a),math.sin(a),self.rad,24,.009)
            if idx%6==0:
                x=settle(x,target,self.freedom,self.a,self.b,self.k,self.l,math.cos(a),math.sin(a),self.rad,32,.009)
                shift=x-target
                delta.append(shift)
            old=target
        return np.array(delta)

def audit(arm,y):
    print(arm.id,arm.sign,' <45 mm (%) • rayon p05 • écrasement (%) • étirement (%) • L/L0 p98')
    for row in [2,4,6,8,10]:
        u=row*FLEX
        base=arm.linear(u)
        target=base+y[row]
        print('%3d°'%u,
          '   '.join('%5.2f → %5.2f'%(a,b) for a,b in zip(arm.score(base,u),arm.score(target,u))),
          'max %.1f mm'%length(y[row]).max())

# Chaque colonne de la table est un sommet d'une manche ou d'un élément
# rapporté. La couche inférieure restitue la variation des normales lissées.
# Les deux tableaux sont dans le repère du bras au repos, avant armature.
def grids(m,x):
    return x.reshape(m.rows,m.cols,-1)
def unroll(m,x):
    a=grids(m,x)
    return np.concatenate([a,a[:,:1]],1).reshape(-1,a.shape[-1])

def normals(m,x):
    g=grids(m,x)
    u=np.roll(g,-1,1)-np.roll(g,1,1)
    v=np.gradient(g,axis=0)
    n=unit(np.cross(u,v))
    n=(n+.25*(np.roll(n,1,1)+np.roll(n,-1,1)))/1.50
    n[1:-1]+=.224*(n[2:]+n[:-2])
    return unit(n.reshape((-1,3)))

def sewing(m,data):
    import igl
    v,parts,_,_=data
    extra=[]
    for name,i,n,_ in parts:
        if not (name.startswith('Passepoil • Manche •') or name=='Manche • patte'):continue
        if not np.all(v[i:i+n,8]==m.bone):continue
        extra.extend(range(i,i+n))
    extra=np.array(extra)
    # Trouver le triangle porteur au repos. Les coutures se déplacent avec les
    # plis voisins, même lorsque le bras est à la limite du mouvement.
    p=np.arange(m.cols*m.rows).reshape((m.rows,m.cols))
    a=p[:-1].ravel();b=np.roll(p,-1,1)[:-1].ravel()
    f=np.concatenate([np.stack((a,b,a+m.cols),1),np.stack((b,b+m.cols,a+m.cols),1)]).astype('i4')
    r=m.original[:,:3].astype('d')
    d,face,point=igl.point_mesh_squared_distance(v[extra,:3].astype('d'),r,f)
    tri=f[face]
    a,b,c=r[tri].transpose((1,0,2))
    w=igl.barycentric_coordinates(point,a,b,c)
    return extra,tri,w

def tripod(x,tri):
    a,b,c=x[tri].transpose((1,0,2))
    t=unit(b-a)
    n=unit(np.cross(t,c-a))
    return np.stack((t,np.cross(n,t),n),2)

def seam_transfer(m,data,extra,tri,w):
    # Chaque décalage d'un bourrelet par rapport à son triangle porteur
    # subit la rotation du triangle, même à l'intérieur d'un pli très fermé.
    # Les ressorts pilotent déjà le drap. Le passepoil n'ajoute pas de masse.
    v=data[0][extra]
    center=data[2][m.bone+1]*1000.
    local=np.rint(v[:,:3].astype('d')*9500.)/9.5-center
    code=np.where(v[:,9]==m.bone+1,np.rint(v[:,10])/255.,0.)[:,None]
    p,q=local@m.upper,local@m.lower
    pn,qn=v[:,3:6]@m.upper,v[:,3:6]@m.lower
    frame=tripod(m.p,tri)
    project=lambda cloth:np.sum(cloth[tri]*w[:,:,None],axis=1)
    view=lambda a,r:np.einsum('ij,ijk->ik',a,r)
    off=view(p-project(m.p),frame)
    n=view(pn,frame)
    y=(tri//m.cols*w).sum(1)
    take=(ramp((y-10.)/2.)*ramp((32.-y)/2.))[:,None]
    def pose(current,angle):
        R=rotation(angle).T
        base=(1.-code)*p+code*(q@R)
        normal=(1.-code)*pn+code*(qn@R)
        place=tripod(current,tri).swapaxes(1,2)
        return (take*(project(current)+view(off,place)-base),
                take*(view(n,place)-normal))
    return pose

def bundle(m,data,delta):
    Q=m.original[:,3:6]
    Q0=Q@m.upper
    Q1=Q@m.lower
    direction=normals(m,m.linear(1.))
    orient=np.sign(np.sum(direction*Q0,1))
    # Les rares replis retournés ne décident pas du sens du tube entier.
    sense=1 if np.median(orient)>0 else -1
    correct=[]
    extra,tri,w=sewing(m,data)
    transfer=seam_transfer(m,data,extra,tri,w)
    inv=np.linalg.inv(m.upper)
    for i,shift in enumerate(delta):
        angle=i*FLEX
        base=m.linear(angle)
        normal=(1.-m.w)*Q0+m.w*(Q1@rotation(angle).T)
        body=normals(m,base+shift)*sense
        # Préserver les normales d'édition aux extrémités et lors des
        # faibles flexions, sans laisser l'ombre du pli précédent.
        visibility=np.sqrt(m.freedom)*(.43+.41*ramp(angle/60.))
        dn=(body*length(normal)[:,None]-normal)*visibility[:,None]
        aux,aux_n=transfer(base+shift,angle)
        pos=np.concatenate([unroll(m,shift),aux])@inv
        nor=np.concatenate([unroll(m,dn),aux_n])@inv
        correct.append(np.concatenate([pos,nor],1))
    correct=np.stack(correct)
    active=(np.max(abs(correct[:,:,:3]),axis=(0,2))>.65)
    id=np.concatenate([np.arange(m.start,m.start+(m.cols+1)*m.rows),extra])
    assert np.all(data[0][id[active],8]==m.bone)
    return id[active],correct[:,active]

def pack(id,data,blocks):
    ids=np.concatenate([r[0] for r in blocks])
    q=np.concatenate([r[1] for r in blocks],1)
    order=np.argsort(ids)
    ids=ids[order]
    q=q[:,order]
    assert np.all(np.diff(ids)>0) and np.max(ids)<65535 and np.max(ids)>=0
    assert np.all(np.isfinite(q))
    factor=max(1.,np.ceil(np.max(abs(q[:,:,:3]))*100./126.)*.01)
    width=len(ids)
    assert width<=2048
    block=np.concatenate([q[:,:,:3]/factor,q[:,:,3:]*56.],0)
    block=np.clip(128+np.rint(block),0,255).astype('u1')
    header=struct.pack('<4I2f',1,data[3],width,STEPS,factor,math.radians(RANGE))
    payload=header+ids.astype('<u2').tobytes()+block.tobytes()
    binary=gzip.compress(payload,compresslevel=9,mtime=0)
    dest=BASE/'assets' if '--install' in sys.argv else OUT
    dest.mkdir(exist_ok=True,parents=True)
    (dest/(id+'.sleeve')).write_bytes(binary)
    print(id,width,'sommets à',STEPS,'angles, pas',factor,'mm,',len(binary),'octets')

def main(id):
    data=read(id)
    blocks=[]
    for side in (-1,1):
        m=Sleeve(id,data,side)
        delta=m.simulate()
        audit(m,delta)
        blocks.append(bundle(m,data,delta))
        np.savez(OUT/(id+str(side)+'.npz'),delta=delta)
    pack(id,data,blocks)

if __name__=='__main__':
    for name in ('smog','echo'):
        if name in sys.argv or not {'smog','echo'}.intersection(sys.argv):main(name)
