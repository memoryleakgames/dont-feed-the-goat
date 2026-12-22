from lib import *
def goat():
    W='#f6ead2';wool=mat('yarn',W);short=mat('fleece',W);pink=mat('fleece','#e79c8c');hoof=mat('felt','#3d2c33');horn=mat('leather','#c08a4e')
    with Rec() as R:
        # one woolly skin: chest, belly, rump, neck and thighs
        body=blend([ell((.6,0,1.42),(.56,.5,.62)),ell((0,0,1.32),(.85,.62,.58)),ell((-.62,0,1.45),(.52,.5,.55)),tube([(.75,0,1.6),(1.05,0,2.0),(1.32,0,2.55)],[.46,.36,.3])]
          +[tube([(x,.27*s,1.2),(x+dx,.3*s,.78)],[.27,.17],order=2) for s in(-1,1) for x,dx in((.62,.04),(-.68,.06))],.04,9,wool)
        fuzz(body,4200,.07,grav=.42,curl=.035,r=.0065,kids=9,clump=.75,rnd=.7,taper=.6);fuzz(body,3500,.045,grav=.0,curl=.02,r=.0045,kids=8,seed=4,rnd=.8,clump=.4)
        B=bvh(body)
        tl=blend([tube([(-1.02,0,1.72),(-1.24,0,1.95),(-1.3,0,2.2)],[.13,.13,.05])],.025,4,wool);fuzz(tl,700,.07,r=.006,kids=8,clump=.6,along=(-.02,0,.05),rnd=.4)
        for s in(-1,1):
            for x,dx in((.66,.0),(-.62,-.03)):
                y=.31*s;l=blend([tube([(x,y,.85),(x+dx-.02,y,.6),(x+.02,y,.38),(x+dx,y,.17)],[.16,.115,.13,.095])],.022,5,short);fuzz(l,1500,.028,grav=.5,r=.0028,kids=6)
                for q in(-1,1):o=blend([ell((x+dx+.06,y+.055*q,.09),(.13,.06,.095)),ell((x+dx+.0,y+.05*q,.15),(.09,.055,.08))],.018,4,hoof);fuzz(o,250,.012,r=.002,kids=4)
                o=paint(tube([(x+dx+.1*math.cos(a),y+.105*math.sin(a),.2) for a in[i*math.pi/6 for i in range(12)]],.03,3,cyc=True),wool);fuzz(o,260,.04,grav=.8,r=.005,kids=4,clump=.5)
        # head: one skin, long face, swollen cheeks
        hd=blend([ell((1.5,0,2.86),(.4,.35,.38)),ell((1.8,0,2.76),(.36,.29,.27),(0,.25,0)),ell((2.12,0,2.68),(.27,.24,.18),(0,.2,0)),ell((1.66,.2,2.62),(.22,.14,.2)),ell((1.66,-.2,2.62),(.22,.14,.2))],.028,9,short)
        fuzz(hd,4200,.032,r=.0028,kids=7,along=(-.012,0,-.008));H=bvh(hd)
        np=blend([ell((2.29,0,2.7),(.13,.17,.115)),ell((2.2,0,2.76),(.13,.13,.07))],.018,5,pink);fuzz(np,700,.012,r=.002,kids=5)
        for s in(-1,1):o=ell((2.375,.085*s,2.735),(.035,.03,.045),(0,.3,.5*s));paint(o,hoof)
        # puppet mouth: folded dark felt, hinged jaw, stuffed tongue
        jaw=blend([ell((1.62,0,2.38),(.26,.25,.13),(0,.5,0)),ell((1.88,0,2.2),(.26,.21,.1),(0,.55,0)),ell((2.02,0,2.1),(.14,.16,.09),(0,.5,0))],.024,8,short);fuzz(jaw,1500,.028,grav=.4,r=.0028,kids=6)
        mth=mat('felt','#7c1732');o=blend([ell((1.86,0,2.56),(.42,.22,.05),(0,.2,0)),ell((1.8,0,2.33),(.33,.205,.05),(0,.58,0)),ell((1.6,0,2.46),(.16,.235,.14))],.02,5,mth);fuzz(o,900,.012,r=.002,kids=4)
        tg=blend([tube([(1.6,0,2.44),(1.85,0,2.36),(2.08,-.01,2.24),(2.2,-.02,2.02)],[.09,.1,.105,.08]),tube([(1.6,-.07,2.43),(1.85,-.09,2.35),(2.08,-.09,2.23),(2.19,-.08,2.05)],[.07,.08,.08,.06])],.02,6,mat('felt','#f0708a'));fuzz(tg,700,.012,r=.002,kids=4)
        for y in(-.07,.07):
            o=blend([ell((2.2,y,2.44),(.04,.064,.13)),ell((2.2,y,2.36),(.035,.06,.06))],.014,2,mat('felt','#fff8e2'));fuzz(o,150,.008,r=.0018,kids=3)
        # bulging eyes with goat pupils and stitched lids
        for s in(-1,1):
            c=Vector((1.66,.225*s,3.17+(.05 if s>0 else 0)));r=.27 if s<0 else .25;paint(ell(c,r),mat('gloss','#fff6d8'));d=Vector((.62,-.74 if s<0 else -.72,.05)).normalized()
            q=paint(ell((0,0,0),(.095,.04,.022)),mat('gloss','#15101a'));q.matrix_world=Matrix.Translation(c+d*r*.985)@d.to_track_quat('Z','Y').to_matrix().to_4x4()
            ir=ell((0,0,0),(.14,.14,.02));ir.matrix_world=Matrix.Translation(c+d*r*.93)@d.to_track_quat('Z','Y').to_matrix().to_4x4();paint(ir,mat('gloss','#f2a516'))
            paint(ell(c+d*r*1.06+Vector((-.06,-.01,.07)),.024),mat('gloss','#ffffff',em=1))
            fuzz(lid(c,r*1.07,(0,-.3 if s<0 else -.1,-.75),short,.55),500,.02,r=.0025,kids=5);fuzz(lid(c,r*1.07,(math.pi,.1,0),short,.6),500,.02,r=.0025,kids=5)
            br=[(c.x-.2,c.y-.1,c.z+.27),(c.x+.02,c.y-.14,c.z+.37),(c.x+.22,c.y-.12,c.z+.29)];fuzz(paint(tube(br,[.02,.034,.018],4),mat('yarn','#8a6a4e')),110,.04,r=.009,kids=0,taper=.85,along=(.012,-.004,.012))
        # ears: two layers of felt, floppy
        for s in(-1,1):
            P=[(1.38,.3*s,2.98),(1.22,.52*s,2.98),(1.02,.7*s,2.8),(.92,.78*s,2.58)]
            e=blend([tube(P,[.09,.14,.13,.03],5)],.022,4);
            for v in e.data.vertices:v.co.y=.0+v.co.y
            paint(e,short);fuzz(e,1100,.028,r=.0028,kids=6,grav=.3);o=blend([tube([(p[0]+.035,p[1]-.075,p[2]-.0) for p in P[1:]],[.06,.075,.02],4)],.018,3,pink);fuzz(o,300,.012,r=.002,kids=4)
        # horns: carved ridges, curling back
        for s in(-1,1):
            P=[];rr=[]
            for i in range(64):
                u=i/63;a=-.15+u*2.5;R0=.52;P.append((1.42-R0*(1-math.cos(a))*.95-.0*u,(.13+.2*u*u)*s,3.16+R0*math.sin(a)*1.05));rr.append((.115*(1-u)**.75+.012)*(1+.13*(math.sin(u*62)>0)*(1-u*.6)))
            o=paint(tube(P,rr,6),horn);fuzz(o,0 or 1,.001,kids=0)
        t=blend([ell((1.36,-.02,3.22),(.14,.2,.1))],.03,3,wool);fuzz(t,420,.075,r=.006,kids=7,clump=.7,curl=.02,along=(.04,-.01,.0),rnd=.5)
        # beard
        bd=ell((1.74,0,2.12),(.13,.12,.09),(0,.5,0));paint(bd,wool);fuzz(bd,420,.12,grav=1.3,curl=.018,r=.006,kids=7,clump=.8,rnd=.25)
        # leather collar with a buckle and bell
        nk=[(1.12+.0+.36*math.cos(a)*.86,.375*math.sin(a),2.1-.36*math.cos(a)*.5) for a in[i*math.pi/10 for i in range(20)]]
        for d in(-.03,0,.03):paint(tube([(p[0]+d*.5,p[1]*1.1,p[2]+d) for p in nk],.036,3,cyc=True),mat('leather','#b3302c'))
        be=blend([ell((1.5,-.12,1.76),(.105,.105,.11)),ell((1.5,-.12,1.68),(.13,.13,.045))],.014,3,mat('metal','#e2a93a'));paint(ell((1.5,-.13,1.63),.035),mat('metal','#7a5a20'))
        # a sewn patch
        ps=[front(B,x,z,.05) for x,z in((-.55,1.62),(-.18,1.66),(-.14,1.32),(-.5,1.27))]
    return [o for o in R.objs if o.parent is None]
if __name__=='__main__':
    g=group(goat(),rot=(0,0,-.42))
    bpy.ops.mesh.primitive_plane_add(size=20,location=(0,3,0),rotation=(math.pi/2,0,0));paint(bpy.context.object,mat('felt','#54405f'));bpy.ops.mesh.primitive_plane_add(size=20);paint(bpy.context.object,mat('felt','#8a5a3a'))
    light((-3,-6,6),(0,0,2),2.5,420,(1,.93,.84));light((5,-5,3),(0,0,2),3,160,(.9,.9,1));light((2.5,2,4.5),(0,0,2.6),1,160,(1,.75,.5))
    camera((.4,-10,2.5),(.4,0,1.85),66);render('/tmp/art/goat.png',760,720,14)
