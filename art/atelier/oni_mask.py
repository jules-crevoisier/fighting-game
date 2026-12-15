"""Oni. Capuche de tempête et masque de la Tour à six pointes."""
from oni_ink import *

def hood(A):
    # y, half width, depth, centre z, front opening, peak, rolled edge and crown tug.
    pattern=[
        (29,1,1,-35,0,0,0,0),
        (31,22,32,-32,0,-1,0,2),
        (37,44,59,-24,.001,4,0,3),
        (43,55,72,-19,.124,4,3,3),
        (56,63,80,-20,.646,3,5,4),
        (73,67,86,-23,.925,4,8,2),
        (105,70,91,-19,1.116,1,8,2),
        (136,75,85,-20,1.083,3,7,5),
        (155,76,82,-23,.926,7,7,5),
        (170,80,89,-17,.821,10,5,5),
        (181,87,97,-13,.747,15,4,4),
        (191,96,98,-12,.764,18,3,3),
        (213,92,81,-8,.825,12,4,4),
    ]
    def folds(a,t):
        w=ridges(a,t,[(.299,.022,-2.61,.084,2),(.453,.028,-3.73,.131,-.4),(.612,.032,2.1,.089,.2),(.727,.021,-4.41,.054,.4),(.773,.034,4.35,.052,.25),(.872,.029,-5.27,.033,-.44),(.923,.031,3.8,.047,-.5)])
        w+=sin(6*a+t*5)*2.8+1.6*cos(a*3+12*t)
        return w*smooth(t*5)
    def hood_surface(u,v):
        y,w,d,z,gap,lip,roll,tug=np.moveaxis(spline(pattern,v[:,0:1]),-1,0)
        t=u*2-1
        a=pi+t*(pi-gap)
        dr=folds(a,v)
        x=(w+dr)*power(sin(a),.927)
        z=z+(d+dr)*power(cos(a),.781)+roll*abs(t)**3
        y=y+lip*abs(t)**3+tug*sin(a*3+.6)
        return np.stack((x,y,z),-1),a
    def hood_print(p,a,v):
        u=(a-pi)/(2*pi)
        q=.7-.21*v+.09*sin(3*a+9*v)+.073*cos(8*a+3*v)
        q+=.14*line(v-.291-.122*cos(a),.08,.12)
        tex=stain('4b2298','b77bff',q)
        tex=satin(tex,folds(a,v),.069)
        back=abs(u)
        tex=show(tex,'52239d',line(back-.09-.093*v,.025,.02)*.54)
        tex=ink_stitch(tex,back-.08-.094*v,.003,v,LILAC,44)
        tex=panel(tex,back-.091-.094*v,.002,LILAC)
        x,y,z=np.moveaxis(p,-1,0)
        # A continuous piece of cloth runs over the crown. Its two seams
        # flank the insignia and never split it down the middle.
        tex=show(tex,'cfadfd',MON(-x/31,(y-103)/36.8)*.79*smooth((-z-46)/12))
        tex=show(tex,'301654',band(v,.9,.921,.01)*.67)
        tex=ink_stitch(tex,v-.95,.005,a,LILAC,6)
        return weave(tex,a,v)
    def lining(u,v):
        p,a=hood_surface(u,v)
        p[...,0]*=.924;p[...,2]*=.926
        p[...,1]+=np.where(v<.67,4.1,-.38)
        return p,a
    def skin(p,a,v):return 1,smooth((p[...,1]-135)/71)
    A.surface('Capuche • sergé violet',2,hood_surface,hood_print,(610,314),(46,30),.061,.235,.84,skin=skin)
    A.surface('Capuche • doublure',2,lining,'221036',(0,0),(29,18),.09,.22,.46,inside=True,skin=skin)
    for s in (-1,1):
        vv=np.linspace(.188,1,32)[:,None]
        pp=hood_surface(np.full_like(vv,(s+1)*.5),vv)[0][:,0,:].copy()
        pp[:,2]+=.36
        def edging(p,a,v):
            rgb=stain('2d144f','9d67d7',(.4-.28*cos(a*2)))
            return show(rgb,LILAC,line(cos(a+.21),.122,.096)*.73)
        A.tube('Capuche • biais',2,pp,lambda v:1.55+2.35*smooth(v*4),edging,.19,7,38,.22,(62,194),skin)
    A.loft('Nuque',1,[(108,0,-10,28,34),(146,0,-11,47,51),(182,0,-11,55,55),(206,0,0,71,62)],INK,res=(17,9),skin=pivot(2,155,-58))

def enamel(A):
    # Teeth follow the round jaw. Alternating crowns meet without a through-gap.
    for top,count in [(True,12),(False,11)]:
        for i in range(count):
            angle=(i-(count-1)*.5)*.212
            fang=top and i in (1,count-2)
            half=.109 if not fang else .132
            def tooth(u,v):
                ang=u*2*pi-pi
                width=.06+.98*(1-v**1.43)**.788
                theta=angle+.045*v*angle+half*width*power(sin(ang),.766)
                length=22.3-3.1*abs(angle)+(7 if fang else 0)
                c=cos(theta)
                x=54.1*sin(theta)
                h=132.8-11.2*theta**2+1.55*(i%2)
                y=h+length*v if top else h+31.8-1.6*theta**2-length*v
                z=26.5+59.5*c+width*4.8*power(cos(ang),.78)+2.25*sin(v*pi)-7*v**3
                if fang:z+=2.7+6.25*v
                if not top:z-=1.04+4.37*(1-v)**3
                return np.stack((x,y,z),-1),ang
            def paint(p,a,v):
                k=.485+.276*cos(a)+.22*sin(v*pi)+.1*v
                rgb=stain('957694','fff7f9',k)
                return show(rgb,'f1a7be',smooth((.25-v)*6)*.33)
            A.surface('Émail • défense' if fang else 'Émail',2,tooth,paint,(24,37),(7,6),.319,.046,.43,wrap=True,caps=True,inside=not top)

def head(A):
    hood(A)
    A.loft('Boîte crânienne',2,[(40,0,-2,16,24),(58,0,-1,40,47),(83,0,5,53,60),(104,0,8,56,60),(133,0,11,54,58),(168,0,14,41,46)],'1b1127',res=(26,14),square=.8,mat=.35)
    def inside(p,a,v):
        q=stain('090713','241127',.35+.32*sin(4*a+v*3))
        return show(q,'ac1d52',smooth((.24-v)/.125)*.48)
    A.loft('Mâchoire',2,[(102,0,11,39,49),(118,0,16,50,54),(133,0,20,53.8,60),(148,0,21,53.6,61.1),(162,0,20,50,55),(174,0,18,42,49),(184,0,10,30,39),(190,0,9,17,26)],inside,tex=(204,98),res=(28,15),square=.91,mat=.211)
    enamel(A)
    for s in (-1,1):
        # The forehead and bridge are a single forged shell with sunken louvers.
        def lacquer(p,u,v):
            x,y,z=np.moveaxis(p,-1,0);x=abs(x)
            h=.735+.117*cos(5.4*u)+.1*cos(u*18+v*4)-.27*smooth((v-.666)/.33)
            h+=.095*band(u,.136,.328)+.224*band(u,.613,.702)
            rgb=stain('9d0f49','ff316b',h)
            rgb=show(rgb,'ff80b4',line(u-.137,.009,.006)*.689)
            rgb=show(rgb,'ff8cbb',line(v-.471,.012,.008)*band(u,.255,.44)*.81)
            rgb=show(rgb,'ce154f',line(u-.736,.092,.008)*.61)
            rgb=panel(rgb,v-.924,.011,'ffb6c8',.57)
            rgb=show(rgb,'431232',smooth((v-.943)*16))
            rgb=panel(rgb,u-.848,.009,'f485a6',.4)
            for x0,y0,k in [(5.9,71,1.),(18.9,69.3,.894)]:
                # The vents taper toward the muzzle.
                g=(y-y0)/(.8+13.2*k)
                f=(x-x0+g*1.7+(x0*.245)*g)/(3.91-.992*g)
                dist=np.sqrt(g**2+f**2)
                rgb=show(rgb,'fe87ab',smooth((1.21-dist)/.126))
                rgb=show(rgb,'3c0d29',smooth((1.072-dist)/.072))
                rgb=show(rgb,'0a0613',smooth((.854-dist)/.154))
            # Small scar cut through the lacquer.
            if s==-1:
                for q,r in [(.96,10.6),(-1.27,8.35)]:
                    k=(x-25)*q+(y-84)
                    d=abs(x-25)+abs(y-84)
                    rgb=show(rgb,'721138',line(k,.82,.59)*smooth((r*1.6-d)/3.3))
                    rgb=show(rgb,'ffbbd3',line(k-.81,.67,.55)*smooth((r*1.57-d)/3.3))
            return rgb
        cut(A,'Masque • laque vive',2,s,[
          [(0,44,22),(6,44,22),(12,44,21),(18,45,19),(23,46,16),(27,48,13),(30,50,10),(33,52,4),(30,54,-7)],
          [(0,50,46),(8,50,46),(15,50,44),(23,51,41),(30,52,38),(36,55,32),(39,56,27),(41,59,12),(37,60,-4)],
          [(0,62,68),(9,62,67),(17,62,65),(28,62,62),(37,63,53),(44,67,48),(48,69,39),(52,72,16),(46,71,0)],
          [(0,80,82),(9,79,80),(18,78,78),(28,76,74),(37,74,68),(47,75,59),(53,80,48),(56,83,24),(48,84,5)],
          [(0,104,89),(8,101,88),(16,94,84),(26,88,79),(36,83,72),(47,81,62),(55,91,47),(60,96,23),(52,96,7)],
          [(0,122,91),(8,121,90),(16,114,87),(21,102,83),(34,93,76),(46,87,64),(55,103,49),(62,108,27),(52,107,9)],
          [(0,127,87),(8,126,87),(16,119,84),(23,105,79),(35,97,72),(45,92,60),(53,107,45),(57,110,24),(51,111,8)],
          [(0,123,76),(7,121,76),(13,116,75),(22,100,72),(34,94,66),(45,88,56),(52,101,40),(54,109,20),(47,110,6)],
        ],lacquer,res=(27,22),tex=(356,262),mat=.462,crease=.087,outline=.72)
        cut(A,'Orbite',2,s,[
            [(5,96,77),(18,92,74),(31,86,71),(43,81,61),(53,90,44)],
            [(7,111,82),(18,106,82),(31,99,75),(43,92,66),(55,101,47)],
            [(9,122,80),(20,121,79),(31,118,74),(45,110,63),(55,108,46)],
            [(10,128,73),(22,123,73),(32,120,67),(45,116,58),(55,114,40)]
        ],'080513',res=(16,8),mat=.035,outline=.37)
        cut(A,'Iris • foudre',2,s,[
            [(17,114,82),(22,108,82),(31,102,78),(39,97,73),(44,94,67)],
            [(18,116,84),(24,112,84),(32,108,79.8),(39,102,74),(43,97,68)],
            [(19,117,82),(25,116,82.5),(33,113,78),(39,107,73),(42,100,65)]
        ],lambda p,u,v:stain('40eaf4','c5ffff',.1+.74*sin(v*pi)*sin(u*pi)),res=(11,4),tex=(92,38),mat=.048,outline=.17)
        def cheek(p,u,v):
            q=stain('a70944','fc265e',.483+.27*cos(u*8+v*2)+.18*(1-v))
            q=panel(q,u-.622,.011,'ff81a2',.54)
            q=show(q,INK,line(v-.42-u*.3,.071,.016)*smooth((u-.59)*29))
            return show(q,'ff9fbf',line(v-.344,.015,.013)*band(u,.313,.551)*.88)
        cut(A,'Masque • pommette',2,s,[
            [(3,120,76),(13,117,77),(24,119,74),(39,112,65),(51,98,51),(56,99,37),(49,106,12)],
            [(5,122,84),(15,120,82),(24,121,79),(39,115,70),(52,102,56),(61,105,42),(54,112,13)],
            [(7,126,85),(17,125,83),(27,123,79),(40,120,71),(52,112,58),(60,113,43),(60.5,119,18)],
            [(7,129,82),(19,128,79),(30,125,76),(40,122,68),(52,118,55),(61,115,41),(58,122,16)],
            [(4,129,75),(18,128,77),(29,125,71),(39,120,62),(48,118,51),(55,117,37),(46,123,12)]
        ],cheek,res=(16,8),tex=(168,74),mat=.531)
        def mandible(p,u,v):
            q=stain('21142e','5b3857',.47+.217*sin(u*13-v*2))
            q=show(q,'f5255a',line(v-.37-.08*sin(u*6),.189,.065)*band(u,.122,.681))
            q=panel(q,u-.72,.008,'8e6e9a',.78)
            return show(q,INK,line(u-.084,.019,.016))
        cut(A,'Masque • mandibule',2,s,[
            [(0,156,73),(12,155,72),(23,154,70),(36,150,62),(48,141,52),(56,127,35),(50,120,11)],
            [(0,162,80),(11,161,80),(24,158,76),(37,154,68),(52,143,54),(58,129,37),(57,120,12)],
            [(0,172,78),(10,171,78),(23,166,75),(36,162,66),(50,153,52),(57,139,36),(60,127,14)],
            [(0,181,70),(11,179,69),(21,175,67),(33,171,60),(47,160,52),(55,149,32),(56,138,10)],
            [(0,188,58),(10,186,57),(20,181,56),(32,176,49),(42,164,45),(49,155,30),(50,144,6)],
            [(0,181,41),(10,181,40),(20,178,38),(30,172,36),(40,160,33),(44,149,25),(43,143,5)]
        ],mandible,res=(17,11),tex=(176,93),mat=.578,outline=.57)

        # The tall pair leans back, the middle pair crosses out and the short pair flares at the temples.
        profiles=[
            [(25,66,48),(32,54,57),(41,39,55),(49,21,43),(54,5,23)],
            [(41,88,49),(52,75,55),(61,59,51),(72,44,38),(80,24,21)],
            [(48,110,39),(60,107,48),(74,98,44),(85,85,35),(96,66,21)],
        ]
        for j,path in enumerate(profiles):
            pts=np.array(path)*[s,1,1]
            def horn(p,a,v):
                k=.22+.153*cos(a*3.1-v*4)+.17*line(sin(a*1.5-v),.221,.084)+.115*v
                q=stain('110c1f','5b4967',k)
                q=show(q,'100a17',line(v-.209,.021,.022)+line(v-.307,.015,.014))
                q=show(q,'ba8e70',line(v-.254,.014,.021))
                return show(q,'c898ff',line(cos(a*1.5-v),.064,.053)*smooth(v*3)*.51)
            A.tube('Corne • jais',2,pts,lambda v:.46+(1-v)**.81*(13.85-j*1.22)*(1+.066*cos(v*5*pi)),horn,.434,10,12,.711,(68,108))
            d=unit(pts[1]-pts[0])
            A.cap('Embase • corne',2,pts[0]+d*1.1,d,8.84-j,16.2-j*1.15,'1d1223',.51,11,.36)
