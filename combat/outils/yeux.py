# python3 yeux.py nom couleur.png texel.npz sortie.png : redessine les yeux d'un visage dont les repères sont dans REPERES.
# Repères en pixels de la vue de texel.py (1500 de large) : coin intérieur, coin extérieur, haut, bas, centre de l'iris.
import sys,numpy as np
from PIL import Image,ImageDraw,ImageFilter
REPERES={
 'boxeur':dict(g=((628,668),(352,612),(490,626),(470,692),(500,656)),d=((858,664),(1140,608),(1000,622),(1010,690),(990,652)),r=44,iris=((40,24,20),(104,62,40),(168,108,70)),cil=(4,8,16),blanc=(226,214,208)),
 'colosse':dict(g=((738,642),(498,562),(610,572),(600,660),(618,612)),d=((982,642),(1268,560),(1120,570),(1130,664),(1106,612)),r=46,iris=((26,44,34),(66,112,78),(140,180,118)),cil=(5,11,26),blanc=(232,222,214)),
 'ninja':dict(g=((612,654),(334,604),(462,592),(486,688),(484,634)),d=((906,654),(1184,604),(1056,592),(1032,688),(1034,634)),r=63,eff=22,iris=((26,26,44),(58,66,104),(120,138,178)),cil=(8,15,34),blanc=(214,208,218)),
}
S=3;W=1500*S
def courbe(a,b,m,n=48):
  a,b=np.array(a,float),np.array(b,float);t=(m[0]-a[0])/(b[0]-a[0]);t=min(.7,max(.3,t));e=(m[1]-(a[1]+(b[1]-a[1])*t))/(3*t*(1-t));p,q=a+(b-a)*.30+[0,e],a+(b-a)*.72+[0,e]
  s=np.linspace(0,1,n)[:,None];return (1-s)**3*a+3*(1-s)**2*s*p+3*(1-s)*s*s*q+s**3*b
def oeil(c,o):
  inn,out,ht,bs,ci=o;hx,bx=courbe(inn,out,ht),courbe(out,inn,bs);q=lambda P:[(float(x*S),float(y*S)) for x,y in P];al=Image.new('L',(W,W),0);ImageDraw.Draw(al).polygon(q(hx)+q(bx),fill=255)
  g=Image.new('RGB',(W,W),c['blanc']);d=ImageDraw.Draw(g);r=c['r'];cx,cy=ci;k=r/54
  el=lambda x,y,a,b,f:d.ellipse([(x-a)*S,(y-b)*S,(x+a)*S,(y+b)*S],fill=f)
  el(cx,cy,r,r*1.05,tuple(int(v*.45) for v in c['iris'][0]));el(cx,cy,r-5*k,(r-5*k)*1.05,c['iris'][0]);el(cx,cy+9*k,r-14*k,r-17*k,c['iris'][1]);el(cx,cy+20*k,r-24*k,r-34*k,c['iris'][2]);el(cx,cy,19*k,22*k,(18,8,12))
  m=Image.new('L',(W,W),0);ImageDraw.Draw(m).line(q(hx+[0,6]),fill=170,width=int(34*S*k));m=m.filter(ImageFilter.GaussianBlur(5*S));g=Image.composite(Image.fromarray((np.asarray(g)*np.array([.50,.42,.48])).astype(np.uint8)),g,m)
  d=ImageDraw.Draw(g);el(cx-15*k,cy-13*k,11*k,12*k,(255,255,255));el(cx+17*k,cy+18*k,5*k,5*k,(250,244,240))
  im=Image.new('RGBA',(W,W),(0,0,0,0));im.paste(g,(0,0),al);d=ImageDraw.Draw(im);n=len(hx);a,b,tip=c['cil'];e=a+b*np.linspace(0,1,n)**.8;s=1 if out[0]>inn[0] else -1
  up=hx-np.column_stack([np.zeros(n),e]);dn=hx+np.column_stack([np.zeros(n),3+3*np.linspace(0,1,n)]);d.polygon(q(up)+q(np.array([[out[0]+s*tip,out[1]-tip*.75]]))+q(dn[::-1]),fill=(26,12,16,255))
  t=np.linspace(1,0,len(bx));z=np.zeros(len(bx));d.polygon(q(bx+np.column_stack([z,2+4*t]))+q((bx-np.column_stack([z,z+1]))[::-1]),fill=(70,34,36,220));return im
def fond(c,o):
  # zone de l'ancien oeil, un peu plus large, à remettre couleur de paupière avant de redessiner
  inn,out,ht,bs,_=o;P=np.vstack([courbe(inn,out,(ht[0],ht[1]-c.get('eff',4))),courbe(out,inn,(bs[0],bs[1]+8))]);m=Image.new('L',(1500,1500),0);ImageDraw.Draw(m).polygon([tuple(p) for p in P],fill=255);return np.asarray(m.filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(4)))/255
nom,src,npz,dst=sys.argv[1:5];c=REPERES[nom];T=np.asarray(Image.open(src).convert('RGB')).copy();z=np.load(npz);Y,X,P=z['Y'],z['X'],z['P'];haut,larg=z['cadre'];ppm=1500/larg;px=(P[:,0]+larg/2)*ppm;py=(haut-P[:,1])*ppm
# la peau est la surface la plus profonde : les mèches devant l'oeil ne sont pas repeintes
gx,gy=np.clip(px//12,0,124).astype(int),np.clip(py//12,0,124).astype(int);mz=np.full((125,125),9.);np.minimum.at(mz,(gy,gx),P[:,2]);peau=P[:,2]<mz[gy,gx]+.0045
im=oeil(c,c['g']);im.alpha_composite(oeil(c,c['d']));im=np.asarray(im.resize((3000,3000),Image.LANCZOS)).astype(float)
ys=[p[1] for o in(c['g'],c['d']) for p in o];xs=[p[0] for o in(c['g'],c['d']) for p in o];i=np.nonzero(peau&(px>min(xs)-60)&(px<max(xs)+60)&(py>min(ys)-40)&(py<max(ys)+40))[0]
f=np.maximum(fond(c,c['g']),fond(c,c['d']))[py[i].astype(int),px[i].astype(int)][:,None]
def teinte(o):
  x,y=o[3][0],o[3][1]+26;k=peau&(np.hypot(px-x,py-y)<10);return np.median(T[Y[k],X[k]],axis=0)*.86
b=np.where((px[i]<(c['g'][0][0]+c['d'][0][0])/2)[:,None],teinte(c['g']),teinte(c['d']));v=T[Y[i],X[i]]*(1-f)+b*f;q=im[(py[i]*2).astype(int),(px[i]*2).astype(int)];a=q[:,3:]/255;T[Y[i],X[i]]=(v*(1-a)+q[:,:3]*a).astype(np.uint8);Image.fromarray(T).save(dst)
