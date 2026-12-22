from lib import *
def man_parts():
    SK='#e9a37c';skin=mat('fleece',SK);fl=mat('plaid','#c4362f','#3b2430');den=mat('denim','#3f618f');gold=mat('yarn','#e0a23a');gin=mat('yarn','#b4521f');lea=mat('leather','#7a4526');dark=mat('felt','#33262c')
    P={}
    def part(n):
        class R(Rec):
            def __exit__(s,*a):Rec.__exit__(s,*a);P[n]=[o for o in s.objs if o.parent is None]
        return R()
    for s,nm in((-1,'legN'),(1,'legF')):
        with part(nm):
            x=.27*s
            x=.27*s;b=blend([ell((x,-.02,.2),(.19,.22,.2)),ell((x+.03*s,-.27,.15),(.2,.26,.14)),ell((x,.02,.4),(.17,.19,.2))],.025,6,lea)
            paint(blend([ell((x+.02*s,-.16,.035),(.235,.42,.05))],.02,3),mat('leather','#e6d2ae'))
            t=bvh(b)
            for i in range(4):
                z=.23+i*.075;y=[p for p in[front(t,x-.07,z+.02,.008),front(t,x,z,.02),front(t,x+.07,z+.02,.008)] if p]
                if len(y)==3:paint(tube([p[:] for p in y],.013,2),mat('yarn','#f3e3bd'))
            fuzz(paint(tube([(x+.17*math.cos(a),.02+.185*math.sin(a),.58) for a in[i*math.pi/6 for i in range(12)]],.05,4,cyc=True),mat('knit','#e7dcc4')),500,.03)
            leg=blend([tube([(.27*s,.02,.62),(.31*s,-.03,.85),(.25*s,0,1.18)],[.19,.215,.25])],.03,7,den,.05,4)
            paint(tube([(.27*s+.205*math.cos(a),.02+.215*math.sin(a),.66+.012*math.sin(3*a)) for a in[i*math.pi/8 for i in range(16)]],.055,4,cyc=True),mat('denim','#8fb0d6'))
            T=bvh(leg);th=mat('yarn','#e8a23c');stitches(T,[(.4*s,1.15),(.36*s,.74)],th,.045,.03,.007)
            if s>0:
                kn=paint(blend([ell((.3,-.185,.86),(.12,.05,.11))],.02,2),mat('felt','#d9b13b'));t=bvh(kn);stitches(t,[(.2,.93),(.4,.93),(.4,.78),(.2,.78),(.2,.93)],dark,.03,.035,.008)
    for n,g in enumerate((0,.24)):
        with part('torso%d'%n):
            hips=blend([ell((0,.02,1.26),(.47+g*.4,.37+g*.4,.2))],.03,7,den,.05,4)
            shirt=blend([ell((0,-.05-g*.5,1.52-g*.1),(.56+g,.47+g,.42+g*.5)),ell((0,0,1.86),(.45+g*.3,.36+g*.3,.36)),ell((0,0,2.1),(.3,.26,.2))],.03,7,fl,.075,3.2);fuzz(shirt,4000,.014,r=.0022,kids=5);S=bvh(shirt)
            # placket, buttons, collar, pocket
            lay(S,[(0,2.1),(.015,1.35)],.018,mat('felt','#7d1f22'),.0)
            for z in(1.98,1.8,1.62,1.45):
                p=front(S,.045,z,.02);bpy.ops.mesh.primitive_cylinder_add(radius=.035,depth=.02,location=p,rotation=(math.pi/2,0,0),vertices=20);paint(bpy.context.object,mat('gloss','#f2e6cf'))
            for s in(-1,1):paint(blend([ell((.15*s,-.27,2.13),(.15,.05,.075),(.2,.25*s,-.5*s))],.02,3),fl)
            # suspenders
            for s in(-1,1):
                q=[front(S,x*s,z,.02) for x,z in((.24,2.1),(.27,1.9),(.29,1.7),(.3,1.5),(.3,1.34))];q=[p for p in q if p]
                for d in(-.028,0,.028):paint(tube([(p.x+d,p.y,p.z) for p in q],.022,3),mat('leather','#5b3a22'))
                p=front(S,.3*s,1.36,.05);ell(p,(.05,.025,.05));paint(bpy.context.object,mat('metal','#d9a441'))
    def hands():
        pass
    def hand(w,dirs,palm):
        ps=[ell(w,palm)]
        for d,l,r in dirs:
            e=Vector(w)+Vector(d).normalized()*l;m=Vector(w)+Vector(d).normalized()*l*.55+Vector((0,-.02,.015));ps.append(tube([w,m[:],e[:]],[r*1.05,r,r*.9],4));ps.append(ell(e,r*.93,seg=16))
        return fuzz(blend(ps,.014,4,skin),1400,.014,r=.002,kids=5)
    def arm(pts,rad,w,dirs,palm,cuff):
        a=blend([tube(pts,rad)],.03,6,fl,.06,3.2);fuzz(a,1500,.014,r=.0022,kids=5);hand(w,dirs,palm)
        c,n=cuff;v=Vector(n).normalized();a=v.orthogonal().normalized();b=v.cross(a);paint(tube([(Vector(c)+a*.13*math.cos(k)+b*.13*math.sin(k))[:] for k in[i*math.pi/6 for i in range(12)]],.04,4,cyc=True),mat('plaid','#7d1f22','#3b2430'))
    with part('armF_idle'):arm([(.36,-.02,2.0),(.7,-.12,1.78),(.78,-.42,1.72),(.55,-.62,2.02)],[.2,.185,.17,.15],(.42,-.75,2.24),[((-.75,-.05,.62),.3,.055),((-.62,-.3,.42),.33,.055),((.35,-.3,.85),.24,.05),((.6,-.2,.65),.22,.048)],(.13,.1,.13),((.52,-.655,2.1),(-.35,-.35,.85)))
    with part('armN_idle'):arm([(-.36,0,2.0),(-.78,.0,1.88),(-1.02,-.12,1.62),(-1.2,-.3,1.72)],[.2,.18,.165,.15],(-1.3,-.4,1.84),[((-.5,-.15,.8),.27,.052),((-.05,-.2,.95),.29,.052),((.45,-.2,.8),.26,.05),((-.95,-.1,.1),.22,.055)],(.13,.09,.13),((-1.23,-.33,1.755),(-.5,-.4,.7)))
    for s,nm in((1,'armF_low'),(-1,'armN_low')):
        with part(nm):arm([(.36*s,-.02,2.0),(.6*s,-.03,1.8),(.68*s,-.12,1.5),(.64*s,-.26,1.24)],[.2,.185,.17,.15],(.63*s,-.32,1.06),[((-.25*s,-.2,-.9),.25,.052),((.02*s,-.2,-.95),.27,.052),((.28*s,-.1,-.9),.25,.05),((-.8*s,-.4,-.2),.2,.055)],(.13,.1,.13),((.64*s,-.28,1.2),(0,-.35,-.9)))
    def headp(kind):
        # head: one fleece skin, soft jaw and cheeks, sewn seam
        head=blend([ell((0,.02,2.86),(.47,.43,.46)),ell((0,-.06,2.58),(.48,.43,.32)),ell((.24,-.27,2.6),(.2,.18,.17)),ell((-.24,-.27,2.6),(.2,.18,.17)),ell((.48,.03,2.72),(.08,.1,.14),(0,.25,.3)),ell((-.48,.03,2.72),(.08,.1,.14),(0,-.25,-.3))],.028,9,skin)
        H=bvh(head);head.vertex_groups.new(name='all');fuzz(head,6000,.016,r=.002,kids=6)
        nose=paint(blend([ell((.02,-.55,2.66),(.15,.17,.14)),ell((.02,-.45,2.75),(.09,.11,.12))],.02,5),mat('fleece','#de7f62'));fuzz(nose,900,.014,r=.002,kids=5)
        for s in(-1,1):o=ell(front(H,.3*s,2.6,-.015),(.1,.03,.08));paint(o,mat('felt','#e2805f'));fuzz(o,250,.02,r=.002)
        LU,LD={'idle':(.3,.62),'blink':(-.1,.02),'open':(.45,.7),'happy':(.55,.25),'shock':(.8,.85),'chew':(.05,.5)}[kind]
        for s in(-1,1):
            c=Vector((.19*s,-.36,2.93));r=.165;paint(ell(c,r),mat('gloss','#fffdf6'));d=(Vector((.3,-.95,.05)) if kind in('shock',) else Vector((.62,-.78,-.05))).normalized();q=ell(c+d*r*.93,((.045,.045,.02) if kind=='shock' else (.075,.075,.02)));act(q);q.data.transform(Matrix.Translation(-(c+d*r*.93)));q.rotation_euler=d.to_track_quat('Z','Y').to_euler();q.location=c+d*r*.95;paint(q,mat('gloss','#15101a'))
            h=ell(c+d*r*1.07+Vector((-.03,-.0,.035)),.016);paint(h,mat('gloss','#ffffff',em=1))
            fuzz(lid(c,r*1.06,(-.02,(.16 if s<0 else -.1),0),skin,LU),350,.012,r=.002,kids=4);fuzz(lid(c,r*1.06,(math.pi,0,0),skin,LD),250,.012,r=.002,kids=4)
            up={'shock':.07,'happy':.05,'open':.05}.get(kind,0);a=[(.05*s,3.09),(.18*s,3.17+(.04 if s<0 else 0)),(.34*s,3.1+(.05 if s<0 else -.02))];pp=[(x,-.5+abs(x)*.35,z+up) for x,z in a];fuzz(paint(tube(pp,[.02,.035,.018],4),gin),120,.03,r=.01,kids=0,taper=.85,along=(.012*s,-.004,.008),rnd=.2)
        # round wire glasses
        wire=mat('metal','#3a2c22')
        for s in(-1,1):paint(tube([(.2*s+.2*math.cos(a),-.545+abs(math.cos(a))*.02,2.91+.19*math.sin(a)) for a in[i*math.pi/10 for i in range(20)]],.013,3,cyc=True),wire);paint(tube([(.4*s,-.52,2.94),(.5*s,-.2,2.93),(.5*s,.05,2.85)],.012,3),wire)
        paint(tube([(-.02,-.56,2.94),(.0,-.58,2.96),(.02,-.56,2.94)],.013,3),wire)
        # yarn beard and mustache
        bd=head.copy();bd.data=head.data.copy();bd.modifiers.clear();col.objects.link(bd);b=bmesh.new();b.from_mesh(bd.data)
        def keep(v):
            x,y,z=v;return z<2.62+max(0,abs(x)-.3)*1.3 and y<.14 and not(z>2.52 and abs(x)<.27)
        bmesh.ops.delete(b,geom=[f for f in b.faces if not keep(f.calc_center_median())],context='FACES');b.to_mesh(bd.data);b.free();paint(bd,gin);fuzz(bd,1700,.115,grav=.8,curl=.02,r=.013,kids=0,taper=.85,rnd=.45);fuzz(bd,1300,.05,grav=.5,r=.012,kids=0,taper=.85,seed=5)
        for s in(-1,1):
            o=paint(tube([(.02*s,-.53,2.52),(.17*s,-.55,2.49),(.33*s,-.44,2.42),(.4*s,-.38,2.48)],[.06,.085,.055,.015],4),gin);fuzz(o,420,.07,r=.012,kids=0,taper=.85,along=(.05*s,-.01,-.03),rnd=.2)
        big={'open':(.13,.11),'happy':(.19,.1),'shock':(.1,.13)}.get(kind)
        if big:
            z0=2.36;o=paint(blend([ell((.03,-.6,z0),(big[0],.07,big[1]))],.015,3),mat('felt','#5e1730'));paint(ell((.03,-.635,z0-big[1]*.45),(big[0]*.6,.05,big[1]*.4)),mat('felt','#e0627a'))
            if kind=='happy':paint(blend([ell((.03,-.65,z0+.065),(big[0]*.72,.025,.03))],.012,2),mat('felt','#fff8e8'))
        else:paint(ell((.02,-.47,2.42),(.1,.05,.035)),mat('felt','#5e1730'))
        # knitted beanie: real ribs, folded brim, slouch
        def lathe(prof,ribs,amp,m,tw=0):
            n=ribs*6;V=[];F=[]
            for j,(rx,z,cx,cy)in enumerate(prof):
                for i in range(n):
                    a=2*math.pi*i/n;rr_=rx+amp*(math.cos(a*ribs)+.35*math.cos(z*150+(i//6)*math.pi))*min(1,rx*3);V.append((cx+rr_*math.cos(a+tw*z),cy+rr_*.93*math.sin(a+tw*z),z))
            for j in range(len(prof)-1):
                for i in range(n):F.append((j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i))
            me=bpy.data.meshes.new('l');me.from_pydata(V,[],F);o=bpy.data.objects.new('l',me);col.objects.link(o);act(o);smooth(o);return paint(o,m)
        bm=mat('yarn','#2f8f86');prof=[]
        for i in range(60):
            u=i/59;z=3.12+u*.56;r=.505*math.sqrt(max(.0004,1-u**2.6));prof.append((r,z,-.1*u*u,.1*u+.03))
        hat=[lathe(prof,30,.013,bm)];pr=[]
        for i in range(40):
            a=-math.pi/2+math.pi*i/39;pr.append((.5+.055*math.cos(a),3.15+.13*math.sin(a),0,.03))
        hat.append(lathe(pr,34,.016,mat('yarn','#f0b23c')))
        for o in hat:fuzz(o,2600,.03,r=.002,kids=4)
        pom=ell((-.13,.14,3.76),.09);paint(pom,mat('yarn','#f0b23c'));fuzz(pom,900,.13,r=.007,kids=0,taper=.9,rnd=.15);hat.append(pom)
        # head lamp
        hat.append(paint(tube([(.56*math.cos(a),.03+.53*math.sin(a),3.16) for a in[i*math.pi/10 for i in range(20)]],.035,3,cyc=True),mat('leather','#3a2a26')))
        for r,d,y,m in((.13,.12,-.56,mat('metal','#c9c2b4')),(.105,.03,-.63,mat('gloss','#fff0b8',em=5))):
            bpy.ops.mesh.primitive_cylinder_add(radius=r,depth=d,location=(0,y,3.18),rotation=(math.pi/2-.1,0,0),vertices=40);o=bpy.context.object;b=o.modifiers.new('b','BEVEL');b.width=.02;b.segments=3;smooth(o);paint(o,m);hat.append(o)
        e=group(hat);e.location=(0,0,0);e.rotation_euler=(0,-.0,0)
    for n in('idle','blink','open','chew','happy','shock'):
        with part('head_'+n):headp(n)
    piv={'root':(0,0,0),'head':(0,0,2.3),'armN':(-.36,0,1.98),'armF':(.36,-.02,1.98),'legN':(-.25,0,1.18),'legF':(.25,0,1.18),'handN':(-.63,-.32,1.02),'handF':(.63,-.32,1.02),'mouth':(.03,-.6,2.38),'butt':(-.1,.4,1.15),'belly':(0,-.4,1.5)}
    return P,piv,.5
