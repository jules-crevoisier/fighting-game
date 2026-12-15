"""FANGSHIFT · Atelier Blender pour les maillages de loom.py.

À lancer en arrière-plan avec Blender 5.2. Voir docs/BLENDER.md.
    blender -b --factory-startup --python-exit-code 2 -P art/atelier/blender_studio.py -- kiba --apercu --export
    blender -b --factory-startup --python-exit-code 2 -P art/atelier/blender_studio.py -- --ouvrir art/blender/kiba.blend --export

Aucune exécution du générateur de patrons. L'atlas sRGB, les tableaux et
les ancres sont lus tels quels. L'export est isolé dans output/blender.
"""
import argparse
import functools
import gzip
import hashlib
import json
import math
import os
import struct
import sys
import uuid
from pathlib import Path

import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector

RACINE = Path(__file__).resolve().parents[2]
sys.path.insert(0,str(Path(__file__).resolve().parent))
from teinturier import FICHES, classement, lineaire, palette
import blender_plis
import blender_manches
import blender_anse
NUANCIER = Path(__file__).with_name("teinturier.py")
SOLVEUR = Path(__file__).with_name("blender_plis.py")
MANCHES = Path(__file__).with_name("blender_manches.py")
ANSE = Path(__file__).with_name("blender_anse.py")
VERSION_SCRIPT = hashlib.sha256(Path(__file__).read_bytes()).hexdigest()
VERSION_NUANCIER = hashlib.sha256(NUANCIER.read_bytes()).hexdigest()
VERSION_SOLVEUR = hashlib.sha256(SOLVEUR.read_bytes()).hexdigest()
VERSION_MANCHES = hashlib.sha256(MANCHES.read_bytes()).hexdigest()
VERSION_ANSE = hashlib.sha256(ANSE.read_bytes()).hexdigest()
ESSAI = os.environ.get("FANGSHIFT_TRIAL")=="1"
PATRONS = Path(os.environ.get("FANGSHIFT_RUN",RACINE/"output"/"essayage")).resolve() if ESSAI else RACINE
DONNEES = PATRONS / "output" / "mesh"
ATLAS = PATRONS / "assets"
REVUE = RACINE/"output"/"blender"
if ESSAI:
    # Les essais dans un clone ne remplacent pas les scènes de l'essayage courant.
    lot="" if PATRONS==RACINE/"output"/"essayage" else "-"+hashlib.sha256(str(PATRONS).encode()).hexdigest()[:10]
    REVUE=REVUE/("essai"+lot)
SORTIE = REVUE / "fichiers" if ESSAI else RACINE / "art" / "blender"
PERSOS = ("kiba", "smog", "echo", "oni")
# Les indices du moteur restent immuables. Les articulations _R sont à −X.
NOMS = ("pelvis", "chest", "head", "shoulder_R", "elbow_R", "wrist_R", "hip_R",
        "knee_R", "ankle_R", "shoulder_L", "elbow_L", "wrist_L", "hip_L", "knee_L", "ankle_L")
CHAINES = [
    ("root", "pelvis", "spine_01", "spine_02", "chest", "neck", "head", "hood_apex"),
    ("head","eye_level"),
]
for cote in ("_L","_R"):
    CHAINES.extend([
        ("chest","clavicle"+cote,"shoulder"+cote,"elbow"+cote,"wrist"+cote,"hand_tip"+cote),
        ("pelvis","hip"+cote,"knee"+cote,"ankle"+cote,"toe"+cote),
        ("ankle"+cote,"heel"+cote)
    ])
CATEGORIES = {
    "body":"Corps", "head":"Visage", "head_emissive":"Optiques", "head_gear":"Équipements de tête",
    "garment_head":"Capuche", "head_armor":"Protection de tête", "garment_torso":"Tunique",
    "garment_outer":"Vêtements de dessus", "armor_left_only":"Épaulière gauche",
    "armor_torso":"Protection du torse", "garment_detail":"Ornements",
    "gear":"Accessoires", "gear_emissive":"Flexibles", "gear_cable":"Cordons",
    "limb":"Bras et mains", "armor_waist":"Protections du bassin", "garment_lower":"Bas",
    "leg_armor":"Jambières", "leg_emissive":"Signaux de jambes", "leg_mech":"Articulations",
    "foot":"Pieds", "foot_emissive":"Semelles", "accessoires":"Accessoires de silhouette"
}
PARENTS = (-1, 0, 1, 1, 3, 4, 0, 6, 7, 1, 9, 10, 0, 12, 13)
ZONES = ("01 · Bassin", "02 · Buste", "03 · Masque", "04 · Bras R", "05 · Jambe R",
         "06 · Bras L", "07 · Jambe L")
REGIONS = (0, 1, 2, 3, 3, 3, 4, 4, 4, 5, 5, 5, 6, 6, 6)
UV = "Atlas"
MAT = "fang_matiere"
DENSITE = "fang_densite"
LIGNE = "fang_contour"
NORMAL = "fang_normale_patron"
CHAMP = "fang_module"
ATLAS_ID = "fang_atlas"
SURFACE_ID = "fang_carte_surface"
# L'alpha est linéaire et encodé sur 8 bits, à raison de 29 pas par mm.
# Le nœud Bump utilise une différence de hauteur. Le neutre à 173 s'annule.
RELIEF_M = 255. / 29000.
JONCTION = "fang_os_principal"
SECOND = "fang_os_secondaire"
ZONE = "fang_zone"
NORMALE_POING = "fang_normale_poing"
POING = "Poing fermé"
SOUPLE = "Poing souple"
MI_COURSE = "Mi-course · référence linéaire"


def exiger(condition, message):
    if not condition:
        raise ValueError(message)


def ecrire_json(fichier, valeur):
    fichier.write_text(json.dumps(valeur, ensure_ascii=False, indent=2), encoding="utf-8")


def sha(fichier):
    return hashlib.sha256(fichier.read_bytes()).hexdigest()


def vers_blender(x):
    # Rotation propre de +90° autour de X. Le produit vectoriel est conservé.
    return np.asarray(x)[..., [0, 2, 1]] * (1., -1., 1.)


def vers_jeu(x):
    return np.asarray(x)[..., [0, 2, 1]] * (1., 1., -1.)


def unite(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)


def source(nom):
    return DONNEES / (nom + ".npz"), DONNEES / (nom + ".json"), ATLAS / (nom + ".webp")


def carte(nom):
    return ATLAS / (nom+"-map.webp")


def chemin_formes(nom):
    return ATLAS / (nom+".form")


def chemin_pli(nom):
    return ATLAS / (nom+".fold")


def chemin_drape(nom):
    return ATLAS / (nom+".drape")


def chemin_manche(nom):
    return ATLAS / (nom+".sleeve")


def chemin_actions(nom):
    return DONNEES / (nom+".poses.json")


def formes(nom, total):
    fichier=chemin_formes(nom)
    pli=chemin_pli(nom)
    if not fichier.is_file():
        exiger(not pli.is_file(),nom+" · le fichier .fold requiert le fichier .form correspondant")
        return None
    brut=gzip.decompress(fichier.read_bytes())
    exiger(len(brut)==7*total,nom+" · le nombre de sommets des formes a changé")
    tab=np.frombuffer(brut,dtype=np.int8).reshape(total,7)
    exiger(np.all(tab[:,6]>=0),nom+" · zones de déformation incorrectes")
    exiger(not np.any(tab[tab[:,6]!=1,:3]) and not np.any(tab[~np.isin(tab[:,6],(1,blender_anse.ZONE)),3:6]),
           nom+" · forme inconnue")
    if pli.is_file():
        doigts=tab[:,6]==1
        compact=gzip.decompress(pli.read_bytes())
        exiger(len(compact)==3*doigts.sum(),nom+" · nombre de sommets des doigts incohérent dans .fold")
        # L'ordre des sommets est celui de .form, toutes mains confondues.
        correction=np.zeros((total,3),dtype=np.int8)
        correction[doigts]=np.frombuffer(compact,dtype=np.int8).reshape(-1,3)
        return np.column_stack((tab,correction))
    return tab


def ressources(nom):
    fichiers = (*source(nom), Path(__file__), NUANCIER)
    if carte(nom).is_file():
        fichiers += (carte(nom),)
    if chemin_formes(nom).is_file():
        fichiers += (chemin_formes(nom),)
        if nom=="echo":
            fichiers += (ANSE,)
    if chemin_pli(nom).is_file():
        fichiers += (chemin_pli(nom),)
    if chemin_drape(nom).is_file():
        fichiers += (chemin_drape(nom),ATLAS/(nom+".mesh"),SOLVEUR)
    if chemin_manche(nom).is_file():
        fichiers += (chemin_manche(nom),MANCHES)
        if not chemin_drape(nom).is_file():
            fichiers += (ATLAS/(nom+".mesh"),)
    if chemin_actions(nom).is_file():
        fichiers += (chemin_actions(nom),)
    if nom in FICHES:
        fichiers += (RACINE / "art" / "specs" / (FICHES[nom]+".3d_spec.json"),)
    return fichiers


@functools.lru_cache(maxsize=4)
def fiche(nom):
    if nom not in FICHES:
        return None
    data=json.loads(ressources(nom)[-1].read_text(encoding="utf-8-sig"))
    exiger(data["meta"]["units"]=="meters", "Les fiches doivent être en mètres")
    exiger(set(data["skeleton_joints_m"])==set(n for chaine in CHAINES for n in chaine),
           "Jeu d'articulations inattendu")
    return data


def lire(nom):
    fichiers = source(nom)
    empreintes = {f.name: sha(f) for f in ressources(nom)}
    exiger(empreintes.get(SOLVEUR.name,VERSION_SOLVEUR)==VERSION_SOLVEUR,"Le solveur de drapé a changé.")
    exiger(empreintes.get(MANCHES.name,VERSION_MANCHES)==VERSION_MANCHES,"Le calcul des manches a changé.")
    exiger(empreintes.get(ANSE.name,VERSION_ANSE)==VERSION_ANSE,"Le calcul de la dragonne a changé.")
    exiger(empreintes[Path(__file__).name]==VERSION_SCRIPT and empreintes[NUANCIER.name]==VERSION_NUANCIER,"L'outil a changé pendant la génération. Relancer Blender.")
    with np.load(fichiers[0], allow_pickle=False) as tableaux:
        v = tableaux["v"].astype(float)
        f = tableaux["f"].astype(np.int32)
    info = json.loads(fichiers[1].read_text(encoding="utf-8"))
    exiger(len(info["joints"])==15 and np.shape(info["bind"])==(15,3), "Le squelette moteur a changé")
    exiger(all(info["bind"][i][0]<0 < info["bind"][i+6][0] for i in range(3,9)),
           "Vérifier l'ordre des côtés dans les ancres")
    exiger(v.shape == (info["v"], 13) and f.shape == (info["f"], 3), "Dimensions des tableaux")
    exiger(np.isfinite(v).all() and np.isfinite(info["bind"]).all(), "Donnée non finie")
    exiger(np.all((v[:, 6:8] >= 0) & (v[:, 6:8] <= 1)), "Hors de l'atlas")
    # Le format .mesh quantifie les indices par arrondi, y compris les
    # bordures interpolées. Un cast entier décalerait certains indices de 1.
    v[:,8:10]=np.rint(v[:,8:10])
    exiger(np.all((v[:, 8:10] >= 0) & (v[:, 8:10] < 15)), "Indice d'os invalide")
    # Une interpolation à 100 % peut dépasser 255 d'un ULP en float64.
    exiger(np.all((v[:, 10:12] >= 0) & (v[:, 10:12] <= np.nextafter(255.,np.inf))),
           "Poids ou matière invalide")
    exiger(f.min() >= 0 and f.max() < len(v), "Index de triangle invalide")
    if fiche(nom):
        cible=[fiche(nom)["skeleton_joints_m"][n] for n in NOMS]
        exiger(np.max(abs(vers_blender(info["bind"])-cible))<.000002,
               nom+" · les pivots du patron et de la fiche métrique divergent")
    return info, v, f, empreintes


def collection(parent, nom):
    c = bpy.data.collections.new(nom)
    parent.children.link(c)
    if "Armature" in nom:
        c.color_tag="COLOR_04"
    elif "Studio" in nom:
        c.color_tag="COLOR_03"
    elif "Guides" in nom:
        c.color_tag="COLOR_08"
    elif nom[:2].isdigit():
        i=int(nom[:2])
        c.color_tag="COLOR_01" if i<=6 else "COLOR_05" if i<=11 else "COLOR_06" if i<=14 else "COLOR_02"
    return c


def creer_armature(nom, parent, ancres):
    data = bpy.data.armatures.new(nom.upper() + " · Squelette")
    rig = bpy.data.objects.new(nom.upper() + " · Pose", data)
    parent.objects.link(rig)
    rig["fang_personnage"] = nom
    rig.show_in_front = True
    data.display_type = "OCTAHEDRAL"
    data.show_names = False
    bpy.context.view_layer.objects.active = rig
    rig.select_set(True)
    exact = fiche(nom)
    if exact:
        coords = exact["skeleton_joints_m"]
        parents = {enfant:p for chaine in CHAINES for p,enfant in zip(chaine,chaine[1:])}
        continuations = {}
        for chaine in CHAINES:
            for a,b in zip(chaine,chaine[1:]):
                continuations.setdefault(a,b)
        # La racine est un contrôle court au sol. Sa tête est l'origine exacte.
        continuations.pop("root",None)
        data["fang_fiche"] = exact["meta"]["character_id"]
    else:
        coords = dict(zip(NOMS,vers_blender(ancres)))
        parents = {NOMS[i]:NOMS[j] for i,j in enumerate(PARENTS) if j>=0}
        continuations = {NOMS[i]:NOMS[i+1] for i in (1,3,4,6,7,9,10,12,13)}

    bpy.ops.object.mode_set(mode="EDIT")
    articulations={}
    for cle, point in coords.items():
        b=data.edit_bones.new(cle)
        b.head=Vector(point)
        if cle in continuations:
            b.tail=Vector(coords[continuations[cle]])
        elif cle in ("root","pelvis"):
            b.tail=b.head+Vector((0.,-.14,0.))
        elif cle=="head":
            b.tail=b.head+Vector((0.,-.018,.222))
        elif cle.startswith("wrist_"):
            b.tail=b.head+(b.head-Vector(coords[parents[cle]])).normalized()*.164
        elif cle.startswith("ankle_"):
            b.tail=b.head+Vector((0.,-.197,-.098))
        elif cle=="eye_level":
            b.tail=b.head+Vector((0.,-.045,0.))
        elif cle.startswith("heel_"):
            b.tail=b.head+Vector((0.,.042,0.))
        elif cle.startswith("toe_"):
            b.tail=b.head+Vector((0.,-.042,0.))
        elif cle.startswith("hand_tip"):
            b.tail=b.head+Vector((0.,0.,-.038))
        else:
            b.tail=b.head+Vector((0.,0.,.042))
        direction=b.tail-b.head
        exiger(direction.length>.0001,cle+" · os de longueur nulle")
        b.align_roll(Vector((0,-1,0)) if abs(direction.normalized().y)<.96 else Vector((0,0,1)))
        b.use_deform=cle in NOMS
        articulations[cle]=b
    for cle, nom_parent in parents.items():
        b=articulations[cle]
        b.parent=articulations[nom_parent]
        # Le moteur résout les positions des articulations de façon absolue.
        # Autoriser les translations locales préserve ses appuis et pivots.
        b.use_connect=continuations.get(nom_parent)==cle and cle not in NOMS
    bpy.ops.object.mode_set(mode="OBJECT")
    categories=[data.collections.new(s) for s in ZONES]
    extra=data.collections.new("08 · Repères auxiliaires") if exact else None
    if extra:
        extra.is_visible=False
    for cle in coords:
        b=data.bones[cle]
        b["fang_xyz_m"]=list(coords[cle])
        if cle in NOMS:
            i=NOMS.index(cle)
            b["fang_index_jeu"]=i
            # La mise à l'échelle longitudinale de l'avant-bras ne doit
            # ni étirer le poignet, ni introduire un cisaillement au coude.
            b.inherit_scale="NONE"
            categories[REGIONS[i]].assign(b)
            b.color.palette="THEME03" if i<3 else ("THEME04" if i<9 else "THEME01")
        else:
            extra.assign(b)
            b.color.palette="THEME09"
    return rig


def noeud(arbre, classe, label, x, y):
    n = arbre.nodes.new(classe)
    n.label = label
    n.location = x, y
    return n


TEINTES_ECLAT={"kiba":"ff392d","smog":"b9ff79","echo":"ff6c91","oni":"68f6ff"}


def commander(cible,rig,champ,propriete="default_value",expression=None):
    """Relier la commande à sa valeur exacte, sans courbe de réponse ajoutée."""
    courbe=cible.driver_add(propriete)
    # Les deux points de Bézier créés par défaut rabattent par exemple
    # 0,99994248 à 1. La fonction du pilote constitue déjà la réponse voulue.
    courbe.keyframe_points.clear()
    courbe.update()
    pilote=courbe.driver
    pilote.type="SCRIPTED" if expression else "AVERAGE"
    variable=pilote.variables.new()
    variable.name="x"
    variable.type="SINGLE_PROP"
    variable.targets[0].id=rig
    variable.targets[0].data_path='["'+champ+'"]'
    if expression:
        pilote.expression=expression


def groupe_eclat(nom,rig):
    """Lumière indirecte peinte par afterglow.py, localisée autour des optiques."""
    g=bpy.data.node_groups.new(nom.upper()+" · Reflet des optiques","ShaderNodeTree")
    for libelle in ("Texel","Émission","Alpha","Aplats"):
        type_entree="NodeSocketColor" if libelle=="Texel" else "NodeSocketFloat"
        entree=g.interface.new_socket(name=libelle,in_out="INPUT",socket_type=type_entree)
        if libelle=="Alpha":
            entree.default_value=1.
    g.interface.new_socket(name="Intensité",in_out="OUTPUT",socket_type="NodeSocketFloat")
    entree=noeud(g,"NodeGroupInput","Pigment et surface",-1450,170).outputs
    fin=noeud(g,"NodeGroupOutput","Éclat indirect",1174,45)
    def calcul(x,y,titre,op,*params):
        n=noeud(g,"ShaderNodeMath",titre,x,y)
        n.operation=op
        for i,v in enumerate(params):
            if isinstance(v,bpy.types.NodeSocket):
                g.links.new(v,n.inputs[i])
            else:
                n.inputs[i].default_value=v
        return n.outputs[0]
    def curseur(x,y,cle,titre):
        n=noeud(g,"ShaderNodeValue",titre,x,y)
        n.outputs[0].default_value=1.
        if cle in rig:
            commander(n.outputs[0],rig,cle)
        return n.outputs[0]
    # L'éclat indirect reste plus visible sur les teintes sombres du masque.
    # Le seuil du moteur est exprimé en sRGB. Les couleurs Blender sont linéaires.
    canaux=noeud(g,"ShaderNodeSeparateColor","Pigment linéaire",-1180,818)
    g.links.new(entree["Texel"],canaux.inputs[0])
    r,v,b=canaux.outputs[:3]
    cie=calcul(-956,818,"Rouge et vert","MAXIMUM",r,v)
    cie=calcul(-749,818,"Pic de l'albédo","MAXIMUM",cie,b)
    cie=calcul(-541,818,"Courbe sRGB","POWER",cie,1./2.4)
    cie=calcul(-331,818,"Intensité sRGB","MULTIPLY_ADD",cie,1.055,-.055)
    sombre=noeud(g,"ShaderNodeMapRange","Surface sombre",-115,817)
    sombre.interpolation_type="SMOOTHSTEP"
    sombre.clamp=True
    for nom_entree,x in (("From Min",.2),("From Max",.87),("To Min",1.),("To Max",0.)):
        sombre.inputs[nom_entree].default_value=x
    g.links.new(cie,sombre.inputs[0])
    pigment=calcul(100,817,"Éclat dans l'ombre","MULTIPLY_ADD",sombre.outputs[0],.134,.123)
    mat=noeud(g,"ShaderNodeAttribute","Métallisation du patron",-540,463)
    mat.attribute_name=MAT
    vernis=calcul(-331,463,"Brillance","MULTIPLY",mat.outputs["Fac"],mat.outputs["Fac"])
    facteur=calcul(312,643,"Reflet du vernis","MULTIPLY_ADD",vernis,.09,pigment)
    carte=calcul(-1178,209,"Lumière locale","MULTIPLY_ADD",entree["Alpha"],-2.024,2.024)
    vitre=calcul(-1178,-53,"Réserve des diodes","SUBTRACT",1.,entree["Émission"])
    masque=calcul(-956,136,"Contour de la lentille","MULTIPLY",carte,vitre)
    peint=calcul(-956,-118,"Nuancier intact","SUBTRACT",1.,entree["Aplats"])
    zone=calcul(-739,125,"Zone éclairée","MULTIPLY",masque,peint)
    optique=curseur(-1171,-486,"fang_lueur","Pulsation du masque")
    iris=curseur(-1171,-734,"fang_ouverture","Ouverture des yeux")
    lumiere=calcul(-921,-456,"Contribution du signal","MULTIPLY_ADD",optique,.54,.46)
    oeil=calcul(-921,-722,"Contribution des yeux","MULTIPLY_ADD",iris,.43,.57)
    flux=calcul(-641,-485,"Flux incident","MULTIPLY",lumiere,oeil)
    rig["fang_diffusion"]=.78
    rig.id_properties_ui("fang_diffusion").update(min=0.,max=2.,default=.78,
        description="Reflet local des optiques sur les surfaces voisines du masque et du costume")
    puissance=curseur(-631,-751,"fang_diffusion","Réglage PBR")
    flux=calcul(-366,-471,"Puissance du reflet","MULTIPLY",flux,puissance)
    emission=calcul(88,80,"Lumière réfléchie","MULTIPLY",zone,flux)
    sortie=calcul(723,76,"Réponse de la matière","MULTIPLY",emission,facteur)
    g.links.new(sortie,fin.inputs[0])
    return g


def groupe_envers(nom):
    """Assombrir le revers de la section 3 sans ajouter une coque intérieure."""
    g=bpy.data.node_groups.new(nom.upper()+" · Envers de la doublure","ShaderNodeTree")
    g.interface.new_socket(name="Encre",in_out="INPUT",socket_type="NodeSocketColor")
    g.interface.new_socket(name="Encre",in_out="OUTPUT",socket_type="NodeSocketColor")
    entre=noeud(g,"NodeGroupInput","Pigment du patron",-192,354)
    zone=noeud(g,"ShaderNodeAttribute","Section du patron",-680,161)
    zone.attribute_name=ZONE
    test=noeud(g,"ShaderNodeMath","Doublure · 3",-462,123)
    test.operation="COMPARE"
    test.inputs[1].default_value=3.
    test.inputs[2].default_value=.1
    face=noeud(g,"ShaderNodeNewGeometry","Orientation du triangle",-460,-155)
    envers=noeud(g,"ShaderNodeMath","Revers de la doublure",-204,62)
    envers.operation="MULTIPLY"
    sombre=noeud(g,"ShaderNodeMixRGB","Ombre du tissu",56,255)
    sombre.blend_type="MULTIPLY"
    # Le moteur applique 0,46 après éclairage en sRGB. La traduction en
    # RVB linéaire sur un demi-ton vaut 0,20 avant la réponse du matériau.
    sombre.inputs[2].default_value=(.20,.20,.20,1.)
    fin=noeud(g,"NodeGroupOutput","Encre",320,260)
    g.links.new(zone.outputs["Fac"],test.inputs[0])
    g.links.new(test.outputs[0],envers.inputs[0])
    g.links.new(face.outputs["Backfacing"],envers.inputs[1])
    g.links.new(envers.outputs[0],sombre.inputs[0])
    g.links.new(entre.outputs[0],sombre.inputs[1])
    g.links.new(sombre.outputs[0],fin.inputs[0])
    return g


def calcul_rgb(g,titre,x,y,operation,*valeurs):
    n=noeud(g,"ShaderNodeVectorMath",titre,x,y)
    n.operation=operation
    for i,v in enumerate(valeurs):
        cible=n.inputs[3] if operation=="SCALE" and i==1 else n.inputs[i]
        if isinstance(v,bpy.types.NodeSocket):
            g.links.new(v,cible)
        else:
            cible.default_value=v if isinstance(v,tuple) else (v,v,v)
    return n.outputs[1 if operation=="DOT_PRODUCT" else 0]


def transfert_encre(nom,vers_srgb):
    """Fonction de transfert par composante, y compris au pied de la courbe."""
    titre="Linéaire vers sRGB" if vers_srgb else "sRGB vers linéaire"
    g=bpy.data.node_groups.new(nom.upper()+" · "+titre,"ShaderNodeTree")
    for sens in ("INPUT","OUTPUT"):
        g.interface.new_socket(name="RVB",in_out=sens,socket_type="NodeSocketVector")
    p=noeud(g,"NodeGroupInput","Pigment",-980,149).outputs[0]
    v=functools.partial(calcul_rgb,g)
    t=v("Seuil des noirs",-761,479,"SUBTRACT",p,.0031308 if vers_srgb else .04045)
    t=v("Partie positive",-547,472,"MAXIMUM",t,0.)
    t=v("Zone non linéaire",-344,467,"SIGN",t)
    bas=v("Pente initiale",-520,-234,"MULTIPLY",p,12.92 if vers_srgb else 1./12.92)
    if vers_srgb:
        haut=v("Courbe sRGB",-764,156,"POWER",p,1./2.4)
        haut=v("Gain et décalage",-545,146,"MULTIPLY_ADD",haut,1.055,-.055)
    else:
        haut=v("Gain et décalage",-764,156,"MULTIPLY_ADD",p,1./1.055,.055/1.055)
        haut=v("Retour linéaire",-545,146,"POWER",haut,2.4)
    ecart=v("Écart de pente",-316,96,"SUBTRACT",haut,bas)
    sortie=v("Raccord des deux branches",-16,152,"MULTIPLY_ADD",ecart,t,bas)
    fin=noeud(g,"NodeGroupOutput",titre,239,157)
    g.links.new(sortie,fin.inputs[0])
    return g


def groupe_encre(nom,rig):
    """Courbe de src/inking.ts sur l'albédo après occlusion de contact."""
    g=bpy.data.node_groups.new(nom.upper()+" · Sérigraphie","ShaderNodeTree")
    g.interface.new_socket(name="Albédo",in_out="INPUT",socket_type="NodeSocketColor")
    g.interface.new_socket(name="Émission",in_out="INPUT",socket_type="NodeSocketFloat")
    g.interface.new_socket(name="Pigment",in_out="OUTPUT",socket_type="NodeSocketColor")
    entree=noeud(g,"NodeGroupInput","Après occlusion",-1730,317)
    srgb=noeud(g,"ShaderNodeGroup","RVB de la sérigraphie",-1535,509)
    srgb.node_tree=transfert_encre(nom,True)
    g.links.new(entree.outputs["Albédo"],srgb.inputs[0])
    pigment=srgb.outputs[0]
    v=functools.partial(calcul_rgb,g)
    valeur=v("Luminance",-1314,465,"DOT_PRODUCT",pigment,(.243,.682,.075))
    def palier(nom,x,y,a,b,debut,fin):
        n=noeud(g,"ShaderNodeMapRange",nom,x,y)
        n.interpolation_type="SMOOTHSTEP"
        n.clamp=True
        for i,k in enumerate((a,b,debut,fin),1):
            n.inputs[i].default_value=k
        g.links.new(valeur,n.inputs[0])
        return n.outputs[0]
    def calcul(titre,x,y,op,a,b):
        n=noeud(g,"ShaderNodeMath",titre,x,y)
        n.operation=op
        for i,k in enumerate((a,b)):
            if isinstance(k,bpy.types.NodeSocket):
                g.links.new(k,n.inputs[i])
            else:
                n.inputs[i].default_value=k
        return n.outputs[0]
    def triple(titre,x,y,r,v,b):
        n=noeud(g,"ShaderNodeCombineXYZ",titre,x,y)
        for i,k in enumerate((r,v,b)):
            g.links.new(k,n.inputs[i])
        return n.outputs[0]
    bas=palier("Ombres",-857,802,.102,.231,-1.,0.)
    corps=palier("Début des demi-teintes",-1078,456,.068,.206,0.,1.)
    blanc=palier("Fin des demi-teintes",-1078,106,.488,.796,1.,0.)
    milieu=calcul("Tissu",-846,391,"MULTIPLY",corps,blanc)
    bleu=palier("Voile froid",-858,83,.186,.565,-1.,0.)
    tons=triple("Trois corrections",-619,489,bas,milieu,bleu)
    densite=noeud(g,"ShaderNodeAttribute","Réglage de la pièce",-614,143)
    densite.attribute_name=DENSITE
    variation=v("Densité de l’encre",-397,356,"MULTIPLY",tons,densite.outputs["Vector"])
    extraits=noeud(g,"ShaderNodeSeparateXYZ","Contributions",-182,369)
    g.links.new(variation,extraits.inputs[0])
    ombre,ton,froid=extraits.outputs[:3]
    commun=calcul("Valeur du pigment",35,375,"ADD",ombre,ton)
    froid=calcul("Correction du bleu",245,185,"ADD",commun,froid)
    extra=triple("Écart sRGB",457,366,commun,commun,froid)
    reserve=calcul("Réserve des optiques",33,-145,"SUBTRACT",1.,entree.outputs["Émission"])
    reglage=noeud(g,"ShaderNodeValue","Sérigraphie",25,-401)
    commander(reglage.outputs[0],rig,"fang_encre")
    force=calcul("Force des corrections",270,-135,"MULTIPLY",reserve,reglage.outputs[0])
    corrige=v("Correction locale",687,343,"SCALE",extra,force)
    corrige=v("Pigment corrigé",899,525,"ADD",pigment,corrige)
    corrige=v("Plancher des noirs",1115,485,"MAXIMUM",corrige,(.016,.016,.019))
    lineaire=noeud(g,"ShaderNodeGroup","Albédo corrigé",1318,490)
    lineaire.node_tree=transfert_encre(nom,False)
    g.links.new(corrige,lineaire.inputs[0])
    fin=noeud(g,"NodeGroupOutput","Pigment PBR",1564,490)
    g.links.new(lineaire.outputs[0],fin.inputs["Pigment"])
    return g


def groupe_patron(nom, rig, avec_surface, avec_hauteur=False):
    """Commande de nuancier, masques des impressions et des LED."""
    groupe = bpy.data.node_groups.new(nom.upper()+" · Sélecteur de nuancier","ShaderNodeTree")
    for cle in ("Texel","Fond"):
        groupe.interface.new_socket(name=cle,in_out="INPUT",socket_type="NodeSocketColor")
    if avec_surface:
        groupe.interface.new_socket(name="Surface",in_out="INPUT",socket_type="NodeSocketColor")
        groupe.interface.new_socket(name="Rugosité",in_out="INPUT",socket_type="NodeSocketFloat")
        groupe.interface.new_socket(name="Alpha",in_out="INPUT",socket_type="NodeSocketFloat").default_value=1.
    for cle in ("Couleur","Optiques"):
        groupe.interface.new_socket(name=cle,in_out="OUTPUT",socket_type="NodeSocketColor")
    groupe.interface.new_socket(name="Encre",in_out="OUTPUT",socket_type="NodeSocketFloat")
    if avec_surface:
        groupe.interface.new_socket(name="Rugosité",in_out="OUTPUT",socket_type="NodeSocketFloat")
    if "fang_lueur" in rig:
        groupe.interface.new_socket(name="Intensité",in_out="OUTPUT",socket_type="NodeSocketFloat")
    if avec_surface:
        groupe.interface.new_socket(name="Diffusion",in_out="OUTPUT",socket_type="NodeSocketFloat")
    if avec_hauteur:
        groupe.interface.new_socket(name="Relief",in_out="OUTPUT",socket_type="NodeSocketFloat")
    entrer = noeud(groupe,"NodeGroupInput","Photométrie", -1250, 495)
    canaux = noeud(groupe,"ShaderNodeSeparateColor","Séparation RVB", -987, 103)
    pic = noeud(groupe,"ShaderNodeMath","Canaux neutres",-769, -32)
    pic.operation="MAXIMUM"
    diff = noeud(groupe,"ShaderNodeMath","Dominante locale",-523, 147)
    diff.operation="SUBTRACT"
    masque = noeud(groupe,"ShaderNodeMapRange","Motif lumineux",-302,121)
    masque.clamp=True
    masque.inputs["From Min"].default_value=.033 if nom=="smog" else .082
    masque.inputs["From Max"].default_value=.134 if nom=="smog" else .306
    choix = noeud(groupe,"ShaderNodeValue","Atlas 0 · Aplats 1", 402, 732)
    rig["fang_aplats"]=0.
    rig.id_properties_ui("fang_aplats").update(min=0.,max=1.,description="Atlas sRGB à 0, nuancier PBR à 1")
    commander(choix.outputs[0],rig,"fang_aplats")
    sortir = noeud(groupe,"NodeGroupOutput","Matière", 1066, 437)
    liens = groupe.links
    liens.new(entrer.outputs[0],canaux.inputs[0])
    principal = 1 if nom=="smog" else 0
    liens.new(canaux.outputs[1-principal],pic.inputs[0])
    liens.new(canaux.outputs[2],pic.inputs[1])
    liens.new(canaux.outputs[principal],diff.inputs[0])
    liens.new(pic.outputs[0],diff.inputs[1])
    liens.new(diff.outputs[0],masque.inputs["Value"])
    encre=masque.outputs[0]
    if nom=="smog":
        gris = noeud(groupe,"ShaderNodeRGBToBW","Marquage neutre",-816,-393)
        lettre = noeud(groupe,"ShaderNodeMapRange","Encre 960",-532,-382)
        lettre.clamp=True
        lettre.inputs["From Min"].default_value=.058
        lettre.inputs["From Max"].default_value=.145
        liens.new(entrer.outputs[0],gris.inputs[0])
        liens.new(gris.outputs[0],lettre.inputs["Value"])
        encre=lettre.outputs[0]
    led=noeud(groupe,"ShaderNodeAttribute","Zone d'optique",-303,402)
    led.attribute_name="fang_led"
    marquage=noeud(groupe,"ShaderNodeAttribute","Zone d'impression",-301,-247)
    marquage.attribute_name="fang_impression"
    f_led=noeud(groupe,"ShaderNodeMath","Limite lumineuse",-63,238)
    f_print=noeud(groupe,"ShaderNodeMath","Limite du motif",-63,-93)
    f_led.operation=f_print.operation="MULTIPLY"
    liens.new(led.outputs["Fac"],f_led.inputs[0])
    liens.new(masque.outputs[0],f_led.inputs[1])
    liens.new(marquage.outputs["Fac"],f_print.inputs[0])
    liens.new(encre,f_print.inputs[1])
    couleurs=palette(nom)
    signal=next((p for p in couleurs.values() if p["emission_strength"]>0),next(iter(couleurs.values())))
    code_encre={"smog":"sleeve_print_gray","echo":"salmon_pink_fabric"}.get(nom)
    rgb=tuple(couleurs[code_encre]["linear_rgb"])+(1.,) if code_encre else (0.,0.,0.,1.)
    fond=noeud(groupe,"ShaderNodeMixRGB","Couleur du signal",165,502)
    fond.inputs[2].default_value=tuple(signal["linear_rgb"])+(1.,)
    liens.new(f_led.outputs[0],fond.inputs[0])
    liens.new(entrer.outputs[1],fond.inputs[1])
    motif=noeud(groupe,"ShaderNodeMixRGB","Détail imprimé",398,514)
    motif.inputs[2].default_value=rgb
    liens.new(f_print.outputs[0],motif.inputs[0])
    liens.new(fond.outputs[0],motif.inputs[1])
    emission=noeud(groupe,"ShaderNodeMixRGB","Lumière",243,72)
    emission.inputs[1].default_value=(0.,0.,0.,1.)
    emission.inputs[2].default_value=lineaire(signal["emission_hex"])
    if nom=="oni":
        # Le motif des anneaux alterne corail et menthe sur la même carte.
        liens.new(entrer.outputs["Texel"],emission.inputs[2])
    couleur_entree = entrer.outputs[0]
    signal_entree = f_led.outputs[0]
    if avec_surface:
        # La carte non colorimétrique suit la convention de l'atelier dans
        # fit.py. Le nuancier pur conserve les propriétés exactes de la fiche.
        canals=noeud(groupe,"ShaderNodeSeparateColor","Occlusion · rugosité · émissions",-980,1100)
        liens.new(entrer.outputs["Surface"],canals.inputs[0])
        occlusion=noeud(groupe,"ShaderNodeMixRGB","Ombres de contact",-647,1100)
        occlusion.blend_type="MULTIPLY"
        occlusion.inputs[0].default_value=.45
        liens.new(entrer.outputs["Texel"],occlusion.inputs[1])
        liens.new(canals.outputs[0],occlusion.inputs[2])
        couleur_entree=occlusion.outputs[0]
        if "fang_encre" in rig:
            correction=noeud(groupe,"ShaderNodeGroup","Densité par pièce",-333,1118)
            correction.node_tree=groupe_encre(nom,rig)
            liens.new(couleur_entree,correction.inputs["Albédo"])
            liens.new(canals.outputs[2],correction.inputs["Émission"])
            couleur_entree=correction.outputs["Pigment"]
        optique=noeud(groupe,"ShaderNodeMapRange","Émission de la carte",-630,1421)
        optique.clamp=True
        optique.inputs["From Min"].default_value=.04
        optique.inputs["From Max"].default_value=.92
        liens.new(canals.outputs[2],optique.inputs["Value"])
        select=noeud(groupe,"ShaderNodeMapRange","Signal du rendu",2,1080)
        liens.new(choix.outputs[0],select.inputs["Value"])
        liens.new(optique.outputs[0],select.inputs["To Min"])
        liens.new(f_led.outputs[0],select.inputs["To Max"])
        signal_entree=select.outputs[0]
        if nom=="oni":
            # Les anneaux et les diodes font désormais partie des manchettes
            # et des bottes. Le masque local isole les deux teintes d'émission.
            signal_entree=optique.outputs[0]
            liens.new(signal_entree,fond.inputs[0])
            liens.new(entrer.outputs["Texel"],fond.inputs[2])
        rugosite=noeud(groupe,"ShaderNodeMapRange","Brillance locale",683,1080)
        liens.new(choix.outputs[0],rugosite.inputs["Value"])
        liens.new(canals.outputs[1],rugosite.inputs["To Min"])
        liens.new(entrer.outputs["Rugosité"],rugosite.inputs["To Max"])
        liens.new(rugosite.outputs[0],sortir.inputs["Rugosité"])
        reflet=noeud(groupe,"ShaderNodeGroup","Éclat local de la carte",651,1469)
        reflet.node_tree=groupe_eclat(nom,rig)
        reflet.width=231.
        liens.new(entrer.outputs["Texel"],reflet.inputs["Texel"])
        liens.new(canals.outputs[2],reflet.inputs["Émission"])
        liens.new(entrer.outputs["Alpha"],reflet.inputs["Alpha"])
        liens.new(choix.outputs[0],reflet.inputs["Aplats"])
        liens.new(reflet.outputs[0],sortir.inputs["Diffusion"])
    liens.new(signal_entree,emission.inputs[0])
    if nom in ("smog","echo"):
        envers=noeud(groupe,"ShaderNodeGroup","Envers de la doublure",193,778)
        envers.node_tree=groupe_envers(nom)
        liens.new(couleur_entree,envers.inputs[0])
        couleur_entree=envers.outputs[0]
    choix_couleur=noeud(groupe,"ShaderNodeMixRGB","Atlas ou aplat",645,556)
    liens.new(choix.outputs[0],choix_couleur.inputs[0])
    liens.new(couleur_entree,choix_couleur.inputs[1])
    liens.new(motif.outputs[0],choix_couleur.inputs[2])
    liens.new(choix_couleur.outputs[0],sortir.inputs[0])
    liens.new(emission.outputs[0],sortir.inputs[1])
    if "fang_lueur" in rig:
        # L'intensité reste à 1 sur les zones qui ne portent pas cet attribut.
        eclat=noeud(groupe,"ShaderNodeAttribute","Optiques mobiles",81,-590)
        eclat.attribute_name="fang_eclat"
        intensite=noeud(groupe,"ShaderNodeMapRange","Pulsation du masque",468,-582)
        intensite.inputs["To Min"].default_value=1.
        commander(intensite.inputs["To Max"],rig,"fang_lueur")
        liens.new(eclat.outputs["Fac"],intensite.inputs["Value"])
        liens.new(intensite.outputs[0],sortir.inputs["Intensité"])
    if avec_hauteur:
        rig["fang_relief"]=1.
        rig.id_properties_ui("fang_relief").update(min=0.,max=1.,default=1.,
            description="Relief de l’atlas sur toutes les pièces. À 1, 29 niveaux par millimètre")
        relief=noeud(groupe,"ShaderNodeMapRange","Relief de l’atlas",737,-598)
        relief.inputs["To Min"].default_value=1.
        relief.inputs["To Max"].default_value=0.
        commander(relief.inputs["To Min"],rig,"fang_relief")
        liens.new(choix.outputs[0],relief.inputs["Value"])
        liens.new(relief.outputs[0],sortir.inputs["Relief"])
    if avec_surface:
        empreinte = noeud(groupe,"ShaderNodeMath","Variation de relief",659,-185)
        empreinte.operation = "MULTIPLY"
        liens.new(f_print.outputs[0],empreinte.inputs[0])
        liens.new(choix.outputs[0],empreinte.inputs[1])
        liens.new(empreinte.outputs[0],sortir.inputs[2])
    else:
        liens.new(f_print.outputs[0],sortir.inputs[2])
    return groupe


class Matieres:
    def __init__(self, nom, taille, rig):
        self.nom=nom
        def pack(fichier, identifiant, titre, espace):
            image=bpy.data.images.load(str(fichier),check_existing=False)
            image.name=nom.upper()+" · "+titre
            image[identifiant]=nom
            image.colorspace_settings.name=espace
            if identifiant==ATLAS_ID and image.depth==32:
                image["fang_hauteur"]=True
            if identifiant==SURFACE_ID or image.get("fang_hauteur"):
                # Alpha transporte l'éclat de la carte technique ou le relief
                # de l'albédo. Les canaux RVB restent toujours indépendants.
                image.alpha_mode="CHANNEL_PACKED"
            exiger(tuple(image.size)==(taille,taille),"Taille de la texture inattendue")
            image.pack()
            image.filepath_raw="//"+Path(os.path.relpath(fichier,SORTIE)).as_posix()
            exiger(image.packed_file is not None,"Impossible d'intégrer l'atlas")
            return image
        self.image=pack(source(nom)[2],ATLAS_ID,"Atlas couleur","sRGB")
        self.carte=pack(carte(nom),SURFACE_ID,"Occlusion · rugosité · émission","Non-Color") if carte(nom).is_file() else None
        self.groupe=groupe_patron(nom,rig,bool(self.carte),bool(self.image.get("fang_hauteur")))
        self.nuancier=palette(nom)
        self.cache={cle:self.creer(cle) for cle in self.nuancier}

    def creer(self, cle):
        p=self.nuancier[cle]
        mat=bpy.data.materials.new(cle)
        mat.use_fake_user=True
        rgb=tuple(p["linear_rgb"])+(1.,)
        mat.diffuse_color=rgb
        mat.metallic=p["metallic"]
        mat.roughness=p["roughness"]
        mat["fang_nuance"]=cle
        mat["fang_hex"]=p["hex"]
        mat["fang_emission"]=p["emission_hex"]
        mat["fang_force"]=p["emission_strength"]
        if mat.node_tree is None:
            mat.use_nodes=True
        arbre=mat.node_tree
        arbre.nodes.clear()
        uv=noeud(arbre,"ShaderNodeUVMap","Dépliage du patron",-1181,323)
        uv.uv_map=UV
        tex=noeud(arbre,"ShaderNodeTexImage","Illustration sRGB embarquée",-966,323)
        tex.image=self.image
        tex.interpolation="Linear"
        tex.extension="EXTEND"
        groupe=noeud(arbre,"ShaderNodeGroup","Sélecteur sur l’armature",-581,265)
        groupe.node_tree=self.groupe
        groupe.width=227
        groupe.inputs["Fond"].default_value=rgb
        surface=noeud(arbre,"ShaderNodeBsdfPrincipled","Finition PBR "+p["hex"],-202,266)
        surface.inputs["Base Color"].default_value=rgb
        surface.inputs["Metallic"].default_value=p["metallic"]
        surface.inputs["Roughness"].default_value=p["roughness"]
        surface.inputs["Emission Color"].default_value=lineaire(p["emission_hex"])
        surface.inputs["Emission Strength"].default_value=p["emission_strength"]
        fin=noeud(arbre,"ShaderNodeOutputMaterial","Rendu",456,267)
        liens=arbre.links
        liens.new(uv.outputs["UV"],tex.inputs["Vector"])
        liens.new(tex.outputs["Color"],groupe.inputs["Texel"])
        liens.new(groupe.outputs["Couleur"],surface.inputs["Base Color"])
        if self.image.get("fang_hauteur"):
            # Même pente physique pour la lumière et le spéculaire sur le BSDF.
            bosse=noeud(arbre,"ShaderNodeBump","Relief de l’atlas · 29 pas/mm",-766,-758)
            bosse.inputs["Distance"].default_value=RELIEF_M
            bosse.inputs["Strength"].default_value=1.
            liens.new(groupe.outputs["Relief"],bosse.inputs["Strength"])
            liens.new(tex.outputs["Alpha"],bosse.inputs["Height"])
            liens.new(bosse.outputs["Normal"],surface.inputs["Normal"])
        brillance=surface.inputs["Roughness"]
        if self.carte:
            zones=noeud(arbre,"ShaderNodeTexImage","Carte de surface embarquée",-966,-104)
            zones.image=self.carte
            zones.interpolation="Linear"
            zones.extension="EXTEND"
            liens.new(uv.outputs["UV"],zones.inputs["Vector"])
            liens.new(zones.outputs["Color"],groupe.inputs["Surface"])
            liens.new(zones.outputs["Alpha"],groupe.inputs["Alpha"])
            liens.new(groupe.outputs["Rugosité"],surface.inputs["Roughness"])
            groupe.inputs["Rugosité"].default_value=p["roughness"]
        signal=next((v for v in self.nuancier.values() if v["emission_strength"]>0),None)
        if signal and not p["emission_strength"]:
            glow=noeud(arbre,"ShaderNodeEmission","Liseré local au trait du masque",-179,487)
            glow.inputs["Strength"].default_value=signal["emission_strength"]
            liens.new(groupe.outputs["Optiques"],glow.inputs[0])
            somme=noeud(arbre,"ShaderNodeAddShader","Couche lumineuse",170,327)
            liens.new(surface.outputs[0],somme.inputs[0])
            liens.new(glow.outputs[0],somme.inputs[1])
            couche=somme.outputs[0]
        else:
            couche=surface.outputs[0]
        if self.carte:
            reflet=noeud(arbre,"ShaderNodeEmission","Reflet sur les surfaces voisines",-181,736)
            reflet.inputs["Color"].default_value=lineaire(TEINTES_ECLAT[self.nom])
            liens.new(groupe.outputs["Diffusion"],reflet.inputs["Strength"])
            assembler=noeud(arbre,"ShaderNodeAddShader","Éclat indirect",397,568)
            liens.new(couche,assembler.inputs[0])
            liens.new(reflet.outputs[0],assembler.inputs[1])
            couche=assembler.outputs[0]
            fin.location=(647,471)
        liens.new(couche,fin.inputs["Surface"])
        if signal and groupe.outputs.get("Intensité"):
            cible=surface.inputs["Emission Strength"] if p["emission_strength"] else glow.inputs["Strength"]
            gain=noeud(arbre,"ShaderNodeMath","Intensité de l’optique",-467,-483)
            gain.operation="MULTIPLY"
            gain.inputs[1].default_value=cible.default_value
            liens.new(groupe.outputs["Intensité"],gain.inputs[0])
            liens.new(gain.outputs[0],cible)
        if cle in ("coat_hood_black","parka_charcoal"):
            encre=self.nuancier["sleeve_print_gray" if self.nom=="smog" else "salmon_pink_fabric"]
            variation=noeud(arbre,"ShaderNodeMapRange","Rugosité de l'encre",-539,-95)
            variation.inputs["From Min"].default_value=0.
            variation.inputs["From Max"].default_value=1.
            variation.inputs["To Min"].default_value=p["roughness"]
            variation.inputs["To Max"].default_value=encre["roughness"]
            if self.carte:
                liens.new(groupe.outputs["Rugosité"],variation.inputs["To Min"])
            liens.new(groupe.outputs["Encre"],variation.inputs["Value"])
            liens.new(variation.outputs[0],brillance)
        arbre.nodes.active=tex
        return mat


def attribut(mesh, nom, type_attr, champ, valeurs):
    a = mesh.attributes.new(nom, type_attr, "POINT")
    dtype = np.int32 if type_attr == "INT" else np.float32
    a.data.foreach_set(champ, np.ascontiguousarray(valeurs, dtype=dtype).ravel())


def obtenir_attr(mesh, nom, champ="value", largeur=1):
    attr = mesh.attributes.get(nom)
    exiger(attr is not None and attr.domain == "POINT", mesh.name + " · attribut absent " + nom)
    dtype = np.int32 if attr.data_type == "INT" else np.float32
    a = np.empty(len(mesh.vertices)*largeur, dtype=dtype)
    attr.data.foreach_get(champ, a)
    return a.reshape(-1, largeur) if largeur > 1 else a


def lire_attribut(collection, champ, n=3, dtype=np.float32):
    valeurs = np.empty(len(collection)*n, dtype=dtype)
    collection.foreach_get(champ, valeurs)
    return valeurs.reshape(-1, n) if n > 1 else valeurs


def empreinte_normales(valeurs):
    # Une empreinte par module suffit à identifier le patron inchangé, y
    # compris les rares angles mal représentés dans l'encodage de Blender.
    directions = np.rint(unite(valeurs)*1e5).astype("<i4")
    return hashlib.sha256(directions.tobytes()).hexdigest()


def empreinte_poing(coordonnees, indices):
    flux=hashlib.sha256(coordonnees.astype("<f4").tobytes())
    flux.update(indices.astype("<i4").tobytes())
    return flux.hexdigest()


def installer_poing(rig, objet, mouvement, dominant):
    """Un curseur par main, fermeture et correction du rayon de courbure."""
    mesh=objet.data
    attribut(mesh,ZONE,"INT","value",mouvement[:,6])
    if np.any(mouvement[:,6]==blender_anse.ZONE):
        blender_anse.inscrire(sys.modules[__name__],objet,mouvement)
    if not np.any(mouvement[:,6]==1):
        return
    exiger(dominant in (5,11) and np.all(mouvement[:,6]==1),objet.name+" · doigt sans poignet")
    cote="R" if dominant==5 else "L"
    objet["fang_main"]=cote
    base=objet.shape_key_add(name="Main ouverte",from_mix=False)
    cle=objet.shape_key_add(name=POING,from_mix=False)
    cle.relative_key=base
    cle.slider_min=0.
    cle.slider_max=1.
    positions=lire_attribut(base.data,"co")
    ferme=positions+vers_blender(mouvement[:,:3].astype(float)/800.)
    cle.data.foreach_set("co",np.ascontiguousarray(ferme,dtype=np.float32).ravel())
    attribut(mesh,NORMALE_POING,"FLOAT_VECTOR","vector",vers_blender(mouvement[:,3:6].astype(float)/127.))
    indices=lire_attribut(mesh.loops,"vertex_index",1,np.int32)
    mesh["fang_empreinte_poing"]=empreinte_poing(ferme,indices)
    commande="fang_poing_"+cote
    commander(cle,rig,commande,"value")
    if mouvement.shape[1]==10:
        # La clé visible représente la vraie main à mi-course. Sa référence
        # est le milieu linéaire muet. Seule leur différence s'ajoute à la pose.
        milieu=objet.shape_key_add(name=MI_COURSE,from_mix=False)
        milieu.relative_key=base
        milieu.mute=True
        milieu.lock_shape=True
        souple=objet.shape_key_add(name=SOUPLE,from_mix=False)
        souple.relative_key=milieu
        p=(positions+ferme)*.5
        q=p+vers_blender(mouvement[:,7:10].astype(float)/2500.)
        milieu.data.foreach_set("co",np.ascontiguousarray(p,dtype=np.float32).ravel())
        souple.data.foreach_set("co",np.ascontiguousarray(q,dtype=np.float32).ravel())
        commander(souple,rig,commande,"value","4*x*(1-x)")


def subdiviser(o):
    """Un seul niveau, après la pose. Les coutures de l'atlas sont bloquées."""
    mesh=o.data
    cotes=lire_attribut(mesh.loops,"edge_index",1,np.int32)
    usages=np.bincount(cotes,minlength=len(mesh.edges))
    frontieres=(usages!=2).astype(np.float32)
    crease=mesh.attributes.new("crease_edge","FLOAT","EDGE")
    crease.data.foreach_set("value",frontieres)
    mod=o.modifiers.new("Textile · gros plan au rendu","SUBSURF")
    mod.subdivision_type="CATMULL_CLARK"
    mod.levels=1
    mod.render_levels=1
    mod.show_viewport=False
    mod.show_render=True
    mod.boundary_smooth="PRESERVE_CORNERS"
    mod.uv_smooth="NONE"
    mod.use_custom_normals=True
    if hasattr(mod,"use_creases"):
        mod.use_creases=True


def creer_module(rig, classeur, mat, index, label, v, f, categorie, decor, identifiant, mouvement):
    # L'objet conserve les coutures distinctes de l'atlas et les noms du patron.
    a, b = v[:, 8].astype(int), v[:, 9].astype(int)
    part = np.minimum(v[:, 10] / 255.,1.)
    w = np.zeros((len(v), len(NOMS)), dtype=float)
    w[np.arange(len(v)), a] = 1 - part
    w[np.arange(len(v)), b] += part
    majoritaire = int(w.sum(axis=0).argmax())
    titre = f"{index+1:03d} · {label}"
    mesh = bpy.data.meshes.new(titre)
    mesh.from_pydata(vers_blender(v[:, :3]).tolist(), [], f.tolist())
    mesh.update()
    # Certaines valeurs proches de la demi-unité changent d'un cran entre
    # les doubles de l'atelier et les flottants 32 bits de Blender. Conserver
    # seulement ces rares composantes évite de doubler le maillage en mémoire.
    p64=v[:,:8]
    p32=p64.astype(np.float32).astype(float)
    p32[:,3:6]=unite(p32[:,3:6])
    p32[:,7]=1-(1-p64[:,7]).astype(np.float32).astype(float)
    pas=np.array([9500]*3+[127]*3+[65535]*2)
    frontiere=np.argwhere(np.rint(p64*pas)!=np.rint(p32*pas))
    if len(frontiere):
        mesh["fang_precisions"]=json.dumps([[int(i),int(j),p64[i,j],p32[i,j]] for i,j in frontiere])
    exiger(len(mesh.polygons) == len(f), "Topologie modifiée pour " + titre)
    mesh.polygons.foreach_set("use_smooth", np.ones(len(f), dtype=bool))
    descripteur = mesh.uv_layers.new(name=UV)
    ids = lire_attribut(mesh.loops, "vertex_index", 1, np.int32)
    sans_face=np.flatnonzero(np.bincount(ids,minlength=len(v))==0)
    if len(sans_face):
        mesh["fang_isoles"]=json.dumps({str(i):v[i,6:8].tolist() for i in sans_face})
    uv = v[ids, 6:8].copy()
    uv[:, 1] = 1-uv[:, 1]
    descripteur.uv.foreach_set("vector", np.ascontiguousarray(uv, dtype=np.float32).ravel())
    normales = vers_blender(v[:, 3:6])
    mesh.normals_split_custom_set_from_vertices(normales.tolist())
    attribut(mesh, MAT, "FLOAT", "value", v[:, 11] / 255.)
    attribut(mesh, LIGNE, "FLOAT", "value", v[:, 12])
    attribut(mesh,"fang_led","FLOAT","value",np.full(len(v),decor=="led"))
    attribut(mesh,"fang_impression","FLOAT","value",np.full(len(v),decor=="impression"))
    # Ces données gardent l'ordre des influences et la précision d'origine pour
    # les sommets qui ne sont pas modifiés dans Blender.
    attribut(mesh, NORMAL, "FLOAT_VECTOR", "vector", normales)
    attribut(mesh, JONCTION, "INT", "value", a)
    attribut(mesh, SECOND, "INT", "value", b)
    mesh.materials.append(mat)
    mesh.update()
    mesh["fang_empreinte_normales"] = empreinte_normales(lire_attribut(mesh.corner_normals,"vector"))
    o = bpy.data.objects.new(titre, mesh)
    classeur.objects.link(o)
    o[CHAMP] = index
    o["fang_nom"] = label
    o["fang_categorie"] = categorie
    if identifiant:
        o["fang_reference"]=identifiant
    o["fang_attache"] = NOMS[majoritaire]
    o.parent = rig
    if mouvement is not None:
        installer_poing(rig,o,mouvement,majoritaire)
    for os_id in np.flatnonzero(w.sum(axis=0) > 0):
        groupe = o.vertex_groups.new(name=NOMS[os_id])
        poids = w[:, os_id]
        pleins = np.flatnonzero(poids >= 1).tolist()
        if pleins:
            groupe.add(pleins, 1., "REPLACE")
        for j in np.flatnonzero((poids > 0) & (poids < 1)):
            groupe.add([int(j)], float(poids[j]), "REPLACE")
    mod = o.modifiers.new("Déformation linéaire · 2 influences", "ARMATURE")
    mod.object = rig
    mod.use_bone_envelopes = False
    mod.use_vertex_groups = True
    mod.use_deform_preserve_volume = False
    if label.casefold().startswith(("capuche • sergé","capuche • doublure","manche",
                                    "veste courte","imperméable","kimono","sarouel",
                                    "pan de lin","doublure • poncho","legging","sous-veste")):
        subdiviser(o)
    return o


def installer_studio(scene, parent, v, nom):
    studio = collection(parent, "90 · Studio de lumière")
    studio.hide_select = True
    minimum = v[:, :3].min(axis=0)
    maximum = v[:, :3].max(axis=0)
    centre = Vector(vers_blender((minimum + maximum)*.5))
    h = max(maximum[1]-minimum[1], (maximum[0]-minimum[0])*1.2)
    camera_data = bpy.data.cameras.new("Portrait orthographique")
    camera_data.type = "ORTHO"
    camera_data.passepartout_alpha=.86
    camera_data.ortho_scale = float(h * 1.105)
    camera = bpy.data.objects.new("Portrait de face", camera_data)
    studio.objects.link(camera)
    camera.location = centre + Vector((0, -6.5, 0))
    camera.rotation_euler = (math.pi*.5, 0., 0.)
    camera.hide_set(True)
    scene.camera = camera
    for libelle,degres in (("Trois quarts",29.),("Profil",90.),("Dos",180.)):
        oeil=camera_data.copy()
        oeil.name="Cadre · "+libelle
        point=bpy.data.objects.new(libelle,oeil)
        studio.objects.link(point)
        angle=math.radians(degres)
        point.location=centre+Vector((6.5*math.sin(angle),-6.5*math.cos(angle),.11))
        point.rotation_euler=(centre-point.location).to_track_quat("-Z","Y").to_euler()
        point.hide_set(True)

    def lampe(nom, point, puissance, couleur, taille):
        data = bpy.data.lights.new(nom, "AREA")
        data.energy = puissance
        data.color = couleur
        data.shape = "DISK"
        data.size = taille
        obj = bpy.data.objects.new(nom, data)
        studio.objects.link(obj)
        obj.location = centre + Vector(point)
        obj.rotation_euler = (centre-obj.location).to_track_quat("-Z","Y").to_euler()

    lampe("01 · Principale", (-2.8,-3.3,3.8), 409, (1.,.945,.862), 3.35)
    lampe("02 · Débouchage", (2.65,-2.61,1.04), 191, (.71,.81,1.), 3.1)
    lampe("03 · Liseré", (1.2,2.1,2.44), 297, (.82,.93,1.), 2.71)
    scene.world = bpy.data.worlds.new("Fond de l'atelier")
    scene.world.color = (.093,.091,.119)
    if scene.world.node_tree is None:
        scene.world.use_nodes=True
    fond=next(n for n in scene.world.node_tree.nodes if n.type=="BACKGROUND")
    fond.inputs["Color"].default_value=(.24,.24,.31,1.)
    fond.inputs["Strength"].default_value=1.
    # Un fond de portrait doux, sans altérer la lumière des autres rayons.
    arbre=scene.world.node_tree
    coord=noeud(arbre,"ShaderNodeTexCoord","Cadre de la caméra",-1570,390)
    distance=noeud(arbre,"ShaderNodeVectorMath","Centre du plateau",-1355,398)
    distance.operation="DISTANCE"
    distance.inputs[1].default_value=(.53,.61,0.)
    arbre.links.new(coord.outputs["Window"],distance.inputs[0])
    fondu=noeud(arbre,"ShaderNodeMapRange","Pénombre",-1138,402)
    fondu.interpolation_type="SMOOTHSTEP"
    fondu.inputs[1].default_value=.051
    fondu.inputs[2].default_value=.801
    arbre.links.new(distance.outputs["Value"],fondu.inputs["Value"])
    couleurs=noeud(arbre,"ShaderNodeMixRGB","Dégradé du fond",-895,403)
    couleurs.inputs[1].default_value=(.399,.402,.479,1.)
    couleurs.inputs[2].default_value=(.067,.064,.11,1.)
    arbre.links.new(fondu.outputs[0],couleurs.inputs[0])
    trajet=noeud(arbre,"ShaderNodeLightPath","Caméra et reflets",-895,153)
    melange=noeud(arbre,"ShaderNodeMixRGB","Éclairage neutre",-605,284)
    melange.inputs[1].default_value=tuple(fond.inputs["Color"].default_value)
    arbre.links.new(trajet.outputs["Is Camera Ray"],melange.inputs[0])
    arbre.links.new(couleurs.outputs[0],melange.inputs[2])
    arbre.links.new(melange.outputs[0],fond.inputs["Color"])
    scene.render.engine="BLENDER_EEVEE"
    scene.eevee.taa_render_samples=48
    scene.eevee.shadow_ray_count=2
    scene.render.resolution_x = 1500
    scene.render.resolution_y = 1800
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = False
    scene.render.image_settings.file_format = "PNG"
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.exposure = -1.23 if nom in ("echo","smog") else -1.54
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.scale_length = 1.
    scene.render.fps = 60
    scene.frame_start = 1
    scene.frame_end = 180
    scene.frame_set(1)
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type != "VIEW_3D":
                continue
            espace = area.spaces.active
            espace.shading.type = "SOLID"
            espace.shading.color_type = "TEXTURE"
            espace.shading.light = "FLAT"
            espace.overlay.show_overlays = False
            espace.overlay.show_relationship_lines = False
            espace.clip_start = .005
            espace.clip_end = 100.
            region = espace.region_3d
            region.view_location = centre
            region.view_distance = float(h*1.41)
            region.view_rotation = Quaternion((1,0,0), math.pi/2)
            region.view_perspective = "ORTHO"


# Conversion des matrices de déformation du jeu en actions Blender.
# Un sommet est multiplié par pose @ inverse(repos) dans Blender. Les données
# de Three contiennent déjà ce produit. Il faut donc retrouver pose en
# multipliant à droite par repos, après le changement de repère et d'unité.
ROTATION_AXES = np.array(((1.,0.,0.,0.),(0.,0.,-1.,0.),(0.,1.,0.,0.),(0.,0.,0.,1.)))
DEBUT_ACTIONS = 2


EXPRESSION=(
    ("fang_lueur",1.,.48,1.65,"Intensité des optiques et diodes"),
    ("fang_ouverture",1.,.18,1.16,"Ouverture des yeux et hauteur des paupières"),
    ("fang_mandibule",0.,0.,1.,"Ouverture de la mâchoire d’Oni"),
    ("fang_reticule",0.,-1.4,1.4,"Angle du réticule d’Echo, en radians"),
)


@functools.lru_cache(maxsize=1)
def prises(nom):
    chemin=chemin_actions(nom)
    if not chemin.is_file():
        return None
    animation=json.loads(chemin.read_text(encoding="utf-8"))
    exiger(animation["id"]==nom and animation["fps"]==60,"Animation incompatible avec le personnage")
    exiger(float(animation["scale"])>0. and animation["clips"],"Animation vide ou échelle invalide")
    exiger(len(set(c["key"] for c in animation["clips"]))==len(animation["clips"]),"Noms d'actions en double")
    retour=[]
    debut=DEBUT_ACTIONS
    for clip in animation["clips"]:
        poses=clip["frames"]
        nombre=len(poses)
        donnees=np.asarray([f["bones"] for f in poses],dtype=float)
        exiger(donnees.shape==(nombre,len(NOMS),16) and nombre>=2,"Taille de la séquence incorrecte")
        matrices=donnees.reshape(nombre,len(NOMS),4,4).swapaxes(-1,-2)
        matrices[:,:,1,3]+=np.asarray([f.get("height",0.) for f in poses])[:,None]
        matrices[:,:,:3,3]/=animation["scale"]
        matrices=ROTATION_AXES@matrices@ROTATION_AXES.T
        poings=np.asarray([f["grip"] for f in poses],dtype=float)
        exiger(np.isfinite(matrices).all() and np.all((poings>=0)&(poings<=1)),"Pose non finie")
        visages=np.asarray([f.get("expression") for f in poses],dtype=float)
        exiger(visages.shape==(nombre,4) and np.isfinite(visages).all() and "masque" in animation,
               nom+" · relancer node tools/poses.mjs pour intégrer les expressions du masque")
        for i,(cle,_,bas,haut,_) in enumerate(EXPRESSION):
            exiger(np.all((visages[:,i]>=bas)&(visages[:,i]<=haut)),nom+" · amplitude incorrecte de "+cle)
        retour.append({"titre":clip["name"],"id":clip["key"],"debut":debut,"fin":debut+nombre-1,
                        "temps":np.array([f.get("time",k/60.) for k,f in enumerate(poses)]),
                        "altitude":np.array([f.get("height",0.) for f in poses]),
                        "impacts":clip["impacts"],"matrices":matrices,"poings":poings,"visages":visages})
        debut+=nombre
    return animation["bind"],retour,{**animation["masque"],"encre":animation.get("encre")}


def correspondance_encre(nom,info):
    source=prises(nom)
    encre=source[2]["encre"] if source else None
    if not encre:
        return []
    nuances=encre["nuances"]
    indices=encre["indices"]
    exiger(len(indices)==len(info["groups"]) and all(0<=i<len(nuances) for i in indices),
           nom+" · relancer node tools/poses.mjs pour synchroniser les réglages de matière")
    courbes=np.asarray([n["courbe"] for n in nuances],dtype=float)/255.
    exiger(courbes.shape==(len(nuances),3) and np.all(abs(courbes)<=1.),nom+" · densité incorrecte")
    return [(i,nuances[i]["nom"],courbes[i]) for i in indices]


# Les pans de tunique suivent les genoux dans le jeu. Cette traduction en
# Geometry Nodes conserve un modificateur d'armature ordinaire et les formes
# de repos éditables. Les guides du bassin et des jambes servent à la jupe.
# Les deux guides supplémentaires de Smog suivent le buste et le masque.
PATRON_TISSU = "fang_repos_tissu"
ECHELLE_JEU = 1.335


class Drapage:
    def __init__(self, nom, rig, type_groupe="fang_drape"):
        self.rig=rig
        self.g=bpy.data.node_groups.new(nom,"GeometryNodeTree")
        self.g.is_modifier=True
        self.g[type_groupe]=True
        self.g.interface.new_socket(name="Géométrie",in_out="INPUT",socket_type="NodeSocketGeometry")
        self.g.interface.new_socket(name="Géométrie",in_out="OUTPUT",socket_type="NodeSocketGeometry")
        self.niveaux={}
        self.entree=self.ajout("NodeGroupInput","Patron").outputs[0]

    def ajout(self,classe,etiquette):
        n=self.g.nodes.new(classe)
        n.label=etiquette
        n.width=188.
        self.niveaux[n]=0
        return n

    def raccorder(self,n,valeurs):
        for i,v in valeurs.items():
            if isinstance(v,bpy.types.NodeSocket):
                self.g.links.new(v,n.inputs[i])
                self.niveaux[n]=max(self.niveaux[n],1+self.niveaux[v.node])
            else:
                n.inputs[i].default_value=v
        return n

    def valeur(self,champ):
        n=self.ajout("ShaderNodeValue",champ)
        commander(n.outputs[0],self.rig,champ)
        return n.outputs[0]

    def scalaire(self,op,a,b=None,titre=""):
        n=self.ajout("ShaderNodeMath",titre)
        n.operation=op
        return self.raccorder(n,{0:a} if b is None else {0:a,1:b}).outputs[0]

    def vecteur(self,op,a,b=None,titre=""):
        n=self.ajout("ShaderNodeVectorMath",titre)
        n.operation=op
        self.raccorder(n,{0:a} if b is None else {0:a,3 if op=="SCALE" else 1:b})
        return n.outputs["Value" if op in ("LENGTH","DOT_PRODUCT") else "Vector"]

    def xyz(self,x,y,z):
        n=self.ajout("ShaderNodeCombineXYZ","")
        return self.raccorder(n,{0:x,1:y,2:z}).outputs[0]

    def decomposer(self,p):
        n=self.ajout("ShaderNodeSeparateXYZ","")
        return tuple(self.raccorder(n,{0:p}).outputs)

    def courbe(self,a,b,x,titre):
        n=self.ajout("ShaderNodeMapRange",titre)
        n.interpolation_type="SMOOTHSTEP"
        n.clamp=True
        return self.raccorder(n,{0:x,1:a,2:b,3:0.,4:1.}).outputs[0]

    def matrice(self,repere):
        n=self.ajout("GeometryNodeObjectInfo",repere.name)
        n.transform_space="RELATIVE"
        return self.raccorder(n,{0:repere}).outputs["Transform"]

    def transformer(self,matrice,p,direction=False):
        n=self.ajout("FunctionNodeTransformDirection" if direction else "FunctionNodeTransformPoint","")
        r=self.raccorder(n,{0:p,1:matrice}).outputs[0]
        return r if direction else self.vecteur("SCALE",r,ECHELLE_JEU)

    def fermer(self,sortie):
        self.raccorder(self.ajout("NodeGroupOutput","Résultat"),{0:sortie})
        colonnes={}
        for n,niveau in self.niveaux.items():
            colonnes.setdefault(niveau,[]).append(n)
        for k,colonne in colonnes.items():
            for i,n in enumerate(colonne):
                n.location=(k*251,(len(colonne)-1-2*i)*189)
        return self.g

    def capture(self):
        repos=self.ajout("GeometryNodeInputPosition","Coordonnées avant la pose")
        stock=self.ajout("GeometryNodeStoreNamedAttribute","Référence du vêtement")
        stock.data_type="FLOAT_VECTOR"
        stock.domain="POINT"
        self.raccorder(stock,{0:self.entree,2:PATRON_TISSU,3:repos.outputs[0]})
        return self.fermer(stock.outputs[0])

    def bascule(self,zone,ancrages,guides,lin=False):
        """Panneaux et poches. La rotation se fait sur le patron avant les poids d'armature."""
        m,v=self.scalaire,self.vecteur
        def plus(a,b): return m("ADD",a,b)
        def moins(a,b): return m("SUBTRACT",a,b)
        def fois(a,b): return m("MULTIPLY",a,b)
        def somme(a,b): return v("ADD",a,b)
        def delta(a,b): return v("SUBTRACT",a,b)
        def echelle(a,x): return v("SCALE",a,x)
        def dot(a,b): return v("DOT_PRODUCT",a,b)
        bassin=self.matrice(guides[0])
        # Le jeu écrit v * mat3(base). Projeter sur les colonnes du bassin
        # donne bien la transposée, même si les cuisses ont changé de taille.
        colonnes=[self.transformer(bassin,axe,True) for axe in ((1.,0.,0.),(0.,1.,0.),(0.,0.,1.))]
        def cuisse(i):
            genou=self.transformer(self.matrice(guides[i]),ancrages[i+1])
            hanche=self.transformer(bassin,ancrages[i])
            bras=delta(genou,hanche)
            return v("NORMALIZE",self.xyz(*(dot(bras,axe) for axe in colonnes)))
        a,b=cuisse(6),cuisse(12)
        avant=self.ajout("GeometryNodeInputPosition","Coordonnées avant la pose").outputs[0]
        entree=self.entree
        if lin:
            # La normale s'évalue après Set Position. Conserver la position
            # initiale dans le même graphe pour lui appliquer le même pli.
            garder=self.ajout("GeometryNodeStoreNamedAttribute","Référence du pan de lin")
            garder.data_type="FLOAT_VECTOR"
            garder.domain="POINT"
            entree=self.raccorder(garder,{0:entree,2:PATRON_TISSU,3:avant}).outputs[0]
            origine=self.ajout("GeometryNodeInputNamedAttribute","Coupe du pan au repos")
            origine.data_type="FLOAT_VECTOR"
            avant=self.raccorder(origine,{0:PATRON_TISSU}).outputs[0]
        p=echelle(avant,ECHELLE_JEU)
        if zone in (9,10):
            dos=zone==10
            x=self.decomposer(p)[0]
            signe=m("SIGN",x)
            jambe=somme(b,echelle(delta(a,b),m("LESS_THAN",x,0.)))
            axe=(.96,.28,0.) if dos else self.xyz(fois(.8,signe),-.6,0.)
            pivot=(.327,.067,1.278) if dos else self.xyz(fois(.246,signe),-.137,1.407)
            ouverture=self.courbe(-.44,.638,self.decomposer(jambe)[2],"Ouverture de la jambe")
            dehors=self.courbe(.086,.862,dot(jambe,axe),"Écart latéral de la jambe")
            angle=plus(fois(1.07 if dos else .97,ouverture),fois(.211 if dos else .146,dehors))
            levee=plus(fois(.197 if dos else .154,ouverture),fois(.022,dehors))
            sortie=plus(fois(.025,ouverture),fois(.012,dehors))
            decalage=somme(self.xyz(0.,0.,levee),echelle(axe,sortie))
        else:
            lourd=zone==7
            sens=-1. if zone==11 else 1.
            axe=(0.,-sens,0.)
            pivot=(0.,-.241,1.317) if lourd else (0.,-.179*sens,1.326)
            moteur=(0.,-sens,.282)
            moteur=m("MAXIMUM",dot(a,moteur),dot(b,moteur))
            flexion=self.courbe(.018,1.074,moteur,"Levée du panneau")
            pression=fois(.054,m("ABSOLUTE",self.valeur("fang_vent")))
            souffle=fois(pression,m("SINE",fois(4.3,self.valeur("fang_temps"))))
            angle=plus(fois(.99 if lourd else .714,flexion),souffle)
            if zone==11:
                # La hauteur du saut est déjà intégrée aux os dans Blender.
                # Le solveur du jeu mesure le sol avant ce déplacement global.
                haut=self.xyz(*(self.decomposer(axe_local)[2] for axe_local in colonnes))
                origine=self.decomposer(self.transformer(bassin,(0.,0.,0.)))[2]
                altitude=moins(origine,self.valeur("fang_altitude"))
                hauteur=plus(dot(haut,pivot),altitude)
                angle=fois(angle,self.courbe(.2,.48,hauteur,"Bascule amortie près du sol"))
            decalage=self.xyz(0.,0.,fois(.038,angle))
        c,s=moins(m("COSINE",angle),1.),m("SINE",angle)
        def tourner(point):
            q=dot(point,axe)
            z=self.decomposer(point)[2]
            tangent=echelle(axe,moins(fois(q,c),fois(z,s)))
            montee=plus(fois(q,s),fois(z,c))
            return somme(point,somme(tangent,self.xyz(0.,0.,montee)))
        cible=somme(somme(pivot,tourner(delta(p,pivot))),decalage)
        repos=self.ajout("GeometryNodeInputNamedAttribute","Normale du patron")
        repos.data_type="FLOAT_VECTOR"
        n=tourner(self.raccorder(repos,{0:NORMAL}).outputs[0])
        if lin:
            # Le bord du lin se déroule sur un arc tangent au sol, puis à
            # plat. La trame conserve le relief des plis du patron d'origine.
            rayon=.094
            face=self.xyz(0.,moins(0.,m("COSINE",angle)),moins(0.,s))
            cosine=m("MINIMUM",1.,m("MAXIMUM",-1.,dot(haut,face)))
            _,y,z=self.decomposer(p)
            relief=moins(.220,y)
            position=moins(plus(dot(haut,cible),altitude),fois(cosine,relief))
            cote=m("ABSOLUTE",self.decomposer(haut)[0])
            garde=plus(.014,fois(.009,self.courbe(.06,.22,m("MAXIMUM",cosine,cote),"Épaisseur au sol")))
            chute=moins(plus(garde,fois(rayon,moins(1.,cosine))),position)
            pente=m("SQRT",m("MAXIMUM",.000001,moins(1.,fois(cosine,cosine))))
            vers_sol=echelle(delta(echelle(face,cosine),haut),m("DIVIDE",1.,pente))
            libre=fois(m("LESS_THAN",z,.977),m("MAXIMUM",0.,chute))
            course=m("DIVIDE",libre,pente)
            arc=m("MINIMUM",m("DIVIDE",course,rayon),m("ARCCOSINE",cosine))
            parcours=fois(rayon,arc)
            suite=moins(course,parcours)
            sinus=m("SINE",arc)
            k=moins(m("COSINE",arc),1.)
            pli=moins(rayon,relief)
            def appliquer(x,u,v):
                return somme(x,somme(echelle(vers_sol,u),echelle(face,v)))
            avance=plus(moins(fois(pli,sinus),parcours),fois(k,suite))
            levee=moins(fois(sinus,suite),fois(pli,k))
            cible=appliquer(cible,avance,levee)
            qx,qy=dot(n,vers_sol),dot(n,face)
            n=appliquer(n,moins(fois(k,qx),fois(sinus,qy)),plus(fois(sinus,qx),fois(k,qy)))
        modifier=self.ajout("GeometryNodeSetPosition","Bascule autour de la ceinture")
        geo=self.raccorder(modifier,{0:entree,2:echelle(cible,1./ECHELLE_JEU)}).outputs[0]
        lisser=self.ajout("GeometryNodeSetMeshNormal","Normales du panneau")
        # L'armature suit ce modificateur. En mode FREE les normales resteraient
        # dans le repère du patron pendant toute la rotation du bassin.
        lisser.mode="TANGENT_SPACE"
        lisser.domain="CORNER"
        geo=self.raccorder(lisser,{0:geo,1:n}).outputs[0]
        choix=self.ajout("GeometryNodeSwitch","Animation active")
        choix.input_type="GEOMETRY"
        self.raccorder(choix,{0:m("GREATER_THAN",self.valeur("fang_tissu"),.5),1:self.entree,2:geo})
        return self.fermer(choix.outputs[0])

    def physique(self,zone,ancrages,guides,raccord=False,champ_plis=None):
        m=self.scalaire
        v=self.vecteur
        def plus(a,b): return m("ADD",a,b)
        def moins(a,b): return m("SUBTRACT",a,b)
        def fois(a,b): return m("MULTIPLY",a,b)
        def somme(a,b): return v("ADD",a,b)
        def delta(a,b): return v("SUBTRACT",a,b)
        def echelle(a,x): return v("SCALE",a,x)
        def longueur(a): return v("LENGTH",a)
        def dot(a,b): return v("DOT_PRODUCT",a,b)
        def borne(x,haut=1.): return m("MINIMUM",m("MAXIMUM",x,0.),haut)
        def melange(a,b,x): return somme(a,echelle(delta(b,a),x))

        actif=self.valeur("fang_tissu")
        temps=self.valeur("fang_temps")
        pose=self.ajout("GeometryNodeInputPosition","Après l’armature").outputs[0]
        base=self.ajout("GeometryNodeInputNamedAttribute","Patron")
        base.data_type="FLOAT_VECTOR"
        avant=self.raccorder(base,{0:PATRON_TISSU}).outputs[0]
        p=echelle(avant,ECHELLE_JEU)
        x,y,z=self.decomposer(p)
        if zone==5:
            ondulation=fois(m("SINE",plus(fois(temps,4.),fois(z,6.))),.0025/ECHELLE_JEU)
            cible=somme(pose,self.xyz(ondulation,0.,0.))
            if raccord:
                # La tête déplace le premier coude. La suite du flexible
                # conserve la translation du pivot mais suit l'angle du buste.
                # Le bras est en mètres dans Blender, l'atténuation en unités jeu.
                def champ(cle,genre):
                    a=self.ajout("GeometryNodeInputNamedAttribute",cle)
                    a.data_type=genre
                    return self.raccorder(a,{0:cle}).outputs[0]
                thorax=self.matrice(guides[1])
                tete=self.matrice(guides[2])
                def ecart(q):
                    return delta(self.transformer(tete,q,True),self.transformer(thorax,q,True))
                bras=delta(avant,(0.,-.185,1.505))
                distance=fois(longueur(bras),ECHELLE_JEU)
                relache=self.courbe(0.,.105,distance,"Coulissement du flexible")
                buste=m("COMPARE",champ(JONCTION,"INT"),1.)
                masque=m("COMPARE",champ(SECOND,"INT"),2.)
                actif_flex=fois(buste,masque)
                # Le groupe de sommets garde l'influence réglée par le graphiste.
                influence=champ(NOMS[2],"FLOAT")
                quantite=fois(actif_flex,fois(relache,influence))
                cible=delta(cible,echelle(ecart(bras),quantite))
                n_repos=champ(NORMAL,"FLOAT_VECTOR")
                n_mobile=self.transformer(thorax,n_repos,True)
                reste=fois(influence,moins(1.,relache))
                n_mobile=somme(n_mobile,echelle(ecart(n_repos),reste))
        else:
            libre=zone==4
            dessous=zone==3
            poche=zone==6
            bassin=self.matrice(guides[0])
            h=moins(float(ancrages[6,2])*ECHELLE_JEU,z)
            poids=self.courbe(-.26,.051,h,"Influence vers le bas")
            def produit(a,b): return v("CROSS_PRODUCT",a,b)
            def norme(a): return v("NORMALIZE",a)
            def porter(point,racine,repos,bout,fraction):
                # Rotation minimale entre la cuisse au repos et son axe
                # animé. Aucun vrillage longitudinal du ruban ou de la poche.
                a=norme(delta(repos,racine))
                b=norme(delta(bout,racine))
                bras=delta(point,melange(racine,repos,fraction))
                axe=produit(a,b)
                q=produit(axe,bras)
                facteur=m("DIVIDE",1.,m("MAXIMUM",.077,plus(1.,dot(a,b))))
                return somme(q,echelle(produit(axe,q),facteur))
            def jambe(cote):
                cuisse=self.matrice(guides[cote])
                tibia=self.matrice(guides[cote+1])
                hanche=self.transformer(bassin,ancrages[cote])
                repos=self.transformer(bassin,ancrages[cote+1])
                genou=self.transformer(cuisse,ancrages[cote+1])
                cheville=self.transformer(tibia,ancrages[cote+2])
                return hanche,repos,genou,cheville,delta(genou,repos)
            hd,rd,gd,cd,dn=jambe(6)
            hg,rg,gg,cg,df=jambe(12)
            u=m("DIVIDE",-.31 if poche else x,.334)
            u=m("MINIMUM",1.,m("MAXIMUM",-1.,u))
            carre=fois(u,u)
            cote=plus(.5,fois(fois(.5,u),moins(1.162,fois(.162,carre))))
            hauteur=.31 if poche else m("MINIMUM",h,.361) if libre else h
            portee=float(ancrages[6,2]-ancrages[7,2])*ECHELLE_JEU
            ratio=m("DIVIDE",hauteur,portee)
            profondeur=borne(ratio,1.02)
            vitesse=borne(fois(plus(longueur(dn),longueur(df)),.8))
            phase=plus(fois(temps,3.93),dot(p,(3.,-2.,11.)))
            normal=self.transformer(bassin,norme(self.xyz(x,y,.005)),True)
            monde=self.transformer(bassin,avant)
            axe_cuisses=melange(delta(gd,hd),delta(gg,hg),cote)
            verticale=(0.,0.,1.)
            haut=self.transformer(bassin,verticale,True)
            decalage=melange(dn,df,cote)
            soulevement=m("MAXIMUM",0.,moins(dot(decalage,haut),.356))
            levee=self.courbe(-.44,.36,dot(axe_cuisses,haut),"Levée de la cuisse")
            courbure=self.courbe(-.27,.28,hauteur,"Amplitude du pli")
            pli=fois(courbure,plus(.35,fois(.784-.35,levee)))
            bord=self.courbe(.33,.698,hauteur,"Tombé de l'ourlet")
            ecart=self.courbe(.14,1.05,longueur(delta(dn,df)),"Écart entre les genoux")
            joint=moins(ratio,.927)
            ourlet=fois(.5,plus(joint,m("SQRT",plus(fois(joint,joint),.011))))
            glissement=moins(.244 if dessous else .217,fois(.185 if dessous else .16,carre))
            fraction=fois(moins(ratio,ourlet),moins(1.,fois(fois(ecart,glissement),profondeur)))
            bas=m("MAXIMUM",0.,moins(h,fois(fraction,portee)))
            appui=somme(monde,self.transformer(bassin,self.xyz(0.,0.,bas),True))
            mouvement_droit=porter(appui,hd,rd,gd,fraction)
            mouvement_gauche=porter(appui,hg,rg,gg,fraction)
            monde=somme(monde,echelle(decalage,fraction))
            monde=somme(monde,echelle(melange(mouvement_droit,mouvement_gauche,cote),pli))
            monde=somme(monde,echelle(haut,fois(soulevement,fois(.38,moins(1.,fraction)))))
            appui_droit=delta(delta(cd,gd),delta(rd,hd))
            appui_gauche=delta(delta(cg,gg),delta(rg,hg))
            monde=somme(monde,echelle(melange(appui_droit,appui_gauche,cote),ourlet))
            chute=fois(fois(vitesse,bord),plus(.018,fois(.043,moins(1.,carre))))
            monde=delta(monde,echelle(melange(verticale,haut,.64),chute))
            dehors=fois(profondeur,plus(-.001 if dessous else .008,fois(.041,vitesse)))
            monde=somme(monde,echelle(normal,dehors))
            if self.rig["fang_personnage"]=="smog" and (dessous or libre):
                # La réserve de tissu suit la bissectrice du genou. Les
                # longueurs sont encore dans les unités du solveur du jeu.
                axe=norme(axe_cuisses)
                tibia=melange(delta(cd,gd),delta(cg,gg),cote)
                def normaliser(a,limite):
                    return echelle(a,m("DIVIDE",1.,m("MAXIMUM",limite,longueur(a))))
                arc=delta(axe,normaliser(tibia,.07))
                direction=normaliser(arc,.103)
                leve=self.courbe(-.76,.12,dot(axe,haut),"Genou relevé · Smog")
                leve=fois(leve,m("GREATER_THAN",hauteur,0.))
                if libre:
                    leve=fois(leve,fois(1.24,self.courbe(.363,.687,h,"Liberté du ruban")))
                avance=norme(somme(normal,echelle(direction,.65)))
                monde=somme(monde,echelle(avance,fois(.079,fois(leve,profondeur))))
                monde=somme(monde,echelle(direction,fois(.093,fois(leve,bord))))
            if not libre and not poche:
                rayon=plus(.127 if dessous else .184,fois(.036,moins(1.,profondeur)))
                def repousser(position,haut,bas,rayon):
                    axe=delta(bas,haut)
                    f=borne(m("DIVIDE",dot(delta(position,haut),axe),m("MAXIMUM",.001,dot(axe,axe))))
                    distance=delta(position,somme(haut,echelle(axe,f)))
                    ecart=m("MAXIMUM",0.,moins(rayon,longueur(distance)))
                    direction=norme(somme(distance,echelle(normal,.092)))
                    return somme(position,echelle(direction,fois(.815,ecart)))
                monde=repousser(monde,hd,gd,rayon)
                monde=repousser(monde,hg,gg,rayon)
                if dessous:
                    dehors=repousser(monde,gd,cd,.102)
                    dehors=repousser(dehors,gg,cg,.102)
                    monde=melange(monde,dehors,m("GREATER_THAN",hauteur,.27))
            elif libre:
                envol=self.courbe(.274,.551,h,"Envol des rubans")
                souleve=plus(fois(.119,vitesse),fois(.138,levee))
                direction=somme(echelle(normal,.035),echelle(norme(axe_cuisses),souleve))
                monde=somme(monde,echelle(direction,envol))
                retombee=delta(haut,verticale)
                excedent=m("MINIMUM",moins(h,hauteur),.344)
                monde=somme(monde,echelle(retombee,fois(fois(envol,excedent),.59)))
            oscillation=self.courbe(.44 if libre else .21,.81 if libre else .72,h,"Souffle au repos")
            variation=echelle(normal,fois(fois(oscillation,.013),m("SINE",phase)))
            vent=plus(self.valeur("fang_vent"),fois(.13,m("COSINE",phase)))
            glisse=fois(fois(oscillation,.176 if libre else .061),vent)
            lever_pan=self.rig["fang_personnage"]=="smog" and champ_plis is not None and zone in (2,3)
            if lever_pan and dessous:
                souffle=delta(variation,self.xyz(glisse,0.,0.))
            else:
                monde=delta(somme(monde,variation),self.xyz(glisse,0.,0.))
            if champ_plis is not None:
                monde=somme(monde,champ_plis.decalage(self,bassin))
            if lever_pan:
                gain=fois(self.valeur(blender_plis.CLE),champ_plis.amplitude)
                retouche=m("GREATER_THAN",gain,0.,"Renfort au genou")
            if lever_pan and dessous:
                # La pointe peut revenir sur le genou d'appui après la
                # retouche du patron. Le côté est celui du tissu au repos.
                genou=melange(gg,gd,m("LESS_THAN",x,0.))
                ecart=delta(monde,genou)
                distance=longueur(ecart)
                retrait=m("MAXIMUM",0.,moins(.152,distance))
                retrait=fois(retrait,self.courbe(0.,.084,retrait,"Réserve sur la rotule"))
                retrait=fois(retrait,self.courbe(.304,.554,h,"Pointe de la doublure"))
                retrait=fois(retrait,retouche)
                monde=somme(monde,echelle(ecart,m("DIVIDE",retrait,m("MAXIMUM",.029,distance))))
                # L'étoffe plaquée contre un appui prend moins le vent.
                # Une même enveloppe pour la brise et le courant de la course.
                def espace(debut,fin,rayon):
                    axe=delta(fin,debut)
                    avant=delta(monde,debut)
                    taux=borne(m("DIVIDE",dot(avant,axe),m("MAXIMUM",.001,dot(axe,axe))))
                    jeu=moins(longueur(delta(avant,echelle(axe,taux))),rayon)
                    return self.courbe(0.,.12,jeu,"Liberté de la doublure")
                cuisses=m("MINIMUM",espace(hd,gd,.121),espace(hg,gg,.121))
                jambes=m("MINIMUM",espace(gd,cd,.105),espace(gg,cg,.105))
                libre_air=moins(1.,fois(retouche,moins(1.,m("MINIMUM",cuisses,jambes))))
                monde=somme(monde,echelle(souffle,libre_air))
            if libre:
                plancher=plus(.018,self.valeur("fang_altitude"))
                correction=m("MAXIMUM",0.,moins(plancher,self.decomposer(monde)[2]))
                monde=somme(monde,self.xyz(fois(-.65,correction),0.,correction))
            if lever_pan and zone==2:
                # src/lift.ts agit aussi au-dessus de la zone de jupe.
                # Mélanger avant la levée, puis passer successivement les
                # deux hanches en unités du jeu, droite puis gauche.
                cible=melange(echelle(pose,ECHELLE_JEU),monde,poids)
                panneau=fois(self.courbe(-.71,-.395,h,"Sous l'aisselle"),
                             moins(1.,self.courbe(.026,.212,h,"Sous la hanche")))
                panneau=fois(panneau,retouche)
                def lever(point,hanche,genou,sens,nom):
                    bord=self.courbe(-.082,.121,fois(x,sens),"Pan "+nom)
                    axe=norme(delta(genou,hanche))
                    angle=dot(axe,haut)
                    levee=delta(haut,echelle(axe,angle))
                    levee=echelle(levee,m("DIVIDE",1.,m("MAXIMUM",.025,longueur(levee))))
                    d=delta(point,hanche)
                    t=dot(axe,d)
                    a=dot(d,levee)
                    cote=longueur(delta(delta(d,echelle(axe,t)),echelle(levee,a)))
                    bande=self.courbe(-.32,.30,angle,"Levée du genou "+nom)
                    bande=fois(bande,self.courbe(-.082,.145,t,"Hanche"))
                    bande=fois(bande,moins(1.,self.courbe(.572,.724,t,"Genou")))
                    bande=fois(bande,self.courbe(-.435,-.171,a,"Hauteur du pli"))
                    bande=fois(bande,moins(1.,self.courbe(.114,.267,cote,"Largeur du pli")))
                    rayon=moins(.176,fois(.033,self.courbe(.186,.524,t,"Rayon de la cuisse")))
                    creux=m("DIVIDE",fois(fois(.37,cote),cote),rayon)
                    course=borne(moins(moins(rayon,creux),a),.413)
                    return somme(point,echelle(levee,fois(fois(fois(bord,panneau),bande),course)))
                cible=lever(cible,hd,gd,-1.,"droit")
                cible=lever(cible,hg,gg,1.,"gauche")
                cible=echelle(cible,1./ECHELLE_JEU)
            else:
                cible=melange(pose,echelle(monde,1./ECHELLE_JEU),poids)
        entree=self.entree
        if zone!=5 or raccord:
            normales=self.ajout("GeometryNodeInputNormal","Orientation après la pose").outputs[0]
            memoriser=self.ajout("GeometryNodeStoreNamedAttribute","Normale avant le pli")
            memoriser.data_type="FLOAT_VECTOR"
            memoriser.domain="CORNER"
            entree=self.raccorder(memoriser,{0:entree,2:"fang_normale_pose",3:normales}).outputs[0]
        deplacer=self.ajout("GeometryNodeSetPosition","Drapé après la pose")
        drape=self.raccorder(deplacer,{0:entree,2:cible}).outputs[0]
        if zone!=5 or raccord:
            def lire_normale(champ,titre):
                n=self.ajout("GeometryNodeInputNamedAttribute",titre)
                n.data_type="FLOAT_VECTOR"
                return self.raccorder(n,{0:champ}).outputs[0]
            n_pose=lire_normale("fang_normale_pose","Normale animée")
            if raccord:
                normale=v("NORMALIZE",melange(n_pose,n_mobile,actif_flex))
            else:
                n_origine=lire_normale(NORMAL,"Normale du patron")
                n_pli=self.transformer(bassin,n_origine,True)
                repos=melange(delta(rd,hd),delta(rg,hg),cote)
                rotation=porter(n_pli,(0.,0.,0.),repos,axe_cuisses,0.)
                n_pli=somme(n_pli,echelle(rotation,pli))
                normale=norme(melange(n_pose,n_pli,fois(poids,.88)))
            lisser=self.ajout("GeometryNodeSetMeshNormal","Normales du flexible" if raccord else "Normales du pli")
            lisser.mode="FREE"
            lisser.domain="CORNER"
            drape=self.raccorder(lisser,{0:drape,1:normale}).outputs[0]
        choix=self.ajout("GeometryNodeSwitch","Animation active")
        choix.input_type="GEOMETRY"
        self.raccorder(choix,{0:m("GREATER_THAN",actif,.5),1:self.entree,2:drape})
        return self.fermer(choix.outputs[0])


class Masque(Drapage):
    """Déformer le masque avant l'armature. X, Y, Z Blender valent x, −z, y du jeu."""
    def animer(self,role):
        m=self.scalaire
        def plus(a,b): return m("ADD",a,b)
        def moins(a,b): return m("SUBTRACT",a,b)
        def fois(a,b): return m("MULTIPLY",a,b)
        def lire(cle,type_val):
            a=self.ajout("GeometryNodeInputNamedAttribute",cle)
            a.data_type=type_val
            return self.raccorder(a,{0:cle}).outputs[0]

        def rotation(angle):
            c,s=m("COSINE",angle),m("SINE",angle)
            def tourner(a,b):
                return moins(fois(c,a),fois(s,b)),plus(fois(s,a),fois(c,b))
            return tourner

        def profil(x,y):
            # Correction de profondeur de la visière bombée, en mètres.
            horizontal=fois(x,moins(-.37838,fois(x,plus(8.10313,fois(70.969,x)))))
            courbure=fois(y,plus(2.5553,fois(34.373,y)))
            vertical=fois(y,moins(moins(.04436,courbure),fois(1.91014,x)))
            return plus(horizontal,vertical)

        p=self.ajout("GeometryNodeInputPosition","Coordonnées avant la pose").outputs[0]
        x,y,z=self.decomposer(p)
        normale=lire(NORMAL,"FLOAT_VECTOR")
        if role in (1,6):
            amplitude=lire("fang_fente","FLOAT") if role==1 else .006
            z=plus(z,fois(amplitude,moins(self.valeur("fang_ouverture"),1.)))
        elif role==2:
            tourner=rotation(self.valeur("fang_reticule"))
            a,b=moins(x,.0435),moins(z,1.699)
            u,v=tourner(a,b)
            x,z=plus(.0435,u),plus(1.699,v)
            y=moins(y,moins(profil(u,v),profil(a,b)))
            nx,ny,nz=self.decomposer(normale)
            nx,nz=tourner(nx,nz)
            normale=self.xyz(nx,ny,nz)
        else:
            angle=fois(.326,self.valeur("fang_mandibule"))
            if role==4:
                souplesse=moins(1.,self.courbe(1.539,1.613,z,"Attache progressive de la joue"))
                angle=fois(angle,souplesse)
            tourner=rotation(angle)
            u,v=tourner(plus(y,.032),moins(z,1.634))
            y,z=moins(u,.032),plus(v,1.634)
            nx,ny,nz=self.decomposer(normale)
            ny,nz=tourner(ny,nz)
            normale=self.xyz(nx,ny,nz)
        modifier=self.ajout("GeometryNodeSetPosition","Expression locale")
        cible=self.raccorder(modifier,{0:self.entree,2:self.xyz(x,y,z)}).outputs[0]
        lisser=self.ajout("GeometryNodeSetMeshNormal","Orientation du verre ou de la laque")
        lisser.mode="TANGENT_SPACE"
        lisser.domain="CORNER"
        return self.fermer(self.raccorder(lisser,{0:cible,1:normale}).outputs[0])


def preparer_masque(nom,rig,total):
    source=prises(nom)
    if not source:
        return None
    masque=source[2]
    exiger(masque["sommets"]==total,nom+" · le masque doit être recalculé par node tools/poses.mjs")
    for cle,base,mini,maxi,description in EXPRESSION:
        rig[cle]=base
        rig.id_properties_ui(cle).update(min=mini,max=maxi,default=base,description=description)
    roles=np.zeros(total,dtype=int)
    fentes=np.zeros(total,dtype=float)
    fin=0
    for debut,taille,role,profil in masque["plages"]:
        exiger(debut>=fin and taille>0 and debut+taille<=total and 1<=role<=6,
               nom+" · mauvais index d'expression")
        fin=debut+taille
        roles[debut:fin]=role
        if role==1:
            exiger(len(profil)==taille,nom+" · profil de fente incomplet")
            fentes[debut:fin]=np.asarray(profil)*.0002
    return roles,fentes,{}


def poser_masque(nom,rig,objet,donnees,debut,taille):
    if donnees is None:
        return
    roles,fentes,groupes=donnees
    role=int(roles[debut])
    exiger(np.all(roles[debut:debut+taille]==role),objet.name+" · jonction de masque dans une pièce")
    if not role:
        return
    objet["fang_role_masque"]=role
    if role in (1,2,5):
        attribut(objet.data,"fang_eclat","FLOAT","value",np.full(taille,.64 if role==5 else 1.))
    if role==5:
        return
    if role==1:
        attribut(objet.data,"fang_fente","FLOAT","value",fentes[debut:debut+taille])
    libelle={1:"Iris",2:"Réticule",3:"Mandibule",4:"Joue",6:"Paupière"}[role]
    if role not in groupes:
        groupes[role]=Masque(nom.upper()+" · "+libelle,rig,"fang_masque").animer(role)
    mod=objet.modifiers.new("Masque · "+libelle,"NODES")
    mod.node_group=groupes[role]
    objet.modifiers.move(len(objet.modifiers)-1,0)


def verifier_masque(objet,rig,entree):
    # Recalcul vectorisé dans les axes du jeu, indépendant du graphe Blender.
    role=objet.get("fang_role_masque",0)
    if role in (0,5):
        return entree
    p=vers_jeu(entree)
    def rotation(uv,angle):
        u,v=uv.T
        c,s=np.cos(angle),np.sin(angle)
        return np.column_stack((u*c-v*s,u*s+v*c))
    if role in (1,6):
        poids=obtenir_attr(objet.data,"fang_fente") if role==1 else .006
        p[:,1]+=poids*(rig["fang_ouverture"]-1.)
    elif role==2:
        def courbure(q):
            x,y=q.T
            return x*(-.37838-x*(8.10313+70.969*x))+y*(.04436-y*(2.5553+34.373*y)-1.91014*x)
        axe=np.array([.0435,1.699])
        q=p[:,:2]-axe
        r=rotation(q,rig["fang_reticule"])
        p[:,:2]=axe+r
        p[:,2]+=courbure(r)-courbure(q)
    else:
        axe=np.array([1.634,.032])
        u=np.clip((p[:,1]-1.539)/.074,0.,1.)
        force=1.-u*u*(3.-2.*u) if role==4 else 1.
        p[:,1:]=axe+rotation(p[:,1:]-axe,rig["fang_mandibule"]*.326*force)
    return vers_blender(p)


def installer_tissu(nom,rig,parent,info,animation):
    if not rig.get("fang_formes") or not prises(nom):
        exiger(not chemin_drape(nom).is_file() and not chemin_manche(nom).is_file(),
               nom+" · le calcul du drapé requiert les formes et les poses")
        return
    c=collection(parent,"89 · Guides de drapé")
    c.hide_select=True
    guides={}
    indices={0,6,7,12,13}
    if nom=="smog":
        indices.update((1,2))
    if chemin_manche(nom).is_file():
        indices.update((1,3,4,5,9,10,11))
    for indice in sorted(indices):
        n=NOMS[indice]
        guide=bpy.data.objects.new("Drapé · "+n,None)
        c.objects.link(guide)
        guide.empty_display_size=.015
        guide.parent=rig
        guide.parent_type="BONE"
        guide.parent_bone=n
        b=rig.data.bones[n]
        guide.matrix_parent_inverse=(b.matrix_local@Matrix.Translation((0.,b.length,0.))).inverted()
        guide.hide_render=True
        guide.hide_set(True)
        guides[indice]=guide
    for cle in ("fang_tissu","fang_temps","fang_altitude","fang_vent"):
        rig[cle]=0.
    rig.id_properties_ui("fang_tissu").update(min=0.,max=1.,description="Suivi du tissu pendant les actions")
    rig.id_properties_ui("fang_vent").update(soft_min=-1.,soft_max=1.,description="Vent latéral des rubans et panneaux")
    champ=None
    ancres=vers_blender(info["bind"])
    if chemin_manche(nom).is_file():
        blender_manches.installer(sys.modules[__name__],nom,rig,info,guides,ancres)
    if chemin_drape(nom).is_file():
        calcul=Drapage(nom.upper()+" · Empreinte des jambes",rig,"fang_champ")
        champ=blender_plis.Champ.installer(calcul,c,ancres,guides,ATLAS,nom,animation[:,6])
    base=None
    noms={2:"Vêtement",3:"Doublure",4:"Rubans",5:"Cordons",6:"Poche",
          7:"Bavette",8:"Panneau avant",9:"Poches de ceinture",10:"Poche arrière",11:"Panneau arrière",
          blender_anse.ZONE:"Dragonne"}
    groupes={}
    for obj in rig.children:
        if obj.type!="MESH" or not obj.data.attributes.get(ZONE):
            continue
        zones=np.unique(obtenir_attr(obj.data,ZONE))
        if not len(zones) or int(zones[0])<2:
            continue
        exiger(len(zones)==1, obj.name+" · catégories de drapé mélangées")
        zone=int(zones[0])
        exiger(zone in noms,obj.name+" · zone de drapé inconnue")
        if zone==blender_anse.ZONE:
            exiger(nom=="echo",obj.name+" · anse réservée à Echo")
            courbe=Drapage(nom.upper()+" · Dragonne à longueur constante",rig)
            mod=obj.modifiers.new("Dragonne · appuis et vent","NODES")
            mod.node_group=blender_anse.graphe(courbe,ancres,guides,ECHELLE_JEU)
            obj.modifiers.move(len(obj.modifiers)-1,1)
            obj["fang_drape"]=zone
            continue
        raccord=bool(nom=="smog" and zone==5 and np.any(
            (obtenir_attr(obj.data,JONCTION)==1)&(obtenir_attr(obj.data,SECOND)==2)))
        lin=bool(zone==11 and np.any(lire_attribut(obj.data.vertices,"co")[:,2]*ECHELLE_JEU<.977))
        cle=(zone,raccord,lin)
        libelle="Flexible de masque" if raccord else "Pan de lin au sol" if lin else noms[zone]
        retouche=champ if zone in blender_plis.SECTIONS else None
        if retouche is not None:
            retouche.inscrire(obj.data,info["groups"][obj[CHAMP]][1])
        if cle not in groupes:
            nom_groupe=nom.upper()+" · "+libelle
            noeuds=Drapage(nom_groupe,rig)
            groupes[cle]=(noeuds.bascule(zone,ancres,guides,lin) if zone>=7 else
                          noeuds.physique(zone,ancres,guides,raccord,retouche))
        obj["fang_drape"]=zone
        if raccord:
            obj["fang_flexible"]=True
        if lin:
            obj["fang_lin"]=True
        if zone>=7:
            panneau=obj.modifiers.new("Bascule · "+libelle,"NODES")
            panneau.node_group=groupes[cle]
            obj.modifiers.move(len(obj.modifiers)-1,0)
            continue
        if base is None:
            base=Drapage(nom.upper()+" · Patron avant déformation",rig).capture()
        avant=obj.modifiers.new("Patron · repos","NODES")
        avant.node_group=base
        obj.modifiers.move(len(obj.modifiers)-1,0)
        apres=obj.modifiers.new("Drapé · "+libelle,"NODES")
        apres.node_group=groupes[cle]
        obj.modifiers.move(len(obj.modifiers)-1,2)
    bpy.context.view_layer.update()
    for guide in guides.values():
        exiger(np.max(abs(np.array(guide.matrix_world)-np.eye(4)))<.000025,"Transformation de référence du drapé")


def verifier_bascule(zone,rig,entree,matrices,normale=None):
    """Calcul de référence de fitting() dans les axes du moteur, avant l'armature."""
    p=vers_jeu(entree)*ECHELLE_JEU
    def lisse(a,b,x):
        u=np.clip((x-a)/(b-a),0.,1.)
        return u*u*(3.-2.*u)
    def point(i,j):
        return matrices[i,:3,:3]@np.array(rig.data.bones[NOMS[j]].head_local)+matrices[i,:3,3]
    def jambe(i):
        return unite(vers_jeu((point(i,i+1)-point(0,i))@matrices[0,:3,:3]))
    a,b=jambe(6),jambe(12)
    decalage=np.zeros_like(p)
    if zone in (9,10):
        dos=zone==10
        signe=np.sign(p[:,0])
        cuisse=np.where(signe[:,None]<0.,a,b)
        axe=np.zeros_like(p)
        pivot=np.zeros_like(p)
        if dos:
            axe[:]=(.96,0.,-.28)
            pivot[:]=(.327,1.278,-.067)
        else:
            axe[:,0]=.8*signe
            axe[:,2]=.6
            pivot[:,0]=.246*signe
            pivot[:,1:]=(1.407,.137)
        ouverture=lisse(-.44,.638,cuisse[:,1])
        dehors=lisse(.086,.862,np.sum(cuisse*axe,axis=1))
        angle=(1.07 if dos else .97)*ouverture+(.211 if dos else .146)*dehors
        decalage[:,1]=(.197 if dos else .154)*ouverture+.022*dehors
        decalage+=axe*(.025*ouverture+.012*dehors)[:,None]
    else:
        sens=-1. if zone==11 else 1.
        axe=np.array((0.,0.,sens))
        pivot=np.array((0.,1.317,.241) if zone==7 else (0.,1.326,sens*.179))
        moteur=max(a[2]*sens+a[1]*.282,b[2]*sens+b[1]*.282)
        angle=lisse(.018,1.074,moteur)*(.99 if zone==7 else .714)
        angle+=.054*abs(float(rig.get("fang_vent",0.)))*np.sin(float(rig["fang_temps"])*4.3)
        if zone==11:
            haut=vers_jeu(matrices[0,2,:3])
            origine=matrices[0,2,3]*ECHELLE_JEU-float(rig.get("fang_altitude",0.))
            angle*=lisse(.2,.48,haut@pivot+origine)
        decalage[:,1]=.038*angle
    q=p-pivot
    tangent=np.sum(q*axe,axis=1)
    c,s=np.cos(angle)-1.,np.sin(angle)
    decalage+=axe*(tangent*c-q[:,1]*s)[:,None]
    decalage[:,1]+=tangent*s+q[:,1]*c
    if normale is not None:
        n=vers_jeu(normale)
        projection=np.sum(n*axe,axis=1)
        vertical=n[:,1].copy()
        n+=axe*(projection*c-vertical*s)[:,None]
        n[:,1]+=projection*s+vertical*c
    cible=p+decalage
    if zone==11 and (p[:,1]<.977).any():
        rayon=.094
        face=np.array((0.,-np.sin(angle),np.cos(angle)))
        cosine=np.clip(haut@face,-1.,1.)
        relief=p[:,2]+.220
        hauteur=cible@haut+origine-cosine*relief
        garde=.014+.009*lisse(.06,.22,max(cosine,abs(haut[0])))
        chute=garde+rayon*(1.-cosine)-hauteur
        selection=(p[:,1]<.977)&(chute>0.)
        pente=np.sqrt(max(.000001,1.-cosine*cosine))
        descente=(face*cosine-haut)/pente
        course=chute[selection]/pente
        arc=np.minimum(course/rayon,np.arccos(cosine))
        suite=course-rayon*arc
        sinus,k=np.sin(arc),np.cos(arc)-1.
        pli=rayon-relief[selection]
        cible[selection]+=np.outer(pli*sinus-rayon*arc+k*suite,descente)+np.outer(sinus*suite-pli*k,face)
        if normale is not None:
            x,y=n[selection]@descente,n[selection]@face
            n[selection]+=np.outer(k*x-sinus*y,descente)+np.outer(sinus*x+k*y,face)
    cible=vers_blender(cible)/ECHELLE_JEU
    return cible if normale is None else (cible,vers_blender(n))


def verifier_tissu(zone,rig,entree,attendu,matrices,correctif=None,amplitude=1.):
    # Référence numérique indépendante des nœuds Blender. Les unités restent
    # celles du jeu jusqu'à la conversion des positions finales en mètres.
    p=entree*ECHELLE_JEU
    t=float(rig["fang_temps"])
    if zone==5:
        r=attendu.copy()
        r[:,0]+=np.sin(t*4.+p[:,2]*6.)*.0025/ECHELLE_JEU
        return r
    def lisse(a,b,x):
        u=np.clip((x-a)/(b-a),0.,1.)
        return u*u*(3.-2.*u)
    def pivot(i):
        return np.array(rig.data.bones[NOMS[i]].head_local)*ECHELLE_JEU
    def transfo(i,x):
        return x@matrices[i,:3,:3].T+matrices[i,:3,3]*ECHELLE_JEU
    def taille(v): return np.linalg.norm(v,axis=-1,keepdims=True)
    libre,dessous,poche=zone==4,zone==3,zone==6
    h=pivot(6)[2]-p[:,2:3]
    poids=lisse(-.26,.051,h)
    def porter(point,racine,repos,bout,fraction):
        a,b=unite(repos-racine),unite(bout-racine)
        axe=np.cross(a,b)
        bras=point-(racine+(repos-racine)*fraction)
        q=np.cross(axe,bras)
        return q+np.cross(axe,q)/np.maximum(.077,1.+np.sum(a*b,axis=-1,keepdims=True))
    hd,hg=transfo(0,pivot(6)),transfo(0,pivot(12))
    rd,rg=transfo(0,pivot(7)),transfo(0,pivot(13))
    gd,gg=transfo(6,pivot(7)),transfo(12,pivot(13))
    cd,cg=transfo(7,pivot(8)),transfo(13,pivot(14))
    dn,df=gd-rd,gg-rg
    u=np.clip((-.31 if poche else p[:,0:1])/.334,-1.,1.)
    cote=.5+.5*u*(1.162-.162*u*u)
    hauteur=.31 if poche else np.minimum(h,.361) if libre else h
    portee=pivot(6)[2]-pivot(7)[2]
    profondeur=np.clip(hauteur/portee,0.,1.02)
    vitesse=np.clip((taille(df)+taille(dn))*.8,0.,1.)
    monde=transfo(0,p)
    phase=t*3.93+p@np.array([[3.],[-2.],[11.]])
    ext=p.copy()
    ext[:,2]=.005
    ext=unite(ext)@matrices[0,:3,:3].T
    cuisse=(1.-cote)*(gd-hd)+cote*(gg-hg)
    haut=matrices[0,:3,2]
    translation=(1.-cote)*dn+cote*df
    soulevement=np.maximum(0.,np.sum(translation*haut,axis=-1,keepdims=True)-.356)
    levee=lisse(-.44,.36,np.sum(cuisse*haut,axis=-1,keepdims=True))
    pli=lisse(-.27,.28,hauteur)*(.35+.434*levee)
    ouverture=lisse(.14,1.05,taille(dn-df))
    joint=hauteur/portee-.927
    ourlet=(joint+np.sqrt(joint*joint+.011))*.5
    glisse=.244-.185*u*u if dessous else .217-.16*u*u
    fraction=(hauteur/portee-ourlet)*(1.-ouverture*glisse*profondeur)
    queue=np.zeros_like(p)
    queue[:,2:3]=np.maximum(0.,h-fraction*portee)
    point=monde+queue@matrices[0,:3,:3].T
    qd=porter(point,hd,rd,gd,fraction)
    qg=porter(point,hg,rg,gg,fraction)
    monde+=translation*fraction+((1.-cote)*qd+cote*qg)*pli
    monde+=haut*soulevement*(.38*(1.-fraction))
    monde+=ourlet*((1.-cote)*(cd-gd-rd+hd)+cote*(cg-gg-rg+hg))
    monde-=(np.array((0.,0.,.36))+.64*haut)*vitesse*lisse(.33,.698,hauteur)*(.018+.043*(1.-u*u))
    monde+=ext*profondeur*((-.001 if dessous else .008)+.041*vitesse)
    if rig["fang_personnage"]=="smog" and (dessous or libre):
        axe=unite(cuisse)
        tibia=(1.-cote)*(cd-gd)+cote*(cg-gg)
        arc=axe-tibia/np.maximum(.07,taille(tibia))
        direction=arc/np.maximum(.103,taille(arc))
        leve=lisse(-.76,.12,np.sum(axe*haut,axis=-1,keepdims=True))*(hauteur>0.)
        if libre:
            leve*=1.24*lisse(.363,.687,h)
        monde+=.079*leve*profondeur*unite(ext+.65*direction)
        monde+=.093*leve*lisse(.33,.698,hauteur)*direction
    if not libre and not poche:
        def repousser(debut,fin,rayon,actif=1.):
            axe=fin-debut
            f=np.clip((monde-debut)@axe/max(.001,axe@axe),0.,1.)
            delta=monde-(debut+axe*f[:,None])
            monde[:]+=.815*np.maximum(0.,rayon-taille(delta))*unite(delta+.092*ext)*actif
        rayon=(.127 if dessous else .184)+.036*(1.-profondeur)
        repousser(hd,gd,rayon)
        repousser(hg,gg,rayon)
        if dessous:
            repousser(gd,cd,.102,hauteur>.27)
            repousser(gg,cg,.102,hauteur>.27)
    elif libre:
        envol=lisse(.274,.551,h)
        monde+=envol*(.035*ext+(.119*vitesse+.138*levee)*unite(cuisse))
        monde+=envol*np.minimum(h-hauteur,.344)*.59*(matrices[0,:3,2]-np.array((0.,0.,1.)))
    flux=lisse(.44,.81,h) if libre else lisse(.21,.72,h)
    souffle=ext*flux*.013*np.sin(phase)
    souffle[:,0:1]-=flux*(.176 if libre else .061)*(float(rig.get("fang_vent",0.))+.13*np.cos(phase))
    levee_active=(rig["fang_personnage"]=="smog" and correctif is not None
                  and amplitude*float(rig[blender_plis.CLE])>0.)
    if not (levee_active and dessous):
        monde+=souffle
    if correctif is not None:
        monde+=correctif@matrices[0,:3,:3].T
    if levee_active and dessous:
        ecart=monde-np.where(p[:,0:1]<0.,gd,gg)
        distance=taille(ecart)
        retrait=np.maximum(0.,.152-distance)
        monde+=ecart*(retrait*lisse(0.,.084,retrait)*lisse(.304,.554,h)/np.maximum(.029,distance))
        def espace(debut,fin,rayon):
            axe=fin-debut
            avant=monde-debut
            taux=np.clip(avant@axe/max(.001,axe@axe),0.,1.)
            return lisse(0.,.12,taille(avant-axe*taux[:,None])-rayon)
        cuisses=np.minimum(espace(hd,gd,.121),espace(hg,gg,.121))
        jambes=np.minimum(espace(gd,cd,.105),espace(gg,cg,.105))
        monde+=souffle*np.minimum(cuisses,jambes)
    if libre:
        sol=.018+float(rig["fang_altitude"])
        rebond=np.maximum(0.,sol-monde[:,2])
        monde[:,2]+=rebond
        monde[:,0]-=.65*rebond
    resultat=attendu+(monde/ECHELLE_JEU-attendu)*poids
    if levee_active and zone==2:
        cible=resultat*ECHELLE_JEU
        panneau=lisse(-.71,-.395,h)*(1.-lisse(.026,.212,h))
        for hanche,genou,sens in ((hd,gd,-1.),(hg,gg,1.)):
            axe=unite(genou-hanche)
            angle=axe@haut
            if angle<=-.32:
                continue
            levee=haut-angle*axe
            levee/=max(.025,np.linalg.norm(levee))
            d=cible-hanche
            t=(d@axe)[:,None]
            a=(d@levee)[:,None]
            cote=taille(d-axe*t-levee*a)
            bande=lisse(-.32,.30,angle)*lisse(-.082,.145,t)*(1.-lisse(.572,.724,t))
            bande*=lisse(-.435,-.171,a)*(1.-lisse(.114,.267,cote))
            rayon=.176-.033*lisse(.186,.524,t)
            course=np.clip(rayon-.37*cote*cote/rayon-a,0.,.413)
            cible+=lisse(-.082,.121,p[:,0:1]*sens)*panneau*bande*course*levee
        resultat=cible/ECHELLE_JEU
    return resultat


def coordonnees_locales(rig,matrices):
    os=rig.data.bones
    base=np.array([np.array(os[n].matrix_local) for n in NOMS])
    cibles=matrices@base
    ordre=sorted(os,key=lambda b:len(b.parent_recursive))
    indices={n:i for i,n in enumerate(NOMS)}
    identite=Matrix.Identity(4)
    canaux=np.empty((len(cibles),len(NOMS),10))
    for k,image in enumerate(cibles):
        pose={}
        for b in ordre:
            parametres={}
            if b.parent:
                parametres={"parent_matrix":pose[b.parent.name],"parent_matrix_local":b.parent.matrix_local}
            if b.name not in indices:
                pose[b.name]=b.convert_local_to_pose(identite,b.matrix_local,**parametres)
                continue
            j=indices[b.name]
            cible=Matrix(image[j].tolist())
            locale=b.convert_local_to_pose(cible,b.matrix_local,invert=True,**parametres)
            loc,q,echelle=locale.decompose()
            canaux[k,j]=(*loc,*q,*echelle)
            pose[b.name]=cible
    # Une rotation possède deux écritures quaternioniques de signe opposé.
    # Garder le même hémisphère évite les rotations parasites entre images.
    q=canaux[:,:,3:7]
    signes=np.where((q[1:]*q[:-1]).sum(axis=2)<0.,-1.,1.)
    q[1:]*=np.cumprod(signes,axis=0)[:,:,None]
    return canaux


def courbe(groupe,nom,chemin,indice,valeurs):
    f=groupe.fcurves.new(data_path=chemin,index=indice,group_name=nom)
    nb=len(valeurs)
    # Les canaux constants n'exigent que deux extrémités, celles des actions.
    if np.ptp(valeurs)<1e-6:
        points=np.array([[1.,valeurs[0]],[float(nb),valeurs[-1]]],dtype=np.float32)
    else:
        points=np.column_stack((np.arange(1,nb+1),valeurs)).astype(np.float32)
    f.keyframe_points.add(len(points))
    f.keyframe_points.foreach_set("co",points.ravel())
    interpolation=bpy.types.Keyframe.bl_rna.properties["interpolation"].enum_items["LINEAR"].value
    f.keyframe_points.foreach_set("interpolation",[interpolation]*len(points))
    f.update()
    return len(points)


def cadres(v,sequences):
    # Boîtes locales de chaque zone dominante. Une prise conserve un cadre
    # fixe, y compris au sommet des sauts et en extension complète.
    dominant=np.where(v[:,10]>127.5,v[:,9],v[:,8]).astype(int)
    boites=[]
    for i in range(len(NOMS)):
        zone=vers_blender(v[dominant==i,:3])
        if not len(zone):
            zone=np.zeros((1,3))
        bas,haut=zone.min(axis=0),zone.max(axis=0)
        boites.append([[x,y,z,1.] for x in (bas[0],haut[0]) for y in (bas[1],haut[1]) for z in (bas[2],haut[2])])
    bornes={}
    for s in sequences:
        genre=("portrait" if s["id"] in ("display","win","entrance") else
               "saut" if s["id"] in ("jump","airPunch","airKick","launch") else
               "chute" if s["id"] in ("ko","down","rise") else "combat")
        s["plan"]=genre
        p=np.einsum("tbij,bkj->tbki",s["matrices"],boites,optimize=True).reshape(-1,4)[:,[0,2]]
        bas,haut=np.min(p,axis=0),np.max(p,axis=0)
        if genre in bornes:
            a,b=bornes[genre]
            bas,haut=np.minimum(bas,a),np.maximum(haut,b)
        bornes[genre]=(bas,haut)
    return bornes


def animer(rig,nom,info,v):
    source_animation=prises(nom)
    if source_animation is None:
        return
    ancrage,sequences,_=source_animation
    exiger(np.max(np.abs(np.asarray(ancrage)-info["bind"]))<.000002,
           nom+" · relancer node tools/poses.mjs pour synchroniser le squelette animé")
    scene=bpy.context.scene
    scene.render.fps=60
    scene.render.fps_base=1.
    scene.frame_start=1
    scene.frame_end=sequences[-1]["fin"]
    scene.timeline_markers.new("Repos",frame=1)
    piste=rig.animation_data_create().nla_tracks.new()
    piste.name="FANGSHIFT · Actions du jeu"
    for os in rig.pose.bones:
        os.rotation_mode="QUATERNION"
    cadre=cadres(v,sequences)
    camera=scene.camera
    def fixer(image):
        camera.keyframe_insert(data_path="location",frame=image)
        camera.data.keyframe_insert(data_path="ortho_scale",frame=image)
    fixer(1)
    for numero,s in enumerate(sequences,1):
        titre=f"{numero:02d} · "+s["titre"]
        action=bpy.data.actions.new(titre)
        action.use_fake_user=True
        action["fang_mouvement"]=s["id"]
        action["fang_images"]=len(s["matrices"])
        curseur=action.slots.new(id_type="OBJECT",name=rig.name)
        couche=action.layers.new("Pose")
        portion=couche.strips.new(type="KEYFRAME")
        groupe=portion.channelbag(curseur,ensure=True)
        locaux=coordonnees_locales(rig,s["matrices"])
        nbcles=0
        for j,cle in enumerate(NOMS):
            os=rig.pose.bones[cle]
            for fonction,debut,nombre in (("location",0,3),("rotation_quaternion",3,4),("scale",7,3)):
                for i in range(nombre):
                    nbcles+=courbe(groupe,cle,os.path_from_id(fonction),i,locaux[:,j,debut+i])
        for cote in ("R","L"):
            chemin='["fang_poing_'+cote+'"]'
            if "fang_poing_"+cote in rig:
                nbcles+=courbe(groupe,"Mains",chemin,0,s["poings"])
        for i,(cle,*_) in enumerate(EXPRESSION):
            nbcles+=courbe(groupe,"Masque",'["'+cle+'"]',0,s["visages"][:,i])
        if "fang_tissu" in rig:
            for cle,valeurs in (("tissu",np.ones(len(locaux))),("temps",s["temps"]),("altitude",s["altitude"])):
                nbcles+=courbe(groupe,"Drapé",'["fang_'+cle+'"]',0,valeurs)
        action["fang_cles"]=nbcles
        for numero_impact,instant in enumerate(s["impacts"],1):
            marqueur=action.pose_markers.new("Contact "+str(numero_impact))
            marqueur.frame=instant+1
        prise=piste.strips.new(titre,s["debut"],action)
        prise.action_slot=curseur
        prise.extrapolation="NOTHING"
        prise.blend_type="REPLACE"
        prise.action_frame_start=1.
        prise.action_frame_end=len(s["matrices"])+.5
        prise.scale=1.
        prise.name=titre
        scene.timeline_markers.new(titre,frame=s["debut"])
        bas,haut=cadre[s["plan"]]
        x,z=(bas+haut)*.5
        largeur,hauteur=haut-bas
        camera.location.x=x
        camera.location.z=z
        camera.data.ortho_scale=float(max(hauteur,largeur*scene.render.resolution_y/scene.render.resolution_x)*1.055)
        fixer(s["debut"])
        fixer(s["fin"])
    scene.frame_set(1)
    bpy.context.view_layer.update()


def audit_actions(nom,rig,modules,integral=False):
    source_animation=prises(nom)
    if source_animation is None:
        return None
    _,sequences,_=source_animation
    scene=bpy.context.scene
    os=[rig.pose.bones[n] for n in NOMS]
    repos=np.linalg.inv(np.asarray([np.array(rig.data.bones[n].matrix_local) for n in NOMS]))
    piste=rig.animation_data.nla_tracks[0]
    doigts=[o.data.shape_keys.key_blocks for o in modules if o.get("fang_main")]
    poings=[cles[POING] for cles in doigts]
    plis=[cles[SOUPLE] for cles in doigts] if rig.get("fang_souple") else []
    jupe=[o for o in modules if o.get("fang_drape") in (2,3,4)] if nom=="smog" and integral else []
    champ=blender_plis.Champ.retrouver(nom,rig)
    if champ is not None:
        comparer=champ.comparateur(np.array([rig.data.bones[n].head_local[:] for n in NOMS]))
    lin=[o for o in modules if o.get("fang_lin")] if integral else []
    anse=next((o for o in modules if o.get("fang_drape")==blender_anse.ZONE),None)
    manches=None
    if blender_manches.CLE in rig:
        manches=blender_manches.comparateur(sys.modules[__name__],nom,rig,modules)
    exiger(len(piste.strips)==len(sequences),"Nombre de prises incorrect")
    resultat=[]
    deformation=[]
    try:
        for index,s in enumerate(sequences):
            nb=len(s["matrices"])
            action=piste.strips[index].action
            controles=range(nb) if integral else sorted(set((0,nb//2,nb-1,*s["impacts"])))
            erreurs=[]
            erreurs_masque=[]
            erreur_doigts=0.
            genoux=[]
            coutures=[]
            coudes=[]
            ourlet=[]
            dragonne=[]
            for k in controles:
                scene.frame_set(s["debut"]+k)
                obtenu=np.array([np.array(b.matrix) for b in os])@repos
                ecart=float(np.abs(obtenu-s["matrices"][k]).max())
                if ecart>=.000025:
                    indices=np.unravel_index(abs(obtenu-s["matrices"][k]).argmax(),obtenu.shape)
                    raise ValueError(f"{action.name} · image {k+1} · {NOMS[indices[0]]} écart {ecart}")
                erreurs.append(ecart)
                valeurs=np.asarray([rig[cle] for cle,*_ in EXPRESSION])
                erreurs_masque.append(float(np.max(np.abs(valeurs-s["visages"][k]))))
                exiger(erreurs_masque[-1]<1e-5,f"{action.name} · expression décalée à l'image {k+1}")
                if rig.get("fang_formes"):
                    fermeture=float(s["poings"][k])
                    for cote in ("R","L"):
                        exiger(abs(float(rig["fang_poing_"+cote])-fermeture)<1e-5,
                               f"{action.name} · poing {cote} décalé à l'image {k+1}")
                    courbe=4*fermeture*(1-fermeture)
                    erreur_doigts=max(erreur_doigts,max(abs(c.value-fermeture) for c in poings),
                                      max((abs(c.value-courbe) for c in plis),default=0.))
                    exiger(erreur_doigts<1e-5,f"{action.name} · pilote de doigt décalé à l'image {k+1}")
                if "fang_tissu" in rig:
                    exiger(float(rig["fang_tissu"])>.99 and abs(float(rig["fang_temps"])-s["temps"][k])<1e-5
                           and abs(float(rig["fang_altitude"])-s["altitude"][k])<1e-5,
                           f"{action.name} · horloge du drapé décalée à l'image {k+1}")
                if champ is not None:
                    coutures.append(comparer(s["matrices"][k],bpy.context.evaluated_depsgraph_get()))
                if manches is not None:
                    coudes.append(manches(s["matrices"][k],bpy.context.evaluated_depsgraph_get()))
                if anse is not None:
                    dragonne.append(blender_anse.mesurer(sys.modules[__name__],anse,rig,s["matrices"][k],
                                                        bpy.context.evaluated_depsgraph_get()))
                if jupe and s["id"] in ("kick","jump","airPunch","airKick"):
                    genoux.append(audit_pose(rig,jupe,True)["erreur_max_m"])
                if lin and s["id"] in ("sweep","down","rise","ko"):
                    erreur_lin=audit_pose(rig,lin,True)["erreur_max_m"]
                    deps=bpy.context.evaluated_depsgraph_get()
                    hauteur=min(lire_attribut(o.evaluated_get(deps).data.vertices,"co")[:,2].min() for o in lin)
                    ourlet.append((erreur_lin,float(hauteur)))
                if ((s["id"]=="super" and k==s["impacts"][-1]) or
                    (s["id"] in ("entrance","jump","kick","airKick","rise") and k==nb//2) or
                    (s["id"]=="ko" and k==nb-1)):
                    test=audit_pose(rig,modules,True)
                    deformation.append({"action":action.name,"image":s["debut"]+k,**test})
            resultat.append({"action":action.name,"debut":s["debut"],"fin":s["fin"],
                             "images":nb,"controlees":len(erreurs),"cles":action["fang_cles"],
                             "contacts":[s["debut"]+i for i in s["impacts"]],
                             "ecart_pilotes_doigts_max":erreur_doigts,
                             "ecart_matrice_max":max(erreurs),"ecart_masque_max":max(erreurs_masque)})
            if genoux:
                resultat[-1]["drape_au_genou"]={"images":len(genoux),"ecart_max_m":max(genoux)}
            if coudes:
                resultat[-1]["manches"]={"images":len(coudes),"ecart_max_m":max(e for e,_ in coudes),
                                          "amplitude_max_m":max(d for _,d in coudes)}
            if dragonne:
                resultat[-1]["dragonne"]=blender_anse.bilan(dragonne)
            if coutures:
                resultat[-1]["coutures"]={"images":len(coutures),"canaux":len(coutures)*champ.h*champ.w*3,
                    "ecart_continu_max":max(t[0] for t in coutures),"arrondis_voisins":sum(t[1] for t in coutures),
                    "amplitude_max":max(t[2] for t in coutures)}
            if ourlet:
                resultat[-1]["lin_au_sol"]={"images":len(ourlet),"ecart_max_m":max(x for x,_ in ourlet),
                                            "marge_min_m":min(y for _,y in ourlet)}
    finally:
        scene.frame_set(1)
        bpy.context.view_layer.update()
    audit_pose(rig,modules,False)
    return {"fps":scene.render.fps,"images":scene.frame_end-1,"prises":resultat,
            "deformations_et_drapes":deformation}


def guide_artiste(nom,rig,matieres):
    aide=bpy.data.texts.new("LIRE · FANGSHIFT")
    aide.use_fake_user=True
    aide.use_module=False
    aide.write(f"""FANGSHIFT    /    {nom.upper()}    /    ATELIER 3D

Premiers gestes
  L'image 1 est la pose de référence. Espace lance les actions à 60 images/s.
  Le pavé numérique 0 passe sur la caméra du plateau.
  Maj + Alt + Z affiche les os dans la vue principale.
  L'onglet Animation associe un cadre caméra à une vue des articulations.
  Les repères de la chronologie et les bandes NLA suivent les mêmes numéros.

Retoucher
  Sélectionnez une pièce nommée dans le plan de classement ou directement en 3D.
  Ouvrez Atlas UV pour les coordonnées et Matières pour le groupe des couleurs.
  En mode Objet, sélectionnez l'armature et ouvrez Propriétés personnalisées.
  Désactivez la piste NLA pour conserver des curseurs manuels au rendu.
  Le modèle regarde vers −Y, hauteur +Z. Le côté anatomique gauche _L est à +X.
  Les groupes de sommets conservent les noms des os. Deux influences par sommet.
  En mode Édition, la tête de chaque os donne son repère métrique de référence.
  Les positions du patron figurent aussi dans la propriété d'os fang_xyz_m.

Commandes de l'armature
  fang_aplats           0 pour l'atlas illustré, 1 pour le nuancier PBR
  fang_poing_R et _L    0 pour la main ouverte, 1 pour le poing fermé
  Poing souple          correction maximale à 0,5 si le patron contient un .fold
                        conserver la clé de référence linéaire muette
  fang_lueur            intensité des optiques autour de 1
  fang_diffusion        retour de lumière sur les surfaces voisines, 0 à 2
  fang_relief           relief de l’alpha de l’atlas, 1 pour la pente physique
  fang_encre            force de la sérigraphie propre à chaque pièce, si présente
  fang_ouverture        iris et paupières, 1 au repos
  fang_reticule         réticule d'Echo, en radians
  fang_mandibule        mâchoire d'Oni entre 0 et 1
  fang_tissu            suivi des appuis et drapé, animé pendant les prises
  fang_vent             influence latérale sur les pans et les rubans

Textures embarquées
  {matieres.image.name}    /    sRGB
""")
    if matieres.image.get("fang_hauteur"):
        aide.write("  L’alpha de l’atlas porte le relief, neutre 173, 29 niveaux par mm.\n")
        aide.write("  Conserver Channel Packed sur l’atlas pour séparer les canaux.\n")
    if matieres.carte:
        aide.write("  "+matieres.carte.name+"    /    canaux indépendants RGBA\n")
        aide.write("  Rouge pour l'occlusion, vert pour la rugosité, bleu pour l'émission.\n")
        aide.write("  L'alpha code l'inverse de l'éclat. Garder le réglage Channel Packed.\n")
    if blender_plis.CLE in rig:
        aide.write("\nRetouche des plis    /    fang_coutures entre 0 et 2, 1 pour la version du jeu.\n")
    if blender_manches.CLE in rig:
        aide.write("Plis des manches     /    fang_manches entre 0 et 2, 1 pour le jeu. Suivi automatique des coudes.\n")
        aide.write("  Activer fang_tissu pour les poses libres. Le champ suit genoux et chevilles.\n")
        aide.write("  Conserver les guides de la collection 89 et l’attribut de point fang_couture.\n")
    if rig.animation_data:
        aide.write("\nMouvements    /    images de début et de fin, contacts sur la chronologie\n")
        for bande in rig.animation_data.nla_tracks[0].strips:
            a=bande.action
            debut=int(bande.frame_start)
            fin=debut+int(a["fang_images"])-1
            chocs=", ".join(str(debut+p.frame-1) for p in a.pose_markers)
            aide.write(f"  {debut:4d} — {fin:4d}     {a.name:<34} {a['fang_mouvement']:<12} {chocs}\n")
    aide.write("""
Exporter
  Enregistrez une copie hors des fichiers générés de l'atelier.
  Le projet fournit deux commandes documentées dans docs/BLENDER.md.
  blender_studio.py --ouvrir <copie> --export    écrit les données du jeu.
  blender_prise.py --source <copie> --action win    filme la victoire.
  Ajouter --textures art/textures pour utiliser les trois PNG 4K à la prise.
  Ces commandes laissent le fichier de travail intact.
""")
    aide.current_line_index=0
    aide.current_character=0
    return aide


def postes_artiste(nom,rig,matieres,scene):
    # Le .blend contient les espaces de travail, jamais les préférences utilisateur.
    aide=guide_artiste(nom,rig,matieres)
    noms={"Layout":"Personnage","Modeling":"Modèle","Sculpting":"Sculpture",
          "UV Editing":"Atlas UV","Texture Paint":"Retouche","Shading":"Matières",
          "Geometry Nodes":"Déformations","Scripting":"Guide","Compositing":"Composition",
          "Animation":"Animation","Rendering":"Rendu"}
    source=scene.camera
    for travail in list(bpy.data.workspaces):
        cle=travail.name
        travail.name=noms.get(cle,cle)
        if cle in ("UV Editing","Texture Paint","Modeling","Sculpting"):
            travail.object_mode="OBJECT"
        for ecran in travail.screens:
            for a in ecran.areas:
                ed=a.spaces.active
                if a.type=="VIEW_3D":
                    vue=ed.region_3d
                    ed.shading.show_shadows=False
                    ed.shading.show_cavity=False
                    ed.shading.show_specular_highlight=False
                    ed.shading.background_type="WORLD"
                    ed.overlay.show_floor=False
                    ed.overlay.show_axis_x=False
                    ed.overlay.show_axis_y=False
                    ed.overlay.show_cursor=False
                    ed.overlay.show_text=False
                    ed.overlay.show_extras=False
                    ed.overlay.show_object_origins=False
                    ed.overlay.show_bones=True
                    if cle=="Animation":
                        if a.width<700:
                            ed.camera=source
                            vue.view_perspective="CAMERA"
                            vue.view_camera_zoom=17.
                        else:
                            ed.overlay.show_overlays=True
                            vue.view_rotation=Quaternion((0,0,1),.43) @ Quaternion((1,0,0),1.47)
                    elif cle in ("Shading","Texture Paint","Geometry Nodes"):
                        haut=rig.data.bones["head"].head_local
                        vue.view_location=Vector((0.,-.036,haut.z-.168))
                        vue.view_distance=1.94 if cle=="Shading" else 1.53
                        vue.view_rotation=Quaternion((0,0,1),.278) @ Quaternion((1,0,0),1.51)
                        if cle=="Shading":
                            ed.shading.type="MATERIAL"
                            ed.shading.use_scene_world=True
                            ed.shading.use_scene_lights=True
                    elif cle=="Modeling":
                        vue.view_rotation=Quaternion((0,0,1),.672) @ Quaternion((1,0,0),1.36)
                        ed.overlay.show_overlays=True
                        ed.overlay.show_bones=False
                        ed.overlay.show_cursor=True
                    elif cle=="Sculpting":
                        ed.shading.light="STUDIO"
                        ed.shading.color_type="SINGLE"
                        ed.shading.single_color=(.54,.56,.63)
                        ed.shading.show_cavity=True
                        ed.shading.cavity_type="BOTH"
                elif a.type=="IMAGE_EDITOR":
                    if cle in ("UV Editing","Texture Paint","Shading"):
                        ed.image=(matieres.carte if cle=="Shading" and matieres.carte else matieres.image)
                        ed.use_image_pin=True
                elif a.type=="PROPERTIES" and cle in ("Layout","Animation"):
                    ed.context="OBJECT"
                elif a.type=="NODE_EDITOR" and cle=="Shading":
                    ed.tree_type="ShaderNodeTree"
                    ed.pin=True
                    ed.node_tree=matieres.groupe
                elif a.type=="TEXT_EDITOR":
                    ed.text=aide
                    ed.use_live_edit=False
                    ed.show_syntax_highlight=False
                    ed.show_line_numbers=False
                    ed.show_line_highlight=False
                    ed.show_word_wrap=True
                    ed.font_size=13
                    ed.top=0
                elif a.type=="OUTLINER" and ed.display_mode=="VIEW_LAYER":
                    ed.show_restrict_column_select=True
                    ed.show_restrict_column_render=True
                    ed.show_restrict_column_hide=True
    # En arrière-plan, changer seulement area.type laisse l'ancien éditeur
    # actif à la réouverture. Cibler la région du véritable écran Animation.
    animation=bpy.data.workspaces.get("Animation")
    if animation and rig.animation_data:
        ecran=animation.screens[0]
        a=next((x for x in ecran.areas if x.type=="DOPESHEET_EDITOR"),None)
        if a:
            fenetre=next(r for r in a.regions if r.type=="WINDOW")
            with bpy.context.temp_override(screen=ecran,area=a,region=fenetre):
                a.type="NLA_EDITOR"
                ed=a.spaces.active
                ed.show_local_markers=True
                ed.show_strip_curves=False
                ed.show_markers=True
                ed.show_seconds=False


def construire(nom, info, v, f):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version = 0
    scene = bpy.context.scene
    scene.name = "FANGSHIFT · " + nom.upper()
    parent = collection(scene.collection, nom.upper() + " · Modèle")
    rig = creer_armature(nom, collection(parent, "00 · Armature"), info["bind"])
    rig.data["fang_joints_jeu"]=json.dumps(info["joints"])
    animation=formes(nom,len(v))
    if animation is not None:
        rig["fang_formes"]=True
        if animation.shape[1]==10:
            rig["fang_souple"]=True
        for cote,main in (("R","droite"),("L","gauche")):
            cle="fang_poing_"+cote
            rig[cle]=0.
            rig.id_properties_ui(cle).update(min=0.,max=1.,description="Fermeture de la main "+main)
    visage=preparer_masque(nom,rig,len(v))
    nuances=correspondance_encre(nom,info)
    if carte(nom).is_file() and any(np.any(c) for _,_,c in nuances):
        rig["fang_encre"]=1.
        rig.id_properties_ui("fang_encre").update(min=0.,max=1.,default=1.,
            description="Correction des noirs, des demi-teintes et du voile froid sur l’atlas")
    materiaux = Matieres(nom, info["size"], rig)
    classeurs={}
    compteurs={}
    depart_f = 0
    depart_v = 0
    for i, (titre, start, nv, nf) in enumerate(info["groups"]):
        exiger(start == depart_v and nv > 0 and nf > 0, f"Groupe source irrégulier {titre}")
        tri = f[depart_f:depart_f+nf] - start
        exiger(tri.min() >= 0 and tri.max() < nv, f"Index hors groupe {titre}")
        morceaux=v[start:start+nv]
        rang=compteurs.get(titre,0)
        categorie,cle,decor,identifiant=classement(nom,titre,morceaux,rang)
        compteurs[titre]=rang+1
        if categorie not in classeurs:
            no=list(CATEGORIES).index(categorie)+1
            classeurs[categorie]=collection(parent,f"{no:02d} · {CATEGORIES[categorie]}")
            classeurs[categorie]["fang_categorie"]=categorie
        mat=materiaux.cache[cle]
        mouvement=None if animation is None else animation[start:start+nv]
        objet=creer_module(rig,classeurs[categorie],mat,i,titre,morceaux,tri,categorie,decor,identifiant,mouvement)
        if nuances:
            indice,nom_encre,courbe=nuances[i]
            objet["fang_indice_encre"]=indice
            objet["fang_encre_jeu"]=nom_encre
            if "fang_encre" in rig:
                attribut(objet.data,DENSITE,"FLOAT_VECTOR","vector",np.broadcast_to(courbe,(nv,3)))
        poser_masque(nom,rig,objet,visage,start,nv)
        depart_f += nf
        depart_v += nv
    exiger(depart_f == len(f) and depart_v == len(v), "Le découpage est incomplet")
    installer_studio(scene, parent, v, nom)
    bpy.context.view_layer.objects.active = rig
    bpy.context.view_layer.update()
    installer_tissu(nom,rig,parent,info,animation)
    animer(rig,nom,info,v)
    postes_artiste(nom,rig,materiaux,scene)


def objets():
    rigs = [o for o in bpy.context.scene.objects if o.type == "ARMATURE" and "fang_personnage" in o]
    exiger(len(rigs) == 1, "Armature FANGSHIFT absente ou en double")
    rig = rigs[0]
    nom = rig["fang_personnage"]
    exiger(nom in PERSOS, "Nom de modèle inconnu")
    modules = [o for o in bpy.context.scene.objects if o.type == "MESH" and CHAMP in o]
    modules.sort(key=lambda o:(int(o[CHAMP]),o.name))
    exiger(len(modules) > 0, "Aucun module")
    images = [i for i in bpy.data.images if i.get(ATLAS_ID) == nom]
    exiger(len(images) == 1, "Atlas du personnage absent ou en double")
    return nom, rig, modules, images[0]


def carte_embarquee(nom):
    images=[i for i in bpy.data.images if i.get(SURFACE_ID)==nom]
    exiger(len(images)<=1,"Carte de surface en double")
    return images[0] if images else None


def poids_objet(o):
    w = np.zeros((len(o.data.vertices),len(NOMS)))
    index = {g.index:NOMS.index(g.name) for g in o.vertex_groups if g.name in NOMS}
    for v in o.data.vertices:
        for lien in v.groups:
            if lien.group in index:
                w[v.index, index[lien.group]] = lien.weight
    exiger(np.max(np.count_nonzero(w>1e-7, axis=1)) <= 2, o.name + " · plus de deux influences")
    exiger(np.min(w.sum(axis=1)) > 1e-7, o.name + " · sommet sans influence")
    return w


def audit_pose(rig, modules, avec_mouvement):
    # Comparaison des positions évaluées dans Blender et du skinning linéaire
    # utilisé par le jeu, y compris les sommets de transition aux articulations.
    bpy.context.view_layer.update()
    deps = bpy.context.evaluated_depsgraph_get()
    matrices = np.array([np.array(rig.pose.bones[n].matrix @ rig.data.bones[n].matrix_local.inverted()) for n in NOMS])
    grille=None
    if float(rig.get("fang_tissu",0.))>.5 and blender_plis.CLE in rig:
        champ=blender_plis.Champ.retrouver(rig["fang_personnage"],rig)
        grille=champ.grille(deps,float(rig[blender_plis.CLE]))
    max_ecart = 0.
    deplacement = 0.
    orientations={}
    for o in modules:
        ev = o.evaluated_get(deps)
        exiger(len(ev.data.vertices) == len(o.data.vertices), o.name + " · la pile modifie la topologie")
        entree = lire_attribut(o.data.vertices, "co").astype(float)
        drape=o.get("fang_drape",0) if float(rig.get("fang_tissu",0.))>.5 else 0
        role=o.get("fang_role_masque",0)
        flexible=drape==5 and o.get("fang_flexible",False)
        manche=blender_manches.BRAS in o
        n=None
        if manche or flexible or drape>=7 or role in (1,2,3,4,6):
            n=obtenir_attr(o.data,NORMAL,"vector",3).astype(float)
        if role in (2,3,4):
            if role==2:
                i,angle=0,rig["fang_reticule"]
            else:
                u=np.clip((entree[:,2]-1.539)/.074,0.,1.)
                i,angle=1,.326*rig["fang_mandibule"]*(1.-u*u*(3.-2.*u) if role==4 else 1.)
            c,s=np.cos(angle),np.sin(angle)
            n[:,i],n[:,2]=c*n[:,i]-s*n[:,2],s*n[:,i]+c*n[:,2]
        entree=verifier_masque(o,rig,entree)
        if 7<=drape<blender_anse.ZONE:
            entree,n=verifier_bascule(drape,rig,entree,matrices,n)
        if o.get("fang_main") and o.data.shape_keys:
            fermeture=float(rig["fang_poing_"+o["fang_main"]])
            cles=o.data.shape_keys.key_blocks
            cible=lire_attribut(cles[POING].data,"co")
            entree+=(cible-entree)*fermeture
            if rig.get("fang_souple"):
                correction=lire_attribut(cles[SOUPLE].data,"co")-lire_attribut(cles[MI_COURSE].data,"co")
                entree+=correction*(4*fermeture*(1-fermeture))
        evalue = lire_attribut(ev.data.vertices, "co")
        poids = poids_objet(o)
        exiger(np.max(np.abs(poids.sum(axis=1)-1)) < .00005, o.name + " · poids non normalisés")
        attendu = np.zeros_like(entree)
        for j in np.flatnonzero(poids.sum(axis=0)):
            attendu += poids[:,j,None]*(entree@matrices[j,:3,:3].T + matrices[j,:3,3])
        if manche:
            pli_manche,variation=blender_manches.verif_pose(sys.modules[__name__],o,matrices,rig)
            attendu+=pli_manche
        if 2<=drape<=6:
            pli=(blender_plis.interpoler(o.data,grille)
                 if grille is not None and drape in blender_plis.SECTIONS else None)
            attendu=verifier_tissu(drape,rig,entree,attendu,matrices,pli,champ.amplitude if pli is not None else 0.)
        if flexible:
            coude=entree-np.array((0.,-.185,1.505))
            u=np.clip(np.linalg.norm(coude,axis=1)*ECHELLE_JEU/.105,0.,1.)
            selection=(obtenir_attr(o.data,JONCTION)==1)&(obtenir_attr(o.data,SECOND)==2)
            part=poids[:,2]*u*u*(3.-2.*u)*selection
            virage=(matrices[2,:3,:3]-matrices[1,:3,:3]).T
            attendu-=part[:,None]*(coude@virage)
        if n is not None:
            # Le repère tangent suit aussi les déformations locales des
            # triangles. Mesurer l'écart par rapport au lissage du moteur.
            direction=np.einsum("ij,jkl,il->ik",poids,matrices[:,:3,:3],n)
            if drape==blender_anse.ZONE:
                attendu,direction=blender_anse.comparer(sys.modules[__name__],o,matrices,rig)
            if manche:
                direction+=variation
            if flexible:
                direction-=part[:,None]*(n@virage)
            n=unite(direction)
            coins=lire_attribut(ev.data.loops,"vertex_index",1,np.int32)
            mesure=unite(lire_attribut(ev.data.corner_normals,"vector").astype(float))
            cosinus=np.clip(np.sum(n[coins]*mesure,axis=1),-1.,1.)
            if flexible:
                cosinus=cosinus[selection[coins]]
            categorie=("manches" if manche else "flexibles" if flexible else
                       "dragonne" if drape==blender_anse.ZONE else "panneaux" if drape>=7 else "masque")
            orientations.setdefault(categorie,[]).append(np.rad2deg(np.arccos(cosinus)))
        ecart = np.linalg.norm(attendu-evalue,axis=1).max()
        exiger(ecart<.000025,f"{o.name} · déformation incorrecte ({ecart} m)")
        delta = np.linalg.norm(entree-evalue,axis=1).max()
        max_ecart = max(max_ecart,float(ecart))
        deplacement = max(deplacement,float(delta))
    exiger(max_ecart < .000025, f"Déformation incorrecte ({max_ecart} m)")
    if avec_mouvement:
        exiger(deplacement>.01,"Aucun déplacement avec les os en pose")
    else:
        exiger(deplacement<.000025,"La pose de départ déforme les volumes")
    resultats={"erreur_max_m":max_ecart,"deplacement_max_m":deplacement}
    for categorie,valeurs in orientations.items():
        angles=np.percentile(np.concatenate(valeurs),[50,99,100])
        exiger(angles[0]<3.,categorie+" · les normales ne suivent pas la pose")
        resultats["normales_"+categorie+"_degres_mediane_p99_max"]=angles.tolist()
    return resultats


def piloter_poings(rig,droite,gauche):
    rig["fang_poing_R"]=float(droite)
    rig["fang_poing_L"]=float(gauche)
    rig.update_tag()
    bpy.context.view_layer.update()


def audit_doigts(nom,rig,modules,info,v):
    mouvement=formes(nom,len(v))
    if mouvement is None:
        return {}
    doigts=[o for o in modules if o.get("fang_main")]
    exiger(len(doigts)==10,"Il faut dix clés de fermeture")
    souple=mouvement.shape[1]==10
    exiger(bool(rig.get("fang_souple"))==souple,"État de la correction des phalanges incohérent")
    erreurs=[]
    pilotes=[]
    try:
        for droite,gauche in ((1.,0.),(.25,.5),(.5,.75),(0.,1.)):
            piloter_poings(rig,droite,gauche)
            deps=bpy.context.evaluated_depsgraph_get()
            for o in doigts:
                indice=o[CHAMP]
                _,premier,compte,_=info["groups"][indice]
                plage=slice(premier,premier+compte)
                coef=droite if o["fang_main"]=="R" else gauche
                p=v[plage,:3]+mouvement[plage,:3].astype(float)*coef/800.
                cles=o.data.shape_keys.key_blocks
                pilotes.append(abs(cles[POING].value-coef))
                if souple:
                    courbe=4*coef*(1-coef)
                    exiger(cles[SOUPLE].relative_key==cles[MI_COURSE] and cles[MI_COURSE].mute,
                           o.name+" · référence de mi-course incorrecte")
                    pilotes.append(abs(cles[SOUPLE].value-courbe))
                    p+=mouvement[plage,7:10].astype(float)*courbe/2500.
                actuel=vers_jeu(lire_attribut(o.evaluated_get(deps).data.vertices,"co"))
                erreurs.append(float(np.linalg.norm(actuel-p,axis=1).max()))
    finally:
        piloter_poings(rig,0.,0.)
    exiger(max(erreurs)<.00001,"Fermeture d'un poing différente du moteur")
    exiger(max(pilotes)<.00001,"Pilote de fermeture d'un poing incorrect")
    return {"cles":len(doigts),"sommets_par_zone":np.bincount(mouvement[:,6]).tolist(),
            "cles_souples":len(doigts) if souple else 0,"ecart_pilotes_max":max(pilotes),
            "ecart_max_m":max(erreurs)}


def audit_assemblage(info, v, f, integral=False):
    nom, rig, modules, img = objets()
    exiger(img.packed_file is not None, "Atlas non intégré")
    exiger(img.colorspace_settings.name == "sRGB", "Espace couleur de l'atlas")
    if img.get("fang_hauteur"):
        exiger(img.alpha_mode=="CHANNEL_PACKED" and img.depth==32,"Relief de l'atlas prémultiplié ou absent")
    exact = fiche(nom)
    exiger(len(rig.data.bones) == (29 if exact else 15) and len(modules)==len(info["groups"]), "Structure du fichier incohérente")
    exiger({b.name for b in rig.data.bones if b.use_deform}==set(NOMS),"Liste des articulations de déformation")
    exiger(len(img.packed_file.data) == source(nom)[2].stat().st_size, "Atlas tronqué")
    exiger(hashlib.sha256(img.packed_file.data).hexdigest() == sha(source(nom)[2]), "Atlas embarqué altéré")
    finition=carte_embarquee(nom)
    if carte(nom).is_file():
        exiger(finition and finition.packed_file and finition.colorspace_settings.name=="Non-Color",
               "Carte d'occlusion, rugosité et émission manquante")
        exiger(finition.alpha_mode=="CHANNEL_PACKED","Canal alpha de la carte de surface prémultiplié")
        exiger(hashlib.sha256(finition.packed_file.data).hexdigest()==sha(carte(nom)),
               "Carte de surface altérée")
    ancres = np.asarray([rig.data.bones[n].head_local[:] for n in NOMS])
    erreur_rig = float(np.abs(vers_jeu(ancres)-np.array(info["bind"])).max())
    references=(exact["skeleton_joints_m"] if exact else dict(zip(NOMS,vers_blender(info["bind"]))))
    articulations={}
    for n,position in references.items():
        os=rig.data.bones[n]
        rest=np.array(os.head_local)
        erreur=float(abs(rest-position).max())
        erreur_rig=max(erreur_rig,erreur)
        indice=NOMS.index(n) if n in NOMS else None
        exiger(os.get("fang_index_jeu")==indice and os.use_deform==(indice is not None),
               n+" · rôle d'articulation incohérent")
        exiger(np.max(abs(np.array(os["fang_xyz_m"])-position))<1.e-6,n+" · repère source modifié")
        articulations[n]={"cible_xyz_m":list(map(float,position)),"tete_xyz_m":rest.tolist(),
                          "indice_jeu":indice,"ecart_max_m":erreur}
    exiger(erreur_rig<.000001, "Décalage des pivots")
    for cle,p in palette(nom).items():
        mat=bpy.data.materials[cle]
        surface=next(n for n in mat.node_tree.nodes if n.type=="BSDF_PRINCIPLED")
        exiger(abs(mat.metallic-p["metallic"])<1e-6 and abs(mat.roughness-p["roughness"])<1e-6 and
               np.max(np.abs(np.array(mat.diffuse_color[:3])-p["linear_rgb"]))<1e-6,cle+" · nuancier non conforme")
        s=surface.inputs
        if img.get("fang_hauteur"):
            bosse=s["Normal"].links[0].from_node
            hauteur=bosse.inputs["Height"].links[0]
            reglage=bosse.inputs["Strength"].links[0]
            exiger(bosse.type=="BUMP" and abs(bosse.inputs["Distance"].default_value-RELIEF_M)<1.e-8 and
                   hauteur.from_node.image==img and hauteur.from_socket.name=="Alpha" and
                   reglage.from_socket.name=="Relief",cle+" · relief de l’atlas non conforme")
        for champ,valeur in (("Roughness",p["roughness"]),("Metallic",p["metallic"]),
                             ("Base Color",(*p["linear_rgb"],1.)),("Emission Color",lineaire(p["emission_hex"])),
                             ("Emission Strength",p["emission_strength"])):
            exiger(np.max(abs(np.asarray(s[champ].default_value)-valeur))<1e-6,cle+" · "+champ)
    erreurs_normales = []
    erreurs_uv = []
    depart = 0
    nuances=correspondance_encre(nom,info)
    for o, (_, start, nv, nf) in zip(modules,info["groups"]):
        exiger(any(m.type=="ARMATURE" and m.object==rig for m in o.modifiers),o.name+" · modificateur absent")
        mesh = o.data
        if nuances:
            indice,nom_encre,courbe=nuances[o[CHAMP]]
            exiger(o["fang_indice_encre"]==indice and o["fang_encre_jeu"]==nom_encre,
                   o.name+" · matériau du jeu incohérent")
            if "fang_encre" in rig:
                densite=obtenir_attr(mesh,DENSITE,"vector",3)
                exiger(np.max(abs(densite-courbe))<1e-7,o.name+" · densité incorrecte")
        mat=mesh.materials[0]
        exiger(mat.node_tree.nodes.active.image==img, o.name+" · matériau sans texture")
        exiger(len(mesh.vertices)==nv and len(mesh.polygons)==nf, o.name + " · taille modifiée")
        p = lire_attribut(mesh.vertices,"co")
        exiger(np.max(np.abs(vers_jeu(p)-v[start:start+nv,:3]))<.000001, o.name + " · position")
        ids = lire_attribut(mesh.loops,"vertex_index",1,np.int32)
        exiger(np.array_equal(ids.reshape(-1,3)+start,f[depart:depart+nf]),o.name + " · orientation")
        uv = lire_attribut(mesh.uv_layers[UV].uv,"vector",2).astype(float)
        uv[:,1]=1-uv[:,1]
        erreurs_uv.append(float(np.abs(uv-v[ids+start,6:8]).max()))
        n = vers_jeu(lire_attribut(mesh.corner_normals,"vector"))
        orig = v[ids+start,3:6]
        bons = np.linalg.norm(orig,axis=1)>.0001
        dots = (unite(n[bons])*unite(orig[bons])).sum(axis=1)
        erreurs_normales.extend(np.degrees(np.arccos(np.clip(dots,-1.,1.))).tolist())
        depart+=nf
    exiger(max(erreurs_uv)<.000001, "Décalage d'UV")
    doigts=audit_doigts(nom,rig,modules,info,v)
    repos = audit_pose(rig,modules,False)
    for i, n in enumerate(NOMS):
        os_pose = rig.pose.bones[n]
        os_pose.rotation_mode = "QUATERNION"
        os_pose.rotation_quaternion = Quaternion(Vector((.41,.2,1.)),(.16 if i%2 else -.087))
    pose = audit_pose(rig,modules,True)
    for os_pose in rig.pose.bones:
        os_pose.matrix_basis = Matrix.Identity(4)
    audit_pose(rig,modules,False)
    # Les surfaces profilées conservent leurs coutures et leurs normales.
    tri=v[f,:3]
    face=np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0])
    alignement=(unite(face)*unite(v[f,3:6].sum(axis=1))).sum(axis=1)
    metrique={}
    if exact:
        mesures={"sommet":(exact["global_dimensions_m"]["total_height"],float(v[:,1].max()))}
        for cle in ("shoulder_R","wrist_R","ankle_R","knee_R","eye_level"):
            mesures[cle]=exact["skeleton_joints_m"][cle][2],float(rig.data.bones[cle].head_local.z)
        metrique={rep:{"cible_m":cible,"mesure_m":mesure,"ecart_m":mesure-cible}
                  for rep,(cible,mesure) in mesures.items()}
    metrique["sol"]={"cible_m":0.,"mesure_m":float(v[:,1].min()),"ecart_m":float(v[:,1].min())}
    groupe=next(n for n in bpy.data.node_groups if "Sélecteur de nuancier" in n.name)
    controle=next(n for n in groupe.nodes if n.type=="VALUE")
    if img.get("fang_hauteur"):
        sortie=next(n for n in groupe.nodes if n.type=="GROUP_OUTPUT")
        relief=sortie.inputs["Relief"].links[0].from_node
        exiger(relief.inputs["Value"].links[0].from_node==controle and
               relief.inputs["To Max"].default_value==0.,"Relief non désactivé sur les aplats")
        for amplitude in (.38,0.,1.):
            rig["fang_relief"]=amplitude
            rig.update_tag()
            bpy.context.view_layer.update()
            exiger(abs(relief.inputs["To Min"].default_value-amplitude)<1e-5,
                   "Réglage partagé du relief indisponible")
    for valeur in (1.,0.):
        rig["fang_aplats"]=valeur
        rig.update_tag()
        bpy.context.view_layer.update()
        exiger(abs(controle.outputs[0].default_value-valeur)<1e-5,"Réglage partagé des aplats indisponible")
    return {
        "modele":nom, "version":bpy.app.version_string, "os":len(rig.data.bones),
        "modules":len(modules), "sommets":len(v), "triangles":len(f),
        "dimensions_xyz_jeu_m": np.ptp(v[:,:3],axis=0).tolist(),
        "atlas":list(img.size), "srgb":True, "texture_identique":True, "orientation_indices_identique":True,
        "relief":({"distance_m":RELIEF_M,"neutre":173,"pas_par_mm":29,"materiaux":len(palette(nom))}
                  if img.get("fang_hauteur") else None),
        "serigraphie":{"nuances":len({k for _,k,_ in nuances}),
                       "pieces_corrigees":sum(int(np.any(c)) for _,_,c in nuances)},
        "carte_surface_identique":bool(finition),
        "ancre_max_m":erreur_rig, "uv_max":max(erreurs_uv),
        "convention":"_R = -X, _L = +X, avant = -Y, haut = +Z",
        "materiaux":list(palette(nom)),
        "categories":sorted(set(o["fang_categorie"] for o in modules)),
        "pieces_subdivisees_au_rendu":sum(1 for o in modules if any(m.type=="SUBSURF" for m in o.modifiers)),
        "pieces_drapees":sum(1 for o in modules if o.get("fang_drape")),
        "pieces_manches":sum(1 for o in modules if blender_manches.BRAS in o),
        "pieces_masque":sum(1 for o in modules if o.get("fang_role_masque")),
        "reperes":metrique,"articulations_blender":articulations,
        "normales_ecart_degres_mediane_p99_max": np.percentile(erreurs_normales,[50,99,100]).tolist(),
        "source_triangles_aire_presque_nulle":int((np.linalg.norm(face,axis=1)<1e-12).sum()),
        "source_triangles_normales_opposees":int((alignement<-.3).sum()),
        "repos":repos, "essai_pose":pose,"formes":doigts,
        "animation":audit_actions(nom,rig,modules,integral)
    }


def extraire_formes(mesh,positions,indices,transformation,normales_surface,souple=False):
    resultat=np.zeros((len(positions),10 if souple else 7),dtype=np.int8)
    if not mesh.attributes.get(ZONE):
        return resultat
    zones=obtenir_attr(mesh,ZONE)
    exiger(np.all((zones>=0)&(zones<=127)),mesh.name+" · zone inconnue")
    resultat[:,6]=zones
    anse=zones==blender_anse.ZONE
    if np.any(anse):
        resultat[anse,3:6]=blender_anse.extraire(sys.modules[__name__],mesh)[anse]
    doigts=zones==1
    if not np.any(doigts):
        return resultat
    exiger(mesh.shape_keys and POING in mesh.shape_keys.key_blocks,mesh.name+" · clé de forme absente")
    cle=mesh.shape_keys.key_blocks[POING]
    ferme=lire_attribut(cle.data,"co")
    delta=vers_jeu((ferme.astype(float)-positions) @ transformation.T)
    code=np.rint(delta*800)
    exiger(np.abs(code[doigts]).max()<=127,mesh.name+" · déplacement du doigt supérieur à 158,75 mm")
    resultat[doigts,:3]=code[doigts].astype(np.int8)
    n=obtenir_attr(mesh,NORMALE_POING,"vector",3).astype(float)
    modifie=empreinte_poing(ferme,indices)!=mesh.get("fang_empreinte_poing")
    if modifie or normales_surface:
        nouvelles=np.array(cle.normals_vertex_get()).reshape(-1,3)
        bonnes=np.linalg.norm(nouvelles,axis=1)>.0001
        n[bonnes]=nouvelles[bonnes]
    n=vers_jeu(n@np.linalg.inv(transformation))
    if modifie or normales_surface or not np.allclose(transformation,np.eye(3),atol=1e-8):
        n=unite(n)
    exiger(np.linalg.norm(n[doigts],axis=1).min()>.95,mesh.name+" · normale de forme absente")
    resultat[doigts,3:6]=np.clip(np.rint(n[doigts]*127),-127,127).astype(np.int8)
    if souple:
        cles=mesh.shape_keys.key_blocks
        exiger(SOUPLE in cles and MI_COURSE in cles and cles[SOUPLE].relative_key==cles[MI_COURSE],
               mesh.name+" · clé souple ou référence de mi-course absente")
        exiger(cles[MI_COURSE].mute and not cles[SOUPLE].mute,mesh.name+" · vérifier les clés de mi-course")
        p=lire_attribut(cles[MI_COURSE].data,"co").astype(float)
        q=lire_attribut(cles[SOUPLE].data,"co").astype(float)
        correction=np.rint(vers_jeu((q-p) @ transformation.T)[doigts]*2500)
        exiger(np.all((correction>=-128)&(correction<=127)),mesh.name+" · correction .fold hors plage")
        resultat[doigts,7:10]=correction.astype(np.int8)
    return resultat


def extraire_module(o, rig, normales_surface=False):
    mesh = o.data
    exiger(any(m.type=="ARMATURE" and m.object==rig for m in o.modifiers),o.name+" · armature manquante")
    def supporte(m):
        return m.type=="ARMATURE" or (m.type=="NODES" and m.node_group and
               (m.node_group.get("fang_drape") or m.node_group.get("fang_masque") or m.node_group.get("fang_manche")))
    exiger(not any(m.show_viewport and not supporte(m) for m in o.modifiers),
           o.name+" · appliquer les modificateurs de forme sur une copie avant l'export")
    exiger(UV in mesh.uv_layers, o.name + " · UV absents")
    mesh.calc_loop_triangles()
    ids = lire_attribut(mesh.loops,"vertex_index",1,np.int32)
    exiger(len(ids)>0, o.name+" · maillage vide")
    tris = lire_attribut(mesh.loop_triangles,"loops",3,np.int32)
    mat = np.array(rig.matrix_world.inverted() @ o.matrix_world)
    det = float(np.linalg.det(mat[:3,:3]))
    exiger(abs(det)>1e-10,o.name+" · échelle nulle")
    if det < 0:
        tris = tris[:,[0,2,1]]
    positions = lire_attribut(mesh.shape_keys.reference_key.data if mesh.shape_keys else mesh.vertices,"co")
    variantes = extraire_formes(mesh,positions,ids,mat[:3,:3],normales_surface,rig.get("fang_souple"))
    if blender_plis.CLE in rig:
        variantes=np.column_stack((variantes,blender_plis.adresses(mesh,variantes[:,6])))
    pos = vers_jeu(positions @ mat[:3,:3].T + mat[:3,3])
    uv = lire_attribut(mesh.uv_layers[UV].uv,"vector",2).astype(float)
    uv[:,1]=1-uv[:,1]
    if normales_surface:
        n = lire_attribut(mesh.vertices,"normal")[ids]
    else:
        n = lire_attribut(mesh.corner_normals,"vector")
        origine = obtenir_attr(mesh, NORMAL,"vector",3)[ids]
        if empreinte_normales(n)==mesh.get("fang_empreinte_normales"):
            n=origine
        else:
            # Après une retouche, ne compenser que les erreurs d'arrondi.
            proche = np.linalg.norm(unite(n)-unite(origine),axis=1)<.00025
            n[proche] = origine[proche]
    n = unite(vers_jeu(n @ np.linalg.inv(mat[:3,:3])))
    premier = np.full(len(positions),len(ids),dtype=np.int32)
    np.minimum.at(premier,ids,np.arange(len(ids),dtype=np.int32))
    isoles=np.flatnonzero(premier==len(ids))
    if len(isoles):
        uv_origine=json.loads(mesh.get("fang_isoles","{}"))
        exiger(all(str(i) in uv_origine for i in isoles),o.name+" · retirer les sommets isolés ajoutés")
        premier[isoles]=len(uv)+np.arange(len(isoles))
        uv=np.vstack((uv,[uv_origine[str(i)] for i in isoles]))
        normales_isolees=obtenir_attr(mesh,NORMAL,"vector",3)[isoles]
        n=np.vstack((n,unite(vers_jeu(normales_isolees @ np.linalg.inv(mat[:3,:3])))))
        ids=np.concatenate((ids,isoles.astype(np.int32)))
    poids = poids_objet(o)
    poids /= poids.sum(axis=1,keepdims=True)
    b0 = obtenir_attr(mesh,JONCTION)
    b1 = obtenir_attr(mesh,SECOND)
    w = np.zeros((len(poids),3),dtype=float)
    for i, p in enumerate(poids):
        os_utiles = np.flatnonzero(p>1e-7).tolist()
        if len(os_utiles)==1:
            a = os_utiles[0]
            if b0[i]==a and 0<=b1[i]<15:
                w[i] = a,b1[i],0
            elif b1[i]==a and 0<=b0[i]<15:
                w[i] = b0[i],a,255
            else:
                w[i] = a,a,0
        else:
            a,b = os_utiles
            if b0[i]==b or b1[i]==a:
                a,b = b,a
            w[i] = a,b,p[b]*255.
    largeur = np.round(obtenir_attr(mesh,LIGNE).astype(float),6)
    details = np.column_stack((w, obtenir_attr(mesh,MAT)*255., largeur))
    # Si une retouche a créé une couture, séparer seulement les sommets qui
    # portent plusieurs UV ou normales de coin. Le reste garde son index.
    base = premier[ids]
    decoupe = (np.max(abs(uv-uv[base]),axis=1)>1e-7) | ((n*n[base]).sum(axis=1)<.999998)
    remap = ids.copy()
    coins = premier.tolist()
    partage = {}
    for c in np.flatnonzero(decoupe):
        cle = (int(ids[c]), *np.rint(uv[c]*1e7).astype(int), *np.rint(n[c]*1e5).astype(int))
        if cle not in partage:
            partage[cle] = len(coins)
            coins.append(c)
        remap[c] = partage[cle]
    points = ids[coins]
    donnees = np.column_stack((pos[points],n[coins],uv[coins],details[points]))
    for i,j,origine,*temoin in json.loads(mesh.get("fang_precisions","[]")):
        valeur=temoin[0] if temoin else float(np.float32(origine))
        if i<len(positions) and abs(donnees[i,j]-valeur)<1e-13:
            donnees[i,j]=origine
    manche=blender_manches.extraire(sys.modules[__name__],o,rig,points,mat[:3,:3])
    return donnees, remap[tris], variantes[points],manche


def binaire(v, f, anchors):
    exiger(len(v)<65536,"Plus de 65 535 sommets après séparation des coutures")
    exiger(np.isfinite(v).all() and np.isfinite(anchors).all(),"Donnée non finie")
    exiger(abs(v[:,:3]).max()*9500 <= 32767,"Position hors de la plage de quantification")
    exiger(np.all((v[:,6:8]>=0) & (v[:,6:8]<=1)),"Coordonnée UV hors de l'atlas")
    exiger(np.all((v[:,11]>=0) & (v[:,11]<=255.0001)),"Matière hors de [0,1]")
    exiger(np.all((v[:,12]>=0) & (v[:,12]<=2.550001)),"Contour hors de [0,2.55]")
    exiger(np.min(np.linalg.norm(v[:,3:6],axis=1))>.998,"Normale nulle")
    parties = [struct.pack("<2I",len(v),f.size), np.asarray(anchors,dtype="<f4").tobytes()]
    for a in ((v[:,:3]*9500).round().astype("<i2"), (v[:,3:6]*127).round().astype("i1"),
              (v[:,6:8]*65535).round().astype("<u2"), v[:,8:12].round().astype("u1"),
              (v[:,12]*100).astype("u1"), f.astype("<u2")):
        parties.append(a.tobytes())
    return b"".join(parties)


def exporter_image(image, chemin):
    original = image.packed_file.data if image.packed_file else b""
    if not image.is_dirty and original[:4]==b"RIFF" and original[8:12]==b"WEBP":
        chemin.write_bytes(original)
    else:
        # Conserver les quatre canaux des textures techniques et de l'albédo
        # avec relief. Seuls les anciens atlas RVB ignorent l'alpha du pinceau.
        donnees=bool(image.get(SURFACE_ID))
        canaux=donnees or bool(image.get("fang_hauteur"))
        tampon=bpy.data.images.new("Texture de retour",width=image.size[0],height=image.size[1],
                                   alpha=canaux,float_buffer=False,is_data=donnees)
        try:
            tampon.colorspace_settings.name="Non-Color" if donnees else "sRGB"
            if canaux:
                tampon.alpha_mode="CHANNEL_PACKED"
            pixels=np.empty(len(image.pixels),dtype=np.float32)
            image.pixels.foreach_get(pixels)
            if not canaux:
                pixels[3::4]=1.
            tampon.pixels.foreach_set(pixels)
            tampon.update()
            tampon.file_format="WEBP"
            tampon.save(filepath=str(chemin),quality=100,save_copy=True)
        finally:
            bpy.data.images.remove(tampon)
    octets=chemin.read_bytes()
    exiger(octets[:4]==b"RIFF" and octets[8:12]==b"WEBP","Texture de retour invalide")


def exporter(dossier, normales_surface=False):
    nom, rig, modules, image = objets()
    exiger(all(j in rig.data.bones for j in NOMS),"Les 15 os du jeu sont requis")
    ancienne_pose = rig.data.pose_position
    rig.data.pose_position = "REST"
    bpy.context.view_layer.update()
    v, f, groupes, mouvements = [], [], [], []
    manches=[]
    total = 0
    try:
        for obj in modules:
            points, faces, forme, manche = extraire_module(obj,rig,normales_surface)
            if manche is not None:
                manches.append((total,manche))
            groupes.append([obj["fang_nom"],total,len(points),len(faces)])
            f.append(faces+total)
            v.append(points)
            mouvements.append(forme)
            total += len(points)
    finally:
        rig.data.pose_position=ancienne_pose
        bpy.context.view_layer.update()
    v = np.vstack(v)
    f = np.vstack(f)
    anchors = vers_jeu(np.asarray([rig.data.bones[n].head_local[:] for n in NOMS]))
    info = {"joints":json.loads(rig.data.get("fang_joints_jeu") or rig["fang_joints_jeu"]), "bind":anchors.tolist(),
            "groups":groupes, "size":int(image.size[0]), "v":len(v), "f":len(f)}
    exiger(image.size[0]==image.size[1],"Le jeu utilise un atlas carré")
    donnees = binaire(v,f,anchors)
    dossier.mkdir(parents=True,exist_ok=True)
    texture = dossier / (nom+".webp")
    exporter_image(image,texture)
    finition=carte_embarquee(nom)
    if finition:
        exiger(tuple(finition.size)==tuple(image.size),"Tailles des deux cartes incompatibles")
        exporter_image(finition,dossier/carte(nom).name)
    np.savez(dossier/(nom+".npz"),v=v,f=f)
    ecrire_json(dossier/(nom+".json"),info)
    fichier = dossier/(nom+".mesh")
    fichier.write_bytes(gzip.compress(donnees,compresslevel=5,mtime=0))
    exiger(gzip.decompress(fichier.read_bytes())==donnees,"Échec de la relecture gzip")
    bilan={"sommets":len(v),"triangles":len(f),"modules":len(modules),"taille_compressee":fichier.stat().st_size}
    if rig.get("fang_formes"):
        chemin=dossier/(nom+".form")
        formes_export=np.vstack(mouvements)
        donnees_formes=formes_export[:,:7].tobytes()
        exiger(len(donnees_formes)==len(v)*7,"Nombre de sommets incorrect dans le fichier de formes")
        chemin.write_bytes(gzip.compress(donnees_formes,compresslevel=8,mtime=0))
        exiger(gzip.decompress(chemin.read_bytes())==donnees_formes,"Échec de la relecture des formes")
        if chemin_formes(nom).is_file():
            bilan["donnees_form_identiques"]=gzip.decompress(chemin_formes(nom).read_bytes())==donnees_formes
        if rig.get("fang_souple"):
            pli=dossier/(nom+".fold")
            doigts=formes_export[:,6]==1
            correctif=formes_export[doigts,7:10].tobytes()
            exiger(len(correctif)==int(doigts.sum())*3,"Nombre de corrections de phalanges incorrect")
            pli.write_bytes(gzip.compress(correctif,compresslevel=8,mtime=0))
            exiger(gzip.decompress(pli.read_bytes())==correctif,"Échec de la relecture du pli")
            if chemin_pli(nom).is_file():
                bilan["donnees_fold_identiques"]=gzip.decompress(chemin_pli(nom).read_bytes())==correctif
        champ=blender_plis.Champ.retrouver(nom,rig)
        if champ is not None:
            drape=dossier/(nom+".drape")
            champ_export=champ.exporter(fichier,formes_export,float(rig[blender_plis.CLE]))
            drape.write_bytes(gzip.compress(champ_export,compresslevel=9,mtime=0))
            exiger(gzip.decompress(drape.read_bytes())==champ_export,"Échec de la relecture des coutures")
            if chemin_drape(nom).is_file():
                bilan["donnees_drape_identiques"]=gzip.decompress(chemin_drape(nom).read_bytes())==champ_export
        if blender_manches.CLE in rig:
            manche=dossier/(nom+".sleeve")
            correctif=blender_manches.exporter(sys.modules[__name__],fichier,rig,v,manches)
            manche.write_bytes(gzip.compress(correctif,compresslevel=9,mtime=0))
            exiger(gzip.decompress(manche.read_bytes())==correctif,"Échec de la relecture des manches")
            if chemin_manche(nom).is_file():
                bilan["donnees_sleeve_identiques"]=gzip.decompress(chemin_manche(nom).read_bytes())==correctif
    if all(f.is_file() for f in source(nom)):
        _,original_v,original_f,_=lire(nom)
        fichier_source=ATLAS/(nom+".mesh")
        if finition and carte(nom).is_file():
            bilan["carte_surface_identique"]=sha(dossier/carte(nom).name)==sha(carte(nom))
        if fichier_source.is_file():
            bilan["donnees_mesh_identiques"]=gzip.decompress(fichier_source.read_bytes())==donnees
        if original_v.shape==v.shape and original_f.shape==f.shape:
            def influences(tab):
                poids = np.zeros((len(tab),15))
                indices = np.arange(len(tab))
                poids[indices,tab[:,8].astype(int)] = 1-tab[:,10]/255.
                poids[indices,tab[:,9].astype(int)] += tab[:,10]/255.
                return poids
            bilan.update({
                "triangles_identiques":bool(np.array_equal(original_f,f)),
                "erreur_max_position_m":float(abs(original_v[:,:3]-v[:,:3]).max()),
                "erreur_max_uv":float(abs(original_v[:,6:8]-v[:,6:8]).max()),
                "erreur_max_poids":float(abs(influences(original_v)-influences(v)).max()),
                "ecart_max_normal":float(abs(original_v[:,3:6]-v[:,3:6]).max()),
                "texture_identique":sha(texture)==sha(source(nom)[2])
            })
    ecrire_json(dossier/"controle.json",bilan)
    print("Retour",nom,json.dumps(bilan,ensure_ascii=False))


def camera_controle(scene):
    # La caméra de séquence est animée. Une copie non animée évite qu'un
    # changement d'image annule le cadrage d'un contrôle ponctuel.
    originale=scene.camera
    camera=originale.copy()
    camera.data=originale.data.copy()
    camera.animation_data_clear()
    camera.data.animation_data_clear()
    scene.collection.objects.link(camera)
    scene.camera=camera
    return camera


def rendre_controle():
    bpy.ops.render.render(write_still=True)
    chemin=bpy.context.scene.render.filepath
    image=bpy.data.images.load(chemin,check_existing=False)
    try:
        pixels=np.empty(len(image.pixels),dtype=np.float32)
        image.pixels.foreach_get(pixels)
        etendue=np.ptp(pixels.reshape(-1,4)[:,:3],axis=0)
        exiger(max(etendue)>.045,"Image de contrôle vide "+chemin)
        return hashlib.sha256(pixels.tobytes()).hexdigest()
    finally:
        bpy.data.images.remove(image)


def apercu(dossier):
    scene=bpy.context.scene
    initiale=scene.view_settings.exposure
    scene.view_settings.exposure=0.
    scene.render.engine="BLENDER_WORKBENCH"
    scene.display.shading.light="FLAT"
    scene.display.shading.color_type="TEXTURE"
    scene.display.shading.show_shadows=False
    scene.display.shading.show_cavity=False
    scene.display.shading.show_specular_highlight=False
    scene.display.shading.background_type="WORLD"
    scene.render.filepath=str(dossier/"face.png")
    try:
        rendre_controle()
    finally:
        scene.view_settings.exposure=initiale


def signature(dossier):
    """Cadre d'animation au contact final de l'action spéciale du modèle."""
    nom, rig, _, _=objets()
    if not rig.animation_data:
        return
    strips=[p for t in rig.animation_data.nla_tracks for p in t.strips
            if p.action and p.action.get("fang_mouvement")=="super"]
    if not strips:
        return
    strip=strips[0]
    scene=bpy.context.scene
    depart=scene.frame_current
    initiale=scene.view_settings.exposure
    try:
        instant=max((m.frame for m in strip.action.pose_markers),default=1)
        scene.frame_set(int(strip.frame_start+instant-1))
        scene.render.engine="BLENDER_WORKBENCH"
        rendu=scene.render
        rendu.image_settings.file_format="PNG"
        vue=scene.display.shading
        vue.light="FLAT"
        vue.color_type="TEXTURE"
        vue.show_cavity=True
        vue.cavity_type="SCREEN"
        vue.show_shadows=False
        vue.show_specular_highlight=False
        vue.background_type="WORLD"
        scene.view_settings.exposure=0.
        rendu.filepath=str(dossier/"signature.png")
        rendre_controle()
    finally:
        scene.frame_set(depart)
        scene.view_settings.exposure=initiale


def cadre_coutures(scene,nom,rig,angle):
    """Un même centre de cadrage permet de comparer le tissu et sa lumière."""
    camera=camera_controle(scene)
    repere=rig.data.bones["shoulder_L"].head_local
    centre=rig.matrix_world @ Vector((0,0,repere.z+.017))
    angle=math.radians(-angle if nom=="smog" else angle)
    camera.location=centre+Vector((6.*math.sin(angle),-6.*math.cos(angle),.12))
    camera.rotation_euler=(centre-camera.location).to_track_quat("-Z","Y").to_euler()
    camera.data.type="ORTHO"
    camera.data.ortho_scale=float(repere.z*(.733 if nom=="oni" else .626))


def revue_matiere(dossier,relief,encre):
    """Garder la pose et la lumière pour isoler le relief et la sérigraphie."""
    nom,rig,_,atlas=objets()
    relief=bool(relief and atlas.get("fang_hauteur"))
    encre=bool(encre and "fang_encre" in rig)
    if not (relief or encre):
        return
    scene=bpy.context.scene
    scene.frame_set(1)
    cadre_coutures(scene,nom,rig,38.)
    rendu=scene.render
    rendu.resolution_percentage=100
    rendu.resolution_x=rendu.resolution_y=832
    rendu.engine="BLENDER_EEVEE"
    rendu.image_settings.file_format="PNG"
    scene.eevee.taa_render_samples=24
    scene.view_settings.exposure=-1.38 if nom in ("kiba","oni") else -1.13
    initial={k:rig[k] for k in ("fang_aplats","fang_relief","fang_encre") if k in rig}
    origine="relief-pente" if relief else "encre-apres"
    def image(titre):
        rig.update_tag()
        bpy.context.view_layer.update()
        rendu.filepath=str(dossier/(titre+".png"))
        return rendre_controle()
    try:
        rig["fang_aplats"]=0.
        if encre:
            rig["fang_encre"]=1.
        if relief:
            rig["fang_relief"]=1.
        reference=image(origine)
        if relief:
            rig["fang_relief"]=0.
            exiger(reference!=image("relief-lisse"),nom+" · le relief n’agit pas sur la lumière")
            rig["fang_relief"]=1.
        if encre:
            rig["fang_encre"]=0.
            exiger(reference!=image("encre-avant"),nom+" · la sérigraphie ne modifie pas les tons sombres")
            if relief:
                (dossier/"encre-apres.png").write_bytes((dossier/(origine+".png")).read_bytes())
    finally:
        for k,v in initial.items():
            rig[k]=v
        rig.update_tag()


def gros_plans(dossier):
    """Comparaison des textiles et du nuancier. Tout reste dans la copie en mémoire."""
    nom, rig, modules, _ = objets()
    scene = bpy.context.scene
    initiale=scene.view_settings.exposure
    aplats=rig["fang_aplats"]
    rendu = scene.render
    rendu.resolution_x = 768
    rendu.resolution_y = 840
    rendu.resolution_percentage = 100
    rendu.threads_mode = "FIXED"
    rendu.threads = 4
    rendu.image_settings.file_format = "PNG"
    cadre_coutures(scene,nom,rig,31.)
    def image(nom):
        bpy.context.view_layer.update()
        rendu.filepath = str(dossier/(nom+".png"))
        return rendre_controle()
    rendu.engine = "BLENDER_WORKBENCH"
    scene.view_settings.exposure=0.
    style = scene.display.shading
    style.light = "STUDIO"
    style.color_type = "TEXTURE"
    style.show_shadows = False
    style.show_cavity = False
    style.show_specular_highlight = False
    tissus = [m for o in modules for m in o.modifiers if m.type=="SUBSURF" and m.show_render]
    for m in tissus:
        m.show_render = False
    avant=image("textile-base")
    for m in tissus:
        m.show_render = True
    apres=image("textile-subdivise")
    exiger(not tissus or avant!=apres,"La subdivision textile est invisible")
    rendu.engine = "CYCLES"
    scene.view_settings.exposure=initiale
    scene.cycles.device = "CPU"
    scene.cycles.samples = 8
    scene.cycles.max_bounces = 3
    scene.cycles.use_denoising = True
    empreintes=set()
    try:
        for valeur, etiquette in ((0.,"pbr-atlas"),(1.,"pbr-nuancier")):
            rig["fang_aplats"] = valeur
            rig.update_tag()
            empreintes.add(image(etiquette))
    finally:
        rig["fang_aplats"]=aplats
        rig.update_tag()
    exiger(len(empreintes)==2,"Le nuancier ne modifie pas le rendu")


def revue_masque(dossier,eclat=False,expressions=True):
    """Trois états du masque dans le même plan, sans déplacement de tête."""
    nom,rig,modules,_=objets()
    if "fang_lueur" not in rig:
        return
    scene=bpy.context.scene
    scene.frame_set(1)
    if rig.animation_data:
        rig.animation_data.use_nla=False
    camera=camera_controle(scene)
    optiques=[o for o in modules if o.get("fang_role_masque") in (1,2)]
    exiger(optiques,nom+" · optiques absentes")
    centres=np.vstack([lire_attribut(o.data.vertices,"co") for o in optiques])
    cible=rig.matrix_world @ Vector((.008,0.,float(centres[:,2].mean())-.032))
    camera.location=cible+Vector((.48,-4.,.14))
    camera.rotation_euler=(cible-camera.location).to_track_quat("-Z","Y").to_euler()
    camera.data.type="ORTHO"
    camera.data.ortho_scale=.417 if nom=="oni" else .34
    rendu=scene.render
    rendu.resolution_percentage=100
    rendu.resolution_x=rendu.resolution_y=512
    rendu.image_settings.file_format="PNG"
    if eclat and "fang_diffusion" in rig:
        # Le masque et la lumière directe restent immobiles. Seul l'éclat
        # renvoyé par les surfaces voisines change entre les deux images.
        rendu.engine="BLENDER_EEVEE"
        scene.eevee.taa_render_samples=16
        scene.view_settings.exposure=-1.23 if nom in ("smog","echo") else -1.54
        rig["fang_aplats"]=0.
        for valeur,(cle,*_) in zip((1.,1.,0.,0.),EXPRESSION):
            rig[cle]=valeur
        empreintes=set()
        for titre,force in (("direct",0.),("diffusion",.78)):
            rig["fang_diffusion"]=force
            rig.update_tag()
            bpy.context.view_layer.update()
            rendu.filepath=str(dossier/("eclat-"+titre+".png"))
            empreintes.add(rendre_controle())
        exiger(len(empreintes)==2,nom+" · le canal alpha de la carte ne module pas la diffusion")
    if not expressions:
        return
    rendu.engine="BLENDER_WORKBENCH"
    scene.view_settings.exposure=0.
    style=scene.display.shading
    style.light="FLAT"
    style.color_type="TEXTURE"
    style.show_shadows=False
    style.show_cavity=False
    style.show_specular_highlight=False
    empreintes=set()
    for titre,valeurs in (("repos",(1.,1.,0.,0.)),("ko",(.511,.184,.102,-.564)),
                          ("effort",(1.6,1.116,.966,1.376))):
        for valeur,(cle,*_) in zip(valeurs,EXPRESSION):
            rig[cle]=valeur
        rig.update_tag()
        bpy.context.view_layer.update()
        rendu.filepath=str(dossier/("masque-"+titre+".png"))
        empreintes.add(rendre_controle())
    exiger(len(empreintes)==3,nom+" · au moins un état du masque est invisible")


def revue_mains(dossier):
    """Même cadrage et même éclairage aux bornes et à mi-course."""
    nom, rig, _, _=objets()
    if not rig.get("fang_formes"):
        return
    scene=bpy.context.scene
    if rig.animation_data:
        rig.animation_data.use_nla=False
    camera=camera_controle(scene)
    echelle=1.33 if nom=="oni" else 1.
    cible=rig.pose.bones["wrist_R"].head+Vector((-.006,0.,-.073))*echelle
    centre=rig.matrix_world @ cible
    camera.location=centre+Vector((-6.,1.8,-1.65))
    camera.rotation_euler=(centre-camera.location).to_track_quat("-Z","Y").to_euler()
    camera.data.type="ORTHO"
    camera.data.ortho_scale=.224*echelle
    rendu=scene.render
    rendu.engine="BLENDER_WORKBENCH"
    rendu.resolution_percentage=100
    rendu.resolution_x=rendu.resolution_y=480
    rendu.image_settings.file_format="PNG"
    scene.view_settings.exposure=0.
    style=scene.display.shading
    style.light="STUDIO"
    style.color_type="SINGLE"
    style.single_color=(.42,.45,.53)
    style.show_shadows=False
    style.show_cavity=True
    style.cavity_type="BOTH"
    style.show_specular_highlight=True
    empreintes=set()
    for valeur, etiquette in ((0.,"main-ouverte"),(.5,"poing-souple"),(1.,"poing-ferme")):
        piloter_poings(rig,valeur,valeur)
        rendu.filepath=str(dossier/(etiquette+".png"))
        empreintes.add(rendre_controle())
    exiger(len(empreintes)==3,"La fermeture du poing est invisible")
    piloter_poings(rig,0.,0.)


def ouvrir(chemin):
    bpy.ops.wm.open_mainfile(filepath=str(chemin),load_ui=False,use_scripts=False)


def controles_visuels(dossier,options):
    if options.apercu:
        apercu(dossier)
    if options.signature or options.revue:
        signature(dossier)
    if options.revue:
        gros_plans(dossier)
    if options.revue or options.relief or options.encre:
        revue_matiere(dossier,options.revue or options.relief,options.revue or options.encre)
    if options.revue or options.mains:
        revue_mains(dossier)
    if options.revue or options.masque or options.eclat:
        revue_masque(dossier,options.revue or options.eclat,options.revue or options.masque)


def fabriquer(nom, options):
    info, v, f, empreintes = lire(nom)
    dossier=REVUE/nom
    dossier.mkdir(parents=True,exist_ok=True)
    SORTIE.mkdir(parents=True,exist_ok=True)
    fichier=SORTIE/(nom+".blend")
    trace=dossier/"construction.json"
    existe=fichier.is_file()
    etat=json.loads(trace.read_text(encoding="utf-8")) if trace.is_file() else {}
    if existe:
        exiger(etat.get("sha256_blend")==sha(fichier),
               str(fichier)+" a été modifié ou sa provenance est inconnue. Le fichier est protégé.")
    if not existe or empreintes!=etat.get("sources"):
        construire(nom,info,v,f)
        temporaire=dossier/(nom+"-"+uuid.uuid4().hex+".blend")
        try:
            bpy.ops.wm.save_as_mainfile(filepath=str(temporaire),compress=True,check_existing=False,relative_remap=False)
            ouvrir(temporaire)
            exiger(empreintes=={f.name:sha(f) for f in ressources(nom)},
                   "Les données sources ont changé durant la génération. Relancer la construction.")
            bilan=audit_assemblage(info,v,f,options.integral)
            exiger(empreintes=={f.name:sha(f) for f in ressources(nom)},
                   "Les données sources ont changé durant la validation. Relancer la construction.")
            if fichier.exists():
                exiger(existe and sha(fichier)==etat.get("sha256_blend"),"Le fichier Blender a changé en parallèle")
            # Remplacement uniquement du fichier produit et reconnu par l'atelier.
            os.replace(temporaire,fichier)
            ecrire_json(trace,{"sha256_blend":sha(fichier),"sources":empreintes})
        finally:
            temporaire.unlink(missing_ok=True)
    else:
        ouvrir(fichier)
        bilan=audit_assemblage(info,v,f,options.integral)
    ecrire_json(dossier/"controle.json",bilan)
    print("Source",nom,json.dumps({k:v for k,v in bilan.items() if k in ("os","modules","sommets","triangles","formes","ancre_max_m")},ensure_ascii=False))
    if bilan["animation"]:
        a=bilan["animation"]
        print("Animation",nom,len(a["prises"]),"actions",a["images"],"images",
              sum(q["controlees"] for q in a["prises"]),"contrôlées · erreur max",
              max(q["ecart_matrice_max"] for q in a["prises"]))
    if options.export:
        exporter(dossier/"retour",options.normales_surface)
    controles_visuels(dossier,options)


def main():
    if ESSAI:
        print("Patrons d'essai",PATRONS,"· Contrôles",REVUE)
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("modeles",nargs="*",help="kiba, smog, echo, oni. Par défaut toutes les sources disponibles.")
    parser.add_argument("--ouvrir",type=Path,help="Lire une copie retouchée au lieu de reconstruire les personnages")
    parser.add_argument("--export",action="store_true",help="Écrire une copie pour le moteur sous output/blender")
    parser.add_argument("--normales-surface",action="store_true",help="Exporter les normales calculées, sans les normales du patron")
    parser.add_argument("--apercu",action="store_true",help="Enregistrer une vue de contrôle de l'atlas")
    parser.add_argument("--revue",action="store_true",help="Comparer en gros plan les textiles et les deux rendus PBR")
    parser.add_argument("--mains",action="store_true",help="Vérifier la main ouverte, à mi-course et fermée")
    parser.add_argument("--masque",action="store_true",help="Comparer trois expressions du masque de face")
    parser.add_argument("--eclat",action="store_true",help="Comparer la lumière de proximité sous EEVEE")
    parser.add_argument("--relief",action="store_true",help="Comparer le relief des coutures sous EEVEE")
    parser.add_argument("--encre",action="store_true",help="Comparer la sérigraphie des pièces sous EEVEE")
    parser.add_argument("--integral",action="store_true",help="Vérifier toutes les matrices de toutes les images")
    parser.add_argument("--signature",action="store_true",help="Contrôler la pose de contact du super")
    args = parser.parse_args(sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else [])
    if args.ouvrir:
        exiger(not args.modeles and (args.export or args.apercu or args.revue or args.mains or args.masque or args.eclat or args.relief or args.encre or args.signature),
               "Choisir --ouvrir avec --export, --apercu, --mains, --masque, --eclat, --relief, --encre, --signature ou --revue")
        ouvrir(args.ouvrir.resolve(strict=True))
        nom, *_ = objets()
        dossier=REVUE/nom/"retouche"
        dossier.mkdir(parents=True,exist_ok=True)
        if args.export:
            exporter(dossier,args.normales_surface)
        controles_visuels(dossier,args)
        return
    noms = args.modeles or [p for p in PERSOS if all(f.is_file() for f in source(p))]
    exiger(noms,"Aucune source disponible dans output/mesh et assets")
    for nom in noms:
        exiger(nom in PERSOS,"Personnage inconnu "+nom)
        fabriquer(nom,args)


if __name__=="__main__":
    main()
