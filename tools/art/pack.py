# pack part pictures into one sheet per size + js/parts.js. Units: goat/man "felt units" (man is about 4 tall).
import json,sys,os
from PIL import Image
out=sys.argv[1];os.makedirs(out+'/art',exist_ok=True);M={}
def shelf(it,W):
    x=y=h=0;pos={}
    for n,im in sorted(it.items(),key=lambda q:-q[1].height):
        if x+im.width>W:x=0;y+=h+2;h=0
        pos[n]=(x,y);x+=im.width+2;h=max(h,im.height)
    return pos,y+h
for who in('goat','man'):
    m=json.load(open(f'hi/{who}.json'));names=[f[len(who)+1:-4] for f in sorted(os.listdir('hi')) if f.startswith(who+'_')]
    M[who]={'piv':m['piv']}
    for size,kb,kh in(('hi',130,130),('lo',62,92)):
        it={};fr={}
        for n in names:
            im=Image.open(f'hi/{who}_{n}.png').convert('RGBA');a=im.getchannel('A').point(lambda v:255 if v>6 else 0).getbbox();im=im.crop(a);k=kh if n.startswith(('head','horns','iron')) else kb
            if k!=130:im=im.resize((max(1,round(im.width*k/130)),max(1,round(im.height*k/130))),Image.LANCZOS)
            it[n]=im;fr[n]=[0,0,im.width,im.height,round(m['ox']+a[0]/130,3),round(m['oz']-a[1]/130,3),k]
        pos,H=shelf(it,1400 if size=='hi' else 900);S=Image.new('RGBA',(1400 if size=='hi' else 900,H))
        for n,(x,y) in pos.items():S.paste(it[n],(x,y));fr[n][:2]=x,y
        f=f'{out}/art/{who}-{size}.webp';S.save(f,'WEBP',quality=86,method=6,alpha_quality=88);print(f,S.size,os.path.getsize(f)//1024,'KB');M[who][size]=fr
open(out+'/js/parts.js','w').write('/* Made by tools/art/pack.py: where each felt part sits on its sheet.\n * frame: [x, y, w, h, left, top, pixels per unit]; piv: joints, in the same units (y is up). */\nwindow.GI = window.GI || {};\nGI.PARTS = '+json.dumps(M,separators=(',',':'))+';\n')
