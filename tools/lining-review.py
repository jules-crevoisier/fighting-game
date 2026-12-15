"""FANGSHIFT • mesure du passage des jambes à travers la doublure en mouvement.

    node tools/skin-review.mjs smog --fitted
    python tools/lining-review.py [--essai] [--full]

Pour chaque pose de la feuille d'animation, tester toutes les arêtes de la
partie couverte de chaque jambe contre la doublure effectivement déformée
par WebGL. Les unités sont celles du mannequin en millimètres.
"""
import numpy as np
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'art/atelier'))
from proximity import Costume,collisions,QA

def sample(m,full):
    if full:return np.arange(len(m.labels))
    return np.unique([m.labels.index('dash-4'),*range(0,len(m.labels),29)])
def take(m,sample,skin=True):
    names=['Imperméable','Doublure • poncho','Sous-veste','Jupe • pan gauche']
    arr=np.memmap(QA/('smog-'+('fitted' if skin else 'drape')+'.bin'),dtype='<f4',mode='r').reshape(len(m.labels),-1,3)
    result={};offset=0
    for j,(n,i,l,_) in enumerate(m.groups):
        if n not in names:continue
        result[j]=arr[sample,offset:offset+l].astype('d')*(1000/1.335)
        offset+=l
    assert offset==arr.shape[1]
    return result

def review(m,samples,sheets,scale=None,detail=False):
    results=[]
    for j,n,bone in [(j,n,m.rig[i,0]) for j,(n,i,*_) in enumerate(m.groups) if n in ['Legging','Tricot']]:
        f=m.faces(j)
        pos=m.pos[m.vertices(j)].copy()
        if scale is not None:pos=scale(pos,j)
        shaped=m.skin(samples,j,pos)
        for k in sheets:
            title=m.groups[k][0]
            if not detail and title!='Doublure • poncho':continue
            if 'pan gauche' in title and bone>=12:continue
            hit=collisions(shaped,f,sheets[k],m.faces(k))
            count=hit.sum(axis=1)
            raw=pos[f][hit.any(0)].reshape(-1,3)
            ends=np.round(np.percentile(raw[:,1],[0,100])).astype(int).tolist() if len(raw) else []
            worst=m.labels[samples[count.argmax()]]
            # Au débouché du vêtement, les accidents du bord sont distincts
            # des traversées de la face au-dessus de l'ourlet.
            dash=int(count[list(samples).index(m.labels.index('dash-4'))])
            print(j,n,k,int((count>0).sum()),'poses /',len(samples),'•',int(count.sum()),'triangles • pic',int(count.max()),worst,'• dash-4',dash,'• hauteur',ends)
            results.append({'index':j,'cover':k,'worst':worst,'n':int(count.sum()),'dash':dash,'count':count.tolist()})
    return results

if __name__=='__main__':
    m=Costume('smog')
    samples=sample(m,'--full' in sys.argv)
    sheets=take(m,samples,'--raw' not in sys.argv)
    scale=None
    if '--knit' in sys.argv:
        from smog_trim import knit_shape
        def scale(p,j):
            return knit_shape(p*.001,-1 if p[0,0]<0 else 1,m.groups[j][0])*1000.
    report=review(m,samples,sheets,scale,detail='--detail' in sys.argv)
    m.save('doublure',report)
