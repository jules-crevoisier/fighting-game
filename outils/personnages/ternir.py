# ternir.py ilse|bastien dossier : éteint les reflets du moteur là où l'ombre est dessinée et sur le poil ras.
# Le moteur ne coupe pas le reflet avec le masque d'ombre, mais il le multiplie par l'occlusion (canal R de « matiere »).
# À lancer après livrer.py et om.sh ; relançable sans cumul.
import sys,cv2,numpy as np
nom,dos=sys.argv[1:3]; ouvre=lambda k:cv2.imread(f'{dos}/{k}.png',-1)
def ombre(k,forme):
    o=ouvre(k); o=o if o.ndim==2 else o[...,0]; o=cv2.resize(o,forme[1::-1],interpolation=cv2.INTER_AREA).astype(np.float32)/255
    return np.clip((.46-o)/.22,0,1)
# Tête : rugosité d'origine, le poil ras y dépasse la peau nue
ru=np.hstack([cv2.imread(f'/tmp/t/{nom}-{k}-rugosite.png',0) for k in('visage','crane')]).astype(np.float32)/255
nu=float(np.median(ru)) if nom=='bastien' else .57; poil=np.clip((ru-nu-.02)/.12,0,1); noir=ombre('peau_tete-ombre',ru.shape); occ=1-np.maximum((.55 if nom=='bastien' else .72)*noir,.62*poil); ru=ru*(1-poil)+.50*poil
cv2.imwrite(f'{dos}/peau_tete-matiere.png',(np.stack([np.zeros_like(ru),ru,occ],-1)*255+.5).astype(np.uint8))
# Corps : seulement la peau, reconnue à sa teinte (dessous de cou, creux du torse)
c=ouvre('corps-couleur'); m=ouvre('corps-matiere'); c=cv2.resize(c,m.shape[1::-1],interpolation=cv2.INTER_AREA).astype(np.int16)
b,g,r=c[...,0],c[...,1],c[...,2]; peau=cv2.blur(((r-g>18)&(g-b>8)&(r-b>45)).astype(np.float32),(9,9)); plafond=1-.72*ombre('corps-ombre',m.shape)*peau
m[...,2]=np.minimum(m[...,2],(plafond*255).astype(np.uint8)); cv2.imwrite(f'{dos}/corps-matiere.png',m)
print(nom,'tête éteinte',round(float((occ<.6).mean()),3),'corps',round(float((plafond<.6).mean()),3))
