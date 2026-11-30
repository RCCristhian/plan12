#!/bin/zsh
# grabflow.sh <anim>: toma ~/Downloads/flow_<anim>.png (webp de Flow), recorta los 2 paneles
cd /Users/acyz/Documents/plan12
for i in {1..20}; do [[ -f ~/Downloads/flow_$1.png ]] && break; sleep 1; done
[[ -f ~/Downloads/flow_$1.png ]] || { echo "NO DOWNLOAD $1"; exit 1; }
python3 -c "
from PIL import Image;im=Image.open('$HOME/Downloads/flow_$1.png').convert('RGB');im.save('art_src/ex_$1.jpg',quality=92);print('$1',im.size)" && rm ~/Downloads/flow_$1.png && python3 art_src/crop.py art_src/ex_$1.jpg $1 >/dev/null
