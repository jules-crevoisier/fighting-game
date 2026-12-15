"""Coupe des gants de Kiba, Echo, Smog et Oni.

L'axe radial va de l'auriculaire à l'index. La pile des métacarpes
suit un arc, le pouce a son propre axe d'opposition. Les deux états
sont dessinés à partir des mêmes articulations et échantillonnés sur
les mêmes anneaux pour le canal de fermeture du jeu.
"""
from etch import *

SIDES=12
RINGS=21

def arc(hero,side,index,shut):
    # Coordonnées en mm depuis le carpe, dos de main, longueur, côté du pouce.
    origin={'kiba':5.,'smog':-2.,'echo':-2.,'oni':5.}[hero]
    length={'kiba':1.002,'smog':.975,'echo':1.033,'oni':1.0}[hero]
    if not index:
        start=(origin-7,29,25)
        if shut:
            tip=origin*.729-1.42
            path=[start,(-15,40,39),(-23,48,46),(-32,62,52),
                  (-39+tip*.48,76,51),(-44+tip,85,44),(-46+tip,90,35),(-46+tip,94,23)]
        else:
            path=[start,(origin-8,37,42),(origin-12,44,52),(origin-21,55,59),
                  (origin-29,71,62),(origin-33,79,61),(origin-35,85,58),(origin-36,91,53)]
    else:
        j=index-1
        z=(-29.5,-10.4,10.8,31.9)[j]
        x=origin+(2,6,9,7)[j]
        base=(x,53+(0,1.8,2,.6)[j],z*.799)
        mcp=(x+5,(71,76,77,74)[j],z)
        if shut:
            y=[95,100,103,101][j]
            r=[18.2,20.8,21.6,20.9][j]
            center=x+6-r
            mcp=(x+5.68,y-r-6,z)
            path=[base,mcp]+[(center+r*cos(q),y-r+r*sin(q),z*(1-.011*q)) for q in [.203,.865,1.574,2.218,2.807,3.693]]
        else:
            y=[132,146,153,146][j]
            bias=[-12,-6,-2,3][j]
            path=[base,mcp,(x+6,y-51,z*1.052),(x+3+bias*.37,y-36,z*1.119),
                  (x-2+bias*.58,y-25,z*1.168),(x-8+bias*.69,y-13,z*1.231),
                  (x-15+bias*.94,y-5,z*1.284),(x-23+bias,y,z*1.32)]
    ctrl=np.array(path,dtype=float)*[side,-length,1.]
    d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(ctrl,axis=0),axis=1))]
    return CubicSpline(d/d[-1],ctrl,bc_type='natural')

def section(hero,side,index,origin,shut):
    # Transport parallèle de la normale du dos de doigt, indépendant de
    # la flexion du poignet. La base du gant ne se retourne jamais.
    curve=arc(hero,side,index,shut)
    v=np.linspace(0,1,RINGS+1)
    u=np.linspace(0,1,SIDES+1)
    t=unit(curve(v,1))
    guide=np.array([side,0.,0.])
    axes=[]
    for d in t:
        guide=unit(guide-d*np.dot(d,guide))
        axes.append(guide)
    a=np.asarray(axes)[:,None,:]
    b=np.cross(a,t[:,None,:])
    angle=2*pi*(u-.5)[None,:,None]
    n=a*power(cos(angle),.841)+b*power(sin(angle),.887)
    width=[12.46,8.84,10.18,10.31,9.81][index]
    r=PchipInterpolator([0,.185,.261,.38,.453,.50,.647,.713,.77,.88,.938,1.],
      [1.01,1.058,.999,.98,.897,1.006,.937,.826,.916,.845,.773,.45])(v)
    if index==0:r*=1.+.077*smooth((.453-v)/.25)
    if hero=='kiba':r*=1.-.097*field(v,[(.442,.035,1),(.717,.03,1)])
    point=curve(v)[:,None,:]+n*(width*r[:,None,None])
    du=np.gradient(point,axis=1)
    du[:,0]=du[:,-1]=.5*(point[:,1]-point[:,-2])
    nor=unit(unit(np.cross(np.gradient(point,axis=0),du))*.68+n*.32)
    if hero=='oni':
        factor=np.array([1.54,1.209,1.364])
        point*=factor
        nor=unit(nor/factor)
    return (point*.001+origin).reshape(-1,3),nor.reshape(-1,3)

def paint(p,white,index):
    i=Ink(p,'1c1c23' if white else '19191c',(67,108)).brush(2.4)
    for k,(a,b) in enumerate([(.054,.39),(.483,.669),(.775,.928)]):
        tone='dad8d3' if white else ['35353a','323238','303034'][k]
        i.rect(.229,a,.771,b,tone,border='101016',width=1.5,bevel=.034)
        i.rect(.271,a+.02,.713,a+.04,'f5f2ee' if white else '4e4e53',.88)
        i.path([(.343,a+.043),(.343,b-.006)],'97989d' if white else '17171c',1)
        if white and k==0:
            i.rect(.444,.105,.576,.187,'747277',border='201f24',bevel=.025)
            i.rect(.469,.11,.548,.149,'302d30',.93)
        i.rect(.043,b-.043,.166,b,'3e3b41',.88)
        i.rect(.801,b-.043,.921,b,'413e44',.88)
    for y in (.43,.717):
        i.rect(0,y-.012,1,y+.014,'0e0e11')
        i.path([(.207,y-.024),(.729,y-.024)],'69686e' if white else '36363b',1.33,.81)
    i.end(.78,.93)

def sculpt(A,bind):
    for i,p in enumerate(A.parts):
        bone=int(p['bones'][0,0])
        if bone not in (5,11):continue
        side=-1 if bone==5 else 1
        name=p['name']
        origin=np.asarray(bind[bone])
        if name.startswith('Doigt ') or name=='Pouce':
            index=0 if name=='Pouce' else int(name[-1])
            verts,n=section(A.id,side,index,origin,False)
            def pos(u,v):
                return verts.reshape((*u.shape,3)),u
            digit=A.surface(name,bone,pos,'1a191a',(3,3),(SIDES,RINGS),.47 if A.id=='kiba' else .18,0,.387,wrap=True,caps=True)
            digit['n']=n
            if A.id=='oni':
                digit['rgb']=p['rgb']
                digit['bones'][:,3]=.44*255
                digit['line'][:]=.47
            else:
                paint(digit,A.id=='kiba',index)
            A.parts.pop()
            A.parts[i]=digit
        elif A.id!='oni' and name.startswith(('Main •','Gantelet','Diode')):
            pts=p['p']-origin
            d=smooth((.012-pts[:,1])/.036)
            pts[:,0]*=1-.326*d
            pts[:,2]*=1+.193*d
            if A.id!='kiba':pts[:,0]+=side*d*.006
            pts[:,1]*={'smog':1.109,'kiba':1.067,'echo':1.023}[A.id]
            p['n']=unit(p['n']*[1.47,1.,.844])
            p['p'][:]=origin+pts

def grip(a,origin,side,index,hero):
    target,n=section(hero,side,index,origin,True)
    return np.column_stack((target-a[:,:3],n))
