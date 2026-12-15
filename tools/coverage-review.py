"""FANGSHIFT • visibilité des contacts entre deux couches.

Une couture qui effleure le haut de la jambe sous le poncho est différente
d'une traversée des deux épaisseurs. On teste le centre et les sommets de
chaque triangle de jambe touché, depuis vingt-quatre angles de caméra.
Le test est conservateur, les bras et accessoires ne peuvent rien cacher.
"""
import importlib.util
import numpy as np
from pathlib import Path
from numba import njit
import sys
spec=importlib.util.spec_from_file_location('lining',Path(__file__).with_name('lining-review.py'))
lining=importlib.util.module_from_spec(spec)
spec.loader.exec_module(lining)
from proximity import _ray,Costume,collisions

@njit(cache=True)
def exposed(v,f,test,dir):
    visible=np.zeros((len(test),len(dir)),np.bool_)
    for i in range(len(test)):
        a=test[i]
        for j in range(len(dir)):
            b=a+dir[j]
            free=True
            for k in range(len(f)):
                m,n,o=f[k]
                if _ray(a,b,v[m],v[n],v[o]):
                    free=False
                    break
            visible[i,j]=free
    return visible

def check(m,sel,sheets):
    directions=np.array([[4000*np.sin(d),tilt,4000*np.cos(d)] for tilt in (0.,1150.) for d in np.arange(12)*np.pi/6])
    carrier={m.groups[k][0]:k for k in sheets}
    liner=carrier['Doublure • poncho']
    coat=carrier['Imperméable']
    split=carrier['Jupe • pan gauche']
    parts=m.collect(lambda name,b:name in ('Legging','Tricot'))
    report=[]
    for j in parts:
        name,base,n,_=m.groups[j]
        leg=m.skin(sel,j)
        f=m.faces(j)
        for k in (liner,coat,split):
            if k==split and m.rig[base,0]>=12:continue
            hit=collisions(leg,f,sheets[k],m.faces(k))
            count=hit.sum(1)
            if not np.any(count):continue
            # L'ourlet est ouvert. Pour la veste et son revers, l'autre
            # pan peut garder toutes les faces concernées hors de vue.
            mask=[liner,coat,split]
            F=[];offset=0
            for id in mask:
                F.append(m.faces(id)+offset);offset+=sheets[id].shape[1]
            F=np.vstack(F+[f+offset])
            seen=[];centre=[];large=[];out=[]
            for n in np.where(count>0)[0]:
                v=np.vstack([sheets[id][n] for id in mask]+[leg[n]])
                p=f[hit[n]]
                pts=np.unique(p.ravel())
                cent=leg[n,p].mean(1)
                probes=np.vstack([cent,leg[n,pts]])
                raw=exposed(v,F,probes,directions)
                visible=np.any(raw,axis=1)
                if visible.any():
                    seen.append(m.labels[sel[n]])
                    centre.append(int(visible[:len(cent)].sum()))
                    large.append(float(raw.mean()))
                    out.append(float(m.pos[base+pts,1][visible[len(cent):]].max(initial=0.)))
            worst=seen[int(np.argmax(large))] if seen else ''
            print(j,k,'contacts',int((count>0).sum()),'triangles',int(hit.sum()),'poses à découvert',len(seen),'centres',sum(centre),'pic',worst,round(max(large or [0])*100,1),'% • hauteur max',round(max(out or [0])))
            report.append({'index':j,'cover':k,'contacts':int(hit.sum()),'frames':seen,'centres':centre,'ratio':large,'top':out})
    m.save('couverture',report)
if __name__=='__main__':
    actor=Costume('smog')
    selection=lining.sample(actor,'--full' in sys.argv)
    check(actor,selection,lining.take(actor,selection))
