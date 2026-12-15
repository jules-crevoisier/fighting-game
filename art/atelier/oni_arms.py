"""Oni. Manches gonflées, tambours de foudre et gants de prise articulés."""
from oni_ink import *
from fit import metric,to_game,spec,joint_names

joints=spec('oni')['skeleton_joints_m']
BIND=to_game([joints[k] for k in joint_names])*[400,-400,400]

def sleeve(A,s):
    up,fore=bone(s,3),bone(s,4)
    marks=[(.255,.026,-2.36,.06,.5),(.389,.03,2.41,.039,.41),(.488,.032,-4.13,.098,-.74),(.561,.037,2.87,.054,1.66),(.633,.026,-4.68,.095,1.5),(.736,.054,3.8,.076,-.93),(.772,.031,-5.56,.028,.8),(.822,.034,1.9,.04,-1.33),(.873,.024,-2.1,.018,-1.12)]
    def fold(a,v):
        q=a*s
        raw=ridges(q,v,marks)+1.88*sin(q*5-v*4.86)+1.433*cos(q*8+v*5)
        return raw*smooth((v-.041)/.146)*smooth((.924-v)/.047)
    def drape(a,v,y):
        return fold(a,v),2.88*sin(a*3+v*4)*sin(pi*v)
    def dye(p,a,v):
        q=roundangle(a-s*1.413)
        # Diagonal storm embroidery runs from the outer to the front of the arm.
        f=.676+.13*cos(q*4.1+v*5)+.119*sin(q*6-v*3.1)-.164*v
        cloth=stain('412179','9e5eec',f)
        if s==1:
            block=smooth((v-.547-.206*sin(s*q+.61))*83.1)
            cloth=show(cloth,'372258',block*.63)
        cloth=show(cloth,'1a1428',smooth((abs(q)-1.672-.088*sin(v*6))/.012)*.51)
        cloth=show(cloth,'211433',line(q-.67*s-.52*s*v,.121,.023)*.81)
        cloth=ink_stitch(cloth,q-.68*s-.52*s*v,.021,v,LILAC,37)
        cloth=show(cloth,'271932',band(v,.253,.397,.009)*.94)
        cloth=panel(cloth,v-.255,.008,'e0b0ff',.85)
        cloth=ink_stitch(cloth,v-.292,.009,a,LILAC,9)
        cloth=show(cloth,'f72c67',band(v,.359,.384,.006)*.86)
        # The right sleeve carries the three hooked clouds, the left the
        # striped numeral. Negative space separates the two embroidered panels.
        x=-s*q
        if s<0:
            mono=MON(x/.991,(v-.561)/.207)
            cloth=show(cloth,'26123a',MON((x+.056)/.98,(v-.572)/.213)*.91)
            cloth=show(cloth,'e0c3f5',mono*.951)
        else:
            cloth=show(cloth,'ebccef',BADGE(q/.986,(v-.566)/.233)*.922)
        z=x-.44*cos(v*5)
        for k,r,h in [(1.409,.158,'1d162b'),(1.411,.076,'ed3470'),(1.204,.033,'e7c7ff')]:
            cloth=show(cloth,h,line(z-k,r,.025)*band(v,.355,.78))
        cloth=panel(cloth,z-1.6,.024,'b798ea')
        cloth=show(cloth,'21182d',smooth((v-.822)*104))
        cloth=show(cloth,'c09ad1',line(v-.845,.008,.01))
        cloth=show(cloth,'84365f',band(v,.868,.901)*line(sin(a*20),.619,.18))
        cloth=ink_stitch(cloth,v-.912,.009,a,'977eb3',10)
        return weave(satin(cloth,fold(a,v),.087),a,v)
    rows=[(149,88,-3,20,27),(155,99,-3,37,42),(164,111,-2,49,55),(179,116,-2,58,63),(203,120,0,65,68),(231,128,0,67,71),(251,133,2,63,68),(266,137,1,65,67),(281,139,1,60,65),(290,142,0,54,60),(297,144,0,51,55),(303,145,0,50,54),(307,146,0,43,47),(310,146,0,34,41)]
    def weight(p,a,v):
        y=p[...,1]
        return np.where(y<245,1,fore),smooth((229-y)/67)*.142+smooth((y-292)/55)
    A.loft('Manche • orage '+('sud' if s<0 else 'nord'),up,[(y,s*x,z,w,d,-s*min(.244*w,13.3),.041*d) for y,x,z,w,d in rows],dye,tex=(538,303),res=(44,29),square=.88,sculpt=drape,mat=.151,crease=.225,skin=weight)
    def elbow(p,a,v):
        q=stain('1a1524','3f3652',.483+.294*cos(5*a))
        return panel(q,abs(sin(v*pi*6.28)),.218,'7b718e',.54)
    A.loft('Coude • nervures',up,[(259,132*s,0,33,35,-9*s),(286,139*s,0,41,41,-11*s),(304,144*s,0,39,42,-14*s),(320,149*s,0,39,41,-14*s),(337,155*s,1,36,39,-15*s),(357,163*s,2,32,31,-12*s)],elbow,(168,92),(24,15),.88,mat=.28,skin=pivot(fore,311,63))

def glove(A,s):
    b=bone(s,5)
    origin=BIND[b]
    x,y,z=origin
    def transform(points):
        return np.asarray(points)*[s,1,1]+origin
    def leather(p,a,v):
        q=stain('16101f','41364d',.433+.18*cos(a*3.31-v*2)+.18*cos(9*a))
        q=panel(q,v-.32,.016,'ac819e')
        q=show(q,INK,line(v-.64,.031,.011)*.64)
        return ink_stitch(q,v-.715,.022,a,'978193',6)
    def socket(p,a,v):
        h=p[...,1]-y
        return bone(s,4),smooth((10-h)/15)
    rows=[(-12,0,0,11,15),(0,0,0,18,22),(10,2,0,21,26),(21,4,0,22,29),(30,5,0,21,29),(36,4,0,17,26),(41,3,0,10,19)]
    metric(A,A.loft('Paume • cuir de prise',b,[(y+h,x+s*u,z+t,w,d,-s*.209*w,-.069*d) for h,u,t,w,d in rows],leather,(146,91),(22,12),.656,mat=.32,skin=socket))
    def plate(p,a,v):
        k=.36+.14*sin(3*a)+.173*cos(8*a+v*3)
        q=stain('211629','7b667e',k)
        t=(p[...,2]-z)/27
        q=panel(q,abs(t)-.827,.041,'c5aed3')
        q=panel(q,v-.333,.026,'dbb6c8')
        q=show(q,'29162c',band(v,.691,.886)*line(np.cos(t*pi*2),.881,.122))
        q=show(q,ROSE,line(v-.779,.051,.041)*line(np.cos(t*pi*2),.691,.117))
        return show(q,'ebb9e6',line(v-.62+.21*abs(t),.037,.041)*band(abs(t),.08,.468,.16))
    metric(A,A.loft('Diode • poing',b,[(y+2,x+11*s,z,5.1,17,-2*s),(y+5,x+15*s,z,8.2,21,-4*s),(y+15,x+19*s,z,10.2,28,-5*s),(y+26,x+20*s,z,10.74,28,-4*s),(y+34,x+17*s,z,10.1,26,-2*s),(y+39,x+12*s,z,6.8,22,-1*s)],plate,(174,115),(19,10),.484,mat=.64,skin=socket))
    def digit(p,a,v):
        q=stain('1b1524','56455f',.368+.26*cos(a*2.7+v*5))
        q=show(q,INK,line(sin(3.21*pi*v),.334,.08)*.863)
        q=show(q,'bc8c87',line(sin(3.21*pi*v+.26),.086,.164)*.47)
        q=show(q,'a02b56',band(v,.099,.183)*.66)
        return q
    def radius(t):
        return 6.119*(1-.108*t)*(1-.132*cos(3.216*pi*t)**8)*(1-.461*smooth((t-.927)*14))
    for j in range(4):
        offset=(j-1.5)*11.22
        l=[.91,1,.987,.87][j]
        pts=[(6+.298*offset,25,offset),(9+.232*offset,36,offset*1.048),(7+.204*offset,36+13*l,offset*1.066),(1+.18*offset,36+24*l,offset*1.021),(-5+.12*offset,36+33*l,offset*.962)]
        metric(A,A.tube('Doigt '+str(j+1),b,transform(pts),radius,digit,.44,8,17,.47,(44,93)))
    metric(A,A.tube('Pouce',b,transform([(0,8,11),(-5,17,23),(-10,26,28),(-16,35,27),(-19,42,19)]),lambda v:9.06-3.1*v,digit,.44,8,14,.46,(44,81)))

def gauntlet(A,s):
    b=bone(s,4)
    start=BIND[b]
    axis=unit(BIND[b+1]-start)
    e=unit(np.cross(axis,[0.,0.,1.]))
    f=np.cross(e,axis)
    # The strips of light are part of the unbroken metal barrel. Every slot,
    # polished raised rib and tuning lug uses the same local cylindrical frame.
    profile=np.array([
        (-10,29,33),(-7,37,41),(-2,46,49),(1,49,52),(4,50,53),
        (6,53,56),(10,54,56),(14,54,56),(17,53,55),(18,49,51),
        (20,48,50),(24,48,50),(26,48,50),(27,51,53),(30,51,53),
        (32,47,49),(34,46,48),(39,46,48),(41,46,48),(43,49,51),
        (46,49,51),(47,46,48),(49,45,47),(54,45,47),(56,45,47),
        (58,48,50),(61,48,50),(64,46,48),(69,43,45),(74,42,44),
        (78,38,40),(82,40,42),(85,40,42),(87,37,39),(91,34,36),
        (95,34,36),(98,36,38),(102,36,38),(105,30,32),(109,26,28),(113,19,21),
    ],float)
    def point(a,h,rx,rz):
        v=power(sin(a),.751)*rx
        w=power(cos(a),.751)*rz
        return start+v[...,None]*e+w[...,None]*f+h[...,None]*axis
    def barrel(u,v):
        a=u*2*pi-pi
        h,rx,rz=np.moveaxis(spline(profile,v[:,0:1]),-1,0)
        corner=smooth((.601-abs(cos(2*a)))/.42)
        bump=corner*band(h,6,68,6)*2.51
        return point(a,h,rx+bump,rz+bump),a
    def dye(p,a,v):
        h=np.sum((p-start)*axis,axis=-1)
        slope=.358+.213*cos(a*4)+.19*sin(a*9)+.032*sin(a*17)
        q=stain('191223','615370',slope)
        q=show(q,'251831',band(h,18,58,1.31))
        for t in (4,17,29,44,58,66,79,86,97,103):
            q=panel(q,h-t,1.12,'aea6c0',.576)
        q=show(q,'756486',band(h,7,10,.87)*.41)
        q=show(q,'a4696d',line(h-82,1.35,.547)*.75)
        q=show(q,'100c19',band(h,86,97,.7))
        q=show(q,'5a425d',band(h,87,96,.731)*smooth((sin(31*a+h*.315)-.15)/.41)*.56)
        corner=abs(cos(2*a))
        recess=smooth((corner-.254)*14.62)
        # Dark lips, saturated gaps, then a narrow bright filament.
        for t,c,k in [(22.22,'fc2056','ff8596'),(37.31,'36dfe6','affbff'),(51.65,'fc2056','ff8596')]:
            q=show(q,INK,line(h-t,4.52,.514))
            q=show(q,c,line(h-t,3.15,.59)*recess)
            q=show(q,k,line(h-t,1.18,.79)*smooth((corner-.432)*6.32))
        q=show(q,'34273f',band(h,11,63,1.32)*smooth((.322-corner)*22))
        q=show(q,'967d92',line(corner-.241,.037,.036)*band(h,9,65,1.05)*.64)
        q=show(q,'725672',line(sin(a*4),.546,.23)*band(h,63,74,1.15)*.64)
        q=show(q,'211631',line(sin(a*4),.261,.113)*band(h,61,73,1.03))
        q=show(q,ROSE,band(h,98.8,101.4,.554)*line(cos(a*2),.696,.046))
        return q
    metric(A,A.surface('Anneau • tambour',b,barrel,dye,(513,232),(44,len(profile)-1),.612,.061,.814,wrap=True,caps=True))
    for j in range(4):
        phi=pi*.25+j*pi*.5
        def rail(u,v):
            angle=2*pi*u-pi
            scale=.127+.043*cos(2*pi*v)
            a=phi+scale*power(sin(angle),.47)
            h=7+56*v
            rx=np.interp(h,profile[:,0],profile[:,1])
            r=rx+1.5+power(cos(angle),.61)*3.47+2.7*cos(pi*v)**6
            return point(a,h,r,r+2),angle
        def rail_print(p,a,v):
            q=brushed(p,a,v)
            q=show(q,'ae8672',line(v-.141,.029,.022)+line(v-.868,.027,.02))
            q=panel(q,v-.25,.033)
            q=panel(q,v-.767,.033)
            return show(q,'9a8393',band(v,.37,.681)*line(a,.279,.14)*.79)
        metric(A,A.surface('Gantelet • tirant',b,rail,rail_print,(59,106),(9,14),.663,.064,.42,wrap=True,caps=True))
        for h,r in ((11,59.42),(58,54.1)):
            d=unit(e*sin(phi)+f*cos(phi))
            pos=point(np.array(phi),np.array(h),r,r+2)
            metric(A,A.cap('Gantelet • tête hexagonale',b,pos-d*1.61,d,4.28,5.42,'89685e',.721,6,.22))
    # Four small flares form a crown on the wrist. The cuff narrows toward
    # the hand so it never envelopes the knuckles in a flexed guard.
    for j in range(4):
        phi=j*pi*.5
        def bandage(u,v):
            angle=2*pi*u-pi
            tw=power(sin(angle),.55)
            a=phi+(.603-.11*v)*tw
            h=57+23*v+3.8*abs(tw)-4.5*sin(v*pi)*cos(angle)
            r=49.1-9.5*v+(1.51+power(cos(angle),.68)*4.7)*smooth(v*9)*smooth((1-v)*9)
            return point(a,h,r,r+2),angle
        def cuff(p,a,v):
            t=power(sin(a),.55)
            q=stain('2c1f3a','67537c',.68-.24*abs(t))
            q=panel(q,v-.48+.212*abs(t),.044)
            q=show(q,'d7b4ad',line(v-.63+.213*abs(t),.03,.026)*.713)
            q=panel(q,abs(t)-.827,.034)
            return q
        metric(A,A.surface('Gantelet • écaille',b,bandage,cuff,(93,64),(12,8),.694,.091,.37,wrap=True,caps=True))

def arm(A,s):
    sleeve(A,s)
    gauntlet(A,s)
    glove(A,s)
