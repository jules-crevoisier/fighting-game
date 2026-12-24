"""Télécharge les sources CC0 de Poly Haven (https://polyhaven.com/license) dans un dossier hors du dépôt.
usage : python3 sources.py <dossier>"""
import json, os, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor

MODELES = {  # nom : définition
    "dutch_ship_large_01": "2k", "dutch_ship_medium": "2k", "ship_pinnace": "2k", "wooden_lantern_01": "1k", "Lantern_01": "1k",
    "lifebuoy": "1k", "ocean_buoy": "1k", "wine_barrel_01": "2k", "wooden_crate_01": "1k", "wooden_crate_02": "1k", "wooden_barrels_01": "1k",
    "Barrel_02": "1k", "coast_rocks_01": "1k", "modular_wooden_pier": "2k", "wooden_ladder": "1k", "wooden_bucket_01": "1k",
    "industrial_wall_lamp": "1k", "street_lamp_01": "1k", "rock_moss_set_01": "2k", "fern_02": "1k", "wicker_basket_01": "1k", "old_tyre": "1k",
    # ce qui traîne au pied de la porte et le long des murs
    "plastic_crate_01": "1k", "plastic_crate_02": "1k", "plastic_crate_03": "1k", "vintage_oil_lamp": "1k", "wine_bottles_01": "1k", "hand_truck": "1k", "portable_generator": "1k", "metal_jerrycan": "1k",
    "life_jacket": "1k", "can_rusted": "1k", "rubber_boots": "1k", "wooden_broom": "1k", "cardboard_box_01": "1k", "small_wooden_table_01": "1k", "wooden_bucket_02": "1k", "oil_tin": "1k", "WetFloorSign_01": "1k",
}
TEXTURES = {
    "medieval_blocks_02": "2k", "medieval_blocks_05": "2k", "mossy_stone_wall": "2k", "large_sandstone_blocks": "2k", "slab_tiles": "4k",
    "monastery_stone_floor": "4k", "stone_floor": "4k", "seaworn_stone_tiles": "4k", "cobblestone_floor_08": "2k", "wood_planks_dirt": "2k", "weathered_brown_planks": "2k",
    "dark_wooden_planks": "2k", "rusty_metal_02": "2k", "green_metal_rust": "2k", "rusty_painted_metal": "2k", "clay_roof_tiles_02": "2k", "grey_roof_tiles_02": "2k",
    "worn_plaster_wall": "2k", "blue_plaster_weathered": "2k", "yellow_plaster": "2k", "red_plaster_weathered": "2k", "brown_mud_02": "2k", "mossy_cobblestone": "2k",
    "worn_rock_natural_01": "2k", "wood_peeling_paint_weathered": "2k", "rusty_metal_05": "2k", "lichen_rock": "2k", "rough_linen": "1k", "concrete_moss": "2k", "castle_brick_07": "2k",
}
UA = {"User-Agent": "outil-decor/1.0"}

def lire(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120).read()
def poser(url, chemin):
    if os.path.exists(chemin):
        return
    os.makedirs(os.path.dirname(chemin), exist_ok=True)
    with open(chemin + ".part", "wb") as f:
        f.write(lire(url))
    os.rename(chemin + ".part", chemin)
def modele(d, nom, res):
    g = json.loads(lire(f"https://api.polyhaven.com/files/{nom}"))["gltf"]
    g = g.get(res) or g[sorted(g)[0]]
    g = g["gltf"]
    poser(g["url"], f"{d}/modeles/{nom}/{nom}.gltf")
    for k, v in g["include"].items():
        poser(v["url"], f"{d}/modeles/{nom}/{k}")
def texture(d, nom, res):
    j = json.loads(lire(f"https://api.polyhaven.com/files/{nom}"))
    for carte, court in (("Diffuse", "couleur"), ("nor_gl", "relief"), ("Rough", "rugosite"), ("Displacement", "hauteur")):
        if carte in j:
            c = j[carte]
            c = c.get(res) or c[sorted(c)[0]]
            poser(c["jpg"]["url"], f"{d}/textures/{nom}/{court}.jpg")

if __name__ == "__main__":
    d = sys.argv[1]
    with ThreadPoolExecutor(6) as p:
        for f, t in ((modele, MODELES), (texture, TEXTURES)):
            for nom, r in [(n, p.submit(f, d, n, v)) for n, v in t.items()]:
                try:
                    r.result()
                except Exception as e:
                    print("ÉCHEC", nom, e)
