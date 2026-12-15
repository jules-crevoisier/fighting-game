from wardrobe import *
def build():
    anchors=[[0,404,0],[0,404,0],[0,151,7]]
    for s in (-1,1):
        anchors.extend([(89*s,231,0),(143*s,322,0),(185*s,411,4),(48*s,405,0),(78*s,609,9),(84*s,756,0)])
    A=Studio('kiba',810,2.61,anchors)
    def muzzle(a,v,y):
        dr=field(abs(a),[(0,.208,6),(.57,.11,-3.3),(.96,.19,4.7)])*sin(v*pi)
        dr+=field(v+.053*cos(a*3),[(.435,.046,-2.4),(.515,.043,2.7),(.74,.026,-2.5)])*np.maximum(0,cos(a))
        return dr,0
    A.loft('Masque • obsidienne',2,[(100,0,1,26,34),(116,0,8,33,45),(137,0,9,39,54),(149,0,10,40,54,0,2),(160,0,19,39,51),(171,0,33,35,48),(179,0,39,30,51),(184,0,42,24,44),(189,0,37,22,44),(197,0,28,21,37),(206,0,15,14,24)],'282628',tex=(3,3),res=(48,27),square=.83,sculpt=muzzle,mat=.47,crease=.49,outline=.61)
    cowl(A,[(76,.24,.31,-7,0,0,0,0),(79,23,32,-7,0,.34,.86,.27),(88,37,55,-5,0,.72,1,.35),(106,45,65,0,.004,1.4,8,.84),(128,52,68,-1,.46,0,6,1.2),(151,57,73,-1,.735,0,6,2.1),(171,62,69,-4,1.23,1,13,2.4),(181,59,61,-8,1.19,7,13,2),(187,51,60,-6,1.03,13,18,2),(202,53,51,-6,.925,14,23,1),(227,51,54,-7,.794,20,19,1)],.067,'e9e9e6',lining='29282e',colorline='69686a',res=(52,34))
    for s in (-1,1):
        A.loft('Pavillon',2,[(55,s*31,-3,.66,.72),(63,s*31,-4,4.2,7),(84,s*31,-3,10.8,15),(100,s*31,1,11,13),(111,s*31,-1,7,9)],DARK,tex=(100,132),res=(18,13),mat=.24)
    A.loft('Cou',1,[(151,0,4,25,24),(206,0,6,29,25),(238,0,0,41,38)],DARK,res=(18,8),skin=pivot(2,190,-48))
    # The undershirt has its own cloth compression at the diagonal tuck.
    def tuck(a,v,y):
        gather=field(v+.066*sin(a*2.7+.3),[(.623,.037,-2.61),(.69,.027,2.38),(.791,.025,-2.32),(.885,.044,1.8)])
        return gather+(1.33*sin(6*a+v*3)+cos(7*a-v)),1.24*sin(5*a+v*3)
    A.loft('Kimono croisé',1,[(177,0,0,28,28),(205,0,0,57,45),(231,0,0,87,58),(265,0,2,89,61),(292,0,0,85,58),(326,0,0,77,50),(346,0,0,79,51,0,0,-6),(363,0,1,75,47,-2,2),(384,0,0,79,52,1,0,4),(419,0,0,75,54)],'424347',(710,332),(40,32),.79,sculpt=tuck,crease=.36,skin=pivot(0,363,84))
    # Cutaway bolero with two folded standing lapels, overlapping the undershirt.
    for s in [-1,1]:
        def jacket(u,v):
            y,start,w,d,hem,lapel=np.moveaxis(spline([(181,.55,56,52,3,7),(198,.57,69,55,2,12),(222,.497,94,58,1,14),(245,.376,102,64,6,6),(273,.324,99,66,2,7),(310,.309,87,59,0,4),(345,.336,84,59,6,5),(354,.343,84,58,6,5)],v[:,0:1]),-1,0)
            k=u if s==1 else 1-u
            a=(start+(pi-start)*k)*s
            dr=(sin(a*9+v*3)+cos(a*5-v*3))*1.6+field(abs(a)+.21*v,[(1.026,.061,-2.2),(.84,.076,2)])
            x=power(sin(a),.89)*(w+dr)
            z=power(cos(a),.76)*(d+dr)+lapel*(1-k)**4
            y=y+hem*cos(a)+2*sin(4*a+v*2)+7*sin(a)**2*(1-v)
            return np.stack((x,y,z),-1),a
        A.surface('Veste courte',1,jacket,'ededea',(391,326),(31,25),.06,.54,.88)
    # The straps are adapted to the envelope after the Cloth simulation.
    A.loft('Ceinture',0,[(373,0,0,78,54),(379,0,0,83,60),(394,0,0,85,61),(402,0,0,81,58)],'3b3939',(512,66),(40,10),.74,mat=.36)
    # A short apron at the front and back and an overlapping pair at the hips.
    for s in (-1,1):
        def tab(u,v):
            k=(2*u-1)*s
            x=k*(31+8*v+1.22*sin(v*pi))
            y=393+102*v+1.43*sin(pi*u)-v**6*k*k*3.
            z=s*(60+18*v+6*sin(2.26*v)-6.4*k*k)
            return np.stack((x,y,z),-1),k
        A.surface('Plastron • jupe' if s>0 else 'Tablier • dos',0,tab,'232329',(3,3),(16,16),.43,.34,.57)
        def panel(u,v):
            k=(2*u-1)*s
            torn=15.3*abs(k)+2.63*sin(k*24)+11.78*smooth((-sin(k*12)+.44)/1.369)
            torn+=17*np.exp(-((k-.76)/.056)**2)+22*np.exp(-((k+.21)/.041)**2)
            x=k*(31+6.6*sin(v*4.25))+.7*sin(u*5.)+5*v
            y=425+v*144-v**5*torn
            z=s*(64+12*v+2.35*sin(11*u+v)+3.6*sin(v*4)+.94*sin(21*u-.67*v)+2*k)
            return np.stack((x,y,z),-1),k
        A.surface('Pan de lin' if s>0 else 'Pan de lin • dos',0,panel,'3b3736',(3,3),(34,19),.084,.3,.86)
    for s in (-1,1):
        def cover(u,v):
            k=u if s==1 else 1-u
            a=(k-.451)*2.71
            x=s*(54+21*v+(41+3.1*v)*cos(a)+1.85*sin(k*9.-v*3))
            tear=19.7*smooth((sin(k*28+2)+1)*.551)+12.89*cos(k*17+2)+13*sin(k*144+1)
            y=401+v*(123+6*sin(k*6))-v**6*(tear+9*k)
            z=2-(62+5*v)*sin(a)+2.11*sin(k*15+v*3)
            return np.stack((x,y,z),-1),a
        A.surface('Pan de lin • flanc',bone(s,6),cover,'403b39',(3,3),(30,14),.08,.38,.76,pivot(0,421,-56))
    for s in (-1,1):
        up,fore,hand,thigh,calf,foot=[bone(s,j) for j in range(3,9)]
        def sleevefold(a,v,y):
            sag=(sin(a*4+v*4)-sin(a*8+v*2))*1.12*field(v,[(.67,.33,1)])
            pleat=field(a*s-.392*v,[(.572,.145,-2.45),(.731,.159,1.14),(1.637,.133,-1.69)])
            return sag+pleat*sin(v*pi),1.2*sin(5*a+v*3)*sin(v*pi)
        A.loft('Manche courte',up,[(202,84*s,0,13,16),(207,86*s,0,25,33,-1*s),(225,91*s,0,31,42,-5*s),(243,97*s,0,33,43,-9*s),(271,110*s,0,35,43,-12*s),(286,113*s,0,36,42,-13*s),(291,114*s,0,36,42,-13*s)],'ededea',(372,227),(36,22),.95,sleevefold,.079,.35,skin=pivot(1,212,-49))
        A.loft('Sous-bras',up,[(239,97*s,0,17,19),(272,113*s,1,25,26),(299,129*s,0,24,24),(321,141*s,0,15,17),(330,143*s,0,13,16)],'303034',(220,144),(24,15),.76,mat=.52)
        if s==1:
            for j in range(4):
                x,y=93+j*10.1,199+j*19.7
                def scale(u,v):
                    a=u*(pi+.38)-.19
                    f=power(sin(a),.845)
                    g=power(cos(a),.845)
                    t=remap(v,(0,-5),(.103,-1.38),(.23,.36),(.81,.8),(.95,.12),(1,-1.63))
                    end=smooth((.161-np.minimum(u,1-u))/.15)
                    return np.stack((x+10.58*v+(39+t)*f,
                        y+25.15*v-16.35*f+2.35*(1-2*v)*end,
                        (48.5+t*1.1-.7*j)*g),-1),a
                A.surface('Épaulière • segment '+str(j),up,scale,'e7e5df',(3,3),(20,9),.43,.23,.69)
        A.cap('Coude',fore,(s*126,322,0),(s,0,0),36,15,STONE)
        A.cap('Coude • joint',fore,(s*161,322,0),(s,0,0),1.9,12,'18181f')
        A.cap('Coude • axe',fore,(s*163,322,0),(s,0,0),1.4,7,STEEL)
        A.loft('Avant-bras',fore,[(315,139*s,0,11,13,-4*s),(326,146*s,0,21,23,-7*s),(339,153*s,0,23,24,-7*s),(358,163*s,1,20,20,-7*s),(391,179*s,2,14,15,-5*s),(402,184*s,3,14,16,-4*s),(414,186*s,4,13,13,-5*s)],'25252b',(339,212),(32,19),.73,mat=.59)
        fingers(A,s,anchors[hand],mech=True)
        pantskin='37373c'
        pants(A,s,[(378,41,0,31,39),(417,47,0,47,58),(496,60,2,48,57),(542,68,6,43,51),(562,70,6,41,47),(578,74,7,34,41),(598,76,8,28,33),(608,77,8,19,21)],pantskin)
        def armor(u,v):
            k=u if s>0 else 1-u
            a=1.235*(k-.5)
            x=s*(73+31*v+31*sin(a)+7*sin(v*2.39))
            y=396+100*v-6*k
            z=(34+9*v-.82*sin(u*7)+19*cos(a*3.1)-51*k)
            return np.stack((x,y,z),-1),a
        A.surface('Cuissard',thigh,armor,'222127',(3,3),(13,14),.43,.21,.76,pivot(0,415,-45))
        shin='34333b'
        A.loft('Grève',calf,[(596,78*s,9,15,21),(621,79*s,6,24,27),(639,80*s,4,28,35),(659,81*s,2,27,34),(677,81*s,1,21,26),(733,84*s,2,15,16),(757,84*s,0,16,19)],shin,(322,304),(26,21),.73,mat=.57)
        A.loft('Genouillère',calf,[(576,77*s,17,13,15),(587,77*s,19,23,18),(607,78*s,21,27,24),(629,79*s,19,21,22),(645,79*s,18,14,17)],shin,(237,151),(22,14),.68,mat=.49)
        for side in (-1,1):
            A.tube('Vérin',calf,[(s*82+side*12,650,-24),(s*84+side*8,742,-17)],3.3,STEEL,.73,8,7)
        A.cap('Genou • disque',calf,(s*54,609,8),(s,0,0),52,18,STONE)
        footpaint='37373d'
        A.loft('Tabi',foot,[(737,s*84,0,12,11),(755,84*s,-1,20,19),(772,87*s,3,23,27),(782,91*s,13,24,39),(791,93*s,17,25,41),(798,94*s,15,24,43),(807,94*s,16,22,42),(809,94*s,17,21,40)],footpaint,(296,161),(28,16),.62,mat=.42)
        for j in [-1,1]:
            x=94*s+j*13
            A.loft('Tabi • bout',foot,[(786,x,51,7.86,13),(790,x+s,59,12.3,21),(799,x+s,65,12.8,24),(805,x+s,65,12.6,24),(809,x+s,65,12,22)],STONE,res=(16,9),square=.72,mat=.31)
    # A closed ornamental prop. Its external material is hand-painted in porcelain.py.
    A.tube('Étui',0,[(-179,414,-79),(-19,400,-83),(60,392,-71),(101,384,-61)],10.6,STONE,.51,14,24)
    A.tube('Garde',0,[(100,385,-61),(207,363,-56)],9.4,DARK,.38,16,9)
    A.cap('Cercle',0,(99,384,-61),(1,-.169,0),5,24,STONE)
    A.save()
if __name__=='__main__':build()
