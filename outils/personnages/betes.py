# betes.py dossier : profils noirs des têtes, face à droite, crâne et mâchoire séparés (SVG + repères JSON)
import sys,json,os,numpy as np,cv2
out=sys.argv[1]; os.makedirs(out,exist_ok=True); rng=np.random.default_rng(11)
def courbe(p,n=10):   # Catmull-Rom ; un point à 3 valeurs est un angle vif
    p=[np.array(q[:2],float) for q in p] if 0 else p; P=[np.array(q[:2],float) for q in p]; vif=[len(q)>2 for q in p]; o=[]
    for i in range(len(P)-1):
        b,c=P[i],P[i+1]; a=P[i-1] if i and not vif[i] else b-(c-b)*.3; d=P[i+2] if i+2<len(P) and not vif[i+1] else c+(c-b)*.3
        for t in np.linspace(0,1,n,endpoint=False): o.append(.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    return np.array(o+[P[-1]])
def dents(a,b,defs,sens):   # le long de a->b ; defs = (position, largeur, hauteur, penche)
    a,b=np.array(a,float),np.array(b,float); u=(b-a); L=np.linalg.norm(u); u/=L; v=np.array([-u[1],u[0]])*sens; P=[tuple(a)]
    if u[0]<0: v=-v
    for s,l,h,pe in sorted(defs): 
        q=a+u*s*L; tip=q+v*h+np.array([pe,0]); m1=q-u*l/2; m2=q+u*l/2; P+=[m1,(m1+tip)/2+v*0+(tip-m1)@u*u*-.10,tip,(m2+tip)/2-(m2-tip)@u*u*.18,m2]
    return [np.array(p,float) for p in P]+[b]
def bete(nom,haut_dos,haut_dents,haut_fin,bas_dents,bas_fin,rep,oeil,plis=()):
    H=np.r_[courbe(haut_dos),np.array(haut_dents),courbe(haut_fin)]; B=np.r_[np.array(bas_dents),courbe(bas_fin)]
    d=lambda P:'M'+' L'.join(f'{x:.1f},{y:.1f}' for x,y in P)+' Z'
    svg=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 800"><g id="bas"><path d="{d(B)}"/></g><g id="haut"><path d="{d(H)}"/></g><g id="oeil" fill="{rep["couleur"]}"><path d="{d(oeil)}"/></g><g id="plis" fill="none" stroke="none">'+''.join(f'<path d="{d(P)}"/>' for P in plis)+'</g><g id="reperes" fill="none">'+''.join(f'<circle id="{k}" cx="{v[0]}" cy="{v[1]}" r="3"/>' for k,v in rep.items() if k!='couleur')+'</g></svg>'
    open(f'{out}/{nom}.svg','w').write(svg); json.dump(dict(cadre=[1000,800],reperes=rep,haut=H.round(1).tolist(),bas=B.round(1).tolist(),oeil=np.array(oeil).round(1).tolist(),plis=[np.array(P).round(1).tolist() for P in plis]),open(f'{out}/{nom}.json','w'))
    ims=[]
    for ang in (0,16,34):
        im=np.full((800,1000,3),(150,195,215),np.uint8); h=np.array(rep['charniere']); t=np.radians(ang); R=np.array([[np.cos(t),-np.sin(t)],[np.sin(t),np.cos(t)]]); t2=-t*.35; R2=np.array([[np.cos(t2),-np.sin(t2)],[np.sin(t2),np.cos(t2)]])
        f=lambda P,R:[np.round(((np.array(P)-h)@R.T+h)*16).astype(np.int32)]
        cv2.fillPoly(im,f(B,R),(12,10,8),cv2.LINE_AA,4); cv2.fillPoly(im,f(H,R2),(12,10,8),cv2.LINE_AA,4)
        for P in plis: cv2.fillPoly(im,f(P,R if np.mean(P,0)[1]>550 else R2),(70,95,120),cv2.LINE_AA,4)
        c=tuple(int(rep['couleur'][i:i+2],16) for i in(5,3,1)); cv2.fillPoly(im,f(oeil,R2),c,cv2.LINE_AA,4); ims.append(im)
    return np.hstack(ims)
fuse=lambda x,y,l,h,a:[(x+np.cos(a)*u*l-np.sin(a)*v*h,y+np.sin(a)*u*l+np.cos(a)*v*h) for u,v in((-1,.1),(-.5,-.8),(.2,-1),(1,-.1),(.4,.7),(-.4,.8))]
um=[(s,l,h,p) for s,l,h,p in((.10,20,34,-16),(.17,16,22,-8),(.25,24,50,-18),(.33,16,26,-10),(.40,20,40,-14),(.48,26,64,-22),(.56,16,28,-8),(.63,22,48,-16),(.71,18,34,-12),(.78,28,84,-26),(.86,20,46,-14),(.93,24,66,-20))]
lm=[(s,l,h,p) for s,l,h,p in((.14,18,26,-12),(.22,22,40,-16),(.31,16,24,-8),(.39,24,52,-18),(.47,16,28,-10),(.55,20,40,-14),(.64,26,62,-20),(.72,16,30,-8),(.80,22,48,-14),(.90,30,88,-22))]
m=bete('murene',[(10,250,1),(60,205),(110,232),(150,168),(215,150),(300,150),(352,170),(398,158),(440,182),(520,232),(620,262),(720,270),(772,262),(796,226),(818,232),(822,274),(872,300),(894,336),(880,366,1)],
 [np.array((872,372))]+dents((872,372),(292,440),[(1-s,l,h,p) for s,l,h,p in um],1),[(292,440,1),(240,500),(150,560),(60,590),(10,600,1)],
 dents((300,452),(842,398),lm,-1),[(842,398,1),(872,372),(888,380),(880,420),(820,452),(740,468),(640,498),(540,520),(450,560),(380,548),(300,600),(200,640),(60,660),(10,650,1),(10,560,1),(150,500),(300,452,1)],
 dict(charniere=[292,442],oeil=[392,226],bout_haut=[886,350],bout_bas=[880,392],couleur='#2FD9A8'),fuse(398,226,40,17,.20))
# dogue : museau court et carré, front plissé, babines pendantes, mâchoire du bas plus large et en avant
ud=[(.17,34,104,-4),(.40,20,40,-3),(.62,22,34,-3),(.84,20,28,-3)]; ld=[(.925,38,122,6),(.80,20,34,0),(.70,22,44,-2),(.60,20,30,0)]
pli=lambda P,e:(lambda c:np.r_[c,(c+np.stack([np.gradient(c[:,1]),-np.gradient(c[:,0])],-1)/np.linalg.norm(np.gradient(c,axis=0),axis=1)[:,None]*(e*np.sin(np.pi*np.linspace(0,1,len(c)))**.8)[:,None])[::-1]])(courbe(P))
plis=[pli([(372,132),(384,168),(380,206),(362,240)],13),pli([(428,120),(446,160),(446,200),(430,236)],15),pli([(486,124),(500,156),(500,186)],13),pli([(462,250),(514,288),(570,284),(598,254)],14),pli([(596,232),(606,262),(600,292)],10),pli([(640,262),(616,316),(604,372),(566,430),(552,484)],16),pli([(540,330),(512,390),(502,440),(512,486)],14),pli([(704,248),(722,232),(744,236)],14),pli([(430,520),(500,592),(590,618),(680,600)],-14),pli([(230,560),(290,612),(372,632)],-14)]
d=bete('dogue',[(10,330,1),(40,262),(74,284),(104,226),(140,240),(170,192),(204,184,1),(190,120),(206,52,1),(236,78),(250,64,1),(290,116),(318,152,1),(348,128),(384,116),(410,124,1),(438,108),(474,104),(498,114,1),(526,108),(560,126),(584,160),(588,196),(572,226,1),(604,206),(650,200),(692,184),(734,184),(760,208),(758,242),(734,260,1),(752,296),(752,350),(738,398,1)],
 dents((738,398),(606,416),ud,1),[(606,416,1),(606,470),(588,528),(548,556),(504,540),(474,492),(440,462),(400,458),(330,450,1),(280,540),(180,600),(60,630),(10,640,1)],
 dents((320,440),(790,436),ld,-1),[(790,436,1),(820,446),(836,492),(828,560),(790,614),(730,636),(660,640),(596,664),(548,724),(500,668),(430,672),(372,760),(312,694),(180,720),(60,712),(10,720,1),(10,600,1),(200,540),(320,440,1)],
 dict(charniere=[336,456],oeil=[530,222],bout_haut=[740,392],bout_bas=[806,448],couleur='#FF5A1F'),fuse(530,222,46,19,.36),plis)
cv2.imwrite('/tmp/be.png',np.vstack([m,d])); cv2.imwrite(f'{out}/planche.jpg',np.vstack([m,d]))
