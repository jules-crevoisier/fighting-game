"""Oni. Ceinture tressée de champion et cloches de bronze du vieux temple."""
from oni_ink import *

def obi(A):
    def seat(a,v,y):
        return (3.15*cos(9*a+v*4)+.94*sin(12*a-v*2))*smooth((v-.32)*4),4.3*sin(6*a)*v
    A.loft('Fond de braies',0,[(359,0,-1,83,56),(404,0,-2,99,63),(432,0,-3,104,64),(459,0,-4,94,58),(483,0,-5,57,46),(488,0,-6,32,34)],'282037',res=(36,14),sculpt=seat,square=.818,mat=.108)
    def web(p,a,v):
        x,y,z=np.moveaxis(p,-1,0)
        t=.441+.113*sin(a*12)+.098*cos(68*a)
        q=stain('170e23','4f385e',t)
        h=y+8*sin(a-.8)
        q=show(q,'201229',line(zig(h*.072),.291,.07))
        q=panel(q,v-.189,.031)
        q=ink_stitch(q,v-.126,.018,a,'b18fb7',9)
        q=panel(q,v-.824,.034,'957589',.671)
        q=show(q,'8d2151',band(v,.745,.817))
        q=show(q,'59445c',band(v,.856,.913))
        q=show(q,'b18a8d',line(cos(a*8),.166,.074)*band(v,.786,.831))
        return weave(q,a,v)
    A.loft('Obi • sangles',0,[(327,0,0,88,61),(336,0,0,97,68),(345,0,0,102,72),(362,0,0,103,72),(381,0,0,107,74),(393,0,0,111,76),(402,0,-1,113,77),(409,0,-1,111,73),(413,0,-1,107,70)],web,(512,138),(44,17),.823,mat=.269,outline=.701)
    rope(A)
    clasp(A)
    for s in (-1,1):
        bell(A,s)
        apron(A,s)

def rope(A):
    # A three-strand shimenawa. One continuous surface follows the buckle
    # round the waist and twists forty-two times along the outside edge.
    def strand(u,v):
        a=-u*2*pi
        theta=v*2*pi-pi
        radius=10.4+1.62*cos(3*theta+42*a)
        x=power(sin(a),.842)*(109.7+radius*cos(theta))
        z=power(cos(a),.842)*(79.41+radius*cos(theta))
        y=363.82+8.15*cos(a+.614)+4.8*sin(2*a-.31)-sin(theta)*radius
        return np.stack((x,y,z),-1),3*theta+42*a
    def thread(p,a,v):
        phase=a
        ridge=cos(phase)
        filament=.723+.169*ridge+.045*sin(phase*8)
        q=stain('681531','df3b62',filament)
        n=smooth((cos(phase/3)-.514)*16)
        q=lerp(q,stain('412334','b65377',filament),n[...,None])
        q=show(q,'351328',smooth((.018-ridge)*1.03)*.74)
        q=show(q,'fdb197',line(ridge-.814,.094,.1)*.63)
        return q
    A.surface('Obi • corde sacrée',0,strand,thread,(616,106),(151,14),.231,.07,.45,wrap=True)
    for phi in [.832,-.832,1.836,-1.836,2.658,-2.658]:
        def loop(u,v):
            angle=2*pi*u-pi
            a=phi+.089*power(sin(angle),.381)
            flare=1.65+9.84*power(sin(pi*v),.741)+power(cos(angle),.631)*4.84
            x=power(sin(a),.836)*(105+flare+4*v)
            z=power(cos(a),.836)*(73+flare+1.84*v)
            y=337+56*v+1.82*sin(a)
            return np.stack((x,y,z),-1),angle
        def leather(p,a,v):
            t=power(sin(a),.381)
            q=stain('1a1124','463255',.553+.211*cos(a*3+v))
            q=show(q,'100a17',line(abs(t)-.757,.094,.068))
            q=show(q,'ce925a',line(v-.206,.06,.037)+line(v-.834,.06,.037))
            return q
        A.surface('Obi • passant',0,loop,leather,(61,81),(10,9),.426,.05,.364,wrap=True,caps=True)

def clasp(A):
    # The enamel gable bears the notches of the same mask as the champion.
    def medal(p,a,v):
        x,y,z=np.moveaxis(p,-1,0)
        k=.36+.14*sin(x*.208+y*.09)+.18*cos(x*.254-y*.08)
        q=stain('1d1425','624760',k)
        f=abs(x)
        h=y-.132*f
        wedge=f*.81+abs(y-367)*.67
        q=panel(q,wedge-24.1,1.63,'f1bc92',.871)
        q=show(q,'b47a51',line(wedge-21.6,1.06,.87))
        q=show(q,'da204d',line(y+.48*f-366,2.67,.82)*band(f,2,16,.91))
        q=show(q,'eeae78',line(y+.56*f-377,2.31,.82)*band(f,1,14,.91))
        q=show(q,'d59773',line(f-7,.917,.64)*band(h,350,355))
        return q
    A.loft('Obi • écusson',0,[(343,0,80,16,6),(348,0,83,28,8),(360,0,84,31,9),(374,0,85,31,9),(388,0,85,25,8),(395,0,84,13,6),(398,0,84,7,5)],medal,tex=(262,121),res=(26,13),square=.551,mat=.67)
    for s in (-1,1):
        A.tube('Obi • sertissage',0,[(s*14,344,84),(s*26,348,85),(s*31,357,85),(s*30,379,86),(s*24,389,86),(s*4,397,87)],2.61,old_gold,.667,7,19,.24,(41,81))
        A.cap('Obi • rivet',0,(s*22,363,90),(0,0,1),2.71,2.4,'e0a771',.69,8,.183)

def bell(A,s):
    x=s*56
    y=382+4.4*s
    z=82.6
    pts=[(x-s*12,y-19,74),(x-s*8,y-28,82),(x+s*3,y-30,85),(x+s*7,y-23,89),(x+s*5,y-12,88),(x-s*3,y-7,83),(x-s*7,y-15,80)]
    A.tube('Cloche • œillet',0,pts,3.54,'af7758',.673,7,18,.32)
    rows=[(-12,3,3),(-10,6,6),(-5,7,7),(-1,11,11),(3,13,13),(9,14,14),(14,15,15),(16,17,17),(19,17.4,17.4),(21,15,15),(19,12,12),(15,11,11),(9,9,9)]
    def chime(p,a,v):
        q=old_gold(p,a,v)
        q=panel(q,v-.172,.029,'ffe7ac',.72)
        q=panel(q,v-.496,.022,'ffd894',.851)
        q=show(q,'612e2d',line(sin(4*a),.251,.04)*band(v,.26,.44)*.814)
        q=show(q,'ffdaa3',band(v,.586,.642)*.621)
        q=show(q,'4c2332',smooth((v-.758)*26)*.96)
        return q
    A.loft('Cloche • bronze',0,[(y+h,x+s*h*.201,z+.127*h,w,d,-s*1.67) for h,w,d in rows],chime,(142,85),(18,15),.95,mat=.701,outline=.56)
    A.tube('Cloche • battant',0,[(x,y+9,z),(x+s*4,y+22,z+3.46)],2.1,'513341',.48,7,4,.23)
    puff(A,'Cloche • battant',0,(x+4*s,y+23,z+3.9),4.21,'a76b55',.67,9,6,.24)

def apron(A,front):
    # Most of the chart is given to the printed face. The inside folds behind it.
    def tail(u,v):
        t,under=np.moveaxis(cloth_edge(u),-1,0)
        x=t*(40.5+2*v)-4*v+sin(v*4)*1.6
        y=385+v*(117-15*(front==-1))-18*abs(t)**1.5*v**3+2.6*t*v
        z=front*(76.1+4*sin(v*2)+1.6*cos(t*9+v*5)+2.53*under)
        return np.stack((x*front,y,z),-1),t
    def dye(p,t,v):
        q=stain('20132a','552982',.561+.18*cos(t*8+v*4)-.242*v)
        q=show(q,'251534',line(t,.677,.022)*.874)
        q=show(q,'923257',line(abs(t)-.753,.059,.037)*.766)
        q=panel(q,abs(t)-.846,.031,'b47663',.713)
        q=ink_stitch(q,abs(t)-.928,.021,v,'bca2cc',24)
        q=show(q,'bd9aba',MON(t/.677,(v-.562)/.261)*.926)
        q=show(q,'f03561',line(v-.903,.037,.021)*line(t,.818,.039))
        q=panel(q,v-.954,.023,'cc9e94',.831)
        return weave(q,t,v)
    # The front follows the two knees. The rear hangs from the waist. Moving
    # it forward with the knees would pull the hem through the seat in guard.
    A.surface('Pagne' if front==1 else 'Lanière',0,tail,dye,(198,187),(34,21),.153,.117,.52,wrap=True,caps=True)
