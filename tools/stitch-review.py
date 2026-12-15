"""FANGSHIFT • Sonder le dessous des pattes et galons aux points de couture.
Exemple   python tools/stitch-review.py kiba echo smog
Aucune modification de l'aval de fabrication ni des assets existants.
"""
from pathlib import Path
import os,json,sys
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'art/atelier'))
os.environ['FANGSHIFT_TRIAL']='1'
os.environ['FANGSHIFT_RUN']=str(ROOT/'output'/'seam-test')
Path(os.environ['FANGSHIFT_RUN']).mkdir(exist_ok=True,parents=True)
from loom import unit,Studio,CACHE
import etch,fit,underground,kiba,oni
import numpy as np


def probe(p):
    host,coords=p['lining']
    h,w=p['grid']
    # Le premier anneau entre dans la doublure pour la fermeture.
    # Les sommets, arêtes et intérieurs des triangles sont sondés séparément.
    u,v=np.meshgrid(np.linspace(1.,w-2,1+(w-3)*4)/(w-1),np.linspace(1.,h-2,1+(h-3)*4)/(h-1))
    uvs=np.stack([u,v],-1)
    q=etch.sample_grid(p,p['p'],uvs)
    uv=etch.sample_grid(p,coords,uvs)
    lining=etch.sample_grid(host,host['p'],uv)
    n=unit(etch.sample_grid(host,host['n'],uv))
    distance=1000*np.sum((q-lining)*n,axis=-1)
    d=distance.ravel()
    return {'piece':p['name'],'doublure':host['name'],'x':int(round(1000*np.mean(p['p'][:,0]))),
        'min':round(float(d.min()),2),'med':round(float(np.median(d)),2),
        'max':round(float(d.max()),2),'echec':round(float(np.mean(d<.24)*100),2),
        'points':d.size}

def inspect(A):
    loc=[]
    for p in A.parts:
        if 'lining' not in p:continue
        row=probe(p)
        loc.append(row)
    path=CACHE/(A.id+'-attaches.json')
    path.write_text(json.dumps(loc,ensure_ascii=False,indent=2),encoding='utf-8')
    print(A.id,'•',len(loc),'pièces,',sum(p['points'] for p in loc),'mesures,',sum(p['echec']>0 for p in loc),'zones à contrôler')
    for p in sorted(loc,key=lambda p:-p['echec'])[:16]:
        if p['echec']<.1:continue
        print(p['piece'],p['x'],'→',p['doublure'],p['min'],'mm /',p['med'],'mm,',p['echec'],'%')

if __name__=='__main__':
    Studio.save=fit.tailor
    fit.lighting=inspect
    for hero in sys.argv[1:] or ['kiba','smog','echo']:
        if hero=='kiba':kiba.build()
        elif hero=='oni':oni.build()
        else:underground.build(hero)
