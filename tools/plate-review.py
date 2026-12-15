"""FANGSHIFT • contrôle des lamelles de cuisse contre le sarouel et la ceinture."""
from pathlib import Path
import numpy as np
import sys
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'art/atelier'))
from proximity import Costume,collisions,area
from time import perf_counter

def review(outfit,bone,sample,weight=None,shift=None,detail=False):
    clothes=outfit.collect(lambda n,s:s==bone and n=='Sarouel • plis')[0]
    hip=outfit.collect(lambda n,s:s==bone and n=='Pan de lin • flanc')[0]
    plates=outfit.collect(lambda n,s:s==bone and n=='Cuissard • plaque')
    belt=outfit.collect(lambda n,s:s==0 and n=='Ceinture')[0]
    layers=[clothes,hip,belt]
    shell=[(outfit.skin(sample,j),outfit.faces(j)) for j in layers]
    summaries=[]
    for num,j in enumerate(plates if detail else plates[:2]):
        sl=outfit.vertices(j)
        pos=outfit.pos[sl].copy()
        w=outfit.weight[sl].copy()
        if weight is not None:w=weight(pos,num,w)
        if shift is not None:pos=shift(pos,bone,num)
        x=outfit.skin(sample,j,pos,w)
        ids=outfit.faces(j)
        ratio=area(x,ids)/area(pos,ids)
        row=[]
        for a,b in shell:
            c=collisions(x,ids,a,b).sum(1)
            row.extend([round(float(100*np.mean(c>0)),1),int(c.sum()),int(c.max()),outfit.labels[sample[c.argmax()]]])
        summary={'plate':j,'surface':np.round(np.percentile(ratio,[0,50,100]),3).tolist(),'contacts':row}
        summaries.append(summary)
    return summaries

if __name__=='__main__':
    outfit=Costume('kiba')
    if '--full' in sys.argv:sample=np.arange(len(outfit.labels))
    else:sample=np.unique([outfit.labels.index('super-15'),*range(0,len(outfit.labels),31)])
    for bone in (6,12):
        start=perf_counter()
        variants=[('Jeu',None)]
        if '--test' in sys.argv:
            for a,b in [(0.,0.),(.08,.02),(.17,.05),(.24,.09),(.33,.10)]:
                variants.append((f'{a}_{b}',lambda p,j,w,a=a,b=b:np.clip((p[:,1]-889)/98.,0.,1.)*(a-b)+b))
        for kind,variant in variants:
            report=review(outfit,bone,sample,variant,None,'--test' not in sys.argv)
            for x in report:
                print(kind,bone,x['plate'],x['surface'],x['contacts'])
            if variant is None:outfit.save('plaques-%s'%bone,report)
        print('%d poses en %.2f s'%(len(sample),perf_counter()-start))
