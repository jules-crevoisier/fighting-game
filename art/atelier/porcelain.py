"""Kiba · pièces de porcelaine, coutellerie de métal brossé et sergé à chevrons."""
from etch import *

ECRU='e9e7e4'
CARBONE='24242a'
ACIER='757378'
ACIDE='ff6746'
BRECHE='16151a'
PLIS='bfbec2'

def face(A):
    shell=find(A,'Masque • obsidienne')
    ink=Ink(shell,CARBONE,(628,342))
    u,v=ink.U,ink.V
    k=abs(u-.5)
    ink.brush(4.4)
    ink.tone('49484d',.87*smooth((.173-k)/.115)*smooth((.32-v)/.162))
    ink.tone('353338',.92*smooth((.172-k)/.155)*smooth((v-.41)/.059))
    ink.tone('141418',smooth((k-.13)/.13))
    ink.tone('15131a',.67*smooth((v-.655)/.176))
    ink.tone('777578',.38*smooth((.018-k)/.018)*smooth((v-.36)/.12)*smooth((.66-v)/.066))
    for s in (-1,1):
        m=Mount(A,shell,s<0)
        def flip(pts):return [(.5+x*s,y) for x,y in pts]
        def line(pts,c=INK,w=1,o=.93):ink.path(flip(pts),c,w,o)
        def fill(pts,c,o=1.):ink.poly(flip(pts),c,o)
        fill([(.0,.346),(.026,.397),(.049,.409),(.053,.468),(.038,.54),(.019,.647),(.012,.472)],'211f25')
        fill([(.0,.388),(.012,.392),(.029,.473),(.026,.566),(.013,.614)],'434147')
        line([(.028,.564),(.027,.487),(.014,.417)],'717076',1)
        fill([(.022,.345),(.044,.287),(.158,.191),(.161,.315),(.107,.383),(.044,.416),(.022,.382)],'181419')
        fill([(.026,.346),(.055,.269),(.126,.196),(.143,.212),(.075,.266)],'29262b')
        fill([(.024,.404),(.059,.416),(.151,.31),(.092,.422),(.072,.524)],'474249')
        line([(.02,.38),(.019,.422),(.032,.472)],'0e0e14',2,.95)
        line([(.026,.398),(.078,.409),(.123,.361)],'887c7d')
        line([(.064,.417),(.101,.389),(.124,.364)],'0f0d12')
        # Crown splits and the small slivers of lacquer above the eye.
        line([(.076,.056),(.086,.181),(.069,.218),(.038,.27)],'0d0d10',1.5)
        line([(.083,.175),(.071,.207)],'838082')
        fill([(.026,.27),(.049,.21),(.063,.201),(.043,.236)],'ab4639')
        fill([(.03,.259),(.041,.228),(.054,.211)],'ff7959')
        # The cheek follows three hand-drawn facets through to the chin.
        fill([(.078,.461),(.125,.397),(.195,.334),(.202,.663),(.133,.771),(.059,.782),(.035,.715)],'0f1015')
        fill([(.103,.49),(.157,.466),(.189,.499),(.163,.509),(.112,.554)],'4b494f')
        fill([(.1,.546),(.14,.52),(.194,.448),(.163,.651),(.104,.726),(.061,.739)],'35343a')
        line([(.045,.752),(.086,.705),(.103,.627),(.119,.614),(.141,.547)],'948e8b')
        fill([(.025,.683),(.052,.669),(.055,.697),(.043,.763),(.028,.77)],'141217')
        line([(.054,.613),(.04,.66),(.04,.733),(.025,.761)],'151217')
        fill([(0,.837),(.084,.779),(.155,.724),(.087,.867),(0,.959)],'3e3b3e')
        line([(.002,.875),(.037,.872),(.055,.845)],'18171c')
        # Lens and recessed channel. The profile closes at both ends.
        def glass(name,start,end,y0,y1,thickness,height,paint,metal):
            def uv(u,v):
                x=start+(end-start)*u
                edge=np.power(np.maximum(0,sin(u*pi)),.68)
                y=lerp(y0,y1,u)+.012*sin(u*pi*1.16)+(v-.5)*(.005+thickness*edge)
                return np.stack((.5+x,y),-1)
            part=m.surface(name,uv,lambda u,v:height+1.6*sin(v*pi)*sin(u*pi),paint,(12,5),metal,.33,.41)
            return part
        glass('Masque • orbite',.012,.151,.376,.232,.088,1.56,'100e14',.18)
        eye=glass('Iris • vermeil',.021,.124,.367,.284,.051,4.24,ACIDE,.04)
        g=Ink(eye,'e63423',(119,42))
        g.tone('ff6044',np.exp(-3.85*(g.V-.578)**2)*smooth((1.17-g.U)*.913))
        g.tone('ff9d67',np.exp(-220.*(g.V-.638)**2)*.57*sin(g.U*pi))
        g.end(.3)
        m.relief('Masque • arcade',[(.508,.316),(.531,.284),(.613,.173),(.661,.166)],[(.516,.349),(.547,.298),(.617,.207),(.657,.212)],'302d31',3.3,-1,(6,10),.35,.24,.49)
        malar=m.relief('Mâchoire • écaille haute',[(.688,.378),(.642,.437),(.595,.492),(.552,.659)],[(.697,.433),(.662,.524),(.632,.584),(.575,.712)],'605d61',5.1,-.38,(8,13),.54,.48,.22)
        p=Ink(malar,'514f54',(72,138))
        p.poly([(.03,.0),(.38,.09),(.65,.39),(.42,.85),(.24,.982),(.11,.77)],'898587')
        p.path([(.25,.3),(.22,.62),(.345,.921)],'b8b2ad')
        p.path([(.83,0),(.78,.28),(.617,.64),(.694,.9)],'29272b',1.4)
        p.end(.77,.51)
        m.relief('Mâchoire • jugulaire',[(.555,.72),(.585,.712),(.628,.673),(.698,.522)],[(.525,.817),(.616,.786),(.681,.677),(.707,.538)],'3d393f',4.72,-.3,(9,9),.48,.46,.38)
        m.seam('Mâchoire • joint',[(.519,.805),(.553,.776),(.581,.697),(.637,.634),(.682,.531)],'111115',1.41,3,14)
    ink.poly([(.462,.638),(.48,.599),(.52,.599),(.538,.638),(.51,.705),(.49,.705)],'131217',1,'0e0e14',1)
    ink.poly([(.479,.614),(.489,.608),(.516,.61),(.523,.624),(.489,.632)],'47444a')
    ink.end(.74,.53)
    M=Mount(A,shell)
    M.relief('Masque • truffe',[(.49,.608),(.466,.634),(.495,.714)],[(.51,.608),(.534,.634),(.505,.714)],'19171d',3.,-.36,(10,6),.5,.57,.11)
    M.relief('Mâchoire • menton',[(.434,.757),(.441,.806),(.465,.837)],[(.566,.757),(.559,.806),(.535,.837)],'747278',5.7,-.5,(10,6),.52,.47)
    for s in (-1,1):
        p=find(A,'Pavillon',s)
        m=Mount(A,p,s<0)
        u,v=p['uv'].T
        delta=np.minimum(1,abs((u-.5)/.275))
        hollow=sin(v*pi)*np.maximum(0,1-delta**2)
        p['p'][:,2]-=hollow*.011
        p['p'][:,0]=p['p'][:,0]*(1.+.11*sin(v*pi))-.009*s*v
        normals(p)
        Ink(p,'202026',(159,184),s<0).brush(3).poly([(.298,.865),(.332,.491),(.5,.12),(.641,.49),(.7,.872),(.432,.937)],'111015').path([(.389,.585),(.471,.265),(.497,.18),(.581,.411)],'66656a',2,.88).end(.56)
        m.relief('Pavillon • arête',[(.371,.556),(.432,.655),(.47,.847)],[(.512,.467),(.585,.543),(.613,.913)],'3a383f',3.2,-1,(5,7),.46,.37)
        m.seam('Pavillon • bord externe',[(.249,.86),(.284,.57),(.374,.319),(.483,.094),(.584,.237),(.678,.509),(.741,.733)],'34333b',1.67,.88,17)
def hood(A):
    p=find(A,'Capuche • sergé')
    tex=Ink(p,ECRU,(794,479)).brush(4.8)
    x,y=tex.U,tex.V
    # Diffuse highlights along the grain of the creases and the rolled inner brim.
    f=y+.068*sin((x-.51)*pi*4.4)
    tex.tone('817f83',field(f,[(.768,.026,.29),(.841,.013,.26),(.921,.019,.26)])*smooth((.394-abs(x-.5))/.13))
    tex.tone('aeaeb1',.84*smooth((y-.667)/.287))
    tex.tone('f4f3f0',.87*smooth((.143-np.minimum(x,1-x))/.142))
    tex.poly([(.416,.596),(.493,.531),(.526,.534),(.585,.61),(.506,.59)],'97969a',.66)
    tex.poly([(.427,.741),(.476,.727),(.517,.686),(.599,.723),(.514,.712)],'7d7a80',.46)
    tex.poly([(.454,.82),(.492,.791),(.557,.79),(.514,.823)],'4b4b50',.37)
    tex.hatch(.401,.612,6,(.003,-.002),(.012,-.022),'767579',.55)
    for i in [0,1]:
        def face(poly):return [(1-x if i else x,y) for x,y in poly]
        tex.poly(face([(.148,.376),(.199,.378),(.191,.487),(.134,.488)]),'4b4b4f',.99,'26272b',1,depth=.68)
        tex.poly(face([(.148,.38),(.198,.38),(.196,.393),(.147,.393)]),'88858a',.56)
        tex.poly(face([(.162,.576),(.24,.669),(.269,.701),(.184,.671),(.133,.59)]),'b5b3b8',.72)
        tex.poly(face([(.25,.516),(.337,.682),(.291,.656)]),'a3a2aa',.41)
        tex.poly(face([(.011,.62),(.024,.538),(.055,.522),(.04,.55)]),'9998a1',.52)
        tex.path(face([(.004,.098),(.008,.205),(.013,.41),(.017,.562),(.017,.919)]),'4e4c4e',1,.73)
        tex.sewn(face([(.021,.119),(.02,.421),(.023,.785),(.02,.923)]),5,2,'a4a19e',.77)
        tex.path(face([(.0,.212),(.069,.233),(.136,.274)]),'7e7b80',1,.34)
        tex.path(face([(.316,.074),(.296,.21),(.277,.465),(.264,.571)]),'bebdc0',1,.71)
        tex.poly(face([(.012,.402),(.073,.451),(.013,.427)]),'c1bec0',.61)
    tex.end(1.13,.37)
    m=Mount(A,p)
    for u in (0.,1.):
        # Fabric thickness returns over the lining, even in profile.
        direction=1 if u==0 else -1
        rim=m.surface('Capuche • ourlet',lambda x,y:np.stack([u+direction*.004*(x-.5),.287+.705*y],-1),
          lambda x,y:1.75-11.9*x,ECRU,(4,28),.087,.41,.42)
        tex=Ink(rim,ECRU,(32,186))
        tex.rect(.53,0.,1,1,'747178').rect(.766,0.,1,1,'29282b').end()
def relax(A):
    # Les biais sont à présent posés sur le panneau cousu lui-même.
    A.parts[:]=[p for p in A.parts if p['name'] not in ('Capuche • passepoil','Capuche • couture dorsale')]
    for p in A.parts:
        if p['name']=='Sarouel • plis':
            x,y,z=p['p'].T
            fold=smooth((.62-y)/.085)*smooth((z-.017)/.056)
            z-=fold*.049;y+=fold*.019
            normals(p)
            from suspension import harem
            harem(p)
        if p['name']=='Manche courte':
            grid=p['p'].reshape((*p['grid'],3))
            soft=gaussian_filter(grid,(.59,.66,0),mode=('nearest','wrap','nearest'))
            grid[:]=lerp(grid,soft,.39)
            grid[:,0]=grid[:,-1]=.5*(grid[:,0]+grid[:,-1])
            normals(p,.43)
    from kitsune import bias_cut
    bias_cut(A)
def sculpt(A):
    face(A)
    hood(A)
    bolero(A)
    harness(A)
    shoulder(A)
    neck(A)
    cyberarms(A)
    kusazuri(A)
    ornament(A)
    shins(A)
    from kitsune import finishes,boots
    finishes(A)
    boots(A)
    from silk import crown
    crown(A)
    import suspension
    suspension.bolero(A)
    suspension.arming_pad(A)
def bolero(A):
    tunic=find(A,'Kimono croisé')
    tunic['p'][:,2]*=1-.206*smooth((-tunic['p'][:,2]-.033)/.076)
    normals(tunic)
    m=Mount(A,tunic)
    ink=Ink(tunic,'38383d',(629,403)).brush(4.5)
    x,y=ink.U,ink.V
    ink.tone('17171d',smooth((.39-y)/.28)*smooth((.28-abs(x-.5))/.18))
    ink.tone('212125',.7*smooth((y-.623)/.06))
    ink.poly([(.369,.685),(.435,.75),(.515,.667),(.569,.586),(.542,.675),(.496,.726),(.45,.784)],'141217',.71)
    ink.poly([(.433,.724),(.482,.666),(.578,.546),(.515,.664),(.454,.743)],'56545b',.58)
    ink.poly([(.418,.824),(.516,.749),(.615,.635),(.574,.713),(.562,.726),(.544,.777),(.589,.712),(.537,.806)],'4f4d54',.78)
    ink.poly([(.447,.845),(.471,.797),(.546,.74),(.516,.81)],'111114',.92)
    ink.path([(.453,.832),(.489,.789),(.55,.74)],'131217',1,.84)
    ink.path([(.477,.664),(.491,.692),(.571,.58)],'17161c',1,.88)
    ink.hatch(.45,.69,4,(.003,-.003),(.01,.012))
    ink.poly([(.457,.123),(.543,.124),(.506,.318),(.492,.316)],'101014')
    for j in range(6):
        a,b=.454+j*.0044,.546-j*.0044;v=.101+j*.031
        ink.path([(a,v),(.5,v+.024),(b,v)],'636268',2,.82)
        ink.path([(a,v+.005),(.5,v+.029),(b,v+.005)],'0b0b0e',2,.99)
    ink.end(.87,.41)
    # Continuous overlapping laps. Right lap tucks below the left one.
    def fold(name,left,right,base,h=6,edge=INK,size=(7,14),curve=True):
        p=m.relief(name,left,right,base,h,-.5,size,.102,.41,.53,curve=curve)
        tex=Ink(p,base,(72,187)).brush(3)
        tex.tone(edge,.76*smooth((abs(tex.U-.5)-.307)/.175))
        tex.rect(.136,.04,.173,.984,'d4cfc5',.19).rect(.731,.014,.753,.93,'ece9e1',.1)
        tex.path([(.183,.08),(.191,.921)],edge,1,.6).path([(.8,.19),(.806,.958)],edge,1,.63)
        tex.end(.79,.33)
        return p
    fold('Kimono • patte écrue',[(.405,.023),(.428,.119),(.474,.265),(.511,.378)],[(.434,.009),(.451,.119),(.494,.256),(.532,.333)],'c7c0b4',6,'5c5855')
    fold('Kimono • col droit',[(.357,.018),(.402,.148),(.457,.336),(.486,.467)],[(.413,.022),(.431,.151),(.48,.318),(.519,.399)],'454448',8)
    fold('Kimono • liseré écru',[(.565,.008),(.544,.12),(.509,.241),(.48,.343)],[(.6,.02),(.565,.127),(.524,.265),(.493,.385)],'d8d1c4',8.4,'524f50')
    fold('Kimono • col gauche',[(.589,.01),(.562,.117),(.52,.272),(.481,.388),(.415,.586),(.351,.672)],[(.637,.01),(.595,.124),(.547,.299),(.51,.433),(.458,.602),(.39,.714)],'424347',11,INK,(8,20))
    m.seam('Kimono • ourlet',[(.579,.089),(.553,.148),(.518,.28),(.483,.392),(.434,.532),(.406,.59)],'15161b',1.53,6.6,20)
    # The mechanical undercollar hides the neck from low camera angles.
    for j in range(3):
        y=1464-j*14
        m2=strap(A,'Kimono • gorgerin',1,[(-67,y+11,55,-1,0,1.3),(-38,y+1,91,-.44,0,1),(0,y-7,112,0,0,1),(38,y+1,91,.44,0,1),(67,y+11,55,1,0,1.3)],15,5,'2b2a30',12,.49)
    for s in (-1,1):
        p=find(A,'Veste courte',s)
        m=Mount(A,p,s<0)
        ink=Ink(p,ECRU,(413,361),s<0).brush(6.6)
        u,v=ink.U,ink.V
        ink.tone('99969b',smooth((.212-abs(u-.36))/.114)*.62)
        ink.tone('8f8c92',.63*smooth((.193-v)/.183))
        ink.tone('686970',smooth((.07-u)/.044)*.52)
        ink.poly([(.116,.219),(.211,.312),(.242,.39),(.186,.344),(.174,.432),(.162,.382)],'a3a2aa',.51)
        ink.poly([(.231,.336),(.164,.47),(.199,.423),(.181,.532),(.135,.571),(.223,.514),(.267,.586),(.304,.248)],'706d75',.52)
        ink.poly([(.231,.513),(.168,.66),(.161,.729),(.187,.657),(.167,.903),(.236,.656),(.246,.718),(.293,.559)],'98969d',.6)
        ink.poly([(.047,.69),(.062,.594),(.079,.554),(.066,.679),(.035,.762)],'f8f6f2',.63)
        ink.poly([(.718,.236),(.666,.394),(.743,.318),(.86,.194)],'b3b0b1',.51)
        ink.poly([(.618,.378),(.676,.61),(.746,.626),(.7,.56),(.78,.422)],'86848b',.47)
        ink.poly([(.854,.734),(1.,.784),(1.,.821),(.925,.813)],'aeacb1')
        ink.poly([(.938,.842),(.998,.869),(1.,.88),(.971,.884)],'c7c6c7')
        ink.poly([(.989,.645),(.908,.586),(.922,.622)],'b3b1b8')
        ink.path([(.994,.067),(.99,.52),(.997,1.)],'56555a',1,.71)
        ink.rect(0,.976,1.,1,'cac9c8',.8)
        ink.sewn([(.003,.945),(.996,.945)],4,1.5,'636064')
        ink.sewn([(.186,.142),(.219,.366),(.219,.623),(.186,.964)],4,2,'433f42',.68)
        ink.path([(.153,.553),(.182,.51),(.193,.455)],'65626c',1,.57)
        ink.path([(.124,.118),(.195,.232),(.212,.353),(.23,.446)],'858087',1,.57)
        ink.hatch(.086,.95,6,(.007,0),(.01,-.017),'474349',.62)
        ink.hatch(.736,.779,5,(.005,0),(.007,-.012),'616069',.48)
        ink.hatch(.131,.502,6,(.004,-.003),(.005,.017),'5f5a66',.46)
        ink.end(.89,.34)
        # Doubled, piped edge at the jacket opening. The upper fold stands proud
        # of the front panel instead of curving through the inside layer.
        m.seam('Revers • couture',[(.003,.009),(.002,.34),(.003,.624),(.004,.987)],'494850',1.66,1.24,29)
        m.tab('Revers • entoilage',.004,.145,.061,.984,'e6e5e3',res=(5,22),depth=5.1,mat=.081,line=.37)
        m.surface('Revers • doublure',lambda u,v:np.stack([.002*u,v],-1),lambda u,v:-.9-u*11.,'78767a',(3,24),.08,.44)
        m.surface('Veste • bas',lambda u,v:np.stack([u,.998-.005*v],-1),lambda u,v:-v*9.,'565258',(27,3),.14,.36)
        lapel=m.relief('Revers • rabat',[(0,0),(.007,.152),(.012,.205),(.005,.305),(.003,.493)],[(.098,.009),(.142,.153),(.073,.164),(.089,.236),(.003,.485)],ECRU,lambda u,v:6+9.5*u*sin(v*pi),-1,(9,16),.103,.54,.43,1.18)
        t=Ink(lapel,'edeae6',(97,197))
        t.poly([(.18,.13),(.36,.185),(.53,.441),(.71,.727),(.63,.9),(.52,.627)],'d4d1d1')
        t.path([(.096,.03),(.106,.589),(.137,.916)],'4d494f',2,.78)
        t.path([(.852,.035),(.869,.266),(.826,.499),(.872,.836)],'59575a',2,.69)
        t.end(.63)
        m.seam('Revers • parement',[(.039,.021),(.082,.105),(.131,.151),(.076,.175),(.064,.269),(.004,.461)],'6b6567',1.52,6.,21,curve=False)
        pocket=m.relief('Veste • poche',[(.082,.616),(.189,.714)],[(.059,.658),(.172,.766)],ECRU,4.7,-.6,(5,8),.079,.41)
        t=Ink(pocket,'e1dfdd',(43,105))
        t.path([(.102,.09),(.092,.855)],'403f45',1,.48).path([(.864,.067),(.88,.96)],'18171d',2,.79).end()
        if s<0:
            tab=m.relief('Veste • ruban',[(.074,.34),(.073,.373)],[(.167,.37),(.163,.405)],'34343a',3.84,.23,(9,4),.26,.43)
            i=Ink(tab,'353339',(132,38))
            i.rect(.092,.386,.261,.62,'bdaf95').rect(.37,.347,.833,.41,'988f84')
            i.end(.7)
        # Thick return at the cuff and pressed two-colour bars.
        p=find(A,'Manche courte',s)
        m=Mount(A,p,s>0)
        tex=Ink(p,ECRU,(423,237),s>0).brush(5.3)
        u,v=tex.U,tex.V
        tex.tone('8e8d92',.61*smooth((u-.529)/.21)*smooth((v-.204)/.611))
        tex.tone('adaeb4',.43*smooth((.21-u)/.16)*smooth((v-.334)/.48))
        tex.poly([(.621,.242),(.633,.63),(.562,.423),(.602,.728),(.542,.613),(.593,.928),(.649,.921),(.698,.461)],'99989e',.58)
        tex.poly([(.539,.548),(.488,.788),(.428,.861),(.528,.714)],'a6a4a8',.75)
        tex.poly([(.374,.509),(.451,.774),(.439,.642),(.461,.682)],'c9c7c8')
        tex.poly([(.06,.68),(.127,.63),(.112,.76),(.078,.812)],'9c9b9e',.61)
        tex.rect(0,.939,1,1,'d7d6d3',.37)
        tex.path([(0,.942),(1,.942)],'6c6d6c',1,.59)
        tex.sewn([(0,.911),(1,.911)],5,2,'716c6a',.6)
        tex.hatch(.5,.814,3,(.008,-.009),(.027,-.08),'67636b',.62)
        tex.hatch(.143,.454,4,(.005,0),(.005,.021),'6a6769',.48)
        if s<0:
            for j,(k,g) in enumerate([(.411,.134),(.612,.077)]):
                tex.poly([(.167,k-.032),(.369,k+.032),(.366,k+g+.028),(.164,k+g-.028)],'343338',1,'18181d',2)
                tex.path([(.175,k-.017),(.363,k+.043)],'757378',1,.83)
                tex.path([(.176,k+g-.037),(.362,k+g+.014)],'25242b',2,.83)
        tex.end(.98,.56)
        m.seam('Manche • biais',[(0,1),(1,1)],'6c6969',1.43,.02,36)
        m.surface('Manche • revers',lambda u,v:np.stack([u,1.-.028*v],-1),lambda u,v:1-11*v,'b3b2b1',(34,3),.084,.52)
def harness(A):
    lead=strap(A,'Harnais • oblique',1,
       [(-96,1194,102,-.7,0,1),(-63,1219,137,-.5,0,1),(3,1257,154,.085,0,1),
        (74,1292,164,.27,0,1),(134,1332,162,.42,0,1),(156,1371,157,.61,.22,1),
        (175,1421,136,.64,.44,.82),(179,1471,94,.58,.84,.62),(174,1491,0,.35,1,.05),
        (162,1464,-84,.38,.72,-.63),(122,1394,-143,.43,.09,-.94),(81,1346,-155,.22,0,-1)],39,9,'27272b',35)
    buckle(lead,'Harnais • boucle acier',.14,.197,'626267')
    buckle(lead,'Harnais • fermeture',.249,.321,'403d44')
    buckle(lead,'Harnais • cosse',.374,.429,'37363a')
    lead.tab('Harnais • voyant',.203,.258,.788,.316,'a63428',depth=10.4,res=(6,6),mat=.44)
    lead.tab('Harnais • voyant',.285,.377,.744,.423,'be3e2e',depth=10.4,res=(5,6),mat=.45)
    lead.stud('Harnais • rivet',(.5,.283),5.,'222226',3,10.7)
    for k in (.202,.239,.342,.952,.568,.627,.686,.739):
        lead.tab('Harnais • tressage',.096,k,.901,k+.027,'323136',res=(7,4),depth=4.4,mat=.25,line=.4)
    for s in (-1,1):
        if s<0:
            secondary=strap(A,'Harnais • retour',1,[(-147,1410,33,-.28,1,.16),(-165,1471,-46,-.34,.9,-.31),(-155,1454,-101,-.28,.6,-.61),(-119,1396,-150,-.31,.1,-.97),(-81,1346,-154,-.1,0,-1)],38,8,'232326',16)
            buckle(secondary,'Harnais • rappel',.446,.68,'3c3b3e')
        band=strap(A,'Harnais • flanc',1,
           [(s*138,1334,130,.4*s,0,1),(s*198,1284,98,.62*s,0,.8),
            (s*224,1236,19,1*s,0,0),(s*212,1248,-65,.84*s,0,-.52),
            (s*138,1293,-132,.41*s,0,-1),(s*88,1335,-153,.2*s,0,-1)] if s>0 else
           [(-106,1201,105,-.2,0,1),(-194,1203,81,-.68,0,.64),(-216,1215,3,-.99,0,0),
            (-211,1237,-72,-.8,0,-.53),(-123,1302,-143,-.4,0,-1),(-88,1336,-153,-.2,0,-1)],36,9,'242429',21)
        buckle(band,'Harnais • rappel',.688,.784,'323236')
    back=strap(A,'Harnais • dos',1,[(-115,1338,-149,-.34,0,-.92),(-62,1337,-157,-.1,0,-1),(0,1336,-154,0,0,-1),(62,1337,-157,.1,0,-1),(115,1338,-149,.34,0,-.92)],43,8,'353438',18,.36)
    for v in (.084,.916):
        p=back.relief('Harnais • jonction',[(.099,v-.086),(.0,v-.037),(.12,v+.096)],[(.885,v-.086),(1.,v-.037),(.856,v+.096)],'48474b',8,-.4,(9,8),.49,.46)
        back.stud('Harnais • fixation',(.5,v),7,'151519',2.4,8)
    for v in (.242,.733):
        back.tab('Harnais • retour',.04,v,.96,v+.051,'1a191e',depth=5.1,res=(6,5))
def shoulder(A):
    for j in range(4):
        p=find(A,'Épaulière • segment '+str(j))
        m=Mount(A,p)
        ink=Ink(p,'e5e3e1',(342,106)).brush(4.2)
        u,v=ink.U,ink.V
        ink.tone('9999a4',smooth((.24-v)/.135)*.67)
        ink.tone('ffffff',smooth((v-.729)/.155)*.52)
        ink.rect(.002,.048,.998,.139,'28272a',border='1d1b20',width=2.)
        ink.rect(.002,.862,.998,.991,'c4c2c1',.88,border='4b494f',width=1)
        ink.path([(.008,.796),(.992,.796)],'96959a',1,.91)
        ink.path([(.007,.187),(.993,.187)],'fffaf1',2,.96)
        ink.path([(.028,.12),(.025,.818)],'98969a',1)
        ink.path([(.972,.12),(.975,.818)],'98969a',1)
        if j==1:
            x=.406
            ink.oval(x,.494,.074,.304,'ca5344',.98,'ad4038')
            ink.oval(x,.494,.058,.245,'eeece5')
            ink.oval(x,.494,.047,.197,'c75140')
            ink.poly([(x-.033,.621),(x+.002,.474),(x+.042,.559),(x+.038,.681),(x+.027,.68),(x+.022,.575),(x+.006,.641)],'e7e1d9')
            ink.poly([(x-.028,.378),(x-.016,.339),(x-.021,.484)],'fff5ec')
        else:
            ink.hatch(.572-j*.067,.562,5,(.009,.008),(.023,-.082),'545158',.44)
        ink.hatch(.153,.591,4,(.008,-.002),(.016,-.11),'39353a',.51)
        ink.end(.74,1.66)
        for u in (.127,.871):
            lock=m.tab('Épaulière • attache',u-.032,.009,u+.032,.552,'222127',depth=4.6,res=(6,5),mat=.45,line=.41)
            i=Ink(lock,'29272e',(36,69))
            i.rect(.343,.194,.61,.8,'47454a',.92)
            i.path([(.226,.081),(.204,.531)],'8e8d8d',1,.64)
            i.end(.89)
            if j<3:
                m.tab('Épaulière • tenon',u-.031,.703,u+.031,.998,'232226',depth=4.46,res=(6,4),mat=.32)
        m.seam('Épaulière • bord',[(0,.898),(1,.898)],'5b575a',1.33,.16,23)
        m.seam('Épaulière • bord clair',[(0,.812),(1,.812)],'faf6ed',1.05,.47,23)
        m.surface('Épaulière • ourlet',lambda u,v:np.stack([u,.997-.043*v],-1),lambda u,v:1-9*v,'555157',(20,3),.44,.55)
        for e in [0,1]:
            m.surface('Épaulière • retour',lambda u,v:np.stack([u*.015 if e==0 else 1-u*.015,v],-1),lambda u,v:1-11*u,'504e54',(3,8),.36,.44)
def neck(A):
    for p in list(A.parts):
        if 'Capuche' not in p['name']:continue
        pos=p['p'];x,y,z=pos.T
        low=smooth((1.521-y)/.102)
        back=smooth((-z-.011)/.079)
        pos[:,2]+=low*back*.043
        pos[:,0]*=1-.16*low*back
        p['bones'][:,1]=1
        p['bones'][:,2]=255*low
        # The crown is a continuous piece with a centre seam.
        if p['name']=='Capuche • sergé':
            u,v=p['uv'].T
            crown=1.744-.025*(x/.091)**2-.032*((z+.015)/.135)**2
            y[:]=lerp(y,crown,smooth((.204-v)/.109))
            normals(p,.56)
        if p['name']=='Capuche • doublure':
            pos[:,1]-=.013*smooth((.371-p['uv'][:,1])/.27)
        if 'couture dorsale' in p['name']:
            pos[:,1]=np.minimum(pos[:,1],1.728)
def louver(m,name,x,y,r,s=1,mcolor='c34a38'):
    m.stud(name,(x,y),r,'212028',3.,1.4,14,.62)
    m.stud(name,(x,y),.817*r,'807778',2.4,4.,14,.58)
    m.stud(name,(x,y),.61*r,mcolor,1.56,6.,12,.47)
    if s:m.stud(name,(x,y),.321*r,'37292a',1.7,7.53,10)
def cyberarms(A):
    for s in (-1,1):
        m=Mount(A,find(A,'Sous-bras',s),s<0)
        t=Ink(m.p,'26262c',(243,132),s<0).brush(3.9)
        for k in range(6):
            x=.09+.167*k
            t.rect(x,.489,x+.066,.881,'535158',border=INK,width=2)
            t.rect(x+.017,.613,x+.046,.884,'28272e')
        t.end(.71)
        plate=m.relief('Sous-bras • coque',[(.324,.286),(.341,.541),(.421,.625),(.475,.746)],[(1.109,.261),(1.116,.531),(1.018,.585),(.897,.766)],'ddd9d6',4.1,-.67,(23,9),.48,.57,.45)
        i=Ink(plate,'dbd9d7',(239,102))
        i.path([(.075,.691),(.196,.741),(.302,.975)],INK,2)
        i.path([(.575,.419),(.643,.831),(.822,.873)],'737076',1)
        for u in [.31,.73]:
            i.oval(u,.692,.021,.063,'49474c',border='1d1b20')
            i.oval(u,.681,.011,.031,'98969a')
        i.end(.8,.74)
        m1=Mount(A,plate)
        m1.seam('Sous-bras • bord',[(.001,.871),(.324,.866),(.799,.862),(.994,.875)],'16171b',1.5,.87,18)
        for k in (.385,.458,.587,.921,1.015):
            w=.037 if k!=.458 else .063
            m.tab('Sous-bras • liaison',k-w,.61,k+w,.925,'38363d',depth=4,res=(5,7),mat=.54,soft=.19)
        m=Mount(A,find(A,'Avant-bras',s),s<0)
        tex=Ink(m.p,'24242a',(342,216),s<0).brush(3)
        tex.rect(.198,.19,.272,.719,'5b5a61',border=INK,width=3)
        tex.rect(.217,.249,.233,.674,'28272e')
        tex.rect(.942,.293,.985,.787,'121217')
        tex.rect(.093,.399,.139,.596,'83645a',border='424246',bevel=.012)
        for i in range(4):
            tex.rect(.121+.052*i,.74,.142+.052*i,.916,'55545a',border=INK)
        tex.rect(.023,.896,.987,.992,INK)
        tex.rect(0,.916,1,.932,'545059')
        tex.end(.93,.88)
        shell=m.relief('Avant-bras • émail',[(.666,.053),(.47,.153),(.39,.267),(.364,.462),(.426,.672),(.493,.881),(.535,.938)],
                 [(.872,.039),(.94,.133),(.972,.256),(.995,.419),(.965,.741),(.892,.864),(.802,.918)],'e0dfd9',5.2,-1.,(18,18),.54,.41,.42,1.17)
        i=Ink(shell,'dcdcd7',(318,246)).brush(3.24)
        i.tone('79767d',.5*smooth((abs(i.U-.478)-.336)/.151))
        i.tone('f4f3ef',.53*smooth((.127-abs(i.U-.346))/.11))
        i.path([(.062,.364),(.125,.48),(.188,.631),(.21,.869),(.468,.861),(.638,.936)],'4c494f',2)
        i.path([(.534,.927),(.782,.854),(.828,.554),(.937,.427)],'54535a',2)
        i.path([(.047,.285),(.105,.243),(.172,.171),(.196,.098)],'47464c',2)
        i.poly([(.054,.29),(.098,.348),(.169,.602),(.166,.78),(.114,.547)],'9a9aa0',.87)
        i.poly([(.813,.639),(.907,.446),(.959,.318),(.932,.782),(.828,.823)],'87868a',.58)
        i.rect(.416,.446,.641,.807,'d1d1ce',.87,'69696d',1,.036)
        i.rect(.505,.492,.556,.539,'afaba8',.85)
        i.rect(.237,.43,.294,.472,'4c4a4b',border='17181c',bevel=.009)
        i.rect(.242,.444,.285,.451,'26262b')
        i.hatch(.361,.32,4,(.007,-.009),(.033,-.022),'787477',.73)
        i.hatch(.679,.736,6,(.007,-.005),(.027,-.022),'676669',.54)
        i.end(.87,1.32)
        m1=Mount(A,shell)
        louver(m1,'Avant-bras • moyeu',.529,.285,15.2)
        for x,y in [(.288,.303),(.738,.291),(.386,.773)]:
            m1.stud('Optique • radius',(x,y),4.6,'272328',2.23,.7,9)
            m1.stud('Optique • radius',(x,y),3.7,'883c37',1.23,2.7,8)
        m1.seam('Avant-bras • nervure',[(.018,.125),(.013,.356),(.024,.871),(.134,.967),(.84,.966)],'19191f',1.68,.78,19)
        m1.seam('Avant-bras • renfort',[(.762,.136),(.721,.361),(.748,.662),(.718,.834)],'eeeeeb',1.7,1.4,13)
        m.seam('Avant-bras • poignet',[(.1,.94),(1,.94)],'28272e',3.3,1.84,28,.53)
        hand=find(A,'Main • paume',s)
        m=Mount(A,hand,s<0)
        t=Ink(hand,'191a20',(186,112),s<0).brush(3.)
        t.rect(.12,.19,.465,.213,'403f42')
        t.path([(.114,.722),(.232,.529),(.322,.51),(.46,.79)],'39373d',2)
        t.rect(.0,.016,1,.21,'27262b').end(.59)
        tab=m.relief('Gantelet • métacarpe',[(.498,.061),(.521,.433),(.595,.728),(.64,.769)],[(1.,.069),(.978,.432),(.962,.722),(.837,.808)],'d3d1cb',5.,-.26,(12,8),.54,.47)
        t=Ink(tab,'d5d4ce',(116,133)).brush(2.6)
        t.path([(.163,.221),(.213,.501),(.332,.628),(.715,.619),(.811,.473),(.88,.211)],'343238',2)
        for i in range(4):
            x=.19+.201*i
            t.rect(x,.691,x+.071,.795,'595659',border=INK,bevel=.012)
        t.end(.81,.8)
        for j in range(4):
            k=.588+j*.105
            x=m.tab('Gantelet • articulation',k-.048,.625,k+.048,.912,'bbb9b6',res=(5,5),mat=.43,depth=7.6,base=-.41,soft=.24)
        p=find(A,'Pouce',s)
        t=Ink(p,'c0bfbc',(65,117))
        t.rect(0,.335,1,.435,'292830',border=INK)
        t.rect(0,.723,1,.8,'242328',border=INK)
        t.rect(0,.953,1,1,INK)
        t.end(.68)
        for j in range(1,5):
            p=find(A,'Doigt '+str(j),s)
            t=Ink(p,'908f91',(54,116))
            for u,v in [(.078,.337),(.388,.635),(.683,.912)]:
                t.rect(.013,u,.726,v,'dcdbd8',border='55535b',bevel=.07)
                t.path([(.259,u+.05),(.616,u+.05)],'a3a2a3',1)
            t.rect(0,0,1,.074,'23222a')
            t.rect(0,.335,1,.394,'2b2a2e')
            t.rect(0,.624,1,.691,INK)
            t.rect(0,.922,1,1,INK).end(.56)
def kusazuri(A):
    waist=find(A,'Ceinture')
    m=Mount(A,waist)
    i=Ink(waist,'484442',(644,88)).brush(4.3)
    i.rect(.01,.057,.99,.939,'3e3938',border='15151a',width=3)
    i.rect(.0,.188,1,.827,'55514d',border='19191f',width=2)
    i.sewn([(.002,.25),(.99,.25)],3.5,2,'383534',.77).sewn([(.002,.777),(.99,.777)],3.5,2,'aeaaa1',.46)
    for u in np.arange(0,1,.068):
        i.rect(u,.11,u+.008,.914,'232029',border=INK,width=1)
    i.end(1.,.51)
    for u in [.055,.131,.207,.324,.409,.591,.676,.793,.869,.945]:
        q=m.tab('Ceinture • passant',u-.014,.045,u+.014,.953,'242327',depth=4,res=(5,6),mat=.37)
        Ink(q,'2c292b',(34,63)).rect(.357,.128,.617,.841,'434141',border='191718',bevel=.024).end()
    q=m.tab('Ceinture • boucle',.441,.012,.559,.94,'232022',depth=7.8,res=(11,6),mat=.61)
    i=Ink(q,'252328',(175,83))
    i.rect(.11,.205,.89,.787,'6c6761',border=INK,width=2,bevel=.023)
    i.poly([(.185,.222),(.266,.222),(.416,.737),(.359,.756)],'252126')
    i.poly([(.315,.222),(.364,.222),(.479,.757),(.455,.757)],'343031')
    i.poly([(.714,.222),(.784,.222),(.634,.737),(.581,.756)],'2a2527')
    i.path([(.132,.231),(.89,.231)],'c7c1af',2)
    i.end(1.11,1.3)
    for p in list(A.parts):
        if not p['name'].startswith('Pan de lin'):continue
        side='flanc' in p['name']
        if not side and 'dos' in p['name']:
            p['p'][:,1]-=.059*smooth((p['uv'][:,1]-.716)/.29)
            normals(p)
        if side:
            p['p'][:,1]+=.019*(1-p['uv'][:,1])
            normals(p)
        i=Ink(p,'3c3633',(215,182)).brush(6.6)
        u,v=i.U,i.V
        i.tone('171619',smooth((.763-v)/.65)*.71)
        i.tone('282629',smooth((v-.925)/.08)*.41)
        for k,b in enumerate([.183,.345,.558,.751,.854]):
            off=.072*math.sin(1.14*k+2.7)
            i.poly([(b-.051,.054),(b+.06,.117),(b+off,.83),(b+off-.017,.764)],'262123',.67)
            i.path([(b-.028,.44),(b+off,.83),(b+off+.018,.688)],'1c1b1e',1,.67)
            i.hatch(b,.94,6,(.008,-.009),(.017,-.052),'16151a',.73)
        i.path([(.044,.698),(.034,.785),(.036,.944)],'131217',1,.92)
        i.end(1.39,.68)
    for s in (-1,1):
        pants=find(A,'Sarouel • plis',s)
        t=Ink(pants,'37373d',(352,287),s<0).brush(5.2)
        u,v=t.U,t.V
        t.tone('16151b',.86*smooth((.741-v)/.573))
        t.tone('44454c',.68*smooth((v-.561)/.18)*smooth((.894-v)/.227))
        t.tone('212125',.91*smooth((v-.779)/.153))
        t.tone('141318',.52*smooth((.267-u)/.15))
        t.poly([(.296,.467),(.408,.705),(.483,.748),(.426,.636),(.421,.551),(.399,.599)],'1a1b22',.71)
        t.poly([(.621,.369),(.603,.668),(.535,.751),(.607,.696),(.654,.624),(.608,.726),(.547,.765),(.686,.682)],'232329',.81)
        t.poly([(.313,.672),(.402,.804),(.555,.788),(.681,.74),(.596,.849),(.398,.836)],'16171d',.94)
        t.poly([(.282,.754),(.311,.771),(.366,.839),(.398,.886),(.361,.864)],'55535c',.87)
        t.poly([(.397,.813),(.504,.841),(.631,.79),(.547,.854),(.475,.88)],'484950',.96)
        t.poly([(.161,.614),(.21,.777),(.093,.716),(.141,.775),(.079,.816),(.222,.801)],'18171c',.59)
        t.poly([(.81,.683),(.869,.602),(.825,.726),(.784,.744),(.849,.772),(.969,.726),(.879,.812),(.771,.768)],'121319',.49)
        t.poly([(.671,.358),(.714,.607),(.666,.686),(.693,.563)],'4a4b51',.63)
        t.path([(.431,.848),(.511,.841),(.611,.806)],'121318',1.3,.99)
        t.path([(.773,.103),(.776,.676),(.797,.819)],'17171a',1,.91)
        t.sewn([(.759,.144),(.756,.68),(.78,.801)],4.,1.8,'717078',.68)
        t.hatch(.365,.757,6,(.007,.005),(.014,.019),'121215',.68)
        from suspension import harem_ink
        harem_ink(t,s)
        t.hatch(.682,.647,6,(.003,-.004),(.015,-.037),'19181b',.77)
        t.end(.91,.39)
        support=find(A,'Cuissard',s)
        lower=find(A,'Pan de lin • flanc',s)
        # Match the underlying cloth where the hip flares over the trousers.
        u,v=support['uv'].T
        k=(u if s>0 else 1-u)
        uv=np.stack([.007+.518*k,.013+.764*v],-1)
        if s<0:uv[:,0]=1-uv[:,0]
        cloth,orientation,_=Mount(A,lower).at(uv)
        # The outer edge is not allowed to follow the fraying of the hem.
        cloth[:,1]=support['p'][:,1]+.017
        thickness=unit(np.column_stack([s*(.53+k),np.full_like(k,-.08),.937-k]))
        cloud=(cloth+.012*thickness).reshape((*support['grid'],3))
        support['p'][:]=gaussian_filter(cloud,(.851,.742,0)).reshape((-1,3))
        # Le cuissard reste rigide sur la cuisse. Le textile du dessous
        # prend la torsion de la taille à la place des lamelles métalliques.
        support['bones'][:,2]=0.
        normals(support,1)
        armor_rack(A,support,'Cuissard',5,False)
    armor_rack(A,find(A,'Plastron • jupe'),'Plastron',5,True)
    armor_rack(A,find(A,'Tablier • dos'),'Dossière',4,True)
def armor_rack(A,p,name,count,center):
    m=Mount(A,p)
    for j in range(count):
        v0=j/count
        v1=min(1.,(j+1.1)/count)
        pad=.019 if j in (0,count-1) else .0
        q=m.relief(name+' • plaque',[(pad,v0),(.0,v0+.074),(pad,v1)],[(1-pad,v0),(1,v0+.074),(1-pad,v1)],
                   '3f3f46',depth=lambda u,v:6.7+4*v,base=.67,res=(12 if center else 10,6),mat=.456,line=.44,soft=.51,ridge=.4)
        width=162 if center else 112
        t=Ink(q,'45454d',(width,59)).brush(3.21)
        x,y=t.U,t.V
        t.tone('1c1b22',.874*smooth((.246-y)/.11))
        t.tone('5a5960',.79*smooth((y-.516)/.181))
        t.tone('222128',.86*smooth((abs(x-.5)-.361)/.088))
        t.path([(.051,.831),(.952,.831)],'8f8c91',1,.98)
        t.path([(.043,.934),(.96,.934)],INK,2,.93)
        t.path([(.132,.226),(.917,.226)],'5a5862',1,.81)
        for u in ((.167,.39,.61,.833) if center else (.23,.77)):
            t.rect(u-.032,.04,u+.032,.333,'121217',border=INK,bevel=.012)
            t.rect(u-.032,.633,u+.032,.975,'201e24',border='100f14',bevel=.013)
            c='944f45' if u<.27 or u>.72 else '757275'
            t.rect(u-.015,0,u+.015,.327,c)
            t.rect(u-.014,.719,u+.014,1.,c)
        if j==2:t.hatch(.676,.52,3,(.012,.03),(.05,-.095),'201f28',.76)
        t.end(.73,1.49)
    for u in ([.159,.841] if center else [.236,.764]):
        for j in range(count):
            v=max(0.,j/count-.086)
            m.tab(name+' • laçage',u-(.028 if center else .039),v,u+(.028 if center else .039),j/count+.085,
                  '8e463e',depth=13.8,res=(4,4),base=1.8,mat=.24,line=.38,ridge=1.97)
    for ix in [0,1]:
        m.surface(name+' • tranche',lambda u,v:np.stack([ix+(1-2*ix)*u*.046,v],-1),lambda u,v:4-u*13,'242329',(3,13),.44,.5)
    m.surface(name+' • bas',lambda u,v:np.stack([u,.999-.072*v],-1),lambda u,v:5-v*19,'25242b',(12,3),.39,.47)
def ornament(A):
    # Shapes are purely decorative. Only their surface is visible.
    p=find(A,'Étui')
    i=Ink(p,'25242b',(114,427)).brush(2.4)
    for j,(u,v) in enumerate([(0,.031),(.518,.552),(.752,.783),(.948,.984)]):
        i.rect(.0,u,1.,v,'535057' if j==0 else '8b3930',border='111116',width=2)
        i.path([(0,u+.006),(1,u+.006)],'d2ae96',1,.76)
    for x in (.189,.686):
        i.path([(x,.154),(x,.341),(x+.061,.369),(x+.07,.531)],'14131c',3)
        i.path([(x,.16),(x,.339),(x+.062,.369)],'a34532',1)
        i.path([(x-.04,.012),(x-.04,.327),(x,.354)],'57545b',2)
    i.end(.78,.62)
    p=find(A,'Garde')
    i=Ink(p,'18171d',(101,282)).brush(3.1)
    for x in (.117,.386,.614,.883):
        for j in range(9):
            y=.082+.101*j
            i.poly([(x-.086,y),(x,y+.042),(x+.086,y),(x,y-.041)],'a14635',.94,'101015')
            i.poly([(x-.053,y),(x,y-.028),(x+.039,y-.004)],'c45a42',.58)
    i.rect(0,.01,1,.065,'5c5350',border='231d20',width=3)
    i.rect(0,.94,1,.987,'39373d',border='0e0e14',width=3)
    i.end(.73)
def joint(A,name,b,origin,axis,r):
    n=np.asarray(axis,float)
    o=np.asarray(origin,float)
    for d,diam,paint,h,line,label in [(0,1.08,'28252a',6.3,.51,'bague'),(5.1,.956,'756e69',3.3,.45,'jonc'),(8.,.865,'361e20',3.7,.44,'joint'),(10.2,.746,'bb4935',3.2,.26,'liseré'),(13.1,.663,'f67055',1.8,.14,'diode')]:
        cap=stud(A,name+' • '+label,b,o+n*d*.001,n,r*diam,paint,h,16 if r>=20 else 12,.554 if d<9 else .17,line)
        if label=='diode':
            i=Ink(cap,'c24938',(46,33))
            x,y=i.U,i.V
            i.tone('ff764e',smooth((y-.21)/.62))
            i.tone('ffae7a',.6*smooth((y-.75)/.22))
            i.tone('ffd08a',.59*np.maximum(cos(2*pi*(x-.41)),0)**4*field(y,[(.641,.194,1)]))
            i.end(.25)
def shins(A):
    for s in (-1,1):
        calf=bone(s,7)
        foot=bone(s,8)
        m=Mount(A,find(A,'Genouillère',s),s<0)
        i=Ink(m.p,'4a494f',(249,173),s<0).brush(3.21)
        x,y=i.U,i.V
        i.tone('17171c',.75*smooth((abs(x-.5)-.12)/.12))
        i.path([(.197,.749),(.272,.761),(.351,.583),(.398,.578)],'807f7f',2)
        i.path([(.598,.659),(.741,.771),(.817,.646)],'888585',1.46)
        i.rect(.24,.09,.781,.302,'232227',border=INK,width=2)
        i.path([(.625,.318),(.732,.51),(.77,.669)],'8f8e93',1)
        i.end(.76,.7)
        plate=m.relief('Genou • carénage',[(.389,.006),(.352,.241),(.313,.516),(.321,.651),(.375,.952)],
            [(.611,.006),(.648,.241),(.687,.516),(.679,.651),(.625,.952)],'a6a4a4',depth=6.,base=-1.87,res=(14,11),mat=.63,line=.69,soft=.19,ridge=1.5)
        i=Ink(plate,'afacab',(205,192))
        x,y=i.U,i.V
        i.tone('565359',.88*smooth((abs(x-.5)-.298)/.171))
        i.poly([(.092,.638),(.248,.724),(.291,.805),(.685,.805),(.782,.669),(.924,.583),(.821,1),(.136,1)],'6d6a6e')
        i.poly([(.17,.199),(.231,.236),(.29,.169),(.729,.169),(.829,.286),(.86,.202),(.74,.098),(.258,.093)],'c8c4c0')
        i.path([(.085,.635),(.236,.705),(.302,.814),(.68,.814),(.762,.682),(.946,.592)],INK,2)
        i.path([(.157,.533),(.178,.318),(.273,.136),(.73,.136),(.798,.283)],'353236',2)
        i.path([(.327,.851),(.651,.851)],'ccc6c0',2)
        i.hatch(.743,.664,4,(.008,-.006),(.013,-.024),'232226',.49)
        i.end(.92,.9)
        m1=Mount(A,plate)
        for u in (.188,.812):
            m1.stud('Genou • ancrage',(u,.573),4.6,'302d31',2.4,.36,9)
            m1.stud('Genou • ancrage',(u,.573),2.8,'716e6b',1.35,2.4,8)
        joint(A,'Genou',calf,(s*.203,.484,.107),(0,0,1),28.3)
        joint(A,'Genou',calf,(s*.272,.484,.018),(s,0,0),25.7)
        stud(A,'Genou • articulation',calf,[.142*s,.484,.018],[-s,0,0],26.,'555258',5.8,14)
        stud(A,'Genou • articulation',calf,[.138*s,.484,.018],[-s,0,0],17.1,'2b2b30',5.8,12)
        p=find(A,'Grève',s)
        m=Mount(A,p,s<0)
        i=Ink(p,'2c2d33',(343,336),s<0).brush(3.42)
        for u in (.116,.261,.716,.882):
            i.rect(u-.044,.384,u+.041,.728,'212228',border=INK,bevel=.017)
            i.rect(u-.012,.494,u+.012,.697,'49484e',border='1b1b20',bevel=.007)
        for k in range(3):
            y=.13+.067*k
            i.rect(0,y,1.,y+.042,'46454c',border='1c1b20',width=2.)
            i.path([(.0,y+.016),(1,y+.016)],'66656a',1)
        i.rect(.02,.898,.981,.936,'17161b',border='111116')
        i.path([(.207,.22),(.261,.476),(.281,.541),(.284,.904)],'16151b',2)
        i.end(.91,.67)
        hard=m.relief('Grève • jambière',[(.225,.194),(.194,.317),(.241,.459),(.284,.519),(.302,.909),(.375,.97)],[(.775,.194),(.806,.317),(.759,.459),(.716,.519),(.698,.909),(.625,.97)],'34343c',depth=5.1,base=-.76,res=(16,18),mat=.57,line=.67,soft=.2)
        i=Ink(hard,'3c3b42',(278,288)).brush(2.9)
        x,y=i.U,i.V
        i.tone('24232b',.72*smooth((abs(x-.5)-.196)/.156))
        i.tone('4b4a51',.73*smooth((.113-abs(x-.5))/.049))
        for t in (0,1):
            def line(pts,c,w):i.path([(x if t else 1-x,y) for x,y in pts],c,w)
            trace=[(.129,.145),(.192,.313),(.256,.416),(.259,.677),(.27,.861),(.394,.924)]
            line(trace,'202027',3)
            line([(x+.014,y-.009) for x,y in trace],'69686f',1)
            line([(.176,.438),(.202,.528),(.212,.812)],'69696e',1)
        i.poly([(.351,.097),(.376,.326),(.607,.326),(.678,.097)],'1b1b21',border='19191f',width=2)
        i.rect(.392,.153,.572,.267,'5e5c60',bevel=.02)
        i.path([(.342,.916),(.622,.916)],'18181e',3)
        i.path([(.258,.888),(.707,.888)],'615e61',1)
        i.hatch(.801,.375,6,(.008,-.004),(.014,-.028),'19181f',.68)
        i.end(1.,.81)
        spike=m.relief('Grève • arc',[(.296,.229),(.318,.291),(.386,.355),(.407,.385)],[(.704,.229),(.682,.291),(.614,.355),(.593,.385)],'939196',11.9,1.49,(13,7),.53,.61,.41)
        i=Ink(spike,'838186',(136,83))
        i.poly([(.268,.171),(.379,.513),(.652,.513),(.761,.171)],'393840',border='1f1f27',width=2)
        i.path([(.192,.591),(.244,.779),(.766,.779),(.801,.617)],'c7c1bd',1)
        i.end(.78,.89)
        for h in (0,1):
            shield=Mount(A,p,(s>0)==(h==0))
            q=shield.relief('Grève • ailette',[(.662,.214),(.709,.341),(.748,.404),(.784,.539)],
                [(.761,.145),(.872,.272),(.869,.399),(.823,.569)],'4e4d54',8.,-1.,(8,8),.54,.54)
            t=Ink(q,'44454d',(101,91))
            t.poly([(.16,.196),(.277,.121),(.315,.169),(.479,.614),(.458,.943),(.333,.724)],'696a70',.94)
            t.path([(.193,.414),(.49,.495),(.788,.186)],'222228',2)
            t.end(.83,.62)
            x=Mount(A,q)
            x.stud('Grève • attache',(.536,.246),5,'15151a',2.1,1,7)
        # Exposed lower struts break up the silhouette in side view.
        for r in (-1,1):
            u=.093 if r>0 else .907
            m.seam('Vérin • fût',[(u,.332),(u,.447),(u,.607)],'25252b',11.5,2.3,9,.59,.56,8)
            m.seam('Vérin • noyau',[(u,.569),(u,.69),(u,.84),(u,.969)],'939194',6.5,1.93,8,.74,.57,8)
            for v in (.558,.851):
                m.seam('Vérin • bague',[(u,v),(u,v+.061)],'48474e',11.1,2.34,4,.63,.52,8)
        p=find(A,'Tabi',s)
        a,b,c=p['p'].T
        up=smooth((b-.042)/.063)
        c+=up*.031
        a+=s*.009*up
        normals(p)
        m=Mount(A,p,s<0)
        i=Ink(p,'36363b',(298,179),s<0).brush(3.2)
        i.tone('18171c',.9*smooth((i.V-.759)/.067))
        i.poly([(.108,.355),(.167,.551),(.253,.662),(.246,.811),(.11,.838),(.05,.695)],'5a5a62',border=INK,width=2)
        i.poly([(.616,.453),(.699,.554),(.802,.439),(.836,.692),(.79,.81),(.649,.772)],'26252d',border='121216',width=2)
        i.poly([(.802,.391),(.927,.575),(.949,.792),(.84,.801),(.78,.73)],'56545b',border=INK,width=2)
        i.path([(.019,.758),(.226,.745),(.315,.683),(.412,.745),(.679,.708),(.738,.783),(.964,.791)],'16171b',2)
        i.rect(.0,.833,1,.97,'1f1f25')
        i.path([(.0,.831),(1,.831)],'49494f',2)
        for k in range(15):
            u=k/15.
            i.path([(u,.872),(u+.017,.995)],'0e0e14',3)
        i.end(.83,1.13)
        q=m.relief('Tabi • spatule',[(.308,.159),(.297,.382),(.341,.546),(.388,.673)],[(.692,.159),(.703,.382),(.659,.546),(.612,.673)],'66646a',7.23,-.81,(16,14),.57,.54,.27,bevel=(.064,.079))
        i=Ink(q,'626168',(149,123)).brush(3.8)
        i.poly([(.218,.192),(.666,.192),(.752,.408),(.739,.716),(.576,.846),(.383,.846),(.293,.733)],'a4a29f',border='232328',width=2)
        i.poly([(.369,.277),(.475,.199),(.565,.243),(.658,.609),(.631,.658),(.36,.58)],'bbb9b6')
        i.path([(.298,.709),(.38,.86),(.61,.86),(.712,.736)],'202026',3)
        i.end(.93,.88)
        joint(A,'Tabi • cheville',foot,(.275*s,.105,-.024),(s,0,0),19.7)
        stud(A,'Tabi • pivot',foot,[.17*s,.105,-.024],[-s,0,0],16.2,'424149',6.2,12)
        for toe in [p for p in A.parts if p['name']=='Tabi • bout' and np.mean(p['p'][:,0])*s>0]:
            i=Ink(toe,'3b3b40',(127,73))
            i.rect(.0,.734,1,1,'19181f',border='141318')
            i.poly([(.234,.119),(.324,.526),(.694,.53),(.759,.117)],'55535a',.91)
            i.path([(.176,.314),(.308,.577),(.683,.577),(.827,.298)],'151316',2)
            i.end(.72,1.3)
            toe['p'][:,1]-=smooth((toe['p'][:,2]-.107)/.058)*smooth((toe['p'][:,1]-.02)/.023)*.012
            normals(toe)
