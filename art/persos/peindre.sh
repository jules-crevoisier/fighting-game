#!/bin/bash
# Rig de l'outil Kata → personnage du jeu : relire, peindre, assembler.
#   art/persos/peindre.sh drisse rig.glb reperage.glb
set -e
cd "$(dirname "$0")/../.."
t=$(mktemp -d)
python3 art/persos/depuis_rig.py "$2" "$t/m.npz"
python3 art/persos/peinture.py "$t/m.npz" "$3" "art/persos/$1.json" "$t/p.npz" "assets/persos/$1-encres.png"
python3 art/persos/assembler.py "$t/p.npz" "$2" "assets/persos/$1.glb"
