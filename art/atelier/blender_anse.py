"""Anse d'Echo, section 12. Le graphe conserve la longueur d'arc et la
section elliptique entre les deux attaches, y compris dans une pose libre.
La mesure indépendante se fait dans le repère Blender, en mètres, Z en haut.
"""
import math
import numpy as np


ZONE=12
CODE="fang_anse"
DEMI=.41003
HAUT=(0.,0.,1.)


def inscrire(atelier,objet,mouvement):
    code=mouvement[:,3:6]
    atelier.exiger(np.all(mouvement[:,6]==ZONE) and len(code)%7==0,objet.name+" · anse incomplète")
    anneaux=code.reshape(-1,7,3)
    atelier.exiger(np.all(anneaux[:,:,2]==(0,1,2,3,-2,-1,0)) and
                   np.all(anneaux[:,:,:2]==anneaux[:,:1,:2]),objet.name+" · anneaux incorrects")
    atelier.attribut(objet.data,CODE,"FLOAT_VECTOR","vector",code/127.)


def extraire(atelier,mesh):
    code=np.rint(atelier.obtenir_attr(mesh,CODE,"vector",3)*127)
    atelier.exiger(np.all(np.abs(code)<=127),mesh.name+" · profil de la dragonne hors plage")
    return code.astype(np.int8)


def graphe(g,ancres,guides,echelle_jeu):
    m,v=g.scalaire,g.vecteur
    def plus(x,y): return m("ADD",x,y)
    def moins(x,y): return m("SUBTRACT",x,y)
    def fois(x,y): return m("MULTIPLY",x,y)
    def div(x,y): return m("DIVIDE",x,y)
    def somme(x,y): return v("ADD",x,y)
    def delta(x,y): return v("SUBTRACT",x,y)
    def produit(x,y): return v("SCALE",x,y)
    def dot(x,y): return v("DOT_PRODUCT",x,y)
    def rejet(x,y): return v("NORMALIZE",delta(x,produit(y,dot(x,y))))
    def point(mat,i):
        n=g.ajout("FunctionNodeTransformPoint",guides[i-1 if i in (7,13) else 0].name)
        return g.raccorder(n,{0:ancres[i],1:mat}).outputs[0]

    base=g.matrice(guides[0])
    x,y,z=[g.transformer(base,axe,True) for axe in ((1.,0.,0.),HAUT,(0.,-1.,0.))]
    def attache(i):
        hanche=point(base,i)
        genou=point(g.matrice(guides[i]),i+1)
        return somme(hanche,produit(delta(genou,hanche),.265))
    a,b=attache(12),attache(6)
    centre=delta(produit(somme(a,b),.5),somme(produit(y,.022),produit(z,.009)))
    largeur=somme(produit(delta(a,b),.5),produit(x,.008))
    rayon=m("MAXIMUM",.001,v("LENGTH",largeur),titre="Rayon de la boucle")
    droit=m("MAXIMUM",0.,moins(DEMI,fois(math.pi/2,rayon)),titre="Réserve de chaque brin")
    axe=produit(largeur,div(1.,rayon))
    # Les poses Blender incluent le saut. Le jeu ajoute cette hauteur
    # au personnage après le calcul de la dragonne.
    hauteur=moins(dot(centre,HAUT),div(g.valeur("fang_altitude"),echelle_jeu))
    pente=plus(.2,fois(.72,moins(1.,g.courbe(.28,.64,hauteur,"Inclinaison près du sol"))))
    ondulation=fois(.037,m("SINE",fois(4.,g.valeur("fang_temps"))))
    vent=plus(fois(.109,g.valeur("fang_vent")),ondulation)
    force=delta(g.xyz(fois(-1.,vent),0.,-.8),somme(produit(y,pente),produit(z,.515)))
    bas=rejet(force,axe)
    haut=rejet(HAUT,axe)
    marge=m("MAXIMUM",0.,moins(moins(hauteur,.028),fois(rayon,m("ABSOLUTE",dot(axe,HAUT)))))
    course=m("MAXIMUM",.001,fois(plus(droit,rayon),dot(haut,HAUT)))
    limite=div(marge,course)
    angle_sol=fois(-1.,dot(bas,haut))
    repli=somme(bas,produit(haut,angle_sol))
    facteur=m("SQRT",m("MAXIMUM",0.,moins(1.,fois(limite,limite))))
    repli=produit(repli,div(facteur,m("MAXIMUM",.001,v("LENGTH",repli))))
    cible=delta(repli,produit(haut,limite))
    pivot=g.ajout("GeometryNodeSwitch","Pivoter au contact du sol")
    pivot.input_type="VECTOR"
    bas=g.raccorder(pivot,{0:m("GREATER_THAN",angle_sol,limite),1:bas,2:cible}).outputs[0]

    entree=g.ajout("GeometryNodeInputNamedAttribute","Abscisse et angle du fil")
    entree.data_type="FLOAT_VECTOR"
    u,w,k=g.decomposer(g.raccorder(entree,{0:CODE}).outputs[0])
    arc=fois(DEMI,plus(u,div(w,127.)))
    angle=m("MINIMUM",math.pi/2,m("MAXIMUM",-math.pi/2,div(arc,rayon)))
    s,c=m("SINE",angle),m("COSINE",angle)
    brin=m("MAXIMUM",0.,moins(m("ABSOLUTE",arc),fois(math.pi/2,rayon)))
    hauteur=moins(plus(droit,fois(rayon,c)),brin)
    anse=somme(delta(centre,produit(axe,fois(rayon,s))),produit(bas,hauteur))
    phi=fois(k,127.*math.pi/3.)
    u=produit(delta(produit(axe,s),produit(bas,c)),m("COSINE",phi))
    v2=produit(v("CROSS_PRODUCT",bas,axe),m("SINE",phi))
    coord=somme(anse,somme(produit(u,.00585),produit(v2,.009)))
    normale=v("NORMALIZE",somme(produit(u,.009/.00585),v2))
    poser=g.ajout("GeometryNodeSetPosition","Section elliptique")
    pose=g.raccorder(poser,{0:g.entree,2:coord}).outputs[0]
    lisser=g.ajout("GeometryNodeSetMeshNormal","Éclairage autour du fil")
    lisser.mode="FREE"
    lisser.domain="CORNER"
    pose=g.raccorder(lisser,{0:pose,1:normale}).outputs[0]
    actif=g.ajout("GeometryNodeSwitch","Patron ou animation")
    actif.input_type="GEOMETRY"
    g.raccorder(actif,{0:m("GREATER_THAN",g.valeur("fang_tissu"),.5),1:g.entree,2:pose})
    return g.fermer(actif.outputs[0])


def controle(ancres,matrices,code,temps,altitude,vent):
    """Référence numérique, indépendante des nœuds, à partir de la pose des os."""
    def unitaire(x): return x/max(1e-12,np.linalg.norm(x))
    def attache(i):
        racine=matrices[0,:3,:3]@ancres[i]+matrices[0,:3,3]
        genou=matrices[i,:3,:3]@ancres[i+1]+matrices[i,:3,3]
        return .735*racine+.265*genou
    x,z,y=matrices[0,:3,:3].T
    gauche=attache(12)+.008*x-.022*y+.009*z
    droite=attache(6)-.008*x-.022*y+.009*z
    axe=gauche-droite
    centre=(gauche+droite)/2
    r=max(.001,np.linalg.norm(axe)/2)
    axe=axe/(2*r)
    droit=max(0.,DEMI-math.pi*r/2)
    niveau=centre[2]-altitude
    u=np.clip((niveau-.28)/.36,0.,1.)
    biais=.2+.72*(1.-u*u*(3.-2.*u))
    force=np.array((-.109*vent-.037*math.sin(4.*temps),0.,-.8))-biais*y+.515*z
    bas=unitaire(force-axe*np.dot(force,axe))
    haut=unitaire(HAUT-axe*axe[2])
    limite=max(0.,niveau-.028-r*abs(axe[2]))/max(.001,(droit+r)*haut[2])
    cosinus=-np.dot(bas,haut)
    if cosinus>limite:
        cote=bas+haut*cosinus
        bas=cote*(math.sqrt(max(0.,1.-limite**2))/max(.001,np.linalg.norm(cote)))-limite*haut
    code=code.astype(float)
    abscisse=DEMI*(code[:,0:1]+code[:,1:2]/127.)
    phi=code[:,2:3]*127.*math.pi/3
    arc=np.clip(abscisse/r,-math.pi/2,math.pi/2)
    chutes=droit+r*np.cos(arc)-np.maximum(np.abs(abscisse)-math.pi*r/2,0.)
    centres=centre-r*np.sin(arc)*axe+chutes*bas
    u=(np.sin(arc)*axe-np.cos(arc)*bas)*np.cos(phi)
    v=np.cross(bas,axe)*np.sin(phi)
    position=centres+.00585*u+.009*v
    normales=(.009/.00585)*u+v
    return position,normales/np.linalg.norm(normales,axis=1,keepdims=True)


def comparer(atelier,objet,matrices,rig):
    ancres=np.array([rig.data.bones[n].head_local[:] for n in atelier.NOMS])
    code=atelier.obtenir_attr(objet.data,CODE,"vector",3)
    return controle(ancres,matrices,code,rig["fang_temps"],rig["fang_altitude"]/atelier.ECHELLE_JEU,rig["fang_vent"])


def troncons(points):
    anneaux=points.reshape((-1,7,3))
    centres=anneaux[:,:6].mean(1)
    return np.linalg.norm(np.diff(centres,axis=0),axis=-1)


def mesurer(atelier,objet,rig,matrices,deps):
    position,normales=comparer(atelier,objet,matrices,rig)
    mesh=objet.evaluated_get(deps).data
    reels=atelier.lire_attribut(mesh.vertices,"co").astype(float)
    coins=atelier.lire_attribut(mesh.loops,"vertex_index",1,np.int32)
    direction=atelier.unite(atelier.lire_attribut(mesh.corner_normals,"vector").astype(float))
    angle=float(np.rad2deg(np.arccos(np.clip(np.sum(normales[coins]*direction,axis=1),-1.,1.))).max())
    ecart=float(np.linalg.norm(position-reels,axis=1).max())
    pas=troncons(reels)
    rapport=pas/troncons(atelier.lire_attribut(objet.data.vertices,"co").astype(float))
    avant=reels.reshape(-1,7,3)
    couture=float(np.linalg.norm(avant[:,0]-avant[:,-1],axis=1).max())
    atelier.exiger(ecart<.000025 and angle<.01 and couture<.000001,
                   f"Dragonne · écart {ecart} m, normale {angle}°, couture {couture} m")
    return (ecart,angle,float(pas.sum()),float(rapport.min()),float(rapport.max()),float(reels[:,2].min()))


def bilan(mesures):
    ecart,angle,longueur,compression,extension,sol=np.array(mesures).T
    return {"images":len(mesures),"ecart_max_m":float(ecart.max()),"angle_max_deg":float(angle.max()),
            "longueur_min_m":float(longueur.min()),"longueur_max_m":float(longueur.max()),
            "rapport_min":float(compression.min()),"rapport_max":float(extension.max()),
            "marge_min_m":float(sol.min())}


def comparer_webgl():
    """Relire les sorties binaires de tools/controle-dragonne.mjs --detail."""
    import sys
    from pathlib import Path
    import bpy
    sys.path.insert(0,str(Path(__file__).resolve().parent))
    import blender_studio as atelier
    qa=atelier.PATRONS/"output"/"qa"
    atelier.ouvrir(atelier.SORTIE/"echo.blend")
    nom,_,modules,_=atelier.objets()
    objet,=[o for o in modules if o.get("fang_drape")==ZONE]
    nombre=len(objet.data.vertices)
    sequences=atelier.prises(nom)[1]
    total=sum(s["fin"]+1-s["debut"] for s in sequences)
    gpu=np.fromfile(qa/"dragonne.bin","<f4").reshape((total,nombre,6)).astype(float)
    ecarts,angles=[],[]
    for prise in sequences:
        for f in range(prise["debut"],prise["fin"]+1):
            bpy.context.scene.frame_set(f)
            mesh=objet.evaluated_get(bpy.context.evaluated_depsgraph_get()).data
            positions=atelier.vers_jeu(atelier.lire_attribut(mesh.vertices,"co"))
            coins=atelier.lire_attribut(mesh.loops,"vertex_index",1,np.int32)
            normales=atelier.vers_jeu(atelier.lire_attribut(mesh.corner_normals,"vector"))
            reference=gpu[len(ecarts)]
            ecarts.append(np.linalg.norm(positions-reference[:,:3],axis=1))
            c=np.sum(atelier.unite(normales)*atelier.unite(reference[coins,3:]),axis=1)
            angles.append(np.rad2deg(np.arccos(np.clip(c,-1.,1.))))
    rapport={"poses":total,"sommets_par_pose":nombre,"mesures":total*nombre,
             "ecart_max_um":float(np.max(ecarts)*1.e6),"ecart_p99_um":float(np.percentile(ecarts,99)*1.e6),
             "angle_max_deg":float(np.max(angles)),"angle_p99_deg":float(np.percentile(angles,99))}
    atelier.ecrire_json(qa/"dragonne-concordance.json",rapport)
    print(nom,rapport)
    atelier.exiger(rapport["ecart_max_um"]<25. and rapport["angle_max_deg"]<.01,
                   "La dragonne ne correspond plus à la sortie du shader")


if __name__=="__main__":
    comparer_webgl()
