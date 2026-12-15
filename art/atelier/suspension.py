"""Pièces cousues entre deux volumes pilotés par des os différents."""
import math
from etch import *

def bolero(A):
    # La poche et son biais doivent suivre exactement la chemise et le pan
    # de la veste au niveau des côtes, y compris dans les torsions à 90°.
    for p in A.parts:
        y=p['p'][:,1]
        if p['bones'][0,0]!=1 or y.min()>=1.23:
            continue
        p['bones'][:,1]=0
        p['bones'][:,2]=255*(1-smooth((y-.928)/.29))

def arming_pad(A):
    # Coussin de cuir sous la première lame d'épaule. Les deux lèvres
    # encadrent une âme arrondie, solidaire du bras comme les quatre lames.
    rows=[
      (-1516,235,-14,12,22,-4),
      (-1512,228,-14,22,55,-7),
      (-1498,220,-14,41,71,-13),
      (-1482,214,-14,47,83,-16),
      (-1476,212,-14,46,84,-17),
      (-1471,214,-14,44,80,-16),
      (-1462,217,-14,47,83,-16),
      (-1455,222,-14,48,84,-18),
      (-1430,232,-14,53,81,-21),
      (-1401,250,-14,47,75,-17),
      (-1379,259,-14,30,58,-14),
      (-1372,253,-14,21,32,-10)]
    p=A.loft('Épaulière • matelassure',9,rows,'38353a',res=(28,20),square=.81,mat=.23,outline=.39)
    p['p']*=np.array([.001,-.001,.001])
    p['n'][:,1]*=-1
    i=Ink(p,'38343a',(422,138))
    i.tone('17171a',smooth((i.V-.133)/.324))
    i.rect(.0,.282,1.,.317,'141318').rect(0,.348,1.,.371,'585259',.93)
    i.rect(.0,.479,1.,.555,'121117')
    for u in np.linspace(.009,.98,50):
        i.rect(u,.505,u+.014,.516,'75696b')
    i.end(.68,1.3)
    m=Mount(A,p)
    m.seam('Épaulière • galon',[(.155,.462),(.817,.462)],'58535a',1.68,.37,32)
    for u in [.241,.493]:
        pad=m.tab('Épaulière • contre-sangle',u-.039,.181,u+.043,.903,'29272e',depth=4.53,res=(7,12),mat=.32,line=.37)
        j=Ink(pad,'34323a',(52,117))
        j.path([(.17,.023),(.17,.987)],'948482',1.3,.96)
        j.path([(.78,.023),(.78,.987)],'121216',2.4,.91)
        j.rect(.1,.57,.92,.72,'19181b')
        j.end(.8,1.2)
        m.stud('Épaulière • clou',(u,.505),5.86,'9e9690',3.3,4.,9)
    # Une lèvre interne empêche de voir le ciel entre les plaques depuis
    # le haut, sans ajouter un second exemplaire de leur surface entière.
    for k in range(4):
        sh=Mount(A,find(A,'Épaulière • segment '+str(k)))
        def cap(pos,n,u,v):
            cut=smooth(v)[...,None]
            inner=pos.copy()
            inner[...,0]=inner[...,0]*.526+.474*(.194+k*.032)
            inner[...,1]-=.028 if k else .055
            inner[...,2]=(inner[...,2]+.014)*.825-.014
            return lerp(pos,inner,cut)
        sh.surface('Épaulière • gouttière',lambda u,v:np.stack([u,.009+v*.046],-1),
          0,'37353c',(23,4),.35,.27,.15,contour=cap)
# Creux principal et crête décalée le long d'un segment. Les bouts se
# dissipent avant la couture ou la compression du pantalon dans la jambière.
def darts(u,v,side):
    cv=np.zeros_like(u)
    for x0,y0,x1,y1,w,depth in [
      (.381,.289,.443,.665,.039,11.4),(.562,.312,.526,.634,.038,9.1),
      (.66,.31,.603,.59,.041,14.4),(.764,.407,.621,.656,.049,11.6),
      (.576,.676,.324,.539,.039,16.3),(.46,.778,.627,.59,.042,15.4),
      (.711,.623,.366,.788,.044,16.2),(.773,.752,.583,.785,.044,8.5),
      (.122,.353,.152,.608,.041,13.2),(.233,.497,.02,.732,.047,12.4),
      (.8,.733,.962,.572,.045,12.7),(.765,.48,.871,.663,.042,9.6)]:
        dx=x1-x0;dy=y1-y0
        length=math.hypot(dx,dy)
        a=(u-x0)*dx/length+(v-y0)*dy/length
        d=(-(u-x0)*dy+(v-y0)*dx)/length
        weight=smooth((a/length)/.412)*smooth((1.-a/length)/.457)
        if side<0:d+=.021*weight*sin(v*13.+u*6.)
        cv+=depth*weight*(.698*np.exp(-((d+w*.913)/w)**2)-np.exp(-(d/w)**2))
    return cv

def harem(p):
    u,v=p['uv'].T
    s=np.sign(p['p'][:,0].mean())
    q=u if s>0 else 1.-u
    depth=darts(q,v,s)
    # Donner plus de poids au bas du tissu et le laisser retomber juste
    # au-dessus du genou. Le revers masque l'attache mécanique.
    depth+=4.4*smooth((v-.442)/.176)*smooth((.829-v)/.105)
    wave=field(v+.021*cos(u*pi*4+s),[(.676,.032,5.1),(.728,.024,-4.7),(.762,.034,6.6)])
    a=(u-.5)*pi*2
    p['p'][:,2]+=(depth+wave)*.001*cos(a)
    p['p'][:,0]+=(depth+wave)*.001*sin(a)
    p['p'][:,1]-=.014*smooth((v-.648)/.141)*smooth((.947-v)/.099)
    normals(p,.95)

def harem_ink(i,s):
    u,v=i.U,i.V
    q=darts(u,v,s)
    i.tone('17171e',smooth((-q+.3)/9)*.74)
    i.tone('6f6c73',smooth((q-.64)/7.)*.48)
    i.poly([(.376,.57),(.413,.51),(.431,.609),(.435,.496),(.401,.438)],'535255',.52)
    i.poly([(.396,.374),(.453,.667),(.47,.697),(.452,.616)],'1b1a20',.73)
    i.poly([(.519,.716),(.543,.575),(.657,.376),(.586,.544)],'5c5b62',.46)
    i.poly([(.349,.595),(.405,.65),(.512,.704),(.412,.673)],'19181f',.68)
    i.poly([(.488,.728),(.584,.68),(.64,.611),(.577,.666)],'16151d',.94)
    i.poly([(.698,.652),(.575,.716),(.445,.772),(.585,.735)],'5a5a64',.71)
    i.path([(.334,.571),(.493,.67),(.541,.675)],'16151c',1,.84)
    i.hatch(.597,.434,5,(.0026,.007),(.013,-.064),'26242a',.67)
