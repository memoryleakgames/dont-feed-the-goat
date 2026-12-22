import bpy,bmesh,math,random,sys
from mathutils import Vector,Matrix,Euler
from mathutils.bvhtree import BVHTree
bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene;col=sc.collection
random.seed(7)
def hx(h):
    f=lambda c:(c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4);h=h.lstrip('#');return tuple(f(int(h[i:i+2],16)/255) for i in(0,2,4))+(1,)
def mul(c,k):return tuple(min(1,v*k) for v in c[:3])+(1,)
_m={}
def mat(kind,h,h2=None,s=1,em=0):
    """felt, fleece, cord(uroy), tweed, denim, plaid, knit, leather, gloss, yarn, roving"""
    key=(kind,h,h2,s,em)
    if key in _m:return _m[key]
    m=bpy.data.materials.new(kind+h);m.use_nodes=True;N=m.node_tree.nodes;L=m.node_tree.links;p=N['Principled BSDF'];c=hx(h)
    def nd(t,**k):
        x=N.new(t)
        for a,b in k.items():setattr(x,a,b)
        return x
    co=nd('ShaderNodeTexCoord').outputs['Object']
    def noise(sc_,d=4,vec=None):
        t=nd('ShaderNodeTexNoise');t.inputs['Scale'].default_value=sc_;t.inputs['Detail'].default_value=d;L.new(vec or co,t.inputs['Vector']);return t.outputs['Fac']
    def math_(op,a,b=0,c_=None):
        x=nd('ShaderNodeMath',operation=op)
        for i,v in enumerate((a,b,c_)):
            if v is None:continue
            if isinstance(v,(int,float)):x.inputs[i].default_value=v
            else:L.new(v,x.inputs[i])
        return x.outputs[0]
    def mix(f,a,b,mode='MIX'):
        x=nd('ShaderNodeMix',data_type='RGBA',blend_type=mode)
        for i,v in((0,f),(6,a),(7,b)):
            if isinstance(v,(int,float,tuple)):x.inputs[i].default_value=v
            else:L.new(v,x.inputs[i])
        return x.outputs[2]
    def ramp(f,lo,hi):
        x=nd('ShaderNodeMapRange');x.inputs[1].default_value=lo;x.inputs[2].default_value=hi;L.new(f,x.inputs[0]);return x.outputs[0]
    sep=nd('ShaderNodeSeparateXYZ');L.new(co,sep.inputs[0]);X,Y,Z=sep.outputs
    base=None;bump=None;bs=.5;bd=.02;rough=1;sheen=.45
    if kind in('felt','fleece'):
        n=noise(9,3);f=noise(120,3);base=mix(ramp(n,.3,.7),mul(c,.84),mul(c,1.1));base=mix(math_('MULTIPLY',ramp(f,.55,.75),.35),base,mul(c,1.45));bump=math_('ADD',f,math_('MULTIPLY',noise(28,4),1.4));bd=.018
    elif kind=='cord':
        w=math_('SINE',math_('MULTIPLY',math_('ADD',X,math_('MULTIPLY',noise(3,2),.05)),2*math.pi*13*s));base=mix(ramp(w,-1,.6),mul(c,.5),mul(c,1.12));base=mix(math_('MULTIPLY',noise(50),.4),base,mul(c,.7));bump=math_('ADD',w,math_('MULTIPLY',noise(110),.7));bd=.022;sheen=.7
    elif kind=='tweed':
        u=math_('SINE',math_('MULTIPLY',math_('ADD',X,Z),2*math.pi*24));v=math_('SINE',math_('MULTIPLY',math_('SUBTRACT',X,Z),2*math.pi*24));w=math_('MULTIPLY',u,v)
        base=mix(ramp(w,-.7,.7),mul(c,.66),mul(c,1.15));vo=nd('ShaderNodeTexVoronoi');vo.inputs['Scale'].default_value=17;L.new(co,vo.inputs['Vector']);fl=math_('LESS_THAN',vo.outputs['Distance'],.17);base=mix(math_('MULTIPLY',fl,.85),base,vo.outputs['Color'] if False else hx(h2 or '#dfe6f2'));bump=math_('ADD',w,math_('MULTIPLY',noise(60),1.3));bd=.014
    elif kind=='denim':
        w=math_('SINE',math_('MULTIPLY',math_('ADD',X,math_('MULTIPLY',Z,.6)),2*math.pi*44));base=mix(ramp(w,-1,1),mul(c,.6),mul(c,1.25));base=mix(math_('MULTIPLY',ramp(noise(3.5,5),.42,.72),.55),base,mul(c,2.1));bump=math_('ADD',w,math_('MULTIPLY',noise(5,3),5));bd=.012;sheen=.1
    elif kind=='plaid':
        def band(v,fr,wd,ph=0):return math_('GREATER_THAN',math_('SINE',math_('MULTIPLY',math_('ADD',v,ph),2*math.pi*fr)),wd)
        a=band(X,3.1,.1);b=band(Z,3.1,.1);base=mix(math_('MULTIPLY',a,.55),c,hx(h2));base=mix(math_('MULTIPLY',b,.55),base,hx(h2));t1=band(X,3.1,.965,.02);t2=band(Z,3.1,.965,.02);base=mix(math_('MULTIPLY',math_('MAXIMUM',t1,t2),.8),base,hx('#f3dfae'))
        w=math_('SINE',math_('MULTIPLY',math_('ADD',X,Z),2*math.pi*48));base=mix(math_('MULTIPLY',noise(70),.35),base,mul(c,.5));bump=math_('ADD',math_('MULTIPLY',w,.4),math_('ADD',math_('MULTIPLY',noise(6,3),7),noise(90)));bd=.012
    elif kind=='leather':
        base=mix(ramp(noise(6,5),.3,.7),mul(c,.6),mul(c,1.3));bump=noise(55,5);bd=.012;rough=.5;sheen=0
    elif kind=='wood':
        w=noise(5,5);g=nd('ShaderNodeMapping');g.inputs['Scale'].default_value=(14,14,1.1) if s==1 else (1.1,14,14);L.new(co,g.inputs['Vector']);w=noise(2.2,6,g.outputs[0]);base=mix(ramp(w,.35,.65),mul(c,.5),mul(c,1.25));bump=w;bd=.04;rough=.75;sheen=0
    elif kind=='gloss':rough=.12;sheen=0;p.inputs['Coat Weight'].default_value=.5
    elif kind=='metal':rough=.28;sheen=0;p.inputs['Metallic'].default_value=1
    else: # yarn, wool, roving
        base=mix(ramp(noise(7,2),.3,.7),mul(c,.86),mul(c,1.12));bump=noise(70);sheen=.3
    if base is None:p.inputs['Base Color'].default_value=c
    else:L.new(base,p.inputs['Base Color'])
    if bump is not None:
        b=nd('ShaderNodeBump');b.inputs['Strength'].default_value=bs;b.inputs['Distance'].default_value=bd;L.new(bump,b.inputs['Height']);L.new(b.outputs[0],p.inputs['Normal'])
    p.inputs['Roughness'].default_value=rough;p.inputs['Specular IOR Level'].default_value=.5 if rough<.8 else .12;p.inputs['Sheen Weight'].default_value=sheen;p.inputs['Sheen Roughness'].default_value=.5
    if em:p.inputs['Emission Color'].default_value=c;p.inputs['Emission Strength'].default_value=em
    _m[key]=m;return m
Q=1.0 # hair density multiplier
_jobs=[]
def fuzz(o,*a,**k):_jobs.append((o,a,k));return o
def _fuzz(o,n,ln,grav=0,curl=0,r=.0035,kids=8,seed=1,along=None,clump=0,rnd=.35,taper=.3,vg=None):
    md=o.modifiers.new('h','PARTICLE_SYSTEM');s=md.particle_system.settings;s.type='HAIR';s.count=max(1,int(n*Q));s.hair_length=ln;s.use_advanced_hair=True;s.hair_step=5;s.render_step=4;s.display_step=3
    s.brownian_factor=ln*rnd;s.normal_factor=ln*.25;a=along or(0,0,-grav*ln);s.object_align_factor=a;s.root_radius=r;s.tip_radius=r*taper;s.radius_scale=1
    if kids:s.child_type='INTERPOLATED';s.rendered_child_count=kids;s.child_percent=0;s.roughness_2=ln*.4;s.roughness_endpoint=ln*.3;s.clump_factor=clump
    if curl:s.kink='CURL';s.kink_amplitude=curl;s.kink_frequency=3
    md.particle_system.seed=seed
    if vg:md.particle_system.vertex_group_density=vg
    return o
def act(o):
    bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o
def smooth(o):
    for p in o.data.polygons:p.use_smooth=True
    return o
def ell(p,s,rot=(0,0,0),seg=32):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg,ring_count=seg*2//3,location=p,rotation=rot);o=bpy.context.object;o.scale=s if hasattr(s,'__len__') else(s,)*3;bpy.ops.object.transform_apply(location=True,rotation=True,scale=True);return smooth(o)
def tube(pts,r,res=5,order=4,cyc=False,rs=6):
    cu=bpy.data.curves.new('c','CURVE');cu.dimensions='3D';cu.bevel_depth=1;cu.bevel_resolution=res;cu.use_fill_caps=True;cu.resolution_u=rs;sp=cu.splines.new('NURBS');sp.points.add(len(pts)-1);sp.use_endpoint_u=not cyc;sp.use_cyclic_u=cyc;sp.order_u=min(order,len(pts))
    if not hasattr(r,'__len__'):r=[r]*len(pts)
    for i,(q,a) in enumerate(zip(pts,r)):sp.points[i].co=(*q,1);sp.points[i].radius=a
    o=bpy.data.objects.new('t',cu);col.objects.link(o);act(o);bpy.ops.object.convert(target='MESH');return smooth(bpy.context.object)
def cords(L,r,m,res=2):
    cu=bpy.data.curves.new('c','CURVE');cu.dimensions='3D';cu.bevel_depth=r;cu.bevel_resolution=res;cu.use_fill_caps=True;cu.resolution_u=4
    for pts in L:
        sp=cu.splines.new('NURBS');sp.points.add(len(pts)-1);sp.use_endpoint_u=True;sp.order_u=min(4,len(pts))
        for i,q in enumerate(pts):sp.points[i].co=(*q,1)
    o=bpy.data.objects.new('k',cu);col.objects.link(o);cu.materials.append(m);return o
def paint(o,m):o.data.materials.clear();o.data.materials.append(m);return o
def blend(objs,vox=.035,it=8,m=None,wr=0,ws=3):
    """fuse pieces into one sewn-looking skin; wr adds cloth wrinkles"""
    act(objs[0])
    for o in objs:o.select_set(True)
    bpy.ops.object.join();o=bpy.context.object;md=o.modifiers.new('r','REMESH');md.mode='VOXEL';md.voxel_size=vox;bpy.ops.object.modifier_apply(modifier='r')
    md=o.modifiers.new('s','SMOOTH');md.factor=.6;md.iterations=it;bpy.ops.object.modifier_apply(modifier='s')
    if wr:
        t=bpy.data.textures.new('w','CLOUDS');t.noise_scale=1/ws;t.noise_depth=2;md=o.modifiers.new('d','DISPLACE');md.texture=t;md.strength=wr;md.mid_level=.5;bpy.ops.object.modifier_apply(modifier='d')
    smooth(o)
    if m:paint(o,m)
    return o
def bvh(o):
    d=bpy.context.evaluated_depsgraph_get();b=bmesh.new();b.from_mesh(o.data);b.transform(o.matrix_world);t=BVHTree.FromBMesh(b);b.free();return t
def front(t,x,z,lift=.0,d=(0,1,0),o=None):
    h=t.ray_cast(Vector(o or(x,-6,z)),Vector(d));
    return None if h[0] is None else h[0]+h[1]*lift
def lay(t,xz,r,m,lift=.01,n=10,flat=None):
    """lay a cord or strap over a surface as seen from the front"""
    P=[]
    for(a,b)in zip(xz,xz[1:]):
        for i in range(n):q=i/n;P.append((a[0]+(b[0]-a[0])*q,a[1]+(b[1]-a[1])*q))
    P.append(xz[-1]);pts=[front(t,x,z,lift) for x,z in P];pts=[p for p in pts if p]
    return paint(tube([p[:] for p in pts],r,3),m)
def stitches(t,xz,m,ln=.07,gap=.055,r=.011,lift=.008):
    P=[]
    for(a,b)in zip(xz,xz[1:]):
        for i in range(40):q=i/40;P.append(front(t,a[0]+(b[0]-a[0])*q,a[1]+(b[1]-a[1])*q,lift))
    P=[p for p in P if p];acc=0;cur=[P[0]];on=True;out=[]
    for a,b in zip(P,P[1:]):
        acc+=(b-a).length
        if on:cur.append(b)
        if on and acc>ln:out.append([cur[0][:],((cur[0]+cur[-1])/2+Vector((0,-r*.8,0)))[:],cur[-1][:]]);on=False;acc=0
        elif not on and acc>gap:on=True;acc=0;cur=[b]
    return cords(out,r,m)
def lid(p,r,rot,m,open_=0.0): # half shell eyelid
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32,ring_count=20);o=bpy.context.object;b=bmesh.new();b.from_mesh(o.data);bmesh.ops.bisect_plane(b,geom=b.verts[:]+b.edges[:]+b.faces[:],plane_co=(0,0,open_),plane_no=(0,0,1),clear_inner=True);b.to_mesh(o.data);b.free()
    o.scale=(r,)*3;o.rotation_euler=rot;o.location=p;act(o);bpy.ops.object.transform_apply(location=True,rotation=True,scale=True);md=o.modifiers.new('s','SOLIDIFY');md.thickness=.03;md.offset=1;bpy.ops.object.modifier_apply(modifier='s');smooth(o);return paint(o,m)
def group(objs,loc=(0,0,0),rot=(0,0,0),s=1):
    e=bpy.data.objects.new('g',None);col.objects.link(e)
    for o in objs:
        if o.parent is None:o.parent=e
    e.location=loc;e.rotation_euler=rot;e.scale=(s,)*3;return e
class Rec: # collect everything made inside the block
    def __enter__(s):s.b=set(bpy.data.objects);return s
    def __exit__(s,*a):s.objs=[o for o in bpy.data.objects if o not in s.b]
def light(p,t,size,e,c,typ='AREA'):
    l=bpy.data.lights.new('a',typ);l.energy=e;l.color=c
    if typ=='AREA':l.size=size
    else:l.shadow_soft_size=size
    o=bpy.data.objects.new('a',l);o.location=p;o.rotation_euler=(Vector(t)-Vector(p)).to_track_quat('-Z','Y').to_euler();col.objects.link(o)
def camera(p,t,lens,f=None,fs=1.4):
    cd=bpy.data.cameras.new('c');cd.lens=lens;co=bpy.data.objects.new('c',cd);co.location=p;co.rotation_euler=(Vector(t)-Vector(p)).to_track_quat('-Z','Y').to_euler();col.objects.link(co);sc.camera=co
    if f:cd.dof.use_dof=True;cd.dof.focus_distance=f;cd.dof.aperture_fstop=fs
def render(out,w,h,spp,exp=.4,world=(.5,.45,.55),ws=.5):
    import time;t=time.time()
    bpy.context.view_layer.layer_collection.exclude=False
    for o,a,k in _jobs:_fuzz(o,*a,**k)
    print('fuzz',time.time()-t,len(_jobs),flush=True)
    W=bpy.data.worlds.new('w');sc.world=W;W.use_nodes=True;W.node_tree.nodes['Background'].inputs[0].default_value=(*world,1);W.node_tree.nodes['Background'].inputs[1].default_value=ws
    r=sc.render;r.engine='CYCLES';sc.cycles.samples=spp;sc.cycles.use_denoising=True;sc.cycles.max_bounces=6;sc.cycles.diffuse_bounces=4;r.resolution_x=w;r.resolution_y=h;sc.view_settings.view_transform='AgX';sc.view_settings.look='AgX - Punchy';sc.view_settings.exposure=exp;sc.cycles_curves.shape='RIBBONS';r.filepath=out;bpy.ops.render.render(write_still=True)
