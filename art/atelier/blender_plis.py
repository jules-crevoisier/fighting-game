"""FANGSHIFT · Correctif de patron natif pour les costumes de Smog et Echo.

Le maillage technique mémorise les directions, leurs coefficients et les modes.
Une seule évaluation, même pour les panneaux découpés en plusieurs modules.
Aucun Python dans la scène. Les poses manuelles passent par le même calcul.
"""
import gzip
import struct

import bpy
import numpy as np


SECTIONS = (2,3,4,6)
CLE = "fang_coutures"
CARTE = "fang_champ_couture"
UV = "fang_couture"
CONTINU = "fang_avant_arrondi"
ENTETE = struct.Struct("<6I4f")
VARIABLES = ("largeur","hauteur","centres","modes","pas","bande","seuil","amplitude")


def verifier(test,message):
    if not test:
        raise ValueError("Champ de couture · "+message)


def crc(fichier):
    return struct.unpack("<I",fichier.read_bytes()[-8:-4])[0]


def ecrire(mesh,cle,valeurs):
    a=mesh.attributes.new(cle,"FLOAT_VECTOR","POINT")
    a.data.foreach_set("vector",np.ascontiguousarray(valeurs,dtype=np.float32).ravel())


def lire(mesh,cle):
    a=mesh.attributes.get(cle)
    verifier(a and a.domain=="POINT" and a.data_type=="FLOAT_VECTOR",mesh.name+" · attribut manquant "+cle)
    x=np.empty((len(mesh.vertices),3),dtype=np.float32)
    a.data.foreach_get("vector",x.ravel())
    return x


def vers_jeu(x):
    return x[..., [0,2,1]]*np.array((1.,1.,-1.),dtype=np.float32)


def adresses(mesh,zones):
    """Coordonnées en texels à 1/32 de pas, indépendantes de l'atlas d'encre."""
    codes=np.zeros((len(zones),3),dtype=np.int8)
    selection=np.isin(zones,SECTIONS)
    if np.any(selection):
        xy=np.rint(lire(mesh,UV)[selection,:2]*32)
        verifier(np.all((xy>=0)&(xy<4096)),mesh.name+" · coordonnées hors des douze bits")
        x,y=xy.astype(np.int32).T
        codes[selection]=(np.column_stack((x%256,y%256,x//256+16*(y//256)))-128).astype(np.int8)
    return codes


def coordonnees(codes):
    codes=codes.astype(np.int32)+128
    return (codes[:,:2]+256*np.column_stack((codes[:,2]%16,codes[:,2]//16)))/32.


def parametre(j):
    return "fang_direction_%d"%j


def poids(j):
    return "fang_coefficients_%02d"%j


def mode(j):
    return "fang_mode_%02d"%j


class Champ:
    def __init__(self,objet):
        self.objet=objet
        self.mesh=objet.data
        self.parametres=tuple(objet[cle] for cle in VARIABLES)
        self.w,self.h,self.n,self.k,self.pas,self.bande,self.seuil,self.amplitude=self.parametres
        self.uv=None
        verifier(len(self.mesh.vertices)==self.w*self.h,"taille du support modifiée")

    @classmethod
    def retrouver(cls,nom,rig):
        if CLE not in rig:
            return None
        guides=[o for o in bpy.context.scene.objects if o.get(CARTE)==nom]
        verifier(len(guides)==1,nom+" · grille de correction absente ou en double")
        return cls(guides[0])

    @classmethod
    def installer(cls,atelier,collection,ancres,guides,dossier,nom,zones):
        brut=gzip.decompress((dossier/(nom+".drape")).read_bytes())
        version,signature,w,h,n,k,pas,bande,seuil,amplitude=ENTETE.unpack_from(brut)
        verifier(version==1 and signature==crc(dossier/(nom+".mesh")),nom+" · patron et champ incompatibles")
        verifier(0<w<128 and 0<h<=128 and 0<n<=w*h and 0<k<=96 and k%3==0,
                 nom+" · dimensions du champ incorrectes")
        verifier(pas>0 and bande>0 and seuil>0 and np.isfinite((pas,bande,seuil,amplitude)).all(),
                 nom+" · paramètres du champ incorrects")
        actifs=np.isin(zones,SECTIONS)
        taille=ENTETE.size+48*n+4*n*k+3*k*w*h
        verifier(len(brut)==taille+3*int(actifs.sum()),nom+" · nombre de points de couture incorrect")
        centres=np.frombuffer(brut,"<f4",n*12,ENTETE.size).reshape(n,4,3)
        coefficients=np.frombuffer(brut,"<f4",n*k,ENTETE.size+48*n).reshape(n,k)
        modes=np.frombuffer(brut,"i1",w*h*k*3,taille-3*k*w*h).reshape(k,w*h,3)
        xy=coordonnees(np.frombuffer(brut,"i1",offset=taille).reshape(-1,3))
        verifier(np.all((xy>=0)&(xy<=(w,h-1))),nom+" · coordonnées hors de la grille")
        verifier(np.isfinite(centres).all() and np.isfinite(coefficients).all(),nom+" · coefficient non fini")
        nom_objet=nom.upper()+" · Champ de couture"
        mesh=bpy.data.meshes.new(nom_objet)
        mesh.vertices.add(w*h)
        mesh.update()
        # Les n premières lignes contiennent la base d'exemples. Les modes
        # occupent toute la grille, en ordre de lecture de la texture du jeu.
        def placer(cle,x):
            ecrire(mesh,cle,np.pad(x,((0,w*h-n),(0,0))))
        for j in range(4):
            placer(parametre(j),centres[:,j])
        for j in range(0,k,3):
            placer(poids(j),coefficients[:,j:j+3])
        for j in range(k):
            ecrire(mesh,mode(j),modes[j])
        obj=bpy.data.objects.new(nom_objet,mesh)
        collection.objects.link(obj)
        obj.hide_render=True
        obj.hide_set(True)
        obj[CARTE]=nom
        for cle,val in zip(VARIABLES,(w,h,n,k,pas,bande,seuil,amplitude)):
            obj[cle]=val
        champ=cls(obj)
        champ.uv=np.zeros((len(zones),3),dtype=np.float32)
        champ.uv[actifs,:2]=xy
        rig=atelier.rig
        rig[CLE]=1.
        rig.id_properties_ui(CLE).update(min=0.,max=2.,default=1.,
            description="Retouche du drapé calculée depuis les jambes, 0 pour comparer, 1 pour la version du jeu")
        obj.modifiers.new("Empreinte des jambes","NODES").node_group=champ.solveur(atelier,ancres,guides)
        return champ

    def inscrire(self,mesh,debut):
        ecrire(mesh,UV,self.uv[debut:debut+len(mesh.vertices)])

    def donnees(self):
        points=np.stack([lire(self.mesh,parametre(j))[:self.n] for j in range(4)],axis=1)
        coefficients=np.hstack([lire(self.mesh,poids(j))[:self.n] for j in range(0,self.k,3)])
        modes=np.stack([lire(self.mesh,mode(j)) for j in range(self.k)])
        return points,coefficients,modes

    def exporter(self,fichier,formes,gain):
        points,coefficients,modes=self.donnees()
        verifier(np.isfinite(points).all() and np.isfinite(coefficients).all() and np.isfinite(gain),
                 "coefficient ou gain non fini")
        verifier(np.all((modes>=-128)&(modes<=127)&(modes==np.rint(modes))),"mode hors des octets signés")
        codes=formes[np.isin(formes[:,6],SECTIONS),-3:]
        xy=coordonnees(codes)
        verifier(np.all((xy>=0)&(xy<=(self.w,self.h-1))),"coordonnées hors de la grille de correction")
        entete=ENTETE.pack(1,crc(fichier),*self.parametres[:-1],self.amplitude*gain)
        return b"".join((entete,points.astype("<f4").tobytes(),coefficients.astype("<f4").tobytes(),
                         modes.astype("i1").tobytes(),codes.tobytes()))

    def solveur(self,g,ancres,guides):
        """Les mêmes douze composantes que Drape.fit, dans le repère du bassin."""
        v,m=g.vecteur,g.scalaire
        def lire_vecteur(cle):
            n=g.ajout("GeometryNodeInputNamedAttribute",cle)
            n.data_type="FLOAT_VECTOR"
            return g.raccorder(n,{0:cle}).outputs[0]

        inverse=g.raccorder(g.ajout("FunctionNodeInvertMatrix","Bassin vers le patron"),
                            {0:g.matrice(guides[0])}).outputs[0]
        def point(mat,p):
            n=g.ajout("FunctionNodeTransformPoint","Repère local")
            return g.raccorder(n,{0:p,1:mat}).outputs[0]
        def articulation(j):
            return point(inverse,point(g.matrice(guides[j-1]),ancres[j]))
        def jeu(p):
            x,y,z=g.decomposer(p)
            return g.xyz(x,z,m("MULTIPLY",y,-1.))

        genoux=[articulation(j) for j in (7,13)]
        chevilles=[articulation(j) for j in (8,14)]
        distance=None
        for j,(a,b) in enumerate(zip([ancres[6],ancres[12],*genoux],genoux+chevilles)):
            direction=v("NORMALIZE",v("SUBTRACT",b,a))
            if j>=2:
                direction=v("SCALE",direction,.52)
            diff=v("SUBTRACT",jeu(direction),lire_vecteur(parametre(j)))
            d=v("DOT_PRODUCT",diff,diff)
            distance=d if distance is None else m("ADD",distance,d)
        noyau=m("EXPONENT",m("MULTIPLY",-self.bande,distance),titre="Proximité de la pose")

        # Une seule évaluation des noyaux pour toutes les réductions. Grouper
        # les poids par trois évite 16 réductions supplémentaires sur la grille.
        i=g.ajout("GeometryNodeInputIndex","Exemples de référence").outputs[0]
        part=g.ajout("GeometryNodeSeparateGeometry","Base de poses")
        part.domain="POINT"
        poses=g.raccorder(part,{0:g.entree,1:m("LESS_THAN",i,self.n)}).outputs[0]
        init=g.ajout("GeometryNodeStoreNamedAttribute","Noyaux de la pose")
        init.data_type="FLOAT"
        init.domain="POINT"
        base=g.raccorder(init,{0:poses,2:"fang_noyau",3:noyau}).outputs[0]
        lu=g.ajout("GeometryNodeInputNamedAttribute","Proximité de chaque pose")
        lu.data_type="FLOAT"
        f=g.raccorder(lu,{0:"fang_noyau"}).outputs[0]
        def somme(valeur,titre,genre="FLOAT_VECTOR"):
            n=g.ajout("GeometryNodeAttributeStatistic",titre)
            n.data_type=genre
            n.domain="POINT"
            return g.raccorder(n,{0:base,2:valeur}).outputs["Sum"]
        norme=m("MULTIPLY",m("ADD",self.seuil,somme(f,"Somme des proximités","FLOAT")),self.pas)
        valeur=None
        for j in range(0,self.k,3):
            triplet=somme(v("SCALE",lire_vecteur(poids(j)),f),"Poids %d à %d"%(j+1,j+3))
            for q,poids_q in enumerate(g.decomposer(triplet)):
                mode_q=lire_vecteur(mode(j+q))
                contribution=v("SCALE",mode_q,m("DIVIDE",poids_q,norme))
                valeur=contribution if valeur is None else v("ADD",valeur,contribution)
        memo=g.ajout("GeometryNodeStoreNamedAttribute","Déplacement continu")
        memo.data_type="FLOAT_VECTOR"
        memo.domain="POINT"
        geo=g.raccorder(memo,{0:g.entree,2:CONTINU,3:valeur}).outputs[0]

        # Math.round du jeu arrondit les demi-entiers vers +inf, y compris
        # pour Z. Changer les axes seulement après l'arrondi sur huit bits.
        def code(x):
            return m("FLOOR",m("ADD",.5,m("MINIMUM",127.,m("MAXIMUM",-127.,x))))
        x,y,z=(code(c) for c in g.decomposer(lire_vecteur(CONTINU)))
        coord=g.xyz(x,m("MULTIPLY",z,-1.),y)
        grille=g.ajout("GeometryNodeSetPosition","Texels signés, axes Blender")
        return g.fermer(g.raccorder(grille,{0:geo,2:coord}).outputs[0])

    def decalage(self,g,bassin):
        """Les positions entières des texels correspondent au centre des pixels."""
        v,m=g.vecteur,g.scalaire
        carte=g.ajout("GeometryNodeObjectInfo","Champ commun des panneaux")
        carte.transform_space="ORIGINAL"
        grille=g.raccorder(carte,{0:self.objet}).outputs["Geometry"]
        p=g.ajout("GeometryNodeInputPosition","Texel").outputs[0]
        n=g.ajout("GeometryNodeInputNamedAttribute","Couture du patron")
        n.data_type="FLOAT_VECTOR"
        u,t,_=g.decomposer(g.raccorder(n,{0:UV}).outputs[0])
        x,y=m("FLOOR",u),m("FLOOR",t)
        a,b=m("SUBTRACT",u,x),m("SUBTRACT",t,y)
        gauche=m("MODULO",x,self.w)
        droite=m("MODULO",m("ADD",x,1.),self.w)
        bas=m("MINIMUM",m("ADD",y,1.),self.h-1)
        def melange(i,j,poids):
            return v("ADD",i,v("SCALE",v("SUBTRACT",j,i),poids))
        def ligne(rang):
            debut=m("MULTIPLY",rang,self.w)
            def voisin(indice):
                q=g.ajout("GeometryNodeSampleIndex","Lecture de la grille")
                q.data_type="FLOAT_VECTOR"
                q.domain="POINT"
                q.clamp=True
                return g.raccorder(q,{0:grille,1:p,2:m("ADD",debut,indice)}).outputs[0]
            return melange(voisin(gauche),voisin(droite),a)
        valeur=melange(ligne(y),ligne(bas),b)
        gain=m("MULTIPLY",self.pas*self.amplitude,g.valeur(CLE))
        return g.transformer(bassin,v("SCALE",valeur,gain),True)

    def grille(self,deps,gain):
        mesh=self.objet.evaluated_get(deps).data
        xyz=np.empty((self.h,self.w,3),dtype=np.float32)
        mesh.vertices.foreach_get("co",xyz.ravel())
        return xyz*(self.pas*self.amplitude*gain)

    def comparateur(self,ancres):
        """Contrôle NumPy indépendant, basé sur les matrices du jeu, avant et après quantification."""
        centres,coefficients,modes=self.donnees()
        centres=centres.astype(np.float64)
        def comparer(matrices,deps):
            inverse=np.linalg.inv(matrices[0])
            x=[]
            for j in (7,13,8,14):
                def local(os):
                    t=inverse@matrices[os-1]
                    return t[:3,:3]@ancres[os]+t[:3,3]
                d=local(j)-(ancres[j-1] if j in (7,13) else local(j-1))
                x.append(d/np.linalg.norm(d)*(1. if j in (7,13) else .52))
            positions=vers_jeu(np.asarray(x)).astype(np.float32)
            f=np.exp(-self.bande*np.square(centres-positions).sum(axis=(1,2)))
            coeff=np.einsum("i,ij->j",f,coefficients)/((self.seuil+f.sum())*self.pas)
            valeur=np.einsum("i,ijk->jk",coeff,modes)
            mesh=self.objet.evaluated_get(deps).data
            continu=lire(mesh,CONTINU)
            ecart=float(np.abs(continu-valeur).max())
            verifier(ecart<.01,"écart continu de %.6f texel"%ecart)
            codes=np.empty_like(continu)
            mesh.vertices.foreach_get("co",codes.ravel())
            codes=vers_jeu(codes)
            attendu=np.floor(np.clip(valeur,-127.,127.)+.5)
            delta=np.abs(codes-attendu)
            verifier(delta.max()<=1 and np.all(np.abs(codes-np.clip(valeur,-127.,127.))<=.50001+ecart),
                     "arrondi hors tolérance")
            return ecart,int(np.count_nonzero(delta)),float(np.max(np.abs(codes)))
        return comparer


def interpoler(mesh,grille):
    h,w,_=grille.shape
    u,v=lire(mesh,UV)[:,:2].T
    i,j=np.floor([u,v]).astype(np.int32)
    a,b=(u-i)[:,None],(v-j)[:,None]
    def ligne(y):
        return grille[y,i%w]*(1.-a)+grille[y,(i+1)%w]*a
    return ligne(j)*(1.-b)+ligne(np.minimum(j+1,h-1))*b
