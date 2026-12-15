"""FANGSHIFT · Rendre une animation depuis les scènes Blender modifiables.

blender -b --factory-startup --python-exit-code 2 -P art/atelier/blender_prise.py -- --source art/blender/kiba.blend --action entrance
blender -b --factory-startup --python-exit-code 2 -P art/atelier/blender_prise.py -- --serie art/blender --plan affiche
blender -b --factory-startup --python-exit-code 2 -P art/atelier/blender_prise.py -- --serie art/blender --textures art/textures --plan details --fps 60 --hauteur 1080 --echantillons 48

Toutes les interventions de réalisation restent dans les copies en mémoire.
Les images, le rapport et le MP4 vont dans output/blender/prises.
"""
import argparse
import datetime
import hashlib
import json
import math
from pathlib import Path
import shutil
import subprocess
import sys
import uuid

import bpy
from mathutils import Vector

RACINE=Path(__file__).resolve().parents[2]
SORTIE=RACINE/"output"/"blender"/"prises"
CAST={
    "kiba":("07","Le loup blanc","ff3a2f",.965),
    "smog":("93","Le dernier souffle","b9ff79",1.046),
    "echo":("02","La voix pirate","ff6c91",.993),
    "oni": ("88","Le poids du ciel","71edff",1.16),
}
DECOUPAGE=(("portrait",0,96),("masque",96,172),("textile",172,240))


def exiger(condition,message):
    if not condition:
        raise ValueError(message)


def sha(f):
    return hashlib.sha256(f.read_bytes()).hexdigest()


def lire(f):
    exiger(f.is_file() and f.suffix.lower()==".blend","Scène introuvable "+str(f))
    bpy.ops.wm.open_mainfile(filepath=str(f.resolve()),load_ui=False,use_scripts=False)
    sc=bpy.context.scene
    acteurs=[o for o in sc.objects if o.type=="ARMATURE" and o.get("fang_personnage") in CAST]
    exiger(len(acteurs)==1,"Choisir un personnage de l'atelier FANGSHIFT")
    rig=acteurs[0]
    exiger(sc.render.fps==60 and sc.render.fps_base==1.,"La scène doit être animée à 60 images par seconde")
    exiger(sc.camera is not None,"Caméra absente")
    return sc,rig,rig["fang_personnage"]


def habiller(nom,dossier):
    """Raccorder trois plaques 4K à la copie en mémoire en conservant ses UV."""
    chemins={k:dossier/(nom+"-"+k+".png") for k in ("colour","height","surface")}
    plaques={}
    encodage={}
    for role,chemin in chemins.items():
        exiger(chemin.is_file(),"Plaque 4K absente "+str(chemin))
        image=bpy.data.images.load(str(chemin.resolve()),check_existing=False)
        exiger(tuple(image.size)==(4096,4096),"Plaque 4K attendue "+chemin.name)
        image.colorspace_settings.name="sRGB" if role=="colour" else "Non-Color"
        image.name=nom.upper()+" · 4K · "+role
        if role=="surface":
            exiger(image.depth==32,"La carte de surface doit inclure son canal d’éclat")
            image.alpha_mode="CHANNEL_PACKED"
        plaques[role]=image
        encodage[role]={"fichier":chemin.name,"sha256":sha(chemin),"espace":image.colorspace_settings.name,
                        "mode_alpha":image.alpha_mode,"dimensions":list(image.size)}
    cibles=[]
    for mat in bpy.data.materials:
        if not mat.get("fang_nuance"):
            continue
        arbre=mat.node_tree
        def prise(cle):
            correspondances=[n for n in arbre.nodes if n.type=="TEX_IMAGE" and n.image and n.image.get(cle)==nom]
            exiger(len(correspondances)==1,mat.name+" · branche de texture absente ou en double "+cle)
            return correspondances[0]
        pigment=prise("fang_atlas")
        surface=prise("fang_carte_surface")
        hauteurs=[l.to_socket for l in pigment.outputs["Alpha"].links if l.to_node.type=="BUMP"]
        exiger(len(hauteurs)==1 and pigment.inputs["Vector"].is_linked,
               mat.name+" · régénérer le fichier Blender avec les matériaux de relief")
        cibles.append((arbre,pigment,surface,hauteurs[0]))
    exiger(bool(cibles),nom+" · aucun matériau de personnage")
    for arbre,pigment,surface,cible in cibles:
        # Conserver les originaux intégrés si l’artiste enregistre une copie.
        pigment.image.use_fake_user=True
        surface.image.use_fake_user=True
        pigment.image=plaques["colour"]
        surface.image=plaques["surface"]
        hauteur=arbre.nodes.new("ShaderNodeTexImage")
        hauteur.image=plaques["height"]
        hauteur.label="Hauteur 4K · 29 pas/mm"
        hauteur.location=surface.location+Vector((0.,-444.))
        hauteur.interpolation=pigment.interpolation
        hauteur.extension=pigment.extension
        arbre.links.new(pigment.inputs["Vector"].links[0].from_socket,hauteur.inputs["Vector"])
        arbre.links.new(hauteur.outputs["Color"],cible)
        exiger(cible.links[0].from_node==hauteur,"Branche du relief 4K non reliée")
        arbre.nodes.active=pigment
    for ecran in bpy.data.screens:
        for zone in ecran.areas:
            if zone.type=="IMAGE_EDITOR":
                editeur=zone.spaces.active
                if editeur.image and editeur.image.get("fang_atlas")==nom:
                    editeur.image=plaques["colour"]
                elif editeur.image and editeur.image.get("fang_carte_surface")==nom:
                    editeur.image=plaques["surface"]
    print(nom,len(cibles),"matières reliées aux plaques 4K",flush=True)
    return {"plaques":encodage,"materiaux":len(cibles)}


def decrire(sc,rig,options):
    source=options.action
    if options.plage:
        a,b=options.plage
        exiger(sc.frame_start<=a<=b<=sc.frame_end,"Plage hors de la chronologie")
        return a,b,"Chronologie",None
    if not source:
        source="display"
    piste=rig.animation_data
    prises=[p for bande in piste.nla_tracks if not bande.mute for p in bande.strips
            if not p.mute and p.action and p.action.get("fang_mouvement")==source] if piste else []
    exiger(len(prises)==1 and piste.use_nla,"Action NLA absente, muette ou en double · "+source)
    prise=prises[0]
    a,b=math.ceil(prise.frame_start),math.floor(prise.frame_end)
    if options.plan=="affiche" and source=="display":
        # Deux secondes et demie autour du mouvement signature du vestiaire.
        # Si l'artiste a raccourci la bande, utiliser la durée encore disponible.
        a+=min(33+list(CAST).index(rig["fang_personnage"])*11,max(0,b-a-149))
        b=min(b,a+149)
    if options.plan=="details":
        # Le pic d'expression de chaque masque vient dans le premier
        # tiers du gros plan. La suite de l'action se déroule en continu.
        a+={"kiba":0,"smog":11,"echo":18,"oni":33}[rig["fang_personnage"]]
        exiger(b-a+1>=DECOUPAGE[-1][2],"Action de présentation trop courte pour les plans rapprochés")
        b=a+DECOUPAGE[-1][2]-1
    exiger(b>a,"Prise trop courte")
    return a,b,prise.action.name.split(" · ",1)[-1],source


def lineaire(s):
    def canal(k):
        x=int(s[k:k+2],16)/255.
        return x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4
    return tuple(canal(i) for i in (0,2,4))


class Affiche:
    """Géométrie de plateau et titrage vectoriel devant la caméra d'inspection."""
    def __init__(self,sc,rig,nom,titre,debut,fin,numero,total):
        self.sc=sc
        self.rig=rig
        self.nom=nom
        if nom in ("echo","smog"):
            sc.view_settings.exposure=max(sc.view_settings.exposure,-1.23)
        self.debut,self.fin=debut,fin
        self.materiaux={}
        self.polices={}
        self.plan=bpy.data.collections.new("Prise temporaire · Habillage")
        sc.collection.children.link(self.plan)
        self.cam=bpy.data.objects.new("Caméra de la prise",bpy.data.cameras.new("Portrait"))
        self.plan.objects.link(self.cam)
        self.cam.data.type="ORTHO"
        self.cam.data.clip_end=30.
        sc.camera=self.cam
        self.fond=self.groupe("Cyclorama",-11.)
        self.motif=self.groupe("Disque et numéro",-11.)
        self.texte=self.groupe("Titrage",-1.)
        self.lumiere()
        self.graphisme(titre,numero,total)

    def groupe(self,titre,z):
        n=bpy.data.objects.new(titre,None)
        self.plan.objects.link(n)
        n.parent=self.cam
        n.location.z=z
        return n

    def lumiere(self):
        # Un contre-jour coloré souligne le textile et l'épaule extérieure.
        d=bpy.data.lights.new("Contre-jour de la prise","AREA")
        d.energy=183.
        d.color=lineaire(CAST[self.nom][2])
        d.shape="RECTANGLE"
        d.size=1.6
        d.size_y=2.3
        o=bpy.data.objects.new(d.name,d)
        self.plan.objects.link(o)
        o.location=Vector((-1.63,.88,2.1))
        o.rotation_euler=(Vector((0.,0.,1.4))-o.location).to_track_quat("-Z","Y").to_euler()

    def matiere(self,teinte):
        if teinte in self.materiaux:
            return self.materiaux[teinte]
        m=bpy.data.materials.new("Encre · "+teinte)
        if m.node_tree is None:
            m.use_nodes=True
        m.node_tree.nodes.clear()
        e=m.node_tree.nodes.new("ShaderNodeEmission")
        e.inputs[0].default_value=(*lineaire(teinte),1.)
        e.inputs[1].default_value=2.**(-self.sc.view_settings.exposure)
        fin=m.node_tree.nodes.new("ShaderNodeOutputMaterial")
        m.node_tree.links.new(e.outputs[0],fin.inputs["Surface"])
        self.materiaux[teinte]=m
        return m

    def objet(self,donnees,racine,teinte):
        o=bpy.data.objects.new(donnees.name,donnees)
        self.plan.objects.link(o)
        donnees.materials.append(self.matiere(teinte))
        o.parent=racine
        o.visible_shadow=False
        o.visible_diffuse=False
        o.visible_glossy=False
        return o

    def polygones(self,titre,polys,teinte,profondeur=0.,avant=False):
        pts,faces=[],[]
        for poly in polys:
            faces.append(list(range(len(pts),len(pts)+len(poly)))[::-1])
            pts.extend((x-960.,540.-y,profondeur) for x,y in poly)
        g=bpy.data.meshes.new(titre)
        g.from_pydata(pts,[],faces)
        g.update()
        return self.objet(g,self.texte if avant else self.fond,teinte)

    def mot(self,texte,x,y,haut,teinte,profondeur=1.,largeur=None,famille="anton",pente=.16,avant=True):
        if famille not in self.polices:
            poids=400 if famille=="anton" else 700
            nom=famille+"-latin-"+str(poids)+"-normal.woff"
            chemin=RACINE/"node_modules"/"@fontsource"/famille/"files"/nom
            if chemin.is_file():
                self.polices[famille]=bpy.data.fonts.load(str(chemin))
            else:
                print("Police par défaut de Blender. Pour retrouver le titrage d'origine, installer les dépendances du projet.")
                self.polices[famille]=None
        d=bpy.data.curves.new(texte,"FONT")
        d.body=texte
        d.shear=pente
        d.resolution_u=8
        if self.polices[famille]:
            d.font=self.polices[famille]
        o=self.objet(d,self.texte if avant else self.fond,teinte)
        bpy.context.view_layer.update()
        minx,maxx=min(v[0] for v in o.bound_box),max(v[0] for v in o.bound_box)
        miny,maxy=min(v[1] for v in o.bound_box),max(v[1] for v in o.bound_box)
        sy=haut/(maxy-miny)
        sx=largeur/(maxx-minx) if largeur else sy
        o.scale=(sx,sy,1.)
        o.location=(x-960.-sx*minx,540.-y-sy*maxy,profondeur)
        return o

    def graphisme(self,titre,numero,total):
        code,surnom,accent,_=CAST[self.nom]
        papier,blanc,neon,noir="d4d1cb","f5f3ee","e7ff29","15151c"
        def rect(x,y,l,h,biais=0):
            return [(x,y),(x+l,y),(x+l-biais,y+h),(x-biais,y+h)]
        def disque(x,y,r):
            return [(x+r*math.cos(i*math.tau/192),y+r*math.sin(i*math.tau/192)) for i in range(192)]
        def anneau(x,y,r,d,depart=0.,fin=math.tau):
            a=[depart+(fin-depart)*i/192 for i in range(193)]
            return ([(x+r*math.cos(p),y+r*math.sin(p)) for p in a]+
                    [(x+(r-d)*math.cos(p),y+(r-d)*math.sin(p)) for p in reversed(a)])
        def teinte(a,b,k):
            return "".join("%02x"%round(int(a[j:j+2],16)*(1-k)+int(b[j:j+2],16)*k) for j in (0,2,4))
        self.polygones("Papier",[rect(-60,-60,2040,1200)],papier)
        self.polygones("Trame",[rect(x,-32,1,1180,290) for x in range(390,2270,15)],"c7c4c0",1)
        self.polygones("Disque",[disque(1373,522,467)],accent,3)
        self.polygones("Cercles",[anneau(1373,522,484,3,.04,5.87),
                                 anneau(1373,522,499,2,1.2,3.54)],teinte(accent,noir,.31),4)
        self.polygones("Encoches",[
            [(1373+r*math.cos(a),522+r*math.sin(a))
             for a,r in [(t,473),(t+.0047,473),(t+.0047,495),(t,495)]]
            for t in (math.tau*i/96 for i in range(96)) if t<.24 or t>4.65 or 2.8<t<3.51],
            teinte(noir,papier,.32),5)
        self.mot(code,790,146,737,teinte(accent,papier,.55),7,1040,avant=False)
        for objet in tuple(self.fond.children):
            objet.parent=self.motif
        self.polygones("Aplat",[[(-30,-30),(952,-30),(592,1120),(-30,1120)]],noir,10)
        self.polygones("Biais",[rect(964,-10,11,460,144),rect(653,974,8,172,54)],noir,11)
        self.polygones("Empreinte",[
            rect(1660+i*54,-6,32,55,18) for i in range(6)],noir,12)
        self.polygones("Bandeau",[rect(928,58,8,241,75)],accent,11)
        self.polygones("Tissage d'ombre",[rect(x,-2,31,241,146) for x in range(-65,268,42)],"212129",12)
        self.polygones("Pli",[rect(0,230,450,1),rect(65,854,384,1)],"45454c",12)
        self.polygones("Fond de titre",[rect(121,675,433,70,12)],accent,1,True)
        self.mot(self.nom.upper(),89,367,262,blanc,4,577)
        self.mot(surnom.upper(),140,688,42,noir,4,377,"barlow-condensed",.13)
        self.mot("FANGSHIFT",183,96,44,blanc,3,226)
        def logo(pts):
            return [(94.+x*.527,83.+y*.527) for x,y in pts]
        self.polygones("Signe",[logo([(11,18),(42,36),(83,36),(117,18),(101,78),(79,99),
                                       (84,78),(64,112),(44,78),(49,99),(27,78)])],neon,3,True)
        self.polygones("Signe intérieur",[logo([(26,41),(59,59),(64,80),(70,59),(102,41),
                                                (96,65),(74,75),(64,94),(54,75),(32,65)])],noir,4,True)
        self.mot("BLENDER",110,925,23,"acadb9",4,114,"barlow-condensed",0.)
        self.polygones("Séparation",[rect(244,925,3,24,7)],accent,4,True)
        self.mot(titre.upper(),262,925,23,blanc,4,None,"barlow-condensed",0.)
        if total>1:
            self.polygones("Série",[rect(109+i*38,972,29,8,3) for i in range(total)],"55555e",4,True)
            self.polygones("Rang",[rect(109+numero*38,972,29,8,3)],accent,5,True)

    def reglette(self):
        source=bpy.data.lights.new("Fenêtre de réflexion","AREA")
        source.shape="RECTANGLE"
        source.size=.22
        source.size_y=1.38
        source.color=(.92,.963,1.)
        self.banque=bpy.data.objects.new(source.name,source)
        self.plan.objects.link(self.banque)

    def rapprocher(self,age):
        # Le second plan vise les optiques, à leur vraie profondeur dans le
        # masque. Le troisième suit la ligne du bras qui porte l'insigne.
        os=self.rig.pose.bones
        monde=self.rig.matrix_world
        def lisser(t):
            return t*(.55+.45*t*(3.-2.*t))
        if age<DECOUPAGE[2][1]:
            _,debut,fin=DECOUPAGE[1]
            t=lisser((age-debut)/(fin-debut-1))
            a,b,hauteur,profondeur,niveau,cote={
                "kiba":(-9.,28.,.396,.134,1.602,-1.),
                "smog":(49.,13.,.428,.129,1.650,1.),
                "echo":(8.,34.,.391,.132,1.689,-1.),
                "oni":(45.,9.,.488,.173,1.679,1.),
            }[self.nom]
            tete=monde@os["head"].matrix@os["head"].bone.matrix_local.inverted()
            cible=tete@Vector((0.,-profondeur,niveau))
            inclinaison=(-.048-.122*t) if self.nom=="echo" else (.036-.155*t)
            h=hauteur*(1.-.171*t)
            dx=cote*(.073-.095*t)
            dy=.102-.035*t
            intensite={"kiba":13.,"oni":17.}.get(self.nom,28.)
        else:
            _,debut,fin=DECOUPAGE[2]
            t=lisser((age-debut)/(fin-debut-1))
            a,b,h,cote,p,q={
                "kiba":(83.,48.,.464,1.,.36,.69),
                "smog":(-35.,-4.,.565,-1.,.97,.59),
                "echo":(73.,38.,.562,1.,.77,.49),
                "oni":(58.,16.,.595,1.,.48,.06),
            }[self.nom]
            main="_L" if cote>0. else "_R"
            origine=monde@os["shoulder"+main].head
            coude=monde@os["elbow"+main].head
            cible=origine.lerp(coude,p+(q-p)*t)
            inclinaison=.125-.088*t
            h*=1.+.117*t
            dx=cote*(.048+.112*t)
            dy=.028+.016*t
            intensite={"kiba":3.9,"oni":23.}.get(self.nom,36.)
            if self.nom=="oni":
                h+=.24*t
                cible=cible.lerp(monde@os["head"].head,.63*t)
                dx*=1.-.84*t
                dy=.043-.008*t
        angle=math.radians(a+(b-a)*t)
        droite=Vector((math.cos(angle),math.sin(angle),0.))
        axe=Vector((math.sin(angle),-math.cos(angle),inclinaison)).normalized()
        haut=droite.cross(-axe).normalized()
        largeur=h*16/9
        centre=cible-droite*(largeur*dx)-haut*(h*dy)
        # Une réflexion verticale se déplace avec la caméra, en conservant
        # une incidence rasante pour révéler les reliefs du vêtement.
        rayon=droite*(cote*(.95-.28*t))+axe*(.227+.33*t)+haut*.49
        self.banque.location=cible+rayon
        self.banque.rotation_euler=(-rayon).to_track_quat("-Z","Y").to_euler()
        self.banque.data.energy=intensite
        return centre,axe,largeur

    def animer(self,details=False):
        # Cadrage en coordonnées du personnage. Le visage garde un peu de
        # liberté dans le plan au lieu de coller rigoureusement à l'optique.
        poses=[]
        for i in range(self.debut,self.fin+1,self.sc.frame_step):
            self.sc.frame_set(i)
            poses.append((i,self.rig.matrix_world @ self.rig.pose.bones["head"].head))
        if details:
            self.reglette()
        angles={"kiba":(27.,-5.),"smog":(-19.,12.),"echo":(29.,-2.),"oni":(-6.,21.)}
        a,b=angles[self.nom]
        for j,(i,position) in enumerate(poses):
            age=i-self.debut
            t=min(1.,age/(DECOUPAGE[0][2]-1 if details else max(self.fin-self.debut,1)))
            u=.45*t+.55*t*t*(3.-2*t)
            rayon=CAST[self.nom][3]
            # Dégager à droite le poing levé de Kiba, à gauche la manche
            # d'Echo. Les épaules de Smog et d'Oni s'ouvrent en reculant.
            if self.nom=="kiba":
                h,decalage=rayon*(1.15-.233*u),.19-.022*u
            elif self.nom=="echo":
                h,decalage=rayon*(1.15-.300*u),.19+.011*u
            else:
                h,decalage=rayon*(.797+.397*u),.19
            largeur=h*16/9
            theme=math.radians(a+(b-a)*u)
            droite=Vector((math.cos(theme),math.sin(theme),0.))
            axe=Vector((math.sin(theme),-math.cos(theme),.048+.025*math.cos(t*math.pi)))
            haut=droite.cross(-axe).normalized()
            lissage=poses[max(0,j-4):j+5]
            centre=sum((p for _,p in lissage),Vector())/len(lissage)
            centre=position.lerp(centre,.63)-droite*largeur*decalage-haut*h*.139
            macro=details and age>=DECOUPAGE[1][1]
            if details:
                if macro:
                    self.sc.frame_set(i)
                    centre,axe,largeur=self.rapprocher(age)
                else:
                    self.banque.data.energy=0.
                for cle in ("location","rotation_euler"):
                    self.banque.keyframe_insert(data_path=cle,frame=i)
                self.banque.data.keyframe_insert(data_path="energy",frame=i)
                # La typographie quitte le plateau aux coupes. Le disque
                # coloré passe derrière le sujet à taille de gros plan.
                self.texte.location.z=1. if macro else -1.
                self.fond.location.z=1. if macro else -11.
                self.motif.location.x=-.342*largeur if macro else 0.
                for groupe in (self.fond,self.motif,self.texte):
                    groupe.keyframe_insert(data_path="location",frame=i)
            self.cam.location=centre+axe*5.
            self.cam.rotation_euler=(-axe).to_track_quat("-Z","Y").to_euler()
            self.cam.data.ortho_scale=largeur
            for prop in ("location","rotation_euler"):
                self.cam.keyframe_insert(data_path=prop,frame=i)
            self.cam.data.keyframe_insert(data_path="ortho_scale",frame=i)
            for groupe in (self.fond,self.motif,self.texte):
                facteur=1.60 if macro and groupe==self.motif else 1.
                groupe.scale=(facteur*largeur/1920.,)*3
                groupe.keyframe_insert(data_path="scale",frame=i)


def reprendre(options,rep,numero,nom,empreinte,textures,suite,largeur,action,titre):
    """Reprendre les PNG explicitement conservés d'une série précédente."""
    precedent=json.loads((options.reprendre/"rapport.json").read_text(encoding="utf-8"))
    exiger(all(precedent[k]==getattr(options,k) for k in ("plan","fps","hauteur","apercu","echantillons")),
           "Format de prise antérieur différent")
    exiger(precedent["blender"]==bpy.app.version_string and len(precedent["prises"])==len(CAST),
           "Utiliser une série complète des quatre combattants de la même version de Blender")
    prise=precedent["prises"][numero]
    exiger(prise["personnage"]==nom and prise["sha256"]==empreinte and prise.get("textures_4k")==textures,
           nom+" · la scène ou ses textures ont changé")
    exiger(prise["chronologie"]==suite and prise["largeur"]==largeur and prise["action"]==action and
           prise["titre"]==titre and len(prise["empreintes_png"])==len(suite),nom+" · le mouvement a changé")
    vues=[]
    for i,identifiant in zip(suite,prise["empreintes_png"]):
        vue=rep/("vue-"+str(i).zfill(4)+".png")
        shutil.copyfile(options.reprendre/rep.name/vue.name,vue)
        exiger(sha(vue)==identifiant,nom+" · image modifiée "+vue.name)
        vues.append(vue)
    print(nom,len(vues),"images vérifiées et conservées",flush=True)
    return vues,{**prise,"reprise":options.reprendre.name}


def sequence(fichier,emplacement,options,numero,total):
    empreinte=sha(fichier)
    sc,rig,nom=lire(fichier)
    textures=habiller(nom,options.textures) if options.textures else None
    debut,fin,titre,action=decrire(sc,rig,options)
    rep=emplacement/(str(numero+1).zfill(2)+"-"+nom)
    rep.mkdir()
    rendu=sc.render
    rendu.engine="BLENDER_EEVEE"
    ratio=16/9 if options.plan in ("affiche","details") else (
        rendu.resolution_x*rendu.pixel_aspect_x/(rendu.resolution_y*rendu.pixel_aspect_y))
    largeur=2*round(options.hauteur*ratio*.5)
    if hasattr(options,"largeur"):
        exiger(largeur==options.largeur,"Les scènes ont des formats différents. Les exporter séparément.")
    options.largeur=largeur
    rendu.resolution_percentage=100
    rendu.resolution_x,rendu.resolution_y=largeur,options.hauteur
    rendu.pixel_aspect_x=rendu.pixel_aspect_y=1.
    rendu.use_persistent_data=True
    rendu.use_file_extension=True
    rendu.image_settings.file_format="PNG"
    rendu.image_settings.color_mode="RGB"
    rendu.image_settings.color_depth="8"
    rendu.image_settings.compression=29
    rendu.film_transparent=False
    rendu.use_sequencer=False
    rendu.filepath=str(rep/"vue-####")
    sc.eevee.taa_render_samples=options.echantillons
    sc.eevee.shadow_ray_count=4 if options.plan=="details" else 2
    sc.eevee.shadow_pool_size='256'
    sc.frame_step=60//options.fps
    sc.frame_start=debut
    sc.frame_end=fin
    sc.use_preview_range=False
    conserver=nom in options.conserver
    if options.plan in ("affiche","details") and not conserver:
        Affiche(sc,rig,nom,titre,debut,fin,numero,total).animer(options.plan=="details")
    suite=list(range(debut,fin+1,sc.frame_step))
    if options.apercu and len(suite)>3:
        # Une seule passe par personnage, avec plusieurs vues de chaque plan.
        nombre=15 if options.plan=="details" else 3
        sc.frame_step*=max(1,(len(suite)-1)//(nombre-1))
        suite=list(range(debut,fin+1,sc.frame_step))[:nombre]
        sc.frame_end=suite[-1]
    if conserver:
        return reprendre(options,rep,numero,nom,empreinte,textures,suite,largeur,action,titre)
    sc.frame_set(debut)
    bpy.context.view_layer.update()
    mat=[o for o in sc.objects if "fang_module" in o]
    images=[i.name for i in bpy.data.images if i.packed_file]
    print(nom,len(suite),"images •",len(mat),"pièces •",titre,flush=True)
    bpy.ops.render.render(animation=True)
    vues=[rep/("vue-"+str(i).zfill(4)+".png") for i in suite]
    exiger(all(x.is_file() and x.stat().st_size>10000 for x in vues),nom+" · rendu incomplet")
    cles=[sha(x) for x in vues]
    exiger(empreinte==sha(fichier),nom+" · la scène a changé pendant le rendu")
    extrait={
        "fichier":fichier.name,"sha256":empreinte,"personnage":nom,"titre":titre,"action":action,
        "modules":len(mat),"articulations":len(rig.pose.bones),"textures":images,
        "chronologie":suite,"empreintes_png":cles,"camera":sc.camera.name,"largeur":largeur
    }
    if options.plan=="details":
        extrait["plans"]=[{"cadre":titre,"debut":debut+i,"fin":debut+j-1} for titre,i,j in DECOUPAGE]
    if textures:
        for info in textures["plaques"].values():
            exiger(sha(options.textures/info["fichier"])==info["sha256"],
                   "Une plaque de texture a changé pendant le rendu")
        extrait["textures_4k"]=textures
    return vues,extrait


def film(vues,dossier,options):
    executable=shutil.which("ffmpeg")
    if executable is None:
        print("FFmpeg absent. Les PNG de la séquence sont disponibles dans",dossier)
        return None
    sortie=dossier/"Fangshift-Studio.mp4"
    args=[executable,"-hide_banner","-v","error","-n","-f","image2pipe","-framerate",str(options.fps),
          "-vcodec","png","-i","pipe:0","-an","-vf","scale=out_color_matrix=bt709:out_range=tv,format=yuv420p",
          "-colorspace","bt709","-color_trc","bt709","-color_primaries","bt709",
          "-c:v","libx264","-preset","medium","-crf","15","-threads","4","-movflags","+faststart",str(sortie)]
    with subprocess.Popen(args,stdin=subprocess.PIPE) as p:
        for fichier in vues:
            p.stdin.write(fichier.read_bytes())
        p.stdin.close()
        exiger(p.wait()==0,"Erreur d'encodage du MP4")
    sonde=shutil.which("ffprobe")
    if sonde:
        flux=json.loads(subprocess.check_output([sonde,"-v","error","-select_streams","v:0","-of","json",
                         "-show_entries","stream=nb_frames,width,height",str(sortie)]))["streams"][0]
        exiger(int(flux["nb_frames"])==len(vues) and flux["height"]==options.hauteur and
               flux["width"]==options.largeur,"Dimensions ou nombre d'images incorrects")
    return {"fichier":sortie.name,"sha256":sha(sortie),"images":len(vues),"duree_s":len(vues)/options.fps}


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    groupe=parser.add_mutually_exclusive_group()
    groupe.add_argument("--source",type=Path,help="Copie Blender d'un seul combattant")
    groupe.add_argument("--serie",type=Path,help="Dossier contenant les quatre fichiers Blender")
    geste=parser.add_mutually_exclusive_group()
    geste.add_argument("--action",help="Clé de la bande NLA, par exemple display, entrance, super ou win")
    geste.add_argument("--plage",nargs=2,type=int,help="Première et dernière images de la chronologie")
    parser.add_argument("--plan",choices=("scene","affiche","details"),default="scene",
                        help="Caméra d'origine, affiche ou trois plans sur l'action de présentation")
    parser.add_argument("--textures",type=Path,help="Dossier des plaques PNG couleur, hauteur et surface en 4K")
    parser.add_argument("--reprendre",type=Path,help="Dossier de la série précédente dont certains plans restent inchangés")
    parser.add_argument("--conserver",choices=CAST,nargs="+",default=[],help="Plans à conserver à l’identique avec --reprendre")
    parser.add_argument("--fps",choices=(15,20,30,60),default=30,type=int)
    parser.add_argument("--hauteur",choices=(360,540,720,1080,1440,2160),default=720,type=int)
    parser.add_argument("--echantillons",choices=(4,8,12,16,24,32,48,64),default=24,type=int)
    parser.add_argument("--apercu",action="store_true",help="Trois PNG par prise, quinze avec --plan details")
    parser.add_argument("--png",action="store_true",help="Conserver uniquement les PNG")
    opts=parser.parse_args(sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else [])
    exiger(opts.plan!="details" or (opts.action in (None,"display") and not opts.plage),
           "Le plan details utilise l'action de présentation complète")
    exiger(bool(opts.reprendre)==bool(opts.conserver) and not (opts.reprendre and opts.source),
           "Combiner --reprendre et --conserver sur une série de quatre personnages")
    chemin=opts.serie or RACINE/"art"/"blender"
    fichiers=[opts.source] if opts.source else [chemin/(nom+".blend") for nom in CAST]
    for f in fichiers:
        exiger(f.is_file(),"Fichier absent "+str(f))
    identifiant=datetime.datetime.now().strftime("%Y%m%d-%H%M%S")+"-"+uuid.uuid4().hex[:6]
    dossier=SORTIE/identifiant
    dossier.mkdir(parents=True)
    print("Répertoire de la prise",dossier,flush=True)
    donnees={"blender":bpy.app.version_string,"plan":opts.plan,"fps":opts.fps,"hauteur":opts.hauteur,
             "apercu":opts.apercu,"echantillons":opts.echantillons,"prises":[]}
    prises={}
    # Filmer d'abord les nouveaux plans. Les plans conservés reprennent
    # ensuite leur rang d'origine dans le rapport et à l'encodage.
    ordre=sorted(enumerate(fichiers),key=lambda pair:pair[1].stem in opts.conserver)
    for i,f in ordre:
        prises[i]=sequence(f,dossier,opts,i,len(fichiers))
        donnees["prises"]=[prises[k][1] for k in sorted(prises)]
        (dossier/"rapport.json").write_text(json.dumps(donnees,ensure_ascii=False,indent=2),encoding="utf-8")
    images=[vue for k in sorted(prises) for vue in prises[k][0]]
    if not opts.png and not opts.apercu:
        donnees["film"]=film(images,dossier,opts)
        (dossier/"rapport.json").write_text(json.dumps(donnees,ensure_ascii=False,indent=2),encoding="utf-8")
    print("Prise terminée",len(images),"images ·",dossier)


if __name__=="__main__":
    main()
