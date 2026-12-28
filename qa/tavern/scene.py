# The tavern Waiting Room as a 3D scene, seen from straight above. 1 unit = 100 map px; map (x, y) -> (x/100, -y/100).
# The back wall (y 0-196) is laid flat as a relief, so the fire, the dartboard and the slate face the player.
import bpy, math, random, sys
A=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
SC=float(A[0]) if A else 1; SPP=int(A[1]) if len(A)>1 else 32; OUT=A[2] if len(A)>2 else '/tmp/t.png'
random.seed(12); rnd=random.random; U=random.uniform
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.preferences.addon_enable(module='cycles')
S=bpy.context.scene; col=S.collection
def lin(h): 
    v=[int(h[i:i+2],16)/255 for i in(1,3,5)]; return tuple(((c+.055)/1.055)**2.4 if c>.04 else c/12.92 for c in v)+(1,)
class N:
    def __init__(s,name):
        s.m=bpy.data.materials.new(name); s.m.use_nodes=True; s.t=s.m.node_tree; s.b=next(n for n in s.t.nodes if n.type=='BSDF_PRINCIPLED')
    def n(s,t,**k):
        x=s.t.nodes.new(t)
        for a,v in k.items(): setattr(x,a,v)
        return x
    def l(s,a,b): s.t.links.new(a,b)
    def coord(s,scale,perobj=True):
        tc=s.n('ShaderNodeTexCoord'); mp=s.n('ShaderNodeMapping'); mp.inputs['Scale'].default_value=scale; s.l(tc.outputs['Object'],mp.inputs['Vector'])
        if perobj:
            oi=s.n('ShaderNodeObjectInfo'); mu=s.n('ShaderNodeMath',operation='MULTIPLY'); mu.inputs[1].default_value=97; s.l(oi.outputs['Random'],mu.inputs[0]); cx=s.n('ShaderNodeCombineXYZ'); [s.l(mu.outputs[0],cx.inputs[i]) for i in range(3)]; s.l(cx.outputs[0],mp.inputs['Location'])
        return mp.outputs['Vector']
    def noise(s,vec,scale,detail=6,dist=0,rough=.55):
        x=s.n('ShaderNodeTexNoise'); x.inputs['Scale'].default_value=scale; x.inputs['Detail'].default_value=detail; x.inputs['Distortion'].default_value=dist; x.inputs['Roughness'].default_value=rough; s.l(vec,x.inputs['Vector']); return x.outputs[0]
    def ramp(s,f,stops):
        r=s.n('ShaderNodeValToRGB'); e=r.color_ramp.elements
        while len(e)<len(stops): e.new(.5)
        for el,(p,c) in zip(e,stops): el.position=p; el.color=lin(c) if isinstance(c,str) else (c,c,c,1)
        s.l(f,r.inputs[0]); return r.outputs[0]
    def mul(s,c,f,lo,hi):   # brightness by f
        mr=s.n('ShaderNodeMapRange'); mr.inputs['To Min'].default_value=lo; mr.inputs['To Max'].default_value=hi; s.l(f,mr.inputs[0]); h=s.n('ShaderNodeHueSaturation'); s.l(mr.outputs[0],h.inputs['Value']); s.l(c,h.inputs['Color']); return h.outputs[0]
    def bump(s,f,st,d=.02):
        b=s.n('ShaderNodeBump'); b.inputs['Strength'].default_value=st; b.inputs['Distance'].default_value=d; s.l(f,b.inputs['Height'])
        if s.b.inputs['Normal'].links: s.l(s.b.inputs['Normal'].links[0].from_socket,b.inputs['Normal'])
        s.l(b.outputs[0],s.b.inputs['Normal'])
    def set(s,**k):
        for a,v in k.items(): s.b.inputs[a.replace('_',' ')].default_value=v
        return s
def wood(name,dark,mid,light,ax=0,rough=.5,vary=(.62,1.2)):
    m=N(name); sc=[22,22,22]; sc[ax]=1.7; v=m.coord(sc); g=m.noise(v,1,8,1.4); v2=m.coord([c*3.2 for c in sc]); f=m.noise(v2,1,4,.3)
    c=m.ramp(g,[(.3,dark),(.5,mid),(.72,light)]); oi=m.n('ShaderNodeObjectInfo'); c=m.mul(c,oi.outputs['Random'],*vary); wear=m.noise(m.coord((3,3,3),False),1,5); c=m.mul(c,wear,.62,1.35); m.l(c,m.b.inputs['Base Color'])
    m.l(m.ramp(f,[(.2,rough-.12),(.8,rough+.22)]),m.b.inputs['Roughness']); m.bump(g,.35,.02); m.bump(f,.25,.008); return m.m
def stone(name,a,b,c,scale=5,rough=.85,vary=(.6,1.25)):
    m=N(name); v=m.coord((1,1,1)); g=m.noise(v,scale,10,.2,.62); h=m.noise(v,scale*7,6); k=m.ramp(g,[(.3,a),(.52,b),(.75,c)]); oi=m.n('ShaderNodeObjectInfo'); k=m.mul(k,oi.outputs['Random'],*vary); k=m.mul(k,h,.7,1.25); m.l(k,m.b.inputs['Base Color']); m.set(Roughness=rough); m.bump(g,.6,.05); m.bump(h,.35,.012); return m.m
def plain(name,c,rough=.5,metal=0,noise=.25,**k):
    m=N(name); v=m.coord((1,1,1)); g=m.noise(v,14,6); r=m.ramp(g,[(0,c),(1,c)]); r=m.mul(r,g,1-noise,1+noise); m.l(r,m.b.inputs['Base Color']); m.set(Roughness=rough,Metallic=metal,**k); m.bump(g,.12,.01); return m.m
def emit(name,c,st):
    m=N(name); m.set(Base_Color=(0,0,0,1),Emission_Color=lin(c),Emission_Strength=st); return m.m
def tex(name,f,rough=.9,bump=.3,rug=False):
    m=N(name); i=m.n('ShaderNodeTexImage'); i.image=bpy.data.images.load(f); m.l(i.outputs[0],m.b.inputs['Base Color']); m.set(Roughness=rough); bw=m.n('ShaderNodeRGBToBW'); m.l(i.outputs[0],bw.inputs[0]); m.bump(bw.outputs[0],bump,.01)
    if rug: m.set(Sheen_Weight=.35)
    return m.m
FLOOR=wood('floor','#38200f','#75492a','#a6713f'); OAKX=wood('oakx','#170c05','#3b2212','#61401f',0,.45); OAKY=wood('oaky','#170c05','#3b2212','#61401f',1,.45); TABLE=wood('table','#2b1508','#6a3c1b','#9a6433',0,.34,(.85,1.15)); BARM=wood('bar','#210f06','#55290f','#83491f',1,.24,(.85,1.15))
STONE=stone('stone','#35373a','#65656a','#96938d'); HEARTH=stone('hearth','#2f2f31','#6f6a62','#a39a8b',4); FLAG=stone('flag','#2a3030','#4d5655','#76807b',3); MORTAR=stone('mortar','#15130f','#26221c','#363029',6)
IRON=plain('iron','#2b2a2a',.42,1,.4); BRASS=plain('brass','#e0a63c',.36,1,.15); PEWTER=plain('pewter','#8f8d88',.33,1,.25); STEEL=plain('steel','#c3c8ce',.2,1,.15); SOOT=plain('soot','#0a0807',.95); WAX=plain('wax','#e8d7ae',.5,0,.08,Subsurface_Weight=.4); ALE=plain('ale','#b5640f',.12); FOAM=plain('foam','#d9c79c',.8); BREAD=stone('bread','#6a3510','#a8621f','#d49a4c',7,.8,(1,1)); CHEESE=plain('cheese','#d9a02c',.5); LEATHER=plain('leather','#4b2413',.5); RED=plain('redc','#6d1119',.85,0,.35,Sheen_Weight=.5); BLUE=plain('bluec','#1c2f63',.85,0,.35,Sheen_Weight=.5); SACK=stone('sack','#5b4526','#8a6d42','#b39664',10,.95); SLATE=stone('slate','#141b1a','#212b29','#2e3936',5,.75,(1,1)); ASH=stone('ash','#1a1715','#37322e','#5b544d',12)
RUG=tex('rug','rug.png',.95,.5,True); DART=tex('dart','dart.png',.85,.3)
def add(o,mat,bev=0,seg=2,smooth=False):
    if o.name not in col.objects: col.objects.link(o)
    if mat: o.data.materials.append(mat)
    if bev: b=o.modifiers.new('b','BEVEL'); b.width=bev; b.segments=seg; b.limit_method='ANGLE'
    if smooth: [setattr(p,'use_smooth',True) for p in o.data.polygons]
    return o
def mesh(v,f): m=bpy.data.meshes.new('m'); m.from_pydata(v,[],f); m.update(); return bpy.data.objects.new('o',m)
def box(x,y,w,h,z0,z1,mat,bev=.015,rot=0,jit=0):   # map px box, heights in units
    a,b,c=w/200,h/200,(z1-z0)/2; j=lambda:U(-jit,jit)
    v=[(sx*a+j(),sy*b+j(),sz*c) for sz in(-1,1) for sx,sy in((-1,-1),(1,-1),(1,1),(-1,1))]
    o=mesh(v,[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]); o.location=((x+w/2)/100,-(y+h/2)/100,(z0+z1)/2); o.rotation_euler[2]=rot; return add(o,mat,bev)
def lathe(x,y,prof,mat,n=48,z=0,rot=(0,0,0)):   # prof: (r, z) in units
    v=[(r*math.cos(2*math.pi*i/n),r*math.sin(2*math.pi*i/n),h) for r,h in prof for i in range(n)]; f=[(k*n+i,k*n+(i+1)%n,(k+1)*n+(i+1)%n,(k+1)*n+i) for k in range(len(prof)-1) for i in range(n)]
    if prof[-1][0]>0: f.append(tuple((len(prof)-1)*n+i for i in range(n)))
    if prof[0][0]>0: f.append(tuple(reversed(range(n))))
    o=mesh(v,f); o.location=(x/100,-y/100,z); o.rotation_euler=rot; add(o,mat,0,2,True); e=o.modifiers.new('e','EDGE_SPLIT'); e.split_angle=.7; return o
def cyl(x,y,r,z0,z1,mat,b=.01,n=48): return lathe(x,y,[(r/100-b,z0),(r/100,z0+b),(r/100,z1-b),(r/100-b,z1)],mat,n)
_B={}
def ball(x,y,z,r,mat,sc=(1,1,1),rot=0):
    n,k=28,16; me=_B.get(mat.name)
    if not me:
        pr=[(max(.0001,math.sin(math.pi*a/k)),-math.cos(math.pi*a/k)) for a in range(k+1)]
        v=[(p*math.cos(2*math.pi*b/n),p*math.sin(2*math.pi*b/n),h) for p,h in pr for b in range(n)]; f=[(a*n+b,a*n+(b+1)%n,(a+1)*n+(b+1)%n,(a+1)*n+b) for a in range(k) for b in range(n)]
        me=mesh(v,f).data; me.materials.append(mat); [setattr(p,'use_smooth',True) for p in me.polygons]; _B[mat.name]=me
    o=bpy.data.objects.new('ball',me); o.location=(x/100,-y/100,z); o.scale=[r/100*q for q in sc]; o.rotation_euler[2]=rot; col.objects.link(o); return o
def tor(x,y,z,R,r,mat,rot=(0,0,0)):
    n,k=48,12; v=[((R+r*math.cos(2*math.pi*b/k))/100*math.cos(2*math.pi*a/n),(R+r*math.cos(2*math.pi*b/k))/100*math.sin(2*math.pi*a/n),r/100*math.sin(2*math.pi*b/k)) for a in range(n) for b in range(k)]
    o=mesh(v,[(a*k+b,((a+1)%n)*k+b,((a+1)%n)*k+(b+1)%k,a*k+(b+1)%k) for a in range(n) for b in range(k)]); o.location=(x/100,-y/100,z); o.rotation_euler=rot; return add(o,mat,0,2,True)
def light(x,y,z,p,c,r=.05,t='POINT',**k):
    l=bpy.data.lights.new('l',t); l.energy=p; l.color=lin(c)[:3]
    if t=='POINT': l.shadow_soft_size=r
    for a,v in k.items(): setattr(l,a,v)
    o=bpy.data.objects.new('l',l); o.location=(x/100,-y/100,z); col.objects.link(o); return o
def pline(pts,r,mat):
    c=bpy.data.curves.new('c','CURVE'); c.dimensions='3D'; c.bevel_depth=r/100; c.bevel_resolution=4; s=c.splines.new('NURBS'); s.points.add(len(pts)-1); s.use_endpoint_u=True; s.order_u=min(4,len(pts))
    for p,(x,y,z) in zip(s.points,pts): p.co=(x/100,-y/100,z,1)
    o=bpy.data.objects.new('c',c); o.data.materials.append(mat); col.objects.link(o); return o
# --- floor
box(-20,180,740,820,-.3,-.05,MORTAR,0)
y=196
while y<985:
    h=U(21,28); x=-U(0,200)
    while x<700:
        w=U(150,320); z=U(-.006,.006); box(x+.5,y+.4,w-1,h-.8,-.06,z,FLOOR,.012)
        for ex in(x+7,x+w-7):
            for ey in(y+h*.28,y+h*.72):
                if 0<ex<700: cyl(ex,ey,1.2,z-.01,z+.003,IRON,.002,10)
        x+=w
    y+=h
# back room flagstones
box(-5,770,285,215,-.05,.012,MORTAR,0)
yy=772
for h in(48,56,50,56):
    x=-U(0,40)
    while x<280:
        w=min(U(48,86),282-x); box(x+1.5,yy+1.5,w-3,h-3,0,.035+U(-.006,.008),FLAG,.018,0,.008); x+=w
    yy+=h
# --- rug
vs=[];fs=[];nx,ny=90,70
for j in range(ny+1):
    for i in range(nx+1):
        u,v=i/nx,j/ny; vs.append(((u-.5)*3.08,(.5-v)*2.38,.028+.008*math.sin(u*9+v*4)*math.sin(v*11)))
fs=[(j*(nx+1)+i,(j+1)*(nx+1)+i,(j+1)*(nx+1)+i+1,j*(nx+1)+i+1) for j in range(ny) for i in range(nx)]
r=mesh(vs,fs); uv=r.data.uv_layers.new()
for lp in r.data.loops: i=lp.vertex_index; uv.data[lp.index].uv=((i%(nx+1))/nx,1-(i//(nx+1))/ny)
r.location=(3.5,-5.81,0); add(r,RUG,0,2,True); so=r.modifiers.new('s','SOLIDIFY'); so.thickness=.025
for sx in(195,505):
    for i in range(78):
        yy=465+i*3.02; d=-1 if sx<300 else 1; pline([(sx,yy,.03),(sx+d*5,yy+U(-1,1),.02),(sx+d*U(9,12),yy+U(-2,2),.012)],.7,FOAM)
# --- back wall: rough stones, dark timbers
box(-10,-10,720,206,-.05,.12,MORTAR,0)
y=2
while y<196:
    h=min(U(21,30),197-y); x=-U(0,40)
    while x<700:
        w=U(28,66); box(x+1.2,y+1.2,w-2.4,h-2.4,.05,.16+U(-.02,.035),STONE,.03,0,.018); x+=w
    y+=h
box(-10,-6,720,24,.1,.46,OAKX,.03); box(-10,184,720,15,.05,.3,OAKX,.025)
for x in(-10,200,474,682): box(x,16,26,172,.1,.38,OAKY,.03)
for x in(203,477): 
    for yy in(30,172): cyl(x+10,yy,4,.36,.41,IRON,.01,12)
# hearth
for s in(0,1):
    yy=62
    for h in(30,34,32,38):
        wx=36; xx=248 if not s else 452-wx; k=U(-3,3); box(xx+(0 if s else 0),yy,wx,h-1.5,.05,.62+U(-.03,.03),HEARTH,.045,0,.018); yy+=h
box(284,60,132,136,.0,.06,SOOT,0)
for i in range(9):   # the arch
    a=math.pi*(1-(i+.5)/9); cx=350+58*math.cos(a)*1.12; cy=132-50*math.sin(a); o=box(cx-13,cy-17,26,34,.1,.66 if i!=4 else .74,HEARTH,.04,-(a-math.pi/2)*-1,.01)
for x,y2,w,h in((284,60,30,22),(386,60,30,22)): box(x,y2,w,h,.05,.55,HEARTH,.04,0,.015)
box(232,40,236,20,.1,.86,OAKX,.04)
for x in(262,438): box(x-9,58,18,16,.1,.74,OAKX,.03)
RUNE=emit('rune','#58c8ff',5); pline([(346,74,.75),(350,68,.755),(354,74,.755),(350,82,.755),(346,74,.75)],.9,RUNE); pline([(350,66,.755),(350,90,.755)],.8,RUNE)
box(270,192,160,24,-.02,.09,HEARTH,.03,0,.01)
for x0,y0,x1,y1,z,rr in((302,190,398,184,.2,7),(308,180,392,192,.28,6),(322,176,384,178,.32,5)): pline([(x0,y0,z),((x0+x1)/2,(y0+y1)/2+U(-3,3),z+.03),(x1,y1,z)],rr,BARK if 'BARK' in globals() else SOOT)
EMB=emit('ember','#ff4a08',9)
for _ in range(70): ball(U(300,400),U(180,196),U(.08,.2),U(1,3),EMB if rnd()<.6 else ASH)
# flames: noisy emission on leaning sheets
def flame(x,y0,w,h,z,seed,st):
    o=mesh([(-w/200,0,0),(w/200,0,0),(w/200,h/100,0),(-w/200,h/100,0)],[(0,1,2,3)]); uv=o.data.uv_layers.new()
    for l,c in zip(uv.data,[(0,0),(1,0),(1,1),(0,1)]): l.uv=c
    o.location=(x/100,-y0/100,z); m=N('flame'); tr=m.t; out=next(n for n in tr.nodes if n.type=='OUTPUT_MATERIAL'); tc=m.n('ShaderNodeTexCoord'); sp=m.n('ShaderNodeSeparateXYZ'); m.l(tc.outputs['UV'],sp.inputs[0]); mp=m.n('ShaderNodeMapping'); mp.inputs['Location'].default_value=(seed,seed*2,0); mp.inputs['Scale'].default_value=(3.1,1.3,1); m.l(tc.outputs['UV'],mp.inputs[0]); no=m.noise(mp.outputs[0],1.7,3,.9)
    M=lambda op,a,b: (lambda q:([m.l(v,q.inputs[i]) if hasattr(v,'links') else setattr(q.inputs[i],'default_value',v) for i,v in enumerate((a,b))],q.outputs[0])[1])(m.n('ShaderNodeMath',operation=op))
    dx=M('MULTIPLY',M('SUBTRACT',no,.5),M('MULTIPLY',sp.outputs[1],1.5)); X=M('ABSOLUTE',M('SUBTRACT',M('ADD',sp.outputs[0],dx),.5),0); wid=M('MULTIPLY',M('POWER',M('SUBTRACT',1,sp.outputs[1]),.75),.42); f=M('SUBTRACT',1,M('DIVIDE',X,M('MAXIMUM',wid,.001))); f=M('MULTIPLY',f,M('ADD',.55,no)); f=M('MINIMUM',M('MAXIMUM',f,0),1)
    cr=m.ramp(f,[(0,'#4a0600'),(.3,'#e02a02'),(.62,'#ff7a10'),(.95,'#ffd76a')]); em=m.n('ShaderNodeEmission'); m.l(cr,em.inputs[0]); em.inputs[1].default_value=st*.42; tp=m.n('ShaderNodeBsdfTransparent'); mx=m.n('ShaderNodeMixShader'); m.l(m.ramp(f,[(.02,0.),(.42,1.)]),mx.inputs[0]); m.l(tp.outputs[0],mx.inputs[1]); m.l(em.outputs[0],mx.inputs[2]); m.l(mx.outputs[0],out.inputs[0]); o.visible_shadow=False; return add(o,m.m)
for x,w,h,z,s,st in((328,54,70,.34,1.3,3.2),(372,56,76,.36,4.7,3.2),(350,70,100,.4,8.1,4),(340,36,58,.44,2.9,6),(362,34,50,.46,6.4,6)): flame(x,194,w,h,z,s,st)
light(350,226,.7,62,'#ff8a35',.22); light(350,170,.55,7,'#ff7a28',.12)
# dartboard with a dart, slate
cyl(112,106,60,.1,.3,OAKX,.03,64); tor(112,106,.3,56,3.5,IRON); o=lathe(112,106,[(.5,.24),(.5,.33)],DART,96); uv=o.data.uv_layers.new()
for lp in o.data.loops: c=o.data.vertices[lp.vertex_index].co; uv.data[lp.index].uv=(.5+c.x,.5+c.y)
for dx,dy,ex,ey in((6,-4,28,-22),(-19,16,-36,4),(12,24,32,32)):
    pline([(112+dx,106+dy,.33),(112+ex*.8+dx*.2,106+ey*.8+dy*.2,.66)],1.3,STEEL); 
    for t in(-1,1): pline([(112+ex*.8,106+ey*.8,.64),(112+ex+t*3,106+ey+t*3,.72)],2.4,RED)
box(521,51,132,94,.1,.2,SLATE,.0)
for a in((512,42,150,9),(512,145,150,9)): box(*a,.1,.3,OAKX,.02)
for a in((512,42,9,112),(653,42,9,112)): box(*a,.1,.31,OAKY,.02)
box(560,152,60,6,.1,.42,OAKX,.01); cyl(575,154,2.4,.42,.5,FOAM,.005,12)
# crossed swords over a shield, and sconces
def sconce(x,y):
    ball(x,y+16,.42,6,IRON); pline([(x,y+16,.4),(x,y+18,.6),(x,y+8,.72)],1.8,IRON); lathe(x,y+4,[(.02,0),(.075,.02),(.085,.05)],IRON,24,.7); lathe(x,y+4,[(.035,0),(.035,.09),(.012,.1)],WAX,16,.73); ball(x,y+2,.9,3.2,FL,(.8,1.6,1)); light(x,y+6,1.05,3.2,'#ff9d48',.05)
FL=emit('fl','#ffb347',26)
sconce(213,92); sconce(487,92)
# --- furniture
def stool(x,y):
    a=U(0,3)
    for i in range(3): t=a+i*2.09; pline([(x+15*math.cos(t),y+15*math.sin(t),0),(x+9*math.cos(t),y+9*math.sin(t),.4)],2.6,OAKY)
    cyl(x,y,19,.38,.46,TABLE,.02); tor(x,y,.43,18.6,1.1,IRON)
MUGW=wood('mugw','#3a1d0c','#7a4a22','#a87038',2,.4,(.85,1.15))
def mug(x,y,z,a=0):
    lathe(x,y,[(.14,0),(.165,.02),(.155,.3),(.13,.3),(.122,.2)],MUGW,40,z); lathe(x,y,[(.125,.235),(.001,.236)],ALE,32,z)
    for h,q in((.05,.166),(.285,.158)): tor(x,y,z+h,q*100,.9,PEWTER)
    for k in range(34):
        t=U(0,6.28); q=11.2*math.sqrt(U(.12,1)); 
        if (t+a)%6.28<1.5 and q<9: continue
        ball(x+q*math.cos(t),y+q*math.sin(t),z+.245,U(1.2,3),FOAM,(1,1,.75))
    pline([(x+14*math.cos(a),y-14*math.sin(a),z+.27),(x+27*math.cos(a),y-27*math.sin(a),z+.26),(x+27*math.cos(a),y-27*math.sin(a),z+.06),(x+14*math.cos(a),y-14*math.sin(a),z+.06)],2.6,MUGW)
def candle(x,y,z,h=.2,p=1.1):
    lathe(x,y,[(.09,0),(.1,.015),(.09,.03),(.03,.035)],BRASS,32,z); lathe(x,y,[(.05,.02),(.048,h),(.03,h+.012),(.015,h)],WAX,24,z); ball(x,y,z+h+.06,2.5,FL,(1,1,1.8)); light(x,y,z+h+.16,p,'#ffa552',.04)
def table(x,y):
    for a,b in((-62,0),(62,0),(0,-62),(0,62)): stool(x+a,y+b)
    cyl(x,y,12,0,.6,OAKY); n=6; w=100/n
    for i in range(n):   # planks cut to the circle
        y0=-50+i*w+.5; y1=y0+w-1; pts=[]; q=[y0+(y1-y0)*k/6 for k in range(7)]; e=lambda t:math.sqrt(max(0,48.5**2-t*t))
        poly=[(-e(t),t) for t in q]+[(e(t),t) for t in reversed(q)]; m=len(poly); v=[(a/100,-b/100,zz) for zz in(.6,.68) for a,b in poly]; o=mesh(v,[tuple(range(m)),tuple(reversed(range(m,2*m)))]+[(k,m+k,m+(k+1)%m,(k+1)%m) for k in range(m)]); o.location=(x/100,-y/100,0); add(o,TABLE,.01); bpy.context.view_layer.objects.active=o
    lathe(x,y,[(.485,.59),(.515,.59),(.515,.695),(.487,.695),(.485,.59)],IRON,72)
    for i in range(12): t=i*.5236; ball(x+50.2*math.cos(t),y+50.2*math.sin(t),.69,1.5,IRON)
def plate(x,y,z): lathe(x,y,[(.09,0),(.15,.02),(.16,.03),(.1,.012),(.001,.012)],PEWTER,40,z)
table(140,350); table(530,840)
mug(154,338,.68,.3); mug(123,363,.68,3.6); candle(116,324,.68); mug(544,828,.68,.5); mug(513,853,.68,3.9); candle(558,862,.68)
plate(505,812,.68); ball(503,811,.75,9,BREAD,(1.1,.75,.6),.5); lathe(514,818,[(.05,0),(.05,.05)],CHEESE,3,.7)
# bar
box(604,290,110,340,0,.9,BARM,.02); 
for i in range(4): box(596+i*27,284,26.2,352,.88,.98,BARM,.018)
for yy in(290,622): box(594,yy,110,7,.9,1.0,IRON,.01)
for i in range(9): ball(598,300+i*40,.97,2,BRASS)
box(588,292,8,336,.12,.2,BRASS,.02)
lathe(650,446,[(.3,0),(.31,.03),(.27,.05)],OAKX,48,.98); lathe(650,446,[(.262,.05),(.268,.08),(.25,.12),(.19,.2),(.13,.27),(.07,.305),(.05,.31)],BRASS,56,.98); lathe(650,446,[(.05,.3),(.045,.34),(.06,.37),(.04,.41),(.001,.42)],BRASS,32,.98)
mug(650,330,.98,.2); mug(650,560,.98,-.3)
def bottle(x,y,c,g=0,s=1):
    m=N('gl'); m.set(Base_Color=lin(c),Roughness=.06,Transmission_Weight=.55,Emission_Color=lin(c),Emission_Strength=g); lathe(x,y,[(.07*s,0),(.08*s,.03),(.08*s,.2*s),(.03*s,.28*s),(.028*s,.36*s),(.036*s,.37*s),(.03*s,.39*s)],m.m,28,.98); lathe(x,y,[(.024*s,.38*s),(.022*s,.43*s)],BREAD,12,.98)
    if g: light(x,y,1.55,g*.55,c,.06)
bottle(684,384,'#1d6b3a'); bottle(686,408,'#7a1a1a'); bottle(683,494,'#2f9dff',2.2,1.15); bottle(686,520,'#3a2a12'); candle(684,300,.98,.24,1.6); candle(684,612,.98,.18,1.6)
plate(676,592,.98); ball(676,592,1.04,7,RED,(1,1,.9)); ball(670,586,1.03,6,plain('green','#5d7a1c',.35),(1,1,.9)); ball(682,586,1.03,6,RED,(1,1,.9))
o=box(618,484,34,22,.985,1.0,BLUE,.008,.35,.02)
# barrels, crates, sacks: along the walls, out of the way
BAR=wood('barrel','#2e180b','#6b4223','#94633a',1,.5)
def barrel(x,y,s=1,z=0):
    n=16
    for i in range(n):
        a0,a1=2*math.pi*i/n+.012,2*math.pi*(i+1)/n-.012; pr=[(.2,0),(.245,.17),(.255,.3),(.245,.43),(.2,.6)]; v=[];f=[]
        for r_,h in pr: 
            for rr in(r_*s,r_*s-.03): v+=[(rr*math.cos(a0),rr*math.sin(a0),h*s),(rr*math.cos(a1),rr*math.sin(a1),h*s)]
        for k in range(4): b=k*4; f+=[(b,b+1,b+5,b+4),(b+3,b+2,b+6,b+7)]
        f+=[(16,17,19,18)]; o=mesh(v,f); o.location=(x/100,-y/100,z); add(o,BAR,0)
    for k in range(5): xx=-19+k*7.7; e=min(math.sqrt(max(0,19.5**2-xx*xx)),math.sqrt(max(0,19.5**2-(xx+7.2)**2)))+1; box(x+xx*s,y-e*s,7.2*s,2*e*s,z+.5*s,z+.555*s,BAR,.006)
    cyl(x+4*s,y+5*s,2.2*s,z+.55*s,z+.58*s,OAKX,.004,16)
    for h,r_ in((.12,.236),(.48,.236),(.58,.213)): tor(x,y,z+h*s,r_*100*s,1.5,IRON)
barrel(664,232); barrel(612,226,.85); barrel(668,700,.95); barrel(668,752,.85)
def crate(x,y,w,h,z,rot=0):
    box(x+2,y+2,w-4,h-4,z,z+.3,SOOT,0,rot); n=3
    for i in range(n): box(x,y+i*h/n+.6,w,h/n-1.2,z+.3,z+.34,TABLE,.008,rot if 0 else 0)
    for xx in(x,x+w-6): box(xx,y,6,h,z+.33,z+.37,TABLE,.008)
crate(8,782,46,42,.03); crate(60,784,34,34,.03)
def sack(x,y,r): o=ball(x,y,.14,r,SACK,(1,.86,.8),U(0,3)); t=bpy.data.textures.new('c','CLOUDS'); t.noise_scale=.12; d=o.modifiers.new('d','DISPLACE'); d.texture=t; d.strength=.05; tor(x,y,.14+r*.0074,r*.2,1.2,LEATHER); ball(x,y,.18+r*.0075,r*.2,SACK)
sack(240,950,20); sack(208,958,17)
# walls of the back room: timber on stone
def wall(x,y,w,h): box(x,y,w,h,0,.62,OAKX if w>h else OAKY,.03); 
wall(-10,760,150,20); wall(210,760,80,20); wall(270,760,20,80); wall(270,910,20,80)
for x,yy in((280,770),(133,770),(217,770),(280,833),(280,917)): box(x-12,yy-12,24,24,0,.72,OAKY,.035); cyl(x,yy,4,.7,.75,IRON,.01,12)
box(268,966,164,20,-.02,.1,OAKX,.02); box(296,930,108,38,.0,.045,SACK,.02)
# --- cat on a cushion
o=ball(80,908,.09,54,RED,(1,.83,.2)); o=ball(80,906,.13,42,BLUE,(1,.8,.22)); tor(80,908,.15,51,1.6,BRASS).scale=(1,.83,1)
CX,CY=80,904; V=[];F=[]
def el(x,y,z,r,sx=1,sy=1,sz=1):
    n,k=24,14; b0=len(V)
    for a in range(k+1):
        for b in range(n): p=max(.001,math.sin(math.pi*a/k)); V.append((x/100+r/100*sx*p*math.cos(2*math.pi*b/n),-y/100+r/100*sy*p*math.sin(2*math.pi*b/n),z-r/100*sz*math.cos(math.pi*a/k)))
    F.extend([(b0+a*n+b,b0+a*n+(b+1)%n,b0+(a+1)*n+(b+1)%n,b0+(a+1)*n+b) for a in range(k) for b in range(n)])
for i in range(40):    # the back: shoulders on the left, over the top, round to the haunch on the right
    q=i/39; t=math.radians(176-q*216); el(23*math.cos(t)+3,-16*math.sin(t)-3,.22+.05*math.sin(math.pi*q),9.5+3.6*math.sin(math.pi*min(1,q*1.05))**.7,1,1,1.05)
el(20,6,.24,14,1,1,.95)                                                   # haunch
el(3,2,.11,13,1.2,.95,.7)                                                  # belly, lower than the back
HX,HY=-17,13; el(HX,HY,.36,11,1.08,.95,.85); el(HX+4,HY+7,.34,5.6,1.15,.9,.8)   # head and muzzle
for i in range(12): el(-10+i*1.7,23-i*.3,.17,4.2,1,1,.8)                   # front paw under the chin
for i in range(60): q=i/59; t=math.radians(-20-q*128); el(37*math.cos(t),-29*math.sin(t)+1,.17+.04*q,5.2-1.6*q)   # the tail wraps round to the paw
raw=mesh(V,F); col.objects.link(raw); a=raw.modifiers.new('r','REMESH'); a.mode='VOXEL'; a.voxel_size=.009; a=raw.modifiers.new('s','SMOOTH'); a.iterations=5; a.factor=.5
bpy.context.view_layer.update(); me=bpy.data.meshes.new_from_object(raw.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(raw); cat=bpy.data.objects.new('cat',me); cat.location=(CX/100,-CY/100,0); col.objects.link(cat); [setattr(p,'use_smooth',True) for p in me.polygons]
m=N('fur'); tc=m.n('ShaderNodeTexCoord'); sp=m.n('ShaderNodeSeparateXYZ'); m.l(tc.outputs['Object'],sp.inputs[0]); at=m.n('ShaderNodeMath',operation='ARCTAN2'); ox=m.n('ShaderNodeMath',operation='ADD'); ox.inputs[1].default_value=-.03; m.l(sp.outputs[0],ox.inputs[0]); m.l(sp.outputs[1],at.inputs[0]); m.l(ox.outputs[0],at.inputs[1]); mu=m.n('ShaderNodeMath',operation='MULTIPLY'); mu.inputs[1].default_value=15; m.l(at.outputs[0],mu.inputs[0]); no=m.noise(tc.outputs['Object'],14,4); ad=m.n('ShaderNodeMath',operation='MULTIPLY_ADD'); ad.inputs[1].default_value=7; m.l(no,ad.inputs[0]); m.l(mu.outputs[0],ad.inputs[2]); si=m.n('ShaderNodeMath',operation='SINE'); m.l(ad.outputs[0],si.inputs[0]); mr=m.n('ShaderNodeMapRange'); mr.inputs[1].default_value=-1; le=m.n('ShaderNodeVectorMath',operation='LENGTH'); m.l(tc.outputs['Object'],le.inputs[0]); mk=m.n('ShaderNodeMapRange'); mk.inputs[1].default_value=.1; mk.inputs[2].default_value=.24; m.l(le.outputs['Value'],mk.inputs[0]); mxx=m.n('ShaderNodeMath',operation='MULTIPLY_ADD'); m.l(si.outputs[0],mxx.inputs[0]); m.l(mk.outputs[0],mxx.inputs[1]); mxx.inputs[2].default_value=.05; m.l(mxx.outputs[0],mr.inputs[0]); m.l(m.ramp(mr.outputs[0],[(.05,'#7d3b0e'),(.3,'#bb6c22'),(.6,'#d98f40'),(1,'#e6a75c')]),m.b.inputs['Base Color']); m.set(Roughness=.75,Sheen_Weight=.3); fur=m.m; me.materials.append(fur)
for dx,dy,ry in((-9,-6,-.3),(6,-9,.35)):   # ears
    e=lathe(CX+HX+dx,CY+HY+dy,[(.055,0),(.04,.05),(.004,.12)],fur,16,.42,(.6,ry,.2)); e.scale=(1,.5,1)
for dx,dy,a in((-4,3,.4),(4,3.5,-.25)):    # shut eyes
    pline([(CX+HX+dx-3,CY+HY+dy-a*2,.457),(CX+HX+dx,CY+HY+dy+1.4,.465),(CX+HX+dx+3,CY+HY+dy+a*2-.4,.457)],.55,SOOT)
ball(CX+HX+5,CY+HY+11.5,.37,1.3,plain('nose','#8a3b34',.4))
bpy.context.view_layer.objects.active=cat; cat.select_set(True)
bpy.ops.object.particle_system_add(); ps=cat.particle_systems[0].settings; ps.type='HAIR'; ps.count=22000; ps.hair_length=.03; ps.root_radius=.6; ps.tip_radius=.05; ps.radius_scale=.004; ps.normal_factor=.008; ps.object_align_factor=(-.004,-.012,0); ps.brownian_factor=.004; ps.material=1
# --- fill light, camera, render
W=bpy.data.worlds.new('w'); S.world=W; W.use_nodes=True; bg=W.node_tree.nodes.get('Background') or W.node_tree.nodes.new('ShaderNodeBackground'); bg.inputs[0].default_value=lin('#8fa3c8'); bg.inputs[1].default_value=.75
if not bg.outputs[0].links: W.node_tree.links.new(bg.outputs[0],(W.node_tree.nodes.get('World Output') or W.node_tree.nodes.new('ShaderNodeOutputWorld')).inputs[0])
k=light(-150,60,13,1900,'#ffdcae',t='AREA',size=3.5); k.rotation_euler=(-.33,-.42,0); k.data.specular_factor=.15
light(350,560,3.4,150,'#ffcf9c',.6); light(150,860,2.4,38,'#cfdcff',.5)
c=bpy.data.cameras.new('c'); c.type='ORTHO'; c.ortho_scale=9.8; cam=bpy.data.objects.new('c',c); cam.location=(3.5,-4.9,20); col.objects.link(cam); S.camera=cam
R=S.render; R.engine='CYCLES'; R.resolution_x=int(1400*SC); R.resolution_y=int(1960*SC); R.filepath=OUT; R.image_settings.file_format='PNG'
if len(A)>3: x0,y0,x1,y1=map(float,A[3].split(',')); R.use_border=True; R.use_crop_to_border=True; R.border_min_x,R.border_max_x,R.border_min_y,R.border_max_y=x0/700,x1/700,1-y1/980,1-y0/980
import time; print("BUILT",time.process_time(),flush=True)
cy=S.cycles; cy.device='CPU'; cy.samples=SPP; cy.use_denoising=True; cy.max_bounces=6; cy.sample_clamp_indirect=4; cy.use_adaptive_sampling=True
S.view_settings.view_transform='AgX'; S.view_settings.look='AgX - Medium High Contrast'; S.view_settings.exposure=.25
bpy.ops.render.render(write_still=True)
