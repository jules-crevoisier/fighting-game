"""Vérification des vidéos FANGSHIFT face aux huit prises et au mix stéréo.

python tools/controle-film.py --nom masques-finaux --vmaf
"""
import argparse
import hashlib
import json
import re
import subprocess
import wave
from pathlib import Path

import numpy as np


RACINE = Path(__file__).resolve().parents[1] / "output" / "trailer"


def exiger(condition, message):
    if not condition:
        raise ValueError(message)


def lire(fichier):
    return json.loads(fichier.read_text(encoding="utf-8"))


def empreinte(fichier):
    h = hashlib.sha256()
    with fichier.open("rb") as source:
        for paquet in iter(lambda: source.read(1024 * 1024), b""):
            h.update(paquet)
    return h.hexdigest()


def ffmpeg(fichier, *arguments, rapport=False):
    commande = ["ffmpeg", "-hide_banner", "-nostdin", "-nostats", "-threads", "3"]
    if not rapport:
        commande += ["-v", "error"]
    commande += ["-i", fichier.name, *arguments, "-" if not rapport else "null"]
    resultat = subprocess.run(commande, cwd=fichier.parent, capture_output=True)
    message = resultat.stderr.decode("utf-8", errors="replace")
    exiger(resultat.returncode == 0, "Erreur de décodage de " + fichier.name + "\n" + message[-1000:])
    return message if rapport else resultat.stdout


def imagettes(fichier):
    pixels = ffmpeg(fichier, "-an", "-vf", "scale=144:80:flags=area,format=gray", "-f", "rawvideo")
    return np.frombuffer(pixels, dtype=np.uint8).reshape(-1, 80 * 144)


def pcm(octets):
    return np.frombuffer(octets, dtype="<i2").reshape(-1, 2).astype(np.float32) / 32768.


def sonder(fichier, hauteur, nb_images, reference, sources, plans, enveloppe):
    exiger(empreinte(fichier) == enveloppe["sha256"], "Empreinte vidéo différente du rapport")
    info = json.loads(subprocess.check_output([
        "ffprobe", "-v", "error", "-show_entries",
        "stream=codec_type,codec_name,width,height,channels,sample_rate,nb_frames,duration,r_frame_rate,pix_fmt",
        "-of", "json", str(fichier)
    ]))["streams"]
    film = next(s for s in info if s["codec_type"] == "video")
    son = next(s for s in info if s["codec_type"] == "audio")
    exiger((film["width"], film["height"], film["pix_fmt"]) == (hauteur * 16 // 9, hauteur, "yuv420p"),
            "Format vidéo incompatible")
    exiger(film["r_frame_rate"] == "60/1" and int(film["nb_frames"]) == nb_images, "Cadence ou durée différente")
    exiger(int(son["sample_rate"]) == 48000 and son["channels"] == 2, "Mix stéréo 48 kHz attendu")
    exiger(abs(float(son["duration"]) - nb_images / 60.) < .002, "Durées audio et vidéo différentes")
    apercu = imagettes(fichier)
    exiger(len(apercu) == nb_images, "Le décodage vidéo est incomplet")
    mix = pcm(ffmpeg(fichier, "-vn", "-f", "s16le", "-acodec", "pcm_s16le"))
    # Le dernier bloc AAC peut contenir du silence de bourrage.
    exiger(abs(len(mix) - len(reference)) < 1024, "Décalage de plus d'un bloc AAC")
    mesures = []
    for plan in plans:
        a, b = plan["t"], plan["t"] + plan["n"]
        source = sources[plan["nom"]][plan["local"]:plan["localFin"]]
        exiger(len(source) == b - a, "Prise manquante ou trop courte")
        # Toutes les images sont comparées à leur source après réduction
        # de luminance. Le double encodage autorise une variation de quantification.
        ecart = np.abs(apercu[a:b].astype(np.float32) - source).mean(axis=1)
        exiger(ecart.max() < 4.5, "Coupe ou ordre des images incorrect sur " + plan["nom"])
        # Fenêtre stéréo de 125 ms au milieu de chaque plan. Une recherche
        # de plus ou moins 64 échantillons détecte un retard au muxage.
        centre = (a + b) * 400
        avant = reference[centre-3000:centre+3000].mean(axis=-1)
        apres = mix[centre-3064:centre+3064].mean(axis=-1)
        retard = int(np.argmax(np.correlate(apres, avant, mode="valid"))) - 64
        correlation = float(np.corrcoef(avant, apres[64:-64])[0, 1])
        exiger(abs(retard) <= 1 and correlation > .93, "Décalage sonore sur " + plan["nom"])
        mesures.append({"prise": plan["nom"], "image": a, "retard_echantillons": retard,
                        "correlation": correlation, "erreur_luminance_max": float(ecart.max())})
    lignes = ffmpeg(fichier, "-an", "-f", "framemd5").decode("ascii").splitlines()
    codes = [x.rsplit(",", 1)[-1] for x in lignes if x and not x.startswith("#")]
    doubles = [i for i in range(1, len(codes)) if codes[i] == codes[i-1]]
    exiger(len(codes) == nb_images, "Contrôle d'images incomplet")
    exiger(len(doubles) < .02 * nb_images, "Trop d'images répétées")
    mesure = ffmpeg(fichier, "-vn", "-af", "ebur128=peak=true", "-f", "null", rapport=True)
    lufs = float(re.findall(r"\bI:\s*(-?[\d.]+)\s*LUFS", mesure)[-1])
    crete = float(re.findall(r"\bPeak:\s*(-?[\d.]+)\s*dBFS", mesure)[-1])
    exiger(crete < 0., "Crête vraie saturée")
    print(fichier.name, nb_images, "images,", len(doubles), "doublons,", lufs, "LUFS,", crete, "dBTP")
    print("Retard maximal", max(abs(m["retard_echantillons"]) for m in mesures), "échantillon(s)")
    return {"fichier": fichier.name, "flux": info, "images_repetees": doubles, "lufs": lufs,
            "crete_dbtp": crete, "plans": mesures}


def verifier(dossier, vmaf):
    rapport = lire(dossier / "rapport.json")
    nb_images = rapport["images"]
    with wave.open(str(dossier / "son.wav")) as original:
        exiger(original.getframerate() == 48000 and original.getnchannels() == 2 and
               original.getsampwidth() == 2, "Format du mix source incorrect")
        reference = pcm(original.readframes(original.getnframes()))
    exiger(len(reference) == nb_images * 800, "Durée du mix source incorrecte")
    sources = {}
    suivant = 0
    for p in rapport["edl"]:
        nom = p["nom"]
        exiger(re.fullmatch(r"[a-zA-Z0-9_-]+", nom), "Nom de prise non valable")
        exiger(p["t"] == suivant and p["n"] > 0, "Chronologie discontinue")
        suivant += p["n"]
        if nom in sources:
            continue
        prise = RACINE / nom
        origine = lire(prise / "rapport.json")
        exiger(origine["empreinte"] == rapport["empreinte"] and origine["termine"] and not origine["erreurs"],
                "Les prises ne partagent pas toutes la même version du jeu")
        sources[nom] = imagettes(prise / "image.mp4")
    exiger(suivant == nb_images, "Durée du montage différente de la somme des plans")
    principal = dossier / "Fangshift.mp4"
    hauteur = next(s["height"] for s in rapport["flux"] if s["codec_type"] == "video")
    document = {"empreinte_jeu": rapport["empreinte"], "images": nb_images, "secondes": nb_images / 60.}
    document["principal"] = sonder(principal, hauteur, nb_images, reference, sources, rapport["edl"], rapport)
    if "mobile" in rapport:
        mobile = dossier / "Fangshift-mobile.mp4"
        document["mobile"] = sonder(mobile, 720, nb_images, reference, sources, rapport["edl"], rapport["mobile"])
        if vmaf:
            # La référence redimensionnée reprend le filtre du transcodage.
            filtres = ("[1:v]scale=1280:720:flags=lanczos+accurate_rnd[reference];"
                       "[0:v][reference]libvmaf=n_threads=4:n_subsample=4:log_fmt=json:log_path=vmaf.json")
            ffmpeg(mobile, "-threads", "3", "-i", principal.name, "-an", "-lavfi", filtres,
                   "-f", "null", rapport=True)
            valeurs = [m["metrics"]["vmaf"] for m in lire(dossier / "vmaf.json")["frames"]]
            niveau = {"images": len(valeurs), "moyenne": float(np.mean(valeurs)),
                      "centile_5": float(np.percentile(valeurs, 5))}
            print("VMAF mobile", round(niveau["moyenne"], 2), "sur", len(valeurs), "images")
            document["vmaf_mobile"] = niveau
    (dossier / "verification.json").write_text(json.dumps(document, indent=2, ensure_ascii=False), encoding="utf-8")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--nom", default="masques", help="Nom du dossier de montage")
    parser.add_argument("--vmaf", action="store_true", help="Mesure de qualité du 720p, demande FFmpeg avec libvmaf")
    args = parser.parse_args()
    exiger(re.fullmatch(r"[a-zA-Z0-9][a-zA-Z0-9_-]{0,40}", args.nom), "Nom de montage non valable")
    verifier(RACINE / args.nom, args.vmaf)
