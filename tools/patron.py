"""Comparer la silhouette de repos à la planche dans le repère du concept.
Lectures seules sur les images. Les résultats décrivent les contours, sans
inférer la qualité perçue ni le détail intérieur du personnage.
"""
import numpy as np
import cv2,json,sys
from pathlib import Path
src=Path(__file__).resolve().parents[1]
folder=src/'output'/'mesh'
specs={
 'kiba':(315,57,810,1.82,334,57,810,166),
 'smog':(322,53,810,1.82,330,53,810,113),
 'echo':(313,37,816,1.85,323,37,816,129),
}
def outlines(a):
    rows=a.any(axis=1)
    left=a.argmax(1);right=a.shape[1]-1-a[:,::-1].argmax(1)
    return np.stack((left,right),1),rows
def compare(name,angle,detail=False):
    x,y,f,height,x2,y2,f2,threshold=specs[name]
    if angle=='side':x,y,f=x2,y2,f2
    image=cv2.imread(str(src/'art'/'references'/(name+'-'+angle+'.png')),0)[:,:548]
    a=np.where(image<threshold,255,0).astype('uint8')
    # Le repère exclut la ligne d'appui, la légende et les deuxièmes vues.
    a[f-4:]=0
    a[:y-2]=0
    a=cv2.morphologyEx(a,cv2.MORPH_CLOSE,np.ones((3,3),'uint8'))
    ctr,hierarchy=cv2.findContours(a,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE)
    a[:]=0
    cv2.drawContours(a,[max(ctr,key=cv2.contourArea)],-1,255,-1)
    data=np.load(folder/(name+'.npz'))
    xyz=data['v'][:,:3]
    scale=(f-y)/height
    xs=xyz[:,0] if angle=='front' else -xyz[:,2]
    grid=np.stack((x+xs*scale,f-xyz[:,1]*scale),1)
    pts=np.round(grid).astype(np.int32)[data['f']]
    b=np.zeros_like(a)
    for tri in pts:cv2.fillConvexPoly(b,tri,255)
    b[f-4:]=0
    ctr,hierarchy=cv2.findContours(b,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE)
    cv2.drawContours(b,[max(ctr,key=cv2.contourArea)],-1,255,-1)
    (lo,av),(hi,bv)=outlines(a),outlines(b)
    rows=av&bv
    diff=(hi-lo)
    gaps=abs(diff[rows])
    score=dict(iou=round(float(np.count_nonzero(a&b)/np.count_nonzero(a|b)),4),
        delta_pix=round(float(gaps.mean()),2),p90=round(float(np.percentile(gaps,90)),1))
    print(name,angle,score)
    if detail:
      for i in range(y+5,f-13,24):
        if not rows[i]:continue
        one,two=lo[i]-x,hi[i]-x
        gaps=two-one
        print('%4d %4d : %4d %4d   %4d %4d | %+4d %+4d'%(i,round((f-i)/scale*1000),*one,*two,*gaps))
    return score
if __name__=='__main__':
    args=sys.argv[1:]
    names=[s for s in args if s in specs] or list(specs)
    targets=[s for s in args if s in ('front','side')] or ['front','side']
    for name in names:
        for angle in targets:compare(name,angle,'--detail' in args)
