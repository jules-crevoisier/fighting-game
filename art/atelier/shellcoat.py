"""FANGSHIFT · patronage et dessin textile d’Echo et de Smog."""
from etch import *
from fit import recipe
ROSE='f7929b'
PEAR='aff482'
RUBBER='19191c'
COTTON='464742'
LIME='baff87'

def sculpt(A):
    gas=A.id=='smog'
    hoods(A,gas)
    filter_mask(A,gas)
    if not gas:collar(A)
    sleeves(A,gas)
    outerwear(A,gas)
    if not gas:echo_coat(A)
    else:poison_coat(A)
    from portage import equip
    equip(A,gas)
    from smog_trim import lower
    lower(A,gas)
    if not gas:
        from echo_gait import legs
        legs(A)
    from cut_fit import settle
    settle(A)

def hoods(A,gas):
    p=find(A,'Capuche • sergé')
    top=1.82 if gas else 1.85
    v=p['uv'][:,1];x,y,z=p['p'].T
    # Return the open edge over a dense lining and secure the throat
    # to the spine where it meets the high collar.
    crown=top-.033*(x/.089)**2-.044*((z+.015)/.151)**2
    y[:]=lerp(y,crown,smooth((.193-v)/.124))
    normals(p,.56)
    # Les cordons d'origine suivent le patron à plat. On les repose sur le
    # tissu drapé, avec une seule piqûre qui rejoint le sommet de l'ouverture.
    A.parts[:]=[r for r in A.parts if r['name'] not in ('Capuche • passepoil','Capuche • couture dorsale')]
    lining=find(A,'Capuche • doublure')
    pts=sample_grid(p,p['p'],lining['uv'])
    lining['p']=pts*np.array([.935,1.,.945])
    lining['p'][:,1]-=.0054
    normals(lining,.82)
    m=Mount(A,p)
    m.seam('Capuche • couture dorsale',[(.5,.04),(.5,.257),(.5,.518),(.5,.838)],'18181a',1.22,.12,29,.17,.19,False,5)
    c='303034' if gas else '44443f'
    t=Ink(p,c,(681,397))
    u,v=t.U,t.V
    t.brush(4.26)
    t.tone('17171a',.6*smooth((v-.461)/.433))
    t.tone('26252a',.45*smooth((abs(u-.5)-.28)/.186))
    t.tone('141418',smooth((.026-np.minimum(u,1-u))/.017)*smooth((v-.198)/.116))
    t.tone('17171b',.58*field(v+.047*sin((u-.5)*8*pi),[(.707,.023,1),(.771,.016,.977),(.846,.019,.78),(.919,.031,.532)]))
    t.tone('5f5e61',.45*field(v+.047*sin((u-.5)*8*pi),[(.734,.018,.727),(.88,.02,.56)]))
    for j in range(2):
        def flip(pts):return [(1-x if j==1 else x,y) for x,y in pts]
        t.poly(flip([(.015,.561),(.071,.451),(.101,.347),(.073,.445),(.05,.479)]),'17171a',.68)
        t.poly(flip([(.05,.498),(.13,.402),(.073,.47)]),'646364',.31)
        t.poly(flip([(.174,.132),(.211,.075),(.248,.161),(.297,.182),(.321,.231),(.244,.179)]),'222225',.47)
        t.poly(flip([(.371,.348),(.353,.486),(.319,.631),(.366,.568),(.409,.471),(.377,.51)]),'17161b',.44)
        t.poly(flip([(.337,.559),(.39,.449),(.379,.517)]),'656263',.29)
        t.poly(flip([(.202,.692),(.259,.574),(.283,.531),(.244,.575),(.218,.586)]),'18171b',.61)
        t.path(flip([(.069,.31),(.033,.377),(.029,.402)]),'141317',1,.67)
        t.path(flip([(.0,.287),(.057,.257),(.123,.236),(.185,.172)]),'242328',1,.64)
        t.path(flip([(.208,.091),(.224,.318),(.224,.451),(.254,.551)]),'19191b',1,.76)
        t.sewn(flip([(.213,.14),(.23,.329),(.229,.453),(.26,.556)]),5,2,'a4a19a',.43)
        t.sewn(flip([(.024,.273),(.024,.932)]),4.6,2.,'aaa9a1',.58)
    t.hatch(.106,.401,7,(.004,-.003),(.011,-.023),'101015',.84)
    t.hatch(.812,.419,6,(.004,.003),(.01,.033),'18181a',.87)
    t.hatch(.865,.294,7,(.004,.002),(.016,.017),'1b1a1e',.87)
    t.hatch(.633,.531,4,(.007,.001),(.016,-.024),'111114',.81)
    t.hatch(.14,.604,6,(.004,.003),(.013,-.009),'100f12',.5)
    t.path([(.5,.996),(.5,.071)],INK,2,.63).sewn([(.493,.861),(.493,.1)],5,2,'77767b',.49)
    t.path([(.002,.001),(.002,.3)],'1b1b1d',1,.84)
    t.end(.83,.27)
    for k in (0,1):
        m=Mount(A,p,bool(k))
        m.surface('Capuche • revers',lambda u,v:np.stack([u*.003,.294+v*.556],-1),lambda u,v:-u*12.7,'232329',(4,24),.106,.56)
        m.seam('Capuche • cordon',[(.004,.286),(.006,.492),(.008,.807)],'15161a',1.72,.44,18,line=.31)
    for q in A.parts:
        if 'Capuche' in q['name']:
            low=smooth(((1.55 if gas else 1.61)-q['p'][:,1])/.089)
            q['bones'][:,1]=1;q['bones'][:,2]=255*low
    if gas:
        m=Mount(A,p,True)
        slot=m.relief('Antenne • émetteur',[(.061,.405),(.047,.425),(.073,.493)],[(.189,.407),(.194,.422),(.185,.491)],'222228',8.4,-1,(9,7),.51,.49,.33)
        i=Ink(slot,'2b2b30',(125,91)).brush(4.1)
        i.rect(.14,.219,.857,.768,'484748',border=INK,width=2,bevel=.064)
        i.rect(.211,.366,.484,.623,'141419',border='29292e')
        i.rect(.23,.427,.373,.51,PEAR)
        barcodes(i,.543,.339,.244,.326,'16161a',.91)
        i.end(.92,.56)
        m.stud('Antenne • base',(.137,.414),12,'26272b',4.5,7.4,11)
        base=m.at([.137,.414])[0]*1000+[-8,2,2]
        pipe(A,'Antenne',2,[base,base+[-7,21,-4],base+[-19,79,-14]],2.16,'15151a',.4,6,9)
        pipe(A,'Antenne • manchon',2,[base,base+[-7,24,-4]],4.65,'2e2e31',.54,8,6)
        for v in (.443,.481):
            m.seam('Antenne • collier',[(.013,v),(.054,v+.009),(.157,v+.031),(.185,v+.026)],'1b1b20',3.3,6.6,14,mat=.54,sides=7)
        m=Mount(A,p)
        # Three individual suspension cords from the rear peak.
        anchor=m.at([.50,.281])[0]*1000
        m.stud('Sertissage',(.50,.281),12.,'1b1a1d',4.5,.9)
        m.stud('Sertissage',(.50,.281),6.2,'514f50',4.5,3.8)
        for j,length in enumerate([120,180,90]):
            s=j-1
            base=anchor+[s*3,0,-6]
            end=base+[s*17,-length,-13]
            pipe(A,'Lacet',2,[base,base+[9*s,-22,-9],end+[0,14,0],end],2.97,'19181a',.15,7,18,.27)
            for x0,r,c in [(4,5.1,'515050'),(11,5.8,'1a191e')]:
                pipe(A,'Sertissage',2,[end+[0,x0,0],end+[0,x0+6.,0]],r,c,.58,8,4)
        return
    m=Mount(A,p,True)
    rows=recipe('echo','hood_rib_clips_R')['array_count']
    grid=p['p'].reshape((*p['grid'],3))
    for j,level in enumerate(np.linspace(1.738,1.58,rows)):
        v=np.interp(level,grid[21:9:-1,-1,1],p['uv'].reshape((*p['grid'],2))[21:9:-1,-1,1])
        slot=m.tab('Clip de capuche',.024,v-.016,.093,v+.013,'212125',depth=4,res=(6,4),mat=.44)
        edge,norm,_=m.at([.01,v])
        # Each clasp wraps the lip. The inner end terminates in the shadow of the hood.
        a,b,c=edge*1000
        points=[m.at([.083,v])[0]*1000+[-4,1,1],m.at([.037,v])[0]*1000+[-4,0,4],(a-2,b,c+9),(a+15,b,c+14),(a+23,b-1,c+8)]
        tube=pipe(A,'Agrafe',2,points,5.3,'222228',.52,6,8,.56)
        t=Ink(tube,'242425',(44,65))
        t.rect(.184,.178,.439,.878,'424244')
        t.path([(.18,.24),(.183,.749)],'787477',1)
        t.end(.41)
def filter_mask(A,gas):
    q=find(A,'Visière')
    c=LIME if gas else ROSE
    i=Ink(q,'040508',(501,293))
    u,v=i.U,i.V
    i.tone('27282a',.58*smooth((abs(u-.5)-.106)/.103))
    i.tone('090a0d',.5*smooth((.54-v)/.133))
    for s in (-1,1):
        if gas:
            # Small focusing glow painted underneath the lens, in the visor page.
            i.tone('71d844',.46*np.exp(-((u-.5-s*.049)/.023)**2-((v-.453)/.028)**2))
        elif s==1:
            r=np.sqrt(((u-.564)/.057)**2+((v-.396)/.098)**2)
            i.tone('a03952',.24*np.exp(-((r-.888)/.419)**2))
        a=.5+s*.128
        i.poly([(a,.374),(a+s*.04,.296),(a+s*.03,.622),(a+s*.006,.577)],'252527',.42)
    i.end(.41)
    if gas:
        for s in (-1,1):
            m=Mount(A,q,s<0)
            m.relief('Visière • paupière',[(.512,.439),(.554,.396),(.601,.404)],[(.537,.451),(.579,.431),(.61,.411)],'18191a',depth=3.1,res=(5,6),mat=.25)
            iris=m.surface('Œil',lambda x,y:np.stack([.532+x*.034,.462-x*.018+(.007+.02*sin(x*pi))*(y-.5)],-1),lambda x,y:2+1.6*sin(x*pi)*sin(y*pi),LIME,(8,5),.05,.14)
            l=Ink(iris,'6bf14c',(61,38))
            l.tone('d2ffab',np.exp(-9*(l.U-.48)**2-5*(l.V-.423)**2))
            l.end(.27)
    else:
        m=Mount(A,q)
        # A broken clock display, offset to his left. Its arc hugs the visor.
        for r in (1.,.51):
            t=np.linspace(.128,2*pi-.182,39)
            x=r*cos(t);y=r*sin(t)
            coords=np.stack([.562+.058*x+.01*(x**2),.399+.092*y-.0035*cos(2*t)],-1)
            m.seam('Spirale',coords,ROSE,3.08 if r==1 else 2.45,3.5,42,.16,.12,True,7)
        for k in range(4):
            t=.592+k*.571
            u=.562+.067*cos(t);v=.399+.105*sin(t)
            m.seam('HUD • repère',[(u,v),(u+.00568*cos(t),v+.00925*sin(t))],'7c384a',.9,.97,2,.23,.15,False,4)
        m.stud('Spirale',(.605,.402),2.88,ROSE,2.1,1.21,8)
    # Chamfered central nose bridge, gasket, crossed clamps and filter cannisters.
    mask=find(A,'Filtration')
    t=Ink(mask,'353536',(269,185)).brush(4.7)
    t.poly([(.264,.483),(.403,.105),(.504,.217),(.588,.119),(.764,.517),(.681,.916),(.312,.937)],'38393a',1,INK,2)
    for s in (-1,1):
        def edge(path):return [(.5+x*s,y) for x,y in path]
        t.poly(edge([(.014,.324),(.211,.582),(.17,.5),(.052,.185)]),'666364',.79)
        t.path(edge([(.034,.256),(.088,.466),(.162,.576),(.229,.716)]),'17171c',2)
        t.path(edge([(.078,.173),(.094,.379),(.221,.61)]),'888481',1)
        t.path(edge([(.114,.363),(.223,.49),(.251,.783)]),'18171c',2)
    t.end(.69,.67)
    # Les deux familles ont des joues et des grilles distinctes.
    for s in (-1,1):
        m=Mount(A,q,s<0)
        a=.467 if gas else .452
        lock=m.relief('Filtration • lien',[(.532,.622),(.611,.52),(.688,a)],[(.576,.769),(.656,.618),(.728,a+.051)],'343437',4.,-1.,(5,9),.29,.37)
        t=Ink(lock,'373639',(44,101))
        t.rect(.116,.317,.842,.527,'57545a',border='101014',width=2).rect(.296,.377,.653,.445,'15161a').end(.35)
    for j,p in enumerate(a for a in A.parts if a['name']=='Filtre'):
        i=Ink(p,('212024','403f3f','242329','16151a','3a393a','141317','787578')[j%7],(144,36))
        if j%7 in (1,4):
            u,v=i.U,i.V
            i.tone('111216',.75*smooth((sin(u*pi*38)-.64)/.2)*smooth((v-.079)/.126)*smooth((.91-v)/.06))
        i.path([(.0,.849),(1.,.849)],'151519',1)
        i.end(.54)
    from respirators import smog_valve,echo_valve
    if gas:smog_valve(A)
    else:echo_valve(A)
def relax(A):
    gas=A.id=='smog'
    p=find(A,'Imperméable')
    x,y,z=p['p'].T
    # Roll the cloth below the high storm collar and secure the shoulder.
    neck=smooth((y-1.383)/.147)
    x*=1-.349*neck
    z*=1-.22*neck
    normals(p)
    if not gas:
        from tucks import jacket_tail
        jacket_tail(find(A,'Sous-veste'))
        p=find(A,'Col • repli')
        x,y,z=p['p'].T
        bottom=smooth((1.524-y)/.085)
        x*=1+.168*bottom
        z*=1+.128*bottom
        normals(p)
    else:
        p=find(A,'Doublure • poncho')
        x,y,z=p['p'].T
        z*=1.-.086*smooth((y-.551)/.09)
        normals(p)
    for p in A.parts:
        if p['name'].startswith('Manche •'):
            pts=p['p'].reshape((*p['grid'],3))
            sm=gaussian_filter(pts,(.784,.817,0),mode=('nearest','wrap','nearest'))
            pts[:]=lerp(pts,sm,.46 if gas else .59)
            if gas:
                # The drop shoulder must slide beneath the yoke as the arm rises.
                sx=np.sign(pts[:,:,0])
                u=np.linspace(-pi,pi,pts.shape[1])
                v=np.linspace(0,1,pts.shape[0])[:,None]
                yoke=smooth((.226-v)/.206)
                pts[:,:,0]+=-sx*.067*yoke+.03*sin(u)*yoke
                pts[:,:,1]+=.004*yoke-.027*sin(u)*sx*yoke
                pts[:,:,2]+=.022*cos(u)*yoke
                # Le volume de la manche ballon se resserre dans le poignet.
                roll=smooth((v-.68)/.123)*smooth((.954-v)/.119)
                soft=gaussian_filter(pts,(1.89,1.14,0),mode=('nearest','wrap','nearest'))
                pts[:]=lerp(pts,soft,.666*roll[...,None])
                pts[:,:,0]-=sx*.009*roll*smooth((sx*sin(u)-.43)/.41)
                pts[:,:,1]-=.008*roll*smooth((.04-sx*cos(u))/.49)
            pts[:,-1]=pts[:,0]=(pts[:,0]+pts[:,-1])*.5
            normals(p,.76)
        if not gas and p['name']=='Sarouel • plis':
            # The cuff gathers on top of the hinge, including in the turntable.
            x,y,z=p['p'].T;v=p['uv'][:,1];a=p['uv'][:,0]*pi*2-pi
            k=smooth((v-.329)/.741)
            y+=.041*k
            from tucks import knee
            knee(p)
            # Le bord du sarouel rentre sous la doublure à la taille.
            k=smooth((y-.609)/.079)
            x*=1-k*smooth((abs(x)-.122)/.088)*.115
            z*=1-.073*k
            normals(p,.96)
        if p['name']=='Pochette' or p['name'].startswith('Pochette •'):
            x,y,z=p['p'].T
            if gas and np.mean(y)<.96 and np.mean(z)>0:
                x-=.022;z+=.016
            if not gas:
                if np.mean(x)<0:
                    x+=.023;z-=.009
                if np.mean(x)>.24:
                    x+=.011
                # Pouches stay attached to the centre of the belt during twists.
                p['bones'][:,:3]=np.array([0,1,29])
def collar(A):
    m=Mount(A,find(A,'Col • repli'))
    i=Ink(m.p,'454543',(534,174)).brush(5.5)
    u,v=i.U,i.V
    i.tone('28282a',.77*smooth((v-.626)/.227))
    i.tone('242426',.85*field(v+.066*sin(u*pi*8),[(.689,.039,.85),(.801,.049,.52)]))
    i.tone('636262',.57*field(v+.066*sin(u*pi*8),[(.719,.027,.88),(.86,.033,.78)]))
    i.rect(.007,.008,.991,.126,'19191e').rect(.002,.113,.998,.153,'565658')
    i.sewn([(.002,.192),(.996,.192)],5,2,'a6a29c',.66)
    i.path([(.186,.187),(.196,.442),(.204,.61),(.149,.809)],'151418',2)
    i.path([(.787,.207),(.783,.374),(.746,.616),(.773,.817)],'16151a',2)
    i.poly([(.203,.504),(.256,.78),(.336,.857),(.253,.717),(.246,.61)],'16161a',.6)
    i.poly([(.638,.768),(.712,.659),(.725,.533),(.752,.739),(.718,.693)],'19191d',.71)
    i.hatch(.318,.61,7,(.007,-.009),(.012,.06),'101115',.89)
    i.hatch(.682,.731,6,(.008,-.019),(.017,-.053),'131319',.68)
    i.end(.92,.56)
    # Continuous interior with a rolled edge. The face is free inside the collar.
    def inner(x,y):return np.stack([x,y*.825],-1)
    def inset(pos,n,u,v):
        pos[...,:1]*=.923
        pos[...,1]-=.003
        pos[...,2]*=.914
        return pos
    inside=m.surface('Col • intérieur',inner,-2,'15151a',(31,8),.07,.42,.71,contour=inset)
    inside['tri']=inside['tri'][:,::-1];inside['n']*=-1
    m.seam('Col • bord',[(0,.048),(1,.048)],'19191d',3.3,1.44,53)
    m.seam('Col • biais',[(0,.128),(1,.128)],'6b6b68',1.64,.96,56)
    m.seam('Col • soufflet',[(0,.799),(1,.799)],'19191e',2.24,1.09,53)
    shell=m.tab('Col • fermeture',.395,.188,.61,.697,'474746',depth=4,res=(19,8),mat=.12)
    t=Ink(shell,'444444',(226,88)).brush(4.3)
    t.rect(.078,.173,.913,.787,'333335',border='1d1d20',width=2,bevel=.033)
    t.rect(.189,.281,.758,.633,'52524f',border='1e1e22',width=2,bevel=.014)
    # Accordeur du col. La marque rouge est l'index, pas un écran lumineux.
    t.rect(.212,.375,.744,.551,'303030')
    for j in range(32):
        x=.225+.0159*j
        t.rect(x,.386,x+(.006 if j%5 else .009),.441 if j%5 else .514,'999689',.64)
    t.poly([(.52,.301),(.553,.301),(.542,.394),(.542,.556),(.531,.556),(.531,.395)],'d37d85',.97)
    t.path([(.141,.842),(.878,.842),(.893,.764)],'696865',1,.91)
    t.sewn([(.221,.247),(.733,.247)],3,1.66,'8b8881',.71)
    t.end(.83,.63)
    for j,u in enumerate([.365,.627]):
        m.stud('Col • anneau',(u,.324),14.6,'222227',4.7,1.99,13,.4)
        m.stud('Col • œillet',(u,.324),10.85,'5f5e5e',4.16,4.71,12,.58)
        m.stud('Col • œillet',(u,.324),6.64,'141419',3.4,8.52,10)
        m.seam('Cordon • col',[(u,.324),(u+.004,.474),(u-.006,.589),(u-.023,.733)],'202026',3.02,12.41,12,.23,.48,True,7)
        m.tab('Cordon • butée',u-.011,.431,u+.014,.594,'25252a',depth=16.48,res=(6,6),mat=.47)
    m.tab('Col • attache',.407,.112,.459,.57,'2c2d32',depth=6.9,res=(8,8),mat=.41)
    m.stud('Col • clip',(.429,.399),12.8,'5b5352',5,5.1)
    m.stud('Col • axe',(.429,.399),8.,'141419',5,7.36)
    p=find(A,'Languette')
    i=Ink(p,ROSE,(61,201)).brush(3.9)
    i.rect(0,.091,1.,.112,'3f2a32')
    i.rect(0,.838,1.,.958,'b5596e',.73)
    i.rect(0,.977,1.,1.,'222129')
    i.sewn([(.37,.159),(.37,.862)],5,2,'662738',.53).end(.61)

def zero(t,x,y,w,h,paint,back,k=.16):
    t.rect(x,y,x+w,y+h,paint,bevel=k*w)
    t.rect(x+w*.195,y+h*.242,x+w*.806,y+h*.752,back,bevel=w*.027)
def echo_emblem(t):
    x,y=.543,.293
    w,h=.274,.149
    rose='f78699'
    printed=t.data[:,:,0].copy()
    def cut(pts,paint=rose):t.poly([(x+w*u,y+h*v) for u,v in pts],paint)
    # The upper glyph is a continuous angled stroke with a notch at its foot.
    cut([(.0,.193),(.144,0),(.813,0),(.981,.19),(.981,.376),(.739,.756),(.996,.756),(.996,1),(.62,1),(.506,.797),(.756,.353),(.756,.243),(.188,.243),(.188,.426),(0,.426)])
    cut([(.558,.312),(.712,.312),(.451,.761),(.615,1),(.248,1),(.12,.818),(.365,.396),(.237,.396),(.237,.312)])
    zero(t,x,y+h*1.126,w,h*.856,rose,'3a393a')
    zero(t,x,y+h*2.087,w,h*.894,rose,'3a393a')
    t.rect(x-.068,.595,x-.056,.724,rose)
    t.rect(x-.068,.595,x-.019,.609,rose)
    t.rect(x-.068,.71,x-.019,.725,rose)
    t.rect(x-.029,.624,x-.015,.692,rose)
    t.rect(x-.054,.611,x-.034,.625,rose)
    t.rect(x-.053,.679,x-.034,.692,rose)
    t.rect(x-.048,.619,x-.037,.643,rose)
    t.rect(x-.05,.66,x-.035,.67,rose)
    t.path([(x+.008,.479),(x+.165,.479)],'e1a3a8',1,.67)
    # Screen print rubbed at the elbow.
    rng=t.rng
    for _ in range(32):
        u,v=rng.uniform([x,.32],[x+w,.746])
        t.poly([(u,v),(u-.004,v+.007),(u-.002,v+.008),(u+.009,v-.002)],'313136',rng.uniform(.09,.49))
    t.press+=.31*np.clip((t.data[:,:,0]-printed)/165.,0.,1.)
def smog_emblem(t,reverse=False):
    # Le flocage est légèrement en relief sur le tissu.
    printed=t.data[:,:,0].copy()
    # Position dans le patron, sans dépendance au cadrage du personnage.
    ink='8a7e7e'
    def mark(u,v):
        if reverse:u=1.-u
        return .207+.254*u+.033*v,.292+.494*v
    def shape(pts,c=ink):
        t.poly([mark(*p) for p in pts],c)
    def oval(u,v,w,h):
        x,y=mark(u,v)
        t.oval(x,y,w*.254,h*.494,ink)
        t.oval(x,y,w*.098,h*.22,'333235')
    oval(.246,.161,.229,.15)
    shape([(.026,.508),(.346,.269),(.48,.169),(.422,.327),(.201,.51)])
    oval(.748,.292,.217,.151)
    shape([(.507,.25),(.759,.015),(.963,.015),(.67,.295)])
    oval(.253,.64,.25,.138)
    shape([(.52,.718),(.769,.483),(.969,.483),(.708,.71)])
    oval(.221,.909,.217,.092)
    shape([(.485,.812),(.978,.812),(.909,.876),(.782,.876),(.713,.995),(.558,.995),(.627,.876),(.435,.876)])
    t.hatch(.318,.467,8,(.006,.002),(.012,-.011),'3d3a3b',.46)
    for _ in range(35):
        u,v=t.rng.uniform(.012,.962,2)
        shape([(u,v),(u+.029,v-.004),(u+.027,v-.012),(u+.011,v-.015)],'52494c')
    t.press+=.256*np.clip((t.data[:,:,0]-printed)/88.,0.,1.)
def arms_texture(t,gas,side,reverse=False):
    u,v=t.U,t.V
    t.brush(5.36,1.43)
    t.tone('141418',.61*smooth((.356-u)/.203))
    t.tone('141417',.49*smooth((.148-v)/.079))
    t.tone('1a1b1b',.56*smooth((v-.802)/.141))
    # Painted folds follow the pattern’s chevrons, with a shallower ramp in the lining.
    wrinkle=field(v+.032*sin(4*pi*u+v*6)+.012*sin(6*pi*u),[(.395,.024,.2),(.512,.024,.42),(.629,.031,.27),(.768,.028,.34),(.833,.026,.29)])
    t.tone('15151a',wrinkle)
    def crease(pts,opacity=.78):
        t.poly(pts,'1e1e21',opacity,depth=-1.24)
        t.path(pts[:3],'141519',1,.92)
        t.path([(x+.008,y-.007) for x,y in pts[:2]],'777571',1,.53)
    crease([(.381,.252),(.463,.347),(.482,.452),(.441,.36)],.52)
    crease([(.34,.491),(.48,.459),(.57,.497),(.51,.481),(.457,.479)])
    crease([(.616,.489),(.565,.551),(.536,.637),(.545,.546)])
    crease([(.219,.573),(.409,.635),(.468,.688),(.401,.653)])
    crease([(.447,.586),(.51,.655),(.569,.68),(.501,.676)],.64)
    crease([(.806,.587),(.858,.494),(.932,.41),(.842,.47)],.57)
    crease([(.751,.465),(.842,.411),(.91,.374),(.864,.392)],.81)
    crease([(.663,.69),(.713,.656),(.771,.609),(.729,.664)],.46)
    crease([(.586,.814),(.625,.73),(.669,.712),(.642,.746)],.69)
    crease([(.487,.889),(.576,.814),(.619,.811),(.564,.83)],.85)
    crease([(.689,.871),(.728,.823),(.847,.735),(.745,.825)],.67)
    crease([(.212,.778),(.351,.795),(.434,.756),(.332,.811)],.59)
    for x in [.193,.848]:
        t.path([(x,.124),(x,.943)],'17161a',1,.92)
        t.sewn([(x+.006,.121),(x+.006,.91)],5,2,'797775',.46)
    for y in [.174,.949]:
        t.path([(0,y),(1,y)],'1b1a1e',2)
        t.sewn([(0,y+.008),(1,y+.008)],4,2,'7a7777',.56)
    for x,y in [(.501,.521),(.596,.809),(.819,.42),(.353,.371),(.529,.251),(.347,.811),(.447,.706)]:
        t.hatch(x,y,6,(.006,-.003),(.021,.017),'141417',.61)
    if not gas and side>0:
        # Retourner uniquement le pochoir. Les plis et la surpiqûre en
        # dessous restent aux mêmes coordonnées sur le patron.
        def reverse_panel():
            a,b=round(t.data.shape[1]*.337),round(t.data.shape[1]*.979)
            for sheet in (t.data,t.press):
                sheet[:,a:b]=sheet[:,a:b][:,::-1].copy()
        if reverse:reverse_panel()
        echo_emblem(t)
        if reverse:reverse_panel()
    if gas and side<0:
        t.data=t.data[:,::-1].copy();t.press=t.press[:,::-1].copy()
        smog_emblem(t,reverse)
        t.data=t.data[:,::-1].copy();t.press=t.press[:,::-1].copy()
    t.end(.99,.88)
def sleeves(A,gas):
    for s in (-1,1):
        p=find(A,'Manche • droite' if s<0 else 'Manche • gauche')
        m=Mount(A,p,s<0)
        arms_texture(Ink(p,'323234' if gas else COTTON,(473,492),s<0),gas,s)
        # Back of the forearm seam. The side with a printed registration is clear.
        if gas and s>0 or not gas and s<0:
            q=m.tab('Manche • patte',.613,.249,.795,.454,'37363a' if gas else '494944',res=(8,9),depth=3.,mat=.13,line=.54)
            t=Ink(q,'38383c' if gas else '4a4b46',(88,127)).brush(4.79)
            t.rect(.123,.136,.86,.848,'313136' if gas else '40403d',border='1d1d21',width=2,bevel=.047)
            t.sewn([(.163,.19),(.173,.818),(.805,.816),(.819,.181)],3.3,1.6,'99968e',.47)
            if not gas:
                for k in (.252,.536):
                    t.rect(.19,k,.794,k+.166,'363639',border='1f1f21',width=1)
                    t.path([(.21,k+.034),(.756,k+.034)],'656565',1,.75)
            t.end(.88,.77)
        cuff=find(A,'Poignet',s)
        m1=Mount(A,cuff,s<0)
        t=Ink(cuff,'302f32' if gas else '3b3b39',(265,96),s<0).brush(3.21)
        t.rect(0,.134,1,.876,'252629',border='15151a',width=2)
        t.rect(0,.224,1,.737,'3b3a3c' if gas else '454543',border='1b1a1c',width=2)
        t.sewn([(.0,.668),(1.,.668)],4,2,'898585',.69)
        t.sewn([(.0,.284),(1.,.284)],4,2,'7b7875',.61)
        t.end(.64,.66)
        q=m1.tab('Poignet • patte',.532,.104,.82,.862,'77706d' if gas else '363737',depth=4,res=(9,6),mat=.27)
        t=Ink(q,'726a69' if gas else '363639',(116,61)).brush(2.88)
        t.rect(.091,.184,.917,.796,'807975' if gas else '4b4b48',border='1c1c22',width=2,bevel=.039)
        t.path([(.146,.688),(.848,.688)],'a29a8c',1,.66)
        t.rect(.743,.211,.788,.722,'373338',.48)
        t.end(.91)
        if not gas:shoulders(A,s,m)
        glove(A,s,gas)
def glove(A,s,gas):
    palm=find(A,'Main • paume',s)
    m=Mount(A,palm,s<0)
    t=Ink(palm,'16161a',(167,99))
    t.path([(.183,.179),(.202,.528),(.35,.782),(.534,.506)],'333237',1,.85)
    t.rect(.013,.201,.978,.243,'414143')
    t.end(.82,.83)
    m.tab('Gantelet • doublure',.516,.134,.984,.779,'242327',depth=3.12,res=(14,9),mat=.211,line=.48)
    q=find(A,'Gantelet',s)
    t=Ink(q,'28272a',(95,71),s<0).brush(2.5)
    t.rect(.539,.123,.896,.844,'373639',border=INK,width=2,bevel=.056)
    t.sewn([(.61,.231),(.818,.231),(.842,.73)],3.,1.4,'716e70',.61).end()
    for j in range(4):
        k=.574+.112*j
        q=m.tab('Gantelet • renfort',k-.053,.384,k+.052,.839,'313134',depth=5.1,res=(5,6),mat=.39,soft=.19)
        if gas and (s<0 or j==2):
            mount=Mount(A,q)
            mount.relief('Diode',[(.47,.343),(.31,.515),(.47,.669)],[(.53,.343),(.69,.515),(.53,.669)],'b0f581',res=(5,5),mat=.05,depth=1.8,base=.18,line=.14)
        i=Ink(find(A,'Doigt '+str(j+1),s),'19191b',(47,87))
        for y in (.22,.476,.743):
            i.rect(0,y,1.,y+.04,'101016')
            i.rect(.316,y+.05,.69,y+.157,'28272b',border='141417',bevel=.053)
        i.end(.77)
def shoulders(A,s,m):
    p=find(A,'Épaule',s)
    shoulder=Mount(A,p,s<0)
    t=Ink(p,'3c3b39',(368,224),s<0).brush(4.2)
    t.tone('222225',smooth((.38-t.U)/.056))
    t.rect(.0,.884,1.,.999,'29292c',border='17171a',width=2.)
    t.rect(.0,.918,1.,.965,'504e4c')
    t.path([(.325,.333),(.49,.436),(.721,.352),(.788,.37),(.906,.428)],'232327',2.)
    t.path([(.628,.093),(.654,.24),(.64,.41),(.657,.796)],'17171c',1)
    t.sewn([(.647,.184),(.663,.838)],5,2,'7a776f',.76)
    t.sewn([(.026,.844),(.971,.844)],4,2,'85827c',.68)
    t.hatch(.694,.534,6,(.006,.004),(.012,-.046),'141319',.86)
    t.hatch(.523,.719,4,(.008,-.006),(.016,-.024),'1c1c20',.87)
    t.end(.89,1.)
    for k in (.426,.716):
        q=shoulder.tab('Épaule • patte',k,.382,k+.135,.827,'4b4b47',depth=5.2,res=(8,7),mat=.31)
        i=Ink(q,'4a4b47',(93,82)).brush(3.1)
        i.rect(.123,.132,.827,.877,'454643',border=INK,width=2,bevel=.04)
        i.rect(.172,.264,.571,.436,'212125',border='101014',bevel=.008)
        i.rect(.189,.299,.525,.341,'54544d')
        i.path([(.16,.762),(.678,.771),(.759,.629)],'87867d',1,.69)
        i.end(.77,1.23)
    shoulder.tab('Épaule • raccord',.551,.182,.653,.592,'353536',res=(8,8),depth=4.2,mat=.36)
    strap_top=shoulder.tab('Épaule • boucle',.583,.185,.695,.387,'454445',depth=6.9,res=(9,7),mat=.37)
    i=Ink(strap_top,'373637',(112,94)).brush(4.5)
    i.rect(.092,.269,.904,.69,'1a191e',border='434346',width=3,bevel=.076)
    i.rect(.291,.331,.733,.636,'29282a',border='18181b',width=2)
    i.path([(.132,.299),(.819,.302)],'726e70',2,.82)
    i.end(.716,.774)
    for v in [.427,.634]:
        slot=shoulder.tab('Épaule • passant',.608,v,.691,v+.102,'212225',res=(7,5),mat=.26,depth=7.)
        t=Ink(slot,'2d2c2e',(84,41)).brush(3.2)
        t.rect(.246,.102,.807,.916,'1a1b1f',border='373638')
        t.path([(.142,.147),(.79,.147)],'78777b',1,.84)
        t.end(.47,.6)
    for j,k in enumerate([.768,.81] if s>0 else [.806]):
        q=m.tab('Manche • serrage',.003,k,.997,k+.043,'17171c',depth=6.9,res=(43,5),mat=.28,line=.44,bevel=(.024,.192))
        t=Ink(q,'19191c',(273,37))
        t.tone('36363a',np.maximum(0,cos(t.U*132*pi))*.71)
        t.path([(0,.174),(1,.174)],'424247',1).path([(0,.788),(1,.788)],'111117',2)
        t.end(.64)
        w=m.tab('Manche • passant',.672,k-.008,.75,k+.052,'29292b',depth=10.6,res=(6,5),mat=.39)
        t=Ink(w,'39383d',(53,33))
        t.rect(.306,.294,.696,.706,'19191d',border='111216')
        t.end(.74)
def outerwear(A,gas):
    p=find(A,'Imperméable')
    m=Mount(A,p)
    color='303033' if gas else '464641'
    t=Ink(p,color,(1006,694)).brush(4.4,1.51)
    x,y=t.U,t.V
    a=x*2*pi-pi
    t.tone('17171a',.91*smooth((abs(sin(a))-.521)/.56)*smooth((.751-y)/.514))
    t.tone('1a1b1e',.42*smooth((.367-y)/.329))
    t.tone('17181c',.81*smooth((.291-y)/.132)*smooth((abs(x-.5)-.141)/.08))
    t.tone('19191d',.29*smooth((y-.852)/.16))
    sharp=field(y+.047*sin(a*2)+.016*sin(a*4+y*7),[(.211,.019,.24),(.38,.022,.28),(.561,.023,.24),(.71,.015,-.21)])
    t.tone('131419',sharp)
    t.tone('1e1e22',.31*field(abs(a)+.21*y,[(.648,.053,1.),(1.065,.044,.74),(2.54,.052,.74)]))
    t.tone('686663',.284*field(abs(a)+.21*y,[(.703,.043,1.),(1.096,.037,.81),(2.587,.061,.74)]))
    # Directional crease strokes. Avoid intermediate grey polygons across the whole coat.
    wrinkles=[
        [(.28,.231),(.334,.301),(.36,.392),(.329,.333)],
        [(.303,.381),(.343,.436),(.372,.455),(.334,.452)],
        [(.33,.276),(.388,.318),(.435,.382),(.383,.333)],
        [(.276,.433),(.331,.49),(.372,.514),(.303,.497)],
        [(.317,.476),(.407,.53),(.487,.542),(.402,.538)],
        [(.298,.557),(.358,.51),(.412,.494),(.353,.499)],
        [(.369,.512),(.432,.576),(.466,.667),(.421,.589)],
        [(.455,.495),(.492,.564),(.512,.622),(.474,.562)],
        [(.39,.652),(.433,.728),(.457,.82),(.426,.736)],
        [(.329,.787),(.349,.698),(.368,.661),(.341,.694)],
        [(.318,.789),(.296,.895),(.34,.827),(.333,.824)],
        [(.375,.944),(.421,.846),(.43,.754),(.418,.824)],
        [(.202,.923),(.238,.731),(.232,.683),(.223,.785)],
        [(.201,.721),(.15,.617),(.15,.478),(.141,.627)],
        [(.156,.864),(.121,.776),(.128,.718),(.135,.774)],
        [(.127,.569),(.07,.622),(.01,.629),(.085,.609)]]
    rng=t.rng
    for s in (-1,1):
        for j,stroke in enumerate(wrinkles):
            k=rng.uniform(-.047,.047)
            if s<0 and j in [2,8,11,15]:continue
            if s>0 and j in [3,6,9,14]:continue
            pts=[(x if s<0 else 1-x,y+k) for x,y in stroke]
            t.poly(pts,'1b1b1d',.49 if gas else .51)
            t.path(pts[:3],'17171a',1,.67)
            t.path([(x-.002*s,y-.005) for x,y in pts[:2]],'77746f',1,.36)
        for k,r in enumerate([.027,.196,.269,.355]):
            u=r if s<0 else 1-r
            t.path([(u,.256),(u,.974)],'1b1b1d',1,.69)
            t.sewn([(u+.006*s,.188),(u+.006*s,.976)],4,1.9,'96918c',.35)
        for u,v in [(.203,.47),(.117,.725),(.357,.784),(.494,.885),(.453,.682),(.419,.556),(.468,.314)]:
            t.hatch(u if s<0 else 1-u,v+rng.uniform(-.037,.028),5,(.0022*s,.0018),(.008*s,-.013),'131317',.73)
    t.rect(0,.944,1,.985,'383738' if gas else '4e4e48',.98,'232226',1)
    t.sewn([(0,.965),(1,.965)],4.,1.85,'77736e',.53)
    if not gas:
        t.rect(.901,.273,.998,.528,'363633',.88,'202024',1)
        t.rect(.0,.273,.098,.528,'363633',.88,'202024',1)
        t.rect(0,.541,1.,.559,'29292c',.48)
        t.sewn([(0,.554),(1.,.554)],4,2,'726f66',.56)
        t.path([(.333,.627),(.398,.737),(.461,.84)],'15161a',2)
        t.path([(.686,.657),(.635,.736),(.562,.875)],'16171c',2)
        t.poly([(.329,.614),(.372,.768),(.398,.796),(.386,.773)],'595650',.74)
        t.rect(.548,.923,.634,.942,'1b1c20',.88)
        barcodes(t,.561,.926,.06,.015,'a39e8e',.68)
        t.rect(.649,.933,.662,.942,'c7c3ad',.59)
    if gas:
        t.path([(.33,.774),(.473,.694),(.534,.662)],'17171c',2)
        t.sewn([(.335,.766),(.46,.693),(.529,.659)],4,2.1,'706e74',.57)
        t.poly([(.49,.646),(.528,.657),(.411,.712),(.47,.67)],'16161a',.34)
        t.poly([(.57,.612),(.601,.826),(.667,.945),(.604,.807)],'15161a',.69)
        t.path([(.597,.699),(.628,.794),(.681,.884)],'141419',1,.83)
    t.end(.97,.48)
    m.surface('Imperméable • tranche',lambda u,v:np.stack([u,.9999-.013*v],-1),lambda u,v:2-14*v,'18191d',(66,3),.12,.54)
    m.surface('Imperméable • contre-parement',lambda u,v:np.stack([u,.741+.258*v],-1),-13.,'14141b',(43,11),.131,.38)
def woven_label(p,colorA='4d4d4b',colorB='8b877f'):
    i=Ink(p,colorA,(119,109)).brush(4.9)
    i.rect(.08,.081,.92,.886,colorA,border=INK,width=2,bevel=.043)
    i.sewn([(.141,.814),(.132,.157),(.82,.164),(.846,.796),(.141,.814)],5,2.5,colorB,.66)
    i.poly([(.213,.233),(.462,.233),(.407,.461),(.498,.542),(.525,.444),(.624,.364),(.501,.302),(.548,.232),(.776,.232),(.776,.666),(.621,.666),(.557,.593),(.407,.668),(.233,.66)],colorB,.83)
    i.rect(.235,.715,.49,.763,colorB,.99)
    barcodes(i,.556,.71,.213,.051,colorB,.77)
    distress(i,colorA,.019).end(.97,1.6)
def zipped(t):
    t.rect(.0,.0,1.,1.,'242429')
    t.rect(.036,0,.888,1.,'404041',.86)
    t.rect(.116,.002,.341,.998,'19191e')
    for j in range(90):
        v=j/90
        t.rect(.16,v,.24,v+.006,'696564')
        t.rect(.21,v+.004,.3,v+.01,'434243')
    t.path([(.436,0),(.437,1)],'646466',1,.91)
    t.sewn([(.731,.009),(.731,.99)],5,2,'7a7874',.51)
    t.path([(.852,.01),(.851,.98)],'17171a',2,.71)
    t.end(.92,.48)
def radio(q,reverse=False):
    t=Ink(q,'454542',(224,225)).brush(4.61)
    t.rect(.082,.201,.929,.904,'434440',border='1b1b1e',width=2,bevel=.032)
    t.sewn([(.113,.801),(.112,.875),(.901,.865),(.894,.374)],4,1.9,'848078',.68)
    t.path([(.136,.214),(.229,.393),(.603,.678),(.864,.789)],'1f1f22',1,.84)
    t.poly([(.271,.483),(.621,.723),(.744,.751),(.312,.514)],'232326',.42)
    # Cartouche de la radio pirate. Des ruptures de pigment traversent le
    # marquage comme sur le grand motif typographique du bras.
    ss='d6d1c5'
    def ink(x,y,pts,a):
        t.poly([(x+u*.098,y+v*.112) for u,v in pts],ss,a,depth=.24)
    t.rect(.152,.644,.739,.848,'373733',.7,bevel=.021)
    def transfer():
        width=round(t.data.shape[1]*.891)
        for sheet in (t.data,t.press):
            sheet[:,:width]=sheet[:,:width][:,::-1].copy()
    if reverse:transfer()
    ink(.181,.696,[(0,1),(0,.01),(1,.01),(.914,.216),(.283,.216),(.283,.43),(.771,.43),(.724,.655),(.283,.655),(.283,1)],.83)
    ink(.293,.696,[(0,1),(0,.01),(.277,.01),(.498,.39),(.721,.01),(1,.01),(1,1),(.745,1),(.745,.492),(.498,.8),(.24,.492),(.24,1)],.68)
    t.rect(.443,.679,.468,.833,ss,.74)
    ink(.501,.696,[(0,.149),(.137,0),(.86,0),(1,.114),(1,.863),(.857,1),(.15,1),(.024,.831),(.718,.819),(.718,.621),(0,.621)],.91)
    t.rect(.531,.717,.57,.741,'34352e')
    ink(.612,.696,[(0,.0),(.971,.0),(.907,.202),(.278,.202),(.278,.387),(.873,.387),(.97,.523),(.97,.856),(.819,1),(.017,1),(.112,.789),(.712,.789),(.712,.598),(0,.598)],.78)
    if reverse:transfer()
    barcodes(t,.517,.836,.217,.024,'bdb9ac',.74)
    for k in range(14):
        x=.158+k*.039
        t.rect(x,.609,x+.026,.638,'b3b0a7',t.rng.uniform(.43,.84))
    t.hatch(.15,.698,17,(.032,.0),(.016,.052),'353631',.85)
    t.path([(.271,.795),(.44,.759),(.518,.795),(.607,.743)],'373832',2.24,.91)
    t.hatch(.572,.517,5,(.012,.011),(.047,.054),'1d1d21',.71)
    distress(t,'3c3b38',.02)
    t.end(.89,2.5)

def echo_coat(A):
    m=Mount(A,find(A,'Imperméable'))
    q=m.tab('Imperméable • rabat',.461,.143,.509,.998,'41413e',depth=4.8,res=(9,40),mat=.15,soft=.51)
    i=Ink(q,'41413e',(96,584)).brush(5.1)
    i.rect(.085,.0,.707,1.,'494944',border='1d1d1d',width=2.)
    i.sewn([(.172,.027),(.172,.941)],4,2,'7f7e77',.6)
    i.rect(.752,0,.94,1.,'1b1b1d')
    for j in range(94):
        v=j/94
        i.rect(.779,v,.872,v+.005,'6c6d6a')
        i.rect(.841,v+.004,.917,v+.009,'444443')
    i.path([(.466,.07),(.318,.556),(.469,.696),(.382,.863)],'33332f',1,.66)
    i.path([(.121,.945),(.328,.928),(.52,.953)],'323235',2,.74)
    i.end(.78,.93)
    m.seam('Imperméable • biais',[(.456,.117),(.457,.371),(.461,.596),(.46,.998)],'1b1b1f',1.73,2.7,39,mat=.13)
    # Right and left chest plackets have different lengths and hardware.
    q=m.tab('Imperméable • poche poitrine',.512,.307,.635,.539,'454542',depth=5.1,res=(12,13),mat=.08,soft=.64)
    radio(q)
    q=m.tab('Imperméable • fermeture de poche',.522,.476,.548,.563,'28282b',depth=8.4,res=(6,7),mat=.45)
    woven_label(q,'353536','84817a')
    # Five horizontal, separately raised webbing strips around the centre back seam.
    for j in range(5):
        v=.266+.048*j
        p=m.tab('Sangle • dos',.902,v,1.098,v+.041,'373735',depth=5.9,res=(16,5),mat=.18,soft=.47)
        t=Ink(p,'3e3e3a',(208,38)).brush(2.9)
        t.rect(.023,.203,.981,.788,'414140',border='19191c')
        for x in [.193,.391,.61,.801]:
            t.rect(x,.13,x+.029,.857,'2c2d2b',border='16171a')
        t.sewn([(.036,.612),(.962,.612)],3.3,1.4,'78756e',.41)
        t.end(.8)
    # Underlap and zipper pull at the hem.
    for u in (.382,.409,.572,.599,.095,.905):
        q=m.tab('Imperméable • passant',u-.007,.901,u+.007,1.,'202125',depth=4.8,res=(5,6),mat=.28,line=.44)
        t=Ink(q,'282829',(33,59)).brush(3.1)
        t.path([(.146,.15),(.152,.865)],'6d6967',1)
        t.rect(.192,.715,.847,.761,'4c4947')
        t.end(.65)
    sub=find(A,'Sous-veste')
    t=Ink(sub,'1b1b1d',(391,118)).brush(3.85)
    t.rect(0,.771,1.,.928,'252627',border='141318')
    t.sewn([(0,.796),(1,.796)],4,2,'7f7268',.52)
    t.end(.84)
    for u in (.438,.566):
        template=m.tab('Imperméable • attache',u-.014,.897,u+.014,.988,'24242a',depth=6.9,res=(6,6),mat=.35)
        t=Ink(template,'363639',(41,73))
        t.rect(.239,.288,.728,.729,'1a1a1e',border='5c5b5a',width=2,bevel=.026).end()
        m.stud('Imperméable • anneau',(u,.921),10.7,'555358',5.7,7.,12)
    m.tab('Imperméable • zip',.477,.943,.503,1.,'272629',depth=8.2,res=(5,4),mat=.54)
    lead=strap(A,'Sangle • croisée',1,[(-227,1056,-18,-.97,.1,-.16),(-220,1065,59,-.76,0,.69),(-174,1087,124,-.49,0,.95),(-55,1146,164,-.3,0,.97),(34,1219,177,0,0,1),(102,1287,166,.26,0,.93),(144,1351,153,.37,.11,.921),(173,1424,143,.44,.28,.84),(208,1485,115,.56,.58,.68),(212,1529,44,.53,.9,.325),(209,1526,-58,.48,.93,-.33),(191,1502,-101,.41,.69,-.8),(139,1434,-139,.28,.14,-1)],72,17,'222326',41,.146)
    for j in range(10):
        v=.148+j*.052
        if j==3 or j==7:continue
        loop=lead.tab('Sangle • bande',.042,v,.958,v+.046,'2d2e30',depth=5.8,res=(10,5),mat=.166,line=.42)
        t=Ink(loop,'2c2d2f',(91,62)).brush(3.6)
        t.tone('111216',.55*smooth((abs(t.U-.5)-.237)/.17))
        t.tone('48474a',.42*smooth((cos(t.U*54*pi)-.39)/.33))
        t.rect(.096,.817,.905,.896,'19191c')
        t.sewn([(.169,.171),(.84,.181)],4.,1.9,'6d6b69',.39)
        t.end(.68)
    buckle(lead,'Sangle • boucle',.289,.358,'49484c')
    buckle(lead,'Sangle • verrou',.49,.559,'3c3c40')
    p=lead.tab('Sangle • poinçon',.153,.459,.873,.542,'474747',depth=9.9,base=3.,res=(9,7),mat=.42)
    woven_label(p,'444540','a8a397')
    strap(A,'Sangle • retour',1,[(145,1439,-153,.39,.189,-1),(97,1351,-181,.29,.02,-1),(16,1257,-180,-.046,0,-1),(-112,1168,-163,-.43,0,-.96),(-191,1092,-121,-.59,0,-.68),(-227,1056,-45,-1,0,-.29),(-223,1052,29,-1,0,0)],63,12,'262629',25)
    diag=strap(A,'Sangle • flanc',1,[(103,1298,153,.44,0,1),(149,1246,141,.42,0,.87),(216,1186,57,.89,0,.436),(225,1171,-16,.98,0,-.01)],44,13,'1e1e21',19)
    buckle(diag,'Sangle • flanc',.234,.473,'343438')
    chest=strap(A,'Sangle • oblique',1,[(-108,1367,145,-.31,0,1),(-173,1327,135,-.421,0,.883),(-227,1266,57,-.93,0,.42)],21,6,'202123',14)
    base=Mount(A,find(A,'Imperméable'))
    bale=base.tab('Sangle • renfort',.411,.251,.448,.305,'313133',depth=4,res=(10,9),mat=.26)
    ti=Ink(bale,'313032',(78,66)).brush(3.2)
    ti.sewn([(.139,.19),(.807,.19),(.807,.791),(.139,.791),(.139,.19)],3.8,1.5,'766e6c',.7)
    ti.end(.77)
    buckle(chest,'Sangle • émerillon',.016,.183,'6d6967')
    chest.stud('Sangle • rivet',(.5,.223),4.7,'6f696c',3.3,1.8,10)
    small=chest.tab('Sangle • voyant',.016,.26,.981,.559,'37383b',depth=1.8,res=(5,4),mat=.47)
    pipe(A,'Sangle • câble',1,[(61,1231,175),(108,1167,165),(151,1193,149),(178,1231,121)],3.6,'18191b',.17,6,18)
    tape=find(A,'Étui')
    i=Ink(tape,'242327',(193,529)).brush(4.)
    for v in [.053,.089,.126,.159]:
        i.rect(.0,v,1.,v+.018,'323337',border='19191b')
    for v in (.23,.276,.671,.857,.924):
        i.rect(.0,v,1.,v+.026,'3e3e41',border='131217',width=2)
        i.path([(.017,v+.006),(.987,v+.006)],'636267',1)
    i.path([(.436,.307),(.443,.754),(.528,.818),(.541,.989)],'685e5a',2)
    i.end(1.,1.)
    tape['p'][:,0]-=.032*smooth((tape['uv'][:,1]-.58)/.44)
    tape['p'][:,1]+=.094*smooth((.25-tape['uv'][:,1])/.26)
    tape['p'][:,2]+=.041*smooth((tape['uv'][:,1]-.703)/.3)
    normals(tape)
    for p in [find(A,'Attache')]:p['p'][:,1]+=.018
def poison_coat(A):
    # Le devant s'ouvre en biais. Une deuxième couche passe sous la fermeture.
    m=Mount(A,find(A,'Imperméable'))
    line=[(.468,.035),(.469,.152),(.491,.26),(.516,.379),(.54,.536),(.562,.672),(.578,.823),(.592,.945)]
    p=m.relief('Imperméable • double patte',[(u-.035,v+.008) for u,v in line],[(u+.006,v-.006) for u,v in line],'303034',
        depth=6.9,res=(9,40),soft=.62,mat=.16,curve=True)
    t=Ink(p,'2c2d31',(71,534)).brush(4.1)
    t.tone('49474b',.82*smooth((t.U-.56)/.17))
    t.rect(.686,.002,.926,.998,'19191c')
    for j in range(89):
        v=.003+j/90
        t.rect(.731,v,.817,v+.006,'696566')
        t.rect(.792,v+.005,.858,v+.009,'404043')
    t.path([(.126,.012),(.136,.99)],'1b1b1d',2,.95)
    t.sewn([(.177,.018),(.172,.975)],4,2,'78737a',.42)
    t.end(.91,1.3)
    m.seam('Imperméable • ourlet',[(u+.0041,v) for u,v in line],'19191c',2.24,2.1,42,mat=.13)
    for u,v in [(.563,.744),(.581,.902),(.508,.416),(.492,.248)]:
        m.stud('Imperméable • bouton',(u,v),6.4,'56565b',3,5.6,10)
    q=m.relief('Imperméable • jacquard',[(.507,.848),(.514,.921)],[(.541,.833),(.548,.902)],'454448',depth=4,res=(7,8),mat=.12)
    woven_label(q,'39383b','948785')
    q=m.relief('Imperméable • glissière',[(.632,.555),(.645,.671),(.661,.792)],[(.647,.555),(.661,.669),(.677,.798)],'252529',depth=3.6,res=(6,10),mat=.17)
    i=Ink(q,'343339',(40,112)).brush(2.8)
    i.rect(.373,.173,.66,.9,'19191c')
    i.sewn([(.22,.017),(.24,.969)],3,1.3,'938f87',.55)
    i.end(.72)
    # Cou et bretelles. La bretelle droite passe par-dessus le passant ventral.
    for s in (-1,1):
        strap(A,'Sangle • retour',1,[(s*96,1332,-202,.37*s,0,-1),(s*135,1229,-202,.71*s,0,-1),(s*201,1090,-131,.79*s,0,-.52),(s*232,1039,-35,1*s,0,-.17),(s*234,1049,31,.91*s,.08,.23),(s*212,1061,92,.94*s,.04,.62)],36,10,'24252a',22)
        pts=[(s*127,1409,-193,s*.38,0,-1),(s*131,1483,-142,s*.55,.72,-.63),(s*134,1515,-62,s*.58,.97,-.23),
             (s*122,1518,21,s*.46,.94,.13),(s*112,1484,102,s*.41,.59,.78),(s*92,1419,151,s*.36,.31,.95),(s*68,1349,168,s*.31,.07,1)]
        if s>0:
            pts.extend([(11,1264,196,.18,0,1),(-51,1176,186,-.16,0,1),(-132,1118,153,-.48,0,.92),(-197,1066,109,-.72,0,.74),(-239,1044,38,-.94,0,.319),(-236,1041,-44,-1,0,-.29)])
        else:
            pts.extend([(-29,1294,174,-.27,.1,.97),(53,1235,169,.29,.07,.967),(137,1153,156,.37,.09,.861),(191,1103,121,.58,.13,.81),(224,1057,79,.81,.04,.51),(234,1049,39,.986,.05,.22)])
        lead=strap(A,'Sangle • baudrier',1,pts,lambda v:65.-(16 if s<0 else 8)*smooth((v-.62)/.12),12.8,'252527',44)
        for k in range(4):
            w=.268+.0435*k if s>0 else .282+.053*k
            q=lead.tab('Sangle • bride',.062,w,.941,w+.036+.009*(s<0),'303033',depth=6.,base=-.68,res=(9,4),mat=.156,line=.35,soft=.51)
            i=Ink(q,'323235',(89,52)).brush(2.49)
            i.tone('111216',.55*smooth((abs(i.U-.5)-.269)/.226))
            i.tone('535357',.34*smooth((cos(i.U*44*pi)-.22)/.42))
            i.rect(.111,.79,.894,.843,'16161a')
            i.sewn([(.16,.18),(.843,.18)],3.7,1.6,'918f8e',.41)
            i.end(.83,.64)
        if s>0:
            buckle(lead,'Sangle • boucle',.664,.729,'4c4a4b')
            buckle(lead,'Sangle • boucle',.739,.812,'403e40')
            for j in range(2):
                v=.514+.064*j
                lead.tab('Sangle • retour',.132,v,.882,v+.048,'303134',depth=5.1,res=(8,5),mat=.18)
        else:
            q=lead.tab('Sangle • étiquette',.122,.473,.878,.598,'474444',depth=4.4,res=(7,7),mat=.22)
            woven_label(q,'464444','9c948b')
            buckle(lead,'Sangle • bloqueur',.621,.704,'464446')
        # Cordon de serrage sortant de son œillet de métal
        u=.5+s*.0485
        a,axis,b=m.at([u,.134])
        m.stud('Imperméable • œillet',(u,.134),14.9,'504e50',5.3,1.36,14)
        m.stud('Imperméable • trou',(u,.134),10.,'121318',5.9,1.78,10)
        tube=[a*1e3+axis*4,(63*s,1432,166),(72*s,1397,176),(57*s,1366,194),(52*s,1325+15*s,200)]
        pipe(A,'Cordon',1,tube,3.8,'1d1c1e',.11,7,16)
        x,y,z=tube[-1]
        pipe(A,'Cordon',1,[(x,y+11,z),(x,y-6,z),(x,y-21,z-2)],5.4,'424142',.42,8,4)
        stud(A,'Cordon',1,(x*.001,y*.001,z*.001+.004),[0,0,1],4,'656264',2.,9)
    pipe(A,'Sangle • lanière',1,[(-87,1195,180),(-108,1125,186),(-97,1121,191),(-59,1158,194)],4.1,'48484c',.66,6,14)
    pipe(A,'Sangle • câble',1,[(-71,1165,185),(-138,1084,171),(-218,1043,113),(-226,1141,97)],2.8,'131416',.26,6,23)
