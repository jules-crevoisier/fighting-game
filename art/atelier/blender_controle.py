"""FANGSHIFT · Contrôle des scènes, des textures, des retours et du film Studio.

Lancer avec node tools/controle-blender.mjs. Le premier passage appelle Node
puis Blender. Seul le second passage emploie bpy. Aucune scène enregistrée.
"""
import argparse
import gzip
import hashlib
import json
import math
from pathlib import Path
import subprocess
import sys
import tempfile


RACINE=Path(__file__).resolve().parents[2]
SORTIE=RACINE/"output"/"blender"
PERSOS=("kiba","smog","echo","oni")


def verifier(test,message):
    if not test:
        raise ValueError(message)


def lire(f):
    return json.loads(f.read_text(encoding="utf-8"))


def ecrire(f,valeur):
    f.write_text(json.dumps(valeur,ensure_ascii=False,indent=2),encoding="utf-8")


def sha(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()


def verifier_grille(studio,plis,n,rig,modules,dossier):
    import bpy
    import numpy as np
    champ=plis.Champ.retrouver(n,rig)
    verifier(champ and abs(rig[plis.CLE]-1.)<1e-6,n+" · réglage de drapé absent ou modifié")
    champs=np.fromfile(dossier/(n+".rgba"),dtype="u1").reshape(-1,champ.h,champ.w,4)
    sc=bpy.context.scene
    verifier(len(champs)==sc.frame_end-1,n+" · durée des poses incohérente")
    tissus=[o for o in modules if o.get("fang_drape") in plis.SECTIONS]
    uv=np.vstack([plis.lire(o.data,plis.UV)[:,:2] for o in tissus])
    x,y=uv.T
    i,j=np.floor([x,y]).astype(np.int32)
    a,b=(x-i)[:,None],(y-j)[:,None]
    mesures={"images":len(champs),"canaux":len(champs)*champ.w*champ.h*3,"points":len(champs)*len(uv),
             "canaux_differents":0,"points_differents":0,"ecart_metres_max":0.}
    somme=0.
    try:
        for k,texels in enumerate(champs):
            sc.frame_set(k+2)
            deps=bpy.context.evaluated_depsgraph_get()
            grille=np.empty((champ.h,champ.w,3),dtype=np.float32)
            champ.objet.evaluated_get(deps).data.vertices.foreach_get("co",grille.ravel())
            erreur=plis.vers_jeu(grille)-(texels[:,:,:3].astype(np.float32)-128.)
            if not np.any(erreur):
                continue
            verifier(np.max(np.abs(erreur))<=1,f"{n} · écart supérieur à un pas à l’image {k+2}")
            mesures["canaux_differents"]+=int(np.count_nonzero(erreur))
            def ligne(y):
                return erreur[y,i%champ.w]*(1-a)+erreur[y,(i+1)%champ.w]*a
            residu=ligne(j)*(1-b)+ligne(np.minimum(champ.h-1,j+1))*b
            delta=np.linalg.norm(residu,axis=1)*champ.pas*champ.amplitude/studio.ECHELLE_JEU
            mesures["points_differents"]+=int(np.count_nonzero(delta))
            somme+=float(np.square(delta).sum())
            mesures["ecart_metres_max"]=max(mesures["ecart_metres_max"],float(delta.max()))
    finally:
        sc.frame_set(1)
    mesures["ecart_metres_quadratique"]=math.sqrt(somme/mesures["points"])
    verifier(mesures["ecart_metres_quadratique"]<.000025,n+" · vérification des coutures hors tolérance")
    return mesures


def pixels(image):
    import numpy as np
    cle=Path(image.filepath_raw).name
    largeur,hauteur=image.size
    verifier(largeur==hauteur==(4096 if cle.endswith(".png") else 2048),cle+" · dimensions")
    canaux=1 if "-height." in cle else 3 if "-colour." in cle else 4
    verifier(canaux!=4 or image.alpha_mode=="CHANNEL_PACKED",cle+" · mauvais mode de lecture RGBA")
    pix=np.empty(len(image.pixels),dtype="float32")
    image.pixels.foreach_get(pix)
    rgba=np.rint(pix.reshape(hauteur,largeur,4)[::-1,:,:canaux]*255.).astype("uint8")
    return cle,hashlib.sha256(rgba.tobytes()).hexdigest()


def dans_blender(dossier):
    import bpy
    sys.path.insert(0,str(Path(__file__).resolve().parent))
    import blender_plis as plis
    import blender_studio as studio
    import blender_prise as prise
    verifier(not studio.ESSAI,"Désactiver FANGSHIFT_TRIAL pour vérifier la production")
    resultats={}
    for n in PERSOS:
        p=studio.SORTIE/(n+".blend")
        origine=studio.sha(p)
        sources=studio.lire(n)
        trace=lire(SORTIE/n/"construction.json")
        verifier(origine==trace["sha256_blend"] and sources[-1]==trace["sources"],
                 n+" · sources modifiées, vérifier l’empreinte de fabrication")
        bpy.ops.wm.open_mainfile(filepath=str(p),load_ui=True,use_scripts=False)
        nom,rig,modules,atlas=studio.objets()
        verifier(nom==n and len(rig.animation_data.nla_tracks)==1,n+" · pistes NLA")
        verifier(len(bpy.data.cameras)==4 and len(bpy.data.lights)==3,n+" · installation du studio")
        verifier(len(rig.animation_data.nla_tracks[0].strips)==31,n+" · bibliothèque d’actions")
        verifier(len(bpy.data.libraries)==0,n+" · dépendances externes")
        animation=bpy.data.workspaces["Animation"]
        matieres=bpy.data.workspaces["Matières"]
        verifier(any(z.type=="NLA_EDITOR" for e in animation.screens for z in e.areas),n+" · espace animation")
        verifier(any(z.type=="NODE_EDITOR" and z.spaces.active.pin and z.spaces.active.node_tree
                     for e in matieres.screens for z in e.areas),n+" · espace matières")
        verifier(len([f for f in bpy.data.images if f.packed_file])==2,n+" · images intégrées")
        verifier(bpy.context.scene.camera and bpy.context.scene.frame_current==1,n+" · pose initiale")
        verifier(bpy.context.view_layer.objects.active==rig and rig.select_get(),n+" · armature sélectionnée")
        verifier(abs(rig["fang_relief"]-1.)<.0001 and abs(rig["fang_aplats"])<.0001,n+" · matière initiale")
        verifier(n=="oni" or abs(rig["fang_encre"]-1.)<.0001,n+" · sérigraphie initiale")
        controle=studio.audit_assemblage(*sources[:3],integral=True)
        retour=dossier/n
        studio.exporter(retour)
        ecrire(retour/"assemblage.json",controle)
        img=[atlas,studio.carte_embarquee(n)]
        donnees={}
        if n in ("smog","echo"):
            donnees["typescript"]=verifier_grille(studio,plis,n,rig,modules,dossier)
        prise.habiller(n,RACINE/"art"/"textures")
        img.extend(i for i in bpy.data.images if " · 4K · " in i.name)
        verifier(len(img)==5,n+" · nombre de textures")
        donnees["canaux"]=dict(pixels(i) for i in img)
        verifier(studio.sha(p)==origine,n+" · empreinte Blender modifiée")
        donnees["sha256"]=origine
        resultats[n]=donnees
        print(n,"· scène, retours et pixels contrôlés",flush=True)
    ecrire(dossier/"lecture.json",resultats)


def rapport_personnage(n,lecture,dossier):
    from PIL import Image
    chemin=RACINE/"art"/"blender"/(n+".blend")
    verifier(sha(chemin)==lecture["sha256"],n+" · scène modifiée pendant la vérification")
    retour=lire(dossier/n/"controle.json")
    controle=lire(dossier/n/"assemblage.json")
    extensions=(".mesh",".fold",".form",".webp","-map.webp")+((".drape",".sleeve") if n in ("echo","smog") else ())
    for ext in extensions:
        f=n+ext
        relu=(dossier/n/f).read_bytes()
        source=(RACINE/"assets"/f).read_bytes()
        identique=(relu==source if "webp" in ext else gzip.decompress(relu)==gzip.decompress(source))
        verifier(identique,n+" · retour du fichier "+f)
    verifier(all(val for cle,val in retour.items() if "identique" in cle),n+" · données non identiques")
    verifier(controle["sommets"]==retour["sommets"] and controle["triangles"]==retour["triangles"],
             n+" · géométrie du retour modifiée")
    verifier(controle["atlas"]==[2048,2048] and controle["relief"] and controle["serigraphie"],n+" · atlas")
    verifier(controle["os"]==len(controle["articulations_blender"])==(15 if n=="oni" else 29),n+" · joints")
    verifier(controle["formes"]["cles_souples"]==controle["formes"]["cles"]==10,n+" · doigts")
    a=controle["animation"]
    verifier(a["fps"]==60 and len(a["prises"])==31 and all(c["images"]==c["controlees"] for c in a["prises"])
             and sum(c["images"] for c in a["prises"])==a["images"],n+" · contrôle incomplet des prises")
    e={k:max(c[k] for c in a["prises"]) for k in ("ecart_pilotes_doigts_max","ecart_matrice_max","ecart_masque_max")}
    e["ecart_drape_m"]=max(c["erreur_max_m"] for c in a["deformations_et_drapes"])
    e["ecart_os_m"]=max(c["ecart_max_m"] for c in controle["articulations_blender"].values())
    verifier(e["ecart_drape_m"]<1.e-5 and e["ecart_os_m"]<1.e-6,n+" · écart de géométrie")
    m={k:controle[k] for k in ("modules","sommets","triangles","os","pieces_drapees","pieces_masque","serigraphie")}
    if n=="echo" and len(controle["formes"]["sommets_par_zone"])>12:
        anse=[c["dragonne"] for c in a["prises"]]
        verifier(controle["formes"]["sommets_par_zone"][12]==203 and
                 all(g["images"]==c["images"] and g["ecart_max_m"]<.000025 and g["angle_max_deg"]<.01 and
                     g["rapport_min"]>.99 and g["rapport_max"]<1.01 and g["marge_min_m"]>.016 and
                     g["longueur_min_m"]>.818 and g["longueur_max_m"]<.821 for g,c in zip(anse,a["prises"])),
                 n+" · contrôle de la dragonne incomplet ou hors tolérance")
        m["dragonne"]={cle:(sum if cle=="images" else min if "min" in cle else max)(g[cle] for g in anse)
                       for cle in anse[0]}
    if n in ("smog","echo"):
        manches=[c["manches"] for c in a["prises"]]
        verifier(controle["pieces_manches"]>0 and
                 all(g["images"]==c["images"] and g["ecart_max_m"]<.000025 for g,c in zip(manches,a["prises"])),
                 n+" · contrôle incomplet des manches")
        verifier(max(g["amplitude_max_m"] for g in manches)>.01,n+" · plis de manche inactifs")
        m["manches"]={"pieces":controle["pieces_manches"],"images":sum(g["images"] for g in manches),
                      "amplitude_max_m":max(g["amplitude_max_m"] for g in manches),
                      "ecart_max_m":max(g["ecart_max_m"] for g in manches)}
        grilles=[c["coutures"] for c in a["prises"]]
        verifier(all(g["images"]==c["images"] and g["ecart_continu_max"]<.01 for g,c in zip(grilles,a["prises"])),
                 n+" · contrôle incomplet du drapé")
        m["coutures"]={"canaux":sum(c["canaux"] for c in grilles),
                       "arrondis_voisins":sum(c["arrondis_voisins"] for c in grilles),
                       "ecart_continu_max":max(c["ecart_continu_max"] for c in grilles),
                       "typescript":lecture["typescript"]}
    m.update(e)
    textures={}
    for role,mode in [("colour","RGB"),("height","L"),("surface","RGBA"),("atlas","RGBA"),("carte","RGBA")]:
        hd=role not in ("atlas","carte")
        p=(RACINE/"art"/"textures"/(n+"-"+role+".png") if hd else
           RACINE/"assets"/(n+(".webp" if role=="atlas" else "-map.webp")))
        taille=4096 if hd else 2048
        with Image.open(p) as image:
            verifier(image.size==(taille,taille) and image.mode==mode,p.name+" · format")
            verifier(hashlib.sha256(image.tobytes()).hexdigest()==lecture["canaux"][p.name],p.name+" · pixels")
        if hd:
            textures[role]=sha(p)
    m.update(sha256=lecture["sha256"],octets=chemin.stat().st_size,images=a["images"],textures4K=textures,
             canaux=lecture["canaux"],retours=list(extensions))
    print(n,chemin.stat().st_size,a["images"],"images",m["sommets"],"sommets",m["os"],"joints")
    return m


def qualite_film(video,vues,plans,dossier):
    """Confronter chaque image H.264 au PNG de la scène, au format du flux."""
    import numpy as np
    # Même conversion BT.709 que pour l'encodeur, afin d'isoler le coût
    # de la compression de celui du passage en chrominance 4:2:0.
    filtres=("[1:v]scale=out_color_matrix=bt709:out_range=tv,format=yuv420p[reference];"
             "[0:v][reference]libvmaf=n_threads=4:log_fmt=json:log_path=compression.json")
    args=["ffmpeg","-v","error","-nostats","-threads","3","-i",str(video.resolve()),
          "-threads","2","-f","image2pipe","-framerate","60","-vcodec","png","-i","pipe:0","-an",
          "-filter_complex_threads","3","-filter_complex",filtres,"-f","null","-"]
    with subprocess.Popen(args,cwd=dossier,stdin=subprocess.PIPE) as p:
        for vue in vues:
            p.stdin.write(vue.read_bytes())
        p.stdin.close()
        verifier(p.wait()==0,"La mesure de compression requiert FFmpeg avec libvmaf")
    scores=np.array([i["metrics"]["vmaf"] for i in lire(dossier/"compression.json")["frames"]],float)
    verifier(len(scores)==len(vues) and np.isfinite(scores).all(),"Nombre de mesures VMAF incorrect")
    # Les coupes prévues sont les seuls changements instantanés de cadrage.
    # Le filtre de réduction limite la contribution du grain et des hachures.
    args=["ffmpeg","-v","error","-nostdin","-threads","3","-i",str(video.resolve()),"-an",
          "-vf","scale=480:270:flags=area,format=gray","-f","rawvideo","pipe:1"]
    ecarts=[0.]
    avec_blanc=[]
    precedent=None
    with subprocess.Popen(args,stdout=subprocess.PIPE) as p:
        while bloc:=p.stdout.read(480*270):
            verifier(len(bloc)==480*270,"Fin de trame incomplète")
            cadre=np.frombuffer(bloc,np.uint8).reshape((270,480)).astype(np.int16)
            avec_blanc.append(float(np.mean(cadre[:,95:-95]>=250)))
            if precedent is not None:
                ecarts.append(float(np.abs(cadre-precedent).mean()))
            precedent=cadre
        verifier(p.wait()==0 and len(ecarts)==len(vues),"Lecture des plans incomplète")
    mesures=[]
    for nom,titre,a,b in plans:
        variation=ecarts[a+1:b]
        mesures.append({"personnage":nom,"plan":titre,"debut":a,"images":b-a,
                        "vmaf_min":float(scores[a:b].min()),"vmaf_moyen":float(scores[a:b].mean()),
                        "vmaf_p05":float(np.percentile(scores[a:b],5.)),
                        "ecart_coupe":ecarts[a] if a else None,"ecart_interne_max":max(variation),
                        "ecart_interne_min":min(variation),"blanc_central_max":max(avec_blanc[a:b])})
    coupes={a for _,_,a,_ in plans if a}
    fortes=set(sorted(range(1,len(vues)),key=ecarts.__getitem__,reverse=True)[:len(coupes)])
    print("VMAF",round(float(scores.mean()),2),"sur",len(vues),"images ·",
          len(coupes&fortes),"coupes identifiées sur",len(coupes),flush=True)
    return {"images":len(vues),"vmaf_moyen":float(scores.mean()),"vmaf_min":float(scores.min()),
            "vmaf_p05":float(np.percentile(scores,5.)),"coupes":sorted(coupes),
            "coupes_mesurees":sorted(fortes),"plans":mesures}


def verifier_film(f,rapport,dossier_qualite=None):
    film=lire(f/"rapport.json")
    video=f/"Fangshift-Studio.mp4"
    verifier(film["film"]["sha256"]==sha(video),"Empreinte du film")
    verifier(len(film["prises"])==4 and film["hauteur"]==1080 and film["fps"]==60,"Format du film")
    verifier(film["plan"] in ("details","affiche") and not film["apercu"],"Séquence de studio requise")
    duree=240 if film["plan"]=="details" else 150
    images=0
    vues=[]
    plans=[]
    for j,c in enumerate(film["prises"]):
        n=c["personnage"]
        verifier(n==PERSOS[j] and c["sha256"]==rapport[n]["sha256"],n+" · origine de la scène")
        debut=c["chronologie"][0]
        verifier(c["chronologie"]==list(range(debut,debut+duree)) and c["largeur"]==1920 and c["action"]=="display",
                 n+" · chronologie de présentation")
        if film["plan"]=="details":
            verifier([(p["cadre"],p["debut"]-debut,p["fin"]-debut+1) for p in c["plans"]]==
                     [("portrait",0,96),("masque",96,172),("textile",172,240)],n+" · découpage de la prise")
        verifier(all(c["textures_4k"]["plaques"][k]["sha256"]==v for k,v in rapport[n]["textures4K"].items()),
                 n+" · empreintes des plaques du film")
        verifier(len(set(c["empreintes_png"]))==len(c["chronologie"]),n+" · images dupliquées")
        fichiers=sorted((f/(f"{j+1:02d}-"+n)).glob("vue-*.png"))
        verifier([sha(p) for p in fichiers]==c["empreintes_png"],n+" · images modifiées")
        for p in c.get("plans",[{"cadre":"portrait","debut":debut,"fin":debut+duree-1}]):
            plans.append((n,p["cadre"],images+p["debut"]-debut,images+p["fin"]-debut+1))
        vues.extend(fichiers)
        images+=len(fichiers)
    streams=json.loads(subprocess.check_output(["ffprobe","-v","error","-show_entries",
        "stream=codec_type,codec_name,width,height,r_frame_rate,nb_frames,duration,pix_fmt","-of","json",str(video)]))["streams"]
    verifier(len(streams)==1,"Flux vidéo attendu")
    v=streams[0]
    verifier(int(v["nb_frames"])==images==4*duree and v["r_frame_rate"]=="60/1" and
             float(v["duration"])==images/60==film["film"]["duree_s"] and film["film"]["images"]==images,
             "Cadence du film")
    verifier(v["width"]==1920 and v["height"]==1080 and v["codec_name"]=="h264","Encodage du film")
    lignes=subprocess.check_output(["ffmpeg","-v","error","-i",str(video),"-f","framemd5","-"]).decode("ascii").splitlines()
    codes=[i.rsplit(",",1)[1] for i in lignes if i and i[0]!="#"]
    verifier(len(codes)==images and len(set(codes))==images,"Image dupliquée dans le film encodé")
    chemin=video.relative_to(RACINE) if video.is_relative_to(RACINE) else video
    bilan={"fichier":str(chemin),"octets":video.stat().st_size,"sha256":sha(video),"flux":v,
           "plan":film["plan"],"plans":len(plans),"images_uniques":len(set(codes))}
    if dossier_qualite is not None:
        bilan["qualite"]=qualite_film(video,vues,plans,dossier_qualite)
    return bilan


def production():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--blender",required=True)
    parser.add_argument("--node",required=True)
    parser.add_argument("--film",type=Path)
    parser.add_argument("--qualite",action="store_true")
    args=parser.parse_args()
    SORTIE.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="controle-",dir=SORTIE) as racine:
        dossier=Path(racine).resolve()
        verifier(dossier.parent==SORTIE.resolve(),"Dossier de contrôle hors de l’espace prévu")
        subprocess.run([args.node,"tools/controle-blender.mjs","--grilles="+racine],cwd=RACINE,check=True)
        subprocess.run([args.blender,"-b","--factory-startup","--disable-autoexec","--python-exit-code","2",
                        "-P",str(Path(__file__).resolve()),"--",racine],cwd=RACINE,check=True)
        sources=lire(dossier/"sources.json")
        for p,h in sources.items():
            parent="src" if p.endswith(".ts") else "output/mesh" if p.endswith(".poses.json") else "assets"
            verifier(sha(RACINE/parent/p)==h,p+" · source modifiée pendant les contrôles")
        lecture=lire(dossier/"lecture.json")
        rapport={n:rapport_personnage(n,lecture[n],dossier) for n in PERSOS}
        fin={k:sum(c[k] for c in rapport.values()) for k in ("images","sommets","modules","triangles","octets","os")}
        resultat={"personnages":rapport,"somme":fin,"sources_grilles":sources}
        if args.film:
            resultat["film"]=verifier_film(args.film,rapport,dossier if args.qualite else None)
        # Garder le précédent rapport intact en cas de test incomplet.
        bilan=dossier/"bilan-final.json"
        ecrire(bilan,resultat)
        bilan.replace(SORTIE/bilan.name)
        print("Contrôle réussi",fin,SORTIE/bilan.name)


if __name__=="__main__":
    if "--" in sys.argv:
        dans_blender(Path(sys.argv[sys.argv.index("--")+1]))
    else:
        production()
