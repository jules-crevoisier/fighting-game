"""FANGSHIFT · Les deux respirateurs du Cadran et de la Voie verte.

Les ailettes, rouleaux et garnitures ont leurs propres normales de métal.
Les microperforations et repères sont peints dans les anneaux déroulés.
"""
from etch import *

BLACK='111116'
STEEL='585759'

def shell(A,label,center,normal,profile,tint,radial=18,polish=.61,line=.33,cover=True):
    # Sections [profondeur, rayon] relevées dans l'axe du moyeu.
    center=np.array(center,float)/1000
    n=unit(np.array(normal,float))
    across=unit(np.cross([0,1,0],n))
    up=np.cross(n,across)
    profile=np.array(profile,float)*.001
    def surf(u,v):
        t=u*2*pi
        z,r=[np.interp(v,np.linspace(0,1,len(profile)),k) for k in profile.T]
        ring=sin(t)[...,None]*across+cos(t)[...,None]*up
        return center+ring*r[...,None]+n*z[...,None],t
    p=A.surface(label,2,surf,tint,(3,3),(radial,len(profile)-1),polish,.04,line,wrap=True,caps=cover)
    u=p['uv'][:,0]*pi*2
    centre=p['p']-center
    radial=unit(centre-np.sum(centre*n,axis=-1)[:,None]*n)
    if np.sum(p['n']*radial)<0:
        p['tri']=p['tri'][:,::-1].copy()
        p['n']*=-1
    # Retain clean chamfers, even on a face much larger than its sidewall.
    h,w=p['grid']
    d=np.diff(profile,axis=0)
    slope=unit(np.column_stack((d[:,0],-d[:,1])))
    axis=unit(np.vstack([slope[0],slope[:-1]+slope[1:],slope[-1]]))
    if cover:axis[-1]=[0.,1.]
    p['n']=(axis[:,None,:1]*radial.reshape(h,w,3)+axis[:,None,1:]*n).reshape(-1,3)
    return p


def echo_valve(A):
    direction=unit(np.array([0,-.249,1]))
    p=shell(A,'Embout',[0,1591,163],direction,[(-4,28),(2,30),(10,30),(12,26),(16,25),(19,23.5),(19,21),(23,19),(24,17),(25,12),(24,9)],'28282b',24,.67,.41)
    t=Ink(p,'29292a',(179,116)).brush(3.2)
    t.rect(.0,.131,1.,.317,'494949',1,BLACK)
    t.rect(.0,.459,1.,.539,'19191c',1,BLACK)
    t.rect(.0,.586,1.,.731,'3b3b3c',1,BLACK)
    for k in range(20):
        x=k/20
        t.rect(x,.119,x+.012,.279,'131317')
        t.path([(x+.014,.167),(x+.014,.295)],'939297',1,.67)
    t.path([(0,.808),(1,.808)],'575659',1)
    t.rect(0,.944,1,1,'19191d')
    t.end(.71,1.)
    stud(A,'Embout • cœur',2,[0,1.585,.1873],direction,12.6,'18191d',2.93,19,.47,.12)
    # Padded black face seal with two expansion creases.
    for sign in (-1,1):
        m=Mount(A,find(A,'Filtration'),sign<0)
        q=m.relief('Filtration • joue',[(.608,.285),(.589,.452),(.568,.758),(.616,.89)],
             [(.714,.229),(.743,.314),(.761,.788),(.74,.831)],'2e2e2d',6.32,-.69,(9,9),.38,.33,.31,bevel=(.117,.117))
        i=Ink(q,'29292a',(76,97)).brush(4.32)
        i.path([(.199,.113),(.231,.333),(.164,.813)],'0d0e10',3,.97)
        i.path([(.23,.179),(.26,.41),(.2,.683)],'737372',1,.74)
        i.rect(.449,.34,.854,.555,'1c1c21',border=BLACK,width=2)
        i.end(.81,.8)
    m=Mount(A,find(A,'Filtration'))
    q=m.relief('Filtration • nez',[(.379,.017),(.363,.16),(.415,.279),(.451,.35),(.396,.52),(.354,.723)],
        [(.621,.017),(.637,.16),(.585,.279),(.549,.35),(.604,.52),(.646,.723)],'393937',depth=6.5,base=-.9,res=(12,13),mat=.37,line=.42,soft=.19,ridge=1.53)
    i=Ink(q,'343432',(119,152)).brush(3.27)
    i.poly([(.327,.053),(.68,.053),(.735,.319),(.625,.422),(.649,.536),(.874,.792),(.51,.667),(.137,.772),(.322,.51),(.407,.429),(.271,.267)],'474744',border='19191c',width=2.)
    i.poly([(.273,.072),(.425,.073),(.393,.292),(.302,.318)],'6b6b68',.62)
    i.path([(.492,.067),(.516,.31),(.49,.412),(.519,.593)],'222224',1)
    i.hatch(.586,.182,5,(.015,.026),(.034,-.037),BLACK,.72)
    i.end(.72,1.3)
    # The smaller return clasps leave the target optic uncovered.
    m=Mount(A,find(A,'Capuche • sergé'))
    g=m.p['p'].reshape((*m.p['grid'],3))
    u=m.p['uv'].reshape((*m.p['grid'],2))
    for j,height in enumerate((1.749,1.701,1.658,1.625)):
        v=np.interp(height,g[21:9:-1,0,1],u[21:9:-1,0,1])
        edge=m.at([.007,v])[0]*1000
        pos=m.at([.061,v])[0]*1000
        slot=m.tab('Clip de capuche',.011,v-.014,.078,v+.014,'242429',depth=3.7,res=(5,4),mat=.38)
        tube=pipe(A,'Agrafe',2,[pos+[2,0,2],(pos+edge)*.5+[6,1,7],edge+[1,0,8],edge+[-14-j,0,10],edge+[-18-j,0,2]],4.15,'1d1d21',.61,6,8,.35)
        i=Ink(tube,'262627',(39,64))
        i.path([(.38,.132),(.32,.54),(.378,.793)],'817f82',1,.67)
        i.rect(.214,.678,.536,.761,'161619')
        i.end(.48)


def smog_valve(A):
    # Two graphite cheeks with an inset gasket on either side of the nose.
    p=find(A,'Filtration')
    for s in (-1,1):
        m=Mount(A,p,s<0)
        q=m.relief('Filtration • flanc',[(.575,.291),(.634,.453),(.603,.614),(.567,.776),(.581,.921)],
            [(.749,.217),(.783,.367),(.767,.579),(.723,.821),(.658,.913)],'3e3b40',5.84,-1.,(8,10),.316,.366,.21)
        t=Ink(q,'484446',(119,111)).brush(5.1)
        t.poly([(.049,.114),(.246,.293),(.297,.527),(.203,.903),(.087,.874),(.194,.531),(.119,.287)],'222128',.94)
        t.path([(.093,.071),(.162,.168),(.226,.511),(.163,.671)],'8f8985',1)
        for k in range(3):
            y=.328+k*.087
            t.poly([(.391,y),(.683,y+.043),(.667,y+.082),(.364,y+.033)],'242329',.82)
        t.hatch(.367,.237,6,(.032,.017),(.027,-.03),'171619',.91)
        t.end(.81,1.52)
        m.stud('Filtration • vis',(.589,.329),3.7,'202027',4.2,3.8,9)
        m.stud('Filtration • vis',(.589,.329),1.88,'8a8384',3.3,6.35,7)
    m=Mount(A,p)
    nose=m.relief('Filtration • nez',[(.306,.082),(.373,.15),(.39,.194),(.37,.301),(.427,.42),(.459,.51)],
        [(.694,.082),(.627,.15),(.61,.194),(.63,.301),(.573,.42),(.541,.51)],'484749',6.9,-1.66,(13,10),.41,.4,.18,2.1)
    t=Ink(nose,'525152',(148,110)).brush(4.8)
    t.poly([(.332,.091),(.68,.091),(.718,.326),(.598,.417),(.71,.601),(.48,.79),(.29,.592),(.379,.379),(.273,.258)],'686668',.74,'2a292c',2)
    for j in range(3):
        y=.19+j*.101
        t.rect(.414,y,.608,y+.045,'212124',.91,bevel=.014)
    t.path([(.186,.154),(.299,.344),(.232,.529)],'9a9595',2,.7)
    t.path([(.808,.272),(.685,.42),(.831,.587)],'353236',2)
    t.hatch(.331,.63,5,(.026,-.008),(.023,-.113),'242327',.73)
    t.end(.89,1.)
    d=np.array([0.,-.286,.958])
    center=np.array([0,1549,166])
    shell(A,'Embout',center,d,[(-3,30),(2,34),(9,35),(13,31),(16,29),(18,26)],'212125',24,.62)
    p=shell(A,'Embout • flasque',center,d,[(11,28),(16,31),(20,31),(23,26),(24,24),(24,20)],'595554',26,.54)
    t=Ink(p,'484649',(184,78)).brush(3.1)
    for j in range(15):
        v=j/15
        t.rect(v,.212,v+.024,.633,'19191e')
        t.rect(v+.024,.212,v+.031,.587,'797674')
    t.rect(0,.748,1,.834,'242329',.891)
    t.end(.62,2.)
    shell(A,'Embout • bague',center,d,[(21,18),(23,22),(26,22),(29,19),(30,14),(28,12)],'19191c',22,.68)
    stud(A,'Embout • œillet',2,(center+d*28)*.001,d,12.9,'746e68',2.9,17,.47)
    stud(A,'Diode • nez',2,(center+d*31)*.001,d,6.3,'c1fa8c',2.15,14,.054,.14)
    # Junction of the two loops is recessed below the central vent.
    pipe(A,'Embout • Y',2,[(0,1528,162),(0,1512,179),(0,1497,189)],21.3,'252428',.46,15,7)
    for y,r,tint in [(1511,25,'151419'),(1504,24.18,'625e5e'),(1498,26.4,'1a191e'),(1492,26,'49464a')]:
        pipe(A,'Embout • sertissage',2,[(0,y,189),(0,y-3.85,189)],r,tint,.58,14,4,.21)
    for s in (-1,1):
        p=find(A,'Filtre • lumière',s)
        center=p['p'].reshape((*p['grid'],3))[-1,0]*1000
        axis=unit(np.cross(p['p'][0]-p['p'][14],p['p'][7]-p['p'][21]))
        if axis[2]<0:axis*=-1
        rim=shell(A,'Filtre',center,axis,[(-4,45.1),(-1,45.77),(1,44),(2,42),(2,40.5),(-1,40.5)],'28262b',30,.46,.17,False)
        stud(A,'Filtre',2,center*.001,axis,10.33,'26262a',2.86,17,.76,.14)
        stud(A,'Filtre',2,(center+axis*2.7)*.001,axis,6.12,'434047',2.2,12,.54,.12)
        stud(A,'Filtre',2,(center+axis*4.7)*.001,axis,4.78,'16161a',1.8,11,.42,.12)
        across=unit(np.cross([0,1,0],axis))
        up=np.cross(axis,across)
        for j in range(4):
            angle=2*pi*j/4+.785
            pos=center+33*(across*sin(angle)+up*cos(angle))
            stud(A,'Filtre',2,pos*.001,axis,3.08,'343538',1.7,8,.59,.13)
            stud(A,'Filtre',2,(pos+1.6*axis)*.001,axis,1.61,'858379',1.45,6,.71,.12)
    hoses(A)

def hoses(A):
    for tube in [p for p in A.parts if p['name']=='Flex • retour']:
        # A little contact shade on the undersides of the flutes.
        t=Ink(tube)
        u,v=t.U,t.V
        t.tone('2c4430',.186*(1-sin(pi*u)**2)*smooth((v-.09)/.06))
        t.end(.42)
    # Jonction cousue en façade. L'un des deux retours longe la doublure
    # avant de remonter dans le sac. Les anneaux restent attachés au tissu.
    pos=np.array([201.,1153.,126.])
    axis=unit(np.array([-.145,.137,.987]))
    def seam(profile,tint,gloss=.62):
        p=shell(A,'Prise • joint de veste',pos,axis,profile,tint,24,gloss,.32,False)
        p['bones'][:,:3]=np.array([1.,0.,60.])
        return p
    seam([(-38,32.),(-18,37.),(-12,39.),(-6,39.),(-4,37.),(-4,30.)],'222025',.16)
    seam([(-7,32),(-3,34),(1,34),(3,31),(6,30),(10,28),(10,21)],'4e4c4a')
    seam([(-3,29),(6,29),(7,32),(13,32),(16,29),(16,22),(11,19)],'1b1a20')
    seam([(12,31),(13,32.6),(14,32.6),(16,30.4)],'88837f')
    seam([(16,25),(18,26),(21,26),(22,24),(22,18)],'36363a')
    # Fold-over webbing at the top corner of the hood.
    m=Mount(A,find(A,'Capuche • sergé'),True)
    p=m.tab('Antenne • support',.14,.367,.212,.532,'212125',depth=7.1,res=(8,8),mat=.53)
    t=Ink(p,'29292d',(88,101)).brush(3.4)
    t.rect(.19,.178,.8,.848,'1c1b21',border='434246',width=2,bevel=.04)
    t.rect(.32,.272,.67,.714,'454345',border='161619',width=2,bevel=.03)
    t.end(.86,1.4)
    for v in [.386,.467]:
        m.stud('Antenne • tête',(.165,v),5.12,'18181d',6.6,6.3,12)
        m.stud('Antenne • tête',(.165,v),3.36,'686562',2.76,12.1,10)
    for v in [.405,.467]:
        m.seam('Antenne • patte',[(.064,v),(.139,v+.027),(.189,v+.028)],'222227',3.21,9.82,9,.44,.28,False,6)
