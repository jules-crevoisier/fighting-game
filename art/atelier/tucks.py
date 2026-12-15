"""FANGSHIFT · Pinces de la doublure et reprises de volume au-dessus du genou.

Les mêmes courbes pilotent la déformation et le dessin. Les pièces de tissu
sont déjà cousues dans le simulateur lorsque le tailleur marque les pinces.
"""
from etch import normals,gaussian_filter
from loom import np,field,lerp,pi,sin,cos,smooth,clamp

def knee_curve(u,v,s):
    a=2*pi*(u-.5)
    yoke=cos(2*a+.021)
    line=.683+.016*s-.16*np.sqrt(sin(a+.034*s)**2+.013)+.024*sin(a*2.0-1.11*s)
    leg=sin(a+.17*s)
    return line,leg,yoke

def knee(p):
    pts=p['p'].reshape((*p['grid'],3))
    s=np.sign(np.mean(pts[...,0]))
    u,v=p['uv'].reshape((*p['grid'],2)).transpose(2,0,1)
    q=u if s>0 else 1-u
    a=2*pi*(u-.5)
    line,x,yoke=knee_curve(q,v,s)
    # Rabattre l'ancienne cassure uniforme en préservant l'appui du haut
    # de cuisse et le cerclage de la charnière en dessous.
    around=np.pad(pts[:-1,:-1],((0,1),(0,1),(0,0)),mode='edge')
    around[:,-1]=around[:,0]
    softened=gaussian_filter(around,(1.21,.56,0),mode=('nearest','wrap','nearest'))
    f=smooth((v-.364)/.19)*smooth((.965-v)/.149)
    pts[:]=lerp(pts,softened,(f*.72)[...,None])
    depth=field(v-line,[(-.056,.058,8.43),(.001,.032,-8.07),(.06,.046,8.93)])
    # Contrepli orienté obliquement, puis étranglement plus doux vers le bas.
    k=v-.036*x+.027*cos(a*3+1.4*s)
    depth+=field(k,[(.768,.027,-7.2),(.801,.036,10.43),(.846,.019,-6.76),(.912,.03,3.98)])
    depth+=field(x+.31*(v-.51),[(-.21,.099,-5.7),(.32,.147,6.53),(.48,.089,-5.32)])*smooth((.631-v)/.15)
    depth*=smooth((v-.389)/.126)*smooth((.975-v)/.097)
    pts[...,0]+=sin(a)*.001*depth
    pts[...,2]+=cos(a)*.001*depth
    pts[...,1]+=.011*f*(.59*x-.72*yoke)
    pts[:,-1]=pts[:,0]=(pts[:,0]+pts[:,-1])*.5
    normals(p,.924)


def knee_ink(t,s):
    u,v=t.U,t.V
    line,x,yoke=knee_curve(u,v,s)
    k=v-line
    t.tone('49484a',field(k,[(-.066,.037,.24),(.057,.041,.44)]))
    t.tone('07070a',field(k,[(.0,.019,.96),(.02,.026,.55)]))
    t.press+=field(k,[(.002,.021,-1.47),(.036,.024,.72)])
    at=.011*s
    crease=[(.298,.547+at),(.343,.584),(.46,.659+at),(.521,.621),(.683,.51+at),(.612,.595),(.486,.69+at),(.401,.643)]
    t.poly(crease,'080709',.86,depth=-.4)
    t.poly([(.367,.722),(.562,.687-at),(.649,.648),(.507,.732),(.383,.742)],'565356',.62)
    t.path([(.289,.678),(.368,.729),(.464,.755),(.526,.741)],'07070a',1.71,.96)
    t.hatch(.577,.611,4,(.008,-.004),(.014,-.047),'0c0c10',.65)


def pleats(u,v):
    # La pince centrale s'ouvre en éventail vers le bas. Les arêtes
    # extérieures sont rentrées pour que les cordons restent à l'air libre.
    c=(.493+.017*sin(1.37*pi*(v-.211))+.009*(v-.505))
    a=u+.016*(v-.44)
    front=field(u-c,[(-.056,.022,2.1),(-.035,.013,-7.62),(-.013,.014,5.62),(.017,.014,-6.7),(.043,.024,6.1)])
    front+=field(a,[(.569,.014,-7.96),(.58,.018,3.71),(.603,.014,-3.59)])
    rear=field(u+.006*sin(v*pi*2.7),[(.836,.014,-6.9),(.16,.019,3.)])
    return (front+rear)*smooth((v-.283)/.244)

def apron(p):
    u,v=p['uv'].T
    dr=pleats(u,v)
    dr+=field(u+.006*sin(v*pi*2.7),[(.395,.014,3.5),(.432,.021,-2.62),(.619,.015,2.77),(.836,.014,-2.8),(.16,.019,3.)])*smooth(v/.791)
    p['p']+=p['n']*(dr*.001)[:,None]
    p['p'][:,1]+=.0043*sin(u*12*pi+.7)*smooth((v-.597)/.39)
    normals(p,.742)

def apron_ink(i):
    u,v=i.U,i.V
    d=pleats(u,v)
    i.tone('554b4c',.48*smooth((.5-d)/6.7))
    i.tone('a89a91',.59*smooth((d-.11)/4.5))
    i.poly([(.5,.398),(.483,.649),(.466,.743),(.477,.69),(.485,.609)],'443c3f',.78,depth=-1.24)
    i.poly([(.523,.34),(.533,.458),(.539,.551),(.541,.718),(.535,.584)],'605657',.68,depth=-.957)
    i.poly([(.51,.521),(.504,.634),(.514,.721),(.499,.644)],'584f50',.73,depth=-1.38)
    i.path([(.478,.51),(.471,.675),(.467,.779)],'564849',1,.84,curve=True)
    i.sewn([(.467,.487),(.462,.674),(.459,.806)],4.57,2.19,'b1a298',.68)
    i.hatch(.541,.746,4,(.003,-.012),(.011,-.049),'433937',.75)
def jacket_tail(p):
    """La doublure tombe sous le manteau. L’ourlet se détend vers le côté libre."""
    x,y,z=p['p'].T
    u,v=p['uv'].T
    a=2*pi*(u-.5)
    lower=smooth((v-.02)/.77)
    flare=smooth((v-.682)/.253)
    bend=sin(4*a-1.11)*4.33+sin(a*7+.25)*3.49-7.75*sin(2*a+.42)
    y+=.001*lower*(bend-1.02*cos(12*a)+.73*sin(15*a)-2.)
    d=u+.008*cos(4.21*v)
    pleat=field(d,[(.239,.026,5.),(.278,.015,-4.1),(.335,.022,2.52),(.437,.021,-7.21),(.455,.027,4.6),(.547,.029,-4.14),(.636,.023,3.8),(.686,.018,-5.15),(.727,.014,4.3),(.813,.021,-7.6),(.856,.029,1.3),(.904,.02,-6.2),(.151,.022,-7.5)])
    pleat+=sin(8*a+v*1.6)+sin(15*a+v*4.86)*1.47
    # Bande roulée, sans creux artificiel aux coins de la couture.
    roll=field(v,[(.767,.032,-2.61),(.878,.045,2.77),(.968,.027,-1.45)])
    rd=.001*(pleat+roll)*lower
    x+=sin(a)*(rd+.006*lower+.003*flare)
    z*=.814+.047*flare
    z+=cos(a)*rd
    z+=.011*smooth((-z-.05)/.1)
    normals(p,.87)
