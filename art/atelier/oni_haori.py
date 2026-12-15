"""Oni. Pourpoint en nid d'abeille et veste courte de l'arène de la Tour."""
from oni_ink import *


def poids_torse(p,a,v):
    """Glissement commun du justaucorps, des chevrons et de la veste."""
    # La fermeture et la maille doivent pivoter ensemble pendant l'uppercut.
    # La composante linéaire répartit la flexion sous le motif du dos.
    t=np.clip((p[...,1]-230.)/113.,0.,1.)
    return 0,.53*smooth(t)+.47*t


def torso(A):
    def chest(x,y):
        # The central channel separates the pectorals. The cut of the ribs
        # and the waist band are continuous around the lumbar panel.
        q=abs(x)
        rib=-2.2*np.exp(-((q-61)/7.6)**2)*smooth((y-249)/21)
        rib+=field(y+.082*q,[(212,12,-2.5),(243,36,7.92),(271,4.7,-6.41)])
        rib+=field(y-.034*q,[(292,11,3.8),(307,3.7,-4.7),(323,12,4.3),(337,4.1,-3.82)])
        return rib*smooth(q/12)-4.5*np.exp(-(q/5.6)**2)
    def anatomy(a,v,y):
        d=chest(112*sin(a),y)*smooth((cos(a)-.41)/.54)
        return d+1.6*cos(a*7.0)*sin(2*pi*v),0
    def lining(p,a,v):
        x,y,z=np.moveaxis(p,-1,0);x=abs(x)
        front=smooth((z+11)/18)
        yoke=y+.45*x
        q=.445+.091*sin(4*a+v*5)+.28*front
        suit=stain('110e1c','393047',q)
        # Embossed piping over a knitted core. The diagonal join follows the ribs.
        grid=abs(cos(.51*y)+cos(.51*x))
        suit*=1+(.078*smooth((grid-.992)/.358))[...,None]
        suit=satin(suit,chest(x,y)*.62*front,.09)
        suit=show(suit,'524761',line(yoke-298,7,2)*.36)
        for k,r in [(279,1.),(299,1.08),(322,.74),(342,.74)]:
            suit=panel(suit,yoke-k,r,'a592ac',.41)
        suit=panel(suit,x-7,.74,'9c8592',.51)
        suit=show(suit,INK,line(x,5,1.03)*.9)
        suit=show(suit,'87425f',line(yoke-321,1.2,1.18)*band(x,18,40,1.4))
        return weave(suit,a,v)
    A.loft('Justaucorps • maille',1,[(139,0,-12,33,37),(159,0,-8,72,48),(190,0,-2,106,65),(227,0,-1,115,74),(257,0,0,113,72),(278,0,1,104,68),(307,0,0,98,65),(346,0,0,89,61),(384,0,0,86,60),(414,0,-4,88,56),(449,0,-6,77,52)],lining,(531,262),(36,33),.81,sculpt=anatomy,mat=.224,skin=poids_torse)
    jacket(A)
    padding(A)
    rosary(A)

def padding(A):
    """Two dorsal-rib protectors meet under the jaw, above the necklace."""
    for s in (-1,1):
        def dye(p,t,v):
            x,y,z=np.moveaxis(p,-1,0)
            h=y+abs(x)*.39
            k=.238+.218*sin(t*4.22)+.081*cos(11*t-v*3)
            q=stain('221b2c','5c4762',k)
            q=panel(q,h-222,1.41,'b494a8',.52)
            q=panel(q,t-.117,.032,'916484',.53)
            q=show(q,'15101f',band(h,207,215)*band(t,.196,.745)*.796)
            q=show(q,'94617a',line(h-211,2.1,1.32)*band(t,.277,.598)*.68)
            q=show(q,'b08577',line(h-211,1.96,.68)*band(t,.173,.22)*.88)
            return q
        cut(A,'Empiècement • torse',1,s,[
            [(3,184,56),(17,184,56),(32,181,54),(48,179,49)],
            [(3,191,67),(18,192,69),(34,192,66),(46,190,57)],
            [(4,207,71),(21,206,74),(33,203,72),(44,200,62)],
            [(4,223,76),(22,218,78),(31,213,76),(42,211,65)],
            [(6,234,74),(25,229,79),(32,222,72),(42,217,64)]
        ],dye,res=(12,9),tex=(113,81),mat=.443,outline=.327)
        for i in range(3):
            y=309+i*6
            A.tube('Maille • chevrons',1,[(0,y,63),(7*s,y-3,63),(15*s,y-7,65),(20*s,y-10,63)],1.683,'d9376a',.258,6,6,.162,skin=poids_torse)

def jacket(A):
    # Closed curve along the back, two fitted lapels, structured folded hem.
    shape=[
        (158, 66, 53,-7,.43,0,-3),
        (171, 92, 63,-3,.405,3,-2),
        (186,111, 76,-3,.383,3, 0),
        (211,126, 87,-2,.388,3, 1),
        (238,128, 89,-1,.378,3, 1),
        (264,123, 86,-1,.368,4, 2),
        (285,119, 82,-1,.33,5, 3),
        (299,120, 80,-2,.319,4, 2),
        (317,114, 77,-2,.297,5, 1),
        (327,115, 77,-1,.312,6, 1),
        (332,113, 75,-2,.317,6, 0),
        (334,106, 69,-2,.331,6, 0),
        (331, 94, 62,-2,.325,6, 0),
    ]
    waves=[(.176,.034,-3.7,.04,-1.3),(.33,.041,3.4,.051,1.61),(.416,.032,-4.81,.071,2.38),(.458,.026,2.21,.044,.83),(.546,.031,-5.3,.102,.3),(.667,.021,-2.95,.044,.2),(.709,.026,2.66,.054,.26),(.774,.029,-4.53,.031,.6)]
    def cutline(a,v):
        t=smooth((v-.061)*9)*smooth((.852-v)*12)
        return (ridges(a,v,waves)+1.78*sin(6*a-v*4)+1.21*cos(10*a+9*v))*t
    def body(u,v):
        y,w,d,z,gap,lapel,tug=np.moveaxis(spline(shape,v[:,0:1]),-1,0)
        t=u*2-1
        a=pi+t*(pi-gap)
        fold=cutline(a,v)
        x=(w+fold)*power(sin(a),.84)
        z=z+(d+fold)*power(cos(a),.864)+lapel*abs(t)**3
        y=y+6.6*abs(t)**5+tug*sin(a*4+v*12)+1.4*sin(3*a-v*4)
        return np.stack((x,y,z),-1),a
    def shell(p,a,v):
        x,y,z=np.moveaxis(p,-1,0)
        front=smooth((z+2)/26)
        q=.73-.45*v+.118*cos(7*a-v*4)+.04*sin(13*a+5*v)
        cloth=stain('231343','63379a',q)
        cloth=satin(cloth,cutline(a,v),.091)
        edge=abs(pi-a)
        yoke=y-.24*abs(x)
        cloth=show(cloth,'20192f',smooth((201-yoke)/3)*.865)
        cloth=panel(cloth,yoke-200,1.15,'bb94f3',.78)
        cloth=panel(cloth,yoke-204,.81,'fa7a9a',.51)
        # A three-ink mask divided into a shaded halo, bone lacquer and ember.
        back=1-front
        dx=-x/69.1
        dy=(y-265.1)/58.62
        cloth=show(cloth,'150c21',back*HALO(dx,dy)*.919)
        cloth=show(cloth,'e0c3f5',back*BONE(dx,dy)*.893)
        cloth=show(cloth,'ff2e62',back*EMBER(dx,dy)*.974)
        cloth=show(cloth,'160f29',line(edge-1.773,.096,.018)*.62)
        cloth=ink_stitch(cloth,edge-1.706,.012,v,'9b82b7',34)
        cloth=panel(cloth,edge-1.841,.012)
        for off in (.016,.086):
            cloth=panel(cloth,edge-2.502-off,.013,'cdb8d8',.72)
        slash=y-.776*abs(x)
        cloth=show(cloth,'130f23',line(slash-218,7,1.17)*band(abs(x),62,95,1.5)*front)
        cloth=show(cloth,'fa3573',line(slash-217,2.21,1.07)*band(abs(x),67,90,1.5)*front*.95)
        hem=stain('140e23','3e2d58',.515+.234*sin(a*96))
        cloth=lerp(cloth,hem,smooth((v-.729)*81)[...,None])
        cloth=panel(cloth,v-.724,.008,'b595cd',.51)
        cloth=ink_stitch(cloth,v-.788,.008,a,LILAC,10)
        return weave(cloth,a,v)
    A.surface('Veste courte • foudre',1,body,shell,(826,336),(55,32),.142,.214,.74,skin=poids_torse)
    for s in (-1,1):
        def trim(u,v):
            angle=(u*2-1)*pi
            t=power(sin(angle),.413)
            d=power(cos(angle),.613)
            pp,_=body((1-s)*.5+s*(.003+.015*t),v)
            # Width accounts for the flattening of the elliptical front.
            pp[...,0]+=s*t*2.7
            pp[...,2]+=d*4.74+1.71
            pp[...,1]+=1.3
            return pp,angle
        def pied(p,a,v):
            t=power(sin(a),.413)
            q=stain('1a1125','43314e',.31+.073*cos(a*2)+.246*sin(a))
            q=show(q,'835ca2',band(t,.51,.796,.061))
            q=ink_stitch(q,t-.612,.08,v,'ffdcff',49)
            q=show(q,'1b101c',line(t+.69,.214,.072))
            q=show(q,'bfa4ad',band(t,-.826,-.541,.041)*smooth((sin(v*91*pi)-.18)*2))
            q=show(q,ROSE,band(t,-.48,-.236,.051))
            q=show(q,'9a6f51',band(v,.642,.721)*band(t,-.711,.412,.12))
            q=panel(q,v-.682,.014,'fbc889',.826)
            return q
        A.surface('Revers • fermeture',1,trim,pied,(107,268),(14,26),.296,.075,.53,skin=poids_torse,wrap=True,caps=True,inside=s<0)
        for t in [-.012,.018]:
            vv=np.linspace(.05,.817,24)[:,None]
            pp,_=body(np.full_like(vv,(1-s)*.5+s*t),vv)
            pp=pp[:,0];pp[:,2]+=2.7
            A.tube('Revers • biais',1,pp,1.46,INK,.18,5,21,.29,skin=poids_torse)

def rosary(A):
    # The upper row passes behind the hood. A silk cord loops through every
    # stone to the bronze medallion. The temple crest is cast into the stone.
    points=np.array([[69,168,18],[84,181,45],[87,195,65],[79,211,80],[66,226,91],[49,238,98],[28,249,102],[0,255,100]],float)
    for s in (-1,1):
        path=points*[s,1,1]
        A.tube('Cordon',1,path,4.5,'bf6d52',.19,7,23,.32)
        for j,pt in enumerate(path[1:-1]):
            r=10.4 if j==0 else 11.6 if j<4 else 12.15
            def jade(p,a,v):
                k=.219+.19*sin(4*a+v*5)+.253*sin(a*2.3-v*8)
                q=stain('150e20','514060',k)
                if j==4:q=stain('991940','ec295d',k)
                q=show(q,'cfa775',line(v-.5-.21*sin(a-.12),.018,.021)*float(j%2==0)*.91)
                return q
            puff(A,'Chapelet • onyx',1,pt,r,jade,.517,segs=11,steps=8)
        d=unit(path[-2]-path[-1])
        A.cap('Chapelet • embase',1,path[-1]+d*11,d,6,9.3,'a46d4a',.7,10,.21)
    center=points[-1]
    def enamel(p,a,v):
        x,y,z=np.moveaxis(p,-1,0)
        q=stain('4c1025','f02259',.72+.29*cos(a*4-v*5))
        q=show(q,'ffc889',MON(x/15.8,(y-center[1])/15.8)*.92)
        return q
    puff(A,'Chapelet • grenat',1,center,16.3,enamel,.522,segs=16,steps=12,outline=.57)
    A.tube('Chapelet • attache',1,[[0,268,98],[0,278,101],[0,287,100]],3.71,old_gold,.58,7,7,.28)
    A.loft('Chapelet • sceau',1,[(280,0,101,5.7,3.7),(283,0,101,8.52,4.2),(293,0,100,6.6,3.8),(299,0,98,1.1,1.76)],old_gold,tex=(69,58),res=(10,7),mat=.67,square=.71)
