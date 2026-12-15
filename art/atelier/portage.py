"""FANGSHIFT · sac à dos, poches souples, sangles et tirettes."""
from etch import *

FABRIC='373638'
EDGE='232326'
TOP='545150'
WARP='1e1e21'

def fit_pocket(group,target,angle=0,tilt=0,scale=(1,1,1)):
    """Reprise de la poche dans son propre patron, puis pose sur la hanche.
    Le dessus, le rabat et l'attache conservent leur décalage d'origine.
    """
    base=group[0]['p']
    origin=(base.min(0)+base.max(0))*.5
    rear=1 if origin[2]>-.1 else -1
    cy,sy=cos(angle),sin(angle)
    ct,st=cos(tilt),sin(tilt)
    M=np.array([[ct*cy,-st*cy,sy],[st,ct,0],[-ct*sy,st*sy,cy]])
    center=np.array(target)*.001
    for j,p in enumerate(group):
        h,w=p['grid']
        a=p['p'].reshape((h,w,3))
        hi=a.max(1,keepdims=True)
        lo=a.min(1,keepdims=True)
        mid=(lo+hi)*.5
        r=(hi-lo)*.5
        theta=np.linspace(-pi,pi,w)
        x=sin(theta)
        z=cos(theta)
        def ellipse(x,z):return x/(x**7*np.sign(x)+z**7*np.sign(z))**(1/7)
        cr=ellipse(x,z)
        dz=ellipse(z,x)
        v=np.linspace(0,1,h)[:,None]
        # Bombé du tissu par-dessus la doublure et les coins comprimés.
        spread=sin(pi*v)*.052 if j==0 else .024
        a[:,:,0]=mid[:,:,0]-origin[0]+cr*r[:,:,0]*(1+spread)+(.0008+.0016*sin(v*6))*sin(theta*4)
        a[:,:,1]-=origin[1]
        a[:,:,2]=rear*(mid[:,:,2]-origin[2])+dz*r[:,:,2]*(1+spread)+.0023*sin(v*4+theta*2)
        if j==1:
            a[:,:,2]+=.004
            a[:,:,1]+=.004*abs(cr)*smooth((v-.59)/.408)
        if j==2:
            a[:,:,2]+=.004
            a[:,:,0]*=1.38
        p['p']=(a.reshape((-1,3))*scale)@M.T+center
        p['n']=p['n']@M.T
        normals(p,.95)
        # Custom normals also on the roll under the lip.
        n=p['n'].reshape((h,w,3))
        n[0]=unit(n[0]+M[:,1]*.36)
        n[-1]=unit(n[-1]-M[:,1]*.41)
    return M

def style_body(p,wide,rose,small):
    t=Ink(p,'383736' if rose else '333234',(211 if wide else 156,161)).brush(3.9)
    u,v=t.U,t.V
    t.tone('17171b',.42*smooth((abs(u-.5)-.08)*11))
    t.tone('111216',.55*smooth((.31-v)*14)+.49*smooth((v-.732)*4.7))
    t.tone('68615e',.273*smooth((v-.045)*16)*smooth((.162-v)*23))
    t.rect(.346,.157,.657,.883,'323233',.39,INK,2,.026)
    t.sewn([(.36,.323),(.36,.801),(.399,.863),(.607,.863),(.64,.799),(.64,.331)],4.3,1.96,'736d67',.67)
    t.poly([(.365,.767),(.427,.728),(.521,.739),(.554,.716),(.471,.759)],'17171c',.85)
    t.poly([(.619,.766),(.587,.816),(.469,.83),(.576,.814)],'535155',.64)
    t.path([(.378,.736),(.426,.715),(.499,.728)],'75706b',.94,.39)
    for r in (.216,.779):
        t.path([(r,.11),(r,.897)],'141419',1.31)
        t.sewn([(r+.013,.178),(r+.013,.797)],3.8,1.7,'706a68',.72)
        t.rect(r-.036,.257,r+.046,.293,'1d1d1f')
        t.rect(r-.031,.31,r+.045,.377,'403f40',border='1d1d20',width=.83)
        t.path([(r-.013,.657),(r+.004,.691),(r+.028,.664)],'15161a',1.2)
    if small:
        for x in [.388,.597]:
            t.rect(x-.014,.789,x+.014,.831,'16171a',border='48494c',width=1)
            t.rect(x-.007,.792,x+.004,.827,'c1fa96')
    if rose:
        t.rect(.371,.679,.401,.716,'262626',.72)
        barcodes(t,.561,.745,.059,.046,'aaa79b',.71)
    t.end(.91,1.12)

def style_flap(f,wide,ink):
    t=Ink(f,'3c3b39' if ink else '383739',(173 if wide else 146,78)).brush(3.3)
    t.tone('19191b',.587*smooth((abs(t.U-.5)-.122)*9))
    t.rect(.354,.113,.639,.905,'383738',.43,INK,1.7,.049)
    t.sewn([(.36,.38),(.369,.831),(.631,.831),(.637,.38)],4.1,2.1,'716f6a',.6)
    t.poly([(.377,.251),(.491,.303),(.608,.239),(.527,.449),(.486,.473)],'605d59',.71)
    if ink:
        t.rect(.422,.468,.559,.643,'2b2c2d',border='17171a',width=1)
        t.rect(.439,.513,.531,.57,'555354',.98)
    else:t.hatch(.394,.479,3,(.012,.013),(.019,-.17),'1b1b20',.69)
    t.end(.76,.67)

def lock(A,p,n='Pochette • bride',u=.5,dark=False):
    m=Mount(A,p)
    k=.06 if np.ptp(p['p'][:,0])>.148 else .096
    q=m.tab(n,u-k,.233,u+k,.719,'29292a',depth=4,res=(6,6),mat=.17,soft=.51)
    t=Ink(q,'29292b',(55,103)).brush(3.61)
    t.tone('101014',.68*smooth((abs(t.U-.5)-.231)*9))
    t.tone('101014',.38*smooth((cos(t.V*42*pi)-.46)*4.1))
    t.path([(.19,.317),(.193,.799),(.796,.799),(.791,.388)],'595759',1)
    t.end(.82,.59)
    for j,(v,y) in enumerate(((.424,.586),(.321,.379))):
        q=m.tab('Pochette • attache',u-k,v,u+k,y,'434141',depth=10.-1.49*j,base=2.3,res=(6,4),mat=.43,line=.43)
        i=Ink(q,'3f3e40' if dark else '504e4b',(60,47))
        i.path([(.176,.211),(.879,.213)],'7d7871',1)
        i.rect(.181,.397,.821,.816,'211f22',1,'131317',1.35,.032)
        i.rect(.26,.538,.712,.66,'5b5956')
        i.end(.89,1.)
    return m

def equip(A,gas):
    pockets=[A.parts[j:j+3] for j,p in enumerate(A.parts) if p['name']=='Pochette']
    # Le dernier étui s'enroule autour du flanc. La poche de Smog
    # pend à la couture du pan gauche, juste au-dessus du ruban.
    hints=[
      ((-243,723,127),-.48,-.043,(1.09,1.29,1.05)),
      ((-199,937,-187),-2.27,-.11,(.976,1.365,1.)),
      ((-190,1171,-198),-2.14,-.024,(.988,.791,1.)),
      ((202,939,-187),2.29,.095,(.979,1.353,1.07)),
      ((186,1170,-193),2.07,.121,(1.,.844,1.)),
      ((0,941,-263),pi,.0,(1.037,1.405,1.24)),
      ((-98,1174,-281),pi,.05,(1.026,.918,1.08)),
      ((39,1174,-283),pi,-.006,(1.07,.941,1.11))
    ] if gas else [
      ((-195,995,112),-.612,-.137,(1.11,1.048,1.31)),
      ((152,1001,143),.395,.078,(1.,1.074,1.148)),
      ((211,995,110),.687,.084,(.995,1.084,1.186)),
      ((258,883,-38),1.934,.141,(1.22,1.149,1.15))
    ]
    assert len(pockets)==len(hints)
    for j,(group,params) in enumerate(zip(pockets,hints)):
        p,f,c=group
        if gas and j==4:
            # La gourde occupe le passant gauche.
            A.parts[:]=[a for a in A.parts if all(a is not b for b in group)]
            continue
        m=fit_pocket(group,*params)
        wide=gas and j in [5,7]
        style_body(p,wide,not gas,gas and j==0)
        style_flap(f,wide,not gas)
        t=Ink(c,'343435',(67,42)).brush(2.6)
        t.rect(.329,.176,.674,.813,'191a1d',border='474646',width=1.27)
        t.rect(.391,.36,.606,.59,'575353')
        t.end(.74)
        if not wide:
            Mount(A,f).seam('Pochette • biais',[(.292,.832),(.52,.886),(.713,.833)],INK,1.42,.51,12,.18,.21,False,4)
        if wide:
            case=Mount(A,p)
            for k in range(2):
                v=.389+.172*k
                q=case.tab('Pochette • portage',.342,v,.657,v+.132,'414044',depth=4.,res=(11,4),mat=.14,soft=.3)
                t=Ink(q,'343435',(161,37))
                for x in (.12,.411,.61,.872):
                    t.rect(x-.019,.134,x+.046,.858,'2c2c2d',border='17171d')
                t.sewn([(.123,.759),(.881,.759)],3,1.4,'706e6b',.67)
                t.end(.93)
            if j==5:
                # The belly pocket is fastened by two retaining straps.
                A.parts.pop(next(ix for ix,x in enumerate(A.parts) if x is c))
                for s in (-1,1):
                    lead=strap(A,'Pochette • sangle',1,[(s*82,1052,-272,0,.73,-1),(s*82,1023,-305,0,.36,-1),(s*84,945,-312,0,0,-1),(s*85,875,-307,0,0,-1),(s*86,784,-292,0,0,-1)],26,8,'252527',11)
                    buckle(lead,'Pochette • boucle',.174,.402,'524f4e')
        else:
            lock(A,p,dark=gas)
        if not gas:
            # Base rembourrée sur la ceinture sous chaque poche.
            for s in (-1,1):
                center=np.array(params[0],float)
                center+=m[:,0]*s*23-m[:,2]*31
                normal=m[:,2]
                strap(A,'Sangle • ceinture',0,[[*a,*normal] for a in [center+[-4,70,0],center+[0,27,0],center+[0,-30,0],center+[4,-82,0]]],41,27,'262628',6)
    if gas:pack(A)
    else:alley(A)

def alley(A):
    pipe(A,'Dragonne',0,[(212,929,-51),(278,876,-116),(304,740,-83),(321,776,-24),(291,873,-8)],3.1,'19191c',.18,6,25)
    pipe(A,'Attache • retour',1,[(-55,1254,-211),(-118,1312,-176),(-184,1371,-117),(-203,1399,-86)],5.4,'18191b',.24,6,12)
    lead=strap(A,'Sangle • suspension',1,[(56,1427,-197,0,.018,-1),(-44,1356,-205,-.357,0,-1),(-147,1281,-168,-.55,.041,-.817),(-204,1215,-113,-.673,0,-.52),(-226,1176,-36,-1,.045,-.179)],42,8,'222328',19)
    buckle(lead,'Sangle • boucle',.312,.453,'494747')
    p=find(A,'Étui')
    # Le fourreau est fixé par deux brides portant le motif en losanges.
    t=Ink(p)
    for j in range(11):
        y=.006+j*.014
        for x in [0,.25,.5,.75,1]:
            t.poly([(x-.102,y),(x,y+.009),(x+.098,y),(x,y-.009)],'151419',.82)
            t.path([(x-.105,y-.001),(x,y-.01),(x+.088,y-.001)],'767272',1,.67)
    t.end(.71)
    m=Mount(A,p)
    for v in [.221,.38]:
        q=m.tab('Attache • bride',.781,v,1.243,v+.059,'373535',depth=5.1,res=(8,6),mat=.28)
        i=Ink(q,'383737',(89,66)).brush(3.)
        i.rect(.264,.21,.69,.76,'27272b',1,'131417',2)
        i.path([(.312,.465),(.667,.462)],'686768',2)
        i.end(.77,.85)
def pack(A):
    p=find(A,'Sac • dos')
    # Le rabat recouvre le sac dans la continuité du soufflet et des poches.
    fit_pocket([p],(0,1177,-191),pi,0,(1.032,1.018,1.102))
    t=Ink(p,'343436',(382,322)).brush(4.3)
    t.tone('17171a',.51*smooth((abs(t.U-.5)-.103)*19))
    t.tone('17171a',.38*smooth((t.V-.69)/.29))
    t.rect(.346,.123,.657,.932,'2c2d32',.88,'17181d',3,.023)
    for x in [.268,.333,.668,.738]:
        t.path([(x,.152),(x,.861)],'141419',2)
        t.sewn([(x-.009,.171),(x-.009,.86)],3.3,1.7,'5f5e5e',.51)
    for x in [.247,.689]:
        for v in [.286,.379,.457,.503,.631]:
            t.rect(x,v,x+.071,v+.043,'424245',border='17171a')
    t.path([(.379,.287),(.457,.326),(.622,.291)],'535154',2)
    t.path([(.347,.918),(.444,.883),(.536,.909),(.656,.876)],'16171a',2)
    t.end(.91,1.43)
    m=Mount(A,p)
    for v in (.108,.904):
        m.seam('Sac • bourrelet',[(0,v),(.85,v),(1.,v)],'16171b',2.,.7,29,mat=.14,curve=False)
    m.seam('Sac • zip',[(.719,.827),(.731,.516),(.717,.181),(.662,.122),(.498,.12),(.318,.127),(.277,.338),(.287,.881)],'141417',3.24,2.1,43,.23,.49)
    q=m.tab('Sac • rabat',.319,.043,.68,.306,'39393d',depth=15.,res=(21,11),mat=.167,soft=.51,ridge=2.2)
    t=Ink(q,'3b3b40',(289,129)).brush(5.2)
    t.tone('212125',.76*smooth((abs(t.U-.5)-.31)*8))
    t.rect(.147,.152,.849,.881,'37373b',.64,'18181d',2,.044)
    t.sewn([(.171,.216),(.168,.729),(.187,.832),(.778,.839),(.831,.754),(.83,.237)],4.4,1.96,'787375',.67)
    t.poly([(.203,.269),(.41,.309),(.616,.261),(.732,.231),(.443,.414),(.371,.398)],'676567',.49)
    t.path([(.262,.292),(.496,.251),(.604,.301)],'76736f',1,.76)
    t.rect(.664,.441,.79,.655,'343337',border='161518',width=2)
    t.hatch(.684,.491,5,(.015,.009),(.021,.11),'272728',.86)
    barcodes(t,.688,.681,.083,.061,'a89e86')
    t.end(.87,1.6)
    # Retour de la patte au-dessus des deux prises des flexibles.
    lead=strap(A,'Sac • sangle',1,[(88,1467,-188,0,1,-.03),(91,1461,-240,0,.7,-.7),(95,1426,-267,0,.41,-1),(96,1374,-298,0,0,-1),(99,1292,-298,0,0,-1)],35,8,'29292c',15)
    buckle(lead,'Sac • bride',.632,.865,'524f50')
    for s in (-1,1):
        p=strap(A,'Sac • lien',1,[(161*s,1421,-202,.7*s,.21,-.714),(195*s,1388,-223,.87*s,.256,-.691),(188*s,1274,-209,.91*s,0,-.489),(185*s,1088,-189,.93*s,0,-.237),(169*s,897,-192,.86*s,-.2,-.34)],46,17,'29292e',16)
        buckle(p,'Sac • bride',.094,.203,'444446')
        # Deux boucles latérales, un grand câble et une poignée textile.
        pts=[(194*s,901,-219),(205*s,809,-244),(169*s,739+19*s,-235),(139*s,806,-229),(132*s,891,-246)]
        pipe(A,'Sac • câble',1,pts,3.8,'141419',.19,7,23)
        pipe(A,'Sac • anneau',1,[(171*s,905,-243),(174*s,863,-237),(159*s,827,-261),(138*s,865,-271),(142*s,917,-262)],3.45,'464446',.71,6,16)
    pipe(A,'Sac • câble',1,[(-179,904,-218),(-195,797,-253),(-158,665,-277),(-94,616,-291),(-22,689,-287),(8,789,-258),(32,865,-247)],5.3,'17171c',.19,7,31)
    strap(A,'Sac • poignée',1,[(-62,1436,-173,0,0,-1),(-51,1485,-181,0,0,-1),(-6,1495,-181,0,0,-1),(47,1487,-186,0,0,-1),(59,1438,-178,0,0,-1)],19,12,'2c2b2e',16)
    pipe(A,'Sac • câble',1,[(95,1331,-298),(65,1318,-305),(42,1296,-319),(13,1282,-331),(-12,1286,-285)],3.3,'16171a',.29,6,18)
    canister(A)

def canister(A):
    def sides(u,v):
        # Profil du flacon et reprise sous le rebord.
        r=remap(v,(0.,15),(.073,21),(.136,21),(.169,31),(.238,37),(.892,39),(.954,36),(1.,27))
        a=u*2*pi-pi
        return np.stack([213+r*sin(a)+7*v,1298-v*208,-221+r*cos(a)],-1)*.001,a
    q=A.surface('Sac • flacon',1,sides,'736d67',(4,4),(20,17),.47,.16,.59,wrap=True,caps=True)
    q['n']*=-1
    t=Ink(q,'79716b',(139,212)).brush(5.)
    t.tone('333137',.84*smooth((.177-t.V)*35))
    t.tone('1d1c20',.596*smooth((cos(t.U*32*pi)-.46)*4)*smooth((.156-t.V)*32))
    for y in (.075,.203,.352,.411,.792,.911):
        t.path([(0.,y),(1.,y)],'2e2f30',2)
        t.path([(.0,y+.016),(1.,y+.016)],'aba195',1)
    t.rect(.626,.497,.777,.64,'3c3b38',.79)
    barcodes(t,.634,.524,.105,.093,'b5aea2',.78)
    t.hatch(.914,.539,4,(.008,.014),(.03,.04),'393637',.81)
    t.end(.93,1.68)
    m=Mount(A,q)
    for v in [.255,.649]:
        p=m.tab('Sac • passant',0,v,1,v+.17,'2b2a2a',depth=5.,res=(17,5),mat=.11)
        i=Ink(p,'303031',(116,42)).brush(4.1)
        i.rect(.092,.149,.298,.813,'393a3b',.98,INK,2,.027)
        i.rect(.114,.273,.266,.716,'262628',.88)
        i.sewn([(0,.71),(1,.71)],3,1.74,'625e5e',.83)
        i.end(.89)
    pipe(A,'Sac • flacon',1,[(204,1287,-225),(198,1320,-226),(216,1330,-236),(233,1316,-232),(229,1291,-221)],4.6,'474748',.56,6,13)

