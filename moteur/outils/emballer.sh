#!/bin/sh
# Fabrique le jeu Windows prêt à donner : outils/emballer.sh <dossier de sortie>
set -e
cd "$(dirname "$0")/.."
cargo build --release -p fangshift --target x86_64-pc-windows-gnu --target-dir target-win
# Les sons sont écrits en code : on les refait toujours, ils ne peuvent pas être périmés.
rm -rf donnees/sons
cargo run --release -p sonotheque -- donnees/sons
# Les voix et le public sont de vraies prises CC0, téléchargées une fois dans cache/prises.
node outils/prises.mjs donnees/sons
t=$(mktemp -d); d="$t/Fangshift"; mkdir -p "$d" "$1"; s=$(cd "$1" && pwd)
cp target-win/x86_64-pc-windows-gnu/release/fangshift.exe "$d/Fangshift.exe"
sed 's/$/\r/' LISEZMOI.txt > "$d/LISEZMOI.txt"
cp -r donnees "$d/"
(cd "$t" && zip -qr -5 Fangshift-PC.zip Fangshift)
cp "$t/Fangshift-PC.zip" "$s/Fangshift-PC.zip"; rm -r "$t"; ls -la "$s/Fangshift-PC.zip"
