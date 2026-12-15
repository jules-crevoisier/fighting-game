"""Silhouette, pièces en creux et articulations de Kiba, espace du mannequin.
La reprise de couture se fait après la pose du tissu et avant l'ajout du liseré.
Les gestes utilisent les mêmes pivots que le patron fourni.
"""
from etch import *

def bias_cut(A):
    for p in A.parts:
        name=p['name']
        x,y,z=p['p'].T
        u,v=p['uv'].T
        s=-1 if x.mean()<0 else 1
        if name=='Manche courte':
            # L'emmanchure part du trapèze, s'infléchit en arrivant sur
            # le deltoïde et bascule en biais jusqu'au biceps.
            x0=x.copy()
            y-=smooth((abs(x0)-.083)/.145)*.033*smooth((1.438-y)/-.079)
            x-=s*(.011+.027*smooth((1.374-y)/-.1))
            x-=s*.021*smooth((.29-v)/.254)
            y-=.016*smooth((s*x0-.138)/.135)*smooth((.351-v)/.219)
            y+=.029*smooth((.188-s*x0)/.065)*smooth((.203-v)/.194)
            y+=.043*smooth((.258-abs(x))/.114)*smooth((.467-v)/.259)
            z+=.012*smooth((.34-v)/.332)
            z+=.008*smooth((.711-v)/.422)*smooth(z/.078)
            # Pli de tension médian déplacé vers l'ourlet.
            fold=field(abs(x)-.038*(1-v)+.027*v,[(.218,.014,-.006),(.196,.017,.004)])
            z+=fold*smooth((z-.024)/.037)*sin(v*pi)
            normals(p,.82)
        elif name=='Veste courte':
            edge=smooth((abs(x)-.104)/.075)*smooth((y-1.383)/.086)
            x+=s*.019*edge
            y-=.003*edge
            y+=.009*smooth((.14-abs(x))/.059)*smooth((y-1.388)/.101)
            # Relief d'une pince oblique rejoignant la taille.
            z+=field(abs(x)+.368*(y-1.26),[(.148,.019,.008),(.128,.009,-.005)])*smooth((z-.028)/.059)*sin(pi*v)
            normals(p,.58)
        elif name.startswith('Épaulière • segment'):
            old=abs(x).copy()
            x[:]=.207+(old-.23)*.854-.018*smooth((y-1.343)/.141)
            y-=.003+.013*smooth((old-.229)/.098)
            z[:]=(z+.015)*.963-.012
            normals(p,.65)
        elif name=='Sous-bras':
            ctr=np.interp(y,[1.115,1.15,1.213,1.262,1.35],[.367,.357,.333,.286,.251])
            width=1-.239*smooth((1.263-y)/.08)
            x[:]=s*ctr+width*(x-s*ctr)-s*.016*smooth((y-1.129)/.082)
            z[:]=-.018+width*(z+.018)
            normals(p,.87)
        elif name=='Avant-bras':
            ctr=np.interp(y,[.887,.951,1.026,1.127,1.176],[.477,.462,.421,.376,.353])
            flex=smooth((y-1.079)/.078)
            width=.976-.305*flex
            x[:]=s*ctr+width*(x-s*ctr)-s*.011*smooth((y-.92)/.17)
            z[:]=-.017+width*(z+.017)
            normals(p,.87)
        elif name.startswith('Coude'):
            x[:]=.36*s+(x-.367*s)*.963
            y[:]=1.145+(y-1.145)*1.034
            z[:]=-.018+np.sign(z+.018)*abs(z+.018)*1.08
        elif name=='Masque • obsidienne':
            # Maintenir le casque intérieur sous la nouvelle courbe de nuque.
            z+=.027*smooth((.03-z)/.127)*smooth((y-1.530)/.074)
            x*=1.-.06*smooth((y-1.670)/.034)
            y-=.011*smooth((y-1.654)/.058)
            # Zygomatiques hauts et plan du chanfrein volontairement étroit.
            reach=smooth((z-.111)/.062)
            x*=1+reach*(.041-.186*smooth((1.587-y)/.042))
            peak=field(abs(x),[(.0,.008,.0034),(.021,.006,-.0031)])
            y-=.004*reach
            z+=reach*(.003+peak)*smooth((1.592-y)/.067)
            y+=.004*smooth((1.507-y)/.025)*smooth((z-.086)/.043)
            normals(p,.78)
        elif name.startswith('Pavillon'):
            # L'inclinaison des oreilles reste lisible de profil.
            k=smooth((y-1.67)/.149)
            z+=.032+.068*k
            x+=s*.004*(k-.42)
            normals(p,.67)
        elif name.startswith('Capuche'):
            # Pointe au-dessus du regard, deux retombées continues. Reprendre
            # la doublure et le biais par la même fonction empêche une fente.
            w=smooth((z-.055)/.105)
            h=smooth((y-1.52)/.132)
            y+=.006*w*h
            x*=1-.117*field(y,[(1.578,.039,1.)])*smooth((z-.019)/.073)
            z+=.024*smooth((-z-.031)/.112)*smooth((y-1.436)/.13)
            z+=.022*w*smooth((y-1.588)/.087)
            # Dos de la coiffe taillé en biais sous les oreilles. Conserver
            # l'épaisseur des deux panneaux de part et d'autre du pli.
            nape=smooth((-z+.025)/.149)*smooth((y-1.447)/.081)
            z+=nape*(.019+.026*smooth((y-1.54)/.156))
            x*=1.-.023*nape
            # Adoucir le sommet du revers tout en gardant la pointe.
            z+=.009*w*smooth((y-1.571)/.064)*(1.-smooth((y-1.636)/.039))
            z+=.008*smooth((-z+.037)/.17)*field(y,[(1.578,.016,1.),(1.514,.011,1.)])
            x*=1.029
            if name in ('Capuche • sergé','Capuche • doublure'):normals(p,.68)

def visage(A):
    p=find(A,'Masque • obsidienne')
    M=Mount(A,p)
    # Sur la visière, le chanfrein métallique coupe la forme des deux pommettes.
    ridge=M.relief('Masque • chanfrein',[(.488,.333),(.48,.391),(.488,.47),(.487,.583),(.489,.615)],
                 [(.512,.333),(.52,.391),(.512,.47),(.513,.583),(.511,.615)],'39373d',3.31,-.62,(9,10),.28,.33,.23,1.47)
    i=Ink(ridge,'302e35',(84,148))
    i.poly([(.142,.046),(.488,.156),(.472,.887),(.334,.902),(.229,.503)],'524f54')
    i.poly([(.564,.093),(.823,.032),(.844,.509),(.659,.865),(.539,.918)],'39353a')
    i.path([(.092,.251),(.239,.431),(.249,.785)],'878285',1,.84)
    i.path([(.058,.383),(.109,.568),(.193,.898)],'111117',2)
    i.path([(.124,.93),(.761,.945)],'7d787f')
    i.end(.78,.93)
    for s in (-1,1):
        m=Mount(A,p,s<0)
        jaw=m.relief('Mâchoire • écaille basse',[(.516,.759),(.541,.72),(.576,.666),(.621,.622),(.658,.551)],
            [(.523,.81),(.571,.791),(.59,.751),(.649,.691),(.703,.536)],'888388',5.4,-.46,(6,13),.5,.57,.34,.81)
        j=Ink(jaw,'77757a',(85,152))
        j.poly([(.02,.0),(.622,.086),(.871,.41),(.2,.683),(.301,.286)],'bab8b5')
        j.poly([(.73,.391),(.98,.602),(.829,.959),(.213,.843)],'4a484c')
        j.path([(.077,.071),(.521,.184),(.702,.326),(.864,.474)],'efedeb',1)
        j.path([(.1,.356),(.448,.501),(.673,.659),(.833,.638)],INK,2)
        j.end(.87,1.02)
        # Entaille guidant le regard sans transformer l'optique en grand œil rond.
        m.seam('Masque • rainure',[(.519,.38),(.545,.401),(.586,.374),(.621,.326)],'111015',1.18,3.8,11)
        m.seam('Masque • tempe',[(.584,.427),(.632,.404),(.682,.337)],'958f90',1.24,2.1,10)
    chin=find(A,'Mâchoire • menton')
    i=Ink(chin,'8d898c',(87,51))
    i.poly([(.013,.113),(.074,.455),(.222,.686),(.753,.662),(.924,.426),(.99,.118)],'b3b0ae')
    i.path([(.007,.682),(.237,.857),(.732,.849),(.983,.665)],'302d34',2.)
    i.end(.8)
    # Habillage de la coiffe, pincée dans le dos.
    shell=find(A,'Capuche • sergé')
    tex=Ink(shell)
    tex.path([(.499,.008),(.499,.374),(.497,.611),(.5,.976)],'4d494a',1,.83)
    tex.sewn([(.493,.137),(.493,.471),(.489,.702),(.494,.91)],5.,2.46,'76737a',.58)
    for side in (-1,1):
        def flip(points):return [(x if side<0 else 1-x,y) for x,y in points]
        tex.poly(flip([(.292,.422),(.238,.507),(.249,.576),(.264,.51)]),'a7a5ab',.57)
        tex.poly(flip([(.19,.587),(.218,.664),(.351,.683),(.282,.645)]),'87858f',.42)
        tex.path(flip([(.296,.645),(.358,.72),(.467,.752)]),'75737e',1,.67)
        tex.hatch(.16 if side<0 else .834,.542,4,(.0038,.003),(.011,-.024),'535361',.52)
    tex.end(.36)
def pivots(A):
    for s in (-1,1):
        up,fore=bone(s,3),bone(s,4)
        # Disque de flexion visible, bague en métal sombre et gorge avant.
        c=[s*.355,1.141,.017]
        axis=[s*.197,.159,1]
        for j,(r,d,color) in enumerate([(30.8,4.59,'15141a'),(26.9,8.35,'49464b'),(21,10.18,'24242b'),
                                         (15.1,12.41,'535257'),(8.7,14.4,'1a191e'),(5.1,16.,'bb5143')]):
            stud(A,'Coude • axe' if j in (1,3) else 'Coude • pivot',fore,c,axis,r,color,d,14 if j<3 else 10,.61,.41)
        for t in (0,1):
            # Deux montants extérieurs et le renfort arrière libèrent le coude.
            m=Mount(A,find(A,'Sous-bras',s),s<0)
            a=.465+.132*t
            m.seam('Sous-bras • gaine',[(a,.532),(a+.004,.701),(a-.009,.946)],'131217',9.3,1.67,9,.48,.42,8)
            m.seam('Sous-bras • renfort',[(a,.581),(a+.004,.683),(a-.003,.821)],'817f87',6.6,6.45,8,.74,.36,7)
            m.seam('Sous-bras • bague',[(a,.598),(a,.654)],'37353c',8.49,5.,4,.58,.23,7)
            m.seam('Sous-bras • bague',[(a,.775),(a-.003,.849)],'37353c',8.49,5.,4,.58,.23,7)
        m=Mount(A,find(A,'Sous-bras • coque',s))
        m.tab('Sous-bras • serrure',.184,.489,.252,.771,'38373c',depth=4,res=(5,4),mat=.67)
        m.tab('Sous-bras • potence',.3,.537,.55,.661,'aeabad',depth=3.5,res=(8,5),mat=.52)
        body=Mount(A,find(A,'Avant-bras',s),s<0)
        # Le joint interne suit l'avant-bras lors de la fermeture des doigts.
        for u in (.186,.267):
            body.seam('Avant-bras • rail',[(u,.17),(u+.016,.418),(u+.037,.641),(u+.091,.832)],'17171d',5.9,1.31,13,.46,.31,7)
            body.seam('Avant-bras • âme',[(u+.01,.292),(u+.022,.484),(u+.032,.6)],'68666b',4.6,4.1,8,.66,.23,6)
        shell=Mount(A,find(A,'Avant-bras • émail',s))
        t=shell.relief('Avant-bras • serrure',[(.204,.313),(.211,.468),(.217,.558)],
          [(.317,.362),(.333,.475),(.312,.617)],'414046',depth=2.9,res=(6,7),mat=.47)
        i=Ink(t,'37353a',(52,83))
        i.rect(.283,.154,.745,.769,'121116',border='222126',bevel=.078)
        for u in [.31,.48,.66]:
            i.path([(u,.256),(u,.64)],'74716f',2,.87)
        i.end(.87,1.2)
        shell.seam('Avant-bras • nervure',[(.356,.374),(.446,.461),(.441,.684),(.471,.782)],'8b898c',1.31,1.1,13,.32,.26,5)
        for k in (.415,.804):
            shell.stud('Avant-bras • rivet',(k,.63),3.7,'4c494d',2.4,.74,8)
            shell.stud('Avant-bras • rivet',(k,.63),2.1,'17161b',1.7,2.24,7)
        m=Mount(A,find(A,'Main • paume',s),s<0)
        for t in range(4):
            u=.579+t*.111
            m.stud('Gantelet • articulation',(u,.807),4.8,'3f3c42',3.3,6.59,8)
            m.stud('Gantelet • articulation',(u,.807),2.7,'19181f',2.16,9,7)
        tex=Ink(find(A,'Manche courte',s),mirror=s<0)
        tex.poly([(.376,.349),(.443,.647),(.48,.748),(.457,.662)],'8a8b94',.6)
        tex.hatch(.486,.697,4,(.004,.003),(.019,-.048),'64646f',.68)
        tex.sewn([(.019,.908),(.96,.908)],4.81,2.3,'4c4a51',.63)
        tex.end(.36)

def finishes(A):
    visage(A)
    pivots(A)
    # Les plaques latérales ont été découpées sur le corps, sans élargir le
    # diamètre des articulations. La silhouette converge à la cheville.
    for p in A.parts:
        name=p['name']
        b=int(p['bones'][0,0])
        x,y,z=p['p'].T
        s=np.sign(x.mean())
        if b in (7,13):
            mid=.202+.018*smooth((.492-y)/.363)
            q=smooth((y-.126)/.227)
            factor=.94-.13*q
            x[:]=s*mid+factor*(x-s*mid)-s*(.005+.008*q)
            if name.startswith('Genou'):
                # Conserver un axe de rotation circulaire.
                if name not in ('Genouillère','Genou • carénage'):
                    y[:]=.484+(y-.484)*.879
                if name=='Genou • carénage':
                    q=smooth((.476-y)/.051)
                    x[:]-=q*.149*(x-s*.19)
            shaft=smooth((.387-y)/.11)*smooth((y-.111)/.062)
            if name.startswith('Grève'):
                z+=smooth((-z+.002)/.049)*.021*shaft
            if name.startswith('Vérin'):
                z-=.023*shaft
        if b in (8,14):
            if name=='Tabi • bout':
                # Le bord frontal est arrondi alors que la rainure entre les
                # deux doigts se prolonge jusque sous la semelle.
                axis=x.mean()
                u,v=p['uv'].T
                x[:]=axis+(x-axis)*(.936-.162*smooth((z-.124)/.061))
                z-=.013*smooth((abs(x-axis)-.012)/.023)*smooth((z-.083)/.072)
                y+=.005*smooth((z-.144)/.034)*smooth((.48-v)/.18)
                normals(p,.77)
            if name=='Tabi':
                x[:]-=.007*smooth((y-.039)/.056)*s
                normals(p,.72)
def boots(A):
    for s in (-1,1):
        calf=bone(s,7)
        ankle=bone(s,8)
        m=Mount(A,find(A,'Grève',s),s<0)
        # Rebord chromé et joint vertical courent de chaque côté de la coque.
        for u in (.353,.65):
            t=-1 if u<.5 else 1
            ribbon=m.seam('Grève • jonc',[(u+.058*t,.361),(u+.009*t,.578),(u,.724),(u-.021*t,.894)],'14131c',2.45,5.08,13,.44,.28,5)
            m.seam('Grève • reflet',[(u+.026*t,.464),(u-.011*t,.591),(u-.018*t,.729)],'77757d',1.33,6.21,9,.76,.22,5)
        for h in (0,1):
            # Mouvement d'accordéon à l'arrière du genou.
            center=.189*s
            x=center+s*(.021-.042*h)
            pipe(A,'Genou • cartouche',calf,[(x*1000,427,-38),(x*1000,468,-53),(x*1000,494,-51),(x*1000,529,-37)],18.5,'1c1c24',.54,10,8)
            for i in range(3):
                y=450+i*18.7
                pipe(A,'Genou • anneau',calf,[(x*1000,y,-48),(x*1000,y+8.8,-52)],20.,'4d494f',.58,10,2)
        # La pièce centrale ne bouche pas le creux du talon.
        p=find(A,'Tabi',s)
        m=Mount(A,p,s<0)
        heel=m.relief('Tabi • sabot',[(.714,.313),(.649,.691),(.632,.836)],[(1.156,.309),(1.205,.686),(1.23,.848)],
                '49494c',8.68,.74,(13,7),.67,.43,.21,1.81)
        i=Ink(heel,'4b4b50',(182,68))
        i.poly([(.012,.197),(.196,.193),(.324,.296),(.459,.68),(.52,.713),(.48,.818),(.051,.752)],'676768')
        i.poly([(.592,.258),(.8,.218),(.82,.67),(.686,.889)],'34343b')
        i.path([(.074,.112),(.312,.21),(.397,.537),(.593,.54),(.714,.34),(.953,.283)],'25242b',2)
        i.path([(.089,.165),(.281,.239),(.342,.462)],'a6a6a3',1)
        i.rect(.416,.064,.677,.395,'1e1e25',bevel=.024)
        i.rect(.453,.136,.628,.296,'a44939')
        i.end(.92,.74)
        for k in (.206,.73):
            u=Mount(A,heel)
            u.stud('Tabi • pivot',(k,.63),5.68,'242329',2.75,.43,9)
            u.stud('Tabi • pivot',(k,.63),3.12,'66636a',1.96,2.1,7)
        for u in (.309,.691):
            m.seam('Tabi • sillon',[(u,.449),(u,.511),(u,.662),(u,.731)],'16151b',2.8,1.19,7,.48,.42,6)
            m.tab('Tabi • patte',u-.081,.599,u+.062,.752,'615f68',depth=4.72,res=(7,5),mat=.55)
        m.tab('Tabi • raccord',.439,.042,.561,.269,'2e2e33',depth=4.61,res=(7,6),mat=.63)
        for toe in [p for p in A.parts if p['name']=='Tabi • bout' and np.mean(p['p'][:,0])*s>0]:
            m=Mount(A,toe,s<0)
            q=m.relief('Tabi • segment',[(.132,.127),(.199,.354),(.242,.511),(.36,.669)],[(.868,.127),(.801,.354),(.758,.511),(.64,.669)],
                '4c4a4e',3.31,-.64,(10,6),.5,.4,.32)
            i=Ink(q,'403e43',(108,58))
            i.poly([(.058,.258),(.278,.146),(.737,.178),(.834,.58),(.718,.693),(.216,.672)],'535155')
            i.path([(.081,.4),(.192,.788),(.803,.788),(.873,.403)],'222128',2)
            i.path([(.161,.152),(.741,.109)],'858283',1,.89)
            i.end(.81,.8)
            m.seam('Tabi • semelle',[(.037,.778),(.399,.801),(.614,.789),(.967,.761)],'15161b',2.13,1.08,16,.22,.46)
