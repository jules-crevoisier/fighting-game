"""FANGSHIFT · jambes d'Echo. Plis en V, dix bagues, cou-de-pied et quatre doigts."""
from etch import *
from fit import recipe,to_game

DARK='141417'
METAL='363639'
CAST='444447'
RIM='70706f'
TAPE='27272a'
SILVER='96938b'

def legs(A):
    for s in (-1,1):
        pants(A,s)
        hinge(A,s)
        foot(A,s)

def pants(A,s):
    p=find(A,'Sarouel • plis',s)
    m=Mount(A,p,flip=s<0)
    t=Ink(p,'1f1f22',(375,316),s<0).brush(3.12)
    u,v=t.U,t.V
    t.tone('08090c',.66*smooth((.402-v)*5.))
    t.tone('121318',.41*smooth((abs(sin(u*2*pi))-.526)*3.))
    t.tone('08080b',.81*smooth((v-.844)/.157))
    from tucks import knee_ink
    knee_ink(t,s)
    t.tone('101014',field(v-.036*sin(2*pi*u+.17*s),[(.775,.021,.67),(.842,.019,.75),(.899,.023,.67)]))
    t.tone('48474a',field(v-.026*sin(u*pi*4),[(.805,.016,.44),(.878,.011,.39)]))
    t.path([(.388,.31),(.374,.527),(.294,.648),(.401,.568),(.453,.402)],'101014',2)
    for x in [.167,.323,.651,.726,.837]:
        t.path([(x,.21),(x,.544),(x+.013,.791)],'15161a',2)
        t.sewn([(x-.009,.228),(x-.009,.534),(x+.004,.801)],3.7,1.9,'736e67',.56)
    # Plans d'ombre biseautés, alternés avec la jambe opposée.
    folds=[
      [(.084,.425),(.204,.531),(.103,.513),(.023,.561)],
      [(.029,.662),(.136,.602),(.212,.618),(.177,.61)],
      [(.29,.348),(.331,.561),(.39,.621),(.325,.584)],
      [(.338,.625),(.402,.647),(.564,.733),(.316,.697)],
      [(.419,.71),(.46,.656),(.69,.589),(.537,.662)],
      [(.515,.772),(.694,.739),(.779,.671),(.625,.757)],
      [(.541,.526),(.604,.521),(.681,.417),(.643,.545)],
      [(.781,.391),(.82,.534),(.913,.567),(.861,.581)],
      [(.066,.769),(.178,.699),(.247,.691),(.133,.707)],
      [(.061,.869),(.305,.846),(.135,.831)],
      [(.295,.819),(.515,.812),(.375,.773)],
      [(.402,.884),(.562,.844),(.681,.912),(.519,.87)],
      [(.606,.777),(.644,.746),(.817,.76),(.73,.766)],
      [(.821,.653),(.919,.678),(.988,.592),(.921,.708)]
    ]
    for j,f in enumerate(folds):
        if j in ([1,8,2] if s<0 else [4,9,13]):continue
        hue='0c0c10' if j%3 else '373739'
        t.poly(f,hue,.87)
        t.path(f[:3],DARK,1.6,.68)
        t.path([(x,y-.012) for x,y in f[:2]],'5b5956',1,.38)
    t.rect(.081,.94,.918,.961,'252527',.73,'131317',1)
    if s>0:
        t.rect(.477,.302,.618,.629,'272729',border='131317',width=2)
        t.rect(.514,.485,.528,.629,'c5c2b9',.85)
        t.rect(.503,.527,.536,.541,'cac3b7')
        t.rect(.504,.587,.538,.601,'cdc9b7',.88)
        barcodes(t,.546,.512,.045,.086,'b8b2a7',.83)
        t.path([(.514,.57),(.528,.562),(.571,.58)],'131318',1.64,.9)
        t.hatch(.591,.534,4,(.008,-.007),(.004,.045),'8d8a85',.78)
        distress(t,'202024',.064)
    else:
        t.rect(.519,.343,.533,.581,'a5a199',.82)
        t.rect(.558,.304,.563,.383,'474644')
    t.end(.91,1.53)
    if s>0:
        q=m.relief('Sarouel • patte',[(.613,.233),(.631,.354),(.646,.468)],[(.673,.251),(.691,.351),(.691,.44)],'26262a',depth=4,res=(6,8),mat=.17)
        t=Ink(q,'313135',(63,67)).brush(2.7)
        t.rect(.161,.435,.832,.836,'3c3b39',border=DARK,width=1.36)
        t.path([(.21,.541),(.806,.541)],'747070',2)
        t.end(.97)
    m.seam('Pli • revers',[(0,.923),(.33,.922),(.66,.917),(1.,.923)],'141419',2.4,.51,33,mat=.13,sides=5)
    m.seam('Pli • ourlet',[(0,.983),(.33,.989),(.66,.982),(1.,.983)],'1b1b1d',3.3,.97,33,mat=.138,sides=5)

def bearing(A,n,b,xyz,axis,r,wide=False):
    axis=unit(np.array(axis,dtype=float))
    for j,(scale,h,z,c) in enumerate([(1.,6,-2,'191a1d'),(.836,3.8,4,'555456'),(.617,3.,7.,'262629'),(.447,2.1,10.,'444346'),(.205,1.6,12.,'1e1e21')]):
        q=stud(A,n,b,(np.array(xyz)+axis*z)*.001,axis,r*scale,c,h,segs=15 if j<3 else 9,mat=.61,line=.37)
        if j in (0,1,3):
            i=Ink(q,c,(85,28))
            i.tone('121318',smooth((cos(i.U*(16 if j!=3 else 8)*pi)-.71)*4.)*smooth((.86-i.V)*5))
            i.rect(0,.61,1.,.715,'777575',.74)
            i.end(.81,.64)
    if wide:
        pipe(A,n,b,[np.array(xyz)+axis*16+[0,-7,-3.6],np.array(xyz)+axis*16+[0,7,3.6]],1.5,'575454',.52,5,3)

def hinge(A,s):
    calf=7 if s<0 else 13
    joint=recipe('echo','knee_hinge_joint')
    p=find(A,'Prothèse',s)
    i=Ink(p,'242428',(199,205)).brush(3.4)
    i.tone('15151a',.64*smooth((i.V-.31)*5.))
    for x in [.12,.26,.357,.45,.549,.651,.795,.931]:
        i.rect(x,.131,x+.018,.912,'101015')
        i.rect(x+.014,.211,x+.018,.909,'5b5b59')
    i.rect(.326,.047,.678,.319,'3c3b3b',border='17181c',width=2)
    i.poly([(.373,.092),(.402,.188),(.538,.202),(.634,.111),(.58,.226),(.384,.216)],'121216',border='15151a')
    i.end(.72,.86)
    q=find(A,'Genou',s)
    i=Ink(q,'37373b',(157,59)).brush(3.55)
    for x in [.114,.164,.282,.678,.789,.878]:
        i.rect(0,x,1.,x+.092,'1a1b1d')
        i.path([(.0,x+.008),(1.,x+.008)],'656566',1.62)
    i.tone('101014',.51*smooth((abs(cos(i.U*4*pi))-.87)*7))
    i.end(.66,1.48)
    center=to_game(joint['center_m'])*[s*1000,1000,1000]
    # La fourche solidaire de la cuisse entre dans le soufflet sous le pantalon.
    thigh=calf-1
    root=center+[0,66,-2]
    pipe(A,'Genou • fourche',thigh,[root,center,center+[0,-22,-1]],35.,'252529',.46,13,7)
    for j in (-1,1):
        gap=np.array([34*j,0,0])
        pipe(A,'Genou • remontée',thigh,[root+gap-[0,19,0],center+gap,center+gap-[0,25,-2]],9.,'38383c',.41,7,5)
    # Un axe intérieur et un capot extérieur, ouverts entre les deux jambages.
    bearing(A,'Genou • disque',calf,(212*s,467,9),(s,0,0),31.6,True)
    stud(A,'Genou • disque',calf,[.126*s,.466,.009],[-s,0.,0.],26.41,'252529',4.2,12)
    m=Mount(A,p,flip=s<0)
    for j in (-1,1):
        def half(points):return [(.5+u*j,v) for u,v in points]
        q=m.relief('Genou • griffe',half([(.137,.027),(.061,.123),(.062,.193),(.0,.316)]),half([(.261,.031),(.224,.105),(.171,.21),(.166,.299)]),'424241',depth=6.9,res=(8,8),mat=.52,soft=.19)
        i=Ink(q,'424241',(58,79)).brush(3.41)
        i.poly([(.2,.19),(.76,.283),(.695,.55),(.223,.789)],'3c3d3f',border='1a1a1d',width=1.32)
        i.path([(.298,.319),(.298,.698)],RIM,2)
        i.end(.66,2.1)
    rings=[p for p in A.parts if p['name']=='Insert de tibia' and np.mean(p['p'][:,0])*s>0]
    assert len(rings)==recipe('echo','shin_ribbed_segments')['array_count']
    for j,q in enumerate(rings):
        x,y,z=q['p'].T;u,v=q['uv'].T
        # Entretoise en retrait au dos, petits chants affûtés à l'avant.
        relief=1.-.174*smooth((.175-abs((u+.5)%1-.5))/.088)
        z[:]=(z-z.mean())*relief+z.mean()
        y+=.00181*cos((u-.5)*8*pi)
        normals(q)
        i=Ink(q,'474746' if j<5 else '3b3c3d',(185,47),s<0).brush(3.1)
        i.rect(0,.0,1.,.204,'242427')
        i.rect(0,.767,1.,.954,'242428')
        i.rect(0,.221,1.,.271,'71706c')
        i.rect(0,.684,1.,.719,'1c1c20')
        for u in [.123,.259,.346,.624,.739,.851]:
            i.rect(u,0,u+.012,1.,'18181e')
            i.rect(u+.017,.229,u+.024,.61,'6a6965')
            i.rect(u-.028,.357,u-.011,.51,'28282b')
        i.poly([(.371,.31),(.408,.613),(.594,.621),(.628,.304),(.598,.721),(.385,.707)],'242428',.92)
        if j in (1,2,4,8):
            i.rect(.461,.388,.518,.496,'8c8881',.84)
        if j in (1,3,7):
            i.rect(.751,.327,.881,.583,'1d1d1f')
            i.rect(.777,.404,.833,.482,'85837a')
            m=Mount(A,q,flip=s<0)
            m.tab('Insert • cavalier',.649,.084,.783,.939,'303033',depth=3.63,res=(6,4),mat=.531)
            m.stud('Insert • vis',(.728,.413),3.7,'706d69',2.9,3.89,8)
        i.end(.76,2.69)
    # Descente arrière du renvoi en acier. Toutes les cotes sont en mm.
    arm=recipe('echo','ankle_hydraulic_actuator')
    tip=to_game(arm['top_m'])*[1000*s,1000,1000]
    c=to_game(arm['bot_m'])*[1000*s,1000,1000]
    def shaft(name,start,end,r,tint):
        q=pipe(A,name,calf,[lerp(tip,c,start),lerp(tip,c,end)],r,tint,.774,10,5)
        i=Ink(q,tint,(67,45))
        i.tone('bbb7ac',.52*smooth((cos(i.U*pi*4)-.68)*4))
        i.rect(.0,.013,1.,.148,'232328')
        i.rect(.0,.844,1.,.998,'19191c')
        i.end(.67,.84)
    shaft('Servomoteur',.0,.496,15.4,'36363a')
    shaft('Servomoteur',.481,.531,17.4,'545457')
    shaft('Servomoteur',.505,.82,8.2,'686969')
    shaft('Servomoteur',.787,.871,13.2,'313135')
    pipe(A,'Câble',calf,[(204*s,493,-28),(217*s,451,-44),(226*s,396,-61),(214*s,364,-52)],3.7,'19191c',.12,6,14)
    pipe(A,'Câble',calf,[(198*s,294,-57),(209*s,264,-79),(216*s,191,-89),(201*s,127,-77)],2.65,'16161a',.14,6,16)
    q=m.tab('Genou • demi-étui',.892,.194,1.108,.556,'29292d',depth=8.3,res=(8,11),mat=.49)
    i=Ink(q,'333335',(84,111)).brush(2.9)
    i.rect(.212,.156,.795,.973,'232329',border='15151a',width=2,bevel=.043)
    i.rect(.334,.249,.655,.956,'101115',border=RIM,width=2)
    i.end(.62,2.3)
def arch(A,n,b,s,rows,tint,res=(16,12),mat=.54,corner=.676,fy=0):
    """Sections transversales de la coque en mm du talon à l'extrémité.
    (profondeur z, centre x, centre y, demi-largeur, hauteur, torsion latérale).
    """
    data=np.asarray([list(row)+[0]*(6-len(row)) for row in rows],float)
    length=np.linalg.norm(np.diff(data[:,:5],axis=0),axis=-1)**.79
    arc=np.r_[0,np.cumsum(length)]
    f=PchipInterpolator(arc/arc[-1],data)
    def surface(u,v):
        z,x,y,w,h,roll=np.moveaxis(f(v),-1,0)
        theta=2*pi*u-pi
        cs=power(cos(theta),corner)
        sn=power(sin(theta),corner)
        return np.stack((s*x+w*sn,np.maximum(y+h*cs+s*sn*roll,fy),z),axis=-1)*.001,theta
    p=A.surface(n,b,surface,tint,(3,3),res,mat,.186,.673,wrap=True,caps=True)
    p['n']*=-1
    return p

def foot(A,s):
    data=recipe('echo','foot_clawed_mechanical')
    b=8 if s<0 else 14
    axle=to_game(data['ankle_m'])*[1000*s,1000,1000]
    # Talon, patin inférieur et œillet de liaison.
    p=arch(A,'Tarse • talon',b,s,[(-132,205,20,29,16),(-126,205,23,36,22),(-105,205,25,39,25),(-83,205,34,41,33),(-61,205,33,39,31),(-58,205,30,31,26)],'323235',(16,10),corner=.43)
    i=Ink(p,'3b3a3b',(184,103),s<0).brush(3.8)
    i.rect(.0,0,.151,1.,'18191a')
    i.rect(.849,0,1.,1.,'18191a')
    for u in [.13,.35,.65,.87]:
        i.path([(u,.016),(u,.824)],DARK,2.)
        i.path([(u+.008,.026),(u+.008,.844)],'625e5e',1)
        i.rect(u-.049,.282,u+.036,.497,'272628',border=DARK,width=1.6)
        i.rect(u-.016,.354,u+.016,.439,'848077')
    i.rect(.161,.721,.416,.802,'242429')
    i.hatch(.188,.278,3,(.016,.005),(.03,.094))
    i.end(.89,2.4)
    for dx in (-20,20):
        x=axle[0]+s*dx
        pipe(A,'Câble • cheville',b,[(x,112,-41),(x+s*4,106,-86),(x+s*9,78,-101),(x,43,-87)],4.4,'1a191d',.13,7,10)
    pipe(A,'Vérin • patin',b,[(205*s,130,-78),(205*s,86,-86),(205*s,47,-92)],10.6,'414144',.57,9,7)
    bearing(A,'Tarse • axe',b,(s*243,50,-84),(s,0,0),14.)
    # Le cou-de-pied est nettement arqué entre la base et la voûte avant.
    p=arch(A,'Tarse',b,s,[(-84,205,55,18,14),(-56,205,79,31,28),(-42,205,101,32,31),(-25,206,98,36,39),(7,208,69,39,32),(31,209,46,46,26),(56,211,37,54,23),(74,214,31,56,19),(86,216,28,48,15)],'333336',(22,20),corner=.57)
    m=Mount(A,p,flip=s<0)
    t=Ink(p,'343438',(196,208),s<0).brush(3.4)
    t.tone('17171b',.62*smooth((abs(t.U-.5)-.31)/.036))
    t.poly([(.367,.151),(.663,.183),(.618,.611),(.559,.86),(.402,.849),(.316,.438)],'535353',.95,DARK,2)
    for u in [.216,.329,.647,.752]:
        t.path([(u,.021),(u,.427),(u+.016,.742),(u-.013,.906)],'17171c',1.97)
        t.path([(u+.006,.021),(u+.006,.427),(u+.023,.742)],'716e6b',1.35)
    for v in [.233,.422,.642,.78]:
        t.rect(.384,v,.615,v+.039,'1a1a1f',border='515150',width=1.13)
    t.path([(.37,.632),(.426,.527),(.563,.527),(.628,.652)],'8e8a81',1.31)
    t.end(.96,1.96)
    q=m.relief('Tarse • plastron',[(.443,.41),(.398,.512),(.361,.654),(.331,.733),(.39,.894)],
        [(.564,.41),(.601,.512),(.626,.654),(.699,.731),(.599,.894)],'424244',depth=6.9,res=(12,11),mat=.51,soft=.19,curve=True)
    i=Ink(q,'444445',(134,118)).brush(4.44)
    i.path([(.216,.844),(.136,.622),(.218,.136),(.761,.147),(.891,.619),(.772,.852)],'17171a',2)
    i.path([(.301,.203),(.726,.213),(.806,.411)],'969289',1.42)
    i.poly([(.282,.116),(.759,.131),(.731,.366),(.231,.469)],'353538',1,DARK,2)
    i.rect(.342,.202,.646,.299,'1b1b1e')
    i.poly([(.221,.772),(.657,.833),(.741,.789),(.666,.894)],'716f6b',.84)
    i.end(.81,2.62)
    for j in (-1,1):
        m1=Mount(A,p,flip=s*j<0)
        q=m1.relief('Tarse • renfort',[(.591,.237),(.61,.454),(.647,.597),(.679,.832)],[(.802,.279),(.834,.441),(.86,.637),(.823,.796)],'3d3d40',depth=7.1,res=(7,9),mat=.49)
        t=Ink(q,'3f3e40',(76,105)).brush(3.)
        t.poly([(.199,.105),(.728,.18),(.706,.65),(.271,.836)],'2a2a2e',1,DARK,1.4)
        t.path([(.217,.143),(.31,.602),(.32,.748)],'817f78',1.32)
        t.rect(.435,.378,.783,.473,'1a191d')
        t.end(.86,1.93)
        m1.stud('Tarse • vis',(.752,.689),5.5,'1c1d21',4.1,7.23,9)
    # Les disques sont coaxiaux à la vraie articulation, y compris au relevé.
    pipe(A,'Patte • axe',b,[axle-[43,0,0],axle+[43,0,0]],32.4,'2d2e31',.54,16,5)
    bearing(A,'Patte • roue',b,axle+[40*s,0,0],(s,0,0),31.,True)
    bearing(A,'Patte • roue',b,axle-[40*s,0,0],(-s,0,0),25.)
    # Appui avant indépendant pour chaque doigt. Le premier et le quatrième
    # se ferment plus tôt. Le second matérialise la longueur du patron.
    for j in range(data['claw_toe_count']):
        x0=213+(j-1.5)*27.24
        x1=218+(j-1.5)*34.4
        reach=[136,145,143,128][j]
        width=[17.6,17.4,17.2,17.3][j]
        q=arch(A,'Talon',b,s,[(48,x0,31,10,11),(61,x0,31,13.7,14),
            (80,(x0+x1)*.5,35,15.2,17.),(89,x1,30,width-2.5,13.5),
            (106,x1,21,width-1.43,12.7),(reach-13,x1,8.5,width-2.21,8.5),(reach-4,x1,6,width-4.,5.8),(reach,x1,6,width-5.,3.1)],
            '28282c',(12,12),mat=.53,corner=.667)
        t=Ink(q,'343437',(88,132),s<0).brush(3.61)
        t.tone('141419',.82*smooth((abs(t.U-.5)-.26)*7.))
        for v in [.154,.402,.461,.731]:
            t.rect(.089,v,.911,v+.027,'16161a')
            t.path([(.186,v+.031),(.865,v+.031)],RIM,1.2)
        t.rect(.279,.536,.668,.672,'4c4a4b',border='19191c',width=1.76)
        t.path([(.416,.719),(.472,.86),(.641,.963)],'777572',1.4,.74)
        t.end(.78,1.54)
        m=Mount(A,q,flip=s<0)
        for k in range(2):
            v=.142+k*.345
            d=m.relief('Talon • écaille',[(.306,v),(.214,v+.19),(.242,v+.246),(.387,v+.322)],[(.698,v),(.786,v+.19),(.771,v+.246),(.601,v+.322)],
                TAPE if k else '494847',depth=4.46-k*.81,res=(8,6),mat=.513,soft=.247)
            i=Ink(d,'38383b' if k else '494948',(68,67)).brush(1.82)
            i.poly([(.131,.218),(.231,.186),(.409,.762),(.537,.939),(.327,.851)],'1b1a1e',.86)
            i.path([(.277,.313),(.694,.311),(.667,.61)],'757471',1.41)
            i.end(.74,1.44)
        if j==3 or j==0:
            z=1 if j==3 else -1
            stud(A,'Talon • vis',b,[(x1+z*13)*s*.001,.034,.081],(s*z,0,0),7.14,'5e5e5e',2.4,10)
            stud(A,'Talon • vis',b,[(x1+z*15)*s*.001,.034,.081],(s*z,0,0),4.2,DARK,1.8,8)
