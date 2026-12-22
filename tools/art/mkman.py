# builds mparts.py from man.py: same felt man, split into puppet parts
s=open('man.py').read()
def cut(a,b):
    i=s.index(a);return s[i:s.index(b,i)]
boots=cut("        for s in(-1,1):\n            x=.27*s;b=blend","        # jeans")
shirt=cut("        # placket","        # hands")
handdef=cut("        def hand(w","        hand((.42")
head=cut("        # head: one fleece","        # eyes with sewn")
eyes=cut("        for s in(-1,1):\n            c=Vector((.19*s","        # round wire glasses")
rest=cut("        # round wire glasses","        paint(ell((.02,-.47,2.42)")
hat=cut("        # knitted beanie","    return [o")
ind=lambda t,n:''.join((' '*n+l if l.strip() else l) for l in t.splitlines(1))
ded=lambda t,n:''.join(l[n:] if l.strip() else l for l in t.splitlines(1))
boot1=ded(boots,12).split('\n',1)[1]
out='''from lib import *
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
'''+ind(boot1,12)+'''            leg=blend([tube([(.27*s,.02,.62),(.31*s,-.03,.85),(.25*s,0,1.18)],[.19,.215,.25])],.03,7,den,.05,4)
            paint(tube([(.27*s+.205*math.cos(a),.02+.215*math.sin(a),.66+.012*math.sin(3*a)) for a in[i*math.pi/8 for i in range(16)]],.055,4,cyc=True),mat('denim','#8fb0d6'))
            T=bvh(leg);th=mat('yarn','#e8a23c');stitches(T,[(.4*s,1.15),(.36*s,.74)],th,.045,.03,.007)
            if s>0:
                kn=paint(blend([ell((.3,-.185,.86),(.12,.05,.11))],.02,2),mat('felt','#d9b13b'));t=bvh(kn);stitches(t,[(.2,.93),(.4,.93),(.4,.78),(.2,.78),(.2,.93)],dark,.03,.035,.008)
    for n,g in enumerate((0,.24)):
        with part('torso%d'%n):
            hips=blend([ell((0,.02,1.26),(.47+g*.4,.37+g*.4,.2))],.03,7,den,.05,4)
            shirt=blend([ell((0,-.05-g*.5,1.52-g*.1),(.56+g,.47+g,.42+g*.5)),ell((0,0,1.86),(.45+g*.3,.36+g*.3,.36)),ell((0,0,2.1),(.3,.26,.2))],.03,7,fl,.075,3.2);fuzz(shirt,4000,.014,r=.0022,kids=5);S=bvh(shirt)
'''+ind(shirt,4)+'''    def hands():
        pass
'''+ded(handdef,4)+'''    def arm(pts,rad,w,dirs,palm,cuff):
        a=blend([tube(pts,rad)],.03,6,fl,.06,3.2);fuzz(a,1500,.014,r=.0022,kids=5);hand(w,dirs,palm)
        c,n=cuff;v=Vector(n).normalized();a=v.orthogonal().normalized();b=v.cross(a);paint(tube([(Vector(c)+a*.13*math.cos(k)+b*.13*math.sin(k))[:] for k in[i*math.pi/6 for i in range(12)]],.04,4,cyc=True),mat('plaid','#7d1f22','#3b2430'))
    with part('armF_idle'):arm([(.36,-.02,2.0),(.7,-.12,1.78),(.78,-.42,1.72),(.55,-.62,2.02)],[.2,.185,.17,.15],(.42,-.75,2.24),[((-.75,-.05,.62),.3,.055),((-.62,-.3,.42),.33,.055),((.35,-.3,.85),.24,.05),((.6,-.2,.65),.22,.048)],(.13,.1,.13),((.52,-.655,2.1),(-.35,-.35,.85)))
    with part('armN_idle'):arm([(-.36,0,2.0),(-.78,.0,1.88),(-1.02,-.12,1.62),(-1.2,-.3,1.72)],[.2,.18,.165,.15],(-1.3,-.4,1.84),[((-.5,-.15,.8),.27,.052),((-.05,-.2,.95),.29,.052),((.45,-.2,.8),.26,.05),((-.95,-.1,.1),.22,.055)],(.13,.09,.13),((-1.23,-.33,1.755),(-.5,-.4,.7)))
    for s,nm in((1,'armF_low'),(-1,'armN_low')):
        with part(nm):arm([(.36*s,-.02,2.0),(.6*s,-.03,1.8),(.68*s,-.12,1.5),(.64*s,-.26,1.24)],[.2,.185,.17,.15],(.63*s,-.32,1.06),[((-.25*s,-.2,-.9),.25,.052),((.02*s,-.2,-.95),.27,.052),((.28*s,-.1,-.9),.25,.05),((-.8*s,-.4,-.2),.2,.055)],(.13,.1,.13),((.64*s,-.28,1.2),(0,-.35,-.9)))
    def headp(kind):
'''+ded(head,0)
e=eyes
e=e.replace("fuzz(lid(c,r*1.06,(-.02,(.16 if s<0 else -.1),0),skin,.3),350,.012,r=.002,kids=4)","fuzz(lid(c,r*1.06,(-.02,(.16 if s<0 else -.1),0),skin,LU),350,.012,r=.002,kids=4)").replace("skin,.62)","skin,LD)")
assert 'LU' in e and 'LD' in e
e=e.replace("d=Vector((.62,-.78,-.05)).normalized()","d=(Vector((.3,-.95,.05)) if kind in('shock',) else Vector((.62,-.78,-.05))).normalized()").replace("(.075,.075,.02)","((.045,.045,.02) if kind=='shock' else (.075,.075,.02))")
out+="        LU,LD={'idle':(.3,.62),'blink':(-.1,.02),'open':(.45,.7),'happy':(.55,.25),'shock':(.8,.85),'chew':(.05,.5)}[kind]\n"+e
out=out.replace("a=[(.05*s,3.09),","up={'shock':.07,'happy':.05,'open':.05}.get(kind,0);a=[(.05*s,3.09),").replace("pp=[(x,-.5+abs(x)*.35,z) for","pp=[(x,-.5+abs(x)*.35,z+up) for")
out+=rest+'''        big={'open':(.13,.11),'happy':(.19,.1),'shock':(.1,.13)}.get(kind)
        if big:
            z0=2.36;o=paint(blend([ell((.03,-.6,z0),(big[0],.07,big[1]))],.015,3),mat('felt','#5e1730'));paint(ell((.03,-.635,z0-big[1]*.45),(big[0]*.6,.05,big[1]*.4)),mat('felt','#e0627a'))
            if kind=='happy':paint(blend([ell((.03,-.65,z0+.065),(big[0]*.72,.025,.03))],.012,2),mat('felt','#fff8e8'))
        else:paint(ell((.02,-.47,2.42),(.1,.05,.035)),mat('felt','#5e1730'))
'''+hat+'''    for n in('idle','blink','open','chew','happy','shock'):
        with part('head_'+n):headp(n)
    piv={'root':(0,0,0),'head':(0,0,2.3),'armN':(-.36,0,1.98),'armF':(.36,-.02,1.98),'legN':(-.25,0,1.18),'legF':(.25,0,1.18),'handN':(-.63,-.32,1.02),'handF':(.63,-.32,1.02),'mouth':(.03,-.6,2.38),'butt':(-.1,.4,1.15),'belly':(0,-.4,1.5)}
    return P,piv,.5
'''
open('mparts.py','w').write(out)
