#!/bin/zsh
# grab.sh <anim>: mueve la última descarga de Gemini a art_src/ex_<anim>.jpg y recorta los 2 fotogramas
cd /Users/acyz/Documents/plan12
setopt nullglob
for i in {1..25}; do f=(~/Downloads/Gemini_Generated_Image_*.jpeg(Nom[1])); [[ -n "$f" ]] && break; sleep 1; done
[[ -z "$f" ]] && { echo "NO DOWNLOAD"; exit 1; }
mv "$f" art_src/ex_$1.jpg && python3 art_src/crop.py art_src/ex_$1.jpg $1 >/dev/null && python3 -c "
from PIL import Image;im=Image.open('art_src/ex_$1.jpg');print('$1',im.size)"
