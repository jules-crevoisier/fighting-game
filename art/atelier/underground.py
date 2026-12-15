from wardrobe import *
from fit import metric,recipe,pattern_points
PEAR='aff482';ROSE='ff879c'
def disc(A,name,b,p,axis,r,paint,depth=.9):
    c=np.array(p,dtype=float)
    d=unit(np.array(axis,dtype=float));e=unit(np.cross([0,1,0],d));f=np.cross(d,e)
    def surf(u,v):
        t=pi-2*pi*u
        n=sin(t)[...,None]*e+cos(t)[...,None]*f
        return c+n*r*(1-v[...,None])+d*depth*smooth(v)[...,None],t
    data=A.surface(name,b,surf,paint,(183,67),(28,7),.38,.36,.19,wrap=True,inside=False)
    data['tri']=np.vstack((data['tri'][:-56],data['tri'][-56::2]))
    data['n'][-29:]=d
def hose(A,pts,b,skin=None,number=55,tail=.0,r=8.8):
    def texture(p,a,v):
        t=v*number
        band=sin(2*pi*t+.4)
        light=(.864+.052*cos(a*3.0)+.071*band+.07*smooth((band-.533)/.426))
        col=lerp(color('313138'),color('b2f48a'),smooth((v-tail)/.017)[...,None])
        return col*(.17+.86*(1-smooth((cos(t*2*pi)-.48)*2.1))*light)[...,None]
    # Flexion mesurée au rayon extérieur. Compression dans les coudes et aux raccords.
    def radius(v):return r*(.863+.079*cos(2*pi*v*number+pi))*(.87+.13*smooth((v-tail)/.049))
    metric(A,A.tube('Flex • retour',b,pts,radius,texture,.19,11,number*4,.58,(71,number*12),skin))
def heads(A,gas):
    cy=118 if gas else 100
    hoodpaint='303032' if gas else '464643'
    if gas:
        cowl(A,[(53,.52,.52,-3,0,0,0,0),(56,21,31,-5,0,.7,1,.5),(66,37,56,-8,0,1,3,.5),(82,49,73,-8,.004,2,13,1),(106,56,69,-5,.45,0,6,1),(137,61,68,-3,.743,0,6,2.1),(162,68,64,-7,1.001,2,14,2),(171,64,62,-5,.929,5,16,3),(182,56,57,-4,.721,5,18,3),(191,53,56,-8,.603,9,13,1),(212,59,61,-4,.367,13,17,1)],.014,hoodpaint,res=(52,34))
    else:
        cowl(A,[(37,.46,.39,-6,0,.6,.4,0),(41,19,27,-5,0,2,2,.2),(54,35,48,-4,0,1,1,.8),(64,42,59,-1,.002,0,9,.6),(84,45,63,0,.61,-1,4,1),(113,51,59,-4,.881,0,4,.9),(139,55,53,-4,.93,2,6,1),(158,47,51,-8,.794,5,6,2),(171,53,53,-5,.685,5,11,2),(184,51,56,-6,.58,9,12,1),(193,46,43,-5,.433,10,8,1)],.016,hoodpaint,res=(52,34))
    face='08080b'
    A.loft('Visière',2,[(cy-45,0,6,19,29),(cy-27,0,9,33,45),(cy-9,0,11,39,49),(cy+13,0,13,41,45),(cy+32,0,13,38,44),(cy+56,0,12,27,34),(cy+74,0,9,25,24)],face,(456,287),(44,26),.81,mat=.006,crease=.54)
    A.loft('Filtration',2,[(cy+10,0,54,5,6),(cy+21,0,53,14,14),(cy+35,0,51,29,25),(cy+48,0,49,26,23),(cy+57,0,42,19,18)],face,(244,114),(30,18),.69,mat=.47)
    A.loft('Col intérieur',1,[(cy+19,0,3,27,25),(cy+80,0,6,43,51),(cy+110,0,4,53,52)],DARK,res=(18,11),skin=pivot(2,cy+60,-60))
    for s in (-1,1):
        rad=18.8 if gas else 11.6
        origin=np.array([s*(25 if gas else 19),cy+(46 if gas else 40),48])
        axis=unit(np.array([s*.72,.13,.69]))
        for z,h,w,c in [(-8,8,.81,DARK),(0,17,.96,'383739'),(4,4,1.01,'28272a'),(9,3,1.03,DARK),(13,6,1.06,STONE),(17,4,1.081,DARK),(21,1,.98,STEEL)]:
            A.cap('Filtre',2,origin+axis*z,axis,h,rad*w,c,segs=22)
        def valve(p,a,v):
            x=(1-v)*sin(a);y=(1-v)*cos(a);r=1-v
            if gas:
                c=lerp(color('131317'),color('b4f27d'),smooth((r-.257)/.039)[...,None])
                c=lerp(c,color('43443d'),(.94*smooth((.031-abs(r-.52))/.014))[...,None])
                c=lerp(c,color('323533'),smooth((r-.949)/.025)[...,None])
                c=lerp(c,color('30312b'),(smooth((.085-abs(r-.739))/.04)*smooth((cos(a*9)-.713)/.258))[...,None])
                c=lerp(c,color('24251f'),smooth((.014-abs(r-.829))/.013)[...,None])
                c=lerp(c,color('858576'),(.83*smooth((.059-abs(r-.24))/.016))[...,None])
                c=lerp(c,color('747268'),(.84*smooth((.037-abs(r-.136))/.023))[...,None])
                return c
            c=lerp(color('0d0e10'),color('303035'),smooth((r-.514)/.16)[...,None])
            c=lerp(c,color('17171a'),smooth((r-.834)/.041)[...,None])
            return lerp(c,color(ROSE),smooth((.078-abs(r-.753))/.036)[...,None])
        disc(A,'Filtre • lumière',2,origin+axis*22.2,axis,rad,valve)
    if gas:
        hose_data=recipe('smog','breathing_hoses_corrugated')
        # Drape the two loops over the shoulder, then socket them into the
        # backpack flap. The mouth end follows the skull while the long run
        # follows the chest, with a blend around the first bend.
        for j,line in enumerate(hose_data['control_points_m']):
            # Millimetre offsets account for the thickness of the sewn mantle.
            guide=np.array([
                [[-9,1502,189],[-18,1434,219],[-42,1271,247],[-91,1205,239],[-154,1217,206],[-180,1357,182],[-191,1522,119],[-180,1547,65],[-179,1532,-9],[-175,1531,-111],[-139,1508,-211],[-103,1468,-282],[-76,1388,-310],[-72,1361,-277]],
                [[7,1507,181],[30,1436,216],[82,1308,245],[152,1198,227],[192,1161,178],[201,1153,133],[196,1151,59],[156,1150,-67],[89,1251,-98],[61,1431,-138],[46,1474,-228],[-3,1434,-293],[-11,1384,-310],[-9,1362,-278]]][j])
            path=guide*[.4,-.4,.4]
            def attachment(p,a,v):
                # La tête entraîne le coude haut. Le raccord de ceinture
                # suit la même proportion de bassin que le panneau porteur.
                tip=1-smooth((v-.003)/.267)
                low=smooth((v-.270)/.076)*(1-smooth((v-.381)/.174))
                return np.where(v<.270,2,0),np.where(v<.270,tip,(.235 if j else .076)*low)
            hose(A,path,1,attachment,hose_data['rib_ring_count']+j*13,.094,hose_data['tube_radius_m']*400)
            for x0,radius,clr in ((0,16,DARK),(3,13,STEEL),(5,11,STONE),(9,9,DARK)):
                direction=unit(path[-2]-path[-1])
                metric(A,A.cap('Prise • sac',1,path[-1]+direction*x0,direction,3,radius,clr,segs=15))
    else:
        # Sewn tab, backed by an eyelet with a real connection to the collar.
        A.tube('Boucle du col',1,[(-31,169,61),(-31,170,75),(-31,172,89),(-31,178,83),(-31,180,69)],2.3,DARK,.62,9,14)
        flap(A,'Languette',1,[(-1+176,-31,78,.78),(183,-31,82,1.),(199,-31,81,.98),(224,-28,80,1.),(256,-29,78,.94)],3.94,1.27,ROSE,res=(10,14),mat=.1)
def bag(A,x,y,z,w,h,body,ang=0):
    side=1 if x>0 else -1
    flap(A,'Pochette',1,[(y-h*.5,x,z,.79),(y-h*.46,x,z,.99),(y+h*.41,x,z,1),(y+h*.488,x,z,.93),(y+h*.5,x,z,.81)],w,15,body,res=(18,10),tex=(162,161))
    flap(A,'Pochette • rabat',1,[(y-h*.43,x,z+ang*13,.72),(y-h*.41,x,z+ang*13,1),(y-h*.18,x,z+ang*13,1),(y-h*.145,x,z+ang*13,.83)],w+1,6,body,res=(12,6),tex=(114,66))
    flap(A,'Pochette • clip',1,[(y-h*.23,x,z+ang*20,.87),(y-h*.21,x,z+ang*20,1),(y-h*.04,x,z+ang*20,.93)],w*.166,3,DARK,res=(9,4))
def coat(A,gas):
    top=176 if gas else 162
    paint='2f2f32' if gas else '484845'
    ink='323135'
    def drape(a,v,y):
        fold=field(v+.047*sin(a*2)+.016*sin(a*4+v*7),[(.211,.019,-2.7),(.249,.028,2.4),(.38,.022,-3.1),(.561,.023,-2.4),(.71,.015,1.72)])
        crease=field(abs(a)+.21*v,[(.648,.053,-3.1),(.94,.052,3.8),(1.065,.044,-3.3),(2.14,.097,3.3),(2.54,.052,-2.38)])
        dr=(sin(a*6+v*4)+sin(a*11+v*3)*.51)*1.79+fold+crease
        dy=sin(5*a+3*v)*2.79+sin(3*a)*1.22
        if gas:
            dy-=v**5*(59*np.maximum(cos(a-.195),0)**4+19*np.maximum(cos(a),0)**2)
        return dr,dy
    def weights(p,a,v):
        x,y,z=np.moveaxis(p,-1,0)
        target=np.where(y<406,1,np.where(x>0,12,6))
        return target,np.where(y<406,smooth((386-y)/121),smooth((y-404)/200)*(.174+.605*smooth(abs(x)/55)))
    if gas:
        rows=[(176,0,0,54,45),(200,0,0,92,62),(232,0,0,106,65),(277,0,0,101,68),(336,0,0,97,72),(390,0,-1,102,77),(453,0,-6,111,81),(537,0,-9,120,88),(580,0,-8,122,89),(586,0,-8,121,88)]
        cloth='897e7c'
        A.loft('Doublure • poncho',0,[(454,0,0,88,68),(524,0,0,94,77),(588,0,-2,99,77),(646,0,-4,104,82,-4,3,3),(656,0,-4,105,82,-4,3,3)],cloth,(526,216),(51,26),.77,caps=False,skin=weights,sculpt=lambda a,v,y:((sin(6*a)*3+sin(11*a)*.92)*v,v**3*6*sin(a*3)))
    else:
        rows=[(156,0,0,56,48),(185,0,0,91,63),(219,0,0,102,66),(274,0,1,95,71),(319,0,1,92,64),(347,0,2,92,61),(407,0,-1,101,71),(474,0,-6,112,73),(506,0,-6,114,74),(516,0,-5,112,73)]
        A.loft('Sous-veste',0,[(437,0,0,87,56),(482,0,0,97,64),(527,0,-3,104,72),(537,0,-1,101,69)],'18181a',res=(52,16),caps=False,skin=weights)
    A.loft('Imperméable',0,rows,paint,tex=(812,622),res=(68,52),caps=False,square=.84,sculpt=drape,crease=.39,skin=weights)
    if gas:
        bag(A,-101,497,62,16,74,ink,1)
    else:
        for x in [-88,61,90]:bag(A,x,383,63 if x!=90 else 52,17 if x<0 else 14,74,ink,1)
        bag(A,107,427,-22,14,58,ink,1)
        cable=recipe('echo','pants_hanging_cable_loop')
        metric(A,A.tube('Dragonne',0,pattern_points(cable['control_points_m']),400*cable['radius_m'],DARK,.18,6,28,.4))
        A.tube('Étui',1,[(113,134,-81),(42,221,-89),(-26,276,-95),(-124,339,-85)],11.7,STONE,.42,12,17)
        A.cap('Attache',1,(75,179,-84),(-1,.81,-.15),6,23,DARK)
    for s in (-1,1):
        x=s*(100 if gas else 46)
        y=(552 if gas else 510)
        edge=5 if gas else 4
        flap(A,'Ruban',0,[(y-42,x,17,.8),(y-22,x,53,1),(y-15,x,69,1),(y+44,x,78,1),(y+(136 if gas else 94),x+s*3,84,1)],edge,1.3,PEAR if gas else ROSE,skin=weights,res=(10,13),mat=.05)
        if gas:
            # Front anchoring tabs, with a folded return over the ribbon.
            flap(A,'Boucle de serrage',0,[(y-22,x,48,.85),(y-18,x,60,1),(y-5,x,72,1),(y-2,x,71,.94)],edge+4,3.8,STONE,skin=weights,res=(11,6),mat=.37)
            bag(A,s*89,380,-87,21,77,ink,-1)
            bag(A,s*76,289,-94,18,75,ink,-1)
    if gas:
        flap(A,'Sac • dos',1,[(198,0,-74,.764),(210,0,-85,.927),(224,0,-92,.998),(327,0,-95,1),(391,0,-94,.971),(407,0,-86,.852)],73,32,ink,res=(36,21),tex=(413,383))
        bag(A,0,379,-125,56,71,ink,-1)
        bag(A,-41,282,-124,17,70,ink,-1)
        bag(A,17,286,-126,34,72,ink,-1)
    else:
        def collar(a,v,y):
            fold=field(v+.077*sin(a*2.7),[(.296,.063,-2.61),(.544,.077,3.54),(.699,.065,-3.1)])
            return fold+sin(a*5+v*3)*1.61,sin(a*3+v)*1.54
        A.loft('Col • repli',1,[(137,0,-7,65,68,0,19),(143,0,-6,72,79,0,17),(158,0,-3,74,81,1,8),(185,0,-5,67,78,-2,9),(197,0,-6,68,73,2,6),(213,0,-3,62,64)],ink,tex=(499,132),res=(43,21),square=.88,sculpt=collar,caps=False)
# LOWER BODY
def legs(A,s,gas,anchors):
    thigh,calf,foot=[bone(s,j) for j in (6,7,8)]
    plastic='202024'
    if gas:
        A.loft('Legging',thigh,[(380,46*s,0,38,44),(458,52*s,0,47,51),(551,62*s,2,35,41),(618,69*s,4,22,22)],DARK,res=(18,13),skin=pivot(0,427,-69))
        def sock(p,a,v):
            x,y,z=np.moveaxis(p,-1,0)
            k=(sin(26*a)*cos(.471*y))
            t=smooth((y-716)*2)*smooth((735-y)*2)
            return lerp(color('1c1c1b'),color(PEAR),(t*(.86+.14*k)*smooth((cos(a*20)+cos(.99*y)+.35)*5))[...,None])
        A.loft('Tricot',calf,[(586,68*s,3,21,24),(623,71*s,4,26,26),(668,75*s,-1,23,24),(719,81*s,0,15,16),(758,82*s,1,16,15)],sock,(180,280),(20,13),mat=.013,skin=pivot(thigh,610,-46))
        x=85*s
        shoe='303033'
        A.loft('Basket',foot,[(738,x,0,16,21),(748,x,0,25,32),(765,x,0,28,33),(781,x+2*s,14,30,51),(794,x+6*s,26,31,66),(802,x+7*s,26,32,67),(809,x+7*s,26,31,66),(811,x+7*s,26,28,63)],shoe,(285,155),(32,13),.71,mat=.16)
        A.loft('Sangle de basket',foot,[(742,x,6,20,20),(750,x,7,25,27),(768,x,9,28,34,-4*s,4),(775,x,8,27,34,-3*s,5)],'766d6a',res=(16,8),square=.76)
        A.tube('Tirette',foot,[(x,769,-18),(x,735,-33),(x,738,-39),(x,758,-30)],3,PEAR,.18,6,11)
        return
    pants(A,s,[(403,46,3,42,51),(456,49,1,41,52),(501,53,0,42,50),(549,59,3,46,54),(567,61,1,44,47),(589,63,3,37,41),(610,65,6,25,31),(620,67,6,23,23)],plastic)
    greave='2f2f30'
    A.loft('Prothèse',calf,[(606,65*s,0,16,18),(621,67*s,5,16,19),(645,69*s,0,19,21),(667,71*s,-2,22,24),(703,75*s,0,14,16),(749,79*s,0,10,12),(764,80*s,0,12,13)],greave,(274,253),(22,18),.81,mat=.74)
    for i in range(10):
        y=639+i*11.49;r=[19.7,21.7,22.2,20.8,18.3,15.,13.7,12.,11.4,11.3][i]
        x=s*(68.5+i*1.092)
        A.loft('Insert de tibia',calf,[(y,x,-1,r,r+3),(y+1.5,x,-1,r+1.3,r+3.72),(y+8.9,x,-1,r+1.2,r+3.7),(y+10.2,x,-1,r,r+3)],greave,(122,32),(18,4),.84,mat=.53,outline=.45)
    A.cap('Genou',calf,(s*50,619,6),(s,0,0),35,17,STONE)
    A.cap('Genou • axe',calf,(s*85,619,6),(s,0,0),2,11,DARK)
    # Les chevilles et griffes sont produites en coordonnées métriques par echo_gait.
def arm(A,s,gas,anchors):
    up,fore,hand=[bone(s,j) for j in (3,4,5)]
    fabric='363539' if gas else '464642'
    def foldsleeve(a,v,y):
        ramp=smooth((v-.09)/.18)*smooth((.935-v)/.071)
        d=field(v+.032*sin(2*a+v*6)+.012*sin(3*a),[(.395,.024,-3),(.46,.036,2.4),(.512,.024,-5.7),(.565,.023,2),(.629,.031,-3),(.768,.028,-3.3),(.833,.026,3.8)])
        return (d+(sin(a*5+v*3)+cos(a*3+v*4))*1.6)*ramp,2.5*sin(a*3+v*3)*ramp
    if gas:rows=[(199,83,0,12,25),(220,92,0,33,45),(255,106,0,38,45),(306,122,1,37,44),(334,131,1,38,43),(366,139,3,43,45),(396,147,4,41,42),(409,148,5,31,34),(424,149,5,29,30),(436,148,6,25,27)]
    else:rows=[(176,82,0,9,21),(195,96,0,28,36),(223,108,0,33,42),(250,119,1,35,40),(292,137,0,34,41),(329,151,1,34,39),(358,165,1,36,39),(385,179,3,36,37),(405,186,3,28,32),(432,195,5,27,29),(447,198,5,23,26)]
    rows=[(y,x*s,z,w,d,-s*min(w*.37,10),0) for y,x,z,w,d in rows]
    def weights(p,a,v):
        y=p[...,1];el=anchors[fore][1]
        return np.where(y<el-55,1,fore),smooth((el-71-y)/64)*.58+smooth(.5+(y-el)/61)
    A.loft('Manche • droite' if s<0 else 'Manche • gauche',up,rows,fabric,(424,458),(43,38),square=.915,sculpt=foldsleeve,crease=.39,skin=weights)
    cuff='333235'
    if not gas:
        # Le haut s'enroule depuis la clavicule, la partie basse recouvre la manche.
        A.loft('Épaule',up,[(164,80*s,0,5,9,2*s),(166,82*s,0,14,24,7*s),
            (171,85*s,0,24,34,11*s),(184,94*s,-1,35,46,14*s),(204,105*s,-3,42,51,7*s),
            (230,111*s,0,43,53,-6*s),(242,114*s,1,43,52,-13*s),(245,114*s,1,44,52.8,-14*s),
            (249,114*s,1,44,52.8,-15*s),(250,114*s,1,42.5,50,-15*s),
            (246,114*s,1,40.5,49,-15*s)],cuff,(286,142),(30,21),.74,mat=.29)
        for j in range(2 if s>0 else 1):
            x=(180+j*4)*s;y=393+j*14
            A.loft('Bord côtelé',fore,[(y,x,3,33,36,-11*s),(y+10,x+s*3,3,32,34,-11*s)],DARK,res=(22,4),square=.91)
    x,y,z=anchors[hand]
    A.loft('Poignet',fore,[(y-30,x-5*s,z,26,29,-6*s),(y-27,x-4*s,z,29,33,-7*s),(y-8,x,z,28,29,-7*s),(y-4,x,z,24,26,-6*s),(y+1,x,z,17,19,-6*s)],cuff,(245,88),(25,9),.77,mat=.29,skin=pivot(hand,y-2,24))
    fingers(A,s,anchors[hand],led=None)
def build(id):
    gas=id=='smog'
    anchors=[[0,409,0],[0,409,0],[0,124 if gas else 105,4]]
    for s in (-1,1):
        if gas:anchors.extend([(86*s,226,0),(129*s,331,0),(149*s,443,5),(48*s,411,0),(69*s,610,4),(82*s,757,0)])
        else:anchors.extend([(91*s,208,0),(147*s,318,0),(198*s,447,5),(45*s,409,0),(66*s,620,6),(80*s,759,0)])
    A=Studio(id,811 if gas else 814,2.599,anchors)
    heads(A,gas);coat(A,gas)
    for s in [-1,1]:
        legs(A,s,gas,anchors);arm(A,s,gas,anchors)
    A.save()
if __name__=='__main__':
    for id in (sys.argv[1:] or ['smog','echo']):build(id)
