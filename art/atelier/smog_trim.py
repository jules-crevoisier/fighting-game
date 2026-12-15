"""FANGSHIFT · coupe croisée de Smog, sangles, broderies et semelles."""
from etch import *
ASH='928481'
TAN='726562'
BORDER='362f30'
LIME='c0fa8e'
DARK='1a191e'

def twill(m,pts,c,r=1.48,steps=22,off=1.42):
    m.seam('Jupe • surjet',pts,c,r,off,steps,.132,.24)

def apron(A):
    p=find(A,'Doublure • poncho')
    # Les deux pans remontent légèrement de part et d’autre de la fente arrière.
    u,v=p['uv'].T
    center=abs((u+.5)%1-.5)
    split=smooth((.026-center)/.026)*smooth((v-.479)/.526)
    p['p'][:,1]+=.083*split
    from tucks import apron as tuck,apron_ink
    tuck(p)
    i=Ink(p,ASH,(766,312)).brush(5.5)
    u,v=i.U,i.V
    i.tone('2d292e',.31*smooth((.739-v)*2.8))
    i.tone('211f23',.78*smooth((.009-abs((u+.5)%1-.5))/.0012))
    i.tone('534a4b',.32*smooth((abs(sin(u*2*pi))-.46)/.51))
    i.tone('463f43',.49*field(u+.006*sin(v*pi*2.7),[(.451,.021,.78),(.562,.009,1.),(.795,.013,.82),(.834,.014,.82),(.077,.021,.98),(.371,.007,.57)]))
    i.tone('c6b6ad',.71*field(u+.006*sin(v*pi*2.7),[(.428,.015,.29),(.573,.006,.61),(.811,.013,.41),(.842,.014,.36)]))
    apron_ink(i)
    for pos in [.027,.194,.314,.427,.563,.659,.782,.871,.972]:
        dx=i.rng.uniform(-.021,.021)
        i.path([(pos+dx,.114),(pos,.527),(pos+dx,.995)],BORDER,1,.76)
        i.sewn([(pos+dx-.004,.127),(pos-.003,.53),(pos+dx-.004,.968)],4,2.,'c4b8ac',.67)
    i.path([(0,.956),(1.,.956)],'433937',2,.83)
    i.path([(0,.94),(1.,.94)],'c7afa6',2,.64)
    i.rect(.0,.97,1.,1.,'6b605c',.68)
    i.sewn([(0,.922),(1.,.922)],5,2.41,'544945',.63)
    for x,y in [(.479,.462),(.544,.314),(.61,.631),(.167,.676),(.25,.729),(.859,.684)]:
        sign=i.rng.choice([-1,1])
        if x==.479:continue # L'éventail de plis est déjà dessiné à la main ici.
        i.poly([(x-.002,y-.139),(x+.018*sign,y+.166),(x+.018*sign,y+.084)],'453d3e',.7)
        i.path([(x-.0008,y-.158),(x+.011*sign,y+.081)],'5a514e',1,.84)
    i.poly([(.411,.813),(.441,.757),(.455,.701),(.447,.757)],'463e3d',.54)
    i.hatch(.539,.769,3,(.004,.012),(.011,-.107),'453c3c',.56)
    i.hatch(.125,.784,4,(.0038,.012),(.021,.017),'453c3c',.63)
    i.poly([(.552,.931),(.569,.881),(.578,.792),(.566,.931)],'5b5151',.84)
    for x,y in [(.082,.674),(.091,.759),(.112,.762),(.117,.685),(.107,.683),(.085,.709)]:
        i.oval(x,y,.012,.046,'2a2627',.96)
    distress(i,'776a67',.016).end(.96,1.92)
    m=Mount(A,p)
    # Le biais est la tranche de l'ourlet. Les deux faces d'un même pan
    # partagent les mêmes sommets, même lors d'une flexion complète du genou.
    h,w=p['grid']
    m.surface('Jupe • tranche',lambda u,v:np.stack([u,1.-.005*v],-1),lambda u,v:.6-4.9*v,'352e31',(w-1,2),.12,.38)
    twill(m,[(0,.952),(.25,.952),(.49,.952),(.74,.952),(1.,.952)],'3d3738',1.31,55,1.33)
    for s in (-1,1):
        twill(m,[(1.+s*.016,.43),(1.+s*.014,.735),(1.+s*.014,.999)],'3e3536',1.27,13,1.58)
    # Panneau de gauche flottant sur la jupe. Le coin intérieur est plus long.
    def fall(pos,n,u,v):
        fold=np.zeros_like(pos)
        fold[:,:,1]=-.057*smooth((v-.624)/.37)*u**1.05
        fold[:,:,2]=.012*smooth((v-.481)/.514)*u
        # Enrouler le coin du revers suivant la tangente de la doublure.
        # Les 57 mm de rallonge verticale ne doivent pas escamoter l'ourlet.
        tangent=np.sum(n*fold,axis=-1,keepdims=True)
        return pos+fold-n*np.minimum(0.,tangent+.004)
    q=m.relief('Jupe • pan gauche',[(.194,.376),(.194,.634),(.224,.996)],[(.428,.344),(.432,.672),(.431,.997)],'948884',
        depth=12.4,base=1.41,res=(28,18),mat=.141,soft=.51,ridge=1.21,contour=fall)
    i=Ink(q,'8c8180',(311,297)).brush(5.41)
    i.tone('352f31',.57*smooth((.576-i.V)*4.1))
    i.tone('453e41',.41*smooth((.374-i.U)/.41))
    i.poly([(.052,.621),(.313,.468),(.688,.283),(.667,.343),(.286,.523)],'615957',.49)
    i.poly([(.574,.257),(.637,.34),(.586,.721),(.604,.34)],'5d5454',.59)
    for x in [.081,.634,.916,.972]:
        i.path([(x,.067),(x,.956)],'332e33',2)
        i.path([(x-.009,.108),(x-.009,.913)],'b3a5a1',1,.82)
        i.sewn([(x+.012,.108),(x+.012,.923)],4.37,2.,'443d3f',.79)
    i.path([(.073,.883),(.31,.906),(.97,.949)],BORDER,2)
    i.sewn([(.083,.901),(.314,.919),(.947,.961)],5.24,2.4,'c3b4a9',.64)
    i.rect(.742,.374,.913,.524,'c0bdb4',border='383335',width=2)
    i.poly([(.751,.387),(.89,.39),(.832,.503),(.752,.468)],LIME,.98)
    i.rect(.649,.32,.704,.783,'342f33',.77)
    i.hatch(.582,.716,4,(.017,.009),(.014,-.063),BORDER,.87)
    # Deux larges signes au pochoir, écaillés dans les creux.
    i.poly([(.431,.642),(.562,.644),(.596,.668),(.542,.814),(.482,.799),(.526,.698),(.43,.693)],'19181c',.96)
    i.poly([(.718,.675),(.756,.642),(.844,.659),(.878,.703),(.864,.789),(.812,.839),(.731,.813),(.694,.776)],'1b1b1d',.98)
    i.poly([(.718,.746),(.817,.678),(.78,.718),(.823,.713),(.753,.782),(.769,.744)],'817573',.93)
    distress(i,'837775',.043).end(.91,2.3)
    flap=Mount(A,q)
    twill(flap,[(.952,.032),(.959,.536),(.956,.991)],'211f21',4.24,21,2.22)
    flap.tab('Jupe • galon',.911,.083,.987,.978,'232125',depth=4,res=(5,13),mat=.24)
    q=m.relief('Jupe • passant',[(.409,.704),(.409,.776)],[(.459,.719),(.459,.791)],'303034',base=2,depth=21.,res=(7,5),mat=.262)
    t=Ink(q,'333335',(96,38)).brush(4.1)
    t.rect(.113,.188,.843,.788,'434345',border='16161b',width=2)
    t.sewn([(.24,.62),(.752,.62)],3,1.5,'897e76',.83)
    t.end(.83,.94)
    Mount(A,q).stud('Jupe • bouton',(.659,.396),5.41,'706d6d',3.,.81,10)
    # Petite patte de maintien sur l'autre côté.
    q=m.tab('Jupe • lisière',.632,.486,.688,.979,'817672',depth=7.8,res=(6,10),mat=.137)
    t=Ink(q,'827574',(61,128)).brush(3.21)
    t.path([(.211,.144),(.209,.916),(.799,.914),(.792,.126)],'443e40',2)
    t.end(.89)
    for s in (-1,1):
        m=Mount(A,find(A,'Imperméable'),s<0)
        q=m.seam('Cordon • ourlet',[(.732,.911),(.729,.966),(.729,.995)],DARK,3.8,2.4,13,.22,.46)
        if q:
            v=q['uv'][:,1]
            q['p'][:,1]-=.218*smooth((v-.176)/.84)
            q['p'][:,0]-=.025*s*smooth((v-.516)*2.2)
            normals(q,.8)

def ribbons(A,gas):
    for s in (-1,1):
        p=find(A,'Ruban',s)
        v=p['uv'][:,1];x,y,z=p['p'].T
        if gas:
            # Ruban textile doublé, revers plus sombre.
            z-=s*.002
            x+=.01*s*smooth((v-.28)*2)
        else:
            x-=s*.015*smooth((v-.327)*2)
            if s>0:y+=.044*smooth((v-.319)*1.5)
            z+=.018*smooth((.72-v)*2.6)
        normals(p)
        color=LIME if gas else 'ff8e9d'
        t=Ink(p,color,(71,198)).brush(3.)
        t.tone('17171b',.213*smooth((abs(t.U-.5)-.327)*7.))
        for x in [.181,.319,.674,.872]:
            t.path([(x,.156),(x,.999)],'433b40',1,.52)
        if gas:
            t.rect(0,.955,1.,.99,DARK)
            for x,y in [(.512,.456),(.537,.753),(.497,.896)]:
                t.rect(x-.098,y,x+.047,y+.012,'302f32',.91)
                t.rect(x+.054,y+.012,x+.08,y+.02,'1d1d1d',.91)
            t.rect(.217,.978,.697,.991,LIME,.87)
            t.rect(.385,.918,.623,.927,'575653',.71)
            b=find(A,'Boucle de serrage',s)
            t2=Ink(b,'2d2c2e',(112,56))
            t2.rect(.373,.251,.639,.778,'141318',border='646166',width=1)
            t2.rect(.429,.424,.589,.598,'545353')
            t2.end(.82)
        elif s<0:
            for v in [.802,.863]:t.rect(0,v,1.,v+.039,'663c42',.58)
        t.sewn([(.37,.117),(.37,.939)],3.22,1.2,'a89d92',.63)
        t.end(.72,.93)
    if not gas:
        for s in (-1,1):
            lead=strap(A,'Ruban • flanc',0,[(s*257,798,-48,s,0,-.17),(s*271,732,-51,s,.017,-.181),(s*273,674,-41,s,.021,-.131),(s*282,579-36*s,-29,s,0,-.219)],19,5,'cf7382' if s<0 else '303032',11)
            buckle(lead,'Ruban • attache',.139,.256,'434347')

def lower(A,gas):
    ribbons(A,gas)
    if gas:
        apron(A)
        for s in (-1,1):trainer(A,s)

def knit_shape(q,s,style):
    # Jambe gainée. Les centres suivent hanche, rotule et malléole du
    # mannequin. Les largeurs reprennent les trois rayons du dessin coté.
    # Le jumeau du mollet est plus haut à l'extérieur qu'à l'intérieur.
    from scipy.interpolate import PchipInterpolator
    count=19 if style=='Legging' else 21
    grid=q.reshape((-1,count,3))
    y=grid[:,:,1]
    p=y*1000.
    z0=np.interp(p,[110.,455.,895.],[-20.,10.,-10.])
    x0=np.interp(p,[110.,455.,895.],[215.,175.,115.])
    x0+=4.*np.exp(-((p-318.)/96.)**2)
    a=np.linspace(-np.pi,np.pi,count,endpoint=True)[None,:]
    inner=np.sin(a)*s
    if style=='Legging':
        # Tête de l'articulation cachée dans la bordure basse du tricot.
        r=PchipInterpolator([400,437,456,512,557,697,820,961],
                            [44,48,53,56,60,74,78,75])(p)
        leg=r*(1.-.023*np.cos(2.*a))
        depth=r*(1.008+.102*np.exp(-((p-700.)/140.)**2))
        z0+=5.*np.exp(-((p-676.)/147.)**2)
    else:
        r=PchipInterpolator([95,110,183,232,311,365,413,455,504,521],
                            [38,38,38.5,41,49,51,50,54,54,53])(p)
        leg=r*(1.+.017*np.sin(3.*a))
        depth=r*(1.+.095*np.exp(-((p-315.-inner*33.)/102.)**2))
        z0-=7.3*np.exp(-((p-307.)/98.)**2)
    return np.stack((s*x0+leg*np.sin(a),p,z0+depth*np.cos(a)),2).reshape((-1,3))*.001

def trainer(A,s):
    for name in ('Legging','Tricot'):
        part=find(A,name,s)
        part['p'][:]=knit_shape(part['p'],s,name)
        normals(part,.945)
    # Tricot pixelisé et semelle à double densité.
    foot=8 if s<0 else 14
    p=find(A,'Tricot',s)
    t=Ink(p,'1a191b',(194,297),s<0).brush(2.31)
    t.tone('0c0f13',.68*smooth((.492-t.V)*6.13))
    t.tone('353739',.43*smooth((sin(t.U*72*pi)-.46)*4.))
    t.rect(.0,.708,1.,.817,'1b1b1b')
    t.path([(.0,.718),(1.,.718)],LIME,2,.92)
    for k in range(20):
        x=k/20
        t.rect(x,.722,x+.014,.814,LIME)
        for j in range(3):
            y=.737+.032*j
            t.rect(x,y,x+.05,y+.012,LIME)
    t.rect(0,.847,1.,.861,'272723')
    t.end(.96)
    p=find(A,'Basket',s)
    m=Mount(A,p,flip=s<0)
    # Dégagement du cou-de-pied et du bout, courbure sous les phalanges.
    x,y,z=p['p'].T;v=p['uv'][:,1]
    toe=smooth((z-.059)/.107)
    y+=toe*.0182*(1.-smooth((v-.671)/.334))
    x+=s*(toe*.012-.004)
    z-=.007*smooth((.111-y)/.119)*smooth((z-.064)/.086)
    normals(p,.96)
    t=Ink(p,'222225',(374,205),s<0).brush(4.5)
    u,v=t.U,t.V
    t.tone('111217',.594*smooth((.414-v)*7.))
    t.tone('39383a',.484*field(v+.021*cos(u*18*pi),[(.444,.021,1.),(.537,.024,.91)]))
    for j in (-1,1):
        a=.5+j*.166
        t.poly([(.5+.18*j,.126),(.5+.334*j,.158),(.5+.431*j,.698),(.5+.229*j,.736),(.5+.152*j,.511)],'393838',.82,DARK,2)
        t.sewn([(.5+.187*j,.173),(.5+.254*j,.372),(.5+.298*j,.646)],4.,1.7,'7d7671',.58)
        t.poly([(.5+.19*j,.484),(.5+.23*j,.441),(.5+.328*j,.657),(.5+.272*j,.622)],'1a1b1f',.68)
        t.path([(a,.462),(.5+.152*j,.564),(.5+.182*j,.687)],'0e0e13',2)
        t.path([(.5+.08*j,.521),(.5+.107*j,.611),(.5+.159*j,.689)],'39393d',1.22)
    t.path([(.371,.486),(.5,.474),(.611,.491)],'111216',1.96,.97)
    t.path([(.31,.734),(.393,.671),(.493,.638),(.596,.657),(.751,.765)],'111218',3,.97)
    t.rect(0,.754,1.,.777,'101015')
    t.rect(.0,.788,1.,.993,'2f3030')
    t.end(.92,.73)
    # Renforts sur les flancs et bandeau qui passe par-dessus le cou-de-pied.
    for j in (-1,1):
        def side(nodes):return [(.5+j*x,y) for x,y in nodes]
        q=m.relief('Basket • quartier',side([(.329,.231),(.312,.477),(.27,.573),(.206,.632),(.16,.759)]),side([(.382,.258),(.416,.466),(.433,.574),(.404,.717),(.389,.761)]),'373739',depth=4.4,res=(9,9),mat=.167,soft=.51)
        t=Ink(q,'383739',(105,97)).brush(3.43)
        t.rect(.202,.349,.946,.897,'313132',.59,border='1b1a1e',width=1.36,bevel=.071)
        t.sewn([(.203,.229),(.158,.807),(.866,.799)],4.,1.71,'837e72',.57)
        t.end(.94,.33)
    q=m.relief('Basket • bout',[(.433,.511),(.401,.605),(.342,.749)],[(.567,.517),(.604,.601),(.652,.739)],'222224',depth=3.33,res=(17,7),mat=.159,soft=.68)
    i=Ink(q,'252527',(152,78)).brush(1.47)
    i.path([(.158,.783),(.331,.585),(.59,.536),(.836,.741)],'121216',2)
    i.path([(.284,.24),(.64,.257),(.834,.474)],'4b4a4b',2,.51)
    i.end(.76,.55)
    heel=m.tab('Basket • talon',.855,.247,1.145,.764,'262528',depth=5.1,res=(12,8),mat=.21)
    i=Ink(heel,'343438',(137,77)).brush(3.31)
    i.rect(.213,.231,.762,.791,'2b2b2f',border='1d1b1f',width=2.,bevel=.073)
    i.rect(.446,.09,.546,.597,'121318',border='525153',width=1.52).end(.96)
    sole=m.surface('Basket • semelle',lambda u,v:np.stack([u,v+(1.-v)*(.817-.089*smooth((abs(u-.5)-.258)/.106))],-1),
        lambda u,v:1.+3.81*sin(pi*v)+1.*sin(4*pi*v),LIME,(40,7),.12,.716,.53)
    sole['p'][:,1]=np.maximum(0.,sole['p'][:,1])
    i=Ink(sole,'a2d77f',(366,78),s<0).brush(4.)
    i.tone('242426',.99*smooth((.147-i.V)*36))
    i.tone('2d322c',.48*smooth((i.V-.793)*11.8))
    i.rect(.0,.918,1.,.989,'383d32')
    for j in (-1,1):
        def edge(path):return [(.5+x*j,y) for x,y in path]
        i.poly(edge([(.112,.0),(.366,.0),(.326,.382),(.262,.619),(.194,.682)]),'252528',1,'18181b',1.51)
        i.poly(edge([(.336,.556),(.376,.262),(.398,.274),(.365,.571)]),'8aaf6e',.95)
        i.path(edge([(.102,.183),(.147,.554),(.172,.583)]),'43523a',2)
        i.path(edge([(.406,.585),(.42,.254),(.438,.234)]),'3a4335',1)
        for k in [.014,.026,.067,.222,.237,.389,.405]:
            i.path(edge([(k,.901),(k+.01,.684)]),'37492e',1,.84)
    i.path([(.474,.493),(.499,.296),(.52,.582)],'66904b',2,.82)
    distress(i,'537949',.021).end(.99,.88)
    sm=Mount(A,sole)
    sm.seam('Basket • liseré',[(0,.152),(.25,.152),(.5,.152),(.75,.152),(1.,.152)],'17171c',1.93,1.24,41,mat=.13)
    # Contrefort en daim. L'arrondi remonte sur le côté ou se fixe la boucle.
    p=find(A,'Sangle de basket',s)
    x,y,z=p['p'].T;u,v=p['uv'].T
    # Remonter un arc devant la cheville et descendre l'extrémité vers le fermoir.
    x[:]=s*.216+(x-.216*s)*1.093-s*.003
    z[:]=-.018+(z+.018)*1.212+.006*smooth((v-.4)/.48)
    y+=.012*(1-v)-.014*smooth((s*(u-.5)-.091)*9.)*v+.011*smooth((.154-abs(u-.5))*9)*v
    normals(p)
    t=Ink(p,'776b69',(262,93),s<0).brush(3.09)
    t.tone('222224',.99*smooth((abs(t.U-.5)-.239)*9))
    t.tone('433739',.58*smooth((abs(t.U-.47)-.107)*6))
    t.rect(.299,.077,.753,.914,'837573',.93,'272326',2.4,.046)
    t.sewn([(.34,.143),(.71,.133),(.707,.812),(.339,.842),(.34,.143)],4.6,2.,'453738',.76)
    t.path([(.373,.173),(.633,.171),(.674,.306)],'b3a19b',1,.76)
    t.hatch(.539,.251,5,(.011,.036),(.051,.031),'3e3233',.49)
    t.end(.88,.81)
    side=Mount(A,p,s<0)
    side.seam('Basket • lacet',[(.241,.825),(.307,.892),(.541,.903),(.677,.858),(.741,.733)],'362d2d',2.41,1.8,24,.24,.31)
    q=side.relief('Basket • fermoir',[(.604,.287),(.616,.787)],[(.684,.227),(.696,.722)],'383638',depth=4.8,res=(7,5),mat=.481,line=.51)
    i=Ink(q,'3d3b3c',(68,59))
    i.rect(.179,.194,.828,.785,'1c1b1f',border='6e6c6d',width=2.,bevel=.092)
    i.rect(.308,.364,.702,.575,'494746',border='242326').end(.83,1.15)
    strap(A,'Basket • tirette',foot,[(s*216,67,-125,0,0,-1),(s*219,123,-131,0,.224,-1),(s*223,157,-116,0,.69,-.74),(s*224,162,-83,0,.98,-.21),(s*220,113,-79,0,0,.91)],17.,4.8,LIME,15,.14)
    # Le petit cordon vient à l'intérieur de la tirette, sous la sangle.
    p=find(A,'Tirette',s)
    p['p'][:,1]-=.0025
    p['p'][:,2]+=.012

