"""FANGSHIFT • Deuxième sens des signes brodés ou sérigraphiés.

Les postures s'inversent en projection. Les signes conservent leur lecture.
On refait uniquement l'impression ou les points du fil. Les supports,
leurs UV, la lumière indirecte et la découpe des pièces ne changent pas.
"""
import base64
import numpy as np
import cv2
from PIL import Image
from loom import OUT,Studio
from etch import Ink,Mount,find

def reprint(A,p,colors,local):
    gas=A.id=='smog'
    label=A.id=='echo' and p['name']=='Imperméable • poche poitrine'
    if not label and (A.id not in ('echo','smog') or p['name']!=('Manche • droite' if gas else 'Manche • gauche')):
        return None
    from shellcoat import arms_texture,COTTON,radio
    from surfacing import channels
    from emboss import draw
    q=dict(p)
    q['bones']=p['bones'].copy()
    if label:
        radio(q,reverse=True)
    else:
        arms_texture(Ink(q,'323234' if gas else COTTON,(473,492),gas),gas,-1 if gas else 1,reverse=True)
    h,w=p['rgb'].shape[:2]
    q['rgb']=cv2.resize(q['vector'],(w,h),interpolation=cv2.INTER_AREA)
    q['height']=cv2.resize(q['press'],(w,h),interpolation=cv2.INTER_AREA)
    col,fields,_=channels(A,q,q['rgb'],colors,local)
    return np.dstack((col,draw(q))),fields

def segment(id,p,ink,fields,reverse):
    new,material=reverse
    # Une bordure sans marquage filtre les mipmaps, même sous incidence
    # rasante. Les deux moitiés ont exactement la même densité que le patron.
    change=np.any(ink!=new,axis=-1)
    vv,uu=np.where(change)
    h,w=change.shape
    x0=max(0,int(uu.min())-17);x1=min(w,int(uu.max())+18)
    y0=max(0,int(vv.min())-17);y1=min(h,int(vv.max())+18)
    assert min(uu.min()-x0,x1-uu.max(),vv.min()-y0,y1-vv.max())>=13
    box=np.s_[y0:y1,x0:x1]
    x,y=p['corner']
    print(id,'impression',int(change.sum()),'points sur',x1-x0,'×',y1-y0)
    return [int(x+5+x0),int(y+5+y0),x1-x0,y1-y0],new[box],np.dstack((material,fields[...,3]))[box]

def publish(id,segments):
    if not segments:return None
    assert len(segments)==(2 if id=='echo' else 1)
    width=max(box[2] for box,*_ in segments)
    layers=[cv2.copyMakeBorder(p[k],0,0,0,width-p[0][2],cv2.BORDER_REPLICATE)
            for k in (1,2) for p in segments]
    packet=np.vstack(layers)
    Image.fromarray(packet).save(OUT/(id+'-print.webp'),quality=98,method=5,exact=True)
    return [box for box,*_ in segments]

def needle(A,groups):
    from silk import crest
    b=Studio('kiba',1,1,[])
    crest(Mount(b,find(A,'Capuche • sergé')),True)
    items=[(p,k,n) for p,(name,k,n,_) in zip(A.parts,groups) if name=='Capuche • insigne']
    assert items and len(items)==len(b.parts)
    first=offset=items[0][1]
    patches=[]
    for (p,k,n),alt in zip(items,b.parts):
        assert offset==k and np.array_equal(p['tri'],alt['tri'])
        assert n==len(alt['p']) and np.isfinite(alt['p']).all()
        assert np.all(np.sum(p['n']*alt['n'],axis=1)>.55)
        # Exactement la même grille de quantification que le fichier .mesh.
        d=(np.rint(alt['p']*9500)-np.rint(p['p']*9500)).astype('i4')
        lo=(d+128)%256-128
        hi=(d-lo)//256
        normal=np.rint(alt['n']*127)
        patch=np.column_stack([lo,hi,normal])
        assert patch.min()>=-128 and patch.max()<=127
        patches.append(patch.astype('i1'))
        offset+=n
    print(A.id,'broderie',offset-first,'points')
    data=base64.b64encode(np.concatenate(patches).tobytes()).decode('ascii')
    return [first,data]
