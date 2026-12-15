"""Oni. Tracé vectoriel des estampes, dégradés d'encre et patrons de plaques.
Toutes les mesures sont exprimées dans le repère du mannequin de l'atelier.
"""
from loom import *
from wardrobe import pivot

INK='0d0918'; COAL='211b33'; AMBER='efb476'; SILVER='a898bf'
ROSE='f72562'; PLUM='793dc5'; LILAC='bb93ff'; ICE='64faff'

def show(rgb,c,k):
    return lerp(rgb,color(c),clamp(k)[...,None])

def stain(c,d,k):
    return lerp(color(c),color(d),clamp(k)[...,None])

def line(u,w=.01,soft=.003):
    return smooth((w-abs(u))/soft+.5)

def band(u,lo,hi,soft=.009):
    return smooth((u-lo)/soft+.5)*smooth((hi-u)/soft+.5)

def zig(u):
    return 2*abs(u-np.floor(u)-.5)

def roundangle(a):
    return (a+pi)%(2*pi)-pi

def ink_stitch(rgb,t,w,phase,c,step=34):
    dark=line(t,w*1.6,w*.34)
    bright=line(t,w*.57,w*.28)*smooth((sin(phase*(2*pi*step))+.33)*2.8)
    return show(show(rgb,INK,dark*.79),c,bright*.85)

def panel(rgb,t,w,c=SILVER,shine=.46):
    return show(show(rgb,INK,line(t,w,w*.39)*.93),c,line(t-w*1.1,w*.36,w*.3)*shine)

# A rolled edge, with over sixty percent of the UV width reserved for the
# embroidery on the visible face. A powered sine would magnify single texels.
cloth_edge=PchipInterpolator([0,.076,.109,.138,.184,.814,.861,.891,.922,1],
    [(0,-1),(-.91,-1),(-1,0),(-.997,.841),(-.874,1),(.874,1),(.997,.841),(1,0),(.91,-1),(0,-1)])

def weave(rgb,a,v,k=.015):
    # Alternating twill ridges fade toward a smooth cotton core in the mips.
    return rgb*(1+k*(.8*cos(v*750+a*47)+.4*sin(v*1320-a*114)))[...,None]

def ridges(a,t,folds):
    # Coordinates are shared between the sculpt and the painted bounce light.
    q=0
    for v,w,d,l,r in folds:
        v=v+l*cos(a+r)+.5*l*sin(2*a-r)
        q+=d*np.exp(-((t-v)/w)**2)
    return q

def satin(rgb,height,contrast=.06):
    q=np.gradient(height,axis=0)*len(height)*.009
    value=.048*height+contrast*np.clip(q,-2.8,1.8)
    value-=.162*smooth((-q-1.6)/.7)+.172*smooth((-height-1.6)/1.44)
    return rgb*np.clip(1+value,.53,1.35)[...,None]

def brushed(p,a,t):
    v=.33+.22*cos(a*3+t*4)+.065*cos(a*12)+.076*sin(7*a+t)
    v+=.161*line(np.cos(a*1.5+t*2),.034,.135)
    return stain('191328','524665',v)

def old_gold(p,a,t):
    v=.36+.23*cos(3*a)+.129*sin(a*5+t*3)+.21*cos(a*6+t)
    return stain('805033','ffcf88',v)

class Print:
    """A small in-memory stencil. Coordinates range from -1 to 1."""
    def __init__(self,size=360):
        self.size=size
        self.img=np.zeros((size,size),np.uint8)
    def pt(self,p):return np.round((np.array(p)+1)*.5*(self.size-1)).astype('i')
    def shape(self,points,k=1):
        cv2.fillPoly(self.img,[self.pt(points)],round(k*255),cv2.LINE_AA)
        return self
    def path(self,points,stroke=.03,k=1,closed=False):
        cv2.polylines(self.img,[self.pt(points)],closed,round(k*255),max(1,round(stroke*self.size*.5)),cv2.LINE_AA)
        return self
    def arc(self,x,y,r,w,start=0,end=360,k=1):
        cv2.ellipse(self.img,tuple(self.pt([x,y])),(round(r*self.size*.5),)*2,0,start,end,round(k*255),max(1,round(w*self.size*.5)),cv2.LINE_AA)
        return self
    def __call__(self,x,y):
        return cv2.remap(self.img,((x+1)*.5*(self.size-1)).astype('f'),((y+1)*.5*(self.size-1)).astype('f'),cv2.INTER_LINEAR,borderMode=cv2.BORDER_CONSTANT).astype(float)/255

def thunder_seal():
    # Three hooked clouds tumbling around a triangular, hollow centre.
    m=Print()
    for i in range(3):
        q=2*pi/3*i
        rot=np.array([[cos(q),sin(q)],[-sin(q),cos(q)]])
        m.arc(0,0,.865,.059,i*120-12,i*120+87)
        m.arc(0,0,.933,.013,i*120+19,i*120+71)
        m.shape(np.array([[-.49,-.53],[-.186,-.705],[.225,-.723],[.48,-.581],[.677,-.317],[.186,-.46],[-.16,-.352],[.183,-.3],[-.122,-.097],[-.486,-.23],[-.365,-.392]])@rot)
        m.shape(np.array([[.386,-.52],[.441,-.46],[.82,-.526],[.516,-.248],[.39,-.384]])@rot)
        m.path(np.array([[-.241,-.901],[-.518,-.763],[-.577,-.702]])@rot,.022)
    return m

def numeral():
    m=Print()
    for x in (-.413,.414):
        def draw(path,k):
            m.shape([[x+a-.122*b,b] for a,b in path],k)
        draw([(-.336,-.522),(-.176,-.67),(.244,-.67),(.359,-.536),(.359,-.118),(.224,.003),(.357,.152),(.357,.492),(.17,.677),(-.246,.677),(-.34,.523),(-.34,.124),(-.228,.008),(-.336,-.11)],1)
        for y in (-.318,.311):
            draw([(-.111,y-.14),(.112,y-.14),(.112,y+.079),(.055,y+.14),(-.111,y+.14)],0)
    m.shape([(-1,.372),(1,-.314),(1,-.237),(-1,.434)],0)
    m.path([(-.88,-.751),(.312,-.751)],.025)
    m.path([(-.212,.769),(.881,.769)],.025)
    for x in [.51,.65,.79]:m.path([(x,-.811),(x-.074,-.711)],.041)
    return m

def blazing_men():
    """Broken halo, enamel mask and living ember on the back of the haori."""
    edge=Print(684)
    ivory=Print(684)
    flame=Print(684)
    edge.arc(0,.031,.789,.125,0,360)
    ivory.arc(0,.031,.81,.032,20,160)
    for s in (-1,1):
        def form(stencil,points,k=1):
            stencil.shape(np.array(points)*[s,1],k)
            if stencil is edge:
                ivory.shape(np.array(points)*[s,1],0)
        edge.arc(0,.031,.846,.021,180 if s<0 else -95,265 if s<0 else -9)
        a=[(0,-.55),(.198,-.50),(.425,-.359),(.531,-.14),(.463,.096),(.491,.286),(.37,.507),(.158,.624),(0,.669)]
        form(edge,[(x*1.14,y*1.091) for x,y in a])
        form(ivory,a)
        for dx,dy in [(0,0),(.275,.27)]:
            path=[(.139,-.407),(.344,-.615),(.515,-.928),(.467,-.512),(.339,-.267)]
            horn=[(x+dx,y+dy) for x,y in path]
            form(edge,[(x+.031,y-.035) for x,y in horn])
            form(ivory,horn)
            form(edge,[(x+dx,y+dy) for x,y in [(.261,-.442),(.444,-.74),(.355,-.497),(.32,-.423)]])
        form(ivory,[(.461,-.073),(.654,-.207),(.963,-.34),(.727,.02),(.88,-.012),(.552,.375),(.64,.128),(.507,.15)])
        form(edge,[(.048,.053),(.145,-.097),(.466,-.218),(.397,.066),(.267,.184),(.104,.132)])
        form(flame,[(.106,.054),(.236,.044),(.411,-.112),(.327,.089),(.174,.132)])
        form(edge,[(.062,-.164),(.104,-.413),(.155,-.342),(.133,-.216)])
        form(edge,[(.023,.266),(.313,.181),(.412,.116),(.369,.328),(.183,.501),(0,.575),(0,.268)])
        form(ivory,[(.016,.26),(.104,.225),(.092,.354)])
        form(ivory,[(.138,.218),(.262,.16),(.177,.327)])
        form(ivory,[(.281,.141),(.392,.083),(.297,.357)])
        form(ivory,[(.028,.476),(.119,.369),(.139,.437),(.051,.536)])
        form(ivory,[(.153,.409),(.233,.308),(.252,.389),(.191,.442)])
        form(flame,[(.413,.614),(.907,.188),(.731,.489),(.817,.48),(.542,.681),(.621,.565)])
    for layer in (ivory,flame):
        layer.shape([(0,-.901),(.077,-.687),(0,-.5),(-.077,-.687)])
    return edge,ivory,flame

MON=thunder_seal()
BADGE=numeral()
HALO,BONE,EMBER=blazing_men()

def cut(A,name,b,s,rows,paint,res=(16,9),tex=(200,140),mat=.32,crease=.09,outline=.4,skin=None):
    """Contoured panel defined by control rings from the centre toward one side.
    The returned parameter t is positive on both sides for hand-painted accents.
    """
    rings=np.array(rows,float)
    def surface(u,v):
        t=u if s==1 else 1-u
        along=PchipInterpolator(np.linspace(0,1,rings.shape[1]),rings,axis=1)(t[0])
        p=spline(along,v[:,0])
        p[...,0]*=s
        return p,t
    return A.surface(name,b,surface,paint,tex,res,mat,crease,outline,skin)

def puff(A,name,b,center,r,paint,mat=.41,segs=12,steps=8,outline=.36,skin=None):
    x,y,z=center
    return A.loft(name,b,[(y-r*cos(t),x,z,.02+r*sin(t),.02+r*sin(t)) for t in np.linspace(.035,pi-.035,8)],paint,tex=(104,52),res=(segs,steps),mat=mat,outline=outline,skin=skin)
