# plis.py : plis dessinés à la main sur le short, la ceinture et le débardeur de Bastien, en repère de corps (0..1, 1 = dans l'ombre)
import numpy as np
D=np.radians
def trait(th,z,a,b,w,r,arc=0.,pic=.55):
    "pli effilé de a=(angle°, z) à b ; w = demi-largeur au plus large (m), r = rayon ; pic = où il est le plus large"
    t=(z-a[1])/(b[1]-a[1]); ok=(t>0)&(t<1); t=np.clip(t,1e-4,1-1e-4); c=a[0]+(b[0]-a[0])*t+arc*np.sin(np.pi*t); d=np.abs((th-c+180)%360-180)*np.pi/180*r; e=np.log(.5)/np.log(pic); l=w*np.sin(np.pi*t**e)**.8
    return np.clip((l-d)/.0025+.5,0,1)*ok
def plis(P,satin,ceinture,coton):
    x,y,z=[P[...,i] for i in range(3)]; O=np.zeros(x.shape,np.float32); rg=np.random.default_rng(4)
    for sg in(1,-1):
        c=x*sg>0; th=np.degrees(np.arctan2(x*sg-.19,-(y+.0))); m=satin&c&(np.abs(x)<.45); q=dict(r=.18)
        def met(*a,**k):
            nonlocal O; O=np.where(m,np.maximum(O,trait(th[...],z,*a,**{**q,**k})),O)
        j=(lambda v:v+rg.uniform(-5,5))
        for a,b,w,arc in (((-42,-.06),(-6,-.40),.017,10),((14,.06),(30,-.40),.020,-8),((62,.02),(58,-.40),.015,8),((98,.09),(104,-.40),.022,-6),((142,.03),(150,-.40),.018,8),((186,.07),(178,-.40),.021,-6),((222,-.02),(214,-.40),.015,6)): met((j(a[0]),a[1]),(j(b[0]),b[1]),w,arc=arc,pic=.66)
        for a,b,w in (((-86,-.17),(-22,-.02),.012),((-80,-.21),(0,-.10),.011),((-95,-.15),(-160,-.01),.012),((-100,-.20),(-185,-.09),.010)): met(b,a,w,pic=.62)   # tension qui part de l'entrejambe
        for a in np.arange(-70,250,19): met((j(a),.155),(j(a)+rg.uniform(-5,5),.155-rg.uniform(.05,.13)),rg.uniform(.006,.011),pic=.25)            # fronces sous la ceinture
        O=np.where(m&(z>.132+.006*np.sin(th*.21)),1.,O)
        tb=np.degrees(np.arctan2(x*sg,-y)); k=coton&c
        for a,b,w,arc in (((6,.40),(58,.27),.011,6),((40,.44),(92,.29),.013,8),((22,.33),(50,.27),.008,0),((84,.50),(128,.30),.013,-6),((172,.42),(128,.28),.012,-6),((160,.33),(140,.27),.008,0)): O=np.where(k,np.maximum(O,trait(tb,z,a,b,w,.21,arc,.55)),O)
        g=ceinture&c&(z>.12); O=np.where(g&(z<.168+.006*np.sin(tb*.33)),1.,O)
        for a in np.arange(4,180,14): O=np.where(g,np.maximum(O,trait(tb,z,(j(a),.262),(j(a),.15),rg.uniform(.004,.008),.21,0,.7)),O)
    return O
