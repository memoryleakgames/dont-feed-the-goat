# Goat Included: the goat as separate felt puppet parts, so the game can move them in code
from lib import *
W='#f6ead2'
def goat_parts():
    wool=mat('yarn',W);short=mat('fleece',W);pink=mat('fleece','#e79c8c');hoof=mat('felt','#3d2c33')
    P={}
    def part(n):
        class R(Rec):
            def __exit__(s,*a):Rec.__exit__(s,*a);P[n]=[o for o in s.objs if o.parent is None]
        return R()
    for n,(g,d) in enumerate(((0,0),(.17,-.06),(.36,-.14))): # plumper with each snack
        with part('body%d'%n):
            body=blend([ell((.6,0,1.42),(.56,.5,.62)),ell((0,0,1.32+d*.4),(.85+g*.35,.62+g*.6,.58+g)),ell((-.62,0,1.45),(.52+g*.2,.5+g*.3,.55+g*.4)),tube([(.75,0,1.6),(1.05,0,2.0),(1.32,0,2.55)],[.46,.36,.3])]
              +[tube([(x,.27*s,1.2),(x+dx,.3*s,.78)],[.27,.17],order=2) for s in(-1,1) for x,dx in((.62,.04),(-.68,.06))],.04,9,wool)
            fuzz(body,4200,.07,grav=.42,curl=.035,r=.0065,kids=9,clump=.75,rnd=.7,taper=.6);fuzz(body,3500,.045,grav=.0,curl=.02,r=.0045,kids=8,seed=4,rnd=.8,clump=.4)
            nk=[(1.12+.36*math.cos(a)*.86,.375*math.sin(a),2.1-.36*math.cos(a)*.5) for a in[i*math.pi/10 for i in range(20)]]
            for q in(-.03,0,.03):paint(tube([(p[0]+q*.5,p[1]*1.1,p[2]+q) for p in nk],.036,3,cyc=True),mat('leather','#b3302c'))
            blend([ell((1.5,-.12,1.76),(.105,.105,.11)),ell((1.5,-.12,1.68),(.13,.13,.045))],.014,3,mat('metal','#e2a93a'));paint(ell((1.5,-.13,1.63),.035),mat('metal','#7a5a20'))
    with part('tail'):
        tl=blend([tube([(-1.02,0,1.72),(-1.24,0,1.95),(-1.3,0,2.2)],[.13,.13,.05])],.025,4,wool);fuzz(tl,700,.07,r=.006,kids=8,clump=.6,along=(-.02,0,.05),rnd=.4)
    for s,a in((-1,'n'),(1,'f')):
        for x,dx,b in((.66,.0,'F'),(-.62,-.03,'B')):
            with part('leg'+b+a):
                y=.31*s;l=blend([tube([(x,y,1.0),(x,y,.85),(x+dx-.02,y,.6),(x+.02,y,.38),(x+dx,y,.17)],[.17,.16,.115,.13,.095])],.022,5,short);fuzz(l,1600,.028,grav=.5,r=.0028,kids=6)
                for q in(-1,1):o=blend([ell((x+dx+.06,y+.055*q,.09),(.13,.06,.095)),ell((x+dx+.0,y+.05*q,.15),(.09,.055,.08))],.018,4,hoof);fuzz(o,250,.012,r=.002,kids=4)
                o=paint(tube([(x+dx+.1*math.cos(k),y+.105*math.sin(k),.2) for k in[i*math.pi/6 for i in range(12)]],.03,3,cyc=True),wool);fuzz(o,260,.04,grav=.8,r=.005,kids=4,clump=.5)
    for n,m in(('horns',mat('leather','#c08a4e')),('iron',mat('metal','#aeb9c9'))):
        with part(n):
            for s in(-1,1):
                Q=[];rr=[]
                for i in range(64):
                    u=i/63;a=-.15+u*(2.5 if n=='horns' else 2.1);R0=.52 if n=='horns' else .6;Q.append((1.42-R0*(1-math.cos(a))*.95,(.13+.2*u*u)*s,3.16+R0*math.sin(a)*1.05));rr.append((.115*(1-u)**.75+.012)*(1+.13*(math.sin(u*62)>0)*(1-u*.6))*(1 if n=='horns' else 1.45))
                paint(tube(Q,rr,6),m)
    def head(eyes,jaw):
        hd=blend([ell((1.5,0,2.86),(.4,.35,.38)),ell((1.8,0,2.76),(.36,.29,.27),(0,.25,0)),ell((2.12,0,2.68),(.27,.24,.18),(0,.2,0)),ell((1.66,.2,2.62),(.22,.14,.2)),ell((1.66,-.2,2.62),(.22,.14,.2))],.028,9,short)
        fuzz(hd,4200,.032,r=.0028,kids=7,along=(-.012,0,-.008))
        np=blend([ell((2.29,0,2.7),(.13,.17,.115)),ell((2.2,0,2.76),(.13,.13,.07))],.018,5,pink);fuzz(np,700,.012,r=.002,kids=5)
        for s in(-1,1):o=ell((2.375,.085*s,2.735),(.035,.03,.045),(0,.3,.5*s));paint(o,hoof)
        mth=mat('felt','#7c1732');o=blend([ell((1.86,0,2.56),(.42,.22,.05),(0,.2,0))],.02,4,mth);fuzz(o,400,.012,r=.002,kids=4)
        with Rec() as J:
            j=blend([ell((1.62,0,2.38),(.26,.25,.13),(0,.5,0)),ell((1.88,0,2.2),(.26,.21,.1),(0,.55,0)),ell((2.02,0,2.1),(.14,.16,.09),(0,.5,0))],.024,8,short);fuzz(j,1500,.028,grav=.4,r=.0028,kids=6)
            o=blend([ell((1.8,0,2.33),(.33,.205,.05),(0,.58,0)),ell((1.6,0,2.46),(.16,.235,.14))],.02,5,mth);fuzz(o,600,.012,r=.002,kids=4)
            if jaw!='shut':
                tg=blend([tube([(1.6,0,2.44),(1.85,0,2.36),(2.08,-.01,2.24),(2.2,-.02,2.02)],[.09,.1,.105,.08]),tube([(1.6,-.07,2.43),(1.85,-.09,2.35),(2.08,-.09,2.23),(2.19,-.08,2.05)],[.07,.08,.08,.06])],.02,6,mat('felt','#f0708a'));fuzz(tg,700,.012,r=.002,kids=4)
            bd=ell((1.74,0,2.12),(.13,.12,.09),(0,.5,0));paint(bd,wool);fuzz(bd,420,.12,grav=1.3,curl=.018,r=.006,kids=7,clump=.8,rnd=.25)
        a={'shut':-.4,'idle':0,'wide':.38}[jaw];h=Vector((1.5,0,2.5));R=Matrix.Rotation(a,4,'Y');e=group([o for o in J.objs if o.parent is None]);e.matrix_world=Matrix.Translation(h)@R@Matrix.Translation(-h)
        for y in(-.07,.07):
            o=blend([ell((2.2,y,2.44),(.04,.064,.13)),ell((2.2,y,2.36),(.035,.06,.06))],.014,2,mat('felt','#fff8e2'));fuzz(o,150,.008,r=.0018,kids=3)
        for s in(-1,1):
            c=Vector((1.66,.225*s,3.17+(.05 if s>0 else 0)));r=.27 if s<0 else .25
            if eyes=='shut':
                fuzz(lid(c,r*1.05,(0,0,0),short,-.12),700,.02,r=.0025,kids=5);fuzz(lid(c,r*1.03,(math.pi,0,0),short,.05),500,.02,r=.0025,kids=5)
                paint(tube([(c.x+r*1.1*math.sin(t+.55),c.y-r*1.1*math.cos(t+.55),c.z-.045-.05*math.cos(t*1.5)) for t in[-.9+i*.2 for i in range(10)]],.02,3),mat('felt','#4a3a3c'))
            else:
                paint(ell(c,r),mat('gloss','#fff6d8'));d=Vector((.62,-.74 if s<0 else -.72,.05)).normalized();w=eyes=='wide'
                q=paint(ell((0,0,0),(.05,.05,.022) if w else(.095,.04,.022)),mat('gloss','#15101a'));q.matrix_world=Matrix.Translation(c+d*r*.985)@d.to_track_quat('Z','Y').to_matrix().to_4x4()
                ir=ell((0,0,0),(.115,.115,.02) if w else(.14,.14,.02));ir.matrix_world=Matrix.Translation(c+d*r*.93)@d.to_track_quat('Z','Y').to_matrix().to_4x4();paint(ir,mat('gloss','#f2a516'))
                paint(ell(c+d*r*1.06+Vector((-.06,-.01,.07)),.024),mat('gloss','#ffffff',em=1))
                fuzz(lid(c,r*1.07,(0,-.3 if s<0 else -.1,-.75),short,.86 if w else .55),500 if not w else 250,.02,r=.0025,kids=5);fuzz(lid(c,r*1.07,(math.pi,.1,0),short,.8 if w else .6),500 if not w else 250,.02,r=.0025,kids=5)
            up=.07 if eyes=='wide' else -.05 if eyes=='shut' else 0
            br=[(c.x-.2,c.y-.1,c.z+.27+up),(c.x+.02,c.y-.14,c.z+.37+up),(c.x+.22,c.y-.12,c.z+.29+up)];fuzz(paint(tube(br,[.02,.034,.018],4),mat('yarn','#8a6a4e')),110,.04,r=.009,kids=0,taper=.85,along=(.012,-.004,.012))
        for s in(-1,1):
            Q=[(1.38,.3*s,2.98),(1.22,.52*s,2.98),(1.02,.7*s,2.8),(.92,.78*s,2.58)]
            if eyes=='wide':Q=[(1.38,.3*s,2.98),(1.2,.52*s,3.06),(.98,.68*s,3.1),(.8,.76*s,3.05)]
            e=blend([tube(Q,[.09,.14,.13,.03],5)],.022,4);paint(e,short);fuzz(e,1100,.028,r=.0028,kids=6,grav=.3);o=blend([tube([(p[0]+.035,p[1]-.075,p[2]) for p in Q[1:]],[.06,.075,.02],4)],.018,3,pink);fuzz(o,300,.012,r=.002,kids=4)
        t=blend([ell((1.36,-.02,3.22),(.14,.2,.1))],.03,3,wool);fuzz(t,420,.075,r=.006,kids=7,clump=.7,curl=.02,along=(.04,-.01,.0),rnd=.5)
    for n,e,j in(('idle','half','idle'),('blink','shut','idle'),('chew','half','shut'),('burp','shut','wide'),('strain','shut','shut'),('shock','wide','wide'),('calm','half','shut')):
        if n=='calm':continue
        with part('head_'+n):head(e,j)
    piv={'root':(0,0,0),'head':(1.3,0,2.5),'tail':(-1.02,0,1.72),'legFn':(.66,-.31,1.0),'legFf':(.66,.31,1.0),'legBn':(-.65,-.31,1.0),'legBf':(-.65,.31,1.0),'mouth':(2.15,0,2.35),'butt':(-1.15,0,1.4),'pee':(-.3,-.1,.85),'belly':(0,-.3,1.2),'brow':(1.9,0,3.0)}
    return P,piv,-.34
