from lib import *
def man():
    SK='#e9a37c';skin=mat('fleece',SK);fl=mat('plaid','#c4362f','#3b2430');den=mat('denim','#3f618f');gold=mat('yarn','#e0a23a');gin=mat('yarn','#b4521f');lea=mat('leather','#7a4526');dark=mat('felt','#33262c')
    with Rec() as R:
        # boots
        for s in(-1,1):
            x=.27*s;b=blend([ell((x,-.02,.2),(.19,.22,.2)),ell((x+.03*s,-.27,.15),(.2,.26,.14)),ell((x,.02,.4),(.17,.19,.2))],.025,6,lea)
            paint(blend([ell((x+.02*s,-.16,.035),(.235,.42,.05))],.02,3),mat('leather','#e6d2ae'))
            t=bvh(b)
            for i in range(4):
                z=.23+i*.075;y=[p for p in[front(t,x-.07,z+.02,.008),front(t,x,z,.02),front(t,x+.07,z+.02,.008)] if p]
                if len(y)==3:paint(tube([p[:] for p in y],.013,2),mat('yarn','#f3e3bd'))
            fuzz(paint(tube([(x+.17*math.cos(a),.02+.185*math.sin(a),.58) for a in[i*math.pi/6 for i in range(12)]],.05,4,cyc=True),mat('knit','#e7dcc4')),500,.03)
        # jeans
        legs=blend([tube([(.27*s,.02,.62),(.31*s,-.03,.85),(.24*s,0,1.15)],[.19,.215,.27]) for s in(-1,1)]+[ell((0,.02,1.2),(.5,.4,.27))],.03,7,den,.05,4)
        for s in(-1,1):paint(tube([(.27*s+.205*math.cos(a),.02+.215*math.sin(a),.66+.012*math.sin(3*a)) for a in[i*math.pi/8 for i in range(16)]],.055,4,cyc=True),mat('denim','#8fb0d6'))
        T=bvh(legs);th=mat('yarn','#e8a23c');stitches(T,[(0,1.32),(.03,1.05)],th,.045,.03,.007);stitches(T,[(-.43,1.2),(-.34,.72)],th,.045,.03,.007)
        for s in(-1,1):stitches(T,[(.44*s,1.12),(.28*s,1.1),(.2*s,1.3)],th,.045,.03,.007)
        kn=paint(blend([ell((.3,-.185,.86),(.12,.05,.11))],.02,2),mat('felt','#d9b13b'));t=bvh(kn);stitches(t,[(.2,.93),(.4,.93),(.4,.78),(.2,.78),(.2,.93)],dark,.03,.035,.008)
        # flannel shirt: one skin with sleeves
        body=[ell((0,-.05,1.52),(.56,.47,.42)),ell((0,0,1.86),(.45,.36,.36)),ell((0,0,2.1),(.3,.26,.2))]
        armR=tube([(.36,-.02,2.0),(.7,-.12,1.78),(.78,-.42,1.72),(.55,-.62,2.02)],[.2,.185,.17,.15]);armL=tube([(-.36,0,2.0),(-.78,.0,1.88),(-1.02,-.12,1.62),(-1.2,-.3,1.72)],[.2,.18,.165,.15])
        shirt=blend(body+[armR,armL],.03,7,fl,.075,3.2);fuzz(shirt,5000,.014,r=.0022,kids=5);S=bvh(shirt)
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
        # hands: mitts with real fingers
        def hand(w,dirs,palm):
            ps=[ell(w,palm)]
            for d,l,r in dirs:
                e=Vector(w)+Vector(d).normalized()*l;m=Vector(w)+Vector(d).normalized()*l*.55+Vector((0,-.02,.015));ps.append(tube([w,m[:],e[:]],[r*1.05,r,r*.9],4));ps.append(ell(e,r*.93,seg=16))
            return fuzz(blend(ps,.014,4,skin),1400,.014,r=.002,kids=5)
        hand((.42,-.75,2.24),[((-.75,-.05,.62),.3,.055),((-.62,-.3,.42),.33,.055),((.35,-.3,.85),.24,.05),((.6,-.2,.65),.22,.048)],(.13,.1,.13))
        hand((-1.3,-.4,1.84),[((-.5,-.15,.8),.27,.052),((-.05,-.2,.95),.29,.052),((.45,-.2,.8),.26,.05),((-.95,-.1,.1),.22,.055)],(.13,.09,.13))
        for c,n in(((.52,-.655,2.1),(-.35,-.35,.85)),((-1.23,-.33,1.755),(-.5,-.4,.7))):
            v=Vector(n).normalized();a=v.orthogonal().normalized();b=v.cross(a);paint(tube([(Vector(c)+a*.13*math.cos(k)+b*.13*math.sin(k))[:] for k in[i*math.pi/6 for i in range(12)]],.04,4,cyc=True),mat('plaid','#7d1f22','#3b2430'))
        # head: one fleece skin, soft jaw and cheeks, sewn seam
        head=blend([ell((0,.02,2.86),(.47,.43,.46)),ell((0,-.06,2.58),(.48,.43,.32)),ell((.24,-.27,2.6),(.2,.18,.17)),ell((-.24,-.27,2.6),(.2,.18,.17)),ell((.48,.03,2.72),(.08,.1,.14),(0,.25,.3)),ell((-.48,.03,2.72),(.08,.1,.14),(0,-.25,-.3))],.028,9,skin)
        H=bvh(head);head.vertex_groups.new(name='all');fuzz(head,6000,.016,r=.002,kids=6)
        nose=paint(blend([ell((.02,-.55,2.66),(.15,.17,.14)),ell((.02,-.45,2.75),(.09,.11,.12))],.02,5),mat('fleece','#de7f62'));fuzz(nose,900,.014,r=.002,kids=5)
        for s in(-1,1):o=ell(front(H,.3*s,2.6,-.015),(.1,.03,.08));paint(o,mat('felt','#e2805f'));fuzz(o,250,.02,r=.002)
        # eyes with sewn lids, looking at the goat, disgusted
        for s in(-1,1):
            c=Vector((.19*s,-.36,2.93));r=.165;paint(ell(c,r),mat('gloss','#fffdf6'));d=Vector((.62,-.78,-.05)).normalized();q=ell(c+d*r*.93,(.075,.075,.02));act(q);q.data.transform(Matrix.Translation(-(c+d*r*.93)));q.rotation_euler=d.to_track_quat('Z','Y').to_euler();q.location=c+d*r*.95;paint(q,mat('gloss','#15101a'))
            h=ell(c+d*r*1.07+Vector((-.03,-.0,.035)),.016);paint(h,mat('gloss','#ffffff',em=1))
            fuzz(lid(c,r*1.06,(-.02,(.16 if s<0 else -.1),0),skin,.3),350,.012,r=.002,kids=4);fuzz(lid(c,r*1.06,(math.pi,0,0),skin,.62),250,.012,r=.002,kids=4)
            a=[(.05*s,3.09),(.18*s,3.17+(.04 if s<0 else 0)),(.34*s,3.1+(.05 if s<0 else -.02))];pp=[(x,-.5+abs(x)*.35,z) for x,z in a];fuzz(paint(tube(pp,[.02,.035,.018],4),gin),120,.03,r=.01,kids=0,taper=.85,along=(.012*s,-.004,.008),rnd=.2)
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
        paint(ell((.02,-.47,2.42),(.1,.05,.035)),mat('felt','#5e1730'))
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
    return [o for o in R.objs if o.parent is None]
if __name__=='__main__':
    g=group(man(),rot=(0,0,.45))
    bpy.ops.mesh.primitive_plane_add(size=20,location=(0,3,0),rotation=(math.pi/2,0,0));paint(bpy.context.object,mat('felt','#54405f'));bpy.ops.mesh.primitive_plane_add(size=20);paint(bpy.context.object,mat('felt','#8a5a3a'))
    light((-3,-6,6),(0,0,2),2.5,420,(1,.93,.84));light((4,-4,3),(0,0,2),3,120,(.8,.86,1));light((2.5,2,4.5),(0,0,2.6),1,160,(1,.75,.5))
    camera((0,-9.5,2.4),(0,0,1.95),72);render('/tmp/art/man.png',620,720,14)
