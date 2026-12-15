"""FANGSHIFT · Aisance d'épaule et tombé du dos.

Chaque pièce surpiquée suit la déformation de son panneau. Le jacobien
transporte les normales d'origine, également pour les revers qui regardent
vers l'intérieur. Les valeurs sont exprimées en mètres dans le repère du jeu.
"""
from loom import *
from etch import normals

def reshape(p,function):
    points=p['p']
    target=function(points)
    # Adjugate of the differential, evaluated separately at each vertex.
    delta=.00025
    a,b,c=[(function(points+k)-target)/delta for k in np.eye(3)*delta]
    q=p['n']
    p['n']=unit(np.cross(b,c)*q[:,:1]+np.cross(c,a)*q[:,1:2]+np.cross(a,b)*q[:,2:])
    p['p']=target


def crown(points,gas):
    x,y,z=points.T
    upper=smooth((y-(1.537 if gas else 1.62))/.155)
    # More room above the mask, a lower rear fold in the thicker fabric.
    if gas:
        dx=x*(1-.101*smooth((y-1.715)/.090))
        dz=z+.038*upper
        dy=y-.015*smooth((y-1.71)/.075)*smooth((abs(x)+abs(z+.024)*.33)/.087)
    else:
        dx=x*(1+.066*upper)
        dz=z+.034*upper
        dy=y-.011*smooth((y-1.756)/.065)*smooth((abs(x)+abs(z)*.33)/.09)
    return np.column_stack((dx,dy,dz))


def shell(points,gas):
    x,y,z=points.T
    # Bell volume in the lower shell. The rear remains suspended from the
    # pack while the front is pulled away from the lining by the zipper.
    on_front=smooth((z+.03)/.146)
    on_back=smooth((.014-z)/.156)
    if gas:
        skirt=smooth((1.078-y)/.487)
        extent=1.-.112*skirt-.117*smooth((y-1.18)/.308)
        front=.081*smooth((1.221-y)/.459)*smooth((y-.296)/.298)
        back=.039*smooth((.822-y)/.29)
        x=x*extent
    else:
        extent=1.-.042*smooth((.984-y)/.292)
        front=.065*smooth((1.137-y)/.414)
        back=.054*smooth((1.21-y)/.41)
        x=x*extent
    return np.column_stack((x,y,z+front*on_front-back*on_back))


def arm(points,gas,s):
    x,y,z=points.T
    if gas:
        cuff=smooth((y-.874)/.215)
        yoke=smooth((y-.947)/.419)
        dx=x-s*(.014+.019*cuff+.011*yoke)-(x-.308*s)*(.119*cuff+.128*yoke)
        dz=z*(1+.1*cuff)
        dy=y-.019*yoke*smooth((x*s-.18)/.144)
    else:
        cuff=smooth((y-.902)/.187)
        yoke=smooth((y-1.063)/.319)
        dx=x-s*(.013+.011*cuff+.006*yoke)-(x-.331*s)*(.059*cuff+.079*yoke)
        dz=z*(1+.064*cuff)
        dy=y-.01*yoke
    return np.column_stack((dx,dy,dz))


def settle(A):
    gas=A.id=='smog'
    for p in A.parts:
        b=int(p['bones'][0,0])
        name=p['name'].removeprefix('Passepoil • ')
        if b in (3,4,5,9,10,11):
            side=-1 if b<9 else 1
            if not gas and name in ('Manche • droite','Manche • gauche','Manche • patte'):
                # La tête de manche reste sous l'épaulière en flexion.
                x,y,z=p['p'].T
                k=smooth((y-1.332)/.146)
                x-=k*(.021*side+.13*(x-.278*side))
                z-=k*.123*z
                y-=k*.019
                normals(p,.56)
            reshape(p,lambda a:arm(a,gas,side))
        elif b==2 and name.startswith(('Capuche','Clip de capuche','Agrafe','Antenne','Lacet','Sertissage')):
            reshape(p,lambda a:crown(a,gas))
        elif b in (1,0) and name.startswith(('Imperméable','Double patte','Rabat','Jupe','Doublure • poncho','Sous-veste','Ruban','Boucle de serrage','Cordon • ourlet')):
            reshape(p,lambda a:shell(a,gas))
        elif b in (0,1) and name.startswith(('Pochette','Sangle • ceinture','Sangle • passant','Sangle • dos','Sangle • croisée','Sangle • boucle','Sangle • retour','Sangle • bande','Sangle • verrou','Sangle • poinçon','Dragonne')):
            if not gas or (p['p'][:,2].mean()>.04 and p['p'][:,1].mean()<1.):
                reshape(p,lambda a:shell(a,gas))
