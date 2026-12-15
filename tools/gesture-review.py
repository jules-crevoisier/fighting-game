"""FANGSHIFT • contrôles de pose de l'affiche avec le shader du jeu.

node tools/skin-review.mjs --cover=120
python tools/gesture-review.py [--essai] [kiba smog echo oni]

Compter les triangles de main coupant une autre couche (hors poignet et
avant-bras du même membre) et la fraction des capteurs cachée par le bras.
Les commandes d'angle de l'utilisateur restent libres. La mesure concerne
les vues réellement cadrées à l'ouverture.
"""
import numpy as np
from pathlib import Path
import math,sys
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'art/atelier'))
from proximity import Costume,_ray,bounds,_test,QA,njit

@njit(cache=True)
def blocked(eye,camera,v,f):
    out=np.zeros(len(eye),np.bool_)
    for i in range(len(eye)):
        for q in range(len(f)):
            t=f[q]
            if _ray(eye[i],camera,v[t[0]],v[t[1]],v[t[2]]):
                out[i]=True
                break
    return out

@njit(cache=True)
def clip(box,b):
    found=np.zeros(len(b),np.bool_)
    for j in range(len(b)):
        found[j]=not(box[3]<b[j,0] or b[j,3]<box[0] or box[4]<b[j,1] or b[j,4]<box[1] or box[5]<b[j,2] or b[j,5]<box[2])
    return np.flatnonzero(found)

def inspect(hero):
    c=Costume(hero)
    id=['kiba','smog','echo','oni'].index(hero)
    pts=np.memmap(QA/(hero+'-cover.bin'),dtype='<f4',mode='r').reshape(-1,len(c.pos),3)
    idx=c.f.astype('i4')
    rig=c.rig[idx[:,0],0]
    parts=np.repeat(np.arange(len(c.groups)),np.diff(c.at))
    visor=c.collect(lambda n,b:n.startswith(('Œil','Iris','Spirale')))
    eyes=np.concatenate([np.arange(c.vertices(k).start,c.vertices(k).stop,3) for k in visor])
    to=([1.62,1.63,1.645,1.76][id]*.5/math.tan(math.pi/18))
    yaw=[.255,.27,.32,.33][id]
    ca=to*math.sin(yaw)
    cb=[1.842,1.821,1.876,1.904][id]-.12
    camera=np.array([ca*math.cos(.058)-cb*math.sin(.058),cb*math.cos(.058)+ca*math.sin(.058),to*math.cos(yaw)])
    report=[]
    for fore in [5,11]:
        hand=rig==fore
        own=(rig==fore-1)|(rig==fore-2)
        eyeBlock=[]
        clipCount=[]
        tally=np.zeros(len(c.groups),int)
        face=idx[hand]
        limb=idx[hand|own]
        pa=parts[hand]
        distractor=idx[~(hand|own)]
        owner=parts[~(hand|own)]
        minGap=999.
        for arr in pts:
            v=arr.astype('d')
            eyeBlock.append(float(blocked(v[eyes],camera,v,limb).mean()))
            a=bounds(v,face);b=bounds(v,distractor)
            allA=np.r_[a[:,:3].min(0),a[:,3:].max(0)]
            other=clip(allA,b)
            cB=np.zeros(len(other),bool)
            if len(other):
                # Découper par zone pour limiter le test quadratique.
                zone=np.asarray(np.floor((a[:,:3]+a[:,3:])*7.),'i4')
                cells=np.unique(zone,axis=0)
                for cell in cells:
                    p=(zone==cell).all(1)
                    box=np.r_[a[p,:3].min(0),a[p,3:].max(0)]
                    near=clip(box,b[other])
                    k=other[near]
                    if not len(k):continue
                    cB[near]|=_test(v,distractor[k],b[k],v,face[p],a[p])
                tally+=np.bincount(owner[other[cB]],minlength=len(tally))
            clipCount.append(int(cB.sum()))
        top=[(c.groups[k][0],int(tally[k])) for k in np.argsort(-tally)[:7] if tally[k]]
        eyeMax=round(100*max(eyeBlock),2)
        print(hero,fore,'œil',eyeMax,'%',int(np.argmax(eyeBlock)),'traversées',sum(i>0 for i in clipCount),'/',len(pts),'pic',max(clipCount),int(np.argmax(clipCount)),top)
        report.append({'side':fore,'eye':eyeBlock,'touched':clipCount,'top':top})
    c.save('gestes',report)

ids=['kiba','smog','echo','oni']
if __name__=='__main__':
    for name in [q for q in sys.argv if q in ids] or ids:inspect(name)
