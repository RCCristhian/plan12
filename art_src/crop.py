"""Recorta hojas de Gemini (2 columnas x N filas: inicio | final) en art/<anim>_a.webp y _b.webp
Uso: python3 crop.py hoja.jpg anim1 anim2 [anim3]"""
import sys, os
from PIL import Image, ImageStat
src=sys.argv[1]; names=sys.argv[2:]; out=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','art')
im=Image.open(src).convert('RGB'); W,H=im.size; n=len(names)
def darkline(axis_len,get):
    # busca la línea divisoria más oscura cerca del centro esperado
    pass
rows=[(round(H*i/n),round(H*(i+1)/n)) for i in range(n)]
cols=[(0,W//2),(W//2,W)]
m=10
for (y0,y1),name in zip(rows,names):
    for (x0,x1),suf in zip(cols,['a','b']):
        c=im.crop((x0+m,y0+m,x1-m,y1-m))
        w=480; h=round(c.size[1]*w/c.size[0])
        c=c.resize((w,h),Image.LANCZOS)
        c.save(os.path.join(out,f'{name}_{suf}.webp'),'WEBP',quality=80,method=6)
import subprocess;subprocess.run([sys.executable,os.path.join(os.path.dirname(os.path.abspath(__file__)),'square.py')]+[os.path.join(out,f'{n}_{s}.webp') for n in names for s in 'ab'])
print('ok',[f'{n}_a/b' for n in names])
