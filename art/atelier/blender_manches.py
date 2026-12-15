"""FANGSHIFT · Correctifs de coudes après la déformation d'armature.

Chaque pièce conserve ses déplacements en mètres et les écarts de normale,
dans les axes du patron Blender. Le graphe suit les guides des trois os du
bras, sans indices d'action ni dépendance envers Python après construction.
"""
import gzip
import math
import struct
import numpy as np

CLE="fang_manches"
BRAS="fang_bras_manche"
ACTIF="fang_zone_manche"
META="fang_profil_manche"
ENTETE=struct.Struct("<4I2f")


def profil(ligne,normale=False):
    return ("fang_normale_coude_" if normale else "fang_coude_")+f"{ligne:02d}"


def crc(fichier):
    with fichier.open("rb") as f:
        f.seek(-8,2)
        return struct.unpack("<I",f.read(4))[0]


def lire(a,nom,nb):
    source=a.ATLAS/(nom+".sleeve")
    b=gzip.decompress(source.read_bytes())
    version,empreinte,n,cles,pas,limite=ENTETE.unpack_from(b)
    a.exiger(version==1 and 0<n<=2048 and 2<=cles<=128 and
             math.isfinite(pas) and pas>0 and 0<limite<=math.pi,nom+" · format des manches")
    a.exiger(empreinte==crc(a.ATLAS/(nom+".mesh")),nom+" · les manches ne correspondent plus au maillage")
    a.exiger(len(b)==ENTETE.size+2*n+6*n*cles,nom+" · taille des manches")
    ids=np.frombuffer(b,"<u2",n,ENTETE.size).astype(np.int32)
    a.exiger(ids[-1]<nb and np.all(np.diff(ids)>0),nom+" · ordre des sommets de manche")
    signaux=np.frombuffer(b,"u1",offset=ENTETE.size+2*n).reshape(2,cles,n,3).astype(float)-128.
    signaux[0]*=pas*.001
    signaux[1]/=56.
    return ids,a.vers_blender(signaux),cles,pas,limite


def graphe(a,g,bras,ancres,guides,cles,limite):
    """Le pli doit suivre le bras seul, même lorsque le sommet suit deux os."""
    m,v=g.scalaire,g.vecteur
    def attr(nom,titre,vecteur=True):
        n=g.ajout("GeometryNodeInputNamedAttribute",titre)
        n.data_type="FLOAT_VECTOR" if vecteur else "FLOAT"
        return g.raccorder(n,{0:nom}).outputs[0]
    def somme(termes):
        # Arbre équilibré pour faciliter la lecture du graphe dans l'éditeur.
        while len(termes)>1:
            termes=[v("ADD",termes[i],termes[i+1]) if i+1<len(termes) else termes[i]
                    for i in range(0,len(termes),2)]
        return termes[0]
    def echelle(x,y):return v("SCALE",x,y)
    def ecart(x,y):return v("SUBTRACT",x,y)
    joints=(bras,bras+1,bras+2)
    matrices={i:g.matrice(guides[i]) for i in (*joints,1)}
    epaule,coude,poignet=[g.transformer(matrices[i],ancres[i]) for i in joints]
    haut,bas=ecart(coude,epaule),ecart(poignet,coude)
    sinus=v("LENGTH",v("CROSS_PRODUCT",haut,bas))
    cosinus=v("DOT_PRODUCT",haut,bas)
    angle=m("ARCTAN2",sinus,cosinus,"Flexion du coude")
    phase=m("MINIMUM",m("MULTIPLY",angle,(cles-1)/limite),float(cles-1),"Dernier profil")
    gain=g.valeur(CLE)
    # Les guides au repos restent à leur position anatomique. Une légère
    # flexion naturelle du patron ne doit pas activer le pli en vue Repos.
    d=[v("LENGTH",ecart(p,ancres[i]*a.ECHELLE_JEU)) for i,p in zip(joints,(epaule,coude,poignet))]
    porte=m("GREATER_THAN",m("ADD",m("ADD",d[0],d[1]),d[2]),.00001,"Hors patron")
    actif=m("MULTIPLY",porte,m("GREATER_THAN",gain,.00001))
    coefficients=[]
    for i in range(cles):
        distance=m("ABSOLUTE",m("SUBTRACT",phase,float(i)))
        coefficients.append(m("MAXIMUM",0.,m("SUBTRACT",1.,distance),f"Profil {i:02d}"))
    def correction(normale):
        valeurs=[]
        for i,k in enumerate(coefficients):
            nom=("Normale " if normale else "Coude ")+f"{math.degrees(limite)*i/(cles-1):.1f}°"
            valeurs.append(echelle(attr(profil(i,normale),nom),k))
        return g.transformer(matrices[bras],echelle(somme(valeurs),gain),True)
    deplacer=g.ajout("GeometryNodeSetPosition","Déplacement du tissu après l'armature")
    surface=g.raccorder(deplacer,{0:g.entree,3:correction(False)}).outputs[0]
    origine=attr(a.NORMAL,"Normale sur le patron")
    composantes=[]
    for i in (bras,bras+1,1):
        poids=attr(a.NOMS[i],"Poids · "+a.NOMS[i],False)
        composantes.append(echelle(g.transformer(matrices[i],origine,True),poids))
    direction=v("NORMALIZE",v("ADD",somme(composantes),correction(True)))
    lisser=g.ajout("GeometryNodeSetMeshNormal","Orientation des plis")
    lisser.mode="FREE"
    lisser.domain="CORNER"
    tissu=g.raccorder(lisser,{0:surface,1:direction}).outputs[0]
    choix=g.ajout("GeometryNodeSwitch","Suivi du coude")
    choix.input_type="GEOMETRY"
    g.raccorder(choix,{0:actif,1:g.entree,2:tissu})
    return g.fermer(choix.outputs[0])


def installer(a,nom,rig,info,guides,ancres):
    ids,signaux,cles,pas,limite=lire(a,nom,info["v"])
    rig[CLE]=1.
    rig.id_properties_ui(CLE).update(min=0.,max=2.,default=1.,description="Amplitude des plis de manche aux coudes")
    rig.data[META]=[float(cles),pas,limite]
    groupes={}
    inscrits=0
    for o in rig.children:
        if o.type!="MESH" or a.CHAMP not in o:continue
        mesh=o.data
        _,depart,n,_=info["groups"][o[a.CHAMP]]
        i,j=np.searchsorted(ids,[depart,depart+n])
        if i==j:continue
        os=np.unique(a.obtenir_attr(mesh,a.JONCTION))
        a.exiger(len(os)==1 and os[0] in (3,9),o.name+" · branche de coude irrégulière")
        bras=int(os[0])
        a.exiger(np.isin(a.obtenir_attr(mesh,a.SECOND),[1,bras+1]).all(),o.name+" · os de manche incompatible")
        o[BRAS]=bras
        zone=ids[i:j]-depart
        touches=np.zeros(n,dtype=np.int32)
        touches[zone]=1
        a.attribut(mesh,ACTIF,"INT","value",touches)
        for k in range(2):
            for ligne in range(cles):
                vecteurs=np.zeros((n,3),dtype=np.float32)
                vecteurs[zone]=signaux[k,ligne,i:j]
                a.attribut(mesh,profil(ligne,k),"FLOAT_VECTOR","vector",vecteurs)
        inscrits+=j-i
        if bras not in groupes:
            nom_graphe=nom.upper()+" · Coude "+("droit" if bras==3 else "gauche")
            g=a.Drapage(nom_graphe,rig,"fang_manche")
            groupes[bras]=graphe(a,g,bras,ancres,guides,cles,limite)
        mod=o.modifiers.new("Manche · flexion du coude","NODES")
        mod.node_group=groupes[bras]
        index=next(i for i,m in enumerate(o.modifiers) if m.type=="ARMATURE")
        o.modifiers.move(len(o.modifiers)-1,index+1)
    a.exiger(inscrits==len(ids) and len(groupes)==2,nom+" · manches incomplètes")


def ancrages(a,rig):
    return np.array([rig.data.bones[n].head_local[:] for n in a.NOMS])


def parametres(rig):
    n,pas,limite=rig.data[META]
    return int(n),pas,limite


def phase(bras,matrices,ancres,cles,limite):
    # Calcul de contrôle indépendant du graphe, avec produit scalaire normalisé.
    ids=slice(bras,bras+3)
    p=ancres[ids]
    q=np.einsum("ijk,ik->ij",matrices[ids,:3,:3],p)+matrices[ids,:3,3]
    if np.linalg.norm(q-p,axis=1).sum()*1.335<=.00001:return None
    h,b=np.diff(q,axis=0)
    angle=np.arccos(np.clip(h@b/max(np.linalg.norm(h)*np.linalg.norm(b),1e-12),-1.,1.))
    return min(angle/limite,1.)*(cles-1)


def verif_pose(a,o,matrices,rig):
    bras=o[BRAS]
    cles,_,limite=parametres(rig)
    u=phase(bras,matrices,ancrages(a,rig),cles,limite)
    if u is None or rig[CLE]<=.00001:return 0.,0.
    k=min(cles-2,int(u))
    def interpoler(normale):
        def cle(i):return a.obtenir_attr(o.data,profil(i,normale),"vector",3)
        valeur=cle(k)*(k+1-u)+cle(k+1)*(u-k)
        return valeur@matrices[bras,:3,:3].T*rig[CLE]
    return interpoler(False),interpoler(True)


def comparateur(a,nom,rig,modules):
    """Comparer toutes les positions aux données originales, pas aux attributs relus."""
    ancres=ancrages(a,rig)
    ids,signaux,cles,_,limite=lire(a,nom,sum(len(o.data.vertices) for o in modules))
    corrections=signaux[0]
    pieces=[]
    avec=np.zeros(len(ids),dtype=bool)
    debut=0
    for o in modules:
        taille=len(o.data.vertices)
        if BRAS in o:
            bras=o[BRAS]
            i,j=np.searchsorted(ids,[debut,debut+taille])
            points=ids[i:j]-debut
            avec[i:j]=True
            origine=a.lire_attribut(o.data.vertices,"co")[points].astype(float)
            poids=a.poids_objet(o)[points]
            influences=[(os,poids[:,os,None]) for os in np.flatnonzero(poids.sum(axis=0))]
            pieces.append((o,bras,points,origine,influences,corrections[:,i:j]))
        debut+=taille
    a.exiger(avec.all(),nom+" · sommets de manche manquants")
    def comparer(matrices,deps):
        erreur,amplitude=0.,0.
        angles={bras:phase(bras,matrices,ancres,cles,limite) for bras in (3,9)}
        for o,bras,points,origine,influences,chapitres in pieces:
            cible=sum(w*(origine@matrices[j,:3,:3].T+matrices[j,:3,3]) for j,w in influences)
            u=angles[bras]
            if u is not None:
                k=min(cles-2,int(u))
                decalage=(chapitres[k]*(k+1-u)+chapitres[k+1]*(u-k))@matrices[bras,:3,:3].T*rig[CLE]
                cible+=decalage
                amplitude=max(amplitude,float(np.linalg.norm(decalage,axis=1).max()))
            reel=a.lire_attribut(o.evaluated_get(deps).data.vertices,"co")[points]
            erreur=max(erreur,float(np.linalg.norm(reel-cible,axis=1).max()))
            a.exiger(erreur<2.5e-5,f"{o.name} · pli du coude décalé de {erreur:.7f} m")
        return erreur,amplitude
    return comparer


def extraire(a,o,rig,points,transformation):
    if BRAS not in o:return None
    cles,_,_=parametres(rig)
    mesh=o.data
    touches=a.obtenir_attr(mesh,ACTIF)[points]!=0
    valeurs=np.array([[a.obtenir_attr(mesh,profil(ligne,k),"vector",3)[points]
                       for ligne in range(cles)] for k in range(2)],dtype=float)
    a.exiger(np.isfinite(valeurs).all(),o.name+" · déplacement de manche non fini")
    touches|=np.any(valeurs!=0.,axis=(0,1,3))
    sous=np.flatnonzero(touches)
    valeurs=valeurs[:,:,sous,:]
    valeurs[0]=valeurs[0]@transformation.T
    valeurs[1]=valeurs[1]@np.linalg.inv(transformation)
    return sous,a.vers_jeu(valeurs)*rig[CLE],o[BRAS]


def exporter(a,fichier,rig,v,retours):
    cles,pas,limite=parametres(rig)
    a.exiger(len(retours)>0,"Le retour des manches exige au moins une pièce")
    ids=np.concatenate([debut+points for debut,(points,_,_) in retours])
    a.exiger(0<len(ids)<=2048 and ids[-1]<65535 and np.all(np.diff(ids)>0),"Plages de manche invalides")
    for debut,(indices,_,bras) in retours:
        a.exiger(np.all(v[debut+indices,8]==bras),"La manche doit rester attachée au bras principal")
    q=np.concatenate([valeurs for _,(_,valeurs,_) in retours],axis=2)
    q[0]*=1000.
    q[1]*=56.
    # Les grandes retouches peuvent exiger un pas plus large. Les normales
    # n'ont pas de pas réglable et restent limitées au format de livraison.
    if np.abs(q[0]).max()>126.01*pas:
        pas=math.ceil(np.abs(q[0]).max()*100./126.)*.01
    q[0]/=pas
    octets=np.clip(128+np.rint(q),0,255).astype("u1")
    return (ENTETE.pack(1,crc(fichier),len(ids),cles,pas,limite)+ids.astype("<u2").tobytes()+
            octets.tobytes())
