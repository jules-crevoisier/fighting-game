from loom import *
from functools import partial
DARK='14141b';STEEL='655f64';BLACK='090a0d';STONE='35353b'
def correct(rgb,maxval=225,replacement='25242a',limit=24):
    grey=np.min(rgb,axis=-1,keepdims=True)
    return lerp(rgb,color(replacement),smooth((grey-maxval)/limit))
def pivot(b,y,w):
    return lambda p,a,v:(b,smooth(.5+(p[...,1]-y)/w))
def radial(t,n=.68):return np.sign(t)*abs(t)**n
def cowl(A,pattern,material,paint,lining='15151b',colorline='141316',res=(46,29),tex=(672,368)):
    # Top, opening centre, full front hem, back. The curved lip is separate from the lining.
    def hood(u,v):
        ax=spline(pattern,v[:,0:1])
        y,w,d,z,gap,lip,hollow,seam=np.moveaxis(ax,-1,0)
        t=u*2-1
        a=pi+t*(pi-gap)
        fold=np.sin(3*a+v*5)*np.sin(pi*v)
        f=field(v+.069*sin(2*a),[(.779,.029,-4),(.85,.026,3),(.905,.023,-3)])
        dr=fold*1.52+f*(.5-.5*cos(a))
        x=(w+dr)*sin(a)
        z=z+(d+dr)*cos(a)+hollow*np.power(abs(t),4)
        y=y+lip*np.power(abs(t),4)+seam*abs(sin(a))*sin(3*a+2)+1.4*fold
        return np.stack((x,y,z),-1),a
    A.surface('Capuche • sergé',2,hood,paint,tex,res,material,.45,.79)
    def inner(u,v):
        p,a=hood(u,v)
        p[...,0]*=.924;p[...,2]=p[...,2]*.924;p[...,1]+=np.where(v<.7,2.1,-.28)
        return p,a
    A.surface('Capuche • doublure',2,inner,lining,(0,0),(26,16),.075,.63,.36,inside=True)
    for s in (-1,1):
        vv=np.linspace(.232,1,25)[:,None]
        pp=hood(np.full_like(vv,(s+1)*.5),vv)[0][:,0,:].copy()
        pp[:,2]+=.36
        A.tube('Capuche • passepoil',2,pp,.81,colorline,.18,6,36,.19)
    vv=np.linspace(.04,.88,15)[:,None]
    pp=hood(np.full_like(vv,.5),vv)[0][:,0,:]
    A.tube('Capuche • couture dorsale',2,pp,.45,lining,.19,5,21,.11)
def fingers(A,s,wr,mech=False,led=None):
    """Segmented glove with three phalanges. Closing is driven by posed joint matrices."""
    x,y,z=wr
    b=bone(s,5);th=bone(s,4)
    paint='b5b3b0' if mech else '26252b'
    A.loft('Main • paume',b,[(y-8,x,z,12,10),(y+5,x+s*1,z,15.2,12.7),(y+19,x+s*3,z+1,19,15),(y+31,x+s*2,z+2,18,14),(y+35,x+2*s,z+1,13,11)],'1c1c22',res=(16,9),square=.66,mat=.34,skin=pivot(th,y+3,-14))
    for j in range(4):
        dz=(j-1.5)*7.94
        scale=[.93,1,.995,.86][j]
        xx=x+s*(4+dz*.56)
        pts=np.array([(xx,y+22,z+dz),(xx+s*(3+dz*.212),y+34,z+dz*.882),(xx+s*(1+dz*.255),y+34+12*scale,z+dz*.869),(xx-s*(3-dz*.28),y+34+22*scale,z+dz*.781),(xx-s*(8-dz*.31),y+33+31*scale,z+dz*.76)])
        def radius(v):return 4.86*(1-.184*v)*(1-.13*np.cos(v*pi*6)**6)
        def glove(p,a,v):
            tint=lerp(color(DARK),color(paint),smooth(.86+np.sin(a)*.55)[...,None])
            if mech:tint=lerp(color(DARK),tint,smooth((abs(sin(v*pi*3))-.25)/.27)[...,None])
            return tint
        A.tube('Doigt '+str(j+1),b,pts,radius,glove,.48,8,15,.41,(32,88))
        if led:A.cap('Diode',b,(x+18*s,y+24,z+dz),(s,0,0),2,1.91,led,.05,7,.13)
    A.tube('Pouce',b,[(x,y+10,z+9),(x-s*4,y+18,z+18),(x-s*9,y+29,z+19),(x-s*12,y+36,z+16)],lambda v:6.7-2.8*v,paint,.47,8,12,.44)
    A.loft('Gantelet',b,[(y+2,x+11*s,z,3.8,9),(y+10,x+14*s,z,4.4,14),(y+21,x+16*s,z,3.4,12)],paint,res=(12,5),mat=.54,outline=.39)
def folds(a,v,y):
    # deliberately placed opposing folds around the knee
    d=field(v+.037*sin(a*2.7+.3),[(.49,.031,-3),(.58,.035,3),(.7,.031,-4.5),(.749,.033,2.4),(.845,.032,-4)])
    return (d+(sin(6*a+3*v)+sin(a*4-1))*(1.9+.3*cos(v*5)))*sin(v*pi),sin(3*a)*2.5*sin(v*pi)
def pants(A,s,rows,paint,tex=(338,300)):
    A.loft('Sarouel • plis',bone(s,6),[(y,s*x,z,w,d,*p) for y,x,z,w,d,*p in rows],paint,tex=tex,res=(30,27),square=.89,sculpt=folds,crease=.34,skin=pivot(0,rows[0][0]+24,-65))
def harness(A,name,points,width,depth,paint,b=1,skin=None):
    poly=np.asarray(points,float)
    fun=CubicSpline(np.linspace(0,1,len(points)),poly)
    def surf(u,v):
        p=fun(v)
        q=fun(v,1)
        n=unit(np.stack([q[...,1],-q[...,0],v*0],-1))
        a=u*2*pi-pi
        p+=n*(width*.5*power(sin(a),.35))[...,None]
        p[...,2]+=depth*power(cos(a),.47)
        return p,a
    return A.surface(name,b,surf,paint,(132,350),(14,22),.28,.24,.54,skin,wrap=True,caps=True)
def flap(A,name,b,points,w,d,paint,skin=None,res=(16,9),tex=(144,144),mat=.32):
    return A.loft(name,b,[(y,x,z,w*j,d*j) for y,x,z,j in points],paint,tex,res,.3,mat=mat,skin=skin,outline=.64)
