#!/bin/sh
# Reprend les livraisons du studio (jamais dans le dépôt, qui est public) : corps, matières, gestes, portraits, écluse.
# outils/studio.sh /mnt/project-files/studio
set -e
s=$1; d=$(dirname "$0")/../donnees
for i in ilse bastien; do
  case $i in ilse) b=murene ;; *) b=dogue ;; esac
  mkdir -p "$d/combattants/$i/gestes"
  cp -u "$s/animation/rigs/$i.glb" "$d/combattants/$i/modele.glb"
  cp -u "$s/personnages/$i"/*.png "$d/combattants/$i/"
  cp -u "$s/animation/$i/clips"/*.glb "$d/combattants/$i/gestes/"
  # Les gestes que Kata n'a pas encore refaits viennent des anciens combattants.
  cp --update=none "$s/animation/emprunts/$i"/*.glb "$d/combattants/$i/gestes/"
  # Remplacés par les gestes du studio, aux noms avec tiret bas.
  for g in airPunch airKick airUppercut airSmash airDash airHit lowGuard doubleJump; do rm -f "$d/combattants/$i/gestes/$g.glb"; done
  mkdir -p "$d/combattants/$i/bete"
  cp "$s/animation/betes/$b"/*.json "$d/combattants/$i/bete/"
done
mkdir -p "$d/portraits" "$d/betes"
cp -u "$s/interfaces/portraits"/*.webp "$d/portraits/"
cp -u "$s/personnages/betes"/*.json "$d/betes/"
cp -u "$s/arene/ecluse"/* "$d/decors/ecluse/"
