"""Coutures posées sur les UV après simulation et finitions en relief.
Biais, surpiqûres et attaches reprennent le mélange d'os du tissu sous-jacent.
"""
from loom import *
from scipy.ndimage import map_coordinates
DARK='14141a';SMOKE='29292e';PLATE='48484d';TAPE='232329'
def tailoring(A):
    gas=A.id=='smog'
    kiba=A.id=='kiba'
    for p in list(A.parts):
        h,w=p['grid']
        n=p['name'];b=int(p['bones'][0,0])
        if A.id in ('echo','smog') and n in ('Pochette','Pochette • rabat','Sac • dos','Tarse','Basket','Tricot','Prothèse','Doublure • poncho'):continue
        if kiba and (n in ('Capuche • sergé','Masque • obsidienne','Kimono croisé','Ceinture','Grève','Avant-bras','Genouillère','Sangle','Plastron • jupe','Tablier • dos','Cuissard','Tabi') or n.startswith('Épaulière')):continue
        verts=p['p'].reshape((h,w,3));norm=p['n'].reshape((h,w,3))
        def interp(arr,u,v,method=1):
            t=np.array([v*(h-1),u*(w-1)])
            return np.stack([map_coordinates(c,t,order=method,mode='nearest') for c in np.moveaxis(arr,-1,0)],axis=-1)
        def seam(start,end,r,c,steps=15,offset=.0):
            if len(start)==2:
                u,v=np.linspace(start,end,steps+1).T
            else:
                u,v=spline(end,np.linspace(0,1,steps+1)).T
            placed = n in ('Imperméable','Sous-veste')
            if placed:
                # A pas angulaire constant, le développement d'un manteau ne suit
                # pas une abscisse curviligne. Piquer chaque rang sur sa face exacte.
                from etch import Mount
                line,up,skin=Mount(A,p).at(np.stack((u,v),-1))
                line+=up*(offset if offset else r*.51)
            else:
                line=interp(verts,u,v,3)+offset*unit(interp(norm,u,v))
            if np.min(np.linalg.norm(np.diff(line,axis=0),axis=-1))<.000043:return
            path=line*[1,-1,1]
            q=A.tube('Passepoil • '+n,b,path,r,c,.22,5,steps,.16)
            q['p'][:,1]*=-1;q['n'][:,1]*=-1
            if placed:
                # Le tube initial est paramétré en longueur. Recaler ses anneaux
                # sur le réseau du vêtement, y compris les poids de l'armature.
                centers=q['p'].reshape((steps+1,6,3))
                centers+=line[:,None,:]-centers[:,:5,:].mean(1,keepdims=True)
                q['bones'][:,:3]=np.repeat(skin[:,:3],6,axis=0)
            else:
                q['bones'][:,:3]=np.repeat(interp(p['bones'].reshape((h,w,4)),u,v,0)[:,:3],6,axis=0)
        if n.startswith('Manche') or n.startswith('Sarouel'):
            side=b>=9
            u=.871 if side else .129
            seam((u,.07),(u,.891),.0014,PLATE if kiba and n.startswith('Manche') else DARK,23)
            seam((u+.014,.102),(u+.014,.879),.00068,'adaead' if kiba else '575657',23,.00035)
            seam((.0,.925),(1,.925),.0014,PLATE if kiba else DARK,36)
            if 'Manche' in n and not kiba:
                sy=(.233 if gas else .239) if A.id!='oni' else .336
                seam((.0,sy),(1,sy),.00146,'222324',38)
                seam((.01,sy+.006),(.99,sy+.006),.00079,'525356',38)
        elif n in ('Veste courte','Imperméable','Doublure • poncho','Sous-veste','Pan de lin','Col • repli'):
            light=n=='Veste courte'
            if n in ('Imperméable','Sous-veste'):
                seam((.0,.954),(1,.954),.00144,DARK,w-1,.0011)
                seam((.0,.939),(1,.939),.00087,'65615c',w-1,.00072)
            else:
                seam((.0,.954),(1,.954),.00148,PLATE if light else DARK,53,.00028)
                seam((.01,.939),(.99,.939),.00085,'90908b' if light else '555151',53,.00031)
            if n=='Imperméable':
                for u in [.204,.792]:
                    seam((u,.25),(u,.965),.0012,'17171c',28)
                for u in [.019,.98]:
                    seam((u,.32),(u,.97),.0012,'232329',31)
            if light:
                ou=.934 if verts[h//2,w//2,0]<0 else .066
                seam((ou,.12),(ou,.972),.00113,'9a999d',22,.0007)
        elif n in ('Sangle','Sangle • boucle','Rabat','Double patte','Sangle • retour','Sangle • dos','Bandoulière'):
            for u in [.335,.665]:
                seam((u,.03),(u,.965),.00161,'141419',20,.0012)
            if 'Sangle' in n:
                for i in range(7):
                    v=.24+i*.081
                    seam((.308,v),(.692,v),.00261,'201f22',7,.001)
                    seam((.321,v+.01),(.679,v+.01),.00126,'48484d',7,.001)
                for v in [.134,.211,.742,.805]:
                    seam((.25,v),(.75,v),.00391,'56555a',9,.0019)
        elif n.startswith('Épaulière') or n=='Épaule':
            for j in [.12,.92]:
                seam((.0,j),(1,j),.0017,'47464a' if kiba else DARK,36,.00028)
            if n=='Épaule':
                for u in [.293,.696]:
                    seam((u,.106),(u,.925),.0022,PLATE,11)
                    seam((u+.023,.106),(u+.023,.925),.0018,DARK,11)
        elif n=='Capuche • sergé':
            for i in [0,1]:
                u=.017 if not i else .983
                seam((u,.27),(u,.973),.00111,'898781' if kiba else '121217',32,.00055)
                u=.033 if not i else .967
                seam((u,.27),(u,.933),.00073,'c8c6c2' if kiba else '48484a',26,.00049)
                seam((.36 if i else .64,.103),(.306 if i else .694,.976),.00096,'b7b5b1' if kiba else '222129',23,.00031)
        elif n in ('Pochette','Pochette • rabat','Sac • dos','Cuissard','Plastron • jupe','Tablier • dos'):
            for k in [.109,.927]:
                seam((0,k),(1,k),.00152,DARK,29,.00032)
            if n in ('Cuissard','Plastron • jupe','Tablier • dos'):
                for j in range(1,5):
                    seam((0,j/5),(1,j/5),.0021,'1b191e',21,.00041)
                for u in (.347,.653):
                    seam((u,.107),(u,.935),.00185,'502e28',16,.00055)
        elif n in ('Avant-bras','Grève','Prothèse','Genouillère'):
            for u in [.345,.655]:
                seam((u,.09),(u,.852),.00179,'25262b',11,.00025)
            seam((.0,.919),(1,.919),.00161,DARK,29,.00037)
        elif n=='Kimono croisé':
            seam((.641,.192),(.356,.692),.0036,'1b1b20',18,.003)
            seam((.618,.182),(.359,.655),.00139,'6e6965',18,.0013)
        elif n=='Ceinture':
            for u in np.linspace(.035,.951,15):
                seam((u,.102),(u,.893),.0031,'252428',5,.00061)
        elif n=='Masque • obsidienne':
            for s in [-1,1]:
                def traced(points,c,r=.0015,offset=.0012):
                    seam((),[(.5+s*x,y) for x,y in points],r,c,16,offset)
                traced([(.005,.37),(.045,.375),(.126,.298),(.165,.29)],'1b1819',.00188)
                traced([(.056,.514),(.077,.478),(.131,.435),(.168,.461)],'151316',.0021)
                traced([(.151,.531),(.12,.607),(.074,.676),(.011,.827)],'17151c',.00161)
        elif n=='Tarse' or n=='Tabi' or n=='Basket':
            seam((.0,.84),(1,.84),.0022,DARK,32,.00054)
            if n=='Basket':
                seam((.0,.93),(1,.93),.0031,'b5ea98',36,.00075)
                seam((.319,.741),(.415,.372),.00162,DARK,11)
                seam((.681,.741),(.585,.372),.00162,DARK,11)
def retouch(A):
    # Rebuild damaged side zones on the atlas with controlled, non-repeating
    # cloth values. Keep small variation in albedo for the hand-inked look.
    rng=np.random.default_rng(128)
    kiba=A.id=='kiba';gas=A.id=='smog'
    for p in A.parts:
        n=p['name'];rgb=p['rgb'].astype('f')
        if 'vector' in p:
            # Le rendu de l’estampe a déjà sa propre usure et ses contours.
            continue
        h,w=rgb.shape[:2]
        if h<14:continue
        u,v=np.meshgrid(np.linspace(0,1,w),np.linspace(0,1,h))
        a=pi*(u*2-1)
        def ground(col):
            g=1+.027*sin(a*7+v*6)+.012*cos(a*15-v*3)+.018*sin(v*11)
            return color(col)*g[...,None]
        def filterZone(rgb,zone,c):
            return lerp(rgb,ground(c),np.asarray(zone)[...,None])
        if n=='Capuche • sergé' and not kiba:
            # Visor is its own surface. The printed hood has no eyes.
            panel=smooth((abs(u-.5)-.095)/.09)*smooth((v-.142)/.166)
            rgb=filterZone(rgb,panel,'303030' if gas else '43433f')
            shadow=field(v+.047*sin(a*2.7),[(.709,.014,-.15),(.776,.014,-.106),(.817,.034,.095)])
            rgb*=1+shadow[...,None]
        if n in ('Pochette','Pochette • rabat','Sac • dos'):
            rgb=filterZone(rgb,smooth((abs(sin(a))-.433)/.362),'2e2e2e')
            if n=='Sac • dos':
                rgb=filterZone(rgb,np.full_like(a,.74),'303032')
        if n=='Doublure • poncho':
            rgb=filterZone(rgb,smooth((abs(sin(a))-.59)/.251)*.996,'837979')
            rgb=filterZone(rgb,smooth((v-.892)/.08)*.708,'837979')
        if n=='Imperméable' and not gas:
            rgb=filterZone(rgb,smooth((abs(sin(a))-.55)/.27)*.94,'444441')
        if n.startswith('Manche •'):
            if gas:
                # The supplied decal metadata has priority over the reference digits.
                if n.endswith('droite'):
                    hole=smooth((v-.17)/.079)*smooth((.931-v)/.077)
                    rgb=filterZone(rgb,hole*smooth((rgb[...,0]-62)/26),'343434')
                    rgb=filterZone(rgb,hole*smooth((1.17-abs(a+1.23))/.18)*.98,'343434')
                    ink=np.zeros((h,w),'uint8')
                    for j,line in enumerate(('96','00','OT')):
                        size=1.39 if j!=2 else 1.13
                        thick=7 if j!=2 else 5
                        extent,_=cv2.getTextSize(line,cv2.FONT_HERSHEY_DUPLEX,size,thick)
                        origin=(int(w*.295-extent[0]/2),int(h*.479+j*h*.123))
                        cv2.putText(ink,line,origin,cv2.FONT_HERSHEY_DUPLEX,size,255,thick,cv2.LINE_AA)
                    rgb=lerp(rgb,color('7b7273'),(ink/255)[...,None])
            elif n.endswith('gauche'):
                side=smooth((abs(a-1.11)-.915)/.159)
                rgb=filterZone(rgb,side*.29,'494a46')
                d=rgb[...,0]-rgb[...,1]
                logo=smooth((d-48)/25)
                rgb=filterZone(rgb,smooth((d-8)/18)*(1-logo),'444540')
                rgb=lerp(rgb,color('ff8295'),logo[...,None]*.95)
        if n=='Épaule':
            rgb=filterZone(rgb,smooth((abs(sin(a))-.62)/.288)*.82,'3c3b39')
        # A restricted unsharp pass restores ink edges after the atlas resampling.
        blur=cv2.GaussianBlur(rgb,(0,0),1.11)
        fine=cv2.GaussianBlur(rgb,(0,0),.55)
        rgb+=.64*(rgb-blur)+.45*(rgb-fine)
        rgb+=rng.normal(0,1.3,(h,w,1))
        p['rgb']=np.clip(rgb,0,255).astype('uint8')
