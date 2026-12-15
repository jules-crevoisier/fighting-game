"""Nuancier des matières commun aux surfaces Blender et au moteur mobile."""
import functools, json
from pathlib import Path

FICHES = {"kiba":"kitsune_samurai","echo":"cyborg_200","smog":"stalker_960"}

@functools.lru_cache(maxsize=4)
def fiche(nom):
    if nom not in FICHES:
        return None
    projet=Path(__file__).resolve().parents[1]
    return json.loads((projet/"specs"/(FICHES[nom]+".3d_spec.json")).read_text(encoding="utf-8-sig"))


def lineaire(hexa):
    hexa=hexa.lstrip("#")
    def canal(c):
        x=int(c,16)/255.
        return x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4
    return tuple(canal(hexa[i:i+2]) for i in (0,2,4))+(1.,)


def palette(nom):
    if fiche(nom):
        return fiche(nom)["materials"]
    # Oni n'a pas de fiche métrique. Son atlas reste la référence visuelle.
    table={}
    for cle,teinte,m,r in (
            ("serge_violet","#793DC5",.0,.81), ("velours_aubergine","#42285F",.0,.85),
            ("doublure_nuit","#211035",.0,.76), ("carbone_mauve","#302745",.24,.42),
            ("graphite","#0D0918",.13,.63), ("acier_bruni","#51405C",.75,.33),
            ("ceramique_framboise","#DB245E",.27,.39), ("corail","#F72562",.37,.35),
            ("maille_orange","#CD6A4D",.0,.78), ("galon_bordeaux","#9B2E4D",.0,.79),
            ("onyx","#211B33",.11,.22), ("bronze","#A16B4C",.79,.34),
            ("ambre","#EFB476",.63,.24), ("satin_lilas","#BB93FF",.04,.45),
            ("maille_sombre","#282135",.0,.82), ("email_ivoire","#DEDDE5",.0,.31),
            ("iris_cyan","#64FAFF",.0,.21)):
        table[cle]={"hex":teinte,"linear_rgb":lineaire(teinte)[:3],"metallic":m,
                    "roughness":r,"emission_hex":"#000000","emission_strength":0.}
    table["iris_cyan"].update(emission_hex="#60FCFF",emission_strength=2.8)
    return table


def classement(nom, label, v, rang=0):
    """Associer les modules du patron aux familles et aux nuances de la fiche.
    Un module mixte (ex. yeux peints sur un masque) garde un masque local.
    """
    mot=label.casefold().removeprefix("passepoil • ")
    gauche=v[:,0].mean()>0
    morceaux_main=("main","doigt","pouce","gantelet")
    def a(*cles):
        return any(s in mot for s in cles)
    def ref(identifiant, decor="", variante="material_id"):
        modele=next(s for s in fiche(nom)["sub_meshes"] if s["id"]==identifiant)
        return modele["category"],modele[variante],decor,identifiant
    if nom=="kiba":
        if a("iris"): return ref("mask_optic_eyes")
        if a("diode","pupille","led","lumière"):
            if a("genou"): return ref("knee_emissive_disc")
            if a("cheville"): return ref("ankle_emissive_pivot_caps")
            return "limb","emissive_red_orange","",""
        if mot=="cou": return ref("head_neck_under")
        if a("masque","visière"): return ref("mask_kitsune_shell","led")
        if a("mâchoire • joint"): return ref("mask_kitsune_shell")
        if a("mâchoire"): return ref("mask_jaw_chin_guard")
        if a("capuche • doublure","capuche • couture"): return "garment_head","mask_carbon_black","","hood_white_cowl"
        if a("capuche"): return ref("hood_white_cowl")
        if a("pavillon","oreille"): return ref("hood_fox_ears","","accent_material_id" if a("pavillon") else "material_id")
        if a("kimono • liseré écru"): return "garment_torso","hood_haori_white","","tunic_shinobi_inner"
        if a("kimono","tunique"): return ref("tunic_shinobi_inner")
        if a("veste","revers"): return ref("haori_jacket_cropped")
        if a("manche"): return ref("haori_sleeves_short")
        if a("épaul"): return ref("pauldron_samurai_L","led")
        if a("sangle","harnais"): return ref("chest_back_harness","led")
        if a("coude","sous-bras"): return ref("arm_cyber_upper")
        if a("avant-bras"): return ref("forearm_armor_shell","led","accent_material_id" if a("poignet") else "material_id")
        if a("optique"): return ref("forearm_armor_shell","led","accent_material_id")
        if a(*morceaux_main):
            return ref("hand_cyber_articulated","","material_id" if a("gantelet") else "accent_material_id")
        if a("ceinture"): return ref("waist_belt_obi")
        if a("plastron"): return ref("kusazuri_center_front","led")
        if a("dossière","tablier • dos"): return ref("kusazuri_center_back","led")
        if a("cuissard"): return ref("kusazuri_hip_sides","led" if a("laçage") else "")
        if a("pan de lin"): return ref("waist_tattered_cloth")
        if a("sarouel"): return ref("pants_thigh_hakama")
        if a("genou • carénage"): return ref("knee_armor_housing","","accent_material_id")
        if a("genou"): return ref("knee_armor_housing","led" if a("liseré") else "")
        if a("grève"): return ref("shin_cyber_shell","","accent_material_id" if a("arc","ailette") else "material_id")
        if a("vérin"): return ref("calf_hydraulic_pistons")
        if a("tabi"): return ref("foot_tabi_mechanical","led" if a("liseré") else "",
                                  "accent_material_id" if a("spatule","jonc","pivot") else "material_id")
        return "accessoires","harness_scabbard_dark","",""
    if nom=="echo":
        if a("visière"): return ref("head_dark_void","led")
        if a("spirale","hud"): return ref("hud_eye_spiral_L")
        if a("filtre • lumière"): return "head_emissive","harness_armor_dark","led","gas_mask_respirator"
        if a("filtre","filtration","embout"): return ref("gas_mask_respirator","led")
        if a("clip de capuche"): return ref("hood_rib_clips_R")
        if a("capuche • cordon"): return ref("parka_collar_drawcords")
        if a("capuche"): return ref("hood_structured")
        if a("agrafe"): return ref("hood_rib_clips_R") if not gauche else ref("gas_mask_respirator")
        if a("boucle du col","col • clip","col • axe","col • anneau","col • œillet","col • attache"):
            return "garment_detail","harness_armor_dark","","collar_high_wrap"
        if a("col "): return ref("collar_high_wrap")
        if a("languette"): return ref("collar_pink_ribbon_R")
        if a("imperméable","rabat central") or mot=="rabat": return ref("parka_oversized_shell")
        if a("sous-veste"): return ref("parka_inner_skirt_hem")
        if a("épaule"): return ref("shoulder_armor_flaps","","accent_material_id" if a("boucle","raccord") else "material_id")
        if a("manche • serrage","manche • passant"):
            return ref("parka_sleeve_L" if gauche else "parka_sleeve_R","","accent_material_id")
        if a("manche","bord côtelé"): return ref("parka_sleeve_L","impression") if gauche else ref("parka_sleeve_R")
        if a(*morceaux_main,"poignet"): return ref("gloves_tactical")
        if a("sangle"): return ref("back_molle_grid" if a("dos") else "molle_chest_sling")
        if a("pochette"): return ref("hip_mag_pouch_L" if gauche else "hip_utility_pouch_R")
        if a("ruban"): return ref("hem_pink_ribbons")
        if a("sarouel","pantalon","pli • revers","pli • ourlet"): return ref("pants_cropped_baggy")
        if a("dragonne","câble"): return ref("pants_hanging_cable_loop")
        if a("genou"): return ref("knee_hinge_joint")
        if a("insert • vis"): return "leg_armor","steel_actuator","","shin_ribbed_segments"
        if a("tibia","prothèse","insert • cavalier"): return ref("shin_ribbed_segments")
        if a("servomoteur","cheville","vérin • patin"): return ref("ankle_hydraulic_actuator")
        if a("tarse","patte","talon","griffe"):
            return ref("foot_clawed_mechanical","","accent_material_id" if a("axe","roue","vis") else "material_id")
        if a("lacet","cordon"): return ref("parka_collar_drawcords")
        if a("attache •"): return "gear","harness_armor_dark","",""
        return "accessoires","harness_armor_dark","",""
    if nom=="smog":
        if a("basket • semelle","basket • tirette"): return ref("sneakers_lime_soles_heels")
        if a("sangle de basket"): return ref("sneakers_strapped_futuristic","","accent_material_id")
        if a("basket","chaussure"): return ref("sneakers_strapped_futuristic","led")
        if a("visière"): return ref("head_shadow_core","led")
        if a("œil","oeil"): return ref("eyes_green_pinpoint")
        if a("filtre • lumière"): return "head_emissive","backpack_hardware_dark","led","respirator_filter_rings_emissive"
        if a("filtre","filtration","embout","attache","col "): return ref("gas_mask_dual_canister","led")
        if a("capuche • cordon"): return ref("hood_rear_cords")
        if a("capuche"): return ref("hood_pointed_cowl")
        if a("lacet","sertissage"): return ref("hood_rear_cords")
        if a("antenne"): return ref("hood_side_antenna_clip_R")
        if a("flex","tuyau"): return "gear_emissive","backpack_hardware_dark","led","breathing_hoses_corrugated"
        if a("imperméable"): return ref("coat_oversized_body")
        if a("double patte"): return ref("coat_lapel_snap_plate")
        if a("manche"): return ref("coat_wide_sleeve_L") if gauche else ref("coat_wide_sleeve_R","impression")
        if a("poignet","bord côtelé"): return ref("coat_wide_cuffs")
        if a("diode"): return ref("gloves_tactical_dots","","accent_material_id")
        if a(*morceaux_main): return ref("gloves_tactical_dots")
        if a("sangle • boucle"): return ref("chest_harness_buckle_plate")
        if a("sangle"): return ref("chest_harness_diagonal")
        if a("bandoulière"): return ref("backpack_shoulder_straps")
        if a("pochette") and v[:,2].mean()>0 and not gauche: return ref("holster_pouch_hip_R")
        if a("sac • lien","sac • câble"): return "gear_cable","backpack_hardware_dark","",""
        if a("sac •","pochette"): return "gear","backpack_hardware_dark","",""
        if a("ruban","boucle de serrage"): return ref("hanging_straps_lime")
        if a("prise • sac"): return "gear","backpack_hardware_dark","",""
        if a("cordon"): return ref("coat_rear_hem_cords")
        if a("doublure • poncho","jupe"): return ref("utility_skirt_apron")
        if a("tricot"): return "leg_emissive","leggings_deep_black","led","ankle_pixel_bands"
        if a("legging"): return ref("leggings_slim_black","led")
        if a("pixel","cheville"): return ref("ankle_pixel_bands")
        if a("tirette","semelle"): return ref("sneakers_lime_soles_heels")
        return "accessoires","backpack_hardware_dark","",""
    # Oni a une palette issue des couleurs de son patron et 15 pivots moteur.
    def oni(famille,teinte):
        return famille,teinte,"",""
    if a("capuche"): return oni("garment_head","doublure_nuit" if a("doublure") else "velours_aubergine" if a("biais") else "serge_violet")
    if a("boîte crânienne"): return oni("head","graphite")
    if a("corne"): return oni("head_armor","carbone_mauve")
    if a("mandibule"): return oni("head","carbone_mauve")
    if a("masque","arcade","museau","menton"): return oni("head","ceramique_framboise")
    if a("iris"): return oni("head_emissive","iris_cyan")
    if a("émail","canine"): return oni("head","email_ivoire")
    if a("orbite","mâchoire"): return oni("head","graphite")
    if a("nuque"): return oni("body","graphite")
    if a("cordon"): return oni("gear_cable","maille_orange")
    if a("chapelet"): return oni("gear","onyx" if a("onyx") else "corail" if a("grenat") else "bronze")
    if a("justaucorps","empiècement • torse"): return oni("garment_torso","maille_sombre")
    if a("veste courte","revers"): return oni("garment_outer","graphite" if a("biais") else "doublure_nuit")
    if a("chevron"): return oni("garment_detail","corail")
    if a("pagne","lanière"): return oni("garment_lower","doublure_nuit")
    if a("obi"): return oni("armor_waist","galon_bordeaux" if a("corde") else
                            "bronze" if a("sertissage") else "ambre" if a("rivet") else "carbone_mauve")
    if a("cloche"): return oni("gear","bronze")
    if a("manche","épaule"): return oni("garment_outer","velours_aubergine")
    if a("coude","anneau","diode • poing"): return oni("limb","carbone_mauve")
    if a("gantelet"): return oni("limb","bronze" if a("tête") else "acier_bruni" if a("écaille") else "carbone_mauve")
    if a("paume"): return oni("limb","graphite")
    if a(*morceaux_main,"poignet","bord côtelé"): return oni("limb","graphite")
    if a("sarouel","braies","soufflet","guêtre"): return oni("garment_lower","graphite" if a("ganse") else "maille_sombre")
    if a("diode • semelle"): return oni("foot_emissive","carbone_mauve")
    if a("diode • axe"): return oni("leg_emissive","corail")
    if a("grève"): return oni("leg_armor","acier_bruni" if a("axe") else "carbone_mauve")
    if a("botte"): return oni("foot","graphite" if a("lacet") else "velours_aubergine" if a("tirette") else "carbone_mauve")
    if a("genou","servomoteur","axe"): return oni("leg_mech","acier_bruni")
    if a("prothèse","tibia"): return oni("leg_armor","carbone_mauve")
    if a("patte","tarse","talon"): return oni("foot","carbone_mauve")
    if a("câble"): return oni("gear_cable","graphite")
    return oni("accessoires","graphite")
