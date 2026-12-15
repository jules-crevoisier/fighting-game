"""FANGSHIFT • Bas-reliefs des tissus et de la gravure. Toutes les cotes sont en mm.

La hauteur se lit dans le quatrième canal du pigment du jeu, indépendamment
de l'opacité. Le point milieu décalé préserve les tons sombres et laisse plus
de course aux plis creusés. Le jeu dérive la surface dans sa pose actuelle.
"""
import cv2, numpy as np
from loom import clamp, smooth, field, sin, pi, OUT, RUN
import os

ZERO=173
GAIN=29.

def draw(part,resolution=1):
    h,w=part['rgb'].shape[:2]
    name=part['name']
    h*=resolution;w*=resolution
    if h<10 or w<10:
        return np.full((h,w),ZERO,'u1')
    x,y=np.meshgrid(np.linspace(0,1,w,dtype='f'),np.linspace(0,1,h,dtype='f'))
    paint=part.get('press')
    if paint is not None:
        z=cv2.resize(paint,(w,h),interpolation=cv2.INTER_AREA)
        z=cv2.GaussianBlur(z,(0,0),.66*resolution)
    else:z=np.zeros_like(x)

    if name.startswith('Capuche • sergé'):
        # La valeur de couture est retournée puis piquée de part et d'autre
        # de l'assemblage. Le revers inférieur est légèrement chiffonné.
        u=np.minimum(x,1.-x)
        z+=field(u,[(.008,.009,1.64),(.017,.0031,-.47),(.022,.003,.43)])
        z+=field(abs(x-.5),[(.002,.0028,-.52),(.008,.0037,.39)])*smooth((.94-y)/.14)
        z+=field(y+.068*sin((x-.51)*pi*4.4),[(.77,.021,-1.23),(.741,.031,.67),(.844,.028,-.97),(.879,.031,.51)])*smooth((.39-abs(x-.5))/.13)
    elif name.startswith(('Manche • gauche','Manche • droite')):
        u=y+.032*sin(4*pi*x+y*6)+.012*sin(6*pi*x)
        z+=field(u,[(.395,.024,-.51),(.512,.024,-.93),(.632,.031,-.64),(.768,.028,-.67),(.833,.026,-.58)])
        z+=field(y,[(.174,.004,-.55),(.19,.012,.51),(.936,.015,.59),(.95,.004,-.68)])
    elif name=='Col • repli':
        z+=field(y+.066*sin(x*pi*8),[(.689,.039,-1.42),(.723,.046,.83),(.809,.042,-.78),(.858,.038,1.01)])
        z+=field(y,[(.014,.078,1.9),(.133,.022,.89),(.164,.017,-.37)])
    elif name.startswith(('Veste courte','Épaule','Sarouel','Pan de lin','Manche courte','Imperméable','Doublure •','Sac • dos','Jupe •')):
        # Un ourlet serré et une couture couchée, sans toucher à la silhouette.
        z+=field(y,[(.976,.021,.64),(.949,.005,-.59),(.943,.006,.29)])
        if not part['wrap']:
            z+=field(np.minimum(x,1.-x),[(.065,.024,.52),(.022,.012,-.32)])
    elif name.startswith(('Harnais','Sangle','Tresse','Sac •','Pochette •','Bande','Ceinture')):
        z+=field(np.minimum(x,1.-x),[(.089,.061,.45),(.141,.03,-.39)])
    # Satiné de l'embouti. Discret sur les plaques segmentées et les fins
    # mécanismes. Les matières lumineuses et les visières gardent leur poli.
    if name.startswith(('Visière','Iris','Œil','Spirale','Filtre • lumière','Flex','Verre')):
        z*=.15
    if part['wrap']:
        z[:,-1]=z[:,0]=.5*(z[:,0]+z[:,-1])
    return np.clip(np.round(z*GAIN+ZERO),70,247).astype('u1')


class Plates:
    """Version atelier facultative à deux fois la densité de l'atlas jeu.
    Utilise les tracés avant réduction et conserve les mêmes UV."""
    def __init__(self,id,size):
        self.enable=os.environ.get('FANGSHIFT_HD')=='1'
        if not self.enable:return
        self.id=id
        self.full=np.full((size*2,size*2,4),[22,22,22,ZERO],dtype='u1')
        self.maps=np.full((size*2,size*2,4),[255,160,0,255],dtype='u1')

    def pigment(self,part,ink,fields):
        alpha=draw(part)
        if self.enable:
            h,w=ink.shape[:2];x,y=part['corner']
            dim=(w*2,h*2)
            vector=part.get('vector')
            if vector is not None:
                rgb=cv2.resize(vector,dim,interpolation=cv2.INTER_CUBIC)
                extra=ink.astype(np.float32)-part['rgb'].astype(np.float32)
                rgb=np.clip(rgb+cv2.resize(extra,dim,interpolation=cv2.INTER_CUBIC),0,255).astype('uint8')
            else:rgb=cv2.resize(ink,dim,interpolation=cv2.INTER_CUBIC)
            for dst,src in [(self.full,np.dstack([rgb,draw(part,2)])),(self.maps,cv2.resize(fields,dim,interpolation=cv2.INTER_CUBIC))]:
                dst[2*y:2*(y+h+10),2*x:2*(x+w+10)]=cv2.copyMakeBorder(src,10,10,10,10,cv2.BORDER_REPLICATE)
        return np.dstack((ink,alpha))

    def export(self):
        if not self.enable:return
        from PIL import Image
        directory=RUN/'art'/'textures'
        directory.mkdir(exist_ok=True,parents=True)
        for label,image in [('-colour',self.full[:,:,:3]),('-height',self.full[:,:,3]),('-surface',self.maps)]:
            Image.fromarray(image).save(directory/(self.id+label+'.png'))
