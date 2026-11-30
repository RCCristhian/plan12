import os,glob,json
d=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..')
names=sorted({os.path.basename(f)[:-7] for f in glob.glob(os.path.join(d,'art','*_a.webp')) if os.path.exists(f[:-7]+'_b.webp')})
open(os.path.join(d,'js','art.js'),'w').write('/* Ilustraciones de ejercicios (Gemini): art/<anim>_a.webp (inicio) y _b.webp (final). Generado por art_src/build_list.py */\n"use strict";\nconst ART = new Set('+json.dumps(names)+');\n')
print(len(names),names)
