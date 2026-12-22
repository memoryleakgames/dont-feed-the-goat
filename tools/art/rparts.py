# render every part to its own cropped picture: python rparts.py man|goat outdir px_per_unit [only]
from lib import *
import lib,json,os,time
who,OUT,K=sys.argv[1],sys.argv[2],float(sys.argv[3]);only=sys.argv[4].split(',') if len(sys.argv)>4 else None
P,piv,rz=__import__('gparts' if who=='goat' else 'mparts',fromlist=['x']).__dict__[who+'_parts']()
if only:
    for n in list(P):
        if n not in only:P.pop(n)
keep=set();E={}
def kids(o):
    yield o
    for c in o.children:yield from kids(c)
for n,o in P.items():E[n]=[x for q in o for x in kids(q)];keep|=set(E[n]);group(o,rot=(0,0,rz))
lib._jobs[:]=[j for j in lib._jobs if j[0] in keep]
S=6.4;cx,cz=.2,2.15
cd=bpy.data.cameras.new('c');cd.type='ORTHO';cd.ortho_scale=S;co=bpy.data.objects.new('c',cd);co.location=(cx,-15,cz);co.rotation_euler=(math.pi/2,0,0);col.objects.link(co);sc.camera=co
light((-4,-8,7),(0,0,1.5),2.5,900,(1,.94,.86));light((5,-8,3),(0,0,1.5),4,420,(.9,.9,1));light((0,3,6),(0,0,2),2,260,(1,.85,.7))
sc.render.film_transparent=True;sc.render.image_settings.color_mode='RGBA'
R=Matrix.Rotation(rz,4,'Z');px=round(S*K);os.makedirs(OUT,exist_ok=True)
meta={'K':K,'px':px,'ox':cx-S/2,'oz':cz+S/2,'piv':{k:[round((R@Vector(v)).x,4),v[2]] for k,v in piv.items()}}
json.dump(meta,open(f'{OUT}/{who}.json','w'))
first=True
for n in P:
    t=time.time()
    for o in keep:o.hide_render=o not in E[n]
    f=f'{OUT}/{who}_{n}.png'
    if first:render(f,px,px,14,.5,(.55,.5,.55),.5);first=False
    else:sc.render.filepath=f;bpy.ops.render.render(write_still=True)
    print(n,round(time.time()-t,1),flush=True)
