"""Oni. Braies amples, genoux d'impact, grèves souples et bottes de ring."""
from oni_ink import *

def trousers(A,s):
    thigh,calf=bone(s,6),bone(s,7)
    folds=[
        (.173,.017,-2.61,.062,-.72),(.228,.031,3.8,.044,-.533),
        (.317,.021,-4.18,.117,-.47),(.39,.038,2.1,.138,-.262),
        (.453,.024,-2.66,.116,1.98),(.535,.025,-4.3,.111,2.23),
        (.627,.039,4.2,.094,1.841),(.682,.022,-5.42,.073,1.62),
        (.74,.031,2.81,.043,-.533),(.786,.029,-4.42,.052,-.711),
        (.854,.032,2.71,.033,.1),(.89,.018,-2.1,.036,.14),
    ]
    def cotton(a,v):
        q=a*s
        r=ridges(q,v,folds)+2.35*sin(6*q-5*v)+1.55*cos(8*q+7*v)
        return r*smooth((v-.063)/.127)*smooth((.946-v)/.096)
    def drape(a,v,y):
        return cotton(a,v),2.7*sin(a*3+9*v)*sin(pi*v)
    def weave_print(p,a,v):
        x,y,z=np.moveaxis(p,-1,0)
        q=roundangle(a-s*1.431)
        k=.63-.15*v+.161*cos(a*3+v*5)+.063*sin(a*7-v*4)
        cloth=stain('221b31','484057',k)
        cloth=show(cloth,'282037',line(sin(a-.072*cos(v*5)),.662,.074)*.57)
        # A long woven side panel is caught into the gathering at the knee.
        t=q+.131*s*cos(v*4.1)
        cloth=show(cloth,'20192f',line(t,.522,.031)*.854)
        cloth=show(cloth,'643590',line(t,.298,.03)*.74)
        cloth=panel(cloth,abs(t)-.522,.024)
        cloth=ink_stitch(cloth,abs(t)-.466,.016,v,'ac93c6',48)
        cloth=show(cloth,'ea4073',line(t-.269*s,.038,.016))
        seam=v-.196*s*sin(q)
        cloth=panel(cloth,seam-.262,.006)
        cloth=panel(cloth,seam-.282,.006)
        cloth=ink_stitch(cloth,seam-.294,.006,a,'a694b2',9)
        patch=band(v,.363,.441)*line(t+.92*s,.194,.04)
        cloth=show(cloth,'160f24',patch*.84)
        cloth=show(cloth,'a796ab',patch*band(v,.386,.413)*line(sin(a*61),.761,.113))
        cloth=show(cloth,'e2a565',patch*band(v,.416,.427))
        cloth=show(cloth,'170f22',band(v,.857,.999)*.894)
        cloth=show(cloth,'5b4970',band(v,.883,.975)*line(sin(29*a),.721,.086))
        cloth=show(cloth,'9961c6',line(v-.884,.007,.006))
        return weave(satin(cloth,cotton(a,v),.117),a,v)
    rows=[
        (369,43,-2,38,45),(390,44,-2,48,55),(423,49,-2,55,66),
        (454,53,-3,58,69),(490,57,-3,62,70),(514,61,-1,64,69),
        (537,66,2,68,71),(553,67,3,65,68),(567,68,4,63,69),
        (577,68,5,57,62),(586,68,6,54,59),(596,68,5,45,48),
        (601,67,5,43,47),(609,67,4,42,45),(615,67,4,34,36)
    ]
    def skin(p,a,v):
        y=p[...,1]
        return np.where(y<506,0,calf),smooth((465-y)/71)+.438*smooth((y-573)/53)
    A.loft('Sarouel • foudre',thigh,[(y,s*x,z,w,d,-s*min(w*.093,5),.03*d) for y,x,z,w,d in rows],weave_print,(436,296),(42,37),.859,sculpt=drape,mat=.122,crease=.286,skin=skin)
    pocket(A,s)

def pocket(A,s):
    b=bone(s,6)
    # A gusseted cargo pocket spans the outer quarter of the thigh. The
    # concave inner edge is sunk into the cloth even when it gathers.
    def patch(u,v):
        t,d=np.moveaxis(cloth_edge(u),-1,0)
        h=6.9+7.82*smooth(v*14)*smooth((1-v)*10)
        a=1.276*s+t*.476
        r=62.36+h*d
        x=(59.4+6.46*v)*s+r*power(sin(a),.866)
        y=463+73*v-4.1*s*t+2.141*d
        z=-2+5.23*v+(r+4.49)*power(cos(a),.833)
        return np.stack((x,y,z),-1),t
    def print_patch(p,t,v):
        q=stain('160f23','443357',.44+.077*sin(13*t)+.154*sin(3*t+v*7))
        q=show(q,'251a37',line(t,.641,.054)*.849)
        q=panel(q,abs(t)-.796,.035,'b994c1',.58)
        q=panel(q,v-.37+.082*abs(t),.042)
        q=ink_stitch(q,v-.471+.082*abs(t),.017,t,'94839d',8)
        q=show(q,'a58fb7',MON(t/.541,(v-.687)/.207)*.52)
        q=show(q,'130e1d',line(t,.211,.024)*band(v,.091,.491))
        q=show(q,'7d767d',line(t,.174,.022)*band(v,.293,.471))
        q=show(q,'cb3760',line(t,.145,.028)*band(v,.351,.407))
        return q
    A.surface('Soufflet • poche',b,patch,print_patch,(163,125),(25,16),.275,.084,.42,wrap=True,caps=True)
    for k in (-1,1):
        vv=np.linspace(.09,.881,14)[:,None]
        pp,_=patch(np.full_like(vv,.5+k*.302),vv)
        A.tube('Soufflet • ganse',b,pp[:,0],1.61,INK,.19,5,13,.261)

def greave(A,s):
    thigh,calf,foot=bone(s,6),bone(s,7),bone(s,8)
    def compression(p,a,v):
        t=v+.021*sin(a*3+v*6)
        k=.31+.186*sin(a*4+t*3)+.19*zig(t*14.37)
        q=stain('180f27','5f4b69',k)
        q=panel(q,zig(t*8.116),.171)
        q=show(q,'b53367',line(t-.686,.012,.014)*.819)
        q=show(q,'291d3a',line(sin(a*8),.418,.021)*band(v,.65,.954)*.76)
        return weave(q,a,v)
    def skin(p,a,v):
        y=p[...,1]
        return np.where(y<682,thigh,foot),smooth((645-y)/64)+smooth((y-732)/43)
    rows=[(568,66,4,23,28),(593,66,5,33,39),(613,67,5,37,41),(626,67,6,39,42),(649,69,2,40,44),(664,71,0,40,46),(682,73,-2,37,42),(706,75,-3,32,36),(729,77,-3,28,33),(754,79,-1,25,29),(778,80,1,23,24)]
    A.loft('Guêtre • compression',calf,[(y,s*x,z,w,d,-.116*s*w,.063*d) for y,x,z,w,d in rows],compression,(165,121),(26,26),.839,mat=.176,skin=skin)
    def armor(p,a,v):
        x,y,z=np.moveaxis(p,-1,0)
        t=(x*s-67)/40
        k=.53+.16*cos(a*5-v*2)+.18*sin(a*7)
        q=stain('171023','665178',k)
        q=show(q,'31233f',line(t,.712,.068)*.696)
        q=panel(q,abs(t)-.662,.041,'d2aecf',.59)
        h=y-14.8*abs(t)
        q=panel(q,h-633,1.527,'bbacc0',.78)
        q=show(q,'190e25',line(h-617,5.3,1.07)*band(abs(t),.041,.653,.03))
        q=show(q,ROSE,line(h-617,2.357,.728)*band(abs(t),.12,.526,.036))
        q=show(q,'dc995c',line(v-.779,.016,.02)*.78)
        return q
    # The knee plate leans forward under flexion, separate from the soft
    # backing that runs through the pole of the hinge.
    A.loft('Diode • genou',calf,[(591,s*66,19,20,19,0,-1),(599,s*66,24,32,25,0,-5),(615,s*67,27,40,31,0,-3),(632,s*67,26,41,30,0,2),(647,s*68,26,32,24,0,4),(655,s*69,23,21,19,0,5),(660,s*69,20,13,12)],armor,(232,103),(24,17),.643,mat=.651,skin=pivot(thigh,608,-57))
    # Three overlapping laminations with dark rolled edges.
    for j in range(3):
        y0=648+j*22.48
        cx=69.6+2.11*j
        w=42.32-j*3.186
        def lamina(p,a,v):
            k=.314+.164*cos(6*a)+.18*sin(9*a+3*v)
            q=stain('2a1c39','635373',k)
            q=panel(q,abs(a)-.632,.037,'ccabc5',.416)
            q=show(q,'130e1c',line(v-.696,.108,.023)*.83)
            q=show(q,'ab6b78',line(v-.612,.014,.017)*.719)
            q=show(q,'2d2540',band(v,.298,.454)*.876)
            if j==1:
                q=show(q,'b22255',line(a,.349,.054)*band(v,.137,.576))
                q=show(q,'de9491',line(a,.208,.042)*line(v-.317,.061,.033))
            return q
        A.loft('Grève • lame',calf,[(y0,s*cx,-1,w-.5,w+3,-3*s,4),(y0+5,s*cx,-1,w+2.1,w+6,-3*s,6),(y0+18,s*(cx+1.6),-1,w,w+4,-3*s,8),(y0+22,s*(cx+2),-1,w-1,w+3,-3*s,9),(y0+25,s*(cx+2),-1,w-5,w-1,-3*s,9)],lamina,(194,61),(24,8),.734,mat=.621)
    for h,r,c in [(0,16.41,'1a1225'),(1.7,12.76,'b88562'),(3.4,8.94,'3d2850')]:
        A.cap('Grève • axe',calf,(s*(103+h),630,11),(s,0,0),5.87,r,c,.684,14,.317)
    A.cap('Diode • axe',calf,(s*112.04,630,11),(s,0,0),1.42,3.71,ROSE,.366,9,.178)

def shoe(A,s):
    b=bone(s,8)
    def boot(p,a,v):
        x,y,z=np.moveaxis(p,-1,0)
        q=stain('20182c','48354e',.38+.211*cos(a*4-v*2)+.115*sin(a*8-v*5))
        q=show(q,'5c4470',line(a,.861,.031)*.81)
        q=show(q,'29192f',smooth((z-58)/3.41)*.938)
        q=panel(q,y-.276*z-756,1.706,'a680a9')
        q=panel(q,y-.276*z-761,.981,'947984')
        q=show(q,'190f24',line(z-47,5.12,1.276)*.837)
        q=show(q,'e63469',line(z-47,1.492,1.12)*.71)
        q=panel(q,abs(a)-.586,.039,'997e9b')
        q=panel(q,v-.395,.019,'ae94bb',.57)
        return weave(q,a,v)
    rows=[(720,78,-1,22,26),(728,78,-1,29,33),(741,79,0,32,34),(758,80,2,32,37),(771,82,5,34,42),(778,84,11,35,48),(782,86,16,36,56),(786,87,20,36,62),(794,87,19,37,64),(800,87,18,37,64),(804,87,18,36,62)]
    A.loft('Botte • tige',b,[(y,s*x,z,w,d) for y,x,z,w,d in rows],boot,(307,175),(30,24),.681,mat=.351)
    def tread(p,a,v):
        x,y,z=np.moveaxis(p,-1,0)
        q=stain('211828','503455',.38+.08*cos(a*9))
        # The thin hot sole is inside the tread, away from contact with the floor.
        q=show(q,'9a243d',band(v,.101,.37)*.98)
        q=show(q,'ff2965',band(v,.168,.27)*.969)
        q=show(q,'f1a4a8',line(v-.202,.02,.031)*.69)
        q=panel(q,v-.366,.034,'ac819d',.598)
        q=show(q,INK,smooth((v-.697)/.071))
        q=show(q,'130f1b',line(sin(14*a-2*v),.316,.108)*band(v,.474,.988))
        return q
    A.loft('Diode • semelle',b,[(792,s*87,18,35,60),(795,s*87,18,38,65),(798,s*87,18,38,65),(802,s*87,18,39,66),(808,s*87,18,39,66),(811,s*87,18,38,65),(814,s*87,18,36,64)],tread,(291,68),(32,13),.609,mat=.27)
    # Four laces cross the tongue. Their ends tuck inside the leather vamp.
    for j in range(4):
        y=744+9.58*j
        z=32+j*3+.97*j**2
        k=s if j%2==0 else -s
        x=(79.76+j)*s
        points=[(x-23*k,y-2.37,z-12.61),(x-17*k,y,z-.87),(x+6*k,y+4.321,z+5.9),(x+18*k,y+5.735,z+1.33),(x+24*k,y+7.412,z-7.386)]
        A.tube('Botte • lacet',b,points,2.71,'ac3866' if j==0 else '17101f',.217,6,11,.354)
    def ankle(p,a,v):
        q=stain('14101d','442958',.45+.222*cos(4*a))
        q=ink_stitch(q,v-.67,.037,a,'aa7cb0',5)
        q=show(q,PLUM,band(v,.11,.34)*.731)
        q=show(q,'b2896f',line(abs(a)-1.12,.174,.06)*.83)
        return q
    A.loft('Botte • serrage',b,[(720,78*s,-2,27,32,-2*s,4),(723,78*s,-2,33,36,-2*s,4),(737,79*s,-1,34,37,-3*s,4),(740,79*s,-1,31,34,-3*s,4)],ankle,(198,51),(22,7),.733,mat=.377)
    A.tube('Botte • tirette',b,[(s*79,743,-31),(s*79,716,-38),(s*79,712,-44),(s*79,727,-44),(s*79,757,-31)],3.91,'592761',.25,7,13,.37)

def leg(A,s):
    trousers(A,s)
    greave(A,s)
    shoe(A,s)
