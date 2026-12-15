"""FANGSHIFT • Optimisation déterministe des îlots UV, sans rotation du tissage."""
import cv2
import numpy as np
from scipy.ndimage import maximum_filter1d


def layout(dimensions,size=2048):
    # Skyline. Donner la priorité aux points de basse altitude, puis à ceux
    # dont les voisins immédiats limitent les chutes de tissu entre les fûts.
    level=np.zeros(size,np.int32)
    rects=[None]*len(dimensions)
    bottom=0
    for i,(w,h) in sorted(enumerate(dimensions),key=lambda d:(-d[1][1],-d[1][0])):
        if w>size or h>size:return None
        height=maximum_filter1d(level,w,origin=0,mode='nearest')[w//2:w//2+size-w+1]
        x=int(height.argmin())
        y=int(height[x])
        if y+h>size:return None
        level[x:x+w]=y+h
        bottom=max(bottom,y+h)
        rects[i]=(x,y)
    return rects


def dimensions(part):
    h,w=part['rgb'].shape[:2]
    tier=part['name']
    # Le masque et les plis en gros plan reçoivent plus de texels que les
    # sous-couches et les aplats unis. Conserver les lignes des caractères.
    if tier.startswith(('Œil','Iris','Filtre • lumière','Spirale','Manche •','Masque • laque','Capuche • sergé')):factor=1.135
    elif tier.startswith(('Visière','Doublure •','Col intérieur','Tricot','Sous-veste','Justaucorps')):factor=.78
    elif tier.startswith(('Col • repli','Épaule','Harnais','Sac •','Brassière','Veste courte','Épaulière','Manche courte','Boléro','Relief','Bordure •','Sangle')):factor=1.195
    elif tier.startswith(('Imperméable','Masque','Filtration','Sarouel','Pan de lin','Jupe •')):factor=1.086
    else:factor=1.
    high=part.get('vector')
    ceiling=1.19 if high is not None else 1.
    return w,h,factor,ceiling


def cut(parts,size=2048,gutter=5):
    original=[dimensions(p) for p in parts]
    # Les pièces dont les verrous, pièces de masque ou boutons calibrent la
    # couleur sur quelques texels restent à leur taille réelle.
    def chart(scale,w,h,factor,limit):
        if max(w,h)<26:return w,h
        r=min(limit,factor*scale)
        return max(3,round(w*r)),max(3,round(h*r))
    best=None
    for rate in range(127,44,-1):
        charts=[chart(rate*.01,*o) for o in original]
        rectangles=[(w+2*gutter,h+2*gutter) for w,h in charts]
        area=sum(w*h for w,h in rectangles)/size**2
        if area>.985:continue
        pos=layout(rectangles,size)
        if pos is None:continue
        best=(charts,pos)
        break
    if not best:raise ValueError('Surface de tissu insuffisante')
    # Vérification géométrique indépendante de l’algorithme de placement.
    used=np.zeros((size,size),dtype='u1')
    for p,(x,y),(w,h) in zip(parts,pos,charts):
        rect=used[y:y+h+2*gutter,x:x+w+2*gutter]
        assert rect.shape==(h+2*gutter,w+2*gutter) and not rect.any()
        rect[:]=1
        p['corner']=(x,y)
        rgb=p.get('vector',p['rgb'])
        p['rgb']=cv2.resize(rgb,(w,h),interpolation=cv2.INTER_AREA)
        if 'press' in p:
            p['height']=cv2.resize(p['press'],(w,h),interpolation=cv2.INTER_AREA)
    fill=sum(w*h for w,h in charts)/size**2
    print(f'Atlas • pigment {fill:.2%} • marges comprises {area:.2%} • échelle {rate}%')
    return dict(coverage=round(fill,5),packed=round(area,5))
