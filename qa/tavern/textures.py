# Textures for the rug and the dartboard (numpy only)
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
import math, random
random.seed(3); np.random.seed(3)
def rug():
    k=5; W,H=308*k,238*k; cx,cy=W/2,H/2
    crim,deep,navy,gold,cream=(112,20,28),(66,10,20),(22,32,62),(190,142,62),(214,196,156)
    im=Image.new('RGB',(W,H),deep); d=ImageDraw.Draw(im)
    def border(m,c): d.rectangle([m*k,m*k,W-m*k,H-m*k],fill=c)
    border(6,gold);border(8,navy);border(30,gold);border(32,crim)
    # border: a chain of diamonds and leaves
    def motif(x,y,r):
        d.polygon([(x,y-r),(x+r,y),(x,y+r),(x-r,y)],fill=gold); q=r*.62
        d.polygon([(x,y-q),(x+q,y),(x,y+q),(x-q,y)],fill=crim); d.ellipse([x-r*.2,y-r*.2,x+r*.2,y+r*.2],fill=cream)
    n=11
    for i in range(n+1):
        x=19*k+(W-38*k)*i/n
        for y in(19*k,H-19*k): motif(x,y,8*k)
        if i<n:
            for y in(19*k,H-19*k): d.line([x+9*k,y,x+(W-38*k)/n-9*k,y],fill=cream,width=k)
    for i in range(1,8):
        y=19*k+(H-38*k)*i/8
        for x in(19*k,W-19*k): motif(x,y,8*k)
    # corner vines
    for sx in(0,1):
        for sy in(0,1):
            ox,oy=(38*k if not sx else W-38*k),(38*k if not sy else H-38*k); dx,dy=(1-2*sx),(1-2*sy)
            for a in range(5):
                L=(46-a*8)*k; t=math.radians(8+a*18.5)
                x2,y2=ox+dx*L*math.cos(t),oy+dy*L*math.sin(t); d.line([ox,oy,x2,y2],fill=gold,width=int(1.6*k)); d.ellipse([x2-3*k,y2-3*k,x2+3*k,y2+3*k],fill=cream)
    # medallion: an arcane circle with a seven-pointed star
    def ring(r,c,w): d.ellipse([cx-r,cy-r,cx+r,cy+r],outline=c,width=int(w))
    R=78*k; d.ellipse([cx-R,cy-R,cx+R,cy+R],fill=navy); ring(R,gold,3*k); ring(R-13*k,gold,1.5*k)
    for i in range(28):
        t=2*math.pi*i/28; r=R-7*k; x,y=cx+r*math.cos(t),cy+r*math.sin(t); s=2.6*k
        for _ in range(3):
            a,b=random.uniform(0,6.28),random.uniform(0,6.28); d.line([x+s*math.cos(a),y+s*math.sin(a),x+s*math.cos(b),y+s*math.sin(b)],fill=cream,width=int(.9*k))
    r=R-15*k; P=[(cx+r*math.cos(2*math.pi*i/7-math.pi/2),cy+r*math.sin(2*math.pi*i/7-math.pi/2)) for i in range(7)]
    for i in range(7): d.line([P[i],P[(i+3)%7]],fill=gold,width=int(2.2*k))
    d.ellipse([cx-20*k,cy-20*k,cx+20*k,cy+20*k],fill=crim); ring(20*k,gold,2.2*k)
    for i in range(16):
        t=2*math.pi*i/16; q=17*k if i%2==0 else 9*k; d.line([cx,cy,cx+q*math.cos(t),cy+q*math.sin(t)],fill=gold,width=int(1.8*k))
    a=np.asarray(im.filter(ImageFilter.GaussianBlur(1.6))).astype(float)
    yy,xx=np.mgrid[0:H,0:W]
    weave=.86+.14*np.sin(xx*2*np.pi/6)*np.sin(yy*2*np.pi/5)
    n=np.asarray(Image.fromarray((np.random.rand(H//40+2,W//40+2)*255).astype('uint8')).resize((W,H),3)).astype(float)/255
    band=np.asarray(Image.fromarray((np.random.rand(H//7,1)*255).astype('uint8')).resize((W,H),1)).astype(float)/255
    a*=(weave*(.72+.36*n)*(.93+.1*band))[...,None]
    Image.fromarray(np.clip(a,0,255).astype('uint8')).save('rug.png')
def dart():
    n=1000; yy,xx=np.mgrid[0:n,0:n]; r=np.hypot(xx-n/2,yy-n/2)/(n/2); im=np.zeros((n,n,3))
    for k,c in[(2,(24,20,18)),(1,(30,26,22)),(.84,(206,184,140)),(.62,(132,30,26)),(.4,(26,74,56)),(.17,(206,152,52))]: im[r<=k]=c
    th=np.arctan2(yy-n/2,xx-n/2); seg=(np.floor((th/np.pi*10)+.5)%2)
    im*=np.where((r>.17)&(r<1),.84+.16*seg,1)[...,None]
    for k in(1,.84,.62,.4,.17): im[np.abs(r-k)<.008]=(150,146,136)
    sp=np.abs(((th/np.pi*10)+.5)%1-.0); im[(np.minimum(sp,1-sp)*np.pi/10*r<.004)&(r>.17)&(r<1)]=(140,136,126)
    im*=(.8+.35*np.random.rand(n,n))[...,None]
    for _ in range(170):
        a,b=np.random.normal(0,.33,2); x,y=int(n/2*(1+a)),int(n/2*(1+b))
        if 3<x<n-4 and 3<y<n-4: im[y-2:y+3,x-2:x+3]*=.35
    Image.fromarray(np.clip(im,0,255).astype('uint8')).save('dart.png')
rug();dart()
