"""Deja cada fotograma cuadrado (480x480) rellenando con el color de fondo del propio dibujo,
para que llene el recuadro de la app sin márgenes de otro color. Uso: python3 square.py [archivos...]"""
import sys, glob, os
from PIL import Image
files=sys.argv[1:] or glob.glob(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','art','*.webp'))
for f in files:
    im=Image.open(f).convert('RGB'); w,h=im.size
    if w==h==480: continue
    px=[im.getpixel((x,y)) for x in (1,w//2,w-2) for y in (1,h-2)]+[im.getpixel((1,h//2)),im.getpixel((w-2,h//2))]
    bg=tuple(sorted(c[i] for c in px)[len(px)//2] for i in range(3))
    s=max(w,h); c=Image.new('RGB',(s,s),bg); c.paste(im,((s-w)//2,(s-h)//2))
    c.resize((480,480),Image.LANCZOS).save(f,'WEBP',quality=80,method=6)
print('ok',len(files))
