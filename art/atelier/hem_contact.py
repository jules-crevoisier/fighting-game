"""FANGSHIFT • contacts continus d'une nappe de tissu avec les jambes.

Un test effectué aux seuls sommets laisse la rotule passer au travers d'un
grand triangle dont les trois coins se trouvent déjà hors de la jambe. Ici
le point porté par la face mobile se déplace avec des poids barycentriques.
Les distances suivent l'unité de l'armature du jeu.
"""
from numba import njit
import math
import numpy as np

def panels(sheet):
    if sheet.item.id!='smog':
        return np.empty((0,3),'i4')
    g=sheet.map
    a=g[:-1,:-1].ravel()
    b=g[1:,:-1].ravel()
    cells=np.vstack([np.stack([a,b,a+1],1),np.stack([a+1,b,b+1],1)])
    return np.ascontiguousarray(cells[sheet.weight[cells].min(1)>.46],dtype='i4')

@njit(cache=True)
def knee_sleeve(joints,padding=0.):
    # Sections du quadriceps, rotule, mollet. Les volumes se recouvrent
    # pour ménager une aisance même sur la zone entre deux sections.
    cloud=np.empty((38,4))
    k=0
    for leg in range(2):
        j=6+leg*6
        for t in range(19):
            start=j if t<=10 else j+1
            q=t*.1 if start==j else (t-10)*.125
            for c in range(3):
                cloud[k,c]=(1.-q)*joints[start,c]+q*joints[start+1,c]
            if t<=10:
                cloud[k,3]=.137-.035*min(1.,max(0.,(q-.4)/.55))
            else:
                cloud[k,3]=.102-.011*min(1.,max(0.,(q-.45)/.55))
            cloud[k,3]+=padding
            k+=1
    return cloud

@njit(cache=True)
def closest(ax,ay,az,bx,by,bz,cx,cy,cz):
    # Coordonnées des trois régions de sommet, des trois arêtes, puis
    # de l'intérieur du triangle. L'origine est le centre de la rotule.
    ux=bx-ax;uy=by-ay;uz=bz-az
    vx=cx-ax;vy=cy-ay;vz=cz-az
    d1=-ax*ux-ay*uy-az*uz
    d2=-ax*vx-ay*vy-az*vz
    if d1<=0 and d2<=0:return 1.,0.,0.
    d3=-bx*ux-by*uy-bz*uz
    d4=-bx*vx-by*vy-bz*vz
    if d3>=0 and d4<=d3:return 0.,1.,0.
    vc=d1*d4-d3*d2
    if vc<=0 and d1>=0 and d3<=0:
        t=d1/max(1.e-10,d1-d3)
        return 1.-t,t,0.
    d5=-cx*ux-cy*uy-cz*uz
    d6=-cx*vx-cy*vy-cz*vz
    if d6>=0 and d5<=d6:return 0.,0.,1.
    vb=d5*d2-d1*d6
    if vb<=0 and d2>=0 and d6<=0:
        t=d2/max(1.e-10,d2-d6)
        return 1.-t,0.,t
    va=d3*d6-d5*d4
    if va<=0 and d4>=d3 and d5>=d6:
        t=(d4-d3)/max(1.e-10,d4-d3+d5-d6)
        return 0.,1.-t,t
    k=1./max(1.e-16,va+vb+vc)
    return va*k,vb*k,vc*k

@njit(cache=True)
def fix(v,ref,a,b,c,x,y,z,r,stiff):
    ax=v[a,0]-x;ay=v[a,1]-y;az=v[a,2]-z
    bx=v[b,0]-x;by=v[b,1]-y;bz=v[b,2]-z
    cx=v[c,0]-x;cy=v[c,1]-y;cz=v[c,2]-z
    u,w,t=closest(ax,ay,az,bx,by,bz,cx,cy,cz)
    dx=ax*u+bx*w+cx*t;dy=ay*u+by*w+cy*t;dz=az*u+bz*w+cz*t
    d=dx*dx+dy*dy+dz*dz
    if d>=r*r:return
    d=math.sqrt(max(d,1.e-10))
    if d<.044:
        # Au contact du centre, conserver le côté choisi par le patron,
        # au lieu de repousser les deux moitiés de la jupe en sens inverse.
        fx=ref[a,0]*u+ref[b,0]*w+ref[c,0]*t-x
        fy=ref[a,1]*u+ref[b,1]*w+ref[c,1]*t-y
        fz=ref[a,2]*u+ref[b,2]*w+ref[c,2]*t-z
        k=(.044-d)*.032/(d*math.sqrt(fx*fx+fy*fy+fz*fz+1.e-8))
        dx+=k*fx;dy+=k*fy;dz+=k*fz
    s=stiff*(r-d)/((u*u+w*w+t*t)*math.sqrt(dx*dx+dy*dy+dz*dz+1.e-10))
    dx*=s;dy*=s;dz*=s
    v[a,0]+=dx*u;v[a,1]+=dy*u;v[a,2]+=dz*u
    v[b,0]+=dx*w;v[b,1]+=dy*w;v[b,2]+=dz*w
    v[c,0]+=dx*t;v[c,1]+=dy*t;v[c,2]+=dz*t

@njit(cache=True,fastmath=True)
def unfold(v,ref,faces,cloud,turn):
    n=len(faces)
    for i in range(n):
        k=i if turn%2==0 else n-1-i
        a=faces[k,0];b=faces[k,1];c=faces[k,2]
        x0=min(v[a,0],v[b,0],v[c,0]);x1=max(v[a,0],v[b,0],v[c,0])
        y0=min(v[a,1],v[b,1],v[c,1]);y1=max(v[a,1],v[b,1],v[c,1])
        z0=min(v[a,2],v[b,2],v[c,2]);z1=max(v[a,2],v[b,2],v[c,2])
        for j in range(len(cloud)):
            x=cloud[j,0];r=cloud[j,3]
            if x+r<x0 or x-r>x1:continue
            y=cloud[j,1]
            if y+r<y0 or y-r>y1:continue
            z=cloud[j,2]
            if z+r<z0 or z-r>z1:continue
            fix(v,ref,a,b,c,x,y,z,r,.61)
def guide(points,joints,rest):
    # La doublure doit se soulever au-dessus du mollet quand la jambe
    # revient à l'horizontale. Amorcer la bonne branche avant relaxation.
    def ease(q):
        t=np.clip(q,0.,1.)
        return t*t*(3.-2.*t)
    y=points.copy()
    for leg in (6,12):
        side=-1. if leg==6 else 1.
        cloth=ease((rest[:,0]*side+.039)/.15)*ease((.068-rest[:,2])/.158)
        active=np.flatnonzero(cloth>.0)
        knee=joints[:,None,leg+1]
        axis=joints[:,None,leg+2]-knee
        unit=axis/np.linalg.norm(axis,axis=2,keepdims=True)
        push=np.array([0.,1.,0.],dtype='f')-unit*unit[:,:,1:2]
        norm=np.linalg.norm(push,axis=2,keepdims=True)
        push/=np.maximum(.001,norm)
        d=points[:,active]-knee
        t=np.sum(d*unit,2,keepdims=True)
        v=d-np.clip(t,0.,np.linalg.norm(axis,axis=2,keepdims=True))*unit
        x=np.sum(v*push,axis=2,keepdims=True)
        h=np.linalg.norm(v-push*x,axis=2,keepdims=True)
        k=ease((norm-.62)/.28)*ease((x+.196)/.119)*ease((.181-h)/.11)
        k*=ease((t+.042)/.224)
        k*=cloth[None,active,None]
        y[:,active]+=k*np.maximum(0.,.111-x)*push
    return y
