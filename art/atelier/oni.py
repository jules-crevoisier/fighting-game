"""FANGSHIFT • Oni, le poids du ciel.

Le mannequin articulé partagé avec Echo fixe seulement les longueurs et les
pivots. Chaque vêtement, empreinte et plaque est construit dans cet atelier.
"""
from loom import Studio
from oni_mask import head
from oni_haori import torso
from oni_arms import arm
from oni_obi import obi
from oni_legs import leg


class Forge(Studio):
    """Le patron procédural n'a besoin d'aucune vue photographique."""

    def __init__(self):
        self.id='oni'
        self.foot=814
        self.ratio=2.599/self.foot
        self.parts=[]
        self.anchors=[[0,409,0],[0,409,0],[0,105,4]]
        for s in (-1,1):
            self.anchors.extend([(91*s,208,0),(147*s,318,0),(198*s,447,5),
                                 (45*s,409,0),(66*s,620,6),(80*s,759,0)])


def build():
    A=Forge()
    head(A)
    torso(A)
    obi(A)
    for s in (-1,1):
        arm(A,s)
        leg(A,s)
    A.save()


if __name__=='__main__':
    build()
