"""Ancrages des accessoires sur les patrons métriques de Smog et Echo.

Après le drapé et la pose des boucles, avant les textures et l'occlusion.
Les courbes restent dans le repère du patron, en mètres, Y vers le haut.
"""
import numpy as np
from scipy.interpolate import CubicSpline
from loom import unit, smooth
from etch import find, normals, sample_grid


def _line(part):
    grid=part['p'].reshape((*part['grid'],3))
    return grid[:,:-1].mean(axis=1)


def _reroute(part,delta):
    # Transport parallèle des anneaux. Le raccord conserve le diamètre du
    # cordon, ses deux bords d'UV et la normale de chaque facette.
    grid=part['p'].reshape((*part['grid'],3))
    ns=part['n'].reshape(grid.shape)
    path=_line(part)
    a=unit(np.gradient(path,axis=0))
    b=unit(np.gradient(path+delta,axis=0))
    axis=np.cross(a,b)[:,None,:]
    scale=np.maximum(1.+np.sum(a*b,axis=1),.01)[:,None,None]
    def swing(v):
        q=np.cross(axis,v)
        return v+q+np.cross(axis,q)/scale
    grid[:]=swing(grid-path[:,None,:])+(path+delta)[:,None,:]
    ns[:]=unit(swing(ns))


def _seal(part,shell):
    # La sangle du torse est rigide, la couture terminale accompagne la
    # veste lorsque le bassin pivote. Reprendre le mélange de ses deux os
    # rang par rang pour garder la couture en contact en pleine torsion.
    u=part['uv'][:,1]
    side=np.sign(part['p'][-1,0])
    part['p'][:,0]-=.014*side*smooth((u-.812)/.188)
    p=shell['p']
    w=shell['bones']
    torso=np.where(w[:,0]==0,w[:,2],255.-w[:,2])
    sample=p[:,0]*side>.13
    y=p[sample,1]
    order=y.argsort()
    weight=np.interp(part['p'][:,1],y[order],torso[sample][order])
    part['bones'][:,1]=0
    part['bones'][:,2]=(255.-weight)*smooth((u-.568)/.398)
    normals(part,.85)


def _smog(A):
    # Repli en millimètres depuis la couture intérieure jusqu'à la sortie
    # de l'ourlet. La moitié basse du cordon garde son tracé d'origine.
    guides=np.array([[-70,24,-3],[-38,25,-2],[-12,20,-1],[6,12,0],
                     [10,4,0],[6,0,0],[1,0,0],[0,0,0]])
    curve=CubicSpline(np.arange(len(guides)),guides,bc_type='natural')
    for side in (-1,1):
        cord=find(A,'Cordon • ourlet',side)
        t=np.linspace(0.,1.,cord['grid'][0])
        delta=curve(np.minimum(t*13.,len(guides)-1))*np.array([side,1.,1.])*.001
        _reroute(cord,delta)

    # Les deux grandes sangles reviennent sous la bretelle opposée.
    # Les petits passants du même nom restent fixés à la poitrine.
    for part in A.parts:
        if part['name']=='Sangle • retour' and np.ptp(part['p'][:,1])>.15:
            side=np.sign(part['p'][-1,0])
            slide=smooth((part['uv'][:,1]-.633)/.246)
            part['p'][:,0]+=.0064*side*slide
            normals(part,.86)

    # La petite boucle de poitrine revient sous le baudrier croisé.
    cable=find(A,'Sangle • câble')
    strap=next(p for p in A.parts if p['name']=='Sangle • baudrier' and p['p'][-1,0]<0)
    mount=sample_grid(strap,strap['p'],[.5,.795])
    path=_line(cable)
    j=round(.435*(len(path)-1))
    guide=np.array([path[j-1],path[j],[-.194,1.039,.137],[-.221,1.033,.116],
                    [-.227,1.050,.110],[-.198,1.077,.13],mount+[.009,.008,-.008]])
    length=np.r_[0.,np.cumsum(np.linalg.norm(np.diff(guide,axis=0),axis=-1))]
    curve=CubicSpline(length,guide,bc_type='natural')
    final=path.copy()
    final[j:]=curve(np.linspace(length[1],length[-1],len(path)-j))
    _reroute(cable,final-path)


def _echo(A):
    # Les branches de la boucle arrière sortent des plis du pantalon.
    # Prolonger seulement le retour caché sous la doublure, là où le
    # sarouel s'écarte au niveau de la hanche lorsque le pied se lève.
    loop=next(p for p in A.parts if p['name']=='Dragonne' and p['p'][:,0].min()<0)
    t=np.linspace(0.,1.,loop['grid'][0])
    shift=smooth(1.-t/.246)[:,None]*np.array([-.008,-.006,.027])
    shift+=smooth((t-.805)/.195)[:,None]*np.array([.003,-.002,.005])
    _reroute(loop,shift)

    shell=find(A,'Imperméable')
    for part in A.parts:
        name=part['name']
        if name=='Sangle • suspension' or (name=='Sangle • flanc' and np.ptp(part['p'][:,2])>.112):
            _seal(part,shell)
        if name in ('Ruban • flanc','Ruban • attache') and part['p'][:,0].mean()<0:
            # Replier ensemble le ruban et ses deux couches de boucle.
            t=smooth((part['p'][:,1]-.762)/.036)
            part['p']+=t[:,None]*np.array([.042,.008,.003])
            normals(part,.78)
        if name=='Dragonne' and part['p'][:,0].min()>.14:
            # La boucle de la poche de hanche rentre dans la ceinture.
            t=smooth((np.linspace(0.,1.,part['grid'][0])-.766)/.234)
            _reroute(part,t[:,None]*np.array([-.054,.019,-.022]))


def _sleeve_binding(A):
    """Reporter le poids du drap sur les passepoils après les retouches.

    Une couture échantillonnée le long d'une courbe ne tombe pas en
    général sur les anneaux du patron. Interpoler les indices ferait passer
    l'os du thorax par celui du coude. On transfère les influences par os.
    """
    import igl
    for side,bone in [('droite',3),('gauche',9)]:
        sleeve=next(p for p in A.parts if p['name']=='Manche • '+side)
        mesh=np.ascontiguousarray(sleeve['p'],dtype=np.float64)
        triangles=np.ascontiguousarray(sleeve['tri'],dtype=np.int32)
        rig=sleeve['bones']
        assert np.all(rig[:,0]==bone)
        for part in A.parts:
            if (part['name'] not in ('Passepoil • Manche • '+side,'Manche • patte') or
                    not np.all(part['bones'][:,0]==bone)):continue
            d,k,point=igl.point_mesh_squared_distance(np.asarray(part['p'],dtype=np.float64),mesh,triangles)
            faces=triangles[k]
            nodes=mesh[faces]
            w=igl.barycentric_coordinates(point,nodes[:,0],nodes[:,1],nodes[:,2])
            weights=rig[faces,2]*np.clip(w,0.,1.)
            chest=np.sum(np.where(rig[faces,1]==1,weights,0.),axis=1)
            lower=np.sum(np.where(rig[faces,1]==bone+1,weights,0.),axis=1)
            assert np.max(np.minimum(chest,lower))<.5
            part['bones'][:,1]=np.where(chest>lower,1,bone+1)
            part['bones'][:,2]=np.minimum(255.,np.maximum(chest,lower))


def secure(A):
    _sleeve_binding(A)
    if A.id=='smog':
        _smog(A)
    elif A.id=='echo':
        _echo(A)

