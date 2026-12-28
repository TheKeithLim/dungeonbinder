# render.png -> the picture in index.html: python3 bake.py render.png index.html
import sys,re,io,base64
from PIL import Image, ImageDraw, ImageFilter
src,page=sys.argv[1:3]; im=Image.open(src).convert('RGB').resize((1400,1960),Image.LANCZOS)
g=Image.new('L',im.size,0); d=ImageDraw.Draw(g)
for i in range(1,10): d.line([i*140,420,i*140,1960],fill=70,width=3)      # 5 ft squares on the floor
for r in range(3,14): d.line([0,r*140,1400,r*140],fill=70,width=3)
im.paste((14,7,2),(0,0),g)
b=io.BytesIO(); im.save(b,'WEBP',quality=72,method=6); u='data:image/webp;base64,'+base64.b64encode(b.getvalue()).decode()
s=open(page).read(); s,n=re.subn(r'const TAVERN_ART = "[^"]*"','const TAVERN_ART = "'+u+'"',s); assert n==1; open(page,'w').write(s); print(len(b.getvalue())//1024,'KB, as text',len(u)//1024)
