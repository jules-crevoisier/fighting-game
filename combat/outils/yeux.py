import numpy as np
from PIL import Image,ImageDraw,ImageFilter
S=4;W=1500*S
def bez(p,n=40):
  p=np.array(p,float);t=np.linspace(0,1,n)[:,None];return (1-t)**3*p[0]+3*(1-t)**2*t*p[1]+3*(1-t)*t*t*p[2]+t**3*p[3]
def oeil(m,iris,c):   # m : +1 oeil de droite de l'image, coins mesures sur le visage
  f=lambda x,y:((x if m<0 else x),y)
  if m<0:inn,out,h1,h2,b1,b2=(578,1046),(276,1000),(520,985),(385,938),(500,1096),(350,1090)
  else:inn,out,h1,h2,b1,b2=(930,1058),(1228,1000),(985,985),(1120,936),(1005,1108),(1155,1096)
  hx=bez([inn,h1,h2,out]);bx=bez([out,b2,b1,inn]);im=Image.new('RGBA',(W,W),(0,0,0,0));al=Image.new('L',(W,W),0)
  q=lambda P:[(float(x*S),float(y*S)) for x,y in P];ImageDraw.Draw(al).polygon(q(hx)+q(bx),fill=255)
  g=Image.new('RGB',(W,W),(224,212,212));d=ImageDraw.Draw(g);cx,cy=c;r=54
  el=lambda x,y,a,b,k:d.ellipse([(x-a)*S,(y-b)*S,(x+a)*S,(y+b)*S],fill=k)
  el(cx,cy,r,r*1.06,(38,14,16));el(cx,cy,r-6,(r-6)*1.06,iris[0]);
  el(cx,cy+10,r-15,(r-19),iris[1]);el(cx,cy+22,r-24,r-34,iris[2]);el(cx,cy,20,23,(24,8,12))
  # ombre de la paupiere sur l'oeil
  o=Image.new('L',(W,W),0);od=ImageDraw.Draw(o);od.line(q(hx+[0,8]),fill=170,width=44*S);o=o.filter(ImageFilter.GaussianBlur(5*S));g=Image.composite(Image.fromarray((np.asarray(g)*np.array([.50,.40,.46])).astype(np.uint8)),g,o)
  d=ImageDraw.Draw(g);el(cx-17,cy-17,12,13,(255,255,255));el(cx+19,cy+20,6,6,(255,240,226))
  im.paste(g,(0,0),al)
  # cils : trait plein qui grossit vers l'exterieur, puis une pointe
  d=ImageDraw.Draw(im);K=(30,12,16,255);n=len(hx);e=5+13*np.linspace(0,1,n)**.8;up=hx-np.column_stack([np.zeros(n),e]);dn=hx+np.column_stack([np.zeros(n),3+3*np.linspace(0,1,n)])
  s=-1 if m<0 else 1;tip=np.array([[out[0]+s*30,out[1]-26]]);d.polygon(q(up)+q(tip)+q(dn[::-1]),fill=K)
  bn=len(bx);t=np.linspace(1,0,bn);d.polygon(q(bx+np.column_stack([np.zeros(bn),2+5*t]))+q((bx-np.column_stack([np.zeros(bn),np.full(bn,1.)]))[::-1]),fill=(74,30,32,235))
  return im
def peindre(src,dst,iris,yeux=True):
  T=np.asarray(Image.open(src).convert('RGB')).copy();z=np.load('travail/texel.npz');Y,X,P=z['Y'],z['X'],z['P'];px=(P[:,0]+.075)*10000;py=(1.66-P[:,1])*10000
  if yeux:
    im=oeil(-1,iris,(426,1013));im.alpha_composite(oeil(1,iris,(1078,1015)));im=np.asarray(im.resize((1500*2,1500*2),Image.LANCZOS)).astype(float)
    k=(px>150)&(px<1350)&(py>850)&(py<1150)&(P[:,2]>.055);i=np.nonzero(k)[0];c=im[(py[i]*2).astype(int),(px[i]*2).astype(int)];a=c[:,3:]/255
    # meches de cheveux devant l'oeil : on ne peint que la peau du visage (profondeur du visage a cet endroit)
    T[Y[i],X[i]]=(T[Y[i],X[i]]*(1-a)+c[:,:3]*a).astype(np.uint8)
  for cx,cy,r in((444,602,32),(1064,600,16)):
    k=np.hypot(px-cx,py-cy)<r;q=(np.hypot(px-cx,py-cy)<r*2.2)&~k;v=T[Y[q],X[q]].astype(int);cl=v.sum(1)>420;zz=np.median(P[q,2][cl]);v=np.median(v[cl],axis=0);k&=(abs(P[:,2]-zz)<.0035)&(T[Y,X].astype(int).sum(1)<430);T[Y[k],X[k]]=v
  Image.fromarray(T).save(dst)
peindre('travail/bag-couleur.png','travail/A.png',((66,30,24),(124,62,40),(186,108,66)))
peindre('travail/bagB-couleur.png','travail/B.png',((150,52,22),(222,108,30),(255,182,72)),False)
R=np.asarray(Image.open('travail/bag-relief.png').convert('RGB')).copy();z=np.load('travail/texel.npz');px=(z['P'][:,0]+.075)*10000;py=(1.66-z['P'][:,1])*10000
k=(np.hypot(px-444,py-602)<40)|(np.hypot(px-1064,py-600)<22);R[z['Y'][k],z['X'][k]]=(128,128,255);Image.fromarray(R).save('travail/N.png')
